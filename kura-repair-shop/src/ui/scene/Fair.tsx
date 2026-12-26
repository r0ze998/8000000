/** 朝の出先。東寺の弘法市・北野の天神市・寺町の道具屋。店とは別の場所に組み、出かけている間だけ描く */
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { settings, useSettings } from '../settings';
import { useSel, type Outing } from '../store';
import { Crowd, type Body } from './Block';
import { Fuse } from './Fuse';
import { DEALER, person } from './crowd';
import { FONT, Kit, build, discard, roll, sheet } from './kit';
import { FAIR, MARKET, STREET, air, mixHour, type P3 } from './places';
import { banners, chinowa, doves, ema, flanks, lanterns, litter, mine, paving, pine, row, storefront, trade, trinkets } from './ichi';
import { Slab, mat } from './Room';
import { House, Rain, skin, skyTex } from './Town';
import { board, canvasTex, tile } from './textures';

const G = STREET.y, WOOD = (c = 0x6b4a32) => skin(c, 0.8), POLE = () => skin(0x9a7d52, 0.6), STONE = (c = 0x8d8a80) => skin(c, 0.8);
/** 天幕の帆布。縞と、継ぎ目と、雨染み */
export const canvasOf = (i: number) => sheet(`tent${i}`, 512, 256, (g) => { const [a, b] = ([['#e4dcc6', '#3f5f8a'], ['#d9cfb4', '#d9cfb4'], ['#e4dcc6', '#a8483a'], ['#8f9a80', '#8f9a80']] as const)[i % 4]!; g.fillStyle = a; g.fillRect(0, 0, 512, 256); g.fillStyle = b; for (let x = 0; x < 512; x += 64) g.fillRect(x, 0, 32, 256); g.fillStyle = 'rgba(60,44,28,.28)'; for (const x of [128, 256, 384]) g.fillRect(x, 0, 2, 256); const r = roll(40 + i); for (let q = 0; q < 26; q++) { g.fillStyle = `rgba(90,70,40,${0.03 + r() * 0.05})`; g.beginPath(); g.ellipse(r() * 512, r() * 256, 10 + r() * 46, 6 + r() * 26, r() * 3, 0, 7); g.fill(); } });
/** たるんだ布の屋根。前後の縁に、波打つ垂れが付く */
export function awning(k: Kit, m: THREE.Material, w: number, d: number, p: P3, tilt: number, drop = 0.9) {
  const g = new THREE.PlaneGeometry(w, d, 18, 8); g.rotateX(-Math.PI / 2); const a = g.attributes.position!; for (let i = 0; i < a.count; i++) { const x = a.getX(i) / w, z = a.getZ(i) / d; a.setY(i, -z * d * Math.tan(tilt) - 0.5 * (1 - 4 * x * x) * (1 - 4 * z * z) - 0.12 * Math.abs(Math.sin(x * Math.PI * 4))); } g.computeVertexNormals(); k.add(g, m, p);
  for (const s of [-1, 1]) { const e = new THREE.PlaneGeometry(w, drop, 40, 2), q = e.attributes.position!; for (let i = 0; i < q.count; i++) { const x = q.getX(i) / w, t = 0.5 - q.getY(i) / drop; q.setY(i, -t * drop * (0.72 + 0.28 * Math.abs(Math.cos(x * Math.PI * 14))) - 0.12 * Math.abs(Math.sin(x * Math.PI * 4))); q.setZ(i, 0.1 * t * Math.sin(x * 40)); } e.computeVertexNormals(); k.add(e, m, [p[0], p[1] - s * (d / 2) * Math.tan(tilt), p[2] + s * (d / 2)]); }
}
/** 露店を一つ。丸太の柱に帆布を張り、布を掛けた台へ荷を積む */
export function stall(k: Kit, i: number, p: P3, turn: number, s = 1, far = false, seed = i) {
  k.at(p, [0, turn, 0], s, () => {
    const w = 13, m = canvasOf(i), cloth = skin([0xa3362a, 0x2f4470, 0x55604e, 0xb9a888][i % 4]!, 0.8); for (const x of [-1, 1]) { k.rod(POLE(), 0.17, 0.15, 11.4, [x * 6.3, 5.7, -3], [0, 0, x * 0.012], 7); k.rod(POLE(), 0.17, 0.15, 9.6, [x * 6.3, 4.8, 3], [0, 0, x * 0.012], 7); k.bar(POLE(), [x * 6.3, 11, -3.1], [x * 6.3, 9.3, 3.4], 0.12, 6); for (const [y, z] of [[10.9, -3], [9.4, 3]] as const) k.ring(skin(0x6f5a3a, 0.8), 0.2, 0.06, [x * 6.3, y, z], [Math.PI / 2, 0, 0], undefined, 8); } k.bar(POLE(), [-6.6, 11.1, -3], [6.6, 11.1, -3], 0.13, 6); k.bar(POLE(), [-6.6, 9.55, 3], [6.6, 9.55, 3], 0.13, 6);
    awning(k, m, w + 0.8, 7.2, [0, 10.6, 0], 0.24); k.box(WOOD(), [11.6, 0.24, 4.4], [0, 3, 0.2]); k.box(cloth, [11.8, 0.1, 4.6], [0, 3.16, 0.2]); { const g = new THREE.PlaneGeometry(11.8, 2.7, 44, 2), a = g.attributes.position!; for (let q = 0; q < a.count; q++) a.setZ(q, 0.09 * Math.sin(a.getX(q) * 5) * (0.5 - a.getY(q) / 2.7)); g.computeVertexNormals(); k.add(g, cloth, [0, 1.84, 2.52]); }
    trade(k, i, seed, far);
  });
}
/** 葉の重なり。明るい葉と、奥の暗がり */
let leaves: THREE.Texture | null = null;
export const leafTex = () => leaves ??= canvasTex(board(256, 256, (g) => { g.fillStyle = '#6e7a68'; g.fillRect(0, 0, 256, 256); const r = roll(3); for (let i = 0; i < 1500; i++) { const v = 90 + Math.floor((i / 1500) * 110 + r() * 55); g.fillStyle = `rgb(${v},${Math.min(255, v + 8)},${v - 14})`; g.save(); g.translate(r() * 256, r() * 256); g.rotate(r() * 6.3); g.beginPath(); g.ellipse(0, 0, 7, 2.8, 0, 0, 7); g.fill(); g.restore(); } }), true, THREE.RepeatWrapping);
/** 照りのある丸い葉の茂み */
export function tree(k: Kit, p: P3, h: number, seed: number, leaf: readonly number[], flat = 1) {
  const r = roll(seed); k.at(p, [0, 0, 0], 1, () => { const top: P3 = [r() * 3 - 1.5, h * 0.55, r() * 2 - 1]; k.line(skin(0x54412f, 0.8), [[0, 0, 0], [r() - 0.5, h * 0.28, 0], top], h * 0.035, 8, 7); for (let i = 0; i < 6; i++) { const a = i * 1.05 + r(), q: P3 = [top[0] + Math.cos(a) * h * 0.3, h * (0.6 + 0.22 * r()), top[2] + Math.sin(a) * h * 0.26]; k.bar(skin(0x54412f, 0.8), [top[0] * 0.8, h * (0.36 + 0.03 * i), top[2] * 0.8], q, h * 0.014, 5); for (let j = 0; j < 5; j++) { const g = new THREE.SphereGeometry(h * (0.12 + 0.05 * r()), 11, 8), v = g.attributes.position!; for (let n = 0; n < v.count; n++) { const s = 1 + 0.16 * Math.sin(v.getX(n) * 5 + j) * Math.cos(v.getY(n) * 6 + v.getZ(n) * 4); v.setXYZ(n, v.getX(n) * s, v.getY(n) * s, v.getZ(n) * s); } g.computeVertexNormals(); k.add(g, skin(leaf[(i + j) % leaf.length]!, 0.8, leafTex()), [q[0] + (r() - 0.5) * h * 0.26, q[1] + (r() - 0.3) * h * 0.14, q[2] + (r() - 0.5) * h * 0.24], [r() * 3, r() * 3, 0], [1.15, 0.72 * flat, 1.1]); } } });
}
/** 反りのある、四方へ下りる屋根 */
export function hip(k: Kit, m: THREE.Material, half: number, top: number, h: number, y: number, deep = half) {
  const n = 12, rows = 6, pos: number[] = [], ix: number[] = []; for (let s = 0; s < 4; s++) { const o = pos.length / 3; for (let j = 0; j <= rows; j++) for (let i = 0; i <= n; i++) { const t = j / rows, u = (i / n) * 2 - 1, w = top + (half - top) * t, q = top * (deep / half) + (deep - top * (deep / half)) * t, lift = h * 0.2 * t * t * Math.abs(u) ** 3, yy = y + h * (1 - t) ** 1.45 + lift; const e = s % 2 ? [u * w, q] : [u * q, w]; const [x, z] = s === 0 ? [e[1]!, -e[0]!] : s === 1 ? [e[0]!, e[1]!] : s === 2 ? [-e[1]!, e[0]!] : [-e[0]!, -e[1]!]; pos.push(x, yy, z); } for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { const a = o + j * (n + 1) + i, b = a + n + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2)); g.setIndex(ix); g.computeVertexNormals(); k.add(g, m);
  // 瓦の筋と、隅棟と、軒の垂木
  const ridge = skin(0x33373c, 0.6); for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) { const l: P3[] = []; for (let j = 0; j <= 5; j++) { const t = j / 5, w = top + (half - top) * t, q = top * (deep / half) + (deep - top * (deep / half)) * t; l.push([sx * w, y + h * (1 - t) ** 1.45 + h * 0.2 * t * t + 0.1, sz * q]); } k.line(ridge, l, half * 0.022, 8, 5); }
  for (let s = 0; s < 2; s++) for (const e of [-1, 1]) for (let i = -10; i <= 10; i++) { const u = i / 10.5, l: P3[] = []; for (let j = 0; j <= 4; j++) { const t = Math.max(Math.abs(u) * 0.2, j / 4), w = top + (half - top) * t, q = top * (deep / half) + (deep - top * (deep / half)) * t, yy = y + h * (1 - t) ** 1.45 + h * 0.2 * t * t * Math.abs(u) ** 3 + 0.05; l.push(s ? [u * w, yy, e * q] : [e * w, yy, u * q]); } k.line(ridge, l, half * 0.011, 5, 3); }
  const wood = skin(0x6a4a34, 0.8); k.box(wood, [half * 1.62, h * 0.14, deep * 1.62], [0, y - h * 0.09, 0]); for (let i = -9; i <= 9; i++) for (const e of [-1, 1]) { k.box(wood, [half * 0.03, h * 0.09, deep * 0.36], [i * half * 0.095, y - h * 0.01, e * deep * 0.79]); k.box(wood, [half * 0.36, h * 0.09, deep * 0.03], [e * half * 0.79, y - h * 0.01, i * deep * 0.095]); }
}
/** 五重塔。上へ行くほど細くなる五つの屋根と、相輪 */
function pagoda(k: Kit, p: P3, s: number) {
  k.at(p, [0, 0.36, 0], s, () => {
    const tile2 = skin(0x474b50, 0.6), wood = skin(0x7a5238, 0.8), dark = skin(0x4a3224, 0.8), white = skin(0xd9cdb2, 0.8); k.box(STONE(0x9a958a), [15, 1, 15], [0, 0.5, 0]); let y = 1;
    for (let t = 0; t < 5; t++) { const b = 4.7 - t * 0.44, h = t ? 3 : 4.6, eave = 8.2 - t * 0.66; k.box(white, [b * 1.88, h, b * 1.88], [0, y + h / 2, 0]); for (const e of [-1, 1]) for (let i = 0; i < 4; i++) { const u = -b + (i / 3) * 2 * b; k.rod(wood, 0.26, 0.26, h, [u, y + h / 2, e * b], undefined, 8); k.rod(wood, 0.26, 0.26, h, [e * b, y + h / 2, u], undefined, 8); }
      for (const e of [-1, 1]) { k.box(dark, [b * 0.62, h * 0.72, 0.2], [0, y + h * 0.4, e * b]); k.box(dark, [0.2, h * 0.72, b * 0.62], [e * b, y + h * 0.4, 0]); for (const u of [-0.67, 0.67]) for (let q = -3; q <= 3; q++) { k.box(skin(0x5f7a5a, 0.8), [0.09, h * 0.4, 0.12], [u * b + q * 0.16, y + h * 0.55, e * b]); k.box(skin(0x5f7a5a, 0.8), [0.12, h * 0.4, 0.09], [e * b, y + h * 0.55, u * b + q * 0.16]); } }
      for (const [q, w] of [[0, 1.12], [1, 1.28], [2, 1.46]] as const) k.box(wood, [b * 2 * w, 0.28, b * 2 * w], [0, y + h + 0.1 + q * 0.42, 0]); for (let i = 0; i < 4; i++) for (const e of [-1, 1]) { const u = -b + (i / 3) * 2 * b; k.box(wood, [0.42, 1.2, 1.9], [u, y + h + 0.5, e * (b + 0.6)]); k.box(wood, [1.9, 1.2, 0.42], [e * (b + 0.6), y + h + 0.5, u]); }
      if (t) for (const [d, z] of [[0.35, 0.16], [0.95, 0.12]] as const) for (const e of [-1, 1]) { k.box(wood, [b * 2.5, z, 0.14], [0, y + d, e * b * 1.22]); k.box(wood, [0.14, z, b * 2.5], [e * b * 1.22, y + d, 0]); }
      y += h + 1.5; hip(k, tile2, eave, t === 4 ? 0.4 : (4.7 - (t + 1) * 0.44) * 1.05, t === 4 ? 3 : 1.7, y); y += t === 4 ? 3 : 1.75; }
    const br = skin(0x6d6a48, 0.6); k.box(br, [1.4, 0.6, 1.4], [0, y + 0.1, 0]); k.ball(br, 0.75, [0, y + 0.6, 0], [1, 0.7, 1]); k.rod(br, 0.13, 0.08, 11.6, [0, y + 6, 0]); for (let i = 0; i < 9; i++) k.ring(br, 0.92 - i * 0.05, 0.11, [0, y + 1.9 + i * 0.72, 0], [Math.PI / 2, 0, 0], undefined, 14); for (let i = 0; i < 4; i++) k.at([0, y + 9.4, 0], [0, i * Math.PI / 2, 0], 1, () => { k.box(br, [0.7, 1.5, 0.05], [0.42, 0, 0]); }); k.ball(br, 0.26, [0, y + 10.9, 0]); k.ball(br, 0.3, [0, y + 11.6, 0], [1, 1.25, 1]);
  });
}
/** 石灯籠。竿・中台・火袋・笠・宝珠 */
export const toro = (k: Kit, p: P3, s = 1) => k.at(p, [0, 0, 0], s, () => { const a = STONE(), b = STONE(0x7c7a70); k.turn(b, [[0, 0], [1.9, 0], [1.9, 0.5], [1.4, 0.9], [0, 0.9]], undefined, undefined, 1, 6); k.turn(a, [[0.62, 0.9], [0.56, 2.6], [0.68, 2.7], [0.68, 3], [0.56, 3.1], [0.62, 4.8]], undefined, undefined, 1, 14); k.turn(b, [[0.6, 4.7], [1.5, 5.3], [1.5, 5.8], [0, 5.8]], undefined, undefined, 1, 6); for (let i = 0; i < 6; i++) { const t = i * 1.0472 + 0.52; k.box(a, [0.22, 1.6, 0.22], [Math.cos(t) * 0.92, 6.6, Math.sin(t) * 0.92], [0, -t, 0]); } k.box(skin(0xe8d3a0, 0.8), [1, 1.5, 1], [0, 6.6, 0]); k.turn(a, [[0, 7.35], [2.2, 7.3], [2.3, 7.7], [1.3, 8.2], [0.5, 8.8], [0, 8.8]], undefined, undefined, 1, 6); k.turn(b, [[0.5, 8.7], [0.62, 9], [0.3, 9.2], [0.5, 9.6], [0.36, 10], [0, 10.4]], undefined, undefined, 1, 12); });
/** 伏せた牛。撫でられて、頭だけ光っている */
export const ox = (k: Kit, p: P3, r: number) => k.at(p, [0, r, 0], 1, () => { const c = skin(0x4a4a4c, 0.6), s = skin(0x6c6a68, 0.4); k.box(STONE(), [9, 2.4, 5], [0, 1.2, 0]); k.box(STONE(0x7c7a70), [9.6, 0.5, 5.6], [0, 0.25, 0]); k.ball(c, 1.6, [-0.5, 3.7, 0], [1.75, 0.95, 1.05]); k.ball(c, 1.1, [1.5, 4.2, 0], [1.1, 1, 1]); k.ball(s, 0.8, [2.8, 4.8, 0.3], [1.25, 0.95, 0.9], [0, 0, -0.35]); k.ball(s, 0.5, [3.6, 4.45, 0.35], [1, 0.8, 0.95]); for (const e of [-1, 1]) { k.line(c, [[2.5, 5.4, 0.3 + e * 0.5], [2.6, 5.8, 0.3 + e * 1.05], [2.9, 6.3, 0.3 + e * 0.95]], 0.13, 8, 6); k.ball(c, 0.34, [2.3, 5, 0.3 + e * 0.95], [0.6, 0.5, 1.3]); k.ball(c, 0.6, [1.5, 2.85, e * 1.2], [2, 0.6, 0.7]); k.ball(c, 0.8, [-1.9, 3, e * 1.2], [1.6, 0.8, 0.7]); k.ball(skin(0x18181a, 0.4), 0.09, [3.25, 5.05, 0.3 + e * 0.58]); } k.line(c, [[-3.1, 4, 0], [-3.4, 3.2, 0.6], [-2.6, 2.6, 1.3]], 0.13, 8, 5); const bib = skin(0xb3301f, 0.8); k.ball(bib, 0.86, [2.05, 4.05, 0.2], [0.8, 0.9, 1.1]); });
/** 楼門。二層の屋根と、注連縄 */
export function gate(k: Kit, p: P3, s: number) { k.at(p, [0, 0, 0], s, () => { const w = skin(0x6d4632, 0.8), wh = skin(0xd9cdb2, 0.8), bark = skin(0x5d5148, 0.8); k.box(STONE(), [30, 1, 12], [0, 0.5, 0]); for (const x of [-12, -4.4, 4.4, 12]) for (const z of [-4, 4]) k.rod(w, 0.62, 0.58, 10, [x, 6, z], undefined, 12); for (const y of [9.6, 11]) k.box(w, [27, 0.8, 9.4], [0, y, 0]); for (const x of [-8.2, 8.2]) { k.box(wh, [6.6, 7.4, 0.4], [x, 5.2, -4]); for (let i = -4; i <= 4; i++) k.box(w, [0.22, 7, 0.24], [x + i * 0.72, 5.2, 4]); } k.box(wh, [22, 5, 7], [0, 15.4, 0]); for (let i = 0; i < 6; i++) k.rod(w, 0.42, 0.42, 5, [-11 + i * 4.4, 15.4, 3.6], undefined, 9); for (let i = 0; i < 5; i++) for (let q = -3; q <= 3; q++) k.box(skin(0x5f7a5a, 0.8), [0.12, 2.6, 0.14], [-8.8 + i * 4.4 + q * 0.4, 15.4, 3.6]); for (const y of [12.8, 13.6]) k.box(w, [27, 0.24, 0.3], [0, y, 5.6]); for (let i = 0; i < 15; i++) k.box(w, [0.2, 1.4, 0.2], [-13 + i * 1.86, 13, 5.6]); k.box(w, [25, 1, 8.4], [0, 18.3, 0]); hip(k, bark, 19, 8, 7.4, 19, 10.5);
  const rope = skin(0xcdb77c, 0.8), l: P3[] = []; for (let i = 0; i <= 12; i++) { const t = i / 12 - 0.5; l.push([t * 8.4, 8.4 - 1.5 * (1 - 4 * t * t), 4.8]); } k.line(rope, l, 0.4, 24, 8); for (const x of [-2.6, 0, 2.6]) { k.turn(rope, [[0.14, 0], [0.4, -0.5], [0.55, -1.8], [0, -1.8]], [x, 7, 4.9], undefined, 1, 10); k.box(skin(0xf4f0e4, 0.8), [0.5, 1.3, 0.05], [x + 1.3, 6.6, 5], [0, 0, 0.12]); } for (const x of [-7, 7]) { k.ball(skin(0xe9c98a, 0.8), 1.1, [x, 7.6, 5.4], [0.9, 1.3, 0.9]); for (const y of [6.2, 9]) k.rod(skin(0x17120f, 0.6), 0.6, 0.6, 0.24, [x, y, 5.4], undefined, 12); } }); }

/** 雨よけの帆布。客の頭の上まで張り出す */
const shelter = (k: Kit) => { awning(k, canvasOf(1), 34, 19, [0, 8.6, -58], 0.05, 0.8); for (const x of [-16.4, 16.4]) k.rod(POLE(), 0.2, 0.18, 13, [x, 2.1, -67], undefined, 8); k.bar(POLE(), [-17, 8.1, -67.2], [17, 8.1, -67.2], 0.15, 7); };
/** 寺町の道具屋の軒。柱と梁の内から、通りを見る */
const eaves = (k: Kit) => { const w = WOOD(0x4b3324), d = WOOD(0x35241a); for (const x of [-17.5, 17.5]) k.box(d, [1.2, 16, 1.2], [x, 3.4, -68]); k.box(d, [38, 1.3, 1.1], [0, 9.2, -68]); for (let x = -18; x <= 18; x += 1.8) k.box(w, [0.4, 0.5, 20], [x, 10.1, -59]); k.box(w, [38, 0.3, 20], [0, 10.5, -59]); flanks(k); k.box(STONE(), [38, 0.5, 3], [0, G + 0.24, -68]); for (let i = 0; i < 5; i++) { const x = -11.2 + i * 5.6, g = new THREE.PlaneGeometry(5.4, 2.2, 10, 3), a = g.attributes.position!, u = g.attributes.uv!; for (let q = 0; q < a.count; q++) { a.setZ(q, 0.16 * Math.sin(a.getX(q) * 2.2 + i) * (0.5 - a.getY(q) / 2.2)); u.setX(q, (i + u.getX(q)) / 5); } g.computeVertexNormals(); k.add(g, sheet('mizuhiki', 1280, 128, (c) => { c.fillStyle = '#24344f'; c.fillRect(0, 0, 1280, 128); for (let y = 0; y < 128; y += 3) { c.fillStyle = 'rgba(255,255,255,.04)'; c.fillRect(0, y, 1280, 1); } c.fillStyle = '#e6dcc6'; c.font = `800 84px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; [...'古美術道具'].forEach((s, q) => c.fillText(s, 128 + q * 256, 66)); }), [x, 7.6, -67.3]); } };
/** 東寺の境内。向かいに露店が並び、松の上に塔が見える */
const toji = (k: Kit) => { for (let i = 0; i < 7; i++) stall(k, [2, 4, 0, 1, 5, 3, 0][i]!, [-54 + i * 18, G, -92], 0, 1, false, i); for (let i = 0; i < 6; i++) stall(k, i + 2, [-62 + i * 25, G, -124], 0, 1.1, true); stall(k, 5, [-29, G, -64], 0.5, 1, false, 11); stall(k, 3, [30, G, -64], -0.5, 1, false, 12); for (let i = 0; i < 9; i++) pine(k, [-122 + i * 27 + (i > 4 ? 28 : 0), G, -160 - (i % 3) * 7], 27 + (i * 7) % 9, 20 + i, leafTex()); banners(k, [-45, -27, -9.6, 17.6, 27, 45].map((x): P3 => [x, G, -88.4]), ['南無大師遍照金剛', '弘法市', '東寺'], [['#b03a2a', '#f0e6cc'], ['#e6dcc2', '#2a3a5c'], ['#5a4470', '#f0e6cc']]); doves(k); k.box(skin(0xcabd9e, 0.8), [300, 9, 1.4], [0, G + 4.5, -182]); for (const y of [2.6, 4.4, 6.2]) k.box(skin(0xf0e8d4, 0.8), [300, 0.24, 0.2], [0, G + y, -181.2]); k.box(skin(0x474b50, 0.6), [300, 1.4, 4.4], [0, G + 9.6, -182]); pagoda(k, [9, G, -226], 1.12); for (const x of [-74, 74]) toro(k, [x, G, -108], 1.2); };
/** 北野の境内。梅の青葉と石灯籠、伏せた牛、絵馬掛け、奥に茅の輪を掛けた楼門 */
const kitano = (k: Kit) => { for (const [i, x] of [[0, -48], [1, -30], [4, 32], [3, 50]] as const) stall(k, i, [x, G, -92 + Math.abs(x) * 0.08], x < 0 ? 0.2 : -0.2); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) toro(k, [s * (13 + i * 0.4), G, -90 - i * 15], 1.05); ox(k, [22, G, -83], -1.0); for (let i = 0; i < 8; i++) for (const s of [-1, 1]) tree(k, [s * (26 + (i % 3) * 13), G, -108 - i * 9], 15 + (i % 4) * 2, 60 + i * 2 + s, [0x4f7a45, 0x5f8d4c, 0x44693c]); paving(k); lanterns(k); ema(k, [-23, G, -86], 0.5); gate(k, [0, G, -178], 1.25); chinowa(k, [0, G + 6.9, -171.4], 4.9); stall(k, 5, [-29, G, -64], 0.5); stall(k, 2, [30, G, -64], -0.5); };
/** 寺町通。溝石と、向かいの店先と、両端の家並み */
const teramachi = (k: Kit) => { for (const z of [-70.5, -88]) for (let x = -128; x < 130; x += 5) k.box(STONE([0x6f6a62, 0x7a746a, 0x66625a][Math.abs(x + z) % 3 | 0]!), [4.8, 0.5, 1.2], [x, G + 0.2, z]); storefront(k); row(k); };
const BUILD: Record<Outing, (k: Kit) => void> = { kobo: toji, tenjin: kitano, tera: teramachi };

/** 道具屋の主人。荷の向こうで、客の手もとを見ている */
function Dealer() {
  const x = useMemo(() => person(DEALER), []), root = useRef<THREE.Group>(null), legs = useMemo(() => [-1, 1].map((s) => { const g = x.leg.clone(); g.position.set(s * x.stance, x.hip, 0); g.rotation.y = s * 0.16; return g; }), [x]); useEffect(() => () => { discard(x.body); discard(x.leg); discard(x.kasa); }, [x]);
  useFrame(({ clock }) => { const t = settings().motion ? clock.elapsedTime : 0; root.current!.rotation.set(0.03 * Math.sin(t * 0.7), 0.22 + 0.07 * Math.sin(t * 0.31), 0.012 * Math.sin(t * 0.9)); });
  return <group ref={root} position={[-9.4, G, -69.6]} scale={0.94}><primitive object={x.body} />{legs.map((g, i) => <primitive key={i} object={g} />)}</group>;
}
/** 市の人出。行き交う人と、向かいの店をのぞく人 */
const visitors = (n: number, to: Outing): readonly Body[] => { const r = roll(17), looks = [2, 3, 6, 4, 1, 3, 2, 6]; return Array.from({ length: n }, (_, i): Body => { const still = i % 5 === 4, dir = i % 2 ? 1 : -1; return { p: still ? [[-22, 13, 27, -34][(i - 4) / 5]!, 0, to === 'tera' ? -85.6 : -85.2] : [r() * 260, 0, -74 - (i % 3) * 3.1 - r()], dir: still ? Math.PI / 2 + r() * 0.5 - 0.25 : dir, pace: still ? 0 : 1.5 + r() * 1.3, look: looks[i % looks.length]!, tall: 0.96 + 0.08 * ((i * 0.618) % 1), tint: (i * 3) % 5 }; }); };

/** 荷の向こうに立つ、露店の主 */
const keepers = (to: Outing): readonly Body[] => to === 'tera' ? [] : (to === 'kobo' ? [-54, -36, -18, 0, 18, 36, 54] : [-48, -30, 32, 50]).map((x, i) => ({ p: [x + (i % 2 ? 1.6 : -1.4), 0, -95.4 + (to === 'tenjin' ? Math.abs(x) * 0.08 : 0)], dir: -Math.PI / 2 + (i % 3 - 1) * 0.2, pace: 0, look: [6, 0, 1][i % 3]!, tall: 0.8, tint: (i * 2 + 1) % 5, roof: true }));

export function Fair() {
  const to = useSel((s) => s.outing), rain = useSel((s) => s.today.weather === 'rain'), q = useSettings().quality, g = useMemo(() => build((k) => { mine(k); litter(k, rain, to === 'tera' ? 0x7a746a : 0xa89c84); k.at([MARKET[0] - FAIR[0], MARKET[1] - FAIR[1] - 0.02, MARKET[2] - FAIR[2]], [0, 0, 0], 1, () => trinkets(k)); BUILD[to](k); if (to === 'tera') eaves(k); else if (rain) shelter(k); }), [to, rain]); useEffect(() => () => discard(g), [g]);
  const t = tile('earth'), wood = mat('bench', { tint: 0xa07858 }), felt = mat('felt', { env: 0.4 }), sand = useMemo(() => { const p = new THREE.PlaneGeometry(520, 260), uv = p.attributes.uv!; for (let i = 0; i < 4; i++) uv.setXY(i, uv.getX(i) * 40, uv.getY(i) * 20); return p; }, []), ground = useMemo(() => new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normal, color: 0xc9bda2, roughness: 0.95 }), [t]), sky = useMemo(() => { const m = skyTex().clone(); m.wrapS = THREE.RepeatWrapping; m.repeat.x = 2; m.needsUpdate = true; return new THREE.MeshBasicMaterial({ map: m, fog: false, side: THREE.BackSide }); }, []), top = useMemo(() => new THREE.MeshBasicMaterial({ fog: false }), []);
  useEffect(() => () => { sand.dispose(); ground.dispose(); sky.map!.dispose(); sky.dispose(); top.dispose(); }, [sand, ground, sky, top]);
  useFrame(() => { const w = air.rain * 0.75, c = ([0, 1, 2] as const).map((i) => mixHour((h) => h.street[i]) * 0.72), a = (c[0]! + c[1]! + c[2]!) / 3; sky.color.setRGB(c[0]! + (a * 0.52 - c[0]!) * w, c[1]! + (a * 0.58 - c[1]!) * w, c[2]! + (a * 0.68 - c[2]!) * w); top.color.set(0x9fb4cc).multiply(sky.color); ground.roughness = 0.95 - 0.5 * air.rain; ground.color.setHex(to === 'tera' ? 0x9a9184 : 0xc9bda2).multiplyScalar(1 - 0.42 * air.rain); });
  const [x, y, z] = [MARKET[0] - FAIR[0], MARKET[1] - FAIR[1], MARKET[2] - FAIR[2]], people = useMemo(() => [...visitors(q === 'low' ? 7 : q === 'medium' ? 12 : 18, to), ...(q === 'low' ? [] : keepers(to))], [q, to]);
  return (
    <group position={FAIR as [number, number, number]}>
      <mesh material={sky} position={[0, 62, -60]} rotation-y={Math.PI}><cylinderGeometry args={[230, 230, 280, 48, 1, true]} /></mesh><mesh material={top} position={[0, 200, -60]} rotation-x={Math.PI / 2}><circleGeometry args={[232, 40]} /></mesh>
      <mesh geometry={sand} material={ground} position={[0, G, -110]} rotation-x={-Math.PI / 2} receiveShadow />
      <primitive object={g} /><Dealer />
      {/* 荷を広げる台。毛氈を掛ける */}
      <group position={[x, y, z]}><Slab s={[17, 0.4, 5.6]} p={[0, -0.35, 0]} m={wood} /><Slab s={[15.6, 0.12, 6]} p={[0, -0.08, 0]} m={felt} per={3.5} /><Slab s={[15.6, 1.4, 0.1]} p={[0, -0.76, 3]} m={felt} per={3.5} />{[-7.6, 7.6].map((k) => <Slab key={k} s={[0.6, 3, 4.6]} p={[k, -2, 0]} m={wood} />)}</group>
      {to === 'tera' && <Fuse>{[-54, 0, 54].map((a, i) => <group key={a} position={[a, G, -92]}><House x={0} v={i} open={false} noren={([['古書', '#3c3a2e', '#e6dcc6'], ['古美術', '#1f2a44', '#e6dcc6'], ['表具', '#7c2b24', '#f0dfbf']] as const)[i]!} /></group>)}</Fuse>}
      <Crowd at={FAIR} who={people} />{rain && <group position={[0, 0, -26]}><Rain /></group>}
    </group>
  );
}
