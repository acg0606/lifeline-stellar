import assert from 'node:assert/strict';
import test from 'node:test';
import { billLabels, billRanking } from '../app/game/bills.js';

test('aceita uma conta ou uma lista doméstica extensa sem limitar o cadastro local', () => {
  assert.deepEqual(billLabels(['  Luz ']), ['Luz']);
  const all = Array.from({ length: 90 }, (_, i) => 'Conta ' + i);
  assert.deepEqual(billLabels(all), all);
  for (const invalid of [[], ['Água', 'A\u0301GUA '], ['Luz', ''], ['a'.repeat(65)]]) {
    assert.throws(() => billLabels(invalid));
  }
});

test('ordena todas as contas por créditos e mantém o mesmo lugar em caso de empate', () => {
  const needs = ['Luz', 'Mercado', 'Aluguel', 'Água'];
  const tally = [8, 0, 30, 30];
  assert.deepEqual(billRanking(needs, tally).map(({ index, rank }) => [index, rank]),
    [[2, 1], [3, 1], [0, 3], [1, 4]]);
  assert.deepEqual(tally, [8, 0, 30, 30]);
  assert.deepEqual(billRanking(['Luz', 'Água'], [0, 0]).map(row => row.rank), [1, 1]);
});

test('mantém reais, vencimentos e pagamentos somente no plano local do titular', async () => {
  const { privateBill, recordPayment } = await import('../app/game/bills.js');
  const { inviteURL } = await import('../app/game/invite.js');
  const { load, change } = await import('../app/game/store.js');
  const originals = [privateBill('219,50', '2027-02-28'), privateBill('', '')];
  assert.deepEqual(originals[0], { cents: 21950, dueDate: '2027-02-28', paid: false });
  assert.throws(() => privateBill('22,999', ''));
  assert.throws(() => privateBill('0', ''));
  assert.equal(privateBill('1.234,56', '').cents, 123456);
  assert.throws(() => privateBill('', '2027-02-29'));

  const circle = { name: 'Casa', needs: ['Luz','Água'], cycle: 42, root: '1',
    commitments: ['10','11'], salts: ['a','b'], contractId: 'contratoTeste',
    seats: [{ secret: '23', allowance: 100, directions: [0,0], siblings: ['0','2'] }],
    open: false, privateBills: originals };
  assert.throws(() => recordPayment({ ...circle, open: true }, 0, true));
  assert.throws(() => recordPayment(circle, 2, true));
  const storage = new Map();
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: (k) => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, v)
  } });
  try {
    await change(s => ({ ...s, own: { ...circle, privateBills: recordPayment(circle, 0, true) } }));
    const loaded = load().own;
    assert.deepEqual(loaded.privateBills[0], { ...originals[0], paid: true });
    assert.equal(recordPayment(loaded, 0, false)[0].paid, false);
    for (const version of [1, 2]) {
      const url = new URL(inviteURL({ ...loaded, contractVersion: version }, 0, 'https://unit.invalid/'));
      const payload = JSON.parse(Buffer.from(url.hash.slice(9), 'base64url').toString());
      assert.deepEqual(Object.keys(payload).sort(),
        ['v','name','needs','cycle','root','salts','commitments','contractId','seat'].sort());
      assert.equal(payload.v, version);
      assert.deepEqual(payload.needs, circle.needs);
      assert.doesNotMatch(JSON.stringify(payload), /21950|2027|privateBills|dueDate|paid|cents/);
    }
    const old = { ...circle };
    delete old.privateBills;
    assert.equal(recordPayment(old, 1, true)[1].paid, true);
    assert.equal(old.privateBills, undefined);
  } finally {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else delete globalThis.localStorage;
  }
});
