/** マグロの形と身の色。身の色は一つの規則から決まり、尾の切り口も、柵の面も、同じ魚として揃う */
import * as THREE from 'three';
import { clamp } from '../../core/vec';
import type { Truth } from '../../core/fish';
import { dice } from '../../core/rng';
import { mesh, paint, phy, std } from '../kit/stage';

export const LONG = 11, HEAD = 0.235, PI = Math.PI;
const KNOT: [number, number][] = [[0, 0.03], [0.03, 0.24], [0.08, 0.5], [0.15, 0.76], [0.24, 0.94], [0.35, 1], [0.48, 0.96], [0.62, 0.79], [0.76, 0.56], [0.88, 0.37], [1, 0.25]];
const shape = (t: number) => { let i = 0; while (i < KNOT.length - 2 && t > KNOT[i + 1]![0]) i++; const p = (k: number) => KNOT[clamp(k, 0, KNOT.length - 1)]!, a = p(i), b = p(i + 1), u = clamp((t - a[0]) / (b[0] - a[0])), m = (k: number) => (p(k + 1)[1] - p(k - 1)[1]) / (p(k + 1)[0] - p(k - 1)[0]) * (b[0] - a[0]), u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * a[1] + (u3 - 2 * u2 + u) * m(i) + (3 * u2 - 2 * u3) * b[1] + (u3 - u2) * m(i + 1); };
/** 体の表の一点。a は背から脇腹を通って腹へ回る角。r は芯から皮まで */
export function spot(t: number, a: number, girth = 1, r = 1): [number, number, number] { const h = shape(t) * 1.5 * girth, belly = a > PI / 2 && a < PI * 1.5 ? 1 + 0.1 * (girth - 0.85) * 3 : 1; return [(t - 0.5) * LONG, Math.sin(a) * h * 0.76 * r, -Math.cos(a) * h * belly * r]; }

const LERP = (a: number[], b: number[], k: number) => a.map((x, i) => x + (b[i]! - x) * k), smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const bits = (() => { const r = dice(11); return Array.from({ length: 4096 }, () => r()); })(), noise = (x: number, y: number) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, n = (p: number, q: number) => bits[((p * 57 + q * 131) % 4096 + 4096) % 4096]!; return (n(i, j) * (1 - u) + n(i + 1, j) * u) * (1 - v) + (n(i, j + 1) * (1 - u) + n(i + 1, j + 1) * u) * v; };
/** 身の色。sRGB の 0〜255。t 頭から尾、a 背から腹、r 芯から皮 */
export function flesh(t: number, a: number, r: number, m: Truth): number[] {
  const aa = a > PI ? 2 * PI - a : a, b = (1 - Math.cos(aa)) / 2, n = noise(t * 46 + 9, aa * 6 + r * 9), fat = clamp(m.fat * (0.18 + 0.95 * b ** 1.3) * (0.3 + 0.8 * r) * (1.25 - t * 0.45) * 1.25 + (n - 0.5) * 0.12);
  let c = LERP([112, 42, 36], [172, 14, 34], clamp(m.hue * 1.15)); c = LERP(c, [238, 150, 134], smooth(0.12, 0.75, fat)); c = LERP(c, [250, 212, 196], smooth(0.62, 1, fat));
  const dark = Math.exp(-(((aa - PI / 2) / 0.34) ** 2)) * Math.exp(-(((r - 0.42) / 0.26) ** 2)); c = LERP(c, [58, 6, 14], clamp(dark * 1.1)); const ph = t * 190 + r * 15 + Math.cos(aa * 2) * 3.2 + n * 0.7, line = (0.5 + 0.5 * Math.sin(ph)) ** 9; c = LERP(c, [252, 226, 212], line * (0.16 + 0.62 * fat) * (1 - dark * 0.7)); c = c.map((x) => x * (0.93 + 0.14 * noise(t * 150, aa * 22 + r * 50)));
  const sick = m.burn * smooth(0.95, 0.1, r + (n - 0.5) * 0.5); c = LERP(c, [198, 168, 150], clamp(sick * 1.05)); if (r > 0.9) c = LERP(c, [250, 226, 212], smooth(0.9, 0.955, r) * (0.35 + 0.65 * m.fat)); if (r > 0.972) c = [28, 34, 50]; if (r < 0.085) c = [226, 208, 184]; return c;
}
const raster = (w: number, h: number, f: (x: number, y: number) => number[] | null) => paint(w, h, (c) => { const im = c.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const k = f((x + 0.5) / w, (y + 0.5) / h), i = (y * w + x) * 4; if (!k) continue; im.data[i] = k[0]!; im.data[i + 1] = k[1]!; im.data[i + 2] = k[2]!; im.data[i + 3] = 255; } c.putImageData(im, 0, 0); });
/** 輪切りの面。真ん中が背骨。上が背 */
export const roundTex = (t: number, m: Truth, px = 320) => raster(px, px, (x, y) => { const X = x * 2 - 1, Y = 1 - y * 2, r = Math.min(1, Math.hypot(X, Y)); return flesh(t, Math.atan2(Math.abs(X), Y), r, m); });
export const wet = (map: THREE.Texture) => phy({ map, roughness: 0.34, clearcoat: 0.55, clearcoatRoughness: 0.25, side: THREE.DoubleSide });

let skin: THREE.MeshPhysicalMaterial | null = null;
/** 皮。背は濃い藍、腹は銀。目・口・えらも描く */
export function skinMat(): THREE.MeshPhysicalMaterial {
  const map = paint(2048, 1024, (c) => { const r = dice(5), g = c.createLinearGradient(0, 0, 0, 1024); ([[0, '#0d1626'], [0.13, '#16263f'], [0.2, '#3e5670'], [0.27, '#8fa3b2'], [0.36, '#cfd8dc'], [0.5, '#eef0ee'], [0.64, '#cfd8dc'], [0.73, '#8fa3b2'], [0.8, '#3e5670'], [0.87, '#16263f'], [1, '#0d1626']] as const).forEach(([t, k]) => g.addColorStop(t, k)); c.fillStyle = g; c.fillRect(0, 0, 2048, 1024);
    for (let i = 0; i < 2600; i++) { c.globalAlpha = 0.04 + r() * 0.07; c.fillStyle = r() < 0.5 ? '#fff' : '#0a1220'; c.fillRect(r() * 2048, r() * 1024, 6 + r() * 50, 0.8 + r() * 1.6); } c.globalAlpha = 0.16; c.fillStyle = '#e8c56a'; c.fillRect(480, 228, 1400, 22); c.fillRect(480, 774, 1400, 22); c.globalAlpha = 0.13; for (let i = 0; i < 120; i++) { c.fillStyle = '#fff'; c.beginPath(); c.ellipse(560 + r() * 1300, 400 + r() * 220, 10 + r() * 14, 4, 0, 0, 7); c.fill(); } c.globalAlpha = 1;
    for (const s of [0, 1]) { const Y = (v: number) => (s ? 1024 - v : v); c.strokeStyle = 'rgba(10,16,28,.75)'; c.lineWidth = 7; c.beginPath(); c.moveTo(410, Y(110)); c.bezierCurveTo(505, Y(220), 490, Y(360), 380, Y(490)); c.stroke(); c.lineWidth = 3; c.beginPath(); c.moveTo(330, Y(150)); c.bezierCurveTo(395, Y(240), 385, Y(330), 300, Y(430)); c.stroke(); c.lineWidth = 8; c.beginPath(); c.moveTo(0, Y(300)); c.quadraticCurveTo(80, Y(330), 158, Y(372)); c.stroke(); }
    c.fillStyle = 'rgba(70,8,14,.85)'; c.beginPath(); c.ellipse(1010, 512, 330, 9, 0, 0, 7); c.fill(); });
  return (skin ??= phy({ map, roughness: 0.28, metalness: 0.35, clearcoat: 0.8, clearcoatRoughness: 0.18, side: THREE.DoubleSide }));
}
export const freshSkin = () => { skin = null; };
function grid(nu: number, nv: number, f: (u: number, v: number) => [number, number, number]): THREE.BufferGeometry { const p: number[] = [], uv: number[] = [], ix: number[] = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { p.push(...f(i / nu, j / nv)); uv.push(i / nu, 1 - j / nv); } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g; }
/** 皮の一部。縦に t0〜t1、まわりに a0〜a1 */
export function hide(t0: number, t1: number, a0: number, a1: number, girth: number): THREE.Mesh { const g = grid(Math.ceil((t1 - t0) * 70), Math.ceil((a1 - a0) * 9), (u, v) => spot(t0 + (t1 - t0) * u, a0 + (a1 - a0) * v, girth)), uv = g.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < uv.count; i++) uv.setXY(i, t0 + (t1 - t0) * uv.getX(i), 1 - (a0 + (a1 - a0) * (1 - uv.getY(i))) / (2 * PI)); return mesh(g, skinMat()); }
/** 輪切りの蓋 */
export function disc(t: number, girth: number, m: THREE.Material, a0 = 0, a1 = 2 * PI): THREE.Mesh { const g = grid(Math.ceil((a1 - a0) * 9), 8, (u, v) => spot(t, a0 + (a1 - a0) * u, girth, v)), uv = g.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < uv.count; i++) { const a = a0 + (a1 - a0) * uv.getX(i), r = 1 - uv.getY(i); uv.setXY(i, 0.5 + Math.sin(a) * r * 0.5, 0.5 + Math.cos(a) * r * 0.5); } return mesh(g, m); }
/** 芯から皮へまっすぐ入った、縦の切り口 */
export const slab = (t0: number, t1: number, a: number, girth: number, m: Truth) => mesh(grid(50, 8, (u, v) => spot(t0 + (t1 - t0) * u, a, girth, v)), wet(raster(900, 150, (x, y) => flesh(t0 + (t1 - t0) * x, a, y, m))));

export function addEye(root: THREE.Group, girth: number) {
  const eye = spot(0.088, 1.62, girth), E = mesh(new THREE.SphereGeometry(0.21, 24, 16), phy({ color: '#0c0d10', roughness: 0.08, clearcoat: 1 }), ...eye), ring = mesh(new THREE.TorusGeometry(0.21, 0.04, 8, 28), std({ color: '#c9b77a', metalness: 0.6, roughness: 0.3 }), eye[0], eye[1] + 0.02, eye[2]); E.scale.y = 0.55; ring.rotation.x = PI / 2 - 0.1; root.add(E, ring);
}
export interface Tuna { root: THREE.Group; tail: THREE.Mesh; gash: THREE.Group }
/** 丸のままの一本。尾は落としてある */
export function wholeTuna(girth: number): Tuna {
  const root = new THREE.Group(), cloudy: Truth = { fat: 0.2, hue: 0.1, burn: 0.25 }; root.add(hide(0, 1, 0, 2 * PI, girth)); const tail = disc(1, girth, wet(roundTex(1, cloudy, 128))); (tail.material as THREE.MeshPhysicalMaterial).color.set('#8a7a74'); root.add(tail);
  addEye(root, girth);
  const fin = (pts: [number, number][], col: string) => { const s = new THREE.Shape(); s.moveTo(...pts[0]!); s.quadraticCurveTo(...pts[1]!, ...pts[2]!); s.quadraticCurveTo(...pts[3]!, ...pts[0]!); return mesh(new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 }), phy({ color: col, roughness: 0.35, clearcoat: 0.6 })); };
  const pec = fin([[0, 0], [1.2, 0.55], [2.5, 0.1], [1.1, -0.15]], '#18243a'), p0 = spot(0.25, 1.62, girth); pec.position.set(...p0); pec.rotation.x = -PI / 2 + 0.2; root.add(pec); for (let i = 0; i < 7; i++) for (const s of [0, 1]) { const t = 0.7 + i * 0.04, q = spot(t, s ? PI : 0, girth), f = fin([[0, 0], [0.16, 0.26], [0.36, 0.3], [0.24, 0.05]], '#e3b93a'); f.position.set(q[0], 0, q[2] - (s ? 0.03 : -0.03)); f.rotation.x = s ? PI / 2 : -PI / 2; f.scale.setScalar(1 - i * 0.06); root.add(f); }
  // 腹の切れ目。調べると開く
  const gash = new THREE.Group(); gash.visible = false; root.add(gash); return { root, tail, gash };
}
/** 腹の切れ目を開いて見える身。脂の厚みが分かる */
export function openGash(girth: number, m: Truth): THREE.Mesh { const t0 = 0.36, t1 = 0.63, g = grid(40, 10, (u, v) => { const t = t0 + (t1 - t0) * u, w = Math.sin(u * PI) ** 0.7 * 0.42, a = PI - 0.1 + (v - 0.35) * w * 2, p = spot(t, a, girth, 1.006); return p; }); return mesh(g, wet(raster(700, 180, (x, y) => { const k = Math.abs(y - 0.35) / (y > 0.35 ? 0.65 : 0.35); return k < 0.16 ? [40, 6, 10] : flesh(t0 + (t1 - t0) * x, PI - 0.35, 0.35 + k * 0.63, m); }))); }
/** 背骨の脇から削いだ一片 */
export const chip = (m: Truth) => { const g = new THREE.BoxGeometry(0.95, 0.16, 0.6, 12, 2, 8), p = g.attributes.position as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, p.getY(i) + 0.12 * Math.cos(x * 2.4) + 0.03 * Math.sin(z * 9 + x * 5)); } g.computeVertexNormals(); return mesh(g, wet(raster(320, 200, (x, y) => flesh(0.72 + x * 0.05, 0.9 + y * 0.35, 0.2 + y * 0.12, m)))); };
/** 四つ割りの一つ。皮・二つの切り口・両端 */
export function loin(a0: number, girth: number, m: Truth): THREE.Group { const g = new THREE.Group(), a1 = a0 + PI / 2, t0 = HEAD, t1 = 0.99; g.add(hide(t0, t1, a0, a1, girth), slab(t0, t1, a0, girth, m), slab(t0, t1, a1 > 6.28 ? 0 : a1, girth, m), disc(t0, girth, wet(roundTex(t0, m)), a0, a1), disc(t1, girth, wet(roundTex(t1, m, 160)), a0, a1)); return g; }
