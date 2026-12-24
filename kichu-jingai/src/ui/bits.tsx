import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { PEOPLE, type Card, type PersonId } from '../engine';
import { sfx, unlockAudio } from './audio';
import { portraitUrl, type Expr } from './portraits';
import { roomUrl } from './rooms';
import { useSettings } from './settings';

export const YEN_PER_UNIT = 888; // 0.1% = 888 万円（総額 88 億 8000 万円）
export const pct = (n: number) => `${(n / 10).toFixed(1)}%`;
export function yen(units: number): string {
  const man = units * YEN_PER_UNIT;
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

export function Portrait({ id, expr = 'normal', glitch = 0, className = '' }: {
  id: PersonId | 'genzo'; expr?: Expr; glitch?: 0 | 1 | 2 | 3; className?: string;
}) {
  return (
    <span className={`portrait p-${id} g${glitch} ${className}`}>
      <img src={portraitUrl(id, expr)} alt={id === 'genzo' ? '黒椿 玄蔵' : PEOPLE[id].name} draggable={false} />
      {glitch > 0 && <>
        <img className="gl a" src={portraitUrl(id, expr)} alt="" />
        <img className="gl b" src={portraitUrl(id, glitch > 1 ? 'glitch' : expr)} alt="" />
        <img className="gl c" src={portraitUrl(id, glitch > 1 ? 'glitch' : expr)} alt="" />
      </>}
    </span>
  );
}

const KIND = { sighting: '跡', empty: '空', slip: '実', body: '体' } as const;
export function CardView({ card, big, selected, onClick, hotkey, dim }: {
  card: Card; big?: boolean; selected?: boolean; onClick?: () => void; hotkey?: string; dim?: boolean;
}) {
  const body = <>
    <i className="ph" style={{ backgroundImage: roomUrl(card.room) }} /><i className="cord" />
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
    <div className="beads" role="img" aria-label={`数珠 残り${n}`}>
      {Array.from({ length: 7 }, (_, i) => <i key={i} className={i < n ? 'on' : ''} />)}
      <span>数珠</span>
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
      if ((e.target as HTMLElement).closest?.('.skip,input,.panel')) return;
      e.preventDefault();
      ref.current();
    };
    addEventListener('keydown', on);
    return () => removeEventListener('keydown', on);
  }, [active]);
}

export function useTypewriter(text: string, cps = 38) {
  const [n, setN] = useState(0);
  useEffect(() => {
    setN(0);
    let i = 0;
    const id = setInterval(() => {
      i++;
      if (i % 2) sfx.type();
      setN(i);
      if (i >= text.length) clearInterval(id);
    }, 1000 / cps);
    return () => clearInterval(id);
  }, [text, cps]);
  const finish = useCallback(() => setN(text.length), [text]);
  return { shown: text.slice(0, n), done: n >= text.length, finish };
}

export interface Line {
  who?: PersonId;
  text: string;
  expr?: Expr;
  glitch?: 0 | 1 | 2 | 3;
  sound?: () => void;
}

/** 台詞送り。1 回目の入力で全文表示、2 回目で次へ */
export function Dialogue({ lines, onDone, big = true }: { lines: Line[]; onDone: () => void; big?: boolean }) {
  const [i, setI] = useState(0);
  const line = lines[i]!;
  const text = plain(line.text);
  const tw = useTypewriter(text);
  useEffect(() => { line.sound?.(); }, [line]);
  const next = () => {
    if (!tw.done) return tw.finish();
    sfx.ok();
    if (i + 1 < lines.length) setI(i + 1); else onDone();
  };
  useAdvance(next);
  const p = line.who && PEOPLE[line.who];
  return (
    <div className="dialogue" onClick={next}>
      {big && line.who && <Portrait key={line.who} id={line.who} expr={line.expr} glitch={line.glitch} className="talker" />}
      <div className={`talkbox ${p ? '' : 'narr'} ${line.glitch && line.glitch > 1 ? 'cy' : ''}`}>
        {p && <header><b>{p.name}</b><small>{p.role}</small></header>}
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
