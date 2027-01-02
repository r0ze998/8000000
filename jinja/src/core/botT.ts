/** 一年を遊ぶ機械。今夜だけを読む人と、先の日まで読む人の差を見る */
import { N } from './land';
import { dice } from './rng';
import { act, bar, begin, choose, effort, evening, grade, here, live, now, pass, place, points, shelf, spec, sweep, today, type Ask, type Book, type Op, type Toshi } from './toshi';
export type Style = 'idle' | 'random' | 'single' | 'near' | 'ahead';
export const STYLES: readonly Style[] = ['idle', 'random', 'single', 'near', 'ahead'];
export function moves(b: Book, s: Toshi, part = 1, r: () => number = () => 0): Op[] { const o: Op[] = [], n = now(b, s), have = shelf(b, s).filter((k) => { const c = spec(b, k); return n.zai >= c.cost && !(c.loan && n.lent); }); for (let at = 0; at < N; at++) { let shut: boolean | null = null; for (const kind of have) { if (part < 1 && r() > part) continue; const c = spec(b, kind), plain = !c.open && !c.wide && !c.bank && !c.fore; if (plain && shut !== null) { if (!shut) o.push({ t: 'put', kind, at }); continue; } const no = bar(b, s, { t: 'put', kind, at }, n); if (plain) shut = !!no; if (!no) o.push({ t: 'put', kind, at }); } if (n.te > 0) for (let i = 0; i < n.puts.length; i++) { if (n.puts[i]!.at === at || (part < 1 && r() > part)) continue; if (!bar(b, s, { t: 'move', i, at }, n)) o.push({ t: 'move', i, at }); } } return o; }
export const worth = (b: Book, s: Toshi) => points(b, s, grade(today(b, s), evening(b, s).meets));
/** 朝に掃く。雪なら祠の前から口へ続く升を、そうでなければ葉を、手間の分だけ */
export function tidy(b: Book, s: Toshi, r: () => number): Toshi { let x = s; if (today(b, s).sky === 'snow') { const l = place(b, s.area), e = evening(b, s), on = new Map<number, number>(); for (const t of e.traces) for (const c of t.path) on.set(c, (on.get(c) ?? 0) + 1); for (const [c] of [...on].sort((p, q) => q[1] - p[1] || Math.abs(p[0] - l.front) - Math.abs(q[0] - l.front))) x = sweep(b, x, c); return x; } for (const i of [...here(s).leaves].sort(() => r() - 0.5).slice(0, effort(b, s))) x = sweep(b, x, i); return x; }
/** 今夜の点だけを上げる。一手置くたびに、正確に計算する */
export function greedy(b: Book, s: Toshi, r: () => number, part = 1, steps = 4): Toshi { for (let k = 0; k < steps; k++) { const v0 = worth(b, s); let best: Op | null = null, v = v0 + 0.5; for (const o of moves(b, s, part, r)) { const q = worth(b, act(b, s, o)) + r() * 1e-3; if (q > v) { v = q; best = o; } } if (!best) break; s = act(b, s, best); } return s; }
/** 先を試す時の場所選び。まだ結び終えていない頼みの多い側を開ける */
const lean = (b: Book, s: Toshi, r: () => number): Toshi => { const d = b.days[s.day]; if (!d?.alt) return s; const n = (l: readonly Ask[]) => l.filter((a) => live(b, s, a)).length, u = n(d.asks), w = n(d.alt.asks); return w > u || (w === u && r() < 0.5) ? choose(b, s, 1) : s; };
export interface Mind { /** 先を試す回数 */ runs?: number; /** 先を見る日数 */ days: number; /** 比べる手の数 */ wide: number; part: number }
/** 候補の一日を並べ、それぞれ先の日まで粗く遊んでみて、いちばん良い一日を選ぶ */
function foresee(b: Book, s: Toshi, r: () => number, m: Mind): Toshi {
  const cand: Toshi[] = [s, greedy(b, s, r, 1)], big = shelf(b, s).filter((k) => spec(b, k).days && !here(s).puts.some((p) => p.kind === k)); for (let k = 0; k < m.wide; k++) cand.push(greedy(b, s, r, 0.35, 1 + (k % 3))); for (const k of big) for (let j = 0; j < 3; j++) { const o = moves(b, s).filter((q) => q.t === 'put' && q.kind === k); if (!o.length) break; const q = act(b, s, o[Math.floor(r() * o.length)]!); cand.push(q, greedy(b, q, r, 0.35, 1)); }
  /* どの候補も同じくじで先の日を試す。違うくじで比べると、手の良し悪しより運の差が勝ってしまう */
  const luck = Array.from({ length: m.runs ?? 2 }, () => Math.floor(r() * 1e9)); let best = cand[0]!, v = -Infinity; for (const c of cand) { let a = 0; for (const l of luck) { let x = pass(b, c); for (let d = 0; d < m.days && x.day < b.days.length; d++) { const q = dice(l + d); x = pass(b, greedy(b, tidy(b, lean(b, ready(b, x), q), q), q, m.part, 2)); } a += x.past.slice(s.day).reduce((w, p) => w + p.points, 0) + Math.min(6, x.zai) * 0.12 + x.te * 0.25; } if (a > v) { v = a; best = c; } } return best;
}
export const ready = (b: Book, s: Toshi): Toshi => (today(b, s).build && s.lean === null ? { ...s, lean: 0 } : s);
/** どちらの区画を開けるか。今夜の人は今夜の点で、先読みは先の日も含めて決める */
function side(b: Book, s: Toshi, r: () => number, how: Style, m: Mind): Toshi { if (!b.days[s.day]?.alt) return s; const two = [s, choose(b, s, 1)]; if (how === 'random') return two[r() < 0.5 ? 0 : 1]!; const luck = [1, 2, 3].map(() => Math.floor(r() * 1e9)), v = two.map((q) => { if (how !== 'ahead') return worth(b, greedy(b, tidy(b, q, r), r, 0.5, 3)); return luck.reduce((a, l) => { const k = dice(l); let y = pass(b, greedy(b, tidy(b, q, k), k, 0.3, 3)); for (let d = 0; d < m.days && y.day < b.days.length; d++) { const z = dice(l + d + 1); y = pass(b, greedy(b, tidy(b, lean(b, ready(b, y), z), z), z, m.part, 2)); } return a + y.past.slice(s.day).reduce((w, p) => w + p.points, 0); }, 0); }); return two[v[1]! > v[0]! ? 1 : 0]!; }
export function play(b: Book, how: Style, seed = 1, mind: Mind = { days: 4, wide: 5, part: 0.12 }, each?: (s: Toshi) => void, from?: Toshi, until = b.days.length): Toshi {
  const r = dice(seed * 77 + 5); let s = from ?? begin(b); while (s.day < until) { s = ready(b, s); if (how !== 'idle') s = tidy(b, side(b, s, r, how, mind), r);
    if (how === 'random') for (let k = 0; k < 2; k++) { const m = moves(b, s); if (m.length) s = act(b, s, m[Math.floor(r() * m.length)]!); }
    if (how === 'single') { const v0 = worth(b, s), m = moves(b, s).map((o) => ({ o, v: worth(b, act(b, s, o)) + r() * 1e-3 })).filter((q) => q.v > v0 + 0.5).sort((x, y) => y.v - x.v); let k = 0; for (const { o } of m) { if (k >= 2) break; if (!bar(b, s, o)) { s = act(b, s, o); k++; } } }
    if (how === 'near') s = greedy(b, s, r); if (how === 'ahead') s = foresee(b, s, r, mind); each?.(s); s = pass(b, s); } return s;
}
