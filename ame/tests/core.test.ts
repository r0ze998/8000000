import { describe, expect, it } from 'vitest';
import { KNOTS, LIMB_MAX, PULL, bodyOf, cool, cut, dot2, drag, grab, lengthOf, newCandy, pinch, reheat, snip, type Candy } from '../src/core/candy';
import { draw, eyes, sample } from '../src/core/samples';
import { skinOf } from '../src/core/skin';
import { Walker } from '../src/core/walk';
import { dist, type V3 } from '../src/core/vec';

const alive = (c: Candy, seed = 1, sec = 10) => { const w = new Walker(c, seed), path: V3[] = []; for (let i = 0; i < sec * 60; i++) { w.step(1 / 60); path.push([...w.pos]); } return { w, path }; };
/** つながっている塊の数と、縁の空いた辺の数 */
function parts(s: ReturnType<typeof skinOf>) { const n = s.pos.length / 3, up = Int32Array.from({ length: n }, (_, i) => i), top = (i: number) => { while (up[i] !== i) i = up[i] = up[up[i]!]!; return i; }, edge = new Map<number, number>(); for (let i = 0; i < s.idx.length; i += 3) for (let k = 0; k < 3; k++) { const a = s.idx[i + k]!, b = s.idx[i + ((k + 1) % 3)]!; up[top(a)] = top(b); const e = a < b ? a * n + b : b * n + a; edge.set(e, (edge.get(e) ?? 0) + (a < b ? 1 : -1)); } return { parts: new Set(Array.from(up, (_, i) => top(i))).size, open: [...edge.values()].filter(Boolean).length }; }

describe('飴', () => {
  it('引くと枝が伸び、胴が痩せる', () => { const c = newCandy(), was = bodyOf(c); expect(draw(c, [1, 0, 0], 1.5)).toBe(0); expect(lengthOf(c.limbs[0]!)).toBeGreaterThan(1.4); expect(bodyOf(c)).toBeLessThan(was); });
  it('先をつまめば続きが伸び、途中をつまめば枝分かれする', () => { const c = newCandy(); draw(c, [1, 0, 0], 1); const L = lengthOf(c.limbs[0]!), tip = c.limbs[0]!.pts[KNOTS - 1]!, g = grab(c, tip, [1, 0, 0])!; for (let i = 0; i < 20; i++) drag(c, g, [tip[0] + 0.6, 0.3, 0], 0.1); expect(c.limbs).toHaveLength(1); expect(lengthOf(c.limbs[0]!)).toBeGreaterThan(L + 0.4); expect(grab(c, [1.4, 0.1, 0], [0, 1, 0])!.limb).toBe(1); expect(c.limbs[1]!.on).toBe(0); });
  it('冷めるほど伸びにくく、冷え切ると折れる', () => { const far = (heat: number) => { const c = newCandy(); c.heat = heat; const g = grab(c, [1, 0, 0], [1, 0, 0])!; for (let i = 0; i < 6; i++) drag(c, g, [3, 0, 0], 1 / 30); return [lengthOf(c.limbs[0] ?? { pts: [] }), g.snapped] as const; }; expect(far(1)[0]).toBeGreaterThan(far(0.3)[0] * 1.5); expect(far(0.05)[1]).toBe(true); const c = newCandy(); cool(c, 30); expect(c.heat).toBeCloseTo(0.5); });
  it('温め直すと柔らかくなるが、曇って垂れる', () => { const c = newCandy(); draw(c, [1, 0.2, 0], 1.4); c.heat = 0.1; const y = c.limbs[0]!.pts[KNOTS - 1]![1]; reheat(c); expect(c.heat).toBeGreaterThan(0.6); expect(c.gloss).toBeLessThan(1); expect(c.limbs[0]!.pts[KNOTS - 1]![1]).toBeLessThan(y - 0.1); });
  it('鋏は、平たい先に切れ込みを入れ、ほかは断つ。枝も一緒に落ちる', () => { const c = newCandy(); draw(c, [1, 0, 0], 1.6); grab(c, [1.9, 0.1, 0], [0, 1, 0]); const k = c.limbs.length; expect(k).toBe(2); cut(c, 0, 0.4); expect(c.limbs).toHaveLength(1); const t = draw(c, [0, 0, -1], 1); pinch(c, t, [0, 1, 0]); expect(snip(c, t, 0.9)!.slit).toBe(true); expect(snip(c, 0, 0.1)!.slit).toBe(false); expect(c.limbs).toHaveLength(1); });
  it('長さと本数と胴の細さに、限りがある', () => { const c = newCandy(); for (let i = 0; i < 20; i++) draw(c, [Math.sin(i), Math.cos(i * 2), Math.cos(i)], 5); expect(c.limbs.length).toBeLessThanOrEqual(LIMB_MAX); expect(bodyOf(c)).toBeGreaterThanOrEqual(PULL.thin - 1e-6); for (const l of c.limbs) expect(lengthOf(l)).toBeLessThanOrEqual(PULL.long + 1e-6); });
  it('目が二つ入ると、命が宿る', () => { const c = newCandy(); expect(dot2(c, [0.3, 0.2, 0.95], [0.3, 0.2, 0.9])).toBe(false); expect(dot2(c, [-0.3, 0.2, 0.95], [-0.3, 0.2, 0.9])).toBe(true); expect(dot2(c, [0, 1, 0], [0, 1, 0])).toBe(false); });
});
describe('二百体', () => {
  const all = Array.from({ length: 200 }, (_, i) => sample(i + 1, i % 9));
  it('肉は一つながりで、穴も欠けた数字もない', () => { const bad: string[] = []; all.forEach((c, i) => { const s = skinOf(c, 0.085), p = parts(s); if (p.parts !== 1 || p.open || s.pos.some(Number.isNaN) || s.weight.some(Number.isNaN)) bad.push(`${i}:${p.parts}/${p.open}`); }); expect(bad).toEqual([]); });
  it('ほとんどが歩け、地面に沈まず、飛び散らない', () => {
    const stuck: number[] = [], bad: string[] = [], legs = new Set<number>(); all.forEach((c, i) => { const w = new Walker(c, i); legs.add(w.trait.legs); let low = 0, wild = 0; for (let f = 0; f < 600; f++) { w.step(1 / 60); for (const k of w.chains) for (let j = 1; j < KNOTS; j++) { const a = k.now[j]!; if (!a.every(Number.isFinite)) { wild = 9; continue; } low = Math.min(low, a[1]); wild = Math.max(wild, dist(a, k.now[j - 1]!) / k.seg); } } if (Math.hypot(w.pos[0], w.pos[2]) < 3) stuck.push(i); if (low < -0.06 || wild > 2.6) bad.push(`${i}:${low.toFixed(2)}/${wild.toFixed(2)}`); });
    console.log('足の数', [...legs].sort(), '動けない', stuck.length, '崩れ', bad.join(' ')); expect(stuck.length / 200).toBeLessThanOrEqual(0.1); expect(bad).toEqual([]); });
  it('同じ形と種なら、同じ動き', () => { expect(alive(all[20]!, 5).path).toEqual(alive(all[20]!, 5).path); });
  it('置いた足は滑らない', () => { const c = newCandy(); for (const [x, z] of [[1, 1], [-1, 1], [1, -1], [-1, -1]] as const) draw(c, [x * 0.6, -1, z * 0.6], 1); eyes(c, 0); const w = new Walker(c); expect(w.trait.legs).toBe(4); let slid = 0; for (let f = 0; f < 400; f++) { const was = w.chains.map((k) => ({ d: k.leg!.down, p: [...k.leg!.foot] as V3 })); w.step(1 / 60); w.chains.forEach((k, i) => { if (was[i]!.d && k.leg!.down) slid = Math.max(slid, Math.hypot(k.leg!.foot[0] - was[i]!.p[0], k.leg!.foot[2] - was[i]!.p[2])); }); } expect(slid).toBeLessThan(0.02); });
  it('左右の足の長さが違うと、よろけやすい', () => { const make = (b: number) => { const c = newCandy(); for (const [x, z, k] of [[1, 1, 1], [-1, 1, b], [1, -1, 1], [-1, -1, b]] as const) draw(c, [x * 0.5, -1, z * 0.5], k); eyes(c, 0); return new Walker(c).trait.shaky; }; expect(make(0.55)).toBeGreaterThan(make(1) + 0.05); });
});
