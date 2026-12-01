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

const server = new rpc.Server('https://soroban-testnet.stellar.org');
const u256 = (n) => nativeToScVal(BigInt(n), { type: 'u256' });
const network = Networks.TESTNET;
let code;
async function verifier() {
  if (!code) {
    const result = await fetch(kitURL('verifier.wasm'));
    if (!result.ok) throw Error('Não foi possível carregar o contrato.');
    const wasm = Buffer.from(await result.arrayBuffer());
    code = { wasm, digest: hash(wasm) };
  }
  return code;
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
    notify('Ativando sua conta de teste…');
    const response = await fetch(
      'https://friendbot.stellar.org/?addr=' + account.publicKey(),
    );
    if (!response.ok && !(await server.getLedgerEntries(key)).entries.length)
      throw Error('O Friendbot está indisponível. Tente de novo em instantes.');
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
    throw Error(
      'A rede não aceitou a transação. Atualize a rodada e tente novamente.',
    );
  for (let i = 0; i < 35; i++) {
    await new Promise((resolve) => setTimeout(resolve, 1800));
    const result = await server.getTransaction(submission.hash);
    if (result.status === 'SUCCESS')
      return {
        hash: submission.hash,
        value: result.returnValue && scValToNative(result.returnValue),
      };
    if (result.status === 'FAILED')
      throw Error('A execução falhou na testnet. Atualize o resultado.');
  }
  throw Error(
    'A confirmação está demorando. Atualize a rodada antes de repetir.',
  );
}
async function instance(id) {
  const entries = (
    await server.getLedgerEntries(new Contract(id).getFootprint())
  ).entries;
  if (!entries.length) return null;
  const item = entries[0].val.contractData().val().instance();
  if (hex(item.executable().wasmHash()) !== hex((await verifier()).digest))
    throw Error(
      'O contrato do convite não corresponde ao verificador do jogo.',
    );
  const row = item
    .storage()
    ?.find(
      (entry) =>
        entry.key().switch().name === 'scvSymbol' &&
        entry.key().sym().toString() === 'round',
    );
  return { round: row && scValToNative(row.val()) };
}
function state(round, c) {
  if (
    !round ||
    String(round.cycle) !== String(c.cycle) ||
    String(round.root) !== c.root ||
    String(round.first) !== c.commitments[0] ||
    String(round.second) !== c.commitments[1]
  )
    throw Error('A rodada na rede não corresponde ao círculo.');
  return {
    open: round.open,
    spent: round.spent.map(String),
    tally: [round.first_total, round.second_total],
  };
}
export async function readRound(c) {
  return state((await instance(c.contractId))?.round, c);
}
export async function publish(c, notify) {
  const account = await signer('owner', notify);
  const { wasm, digest } = await verifier();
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
  const found = await instance(id);
  if (!found) {
    const key = xdr.LedgerKey.contractCode(
      new xdr.LedgerKeyContractCode({ hash: digest }),
    );
    if (!(await server.getLedgerEntries(key)).entries.length) {
      notify('Enviando o verificador…');
      await send(account, Operation.uploadContractWasm({ wasm }));
    }
    notify('Criando o contrato do círculo…');
    await send(account, op);
  }
  if (!found?.round) {
    notify('Abrindo a votação na Stellar…');
    await send(
      account,
      new Contract(id).call(
        'open_round',
        nativeToScVal(BigInt(c.cycle), { type: 'u64' }),
        u256(c.root),
        ...c.commitments.map(u256),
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
    throw Error('Rodada encerrada ou credencial já usada. Atualize o placar.');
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
  notify('Aguardando confirmação na Stellar…');
  const result = await send(
    account,
    new Contract(c.contractId).call(
      'cast_vote',
      proof,
      xdr.ScVal.scvVec(args.pub_signals.map(u256)),
    ),
  );
  if (result.value?.[0] !== 'Counted')
    throw Error(
      'O contrato recusou o voto (' +
        String(result.value?.[0] || 'desconhecido') +
        '). Atualize a rodada.',
    );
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
