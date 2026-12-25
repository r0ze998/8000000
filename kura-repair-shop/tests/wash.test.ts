import { describe, expect, it } from 'vitest';
import { FORM_IDS, STEPS, kindOf } from '../src/engine/data';
import { N, texelAt } from '../src/craft/atlas';
import { Session, TOOLS, WASH, radiusOf } from '../src/craft/session';
import { normalAt, uvOf, type V3 } from '../src/craft/surface';

const gear = { brush: false, fude: false };
/** 表の面から、道具の下がすべて条件に合う所を探す */
function find(s: Session, ok: (i: number) => boolean, r = 0.2): { p: V3; n: V3; uv: [number, number] } {
  const pa = s.shape.patches[0]!, { px, py, pz, patch } = s.atlas;
  for (let j = 10; j < 90; j += 2) for (let i = 0; i < 100; i += 2) {
    const p: V3 = [0, 0, 0], n: V3 = [0, 0, 0], a = i / 100, t = j / 100; if (!ok(texelAt(s.shape, 0, a, t))) continue; pa.pos(a, t, p); let good = true;
    for (let k = 0; k < N * N && good; k += 3) if (patch[k] === 0 && Math.hypot(px[k]! - p[0], py[k]! - p[1], pz[k]! - p[2]) < r) good = ok(k);
    if (good) { normalAt(pa, a, t, n); return { p, n, uv: uvOf(pa, a, t) as [number, number] }; }
  }
  throw new Error('見つからない');
}
const rub = (s: Session, tool: 'brush' | 'cloth' | 'stone', at: ReturnType<typeof find>, times: number) => { let out = s.touch(tool, at.p, at.n, at.uv, gear, 0), sum = out.removed, worn = out.worn; for (let k = 1; k < times; k++) { out = s.touch(tool, [at.p[0], at.p[1] + (k % 2) * 0.03, at.p[2]], at.n, at.uv, gear, k * 0.1); sum += out.removed; worn += out.worn; } return { ...out, sum, worn }; };

describe('汚れの落ち方', () => {
  it.each(FORM_IDS)('%s：汚れた所と、はじめからきれいな所がある', (f) => {
    const s = new Session(f, 42); expect(WASH.has(STEPS[kindOf(f)][0]!)).toBe(true);
    let clean = 0, thick = 0, all = 0; for (let i = 0; i < N * N; i++) { if (s.atlas.patch[i] === 255) continue; const a = s.atlas.area[i]!; all += a; if (s.mask[i * 4]! < 13) clean += a; if (s.mask[i * 4]! > 128) thick += a; }
    expect(clean / all, 'きれい').toBeGreaterThan(0.1); expect(thick / all, '汚れ').toBeGreaterThan(0.1);
  });
  it('汚れた所は落ち、きれいな所は何も落ちず、手応えも無い', () => {
    const s = new Session('seiji', 42), bare = find(s, (i) => s.mask[i * 4]! < 6, 0.1), foul = find(s, (i) => s.mask[i * 4]! > 90 && s.map[i * 4 + 1]! < 60, 0.12), was = s.mask.slice();
    const a = rub(s, 'brush', bare, 12); const b = rub(s, 'brush', foul, 12);
    expect(b.sum).toBeGreaterThan(0.01); expect(a.sum).toBeLessThan(b.sum / 5); expect(a.soil).toBeLessThan(0.05);
    // 汚れの無かった点は、こすっても変わらない
    for (let i = 0; i < N * N; i++) if (was[i * 4] === 0) { if (s.mask[i * 4] !== 0 || s.mask[i * 4 + 3] !== 0) throw new Error(`きれいな点 ${i} が変わった`); }
    // 触れていない所は変わらない
    const { px, py, pz, patch } = s.atlas; let far = 0; for (let i = 0; i < N * N; i++) if (patch[i] !== 255 && [bare, foul].every((q) => Math.hypot(px[i]! - q.p[0], py[i]! - q.p[1], pz[i]! - q.p[2]) > 0.24)) far += Math.abs(s.mask[i * 4]! - was[i * 4]!);
    expect(far).toBe(0);
  });
  it('固着した汚れは刷毛では残り、布巾で湿らせると落ちる', () => {
    const s = new Session('seiji', 42), hard = find(s, (i) => s.mask[i * 4]! > 90 && s.map[i * 4 + 1]! > 190, 0.1), r = radiusOf('dust', 'brush', gear); expect(r).toBeGreaterThan(0.1);
    const a = rub(s, 'brush', hard, 40); expect(a.stuck).toBeGreaterThan(0.5); expect(a.soil).toBeGreaterThan(0.3);
    s.lift(); const b = rub(s, 'cloth', hard, 60); expect(b.soil).toBeLessThan(0.12);
  });
  it('汚れの上を磨いても地は傷まず、きれいな所を磨くと傷む', () => {
    const s = new Session('natsume', 42), foul = find(s, (i) => s.mask[i * 4]! > 150, 0.13), bare = find(s, (i) => s.mask[i * 4]! < 6, 0.13);
    expect(rub(s, 'stone', foul, 3).worn).toBe(0); s.lift(); expect(rub(s, 'stone', bare, 12).worn).toBeGreaterThan(0);
  });
  it('見えている汚れを残して次へ進むと、そのまま残る', () => {
    const s = new Session('raku', 42); expect(TOOLS.dust).toContain('cloth'); const i = s.mask.findIndex((v, k) => k % 4 === 0 && v > 200); s.close(); expect(s.mask[i]!).toBeGreaterThan(200);
  });
});
