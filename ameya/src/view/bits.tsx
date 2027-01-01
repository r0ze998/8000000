/** 画面の小さな部品 */
import { useEffect, useRef, type ReactNode } from 'react';
import type { Design, Rod } from '../core/kumi';
import { TRAITS, TRAIT_NAME, traitsOf, type Trait } from '../core/taste';
import { draw } from './section';

export const yen = (n: number) => `${n < 0 ? '−' : ''}${Math.abs(Math.round(n)).toLocaleString('ja-JP')}円`;
const pics = new WeakMap<Design, HTMLCanvasElement>();
/** 柄の丸い絵。棒を渡すと、いまの断面になる */
export function Disc({ d, size = 64, rod, at = 0.5, mark = '' }: { d: Design; size?: number; rod?: Rod; at?: number; mark?: string }) {
  const r = useRef<HTMLCanvasElement>(null), n = 128; useEffect(() => { const g = r.current?.getContext('2d'); if (!g) return; if (rod) { draw(g, n, d, rod, at); return; } let c = pics.get(d); if (!c) { c = document.createElement('canvas'); c.width = c.height = n; draw(c.getContext('2d')!, n, d, null, 0.5); pics.set(d, c); } g.clearRect(0, 0, n, n); g.drawImage(c, 0, 0); }, [d, rod, at, mark]); return <canvas className="disc" ref={r} width={n} height={n} style={{ width: size, height: size }} aria-hidden />;
}
const SHORT: Record<Trait, string> = { warm: '明るい', cool: '涼しい', sweet: '桃色', pale: '淡い', vivid: 'にぎやか', calm: 'すっきり', round: '丸くそろう', face: '顔' };
/** 柄の顔つき。点ではなく、どんな柄に見えるか */
export const looksOf = (d: Design) => { const t = traitsOf(d); return TRAITS.filter((k) => t[k] >= 0.55).sort((a, b) => t[b] - t[a]).slice(0, 4); };
export const Looks = ({ d }: { d: Design }) => { const a = looksOf(d); return <span className="looks">{a.length ? a.map((k) => <i key={k} title={TRAIT_NAME[k]}>{SHORT[k]}</i>) : <i className="none">まだ白い</i>}</span>; };
export function Sheet({ title, close, children, foot, wide }: { title: string; close?: (() => void) | undefined; children: ReactNode; foot?: ReactNode; wide?: boolean }) { const r = useRef<HTMLDivElement>(null); useEffect(() => { r.current?.focus(); const k = (e: KeyboardEvent) => { if (e.key === 'Escape') close?.(); }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, [close]); return <div className="veil"><div className={`sheet${wide ? ' wide' : ''}`} role="dialog" aria-label={title} tabIndex={-1} ref={r}><div className="top"><h2>{title}</h2>{close && <button data-go="close" onClick={close}>とじる</button>}</div><div className="body">{children}</div>{foot && <div className="foot">{foot}</div>}</div></div>; }
const NAMES: Partial<Record<Trait, readonly string[]>> = { face: ['にこにこ', '福の顔', '笑い顔'], sweet: ['桃の輪', '春の衣', '花衣'], cool: ['川風', '水の輪', '青もみじ'], round: ['手まり唄', '花の輪', '回り灯籠'], warm: ['祭の朝', '夕焼け', '紅ひと色'], vivid: ['千代紙', '縁日', '色くらべ'], calm: ['朝の戸口', '一筋', '静かな庭'], pale: ['春霞', '白い息', '薄紙'] };
/** 名の案。打つのが面倒なら、そのまま使える */
export const nameFor = (d: Design, used: readonly string[], n: number) => { const all = looksOf(d).flatMap((k) => NAMES[k] ?? []).filter((x) => !used.includes(x)); return all[n % Math.max(1, all.length)] ?? `柄 ${used.length + 1}`; };
