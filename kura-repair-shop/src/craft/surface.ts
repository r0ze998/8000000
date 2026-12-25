/** 品物の形。面（patch）を2変数の式で持ち、形もテクスチャの割り付けもマスクも、同じ式から作る。長さの単位は 10cm */
import type { FormId } from '../engine';
import { fbm, noise } from './noise';

export type V3 = [number, number, number];
export interface Patch {
  id: 'outer' | 'inner' | 'lid' | 'spout' | 'handle' | 'ear' | 'sheet';
  /** テクスチャ上の置き場所 [u0, v0, u1, v1] */
  rect: readonly [number, number, number, number];
  pos: (s: number, t: number, o: V3) => void;
  /** 横方向に一周つながるか */
  closed: boolean;
  /** 法線の向き */
  sign: 1 | -1;
  cols: number;
  rows: number;
  /** 汚れや点数に数えるか */
  scored: boolean;
}
export interface Shape { form: FormId; patches: Patch[]; /** 表裏で同じ (s, t) を共有する組 */ twin: boolean; height: number; radius: number; /** 隠れた銘の位置 [patch, s, t, 大きさ] */ mark: readonly [number, number, number, number] }

type Pt = readonly [number, number];
/** 制御点を滑らかに結び、道のりで等間隔になるように引き直す */
function curve(pts: readonly Pt[]): (t: number, o: [number, number]) => void {
  const fine: Pt[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)]!, p1 = pts[i]!, p2 = pts[i + 1]!, p3 = pts[Math.min(pts.length - 1, i + 2)]!;
    for (let k = 0; k < 24; k++) {
      const t = k / 24, a = -0.4 * t + 0.8 * t * t - 0.4 * t * t * t, b = 1 - 2.6 * t * t + 1.6 * t * t * t, c = 0.4 * t + 2.2 * t * t - 1.6 * t * t * t, d = -0.4 * t * t + 0.4 * t * t * t;
      fine.push([Math.max(0, a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0]), a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1]]);
    }
  }
  fine.push(pts[pts.length - 1]!);
  const len = [0];
  for (let i = 1; i < fine.length; i++) len.push(len[i - 1]! + Math.hypot(fine[i]![0] - fine[i - 1]![0], fine[i]![1] - fine[i - 1]![1]));
  const M = 512, lr = new Float32Array(M + 2), ly = new Float32Array(M + 2), total = len[len.length - 1]!;
  for (let i = 0, j = 0; i <= M; i++) {
    const want = (i / M) * total;
    while (j < len.length - 2 && len[j + 1]! < want) j++;
    const k = (want - len[j]!) / (len[j + 1]! - len[j]! || 1);
    lr[i] = fine[j]![0] + (fine[j + 1]![0] - fine[j]![0]) * k; ly[i] = fine[j]![1] + (fine[j + 1]![1] - fine[j]![1]) * k;
  }
  lr[M + 1] = lr[M]!; ly[M + 1] = ly[M]!;
  return (t, o) => { const x = Math.min(1, Math.max(0, t)) * M, i = Math.floor(x), f = x - i; o[0] = lr[i]! + (lr[i + 1]! - lr[i]!) * f; o[1] = ly[i]! + (ly[i + 1]! - ly[i]!) * f; };
}
/** ろくろの面。wob は手びねりの揺らぎ */
function lathe(pts: readonly Pt[], wob = 0, seed = 0): Patch['pos'] {
  const c = curve(pts), q: [number, number] = [0, 0];
  return (s, t, o) => {
    c(t, q);
    const a = -s * Math.PI * 2, x = Math.cos(a), z = Math.sin(a);
    const w = wob ? 1 + wob * fbm(x * 1.1 + seed, q[1] * 1.6, z * 1.1, 2) : 1;
    o[0] = q[0] * w * x; o[1] = q[1] + (wob ? wob * q[1] * 0.7 * noise(x * 1.4 + 9, seed, z * 1.4) : 0); o[2] = q[0] * w * z;
  };
}
/** 太さの変わる管 */
function tube(path: (t: number, o: V3) => void, rad: (t: number, s: number) => number): Patch['pos'] {
  const a: V3 = [0, 0, 0], b: V3 = [0, 0, 0];
  return (s, t, o) => {
    path(t, a); path(t + 0.01, b);
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l; // 曲がりは xy 平面の中だけ
    const an = s * Math.PI * 2, r = rad(t, s), c = Math.cos(an) * r, z = Math.sin(an) * r;
    o[0] = a[0] + nx * c; o[1] = a[1] + ny * c; o[2] = a[2] + z;
  };
}
const OUT = [0, 0.5, 1, 1] as const, IN = [0, 0, 1, 0.5] as const;
const pair = (outer: readonly Pt[], inner: readonly Pt[], wob = 0, seed = 0, rows = 84): Patch[] => [
  { id: 'outer', rect: OUT, pos: lathe(outer, wob, seed), closed: true, sign: 1, cols: 160, rows, scored: true },
  { id: 'inner', rect: IN, pos: lathe(inner, wob, seed), closed: true, sign: -1, cols: 160, rows, scored: true },
];

/** 掛け軸の寸法（幅・高さ）。本紙は中央に、上下左右は表装の裂 */
export const SHEET = { w: 2.3, h: 3.9 };
/** 屏風の寸法。六曲を、山と谷に折って立てる */
export const SCREEN = { w: 5.4, h: 2.55, panels: 6, fold: 0.36 };
/** 屏風の面。s を六つに割り、折り目ごとに向きを変える */
const foldedAt: Patch['pos'] = (s, t, o) => {
  const u = Math.min(1, Math.max(0, s)) * SCREEN.panels, i = Math.min(SCREEN.panels - 1, Math.floor(u)), f = u - i, one = (SCREEN.w / SCREEN.panels) / Math.cos(SCREEN.fold), dz = one * Math.sin(SCREEN.fold);
  o[0] = (s - 0.5) * SCREEN.w; o[1] = t * SCREEN.h; o[2] = (i & 1 ? 1 - f : f) * dz - dz / 2;
};
const FOOT: Pt[] = [[0, 0.05], [0.19, 0.045], [0.215, 0.004], [0.225, 0], [0.275, 0], [0.285, 0.01], [0.305, 0.07]];

const RAW: Record<FormId, () => Omit<Shape, 'form'>> = {
  raku: () => ({ patches: pair([...FOOT, [0.43, 0.095], [0.555, 0.19], [0.595, 0.38], [0.58, 0.6], [0.6, 0.77], [0.59, 0.815], [0.57, 0.825]], [[0, 0.13], [0.22, 0.135], [0.42, 0.19], [0.515, 0.32], [0.525, 0.5], [0.52, 0.68], [0.54, 0.79], [0.57, 0.825]], 0.05, 3), twin: true, height: 0.83, radius: 0.61, mark: [0, 0.2, 0.36, 0.1] }),
  shino: () => ({ patches: pair([...FOOT, [0.47, 0.085], [0.6, 0.15], [0.635, 0.3], [0.62, 0.52], [0.635, 0.72], [0.622, 0.755], [0.602, 0.762]], [[0, 0.12], [0.26, 0.125], [0.5, 0.17], [0.565, 0.3], [0.555, 0.5], [0.565, 0.7], [0.582, 0.752], [0.602, 0.762]], 0.045, 11), twin: true, height: 0.77, radius: 0.65, mark: [0, 0.3, 0.33, 0.1] }),
  seiji: () => ({ patches: pair([[0, 0.04], [0.2, 0.035], [0.225, 0], [0.265, 0], [0.285, 0.03], [0.43, 0.2], [0.49, 0.44], [0.44, 0.72], [0.24, 0.98], [0.15, 1.16], [0.135, 1.32], [0.165, 1.45], [0.215, 1.5], [0.212, 1.515], [0.195, 1.52]], [[0, 0.09], [0.24, 0.12], [0.37, 0.24], [0.43, 0.44], [0.38, 0.7], [0.19, 0.96], [0.105, 1.16], [0.092, 1.32], [0.125, 1.45], [0.175, 1.51], [0.195, 1.52]], 0.008, 5, 100), twin: true, height: 1.52, radius: 0.5, mark: [0, 0.22, 0.27, 0.1] }),
  imari: () => ({ patches: pair([[0, 0.045], [0.4, 0.045], [0.43, 0], [0.47, 0], [0.485, 0.05], [0.68, 0.11], [0.86, 0.2], [0.985, 0.275], [0.99, 0.29], [0.98, 0.298]], [[0, 0.085], [0.36, 0.088], [0.6, 0.125], [0.8, 0.205], [0.94, 0.285], [0.965, 0.298], [0.98, 0.298]], 0.006, 7), twin: true, height: 0.3, radius: 1, mark: [0, 0.2, 0.2, 0.15] }),
  bizen: () => ({ patches: pair([[0, 0.03], [0.26, 0.025], [0.3, 0], [0.33, 0.015], [0.4, 0.24], [0.425, 0.55], [0.4, 0.92], [0.33, 1.12], [0.21, 1.24], [0.2, 1.36], [0.265, 1.46], [0.262, 1.475], [0.245, 1.48]], [[0, 0.07], [0.27, 0.09], [0.34, 0.26], [0.365, 0.55], [0.34, 0.9], [0.27, 1.09], [0.155, 1.23], [0.15, 1.36], [0.215, 1.46], [0.228, 1.475], [0.245, 1.48]], 0.035, 23, 100), twin: true, height: 1.48, radius: 0.44, mark: [0, 0.2, 0.74, 0.1] }),
  natsume: () => ({ patches: pair([[0, 0.02], [0.2, 0.012], [0.235, 0], [0.27, 0.03], [0.345, 0.2], [0.375, 0.42], [0.38, 0.6], [0.365, 0.72], [0.3, 0.79], [0.16, 0.815], [0.0001, 0.82]], [[0, 0.03], [0.05, 0.03]], 0, 0, 96).slice(0, 1).map((p) => ({ ...p, rect: [0, 0, 1, 1] as const })), twin: false, height: 0.82, radius: 0.38, mark: [0, 0.2, 0.83, 0.09] }),
  kinrinji: () => ({ patches: pair([[0, 0.02], [0.22, 0.012], [0.26, 0], [0.29, 0.02], [0.315, 0.2], [0.32, 0.45], [0.325, 0.68], [0.355, 0.7], [0.358, 0.8], [0.33, 0.85], [0.18, 0.865], [0.07, 0.868], [0.062, 0.9], [0.075, 0.935], [0.045, 0.955], [0.0001, 0.958]], [[0, 0.03], [0.05, 0.03]], 0, 0, 110).slice(0, 1).map((p) => ({ ...p, rect: [0, 0, 1, 1] as const })), twin: false, height: 0.96, radius: 0.36, mark: [0, 0.2, 0.27, 0.09] }),
  wan: () => ({ patches: pair([[0, 0.06], [0.23, 0.055], [0.255, 0], [0.295, 0], [0.31, 0.09], [0.45, 0.13], [0.58, 0.27], [0.625, 0.47], [0.628, 0.6], [0.62, 0.612], [0.61, 0.615]], [[0, 0.135], [0.26, 0.14], [0.45, 0.2], [0.56, 0.33], [0.593, 0.48], [0.598, 0.6], [0.61, 0.615]]), twin: false, height: 0.62, radius: 0.63, mark: [0, 0.2, 0.36, 0.1] }),
  tetsubin: () => {
    const lid = lathe([[0.275, 0.82], [0.282, 0.845], [0.2, 0.875], [0.08, 0.89], [0.045, 0.905], [0.06, 0.95], [0.075, 0.985], [0.04, 1.015], [0.0001, 1.02]]);
    return {
      patches: [
        { id: 'outer', rect: [0, 0.36, 1, 1], pos: lathe([[0, 0.02], [0.3, 0.012], [0.35, 0.02], [0.42, 0.1], [0.62, 0.26], [0.685, 0.42], [0.63, 0.62], [0.47, 0.765], [0.33, 0.8], [0.3, 0.815], [0.285, 0.835], [0.262, 0.835]], 0.006, 2), closed: true, sign: 1, cols: 160, rows: 100, scored: true },
        { id: 'lid', rect: [0, 0, 0.48, 0.33], pos: lid, closed: true, sign: 1, cols: 72, rows: 44, scored: true },
        { id: 'spout', rect: [0.51, 0, 0.73, 0.33], pos: tube((t, o) => { o[0] = 0.56 + 0.34 * t + 0.02 * Math.sin(t * 3); o[1] = 0.5 + 0.3 * t * t + 0.05 * t; o[2] = 0; }, (t, s) => (0.115 - 0.058 * t + 0.012 * Math.max(0, t - 0.85) * 6) * (1 + 0.06 * Math.cos(s * 12.566))), closed: true, sign: -1, cols: 28, rows: 26, scored: true },
        { id: 'handle', rect: [0.76, 0, 1, 0.33], pos: tube((t, o) => { const a = Math.PI * (1 - t); const x = Math.cos(a), y = Math.sin(a); o[0] = 0.5 * Math.sign(x) * Math.abs(x) ** 0.72; o[1] = 0.68 + 0.86 * Math.abs(y) ** 0.62; o[2] = 0; }, (t) => 0.026 + 0.012 * Math.sin(Math.PI * t) ** 2), closed: true, sign: -1, cols: 16, rows: 72, scored: true },
      ], twin: false, height: 1.56, radius: 0.72, mark: [0, 0.2, 0.27, 0.13],
    };
  },
  kodo: () => {
    const [outer, inner] = pair([[0, 0.05], [0.25, 0.04], [0.28, 0], [0.33, 0], [0.34, 0.06], [0.24, 0.17], [0.25, 0.26], [0.41, 0.46], [0.44, 0.66], [0.34, 0.86], [0.17, 1.02], [0.15, 1.22], [0.2, 1.38], [0.335, 1.5], [0.34, 1.525], [0.32, 1.53]], [[0, 0.2], [0.2, 0.28], [0.36, 0.48], [0.39, 0.66], [0.29, 0.84], [0.125, 1.01], [0.11, 1.22], [0.16, 1.38], [0.295, 1.505], [0.32, 1.53]], 0.004, 31, 110);
    const ear = (side: 1 | -1): Patch['pos'] => tube((t, o) => { const a = Math.PI * (t * 1.24 - 0.62); o[0] = side * (0.16 + 0.12 * Math.cos(a)); o[1] = 1.14 + 0.13 * Math.sin(a) * side; o[2] = 0; }, () => 0.026);
    return {
      patches: [{ ...outer!, rect: [0, 0.42, 1, 1] }, { ...inner!, rect: [0, 0.14, 1, 0.41], scored: false },
        { id: 'ear', rect: [0, 0, 0.48, 0.125], pos: ear(1), closed: true, sign: -1, cols: 14, rows: 30, scored: true }, { id: 'ear', rect: [0.52, 0, 1, 0.125], pos: ear(-1), closed: true, sign: -1, cols: 14, rows: 30, scored: true }],
      twin: false, height: 1.53, radius: 0.45, mark: [0, 0.2, 0.45, 0.11],
    };
  },
  ninsei: () => ({ patches: pair([...FOOT, [0.4, 0.1], [0.53, 0.2], [0.585, 0.36], [0.6, 0.55], [0.615, 0.74], [0.612, 0.768], [0.6, 0.775]], [[0, 0.115], [0.24, 0.12], [0.41, 0.18], [0.525, 0.3], [0.56, 0.5], [0.578, 0.72], [0.588, 0.768], [0.6, 0.775]], 0.008, 17), twin: true, height: 0.78, radius: 0.62, mark: [0, 0.2, 0.36, 0.09] }),
  kenzan: () => ({ patches: pair([[0, 0.04], [0.42, 0.04], [0.45, 0], [0.49, 0], [0.505, 0.045], [0.7, 0.07], [0.86, 0.13], [0.905, 0.2], [0.905, 0.225], [0.89, 0.232]], [[0, 0.08], [0.4, 0.082], [0.68, 0.105], [0.82, 0.155], [0.865, 0.215], [0.875, 0.23], [0.89, 0.232]], 0.014, 29), twin: true, height: 0.24, radius: 0.92, mark: [0, 0.2, 0.2, 0.15] }),
  byobu: () => ({ patches: [{ id: 'sheet', rect: [0, 0, 1, 1], pos: foldedAt, closed: false, sign: 1, cols: 180, rows: 90, scored: true }], twin: false, height: SCREEN.h, radius: SCREEN.w / 2, mark: [0, 0.04, 0.13, 0.09] }),
  sansui: () => sheet([0, 0.62, 0.3, 0.12]),
  sho: () => sheet([0, 0.27, 0.27, 0.12]),
};
function sheet(mark: Shape['mark']): Omit<Shape, 'form'> {
  return { patches: [{ id: 'sheet', rect: [0, 0, 1, 1], pos: (s, t, o) => { o[0] = (s - 0.5) * SHEET.w; o[1] = t * SHEET.h; o[2] = 0; }, closed: false, sign: 1, cols: 110, rows: 180, scored: true }], twin: false, height: SHEET.h, radius: SHEET.w / 2, mark };
}
const cache = new Map<FormId, Shape>();
export function shapeOf(form: FormId): Shape {
  let s = cache.get(form);
  if (!s) cache.set(form, (s = { form, ...RAW[form]() }));
  return s;
}

const A: V3 = [0, 0, 0], B: V3 = [0, 0, 0], C: V3 = [0, 0, 0], D: V3 = [0, 0, 0];
/** 面の向き。軸の上のように潰れる所では、少しずらして測る */
export function normalAt(p: Patch, s: number, t: number, o: V3) {
  const e = 0.004;
  let tt = Math.min(1 - e, Math.max(e, t));
  for (let k = 0; k < 4; k++) {
    p.pos(s - e, tt, A); p.pos(s + e, tt, B); p.pos(s, tt - e, C); p.pos(s, tt + e, D);
    const ax = B[0] - A[0], ay = B[1] - A[1], az = B[2] - A[2], bx = D[0] - C[0], by = D[1] - C[1], bz = D[2] - C[2];
    const x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, l = Math.hypot(x, y, z);
    if (l > 1e-9) { o[0] = (x / l) * p.sign; o[1] = (y / l) * p.sign; o[2] = (z / l) * p.sign; return; }
    tt += tt < 0.5 ? 0.012 : -0.012;
  }
  o[0] = 0; o[1] = 1; o[2] = 0;
}
export const uvOf = (p: Patch, s: number, t: number): [number, number] => [p.rect[0] + (p.rect[2] - p.rect[0]) * s, p.rect[1] + (p.rect[3] - p.rect[1]) * t];
/** テクスチャ座標から、どの面のどこかを引く */
export function locate(sh: Shape, u: number, v: number): [number, number, number] {
  u -= Math.floor(u);
  for (let i = 0; i < sh.patches.length; i++) {
    const r = sh.patches[i]!.rect;
    if (u >= r[0] - 1e-4 && u <= r[2] + 1e-4 && v >= r[1] - 1e-4 && v <= r[3] + 1e-4) return [i, (u - r[0]) / (r[2] - r[0]), (v - r[1]) / (r[3] - r[1])];
  }
  return [0, 0, 0];
}

/** 画面に渡す三角形の束。wall は割れ口（素地が見える面） */
export interface Mesh { position: Float32Array; normal: Float32Array; uv: Float32Array; wall: Float32Array; index: Uint32Array; /** 離れて見る時の、目の粗い張り方。頂点は同じものを使う */ far: Uint32Array }
export class MeshBuilder {
  private pos: number[] = []; private nor: number[] = []; private uv: number[] = []; private wall: number[] = []; private idx: number[] = []; private far: number[] = [];
  /** 面の一部を格子で張る。at は格子の番号を (s, t) に写す。keep は、粗く張る時にも飛ばさない段 */
  grid(p: Patch, ni: number, nj: number, at: (i: number, j: number) => readonly [number, number], keep: readonly number[] = []) {
    const base = this.pos.length / 3, P: V3 = [0, 0, 0], n: V3 = [0, 0, 0];
    for (let j = 0; j <= nj; j++) for (let i = 0; i <= ni; i++) {
      const [s, t] = at(i, j);
      p.pos(s, t, P); normalAt(p, s, t, n);
      this.pos.push(...P); this.nor.push(...n); this.uv.push(...uvOf(p, s, t)); this.wall.push(0);
    }
    const lay = (to: number[], us: readonly number[], vs: readonly number[]) => {
      for (let j = 0; j < vs.length - 1; j++) for (let i = 0; i < us.length - 1; i++) {
        const a = base + vs[j]! * (ni + 1) + us[i]!, b = base + vs[j]! * (ni + 1) + us[i + 1]!, c = base + vs[j + 1]! * (ni + 1) + us[i]!, d = base + vs[j + 1]! * (ni + 1) + us[i + 1]!;
        if (p.sign > 0) to.push(a, b, d, a, d, c); else to.push(a, d, b, a, c, d);
      }
    };
    const all = (n: number) => Array.from({ length: n + 1 }, (_, i) => i), thin = (n: number, hold: readonly number[]) => all(n).filter((i) => n < 28 || i % 2 === 0 || i === n || hold.includes(i));
    lay(this.idx, all(ni), all(nj)); lay(this.far, thin(ni, []), thin(nj, keep));
  }
  /** 割れ口。外側と内側を結ぶ壁 */
  rim(o: Patch, i: Patch, line: readonly (readonly [number, number])[], flip: boolean) {
    const a: V3 = [0, 0, 0], b: V3 = [0, 0, 0], base = this.pos.length / 3;
    line.forEach(([s, t], k) => {
      o.pos(s, t, a); i.pos(s, t, b);
      const [s2, t2] = line[Math.min(line.length - 1, k + 1)]!, [s1, t1] = line[Math.max(0, k - 1)]!, c: V3 = [0, 0, 0], d: V3 = [0, 0, 0];
      o.pos(s1, t1, c); o.pos(s2, t2, d);
      const e: V3 = [d[0] - c[0], d[1] - c[1], d[2] - c[2]], f: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const x = e[1] * f[2] - e[2] * f[1], y = e[2] * f[0] - e[0] * f[2], z = e[0] * f[1] - e[1] * f[0], l = (Math.hypot(x, y, z) || 1) * (flip ? -1 : 1);
      for (const q of [a, b]) { this.pos.push(...q); this.nor.push(x / l, y / l, z / l); this.uv.push(...uvOf(o, s, t)); this.wall.push(1); }
    });
    for (let k = 0; k < line.length - 1; k++) { const p = base + k * 2, q = flip ? [p, p + 1, p + 3, p, p + 3, p + 2] : [p, p + 3, p + 1, p, p + 2, p + 3]; this.idx.push(...q); this.far.push(...q); }
  }
  done(): Mesh { return { position: new Float32Array(this.pos), normal: new Float32Array(this.nor), uv: new Float32Array(this.uv), wall: new Float32Array(this.wall), index: new Uint32Array(this.idx), far: new Uint32Array(this.far) }; }
}
