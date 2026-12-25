/**
 * 質感の絵の具。色・凹凸・粗さ・金属らしさを計算で作る。
 * 器は曲面上の3次元の位置から色を決めるので、釉薬に継ぎ目が出ない。床や壁は、端が繋がる絵を作る。
 */
import type { FormId } from '../engine';
import { cell, clamp01, fbm, lerp, noise, smooth } from './noise';
import { shapeOf, type V3 } from './surface';

export interface Maps { size: number; w: number; h: number; color: Uint8ClampedArray; normal: Uint8ClampedArray; /** R=予備 G=粗さ B=金属 */ orm: Uint8ClampedArray }
export type TileId = 'floor' | 'beam' | 'tatami' | 'plaster' | 'washi' | 'earth' | 'felt' | 'bench' | 'detail' | 'silk' | 'kiri';


interface Px { r: number; g: number; b: number; h: number; ro: number; me: number }
const set = (o: Px, r: number, g: number, b: number) => { o.r = r; o.g = g; o.b = b; };
const mix = (o: Px, r: number, g: number, b: number, t: number) => { o.r += (r - o.r) * t; o.g += (g - o.g) * t; o.b += (b - o.b) * t; };
/** 線形の明るさを、画像の 0〜255 に直す */
const enc = (x: number) => 255 * (x <= 0 ? 0 : x >= 1 ? 1 : x ** (1 / 2.2));

type Brush = (o: Px, x: number, y: number, z: number, side: string, s: number, t: number) => void;
/** 素焼きの土。高台や釉の切れ目に見える */
const clay = (o: Px, x: number, y: number, z: number, t: number, r: number, g: number, b: number) => {
  const n = fbm(x * 9, y * 9, z * 9, 4), k = 0.85 + 0.3 * n; mix(o, r * k, g * k, b * k, t); o.ro = lerp(o.ro, 0.92, t); o.h += t * 0.006 * noise(x * 60, y * 60, z * 60);
};
const TAU = Math.PI * 2;
const PAINT: Record<FormId, Brush> = {
  raku: (o, x, y, z, side, _s, t) => {
    const n = fbm(x * 2.2, y * 2.2, z * 2.2, 5), m = fbm(x * 6 + 4, y * 6, z * 6, 4);
    set(o, 0.016, 0.014, 0.014); mix(o, 0.075, 0.03, 0.017, smooth(0.0, 0.5, n) * 0.75); mix(o, 0.1, 0.09, 0.08, smooth(0.25, 0.6, m) * 0.22);
    const pit = cell(x * 17, y * 17, z * 17).f1; o.ro = clamp01(0.34 + 0.3 * m + 0.14 * n); o.h = 0.02 * n + 0.008 * m - 0.01 * smooth(0.2, 0.0, pit); if (pit < 0.16) o.ro += 0.25;
    if (side === 'outer') clay(o, x, y, z, smooth(0.37, 0.33, t + 0.03 * n), 0.23, 0.13, 0.08);
  },
  shino: (o, x, y, z, side, s, t) => {
    const n = fbm(x * 2, y * 2, z * 2, 4), fire = smooth(0.12, 0.5, fbm(x * 1.6 + 7, y * 2.4, z * 1.6, 4) + 0.25 * smooth(0.86, 1, t));
    set(o, 0.74, 0.7, 0.63); mix(o, 0.62, 0.27, 0.11, fire * 0.7); mix(o, 0.86, 0.84, 0.8, smooth(0.1, 0.5, -n) * 0.7);
    const p = cell(x * 21, y * 21, z * 21), hole = smooth(0.24, 0.1, p.f1) * (p.id > 96 ? 1 : 0); mix(o, 0.42, 0.17, 0.07, hole * 0.85);
    o.ro = 0.3 + 0.2 * hole + 0.12 * n; o.h = 0.014 * n - 0.012 * hole + 0.004 * noise(x * 25, y * 25, z * 25);
    // 下絵の鉄絵：草の葉が数本
    if (side === 'outer') {
      for (let i = 0; i < 6; i++) { const c = 0.18 + i * 0.022 + (i % 2) * 0.01, b = (t - 0.42) / 0.42, lean = (i - 2.5) * 0.02 * b * b, d = Math.abs(s - c - lean); if (b > 0 && b < 0.75 + 0.08 * ((i * 7) % 4)) mix(o, 0.13, 0.075, 0.05, smooth(0.0055 * (1 - b * 0.8), 0.0015, d) * 0.62); }
      clay(o, x, y, z, smooth(0.34, 0.31, t + 0.02 * n), 0.52, 0.36, 0.22);
    }
  },
  seiji: (o, x, y, z, side, _s, t) => {
    const n = fbm(x * 1.5, y * 1.5, z * 1.5, 3); set(o, 0.3, 0.47, 0.4); mix(o, 0.44, 0.58, 0.5, smooth(-0.2, 0.4, n) * 0.5);
    const c = cell(x * 5.2 + 0.4 * noise(x * 7, y * 7, z * 7), y * 5.2, z * 5.2 + 0.3), e = c.f2 - c.f1; mix(o, 0.2, 0.15, 0.08, smooth(0.035, 0.006, e) * 0.55);
    const c2 = cell(x * 12, y * 12 + 0.4 * noise(x * 11, y * 11, 1), z * 12), e2 = c2.f2 - c2.f1; mix(o, 0.24, 0.34, 0.28, smooth(0.05, 0.01, e2) * 0.4);
    o.ro = 0.1 + 0.05 * n; o.h = 0.004 * n - 0.0015 * smooth(0.03, 0, e); if (side === 'outer') clay(o, x, y, z, smooth(0.1, 0.085, t) * smooth(0.055, 0.065, t), 0.3, 0.13, 0.07);
  },
  imari: (o, x, y, z, side, s, t) => {
    const n = fbm(x * 2, y * 2, z * 2, 3); set(o, 0.76, 0.8, 0.8); mix(o, 0.68, 0.75, 0.77, smooth(0, 0.5, n) * 0.6); o.ro = 0.09; o.h = 0.002 * n;
    const blue = (k: number) => { const v = 0.75 + 0.5 * fbm(x * 5 + 3, z * 5, 1, 3); mix(o, 0.022, 0.06, 0.26, clamp01(k * v)); };
    const line = (d: number, w: number) => smooth(w, w * 0.45, Math.abs(d)), r = Math.hypot(x, z);
    if (side === 'inner') {
      blue(line(t - 0.975, 0.008) * 0.9); blue(line(t - 0.735, 0.005)); blue(line(t - 0.715, 0.003)); blue(line(t - 0.42, 0.004));
      if (t > 0.74 && t < 0.965) { // 縁は青海波
        const R = 0.075, u = s * 56, row = (t - 0.74) / R; let v = 0;
        for (let j = Math.floor(row) - 1; j <= Math.floor(row) + 0; j++) { const off = j & 1 ? 0.5 : 0, cx = Math.round(u - off) + off, d = Math.hypot((u - cx) * 1.0, (row - j) * 1.0); if (d < 1) v = Math.max(line(d - 0.94, 0.11), line(d - 0.64, 0.09), line(d - 0.34, 0.08)); }
        blue(v * 0.85);
      }
      if (t < 0.7) { // 見込みに波と千鳥
        for (let j = 0; j < 7; j++) { const w = 0.1 + j * 0.062, cz = w + 0.03 * Math.sin(x * 9 + j * 1.3) + 0.015 * Math.sin(x * 23 + j); if (r < 0.62) blue(line(z - cz, 0.011) * (0.95 - j * 0.09)); }
        // 千鳥：丸い胴に小さな頭、二枚の翼を掲げて波の上を渡る
        for (const [px, pz, k, turn] of [[-0.36, -0.17, 1, 0.1], [-0.1, -0.4, 0.85, -0.15], [0.17, -0.22, 1.12, 0.05], [0.4, -0.36, 0.72, -0.25], [-0.42, -0.42, 0.62, 0]] as const) {
          const q = 0.105 * k, dx = (x - px) / q, dy = (z - pz) / q, u = dx * Math.cos(turn) - dy * Math.sin(turn), v = dx * Math.sin(turn) + dy * Math.cos(turn); if (Math.abs(u) > 1.5 || Math.abs(v) > 1.5) continue;
          const cone = (ax: number, ay: number, bx: number, by: number, ra: number, rb: number) => { const ex = bx - ax, ey = by - ay, g = clamp01(((u - ax) * ex + (v - ay) * ey) / (ex * ex + ey * ey)); return smooth(0.05, -0.03, Math.hypot(u - ax - ex * g, v - ay - ey * g) - (ra + (rb - ra) * g)); };
          const shape = Math.max(cone(-0.28, 0.06, 0.3, -0.06, 0.24, 0.28), cone(0.62, -0.26, 0.62, -0.27, 0.23, 0.23), cone(0.78, -0.26, 1.1, -0.18, 0.09, 0.02), cone(-0.08, -0.14, -0.62, -1.02, 0.25, 0.05), cone(0.12, -0.18, 0.14, -1.08, 0.2, 0.04), cone(-0.5, 0.1, -1.05, 0.16, 0.13, 0.17));
          blue(shape * (0.95 - 0.35 * smooth(0.1, 0.32, v)) * (1 - smooth(0.085, 0.045, Math.hypot(u - 0.67, v + 0.3))));
        }
      }
    } else { blue(line(t - 0.55, 0.005)); blue(line(t - 0.565, 0.0025)); const v = Math.sin(s * 50 + Math.sin(s * 25) * 2) * 0.045 + 0.75; if (t > 0.6) blue(line(t - v, 0.009) * 0.9); if (Math.abs(t - 0.445) < 0.012) clay(o, x, y, z, 1, 0.55, 0.42, 0.3); }
  },
  bizen: (o, x, y, z, side, s, t) => {
    const n = fbm(x * 2.2, y * 1.5, z * 2.2, 5); set(o, 0.2, 0.085, 0.045); mix(o, 0.33, 0.14, 0.065, smooth(-0.1, 0.45, n)); mix(o, 0.05, 0.05, 0.06, smooth(0.55, 0.1, y + 0.4 * n) * 0.8);
    const ash = smooth(0.95, 1.3, y + 0.35 * n) + 0.4 * smooth(0.3, 0.6, fbm(x * 3 + 5, y * 2, z * 3, 4)) * smooth(0.5, 1, y); const sp = noise(x * 45, y * 45, z * 45);
    mix(o, 0.52, 0.42, 0.2, clamp01(ash * (0.6 + 0.8 * sp))); mix(o, 0.5, 0.13, 0.04, smooth(0.05, 0.02, Math.abs(noise(x * 3.1, y * 0.9 + 9, z * 3.1))) * 0.55 * smooth(1.1, 0.7, y));
    o.ro = 0.78 - 0.4 * clamp01(ash) * smooth(0, 0.4, sp); o.h = 0.006 * Math.sin(y * 62 + 2 * noise(s * 6, y * 3, 0)) * (side === 'outer' && t > 0.15 ? 1 : 0.4) + 0.012 * n + 0.004 * noise(x * 40, y * 40, z * 40) + 0.006 * clamp01(ash) * Math.max(0, sp);
  },
  natsume: (o, x, y, z) => { const n = fbm(x * 3, y * 3, z * 3, 3); set(o, 0.009, 0.008, 0.008); mix(o, 0.03, 0.016, 0.01, smooth(0, 0.5, n) * 0.4); o.ro = 0.2; const e = Math.abs(y - 0.585); o.h = -0.02 * smooth(0.008, 0.002, e); if (e < 0.006) set(o, 0.002, 0.002, 0.002); },
  kinrinji: (o, x, y, z) => { const g = noise(x * 5 + 30 * Math.hypot(x, z), y * 1.6, z * 5), n = fbm(x * 2, y * 2, z * 2, 3); set(o, 0.05, 0.013, 0.007); mix(o, 0.13, 0.036, 0.014, smooth(-0.3, 0.6, n + g * 0.4)); o.ro = 0.22; const e = Math.abs(y - 0.692); o.h = -0.02 * smooth(0.008, 0.002, e); if (e < 0.006) set(o, 0.004, 0.002, 0.002); },
  wan: (o, x, y, z, _side, _s, t) => { const n = fbm(x * 3.2, y * 3.2, z * 3.2, 5); set(o, 0.33, 0.026, 0.014); mix(o, 0.22, 0.014, 0.009, smooth(0, 0.5, n) * 0.5); const bare = smooth(0.12, 0.3, n + 0.42 * smooth(0.93, 1, t) - 0.12 + 0.2 * noise(x * 13, y * 40, z * 13)); mix(o, 0.012, 0.009, 0.008, bare * 0.95); o.ro = 0.24; o.h = -0.003 * bare; },
  tetsubin: (o, x, y, z, side, s, t) => {
    const n = fbm(x * 4, y * 4, z * 4, 5), f = noise(x * 42, y * 42, z * 42); set(o, 0.032, 0.029, 0.028); mix(o, 0.06, 0.045, 0.036, smooth(-0.1, 0.5, n)); o.ro = 0.6 + 0.12 * n; o.me = 0.55; o.h = 0.006 * n + 0.0035 * f;
    if (side === 'outer' && t > 0.33 && t < 0.765) { // 霰は段ごとに半つぶずらして打つ
      const rows = 15, v = ((t - 0.33) / 0.435) * rows, j = Math.floor(v), u = s * 84 + (j & 1 ? 0.5 : 0), d = Math.hypot(u - Math.floor(u) - 0.5, v - j - 0.5), k = smooth(0.42, 0.08, d); o.h += 0.034 * k; mix(o, 0.1, 0.09, 0.085, k * 0.3); o.ro -= 0.12 * k;
    } else if (side === 'outer' && t >= 0.765) o.h += 0.004 * Math.sin(t * 260);
    if (side === 'lid') o.h += 0.004 * Math.sin(t * 90);
  },
  kodo: (o, x, y, z, side, s, t) => {
    const n = fbm(x * 2.6, y * 2.6, z * 2.6, 5); set(o, 0.1, 0.052, 0.024); mix(o, 0.2, 0.11, 0.046, smooth(0, 0.6, n)); o.ro = 0.46 + 0.15 * n; o.me = 0.78; o.h = 0.005 * n + 0.002 * noise(x * 45, y * 45, z * 45);
    if (side !== 'outer') return;
    for (const c of [0.25, 0.36, 0.56, 0.6, 0.83]) o.h += 0.018 * smooth(0.008, 0.004, Math.abs(t - c));
    if (t > 0.375 && t < 0.545) { // 胴の帯に雷文
      const u = (s * 26) % 1, v = (t - 0.38) / 0.16, a = Math.max(Math.abs(u - 0.5), Math.abs(v - 0.5)) * 2, k = smooth(0.35, 0.6, Math.abs(((a * 3.2 + (u > 0.5 ? 0.25 : 0)) % 1) - 0.5) * 2); o.h += 0.014 * k; mix(o, 0.04, 0.05, 0.035, (1 - k) * 0.6);
    }
  },
  // 色絵：貫入の入った卵色の肌に、藤の房と金の霞
  ninsei: (o, x, y, z, side, s, t) => {
    const n = fbm(x * 2, y * 2, z * 2, 3); set(o, 0.74, 0.66, 0.5); mix(o, 0.64, 0.54, 0.38, smooth(-0.1, 0.5, n) * 0.6); o.ro = 0.14; o.h = 0.002 * n;
    const c = cell(x * 9 + 0.3 * noise(x * 9, y * 9, z * 9), y * 9, z * 9), e = c.f2 - c.f1; mix(o, 0.34, 0.24, 0.14, smooth(0.04, 0.008, e) * 0.4);
    if (side === 'outer') {
      if (t > 0.4) for (let i = 0; i < 9; i++) { // 口縁から垂れる藤。房は下へ細る
        const cx = i / 9 + 0.02 * Math.sin(i * 7.1), len = 0.26 + 0.12 * Math.abs(Math.sin(i * 2.7)), top = 0.93 - 0.05 * Math.abs(Math.sin(i * 1.3)), v = (top - t) / len; let u = s - cx; u -= Math.round(u); u += 0.008 * Math.sin(v * 5 + i);
        if (v > 0 && v < 1) { const w = 0.03 * (1 - v * 0.8), row = Math.floor(v * 9), fx = (u / w + (row & 1) * 0.5) * 2.2, d = Math.hypot(fx - Math.round(fx), v * 9 - row - 0.5); if (Math.abs(u) < w && d < 0.44) { const pale = smooth(0.1, 0.44, d); set(o, lerp(0.16, 0.42, pale), lerp(0.06, 0.24, pale), lerp(0.34, 0.6, pale)); o.h += 0.006 * (1 - d); o.ro = 0.1; } }
        const lx = Math.abs(u) - 0.034, ly = t - (top + 0.02); if (Math.hypot(lx / 0.022, ly / 0.028) < 1) { set(o, 0.05, 0.2, 0.09); if (Math.abs(ly) < 0.003) set(o, 0.6, 0.38, 0.09); o.h += 0.005; }
      }
      const mist = Math.sin(s * TAU * 3 + 1) * 0.02 + 0.47; if (Math.abs(t - mist) < 0.018 * smooth(-0.6, 0.6, Math.sin(s * TAU * 5))) { set(o, 0.72, 0.46, 0.14); o.me = 0.85; o.ro = 0.34; }
      clay(o, x, y, z, smooth(0.36, 0.335, t + 0.012 * n), 0.48, 0.36, 0.24);
    }
    if (t > 0.985) { set(o, 0.7, 0.44, 0.13); o.me = 0.8; o.ro = 0.36; }
  },
  // 銹絵：刷毛目の白化粧に、鉄で梅を一枝
  kenzan: (o, x, y, z, side, s, t) => {
    const n = fbm(x * 2.4, y * 2.4, z * 2.4, 4), hake = noise(x * 2 + 5, z * 34 + 3 * n, 1); set(o, 0.44, 0.34, 0.23); mix(o, 0.76, 0.7, 0.58, clamp01(0.86 + 0.5 * hake)); mix(o, 0.6, 0.5, 0.36, smooth(0.1, 0.5, n) * 0.4); o.ro = 0.3; o.h = 0.003 * n + 0.002 * hake;
    const iron = (k: number) => { mix(o, 0.055, 0.026, 0.014, clamp01(k * (0.8 + 0.5 * noise(x * 24, z * 24, 4)))); };
    if (side === 'inner') {
      const seg = (ax: number, az: number, bx: number, bz: number, w0: number, w1: number) => { const ex = bx - ax, ez = bz - az, g = clamp01(((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez)), d = Math.hypot(x - ax - ex * g + 0.018 * noise(g * 7, ax * 9, 2), z - az - ez * g + 0.018 * noise(g * 7, 4, az * 9)); return smooth(1.15, 0.7, d / lerp(w0, w1, g)); };
      iron(Math.max(seg(-0.66, 0.44, -0.22, 0.12, 0.052, 0.036), seg(-0.22, 0.12, 0.2, 0.02, 0.036, 0.024), seg(0.2, 0.02, 0.6, -0.34, 0.024, 0.008), seg(-0.22, 0.12, -0.3, -0.42, 0.022, 0.007), seg(0.12, 0.03, 0.18, -0.46, 0.016, 0.005), seg(-0.46, 0.3, -0.62, -0.04, 0.017, 0.006)));
      for (const [fx, fz, q] of [[-0.31, -0.3, 0.085], [0.16, -0.3, 0.1], [0.44, -0.2, 0.082], [-0.02, 0.0, 0.092], [-0.58, 0.08, 0.075], [0.36, 0.02, 0.062], [0.6, -0.38, 0.046], [-0.26, -0.47, 0.042]] as const) {
        const dx = (x - fx) / q, dz = (z - fz) / q, r = Math.hypot(dx, dz), a = Math.atan2(dz, dx) + fx * 9, edge = 0.74 + 0.26 * Math.abs(Math.cos(a * 2.5)); if (r > 1.15) continue;
        if (r < edge) { mix(o, 0.8, 0.75, 0.64, 0.9); if (q > 0.05 && r > 0.2 && r < 0.62 && Math.abs(((a * 1.75) % 1 + 1) % 1 - 0.5) < 0.09) iron(0.7); } iron(smooth(0.13, 0.05, Math.abs(r - edge)) * 0.95); if (r < 0.15) iron(0.9);
      }
      if (t > 0.955) iron(0.75);
    } else { if (Math.abs(t - 0.44) < 0.014) clay(o, x, y, z, 1, 0.34, 0.24, 0.15); if (t > 0.965) iron(0.7); void s; }
  },
  // 屏風の下地：箔足の見える金箔。絵は Canvas で重ねる
  byobu: (o, x, y, _z, _side, s, t) => {
    const q = 0.225, i = Math.floor(x / q), j = Math.floor(y / q), fx = x / q - i, fy = y / q - j, tone = 0.86 + 0.22 * noise(i * 3.1, j * 2.7, 4), wear = fbm(x * 2.4, y * 2.4, 3, 5), lap = Math.min(fx, 1 - fx, fy, 1 - fy); set(o, 0.62 * tone, 0.4 * tone, 0.13 * tone); o.me = 0.72; o.ro = 0.44 + 0.12 * wear;
    if (lap < 0.035) { set(o, 0.7 * tone, 0.47 * tone, 0.17 * tone); o.h += 0.002; } const rub = smooth(0.22, 0.5, wear + 0.25 * (lap < 0.06 ? 1 : 0)); if (rub > 0) { mix(o, 0.42, 0.27, 0.14, rub * 0.7); o.me *= 1 - rub * 0.8; o.ro = lerp(o.ro, 0.85, rub); }
    // 黒漆の縁と、六つの折り目
    const f = Math.abs(s * 6 - Math.round(s * 6)), edge = Math.min(s, 1 - s) * 5.4, ed = Math.min(edge, Math.min(t, 1 - t) * 2.55); if (ed < 0.05) { set(o, 0.012, 0.009, 0.009); o.me = 0; o.ro = 0.2; } else if (ed < 0.13) { const w = 0.5 + 0.5 * Math.sin(x * 60) * Math.sin(y * 60); set(o, lerp(0.09, 0.2, w), lerp(0.13, 0.2, w), lerp(0.12, 0.12, w)); o.me = 0; o.ro = 0.8; } else if (f < 0.008) { mix(o, 0.05, 0.03, 0.02, 0.8); o.me *= 0.3; }
  },
  sansui: (o, x, y, z) => paper(o, x, y, z), sho: (o, x, y, z) => paper(o, x, y, z),
};
/** 和紙。長い楮の繊維が絡む */
function paper(o: Px, x: number, y: number, z: number) {
  const n = fbm(x * 1.3, y * 1.3, z + 2, 4); set(o, 0.66, 0.56, 0.4); mix(o, 0.56, 0.44, 0.28, smooth(-0.1, 0.5, n) * 0.6);
  let fib = 0; for (let i = 0; i < 3; i++) { const a = i * 1.1 + 0.3, u = x * Math.cos(a) + y * Math.sin(a), v = -x * Math.sin(a) + y * Math.cos(a); fib = Math.max(fib, smooth(0.06, 0.0, Math.abs(noise(u * 5 + i * 9, v * 34 + 2 * noise(u * 6, v * 3, i), i * 7)))); }
  mix(o, 0.8, 0.72, 0.56, fib * 0.25); o.ro = 0.95; o.h = 0.0025 * fib + 0.0012 * noise(x * 60, y * 60, 1);
}

const buf = (w: number, h: number, size: number): Maps => ({ size, w, h, color: new Uint8ClampedArray(w * h * 4), normal: new Uint8ClampedArray(w * h * 4), orm: new Uint8ClampedArray(w * h * 4) });
const put = (m: Maps, i: number, o: Px) => { const k = i * 4; m.color[k] = enc(o.r); m.color[k + 1] = enc(o.g); m.color[k + 2] = enc(o.b); m.color[k + 3] = 255; m.orm[k] = 255; m.orm[k + 1] = 255 * clamp01(o.ro); m.orm[k + 2] = 255 * clamp01(o.me); m.orm[k + 3] = 255; };
const nrm = (m: Maps, i: number, dx: number, dy: number) => { const l = Math.hypot(dx, dy, 1), k = i * 4; m.normal[k] = 127.5 + (127.5 * -dx) / l; m.normal[k + 1] = 127.5 + (127.5 * -dy) / l; m.normal[k + 2] = 127.5 + 127.5 / l; m.normal[k + 3] = 255; };

export function paintItem(form: FormId, T = 1024): Maps {
  const sh = shapeOf(form), m = buf(T, T, 1), H = new Float32Array(T * T), o: Px = { r: 0, g: 0, b: 0, h: 0, ro: 0.5, me: 0 }, p: V3 = [0, 0, 0], q: V3 = [0, 0, 0];
  const owner = new Uint8Array(T * T).fill(255), f = PAINT[form];
  sh.patches.forEach((pa, id) => {
    const [u0, v0, u1, v1] = pa.rect;
    for (let y = Math.max(0, Math.floor(v0 * T) - 3); y < Math.min(T, Math.ceil(v1 * T) + 3); y++) for (let x = Math.max(0, Math.floor(u0 * T) - 3); x < Math.min(T, Math.ceil(u1 * T) + 3); x++) {
      const s0 = ((x + 0.5) / T - u0) / (u1 - u0), t0 = ((y + 0.5) / T - v0) / (v1 - v0), i = y * T + x;
      if ((s0 < 0 || s0 > 1 || t0 < 0 || t0 > 1) && owner[i] !== 255) continue;
      const t = clamp01(t0), s = pa.closed ? s0 - Math.floor(s0) : clamp01(s0);
      pa.pos(s, t, p); o.me = 0; o.h = 0; o.ro = 0.5; f(o, p[0], p[1], p[2], pa.id, s, t); put(m, i, o); H[i] = o.h; owner[i] = id;
    }
  });
  // 凹凸の傾きを、曲面上の実際の長さで割って法線にする
  sh.patches.forEach((pa, id) => {
    const [u0, v0, u1, v1] = pa.rect;
    for (let y = Math.floor(v0 * T); y < Math.ceil(v1 * T); y++) {
      const t = clamp01(((y + 0.5) / T - v0) / (v1 - v0)), e = 0.004, tl = Math.min(1 - e, t);
      pa.pos(0.1, tl, p); pa.pos(0.1 + e, tl, q); const lx = Math.max(2e-4, Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) / (e * (u1 - u0) * T));
      pa.pos(0.1, tl + e, q); const ly = Math.max(2e-4, Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) / (e * (v1 - v0) * T));
      for (let x = Math.floor(u0 * T); x < Math.ceil(u1 * T); x++) {
        const i = y * T + x; if (owner[i] !== id) continue;
        const wrap = pa.closed && u1 - u0 === 1, L = y * T + (wrap ? (x + T - 1) % T : Math.max(0, x - 1)), R = y * T + (wrap ? (x + 1) % T : Math.min(T - 1, x + 1)), D = Math.max(0, y - 1) * T + x, U = Math.min(T - 1, y + 1) * T + x;
        const g = (a: number) => (owner[a] === id ? H[a]! : H[i]!);
        nrm(m, i, (g(R) - g(L)) / (2 * lx), (g(U) - g(D)) / (2 * ly));
      }
    }
  });
  return m;
}

/* ---- 店の壁や床。端がつながるように、ノイズを輪にして引く ---- */
/** u, v が 0〜1 で一周するノイズ。k は細かさ（整数）。円環を4次元の代わりに2枚の重ねで近似する */
function loop(u: number, v: number, kx: number, ky: number, seed: number, oct = 4): number {
  let a = 0.5, s = 0, n = 0;
  for (let i = 0; i < oct; i++) {
    const x = u * kx, y = v * ky, X = Math.floor(x), Y = Math.floor(y), fx = x - X, fy = y - Y, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const g = (ix: number, iy: number) => noise(((ix % kx) + kx) % kx, ((iy % ky) + ky) % ky, seed + i * 7);
    s += a * lerp(lerp(g(X, Y), g(X + 1, Y), sx), lerp(g(X, Y + 1), g(X + 1, Y + 1), sx), sy); n += a; a *= 0.5; kx *= 2; ky *= 2;
  }
  return s / n;
}
/** 木目。v の向きに長く伸びる年輪と、細い導管 */
function grain(o: Px, u: number, v: number, seed: number, dark: readonly [number, number, number], pale: readonly [number, number, number], rings: number) {
  const w = loop(u, v, 3, 1, seed, 3) * 0.55 + loop(u, v, 2, 3, seed + 9, 2) * 0.12, r = Math.sin((u + w * 0.35) * rings * TAU) * 0.5 + 0.5, fine = loop(u, v, 128, 4, seed + 21, 3), k = clamp01(r ** 1.6 * 0.62 + fine * 0.34 + 0.24);
  set(o, lerp(pale[0], dark[0], k), lerp(pale[1], dark[1], k), lerp(pale[2], dark[2], k)); o.h = -0.3 * r ** 2 - 0.35 * Math.max(0, fine); o.ro = 0.5 + 0.18 * k;
}
const TILE: Record<TileId, { n: number; bump: number; f: (o: Px, u: number, v: number) => void }> = {
  floor: { n: 1024, bump: 2.2, f: (o, u, v) => { // 拭き込まれて黒光りする板の間
    const c = Math.floor(u * 6), x = u * 6 - c; grain(o, (x * 0.17 + c * 0.37) % 1, v, c * 11 + 2, [0.028, 0.013, 0.007], [0.105, 0.05, 0.025], 5); const tone = 0.78 + 0.44 * Math.abs(noise(c * 3.7 + 0.5, 1.5, 2)); o.r *= tone; o.g *= tone; o.b *= tone;
    const e = Math.min(x, 1 - x); if (e < 0.012) { mix(o, 0.004, 0.002, 0.001, 0.9); o.h -= 2.5; } o.ro = 0.3 + 0.24 * (o.ro - 0.4) + 0.16 * Math.max(0, loop(u, v, 5, 5, 3)); } },
  beam: { n: 512, bump: 3, f: (o, u, v) => { grain(o, u, v, 41, [0.022, 0.012, 0.008], [0.075, 0.042, 0.025], 6); const crack = smooth(0.05, 0, Math.abs(loop(u, v, 9, 1, 77, 2))) * smooth(0.1, 0.4, loop(u, v, 3, 2, 6)); o.h -= 2 * crack; mix(o, 0.006, 0.004, 0.003, crack * 0.8); o.ro = 0.72; } },
  bench: { n: 1024, bump: 1.6, f: (o, u, v) => { grain(o, u, v, 63, [0.085, 0.036, 0.015], [0.23, 0.115, 0.05], 9); const stain = smooth(0.22, 0.5, loop(u, v, 4, 4, 15)); mix(o, 0.04, 0.02, 0.012, stain * 0.5); const scr = smooth(0.03, 0, Math.abs(loop(u, v, 24, 3, 8, 1))) * smooth(0.1, 0.5, loop(u, v, 6, 6, 5)); o.h -= 0.8 * scr; mix(o, 0.3, 0.17, 0.08, scr * 0.35); o.ro = 0.44 + 0.2 * stain; } },
  kiri: { n: 512, bump: 1.3, f: (o, u, v) => { grain(o, u, v, 87, [0.26, 0.16, 0.085], [0.46, 0.32, 0.19], 8); o.ro = 0.66; } },
  tatami: { n: 1024, bump: 3.4, f: (o, u, v) => { // 藺草の目。経糸の間で膨らむ
    const col = 64, row = 128, a = u * col, j = Math.floor(a), x = a - j, b = v * row + (j & 1 ? 0.5 : 0), y = b - Math.floor(b), id = noise(Math.floor(b) * 1.37, j * 0.91, 2); set(o, 0.34, 0.31, 0.14); mix(o, 0.47, 0.4, 0.2, 0.5 + 0.7 * id); mix(o, 0.24, 0.26, 0.11, smooth(0.1, 0.5, loop(u, v, 3, 3, 2)) * 0.5);
    o.h = 1.1 * Math.sin(y * Math.PI) * Math.sin(x * Math.PI) ** 0.5; const seam = Math.min(x, 1 - x) < 0.07 ? 1 : 0; mix(o, 0.15, 0.13, 0.06, seam * 0.5 + smooth(0.16, 0, Math.min(y, 1 - y)) * 0.45); o.ro = 0.78; } },
  plaster: { n: 1024, bump: 1.8, f: (o, u, v) => { // 鏝で押さえた漆喰。わずかな波と、藁すさ
    const n = loop(u, v, 4, 4, 5, 5), trowel = loop(u, v, 3, 14, 12, 3); set(o, 0.63, 0.58, 0.49); mix(o, 0.5, 0.43, 0.33, smooth(-0.05, 0.45, n) * 0.5); mix(o, 0.7, 0.66, 0.58, smooth(0, 0.4, trowel) * 0.4); const st = smooth(0.035, 0, Math.abs(loop(u, v, 40, 12, 31, 1))) * smooth(0.35, 0.6, loop(u, v, 20, 20, 9, 1)); mix(o, 0.42, 0.3, 0.15, st * 0.6); o.h = 0.7 * trowel + 0.5 * n + 0.22 * loop(u, v, 180, 180, 4, 1); o.ro = 0.93; } },
  washi: { n: 512, bump: 0.7, f: (o, u, v) => { let fib = 0; for (let i = 0; i < 4; i++) fib = Math.max(fib, smooth(0.035, 0, Math.abs(loop((u + (i & 1) * v) % 1, (v + (i >> 1) * u) % 1, 6 + i * 3, 26 + i * 5, 50 + i * 13, 2)))); const c = loop(u, v, 5, 5, 3, 4); set(o, 0.8, 0.74, 0.62); mix(o, 0.66, 0.57, 0.43, smooth(0, 0.5, c) * 0.35); mix(o, 0.96, 0.92, 0.82, fib * 0.6); o.h = fib; o.ro = 0.95; } },
  earth: { n: 1024, bump: 2.6, f: (o, u, v) => { // 三和土の土間
    const n = loop(u, v, 5, 5, 8, 6), g = loop(u, v, 200, 200, 3, 1); set(o, 0.13, 0.105, 0.08); mix(o, 0.21, 0.175, 0.135, smooth(-0.2, 0.4, n)); const st = smooth(0.62, 0.85, loop(u, v, 90, 90, 17, 1)); mix(o, 0.3, 0.27, 0.23, st * 0.7); o.h = 1.1 * n + 0.45 * g + 0.9 * st; o.ro = 0.9; } },
  felt: { n: 512, bump: 1.2, f: (o, u, v) => { const n = loop(u, v, 90, 90, 6, 3), c = loop(u, v, 4, 4, 2, 3); set(o, 0.3, 0.02, 0.018); mix(o, 0.36, 0.034, 0.028, smooth(0, 0.6, n)); mix(o, 0.22, 0.014, 0.013, smooth(0, 0.7, c) * 0.25); o.h = n; o.ro = 0.98; } },
  silk: { n: 512, bump: 1.4, f: (o, u, v) => { const wx = Math.sin(u * 256 * Math.PI), wy = Math.sin(v * 256 * Math.PI), n = loop(u, v, 5, 5, 4, 3); set(o, 0.06, 0.09, 0.17); mix(o, 0.1, 0.14, 0.24, 0.5 + 0.35 * wx * wy); mix(o, 0.035, 0.05, 0.1, smooth(0, 0.5, n) * 0.4); o.h = 0.55 * wx * wy; o.ro = 0.86; } },
  // 近づいたときだけ見える細部。R=粒 G=貫入 B=繊維・粉の瞬き
  detail: { n: 512, bump: 1.5, f: (o, u, v) => { const g = loop(u, v, 110, 110, 5, 2), G = 12, x = u * G, y = v * G; let f1 = 9, f2 = 9; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const X = Math.floor(x) + i, Y = Math.floor(y) + j, hx = noise(((X % G) + G) % G + 0.5, ((Y % G) + G) % G + 0.5, 3) * 0.5 + 0.5, hy = noise(((X % G) + G) % G + 0.5, ((Y % G) + G) % G + 0.5, 90) * 0.5 + 0.5, d = Math.hypot(X + hx - x, Y + hy - y); if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d; }
    set(o, clamp01(0.5 + g) ** 2.2, smooth(0.07, 0.015, f2 - f1) ** 2.2, clamp01(0.5 + loop(u, v, 256, 256, 60, 1)) ** 2.2); o.h = g; o.ro = 0.5; } },
};
export function paintTile(id: TileId): Maps {
  const { n, bump, f } = TILE[id], m = buf(n, n, 1), H = new Float32Array(n * n), o: Px = { r: 0, g: 0, b: 0, h: 0, ro: 0.5, me: 0 };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { o.h = 0; o.me = 0; o.ro = 0.5; f(o, (x + 0.5) / n, (y + 0.5) / n); put(m, y * n + x, o); H[y * n + x] = o.h; }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) nrm(m, y * n + x, ((H[y * n + ((x + 1) % n)]! - H[y * n + ((x + n - 1) % n)]!) * bump) / 4, ((H[((y + 1) % n) * n + x]! - H[((y + n - 1) % n) * n + x]!) * bump) / 4);
  return m;
}
