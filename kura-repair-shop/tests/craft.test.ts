import { describe, expect, it } from 'vitest';
import { FORM_IDS, STEPS, kindOf } from '../src/engine';
import { N, atlasOf } from '../src/craft/atlas';
import { pack, unpack } from '../src/craft/codec';
import { breakUp } from '../src/craft/fracture';
import { Session, TOOLS } from '../src/craft/session';
import { shapeOf, uvOf, type V3 } from '../src/craft/surface';

const gear = { brush: false, fude: false };

describe('形', () => {
  it('どの形も、数値が壊れず、法線が外を向く', () => {
    for (const f of FORM_IDS) {
      const { body, pieces, shape } = breakUp(f, 77);
      for (const m of [body, ...pieces.flatMap((p) => (p.mesh ? [p.mesh] : []))]) {
        for (const a of [m.position, m.normal, m.uv]) expect(a.every(Number.isFinite), f).toBe(true);
        expect(m.index.reduce((a, b) => Math.max(a, b), 0), f).toBeLessThan(m.position.length / 3);
        // 三角形の表裏と法線が揃っている
        let bad = 0;
        for (let i = 0; i < m.index.length; i += 3) {
          const [a, b, c] = [m.index[i]! * 3, m.index[i + 1]! * 3, m.index[i + 2]! * 3], P = m.position, Q = m.normal;
          const e = [0, 1, 2].map((k) => P[b + k]! - P[a + k]!), g = [0, 1, 2].map((k) => P[c + k]! - P[a + k]!);
          const x = [e[1]! * g[2]! - e[2]! * g[1]!, e[2]! * g[0]! - e[0]! * g[2]!, e[0]! * g[1]! - e[1]! * g[0]!];
          const d = [0, 1, 2].reduce((s, k) => s + x[k]! * (Q[a + k]! + Q[b + k]! + Q[c + k]!), 0);
          if (Math.hypot(...(x as [number, number, number])) > 1e-6 && d < 0) bad++;
        }
        expect(bad / (m.index.length / 3), f).toBeLessThan(0.02);
      }
      if (shape.twin) expect(pieces.length).toBeGreaterThanOrEqual(2);
    }
  });
  it('同じ種なら、同じ割れ方になる', () => {
    expect(breakUp('raku', 5).body.position).toEqual(breakUp('raku', 5).body.position);
    expect(breakUp('raku', 5).body.position).not.toEqual(breakUp('raku', 6).body.position);
  });
  it('破片の割れ口は、胴の割れ口とぴたりと重なる', () => {
    const { body, pieces } = breakUp('raku', 9), key = (m: typeof body, i: number) => [0, 1, 2].map((k) => m.position[i * 3 + k]!.toFixed(4)).join();
    const walls = new Set<string>(); for (let i = 0; i < body.wall.length; i++) if (body.wall[i]) walls.add(key(body, i));
    const all = pieces.map((p) => { const s: string[] = []; for (let i = 0; i < p.mesh!.wall.length; i++) if (p.mesh!.wall[i]) s.push(key(p.mesh!, i)); return s; });
    const others = (k: number) => new Set([...walls, ...all.flatMap((s, j) => (j === k ? [] : s))]);
    all.forEach((s, k) => { const o = others(k); expect(s.filter((x) => o.has(x)).length / s.length).toBeGreaterThan(0.97); });
  });
});

describe('マスクと採点', () => {
  it('ブラシは UV の継ぎ目をまたいで、両側を同じように落とす', () => {
    const s = new Session('raku', 3), p = shapeOf('raku').patches[0]!, o: V3 = [0, 0, 0];
    // 継ぎ目の両側が汚れている高さを選ぶ
    const row = (v: number) => Math.floor(uvOf(p, 0, v)[1] * N), at = Array.from({ length: 40 }, (_, k) => 0.52 + k * 0.01).find((v) => s.mask[(row(v) * N + 3) * 4]! > 90 && s.mask[(row(v) * N + N - 4) * 4]! > 90)!;
    p.pos(0, at, o); const y = row(at);
    const before = [s.mask[(y * N + 3) * 4]!, s.mask[(y * N + N - 4) * 4]!];
    for (let k = 0; k < 4; k++) { s.lift(); s.touch('brush', o, [o[0], 0, o[2]], uvOf(p, 0, at), gear, k); }
    expect(s.mask[(y * N + 3) * 4]!).toBeLessThan(before[0]! * 0.75);
    expect(s.mask[(y * N + N - 4) * 4]!).toBeLessThan(before[1]! * 0.75);
  });
  it('薄い器でも、外を拭いて内まで落ちたりしない', () => {
    const s = new Session('raku', 3), p = shapeOf('raku').patches[0]!, o: V3 = [0, 0, 0], a = atlasOf(shapeOf('raku'));
    p.pos(0.3, 0.7, o); const inner = (m: Uint8Array) => { let v = 0; for (let i = 0; i < N * N; i++) if (a.patch[i] === 1) v += m[i * 4]!; return v; };
    const was = inner(s.mask); s.touch('cloth', o, [o[0], 0, o[2]], [0.3, 0.85], gear, 0);
    expect(inner(s.mask)).toBe(was);
  });
  it('保存して読み直しても、線はほぼ同じ', () => {
    const s = new Session('raku', 12); s.step = 2;
    const p = s.shape.patches[0]!, o: V3 = [0, 0, 0];
    for (const [a, t] of s.broken.paths[0]!.line) { p.pos(a, t, o); s.touch('fude', o, [NaN, 0, 0], uvOf(p, a, t), gear, 0, true); }
    const text = pack(s.mask), back = unpack(text);
    let d = 0; for (let i = 1; i < back.length; i += 4) d = Math.max(d, Math.abs(back[i]! - s.mask[i]!));
    expect(d).toBeLessThanOrEqual(9);
    expect(text.length).toBeLessThan(120000);
  });
  it('どの工程にも、使う道具がある（はめ込みを除く）', () => {
    for (const f of FORM_IDS) for (const st of STEPS[kindOf(f)]) if (st !== 'fit' && st !== 'jiku') expect(TOOLS[st].length, st).toBeGreaterThan(0);
  });
});
