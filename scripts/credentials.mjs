import { readFileSync } from 'node:fs';
import { createHash, randomBytes } from 'node:crypto';

import { createHashers } from '../circuits/hash.mjs';
export { field } from '../circuits/hash.mjs';
export const { permute, pair, member, parent } = createHashers(
  readFileSync(
    new URL('../circuits/round-constants.circom', import.meta.url),
    'utf8',
  ),
);
export const newSecret = () => BigInt('0x' + randomBytes(31).toString('hex'));

export function needCommitment(label, salt = randomBytes(32)) {
  const bytes = createHash('sha256')
    .update('Lifeline/need/v1\0')
    .update(salt)
    .update(label)
    .digest();
  return BigInt('0x' + bytes.subarray(0, 31).toString('hex'));
}

export function buildFixture(cycle = Date.now(), index = 0, weight = 12, labels = ['Electricity', 'Transport'], choice = 0) {
  if (labels.length < 1 || labels.length > 64 || new Set(labels).size !== labels.length ||
      !Number.isInteger(choice) || choice < 0 || choice >= labels.length)
    throw new Error('Invalid bill list or choice');
  if (!Number.isSafeInteger(cycle) || cycle < 1)
    throw new Error('Invalid cycle');
  if (![0, 1, 2, 3].includes(index)) throw new Error('Invalid supporter index');
  const allowances = [24, 16, 70, 100];
  const secrets = allowances.map(newSecret);
  const leaves = allowances.map((a, i) => member(secrets[i], a));
  const level = [parent(leaves[0], leaves[1]), parent(leaves[2], leaves[3])];
  const needs = labels.map((label) =>
    needCommitment(label),
  );
  const input = {
    secret: secrets[index],
    allowance: allowances[index],
    siblings: [leaves[index ^ 1], level[(index >> 1) ^ 1]],
    directions: [index & 1, index >> 1],
    cycle,
    need: needs[choice],
    weight,
  };
  const nullifier = pair(input.secret, BigInt(cycle), 3);
  const root = parent(...level);
  return {
    input,
    publicRound: { cycle, root, needs },
    signals: [
      root,
      nullifier,
      pair(nullifier, input.need, 4),
      BigInt(cycle),
      input.need,
      BigInt(weight),
    ],
  };
}
export const json = (value) =>
  JSON.stringify(
    value,
    (_, x) => (typeof x === 'bigint' ? x.toString() : x),
    2,
  );
