export const MAX_TESTNET_BILLS = 64;

export function billLabels(values) {
  if (!Array.isArray(values) || values.length === 0)
    throw Error('Cadastre pelo menos uma conta.');
  const seen = new Set();
  return values.map((value) => {
    const label = typeof value === 'string' ? value.trim() : '';
    if (!label || label.length > 64)
      throw Error('Preencha cada conta com um nome de até 64 caracteres.');
    const canonical = label.normalize('NFC').toLocaleLowerCase('pt-BR');
    if (seen.has(canonical)) throw Error('Dê um nome diferente a cada conta.');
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

const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
export const formatCents = (cents) => currency.format(cents / 100);

export function privateBill(amount, dueDate) {
  const text = String(amount || '').trim();
  let cents = null;
  if (text) {
    const normalized = /^\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?$/.test(text)
      ? text.replaceAll('.', '') : text;
    const parts = /^(\d+)(?:[,.](\d{1,2}))?$/.exec(normalized);
    if (!parts) throw Error('Informe o valor em reais, por exemplo 123,45.');
    cents = Number(parts[1]) * 100 + Number((parts[2] || '').padEnd(2, '0'));
    if (!Number.isSafeInteger(cents) || cents <= 0)
      throw Error('Informe um valor positivo em reais.');
  }
  if (dueDate) {
    const date = new Date(dueDate + 'T00:00:00Z');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dueDate) || Number.isNaN(date.getTime()) ||
        date.toISOString().slice(0, 10) !== dueDate)
      throw Error('Informe um vencimento válido.');
  }
  return { cents, dueDate: dueDate || '', paid: false };
}

export function recordPayment(circle, index, paid) {
  if (circle.open || !Number.isInteger(index) || index < 0 || index >= circle.needs.length)
    throw Error('Encerre a votação antes de marcar a conta no plano.');
  const bills = [...(circle.privateBills || [])];
  bills[index] = { ...bills[index], paid };
  return bills;
}
