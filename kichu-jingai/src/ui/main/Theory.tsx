import { useEffect, useMemo, useState } from 'react';
import { PEOPLE, PERSON_IDS, writeGuess, type GameState, type Guess, type PersonId } from '../../engine';
import { setMusic, sfx } from '../audio';
import { CardView, Dialogue, Portrait } from '../bits';
import { Motes } from '../fx';
import { L } from '../lang';
import { stageUrl } from '../rooms';
import { BOARD, theory, WHY, wrote, type Step } from './act1';

/** 見立てを一文にする。書いている途中は、空いた所を線で残す */
export function sentence(g: GameState, x: Partial<Guess>): string {
  const who = x.who === undefined ? L('＿＿', '____') : x.who ? PEOPLE[x.who].short : L('誰か', 'Someone');
  const why = x.why === undefined ? L('＿＿＿', '____') : WHY.find((w) => w.id === x.why)!.as;
  const card = x.card === undefined ? L('＿＿', '____') : x.card ? L(`根拠は、${g.case.cards[x.card]!.name}。`, `Grounds: ${g.case.cards[x.card]!.name}.`) : L('根拠は、まだない。', 'No grounds yet.');
  return L(`${who}が、${why}殺した。${card}`, `${who} did it, ${why}. ${card}`);
}

/** 真壁の整理。本当の札だけが板に留まり、赤い糸が蓮司へ集まっていく */
function Board({ g, step }: { g: GameState; step: Step }) {
  const pins = step.pin ?? 0;
  return (
    <div className={`board ${step.blood ? 'blood' : ''} ${step.knot ? 'knot' : ''}`} aria-hidden>
      <Portrait id="makabe" expr={step.who === 'makabe' ? step.expr : 'normal'} talking={step.who === 'makabe'} className={`advocate ${step.who === 'makabe' ? '' : 'rest'}`} />
      <Portrait id="renji" expr={step.knot ? 'panic' : pins ? 'shaken' : 'normal'} talking={step.who === 'renji'} className={`accused ${step.who === 'renji' || step.knot ? '' : 'rest'}`} />
      <svg viewBox="0 0 1600 900">{BOARD.map((_, i) => i < pins && <path key={i} pathLength={1} d={`M${520 + i * 236} 62 C${640 + i * 215} ${-10 + i * 8}, ${1120 + i * 20} ${10 + i * 70}, 1316 ${300 + i * 90}`} />)}</svg>
      {BOARD.map((b, i) => i < pins && (
        <div key={b.card} className={`pinned p${i}`} style={{ left: 420 + i * 236 }}>
          <CardView card={g.case.cards[b.card]!} /><i className="pin" /><b>{b.tag}</b>
          {i === 0 && step.blood && <span className="stain">{L('血', 'BLOOD')}</span>}
        </div>
      ))}
      {step.knot && <div className="halo" />}
    </div>
  );
}

function Page({ g, onWrite }: { g: GameState; onWrite: (x: Guess) => void }) {
  const [x, setX] = useState<Partial<Guess>>({});
  const past = g.guesses[g.guesses.length - 1];
  const set = (y: Partial<Guess>) => { sfx.brush(); setX((o) => ({ ...o, ...y })); };
  const full = x.who !== undefined && x.why !== undefined && x.card !== undefined;
  const cards = g.found;
  return (
    <div className="panel guess" role="dialog" aria-label={L('見立て', 'Your Theory')}>
      <div className="book">
        <header><h3>{past ? L('見立てを、書き直す', 'Rewrite Your Theory') : L('見立て', 'Your Theory')}</h3><p>{L('いま、あなたが信じている筋を書く。正しいかどうかは、誰も言わない。', 'Write down what you believe right now. No one will tell you whether you are right.')}</p></header>
        <div className="cols">
          <div className="ask3">
            <section><h4>{L('誰が', 'Who')}</h4><div className="who7">
              {PERSON_IDS.map((p) => <button key={p} type="button" aria-pressed={x.who === p} className={x.who === p ? 'on' : ''} onClick={() => set({ who: p })}><Portrait id={p} /><span>{PEOPLE[p].short}</span></button>)}
              <button type="button" aria-pressed={x.who === null} className={`blank ${x.who === null ? 'on' : ''}`} onClick={() => set({ who: null })}><em>{L('？', '?')}</em><span>{L('分からない', 'Not sure')}</span></button>
            </div></section>
            <section><h4>{L('なぜ', 'Why')}</h4><div className="why5">{WHY.map((w) => <button key={w.id} type="button" aria-pressed={x.why === w.id} className={x.why === w.id ? 'on' : ''} onClick={() => set({ why: w.id })}>{w.label}</button>)}</div></section>
            <section><h4>{L('根拠', 'Grounds')}</h4><div className="why5 cards">{cards.map((id) => <button key={id} type="button" aria-pressed={x.card === id} className={x.card === id ? 'on' : ''} onClick={() => set({ card: id })}>{g.case.cards[id]!.name}</button>)}<button type="button" aria-pressed={x.card === null} className={x.card === null ? 'on' : ''} onClick={() => set({ card: null })}>{L('まだない', 'None yet')}</button></div></section>
          </div>
          <div className="scrollv">
            {past && <p className="past">{sentence(g, past)}</p>}
            <p className="now" key={sentence(g, x)}>{sentence(g, x)}</p>
          </div>
        </div>
        <footer><small>{L('数珠も、取り分も、動かない。', 'This costs you no beads and no share.')}</small><button type="button" className="btn red" disabled={!full} onClick={() => { sfx.stroke(); onWrite(x as Guess); }}>{L('書き留める', 'Write It Down')}</button></footer>
      </div>
    </div>
  );
}

/** 前半のあとは真壁の整理から、後半のあとは見立ての頁だけ */
export function Theory({ g, setG }: { g: GameState; setG: (g: GameState) => void }) {
  const steps = useMemo(() => theory(g.case.slots[g.case.deathSlot]!, g.case.slots[1]!), [g.case]);
  const [mode, setMode] = useState<'board' | 'page' | 'after'>(g.half ? 'page' : 'board');
  const [step, setStep] = useState<Step>(steps[0]!);
  const [guess, setGuess] = useState<Guess | null>(null);
  useEffect(() => { setMusic('quiet'); }, []);
  const pins = step.pin ?? 0;
  useEffect(() => { if (mode === 'board' && pins) sfx.pierce(); }, [pins]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (step.knot) sfx.slam(); }, [step.knot]);
  const who: PersonId | null = guess?.who ?? null;
  return (
    <div className="theory">
      <div className="back" style={{ backgroundImage: `url("${stageUrl('butsuma')}")` }} /><Motes kind="ember" n={26} />
      {mode === 'board' && <><Board g={g} step={step} /><Dialogue big={false} lines={steps} onLine={(l) => setStep(l as Step)} onDone={() => setMode('page')} /></>}
      {mode === 'page' && <Page g={g} onWrite={(x) => { setGuess(x); setMode('after'); }} />}
      {mode === 'after' && <Dialogue lines={wrote(g, who)} onDone={() => setG(writeGuess(g, guess!))} />}
    </div>
  );
}
