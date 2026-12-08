// Language catalog for the Recovery Payments app.
// Trilingual PT-BR / EN / zh-CN with a persistent selector and ?lang=.
// English is the preferred/default language (Andre, 7 Dec 2026, 21:07):
// the recorded demo is in English and the interface opens in English unless
// the visitor picks another language or shares a ?lang= link.
// Published bill labels ("Conta de energia", "Medicamentos") are family data
// and are NEVER translated: the voting -> payments match is by exact label.
import { useSyncExternalStore } from 'react';

export const LANGS = ['pt-BR', 'en', 'zh-CN'];
export const LANG_LABELS = { 'pt-BR': 'PT', en: 'EN', 'zh-CN': '中文' };
const STORAGE_KEY = 'lifeline.lang';

const catalog = {
  'app.title': {
    'pt-BR': 'Vila Estelar · Pagamentos em XLM de teste',
    en: 'Vila Estelar · Test XLM Payments',
    'zh-CN': '星光村 · 测试 XLM 付款',
  },
  'app.loadingPayments': {
    'pt-BR': 'Abrindo pagamentos…',
    en: 'Opening payments…',
    'zh-CN': '正在打开付款…',
  },
  'app.openPayments': {
    'pt-BR': 'Abrir pagamentos em XLM de teste',
    en: 'Open test XLM payments',
    'zh-CN': '打开测试 XLM 付款',
  },
  'app.openVillage': {
    'pt-BR': 'Vila Estelar',
    en: 'Vila Estelar',
    'zh-CN': '星光村',
  },
  'lang.label': {
    'pt-BR': 'Idioma',
    en: 'Language',
    'zh-CN': '语言',
  },
  'hero.kicker': {
    'pt-BR': 'STELLAR TESTNET',
    en: 'STELLAR TESTNET',
    'zh-CN': 'STELLAR 测试网',
  },
  'hero.title': {
    'pt-BR': 'Apoie uma conta.',
    en: 'Back a bill.',
    'zh-CN': '支持一笔账单。',
  },
  'hero.text': {
    'pt-BR':
      'O círculo escolhe as prioridades. Você pode contribuir para uma conta, acompanhar o saldo e verificar a transferência ao credor.',
    en: 'The circle sets the priorities. You can contribute to a bill, follow the balance, and verify the transfer to the recipient.',
    'zh-CN': '互助圈决定优先顺序。您可以为一笔账单出资、查看余额，并核实给收款人的转账。',
  },
  'hero.test': {
    'pt-BR': 'XLM de teste · sem dinheiro real',
    en: 'Test XLM · no real money',
    'zh-CN': '测试 XLM · 不涉及真钱',
  },
  'priority.one': {
    'pt-BR': 'Prioridade do seu círculo: ',
    en: 'Your circle’s priority: ',
    'zh-CN': '您的互助圈的首选：',
  },
  'priority.tie': {
    'pt-BR': 'Empate na votação: ',
    en: 'Tied in the vote: ',
    'zh-CN': '投票并列：',
  },
  'priority.none': {
    'pt-BR': 'Priorize suas contas com o círculo',
    en: 'Prioritize your bills with the circle',
    'zh-CN': '与互助圈一起确定账单的优先顺序',
  },
  'priority.votes': {
    'pt-BR': '{name} · {credits} créditos de voto. Os créditos organizam a lista.',
    en: '{name} · {credits} voting credits. The credits order the list.',
    'zh-CN': '{name} · {credits} 票。投票决定账单顺序。',
  },
  'priority.empty': {
    'pt-BR':
      'Cadastre as despesas e vote na Vila. Aqui, escolha uma conta publicada para contribuir em XLM de teste.',
    en: 'List the expenses and vote in the Village. Here, pick a published bill to contribute test XLM to.',
    'zh-CN': '在星光村登记支出并投票。在这里，选择一笔已发布的账单，用测试 XLM 出资。',
  },
  'priority.viewPublished': {
    'pt-BR': 'Ver conta publicada · ',
    en: 'See published bill · ',
    'zh-CN': '查看已发布的账单 · ',
  },
  'priority.openVoting': {
    'pt-BR': 'Abrir votação',
    en: 'Open voting',
    'zh-CN': '打开投票',
  },
  'bills.kicker': {
    'pt-BR': 'CONTAS PUBLICADAS',
    en: 'PUBLISHED BILLS',
    'zh-CN': '已发布的账单',
  },
  'bills.title': {
    'pt-BR': 'Escolha uma conta',
    en: 'Choose a bill',
    'zh-CN': '选择一笔账单',
  },
  'bills.refresh': {
    'pt-BR': 'Atualizar saldos',
    en: 'Refresh balances',
    'zh-CN': '刷新余额',
  },
  'bills.loading': {
    'pt-BR': 'Consultando a Stellar Testnet…',
    en: 'Checking the Stellar Testnet…',
    'zh-CN': '正在查询 Stellar 测试网…',
  },
  'bills.live': {
    'pt-BR': 'Saldo consultado no contrato',
    en: 'Balance read from the contract',
    'zh-CN': '余额来自合约查询',
  },
  'bills.snapshot': {
    'pt-BR': 'Saldo do registro de evidência',
    en: 'Balance from the evidence record',
    'zh-CN': '余额来自凭证记录',
  },
  'bills.of': {
    'pt-BR': '{paid} de {goal} XLM',
    en: '{paid} of {goal} XLM',
    'zh-CN': '{paid} / {goal} XLM',
  },
  'bills.contract': {
    'pt-BR': 'Ver contrato Soroban',
    en: 'See Soroban contract',
    'zh-CN': '查看 Soroban 合约',
  },
  'status.open': {
    'pt-BR': 'Em aberto',
    en: 'Open',
    'zh-CN': '待支付',
  },
  'status.partial': {
    'pt-BR': 'Parcial',
    en: 'Partial',
    'zh-CN': '部分支付',
  },
  'status.settled': {
    'pt-BR': 'Quitada',
    en: 'Settled',
    'zh-CN': '已结清',
  },
  'contribute.kicker': {
    'pt-BR': 'CONTRIBUIÇÃO EM XLM DE TESTE',
    en: 'TEST XLM CONTRIBUTION',
    'zh-CN': '测试 XLM 出资',
  },
  'contribute.title': {
    'pt-BR': 'Contribuir',
    en: 'Contribute',
    'zh-CN': '出资',
  },
  'contribute.due': {
    'pt-BR': 'Saldo em aberto',
    en: 'Balance due',
    'zh-CN': '待付余额',
  },
  'contribute.recipient': {
    'pt-BR': 'Credor na testnet',
    en: 'Recipient on testnet',
    'zh-CN': '测试网收款人',
  },
  'contribute.amount': {
    'pt-BR': 'Valor da contribuição (XLM)',
    en: 'Contribution amount (XLM)',
    'zh-CN': '出资金额（XLM）',
  },
  'contribute.send': {
    'pt-BR': 'Enviar XLM de teste',
    en: 'Send test XLM',
    'zh-CN': '发送测试 XLM',
  },
  'contribute.done': {
    'pt-BR': ' · saldo em aberto zero.',
    en: ' · zero balance due.',
    'zh-CN': ' · 待付余额为零。',
  },
  'wallet.demo': {
    'pt-BR': 'Carteira de demonstração',
    en: 'Demo wallet',
    'zh-CN': '演示钱包',
  },
  'wallet.demoNote': {
    'pt-BR': 'O Friendbot fornece XLM de teste. A chave fica nesta aba.',
    en: 'Friendbot provides test XLM. The key stays in this tab.',
    'zh-CN': 'Friendbot 提供测试 XLM。密钥仅保留在此标签页中。',
  },
  'wallet.activate': {
    'pt-BR': 'Ativar carteira',
    en: 'Activate wallet',
    'zh-CN': '激活钱包',
  },
  'wallet.test': {
    'pt-BR': 'Carteira de teste · ',
    en: 'Test wallet · ',
    'zh-CN': '测试钱包 · ',
  },
  'wallet.view': {
    'pt-BR': 'Ver carteira na testnet',
    en: 'See wallet on testnet',
    'zh-CN': '在测试网查看钱包',
  },
  'receipts.kicker': {
    'pt-BR': 'SOROBAN',
    en: 'SOROBAN',
    'zh-CN': 'SOROBAN',
  },
  'receipts.title': {
    'pt-BR': 'Recibos da testnet',
    en: 'Testnet receipts',
    'zh-CN': '测试网收据',
  },
  'receipts.data': {
    'pt-BR': 'Dados da rodada',
    en: 'Round data',
    'zh-CN': '本轮数据',
  },
  'receipts.empty': {
    'pt-BR': 'Os recibos confirmados aparecerão aqui quando a rodada carregar.',
    en: 'Confirmed receipts will appear here once the round loads.',
    'zh-CN': '本轮加载后，确认的收据将显示在这里。',
  },
  'receipts.yours': {
    'pt-BR': 'Sua contribuição · {amount} XLM',
    en: 'Your contribution · {amount} XLM',
    'zh-CN': '您的出资 · {amount} XLM',
  },
  'receipts.openTx': {
    'pt-BR': 'Abrir transação ',
    en: 'Open transaction ',
    'zh-CN': '打开交易 ',
  },
  'receipt.label.open-bill-1': {
    'pt-BR': 'Cadastro da conta de energia',
    en: 'Electricity bill registered',
    'zh-CN': '电费账单已登记',
  },
  'receipt.label.open-bill-2': {
    'pt-BR': 'Cadastro de medicamentos',
    en: 'Medication bill registered',
    'zh-CN': '药品账单已登记',
  },
  'receipt.label.partial-payment': {
    'pt-BR': 'Contribuição parcial',
    en: 'Partial contribution',
    'zh-CN': '部分出资',
  },
  'receipt.label.final-payment': {
    'pt-BR': 'Quitação do saldo',
    en: 'Balance settled',
    'zh-CN': '余额已结清',
  },
  'receipt.label.deploy': {
    'pt-BR': 'Implantação do contrato',
    en: 'Contract deployed',
    'zh-CN': '合约已部署',
  },
  'receipt.label.upload-wasm': {
    'pt-BR': 'Publicação do código do contrato',
    en: 'Contract code published',
    'zh-CN': '合约代码已发布',
  },
  'notice.snapshot': {
    'pt-BR':
      'Exibindo o saldo registrado nos recibos. Atualize para consultar o saldo ao vivo e contribuir.',
    en: 'Showing the balance from the receipts. Refresh to check the live balance and contribute.',
    'zh-CN': '当前显示凭证记录中的余额。请刷新以查询实时余额并出资。',
  },
  'notice.loadFailed': {
    'pt-BR':
      'Ainda não foi possível carregar os dados desta rodada. Tente atualizar.',
    en: 'The round data could not be loaded yet. Try refreshing.',
    'zh-CN': '本轮数据尚未加载。请尝试刷新。',
  },
  'notice.pending': {
    'pt-BR': 'O envio aguarda confirmação. Confira a transação antes de tentar de novo.',
    en: 'The payment is awaiting confirmation. Check the transaction before trying again.',
    'zh-CN': '付款正在等待确认。请先查看交易，再重试。',
  },
  'notice.offline': {
    'pt-BR': 'A testnet não respondeu. Atualize os saldos e tente novamente.',
    en: 'The testnet did not respond. Refresh the balances and try again.',
    'zh-CN': '测试网没有响应。请刷新余额并重试。',
  },
  'notice.walletReady': {
    'pt-BR': 'Carteira de teste pronta para contribuir.',
    en: 'Test wallet ready to contribute.',
    'zh-CN': '测试钱包已就绪，可以出资。',
  },
  'notice.sent': {
    'pt-BR': 'Enviada. Aguardando o próximo ledger.',
    en: 'Sent. Waiting for the next ledger.',
    'zh-CN': '已发送。等待下一个账本。',
  },
  'notice.confirmed': {
    'pt-BR': 'Contribuição confirmada na Stellar Testnet.',
    en: 'Contribution confirmed on the Stellar Testnet.',
    'zh-CN': '出资已在 Stellar 测试网确认。',
  },
  'notice.expired': {
    'pt-BR': 'A transação expirou. Confira o saldo antes de um novo envio.',
    en: 'The transaction expired. Check the balance before sending again.',
    'zh-CN': '交易已过期。请先查看余额，再重新发送。',
  },
  'notice.failed': {
    'pt-BR':
      'A transação falhou na testnet. Confira o saldo antes de tentar novamente.',
    en: 'The transaction failed on testnet. Check the balance before trying again.',
    'zh-CN': '交易在测试网失败。请先查看余额，再重试。',
  },
  'busy.activating': {
    'pt-BR': 'Ativando a carteira com o Friendbot…',
    en: 'Activating the wallet with Friendbot…',
    'zh-CN': '正在通过 Friendbot 激活钱包…',
  },
  'busy.sending': {
    'pt-BR': 'Enviando e conferindo o ledger…',
    en: 'Sending and checking the ledger…',
    'zh-CN': '正在发送并核对账本…',
  },
  'busy.checking': {
    'pt-BR': 'Consultando a transação…',
    en: 'Checking the transaction…',
    'zh-CN': '正在查询交易…',
  },
  'action.viewSend': {
    'pt-BR': 'Ver envio',
    en: 'See payment',
    'zh-CN': '查看付款',
  },
  'action.checkSend': {
    'pt-BR': 'Conferir envio',
    en: 'Check payment',
    'zh-CN': '核对付款',
  },
  'error.decimals': {
    'pt-BR': 'Use um valor em XLM com até sete casas decimais.',
    en: 'Use an XLM amount with up to seven decimal places.',
    'zh-CN': '请输入最多七位小数的 XLM 金额。',
  },
  'error.positive': {
    'pt-BR': 'A contribuição precisa ser maior que zero.',
    en: 'The contribution must be greater than zero.',
    'zh-CN': '出资金额必须大于零。',
  },
  'error.invalidBalance': {
    'pt-BR': 'Saldo do contrato inválido.',
    en: 'Invalid contract balance.',
    'zh-CN': '合约余额无效。',
  },
  'error.receiptsUnavailable': {
    'pt-BR': 'O arquivo de recibos da testnet está indisponível.',
    en: 'The testnet receipts file is unavailable.',
    'zh-CN': '测试网收据文件不可用。',
  },
  'error.invalidBill': {
    'pt-BR': 'Conta de teste inválida no arquivo de recibos.',
    en: 'Invalid test bill in the receipts file.',
    'zh-CN': '收据文件中的测试账单无效。',
  },
  'error.noResponse': {
    'pt-BR': 'O contrato não respondeu à consulta. Atualize os saldos.',
    en: 'The contract did not answer the query. Refresh the balances.',
    'zh-CN': '合约未响应查询。请刷新余额。',
  },
  'error.recipientMismatch': {
    'pt-BR': 'O credor ou o valor cadastrado diverge do registro na testnet.',
    en: 'The recipient or the registered amount differs from the testnet record.',
    'zh-CN': '收款人或登记金额与测试网记录不符。',
  },
  'error.nativeOnly': {
    'pt-BR': 'A conta precisa usar XLM nativo da testnet.',
    en: 'The bill must use native testnet XLM.',
    'zh-CN': '账单必须使用原生测试网 XLM。',
  },
  'error.wrongNetwork': {
    'pt-BR': 'A rede consultada não é a Stellar Testnet.',
    en: 'The network queried is not the Stellar Testnet.',
    'zh-CN': '查询的网络不是 Stellar 测试网。',
  },
  'error.notNative': {
    'pt-BR': 'O contrato não utiliza XLM nativo da testnet.',
    en: 'The contract does not use native testnet XLM.',
    'zh-CN': '该合约不使用原生测试网 XLM。',
  },
  'error.friendbot': {
    'pt-BR': 'O Friendbot não ativou a carteira. Tente novamente em instantes.',
    en: 'Friendbot did not activate the wallet. Try again in a moment.',
    'zh-CN': 'Friendbot 未能激活钱包。请稍后再试。',
  },
  'error.exceedsLive': {
    'pt-BR': 'O valor supera o saldo atual. Atualize a conta e ajuste a contribuição.',
    en: 'The amount exceeds the current balance. Refresh the bill and adjust the contribution.',
    'zh-CN': '金额超过当前余额。请刷新账单并调整出资金额。',
  },
  'error.selfPayment': {
    'pt-BR': 'O doador e o credor precisam ser diferentes.',
    en: 'The donor and the recipient must be different.',
    'zh-CN': '出资人与收款人必须不同。',
  },
  'error.pendingTx': {
    'pt-BR': 'A transação anterior ainda está pendente.',
    en: 'The previous transaction is still pending.',
    'zh-CN': '上一笔交易仍在处理中。',
  },
  'error.exceedsOpen': {
    'pt-BR': 'O valor precisa caber no saldo aberto.',
    en: 'The amount must fit the open balance.',
    'zh-CN': '金额不得超过待付余额。',
  },
  'preflight.title': {
    'pt-BR': 'Por que um valor acima do saldo é recusado?',
    en: 'Why is an amount above the balance rejected?',
    'zh-CN': '为什么超过余额的金额会被拒绝？',
  },
  'preflight.text': {
    'pt-BR':
      'Na rodada registrada, uma tentativa de 2,0000001 XLM foi recusada na simulação (preflight), sem taxa e sem hash: os saldos ficaram iguais. O contrato só aceita valores até o saldo em aberto.',
    en: 'In the recorded round, an attempt of 2.0000001 XLM was rejected in simulation (preflight), with no fee and no hash: the balances stayed the same. The contract only accepts amounts up to the open balance.',
    'zh-CN': '在记录的轮次中，一笔 2.0000001 XLM 的尝试在模拟（preflight）中被拒绝，没有手续费，也没有交易哈希：余额保持不变。合约只接受不超过待付余额的金额。',
  },
  'preflight.link': {
    'pt-BR': 'Ver a evidência do preflight',
    en: 'See the preflight evidence',
    'zh-CN': '查看 preflight 凭证',
  },
};

export const EVIDENCE_URL =
  'https://github.com/acg0606/lifeline-stellar/blob/caatinga/195e5261/evidence/payments/recovery-testnet.json';

export function resolveLang(search = '', stored = null, navigatorLang = '') {
  const fromQuery = new URLSearchParams(search).get('lang');
  if (LANGS.includes(fromQuery)) return fromQuery;
  if (LANGS.includes(stored)) return stored;
  if (navigatorLang?.startsWith('pt')) return 'pt-BR';
  if (navigatorLang?.startsWith('zh')) return 'zh-CN';
  return 'en';
}

let current = resolveLang(
  typeof location !== 'undefined' ? location.search : '',
  typeof localStorage !== 'undefined'
    ? localStorage.getItem(STORAGE_KEY)
    : null,
  typeof navigator !== 'undefined' ? navigator.language : '',
);
// The query param is read at load, so a shared ?lang=en link opens in English.
if (typeof document !== 'undefined') {
  document.documentElement.lang = current;
  document.title = t('app.title');
}
const listeners = new Set();
function emit() {
  listeners.forEach((fn) => fn());
}
export function getLang() {
  return current;
}
export function setLang(lang) {
  if (!LANGS.includes(lang) || lang === current) return;
  current = lang;
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch {}
  try {
    const url = new URL(location.href);
    url.searchParams.set('lang', lang);
    history.replaceState(null, '', url);
    document.documentElement.lang = lang;
    document.title = t('app.title');
  } catch {}
  emit();
}
export function useLanguage() {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => current,
  );
}
export function t(key, vars) {
  const entry = catalog[key];
  if (!entry) return key;
  let text = entry[current] ?? entry.en;
  if (vars)
    for (const [k, v] of Object.entries(vars))
      text = text.replaceAll('{' + k + '}', String(v));
  return text;
}
// Application errors: the UI shows the message only when isAppError is set,
// so translated messages never leak raw RPC text.
export function appError(code, key) {
  const error = new Error(t(key));
  error.isAppError = true;
  error.code = code;
  return error;
}
export function decimalSeparator(lang = current) {
  return lang === 'pt-BR' ? ',' : '.';
}
// Locale-aware amount formatting. Stroops, hashes and IDs are never localized.
export function formatAmount(stroops, lang = current) {
  const amount = BigInt(stroops);
  const scale = 10000000n;
  const fraction = (amount % scale)
    .toString()
    .padStart(7, '0')
    .replace(/0+$/, '');
  return (
    (amount / scale).toString() +
    (fraction ? decimalSeparator(lang) + fraction : '')
  );
}
export function catalogKeys() {
  return Object.keys(catalog);
}
export function catalogHas(lang) {
  return catalogKeys().every((key) => typeof catalog[key][lang] === 'string');
}
