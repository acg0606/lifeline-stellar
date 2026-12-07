import assert from 'node:assert/strict';
import test from 'node:test';
import {
  parseXlm,
  formatXlm,
  billState,
  validateRelease,
} from '../app/payments/amounts.js';

test('test XLM input stays exact through seven decimals and rejects unsupported amounts', () => {
  for (const [input, stroops] of [
    ['0,0000001', 1n],
    ['1.25', 12500000n],
    ['20', 200000000n],
  ]) {
    assert.equal(parseXlm(input), stroops);
    assert.equal(parseXlm(formatXlm(stroops)), stroops);
  }
  for (const invalid of ['1e2', 'NaN', '-1', '0', '1.00000001', '2,3.4'])
    assert.throws(() => parseXlm(invalid));
});
test('ledger positions distinguish open, partial and paid; inconsistent balances cannot be spent', () => {
  const bill = { goalStroops: '30000000' };
  for (const [paidStroops, remaining, status] of [
    ['0', 30000000n, 'Em aberto'],
    ['10000000', 20000000n, 'Parcial'],
    ['30000000', 0n, 'Quitada'],
  ])
    assert.deepEqual(billState({ ...bill, paidStroops }), {
      remaining,
      status,
      percent: Number((BigInt(paidStroops) * 100n) / 30000000n),
    });
  assert.throws(() => billState({ ...bill, paidStroops: '30000001' }));
  assert.throws(() => validateRelease({ network: 'mainnet' }));
});
