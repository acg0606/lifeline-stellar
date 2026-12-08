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
import { t, useLanguage } from './payments/i18n.js';
import LanguageSelector from './payments/LanguageSelector.jsx';
import { Home, RoleBar, Score, Steps, Title, Top } from './game/design';
import './style.css';
const Payments = lazy(() => import('./payments/Payments'));
const Archive = lazy(() => import('./Archive'));
const net = () => import('./game/network');
const hasListVerifier = Object.keys(
  import.meta.glob('/public/kit/verifier-v2.wasm', { query: '?url' }),
).length > 0;
function publicationLimit(circle) {
  if (circle.needs.length > MAX_TESTNET_BILLS)
    return `O contrato aceita até ${MAX_TESTNET_BILLS} contas por rodada na testnet. Esta lista pode receber votos neste aparelho.`;
  if (circle.contractVersion === 2 && !hasListVerifier)
    return 'Esta versão permite votar nesta lista no aparelho. A publicação de listas desse tamanho aguarda o verificador na testnet.';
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
  if (!s || s.length > 64)
    throw Error('Preencha todos os campos com até 64 caracteres.');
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
      <div className="micro">FICHA DE PERSONAGEM</div>
      <h2>Cadastre seu personagem</h2>
      <p>Escolha o apelido que vai aparecer neste aparelho.</p>
      <Field
        label="Seu apelido"
        name="alias"
        placeholder={role === 'owner' ? 'Ex. Lia' : 'Ex. Nico'}
        max={30}
      />
      <button disabled={busy} className="primary">
        Cadastrar {role === 'owner' ? 'beneficiário' : 'doador'} <ArrowRight />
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
      <div className="micro">NOVA MISSÃO</div>
      <h2>Monte seu círculo</h2>
      <p>Liste as contas que precisam de apoio. Cada doador poderá votar em uma delas.</p>
      <Field
        label="Nome do círculo"
        name="circle"
        placeholder="Ex. Círculo da Lia"
      />
      <fieldset className="bill-fields" disabled={busy}>
        <legend>Contas da rodada</legend>
        <p className="fine">No convite, os doadores veem os nomes das contas. O valor e o vencimento ficam no painel do beneficiário neste aparelho.</p>
        {fields.map((id, index) => (
          <div className="bill-entry" key={id}>
            <div className="bill-row">
              <label className="field">
                Conta {index + 1}
                <input
                  id={'bill-' + id}
                  name="bill"
                  maxLength={64}
                  required
                  autoComplete="off"
                  placeholder={['Ex. Conta de luz', 'Ex. Transporte', 'Ex. Aluguel'][index]}
                />
              </label>
              {fields.length > 1 && (
                <button
                  type="button"
                  className="plain"
                  aria-label={'Remover conta ' + (index + 1)}
                  onClick={() => remove(id, index)}
                >
                  Remover
                </button>
              )}
            </div>
            <div className="bill-details">
              <label className="field">
                Valor em R$ (opcional)
                <input
                  name="billAmount"
                  inputMode="decimal"
                  autoComplete="off"
                  aria-label={'Valor da conta ' + (index + 1) + ' em reais'}
                  placeholder="0,00"
                />
              </label>
              <label className="field">
                Vencimento (opcional)
                <input
                  name="billDue"
                  type="date"
                  aria-label={'Vencimento da conta ' + (index + 1)}
                />
              </label>
            </div>
          </div>
        ))}
        <button type="button" className="secondary" onClick={add}>Adicionar conta</button>
      </fieldset>
      <button className="primary" disabled={busy}>
        Abrir votação <Flag />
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
          {c.network === 'testnet' ? 'Stellar Testnet' : 'Neste aparelho'} ·{' '}
          {c.open ? 'Votação aberta' : 'Encerrada'}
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
        <Coins /> BOLSA DO DOADOR
      </div>
      <h2>Registre seu apoio</h2>
      <p>
        Sua bolsa tem {seat.allowance} créditos de jogo. Reserve quanto quer
        disponibilizar para esta rodada.
      </p>
      <label className="field number">
        Créditos de apoio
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
        Reservar créditos <ArrowRight />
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
        <Coins /> CRÉDITOS DE APOIO
      </div>
      <h2>Qual conta priorizar?</h2>
      <p>
        Você reservou {pledge} créditos fictícios e tem um voto nesta rodada.
        Escolha o peso do seu apoio.
      </p>
      <fieldset disabled={busy}>
        <legend>Contas da rodada</legend>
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
        Créditos no voto{' '}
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
        Confirmar voto <ArrowRight />
      </button>
      <button type="button" className="plain" onClick={revise} disabled={busy}>
        Alterar reserva
      </button>
    </form>
  );
}
function App() {
  useLanguage();
  const [data, setData] = useState(load),
    [screen, setScreen] = useState(byHash);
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
          t = ctx.currentTime + i * 0.08;
        osc.type = 'square';
        osc.frequency.value = f;
        g.gain.setValueAtTime(0.022, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.12);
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
            : 'Não foi possível concluir. Confira a conexão e tente novamente.',
      });
    } finally {
      lock.current = false;
      setBusy('');
    }
  }
  const note = (text) => setMsg({ text });
  function check(c, old) {
    if (!c || c.cycle !== old.cycle || c.root !== old.root)
      throw Error('O círculo mudou. Atualize a página.');
    return c;
  }
  async function patch(k, old, edit) {
    await write((s) => ({ ...s, [k]: { ...check(s[k], old), ...edit(s[k]) } }));
  }
  async function acceptInvite() {
    const hash = location.hash;
    await run('Conferindo convite na Stellar…', async () => {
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
      note('Convite validado. Seu círculo está disponível.');
    });
  }
  useEffect(() => watch(setData), []);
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
    run('Salvando personagem…', async () => {
      const alias = txt(form, 'alias');
      await write((s) => ({ ...s, [screen]: alias }));
      chime();
      note('Personagem cadastrado.');
    });
  }
  function make(e) {
    e.preventDefault();
    const form = e.currentTarget;
    run('Preparando as credenciais…', async () => {
      const fields = new FormData(form);
      const needs = fields.getAll('bill');
      const amounts = fields.getAll('billAmount');
      const dueDates = fields.getAll('billDue');
      const privateBills = needs.map((_, i) => privateBill(amounts[i], dueDates[i]));
      const next = await createCircle({ name: txt(form, 'circle'), needs });
      next.privateBills = privateBills;
      await write((s) => {
        if (s.own?.open) throw Error('Já existe uma rodada aberta.');
        return { ...s, own: next };
      });
      setNewCircle(false);
      setTarget('own');
      chime();
      note('Votação aberta. A visão do doador já pode entrar no círculo.');
    });
  }
  function example() {
    run('Abrindo o círculo de treino…', async () => {
      const c = await createCircle({
        name: 'Círculo do Farol',
        needs: ['Conta de luz', 'Transporte', 'Aluguel', 'Mercado'],
        demo: true,
      });
      await write((s) => ({ ...s, example: s.example || c }));
      setTarget('example');
    });
  }
  function live() {
    run('Conectando à Stellar Testnet…', async () => {
      const limit = publicationLimit(circle);
      if (limit) throw Error(limit);
      await patch('own', circle, (c) => {
        if (c.spent.length || !c.open)
          throw Error('A publicação exige uma rodada aberta e sem votos.');
        return { network: 'publishing' };
      });
      const result = await (await net()).publish(circle, setBusy);
      await patch('own', circle, () => result);
      chime();
      note('Círculo publicado. Cada convite dá direito a um voto.');
    });
  }
  function refresh() {
    run('Atualizando o placar…', async () => {
      const current = await (await net()).readRound(circle);
      await patch(selected, circle, () => current);
      note('Placar atualizado.');
    });
  }
  function reserve(amount) {
    run('Atualizando sua reserva…', async () => {
      if (!Number.isInteger(amount) || amount < 0 || amount > seat.allowance)
        throw Error('Use até 100 créditos inteiros.');
      await patch(selected, circle, (c) => {
        if (!c.open || c.spent.includes(seatTag))
          throw Error('Esta credencial já encerrou sua participação.');
        return { pledges: { ...c.pledges, [seatTag]: amount } };
      });
      note(
        amount
          ? 'Apoio reservado. Escolha a despesa que deve receber prioridade.'
          : 'Escolha o novo valor da reserva.',
      );
    });
  }
  function vote(choice, weight) {
    run('Gerando a prova no seu aparelho…', async () => {
      const latest = check(load()[selected], circle);
      if (latest.network === 'publishing')
        throw Error('Aguarde a publicação do círculo.');
      const tag = nullifier(latest, seat);
      if (!latest.open || latest.spent.includes(tag))
        throw Error('Rodada encerrada ou credencial já usada.');
      if (!latest.pledges?.[tag] || weight > latest.pledges[tag])
        throw Error('O voto excede os créditos reservados.');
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
          throw Error('O estado da votação mudou. Confira o placar.');
        const tally = [...c.tally];
        if (!c.spent.includes(tag)) tally[choice] += weight;
        return {
          ...(current || { tally, spent: [...new Set([...c.spent, tag])] }),
          receipts: [...c.receipts, { tag, choice, weight, hash }],
        };
      });
      chime();
      note(
        hash
          ? 'Voto confirmado na Stellar Testnet.'
          : 'A prova foi verificada neste aparelho.',
      );
    });
  }
  function setPaid(index, paid) {
    run('Salvando plano de prioridades…', async () => {
      await patch('own', circle, (c) => ({ privateBills: recordPayment(c, index, paid) }));
    });
  }
  function finish() {
    run('Encerrando a rodada…', async () => {
      const current =
        circle.network === 'testnet'
          ? await (await net()).close(circle, setBusy)
          : { open: false };
      await patch('own', circle, () => current);
      setConfirm(false);
      chime();
      note('Rodada encerrada. O resultado está no placar.');
    });
  }
  async function share() {
    const value = inviteURL(circle, seatIndex);
    setInvite(value);
    try {
      await navigator.clipboard.writeText(value);
      note('Convite copiado. Envie apenas ao titular da vaga.');
    } catch {
      note('Selecione e copie o link abaixo.');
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
        Ir ao conteúdo
      </a>
      <Top
        screen={screen}
        go={go}
        busy={blocked}
        sound={data.sound}
        toggle={() => {
          chime(!data.sound);
          write((s) => ({ ...s, sound: !s.sound }));
        }}
      />
      {screen === 'home' ? (
        <Home go={go} state={data} />
      ) : screen === 'archive' ? (
        <Suspense fallback={<p className="shell">Carregando arquivo…</p>}>
          <Archive />
        </Suspense>
      ) : (
        <main className="shell journey" id="main">
          <RoleBar role={screen} go={go} busy={blocked} />
          <Title
            role={screen}
            title={owner ? 'Meu círculo' : 'Estação de apoio'}
            subtitle={
              owner
                ? data.owner
                  ? 'Olá, ' +
                    data.owner +
                    '. Gerencie as despesas e acompanhe o placar.'
                  : 'Crie um personagem e abra um círculo para receber apoio.'
                : data.donor
                  ? 'Olá, ' +
                    data.donor +
                    '. Escolha onde aplicar seus créditos.'
                  : 'Crie um personagem para apoiar uma das despesas do círculo.'
            }
          />
          <Steps
            steps={
              owner
                ? ['Cadastro', 'Despesas', 'Votação', 'Resultado']
                : ['Cadastro', 'Apoio', 'Voto', 'Recibo']
            }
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
              Conferir convite novamente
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
                        ? 'PUBLICAÇÃO PENDENTE'
                        : 'NESTE APARELHO'}
                  </span>
                </div>
                <div className="cols">
                  <Score circle={circle} owner onPaid={setPaid} busy={blocked} />
                  <div className="pane form">
                    <div className="micro">
                      <Share2 /> AÇÕES DO BENEFICIÁRIO
                    </div>
                    <h2>
                      {circle.open ? 'Reúna os doadores' : 'Missão concluída'}
                    </h2>
                    {circle.open ? (
                      <>
                        {circle.network === 'testnet' ? (
                          <>
                            <p>
                              A vaga 1 é deste aparelho. Compartilhe as demais
                              com até três pessoas. Quem tem o convite pode usar
                              a vaga.
                            </p>
                            <label className="field">
                              Vaga do doador
                              <select
                                value={seatIndex}
                                onChange={(e) => {
                                  setSeatIndex(+e.target.value);
                                  setInvite('');
                                }}
                              >
                                {[1, 2, 3].map((i) => (
                                  <option key={i} value={i}>
                                    Doador {i + 1}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <button
                              className="primary"
                              onClick={share}
                              disabled={blocked}
                            >
                              <Copy /> Copiar convite
                            </button>
                            {invite && (
                              <label className="field">
                                Link privado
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
                              Alterne para doador para jogar neste aparelho.
                              {publicationLimit(circle) || 'Para convidar outros aparelhos, publique na testnet antes do primeiro voto.'}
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
                                Jogar como doador <ArrowRight />
                              </button>
                            )}
                            {circle.spent.length === 0 && !publicationLimit(circle) && (
                              <button
                                className="secondary"
                                disabled={blocked}
                                onClick={live}
                              >
                                {circle.network === 'publishing'
                                  ? 'Retomar publicação'
                                  : 'Publicar na Stellar Testnet'}
                              </button>
                            )}
                          </>
                        )}
                        {circle.network !== 'publishing' &&
                          (confirm ? (
                            <div className="confirm">
                              <p>
                                Encerrar agora? A rodada deixará de receber
                                votos.
                              </p>
                              <button
                                className="secondary"
                                disabled={blocked}
                                onClick={finish}
                              >
                                Sim, encerrar
                              </button>{' '}
                              <button
                                className="plain"
                                disabled={blocked}
                                onClick={() => setConfirm(false)}
                              >
                                Voltar
                              </button>
                            </div>
                          ) : (
                            <button
                              disabled={blocked}
                              className="plain"
                              onClick={() => setConfirm(true)}
                            >
                              Encerrar votação
                            </button>
                          ))}
                      </>
                    ) : (
                      <>
                        <p>
                          Você pode abrir outro círculo com uma nova lista de contas.
                          O novo círculo ocupará o lugar deste no seu painel.
                        </p>
                        <button
                          className="primary"
                          onClick={() => {
                            clean();
                            setNewCircle(true);
                          }}
                        >
                          Criar outro círculo <ArrowRight />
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
                  <Flag /> CÍRCULOS DISPONÍVEIS
                </div>
                <h2>Escolha seu círculo</h2>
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
                    Entrar no círculo de treino <ArrowRight />
                  </button>
                )}
                {!data.incoming && !data.own && (
                  <p>
                    Para apoiar outro círculo, abra o convite enviado pelo
                    beneficiário.
                  </p>
                )}
              </div>
              {circle && (
                <div className="cols">
                  {circle.network === 'publishing' ? (
                    <div className="pane">
                      <h2>Publicação em andamento</h2>
                      <p>
                        O beneficiário precisa concluir a publicação antes do
                        voto.
                      </p>
                    </div>
                  ) : used ? (
                    <div className="pane form success">
                      <div className="micro">
                        <Sparkles /> MISSÃO CUMPRIDA
                      </div>
                      <h2>Voto registrado!</h2>
                      <p>
                        {receipt ? (
                          <>
                            Você destinou{' '}
                            <strong>{receipt.weight} créditos</strong> para{' '}
                            <strong>{circle.needs[receipt.choice]}</strong>.
                          </>
                        ) : (
                          'Esta credencial já participou da rodada.'
                        )}
                      </p>
                      <div className="fine">
                        {circle.network === 'testnet'
                          ? 'Confirmado na Stellar Testnet'
                          : 'Recibo local · prova ZK verificada'}
                      </div>
                      {receipt?.hash && (
                        <a
                          className="secondary"
                          href={explorer + '/tx/' + receipt.hash}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Abrir transação <ExternalLink />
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
                      <div className="micro">FIM DE RODADA</div>
                      <h2>Votação encerrada</h2>
                      <p>O placar mostra a decisão final do círculo.</p>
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
                <RefreshCw /> Atualizar placar
              </button>
              <a
                className="plain"
                href={explorer + '/contract/' + circle.contractId}
                target="_blank"
                rel="noreferrer"
              >
                Contrato na Stellar <ExternalLink size={14} />
              </a>
            </div>
          )}
        </main>
      )}
      <footer className="shell bottom">
        <span>✦ &nbsp; LIFELINE STELLAR</span>
        <LanguageSelector />
        <a href="#pagamentos">{t('app.openPayments')}</a>
      </footer>
    </div>
  );
}
function Entry() {
  useLanguage();
  const isPayments = () => ['', '#', '#pagamentos'].includes(location.hash);
  const [payments, setPayments] = useState(isPayments);
  useEffect(() => {
    const onHash = () => setPayments(isPayments());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  return payments
    ? <Suspense fallback={<p role="status">{t('app.loadingPayments')}</p>}><Payments /></Suspense>
    : <App />;
}
createRoot(document.getElementById('root')).render(<Entry />);
