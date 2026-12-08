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
import vilaHq from './assets/vila-hq.svg';
import { billState, formatXlm, parseXlm, validateRelease } from './amounts.js';
import {
  EVIDENCE_URL,
  appError,
  decimalSeparator,
  t,
  useLanguage,
} from './i18n.js';
import LanguageSelector from './LanguageSelector.jsx';
import './payments.css';

const ledger = () => import('./stellar.js');
const explorer = 'https://stellar.expert/explorer/testnet';
const releaseUrl = new URL(
  import.meta.env.BASE_URL + 'payments/release.json',
  document.baseURI,
).href;
const sessionKey = 'lifeline.testnet.payments.v1';
const compact = (address) => address.slice(0, 8) + '…' + address.slice(-8);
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
// Only translated application errors are shown; raw RPC text never leaks.
function failure(error, fallback) {
  return error?.isAppError && error.message ? error.message : fallback;
}
function WalletPanel({ wallet, busy, activate }) {
  return wallet ? (
    <div className="pay-wallet ready">
      <Wallet size={17} />
      <span>
        {t('wallet.test')}
        <code>{compact(wallet)}</code>
      </span>
      <a
        href={explorer + '/account/' + wallet}
        target="_blank"
        rel="noreferrer"
        aria-label={t('wallet.view')}
      >
        <ExternalLink size={15} />
      </a>
    </div>
  ) : (
    <div className="pay-wallet">
      <Wallet size={21} />
      <div>
        <strong>{t('wallet.demo')}</strong>
        <small>{t('wallet.demoNote')}</small>
      </div>
      <button
        type="button"
        className="pay-secondary"
        disabled={busy}
        onClick={activate}
      >
        {t('wallet.activate')}
      </button>
    </div>
  );
}
function Receipts({ release, local }) {
  const entries = [
    ...local.map((r) => ({
      ...r,
      title: t('receipts.yours', { amount: formatXlm(r.amount) }),
    })),
    ...(release?.transactions || [])
      .filter((r) => r.status === 'SUCCESS' && /^[0-9a-f]{64}$/.test(r.hash))
      .map((r) => ({
        ...r,
        title: t('receipt.label.' + r.label) || r.method || r.label,
      })),
  ];
  return (
    <section className="pay-panel pay-receipts" aria-label={t('receipts.title')}>
      <div className="pay-panel-title">
        <div>
          <span className="pay-kicker">{t('receipts.kicker')}</span>
          <h2>{t('receipts.title')}</h2>
        </div>
        {release && (
          <a href={releaseUrl} target="_blank" rel="noreferrer">
            {t('receipts.data')} <ExternalLink size={14} />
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
                aria-label={t('receipts.openTx') + r.title}
              >
                <ArrowUpRight size={18} />
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <p>{t('receipts.empty')}</p>
      )}
    </section>
  );
}

export default function Payments() {
  useLanguage();
  const [release, setRelease] = useState(null);
  const [bills, setBills] = useState([]);
  const [selected, setSelected] = useState(null);
  const [amount, setAmount] = useState('');
  const [live, setLive] = useState(false);
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState('');
  const [preflight, setPreflight] = useState(false);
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
        throw appError('receiptsUnavailable', 'error.receiptsUnavailable');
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
          snapshot ? t('notice.snapshot') : t('notice.loadFailed'),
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
    setPreflight(false);
    try {
      await action();
    } catch (error) {
      if (error?.code === 'exceedsOpen' || error?.code === 'exceedsLive')
        setPreflight(true);
      setNotice(
        failure(
          error,
          session().pending ? t('notice.pending') : t('notice.offline'),
        ),
      );
    } finally {
      working.current = false;
      setBusy('');
    }
  }
  function activate() {
    run(t('busy.activating'), async () => {
      const api = await ledger();
      if (!walletRef.current) walletRef.current = api.makeWallet();
      await api.fundWallet(walletRef.current);
      setWallet(walletRef.current.publicKey());
      setNotice(t('notice.walletReady'));
    });
  }
  async function finish(result, entry) {
    if (result.status === 'PENDING') {
      setNotice(t('notice.sent'));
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
      setNotice(t('notice.confirmed'));
    } else {
      persist((s) => ({ ...s, pending: null }));
      await refresh();
      setNotice(
        result.status === 'EXPIRED' ? t('notice.expired') : t('notice.failed'),
      );
    }
  }
  function contribute(e) {
    e.preventDefault();
    run(t('busy.sending'), async () => {
      if (session().pending?.contractId === release?.contractId)
        throw appError('pendingTx', 'error.pendingTx');
      const value = parseXlm(amount);
      if (!live || !wallet || !active || value > state.remaining)
        throw appError('exceedsOpen', 'error.exceedsOpen');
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
    run(t('busy.checking'), async () => {
      const entry = session().pending;
      if (entry) await finish(await (await ledger()).confirm(entry, 3), entry);
    });
  }
  const selectedStatus = state?.status;
  const leaders = ranking?.rows.filter((row) => row.rank === 1) || [];
  // Bill labels are family data: matched by exact label, never translated.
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
    setPreflight(false);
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
          <div className="pay-bar-right">
            <LanguageSelector />
            <a className="pay-nav" href="#vila">
              {t('app.openVillage')} <ArrowUpRight size={16} />
            </a>
          </div>
        </div>
      </header>
      <div className="pay-inner pay-content">
        <section className="pay-hero">
          <div className="pay-hero-copy">
            <span className="pay-kicker">
              <Radio size={14} /> {t('hero.kicker')}
            </span>
            <h1>{t('hero.title')}</h1>
            <p>{t('hero.text')}</p>
            <span className="pay-test">
              <CircleDollarSign size={16} /> {t('hero.test')}
            </span>
          </div>
          <div
            className="pay-art"
            role="img"
            aria-label="Lia and Nico, neighbours from Vila Estelar, turning a pile of bills into a plan."
            style={{ backgroundImage: 'url(' + vilaHq + ')' }}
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
                    ? t('priority.one')
                    : t('priority.tie')) +
                  leaders.map((row) => row.label).join(' · ')
                : t('priority.none')}
            </strong>
            <small>
              {ranking
                ? t('priority.votes', {
                    name: ranking.name,
                    credits: ranking.rows[0].credits,
                  })
                : t('priority.empty')}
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
                    {t('priority.viewPublished')}
                    {bill.label} <ChevronRight size={14} />
                  </button>
                ))}
              </div>
            )}
          </div>
          <a href="#vila">
            {t('priority.openVoting')} <ArrowRight size={16} />
          </a>
        </section>
        <div className="pay-columns">
          <section className="pay-panel">
            <div className="pay-panel-title">
              <div>
                <span className="pay-kicker">{t('bills.kicker')}</span>
                <h2>{t('bills.title')}</h2>
              </div>
              <button
                className="pay-refresh"
                disabled={loading || !!busy}
                onClick={() => {
                  setNotice('');
                  setPreflight(false);
                  refresh();
                }}
                aria-label={t('bills.refresh')}
              >
                <RefreshCw size={18} />
              </button>
            </div>
            <p className="pay-source">
              {loading
                ? t('bills.loading')
                : live
                  ? t('bills.live')
                  : t('bills.snapshot')}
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
                      setPreflight(false);
                    }}
                  >
                    <span className="pay-row-main">
                      <strong>{b.label}</strong>
                      <span className={'pay-chip s-' + row.statusKey}>
                        {row.status}
                      </span>
                    </span>
                    <span className="pay-track">
                      <i style={{ width: row.percent + '%' }} />
                    </span>
                    <span className="pay-row-foot">
                      <span>
                        {t('bills.of', {
                          paid: formatXlm(b.paidStroops),
                          goal: formatXlm(b.goalStroops),
                        })}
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
                {t('bills.contract')} <ExternalLink size={14} />
              </a>
            )}
          </section>
          <section
            className="pay-panel pay-contribute"
            ref={paymentForm}
            tabIndex={-1}
          >
            <span className="pay-kicker">{t('contribute.kicker')}</span>
            <h2>{active?.label || t('contribute.title')}</h2>
            {active && (
              <>
                <div className="pay-due">
                  <span>{t('contribute.due')}</span>
                  <strong>
                    {formatXlm(state.remaining)} <small>XLM</small>
                  </strong>
                </div>
                <div className="pay-recipient">
                  <span>{t('contribute.recipient')}</span>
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
                        {t('contribute.amount')}
                        <input
                          inputMode="decimal"
                          name="contribution"
                          placeholder={'0' + decimalSeparator() + '00'}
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
                        {t('contribute.send')} <ArrowRight size={18} />
                      </button>
                    </form>
                  </>
                ) : (
                  <div className="pay-done">
                    <Check size={18} /> {selectedStatus}
                    {t('contribute.done')}
                  </div>
                )}
              </>
            )}
          </section>
        </div>
        {(busy || notice || pending) && (
          <div className="pay-notice" role="status" aria-live="polite">
            {busy || notice}
            {preflight && (
              <div className="pay-preflight">
                <strong>{t('preflight.title')}</strong>
                <p>{t('preflight.text')}</p>
                <a href={EVIDENCE_URL} target="_blank" rel="noreferrer">
                  {t('preflight.link')} <ExternalLink size={14} />
                </a>
              </div>
            )}
            {pending && (
              <div>
                <a
                  href={explorer + '/tx/' + pending.hash}
                  target="_blank"
                  rel="noreferrer"
                >
                  {t('action.viewSend')} <ExternalLink size={14} />
                </a>
                <button
                  className="pay-secondary"
                  disabled={!!busy}
                  onClick={checkPending}
                >
                  {t('action.checkSend')}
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
