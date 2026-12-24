import { useEffect, useRef, useState } from 'react';
import { PEOPLE, PERSON_IDS, type PersonId } from '../engine';
import { ambience, setMusic, sfx } from './audio';
import { Dialogue, Portrait, useAdvance, useTypewriter } from './bits';
import { CutIn } from './CutIn';
import { Motes } from './fx';
import { portraitUrl } from './portraits';
import { roomUrl, stageUrl } from './rooms';
import { broken, PEEL, SINS, STORY, UPROAR, type Beat, type Place, type Sin } from './story';
import { L } from './lang';

type Text = Extract<Beat, { k: 'cap' | 'shade' | 'say' }>;

/** 場所ごとの背景。同じ場所が続くあいだは作り直さず、ゆっくり寄り続ける */
function Scenery({ place, view, talking, near }: { place: Place; view?: string; talking?: PersonId; near?: boolean }) {
  // 並びは人物の順と無関係。どれが乾いていても、誰かの手がかりにはならない
  if (place === 'black') return view ? <div className={`cloths ${view}`}>{PERSON_IDS.map((p, i) => <i key={p} style={{ animationDelay: `${i * 0.09}s`, transitionDelay: `${i * 0.1}s` }} />)}</div> : null;
  // 停電。白い息は六つ。欠けた一つの位置は、人物の並びと無関係
  if (place === 'dark') return (
    <div className={`dark ${view ?? ''} ${near ? 'close' : ''}`}><div className="pane" style={{ backgroundImage: `url("${stageUrl('title')}")` }} /><Motes kind="rain" n={60} />
      {PERSON_IDS.map((p, i) => <i key={p} className={`br ${i === 4 ? 'none' : ''}`} style={{ left: 150 + i * 200, top: 400 + (i % 3) * 46, animationDelay: `${-((i * 0.61) % 2.3)}s` }} />)}
      <b className="eye" /><b className="eye r" />
    </div>
  );
  if (place === 'tv') return <div className="will"><div className="room" style={{ backgroundImage: roomUrl('butsuma') }} /></div>;
  const bg = `url("${stageUrl(place === 'zashiki' ? 'title' : place)}")`;
  return (
    <div className={`set ${place} ${view ?? ''}`}>
      <div className="pic" style={{ backgroundImage: bg }}>{place === 'gate' && <><b className="ki">忌</b><b className="ki chu">中</b></>}</div>
      {place === 'gate' && <Motes key="r" kind="rain" n={190} />}
      {place === 'dawn' && <><div className="sun" /><Motes kind="petal" n={12} /></>}
      {place === 'candle' && <><i className="smoke" /><i className="smoke b" /><i className="smoke c" /><Motes kind="dust" n={34} /></>}
      {place === 'desk' && <><div className="lamp" /><Motes kind="dust" n={26} /></>}
      {place === 'genkan' && <Motes kind="dust" n={40} />}
      {place === 'zashiki' && <>
        <div className={`crowd ${talking ? 'back' : ''}`} aria-hidden>{PERSON_IDS.map((p, i) => <div key={p} style={{ left: 10 + i * 207, animationDelay: `${i * 0.05}s` }}><Portrait id={p} expr={view === 'shaken' ? 'shaken' : 'normal'} /></div>)}</div>
        <Motes kind="petal" n={18} />
      </>}
    </div>
  );
}

/** 文字を送る場面。1 回目の入力で全文、2 回目で次へ */
function Spoken({ b, next }: { b: Text; next: () => void }) {
  const tw = useTypewriter(b.text, b.k === 'shade' ? L(17, 32) : L(30, 54));
  useAdvance(() => (tw.done ? next() : tw.finish()));
  const words = <>{tw.shown}<span className="ghost">{b.text.slice(tw.shown.length)}</span></>;
  const more = <i className={`more ${tw.done ? 'on' : ''}`}>▼</i>;
  if (b.k === 'cap') return <div className={`cap ${b.view === 'shoes' ? 'high' : ''}`}><p aria-live="polite">{words}</p>{more}</div>;
  if (b.k === 'shade') return <div className="shade"><p aria-live="polite" data-t={tw.shown}>{words}</p>{more}</div>;
  const p = b.who === 'genzo' ? { name: L('黒椿 玄蔵', 'Genzo Kurotsubaki'), role: L('故人', 'The deceased') } : PEOPLE[b.who];
  return <>
    {b.who !== 'genzo' && <Portrait id={b.who} expr={b.expr} glitch={b.glitch} className={`talker ${b.card ? 'enter' : ''}`} />}
    {b.card && <div className="namecard"><i className="brush" /><small>{p.role}</small><b>{p.name}</b><em>{b.card}</em></div>}
    <div className="talkbox"><header><b>{p.name}</b><small>{p.role}</small></header><p aria-live="polite">{words}</p>{more}</div>
  </>;
}

/** 決めの絵。短い間を置いてから入力を受ける。auto なら放っておいても進む */
function Still({ children, next, onAuto, min = 500, auto }: { children?: React.ReactNode; next: () => void; onAuto?: () => void; min?: number; auto?: number }) {
  const cb = useRef(onAuto ?? next); cb.current = onAuto ?? next;
  const born = useRef(performance.now());
  useEffect(() => { if (!auto) return; const id = setTimeout(() => cb.current(), auto); return () => clearTimeout(id); }, [auto]);
  useAdvance(() => { if (performance.now() - born.current > min) next(); });
  return <>{children}</>;
}

/** 数字キーでも選べる三択 */
function useDigits(n: number, pick: (i: number) => void, active = true) {
  const cb = useRef(pick); cb.current = pick;
  useEffect(() => {
    if (!active) return;
    const on = (e: KeyboardEvent) => { const i = Number(e.key) - 1; if (!e.repeat && i >= 0 && i < n) cb.current(i); };
    addEventListener('keydown', on);
    return () => removeEventListener('keydown', on);
  }, [n, active]);
}

function WriteSin({ onPick }: { onPick: (s: Sin) => void }) {
  const [picked, setPicked] = useState<number | null>(null);
  const pick = (i: number) => {
    if (picked !== null) return;
    setPicked(i); sfx.brush();
    setTimeout(() => onPick(SINS[i]!), 1100);
  };
  useDigits(SINS.length, pick);
  return (
    <div className="sins"><h2>{L('あなたの罪を、ひとつ書く', 'Write down one of your sins')}</h2>
      <div className="row">{SINS.map((s, i) => (
        <button key={s.label} type="button" className={`envelope ${picked === i ? 'on' : picked !== null ? 'off' : ''}`} onClick={() => pick(i)}>
          <i className="knot" /><small>{L('御罪', 'My Sin')}</small><span>{broken(s.label)}</span><kbd>{i + 1}</kbd>
        </button>
      ))}</div>
    </div>
  );
}

/** 故人が相手の、最初の「剥がし」。失敗しても失うものはない */
function Peel({ next }: { next: () => void }) {
  const [miss, setMiss] = useState<number | null>(null);
  const [cut, setCut] = useState(false);
  const [tries, setTries] = useState(0);
  const pick = (i: number) => {
    if (cut || miss !== null) return;
    sfx.swing();
    if (i === PEEL.lie) setCut(true); else { setTries((n) => n + 1); setMiss(i); }
  };
  useDigits(PEEL.lines.length, pick, !cut && miss === null);
  if (cut) return <CutIn data={{ who: 'genzo', phrase: broken(PEEL.lines[PEEL.lie]!), gained: 0, ai: 0 }} onDone={next} onImpact={() => undefined} />;
  return <>
    <div className={`peel ${miss !== null ? 'away' : ''}`}>
      <h2>{L('どれが嘘か。手紙を叩きつけろ', 'Which one is the lie? Slam the letter down on it')}</h2>
      <div className="row">{PEEL.lines.map((t, i) => (
        <button key={t} type="button" className={`claim ${tries && i === PEEL.lie ? 'hint' : ''}`} onClick={() => pick(i)}><kbd>{i + 1}</kbd><span>{broken(t)}</span></button>
      ))}</div>
      <div className="sealed"><i className="wax" /><b>{L('封をした手紙', 'The sealed letter')}</b><small>{L('わしが嘘をついたら、開けろ', 'When I tell a lie, open this')}</small></div>
    </div>
    {miss !== null && <Dialogue lines={[PEEL.wrong[miss]!]} onDone={() => setMiss(null)} />}
  </>;
}

const STEPS: [string, string, string][] = [
  ['調', L('屋敷を調べる', 'Search the house'), L('部屋を回って、証拠の札を集める。人とも話せる。', 'Go from room to room and collect evidence cards. You can talk to people, too.')],
  ['剥', L('嘘を剥がす', 'Unmask the lies'), L('論戦で、札と食い違う言葉を見つけたら斬る。剥がすと、その者の罪が出る。', 'In debate, cut down any words that contradict your cards. Beneath each lie lies a sin.')],
  ['指', L('AIを指す', 'Name the AI'), L('三幕のあと、罪の裏づけがない一人を名指しする。', 'After three acts, accuse the one whose sin has nothing to back it up.')],
];
/** 物語の終わりに、やることだけを一枚で渡す */
function Brief({ onDone }: { onDone: () => void }) {
  useEffect(() => { ambience('off'); setMusic('quiet'); sfx.drum(); }, []);
  return (
    <div className="brief">
      <div className="pic" style={{ backgroundImage: `url("${stageUrl('title')}")` }} />
      <h2>{L('七人の中から、AIを見つけ出せ', 'One of these seven is an AI. Find it.')}</h2>
      <div className="row">{STEPS.map(([c, h, t], i) => <section key={c} style={{ animationDelay: `${0.15 + i * 0.14}s` }}><i>{c}</i><h3>{h}</h3><p>{t}</p></section>)}</div>
      <div className="proofs"><p><b>{L('人間', 'Human')}</b>{L('剥がすと、罪と証拠が出る', 'Unmasked: a sin, and proof of it')}</p><p className="ai"><b>AI</b>{L('剥がしても、証拠が出ない', 'Unmasked: a sin, but no proof')}</p></div>
      <button type="button" className="btn red" autoFocus onClick={() => { sfx.bigBell(); onDone(); }}>{L('夜明けまでに、剥がす', 'Unmask it before dawn')}</button>
    </div>
  );
}

/** 三択までの返答。選んだ言葉は、あとで返ってくる */
function Choose({ b, onPick }: { b: Extract<Beat, { k: 'choose' }>; onPick: (i: number) => void }) {
  const [picked, setPicked] = useState<number | null>(null);
  const pick = (i: number) => { if (picked !== null) return; setPicked(i); sfx.heart(); setTimeout(() => onPick(i), 750); };
  useDigits(b.options.length, pick);
  return (
    <div className="choose"><h2>{b.q}</h2>
      {b.options.map((o, i) => <button key={o.label} type="button" className={picked === i ? 'on' : picked !== null ? 'off' : ''} style={{ animationDelay: `${0.15 + i * 0.12}s` }} onClick={() => pick(i)}><kbd>{i + 1}</kbd>{broken(o.label)}</button>)}
    </div>
  );
}

/** 脚本を再生する。序章・幕間・結末で共通 */
export function Play({ beats, time = '', sin, onSin, onChoose, onDone }: {
  beats: Beat[]; time?: string; sin?: Sin; onSin?: (s: Sin) => void; onChoose?: (id: string, value: string) => void; onDone: () => void;
}) {
  const [run, setRun] = useState(beats);
  const [i, setI] = useState(0);
  const b = run[i]!;
  let place: Place = 'black';
  for (let k = i; k >= 0; k--) if (run[k]!.place) { place = run[k]!.place!; break; }
  useEffect(() => { b.on?.(); }, [i]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => ambience('off'), []);
  // 筆の字は初出で遅れて出ないよう、使う文字を先に読み込む
  useEffect(() => { void document.fonts.load('400 60px "Yuji Boku"', JSON.stringify([beats, SINS]) + PERSON_IDS.map((p) => PEOPLE[p].name).join('')); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const drift = () => { if (i + 1 < run.length) setI(i + 1); else onDone(); }; // 自動で進むときは音を鳴らさない
  const next = () => { sfx.ok(); drift(); };
  const choose = (n: number) => {
    if (b.k !== 'choose') return;
    const o = b.options[n]!;
    onChoose?.(b.id, o.value);
    setRun([...run.slice(0, i + 1), ...o.then, ...run.slice(i + 1)]); setI(i + 1);
  };
  const answer: Text | null = b.k === 'answer' ? { k: 'say', who: 'haitani', text: (sin ?? SINS[0]!).reply } : null;
  const text = answer ?? (b.k === 'cap' || b.k === 'shade' || b.k === 'say' ? b : null);
  const tap = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('button,.dialogue,.cut')) return;
    dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
  };
  return (
    <div className="prologue" onClick={tap}>
      <Scenery key={place} place={place} view={b.k === 'cap' ? b.view : undefined} near={b.k === 'shade' || b.k === 'choose'} talking={b.k === 'say' && b.who !== 'genzo' ? b.who : undefined} />
      {place === 'tv' && (b.k !== 'say' || b.who === 'genzo') && b.k !== 'letter' && <div className={`tv ${b.k === 'peel' ? 'aside' : ''}`}>
        <div className="scene" style={{ backgroundImage: roomUrl('hanare') }} /><img src={portraitUrl('genzo', b.k === 'say' ? b.expr : undefined)} alt={L('黒椿 玄蔵', 'Genzo Kurotsubaki')} draggable={false} /><div className="bar" /><div className="rec">{L('遺言', 'WILL')}</div>
      </div>}
      {place === 'desk' && <div className="paper-ink" aria-live="polite">{run.slice(0, i + 1).filter((x) => x.k === 'ink').slice(-1).map((x) => x.k === 'ink' && <div key="ink"><b>{x.text}</b>{x.small && <span>{x.small}</span>}</div>)}</div>}
      <div className="matte" />
      {text && <Spoken key={i} b={text} next={next} />}
      {b.k === 'when' && <Still key={i} next={next} onAuto={drift} auto={3000}><div className="when"><b>{b.text.replace('{T}', time)}</b><small>{b.sub}</small></div></Still>}
      {b.k === 'ink' && <Still key={i} next={next} onAuto={drift} min={700} auto={2600} />}
      {b.k === 'out' && <Still key={i} next={next} onAuto={drift} min={1200} auto={2600} />}
      {b.k === 'letter' && <Still key={i} next={next} min={900}><div className="letter"><div style={{ '--fz': `${Math.min(L(78, 66), Math.floor(L(500, 1900) / Math.max(...b.text.map((t) => t.length))))}px` } as React.CSSProperties}>{b.text.map((t, n) => <p key={t} style={{ animationDelay: `${0.35 + n * 0.5}s` }}>{t}</p>)}<em style={{ animationDelay: `${0.35 + b.text.length * 0.5}s` }}>{b.sign}</em></div><i className="more on">▼</i></div></Still>}
      {b.k === 'sin' && <WriteSin onPick={(s) => { onSin?.(s); next(); }} />}
      {b.k === 'choose' && <Choose key={i} b={b} onPick={choose} />}
      {b.k === 'peel' && <Peel next={next} />}
      {b.k === 'uproar' && <Still key={i} next={next} min={900}><div className="uproar">{UPROAR.map(([p, t], n) => <div key={p} style={{ animationDelay: `${n * 0.07}s` }}><Portrait id={p} expr="shaken" /><b>{t}</b></div>)}</div></Still>}
      {b.k !== 'uproar' && <button type="button" className="btn sub skip" onClick={() => { ambience('off'); onDone(); }}>{L('物語を飛ばす', 'Skip Story')}</button>}
    </div>
  );
}

export function Prologue({ time, sin, onSin, onDone }: { time: string; sin?: Sin; onSin: (s: Sin) => void; onDone: () => void }) {
  const [over, setOver] = useState(false);
  if (over) return <Brief onDone={onDone} />;
  return <Play beats={STORY} time={time} sin={sin} onSin={onSin} onDone={() => setOver(true)} />;
}
