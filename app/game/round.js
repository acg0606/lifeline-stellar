import constants from '../../circuits/round-constants.circom?raw';
import { createHashers, field } from '../../circuits/hash.mjs';
import key from './key.json';

const { member, parent, pair } = createHashers(constants);
const encoder = new TextEncoder();
const random = (length) => crypto.getRandomValues(new Uint8Array(length));
export const hex = (bytes) =>
  Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
const secret = () => BigInt('0x' + hex(random(31)));
const fromHex = (value) =>
  Uint8Array.from(value.match(/../g), (b) => parseInt(b, 16));
const base = import.meta.env.BASE_URL;
export const kitURL = (file) =>
  new URL(base + 'kit/' + file, document.baseURI).href;

async function commit(label, salt) {
  const prefix = encoder.encode('Lifeline/need/v1\0');
  const bytes = new Uint8Array([
    ...prefix,
    ...fromHex(salt),
    ...encoder.encode(label),
  ]);
  return BigInt(
    '0x' +
      hex(
        new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)).slice(
          0,
          31,
        ),
      ),
  ).toString();
}
export async function createCircle({ name, needs, demo = false }) {
  const secrets = Array.from({ length: 4 }, secret);
  const leaves = secrets.map((x) => member(x, 100));
  const branches = [parent(leaves[0], leaves[1]), parent(leaves[2], leaves[3])];
  const salts = needs.map(() => hex(random(32)));
  return {
    name,
    needs,
    salts,
    demo,
    cycle: Date.now(),
    root: String(parent(...branches)),
    tally: [0, 0],
    spent: [],
    open: true,
    commitments: await Promise.all(
      needs.map((label, i) => commit(label, salts[i])),
    ),
    seats: secrets.map((s, i) => ({
      secret: String(s),
      allowance: 100,
      siblings: [leaves[i ^ 1], branches[(i >> 1) ^ 1]].map(String),
      directions: [i & 1, i >> 1],
    })),
    receipts: [],
    network: 'local',
    salt: hex(random(32)),
  };
}
export const nullifier = (c, seat) =>
  String(pair(BigInt(seat.secret), BigInt(c.cycle), 3));
export async function prove(c, seat, choice, weight) {
  if (
    !c.open ||
    !Number.isInteger(weight) ||
    weight < 1 ||
    weight > seat.allowance ||
    ![0, 1].includes(choice)
  )
    throw Error('Confira a rodada, a despesa e os créditos.');
  const { groth16 } = await import('snarkjs');
  const ballot = await groth16.fullProve(
    { ...seat, cycle: c.cycle, need: c.commitments[choice], weight },
    kitURL('vote.wasm'),
    kitURL('vote.zkey'),
    undefined,
    undefined,
    { singleThread: true },
  );
  const [root, tag, , cycle, need, w] = ballot.publicSignals;
  if (
    root !== c.root ||
    tag !== nullifier(c, seat) ||
    cycle !== String(c.cycle) ||
    need !== c.commitments[choice] ||
    w !== String(weight) ||
    !(await groth16.verify(key, ballot.publicSignals, ballot.proof))
  )
    throw Error('A credencial não passou na verificação.');
  return ballot;
}
export function inviteURL(c, index) {
  const { name, needs, cycle, root, salts, commitments, contractId } = c;
  const bytes = encoder.encode(
    JSON.stringify({
      v: 1,
      name,
      needs,
      cycle,
      root,
      salts,
      commitments,
      contractId,
      seat: c.seats[index],
    }),
  );
  const url = new URL(location.href);
  url.hash =
    'entrada=' +
    btoa(String.fromCharCode(...bytes))
      .replaceAll('+', '-')
      .replaceAll('/', '_')
      .replaceAll('=', '');
  return url.href;
}
export async function readInvite(hash) {
  if (!hash.startsWith('#entrada=') || hash.length > 6000)
    throw Error('Convite inválido.');
  const data = JSON.parse(
    new TextDecoder().decode(
      Uint8Array.from(
        atob(hash.slice(9).replaceAll('-', '+').replaceAll('_', '/')),
        (c) => c.charCodeAt(0),
      ),
    ),
  );
  const { name, needs, salts, root, seat, cycle, commitments, contractId } =
    data;
  const label = (s) =>
    typeof s === 'string' && s.trim().length > 0 && s.length <= 64;
  const numeric = (s) =>
    typeof s === 'string' && /^\d{1,77}$/.test(s) && BigInt(s) < field;
  if (
    data.v !== 1 ||
    !/^C[A-Z2-7]{55}$/.test(contractId) ||
    !label(name) ||
    !Number.isSafeInteger(cycle) ||
    cycle < 1 ||
    !numeric(root) ||
    !Array.isArray(needs) ||
    needs.length !== 2 ||
    !needs.every(label) ||
    !Array.isArray(salts) ||
    salts.length !== 2 ||
    !salts.every((s) => /^[a-f0-9]{64}$/.test(s)) ||
    !Array.isArray(commitments) ||
    commitments.length !== 2 ||
    !commitments.every(numeric) ||
    seat?.allowance !== 100 ||
    !numeric(seat.secret) ||
    seat.directions?.length !== 2 ||
    !seat.directions.every((d) => d === 0 || d === 1) ||
    seat.siblings?.length !== 2 ||
    !seat.siblings.every(numeric)
  )
    throw Error('Convite inválido.');
  let leaf = member(BigInt(seat.secret), 100);
  seat.siblings.forEach((s, i) => {
    leaf = seat.directions[i]
      ? parent(BigInt(s), leaf)
      : parent(leaf, BigInt(s));
  });
  if (
    String(leaf) !== root ||
    (await Promise.all(needs.map((n, i) => commit(n, salts[i])))).some(
      (v, i) => v !== commitments[i],
    )
  )
    throw Error('Credencial ou despesas inconsistentes.');
  return {
    name,
    needs,
    salts,
    root,
    cycle,
    commitments,
    contractId,
    seat: {
      secret: seat.secret,
      allowance: 100,
      siblings: seat.siblings,
      directions: seat.directions,
    },
    network: 'testnet',
    receipts: [],
  };
}
