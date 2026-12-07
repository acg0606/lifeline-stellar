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
import { billRanking, formatCents } from './bills';
import harbor from '../assets/harbor.webp';
import moradora from '../assets/moradora.png';
import doador from '../assets/doador.png';
export const roles = {
  owner: {
    title: 'Beneficiário',
    action: 'Preciso de apoio',
    description:
      'Cadastre as contas do seu círculo e acompanhe a ordem de prioridade.',
    img: moradora,
    code: '01',
  },
  donor: {
    title: 'Doador',
    action: 'Quero apoiar',
    description:
      'Entre em um círculo e use seus créditos para votar em uma despesa.',
    img: doador,
    code: '02',
  },
};
export function Avatar({ role }) {
  return (
    <span className={'portrait ' + role}>
      <img src={roles[role].img} alt="" />
    </span>
  );
}
export function Top({ screen, go, sound, toggle, busy }) {
  return (
    <header className="top">
      <div className="shell top-inner">
        <button
          className="wordmark"
          disabled={busy}
          onClick={() => go('home')}
          aria-label="Lifeline Stellar, início"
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
            <Map /> Vila
          </button>
          <button
            disabled={busy}
            aria-current={screen === 'archive' ? 'page' : undefined}
            onClick={() => go('archive')}
          >
            <BookOpen /> Arquivo ZK
          </button>
        </nav>
        <button
          className="audio"
          onClick={toggle}
          aria-pressed={sound}
          aria-label={
            sound ? 'Desativar efeitos sonoros' : 'Ativar efeitos sonoros'
          }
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
        <img
          className="scene"
          src={harbor}
          alt="Vila costeira em pixel art. Um farol ilumina o porto ao pôr do sol."
        />
        <div className="vignette" />
        <div className="hud">
          <span className="lamp" /> MAPA DA VILA
        </div>
        <div className="land-copy">
          <div className="world">
            <i /> PORTO 01
          </div>
          <h1>
            Vila
            <br />
            <em>Estelar</em>
          </h1>
          <p>
            Qual conta precisa de apoio primeiro? Vote com seu círculo para decidir.
          </p>
        </div>
        <div className="coords" aria-hidden="true">
          <span>✦</span> PORTO ESTELAR
        </div>
      </div>
      <section className="roles-section">
        <div className="roles-heading">
          <div>
            <div className="micro">
              <Gamepad2 /> SELEÇÃO DE PERSONAGEM
            </div>
            <h2>Escolha seu papel</h2>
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
                <small>JOGADOR {r.code}</small>
                <strong>{r.title}</strong>
                <span>{r.description}</span>
                <b>
                  {state[id]
                    ? 'Continuar como ' + r.title.toLowerCase()
                    : r.action}{' '}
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
        <ArrowLeft size={16} /> Vila
      </button>
      <div className="switcher" aria-label="Alternar visão">
        {Object.entries(roles).map(([id, r]) => (
          <button
            key={id}
            className={id === role ? 'selected ' + id : ''}
            aria-pressed={role === id}
            disabled={busy}
            onClick={() => go(id)}
          >
            {r.title}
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
        <div className="micro">VISÃO DO {roles[role].title.toUpperCase()}</div>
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
        <Flag /> PRIORIDADE DAS CONTAS
      </div>
      <h2>{c.open ? 'Ranking da votação' : 'Ranking final'}</h2>
      {c.open && <p>{total ? 'A ordem muda a cada voto.' : 'Aguardando o primeiro voto.'}</p>}
      {!c.open && (
        <p className="winner">
          {leaders.length > 1
            ? 'Empate em primeiro lugar: ' + leaders.map((r) => r.label).join(', ')
            : leaders.length ? '★ ' + leaders[0].label : 'Rodada sem votos.'}
        </p>
      )}
      <ol className="bill-ranking" aria-label="Contas por créditos recebidos">
        {rows.map(({ label, index, credits, rank }) => (
          <li className={'tally t' + (index % 2)} key={index}>
            <div>
              <span>{total ? rank + 'º · ' : ''}{label}</span>
              <strong>{credits} <Coins size={15} aria-label="créditos" /></strong>
            </div>
            <div className="track" aria-hidden="true">
              <i style={{ width: (total ? (credits / total) * 100 : 0) + '%' }} />
            </div>
            {owner && (
              <div className="bill-private">
                {c.privateBills?.[index]?.cents != null && <span>{formatCents(c.privateBills[index].cents)}</span>}
                {c.privateBills?.[index]?.dueDate && <span>Vence em {c.privateBills[index].dueDate.split('-').reverse().join('/')}</span>}
                {!c.open && <label>
                  <input type="checkbox" checked={!!c.privateBills?.[index]?.paid} disabled={busy}
                    aria-label={'Conta paga: ' + label} onChange={(e) => onPaid(index, e.target.checked)} />
                  Conta paga
                </label>}
              </div>
            )}
          </li>
        ))}
      </ol>
      {owner && !c.open && <p className="fine">Marque as contas que você já pagou. Este controle fica neste aparelho.</p>}
      <div className="fine">
        {c.spent.length} de 4 credenciais usadas ·{' '}
        {c.network === 'testnet' ? 'Stellar Testnet' : 'Rodada neste aparelho'}
      </div>
    </div>
  );
}
