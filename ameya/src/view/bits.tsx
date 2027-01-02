/** 画面の小さな部品 */
import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { blank, nearest, type Design, type Ink, type Rod } from '../core/kumi';
import type { State } from '../core/shop';
import { KINDS, KIND_NAME, TRAITS, traitsOf, type Trait } from '../core/taste';
import { cover, type Part } from '../core/tehon';
import { draw } from './section';

export const yen = (n: number) => `${n < 0 ? '−' : ''}${Math.abs(Math.round(n)).toLocaleString('ja-JP')}円`;
const pics = new WeakMap<Design, HTMLCanvasElement>();
/** 柄の丸い絵。棒を渡すと、いまの断面になる */
export function Disc({ d, size = 64, rod, at = 0.5, mark = '' }: { d: Design; size?: number; rod?: Rod; at?: number; mark?: string }) {
  const r = useRef<HTMLCanvasElement>(null), n = 160; useEffect(() => { const g = r.current?.getContext('2d'); if (!g) return; if (rod) { draw(g, n, d, rod, at); return; } let c = pics.get(d); if (!c) { c = document.createElement('canvas'); c.width = c.height = n; draw(c.getContext('2d')!, n, d, null, 0.5); pics.set(d, c); } g.clearRect(0, 0, n, n); g.drawImage(c, 0, 0); }, [d, rod, at, mark]); return <canvas className="disc" ref={r} width={n} height={n} style={{ width: size, height: size }} aria-hidden />;
}
/** 絵札で大きく見せる割合 */
const ZOOM: Partial<Record<Part | 'stick', number>> = { stick: 3.2, dot: 2.1, petal: 1.9, eyes: 1.35, leaf: 1.6, star: 2 };
/** 部品の絵札。いまの色で、置いた時の形を見せる */
export function Shape({ part, ink }: { part: Part | 'stick'; ink: Ink }) { const d = useMemo(() => { const b = blank(), i = nearest(0, part === 'ring' ? 0.55 : 0); if (ink === 'white') b.cells.fill('pink'); b.rim = ink === 'white' ? 'pink' : 'white'; (part === 'stick' ? [i] : cover(part, i)).forEach((j) => (b.cells[j] = ink)); return b; }, [part, ink]); const z = 40 * (ZOOM[part] ?? 1.12); return <span className="shape"><Disc d={d} size={z} /></span>; }
/** 舞台の物に添える札。画面の端に収めながら追いかける */
export function Pin({ at, className = '', children }: { at: () => [x: number, y: number, /** 頭の幅の半分。上に入らない時は、顔の左へ出す */ side?: number] | null; className?: string; children: ReactNode }) {
  const r = useRef<HTMLDivElement>(null), f = useRef(at); f.current = at; const go = () => { const e = r.current, p = f.current(); if (!e) return; if (!p) { e.style.visibility = 'hidden'; return; } const w = e.offsetWidth, h = e.offsetHeight, by = p[2] !== undefined && p[1] - h - 12 < 54 && p[0] - p[2] - w - 14 > 4, x = by ? p[0] - p[2]! - w - 14 : Math.min(innerWidth - w - 10, Math.max(10, p[0] - w / 2)), y = Math.max(66, by ? p[1] + p[2]! - h / 2 : p[1] - h - 12); e.classList.toggle('by', by); e.style.visibility = ''; e.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; e.style.setProperty('--tail', `${Math.min(w - 22, Math.max(22, p[0] - x)).toFixed(0)}px`); }; /* 舞台が描かれた時と、中身が変わった時だけ置き直す */ useEffect(() => go()); useEffect(() => window.__a?.stage.onDraw(() => go()), []); return <div ref={r} className={`pin ${className}`}>{children}</div>;
}
const SHORT: Record<Trait, string> = { warm: '明るい', cool: '涼しい', sweet: '桃色', pale: '淡い', vivid: 'にぎやか', calm: 'すっきり', round: '丸くそろう', face: '顔', fine: '細かい' };
export const looksOf = (d: Design) => { const t = traitsOf(d); return TRAITS.filter((k) => t[k] >= 0.55).sort((a, b) => t[b] - t[a]).slice(0, 3); };
/** よろこびそうな客。客の一言から分かった好みだけで言う */
export const fansOf = (s: State, d: Design) => { const t = traitsOf(d); return KINDS.filter((k) => s.known[k]?.some((a) => t[a] >= 0.55)); };
export const Fans = ({ s, d }: { s: State; d: Design }) => { const f = fansOf(s, d), l = looksOf(d); return <span className="fans">{f.length ? <><b>{f.length >= 6 ? 'だれも' : f.map((k) => KIND_NAME[k]).join('・')}</b>がよろこびそう</> : l.length ? `${l.map((k) => SHORT[k]).join('・')}柄` : 'まだ白い'}</span>; };
const PATH = { back: 'M15 5l-7 7 7 7', undo: 'M9 7H15a5 5 0 010 10H8M9 7l-4 0M9 3L5 7l4 4', dice: 'M5 5h14v14H5zM9 9h.01M15 9h.01M12 12h.01M9 15h.01M15 15h.01', drop: 'M12 3c4 5 6 8 6 11a6 6 0 01-12 0c0-3 2-6 6-11z', fast: 'M5 6l7 6-7 6zM12 6l7 6-7 6z', moon: 'M19 14a8 8 0 01-9-10 8 8 0 109 10z', book: 'M5 4h12a2 2 0 012 2v14H7a2 2 0 01-2-2zM9 4v16', gear: 'M5 7h8M17 7h2M5 12h2M11 12h8M5 17h8M17 17h2M15 5v4M9 10v4M15 15v4', note: 'M4 6h16v12H4zM4 7l8 6 8-6', fire: 'M12 3c1 4 5 5 5 10a5 5 0 01-10 0c0-2 1-3 2-4 0 2 1 3 2 3 1-3-1-5 1-9z' };
export const Icon = ({ k }: { k: keyof typeof PATH }) => <svg className="icon" viewBox="0 0 24 24" aria-hidden><path d={PATH[k]} /></svg>;
export function Sheet({ title, close, children, foot, wide }: { title: string; close?: (() => void) | undefined; children: ReactNode; foot?: ReactNode; wide?: boolean }) { const r = useRef<HTMLDivElement>(null), c = useRef(close); c.current = close; useEffect(() => { r.current?.focus(); const k = (e: KeyboardEvent) => { if (e.key === 'Escape') c.current?.(); }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, []); return <div className="veil" onPointerDown={(e) => { if (e.target === e.currentTarget) close?.(); }}><div className={`sheet${wide ? ' wide' : ''}`} role="dialog" aria-label={title} tabIndex={-1} ref={r}><div className="top"><h2>{title}</h2>{close && <button className="x" data-go="close" aria-label="とじる" onClick={close}><svg className="icon" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18" /></svg></button>}</div><div className="body">{children}</div>{foot && <div className="foot">{foot}</div>}</div></div>; }
const NAMES: Partial<Record<Trait, readonly string[]>> = { face: ['にこにこ', '福の顔', '笑い顔'], sweet: ['桃の輪', '春の衣', '花衣'], cool: ['川風', '水の輪', '青もみじ'], round: ['手まり唄', '花の輪', '回り灯籠'], warm: ['祭の朝', '夕焼け', '紅ひと色'], vivid: ['千代紙', '縁日', '色くらべ'], calm: ['朝の戸口', '一筋', '静かな庭'], pale: ['春霞', '白い息', '薄紙'] };
/** 名の案。打つのが面倒なら、そのまま使える */
export const nameFor = (d: Design, used: readonly string[], n: number) => { const all = looksOf(d).flatMap((k) => NAMES[k] ?? []).filter((x) => !used.includes(x)); return all[n % Math.max(1, all.length)] ?? `柄 ${used.length + 1}`; };
