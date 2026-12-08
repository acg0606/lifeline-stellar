import assert from 'node:assert/strict';
import test from 'node:test';
import {
  LANGS,
  appError,
  catalogHas,
  catalogKeys,
  formatAmount,
  getLang,
  resolveLang,
  setLang,
  t,
} from '../app/payments/i18n.js';
import { billState, formatXlm, parseXlm } from '../app/payments/amounts.js';

test('every catalog key exists in pt-BR, en and zh-CN', () => {
  assert.ok(catalogKeys().length > 40);
  for (const lang of LANGS) assert.ok(catalogHas(lang), lang);
});

test('language resolution prefers ?lang=, then storage, then the browser', () => {
  assert.equal(resolveLang('?lang=en', 'pt-BR', 'pt-BR'), 'en');
  assert.equal(resolveLang('?lang=zh-CN', null, 'en-US'), 'zh-CN');
  assert.equal(resolveLang('', 'zh-CN', 'en-US'), 'zh-CN');
  assert.equal(resolveLang('', null, 'zh-TW'), 'zh-CN');
  assert.equal(resolveLang('', null, 'pt-PT'), 'pt-BR');
  assert.equal(resolveLang('?lang=fr', null, 'en-US'), 'en');
});

test('amounts localize the decimal separator and round-trip', () => {
  assert.equal(formatAmount(15000000n, 'pt-BR'), '1,5');
  assert.equal(formatAmount(15000000n, 'en'), '1.5');
  assert.equal(formatAmount(15000000n, 'zh-CN'), '1.5');
  assert.equal(formatAmount(20000001n, 'en'), '2.0000001');
  for (const lang of LANGS) {
    setLang(lang);
    assert.equal(parseXlm(formatXlm(12345678n)), 12345678n);
    assert.equal(parseXlm(formatXlm(10000000n)), 10000000n);
  }
  setLang('pt-BR');
});

test('bill status labels translate but the status key stays stable', () => {
  const bill = { goalStroops: '30000000', paidStroops: '10000000' };
  setLang('pt-BR');
  assert.deepEqual(billState(bill).status, 'Parcial');
  assert.equal(billState(bill).statusKey, 'partial');
  setLang('en');
  assert.equal(billState(bill).status, 'Partial');
  setLang('zh-CN');
  assert.equal(billState(bill).status, '部分支付');
  setLang('pt-BR');
});

test('application errors carry a code and never raw text', () => {
  const error = appError('exceedsOpen', 'error.exceedsOpen');
  assert.equal(error.isAppError, true);
  assert.equal(error.code, 'exceedsOpen');
  assert.equal(error.message, t('error.exceedsOpen'));
  assert.throws(() => parseXlm('abc'), (e) => e.isAppError === true);
});

test('English is the default when nothing else is stored', () => {
  assert.equal(resolveLang('', null, 'en-US'), 'en');
  assert.equal(resolveLang('', null, ''), 'en');
});

test('the language getter reflects the last set language', () => {
  setLang('en');
  assert.equal(getLang(), 'en');
  assert.equal(t('hero.title'), 'Back a bill.');
  setLang('pt-BR');
  assert.equal(t('hero.title'), 'Apoie uma conta.');
});
