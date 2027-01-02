import { expect, it } from 'vitest';
import { moves, play } from '../src/core/botT';
import { BOOK as b, LEN } from '../src/core/nen/koyomi';
import { dice } from '../src/core/rng';
import { act, evening, grade, today, type Toshi } from '../src/core/toshi';
/** 暦のどの頼みにも、その夜に叶える手がある。材と人手を十分に持たせ、三手まで探す。土地は、何も打たずに来た姿と、そこそこに打って来た姿の五通り。
 *  季節の初めはどう進めても同じなので、その季節の初日から遊ばせる。季節ごとにファイルを分け、同時に走らせる */
export const kanau = (k: number) => it(`季節${k}：どの頼みにも、叶える手がある`, { timeout: 110000 }, () => {
  const r = dice(5), from = play(b, 'idle', 1, undefined, undefined, undefined, k * LEN), worlds: Toshi[][] = [[], [], [], [], []], fail: string[] = []; worlds.forEach((w, n) => play(b, n ? 'single' : 'idle', n || 1, undefined, (s) => w.push({ ...s, ops: [] }), from, (k + 1) * LEN));
  for (let d = 0; d < LEN; d++) { const day = today(b, { day: k * LEN + d, side: 0 }), ok = day.asks.map(() => false); for (const w of worlds) { if (ok.every(Boolean)) break; const s: Toshi = { ...w[d]!, zai: 90, te: 3 }, see = (x: Toshi) => grade(day, evening(b, x).meets).forEach((v, i) => { if (v === 2) ok[i] = true; }); see(s); for (const o of moves(b, s)) { if (ok.every(Boolean)) break; see(act(b, s, o)); } for (let n = 0; n < 1200 && !ok.every(Boolean); n++) { let x = s; for (let j = 0; j < 3; j++) { const m = moves(b, x, 0.03, r); if (m.length) x = act(b, x, m[Math.floor(r() * m.length)]!); } see(x); } } ok.forEach((v, i) => { if (!v) fail.push(`${d + 1}日目 ${day.asks[i]!.a}-${day.asks[i]!.b} ${day.asks[i]!.kind}`); }); } expect(fail).toEqual([]);
});
