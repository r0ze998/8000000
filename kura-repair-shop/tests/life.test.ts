import { describe, expect, it } from 'vitest';
import { CORNERS, GIVE, STOPS, Walker, deed, manner, route, type Place } from '../src/ui/scene/life';
import { SINK, kneel, weigh } from '../src/ui/scene/rig';
import { Vector3 } from 'three';

const PLACES = Object.keys(STOPS) as Place[];
/** 家具の足もと。[中心x, 中心z, 半径] */
const THINGS = [[8, 5, 4.2], [-12.2, 4.6, 3.6], [0.7, -10.6, 1.5], [1, 3.6, 1.7], [-5.4, -1.2, 1.6], [4.2, -4.8, 0.9]] as const;
describe('店主の歩み', () => {
  it('どこからどこへでも着き、向くべき方を向いて落ち着く', () => {
    for (const a of PLACES) for (const b of PLACES) { if (a === b) continue; const w = new Walker(STOPS[a]); w.go(STOPS[b]); let n = 0; while ((!w.still || w.since < 0.1) && n++ < 2000) w.tick(1 / 60); const s = STOPS[b]; expect(Math.hypot(w.x - s.x, w.z - s.z), `${a}→${b}`).toBeLessThan(0.1); expect(Math.cos(w.ry - Math.atan2(s.to[0] - s.x, s.to[1] - s.z)), `${a}→${b}`).toBeGreaterThan(0.98); expect(w.sit).toBe(s.sit ? 1 : 0); expect(n).toBeLessThan(1100); }
  });
  it('家具と猫を踏まず、座ったままでは進まない。一こまで飛ばない', () => {
    for (const a of PLACES) for (const b of PLACES) { if (a === b) continue; const w = new Walker(STOPS[a]); w.go(STOPS[b]); for (let n = 0; n < 1200; n++) { const x = w.x, z = w.z, sat = w.sit; w.tick(1 / 60); const d = Math.hypot(w.x - x, w.z - z); expect(d).toBeLessThan(0.13); if (sat > 0.05) expect(d).toBe(0); for (const [tx, tz, r] of THINGS) expect(Math.hypot(w.x - tx, w.z - tz), `${a}→${b} が [${tx},${tz}] を通る`).toBeGreaterThan(r); } }
  });
  it('途中で行き先が変わっても、そこから歩き直す', () => { const w = new Walker(STOPS.watch); w.go(STOPS.write); for (let n = 0; n < 160; n++) w.tick(1 / 60); const x = w.x, z = w.z; w.go(STOPS.greet); w.tick(1 / 60); expect(Math.hypot(w.x - x, w.z - z)).toBeLessThan(0.2); for (let n = 0; n < 900; n++) w.tick(1 / 60); expect(Math.hypot(w.x - STOPS.greet.x, w.z - STOPS.greet.z)).toBeLessThan(0.1); });
  it('角どうしは、すべてつながっている', () => { for (let a = 0; a < CORNERS.length; a++) for (let b = 0; b < CORNERS.length; b++) { const r = route(a, b); expect(r[0]).toBe(a); expect(r.at(-1)).toBe(b); } });
});
describe('身ぶり', () => {
  it('手も首も、なめらかに動く', () => {
    const flat = (a: ReturnType<typeof deed>) => [...a.pose.l, ...a.pose.r, a.pose.lean, a.pose.twist, ...a.head];
    for (const f of [...(['mend', 'write', 'warm', 'watch', 'greet', 'check', 'sell', 'stand'] as const).map((d) => (t: number) => deed(d, t, t)), ...(['calm', 'worry', 'glad', 'sad'] as const).map((m) => (t: number) => manner(t, t, m, 0.4, true))]) { let was = flat(f(0)); for (let t = 0.02; t < 40; t += 0.02) { const now = flat(f(t)); now.forEach((v, i) => expect(Math.abs(v - was[i]!)).toBeLessThan(0.13)); was = now; } }
  });
  it('客は頭を下げてから品を差し出す', () => { expect(manner(0.5, 0, 'calm', 0, true).pose.lean).toBeGreaterThan(0.2); expect(manner((GIVE[0] + GIVE[1]) / 2, 0, 'calm', 0, true).pose.l[0]).toBeGreaterThan(0.4); expect(manner((GIVE[0] + GIVE[1]) / 2, 0, 'calm', 0, false).pose.l[0]).toBeLessThan(0.1); });
});
describe('人形の骨組み', () => {
  it('重みはどこでも足して一。肩では胴に付き、手では腕に付く', () => { const w = [0, 0, 0, 0, 0]; for (let y = 0; y < 7.4; y += 0.3) for (let x = -2; x <= 2; x += 0.4) for (const limb of ['body', 'left', 'right', 'held', 'foot'] as const) { weigh(x, y, 0.5, limb, w); expect(w.reduce((a, b) => a + b, 0)).toBeCloseTo(1); expect(w.filter((v) => v > 0).length).toBeLessThanOrEqual(4); } weigh(1.18, 6.28, -0.05, 'right', w); expect(w[0]).toBe(1); weigh(0.7, 3.4, 2, 'right', w); expect(w[2]).toBe(1); });
  it('座ると腰から上はそのまま下がり、床より下へは出ない', () => { const o = new Vector3(); kneel(0, 6, 0.4, 'body', o); expect(o.toArray()).toEqual([0, 6 - SINK, 0.4]); for (let y = 0; y < 3.4; y += 0.1) for (let z = -1.6; z < 1.8; z += 0.2) { kneel(0.5, y, z, 'body', o); expect(o.y).toBeGreaterThanOrEqual(0); } let was = kneel(0, 3.3, 1, 'body', new Vector3()).y; kneel(0, 3.4, 1, 'body', o); expect(o.y - was).toBeLessThan(0.1); });
});
