import { useEffect, useRef, useState } from 'react';
import { castVote, keepSilent, kuraPair, PEOPLE, reveal, type GameState, type PersonId } from '../../engine';
import { ambience, setMusic, sfx } from '../audio';
import { Portrait } from '../bits';
import { Motes } from '../fx';
import { L } from '../lang';
import { hear } from '../Log';
import { Play } from '../Prologue';
import { stageUrl } from '../rooms';
import type { Beat } from '../story';
import { breakPromise, enter, lastAsk, lastCall, opened, rule, split, splitAgain, stayed, torn } from './kura';

type Pick = PersonId | 'reveal';

/** 最後の一枚に、名を書く。選んでから、紙を置く */
function Paper({ g, noHina, onDone }: { g: GameState; noHina: boolean; onDone: (p: Pick) => void }) {
  const [m, a] = kuraPair(g);
  const [on, setOn] = useState<Pick | null>(null);
  const [sent, setSent] = useState(false);
  const list: { p: PersonId; n: number }[] = [{ p: m, n: 3 }, ...(noHina ? [] : [{ p: 'hina' as const, n: 1 }]), { p: a, n: 3 }];
  const could = a !== 'chiyo', all: Pick[] = [...list.map((x) => x.p), ...(could ? ['reveal' as const] : [])];
  const pick = (p: Pick) => { if (sent || p === on) return; if (p === 'reveal') sfx.card(); else sfx.brush(); setOn(p); };
  const put = () => {
    if (!on || sent) return;
    setSent(true); sfx.page(); sfx.heart();
    hear({ text: on === 'reveal' ? L(`${PEOPLE[a].short}の証しを、見せる`, `Show the proof for ${PEOPLE[a].short}`) : L(`紙に「${PEOPLE[on].short}」と書いた`, `You wrote “${PEOPLE[on].short}”`), mine: true });
    setTimeout(() => onDone(on), 1100);
  };
  const digit = useRef(pick); digit.current = pick;
  useEffect(() => {
    setMusic('off'); ambience('rain', 0.22);
    const key = (e: KeyboardEvent) => { const p = all[Number(e.key) - 1]; if (p && !e.repeat) digit.current(p); };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className={`ballot ${sent ? 'sent' : ''}`}>
      <div className="pic" style={{ backgroundImage: `url("${stageUrl('kura-open')}")` }} /><Motes kind="rain" n={90} />
      <header><h2>{L('最後の一枚に、名を書く', 'Write a name on the last slip')}</h2><p>{g.swap ? L('書かれた者は、火のない蔵へ入る。あなたが出してやれば、次は、あなたが入る。', 'They go into the storehouse, where there is no fire. If you let them out, you are the next one in.') : L('書かれた者は、火のない蔵へ入る。人間だと示せなければ、朝まで開かない。', 'They go into the storehouse, where there is no fire. No proof, no way out before morning.')}</p></header>
      <div className="cands">{list.map(({ p, n }, i) => (
        <button key={p} type="button" className={`cand c-${p} ${on === p ? 'on' : on ? 'off' : ''}`} aria-pressed={on === p} onClick={() => pick(p)}>
          <Portrait id={p} expr={p === 'hina' ? 'smirk' : 'shaken'} />
          <span className="slips" aria-label={L(`${n}枚`, `${n} slips`)}>{Array.from({ length: n }, (_, k) => <i key={k} className={p === 'hina' ? 'even' : ''} style={{ rotate: p === 'hina' ? '0deg' : `${[-7, 3, 9][k]}deg` }}>{p === 'hina' ? L('うち', 'Me') : PEOPLE[p].short}</i>)}</span>
          <b>{PEOPLE[p].short}<small>{L(`${n}枚`, n === 1 ? '1 slip' : `${n} slips`)}</small></b><kbd>{i + 1}</kbd>
        </button>
      ))}</div>
      <div className="mine">
        <div className={`blank ${on && on !== 'reveal' ? 'inked' : ''}`} aria-live="polite">{on && on !== 'reveal' ? <span key={on}>{PEOPLE[on].short}</span> : <em>{L('あなたの紙', 'Your slip')}</em>}</div>
        {could && <button type="button" className={`breakit ${on === 'reveal' ? 'on' : ''}`} aria-pressed={on === 'reveal'} onClick={() => pick('reveal')}><kbd>{all.length}</kbd><b>{L('約束を破り、証しを見せる', 'Break your promise. Show the proof')}</b><small>{L(`${PEOPLE[a].short}は、人間だと示される。口止め料は返す。……蔵には、真壁が入る`, `${PEOPLE[a].short} is proven human. You return the hush money. ...Makabe goes in`)}</small></button>}
        <button type="button" className="btn red" disabled={!on} onClick={put}>{on === 'reveal' ? L('証しを、見せる', 'Show the Proof') : L('この紙を、置く', 'Lay Down the Slip')}</button>
      </div>
    </div>
  );
}

type Mode = { k: 'intro' } | { k: 'paper' } | { k: 'torn' } | { k: 'scene'; beats: Beat[]; to: GameState };

/** 二幕のあと。誰かひとりを、蔵へ入れる */
export function Ballot({ g, setG, again, onTell, onDone }: { g: GameState; setG: (g: GameState) => void; again: boolean; onTell: (id: string, value: string) => void; onDone: () => void }) {
  const a = kuraPair(g)[1];
  const [mode, setMode] = useState<Mode>({ k: 'intro' });
  const [noHina, setNoHina] = useState(false);
  const chose = (p: Pick) => {
    if (p === 'hina') { onTell('wrote', 'hina'); setNoHina(true); setMode({ k: 'torn' }); }
    else if (p === 'reveal') setMode({ k: 'scene', beats: [...breakPromise(g, a), ...enter('makabe')], to: castVote(reveal(g, a), 'makabe') });
    else setMode({ k: 'scene', beats: enter(p), to: castVote(g, p) });
  };
  if (mode.k === 'paper') return <Paper key={String(noHina)} g={g} noHina={noHina} onDone={chose} />;
  if (mode.k === 'scene') return <Play key="scene" beats={mode.beats} onDone={() => { setG(mode.to); onDone(); }} />;
  return <Play key={mode.k} beats={mode.k === 'torn' ? torn : again ? [...rule(g.swap), ...splitAgain(a)] : split(a as Parameters<typeof split>[0], g.swap)} onDone={() => setMode({ k: 'paper' })} />;
}

/** 夜明け前の電話。開けるか、黙り通すか。蔵がもう開いていれば、何も起きない */
export function LastCall({ g, setG, onDone }: { g: GameState; setG: (g: GameState) => void; onDone: () => void }) {
  const [p] = useState(g.kura?.state === 'shut' ? g.kura.who : null);
  const [step, setStep] = useState<'ring' | 'sure' | 'open' | 'stay'>('ring');
  const said = useRef('');
  const out = useRef(onDone); out.current = onDone;
  useEffect(() => { if (!p) out.current(); }, [p]);
  if (!p) return null;
  const beats = step === 'ring' ? [...lastCall(p, g.swap), ...lastAsk(p, false)] : step === 'sure' ? lastAsk(p, true) : step === 'open' ? opened(p, g.swap && 'now') : stayed(p);
  const next = () => {
    if (step === 'open' || step === 'stay') { onDone(); return; }
    if (said.current === 'open') { setG(reveal(g, p)); setStep('open'); }
    else if (step === 'ring') setStep('sure');
    else { setG(keepSilent(g)); setStep('stay'); }
  };
  return <Play key={step} must={step === 'ring' || step === 'sure'} beats={beats} onChoose={(_, v) => { said.current = v; }} onDone={next} />;
}
