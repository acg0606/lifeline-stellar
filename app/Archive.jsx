import React, { useState } from 'react';
import {
  ArrowDown, ArrowRight, ArrowUpRight, BusFront, Check, ChevronDown, CircleAlert,
  CircleCheck, CircleX, ExternalLink, Fingerprint, Globe2, House, Lightbulb,
  Link2, LoaderCircle, LockKeyhole, Network, Repeat2, ShieldCheck, ShoppingBasket,
} from 'lucide-react';
import householdBallot from '../evidence/ballot-1796680087597.json';
import householdRound from '../evidence/1796680087597.json';
import historicalBallot from './ballot.json';
import historicalRound from '../evidence/1795727221965.json';
import circleWide from './assets/circle-wide.webp';
import circleSmall from './assets/circle-small.webp';
import './archive.css';

const bills = [
  { name: 'Conta de luz', Icon: Lightbulb },
  { name: 'Transporte', Icon: BusFront },
  { name: 'Aluguel', Icon: House },
  { name: 'Mercado', Icon: ShoppingBasket },
];
const records = [
  { title: 'Quatro contas da casa', ballot: householdBallot, round: householdRound },
  { title: 'Histórico · duas contas', ballot: historicalBallot, round: historicalRound },
];
const explorer = 'https://stellar.expert/explorer/testnet';
const outcomes = {
  open: { label: 'Rodada aberta', Icon: Network, tone: 'replayed' },
  valid: { label: 'Voto aceito', Icon: CircleCheck, tone: 'accepted' },
  invalid: { label: 'Prova inválida rejeitada', Icon: CircleX, tone: 'rejected' },
  repeat: { label: 'Voto repetido bloqueado', Icon: Repeat2, tone: 'replayed' },
  unregistered: { label: 'Conta fora da lista rejeitada', Icon: CircleX, tone: 'rejected' },
  close: { label: 'Rodada encerrada', Icon: LockKeyhole, tone: 'replayed' },
};

function Intro() {
  return <section className="hero" aria-labelledby="titulo">
    <picture className="hero-art"><source media="(max-width: 600px)" srcSet={circleSmall}/><img src={circleWide} width="1100" height="733" alt="" fetchPriority="high"/></picture>
    <div className="hero-copy"><p className="eyebrow"><span aria-hidden="true"/>Rodada de demonstração</p>
      <h1 id="titulo">Círculo de apoio</h1>
      <p className="hero-description">Qual despesa o círculo decidiu priorizar? Confira a prova do voto e o resultado registrado na rede.</p>
      <a className="hero-action" href="#verificacao">Conferir um voto <ArrowDown size={16} aria-hidden="true"/></a>
    </div>
  </section>;
}

function ProofPanel({ ballot, options }) {
  const original = ballot.needs.indexOf(ballot.signals[4]);
  const [choice, setChoice] = useState(original);
  const [status, setStatus] = useState('ready');
  const feedback = {
    valid: { text: `Prova válida. O voto corresponde à despesa “${options[choice].name}”.`, Icon: CircleCheck },
    invalid: { text: `Prova inválida. Ao trocar a despesa para “${options[choice].name}”, a verificação falha.`, Icon: CircleX },
    error: { text: 'Falha ao verificar a prova. Tente novamente.', Icon: CircleAlert },
  };
  const message = feedback[status];
  const busy = status === 'checking';
  async function verify(event) {
    event.preventDefault();
    if (busy) return;
    setStatus('checking');
    try {
      const { groth16 } = await import('snarkjs');
      const signals = [...ballot.signals];
      signals[4] = ballot.needs[choice];
      const accepted = await groth16.verify(ballot.vk, signals, ballot.proof);
      setStatus(accepted ? 'valid' : 'invalid');
    } catch { setStatus('error'); }
  }
  return <section id="verificacao" tabIndex="-1" className="panel proof" aria-labelledby="proof-heading">
    <div className="section-label"><Fingerprint size={16} aria-hidden="true"/> No seu dispositivo</div>
    <h2 id="proof-heading">Verificar a prova</h2>
    <p className="summary">A prova foi gerada para a despesa “{options[original].name}”. Verifique o voto original ou escolha outra conta para testar o que acontece quando o destino muda.</p>
    <form onSubmit={verify}><fieldset disabled={busy}><legend>Despesa informada</legend>
      <div className="choices">{options.map(({ name, Icon }, i) =>
        <label key={name} className="choice">
          <input type="radio" name="despesa" checked={choice === i} onChange={() => { setChoice(i); setStatus('ready'); }}/>
          <span className="choice-content"><Icon size={20} aria-hidden="true"/><span>{name}</span>
            <span className="choice-mark" aria-hidden="true">{choice === i && <Check size={11} strokeWidth={3}/>}</span>
          </span>
        </label>
      )}</div>
    </fieldset>
      <button className="verify" type="submit" disabled={busy}>{busy ? <LoaderCircle className="spinner" size={18}/> : <ShieldCheck size={18}/>}
        {busy ? 'Verificando…' : 'Verificar prova localmente'}</button>
    </form>
    <div role="status" aria-live="polite" aria-atomic="true">
      {message && <div className={'feedback ' + status}><message.Icon size={18} aria-hidden="true"/>{message.text}</div>}
    </div>
  </section>;
}

function ResultPanel({ round, options }) {
  const total = round.tally.reduce((sum, credits) => sum + credits, 0);
  const largest = Math.max(...round.tally);
  const share = total ? largest / total * 100 : 0;
  return <section className="panel result" aria-labelledby="result-heading">
    <div className="section-label"><Network size={16} aria-hidden="true"/> Resultado na rede</div>
    <h2 id="result-heading">Decisão do círculo</h2>
    <div className="result-meta"><span className="closed"><span/>Rodada encerrada</span><span>Créditos fictícios</span></div>
      <div className="scores">{options.map(({ name, Icon }, i) => <div className={'score' + (round.tally[i] === largest && largest > 0 ? ' leading' : '')} key={name}>
        <span className="score-number">{round.tally[i]}</span><span className="score-name"><Icon size={15} aria-hidden="true"/>{name}</span>
      </div>)}</div>
      <div className="share-track" aria-hidden="true"><span style={{width: share + '%'}}/></div>
      <a className="text-link" href="#recibos">Ver recibos da rodada <ArrowRight size={16} aria-hidden="true"/></a>
  </section>;
}

function ReceiptSection({ round }) {
  const receipts = round.receipts;
  return <section className="receipts" id="recibos" tabIndex="-1" aria-labelledby="receipts-heading">
    <div className="receipt-intro"><div className="section-label"><Link2 size={16} aria-hidden="true"/> Stellar Testnet</div>
      <h2 id="receipts-heading">Recibos da rodada</h2>
      <p className="summary">{receipts.length} transações confirmadas. Abra cada recibo para conferir o que o contrato registrou.</p>
      <a className="contract-link" href={explorer + '/contract/' + round.contractId} target="_blank" rel="noreferrer">
        Ver contrato <ArrowUpRight size={14} aria-hidden="true"/></a>
    </div>
    <ul className="ledger">{receipts.map(receipt => {
      const { label, Icon, tone } = outcomes[receipt.label];
      return <li key={receipt.hash}><a href={explorer + '/tx/' + receipt.hash} target="_blank" rel="noreferrer">
        <span className={'receipt-icon ' + tone}><Icon size={19} aria-hidden="true"/></span>
        <span className="receipt-name">{label}<code>{receipt.result || receipt.method}</code></span>
        <small>Ledger {receipt.ledger}</small><ExternalLink className="external" size={15} aria-hidden="true"/>
      </a></li>;
    })}</ul>
  </section>;
}

function Privacy() {
  return <details className="privacy"><summary><LockKeyhole size={17} aria-hidden="true"/>O que fica privado?<ChevronDown size={17} aria-hidden="true"/></summary>
    <div className="privacy-grid"><div><LockKeyhole size={18}/><h3>No dispositivo</h3><p>O nome do credor, o valor da dívida e o segredo do apoiador ficam fora do registro público.</p></div>
      <div><Globe2 size={18}/><h3>Na rede</h3><p>A conta remetente, a escolha codificada e o peso do voto podem ser consultados na Stellar Testnet.</p></div></div>
  </details>;
}

export default function Archive() {
  const [cycle, setCycle] = useState(String(householdRound.cycle));
  const { ballot, round } = records.find(record => String(record.round.cycle) === cycle);
  const options = bills.slice(0, ballot.needs.length);
  return <div className="archive"><main className="frame" id="inicio">
    <Intro/>
    <div className="round-picker">
      <label htmlFor="archive-cycle">Rodada no Arquivo ZK</label>
      <select id="archive-cycle" value={cycle} onChange={event => setCycle(event.target.value)}>
        {records.map(record => <option key={record.round.cycle} value={record.round.cycle}>{record.title}</option>)}
      </select>
    </div>
    <div className="workspace"><ProofPanel key={cycle} ballot={ballot} options={options}/><ResultPanel round={round} options={options}/></div>
    <ReceiptSection round={round}/><Privacy/>
  </main></div>;
}
