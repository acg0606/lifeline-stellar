import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronRight,
  CircleDollarSign,
  ExternalLink,
  Landmark,
  Radio,
  RefreshCw,
  Wallet,
  Waves,
} from 'lucide-react';
import { billRanking } from '../game/bills';
import { load } from '../game/store';
import harbor from '../assets/harbor.webp';
import { billState, formatXlm, parseXlm, validateRelease } from './amounts.js';
import './payments.css';

const ledger = () => import('./stellar.js');
const explorer = 'https://stellar.expert/explorer/testnet';
const releaseUrl = new URL(
  import.meta.env.BASE_URL + 'payments/release.json',
  document.baseURI,
).href;
const sessionKey = 'lifeline.testnet.payments.v1';
const compact = (address) => address.slice(0, 8) + '…' + address.slice(-8);
const labels = {
  'open-bill-1': 'Cadastro da conta de energia',
  'open-bill-2': 'Cadastro de medicamentos',
  'partial-payment': 'Contribuição parcial',
  'final-payment': 'Quitação do saldo',
  deploy: 'Implantação do contrato',
  'upload-wasm': 'Publicação do código do contrato',
};
function session() {
  try {
    return JSON.parse(sessionStorage.getItem(sessionKey) || '{}');
  } catch {
    return {};
  }
}
function localRanking() {
  try {
    const circle = load().own;
    if (!circle || !circle.tally?.some((v) => v > 0)) return null;
    return { name: circle.name, rows: billRanking(circle.needs, circle.tally) };
  } catch {
    return null;
  }
}
function failure(error, fallback) {
  const message = error?.message || '';
  return /^(O |A |Use |Conta |Saldo )/.test(message) && message.length <= 180
    ? message
    : fallback;
}
function WalletPanel({ wallet, busy, activate }) {
  return wallet ? (
    <div className="pay-wallet ready">
      <Wallet size={17} />
      <span>
        Carteira de teste · <code>{compact(wallet)}</code>
      </span>
      <a
        href={explorer + '/account/' + wallet}
        target="_blank"
        rel="noreferrer"
        aria-label="Ver carteira na testnet"
      >
        <ExternalLink size={15} />
      </a>
    </div>
  ) : (
    <div className="pay-wallet">
      <Wallet size={21} />
      <div>
        <strong>Carteira de demonstração</strong>
        <small>O Friendbot fornece XLM de teste. A chave fica nesta aba.</small>
      </div>
      <button
        type="button"
        className="pay-secondary"
        disabled={busy}
        onClick={activate}
      >
        Ativar carteira
      </button>
    </div>
  );
}
function Receipts({ release, local }) {
  const entries = [
    ...local.map((r) => ({
      ...r,
      title: 'Sua contribuição · ' + formatXlm(r.amount) + ' XLM',
    })),
    ...(release?.transactions || [])
      .filter((r) => r.status === 'SUCCESS' && /^[0-9a-f]{64}$/.test(r.hash))
      .map((r) => ({ ...r, title: labels[r.label] || r.method || r.label })),
  ];
  return (
    <section className="pay-panel pay-receipts" aria-label="Recibos da testnet">
      <div className="pay-panel-title">
        <div>
          <span className="pay-kicker">SOROBAN</span>
          <h2>Recibos da testnet</h2>
        </div>
        {release && (
          <a href={releaseUrl} target="_blank" rel="noreferrer">
            Dados da rodada <ExternalLink size={14} />
          </a>
        )}
      </div>
      {entries.length ? (
        <ul>
          {entries.map((r) => (
            <li key={r.hash}>
              <div>
                <strong>
                  {r.title}
                  {r.amountStroops
                    ? ' · ' + formatXlm(r.amountStroops) + ' XLM'
                    : ''}
                </strong>
                <small>
                  Ledger {r.ledger} · {compact(r.hash)}
                </small>
              </div>
              <a
                href={explorer + '/tx/' + r.hash}
                target="_blank"
                rel="noreferrer"
                aria-label={'Abrir transação ' + r.title}
              >
                <ArrowUpRight size={18} />
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <p>Os recibos confirmados aparecerão aqui quando a rodada carregar.</p>
      )}
    </section>
  );
}

export default function Payments() {
  const [release, setRelease] = useState(null);
  const [bills, setBills] = useState([]);
  const [selected, setSelected] = useState(null);
  const [amount, setAmount] = useState('');
  const [live, setLive] = useState(false);
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);
  const [wallet, setWallet] = useState('');
  const [saved, setSaved] = useState(session);
  const [ranking] = useState(localRanking);
  const walletRef = useRef(null);
  const working = useRef(false);
  const wave = useRef(0);
  const active = bills.find((b) => b.id === selected);
  const pending =
    saved.pending?.contractId === release?.contractId ? saved.pending : null;
  const receipts = (saved.receipts || []).filter(
    (r) => r.contractId === release?.contractId,
  );
  const state = active ? billState(active) : null;
  function persist(edit) {
    const updated = edit(session());
    sessionStorage.setItem(sessionKey, JSON.stringify(updated));
    setSaved(updated);
  }
  async function refresh() {
    const id = ++wave.current;
    setLoading(true);
    setLive(false);
    let snapshot;
    try {
      const response = await fetch(releaseUrl, { cache: 'no-store' });
      if (!response.ok)
        throw Error('O arquivo de recibos da testnet está indisponível.');
      snapshot = validateRelease(await response.json());
      if (id !== wave.current) return;
      setRelease(snapshot);
      setBills(snapshot.bills);
      setSelected((previous) =>
        snapshot.bills.some((b) => b.id === previous)
          ? previous
          : (
              snapshot.bills.find((b) => billState(b).remaining > 0n) ||
              snapshot.bills[0]
            ).id,
      );
      const now = await (await ledger()).balances(snapshot);
      if (id !== wave.current) return;
      setBills(now);
      setLive(true);
    } catch (error) {
      if (id === wave.current)
        setNotice(
          snapshot
            ? 'Exibindo o saldo registrado nos recibos. Atualize para consultar o saldo ao vivo e contribuir.'
            : 'Ainda não foi possível carregar os dados desta rodada. Tente atualizar.',
        );
    } finally {
      if (id === wave.current) setLoading(false);
    }
  }
  useEffect(() => {
    refresh();
    return () => {
      ++wave.current;
    };
  }, []);
  async function run(message, action) {
    if (working.current) return;
    working.current = true;
    setBusy(message);
    setNotice('');
    try {
      await action();
    } catch (error) {
      setNotice(
        failure(
          error,
          session().pending
            ? 'O envio aguarda confirmação. Confira a transação antes de tentar de novo.'
            : 'A testnet não respondeu. Atualize os saldos e tente novamente.',
        ),
      );
    } finally {
      working.current = false;
      setBusy('');
    }
  }
  function activate() {
    run('Ativando a carteira com o Friendbot…', async () => {
      const api = await ledger();
      if (!walletRef.current) walletRef.current = api.makeWallet();
      await api.fundWallet(walletRef.current);
      setWallet(walletRef.current.publicKey());
      setNotice('Carteira de teste pronta para contribuir.');
    });
  }
  async function finish(result, entry) {
    if (result.status === 'PENDING') {
      setNotice('Enviada. Aguardando o próximo ledger.');
      return;
    }
    if (result.status === 'SUCCESS') {
      persist((s) => ({
        ...s,
        pending: null,
        receipts: [
          { ...entry, ledger: result.ledger },
          ...(s.receipts || []).filter((r) => r.hash !== entry.hash),
        ].slice(0, 30),
      }));
      setAmount('');
      await refresh();
      setNotice('Contribuição confirmada na Stellar Testnet.');
    } else {
      persist((s) => ({ ...s, pending: null }));
      await refresh();
      setNotice(
        result.status === 'EXPIRED'
          ? 'A transação expirou. Confira o saldo antes de um novo envio.'
          : 'A transação falhou na testnet. Confira o saldo antes de tentar novamente.',
      );
    }
  }
  function contribute(e) {
    e.preventDefault();
    run('Enviando e conferindo o ledger…', async () => {
      if (session().pending?.contractId === release?.contractId)
        throw Error('A transação anterior ainda está pendente.');
      const value = parseXlm(amount);
      if (!live || !wallet || !active || value > state.remaining)
        throw Error('O valor precisa caber no saldo aberto.');
      let entry;
      const result = await (
        await ledger()
      ).submit(release, active, value, walletRef.current, (p) => {
        persist((s) => ({ ...s, pending: p }));
        entry = p;
      });
      await finish(result, entry);
    });
  }
  function checkPending() {
    run('Consultando a transação…', async () => {
      const entry = session().pending;
      if (entry) await finish(await (await ledger()).confirm(entry, 3), entry);
    });
  }
  const selectedStatus = state?.status;
  const leaders = ranking?.rows.filter((row) => row.rank === 1) || [];
  const matches = bills.filter((bill) =>
    leaders.some(
      (row) =>
        row.label.localeCompare(bill.label, 'pt-BR', {
          sensitivity: 'accent',
        }) === 0,
    ),
  );
  const paymentForm = useRef(null);
  function showPublished(bill) {
    setSelected(bill.id);
    setAmount('');
    setNotice('');
    paymentForm.current?.scrollIntoView({ block: 'center' });
    paymentForm.current?.focus({ preventScroll: true });
  }
  return (
    <main className="pay-app" id="pagamentos">
      <header className="pay-bar">
        <div className="pay-inner">
          <div className="pay-brand">
            <span>
              <Waves size={24} />
            </span>{' '}
            Lifeline <b>Stellar</b>
          </div>
          <a className="pay-nav" href="#vila">
            Vila Estelar <ArrowUpRight size={16} />
          </a>
        </div>
      </header>
      <div className="pay-inner pay-content">
        <section className="pay-hero">
          <div className="pay-hero-copy">
            <span className="pay-kicker">
              <Radio size={14} /> STELLAR TESTNET
            </span>
            <h1>Apoie uma conta.</h1>
            <p>
              O círculo escolhe as prioridades. Você pode contribuir para uma
              conta, acompanhar o saldo e verificar a transferência ao credor.
            </p>
            <span className="pay-test">
              <CircleDollarSign size={16} /> XLM de teste · sem dinheiro real
            </span>
          </div>
          <div
            className="pay-art"
            aria-hidden="true"
            style={{ backgroundImage: 'url(' + harbor + ')' }}
          />
        </section>
        <section className="pay-priority">
          <span className="pay-icon">
            <Landmark size={22} />
          </span>
          <div>
            <strong>
              {ranking
                ? (leaders.length === 1
                    ? 'Prioridade do seu círculo: '
                    : 'Empate na votação: ') +
                  leaders.map((row) => row.label).join(' · ')
                : 'Priorize suas contas com o círculo'}
            </strong>
            <small>
              {ranking
                ? ranking.name +
                  ' · ' +
                  ranking.rows[0].credits +
                  ' créditos de voto. Os créditos organizam a lista.'
                : 'Cadastre as despesas e vote na Vila. Aqui, escolha uma conta publicada para contribuir em XLM de teste.'}
            </small>
            {matches.length > 0 && (
              <div className="pay-matches">
                {matches.map((bill) => (
                  <button
                    key={bill.id}
                    className="pay-secondary"
                    disabled={!!busy}
                    onClick={() => showPublished(bill)}
                  >
                    Ver conta publicada · {bill.label}{' '}
                    <ChevronRight size={14} />
                  </button>
                ))}
              </div>
            )}
          </div>
          <a href="#vila">
            Abrir votação <ArrowRight size={16} />
          </a>
        </section>
        <div className="pay-columns">
          <section className="pay-panel">
            <div className="pay-panel-title">
              <div>
                <span className="pay-kicker">CONTAS PUBLICADAS</span>
                <h2>Escolha uma conta</h2>
              </div>
              <button
                className="pay-refresh"
                disabled={loading || !!busy}
                onClick={() => {
                  setNotice('');
                  refresh();
                }}
                aria-label="Atualizar saldos"
              >
                <RefreshCw size={18} />
              </button>
            </div>
            <p className="pay-source">
              {loading
                ? 'Consultando a Stellar Testnet…'
                : live
                  ? 'Saldo consultado no contrato'
                  : 'Saldo do registro de evidência'}
            </p>
            <div className="pay-bills">
              {bills.map((b) => {
                const row = billState(b);
                return (
                  <button
                    key={b.id}
                    className={
                      'pay-row ' + (selected === b.id ? 'selected' : '')
                    }
                    aria-pressed={selected === b.id}
                    disabled={!!busy}
                    onClick={() => {
                      setSelected(b.id);
                      setAmount('');
                      setNotice('');
                    }}
                  >
                    <span className="pay-row-main">
                      <strong>{b.label}</strong>
                      <span className={'pay-chip s' + row.status.charAt(0)}>
                        {row.status}
                      </span>
                    </span>
                    <span className="pay-track">
                      <i style={{ width: row.percent + '%' }} />
                    </span>
                    <span className="pay-row-foot">
                      <span>
                        {formatXlm(b.paidStroops)} de {formatXlm(b.goalStroops)}{' '}
                        XLM
                      </span>
                      <ChevronRight size={16} />
                    </span>
                  </button>
                );
              })}
            </div>
            {release && (
              <a
                className="pay-contract"
                href={explorer + '/contract/' + release.contractId}
                target="_blank"
                rel="noreferrer"
              >
                Ver contrato Soroban <ExternalLink size={14} />
              </a>
            )}
          </section>
          <section
            className="pay-panel pay-contribute"
            ref={paymentForm}
            tabIndex={-1}
          >
            <span className="pay-kicker">CONTRIBUIÇÃO EM XLM DE TESTE</span>
            <h2>{active?.label || 'Contribuir'}</h2>
            {active && (
              <>
                <div className="pay-due">
                  <span>Saldo em aberto</span>
                  <strong>
                    {formatXlm(state.remaining)} <small>XLM</small>
                  </strong>
                </div>
                <div className="pay-recipient">
                  <span>Credor na testnet</span>
                  <a
                    href={
                      explorer +
                      '/' +
                      (active.recipient.startsWith('G')
                        ? 'account'
                        : 'contract') +
                      '/' +
                      active.recipient
                    }
                    target="_blank"
                    rel="noreferrer"
                  >
                    <code>{compact(active.recipient)}</code>
                    <ExternalLink size={14} />
                  </a>
                </div>
                {state.remaining > 0n ? (
                  <>
                    <WalletPanel
                      wallet={wallet}
                      busy={!!busy || !live || !!pending}
                      activate={activate}
                    />
                    <form onSubmit={contribute} className="pay-form">
                      <label>
                        Valor da contribuição (XLM)
                        <input
                          inputMode="decimal"
                          name="contribution"
                          placeholder="0,00"
                          required
                          autoComplete="off"
                          disabled={!!busy || !!pending}
                          value={amount}
                          onChange={(e) => setAmount(e.target.value)}
                        />
                      </label>
                      <button
                        className="pay-primary"
                        disabled={
                          !wallet ||
                          !live ||
                          !!busy ||
                          !!pending ||
                          !amount.trim()
                        }
                      >
                        Enviar XLM de teste <ArrowRight size={18} />
                      </button>
                    </form>
                  </>
                ) : (
                  <div className="pay-done">
                    <Check size={18} /> {selectedStatus} · saldo em aberto zero.
                  </div>
                )}
              </>
            )}
          </section>
        </div>
        {(busy || notice || pending) && (
          <div className="pay-notice" role="status" aria-live="polite">
            {busy || notice}
            {pending && (
              <div>
                <a
                  href={explorer + '/tx/' + pending.hash}
                  target="_blank"
                  rel="noreferrer"
                >
                  Ver envio <ExternalLink size={14} />
                </a>
                <button
                  className="pay-secondary"
                  disabled={!!busy}
                  onClick={checkPending}
                >
                  Conferir envio
                </button>
              </div>
            )}
          </div>
        )}
        <Receipts release={release} local={receipts} />
      </div>
    </main>
  );
}
