import { formatCents as formatCentsI18n, t } from './i18n.js';

export const MAX_TESTNET_BILLS = 64;

export function billLabels(values) {
  if (!Array.isArray(values) || values.length === 0)
    throw Error(t('needOneBill'));
  const seen = new Set();
  return values.map((value) => {
    const label = typeof value === 'string' ? value.trim() : '';
    if (!label || label.length > 64) throw Error(t('billNameLength'));
    const canonical = label.normalize('NFC').toLowerCase();
    if (seen.has(canonical)) throw Error(t('billNameUnique'));
    seen.add(canonical);
    return label;
  });
}

export function billRanking(needs, tally) {
  const rows = needs.map((label, index) => ({ label, index, credits: tally[index] }));
  rows.sort((a, b) => b.credits - a.credits || a.index - b.index);
  let rank = 0;
  for (let i = 0; i < rows.length; i++) {
    if (!i || rows[i].credits !== rows[i - 1].credits) rank = i + 1;
    rows[i].rank = rank;
  }
  return rows;
}

export const formatCents = (cents) => formatCentsI18n(cents);

// Accepts both decimal conventions: 123,45 / 1.234,56 (pt-BR) and
// 123.45 / 1,234.56 (en, zh-CN). When both separators are present, the
// last one is the decimal separator; a lone separator followed by 1-2
// digits is decimal, followed by exactly 3 digits in groups is thousands.
function parseAmount(text) {
  const raw = String(text || '').trim();
  if (!raw) return null;
  if (!/^[\d.,\s]+$/.test(raw)) return null;
  const compact = raw.replace(/\s/g, '');
  const lastDot = compact.lastIndexOf('.');
  const lastComma = compact.lastIndexOf(',');
  let intPart, fracPart;
  if (lastDot >= 0 && lastComma >= 0) {
    if (lastDot > lastComma) {
      intPart = compact.slice(0, lastDot).replaceAll(',', '');
      fracPart = compact.slice(lastDot + 1);
    } else {
      intPart = compact.slice(0, lastComma).replaceAll('.', '');
      fracPart = compact.slice(lastComma + 1);
    }
  } else if (lastComma >= 0) {
    // A lone comma is a decimal separator (pt-BR). Three digits after it
    // is not a valid amount ("22,999" must fail, as the tests pin down).
    const tail = compact.slice(lastComma + 1);
    if (!/^\d{1,2}$/.test(tail)) return null;
    intPart = compact.slice(0, lastComma);
    fracPart = tail;
  } else if (lastDot >= 0) {
    const tail = compact.slice(lastDot + 1);
    if (/^\d{3}$/.test(tail) && /^(\d{1,3})(\.\d{3})+$/.test(compact)) {
      intPart = compact.replaceAll('.', '');
      fracPart = '';
    } else {
      intPart = compact.slice(0, lastDot);
      fracPart = tail;
    }
  } else {
    intPart = compact;
    fracPart = '';
  }
  if (!/^\d+$/.test(intPart) || !/^\d{0,2}$/.test(fracPart)) return null;
  return Number(intPart) * 100 + Number((fracPart || '').padEnd(2, '0'));
}

export function privateBill(amount, dueDate) {
  const cents = parseAmount(amount);
  if (amount && String(amount).trim() && cents === null)
    throw Error(t('amountExample'));
  if (cents !== null && (!Number.isSafeInteger(cents) || cents <= 0))
    throw Error(t('amountPositive'));
  if (dueDate) {
    const date = new Date(dueDate + 'T00:00:00Z');
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(dueDate) ||
      Number.isNaN(date.getTime()) ||
      date.toISOString().slice(0, 10) !== dueDate
    )
      throw Error(t('dueValid'));
  }
  return { cents, dueDate: dueDate || '', paid: false };
}

export function recordPayment(circle, index, paid) {
  if (
    circle.open ||
    !Number.isInteger(index) ||
    index < 0 ||
    index >= circle.needs.length
  )
    throw Error(t('closeBeforePaid'));
  const bills = [...(circle.privateBills || [])];
  bills[index] = { ...bills[index], paid };
  return bills;
}
