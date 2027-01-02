/** 札・帯・振り返り。競る前に見た帯と同じ帯の上に、切って分かった中身を重ねる */
import { useMemo } from 'react';
import { range, span, type Dream } from '../../core/belief';
import { KEYS, TRICKS, suspect, type Fish, type Key, type Trick, type Truth } from '../../core/fish';
import { dayOf } from '../../core/days';
import { claimed, mindsOf, netAt, pactOn, perilOf, readOf, stakeOf, type Week } from '../../core/week';
import type { Account } from '../../core/why';
import { DAYS_OLD, GEAR, KEY, LOOK, NO, NOD, NODS, SEA, SHORT, TRICK, advice, headline, ledger, level, odds, plumpW, plus, state, tenth, verdict } from '../words';

export interface Read { d: Dream[]; lo: number; hi: number; /** 初めの付け値。10回に3回は損、の値 */ stake: number; band: Record<Key, [number, number]> }
/** 自分の見立て。札と手がかりと、そばで見た様子から。同じ材料なら作り直さない */
export function useRead(w: Week, f: Fish | undefined): Read | null { const key = f ? [w.day, f.id, Object.keys(f.seen).join(), w.orders.map((o) => +o.taken).join(''), w.watched.join(), w.deal?.kind, w.deal?.fish, w.ring.mates.join(), w.ring.calls.join()].join('|') : ''; return useMemo(() => { if (!f) return null; const d = readOf(w, f), [lo, hi] = span(d); return { d, lo, hi, stake: stakeOf(w, f, 0.3, d), band: { fat: range(d, 'fat'), hue: range(d, 'hue'), burn: range(d, 'burn') } }; }, [key]); }
export const half = (x: number) => Math.round(x / 50) * 50;
/** 帯の横の言葉。幅が広いうちは言い切らない */
const word = (k: Key, [a, b]: [number, number]) => (level[k](a) === level[k](b) ? level[k](a) : b - a > 0.42 ? '分からない' : `${level[k](a)}〜${level[k](b)}`);
export function Bars({ band, truth }: { band: Record<Key, [number, number]>; truth?: Truth }) { return <div className="bars3">{KEYS.map((k) => { const [a, b] = band[k], out = truth && (truth[k] < a - 0.04 || truth[k] > b + 0.04); return <div key={k} className={k}><b>{KEY[k]}</b><i><u style={{ left: `${a * 100}%`, width: `${Math.max(4, (b - a) * 100)}%` }} />{truth && <s style={{ left: `${truth[k] * 100}%` }} className={out ? 'out' : ''} />}</i><span>{truth ? level[k](truth[k]) : word(k, band[k])}</span></div>; })}</div>; }
const LOOK_OF: Record<Trick, 'tail' | 'belly' | 'dig'> = { ice: 'tail', soft: 'belly', patch: 'dig' };
export function Card({ w, f, read, cap, set }: { w: Week; f: Fish; read: Read; cap: number; set?: (yen: number) => void }) {
  const m = mindsOf(w), sly = (k: Trick) => (w.tricks.includes(k) && suspect(f, k) ? 'sly' : ''), care = TRICKS.filter((k) => w.tricks.includes(k) && suspect(f, k) && f.seen[LOOK_OF[k]]), mine = claimed(w) === f.id, pair = pactOn(w, 'pair') === f.id, given = pactOn(w, 'yield') === f.id;
  return <div className="notes"><b className="name">{NO[f.id]}<span>{f.kg}キロ</span><span>{plumpW(f.plump)}</span></b>{mine && <p className="care">老舗が先に取る魚。手は上げられない</p>}{given && <p className="care">{SHORT[w.deal!.who]}に譲った魚。手は上げない</p>}{pair && <p className="care good">{w.deal!.ride ? '老舗の船に乗る魚。払いは売ってから' : `${SHORT[w.deal!.who]}と組む魚。半分ずつ`}</p>}{w.ring.mates.length > 0 && <p className="care good">{w.ring.mates.map((r) => SHORT[r]).join('と')}と組む。払いは{w.ring.mates.length > 1 ? '四割' : '半分'}</p>}
    <p className="chips"><em className={sly('patch')}>{SEA[f.sea]}の{GEAR[f.gear]}</em><em className={sly('soft')}>揚がって{DAYS_OLD[f.days]}</em>{f.iced && <em className={sly('ice')}>氷がよく効く</em>}{f.spiked && <em>頭に締め穴</em>}</p>
    <Bars band={read.band} />{w.watched.some((r) => r !== 'big') && <p className="faces">{w.watched.filter((r) => r !== 'big').map((r) => <em key={r} className={`n${m[r].nods[f.id]}`} title={NOD[m[r].nods[f.id]!]}>{SHORT[r]} {NODS[m[r].nods[f.id]!]}</em>)}</p>}{set && care.map((k) => <p key={k} className="care">用心：{TRICK[k][0]}</p>)}
    {!mine && <p className="cap"><span>付け値</span><strong>{cap.toLocaleString('ja-JP')}円</strong>{set && <i><button aria-label="付け値を下げる" data-cap="down" onClick={() => set(half(Math.max(500, cap - 100)))}>−</button><button aria-label="付け値を上げる" data-cap="up" onClick={() => set(half(cap + 100))}>＋</button></i>}</p>}{!mine && set && dayOf(w.day).hatsu ? <p className="stake"><span>{ledger(netAt(w, f, cap, read.d))}</span></p> : !mine && set && <p className="stake"><small>見た通りなら</small><Dots p={perilOf(w, f, cap, read.d)} /><span>{odds(perilOf(w, f, cap, read.d))}</span></p>}</div>;
}
/** 十の丸。赤い分が、損をする回 */
export function Dots({ p }: { p: number }) { const n = tenth(p); return <span className="dots" role="img" aria-label={odds(p)}>{Array.from({ length: 10 }, (_, i) => <i key={i} className={i < n ? 'bad' : ''} />)}</span>; }
/** 一本の振り返り。言うことは一つだけ。内訳は畳んでおき、足すと必ず実際の儲けになる */
export function Tale({ a, f, pics }: { a: Account; f: Fish; pics: { clue?: string; flesh?: string } | null }) {
  const [head, text] = verdict(a, f.truth), lines = a.lines.filter((l) => Math.abs(l.yen) >= 500), bet = a.verdict === 'bet' || a.verdict === 'chase' || a.verdict === 'won';
  return <><div className={`tale ${a.verdict}`} data-verdict={a.verdict}><p className="head">{head}</p>{bet && tenth(a.peril) > 0 && <p className="stake"><Dots p={a.peril} /><span>{odds(a.peril)}</span></p>}<p>{text}</p>{pics?.clue && pics.flesh && a.at && <div className="pair"><figure><img src={pics.clue} alt={LOOK[a.at][0]} /><figcaption>見た所：{a.at === 'dig' ? '背骨の脇' : LOOK[a.at][0]}</figcaption></figure><figure><img src={pics.flesh} alt="切った身" /><figcaption>切った身：{state(a.key!, f.truth[a.key!])}</figcaption></figure></div>}</div>
    <p className="next"><b>次の朝に、試すこと</b>{advice(a)}</p>{a.trick && <p className="learn">目利き帳に「{TRICK[a.trick][0]}」を書いた。次からは、読みの帯に入る。</p>}
    <h3>読みと、本当の中身</h3><Bars band={a.band} truth={f.truth} /><p className="key"><u />競る前の読み<s />切って分かった中身</p>
    <details><summary>儲けの内訳 <b>{plus(a.real)}</b></summary><table className="sums"><tbody><tr><th>読みどおりなら</th><td>{plus(a.hoped)}</td></tr>{lines.map((l) => <tr key={l.key}><th>{headline(l, a)}</th><td>{plus(l.yen)}</td></tr>)}<tr className="sum"><th>この魚の儲け</th><td>{plus(a.real)}</td></tr></tbody></table></details></>;
}
