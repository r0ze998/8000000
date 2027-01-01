/** 七日を通して遊ぶ機械。行き詰まらないか、読む人ほどよくなるかを見る */
import { THINGS } from './hito';
import { DAYS } from './koyomi';
import { N } from './land';
import { act, bar, begin, evening, grade, now, pass, shelf, sweep, today, type Nanoka, type Op } from './nanoka';
import { dice } from './rng';
export type Style = 'idle' | 'random' | 'single' | 'near' | 'ahead';
export const STYLES: readonly Style[] = ['idle', 'random', 'single', 'near', 'ahead'];
export function moves(s: Nanoka): Op[] { const o: Op[] = [], n = now(s), have = shelf(s); for (let at = 0; at < N; at++) { for (const kind of THINGS) if (have.includes(kind) && !bar(s, { t: 'put', kind, at })) o.push({ t: 'put', kind, at }); if (n.te > 0) n.puts.forEach((p, i) => { if (p.at !== at && !bar(s, { t: 'move', i, at })) o.push({ t: 'move', i, at }); }); } return o; }
const worth = (s: Nanoka) => grade(today(s), evening(s).meets).reduce<number>((a, b) => a + b, 0);
/** その日から先を、何も足さずに過ごした点 */
const ahead = (s: Nanoka, days: number) => { let x = s, v = 0; for (let k = 0; k < days && x.day < DAYS.length; k++) { x = pass(x.day === 2 && x.lean === null ? { ...x, lean: 0 } : x); v += x.past.at(-1)!.bonds.reduce<number>((a, b) => a + b, 0) * (k ? 0.5 : 1); } return v; };
export function play7(how: Style, seed = 1, wide = 3, each?: (s: Nanoka) => void): Nanoka {
  const r = dice(seed * 77 + 5); let s = begin(); while (s.day < DAYS.length) {
    if (s.day === 2) s = { ...s, lean: 0 }; if (how !== 'idle') for (const i of [...s.leaves].sort(() => r() - 0.5).slice(0, 6)) s = sweep(s, i); const hands = 2;
    if (how === 'random') for (let k = 0; k < hands; k++) { const m = moves(s); if (m.length) s = act(s, m[Math.floor(r() * m.length)]!); }
    if (how === 'single') { const base = worth(s), m = moves(s).map((o) => ({ o, v: worth(act(s, o)) + r() * 1e-3 })).filter((q) => q.v > base + 0.5).sort((a, b) => b.v - a.v); let k = 0; for (const { o } of m) { if (k >= hands) break; if (!bar(s, o)) { s = act(s, o); k++; } } }
    if (how === 'near') for (let k = 0; k < 4; k++) { const v0 = worth(s), m = moves(s).map((o) => ({ o, v: worth(act(s, o)) + r() * 1e-3 })).sort((a, b) => b.v - a.v)[0]; if (!m || m.v < v0 + 0.5) break; s = act(s, m.o); }
    if (how === 'ahead') { const s0 = s; let line = [{ s: s0, v: ahead(s0, 2) }], best = line[0]!; for (let k = 0; k < 3; k++) { const next = line.flatMap((q) => moves(q.s).map((o) => { const n = act(q.s, o); return { s: n, v: worth(n) + r() * 1e-3 }; })).sort((a, b) => b.v - a.v).slice(0, 40).map((q) => ({ s: q.s, v: ahead(q.s, 2) + now(q.s).zai * 0.02 + now(q.s).te * 0.2 })).sort((a, b) => b.v - a.v); line = next.slice(0, wide); if (line[0] && line[0].v > best.v + 0.01) best = line[0]; } s = best.s; }
    each?.(s); s = pass(s);
  } return s;
}
