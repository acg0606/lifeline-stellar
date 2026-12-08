import {
  Address,
  Contract,
  Keypair,
  Networks,
  Operation,
  StrKey,
  TransactionBuilder,
  hash,
  nativeToScVal,
  rpc,
  scValToNative,
  xdr,
} from '@stellar/stellar-sdk/minimal';
import { Buffer } from 'buffer';
import { buildVerifyProofBindingArgs } from '@caatinga/zk/browser';
import vk from './key.json';
import { hex, kitURL } from './round';
import { MAX_TESTNET_BILLS } from './bills';
import { t } from './i18n';

const server = new rpc.Server('https://soroban-testnet.stellar.org');
const u256 = (n) => nativeToScVal(BigInt(n), { type: 'u256' });
const network = Networks.TESTNET;
const codes = new Map();
function multi(c) {
  const version = c.contractVersion ?? 1;
  if (version !== 1 && version !== 2) throw Error(t('unknownVersion'));
  if (version === 1 && c.commitments.length !== 2)
    throw Error(t('oldContractTwo'));
  if (version === 2 && (c.commitments.length < 1 || c.commitments.length > MAX_TESTNET_BILLS))
    throw Error(t('testnetRange', { max: MAX_TESTNET_BILLS }));
  return version === 2;
}
async function verifier(c) {
  const file = multi(c) ? 'verifier-v2.wasm' : 'verifier.wasm';
  if (!codes.has(file)) {
    const result = await fetch(kitURL(file));
    if (!result.ok) throw Error(t('loadContractFail'));
    const wasm = Buffer.from(await result.arrayBuffer());
    if (wasm.length < 8 || wasm.readUInt32BE(0) !== 0x0061736d)
      throw Error(t('verifierDown'));
    codes.set(file, { wasm, digest: hash(wasm) });
  }
  return codes.get(file);
}
async function signer(role, notify) {
  const store = 'lifeline.testnet.v1.' + role;
  let secret = localStorage.getItem(store);
  if (!secret) {
    secret = Keypair.random().secret();
    localStorage.setItem(store, secret);
  }
  const account = Keypair.fromSecret(secret);
  const key = xdr.LedgerKey.account(
    new xdr.LedgerKeyAccount({ accountId: account.xdrPublicKey() }),
  );
  if (!(await server.getLedgerEntries(key)).entries.length) {
    notify(t('activatingAccount'));
    const response = await fetch(
      'https://friendbot.stellar.org/?addr=' + account.publicKey(),
    );
    if (!response.ok && !(await server.getLedgerEntries(key)).entries.length)
      throw Error(t('friendbotDown'));
  }
  return account;
}
async function send(account, operation) {
  const tx = new TransactionBuilder(
    await server.getAccount(account.publicKey()),
    { fee: '10000', networkPassphrase: network },
  )
    .addOperation(operation)
    .setTimeout(100)
    .build();
  const prepared = await server.prepareTransaction(tx);
  prepared.sign(account);
  const submission = await server.sendTransaction(prepared);
  if (!['PENDING', 'DUPLICATE'].includes(submission.status))
throw Error(t('networkRejected'));
  for (let i = 0; i < 35; i++) {
    await new Promise((resolve) => setTimeout(resolve, 1800));
    const result = await server.getTransaction(submission.hash);
    if (result.status === 'SUCCESS')
      return {
        hash: submission.hash,
        value: result.returnValue && scValToNative(result.returnValue),
      };
    if (result.status === 'FAILED')
      throw Error(t('execFailed'));
  }
throw Error(t('confirmSlow'));
}
async function instance(id, c) {
  const entries = (
    await server.getLedgerEntries(new Contract(id).getFootprint())
  ).entries;
  if (!entries.length) return null;
  const item = entries[0].val.contractData().val().instance();
  if (hex(item.executable().wasmHash()) !== hex((await verifier(c)).digest))
throw Error(t('inviteContractMismatch'));
  const row = item
    .storage()
    ?.find(
      (entry) =>
        entry.key().switch().name === 'scvSymbol' &&
        entry.key().sym().toString() === (multi(c) ? 'bills' : 'round'),
    );
  return { round: row && scValToNative(row.val()) };
}
function state(round, c) {
  if (
    !round ||
    String(round.cycle) !== String(c.cycle) ||
    String(round.root) !== c.root
  )
    throw Error(t('roundMismatch'));
  const needs = multi(c) ? round.needs : [round.first, round.second];
  const tally = multi(c) ? round.totals : [round.first_total, round.second_total];
  if (!Array.isArray(needs) || !Array.isArray(tally) ||
      needs.length !== c.commitments.length || tally.length !== needs.length ||
      needs.some((need, i) => String(need) !== c.commitments[i]))
    throw Error(t('billsMismatch'));
  return {
    open: round.open,
    spent: round.spent.map(String),
    tally,
  };
}
export async function readRound(c) {
  return state((await instance(c.contractId, c))?.round, c);
}
export async function publish(c, notify) {
  const { wasm, digest } = await verifier(c);
  const account = await signer('owner', notify);
  const address = new Address(account.publicKey());
  const op = Operation.createCustomContract({
    address,
    wasmHash: digest,
    salt: Buffer.from(c.salt, 'hex'),
    constructorArgs: [address.toScVal()],
  });
  const pre = op
    .body()
    .invokeHostFunctionOp()
    .hostFunction()
    .createContractV2()
    .contractIdPreimage();
  const id = StrKey.encodeContract(
    hash(
      xdr.HashIdPreimage.envelopeTypeContractId(
        new xdr.HashIdPreimageContractId({
          networkId: hash(Buffer.from(network)),
          contractIdPreimage: pre,
        }),
      ).toXDR(),
    ),
  );
  const found = await instance(id, c);
  if (!found) {
    const key = xdr.LedgerKey.contractCode(
      new xdr.LedgerKeyContractCode({ hash: digest }),
    );
    if (!(await server.getLedgerEntries(key)).entries.length) {
      notify(t('sendingVerifier'));
      await send(account, Operation.uploadContractWasm({ wasm }));
    }
    notify(t('creatingContract'));
    await send(account, op);
  }
  if (!found?.round) {
    notify(t('openingVote'));
    await send(
      account,
      new Contract(id).call(
        multi(c) ? 'open_bills' : 'open_round',
        nativeToScVal(BigInt(c.cycle), { type: 'u64' }),
        u256(c.root),
        ...(multi(c) ? [xdr.ScVal.scvVec(c.commitments.map(u256))] : c.commitments.map(u256)),
      ),
    );
  }
  return {
    contractId: id,
    network: 'testnet',
    ...(await readRound({ ...c, contractId: id })),
  };
}
export async function cast(c, ballot, notify) {
  const current = await readRound(c);
  if (!current.open || current.spent.includes(ballot.publicSignals[1]))
    throw Error(t('roundClosedOrUsed'));
  const account = await signer('donor', notify);
  const args = buildVerifyProofBindingArgs({ ...ballot, vk });
  const proof = xdr.ScVal.scvMap(
    ['a', 'b', 'c'].map(
      (k) =>
        new xdr.ScMapEntry({
          key: xdr.ScVal.scvSymbol(k),
          val: xdr.ScVal.scvBytes(Buffer.from(args.proof[k])),
        }),
    ),
  );
  notify(t('waitingConfirm'));
  const result = await send(
    account,
    new Contract(c.contractId).call(
      'cast_vote',
      proof,
      xdr.ScVal.scvVec(args.pub_signals.map(u256)),
    ),
  );
  if (result.value?.[0] !== 'Counted')
throw Error(t('voteRefused', { result: String(result.value?.[0] || 'desconhecido') }));
  return result.hash;
}
export async function close(c, notify) {
  if ((await readRound(c)).open)
    await send(
      await signer('owner', notify),
      new Contract(c.contractId).call('close_round'),
    );
  return readRound(c);
}
