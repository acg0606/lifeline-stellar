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
import harbor from '../assets/harbor.webp';
import moradora from '../assets/moradora.png';
import doador from '../assets/doador.png';
export const roles = {
  owner: {
    title: 'Beneficiário',
    action: 'Preciso de apoio',
    description:
      'Cadastre seu círculo, escolha duas despesas e acompanhe os votos.',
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
            Um círculo, duas despesas. Jogue para decidir onde o apoio chega
            primeiro.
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
export function Score({ circle: c }) {
  const total = c.tally[0] + c.tally[1];
  const winner =
    c.tally[0] === c.tally[1] ? null : c.needs[c.tally[0] > c.tally[1] ? 0 : 1];
  return (
    <div className="pane scores-pane">
      <div className="micro">
        <Flag /> PLACAR DO CÍRCULO
      </div>
      <h2>
        {c.open
          ? 'Votação em andamento'
          : total
            ? winner
              ? 'Prioridade escolhida'
              : 'Empate na rodada'
            : 'Rodada sem votos'}
      </h2>
      {!c.open && winner && <p className="winner">★ {winner}</p>}
      {c.needs.map((need, i) => (
        <div className={'tally t' + i} key={i}>
          <div>
            <span>{need}</span>
            <strong>
              {c.tally[i]} <Coins size={15} aria-label="créditos" />
            </strong>
          </div>
          <div className="track">
            <i
              style={{ width: (total ? (c.tally[i] / total) * 100 : 0) + '%' }}
            />
          </div>
        </div>
      ))}
      <div className="fine">
        {c.spent.length} de 4 credenciais usadas ·{' '}
        {c.network === 'testnet' ? 'Stellar Testnet' : 'Rodada neste aparelho'}
      </div>
    </div>
  );
}
