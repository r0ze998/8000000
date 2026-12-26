/**
 * 床に落ちて割れた器の、破片の転がり。割れた形そのものの重さの偏りから、跳ねて、揺れて、止まるまでを先に計算しておく。
 * 相手は平らな床だけなので、公開されている物理エンジンと同じ「触れた点ごとに力積を配る」解き方を、床の分だけ書いた。
 * 長さは 10cm、時間は秒。乱数も時計も使わない
 */
import { rnd, type HasRng } from '../engine/rng';
import type { V3 } from './surface';

export type Q4 = [number, number, number, number];
/** 一秒あたりの記録の数 */
export const RATE = 240;
const G = 98, DT = 1 / 960, BOUNCE = 0.34, GRIP = 0.42;
export interface Solid { position: Float32Array; index: Uint32Array }
export interface Fall { /** 触れた瞬間の、器ぜんたいの傾き */ tilt: Q4; /** 落ちる速さ */ speed: number; /** 回っている速さ（向きが軸） */ spin: V3 }
export interface Tumble { /** 破片ごとの重心（器の座標） */ com: V3[]; /** [破片][記録][x y z qx qy qz qw] */ track: Float32Array; frames: number; /** 割れた瞬間の、器の原点の位置 */ from: V3; /** 床に当たった音の種 */ hits: { t: number; k: number; power: number }[] }

export const qmul = (a: Q4, b: Q4): Q4 => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
export const turnBy = (q: Q4, v: V3): V3 => { const [x, y, z, w] = q, a = y * v[2] - z * v[1], b = z * v[0] - x * v[2], c = x * v[1] - y * v[0]; return [v[0] + 2 * (w * a + y * c - z * b), v[1] + 2 * (w * b + z * a - x * c), v[2] + 2 * (w * c + x * b - y * a)]; };
export const about = (axis: V3, a: number): Q4 => { const l = Math.hypot(...axis) || 1, s = Math.sin(a / 2) / l; return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(a / 2)]; };
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const apply = (m: number[], v: V3): V3 => [m[0]! * v[0] + m[1]! * v[1] + m[2]! * v[2], m[3]! * v[0] + m[4]! * v[1] + m[5]! * v[2], m[6]! * v[0] + m[7]! * v[1] + m[8]! * v[2]];
function invert(m: number[]): number[] {
  const [a, b, c, d, e, f, g, h, i] = m as [number, number, number, number, number, number, number, number, number], A = e * i - f * h, B = f * g - d * i, C = d * h - e * g, D = a * A + b * B + c * C;
  return [A / D, (c * h - b * i) / D, (b * f - c * e) / D, B / D, (a * i - c * g) / D, (c * d - a * f) / D, C / D, (b * g - a * h) / D, (a * e - b * d) / D];
}
/** 重心・重さ・回りにくさ・床に触れうる出っ張り。厚みの揃った殻とみなす */
function weigh(s: Solid): { com: V3; mass: number; inv: number[]; knobs: V3[] } {
  const p = s.position, ix = s.index, com: V3 = [0, 0, 0], tri: [number, V3][] = []; let mass = 0;
  for (let i = 0; i < ix.length; i += 3) { const v = [0, 1, 2].map((k): V3 => { const j = ix[i + k]! * 3; return [p[j]!, p[j + 1]!, p[j + 2]!]; }) as [V3, V3, V3], n = cross([v[1][0] - v[0][0], v[1][1] - v[0][1], v[1][2] - v[0][2]], [v[2][0] - v[0][0], v[2][1] - v[0][1], v[2][2] - v[0][2]]), a = Math.hypot(...n) / 2, c: V3 = [(v[0][0] + v[1][0] + v[2][0]) / 3, (v[0][1] + v[1][1] + v[2][1]) / 3, (v[0][2] + v[1][2] + v[2][2]) / 3]; mass += a; tri.push([a, c]); for (let k = 0; k < 3; k++) com[k]! += c[k]! * a; }
  for (let k = 0; k < 3; k++) com[k]! /= mass;
  const I = [0, 0, 0, 0, 0, 0, 0, 0, 0]; for (const [a, c] of tri) { const x = c[0] - com[0], y = c[1] - com[1], z = c[2] - com[2]; I[0]! += a * (y * y + z * z); I[4]! += a * (x * x + z * z); I[8]! += a * (x * x + y * y); I[1]! -= a * x * y; I[2]! -= a * x * z; I[5]! -= a * y * z; } I[3] = I[1]!; I[6] = I[2]!; I[7] = I[5]!;
  // 四方八方へいちばん出た点だけが、平らな床に触れる
  const pick = new Set<number>(), M = 160; for (let k = 0; k < M; k++) { const y = 1 - (2 * k + 1) / M, r = Math.sqrt(1 - y * y), a = k * 2.399963, d: V3 = [Math.cos(a) * r, y, Math.sin(a) * r]; let best = -1e9, at = 0; for (let i = 0; i < p.length; i += 3) { const h = p[i]! * d[0] + p[i + 1]! * d[1] + p[i + 2]! * d[2]; if (h > best) { best = h; at = i; } } pick.add(at); }
  return { com, mass, inv: invert(I), knobs: [...pick].map((i): V3 => [p[i]! - com[0], p[i + 1]! - com[1], p[i + 2]! - com[2]]) };
}

/** 割れてから seconds 秒ぶんを計算する。parts の先頭は、いちばん大きな胴 */
export function tumble(parts: readonly Solid[], fall: Fall, seed: number, seconds: number): Tumble {
  const r: HasRng = { rng: (seed ^ 0x3d1f) | 0 }, w = parts.map(weigh), frames = Math.ceil(seconds * RATE) + 1, n = parts.length, track = new Float32Array(n * frames * 7), hits: Tumble['hits'] = [], every = Math.round(1 / DT / RATE);
  // いちばん低い点が床に触れた所から始める
  let low = 1e9; w.forEach((b) => b.knobs.forEach((k) => { const y = turnBy(fall.tilt, [k[0] + b.com[0], k[1] + b.com[1], k[2] + b.com[2]])[1]; if (y < low) low = y; }));
  const from: V3 = [0, -low, 0];
  w.forEach((b, k) => {
    const c0 = turnBy(fall.tilt, b.com), x: V3 = [c0[0] + from[0], c0[1] + from[1], c0[2] + from[2]], s = cross(fall.spin, c0), side = Math.hypot(c0[0], c0[2]) || 1, burst = k ? fall.speed * (0.2 + 0.1 * rnd(r)) : fall.speed * 0.03;
    // 落ちる勢いの一部が、外へ開く力に変わる
    const v: V3 = [s[0] + (c0[0] / side) * burst, -fall.speed * (k ? 0.4 : 0.55) + (k ? fall.speed * 0.2 * rnd(r) : 0), s[2] + (c0[2] / side) * burst], o: V3 = [0, 1, 2].map((i) => fall.spin[i]! + (rnd(r) - 0.5) * (k ? 26 : 4)) as V3; let q: Q4 = [...fall.tilt], last = -1, still = 0;
    const I0 = b.inv, spin = (L: V3): V3 => turnBy(q, apply(I0, turnBy([-q[0], -q[1], -q[2], q[3]], L)));
    const total = (frames - 1) * every;
    for (let f = 0; f <= total; f++) {
      if (f % every === 0) track.set([...x, ...q], (k * frames + f / every) * 7);
      if (still > 90) continue;
      v[1] -= G * DT; const damp = 1 - DT * (0.6 + 5 * Math.min(1, f * DT * 1.2)); for (let i = 0; i < 3; i++) o[i]! *= damp;
      const on: { a: V3; deep: number; jn: number; jx: number; jz: number; want: number }[] = [];
      for (const kn of b.knobs) { const a = turnBy(q, kn), y = x[1] + a[1]; if (y < 0.0015) { const vy = v[1] + o[2] * a[0] - o[0] * a[2]; on.push({ a, deep: -y, jn: 0, jx: 0, jz: 0, want: vy < -4 ? -vy * BOUNCE : 0 }); } }
      const push = (a: V3, jx: number, jy: number, jz: number) => { v[0] += jx / b.mass; v[1] += jy / b.mass; v[2] += jz / b.mass; const d = spin(cross(a, [jx, jy, jz])); o[0] += d[0]; o[1] += d[1]; o[2] += d[2]; };
      let power = 0;
      if (on.length) for (let it = 0; it < 12; it++) for (const c of on) {
        const { a } = c, ease = (e: V3) => { const t = spin(cross(a, e)), u = cross(t, a); return 1 / (1 / b.mass + u[0] * e[0] + u[1] * e[1] + u[2] * e[2]); };
        const vy = v[1] + o[2] * a[0] - o[0] * a[2], j = Math.max(0, c.jn + (c.want + Math.max(0, c.deep - 0.002) * 40 - vy) * ease([0, 1, 0])), dj = j - c.jn; c.jn = j; push(a, 0, dj, 0);
        const cap = GRIP * c.jn, vx = v[0] + o[1] * a[2] - o[2] * a[1], jx = Math.max(-cap, Math.min(cap, c.jx - vx * ease([1, 0, 0]))); push(a, jx - c.jx, 0, 0); c.jx = jx;
        const vz = v[2] + o[0] * a[1] - o[1] * a[0], jz = Math.max(-cap, Math.min(cap, c.jz - vz * ease([0, 0, 1]))); push(a, 0, 0, jz - c.jz); c.jz = jz;
      }
      for (const c of on) if (c.want > 0) power = Math.max(power, c.want / BOUNCE);
      const t = f * DT; if (power > 5 && t - last > 0.03) { hits.push({ t, k, power }); last = t; }
      for (let i = 0; i < 3; i++) x[i]! += v[i]! * DT; const d = qmul([o[0] * DT * 0.5, o[1] * DT * 0.5, o[2] * DT * 0.5, 0], q); q = [q[0] + d[0], q[1] + d[1], q[2] + d[2], q[3] + d[3]]; const l = Math.hypot(...q); q = [q[0] / l, q[1] / l, q[2] / l, q[3] / l];
      still = on.length > 2 && Math.hypot(...v) < 0.35 && Math.hypot(...o) < 0.9 ? still + 1 : 0;
    }
  });
  return { com: w.map((b) => b.com), track, frames, from, hits: hits.sort((a, b) => a.t - b.t) };
}
/** 記録の間をなめらかに結んで、ある時刻の姿を読む */
export function poseAt(t: Tumble, k: number, sec: number, o: Float32Array | number[]) {
  const x = Math.max(0, Math.min(t.frames - 1.0001, sec * RATE)), i = Math.floor(x), f = x - i, a = (k * t.frames + i) * 7, b = a + 7; for (let j = 0; j < 7; j++) o[j] = t.track[a + j]! + (t.track[b + j]! - t.track[a + j]!) * f;
  const l = Math.hypot(o[3]!, o[4]!, o[5]!, o[6]!) || 1; for (let j = 3; j < 7; j++) o[j] = o[j]! / l;
}
