import { useEffect, useRef, useState } from 'react';
import { PEOPLE, PERSON_IDS, type PersonId } from '../engine';
import { ambience, setMusic, sfx } from './audio';
import { Dialogue, Portrait, useAdvance, useTypewriter } from './bits';
import { CutIn } from './CutIn';
import { Motes } from './fx';
import { portraitUrl } from './portraits';
import { roomUrl, stageUrl } from './rooms';
import { broken, PEEL, SINS, STORY, UPROAR, type Beat, type Place, type Sin } from './story';

type Text = Extract<Beat, { k: 'cap' | 'shade' | 'say' }>;

/** 場所ごとの背景。同じ場所が続くあいだは作り直さず、ゆっくり寄り続ける */
function Scenery({ place, view, talking }: { place: Place; view?: string; talking?: PersonId }) {
  // 並びは人物の順と無関係。どれが乾いていても、誰かの手がかりにはならない
  if (place === 'black') return view ? <div className={`cloths ${view}`}>{PERSON_IDS.map((p, i) => <i key={p} style={{ animationDelay: `${i * 0.09}s`, transitionDelay: `${i * 0.1}s` }} />)}</div> : null;
  if (place === 'tv') return <div className="will"><div className="room" style={{ backgroundImage: roomUrl('butsuma') }} /></div>;
  const bg = `url("${stageUrl(place === 'zashiki' ? 'title' : place)}")`;
  return (
    <div className={`set ${place} ${view ?? ''}`}>
      <div className="pic" style={{ backgroundImage: bg }}>{place === 'gate' && <><b className="ki">忌</b><b className="ki chu">中</b></>}</div>
      {place === 'gate' && <Motes key="r" kind="rain" n={190} />}
      {place === 'desk' && <><div className="lamp" /><Motes kind="dust" n={26} /></>}
      {place === 'genkan' && <Motes kind="dust" n={40} />}
      {place === 'zashiki' && <>
        <div className={`crowd ${talking ? 'back' : ''}`} aria-hidden>{PERSON_IDS.map((p, i) => <div key={p} style={{ left: 10 + i * 207, animationDelay: `${i * 0.05}s` }}><Portrait id={p} /></div>)}</div>
        <Motes kind="petal" n={18} />
      </>}
    </div>
  );
}

/** 文字を送る場面。1 回目の入力で全文、2 回目で次へ */
function Spoken({ b, next }: { b: Text; next: () => void }) {
  const tw = useTypewriter(b.text, b.k === 'shade' ? 17 : 30);
  useAdvance(() => (tw.done ? next() : tw.finish()));
  const words = <>{tw.shown}<span className="ghost">{b.text.slice(tw.shown.length)}</span></>;
  const more = <i className={`more ${tw.done ? 'on' : ''}`}>▼</i>;
  if (b.k === 'cap') return <div className={`cap ${b.view === 'shoes' ? 'high' : ''}`}><p aria-live="polite">{words}</p>{more}</div>;
  if (b.k === 'shade') return <div className="shade"><p aria-live="polite" data-t={tw.shown}>{words}</p>{more}</div>;
  const p = b.who === 'genzo' ? { name: '黒椿 玄蔵', role: '故人' } : PEOPLE[b.who];
  return <>
    {b.who !== 'genzo' && <Portrait id={b.who} expr={b.expr} className={`talker ${b.card ? 'enter' : ''}`} />}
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
    <div className="sins"><h2>あなたの罪を、ひとつ書く</h2>
      <div className="row">{SINS.map((s, i) => (
        <button key={s.label} type="button" className={`envelope ${picked === i ? 'on' : picked !== null ? 'off' : ''}`} onClick={() => pick(i)}>
          <i className="knot" /><small>御罪</small><span>{broken(s.label)}</span><kbd>{i + 1}</kbd>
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
      <h2>どれが嘘か。手紙を叩きつけろ</h2>
      <div className="row">{PEEL.lines.map((t, i) => (
        <button key={t} type="button" className={`claim ${tries && i === PEEL.lie ? 'hint' : ''}`} onClick={() => pick(i)}><kbd>{i + 1}</kbd><span>{broken(t)}</span></button>
      ))}</div>
      <div className="sealed"><i className="wax" /><b>封をした手紙</b><small>わしが嘘をついたら、開けろ</small></div>
    </div>
    {miss !== null && <Dialogue lines={[PEEL.wrong[miss]!]} onDone={() => setMiss(null)} />}
  </>;
}

const STEPS: [string, string, string][] = [
  ['調', '屋敷を調べる', '部屋を回って、証拠の札を集める。人とも話せる。'],
  ['剥', '嘘を剥がす', '論戦で、札と食い違う言葉を見つけたら斬る。剥がすと、その者の罪が出る。'],
  ['指', 'AIを指す', '三幕のあと、罪の裏づけがない一人を名指しする。'],
];
/** 物語の終わりに、やることだけを一枚で渡す */
function Brief({ onDone }: { onDone: () => void }) {
  useEffect(() => { ambience('off'); setMusic('quiet'); sfx.drum(); }, []);
  return (
    <div className="brief">
      <div className="pic" style={{ backgroundImage: `url("${stageUrl('title')}")` }} />
      <h2>七人の中から、AIを見つけ出せ</h2>
      <div className="row">{STEPS.map(([c, h, t], i) => <section key={c} style={{ animationDelay: `${0.15 + i * 0.14}s` }}><i>{c}</i><h3>{h}</h3><p>{t}</p></section>)}</div>
      <div className="proofs"><p><b>人間</b>剥がすと、罪と証拠が出る</p><p className="ai"><b>AI</b>剥がしても、証拠が出ない</p></div>
      <button type="button" className="btn red" autoFocus onClick={() => { sfx.bigBell(); onDone(); }}>夜明けまでに、剥がす</button>
    </div>
  );
}

export function Prologue({ time, onSin, onDone }: { time: string; onSin: (s: Sin) => void; onDone: () => void }) {
  const [i, setI] = useState(0);
  const [sin, setSin] = useState<Sin | null>(null);
  const over = i >= STORY.length;
  const b = STORY[Math.min(i, STORY.length - 1)]!;
  let place: Place = 'black';
  for (let k = Math.min(i, STORY.length - 1); k >= 0; k--) if (STORY[k]!.place) { place = STORY[k]!.place!; break; }
  useEffect(() => { if (!over) STORY[i]!.on?.(); }, [i, over]);
  useEffect(() => () => ambience('off'), []);
  // 筆の字は初出で遅れて出ないよう、使う文字を先に読み込む
  useEffect(() => { void document.fonts.load('400 60px "Yuji Boku"', JSON.stringify([STORY, SINS]) + PERSON_IDS.map((p) => PEOPLE[p].name).join('')); }, []);
  if (over) return <Brief onDone={onDone} />;

  const next = () => { sfx.ok(); setI(i + 1); };
  const drift = () => setI(i + 1); // 自動で進むときは音を鳴らさない
  const answer: Text | null = b.k === 'answer' ? { k: 'say', who: 'haitani', text: (sin ?? SINS[0]!).reply } : null;
  const text = answer ?? (b.k === 'cap' || b.k === 'shade' || b.k === 'say' ? b : null);
  const tap = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('button,.dialogue,.cut')) return;
    dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
  };
  return (
    <div className="prologue" onClick={tap}>
      <Scenery key={place} place={place} view={b.k === 'cap' ? b.view : undefined} talking={b.k === 'say' && b.who !== 'genzo' ? b.who : undefined} />
      {place === 'tv' && (b.k !== 'say' || b.who === 'genzo') && b.k !== 'letter' && <div className={`tv ${b.k === 'peel' ? 'aside' : ''}`}>
        <div className="scene" style={{ backgroundImage: roomUrl('hanare') }} /><img src={portraitUrl('genzo', b.k === 'say' ? b.expr : undefined)} alt="黒椿 玄蔵" draggable={false} /><div className="bar" /><div className="rec">遺言</div>
      </div>}
      {place === 'desk' && <div className="paper-ink" aria-live="polite">{STORY.slice(0, i + 1).filter((x) => x.k === 'ink').slice(-1).map((x) => x.k === 'ink' && <div key="ink"><b>{x.text}</b>{x.small && <span>{x.small}</span>}</div>)}</div>}
      <div className="matte" />
      {text && <Spoken key={i} b={text} next={next} />}
      {b.k === 'when' && <Still key={i} next={next} onAuto={drift} auto={3000}><div className="when"><b>{b.text.replace('{T}', time)}</b><small>{b.sub}</small></div></Still>}
      {b.k === 'ink' && <Still key={i} next={next} onAuto={drift} min={700} auto={2600} />}
      {b.k === 'out' && <Still key={i} next={next} onAuto={drift} min={1200} auto={2600} />}
      {b.k === 'letter' && <Still key={i} next={next} min={900}><div className="letter"><div>{b.text.map((t, n) => <p key={t} style={{ animationDelay: `${0.35 + n * 0.5}s` }}>{t}</p>)}<em style={{ animationDelay: `${0.35 + b.text.length * 0.5}s` }}>{b.sign}</em></div><i className="more on">▼</i></div></Still>}
      {b.k === 'sin' && <WriteSin onPick={(s) => { setSin(s); onSin(s); next(); }} />}
      {b.k === 'peel' && <Peel next={next} />}
      {b.k === 'uproar' && <Still key={i} next={next} min={900}><div className="uproar">{UPROAR.map(([p, t], n) => <div key={p} style={{ animationDelay: `${n * 0.07}s` }}><Portrait id={p} expr="shaken" /><b>{t}</b></div>)}</div></Still>}
      {b.k !== 'uproar' && <button type="button" className="btn sub skip" onClick={() => { ambience('off'); setI(STORY.length); }}>物語を飛ばす</button>}
    </div>
  );
}
