import { describe, expect, it } from 'vitest';
import { N, texelAt } from '../src/craft/atlas';
import { workStep } from '../src/craft/robot';
import { CARRY, Session, TOOLS } from '../src/craft/session';
import { normalAt, uvOf, type V3 } from '../src/craft/surface';
import { STEPS, kindOf, readTrace, type FormId, type StepId, type ToolId } from '../src/engine';

const gear = { brush: false, fude: false };
/** その工程まで進めた、手をつける前の品 */
const saved = new Map<string, { step: number; mask: string }>();
const at = (form: FormId, step: StepId, seed = 42) => {
  const key = `${form}/${step}/${seed}`, was = saved.get(key); if (was) return new Session(form, seed, was.step, was.mask);
  let s = new Session(form, seed), n = 0, mask: string | null = null; while (s.now && s.now !== step) { workStep(s, 'careful'); mask = s.close(); s = new Session(form, seed, ++n, mask); } if (s.now !== step) throw new Error(`${form} に ${step} が無い`);
  if (mask) saved.set(key, { step: n, mask }); return s;
};
type Spot = { p: V3; n: V3; uv: [number, number] };
const spot = (s: Session, patch: number, a: number, t: number): Spot => { const pa = s.shape.patches[patch]!, p: V3 = [0, 0, 0], n: V3 = [0, 0, 0]; pa.pos(a, t, p); normalAt(pa, a, t, n); return { p, n, uv: uvOf(pa, a, t) as [number, number] }; };
/** 割れ目をなぞる点の列。side は横へのずれ */
const along = (s: Session, side = 0): Spot[] => { const path = s.broken.paths.filter((q) => s.shape.patches[q.patch]!.scored).sort((a, b) => b.line.length - a.line.length)[0]!, out: Spot[] = []; for (let i = 0; i + 1 < path.line.length; i++) for (let k = 0; k < 6; k++) { const [a0, t0] = path.line[i]!, [a1, t1] = path.line[i + 1]!, u = k / 6; out.push(spot(s, path.patch, a0 + (a1 - a0) * u + side, t0 + (t1 - t0) * u)); } return out; };
const sweep = (s: Session, tool: ToolId, pts: Spot[], pace: number) => { let t = 1, laid = 0; const ink: number[] = [], last = { ...s.touch(tool, pts[0]!.p, pts[0]!.n, pts[0]!.uv, gear, t) }; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1]!.p, b = pts[i]!.p; t += Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) / pace; const r = s.touch(tool, b, pts[i]!.n, pts[i]!.uv, gear, t); laid += r.laid; ink.push(s.ink); Object.assign(last, r); } return { laid, ink, last }; };
const sum = (s: Session, c: number, ok: (i: number) => boolean = () => true) => { let v = 0; for (let i = 0; i < N * N; i++) if (s.atlas.patch[i] !== 255 && ok(i)) v += s.mask[i * 4 + c]! * s.atlas.area[i]!; return v; };

describe('筆', () => {
  it('なぞるほど含みが減り、離すと戻る', () => {
    const s = at('seiji', 'urushi'), pts = along(s), r = sweep(s, 'fude', [...pts, ...pts.slice().reverse(), ...pts], 0.6);
    for (let i = 1; i < r.ink.length; i++) expect(r.ink[i]!).toBeLessThanOrEqual(r.ink[i - 1]! + 1e-9);
    expect(r.ink.at(-1)!).toBeLessThan(0.1); s.lift(); expect(s.ink).toBe(1);
  });
  it('含みの切れた筆では、ほとんど塗れない', () => {
    const wet = at('seiji', 'urushi'), dry = at('seiji', 'urushi'), pts = along(wet), a = sweep(wet, 'fude', pts, 0.6).laid;
    for (let k = 0; k < 5 && dry.ink > 0.03; k++) sweep(dry, 'fude', along(dry, 0.12), 0.6); const g = sum(dry, 1), b = sweep(dry, 'fude', pts, 0.6).laid; expect(dry.ink).toBeLessThan(0.03); expect(sum(dry, 1)).toBeGreaterThanOrEqual(g); expect(b).toBeLessThan(a * 0.5);
  });
  it('速く引くと細く掠れる', () => { const slow = at('seiji', 'urushi'), fast = at('seiji', 'urushi'), pts = along(slow); sweep(slow, 'fude', pts, 0.5); sweep(fast, 'fude', pts, 9); expect(sum(fast, 1)).toBeLessThan(sum(slow, 1) * 0.9); });
  it('漆の線は、一度なら薄く、重ねると厚くなって粉が沈む。布で拭えばやり直せる', () => {
    const s = at('seiji', 'urushi'), pts = along(s); sweep(s, 'fude', pts, 0.7); s.lift(); const one = s.thick(); expect(one).toBeLessThan(0.12); for (let k = 0; k < 3; k++) { sweep(s, 'fude', pts, 0.7); s.lift(); } expect(s.thick()).toBeGreaterThan(0.8); const bad = s.judge().precise, g = sum(s, 1); for (let k = 0; k < 4; k++) { sweep(s, 'cloth', pts, 0.7); s.lift(); } expect(sum(s, 1)).toBeLessThan(g * 0.1); sweep(s, 'fude', pts, 0.7); expect(s.thick()).toBeLessThan(0.12); expect(s.judge().precise).toBeGreaterThanOrEqual(bad);
  });
  it('線の厚みは、動きの刻みによらない', () => { const a = at('seiji', 'urushi'), b = at('seiji', 'urushi'), pts = along(a); for (let k = 0; k < 2; k++) { sweep(a, 'fude', pts, 0.7); a.lift(); sweep(b, 'fude', pts.filter((_, i) => i % 3 === 0), 0.7); b.lift(); } expect(Math.abs(sum(a, 1) / sum(b, 1) - 1)).toBeLessThan(0.12); });
  it('蒔いた粉は、磨くまで光らない', () => { const s = at('seiji', 'migaki'), on = () => { let v = 0; for (let i = 2; i < s.mask.length; i += 4) v = Math.max(v, s.mask[i]!); return v; }; expect(on()).toBeLessThan(140); workStep(s, 'careful'); expect(s.progress()).toBeGreaterThan(0.98); expect(on()).toBeGreaterThan(200); });
  it('含みを持つのは、塗る工程だけ', () => { expect(Object.keys(CARRY).sort()).toEqual(['coat', 'katame', 'koku', 'lining', 'makie', 'sabi', 'tea', 'tome', 'urushi']); });
});
describe('効く所と、効かない所', () => {
  it('砥石は漆の盛り上がりに効き、漆の無い所は釉を曇らせるだけ', () => {
    const s = at('seiji', 'togi'), pts = along(s), before = sum(s, 2); sweep(s, 'stone', pts, 0.8); expect(sum(s, 2)).toBeGreaterThan(before); expect(s.progress()).toBeGreaterThan(0);
    const o = at('seiji', 'togi'), none = (i: number) => o.near[i]! > 0.08 && o.mask[i * 4 + 1]! < 6, b0 = sum(o, 2, none), w0 = sum(o, 3, none); sweep(o, 'stone', along(o, 0.13), 0.8); expect(sum(o, 2, none)).toBe(b0); expect(sum(o, 3, none)).toBeGreaterThan(w0);
  });
  it('粉は、漆の上にだけ留まる', () => {
    const s = at('seiji', 'maki'); s.touch('powder', ...([along(s)[4]!].map((q) => [q.p, q.n, q.uv] as const)[0]!), gear, 1); const no = (i: number) => s.mask[i * 4 + 1]! < 8, b0 = sum(s, 2, no); s.lift();
    sweep(s, 'powder', along(s), 0.7); expect(s.progress()).toBeGreaterThan(0.05); expect(sum(s, 2, no)).toBeLessThanOrEqual(b0 + 1e-6);
  });
  it('皺の無い所を撫でても進まず、皺を撫でると進む', () => {
    const s = at('sansui', 'press'), deep = (i: number) => Math.abs(s.map[i * 4 + 3]! / 255 - 0.5), pa = s.shape.patches[0]!; let flat: Spot | null = null, fold: Spot | null = null;
    for (let j = 8; j < 92 && !(flat && fold); j++) for (let i = 8; i < 92; i++) { const near = [-0.04, 0, 0.04].flatMap((x) => [-0.03, 0, 0.03].map((y) => deep(texelAt(s.shape, 0, i / 100 + x, j / 100 + y)))); if (!flat && Math.max(...near) < 0.06) flat = spot(s, 0, i / 100, j / 100); if (!fold && near[4]! > 0.3) fold = spot(s, 0, i / 100, j / 100); } void pa;
    expect(fold).not.toBeNull(); const p0 = s.progress(); const rub = (q: Spot) => { for (let k = 0; k < 12; k++) s.touch('brush', [q.p[0] + (k % 2) * 0.04, q.p[1], q.p[2]], q.n, q.uv, gear, 1 + k * 0.12); s.lift(); return s.progress(); };
    if (flat) expect(rub(flat) - p0).toBeLessThan(0.004); const p1 = s.progress(); expect(rub(fold!)).toBeGreaterThan(p1);
  });
});
describe('破片と、やり残し', () => {
  it('ずれてはめた破片は、つまみ直せる。合っていれば外れない', () => {
    const s = at('seiji', 'fit'); expect(s.drop(0, 0.05), '麦漆を塗る前は付かない').toBe(false); const m = s.broken.pieces[0]!.mesh!; let was = 0; for (let v = 0; v < m.wall.length && s.shards[0]!.glue < 1; v++) if (m.wall[v] === 1) { s.paste(0, [m.position[v * 3]!, m.position[v * 3 + 1]!, m.position[v * 3 + 2]!]); expect(s.shards[0]!.glue).toBeGreaterThanOrEqual(was); was = s.shards[0]!.glue; } expect(was).toBe(1);
    expect(s.drop(0, 0.7)).toBe(true); expect(s.shards[0]!.off).toBeGreaterThan(0.5); expect(s.pull(0)).toBe(true); expect(s.shards[0]!.placed).toBe(false); s.drop(0, 0.05); expect(s.shards[0]!.off).toBe(0); expect(s.pull(0)).toBe(false);
  });
  it.each([['seiji', 'urushi', 'fude'], ['tetsubin', 'tea', 'cloth']] as const)('%s の %s：手をつけない所は、次へ進んでも仕上がらない', (f, step, tool) => {
    const s = at(f, step); expect(TOOLS[step]).toContain(tool); const c = step === 'urushi' ? 1 : 2, was = sum(s, c); s.close(); const full = at(f, step); workStep(full, 'careful'); full.close(); expect(sum(s, c) - was).toBeLessThan((sum(full, c) - was) * 0.1);
  });
});
describe('帰ってきた品の手入れ', () => {
  it('浮いた継ぎも、燻んだ銀も、手を入れるまでは進まず、直せば戻る', () => {
    for (const [form, worn] of [['raku', 'open'], ['ninsei', 'tarnish'], ['tetsubin', 'open']] as const) { const s = new Session(form, 42, STEPS[kindOf(form)].length, null, undefined, readTrace(`blow/none///care/${worn}`)); const far = new Session(form, 42, s.step, null, s.raw(), s.trace); expect(far.progress(), form).toBeLessThan(0.05); expect(s.now).toBe('care'); expect(s.progress(), form).toBeLessThan(0.05); workStep(s, 'careful'); expect(s.progress()).toBeGreaterThan(0.9); const j = s.judge(); expect((j.clean + j.precise + j.patina) / 3).toBeGreaterThan(85); }
  }, 30000);
});
