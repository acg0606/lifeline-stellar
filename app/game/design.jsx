import React from 'react';
import {
  ArrowLeft,
  ArrowRight,
  AudioLines,
  BookOpen,
  Flag,
  Gamepad2,
  Map,
  VolumeX,
  Coins,
} from 'lucide-react';
import { billRanking } from './bills';
import { LOCALES, formatCents, formatDueDate, getLang, t } from './i18n';
import heroHq from '../assets/hero-hq.webp';
import liaHq from '../assets/lia-hq.webp';
import nicoHq from '../assets/nico-hq.webp';

export const roles = {
  owner: {
    titleKey: 'roleOwnerTitle',
    actionKey: 'roleOwnerAction',
    descKey: 'roleOwnerDesc',
    img: liaHq,
    code: '01',
  },
  donor: {
    titleKey: 'roleDonorTitle',
    actionKey: 'roleDonorAction',
    descKey: 'roleDonorDesc',
    img: nicoHq,
    code: '02',
  },
};

function rankLabel(rank) {
  const lang = getLang();
  if (lang === 'pt-BR') return rank + 'º';
  if (lang === 'en') {
    const suffix =
      rank % 100 >= 11 && rank % 100 <= 13
        ? 'th'
        : { 1: 'st', 2: 'nd', 3: 'rd' }[rank % 10] || 'th';
    return rank + suffix;
  }
  return '第 ' + rank;
}

export function Avatar({ role }) {
  return (
    <span className={'portrait ' + role}>
      <img src={roles[role].img} alt="" />
    </span>
  );
}
export function Top({ screen, go, sound, toggle, busy, lang, onLang }) {
  return (
    <header className="top">
      <div className="shell top-inner">
        <button
          className="wordmark"
          disabled={busy}
          onClick={() => go('home')}
          aria-label={t('brandHome')}
        >
          <span className="brandtile">
            <Gamepad2 size={23} />
          </span>
          <span>
            Lifeline<small>STELLAR</small>
          </span>
        </button>
        <nav aria-label="Principal">
          <button
            disabled={busy}
            aria-current={screen === 'home' ? 'page' : undefined}
            onClick={() => go('home')}
          >
            <Map /> {t('navVila')}
          </button>
          <button
            disabled={busy}
            aria-current={screen === 'archive' ? 'page' : undefined}
            onClick={() => go('archive')}
          >
            <BookOpen /> {t('navArchive')}
          </button>
        </nav>
        <label className="lang-select">
          <span className="sr-only">{t('langLabel')}</span>
          <select
            value={lang}
            aria-label={t('langLabel')}
            onChange={(e) => onLang(e.target.value)}
          >
            {LOCALES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.label}
              </option>
            ))}
          </select>
        </label>
        <button
          className="audio"
          onClick={toggle}
          aria-pressed={sound}
          aria-label={sound ? t('soundOff') : t('soundOn')}
        >
          {sound ? <AudioLines /> : <VolumeX />}
        </button>
      </div>
    </header>
  );
}
export function Home({ go, state }) {
  return (
    <main id="main" className="shell home">
      <div className="landscape">
        <img className="scene" src={heroHq} alt={t('heroAlt')} />
        <div className="vignette" />
        <div className="hud">
          <span className="lamp" /> {t('mapLabel')}
        </div>
        <div className="land-copy">
          <div className="world">
            <i /> {t('portLabel')}
          </div>
          <h1>
            Vila
            <br />
            <em>Estelar</em>
          </h1>
          <p>{t('heroText')}</p>
        </div>
        <div className="coords" aria-hidden="true">
          <span>✦</span> {t('coordsLabel')}
        </div>
      </div>
      <section className="roles-section">
        <div className="roles-heading">
          <div>
            <div className="micro">
              <Gamepad2 /> {t('selectKicker')}
            </div>
            <h2>{t('chooseRole')}</h2>
          </div>
          <span className="role-count" aria-hidden="true">
            01 <i /> 02
          </span>
        </div>
        <div className="role-grid">
          {Object.entries(roles).map(([id, r]) => (
            <button
              key={id}
              className={'role-card ' + id}
              onClick={() => go(id)}
            >
              <Avatar role={id} />
              <span className="role-text">
                <small>{t('playerCode', { code: r.code })}</small>
                <strong>{t(r.titleKey)}</strong>
                <span>{t(r.descKey)}</span>
                <b>
                  {state[id]
                    ? t('continueAs', { role: t(r.titleKey).toLowerCase() })
                    : t(r.actionKey)}{' '}
                  <ArrowRight size={15} />
                </b>
              </span>
            </button>
          ))}
        </div>
      </section>
    </main>
  );
}
export function RoleBar({ role, go, busy }) {
  return (
    <div className="rolebar">
      <button disabled={busy} className="back" onClick={() => go('home')}>
        <ArrowLeft size={16} /> {t('backVila')}
      </button>
      <div className="switcher" aria-label={t('switchView')}>
        {Object.entries(roles).map(([id, r]) => (
          <button
            key={id}
            className={id === role ? 'selected ' + id : ''}
            aria-pressed={role === id}
            disabled={busy}
            onClick={() => go(id)}
          >
            {t(r.titleKey)}
          </button>
        ))}
      </div>
    </div>
  );
}
export function Title({ role, title, subtitle }) {
  return (
    <div className={'journey-title ' + role}>
      <Avatar role={role} />
      <div>
        <div className="micro">
          {t('roleView', { role: t(roles[role].titleKey).toUpperCase() })}
        </div>
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>
    </div>
  );
}
export function Steps({ steps, index }) {
  return (
    <ol className="steps" aria-label="Progresso">
      {steps.map((step, i) => (
        <li
          className={i < index ? 'done' : i === index ? 'current' : ''}
          key={step}
          aria-current={i === index ? 'step' : undefined}
        >
          <span>{i < index ? '✓' : i + 1}</span>
          {step}
        </li>
      ))}
    </ol>
  );
}
export function Score({ circle: c, owner = false, onPaid, busy }) {
  const rows = billRanking(c.needs, c.tally);
  const total = rows.reduce((sum, row) => sum + row.credits, 0);
  const leaders = total ? rows.filter((row) => row.rank === 1) : [];
  return (
    <div className="pane scores-pane">
      <div className="micro">
        <Flag /> {t('priorityKicker')}
      </div>
      <h2>{c.open ? t('rankingOpen') : t('rankingFinal')}</h2>
      {c.open && (
        <p>{total ? t('orderChanges') : t('waitingVote')}</p>
      )}
      {!c.open && (
        <p className="winner">
          {leaders.length > 1
            ? t('tieFirst', { labels: leaders.map((r) => r.label).join(', ') })
            : leaders.length
              ? t('leaderStar', { label: leaders[0].label })
              : t('noVotes')}
        </p>
      )}
      <ol className="bill-ranking" aria-label={t('rankingAria')}>
        {rows.map(({ label, index, credits, rank }) => (
          <li className={'tally t' + (index % 2)} key={index}>
            <div>
              <span>
                {total ? rankLabel(rank) + ' · ' : ''}
                {label}
              </span>
              <strong>
                {credits}{' '}
                <Coins size={15} aria-label={t('creditsLabel')} />
              </strong>
            </div>
            <div className="track" aria-hidden="true">
              <i
                style={{ width: (total ? (credits / total) * 100 : 0) + '%' }}
              />
            </div>
            {owner && (
              <div className="bill-private">
                {c.privateBills?.[index]?.cents != null && (
                  <span>{formatCents(c.privateBills[index].cents)}</span>
                )}
                {c.privateBills?.[index]?.dueDate && (
                  <span>
                    {t('dueOn', {
                      date: formatDueDate(c.privateBills[index].dueDate),
                    })}
                  </span>
                )}
                {!c.open && (
                  <label>
                    <input
                      type="checkbox"
                      checked={!!c.privateBills?.[index]?.paid}
                      disabled={busy}
                      aria-label={t('paidBillAria', { label })}
                      onChange={(e) => onPaid(index, e.target.checked)}
                    />
                    {t('paidBill')}
                  </label>
                )}
              </div>
            )}
          </li>
        ))}
      </ol>
      {owner && !c.open && <p className="fine">{t('markPaidHint')}</p>}
      <div className="fine">
        {t('credentialsUsed', { used: c.spent.length })} ·{' '}
        {c.network === 'testnet' ? t('routeTestnet') : t('roundLocal')}
      </div>
    </div>
  );
}
