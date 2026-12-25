/** 坪庭。苔の起伏、飛石、春日燈籠、蹲踞、鹿威し、睡蓮鉢、竹と青楓、紫陽花。夏は建具を外し、店から眺める */
import { useFrame } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { settings, useSettings } from '../settings';
import { tipped } from '../sound';
import { useSel } from '../store';
import { Kit, build, discard, roll } from './kit';
import { air, type P3 } from './places';
import { grid } from './doll';
import { dyed, skin } from './Town';

const STONE = () => skin(0x6e6c63, 0.95), PALE = () => skin(0x838075, 0.95), DARK = () => skin(0x5f5e58, 0.95), LICHEN = () => skin(0x5f633b, 1), CULM = () => skin(0x6b7238, 0.45), DRY = () => skin(0xb39a5c, 0.6), CORD = () => skin(0x2b2119, 0.95), GREEN = () => skin(0x4a7437, 0.7);
const wave = (x: number, z: number) => Math.sin(x * 0.31 + 1) * Math.cos(z * 0.27) + 0.5 * Math.sin(x * 0.73 + z * 0.51) + 0.24 * Math.sin(x * 1.9 - z * 1.4);
/** 苔地の高さ。燈籠と楓の根もとが、ゆるく盛り上がる */
const hump = (x: number, z: number) => -2.05 + 0.22 * wave(x, z) + 1.5 * Math.exp(-((x - 52) ** 2 + (z + 10) ** 2) / 60) + 1.3 * Math.exp(-((x - 50) ** 2 + (z - 10) ** 2) / 34) + 0.5 * Math.exp(-((x - 39) ** 2 + (z + 16) ** 2) / 14);
/** 雨落ちの砂利と、苔の境 */
const shore = (z: number) => 36.6 + 1.1 * Math.sin(z * 0.24 + 0.6) + 0.5 * Math.sin(z * 0.61);

/** 角の取れた自然石 */
function rock(k: Kit, p: P3, s: P3, seed: number, m: THREE.Material, r = 0) {
  const g = new THREE.SphereGeometry(1, 20, 13), a = g.attributes.position!; for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i), n = 1 + 0.13 * Math.sin(x * 2.7 + seed) * Math.cos(z * 3.1 + seed * 2) + 0.07 * Math.sin(y * 5 + x * 4 + seed * 3) + 0.03 * Math.sin(x * 13 + z * 11 + seed); a.setXYZ(i, x * n, Math.min(0.82, y * n), z * n); } g.computeVertexNormals(); k.add(g, m, p, [0, r, 0], s);
}
function lantern(k: Kit) {
  const s = STONE(), p = PALE(), h6 = (r0: number, r1: number, h: number, y: number, m = s) => k.rod(m, r0, r1, h, [0, y, 0], [0, Math.PI / 6, 0], 6);
  // 基礎。蓮弁を伏せる
  h6(2.7, 2.6, 0.7, 0.2); h6(2.3, 2.3, 0.5, 0.8, p); for (let i = 0; i < 12; i++) { const a = i * 0.5236; k.ball(s, 0.62, [Math.cos(a) * 1.35, 1.12, Math.sin(a) * 1.35], [0.9, 0.42, 1.1], [0, -a, 0], 10); }
  // 竿と三つの節
  k.turn(s, [[1.12, 1.1], [0.96, 1.5], [0.86, 3.6], [0.9, 5.6], [1.05, 5.9]], undefined, undefined, 1, 24); for (const y of [1.55, 3.7, 5.6]) for (const d of [-0.15, 0.15]) k.ring(p, y === 3.7 ? 0.95 : 1.02, 0.12, [0, y + d, 0], [Math.PI / 2, 0, 0]);
  // 中台、火袋、笠。笠の角は蕨のように巻く
  for (let i = 0; i < 12; i++) { const a = i * 0.5236; k.ball(s, 0.56, [Math.cos(a) * 1.4, 6.3, Math.sin(a) * 1.4], [0.9, 0.5, 1.1], [0, -a, 0], 10); } h6(1.9, 2.25, 0.5, 6.65); h6(2.25, 2.2, 0.35, 7.05, p);
  for (let i = 0; i < 6; i++) { const a = i * 1.0472; k.at([0, 8.55, 0], [0, a, 0], 1, () => { k.box(s, [0.36, 2.5, 0.36], [1.5, 0, 0]); }); k.at([0, 8.55, 0], [0, a + 0.5236, 0], 1, () => { k.box(s, [0.24, 0.5, 1.4], [1.32, -1.02, 0]); k.box(s, [0.24, 0.4, 1.4], [1.32, 1.05, 0]); if (i % 3 === 1) { k.box(p, [0.22, 1.6, 1.4], [1.3, 0, 0]); k.ring(s, 0.4, 0.07, [1.44, 0, 0], [0, Math.PI / 2, 0], undefined, 18); } else { k.box(CORD(), [0.08, 1.7, 0.06], [1.34, 0, 0]); k.box(CORD(), [0.08, 0.06, 1.2], [1.34, 0, 0]); } }); }
  const roof = grid(60, 14, (u, v, o) => { const a = u * Math.PI * 2, e = ((a / 1.0472) % 1 + 1) % 1 - 0.5, hex = 1 / Math.cos(e * 1.0472), c = Math.abs(e) * 2, r = (0.55 + 2.75 * v ** 0.86) * hex; o.set(Math.cos(a) * r, 11.9 - 1.9 * v ** 0.62 + 0.55 * c ** 4 * v ** 4, Math.sin(a) * r); }), under = grid(60, 2, (u, v, o) => { const a = u * Math.PI * 2, e = ((a / 1.0472) % 1 + 1) % 1 - 0.5, hex = 1 / Math.cos(e * 1.0472), r = (3.3 - 2.3 * v) * hex; o.set(Math.cos(a) * r, 9.7 + 0.1 * v + 0.5 * (Math.abs(e) * 2) ** 4 * (1 - v), Math.sin(a) * r); }), rim = grid(60, 1, (u, v, o) => { const a = u * Math.PI * 2, e = ((a / 1.0472) % 1 + 1) % 1 - 0.5, hex = 1 / Math.cos(e * 1.0472), c = (Math.abs(e) * 2) ** 4; o.set(Math.cos(a) * 3.3 * hex, 9.7 + 0.5 * c + v * (0.3 + 0.05 * c), Math.sin(a) * 3.3 * hex); });
  for (const g of [roof, under, rim]) { const x = g.index!, b = x.clone(); for (let i = 0; i < x.count; i += 3) { b.setX(i + 1, x.getX(i + 2)); b.setX(i + 2, x.getX(i + 1)); } const both = new THREE.BufferGeometry(); for (const n of ['position', 'normal', 'uv']) both.setAttribute(n, g.attributes[n]!); both.setIndex([...x.array, ...b.array]); k.add(both, s); }
  for (let i = 0; i < 6; i++) { const a = (i + 0.5) * 1.0472, r = 3.75; k.line(s, [[Math.cos(a) * r * 0.86, 10.25, Math.sin(a) * r * 0.86], [Math.cos(a) * r, 10.5, Math.sin(a) * r], [Math.cos(a) * r * 1.02, 10.95, Math.sin(a) * r * 1.02], [Math.cos(a) * r * 0.93, 11.05, Math.sin(a) * r * 0.93], [Math.cos(a) * r * 0.92, 10.82, Math.sin(a) * r * 0.92]], 0.17, 16, 7); }
  for (let i = 0; i < 8; i++) { const a = i * 0.785; k.ball(s, 0.34, [Math.cos(a) * 0.52, 12.05, Math.sin(a) * 0.52], [1, 0.55, 1], [0, -a, 0], 8); } k.turn(p, [[0.5, 12.1], [0.78, 12.5], [0.72, 12.95], [0.3, 13.35], [0.06, 13.8], [0, 13.82]], undefined, undefined, 1, 22);
  const r = roll(4); for (let i = 0; i < 46; i++) { const a = r() * 6.28, q = 0.9 + r() * 2.3; k.ball(r() > 0.4 ? LICHEN() : skin(0x445725, 1), 0.2 + r() * 0.22, [Math.cos(a) * q, 11.75 - 1.75 * ((q - 0.55) / 2.75) ** 0.62, Math.sin(a) * q], [1.3, 0.35, 1.1], [0, a, 0], 7); } for (let i = 0; i < 26; i++) { const a = r() * 6.28; k.ball(skin(0x445725, 1), 0.24 + r() * 0.24, [Math.cos(a) * 2.35, 0.55 + r() * 0.3, Math.sin(a) * 2.35], [1.2, 0.5, 1], undefined, 7); }
}
/** 蹲踞。手水鉢と三つの役石、海に栗石、筧と柄杓 */
function tsukubai(k: Kit) {
  const s = STONE(); k.turn(s, [[2.1, -0.6], [2.5, 0.3], [2.62, 1.5], [2.45, 2.6], [2.1, 2.95], [1.72, 2.98], [1.6, 2.7], [1.4, 1.9], [0, 1.7]], undefined, undefined, [1, 1, 0.94], 40); for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.4; k.at([0, 1.3, 0], [0, a, 0], 1, () => { k.ring(PALE(), 0.52, 0.06, [2.52, 0, 0], [0, Math.PI / 2, 0], undefined, 20); for (let q = 0; q < 6; q++) k.ball(PALE(), 0.17, [2.54, Math.sin(q * 1.047) * 0.26, Math.cos(q * 1.047) * 0.26], [0.4, 1, 1], undefined, 7); }); }
  rock(k, [-4.2, 0.1, 0.4], [1.9, 0.75, 1.5], 3, PALE(), 0.3); rock(k, [-1.1, 0.35, 3.7], [1.3, 1.15, 1.1], 7, s, 1); rock(k, [-0.7, 0.2, -3.7], [1.2, 0.95, 1.2], 11, DARK(), 2);
  const r = roll(21); for (let i = 0; i < 90; i++) { const a = r() * 6.28, q = 2.4 + r() * 1.5; k.ball([PALE(), DARK(), s, skin(0x6b6257, 0.8)][i % 4]!, 0.2 + r() * 0.2, [Math.cos(a) * q - 0.6, -0.02 + r() * 0.1, Math.sin(a) * q], [1.2, 0.66, 1], [0, r() * 6, 0], 7); }
  for (let i = 0; i < 26; i++) { const a = r() * 6.28; k.ball(skin(0x445725, 1), 0.2 + r() * 0.24, [Math.cos(a) * 2.52, 0.2 + r() * 0.9, Math.sin(a) * 2.36], [0.6, 1.2, 1], [0, -a, 0], 7); }
  // 筧
  const c = CULM(); k.rod(c, 0.42, 0.42, 7.2, [4.4, 3.3, 0], undefined, 16); for (const y of [1.6, 4, 6.2]) k.ring(DRY(), 0.43, 0.05, [4.4, y, 0], [Math.PI / 2, 0, 0], undefined, 16); k.bar(c, [4.9, 6, 0], [0.5, 4.5, 0], 0.32, 14); k.bar(CORD(), [0.52, 4.505, 0], [0.42, 4.47, 0], 0.24, 12); for (let i = 0; i < 4; i++) k.ring(CORD(), 0.5, 0.045, [4.4, 5.72 + i * 0.1, 0], [Math.PI / 2 + 0.3, 0, 0], undefined, 14);
  // 柄杓を、鉢に渡した竹に伏せる
  for (const x of [-0.9, -0.4]) k.bar(c, [x, 3.08, -2.1], [x, 3.08, 2.1], 0.09, 7); for (const z of [-1.4, 1.4]) k.ring(CORD(), 0.3, 0.035, [-0.65, 3.08, z], undefined, undefined, 10); k.turn(DRY(), [[0.34, 0], [0.36, 0.6], [0.3, 0.6], [0, 0.62]], [-0.65, 3.18, -0.5], undefined, 1, 18); k.bar(DRY(), [-0.65, 3.42, -0.2], [-0.65, 3.3, 3.4], 0.055, 6);
}
/** 睡蓮鉢 */
function lilies(k: Kit) {
  const glaze = skin(0x3f5f63, 0.25); k.turn(glaze, [[1.9, 0], [2.3, 0.3], [2.9, 1.7], [2.95, 2.5], [3.2, 2.75], [3.15, 2.9], [2.75, 2.85], [2.6, 2.4], [2.2, 1]], undefined, undefined, 1, 44); for (const y of [0.9, 2.1]) k.ring(skin(0x8a6a44, 0.4), y === 0.9 ? 2.62 : 2.94, 0.06, [0, y, 0], [Math.PI / 2, 0, 0], undefined, 40);
  [[-0.9, 0.7, 0.85, 0], [0.8, -1, 0.95, 2], [1.4, 0.7, 0.66, 4], [-1.3, -0.8, 0.6, 1]].forEach(([x, z, r, a]) => k.add(new THREE.CircleGeometry(r!, 22, a!, 5.9), skin(0x4d7d3e, 0.35), [x!, 2.52, z!], [-Math.PI / 2, 0, 0])); for (let j = 0; j < 3; j++) for (let i = 0; i < 9; i++) { const a = i * 0.698 + j * 0.3, t = 0.35 + j * 0.42; k.at([0.1, 2.6, 0.3], [0, a, 0], 1, () => k.ball(skin(j ? 0xf2c9d2 : 0xe79db0, 0.6), 0.36, [0.12 + 0.3 * Math.cos(t), 0.1 + 0.3 * Math.sin(t), 0], [1.1, 0.2, 0.5], [0, 0, t], 8)); } k.ball(skin(0xe6b93a, 0.7), 0.16, [0.1, 2.76, 0.3], 1, undefined, 8);
}
/** 建仁寺垣と、塀の裾 */
function fence(k: Kit) {
  const m = [DRY(), skin(0xa68c50, 0.65), skin(0xc0a86a, 0.6)], r = roll(17); for (let z = -21.6; z < 15.8; z += 0.56) k.rod(m[Math.floor(r() * 3)]!, 0.3, 0.3, 9.4 + r() * 0.16, [60.6, 2.7, z], undefined, 7); for (const y of [-0.6, 2, 4.6, 6.9]) { k.rod(CULM(), 0.3, 0.3, 37.6, [60.2, y, -3], [Math.PI / 2, 0, 0], 8); for (let z = -20; z < 15; z += 3.4) { for (const d of [-0.16, 0.16]) k.ring(CORD(), 0.42, 0.06, [60.2, y, z + d], [0, 0, 0], undefined, 10); k.bar(CORD(), [59.8, y, z], [59.7, y - 0.9, z + 0.14], 0.04, 4); k.bar(CORD(), [59.8, y, z], [59.7, y - 0.8, z - 0.2], 0.04, 4); } } k.rod(CULM(), 0.46, 0.46, 37.8, [60.5, 7.5, -3], [Math.PI / 2, 0, 0], 12);
  // 袖垣。庭の右を、低く仕切る
  k.at([44, -2, 15.6], [0, 0, 0], 1, () => { for (let x = -9; x < 9; x += 1.5) { k.bar(DRY(), [x, 0, 0], [x + 5, 6, 0], 0.13, 6); k.bar(DRY(), [x + 5, 0, 0.2], [x, 6, 0.2], 0.13, 6); } k.bar(CULM(), [-9, 6, 0.1], [14, 6, 0.1], 0.3, 8); });
}
function ground(k: Kit) {
  // 雨落ちの砂利を瓦で縁取る
  const r = roll(6), peb = [0x96917f, 0x7d796d, 0xaaa492, 0x625f57].map((c) => skin(c, 0.9)); for (let i = 0; i < 620; i++) { const z = -21.5 + r() * 37, x = 30.6 + r() * (shore(z) - 31); k.ball(peb[i % 4]!, 0.17 + r() * 0.2, [x, -1.9 + r() * 0.08, z], [1.2, 0.6, 1], [0, r() * 6, 0], 6); } for (let z = -21.4; z < 15.4; z += 1.5) k.box(skin(0x3a3e44, 0.6), [0.24, 0.9, 1.4], [shore(z) - 0.15, -1.84, z], [0, -0.26 * Math.cos(z * 0.24 + 0.6), 0]);
  // 沓脱石と庭下駄、飛石
  rock(k, [34, -1.55, 1.2], [1.7, 0.95, 3.4], 5, PALE(), 0.04); for (const z of [0.55, 1.75]) k.at([34, -0.72, z], [0, Math.PI / 2, 0], 0.86, () => { k.box(DRY(), [0.95, 0.2, 2.3], [0, 0.46, 0]); for (const q of [-0.6, 0.45]) k.box(DRY(), [0.93, 0.4, 0.2], [0, 0.2, q]); for (const q of [-1, 1]) k.line(skin(0x23365e, 0.8), [[0, 0.56, -0.75], [q * 0.2, 0.86, -0.2], [q * 0.42, 0.56, 0.55]], 0.075, 10, 5); });
  ([[38.6, 0.4, 2, 1.7], [42, -1.9, 2.2, 1.8], [45.6, -0.4, 1.9, 2], [48.6, -3.6, 2.2, 1.8], [51.6, -1.2, 1.9, 1.7], [39.6, -4.6, 1.6, 1.8]] as const).forEach(([x, z, a, b], i) => { rock(k, [x, hump(x, z) - 0.05, z], [a, 0.5, b], i * 3 + 1, i % 2 ? PALE() : STONE(), i); for (let q = 0; q < 14; q++) { const t = q * 0.449; k.ball(skin(q % 2 ? 0x4b5e29 : 0x40531f, 1), 0.3, [x + Math.cos(t) * a * 1.02, hump(x, z) + 0.02, z + Math.sin(t) * b * 1.02], [1.4, 0.6, 1.2], undefined, 6); } });
  // 景石
  rock(k, [55.6, -0.4, -4.4], [2.4, 3.2, 2], 14, DARK(), 0.5); rock(k, [57.4, -1, -0.8], [1.6, 1.9, 1.7], 19, STONE(), 1.4); rock(k, [53.2, -1.2, -2.6], [1.5, 1, 1.3], 23, PALE(), 2); rock(k, [43, -1.6, -17.6], [1.8, 1.4, 1.5], 29, DARK(), 0.2);
}
/** 根もとの草。羊歯・擬宝珠・万両・石蕗 */
function herbs(k: Kit) {
  const r = roll(33), cutLeaf = (nx: number, ny: number) => { const blade = new THREE.PlaneGeometry(1, 1, nx, ny), a = blade.attributes.position!; for (let i = 0; i < a.count; i++) { const t = a.getY(i) + 0.5, x = a.getX(i); a.setXYZ(i, x * Math.sin(Math.PI * (0.08 + 0.9 * t)) ** 0.8, t - 0.36 * t ** 3, 0.62 * t ** 2 + 0.24 * x * x); } blade.computeVertexNormals(); const bx = blade.index!, two = [...bx.array]; for (let i = 0; i < bx.count; i += 3) two.push(bx.getX(i), bx.getX(i + 2), bx.getX(i + 1)); blade.setIndex(two); return blade; }, blade = cutLeaf(4, 8), frond = cutLeaf(1, 3);
  const hosta = (x: number, z: number, s: number) => k.at([x, hump(x, z), z], [0, r() * 6, 0], s, () => { for (let i = 0; i < 15; i++) k.add(blade, skin(i % 3 ? 0x456332 : 0x5b753e, 0.55), [0, 0.1, 0], [i > 9 ? 0.1 : 0.62, i * 2.4, 0], [1.25, 2.3, 1.5]); for (let i = 0; i < 2; i++) { k.line(GREEN(), [[0, 0, 0], [0.1 + i * 0.3, 2.4, 0.2], [0.4 + i * 0.4, 3.9, 0.5]], 0.05, 10, 4); for (let q = 0; q < 6; q++) k.add(new THREE.ConeGeometry(0.14, 0.5, 7), skin(0xb9a3d0, 0.7), [0.2 + i * 0.36 + q * 0.03, 2.6 + q * 0.22, 0.4 + (q % 2) * 0.16], [2.3, q, 0]); } });
  const fern = (x: number, z: number, s: number) => k.at([x, hump(x, z), z], [0, r() * 6, 0], s, () => { for (let i = 0; i < 9; i++) k.at([0, 0, 0], [0, i * 0.7, 0], 1, () => { const pt = (t: number): P3 => [0, 2.3 * t - 1.7 * t * t, 3.1 * t]; k.line(GREEN(), [pt(0), pt(0.5), pt(1)], 0.045, 8, 4); for (let q = 2; q < 15; q++) { const t = q / 15, [, y, d] = pt(t), l = 0.75 * Math.sin(Math.PI * (0.18 + 0.8 * t)); for (const e of [-1, 1]) k.add(frond, skin(q % 2 ? 0x406129 : 0x506e31, 0.65), [0, y, d], [1.2, e * 1.25, 0], [0.3, l, 0.4]); } }); });
  hosta(42.4, -13, 1); hosta(46.6, 5.4, 1.1); hosta(38.4, 11.8, 0.95); hosta(56.8, 8, 0.9); fern(36.8, -12, 0.9); fern(47.6, -13.6, 1.15); fern(54, 6.4, 1.1); fern(41.2, -20, 1); fern(45, 12.6, 0.9); fern(57.6, -8, 1.1);
}
/** 紫陽花の株。毬は数を分けて置く */
function hydrangea(k: Kit, x: number, z: number, s: number, tones: readonly number[]) {
  const r = roll(Math.round(x * 3 + z)); k.at([x, hump(x, z), z], [0, 0, 0], s, () => { const leaf = new THREE.SphereGeometry(1, 9, 5), petal = new THREE.CircleGeometry(0.135, 7); for (let i = 0; i < 74; i++) { const a = r() * 6.28, h = r(), q = 1.1 + 2 * Math.sin(Math.PI * (0.25 + 0.6 * h)); k.add(leaf, skin([0x3b5926, 0x2f4c21, 0x506a2f][i % 3]!, 0.6), [Math.cos(a) * q, 0.6 + h * 4, Math.sin(a) * q], [0.5, -a, -0.5 + r() * 0.4], [0.86, 0.07, 0.6]); }
    for (let i = 0; i < 13; i++) { const a = i * 2.4, h = 0.35 + 0.65 * (1 - i / 13), q = 3 * Math.sqrt(i / 13), c: P3 = [Math.cos(a) * q, 1.6 + 3.5 * h, Math.sin(a) * q], rad = 0.86; k.ball(skin(tones[i % tones.length]!, 0.85), rad * 0.86, c, 1, undefined, 10); for (let b = 0; b < 46; b++) { const y = 1 - (b + 0.5) / 23, t = b * 2.4, w = Math.sqrt(1 - Math.min(1, y * y)), n: P3 = [Math.cos(t) * w, y, Math.sin(t) * w]; if (y < -0.5) continue; k.at([c[0] + n[0] * rad, c[1] + n[1] * rad, c[2] + n[2] * rad], [0, Math.atan2(n[0], n[2]), 0], 1, () => { for (let e = 0; e < 4; e++) k.add(petal, skin(tones[(i + (b % 5 ? 0 : 1)) % tones.length]!, 0.85), [Math.cos(e * 1.571 + b) * 0.11, Math.sin(e * 1.571 + b) * 0.11 * (1 - 0.6 * Math.abs(n[1])), 0.03 + (b % 3) * 0.03], [-Math.asin(n[1]) + 0.25 * Math.sin(e * 1.571 + b), 0.25 * Math.cos(e * 1.571 + b), 0]); }); } } });
}
/** 楓の幹と枝。返すのは葉の付く場所 */
function maple(k: Kit): P3[] {
  const bark = skin(0x6b5a48, 0.95), tips: P3[] = [], r = roll(44), grow = (a: THREE.Vector3, d: THREE.Vector3, l: number, w: number, n: number) => { const m = a.clone().addScaledVector(d, l * 0.5).add(new THREE.Vector3((r() - 0.5) * l * 0.2, 0, (r() - 0.5) * l * 0.2)), b = a.clone().addScaledVector(d, l); k.line(bark, [[a.x, a.y, a.z], [m.x, m.y, m.z], [b.x, b.y, b.z]], w, 8, n > 2 ? 8 : 5); if (n < 3) for (const q of [m, b]) tips.push([q.x, q.y, q.z]); if (!n) return; const c = n > 2 ? 3 : 2 + (r() > 0.6 ? 1 : 0); for (let i = 0; i < c; i++) grow(b, new THREE.Vector3(d.x * 0.6 + (r() - 0.62) * 1.5, d.y * 0.42 + r() * 0.34, d.z * 0.6 + (r() - 0.6) * 1.5).normalize(), l * (0.66 + r() * 0.16), w * 0.6, n - 1); };
  grow(new THREE.Vector3(51, hump(51, 10) - 0.3, 10), new THREE.Vector3(-0.28, 1, -0.12).normalize(), 6.4, 0.62, 4); rock(k, [51.6, hump(51, 10) - 0.2, 10.8], [1.6, 0.7, 1.3], 31, DARK()); return tips;
}
const paint = (g: THREE.BufferGeometry) => { g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position!.count * 3).fill(1), 3)); return g; };
const mapleLeaf = () => { const s = new THREE.Shape(), n = 7; s.moveTo(0, -0.24); for (let i = 0; i < n; i++) { const a = -2.2 + (i / (n - 1)) * 4.4, l = 1 - 0.13 * Math.abs(i - 3) ** 1.5, tip = [Math.sin(a) * l, Math.cos(a) * l] as const; s.lineTo(Math.sin(a - 0.14) * l * 0.5, Math.cos(a - 0.14) * l * 0.5); s.lineTo(...tip); s.lineTo(Math.sin(a + 0.14) * l * 0.5, Math.cos(a + 0.14) * l * 0.5); if (i < n - 1) s.lineTo(Math.sin(a + 0.367) * 0.26, Math.cos(a + 0.367) * 0.26); } return paint(new THREE.ShapeGeometry(s)); };
/** 笹の葉。五枚ひと組で、先が垂れる */
const sasa = () => build((k) => { const g = new THREE.PlaneGeometry(1, 1, 1, 5), a = g.attributes.position!; for (let i = 0; i < a.count; i++) { const t = a.getY(i) + 0.5; a.setXYZ(i, a.getX(i) * 0.34 * Math.sin(Math.PI * Math.min(1, 0.1 + 0.9 * t) ** 0.7), t * 2.5, -0.9 * t * t); } g.computeVertexNormals(); for (let i = 0; i < 5; i++) k.add(g, skin(0xffffff, 0.6), [0, 0, 0], [0.2, 0.3 * (i % 2), (i - 2) * 0.5], 1 - 0.07 * Math.abs(i - 2)); }, false);
interface Leaf { p: P3; r: P3; s: number; c: number }
/** 葉の群れ。庭の一部しか見えない時に省けるよう、奥行きで三つに分ける */
function Leaves({ geo, at, sway }: { geo: THREE.BufferGeometry; at: readonly Leaf[]; sway: number }) {
  const low = useSettings().quality === 'low', sets = useMemo(() => { const n = Math.ceil(at.length * (low ? 0.5 : 1)), l = Array.from({ length: n }, (_, i) => at[Math.floor((i * at.length) / n)]!).sort((a, b) => a.p[2] - b.p[2]), k = Math.ceil(n / 3); return [0, 1, 2].map((i) => l.slice(i * k, (i + 1) * k)); }, [at, low]);
  return <>{sets.map((l, i) => <Tuft key={i} geo={geo} at={l} sway={sway} />)}</>;
}
function Tuft({ geo, at, sway }: { geo: THREE.BufferGeometry; at: readonly Leaf[]; sway: number }) {
  const ref = useRef<THREE.InstancedMesh>(null), root = useRef<THREE.Group>(null), n = at.length;
  useLayoutEffect(() => { const o = new THREE.Object3D(), c = new THREE.Color(); for (let i = 0; i < n; i++) { const b = at[i]!; o.position.set(...b.p); o.rotation.set(...b.r); o.scale.setScalar(b.s); o.updateMatrix(); ref.current!.setMatrixAt(i, o.matrix); ref.current!.setColorAt(i, c.setHex(b.c)); } ref.current!.instanceMatrix.needsUpdate = true; ref.current!.instanceColor!.needsUpdate = true; ref.current!.computeBoundingSphere(); }, [at, n]);
  useFrame(({ clock }) => { const t = settings().motion ? clock.elapsedTime : 0; root.current!.position.set(sway * Math.sin(t * 0.7), 0, sway * (Math.sin(t * 1.1 + 1) + 0.4 * Math.sin(t * 2.7))); });
  return <group ref={root}><instancedMesh key={n} ref={ref} args={[geo, dyed(0.6, 1, true), n]} receiveShadow /></group>;
}
/** 苔地。色むらは頂点に持たせる */
function Moss() {
  const g = useMemo(() => { const r = roll(63), c = new THREE.Color(), a = new THREE.Color(0x465722), b = new THREE.Color(0x657231), d = new THREE.Color(0x37401d), col: number[] = [], g = grid(110, 120, (u, v, o) => { const z = 16.4 - 39 * v, x0 = shore(z) - 0.1, x = x0 + (61 - x0) * u; o.set(x, hump(x, z) - (u === 0 ? 0.4 : 0) + (u === 0 ? 0 : 0.09 * r()), z); const n = 0.5 + 0.3 * wave(x * 1.7, z * 1.6), f = r(); c.copy(a).lerp(b, THREE.MathUtils.clamp(n * 0.8, 0, 1)).lerp(d, 0.42 * f); col.push(c.r, c.g, c.b); }); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g; }, []);
  const tuft = useMemo(() => paint(new THREE.SphereGeometry(1, 7, 4)), []), at = useMemo(() => { const r = roll(77); return Array.from({ length: 900 }, (): Leaf => { const z = -22 + r() * 38, x = shore(z) + 0.2 + r() ** 0.8 * (60 - shore(z)); return { p: [x, hump(x, z) - 0.04, z], r: [0, r() * 6, 0], s: 0.14 + r() * 0.2, c: [0x506327, 0x5e6f2e, 0x40501f][Math.floor(r() * 3)]! }; }); }, []);
  return <><mesh geometry={g} material={dyed(1, 1, true)} receiveShadow /><mesh material={skin(0x6d675b, 1)} position={[33.6, -2.25, -3]} receiveShadow><boxGeometry args={[8, 0.6, 39]} /></mesh><Leaves geo={tuft} at={at} sway={0} /></>;
}
/** 鹿威し。水が溜まると頭を下げ、はね返って石を打つ */
function Shishi() {
  const arm = useRef<THREE.Group>(null), jet = useRef<THREE.Mesh>(null), base = useMemo(() => build((k) => { for (const z of [-0.8, 0.8]) k.rod(CULM(), 0.24, 0.24, 4.4, [0, 1.6, z], undefined, 10); k.bar(CULM(), [0, 3, -1.1], [0, 3, 1.1], 0.14, 8); k.rod(CULM(), 0.36, 0.36, 7.4, [2.9, 3, 0], undefined, 12); k.bar(CULM(), [3.2, 6, 0], [1.4, 5.2, 0], 0.25, 10); rock(k, [-2.6, 0, 0], [1.1, 0.8, 1], 41, DARK()); rock(k, [2, -0.2, 0.4], [1.5, 0.5, 1.3], 43, STONE()); const r = roll(8); for (let i = 0; i < 24; i++) k.ball(PALE(), 0.26, [0.6 + (r() - 0.3) * 3.4, 0, (r() - 0.5) * 3], [1.2, 0.6, 1], [0, r() * 6, 0], 6); }, false), []), tube = useMemo(() => build((k) => { k.rod(CULM(), 0.46, 0.46, 5, [-0.35, 0, 0], [0, 0, Math.PI / 2], 16); for (const x of [-2.6, -0.9, 0.9]) k.ring(DRY(), 0.47, 0.05, [x, 0, 0], [0, Math.PI / 2, 0], undefined, 16); k.add(new THREE.CircleGeometry(0.38, 16), CORD(), [2.16, 0, 0], [0, Math.PI / 2, 0]); }, false), []);
  useEffect(() => () => { discard(base); discard(tube); }, [base, tube]);
  useFrame(({ clock }) => { const since = performance.now() / 1000 - tipped.at, a = !settings().motion ? 5 : since < 40 ? since : clock.elapsedTime % 9; arm.current!.rotation.z = a < 0.32 ? 0.27 - (a / 0.32) ** 2 * 0.75 : a < 0.5 ? -0.48 : a < 0.62 ? -0.48 + ((a - 0.5) / 0.12) ** 2 * 0.8 : a < 1.4 ? 0.32 - 0.1 * Math.abs(Math.sin((a - 0.62) * 9)) * (1 - (a - 0.62) / 0.78) : 0.32 - 0.05 * Math.min(1, (a - 1.4) / 7); jet.current!.scale.x = jet.current!.scale.z = 1 + 0.2 * Math.sin(clock.elapsedTime * 21); });
  const z = -9.4, x = 45.4; return <group position={[x, hump(x, z), z]} rotation-y={0.5}><primitive object={base} /><group ref={arm} position={[0, 3, 0]}><primitive object={tube} /></group><mesh ref={jet} position={[1.38, 4.2, 0]}><cylinderGeometry args={[0.05, 0.07, 2, 6]} /><meshStandardMaterial color={0xdbeaf0} roughness={0.05} transparent opacity={0.6} emissive={0x9fc4d8} emissiveIntensity={0.25} /></mesh></group>;
}
/** 手水鉢の水。落ちた雫から輪が広がる */
function Water() {
  const drop = useRef<THREE.Mesh>(null), rings = useRef<THREE.Group>(null), m = useMemo(() => [0, 1, 2].map(() => new THREE.MeshBasicMaterial({ color: 0xcfe4ee, transparent: true, opacity: 0, depthWrite: false })), []);
  useFrame(({ clock }) => { const t = settings().motion ? clock.elapsedTime * 0.8 : 0.4, f = t % 1; drop.current!.position.y = 4.4 - Math.min(1, f * 1.6) ** 2 * 1.75; drop.current!.visible = f < 0.62; rings.current!.children.forEach((r, i) => { const a = ((t - 0.62 + i * 0.16) % 1 + 1) % 1; r.scale.setScalar(0.1 + a * 1.25); m[i]!.opacity = 0.4 * (1 - a) ** 1.5 * (1 + air.rain * 0.5); }); });
  return <><mesh position-y={2.66} rotation-x={-Math.PI / 2}><circleGeometry args={[1.62, 36]} /><meshPhysicalMaterial color={0x16241f} roughness={0.03} clearcoat={1} /></mesh><group ref={rings} position={[0.42, 2.68, 0]}>{m.map((x, i) => <mesh key={i} material={x} rotation-x={-Math.PI / 2}><ringGeometry args={[0.9, 1, 32]} /></mesh>)}</group><mesh ref={drop} position={[0.42, 4, 0]} scale={[1, 1.5, 1]}><sphereGeometry args={[0.09, 8, 8]} /><meshStandardMaterial color={0xcfe4ee} roughness={0.05} emissive={0x9fc4d8} emissiveIntensity={0.4} /></mesh></>;
}
/** 睡蓮鉢の水と、和金が三匹 */
function Fish() {
  const root = useRef<THREE.Group>(null), geo = useMemo(() => { const g = new THREE.SphereGeometry(0.3, 14, 10).scale(1.7, 0.62, 0.7), t = new THREE.ConeGeometry(0.26, 0.5, 8).scale(1, 1, 0.24).rotateZ(-Math.PI / 2).rotateX(Math.PI / 2).translate(-0.66, 0, 0); return [g, t] as const; }, []);
  useFrame(({ clock }) => { const t = settings().motion ? clock.elapsedTime : 3; root.current!.children.forEach((f, i) => { const a = -(t * (0.24 + i * 0.05)) + i * 2.1, r = 1.35 + 0.35 * Math.sin(t * 0.3 + i * 2); f.position.set(Math.cos(a) * r, 2.26, Math.sin(a) * r); f.rotation.y = -a + Math.PI / 2 + 0.12 * Math.sin(t * 5 + i); (f.children[1] as THREE.Mesh).rotation.y = 0.5 * Math.sin(t * 6 + i); }); });
  return <><mesh position-y={2.48} rotation-x={-Math.PI / 2}><circleGeometry args={[2.62, 40]} /><meshPhysicalMaterial color={0x24403a} roughness={0.03} clearcoat={1} transparent opacity={0.62} depthWrite={false} /></mesh><mesh position-y={1.6} rotation-x={-Math.PI / 2} material={skin(0x22302a, 1)}><circleGeometry args={[2.4, 30]} /></mesh><group ref={root}>{[0xd9481f, 0xe06a2a, 0xe9dccb].map((c) => <group key={c}><mesh geometry={geo[0]} material={skin(c, 0.35)} /><mesh geometry={geo[1]} material={skin(c, 0.35)} /></group>)}</group></>;
}
/** 紫陽花の葉の蝸牛。雨の日だけ出てくる */
function Snail({ p }: { p: P3 }) { const ref = useRef<THREE.Group>(null), on = useSel((s) => s.today.weather === 'rain'), g = useMemo(() => build((k) => { const pts: P3[] = []; for (let i = 0; i < 30; i++) { const a = i * 0.5, r = 0.08 + i * 0.012; pts.push([Math.cos(a) * r, 0.44 + Math.sin(a) * r, 0.1 - i * 0.003]); } k.line(skin(0xa8794a, 0.35), pts, 0.13, 70, 8); k.line(skin(0xc9b594, 0.4), [[-0.6, 0.06, 0], [0, 0.1, 0], [0.6, 0.1, 0], [0.82, 0.3, 0]], 0.12, 16, 8); for (const s of [-1, 1]) k.bar(skin(0xc9b594, 0.4), [0.82, 0.36, s * 0.05], [1, 0.66, s * 0.14], 0.025, 5); }), []); useEffect(() => () => discard(g), [g]); useFrame(({ clock }) => { if (settings().motion) ref.current!.position.x = p[0] + 0.5 * Math.sin(clock.elapsedTime * 0.05); }); return <group ref={ref} position={p as [number, number, number]} scale={0.42} visible={on}><primitive object={g} /></group>; }

export function Yard() {
  const [base, tips, bamboo] = useMemo(() => {
    let tips: P3[] = []; const stalks = Array.from({ length: 12 }, (_, i) => ({ x: 56.4 - (i % 3) * 2 + Math.sin(i * 3) * 0.7, z: -18.4 + i * 1.35, a: 0.05 * Math.cos(i * 5), b: 0.03 * Math.sin(i * 2), r: 0.34 + 0.1 * (i % 3) }));
    const g = build((k) => {
      ground(k); fence(k); herbs(k); k.at([38.8, hump(38.8, -15.8) - 0.2, -15.8], [0, 0.2, 0], 1, () => lantern(k)); k.at([34.8, -1.9, -7.6], [0, 0, 0], 1, () => tsukubai(k)); k.at([36.2, -1.95, 9.4], [0, 0, 0], 1, () => lilies(k)); hydrangea(k, 42.6, 9, 0.95, [0x5f7fc4, 0x7a8fd0, 0x8b7fc6]); hydrangea(k, 56.6, 2.6, 1.05, [0xb884c0, 0x8f86cc, 0xcfa3c8]); tips = maple(k);
      const c1 = CULM(), c2 = skin(0x5e672f, 0.45), n = skin(0x979163, 0.6); for (const s of stalks) k.at([s.x, -2, s.z], [s.b, 0, s.a], 1, () => { for (let y = 0; y < 34; y += 3.4) { k.rod(y % 6.8 ? c1 : c2, s.r, s.r * 0.98, 3.34, [0, y + 1.7, 0], undefined, 12); k.ring(n, s.r * 1.02, 0.05, [0, y + 0.02, 0], [Math.PI / 2, 0, 0], undefined, 12); if (y > 8) for (const e of [0, 1]) { const a = y * 1.9 + e * 2.2; k.line(c2, [[0, y, 0], [Math.cos(a) * 1.5, y + 1.3, Math.sin(a) * 1.5], [Math.cos(a) * 3.4, y + 1.1, Math.sin(a) * 3.4]], 0.06, 8, 4); } } });
      // 筍の皮と、散った笹
      const r = roll(12); for (let i = 0; i < 70; i++) { const x = 40 + r() * 18, z = -20 + r() * 28; k.box(skin(r() > 0.5 ? 0xb39a5c : 0x8f8a4a, 0.9), [0.12, 0.02, 0.9], [x, hump(x, z) + 0.12, z], [r() * 0.3, r() * 6, 0]); }
      // 日の影が写るのは店の中だけ。庭の物は影を落とす側に入れない
    }, false); return [g, tips, stalks] as const;
  }, []); useEffect(() => () => discard(base), [base]);
  const sa = useMemo(() => (sasa().children[0] as THREE.Mesh).geometry, []), ml = useMemo(mapleLeaf, []), r1 = useMemo(() => { const r = roll(91), out: Leaf[] = []; for (const s of bamboo) for (let y = 10.2; y < 34; y += 3.4) for (const e of [0, 1]) for (let q = 0; q < 6; q++) { const a = y * 1.9 + e * 2.2, d = 1.2 + q * 0.5 + r() * 0.3; out.push({ p: [s.x + Math.cos(a) * d - s.a * y, y - 2 + 1.1 + (r() - 0.5) * 0.7, s.z + Math.sin(a) * d], r: [Math.PI * 0.62 + r() * 0.6, r() * 6.28, 0], s: 0.72 + r() * 0.42, c: [0x536e2d, 0x657c37, 0x425b25, 0x768641][Math.floor(r() * 4)]! }); } return out; }, [bamboo]);
  const r2 = useMemo(() => { const r = roll(55), out: Leaf[] = []; for (const t of tips) for (let q = 0; q < 9; q++) { const a = r() * 6.28, d = r() * 1.7; out.push({ p: [t[0] + Math.cos(a) * d, t[1] - 0.1 + (r() - 0.5) * 0.5, t[2] + Math.sin(a) * d], r: [-Math.PI / 2 + (r() - 0.5) * 0.9, (r() - 0.5) * 0.7, r() * 6.28], s: 0.5 + r() * 0.24, c: [0x5a782d, 0x6b8736, 0x476826, 0x7e9141][Math.floor(r() * 4)]! }); } return out; }, [tips]);
  return <><Moss /><primitive object={base} /><Leaves geo={sa} at={r1} sway={0.09} /><Leaves geo={ml} at={r2} sway={0.05} /><Shishi /><group position={[34.8, -1.9, -7.6]}><Water /></group><group position={[36.2, -1.95, 9.4]}><Fish /></group><Snail p={[40.4, hump(41, 8) + 4.4, 7.2]} /></>;
}
/** 燈籠の火袋。日が落ちると灯る */
export const LAMP: P3 = [38.8, hump(38.8, -15.8) + 8.35, -15.8];
