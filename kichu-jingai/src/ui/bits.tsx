import { hear } from './Log';
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { PEOPLE, type Card, type Kura, type PersonId } from '../engine';
import { Shatter } from './Burst';
import { bark, sfx, unlockAudio } from './audio';
import { cel, portraitUrl, type Cel, type Expr, type Who } from './portraits';
import { itemUrl, stageUrl } from './rooms';
import { useSettings } from './settings';
import { EN, L } from './lang';

export const YEN_PER_UNIT = 888; // 0.1% = 888 万円（総額 88 億 8000 万円）
export const pct = (n: number) => `${(n / 10).toFixed(1)}%`;
export function yen(units: number): string {
  const man = units * YEN_PER_UNIT;
  if (EN) return man >= 100_000 ? `¥${(man / 100_000).toFixed(2)} billion` : `¥${(man / 100).toFixed(1).replace('.0', '')} million`;
  const oku = Math.floor(man / 10000);
  const rest = man % 10000;
  return `${oku ? `${oku}億` : ''}${rest ? `${rest.toLocaleString()}万` : ''}円`;
}

/** [[急所]] と 【痕跡】 を強調する */
export function Rich({ text }: { text: string }) {
  return <>{text.split(/(\[\[.+?\]\]|【.+?】)/).map((s, i) => {
    if (s.startsWith('[[')) return <em key={i} className="kp">{s.slice(2, -2)}</em>;
    if (s.startsWith('【')) return <em key={i} className="trace">{s.slice(1, -1)}</em>;
    return s;
  })}</>;
}
export const plain = (t: string) => t.replace(/\[\[|\]\]/g, '');

/** 1600×900 の舞台を窓に合わせて拡縮する */
export function Stage({ children }: { children: ReactNode }) {
  const [k, setK] = useState(1);
  const { calm } = useSettings();
  useLayoutEffect(() => {
    const fit = () => setK(Math.min(innerWidth / 1600, innerHeight / 900));
    fit();
    addEventListener('resize', fit);
    return () => removeEventListener('resize', fit);
  }, []);
  return (
    <div className={`viewport ${calm ? 'calm' : ''}`} onPointerDownCapture={unlockAudio} onKeyDownCapture={unlockAudio}>
      <div className="stage" style={{ transform: `translate(-50%,-50%) scale(${k})` }}>{children}</div>
    </div>
  );
}

/** 差し替えの一コマ。位置は立ち絵全体に対する百分率 */
const Patch = ({ c, on }: { c: Cel | null; on: RefObject<HTMLImageElement | null> }) => c && <img ref={on} className="cel" src={c.url} alt="" draggable={false} style={{ left: `${c.box[0]}%`, top: `${c.box[1]}%`, width: `${c.box[2]}%`, height: `${c.box[3]}%`, opacity: 0 }} />;

export const nameOf = (id: Who) => (id === 'genzo' ? L('黒椿 玄蔵', 'Genzo Kurotsubaki') : id === 'guest' ? L('黒椿 ひな', 'Hina Kurotsubaki') : PEOPLE[id].name);

/** 蔵の一票で、座敷にいない者。閉じ込められていれば黒電話が、帰らなかったなら空の座布団が、その席に出る */
export const Away = createContext<Kura | null>(null);
export const useAway = (id?: PersonId): Kura['state'] | null => { const k = useContext(Away); return k && k.who === id ? k.state : null; };

export interface Figure { id: Who; expr?: Expr; glitch?: 0 | 1 | 2 | 3; className?: string; talking?: boolean; /** 電話の向こうの顔を、思い浮かべている */ mind?: boolean }
export function Portrait({ mind, ...f }: Figure) {
  const st = useAway(f.id === 'genzo' || f.id === 'guest' ? undefined : f.id);
  if (!st || st === 'open') return <Face {...f} />;
  if (mind) return <Face {...f} className={`${f.className ?? ''} mind`} />;
  return <span className={`portrait wire ${st} ${f.talking ? 'live' : ''} ${f.className ?? ''}`}><img src={stageUrl(st === 'shut' ? 'seat-phone' : 'seat-empty')} alt={st === 'shut' ? L(`${nameOf(f.id)}につながる黒電話`, `The telephone to ${nameOf(f.id)}`) : L('空いた座布団', 'An empty cushion')} draggable={false} /></span>;
}
/** 立ち絵。ひとりでにまばたきし、talking の間は口が動く */
function Face({ id, expr = 'normal', glitch = 0, className = '', talking = false }: Figure) {
  const blink = useRef<HTMLImageElement>(null), lips = useRef<HTMLImageElement>(null);
  useEffect(() => {
    let t = 0;
    const set = (v: string) => { if (blink.current) blink.current.style.opacity = v; };
    // 続けて二度つむることがある。機械の眼だけは、間隔が揺れない
    const loop = () => { t = window.setTimeout(() => { set('1'); t = window.setTimeout(() => { set('0'); if (Math.random() < 0.22) t = window.setTimeout(() => { set('1'); t = window.setTimeout(() => { set('0'); loop(); }, 90); }, 110); else loop(); }, 110); }, 1500 + Math.random() * 4200); };
    loop();
    return () => { clearTimeout(t); set('0'); };
  }, [id, expr]);
  useEffect(() => {
    const el = lips.current;
    if (!talking || !el) return;
    let open = false, t = 0;
    const flap = () => { open = !open; el.style.opacity = open ? '1' : '0'; t = window.setTimeout(flap, open ? 70 + Math.random() * 70 : 50 + Math.random() * 60); };
    flap();
    return () => { clearTimeout(t); el.style.opacity = '0'; };
  }, [talking, id, expr]);
  return (
    <span className={`portrait p-${id} g${glitch} ${className}`}>
      <img src={portraitUrl(id, expr)} alt={nameOf(id)} draggable={false} />
      <Patch c={cel(id, expr, 'blink')} on={blink} /><Patch c={cel(id, expr, 'talk')} on={lips} />
      {glitch > 0 && <>
        <img className="gl a" src={portraitUrl(id, expr)} alt="" />
        <img className="gl b" src={portraitUrl(id, glitch > 1 ? 'glitch' : expr)} alt="" />
        <img className="gl c" src={portraitUrl(id, glitch > 1 ? 'glitch' : expr)} alt="" />
      </>}
    </span>
  );
}

const KIND = L({ sighting: '跡', empty: '空', slip: '実', body: '体', word: '言' }, { sighting: 'TRACE', empty: 'NO ONE', slip: 'FACT', body: 'BODY', word: 'WORDS' });
export function CardView({ card, big, selected, onClick, hotkey, dim }: {
  card: Card; big?: boolean; selected?: boolean; onClick?: () => void; hotkey?: string; dim?: boolean;
}) {
  const body = <>
    <i className="ph" style={{ backgroundImage: itemUrl(card.art) }} /><i className="cord" />
    <span className="kind">{KIND[card.kind]}</span>
    <b>{card.name}</b>
    <p><Rich text={card.text} /></p>
    {hotkey && <kbd>{hotkey}</kbd>}
  </>;
  const cls = `fuda ${big ? 'big' : ''} ${selected ? 'sel' : ''} ${dim ? 'dim' : ''} k-${card.kind}`;
  return onClick ? <button type="button" className={cls} onClick={onClick}>{body}</button> : <div className={cls}>{body}</div>;
}

export function Beads({ n }: { n: number }) {
  return (
    <div className="beads" role="img" aria-label={L(`数珠 残り${n}`, `Prayer beads left: ${n}`)}>
      {Array.from({ length: 7 }, (_, i) => <i key={i} className={i < n ? 'on' : ''} />)}
      <span>{L('数珠', 'Beads')}</span>
    </div>
  );
}

/** 決定キーとクリックで進む操作。押しっぱなしの連打は無視する */
export function useAdvance(fn: () => void, active = true) {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => {
    if (!active) return;
    const on = (e: KeyboardEvent) => {
      if (e.repeat || (e.key !== 'Enter' && e.key !== ' ')) return;
      if ((e.target as HTMLElement).closest?.('.skip,.relog,input,.panel')) return;
      e.preventDefault();
      ref.current();
    };
    addEventListener('keydown', on);
    return () => removeEventListener('keydown', on);
  }, [active]);
}

export function useTypewriter(text: string, cps = L(38, 66), spoken = false) {
  const [n, setN] = useState(0);
  useEffect(() => {
    setN(0);
    let i = 0;
    const ms = Math.round(1000 / cps);
    const id = setInterval(() => {
      i++;
      if (!spoken && i % L(2, 3) === 1) sfx.type();
      setN(i);
      if (i >= text.length) clearInterval(id);
    }, ms);
    return () => { clearInterval(id); };
  }, [text, cps, spoken]);
  const finish = useCallback(() => { setN(text.length); }, [text]);
  return { shown: text.slice(0, n), done: n >= text.length, finish };
}

/** 台詞を文字で送る。人の台詞（spoken）では音を鳴らさない。句読点で息を継ぎ、部分ごとに速さを変えられる。lead は話し出すまでの間 */
export function useSpeech(parts: [string, number][], lead = 0, spoken = false) {
  const text = parts.map((p) => p[0]).join('');
  const [n, setN] = useState(0);
  const timer = useRef(0);
  useEffect(() => {
    const speed = parts.flatMap(([t, ms]) => Array.from({ length: t.length }, () => ms));
    /** その文字のあとに置く息継ぎ */
    const rest = (k: number) => { const c = text[k]!; return /[。！？]/.test(c) || (/[.!?]/.test(c) && text[k + 1] === ' ') ? 150 : /[、,]/.test(c) ? 70 : 0; };
    let i = 0;
    const step = () => {
      const c = text[i] ?? '', ms = speed[i] ?? 30, wait = ms + rest(i);
      i++; setN(i);
      if (!spoken && /[^\s。、…！？「」“”.,!?]/.test(c) && (ms > 80 ? i % 2 : i % L(3, 5) === 1)) sfx.type();
      if (i < text.length) timer.current = window.setTimeout(step, wait);
    };
    setN(0);
    timer.current = window.setTimeout(step, lead + 20);
    return () => { clearTimeout(timer.current); };
  }, [text]); // eslint-disable-line react-hooks/exhaustive-deps
  const finish = useCallback(() => { clearTimeout(timer.current); setN(text.length); }, [text]);
  return { text, shown: text.slice(0, n), done: n >= text.length, finish };
}

export interface Line {
  who?: PersonId;
  text: string;
  expr?: Expr;
  glitch?: 0 | 1 | 2 | 3;
  sound?: () => void;
  /** 声を張る。文字が大きくなり、画面が揺れる */
  loud?: boolean;
}

/** 台詞送り。1 回目の入力で全文表示、2 回目で次へ。話し手が替わると立つ側も替わり、直前の相手が暗く残る */
export function Dialogue({ lines, onDone, big = true, onLine }: { lines: Line[]; onDone: () => void; big?: boolean; onLine?: (l: Line) => void }) {
  const [i, setI] = useState(0);
  const line = lines[i]!;
  const text = plain(line.text);
  const tw = useTypewriter(text, line.loud ? L(56, 95) : L(38, 66), !!line.who);
  const told = useRef(onLine);
  told.current = onLine;
  useEffect(() => { hear({ who: line.who && PEOPLE[line.who].name, text }); line.sound?.(); if (line.loud && line.who) bark(); told.current?.(line); }, [line]);
  const next = () => {
    if (!tw.done) return tw.finish();
    sfx.ok();
    if (i + 1 < lines.length) setI(i + 1); else onDone();
  };
  useAdvance(next);
  // 右から始め、話し手が替わるたびに反対側へ
  let side = 0, prev: Line | undefined, cur: Line | undefined;
  for (const l of lines.slice(0, i + 1)) if (l.who) { if (cur && cur.who !== l.who) { prev = cur; side = 1 - side; } cur = l; }
  const p = line.who && PEOPLE[line.who], wired = useAway(line.who) === 'shut';
  return (
    <div className={`dialogue ${line.loud ? 'loud' : ''} ${side ? 'left' : ''}`} onClick={next}>
      {big && line.who && prev?.who && <Portrait key={`b${prev.who}`} id={prev.who} expr={prev.expr} className={`talker back ${side ? '' : 'l'}`} />}
      {big && line.who && <Portrait key={`${line.who}${side}`} id={line.who} expr={line.expr} glitch={line.glitch} talking={!tw.done} className={`talker ${side ? 'l' : ''} ${line.loud ? 'punch' : ''}`} />}
      {big && line.who && (line.glitch ?? 0) > 1 && (lines[i - 1]?.glitch ?? 0) < 2 && <Shatter key={`x${i}`} who={line.who} expr={line.expr} left={!!side} deep={line.glitch === 3} />}
      {line.loud && <div className="rush" key={i} />}
      <div className={`talkbox ${p ? '' : 'narr'} ${line.glitch && line.glitch > 1 ? 'cy' : ''}`}>
        {p && <header><b>{p.name}</b><small>{wired ? L('蔵からの電話', 'By phone, from the storehouse') : p.role}</small></header>}
        <p aria-live="polite">{tw.shown}<span className="ghost">{text.slice(tw.shown.length)}</span></p>
        <i className={`more ${tw.done ? 'on' : ''}`}>▼</i>
      </div>
    </div>
  );
}

/** 幕の見出し。自動で消え、クリックでも飛ばせる */
export function Banner({ no, title, sub, onDone }: { no: string; title: string; sub: string; onDone: () => void }) {
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    sfx.drum();
    const id = setTimeout(() => done.current(), 2300);
    return () => clearTimeout(id);
  }, []);
  useAdvance(() => done.current());
  return (
    <div className="banner" onClick={() => done.current()}>
      <div className="stripes" />
      <div className="plate"><i className="brush" /><span>{no}</span><h2>{title}</h2><p>{sub}</p></div>
    </div>
  );
}
