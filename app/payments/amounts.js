export const XLM_SCALE = 10000000n;

export function parseXlm(text) {
  const match = /^(\d+)(?:[,.](\d{1,7}))?$/.exec(String(text).trim());
  if (!match) throw Error('Use um valor em XLM com até sete casas decimais.');
  const value =
    BigInt(match[1]) * XLM_SCALE + BigInt((match[2] || '').padEnd(7, '0'));
  if (value <= 0n) throw Error('A contribuição precisa ser maior que zero.');
  return value;
}

export function formatXlm(stroops) {
  const amount = BigInt(stroops);
  const fraction = (amount % XLM_SCALE)
    .toString()
    .padStart(7, '0')
    .replace(/0+$/, '');
  return (amount / XLM_SCALE).toString() + (fraction ? ',' + fraction : '');
}

export function billState(bill) {
  const goal = BigInt(bill.goalStroops);
  const paid = BigInt(bill.paidStroops);
  if (goal <= 0n || paid < 0n || paid > goal)
    throw Error('Saldo do contrato inválido.');
  return {
    remaining: goal - paid,
    status: paid === goal ? 'Quitada' : paid ? 'Parcial' : 'Em aberto',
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
    throw Error('O arquivo de recibos da testnet está indisponível.');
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
      throw Error('Conta de teste inválida no arquivo de recibos.');
    billState(bill);
    ids.add(bill.id);
  }
  return data;
}
