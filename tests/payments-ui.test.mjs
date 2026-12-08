import assert from 'node:assert/strict';
import test from 'node:test';
import {
  parseXlm,
  formatXlm,
  billState,
  validateRelease,
} from '../app/payments/amounts.js';
import { setLang } from '../app/payments/i18n.js';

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
  // Status labels follow the current language; pin pt-BR for these assertions.
  setLang('pt-BR');
  const bill = { goalStroops: '30000000' };
  for (const [paidStroops, remaining, status, statusKey] of [
    ['0', 30000000n, 'Em aberto', 'open'],
    ['10000000', 20000000n, 'Parcial', 'partial'],
    ['30000000', 0n, 'Quitada', 'settled'],
  ])
    assert.deepEqual(billState({ ...bill, paidStroops }), {
      remaining,
      status,
      statusKey,
      percent: Number((BigInt(paidStroops) * 100n) / 30000000n),
    });
  assert.throws(() => billState({ ...bill, paidStroops: '30000001' }));
  assert.throws(() => validateRelease({ network: 'mainnet' }));
});
