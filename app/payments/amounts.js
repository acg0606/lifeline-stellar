import { appError, formatAmount, getLang, t } from './i18n.js';

export const XLM_SCALE = 10000000n;

export function parseXlm(text) {
  const match = /^(\d+)(?:[,.](\d{1,7}))?$/.exec(String(text).trim());
  if (!match) throw appError('decimals', 'error.decimals');
  const value =
    BigInt(match[1]) * XLM_SCALE + BigInt((match[2] || '').padEnd(7, '0'));
  if (value <= 0n) throw appError('positive', 'error.positive');
  return value;
}

// Locale-aware: pt-BR uses "," as decimal separator, en/zh-CN use ".".
// Stroops are never localized.
export function formatXlm(stroops, lang = getLang()) {
  return formatAmount(stroops, lang);
}

export function billState(bill) {
  const goal = BigInt(bill.goalStroops);
  const paid = BigInt(bill.paidStroops);
  if (goal <= 0n || paid < 0n || paid > goal)
    throw appError('invalidBalance', 'error.invalidBalance');
  const statusKey = paid === goal ? 'settled' : paid ? 'partial' : 'open';
  return {
    remaining: goal - paid,
    status: t('status.' + statusKey),
    statusKey,
    percent: Number((paid * 100n) / goal),
  };
}

export function validateRelease(data) {
  if (
    data?.network !== 'testnet' ||
    !/^C[A-Z2-7]{55}$/.test(data.contractId) ||
    !/^C[A-Z2-7]{55}$/.test(data.assetContractId) ||
    !/^G[A-Z2-7]{55}$/.test(data.actors?.admin) ||
    !Array.isArray(data.bills) ||
    !data.bills.length ||
    !Array.isArray(data.transactions)
  )
    throw appError('receiptsUnavailable', 'error.receiptsUnavailable');
  const ids = new Set();
  for (const bill of data.bills) {
    if (
      !Number.isInteger(bill.id) ||
      bill.id < 0 ||
      bill.id > 4294967295 ||
      ids.has(bill.id) ||
      typeof bill.label !== 'string' ||
      !bill.label.trim() ||
      !/^[GC][A-Z2-7]{55}$/.test(bill.recipient) ||
      !/^\d+$/.test(String(bill.goalStroops)) ||
      !/^\d+$/.test(String(bill.paidStroops))
    )
      throw appError('invalidBill', 'error.invalidBill');
    billState(bill);
    ids.add(bill.id);
  }
  return data;
}
