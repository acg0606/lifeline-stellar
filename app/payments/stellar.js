import {
  Account,
  Address,
  Asset,
  Contract,
  Keypair,
  Networks,
  TransactionBuilder,
  nativeToScVal,
  rpc,
  scValToNative,
} from '@stellar/stellar-sdk/minimal';
import { billState } from './amounts.js';

const server = new rpc.Server('https://soroban-testnet.stellar.org');
const networkPassphrase = Networks.TESTNET;
const nativeAsset = Asset.native().contractId(networkPassphrase);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function invoke(source, contract, method, args) {
  return new TransactionBuilder(
    new Account(source.accountId(), source.sequenceNumber()),
    { fee: '10000', networkPassphrase },
  )
    .addOperation(contract.call(method, ...args))
    .setTimeout(90)
    .build();
}

async function read(source, contract, method, args = []) {
  const result = await server.simulateTransaction(
    invoke(source, contract, method, args),
  );
  if (!rpc.Api.isSimulationSuccess(result) || !result.result?.retval)
    throw Error('O contrato não respondeu à consulta. Atualize os saldos.');
  return scValToNative(result.result.retval);
}

async function readBill(source, contract, bill) {
  const raw = await read(source, contract, 'bill', [
    nativeToScVal(bill.id, { type: 'u32' }),
  ]);
  if (
    String(raw.recipient) !== bill.recipient ||
    String(raw.goal) !== String(bill.goalStroops)
  )
    throw Error(
      'O credor ou o valor cadastrado diverge do registro na testnet.',
    );
  const verified = { ...bill, paidStroops: String(raw.paid) };
  billState(verified);
  return verified;
}

async function verifiedSource(release) {
  if (release.assetContractId !== nativeAsset)
    throw Error('A conta precisa usar XLM nativo da testnet.');
  const [details, source] = await Promise.all([
    server.getNetwork(),
    server.getAccount(release.actors.admin),
  ]);
  if (details.passphrase !== networkPassphrase)
    throw Error('A rede consultada não é a Stellar Testnet.');
  const contract = new Contract(release.contractId);
  if (String(await read(source, contract, 'asset')) !== nativeAsset)
    throw Error('O contrato não utiliza XLM nativo da testnet.');
  return { source, contract };
}

export async function balances(release) {
  const { source, contract } = await verifiedSource(release);
  return Promise.all(
    release.bills.map((bill) => readBill(source, contract, bill)),
  );
}

export function makeWallet() {
  return Keypair.random();
}

export async function fundWallet(wallet) {
  const address = wallet.publicKey();
  try {
    await server.getAccount(address);
    return;
  } catch {
    /* A new testnet wallet must be funded first. */
  }
  const response = await fetch(
    'https://friendbot.stellar.org/?addr=' + address,
  );
  for (let i = 0; i < (response.ok ? 8 : 2); i++) {
    try {
      await server.getAccount(address);
      return;
    } catch {
      if (i < 7) await sleep(1300);
    }
  }
  throw Error(
    'O Friendbot não ativou a carteira. Tente novamente em instantes.',
  );
}

export async function submit(release, bill, amount, wallet, savePending) {
  const { source, contract } = await verifiedSource(release);
  const current = await readBill(source, contract, bill);
  if (amount <= 0n || amount > billState(current).remaining)
    throw Error(
      'O valor supera o saldo atual. Atualize a conta e ajuste a contribuição.',
    );
  const donor = wallet.publicKey();
  if (donor === bill.recipient)
    throw Error('O doador e o credor precisam ser diferentes.');
  const operation = invoke(await server.getAccount(donor), contract, 'pay', [
    new Address(donor).toScVal(),
    nativeToScVal(bill.id, { type: 'u32' }),
    nativeToScVal(amount, { type: 'i128' }),
  ]);
  const prepared = await server.prepareTransaction(operation);
  prepared.sign(wallet);
  const hash = Array.from(prepared.hash(), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
  const pending = {
    hash,
    id: bill.id,
    amount: String(amount),
    expiry: Number(prepared.timeBounds.maxTime),
    contractId: release.contractId,
  };
  savePending(pending);
  const submission = await server.sendTransaction(prepared);
  if (submission.status === 'ERROR') return { status: 'FAILED', hash };
  return confirm(pending);
}

export async function confirm(pending, attempts = 18) {
  for (let i = 0; i < attempts; i++) {
    const result = await server.getTransaction(pending.hash);
    if (result.status === 'SUCCESS')
      return {
        status: 'SUCCESS',
        hash: pending.hash,
        ledger: result.ledger,
        paid: String(scValToNative(result.returnValue)),
      };
    if (result.status === 'FAILED')
      return { status: 'FAILED', hash: pending.hash };
    if (
      result.status === 'NOT_FOUND' &&
      Number(result.latestLedgerCloseTime) > pending.expiry + 10
    )
      return { status: 'EXPIRED', hash: pending.hash };
    if (i < attempts - 1) await sleep(1600);
  }
  return { status: 'PENDING', hash: pending.hash };
}
