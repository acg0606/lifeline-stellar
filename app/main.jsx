import React, { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  ArrowRight,
  Check,
  Coins,
  Copy,
  ExternalLink,
  Flag,
  RefreshCw,
  Share2,
  Sparkles,
} from 'lucide-react';
import {
  createCircle,
  inviteURL,
  nullifier,
  prove,
  readInvite,
} from './game/round';
import { MAX_TESTNET_BILLS, privateBill, recordPayment } from './game/bills';
import { change, load, watch } from './game/store';
import { Home, RoleBar, Score, Steps, Title, Top } from './game/design';
import {
  LOCALES,
  applyLangToDocument,
  getLang,
  setLang,
  t,
} from './game/i18n';
import './style.css';
const Archive = lazy(() => import('./Archive'));
const net = () => import('./game/network');
const hasListVerifier = Object.keys(
  import.meta.glob('/public/kit/verifier-v2.wasm', { query: '?url' }),
).length > 0;
function publicationLimit(circle) {
  if (circle.needs.length > MAX_TESTNET_BILLS)
    return t('limitBills', { max: MAX_TESTNET_BILLS });
  if (circle.contractVersion === 2 && !hasListVerifier)
    return t('limitVerifier');
  return '';
}
const explorer = 'https://stellar.expert/explorer/testnet';
const pageHash = {
  home: 'vila',
  owner: 'beneficiario',
  donor: 'doador',
  archive: 'arquivo',
};
const byHash = () =>
  Object.keys(pageHash).find((k) => '#' + pageHash[k] === location.hash) ||
  (location.hash.startsWith('#entrada=')
    ? 'donor'
    : ['#recibos', '#verificacao'].includes(location.hash)
      ? 'archive'
      : 'home');
function txt(form, key) {
  const s = String(new FormData(form).get(key) || '').trim();
  if (!s || s.length > 64) throw Error(t('fillFields'));
  return s;
}
function Field({ label, name, placeholder, max = 64 }) {
  return (
    <label className="field">
      {label}
      <input
        required
        maxLength={max}
        name={name}
        placeholder={placeholder}
        autoComplete="off"
      />
    </label>
  );
}
function Profile({ role, onSubmit, busy }) {
  return (
    <form className="pane form" onSubmit={onSubmit}>
      <div className="micro">{t('profileKicker')}</div>
      <h2>{t('profileTitle')}</h2>
      <p>{t('profileText')}</p>
      <Field
        label={t('aliasLabel')}
        name="alias"
        placeholder={role === 'owner' ? t('aliasOwnerPh') : t('aliasDonorPh')}
        max={30}
      />
      <button disabled={busy} className="primary">
        {role === 'owner' ? t('registerOwner') : t('registerDonor')}{' '}
        <ArrowRight />
      </button>
    </form>
  );
}
function CircleForm({ onSubmit, busy }) {
  const [fields, setFields] = useState([0, 1]);
  const nextId = useRef(2);
  const focus = useRef(null);
  const form = useRef(null);
  useEffect(() => {
    if (focus.current !== null) {
      form.current?.querySelector('#bill-' + focus.current)?.focus();
      focus.current = null;
    }
  }, [fields]);
  function add() {
    const id = nextId.current++;
    focus.current = id;
    setFields((items) => [...items, id]);
  }
  function remove(id, index) {
    focus.current = fields[index + 1] ?? fields[index - 1];
    setFields((items) => items.filter((item) => item !== id));
  }
  return (
    <form className="pane form" onSubmit={onSubmit} ref={form}>
      <div className="micro">{t('circleKicker')}</div>
      <h2>{t('circleTitle')}</h2>
      <p>{t('circleText')}</p>
      <Field
        label={t('circleName')}
        name="circle"
        placeholder={t('circleNamePh')}
      />
      <fieldset className="bill-fields" disabled={busy}>
        <legend>{t('billsLegend')}</legend>
        <p className="fine">{t('billsFine')}</p>
        {fields.map((id, index) => (
          <div className="bill-entry" key={id}>
            <div className="bill-row">
              <label className="field">
                {t('billLabel', { n: index + 1 })}
                <input
                  id={'bill-' + id}
                  name="bill"
                  maxLength={64}
                  required
                  autoComplete="off"
                  placeholder={[t('billPh0'), t('billPh1'), t('billPh2')][index]}
                />
              </label>
              {fields.length > 1 && (
                <button
                  type="button"
                  className="plain"
                  aria-label={t('removeBillAria', { n: index + 1 })}
                  onClick={() => remove(id, index)}
                >
                  {t('removeBill')}
                </button>
              )}
            </div>
            <div className="bill-details">
              <label className="field">
                {t('amountLabel')}
                <input
                  name="billAmount"
                  inputMode="decimal"
                  autoComplete="off"
                  aria-label={t('amountAria', { n: index + 1 })}
                  placeholder="0,00"
                />
              </label>
              <label className="field">
                {t('dueLabel')}
                <input
                  name="billDue"
                  type="date"
                  aria-label={t('dueAria', { n: index + 1 })}
                />
              </label>
            </div>
          </div>
        ))}
        <button type="button" className="secondary" onClick={add}>
          {t('addBill')}
        </button>
      </fieldset>
      <button className="primary" disabled={busy}>
        {t('openVote')} <Flag />
      </button>
    </form>
  );
}
function Route({ c, selected, onSelect, busy }) {
  return (
    <button
      className={'route ' + (selected ? 'active' : '')}
      disabled={busy}
      onClick={onSelect}
    >
      <span>
        <strong>{c.name}</strong>
        <small>
          {c.network === 'testnet' ? t('routeTestnet') : t('routeLocal')} ·{' '}
          {c.open ? t('routeOpen') : t('routeClosed')}
        </small>
      </span>
      {selected ? <Check /> : <ArrowRight />}
    </button>
  );
}
function Pledge({ seat, busy, submit }) {
  return (
    <form
      className="pane form"
      onSubmit={(e) => {
        e.preventDefault();
        submit(Number(new FormData(e.currentTarget).get('pledge')));
      }}
    >
      <div className="micro">
        <Coins /> {t('pledgeKicker')}
      </div>
      <h2>{t('pledgeTitle')}</h2>
      <p>{t('pledgeText', { allowance: seat.allowance })}</p>
      <label className="field number">
        {t('pledgeLabel')}
        <input
          type="number"
          name="pledge"
          min="1"
          max={seat.allowance}
          defaultValue="25"
          required
          step="1"
        />
      </label>
      <button className="primary aqua" disabled={busy}>
        {t('reserveBtn')} <ArrowRight />
      </button>
    </form>
  );
}
function VoteForm({ circle, pledge, busy, submit, revise }) {
  const [choice, setChoice] = useState(0),
    [weight, setWeight] = useState(pledge);
  return (
    <form
      className="pane form"
      onSubmit={(e) => {
        e.preventDefault();
        submit(choice, Number(weight));
      }}
    >
      <div className="micro">
        <Coins /> {t('voteKicker')}
      </div>
      <h2>{t('voteTitle')}</h2>
      <p>{t('voteText', { pledge })}</p>
      <fieldset disabled={busy}>
        <legend>{t('voteLegend')}</legend>
        <div className="options">
          {circle.needs.map((n, i) => (
            <label className={choice === i ? 'picked' : ''} key={i}>
              <input
                type="radio"
                name="choice"
                checked={i === choice}
                onChange={() => setChoice(i)}
              />
              <span>{n}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <label className="field number">
        {t('weightLabel')}{' '}
        <input
          type="number"
          min="1"
          max={pledge}
          required
          step="1"
          value={weight}
          onChange={(e) => setWeight(e.target.value)}
        />
      </label>
      <button className="primary aqua" disabled={busy}>
        {t('confirmVote')} <ArrowRight />
      </button>
      <button type="button" className="plain" onClick={revise} disabled={busy}>
        {t('changeReserve')}
      </button>
    </form>
  );
}
function App() {
  const [data, setData] = useState(load),
    [screen, setScreen] = useState(byHash),
    [lang, setLangState] = useState(getLang);
  const [target, setTarget] = useState(''),
    [busy, setBusy] = useState(''),
    [msg, setMsg] = useState(null),
    [invite, setInvite] = useState(''),
    [seatIndex, setSeatIndex] = useState(1),
    [confirm, setConfirm] = useState(false),
    [newCircle, setNewCircle] = useState(false);
  const lock = useRef(false),
    audio = useRef(null);
  const owner = screen === 'owner';
  const selected = owner
    ? 'own'
    : target && data[target]
      ? target
      : data.incoming
        ? 'incoming'
        : data.own
          ? 'own'
          : data.example
            ? 'example'
            : '';
  const circle = data[selected];
  const seat = circle?.seat || circle?.seats?.[0];
  const seatTag = seat && nullifier(circle, seat);
  const pledge = circle?.pledges?.[seatTag] || 0;
  const used = seat && circle?.spent?.includes(seatTag);
  const receipt = circle?.receipts?.find((r) => r.tag === seatTag);
  const blocked = !!busy;
  async function write(edit) {
    const next = await change(edit);
    setData(next);
    return next;
  }
  function chime(enabled = data.sound) {
    if (!enabled) return;
    try {
      const ctx = audio.current || new AudioContext();
      audio.current = ctx;
      ctx.resume().catch(() => {});
      [440, 660].forEach((f, i) => {
        const osc = ctx.createOscillator(),
          g = ctx.createGain(),
          t0 = ctx.currentTime + i * 0.08;
        osc.type = 'square';
        osc.frequency.value = f;
        g.gain.setValueAtTime(0.022, t0);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.11);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + 0.12);
      });
    } catch {}
  }
  function clean() {
    setMsg(null);
    setInvite('');
    setConfirm(false);
    setNewCircle(false);
  }
  function go(s) {
    if (lock.current) return;
    clean();
    chime();
    setScreen(s);
    location.hash = pageHash[s];
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
  async function run(label, task) {
    if (lock.current) return;
    lock.current = true;
    setBusy(label);
    setMsg(null);
    try {
      await task();
    } catch (e) {
      console.warn('Lifeline:', e?.name);
      const text = e?.message || '';
      setMsg({
        error: true,
        text:
          /^[A-ZÀ-Ú][^\n]{0,170}[.!…]$/.test(text) &&
          !text.match(/fetch|network|request|xhr/i)
            ? text
            : t('genericError'),
      });
    } finally {
      lock.current = false;
      setBusy('');
    }
  }
  const note = (text) => setMsg({ text });
  function check(c, old) {
    if (!c || c.cycle !== old.cycle || c.root !== old.root)
      throw Error(t('circleChanged'));
    return c;
  }
  async function patch(k, old, edit) {
    await write((s) => ({ ...s, [k]: { ...check(s[k], old), ...edit(s[k]) } }));
  }
  async function acceptInvite() {
    const hash = location.hash;
    await run(t('checkingInvite'), async () => {
      const c = await readInvite(hash);
      const current = await (await net()).readRound(c);
      await write((s) => ({
        ...s,
        incoming: {
          ...c,
          ...current,
          receipts: s.incoming?.root === c.root ? s.incoming.receipts : [],
          pledges: s.incoming?.root === c.root ? s.incoming.pledges : {},
        },
      }));
      setTarget('incoming');
      setScreen('donor');
      history.replaceState(null, '', '#doador');
      note(t('inviteOk'));
    });
  }
  useEffect(() => watch(setData), []);
  useEffect(() => {
    applyLangToDocument();
    const onLang = (e) => setLangState(e.detail || getLang());
    window.addEventListener('lifeline:lang', onLang);
    return () => window.removeEventListener('lifeline:lang', onLang);
  }, []);
  useEffect(() => {
    function sync() {
      if (location.hash.startsWith('#entrada=')) {
        setScreen('donor');
        acceptInvite();
      } else if (Object.values(pageHash).includes(location.hash.slice(1))) {
        setScreen(byHash());
      }
    }
    sync();
    window.addEventListener('hashchange', sync);
    return () => removeEventListener('hashchange', sync);
  }, []);
  useEffect(() => {
    if (!circle?.contractId || !['donor', 'owner'].includes(screen)) return;
    let stopped = false;
    const update = async () => {
      try {
        const current = await (await net()).readRound(circle);
        if (!stopped && !lock.current)
          await patch(selected, circle, () => current);
      } catch {
        /* manual refresh reports errors */
      }
    };
    update();
    const id = setInterval(update, 30000);
    return () => {
      stopped = true;
      clearInterval(id);
    };
  }, [screen, selected, circle?.contractId, circle?.cycle]);
  function register(e) {
    e.preventDefault();
    const form = e.currentTarget;
    run(t('savingProfile'), async () => {
      const alias = txt(form, 'alias');
      await write((s) => ({ ...s, [screen]: alias }));
      chime();
      note(t('profileSaved'));
    });
  }
  function make(e) {
    e.preventDefault();
    const form = e.currentTarget;
    run(t('preparingCreds'), async () => {
      const fields = new FormData(form);
      const needs = fields.getAll('bill');
      const amounts = fields.getAll('billAmount');
      const dueDates = fields.getAll('billDue');
      const privateBills = needs.map((_, i) => privateBill(amounts[i], dueDates[i]));
      const next = await createCircle({ name: txt(form, 'circle'), needs });
      next.privateBills = privateBills;
      await write((s) => {
        if (s.own?.open) throw Error(t('roundOpen'));
        return { ...s, own: next };
      });
      setNewCircle(false);
      setTarget('own');
      chime();
      note(t('voteOpen'));
    });
  }
  function example() {
    run(t('openingTraining'), async () => {
      const c = await createCircle({
        name: t('trainingName'),
        needs: t('trainingBills'),
        demo: true,
      });
      await write((s) => ({ ...s, example: s.example || c }));
      setTarget('example');
    });
  }
  function live() {
    run(t('connecting'), async () => {
      const limit = publicationLimit(circle);
      if (limit) throw Error(limit);
      await patch('own', circle, (c) => {
        if (c.spent.length || !c.open)
          throw Error(t('publishNeedsOpen'));
        return { network: 'publishing' };
      });
      const result = await (await net()).publish(circle, setBusy);
      await patch('own', circle, () => result);
      chime();
      note(t('published'));
    });
  }
  function refresh() {
    run(t('updatingScore'), async () => {
      const current = await (await net()).readRound(circle);
      await patch(selected, circle, () => current);
      note(t('scoreUpdated'));
    });
  }
  function reserve(amount) {
    run(t('updatingReserve'), async () => {
      if (!Number.isInteger(amount) || amount < 0 || amount > seat.allowance)
        throw Error(t('useUpTo100'));
      await patch(selected, circle, (c) => {
        if (!c.open || c.spent.includes(seatTag))
          throw Error(t('credentialDone'));
        return { pledges: { ...c.pledges, [seatTag]: amount } };
      });
      note(amount ? t('reserveOk') : t('reserveZero'));
    });
  }
  function vote(choice, weight) {
    run(t('proving'), async () => {
      const latest = check(load()[selected], circle);
      if (latest.network === 'publishing')
        throw Error(t('waitPublish'));
      const tag = nullifier(latest, seat);
      if (!latest.open || latest.spent.includes(tag))
        throw Error(t('roundClosedOrUsed'));
      if (!latest.pledges?.[tag] || weight > latest.pledges[tag])
        throw Error(t('voteExceeds'));
      const ballot = await prove(latest, seat, choice, weight);
      let hash = null,
        current = null;
      if (latest.network === 'testnet') {
        hash = await (await net()).cast(latest, ballot, setBusy);
        try {
          current = await (await net()).readRound(latest);
        } catch {}
      }
      await patch(selected, latest, (c) => {
        if (
          !hash &&
          (!c.open || c.network !== 'local' || c.spent.includes(tag))
        )
          throw Error(t('stateChanged'));
        const tally = [...c.tally];
        if (!c.spent.includes(tag)) tally[choice] += weight;
        return {
          ...(current || { tally, spent: [...new Set([...c.spent, tag])] }),
          receipts: [...c.receipts, { tag, choice, weight, hash }],
        };
      });
      chime();
      note(hash ? t('voteConfirmed') : t('proofLocal'));
    });
  }
  function setPaid(index, paid) {
    run(t('savingPlan'), async () => {
      await patch('own', circle, (c) => ({ privateBills: recordPayment(c, index, paid) }));
    });
  }
  function finish() {
    run(t('closingRound'), async () => {
      const current =
        circle.network === 'testnet'
          ? await (await net()).close(circle, setBusy)
          : { open: false };
      await patch('own', circle, () => current);
      setConfirm(false);
      chime();
      note(t('roundClosed'));
    });
  }
  async function share() {
    const value = inviteURL(circle, seatIndex);
    setInvite(value);
    try {
      await navigator.clipboard.writeText(value);
      note(t('inviteCopied'));
    } catch {
      note(t('inviteSelect'));
    }
  }
  const feedback = (
    <div role="status" aria-live="polite">
      {(busy || msg) && (
        <div className={'notice ' + (msg?.error ? 'err' : '')}>
          {busy || msg.text}
        </div>
      )}
    </div>
  );
  return (
    <div className="game">
      <a className="skip-game" href="#main">
        {t('skipContent')}
      </a>
      <Top
        screen={screen}
        go={go}
        busy={blocked}
        sound={data.sound}
        lang={lang}
        onLang={(code) => setLang(code)}
        toggle={() => {
          chime(!data.sound);
          write((s) => ({ ...s, sound: !s.sound }));
        }}
      />
      {screen === 'home' ? (
        <Home go={go} state={data} />
      ) : screen === 'archive' ? (
        <Suspense fallback={<p className="shell">{t('loadingArchive')}</p>}>
          <Archive />
        </Suspense>
      ) : (
        <main className="shell journey" id="main">
          <RoleBar role={screen} go={go} busy={blocked} />
          <Title
            role={screen}
            title={owner ? t('myCircle') : t('supportStation')}
            subtitle={
              owner
                ? data.owner
                  ? t('ownerHello', { name: data.owner })
                  : t('ownerIntro')
                : data.donor
                  ? t('donorHello', { name: data.donor })
                  : t('donorIntro')
            }
          />
          <Steps
            steps={owner ? t('stepsOwner') : t('stepsDonor')}
            index={
              !data[screen]
                ? 0
                : owner
                  ? !circle || newCircle
                    ? 1
                    : circle.open
                      ? 2
                      : 3
                  : !circle || (!used && !pledge)
                    ? 1
                    : used
                      ? 3
                      : 2
            }
          />
          {feedback}
          {location.hash.startsWith('#entrada=') && !busy && (
            <button className="secondary" onClick={acceptInvite}>
              {t('recheckInvite')}
            </button>
          )}
          {!data[screen] ? (
            <Profile role={screen} onSubmit={register} busy={blocked} />
          ) : owner ? (
            !circle || newCircle ? (
              <CircleForm onSubmit={make} busy={blocked} />
            ) : (
              <>
                <div className="section-top">
                  <h2>{circle.name}</h2>
                  <span className="mode">
                    {circle.network === 'testnet'
                      ? 'STELLAR TESTNET'
                      : circle.network === 'publishing'
                        ? t('modePublishing')
                        : t('modeLocal')}
                  </span>
                </div>
                <div className="cols">
                  <Score circle={circle} owner onPaid={setPaid} busy={blocked} />
                  <div className="pane form">
                    <div className="micro">
                      <Share2 /> {t('actionsKicker')}
                    </div>
                    <h2>
                      {circle.open ? t('gatherDonors') : t('missionDone')}
                    </h2>
                    {circle.open ? (
                      <>
                        {circle.network === 'testnet' ? (
                          <>
                            <p>{t('seat1Text')}</p>
                            <label className="field">
                              {t('donorSeat')}
                              <select
                                value={seatIndex}
                                onChange={(e) => {
                                  setSeatIndex(+e.target.value);
                                  setInvite('');
                                }}
                              >
                                {[1, 2, 3].map((i) => (
                                  <option key={i} value={i}>
                                    {t('donorN', { n: i + 1 })}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <button
                              className="primary"
                              onClick={share}
                              disabled={blocked}
                            >
                              <Copy /> {t('copyInvite')}
                            </button>
                            {invite && (
                              <label className="field">
                                {t('privateLink')}
                                <input
                                  readOnly
                                  value={invite}
                                  onFocus={(e) => e.target.select()}
                                />
                              </label>
                            )}
                          </>
                        ) : (
                          <>
                            <p>
                              {t('playAsDonorText', {
                                hint:
                                  publicationLimit(circle) || t('publishHint'),
                              })}
                            </p>
                            {circle.network !== 'publishing' && (
                              <button
                                className="primary"
                                onClick={() => {
                                  setTarget('own');
                                  go('donor');
                                }}
                                disabled={blocked}
                              >
                                {t('playAsDonor')} <ArrowRight />
                              </button>
                            )}
                            {circle.spent.length === 0 && !publicationLimit(circle) && (
                              <button
                                className="secondary"
                                disabled={blocked}
                                onClick={live}
                              >
                                {circle.network === 'publishing'
                                  ? t('resumePublish')
                                  : t('publishBtn')}
                              </button>
                            )}
                          </>
                        )}
                        {circle.network !== 'publishing' &&
                          (confirm ? (
                            <div className="confirm">
                              <p>{t('closeNow')}</p>
                              <button
                                className="secondary"
                                disabled={blocked}
                                onClick={finish}
                              >
                                {t('yesClose')}
                              </button>{' '}
                              <button
                                className="plain"
                                disabled={blocked}
                                onClick={() => setConfirm(false)}
                              >
                                {t('backBtn')}
                              </button>
                            </div>
                          ) : (
                            <button
                              disabled={blocked}
                              className="plain"
                              onClick={() => setConfirm(true)}
                            >
                              {t('closeVote')}
                            </button>
                          ))}
                      </>
                    ) : (
                      <>
                        <p>{t('openAnother')}</p>
                        <button
                          className="primary"
                          onClick={() => {
                            clean();
                            setNewCircle(true);
                          }}
                        >
                          {t('createAnother')} <ArrowRight />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </>
            )
          ) : (
            <>
              <div className="pane form pick">
                <div className="micro">
                  <Flag /> {t('circlesKicker')}
                </div>
                <h2>{t('chooseCircle')}</h2>
                <div className="routes">
                  {['incoming', 'own', 'example']
                    .filter((k) => data[k])
                    .map((k) => (
                      <Route
                        key={k}
                        c={data[k]}
                        selected={selected === k}
                        busy={blocked}
                        onSelect={() => {
                          setTarget(k);
                          setMsg(null);
                        }}
                      />
                    ))}
                </div>
                {!data.example && (
                  <button
                    disabled={blocked}
                    className="secondary"
                    onClick={example}
                  >
                    {t('enterTraining')} <ArrowRight />
                  </button>
                )}
                {!data.incoming && !data.own && (
                  <p>{t('supportOther')}</p>
                )}
              </div>
              {circle && (
                <div className="cols">
                  {circle.network === 'publishing' ? (
                    <div className="pane">
                      <h2>{t('publishingTitle')}</h2>
                      <p>{t('publishingText')}</p>
                    </div>
                  ) : used ? (
                    <div className="pane form success">
                      <div className="micro">
                        <Sparkles /> {t('missionDoneKicker')}
                      </div>
                      <h2>{t('voteRecorded')}</h2>
                      <p>
                        {receipt
                          ? t('voteDestined', {
                              weight: receipt.weight,
                              bill: circle.needs[receipt.choice],
                            })
                          : t('credentialUsed')}
                      </p>
                      <div className="fine">
                        {circle.network === 'testnet'
                          ? t('confirmedTestnet')
                          : t('localReceipt')}
                      </div>
                      {receipt?.hash && (
                        <a
                          className="secondary"
                          href={explorer + '/tx/' + receipt.hash}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {t('openTx')} <ExternalLink />
                        </a>
                      )}
                    </div>
                  ) : circle.open && !pledge ? (
                    <Pledge seat={seat} busy={blocked} submit={reserve} />
                  ) : circle.open ? (
                    <VoteForm
                      key={circle.root}
                      circle={circle}
                      pledge={pledge}
                      revise={() => reserve(0)}
                      busy={blocked}
                      submit={vote}
                    />
                  ) : (
                    <div className="pane">
                      <div className="micro">{t('roundEndKicker')}</div>
                      <h2>{t('voteClosedTitle')}</h2>
                      <p>{t('voteClosedText')}</p>
                    </div>
                  )}
                  <Score circle={circle} />
                </div>
              )}
            </>
          )}
          {circle?.network === 'testnet' && data[screen] && (
            <div className="chain-links">
              <button
                className="secondary"
                onClick={refresh}
                disabled={blocked}
              >
                <RefreshCw /> {t('refreshScore')}
              </button>
              <a
                className="plain"
                href={explorer + '/contract/' + circle.contractId}
                target="_blank"
                rel="noreferrer"
              >
                {t('contractStellar')} <ExternalLink size={14} />
              </a>
            </div>
          )}
        </main>
      )}
      <footer className="shell bottom">
        <span>✦ &nbsp; LIFELINE STELLAR</span>
        <span>{t('fictionalNote')}</span>
        <a
          className="plain"
          href="demo/Vila-Estelar-Demo-Day-EN.pdf"
          target="_blank"
          rel="noreferrer"
        >
          {t('demoDayDeck')} <ExternalLink size={14} />
        </a>
      </footer>
    </div>
  );
}
createRoot(document.getElementById('root')).render(<App />);
