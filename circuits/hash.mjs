export const field =
  0x73eda753299d7d483339d80809a1d80553bda402fffe5bfeffffffff00000001n;
export function createHashers(source) {
  const constants = source.match(/0x[0-9a-f]{64}/g).map(BigInt);
  if (constants.length !== 192)
    throw new Error('Incomplete Poseidon2 constants');
  function permute(input) {
    const initialSum = input.reduce((a, b) => a + b, 0n);
    let state = input.map((x) => (x + initialSum) % field);
    for (let r = 0; r < 64; r++) {
      const full = r < 4 || r >= 60;
      const s = state.map((x, i) =>
        full || i === 0 ? (x + constants[3 * r + i]) ** 5n % field : x,
      );
      const sum = s[0] + s[1] + s[2];
      state = s.map((x, i) => (sum + x * (!full && i === 2 ? 2n : 1n)) % field);
    }
    return state;
  }

  const pair = (a, b, domain) => permute([a, b, BigInt(domain)])[0];
  const member = (secret, allowance) => pair(secret, BigInt(allowance), 1);
  const parent = (a, b) => pair(a, b, 2);
  return { permute, pair, member, parent };
}
