/** 札・帯・振り返り。競る前に見た帯と同じ帯の上に、切って分かった中身を重ねる */
import { useMemo } from 'react';
import { range, span, mean, type Dream } from '../../core/belief';
import { KEYS, LOOKS, TRICKS, suspect, type Fish, type Key, type Trick, type Truth } from '../../core/fish';
import { claimed, mindsOf, readOf, type Week } from '../../core/week';
import type { Account } from '../../core/why';
import { DAYS_OLD, GEAR, KEY, LOOK, NO, NOD, NODS, SEA, SHORT, TRICK, headline, level, man, plumpW, plus, r50, story, verdict } from '../words';

export interface Read { d: Dream[]; lo: number; hi: number; mid: number; band: Record<Key, [number, number]> }
/** 自分の見立て。札と手がかりと、そばで見た様子から。同じ材料なら作り直さない */
export function useRead(w: Week, f: Fish | undefined): Read | null { const key = f ? [w.day, f.id, Object.keys(f.seen).join(), w.orders.map((o) => +o.taken).join(''), w.watched.join()].join('|') : ''; return useMemo(() => { if (!f) return null; const d = readOf(w, f), [lo, hi] = span(d); return { d, lo, hi, mid: mean(d), band: { fat: range(d, 'fat'), hue: range(d, 'hue'), burn: range(d, 'burn') } }; }, [key]); }
export const half = (x: number) => Math.round(x / 50) * 50;
/** 帯の横の言葉。幅が広いうちは言い切らない */
const word = (k: Key, [a, b]: [number, number]) => (level[k](a) === level[k](b) ? level[k](a) : b - a > 0.42 ? '分からない' : `${level[k](a)}〜${level[k](b)}`);
export function Bars({ band, truth }: { band: Record<Key, [number, number]>; truth?: Truth }) { return <div className="bars3">{KEYS.map((k) => { const [a, b] = band[k], out = truth && (truth[k] < a - 0.04 || truth[k] > b + 0.04); return <div key={k} className={k}><b>{KEY[k]}</b><i><u style={{ left: `${a * 100}%`, width: `${Math.max(4, (b - a) * 100)}%` }} />{truth && <s style={{ left: `${truth[k] * 100}%` }} className={out ? 'out' : ''} />}</i><span>{truth ? level[k](truth[k]) : word(k, band[k])}</span></div>; })}</div>; }
const LOOK_OF: Record<Trick, 'tail' | 'belly' | 'dig'> = { ice: 'tail', soft: 'belly', patch: 'dig' };
export function Card({ w, f, read, cap, set }: { w: Week; f: Fish; read: Read; cap: number; set?: (yen: number) => void }) {
  const m = mindsOf(w), sly = (k: Trick) => (w.tricks.includes(k) && suspect(f, k) ? 'sly' : ''), care = TRICKS.filter((k) => w.tricks.includes(k) && suspect(f, k) && f.seen[LOOK_OF[k]]), mine = claimed(w) === f.id;
  return <div className="notes"><b className="name">{NO[f.id]}<span>{f.kg}キロ</span><span>{plumpW(f.plump)}</span></b>{mine && <p className="care">老舗が先に取る魚。手は上げられない</p>}
    <p className="chips"><em className={sly('patch')}>{SEA[f.sea]}の{GEAR[f.gear]}</em><em className={sly('soft')}>揚がって{DAYS_OLD[f.days]}</em>{f.iced && <em className={sly('ice')}>氷がよく効く</em>}{f.spiked && <em>頭に締め穴</em>}</p>
    <Bars band={read.band} />{w.watched.length > 0 && <p className="faces">{w.watched.map((r) => <em key={r} className={`n${m[r].nods[f.id]}`} title={NOD[m[r].nods[f.id]!]}>{SHORT[r]} {NODS[m[r].nods[f.id]!]}</em>)}</p>}{care.map((k) => <p key={k} className="care">用心：{TRICK[k][0]}</p>)}
    <p className="worth"><span>引き合う値</span><strong>{r50(read.lo)}〜{r50(read.hi)}円</strong></p>{!mine && <p className="cap"><span>付け値</span><strong>{cap.toLocaleString('ja-JP')}円</strong>{set && <i><button aria-label="付け値を下げる" data-cap="down" onClick={() => set(half(Math.max(500, cap - 100)))}>−</button><button aria-label="付け値を上げる" data-cap="up" onClick={() => set(half(cap + 100))}>＋</button></i>}</p>}</div>;
}
/** 一本の振り返り。一番大きい訳だけを話し、残りは一行ずつ。足すと必ず実際の儲けになる */
export function Tale({ a, f, two }: { a: Account; f: Fish; two: boolean }) {
  const key = a.lines[0]!, bad = a.real < 0, show = key.yen < -3000 ? key : null, rest = a.lines.filter((l) => l !== show && Math.abs(l.yen) >= 500), learned = a.trick;
  return <><p className="verdict">{verdict(a)}</p><h3>読みと、本当の中身</h3><Bars band={a.band} truth={f.truth} /><p className="key"><u />競る前の読み<s />切って分かった中身</p>
    {show && <div className="tale" data-cause={show.cause}><h3>{bad ? '外れた一番の訳' : '一番大きかった読み違い'}<em>{plus(show.yen)}</em></h3><p className="head">{headline(show)}</p><dl>{story(show, a, f.truth, two).map(([k, t]) => <div key={k}><dt>{k}</dt><dd>{t}</dd></div>)}</dl></div>}{learned && <p className="learn">目利き帳に「{TRICK[learned][0]}」を書いた。次からは、読みの帯に入る。</p>}
    <h3>儲けの内訳</h3><table className="sums"><tbody><tr><th>読みどおりなら</th><td>{plus(a.hoped)}</td></tr>{show && <tr><th>{headline(show)}</th><td>{plus(show.yen)}</td></tr>}{rest.map((l, i) => <tr key={i}><th>{headline(l)}</th><td>{plus(l.yen)}</td></tr>)}<tr className="sum"><th>この魚の儲け</th><td>{plus(a.real)}</td></tr></tbody></table></>;
}
void man; void LOOKS; void LOOK;
