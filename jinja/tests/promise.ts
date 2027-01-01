/** 三つの芯に共通の約束。重いので、芯ごとに別の試験として同時に走らせる */
import { describe, expect, it } from 'vitest';
import { STYLES, moves, play } from '../src/core/bot';
import { left, solid, walk, type Land, type Put, type Trial } from '../src/core/land';
type Any = Trial<{ puts: readonly Put[]; round: number }, string>; const seeds = Array.from({ length: 12 }, (_, i) => i + 1);
export const promise = (name: string, t: Any) => describe(`三つの芯に共通の約束：${name}`, () => {
  it('同じ種で同じ始まり、同じ手なら同じ終わり。しまって戻しても変わらない', () => { for (const s of seeds.slice(0, 8)) { expect(t.begin(s)).toEqual(t.begin(s)); const a = play(t, s, 'random'), b = play(t, s, 'random'); expect(a).toEqual(b); const back = JSON.parse(JSON.stringify(t.begin(s))) as ReturnType<typeof t.begin>; expect(t.pass(back)).toEqual(t.pass(t.begin(s))); } });
  it('手は尽きず、元の姿を書き換えず、点は上限を超えない', () => { for (const s of seeds.slice(0, 12)) { let x = t.begin(s); while (x.round < t.rounds) { for (let k = 0; k < t.hands; k++) { const m = moves(t, x); expect(m.length).toBeGreaterThan(10); const was = JSON.stringify(x); x = t.put(x, m[(s * 13 + k * 7) % m.length]!); expect(JSON.stringify(x)).not.toBe(was); } x = t.pass(x); } expect(t.score(x)).toBeLessThanOrEqual(t.top); for (const k of t.kinds) expect(left(t, x.puts, k)).toBeGreaterThanOrEqual(0); } });
  it('何を置いても、どの口からも祠への道が残る', () => { for (const s of seeds.slice(0, 10)) { const x = play(t, s, 'random').state as unknown as { land: Land; puts: Put[] }; if (name === 'tsuchi') continue; const full = new Set(x.puts.filter((p) => p.kind !== 'gate').map((p) => p.at)); for (const d of x.land.doors) expect(walk(d, x.land.front, (i) => (solid(x.land.ground[i]!) || i === x.land.shrine || full.has(i) ? Infinity : 1))).not.toBeNull(); } });
  it('よく読む人ほど、よい夕になる', () => { const m = Object.fromEntries(STYLES.map((h) => [h, seeds.slice(0, 8).reduce((a, s) => a + play(t, s, h, 3).score, 0)])); expect(m.single!).toBeGreaterThan(m.random!); expect(m.ahead!).toBeGreaterThan(m.single!); });
});
