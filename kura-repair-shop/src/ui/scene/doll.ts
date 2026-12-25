/**
 * 御所人形ふうの客の、形と絵の部品。頭・髪・体・袖・帯・襟の形はすべて式で作り、顔と布はその場で描く。
 * 角度 a は正面（+z）が 0、本人の左（+x）が正。高さ y は足もとが 0。
 */
import * as THREE from 'three';
import { fbm, noise, smooth } from '../../craft/noise';
import { board, canvasTex } from './textures';

export type P = readonly [number, number];
export const HEAD_R = 2.3, HEAD_Y = 9.05, TALL = 7.4;
const gauss = (d2: number, s: number) => Math.exp(-d2 / (2 * s * s));

/* ---- 形 ---- */
let fine = 1;
/** 遠くにしか立たない人形を、粗い目で組む */
export const coarse = <T,>(k: number, f: () => T): T => { fine = k; try { return f(); } finally { fine = 1; } };
export function grid(nu: number, nv: number, f: (u: number, v: number, o: THREE.Vector3) => void, uv: (u: number, v: number) => P = (u, v) => [u, v]): THREE.BufferGeometry {
  nu = Math.max(3, Math.round(nu * fine)); nv = Math.max(3, Math.round(nv * fine));
  const pos: number[] = [], tex: number[] = [], idx: number[] = [], o = new THREE.Vector3();
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { f(i / nu, j / nv, o); pos.push(o.x, o.y, o.z); tex.push(...uv(i / nu, j / nv)); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; idx.push(a, b, d, a, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(tex, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** 顔の骨と肉。頬がふくらみ、目のまわりが浅く沈み、鼻と唇がつまみ出される */
function flesh(x: number, y: number, z: number, o: THREE.Vector3, old = 0): THREE.Vector3 {
  let r = 1; for (const s of [-1, 1]) { r += 0.075 * gauss((x - s * 0.5) ** 2 + (y + 0.36 + old * 0.1) ** 2 + (z - 0.76) ** 2, 0.27) - 0.028 * gauss((x - s * 0.34) ** 2 + (y + 0.05) ** 2 + (z - 0.93) ** 2, 0.14); }
  r += 0.05 * gauss(x * x + (y + 0.8) ** 2 + (z - 0.58) ** 2, 0.18) + 0.085 * gauss((x / 0.075) ** 2 + ((y + 0.27) / 0.075) ** 2 + ((z - 0.96) / 0.3) ** 2, 1) + 0.03 * gauss((x / 0.05) ** 2 + ((y + 0.14) / 0.14) ** 2 + ((z - 0.98) / 0.3) ** 2, 1) + 0.02 * gauss((x / 0.12) ** 2 + ((y + 0.49) / 0.05) ** 2 + ((z - 0.87) / 0.3) ** 2, 1);
  const jaw = 1 - 0.1 * smooth(-0.35, -1, y);
  return o.set(x * r * jaw * 1.02, y * r * 0.97, z * r * (z < 0 ? 0.96 : 1)).multiplyScalar(HEAD_R);
}
const ball = (a: number, th: number, o: THREE.Vector3, old = 0) => flesh(Math.sin(th) * Math.sin(a), Math.cos(th), Math.sin(th) * Math.cos(a), o, old);
export const headGeo = (old: number, nu = 84, nv = 60) => grid(nu, nv, (u, v, o) => { ball((u - 0.5) * Math.PI * 2, (1 - v) * Math.PI, o, old); });
/** 顔の絵を貼る面。頭の正面だけを覆う */
const FA = 1.9, T0 = 0.95, T1 = 2.55;
export const faceGeo = (old: number, nu = 64, nv = 56) => grid(nu, nv, (u, v, o) => { ball((u - 0.5) * FA, T1 + (T0 - T1) * v, o, old).multiplyScalar(1.004); });

/** 顔の上の一点。眼鏡や髭を置く */
export const onFace = (a: number, th: number, lift = 0, old = 0) => { const o = new THREE.Vector3(), n = new THREE.Vector3(Math.sin(th) * Math.sin(a), Math.cos(th), Math.sin(th) * Math.cos(a)); return ball(a, th, o, old).addScaledVector(n, lift); };

/** 角度ごとの値を、滑らかにつなぐ。左右は対称でなくてよい */
export function around(pts: readonly P[]): (a: number) => number {
  return (a) => { let i = 0; while (i < pts.length - 2 && a > pts[i + 1]![0]) i++; const [a0, v0] = pts[i]!, [a1, v1] = pts[i + 1]!; return v0 + (v1 - v0) * smooth(a0, a1, a); };
}
export const mirror = (pts: readonly P[]): P[] => [...pts.slice().reverse().map(([a, v]): P => [-a, v]).filter(([a]) => a !== 0), ...pts];
/** 生え際 line まで、頭に沿って流れる髪。lift は頭からの厚み */
export const hairGeo = (line: (a: number) => number, lift: (a: number, j: number) => number, from = 0.02, nu = 120, nv = 34) => grid(nu, nv, (u, v, o) => {
  const a = (u - 0.5) * Math.PI * 2, j = 1 - v, th = from + (line(a) - from) * j, n = new THREE.Vector3(Math.sin(th) * Math.sin(a), Math.cos(th), Math.sin(th) * Math.cos(a)); ball(a, th, o).addScaledVector(n, lift(a, j) * HEAD_R);
}, (u, v) => [u * 9, v]);
/** 房。曲がった線に沿って太さの変わる束 */
export function lock(pts: readonly (readonly [number, number, number])[], r: (t: number) => number, flat = 1): THREE.BufferGeometry {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), n = 22, fr = c.computeFrenetFrames(n), p = new THREE.Vector3();
  return grid(11, n, (u, v, o) => { const k = Math.round(v * n), a = u * Math.PI * 2; c.getPointAt(v, p); o.copy(p).addScaledVector(fr.normals[k]!, Math.cos(a) * r(v)).addScaledVector(fr.binormals[k]!, Math.sin(a) * r(v) * flat); });
}

/** 着物の体の輪郭 [高さ, 半径] */
const KIMONO: readonly P[] = [[0, 1.52], [0.5, 1.62], [2.4, 1.78], [3.6, 1.66], [4.4, 1.6], [5.4, 1.68], [6.1, 1.62], [6.6, 1.32], [6.95, 0.9], [7.4, 0.72]];
const radius = around(KIMONO.map(([y, r]): P => [y, r]));
export const surf = (a: number, y: number, lift: number, o = new THREE.Vector3()) => { const r = radius(y) + lift; return o.set(Math.sin(a) * r * 1.12, y, Math.cos(a) * r * 0.86); };
/** 体を包む布。a0〜a1、y0〜y1 の範囲 */
export const wrap = (a0: number, a1: number, y0: number, y1: number, lift: (u: number, v: number) => number, whole = false) => grid(Math.max(8, Math.round((a1 - a0) * 16)), Math.max(6, Math.round((y1 - y0) * 14)), (u, v, o) => { surf(a0 + (a1 - a0) * u, y0 + (y1 - y0) * v, lift(u, v), o); }, (u, v) => (whole ? [u, v] : [(a0 + (a1 - a0) * u) / (Math.PI * 2) + 0.5, (y0 + (y1 - y0) * v) / TALL]));
/** 胸元の三角。上ほど開く */
export const vee = (y0: number, y1: number, half: number, lift: number) => grid(26, 36, (u, v, o) => { surf((u - 0.5) * 2 * half * v ** 0.9, y0 + (y1 - y0) * v, lift, o); });
/** 布の襞。裾ほど深い */
export const drape = (base: number, deep: number, seed = 0) => (u: number, v: number) => base + deep * (1 - v) ** 1.4 * (0.5 + 0.5 * Math.sin(u * 44 + 3 * noise(u * 9 + seed, v * 2, seed)));
/** 体の上を走る帯。襟・紐・襷・鞄の紐 */
export function band(pts: readonly P[], wide: number | ((t: number) => number), lift: number, thick = 0.05): THREE.BufferGeometry {
  const c = new THREE.CatmullRomCurve3(pts.map(([a, y]) => new THREE.Vector3(a, y, 0)), false, 'centripetal'), n = Math.max(24, pts.length * 12), w = typeof wide === 'number' ? () => wide : wide, q = new THREE.Vector3(), q2 = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), nrm = new THREE.Vector3(), side = new THREE.Vector3(), row = [[-1, 0], [-0.94, 0.8], [-0.4, 1], [0.4, 1], [0.94, 0.8], [1, 0]] as const;
  return grid(5, n, (u, v, o) => { const t = Math.min(0.999, Math.max(0.001, v)); c.getPoint(t - 0.001, q); c.getPoint(t + 0.001, q2); surf(q.x, q.y, lift, A); surf(q2.x, q2.y, lift, B); nrm.set(Math.sin(q.x) * 0.86, 0.12 + 0.9 * smooth(6.1, 7, q.y), Math.cos(q.x) * 1.12).normalize(); side.copy(B).sub(A).cross(nrm).normalize(); const [x, h] = row[Math.round(u * 5)]!; o.copy(A).lerp(B, 0.5).addScaledVector(side, -x * w(v) * 0.5).addScaledVector(nrm, h * thick); }, (u, v) => [u, v * n * 0.1]);
}
/** 袖。肩から手首へ。hang は袂の垂れ */
export function sleeveGeo(s: number, wrist: THREE.Vector3, hang: number, fat = 0): { tube: THREE.BufferGeometry; mouth: THREE.BufferGeometry } {
  const c = new THREE.CatmullRomCurve3([new THREE.Vector3(s * 1.18, 6.28, -0.05), new THREE.Vector3(s * 1.95, 5.5, 0.12), new THREE.Vector3(s * 2.18, 4.75, 0.85), new THREE.Vector3(s * (Math.abs(wrist.x) * 0.55 + 1.02), (wrist.y + 4.6) / 2, wrist.z * 0.86), wrist.clone()]), p = new THREE.Vector3(), t = new THREE.Vector3(), lat = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), nn = 40;
  const at = (u: number, v: number, o: THREE.Vector3, k = 1) => { c.getPoint(v, p); c.getTangent(Math.min(0.999, v), t); lat.crossVectors(t, up); if (lat.lengthSq() < 1e-4) lat.set(0, 0, 1); lat.normalize(); const th = u * Math.PI * 2 * s, x = Math.cos(th), y = Math.sin(th), low = 0.5 + (hang - 0.5) * smooth(0.15, 0.95, v), wide = (0.62 - 0.16 * v + fat) * (hang > 0.8 && y < 0 ? 1 - 0.45 * -y * v : 1), fold = 0.03 * Math.sin(v * 26 + x * 3) * (1 - v); o.copy(p).addScaledVector(lat, x * wide * k).addScaledVector(up, (y > 0 ? y * (0.54 - 0.1 * v + fat) : Math.sign(y) * Math.abs(y) ** (hang > 0.8 ? 0.62 : 1) * (low + fat)) * k + fold); };
  return { tube: grid(36, nn, (u, v, o) => at(u, v, o), (u, v) => [u * 2, v * 2]), mouth: grid(36, 3, (u, v, o) => { at(u, 0.985, o, 1 - v * 0.98); }) };
}

/* ---- 絵 ---- */
export type Mood = 'calm' | 'worry' | 'glad' | 'sad' | 'blink';
export interface Face { /** 目の開き */ open: number; /** 目尻の上がり */ tilt: number; iris: string; brow: string; browW: number; browH: number; lip: string; lipW: number; blush: number; old: number; smile: number; /** もとから目を細めている */ slit?: boolean; mole?: P; stubble?: string; freckle?: boolean; smudge?: string; lash: number }
/** 顔。角度と高さを、そのまま絵の位置へ写す */
export function faceTex(f: Face, mood: Mood, px = 1024): THREE.CanvasTexture {
  return canvasTex(board(px, px, (g) => { g.scale(px / 1024, px / 1024);
    const X = 512, EY = 452, INK = '#21130f'; g.lineCap = g.lineJoin = 'round';
    const soft = (x: number, y: number, rx: number, ry: number, c: string, a: number) => { g.save(); g.translate(x, y); g.scale(1, ry / rx); const k = g.createRadialGradient(0, 0, 0, 0, 0, rx); k.addColorStop(0, c); k.addColorStop(1, `${c}00`); g.globalAlpha = a; g.fillStyle = k; g.beginPath(); g.arc(0, 0, rx, 0, 7); g.fill(); g.restore(); };
    const curve = (w: number, a: number, c: string, ...p: number[]) => { g.lineWidth = w; g.globalAlpha = a; g.strokeStyle = c; g.beginPath(); g.moveTo(p[0]!, p[1]!); g.quadraticCurveTo(p[2]!, p[3]!, p[4]!, p[5]!); g.stroke(); g.globalAlpha = 1; };
    /** 入りと抜きのある一筆 */
    const stroke = (w: number, a: number, c: string, p: readonly number[], fat = 0.5) => { g.globalAlpha = a; g.fillStyle = c; const L: P[] = [], R: P[] = []; for (let i = 0; i <= 26; i++) { const t = i / 26, u = 1 - t, x = u * u * p[0]! + 2 * u * t * p[2]! + t * t * p[4]!, y = u * u * p[1]! + 2 * u * t * p[3]! + t * t * p[5]!, dx = u * (p[2]! - p[0]!) + t * (p[4]! - p[2]!), dy = u * (p[3]! - p[1]!) + t * (p[5]! - p[3]!), l = Math.hypot(dx, dy) || 1, h = (w / 2) * Math.max(0.12, Math.sin(Math.PI * t ** (Math.log(0.5) / Math.log(fat)))); L.push([x - (dy / l) * h, y + (dx / l) * h]); R.unshift([x + (dy / l) * h, y - (dx / l) * h]); } g.beginPath(); [...L, ...R].forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.fill(); g.globalAlpha = 1; };
    const glad = mood === 'glad', shut = mood === 'blink' || glad || (f.slit && mood !== 'sad' && mood !== 'worry'), o = f.open * (mood === 'worry' ? 0.86 : mood === 'sad' ? 0.55 : 1), inUp = mood === 'worry' ? 26 : mood === 'sad' ? 20 : 0, up = glad ? 12 : mood === 'worry' ? 4 : 0, down = mood === 'sad' || mood === 'worry' ? 7 : 0;
    // 血の色。頬・鼻先・まぶた・顎
    for (const s of [-1, 1]) { soft(X + s * 326, 632 + f.old * 24, 150, 118, '#e0644c', f.blush * (glad ? 1.35 : 1)); soft(X + s * 194, EY - 34, 92, 44, '#c9785c', 0.2); soft(X + s * 190, EY + 46, 90, 34, '#b98368', 0.13 + f.old * 0.14); }
    soft(X, 590, 46, 40, '#dd7a60', 0.24); soft(X, 850, 120, 60, '#dd8a70', 0.14);
    for (const s of [-1, 1]) {
      const cx = X + s * 194, inn = cx - s * 66, out = cx + s * 68, ty = -f.tilt * 13;
      g.save(); g.translate(cx, EY); g.scale(1.24, 1.24); g.translate(-cx, -EY);
      if (shut) { const k = glad || f.slit ? -1 : 1; stroke(12, 1, INK, [inn, EY + 10, cx, EY + 10 + k * 44, out, EY + 8 + ty * 0.5], 0.6); if (f.lash) for (let i = 0; i < 3; i++) stroke(5, 0.8, INK, [out - s * i * 11, EY + 6 + ty * 0.5 + (k < 0 ? -i * 5 : i * 5), out + s * (4 - i * 9), EY + (k < 0 ? 0 : 12), out + s * (15 - i * 10), EY + (k < 0 ? -9 - i * 5 : 17 + i * 5) + ty * 0.5], 0.3); }
      else {
        const top = EY - 62 * o, low = EY + 44 * o; g.save(); g.beginPath(); g.moveTo(inn, EY + 13); g.quadraticCurveTo(cx - s * 6, top - 20 * o, out, EY - 2 + ty); g.quadraticCurveTo(cx + s * 12, low + 14, inn, EY + 13); g.clip(); g.fillStyle = '#fbf6ee'; g.fillRect(cx - 90, EY - 90, 180, 180);
        const ix = cx - s * 3, iy = EY - 2 + down, R = 37, k = g.createRadialGradient(ix, iy + 10, 4, ix, iy, R); k.addColorStop(0, f.iris); k.addColorStop(0.62, f.iris); k.addColorStop(0.9, '#1b0f0b'); k.addColorStop(1, '#120a08'); g.fillStyle = k; g.beginPath(); g.arc(ix, iy, R, 0, 7); g.fill(); g.fillStyle = '#0b0605'; g.beginPath(); g.arc(ix, iy, 17, 0, 7); g.fill();
        g.globalAlpha = 0.34; g.strokeStyle = '#fff0d8'; g.lineWidth = 1.6; for (let i = 0; i < 22; i++) { const a = 0.35 + (i / 21) * 2.4; g.beginPath(); g.moveTo(ix + Math.cos(a) * 19, iy + Math.sin(a) * 19); g.lineTo(ix + Math.cos(a) * 31, iy + Math.sin(a) * 31); g.stroke(); } g.globalAlpha = 1;
        const sh = g.createLinearGradient(0, top, 0, EY + 10); sh.addColorStop(0, 'rgba(40,20,14,.62)'); sh.addColorStop(1, 'rgba(40,20,14,0)'); g.fillStyle = sh; g.fillRect(cx - 90, EY - 90, 180, 110); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(ix - 12, iy - 15, 8.5, 10, 0.3, 0, 7); g.fill(); g.globalAlpha = 0.7; g.beginPath(); g.arc(ix + 13, iy + 15, 4, 0, 7); g.fill(); g.restore();
        stroke(15, 1, INK, [inn - s * 3, EY + 14, cx - s * 6, top - 20 * o, out + s * 5, EY - 3 + ty], 0.66); curve(2.6, 0.5, '#6d3f30', inn + s * 14, EY + 16, cx + s * 12, low + 14, out - s * 6, EY + 3 + ty); curve(3.4, 0.4, '#8a5140', inn + s * 6, EY - 14, cx - s * 6, top - 44 * o, out + s * 4, EY - 22 + ty); soft(inn, EY + 13, 9, 7, '#c4604a', 0.5);
        if (f.lash) for (let i = 0; i < 4; i++) stroke(5, 0.85, INK, [out - s * i * 12, EY - 4 + ty - i * 7 * o, out + s * (6 - i * 9), EY - 12 + ty - i * 9 * o, out + s * (17 - i * 11) * f.lash, EY - 22 + ty - i * 9 * o], 0.3);
      }
      g.restore();
      // 眉。一本ずつ、毛の流れを置く
      const by = EY - 132 - f.browH - up, bi = cx - s * 68, bo = cx + s * 84; soft(cx + s * 6, by, 88, f.browW * 1.1, f.brow, 0.42);
      for (let i = 0; i < 46; i++) { const t = i / 45, arch = -Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.08)) * (16 + f.tilt * 5), x = bi + (bo - bi) * t, y = by + arch - inUp * (1 - t) ** 1.6 + t * t * (14 - f.tilt * 5 + down), h = f.browW * (0.55 + 0.75 * Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.2))); stroke(3.6, 0.78, f.brow, [x, y + h * 0.5, x + s * 8, y, x + s * (15 + 9 * t), y - h * 0.42 + t * h * 0.7], 0.4); }
      if (f.old > 0.2) { const a = 0.05 + 0.34 * f.old, c = '#7a4530'; for (let i = 0; i < 3; i++) curve(3, a, c, out + s * 20, EY + (i - 1) * 12 + 4, out + s * 40, EY + (i - 1) * 17 + 2, out + s * (56 + i * 3), EY + (i - 1) * 25 + 6); curve(3.4, a, c, inn + s * 14, EY + 46, cx, EY + 66, out - s * 12, EY + 46); for (const [q, z] of [[16, 0.16], [9, 0.26], [3, 0.4]] as const) curve(q, a * z, c, X + s * 74, 612, X + s * 122, 652, X + s * 132, 716); }
      soft(X + s * 40, 612, 20, 13, '#a5543f', 0.34); g.globalAlpha = 0.5; g.fillStyle = '#7d3527'; g.beginPath(); g.ellipse(X + s * 20, 617, 7.5, 3.8, s * 0.35, 0, 7); g.fill(); g.globalAlpha = 1;
      if (f.freckle) for (let i = 0; i < 16; i++) { const q = (i * 0.618) % 1, z = (i * 0.377) % 1; g.globalAlpha = 0.28; g.fillStyle = '#a5633f'; g.beginPath(); g.arc(X + s * (110 + q * 190), 560 + z * 70, 2.6 + (i % 3), 0, 7); g.fill(); } g.globalAlpha = 1;
    }
    if (f.old > 0.2) for (let i = 0; i < 3; i++) curve(3, 0.03 + 0.22 * f.old, '#7a4530', X - 150 + i * 14, 268 - i * 40, X, 250 - i * 42, X + 150 - i * 14, 268 - i * 40);
    if (mood === 'worry' || mood === 'sad') for (const s of [-1, 1]) curve(3.4, 0.24, '#7a4530', X + s * 14, 322, X + s * 20, 340, X + s * 13, 362);
    soft(X - 8, 540, 12, 60, '#ffffff', 0.4); soft(X, 588, 13, 11, '#ffffff', 0.5);
    if (f.stubble) { g.fillStyle = f.stubble; for (let i = 0; i < 2600; i++) { const a = (i * 2.399 + 5 * noise(i * 0.7, 1, 2)) % 6.2832, q = Math.sqrt((Math.sin(i * 127.1) * 43758.5453) % 1 * 0.5 + 0.5), x = X + Math.cos(a) * q * 250, y = 800 + Math.sin(a) * q * 165; if (Math.hypot((x - X) / 84, (y - 728) / 36) < 1 || y < 662) continue; g.globalAlpha = 0.34 * (1 - q * 0.6); g.fillRect(x, y, 2.6, 4.2); } g.globalAlpha = 1; }
    // 口。上唇の山と、下唇のふくらみ
    const my = 724, sm = glad ? 1 : mood === 'worry' ? -0.25 : mood === 'sad' ? -0.7 : f.smile, w = f.lipW * (glad ? 1.62 : 1.34), gap = glad ? 24 : 0, cy = my - sm * 17;
    if (gap) { g.fillStyle = '#5b1a17'; g.beginPath(); g.moveTo(X - w, cy); g.quadraticCurveTo(X, my + 8, X + w, cy); g.quadraticCurveTo(X, my + gap * 2.5, X - w, cy); g.fill(); g.fillStyle = '#fffaf0'; g.beginPath(); g.moveTo(X - w * 0.7, cy + 6); g.quadraticCurveTo(X, my + 9, X + w * 0.7, cy + 6); g.quadraticCurveTo(X, my + 24, X - w * 0.7, cy + 6); g.fill(); }
    g.globalAlpha = 0.95; g.fillStyle = f.lip; g.beginPath(); g.moveTo(X - w, cy); g.quadraticCurveTo(X - w * 0.45, my - 19, X - 9, my - 16); g.quadraticCurveTo(X, my - 10, X + 9, my - 16); g.quadraticCurveTo(X + w * 0.45, my - 19, X + w, cy); g.quadraticCurveTo(X, my + 8, X - w, cy); g.fill();
    g.beginPath(); g.moveTo(X - w * 0.9, cy + 2 + gap * 0.3); g.quadraticCurveTo(X, my + 8 + gap * 1.6, X + w * 0.9, cy + 2 + gap * 0.3); g.quadraticCurveTo(X, my + 38 + gap * 1.7, X - w * 0.9, cy + 2 + gap * 0.3); g.fill(); g.globalAlpha = 1;
    if (!gap) curve(3.6, 0.75, '#5c1d18', X - w, cy, X, my + 9, X + w, cy); soft(X, my + 17 + gap * 1.5, 19, 7, '#ffffff', 0.4); for (const s of [-1, 1]) soft(X + s * (w + 4), cy, 11, 9, '#9c4a38', 0.45); soft(X, my + 58 + gap, 46, 12, '#a8604a', 0.2);
    if (f.mole) { g.fillStyle = '#3a211a'; g.beginPath(); g.arc(X + f.mole[0], my + f.mole[1], 5.5, 0, 7); g.fill(); }
    if (f.smudge) { g.fillStyle = f.smudge; g.globalAlpha = 0.85; g.beginPath(); g.ellipse(X + 304, 596, 38, 11, -0.5, 0, 7); g.ellipse(X + 322, 622, 24, 7, -0.4, 0, 7); g.fill(); g.globalAlpha = 1; }
  }));
}
/** 毛筋。縦に流れる細い明暗 */
let strands: THREE.CanvasTexture | null = null;
export const strandTex = () => strands ??= canvasTex(board(512, 256, (g) => { g.fillStyle = '#a8a8a8'; g.fillRect(0, 0, 512, 256); for (let i = 0; i < 900; i++) { const x = (i * 197.3) % 512, v = Math.round(90 + 165 * ((i * 0.618) % 1)); g.globalAlpha = 0.35; g.strokeStyle = `rgb(${v},${v},${v})`; g.lineWidth = 0.8 + (i % 4) * 0.6; g.beginPath(); g.moveTo(x, -5); g.bezierCurveTo(x + 5, 80, x - 6, 170, x + 2, 262); g.stroke(); } }), true, THREE.RepeatWrapping);

export type Weave = 'yagasuri' | 'plain' | 'stripe' | 'houmongi' | 'tweed' | 'smock' | 'komon' | 'shantung' | 'brocade' | 'kesa' | 'tsumugi';
/** 布を織る。sheet は体に巻く一枚もの（正面が中央）、そうでなければ繰り返しの柄 */
export function clothTex(w: Weave, base: string, a: string, b: string, sheet: boolean): THREE.CanvasTexture {
  const W = sheet ? 2048 : 512, H = sheet ? 1024 : 512, rnd = (() => { let s = 77; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; })();
  return canvasTex(board(W, H, (g) => {
    g.fillStyle = base; g.fillRect(0, 0, W, H);
    const flower = (x: number, y: number, s: number, c: string, heart: string) => { g.fillStyle = c; for (let k = 0; k < 5; k++) { const q = k * 1.2566 - 1.57; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + Math.cos(q - 0.55) * s, y + Math.sin(q - 0.55) * s, x + Math.cos(q - 0.2) * s * 1.25, y + Math.sin(q - 0.2) * s * 1.25, x + Math.cos(q) * s, y + Math.sin(q) * s); g.bezierCurveTo(x + Math.cos(q + 0.2) * s * 1.25, y + Math.sin(q + 0.2) * s * 1.25, x + Math.cos(q + 0.55) * s, y + Math.sin(q + 0.55) * s, x, y); g.fill(); } g.strokeStyle = heart; g.lineWidth = 1.4; for (let k = 0; k < 9; k++) { const q = k * 0.7; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(q) * s * 0.42, y + Math.sin(q) * s * 0.42); g.stroke(); } g.fillStyle = heart; g.beginPath(); g.arc(x, y, s * 0.13, 0, 7); g.fill(); };
    if (w === 'yagasuri') { const cw = 64, ch = 128; for (let x = 0; x * cw < W; x++) for (let y = -1; y * ch < H; y++) { g.fillStyle = a; const X = x * cw, Y = y * ch + (x % 2 ? 64 : 0); g.globalAlpha = 0.9; g.beginPath(); g.moveTo(X + 3, Y); g.lineTo(X + cw / 2, Y + 30); g.lineTo(X + cw - 3, Y); g.lineTo(X + cw - 3, Y + 62); g.lineTo(X + cw / 2, Y + 92); g.lineTo(X + 3, Y + 62); g.fill(); g.fillStyle = base; g.fillRect(X + cw / 2 - 1.5, Y, 3, 92); } g.globalAlpha = 0.5; g.fillStyle = base; for (let x = 0; x < W; x += 3) g.fillRect(x, (x * 37) % 23, 1, H); }
    if (w === 'stripe') for (let x = 0, i = 0; x < W; x += [10, 6, 22, 6][i % 4]!, i++) { g.globalAlpha = 0.8; g.fillStyle = i % 4 === 2 ? b : a; g.fillRect(x, 0, i % 4 === 2 ? 5 : 2.4, H); }
    if (w === 'komon') for (let y = 0; y < H; y += 16) for (let x = 0; x < W; x += 16) { g.globalAlpha = 0.6; g.fillStyle = a; g.beginPath(); g.arc(x + (y % 32 ? 8 : 0), y + 8, 2.3, 0, 7); g.fill(); }
    if (w === 'tweed') { for (let x = 0; x < W; x += 16) for (let y = -16; y < H; y += 5) { g.globalAlpha = 0.5; g.strokeStyle = (x / 16) % 2 ? a : b; g.lineWidth = 1.8; g.beginPath(); g.moveTo(x, y + ((x / 16) % 2 ? 0 : 12)); g.lineTo(x + 16, y + ((x / 16) % 2 ? 12 : 0)); g.stroke(); } for (let i = 0; i < W * 1.2; i++) { g.globalAlpha = 0.6; g.fillStyle = ['#b9803c', '#5d7566', '#d9cbb0'][i % 3]!; g.fillRect(rnd() * W, rnd() * H, 2.4, 1.6); } }
    if (w === 'houmongi' || (w === 'brocade' && !sheet)) {
      if (w === 'brocade') { g.lineWidth = 2.4; for (let y = 0; y < H + 32; y += 32) for (let x = 0; x < W + 64; x += 64) for (let r = 30; r > 6; r -= 8) { g.globalAlpha = 0.9; g.fillStyle = r === 30 ? base : base; g.strokeStyle = r % 16 === 14 ? a : b; g.beginPath(); g.arc(x + (y % 64 ? 32 : 0), y + 32, r, Math.PI, 0); g.fill(); g.stroke(); } }
      else {
        // 裾と肩に、流水と花。地は薄くぼかす
        if (sheet) { const k = g.createLinearGradient(0, 0, 0, H); k.addColorStop(0, `${b}55`); k.addColorStop(0.3, `${b}00`); k.addColorStop(0.62, `${b}00`); k.addColorStop(1, `${b}88`); g.fillStyle = k; g.fillRect(0, 0, W, H); g.strokeStyle = a; for (let i = 0; i < 9; i++) { g.globalAlpha = 0.65; g.lineWidth = 2 + (i % 3) * 1.4; g.beginPath(); for (let x = 0; x <= W; x += 16) { const y = 740 + i * 24 + 46 * Math.sin((x / W) * Math.PI * 4 + i * 0.16) + 14 * Math.sin((x / W) * Math.PI * 14); if (x) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke(); } }
        const n = sheet ? 74 : 9; for (let i = 0; i < n; i++) { const x = rnd() * W, y = sheet ? (i % 5 ? H - rnd() ** 1.5 * 430 : 90 + rnd() * 190) : rnd() * H, s = 15 + rnd() * 24; g.globalAlpha = 0.95; if (i % 3 === 0) { g.strokeStyle = '#7d8f5e'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + s, y + s, x + s * 2.2, y + s * 1.2); g.stroke(); g.fillStyle = '#7d8f5e'; g.beginPath(); g.ellipse(x + s * 1.5, y + s * 1.2, s * 0.5, s * 0.2, 0.6, 0, 7); g.fill(); } flower(x, y, s, i % 4 === 1 ? '#f6efe2' : i % 4 === 2 ? '#d98a8f' : a, '#d9a93a'); }
      }
    }
    if (w === 'brocade' && sheet) { g.fillStyle = a; for (let y = 0; y < H; y += 32) for (let x = 0; x < W; x += 32) { g.globalAlpha = 0.8; g.beginPath(); g.moveTo(x + 16, y + 3); g.lineTo(x + 29, y + 16); g.lineTo(x + 16, y + 29); g.lineTo(x + 3, y + 16); g.fill(); } }
    if (w === 'kesa') for (let y = 0; y < H; y += 128) for (let x = 0; x < W; x += 85) { g.globalAlpha = 1; g.fillStyle = [base, a, base, b][(x / 85 + y / 128 * 3) % 4 | 0]!; g.fillRect(x, y, 85, 128); g.globalAlpha = 0.45; g.fillStyle = '#e8c772'; for (let i = 0; i < 14; i++) { const X = x + 12 + (i % 4) * 20, Y = y + 14 + Math.floor(i / 4) * 30; g.beginPath(); g.arc(X, Y, 4, 0, 7); g.fill(); } g.globalAlpha = 0.9; g.strokeStyle = '#3a2412'; g.lineWidth = 5; g.strokeRect(x, y, 85, 128); }
    if (w === 'smock') for (let i = 0; i < (sheet ? 150 : 14); i++) { g.globalAlpha = 0.85; g.fillStyle = [a, b, '#d9a93a', '#33507d', '#6b3d2c'][i % 5]!; const x = rnd() * W, y = rnd() * H, s = 3 + rnd() ** 3 * 26; g.beginPath(); g.ellipse(x, y, s, s * (0.3 + rnd() * 0.6), rnd() * 3, 0, 7); g.fill(); if (i % 4 === 0) for (let k = 0; k < 6; k++) { g.beginPath(); g.arc(x + (rnd() - 0.5) * s * 5, y + (rnd() - 0.5) * s * 5, 1 + rnd() * 3, 0, 7); g.fill(); } }
    // 糸目
    for (let y = 0; y < H; y += 2) { g.globalAlpha = 0.05 + 0.05 * rnd(); g.fillStyle = y % 4 ? '#000' : '#fff'; g.fillRect(0, y, W, 1); } for (let x = 0; x < W; x += 2) { g.globalAlpha = 0.04 + 0.04 * rnd(); g.fillStyle = x % 4 ? '#000' : '#fff'; g.fillRect(x, 0, 1, H); }
    if (w === 'tsumugi' || w === 'shantung') for (let i = 0; i < W * 0.6; i++) { g.globalAlpha = 0.16; g.fillStyle = i % 2 ? a : '#000'; g.fillRect(rnd() * W, rnd() * H, 8 + rnd() * 34, 1.6); }
    g.globalAlpha = 1;
  }), true, THREE.RepeatWrapping);
}
/** 字や紋を描いた、小さな一枚 */
export const paper = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => canvasTex(board(w, h, draw));
/** 風呂敷包み。結び目へ向かって皺が寄る */
export const bundleGeo = () => grid(64, 40, (u, v, o) => { const a = u * Math.PI * 2, th = (1 - v) * Math.PI, y = Math.cos(th), s = Math.sin(th), pull = smooth(0.1, 0.95, y), r = 1 + 0.05 * Math.sin(a * 7 + 2 * noise(a, y * 2, 1)) * pull + 0.05 * fbm(Math.cos(a) * 2, y * 2, Math.sin(a) * 2, 2); o.set(Math.cos(a) * s * r * (1 - 0.22 * pull), y * 0.72 + pull * 0.12, -Math.sin(a) * s * r * (1 - 0.22 * pull)); });
