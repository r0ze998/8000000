import { expect, it } from 'vitest';
import { moves, play } from '../src/core/botT';
import { BOOK as b, LEN } from '../src/core/nen/koyomi';
import { dice } from '../src/core/rng';
import { act, choose, evening, grade, today, type Toshi } from '../src/core/toshi';
/** 暦のどの頼みにも、その夜に叶える手がある。材と人手を十分に持たせ、三手まで探す。土地は、何も打たずに来た姿と、そこそこに打って来た姿の五通り */
const worlds: Toshi[][] = [[], [], [], [], []]; play(b, 'idle', 1, undefined, (s) => worlds[0]!.push(s)); for (const k of [1, 2, 3, 4]) play(b, 'single', k, undefined, (s) => worlds[k]!.push({ ...s, ops: [] }));
it.concurrent.each(Array.from({ length: b.days.length / LEN }, (_, i) => i))('季節%i：どの頼みにも、叶える手がある', async (k) => {
  const r = dice(5), fail: string[] = []; for (let day = k * LEN; day < (k + 1) * LEN; day++) for (const side of b.days[day]!.alt ? ([0, 1] as const) : ([0] as const)) { const ok = today(b, { day, side }).asks.map(() => false), d = today(b, { day, side }); for (const w of worlds) { if (ok.every(Boolean)) break; const q = w[day]!;
    const rich = (x: Toshi): Toshi => ({ ...x, zai: 90, te: 3 }), s = rich(choose(b, q, side)), see = (x: Toshi) => grade(d, evening(b, x).meets).forEach((v, i) => { if (v === 2) ok[i] = true; }); see(s);
    for (const o of moves(b, s)) { if (ok.every(Boolean)) break; see(act(b, s, o)); } for (let n = 0; n < 400 && !ok.every(Boolean); n++) { let x = s; for (let j = 0; j < 3; j++) { const m = moves(b, x, 0.03, r); if (m.length) x = act(b, x, m[Math.floor(r() * m.length)]!); } see(x); } }
    ok.forEach((v, i) => { if (!v) fail.push(`${day + 1}日目 側${side} ${d.asks[i]!.a}-${d.asks[i]!.b}`); }); } expect(fail).toEqual([]);
});
