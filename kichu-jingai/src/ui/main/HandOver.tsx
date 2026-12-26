import { useEffect, useRef, useState } from 'react';
import { entrust, PEOPLE, reasonFor, release, type GameState, type PersonId } from '../../engine';
import type { Said } from '../acts';
import { ambience, setMusic, sfx } from '../audio';
import { Portrait } from '../bits';
import { Motes } from '../fx';
import { L } from '../lang';
import { hear } from '../Log';
import { Play } from '../Prologue';
import { stageUrl } from '../rooms';
import type { Sin } from '../story';
import { askSin, beforeHand, between, freedYou, goIn, heard, writeNow } from './turn';

const SEATS: PersonId[] = ['soichi', 'hisako', 'renji', 'chiyo', 'makabe', 'haitani', 'hina'];

/** 香典帳を、一人に預ける。来るかどうかは言わず、あったことだけを並べる */
function Hand({ g, onDone }: { g: GameState; onDone: (p: PersonId) => void }) {
  const [on, setOn] = useState<PersonId | null>(null);
  const [sent, setSent] = useState(false);
  const pick = (p: PersonId) => { if (sent || p === on) return; sfx.pick(); setOn(p); };
  const give = () => {
    if (!on || sent) return;
    setSent(true); sfx.page(); sfx.heart();
    hear({ text: L(`${PEOPLE[on].short}に、香典帳を預けた`, `You left the Ledger with ${PEOPLE[on].short}`), mine: true });
    setTimeout(() => onDone(on), 1000);
  };
  const digit = useRef(pick); digit.current = pick;
  useEffect(() => {
    setMusic('off'); ambience('rain', 0.22);
    const key = (e: KeyboardEvent) => { const p = SEATS[Number(e.key) - 1]; if (p && !e.repeat) digit.current(p); };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, []);
  return (
    <div className={`ballot hand7 ${sent ? 'sent' : ''}`}>
      <div className="pic" style={{ backgroundImage: `url("${stageUrl('kura-open')}")` }} /><Motes kind="rain" n={90} />
      <header><h2>{L('香典帳を、誰に預ける', 'Who will hold the Ledger?')}</h2><p>{L('あなたを蔵から出せるのは、この者だけ。戸を開ければ、その者が次に入る。', 'Only this person can let you out. If they do, they are the next one in.')}</p></header>
      <div className="cands">{SEATS.map((p, i) => (
        <button key={p} type="button" className={`cand c-${p} ${on === p ? 'on' : on ? 'off' : ''}`} aria-pressed={on === p} onClick={() => pick(p)}>
          <Portrait id={p} /><b>{PEOPLE[p].short}</b><span className="ties">{between(g, p).map((t) => <i key={t}>{t}</i>)}</span><kbd>{i + 1}</kbd>
        </button>
      ))}</div>
      <div className="mine"><button type="button" className="btn red" disabled={!on} onClick={give}>{on ? L(`${PEOPLE[on].short}に、預ける`, `Give It to ${PEOPLE[on].short}`) : L('一人、選ぶ', 'Choose One')}</button></div>
    </div>
  );
}

type Step = 'before' | 'hand' | 'in' | 'write' | 'ask' | 'again' | 'heard' | 'out';

/** 夜明け前。蔵の戸を開けた者が、代わりに入る。番でなければ、何も起きない */
export function Turn({ g, setG, said, onSin, onTell, onDone }: { g: GameState; setG: (g: GameState) => void; said: Said; onSin: (s: Sin) => void; onTell: (id: string, value: string) => void; onDone: () => void }) {
  const [mine] = useState(g.turn?.state === 'due' || g.turn?.state === 'in');
  const [step, setStep] = useState<Step>(g.turn?.state === 'in' ? 'in' : 'before');
  const [why] = useState(() => (p: PersonId) => reasonFor(g, p));
  const spoke = useRef('silent');
  const out = useRef(onDone); out.current = onDone;
  useEffect(() => { if (!mine) out.current(); }, [mine]);
  if (!mine) return null;
  if (step === 'hand') return <Hand g={g} onDone={(p) => { setG(entrust(g, p)); setStep('in'); }} />;
  const h = g.turn?.holder ?? null, sin = said.sin;
  const beats = step === 'before' ? beforeHand(g) : step === 'in' ? goIn(h!) : step === 'write' ? writeNow
    : step === 'ask' ? askSin(sin!, 0) : step === 'again' ? askSin(sin!, 1) : step === 'heard' ? heard(g, sin!, spoke.current === 'said', why(h!)) : freedYou(g, why(h!));
  const next = () => {
    if (step === 'before') setStep('hand');
    else if (step === 'in') setStep(sin ? 'ask' : 'write');
    else if (step === 'write') setStep('ask');
    else if (step === 'ask' && spoke.current !== 'said') setStep('again');
    else if (step === 'ask' || step === 'again') { onTell('own', spoke.current); setStep('heard'); }
    else if (step === 'heard') setStep('out');
    else { setG(release(g)); onDone(); }
  };
  return <Play key={step} must={step === 'write' || step === 'ask' || step === 'again'} beats={beats} onSin={onSin} onChoose={(_, v) => { spoke.current = v; }} onDone={next} />;
}
