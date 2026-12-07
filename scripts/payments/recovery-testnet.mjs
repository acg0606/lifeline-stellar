// Run in a disposable checkout after "ctg build recovery". The CLI updates its deployment manifest.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
  Address, Asset, Contract, Networks, TransactionBuilder, nativeToScVal, rpc, scValToNative, xdr,
} from '@stellar/stellar-sdk';

const rpcUrl = 'https://soroban-testnet.stellar.org';
const network = Networks.TESTNET;
const server = new rpc.Server(rpcUrl);
const assetContractId = Asset.native().contractId(network);
const wasmPath = 'contracts/recovery/target/wasm32v1-none/release/recovery.wasm';
const wasmHash = createHash('sha256').update(readFileSync(wasmPath)).digest('hex');
const outputDir = path.resolve(process.env.PAYMENTS_EVIDENCE_DIR || process.env.EVIDENCE_DIR || '.local/payment-evidence');
const stellar = process.env.STELLAR_BIN || 'stellar';
const ctg = process.env.CTG_BIN || path.resolve('node_modules/.bin/ctg');
const ledgerLink = (hash) => 'https://stellar.expert/explorer/testnet/tx/' + hash;
const pause = (ms) => new Promise((done) => setTimeout(done, ms));
const tempConfig = mkdtempSync(path.join(tmpdir(), 'recovery-accounts-'));
const env = { ...process.env, XDG_CONFIG_HOME: tempConfig, STELLAR_NO_CACHE: 'true', NO_COLOR: '1' };
if (process.env.STELLAR_BIN) env.PATH = path.dirname(realpathSync(stellar)) + path.delimiter + env.PATH;
const aliases = { admin: 'recovery-admin', donor: 'recovery-donor', recipient: 'recovery-recipient' };
const actors = {};
const transactions = [];
const billSpecs = [
  { id: 1, label: 'Conta de energia', goalStroops: '30000000' },
  { id: 2, label: 'Medicamentos', goalStroops: '50000000' },
];
const isoAmount = (v) => BigInt(v).toString();
let contractId;

function run(bin, args) {
  const result = spawnSync(bin, args, { encoding: 'utf8', env, timeout: 180_000, maxBuffer: 10_000_000 });
  if (result.error) throw result.error;
  if (result.status !== 0) throw Error(bin + ' ' + args.slice(0, 3).join(' ') + ' failed: ' + (result.stderr || result.stdout).trim());
  return { stdout: result.stdout.trim(), text: [result.stdout, result.stderr].filter(Boolean).join('\n').trim() };
}
function invoke(source, method, args, send = false) {
  return run(stellar, ['contract', 'invoke', '--id', contractId, '--network', 'testnet', '--source', source,
    '--send=' + (send ? 'yes' : 'no'), '--', method, ...args]);
}
function parseHash(output) {
  const match = /(?:\/tx\/|transaction hash(?: is|:)?\s+|submitting transaction:?\s+)([a-f0-9]{64})/i.exec(output);
  if (!match) throw Error('CLI output omitted the submitted transaction hash: ' + output.slice(-1200));
  return match[1];
}
async function retryRead(fn) {
  let error;
  for (let i = 0; i < 8; i++) {
    try { return await fn(); } catch (e) { error = e; }
    if (i < 7) await pause(1750);
  }
  throw error;
}
async function balances() {
  const keys = [actors.donor, actors.recipient].map((id) => xdr.LedgerKey.account(
    new xdr.LedgerKeyAccount({ accountId: new Address(id).toScVal().address().accountId() }),
  ));
  const { entries } = await server.getLedgerEntries(...keys);
  const values = new Map(entries.map(e => [e.key.toXDR('base64'), e.val.account().balance().toString()]));
  return { donor: values.get(keys[0].toXDR('base64')), recipient: values.get(keys[1].toXDR('base64')) };
}
async function snapshot(id) {
  const [balance, bill] = await Promise.all([balances(), Promise.resolve().then(() =>
    JSON.parse(invoke(aliases.admin, 'bill', ['--id', String(id)]).stdout))]);
  assert.ok(balance.donor && balance.recipient);
  return { donorBalanceStroops: balance.donor, recipientBalanceStroops: balance.recipient,
    paidStroops: isoAmount(bill.paid), goalStroops: isoAmount(bill.goal), recipient: bill.recipient };
}
async function fund(role) {
  run(stellar, ['keys', 'generate', aliases[role], '--network', 'testnet']);
  const id = run(stellar, ['keys', 'address', aliases[role]]).stdout;
  actors[role] = id;
  const response = await fetch('https://friendbot.stellar.org/?addr=' + id, { signal: AbortSignal.timeout(35_000) });
  if (!response.ok) console.log('Friendbot response', response.status, 'for', role, '; checking ledger');
  await retryRead(() => server.getAccount(id));
}
function nativeValue(v) {
  const a = v && scValToNative(v);
  return typeof a === 'bigint' ? a.toString() : a ?? null;
}
async function record(label, method, hash, expectedSource) {
  const tx = await retryRead(async () => {
    const res = await server.getTransaction(hash);
    if (res.status === 'NOT_FOUND') throw Error('Awaiting RPC finality: ' + hash);
    return res;
  });
  assert.equal(tx.status, 'SUCCESS');
  const envelope = TransactionBuilder.fromXDR(tx.envelopeXdr.toXDR('base64'), network);
  assert.equal(envelope.source, expectedSource);
  const item = { label, method, hash, ledger: tx.ledger, status: tx.status, source: envelope.source,
    feeChargedStroops: tx.resultXdr.feeCharged().toString(), result: nativeValue(tx.returnValue), explorerUrl: ledgerLink(hash) };
  transactions.push(item);
  console.log(label, hash, 'ledger', tx.ledger, 'fee', item.feeChargedStroops);
  return item;
}
async function deploymentReceipt(startLedger) {
  return retryRead(async () => {
    let query = { startLedger, pagination: { limit: 100 } };
    while (true) {
      const p = await server.getTransactions(query);
      for (const tx of p.transactions) {
        if (tx.status === 'SUCCESS' && tx.returnValue?.switch().name === 'scvAddress'
            && nativeValue(tx.returnValue) === contractId) return tx.txHash;
      }
      if (p.transactions.length < 100 || !p.cursor || query.pagination.cursor === p.cursor) break;
      query = { pagination: { cursor: p.cursor, limit: 100 } };
    }
    throw Error('Deployment receipt not yet indexed for contract ' + contractId);
  });
}
async function simulatePayment(amount) {
  const donor = await server.getAccount(actors.donor);
  const transaction = new TransactionBuilder(donor, {fee: '100', networkPassphrase: network})
    .addOperation(new Contract(contractId).call('pay', new Address(actors.donor).toScVal(),
      nativeToScVal(1,{type:'u32'}), nativeToScVal(BigInt(amount),{type:'i128'}))).setTimeout(60).build();
  return server.simulateTransaction(transaction);
}
async function payment(label, amount, expectedPaid) {
  const sim = await simulatePayment(amount);
  if (!rpc.Api.isSimulationSuccess(sim)) throw Error('Expected successful payment simulation: ' + sim.error);
  const { text } = invoke(aliases.donor,'pay',['--donor',actors.donor,'--id','1','--amount',String(amount)],true);
  const item = await record(label,'pay',parseHash(text),actors.donor);
  assert.equal(item.result,String(expectedPaid));
  item.amountStroops=String(amount);
  item.rpcEstimateStroops=(BigInt(sim.minResourceFee)+100n).toString();
  return snapshot(1);
}

async function main() {
  mkdirSync(outputDir,{recursive:true});
  const version = run(stellar,['--version']).stdout.split('\n')[0];
  const caatingaVersion = run(ctg,['--version']).stdout;
  assert.match(version,/stellar 28\.0\.0\b/);
  assert.match(caatingaVersion,/3\.14\.0/);
  console.log('Recovery Pool: ephemeral testnet identities');
  for (const role of Object.keys(aliases)) await fund(role);
  assert.equal(new Set(Object.values(actors)).size,3);
  env.RECOVERY_ADMIN=actors.admin;
  env.RECOVERY_ASSET=assetContractId;

  const key = xdr.LedgerKey.contractCode(new xdr.LedgerKeyContractCode({hash:Buffer.from(wasmHash,'hex')}));
  const alreadyUploaded = Boolean((await server.getLedgerEntries(key)).entries.length);
  if (!alreadyUploaded) {
    const up = run(stellar,['contract','upload','--wasm',wasmPath,'--source',aliases.admin,'--network','testnet']);
    await record('upload-wasm','uploadContractWasm',parseHash(up.text),actors.admin);
  }
  console.log('Caatinga estimate and deployment');
  const est = run(ctg,['estimate','deploy','recovery','--network','testnet','--source',aliases.admin]).text;
  const match = /Total \(estimate\):\s*([0-9]+) stroops/i.exec(est);
  const first = await server.getLatestLedger();
  run(ctg,['deploy','recovery','--network','testnet','--source',aliases.admin,'--force','--no-generate']);
  const deployment = JSON.parse(readFileSync('caatinga.artifacts.json','utf8')).networks.testnet.contracts.recovery;
  assert.equal(deployment.wasmHash,wasmHash);
  contractId=deployment.contractId;
  const deployed=await record('deploy','createContract',await deploymentReceipt(first.sequence),actors.admin);
  assert.equal(deployed.result,contractId);
  assert.equal(JSON.parse(invoke(aliases.admin,'asset',[]).stdout),assetContractId);
  const summary={ scope:'Contract instance creation after code upload. Any separate upload is listed separately.',
    codeAlreadyPresent:alreadyUploaded, ctgEstimateStroops:match?.[1]??null,
    actualFeeStroops:deployed.feeChargedStroops, differenceStroops:match?(BigInt(deployed.feeChargedStroops)-BigInt(match[1])).toString():null };

  async function openBill(bill) {
    const { text }=invoke(aliases.admin,'open_bill',['--id',String(bill.id),'--recipient',actors.recipient,'--goal',bill.goalStroops],true);
    await record('open-bill-'+bill.id,'open_bill',parseHash(text),actors.admin);
  }
  await openBill(billSpecs[0]);
  const opened=await snapshot(1);
  assert.equal(opened.paidStroops,'0');
  assert.equal(opened.recipient,actors.recipient);
  const partial=await payment('partial-payment',10000000,10000000);
  assert.equal(BigInt(partial.recipientBalanceStroops)-BigInt(opened.recipientBalanceStroops),10_000_000n);
  const invalid=await simulatePayment(20_000_001);
  assert.ok(rpc.Api.isSimulationError(invalid),'Overpayment must fail simulation');
  if (!/Contract,\s*#5\b|ExceedsRemaining/.test(invalid.error)) throw Error('Unexpected overpayment error: '+invalid.error);
  const afterRejected=await snapshot(1);
  assert.deepEqual(afterRejected,partial);
  const final=await payment('final-payment',20000000,30000000);
  assert.equal(BigInt(final.recipientBalanceStroops)-BigInt(opened.recipientBalanceStroops),30_000_000n);
  for(const [before,after,label] of [[opened,partial,'partial-payment'],[partial,final,'final-payment']]) {
    const t=transactions.find(item=>item.label===label);
    t.donorBalanceDebitStroops=(BigInt(before.donorBalanceStroops)-BigInt(after.donorBalanceStroops)).toString();
    t.donorNetFeeStroops=(BigInt(t.donorBalanceDebitStroops)-BigInt(t.amountStroops)).toString();
    assert.equal(t.donorNetFeeStroops,t.feeChargedStroops);
  }
  await openBill(billSpecs[1]);
  const outstanding=await snapshot(2);
  assert.equal(outstanding.paidStroops,'0');
  const report={network:'testnet',rpcUrl,networkPassphrase:network,createdAt:new Date().toISOString(),contractId,
    contractUrl:'https://stellar.expert/explorer/testnet/contract/'+contractId, wasmHash,assetContractId,actors,
    tools:{stellar:version,caatinga:caatingaVersion},bills:billSpecs.map((b,i)=>({...b,
      paidStroops:(i===0?final:outstanding).paidStroops,recipient:actors.recipient})),transactions,deployFee:summary,
    outcomes:{opened,partial,overpayment:{status:'REJECTED_IN_SIMULATION',sent:false,hash:null,attemptedStroops:'20000001',
      error:'ExceedsRemaining (contract error 5)',before:partial,after:afterRejected},final}};
  writeFileSync(path.join(outputDir,'recovery-testnet.json'),JSON.stringify(report,null,2)+'\n');
  writeFileSync(path.join(outputDir,'estimates.txt'),[est,'',JSON.stringify(summary,null,2),'',
    ...transactions.map(t=>[t.label,t.hash,'actual='+t.feeChargedStroops,
      t.rpcEstimateStroops?'preflightEstimate='+t.rpcEstimateStroops:''].filter(Boolean).join(' '))].join('\n')+'\n');
  console.log('Public evidence written to',outputDir);
}
try { await main(); } finally { rmSync(tempConfig,{recursive:true,force:true}); }
