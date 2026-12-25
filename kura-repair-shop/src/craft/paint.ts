/**
 * 質感の絵の具。色・凹凸・粗さ・金属らしさを計算で作る。
 * 器は曲面上の3次元の位置から色を決めるので、釉薬に継ぎ目が出ない。床や壁は、端が繋がる絵を作る。
 */
import type { FormId } from '../engine';
import { cell, clamp01, fbm, lerp, noise, smooth } from './noise';
import { bizenArt, bronzeArt, fujiArt, imariArt, shinoArt, umeArt, vineArt } from './motif';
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
/** 大きさの揃わない小さな穴。釉の泡が弾けた跡 */
const pores = (x: number, y: number, z: number, few: number) => { const p = cell(x, y, z), big = p.id / 255; return big < few ? 0 : smooth(1, 0.55, p.f1 / (0.05 + 0.2 * ((big - few) / (1 - few)) ** 2)); };
const PAINT: Record<FormId, Brush> = {
  // 黒楽：下に艶のない釉、上から厚い釉が幕のように垂れる
  raku: (o, x, y, z, side, s, t) => {
    const n = fbm(x * 2.2, y * 2.2, z * 2.2, 4), m = fbm(x * 7 + 4, y * 7, z * 7, 3), out = side === 'outer', fine = noise(x * 38, y * 38, z * 38);
    set(o, 0.02, 0.017, 0.016); mix(o, 0.085, 0.034, 0.018, smooth(0.0, 0.5, n) * 0.8); mix(o, 0.1, 0.09, 0.078, smooth(0.2, 0.6, m) * 0.3); o.ro = 0.5 + 0.22 * m; o.h = 0.016 * n + 0.006 * m + 0.0014 * fine;
    if (out) { // 幕釉と、箆で削いだ面
      const edge = 0.66 + 0.13 * noise(x * 2.1, 3, z * 2.1) - 0.09 * smooth(0.25, 0.8, noise(x * 5.5, 8, z * 5.5)), d = t - edge, veil = smooth(-0.004, 0.012, d); mix(o, 0.011, 0.0095, 0.0105, veil * 0.86); o.ro = lerp(o.ro, 0.2 + 0.1 * m, veil); o.h += 0.009 * veil + 0.007 * smooth(0.03, 0, Math.abs(d - 0.012));
      const cut = y * 3.4 + 2.2 * noise(x * 1.7, 1, z * 1.7) + s * 9, c = cut - Math.floor(cut); o.h += (1 - veil) * 0.016 * smooth(0, 0.85, c) * smooth(1, 0.9, c);
      // 窯から挟み出した鋏の跡
      for (const q of [0, 0.03]) { const u = (s - 0.4 - q) / 0.0085, v = (t - 0.62) / 0.055, r = Math.hypot(u, v); if (r < 1.5) { const k = smooth(1.05, 0.7, r); o.h -= 0.014 * k; mix(o, 0.13, 0.075, 0.05, k * 0.6); o.ro = lerp(o.ro, 0.85, k); o.h += 0.004 * smooth(0.3, 0, Math.abs(r - 1.12)); } }
    } else { const pool = smooth(0.24, 0.1, t + 0.02 * n), swirl = Math.sin((t * 34 - s) * TAU); o.h += 0.003 * swirl * smooth(0.42, 0.3, t); mix(o, 0.028, 0.026, 0.016, pool * 0.7); o.ro = lerp(o.ro, 0.16, pool); }
    const pit = pores(x * 17, y * 17, z * 17, 0.35); o.h -= 0.011 * pit; o.ro = clamp01(o.ro + 0.3 * pit); mix(o, 0.1, 0.045, 0.026, pit * 0.5); mix(o, 0.15, 0.062, 0.03, smooth(0.965, 1, t + 0.02 * m) * 0.7);
    if (out) { const e = t + 0.03 * n; o.h += 0.008 * smooth(0.025, 0, Math.abs(e - 0.365)); clay(o, x, y, z, smooth(0.37, 0.345, e), 0.23, 0.13, 0.08); if (e < 0.37) { o.h += 0.004 * Math.sin((t * 60 - s) * TAU); for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.5; mix(o, 0.5, 0.42, 0.33, smooth(0.03, 0.02, Math.hypot(x - 0.25 * Math.cos(a), z - 0.25 * Math.sin(a))) * smooth(0.03, 0.01, y) * 0.7); } } }
  },
  // 志野：白い長石釉の下に、鉄絵が透ける
  shino: (o, x, y, z, side, s, t) => {
    const n = fbm(x * 2, y * 2, z * 2, 4), thick = fbm(x * 3.4 + 2, y * 3.4, z * 3.4, 3), fire = smooth(0.12, 0.5, fbm(x * 1.6 + 7, y * 2.4, z * 1.6, 3) + 0.25 * smooth(0.86, 1, t) - 0.25 * thick);
    set(o, 0.74, 0.7, 0.63); mix(o, 0.62, 0.27, 0.11, fire * 0.7); mix(o, 0.87, 0.85, 0.81, smooth(0.0, 0.45, thick) * 0.75);
    if (side === 'outer') { const k = shinoArt().at(s * 3.9, t * 1.33), v = smooth(0.35, -0.2, thick); mix(o, 0.105, 0.05, 0.03, k * (0.62 + 0.3 * v)); mix(o, 0.45, 0.19, 0.09, k * (1 - v) * 0.3); }
    // 柚子肌。穴の縁は緋色に焦げる
    const p = cell(x * 23, y * 23, z * 23), big = p.id / 255, rr = 0.05 + 0.13 * big ** 3, hole = big > 0.3 ? smooth(1, 0.55, p.f1 / rr) : 0, halo = big > 0.3 ? smooth(2.3, 1, p.f1 / rr) : 0; mix(o, 0.66, 0.3, 0.13, halo * 0.42); mix(o, 0.24, 0.1, 0.05, hole * 0.85);
    o.ro = 0.26 + 0.3 * hole + 0.1 * n; o.h = 0.012 * n + 0.012 * thick - 0.013 * hole + 0.003 * halo + 0.003 * noise(x * 25, y * 25, z * 25);
    if (side === 'outer') { // 裾は釉が縮れて梅花皮になり、土が覗く
      const e = t + 0.03 * n, crawl = smooth(0.43, 0.36, e); if (crawl > 0) { const c = cell(x * 15, y * 15, z * 15), gap = smooth(0.2, 0.03, c.f2 - c.f1) * crawl; clay(o, x, y, z, gap * 0.9, 0.5, 0.24, 0.12); o.h += 0.012 * crawl * smooth(0.0, 0.4, c.f2 - c.f1); }
      clay(o, x, y, z, smooth(0.345, 0.325, e), 0.52, 0.34, 0.2); if (e < 0.34) o.h += 0.004 * Math.sin((t * 52 - s) * TAU);
    }
  },
  // 青磁：蓮弁を彫り、溜まった釉ほど青い。二重の貫入
  seiji: (o, x, y, z, side, s, t) => {
    const n = fbm(x * 1.5, y * 1.5, z * 1.5, 3), out = side === 'outer'; let deep = 0, thin = smooth(0.972, 0.995, t); set(o, 0.3, 0.47, 0.4); mix(o, 0.42, 0.57, 0.49, smooth(-0.2, 0.4, n) * 0.5); o.h = 0.004 * n;
    if (out) {
      for (const [u0, a, b, w] of [[0, 0.17, 0.4, 1], [0.5, 0.17, 0.445, 0.99]] as const) { // 二段に重なる花弁
        const u = s * 13 + u0, f = (u - Math.floor(u) - 0.5) * 2, v = (t - a) / (b - a); if (v < -0.05 || v > 1.05) continue; const half = v < 0.55 ? w : w * Math.sqrt(Math.max(0, 1 - ((v - 0.55) / 0.45) ** 2)), d = half - Math.abs(f); if (u0 && Math.abs((u + 0.5) % 1 - 0.5) * 2 < 0.02) continue;
        if (!u0) { if (d > 0) { o.h += 0.02 * smooth(0, 0.6, d) + 0.007 * smooth(0.08, 0, Math.abs(f)); thin = Math.max(thin, 0.55 * smooth(0.1, 0, Math.abs(f)) * smooth(0, 0.1, v)); } deep = Math.max(deep, smooth(0.16, 0, Math.abs(d)) * smooth(-0.05, 0.05, v)); }
        else { const lower = (t - 0.17) / 0.23, g = Math.abs((s * 13 - Math.floor(s * 13) - 0.5) * 2), hide = lower < 1 && g < (lower < 0.55 ? 1 : Math.sqrt(Math.max(0, 1 - ((lower - 0.55) / 0.45) ** 2))); if (!hide) { if (d > 0) o.h += 0.012 * smooth(0, 0.5, d); deep = Math.max(deep, smooth(0.14, 0, Math.abs(d)) * 0.8); } }
      }
      for (const c of [0.7, 0.714, 0.9]) { const k = smooth(0.006, 0.001, Math.abs(t - c)); o.h -= 0.01 * k; deep = Math.max(deep, k * 0.8); }
    }
    mix(o, 0.13, 0.3, 0.26, deep * 0.62); mix(o, 0.5, 0.53, 0.42, thin * 0.6); if (t > 0.985) mix(o, 0.3, 0.2, 0.13, smooth(0.985, 1, t) * 0.7);
    const w = 0.4 * noise(x * 7, y * 7, z * 7), c = cell(x * 5.2 + w, y * 5.2, z * 5.2 + 0.3), e = c.f2 - c.f1; mix(o, 0.13, 0.095, 0.055, smooth(0.028, 0.006, e) * 0.68); o.h -= 0.0015 * smooth(0.03, 0, e);
    const c2 = cell(x * 13, y * 13 + w, z * 13), e2 = c2.f2 - c2.f1; mix(o, 0.4, 0.3, 0.14, smooth(0.04, 0.008, e2) * 0.34); mix(o, 0.56, 0.68, 0.6, smooth(0.35, 0.8, noise(x * 52, y * 52, z * 52)) * 0.2); // 釉の中の気泡
    o.ro = 0.1 + 0.05 * n; if (out) { const f = smooth(0.107, 0.093, t) * smooth(0.055, 0.065, t); clay(o, x, y, z, f, 0.27, 0.1, 0.05); mix(o, 0.42, 0.2, 0.1, smooth(0.012, 0, Math.abs(t - 0.113)) * 0.5); }
  },
  // 伊万里：輪郭の線と、濃淡のだみ。呉須は溜まると黒い
  imari: (o, x, y, z, side, s, t) => {
    const n = fbm(x * 2, y * 2, z * 2, 3); set(o, 0.76, 0.8, 0.8); mix(o, 0.67, 0.75, 0.77, smooth(0, 0.5, n) * 0.6); o.ro = 0.09; o.h = 0.002 * n + 0.0012 * noise(x * 16, y * 16, z * 16);
    const v = 0.82 + 0.5 * fbm(x * 9 + 3, z * 9, 1, 3), wash = (k: number) => mix(o, 0.09, 0.17, 0.46, clamp01(k * v)), blue = (k: number) => { const c = clamp01(k * v); mix(o, 0.028, 0.065, 0.27, clamp01(k * 1.4) * 0.55); mix(o, 0.012, 0.03, 0.13, c * c * 0.75); }, line = (d: number, w: number) => smooth(w, w * 0.45, Math.abs(d)), r = Math.hypot(x, z);
    if (side === 'inner') {
      blue(line(t - 0.735, 0.005)); blue(line(t - 0.716, 0.003) * 0.9); blue(line(t - 0.965, 0.0035));
      if (t > 0.742 && t < 0.96) { // 縁は青海波。一枚おきに濃みを差す
        const u = s * 46, row = (t - 0.742) / 0.073; let k = 0, w = 0; for (let j = Math.floor(row) - 1; j <= Math.floor(row); j++) { const off = j & 1 ? 0.5 : 0, cx = Math.round(u - off) + off, d = Math.hypot(u - cx, row - j); if (d < 1) { k = Math.max(line(d - 0.93, 0.1), line(d - 0.66, 0.075) * 0.9, line(d - 0.42, 0.07) * 0.8); w = smooth(0.32, 0.1, d) + 0.42 * smooth(0.42, 0.95, d) * (((Math.round(cx * 2) + j * 3) % 4 + 4) % 4 === 0 ? 1.5 : 0.35); } } wash(w); blue(k * 0.9);
      }
      if (r < 0.655) { const a = imariArt(), f = smooth(0.655, 0.64, r); wash(a.wash.at(x + 1, z + 1) * f); blue(a.line.at(x + 1, z + 1) * f); }
      mix(o, 0.24, 0.115, 0.05, smooth(0.978, 0.99, t) * 0.8); // 口紅
      const p = cell(x * 7, 1, z * 7); if (p.id > 236) mix(o, 0.2, 0.11, 0.05, smooth(0.05, 0.02, p.f1) * 0.8); // 鉄の降りもの
    } else {
      blue(line(t - 0.55, 0.005)); blue(line(t - 0.566, 0.0025)); blue(line(t - 0.36, 0.004)); blue(line(t - 0.963, 0.004)); if (t > 0.58) { const k = vineArt().at(s * 5, t * 1.1); blue(k * 0.95); wash(k * 0.5); }
      if (Math.abs(t - 0.445) < 0.013) clay(o, x, y, z, smooth(0.013, 0.009, Math.abs(t - 0.445)), 0.6, 0.45, 0.31); if (t < 0.43) o.h += 0.0025 * Math.sin((t * 26 - s) * TAU);
    }
  },
  // 備前：釉を掛けない肌に、灰と藁と炎が描く
  bizen: (o, x, y, z, side, s, t) => {
    const n = fbm(x * 2.2, y * 1.5, z * 2.2, 5), out = side === 'outer', X = s * 2.6, Y = t * 2; set(o, 0.2, 0.082, 0.043); mix(o, 0.34, 0.142, 0.066, smooth(-0.1, 0.45, n)); mix(o, 0.13, 0.05, 0.035, smooth(0.1, 0.5, fbm(x * 5 + 3, y * 9, z * 5, 3)) * 0.5);
    const buried = smooth(0.55, 0.1, y + 0.4 * n); mix(o, 0.045, 0.05, 0.062, buried * 0.85); mix(o, 0.15, 0.16, 0.17, smooth(0.16, 0.03, Math.abs(y + 0.4 * n - 0.34)) * 0.55); // 桟切り
    const sp = noise(x * 45, y * 45, z * 45), sp2 = noise(x * 21 + 9, y * 21, z * 21), ash = clamp01(smooth(0.95, 1.3, y + 0.35 * n) + 0.4 * smooth(0.3, 0.6, fbm(x * 3 + 5, y * 2, z * 3, 3)) * smooth(0.5, 1, y));
    o.ro = 0.78; o.h = 0.012 * n + 0.004 * noise(x * 40, y * 40, z * 40) + 0.0022 * sp2; const th = y * 11 + s + 0.12 * noise(x * 3, y * 3, z * 3), f = th - Math.floor(th); o.h += (out && t > 0.15 ? 0.0075 : 0.004) * Math.sin(f * TAU) * (0.45 + 0.75 * smooth(-0.4, 0.5, noise(x * 1.2, y * 5, z * 1.2))) + 0.0016 * noise(x * 3, y * 90, z * 3);
    if (out) {
      const a = bizenArt(), st = a.straw.at(X, Y) * (1 - buried * 0.7) * (1 - ash); mix(o, 0.52, 0.125, 0.04, st * 0.72); o.ro -= 0.1 * st; o.h += 0.0012 * st;
      const bu = a.burst.at(X, Y), so = a.stone.at(X, Y); mix(o, 0.045, 0.02, 0.014, bu * 0.85); o.h -= 0.008 * bu; mix(o, 0.68, 0.6, 0.48, so * 0.85); o.h += 0.014 * so;
      const g = clamp01(ash * (0.55 + 0.9 * sp + 0.5 * sp2)); mix(o, 0.5, 0.39, 0.18, g); mix(o, 0.66, 0.58, 0.34, smooth(0.35, 0.7, sp) * ash * 0.6); o.ro -= 0.32 * g; o.h += 0.007 * ash * Math.max(0, sp);
      const dr = a.drip.at(X, Y); if (dr > 0) { mix(o, 0.36, 0.25, 0.095, dr * 0.6); mix(o, 0.13, 0.12, 0.045, smooth(0.6, 1, dr) * smooth(-0.1, 0.4, n + 0.3 * sp2) * 0.5); o.ro = lerp(o.ro, 0.24, dr); o.h += 0.008 * smooth(0, 1, dr); }
    } else { mix(o, 0.5, 0.4, 0.2, clamp01(ash * (0.5 + 0.8 * sp))); o.ro -= 0.3 * ash; }
    if (out && t < 0.16) { o.h += 0.003 * noise(x * 14, 2, z * 90); mix(o, 0.3, 0.13, 0.07, 0.4); } // 底は板起こし
  },
  // 真塗の棗：黒の深さは、刷毛の筋と透けでわずかに揺れる
  natsume: (o, x, y, z, _side, s) => {
    const n = fbm(x * 3, y * 3, z * 3, 3), a = Math.atan2(z, x), top = smooth(0.74, 0.8, y), hake = noise(a * 1.4 + 7, y * 46, 2) * (1 - top) + noise(x * 2, z * 46, 5) * top; set(o, 0.0085, 0.0075, 0.0078); mix(o, 0.04, 0.017, 0.009, smooth(-0.1, 0.6, n) * 0.35); o.ro = 0.17 + 0.05 * Math.abs(hake); o.h = 0.0011 * hake + 0.0009 * n;
    const rim = Math.max(smooth(0.02, 0, Math.abs(y - 0.6)), smooth(0.02, 0, Math.abs(y - 0.57)), smooth(0.035, 0.0, y)); mix(o, 0.11, 0.038, 0.016, rim * 0.5); // 角は漆が薄く、飴色に透ける
    const nib = cell(x * 9, y * 9, z * 9); if (nib.id > 226) o.h += 0.0016 * smooth(0.07, 0.02, nib.f1); // 節
    const e = Math.abs(y - 0.585); o.h -= 0.024 * smooth(0.009, 0.0025, e); if (e < 0.006) set(o, 0.002, 0.002, 0.002); o.h += 0.004 * (smooth(0.008, 0, Math.abs(y - 0.6)) + smooth(0.008, 0, Math.abs(y - 0.57))); void s;
  },
  // 金輪寺：桑の柾目と板目が、溜塗の下に透ける
  kinrinji: (o, x, y, z, _side, _s, t) => {
    const w = 0.09 * fbm(x * 1.3, y * 0.5, z * 1.3, 3), ringR = Math.hypot(x + 0.62 + w, z - 0.16 + w * 0.6 + 0.05 * y) * 17, f = ringR - Math.floor(ringR), late = smooth(0.35, 0.92, f) * smooth(1, 0.95, f), pore = smooth(0.2, 0.55, noise(x * 72, y * 5, z * 72)) * smooth(0.55, 0.1, f), ray = smooth(0.42, 0.7, noise(x * 26, y * 11, z * 26)), n = fbm(x * 2, y * 2, z * 2, 3);
    set(o, 0.19, 0.062, 0.022); mix(o, 0.066, 0.017, 0.008, late * 0.85); mix(o, 0.028, 0.009, 0.005, pore * 0.8); mix(o, 0.27, 0.1, 0.035, ray * 0.28); mix(o, 0.045, 0.011, 0.006, smooth(-0.1, 0.55, n) * 0.5 + 0.12); o.ro = 0.2 + 0.1 * pore; o.h = -0.0012 * late - 0.0022 * pore;
    if (y > 0.86 && t > 0.8) o.h += 0.0014 * Math.sin(Math.hypot(x, z) * 190); for (const c of [0.03, 0.735, 0.79]) { const k = smooth(0.0055, 0.0015, Math.abs(y - c)); o.h -= 0.006 * k; mix(o, 0.022, 0.008, 0.005, k * 0.8); } // 挽いた筋
    const e = Math.abs(y - 0.692); o.h -= 0.024 * smooth(0.009, 0.0025, e); if (e < 0.006) set(o, 0.004, 0.002, 0.002);
  },
  // 根来：朱の上塗りが擦れて、下の黒が現れる。使った手の跡
  wan: (o, x, y, z, side, s, t) => {
    const n = fbm(x * 3.2, y * 3.2, z * 3.2, 4), a = s * TAU, hake = noise(Math.cos(a) * 3, y * 52, Math.sin(a) * 3), scr = noise(x * 19, y * 60, z * 19); set(o, 0.34, 0.03, 0.015); mix(o, 0.23, 0.015, 0.009, smooth(0, 0.5, n) * 0.55); mix(o, 0.42, 0.055, 0.024, smooth(0.1, 0.6, hake) * 0.3); o.h = 0.0012 * hake; o.ro = 0.24 + 0.06 * Math.abs(hake);
    const out = side === 'outer', touch = 0.44 * smooth(0.93, 1, t) + (out ? 0.42 * smooth(0.03, 0, Math.abs(t - 0.235)) + 0.18 * smooth(0.12, 0, Math.abs(t - 0.62)) * (0.5 + 0.5 * Math.sin(a * 2 + 1)) : 0.34 * smooth(0.22, 0.05, t)), k = n + touch - 0.14 + 0.17 * scr + 0.1 * noise(x * 34, y * 34, z * 34);
    const thin = smooth(0.0, 0.2, k), bare = smooth(0.15, 0.24, k), wood = smooth(0.46, 0.6, k + (t > 0.97 ? 0.1 : 0)); mix(o, 0.15, 0.012, 0.008, thin * 0.65); mix(o, 0.012, 0.009, 0.008, bare * 0.96); mix(o, 0.13, 0.066, 0.03, wood * 0.75); o.h -= 0.0032 * bare + 0.002 * wood; o.ro += 0.2 * wood;
    const c = cell(x * 5 + 0.5 * n, y * 15, z * 5), e = c.f2 - c.f1; mix(o, 0.05, 0.008, 0.006, smooth(0.035, 0.006, e) * smooth(-0.15, 0.25, n) * 0.6 * (1 - bare)); o.h -= 0.002 * smooth(0.04, 0, e) * smooth(-0.15, 0.25, n); // 断文
  },
  // 霰の鉄瓶：一粒ずつ手で突いた霰と、砂の鋳肌
  tetsubin: (o, x, y, z, side, s, t) => {
    const n = fbm(x * 4, y * 4, z * 4, 4), f = noise(x * 42, y * 42, z * 42), g = noise(x * 90, y * 90, z * 90); set(o, 0.042, 0.037, 0.035); mix(o, 0.085, 0.056, 0.04, smooth(-0.1, 0.5, n)); mix(o, 0.02, 0.019, 0.021, smooth(0.0, 0.5, -n) * 0.6); o.ro = 0.6 + 0.12 * n; o.me = 0.55; o.h = 0.005 * n + 0.0026 * f + 0.0014 * g;
    if (side === 'outer') {
      if (t > 0.325 && t < 0.765) { // 上へ行くほど粒が小さい
        const rows = 16, v = ((t - 0.325) / 0.44) * rows, j = Math.floor(v), off = noise(j * 1.7, 3, 1) * 0.12, u = s * 80 + (j & 1 ? 0.5 : 0) + off, i = Math.floor(u), jx = 0.09 * noise(i * 1.3, j * 2.1, 4), jy = 0.08 * noise(i * 2.3, j * 1.1, 9), d = Math.hypot((u - i - 0.5 + jx) * 1.05, v - j - 0.5 + jy), size = 0.4 - 0.05 * (j / rows) + 0.03 * noise(i * 3.1, j * 1.9, 2), k = smooth(size, size * 0.12, d); o.h += 0.036 * k; mix(o, 0.17, 0.145, 0.125, smooth(0.7, 1, k) * 0.5); mix(o, 0.014, 0.013, 0.014, (1 - k) * 0.45); o.ro -= 0.16 * k;
      }
      for (const [c, w, h] of [[0.3, 0.011, 0.02], [0.785, 0.007, 0.016], [0.81, 0.005, 0.01], [0.875, 0.013, 0.024]] as const) { const k = smooth(w, w * 0.35, Math.abs(t - c)); o.h += h * k; mix(o, 0.12, 0.1, 0.088, k * 0.35); } // 羽落ちと口の段
      if (t < 0.29) { o.h += 0.006 * noise(x * 20, y * 20, z * 20); mix(o, 0.11, 0.05, 0.03, smooth(0.1, 0.5, n) * 0.4); } // 火に当たる底は荒れる
    } else if (side === 'lid') { // 蓋：梅の花を薄く鋳出す。摘みは蕾
      const r = Math.hypot(x, z), a = Math.atan2(z, x), petal = 0.185 + 0.035 * Math.abs(Math.cos(a * 2.5)), k = smooth(0.012, 0.003, Math.abs(r - petal)); if (r > 0.09) { o.h += 0.014 * k + 0.006 * smooth(petal, petal - 0.05, r); mix(o, 0.14, 0.115, 0.1, k * 0.4); if (r < 0.165) o.h += 0.009 * smooth(0.12, 0.03, Math.abs((((a / TAU) * 15) % 1 + 1) % 1 - 0.5)); } else o.h += 0.012 * Math.abs(Math.cos(a * 2.5)) * smooth(0.93, 0.97, y); o.h += 0.012 * smooth(0.008, 0.002, Math.abs(r - 0.262));
    } else if (side === 'spout') { for (const [c, w] of [[0.94, 0.05], [0.13, 0.03], [0.2, 0.02]] as const) { const k = smooth(w, w * 0.4, Math.abs(t - c)); o.h += 0.012 * k; mix(o, 0.13, 0.11, 0.095, k * 0.35); } }
    else { // 弦：虫喰いの穴と、叩いた槌目
      const c = cell(x * 12, y * 12, z * 12), big = c.id / 255, hole = big > 0.55 ? smooth(1, 0.6, c.f1 / (0.1 + 0.26 * (big - 0.55) * 2)) : 0; o.h -= 0.02 * hole; mix(o, 0.008, 0.007, 0.007, hole * 0.9); const m = cell(x * 7 + 3, y * 7, z * 14); o.h += 0.008 * m.f1; mix(o, 0.13, 0.105, 0.09, smooth(0.35, 0.7, m.f1) * 0.35); o.ro -= 0.12;
    }
  },
  // 古銅：帯の饕餮と雷文、首の蕉葉。高い所は手で擦れて光る
  kodo: (o, x, y, z, side, s, t) => {
    const n = fbm(x * 2.6, y * 2.6, z * 2.6, 5), f = noise(x * 45, y * 45, z * 45); set(o, 0.1, 0.052, 0.024); mix(o, 0.2, 0.11, 0.046, smooth(0, 0.6, n)); o.ro = 0.46 + 0.15 * n; o.me = 0.78; o.h = 0.005 * n + 0.0025 * f; const wear = (k: number) => { mix(o, 0.36, 0.215, 0.09, k * 0.55); o.ro -= 0.12 * k; }, sink = (k: number) => { mix(o, 0.028, 0.045, 0.034, k * 0.7); o.me *= 1 - 0.5 * k; o.ro += 0.15 * k; };
    if (side === 'ear') { const u = t * 9 - Math.floor(t * 9), k = smooth(0.12, 0.05, Math.abs(u - 0.5)); o.h -= 0.006 * k; sink(k * 0.8); const e = smooth(0.35, 0, Math.min(t, 1 - t) * 6); o.h += 0.006 * e; return; }
    if (side !== 'outer') return;
    for (const c of [0.25, 0.262, 0.347, 0.36, 0.56, 0.573, 0.6, 0.83, 0.845]) { const k = smooth(0.0065, 0.0035, Math.abs(t - c)); o.h += 0.016 * k; wear(k * 0.6); }
    const a = bronzeArt(), X = s * 2.76, Y = t * 2.29, face = a.face.at(X, Y), fret = a.fret.at(X, Y) * (1 - smooth(0, 0.4, face)), band = (t > 0.372 && t < 0.548) || (t > 0.605 && t < 0.8) || (t > 0.29 && t < 0.34) ? 1 : 0; o.h += 0.022 * face + 0.009 * fret; wear(face * (0.6 + 0.5 * n)); wear(fret * 0.35); sink(band * (1 - Math.max(face, fret)) * 0.9);
  },
  // 色絵：貫入の入った卵色の肌に、藤の房と金の霞
  ninsei: (o, x, y, z, side, s, t) => {
    const n = fbm(x * 2, y * 2, z * 2, 3); set(o, 0.74, 0.66, 0.5); mix(o, 0.64, 0.54, 0.38, smooth(-0.1, 0.5, n) * 0.6); o.ro = 0.14; o.h = 0.002 * n + 0.0009 * Math.sin((y * 13 + s) * TAU);
    const w = 0.3 * noise(x * 9, y * 9, z * 9), c = cell(x * 9 + w, y * 9, z * 9), e = c.f2 - c.f1; mix(o, 0.34, 0.24, 0.14, smooth(0.032, 0.006, e) * 0.42); const c2 = cell(x * 20, y * 20 + w, z * 20), e2 = c2.f2 - c2.f1; mix(o, 0.46, 0.35, 0.22, smooth(0.045, 0.01, e2) * 0.24);
    if (side === 'outer') {
      if (t > 0.35) { // 上絵は釉の上に盛り上がる。色ごとに重ねて、最後に金で括る
        const a = fujiArt(), X = s * 3.75, Y = t * 1.25, lay = (k: number, r: number, g: number, b: number, h: number) => { if (k > 0) { mix(o, r, g, b, k); o.h += h * k; o.ro = lerp(o.ro, 0.1, k); } }; const mi = a.mist.at(X, Y); if (mi > 0) { mix(o, 0.72, 0.46, 0.14, mi); o.me = 0.85 * mi; o.ro = lerp(o.ro, 0.34, mi); }
        const st = a.stem.at(X, Y), lf = a.leaf.at(X, Y), pa = a.pale.at(X, Y), pe = a.petal.at(X, Y), go = a.gold.at(X, Y), tone = 0.8 + 0.4 * noise(x * 11, y * 11, z * 11); lay(clamp01(st * 1.1), 0.1, 0.04, 0.02, 0.003); lay(clamp01(lf * 1.25), 0.03 + 0.05 * (1 - lf), 0.17 * tone, 0.075, 0.005); lay(clamp01(pa * 1.3), 0.4 * tone, 0.24 * tone, 0.6, 0.006); lay(clamp01(pe * 1.25), 0.15, 0.05, 0.33 * tone, 0.008); if (go > 0) { mix(o, 0.74, 0.48, 0.15, go); o.me = Math.max(o.me, 0.8 * go); o.ro = lerp(o.ro, 0.32, go); o.h += 0.003 * go; }
      }
      const f = t + 0.012 * n; mix(o, 0.5, 0.38, 0.24, smooth(0.02, 0, Math.abs(f - 0.362)) * 0.6); clay(o, x, y, z, smooth(0.355, 0.34, f), 0.48, 0.36, 0.24); if (f < 0.35) o.h += 0.0035 * Math.sin((t * 58 - s) * TAU);
    } else o.h += 0.0022 * Math.sin((t * 24 - s) * TAU) * smooth(0.4, 0.2, t);
    if (t > 0.985) { set(o, 0.7, 0.44, 0.13); o.me = 0.8; o.ro = 0.36; } // 口縁の金
  },
  // 銹絵：刷毛目の白化粧に、鉄で梅を一枝
  kenzan: (o, x, y, z, side, s, t) => {
    const n = fbm(x * 2.4, y * 2.4, z * 2.4, 4), bend = 0.05 * Math.sin(x * 2.3 + 1), hake = noise(x * 1.3 + 5, (z + bend) * 38, 1), fine = noise(x * 2.4, (z + bend) * 96, 6); set(o, 0.42, 0.31, 0.2); mix(o, 0.78, 0.72, 0.6, clamp01(0.88 + 0.34 * hake + 0.24 * fine)); mix(o, 0.6, 0.5, 0.36, smooth(0.1, 0.5, n) * 0.35); o.ro = 0.3; o.h = 0.003 * n + 0.0016 * hake + 0.0011 * fine;
    const c = cell(x * 11, y * 11, z * 11), e = c.f2 - c.f1; mix(o, 0.42, 0.31, 0.19, smooth(0.03, 0.006, e) * 0.3); const iron = (k: number) => { const v = clamp01(k * (0.86 + 0.4 * noise(x * 24, z * 24, 4))); mix(o, 0.15, 0.062, 0.026, clamp01(k * 1.5) * 0.6); mix(o, 0.034, 0.017, 0.011, v * v * 0.92); };
    if (side === 'inner') { const a = umeArt(), wh = a.white.at(x + 1, z + 1); mix(o, 0.84, 0.79, 0.68, wh * 0.8); o.h += 0.003 * wh; iron(a.ink.at(x + 1, z + 1)); if (t > 0.945) iron(smooth(0.945, 0.96, t + 0.008 * noise(x * 9, 1, z * 9)) * 0.8); }
    else { const f = Math.abs(t - 0.44); if (f < 0.016) clay(o, x, y, z, smooth(0.016, 0.01, f), 0.34, 0.24, 0.15); if (t > 0.965) iron(0.7); if (t > 0.55 && t < 0.93) { const u = s * 7, i = Math.floor(u), dx = (u - i - 0.5) * 0.78, dy = (t - 0.74 - 0.03 * Math.sin(i * 2.3)) * 1.05, r = Math.hypot(dx, dy * 1.3), a = Math.atan2(dy, dx); if (r < 0.2) iron(smooth(0.011, 0.004, Math.abs(r - 0.026 - 0.022 * (((a / TAU) + 0.5) + Math.floor(Math.max(0, (r - 0.026) / 0.022 - (a / TAU + 0.5) + 0.5))))) * smooth(0.1, 0.085, r) * 0.8); } } // 裏は雲気の渦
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
