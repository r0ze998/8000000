/**
 * 絵付けの下絵。筆の線と塗り面を、小さな一枚の紙に置いておき、器の面から読み取る。
 * 1画素ごとに全部の線を調べずに済むので、線が何百本あっても遅くならない。
 */
import { clamp01, lerp, noise, smooth } from './noise';

export type Dot = readonly [number, number];
export class Ink {
  readonly a: Float32Array; readonly W: number; readonly H: number;
  /** w×h は紙の大きさ（10cm 単位）、ppu は 1 単位あたりの画素。loop は左右がつながる紙 */
  constructor(readonly w: number, readonly h: number, readonly ppu: number, readonly loop = false) { this.W = Math.round(w * ppu); this.H = Math.round(h * ppu); this.a = new Float32Array(this.W * this.H); }
  private lay(x0: number, y0: number, x1: number, y1: number, f: (x: number, y: number) => number) {
    const q = this.ppu, W = this.W, sx = W / this.w; let X0 = Math.floor(x0 * sx) - 1, X1 = Math.ceil(x1 * sx) + 1; const Y0 = Math.max(0, Math.floor(y0 * q) - 1), Y1 = Math.min(this.H - 1, Math.ceil(y1 * q) + 1); if (!this.loop) { X0 = Math.max(0, X0); X1 = Math.min(W - 1, X1); }
    for (let Y = Y0; Y <= Y1; Y++) for (let X = X0; X <= X1; X++) { const k = Math.min(1, f((X + 0.5) / sx, (Y + 0.5) / q)); if (k > 0) { const i = Y * W + (((X % W) + W) % W); if (k > this.a[i]!) this.a[i] = k; } }
  }
  /** 筆の一画。width は 0〜1 の道のりでの半径。dry は掠れ */
  stroke(p: readonly Dot[], width: number | ((t: number) => number), k = 1, dry = 0, seed = 0) {
    const r = typeof width === 'number' ? () => width : width, len = [0]; for (let i = 1; i < p.length; i++) len.push(len[i - 1]! + Math.hypot(p[i]![0] - p[i - 1]![0], p[i]![1] - p[i - 1]![1])); const all = len[len.length - 1]! || 1;
    for (let i = 1; i < p.length; i++) {
      const [ax, ay] = p[i - 1]!, [bx, by] = p[i]!, ra = r(len[i - 1]! / all), rb = r(len[i]! / all), m = Math.max(ra, rb) + 1 / this.ppu, ex = bx - ax, ey = by - ay, l2 = ex * ex + ey * ey || 1e-9, l = Math.sqrt(l2);
      this.lay(Math.min(ax, bx) - m, Math.min(ay, by) - m, Math.max(ax, bx) + m, Math.max(ay, by) + m, (x, y) => {
        const g = clamp01(((x - ax) * ex + (y - ay) * ey) / l2), d = Math.hypot(x - ax - ex * g, y - ay - ey * g), R = lerp(ra, rb, g), c = clamp01(0.5 + (R - d) * this.ppu); if (c <= 0) return 0;
        if (!dry) return c * k; const v = ((x - ax) * ey - (y - ay) * ex) / l / (R || 1e-6), at = len[i - 1]! + l * g; return c * k * (1 - dry * smooth(-0.1, 0.35, noise(v * 5 + seed, at * 9, seed) + 0.5 * (at / all) - 0.3));
      });
    }
  }
  /** 塗り面。頂点を結んだ内側 */
  fill(p: readonly Dot[], k: number | ((x: number, y: number) => number) = 1) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    this.lay(x0, y0, x1, y1, (x, y) => {
      let inside = false, d = 1e9; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [ax, ay] = p[j]!, [bx, by] = p[i]!; if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside; const ex = bx - ax, ey = by - ay, g = clamp01(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1e-9)); d = Math.min(d, Math.hypot(x - ax - ex * g, y - ay - ey * g)); }
      return clamp01(0.5 + (inside ? d : -d) * this.ppu) * (typeof k === 'number' ? k : k(x, y));
    });
  }
  dot(x: number, y: number, r: number, k = 1) { this.stroke([[x, y], [x, y]], r, k); }
  /** 紙の上の濃さ。0〜1 */
  at(x: number, y: number): number {
    const u = (x / this.w) * this.W - 0.5, v = y * this.ppu - 0.5, X = Math.floor(u), Y = Math.floor(v), fx = u - X, fy = v - Y, W = this.W; if (Y < 0 || Y >= this.H - 1 || (!this.loop && (X < 0 || X >= W - 1))) return 0;
    const l = ((X % W) + W) % W, r = (l + 1) % W, a = this.a, i = Y * W; return lerp(lerp(a[i + l]!, a[i + r]!, fx), lerp(a[i + W + l]!, a[i + W + r]!, fx), fy);
  }
}
/** 通る点を滑らかに結ぶ */
export function flow(p: readonly Dot[], n = 8): Dot[] {
  const o: Dot[] = []; for (let i = 0; i < p.length - 1; i++) { const a = p[Math.max(0, i - 1)]!, b = p[i]!, c = p[i + 1]!, d = p[Math.min(p.length - 1, i + 2)]!; for (let k = 0; k < n; k++) { const t = k / n, f = (q: 0 | 1) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t); o.push([f(0), f(1)]); } }
  o.push(p[p.length - 1]!); return o;
}
/** 閉じた輪郭 */
export const ring = (p: readonly Dot[], n = 5): Dot[] => { const m = p.length, q = flow([p[m - 1]!, ...p, p[0]!, p[1]!], n); return q.slice(n, n * (m + 1) + 1); };
export const oval = (x: number, y: number, a: number, b: number, turn = 0, n = 16): Dot[] => Array.from({ length: n }, (_, i) => { const t = (i / n) * Math.PI * 2, u = a * Math.cos(t), v = b * Math.sin(t); return [x + u * Math.cos(turn) - v * Math.sin(turn), y + u * Math.sin(turn) + v * Math.cos(turn)] as const; });
/** 渦。外から内へ巻く */
export const curl = (x: number, y: number, r: number, from: number, turns: number, n = 26): Dot[] => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, a = from + turns * Math.PI * 2 * t, q = r * (1 - 0.86 * t); return [x + Math.cos(a) * q, y + Math.sin(a) * q] as const; });
/** 向きと大きさを変えて置く */
export const put = (p: readonly Dot[], x: number, y: number, k: number, turn = 0, flip = 1): Dot[] => p.map(([u, v]) => [x + k * (u * flip * Math.cos(turn) - v * Math.sin(turn)), y + k * (u * flip * Math.sin(turn) + v * Math.cos(turn))] as const);
/** 葉の形。根元 (0,0) から (1,0) へ */
export const LEAF: readonly Dot[] = [[0, 0], [0.18, 0.15], [0.45, 0.2], [0.75, 0.12], [1, 0], [0.75, -0.12], [0.45, -0.2], [0.18, -0.15]];
