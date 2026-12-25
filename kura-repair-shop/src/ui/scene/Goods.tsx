/** 店の中の、暮らしと仕事の物。神棚・額・道具掛け・火鉢・漆風呂・棚の荷・履物、そして猫 */
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { dayOf, summerRoom } from '../../engine';
import { settings } from '../settings';
import { useSel } from '../store';
import { FONT, Kit, build, discard, roll, sheet, stuff, tate, type P2 } from './kit';
import { ROOM, mixHour, type P3 } from './places';
import { mat } from './Room';

const IRON = () => stuff(0x1b1b1e, 0.55, { metal: 0.6 }), BRASS = () => stuff(0xc79a4c, 0.3, { metal: 1 }), STRAW = () => stuff(0xb79a5a, 0.9), PALE = () => stuff(0xf1ead9, 0.6), INK = () => stuff(0x17120f, 0.4, { coat: 0.6 }), RED = () => stuff(0xa3271c, 0.45, { coat: 0.4 });
const KIRI = (t = 0xffffff) => mat('kiri', { tint: t }), WOOD = (t = 0xb07a50) => mat('bench', { tint: t, env: 0.4 }), BEAM = () => mat('beam', { env: 0.6 });

/** 桐の箱。箱書きと、真田紐の十文字 */
const crate = (k: Kit, p: P3, s: P3, text: string, cord: number, r = 0) => k.at(p, [0, r, 0], 1, () => {
  const [w, h, d] = s, c = stuff(cord, 0.85); k.box(KIRI(), [w, h, d], [0, h / 2, 0], undefined, 6); k.box(KIRI(0xf2e4cc), [w + 0.08, h * 0.2, d + 0.08], [0, h * 0.92, 0], undefined, 6); k.box(KIRI(0xc9b08c), [w + 0.02, 0.05, d + 0.02], [0, h * 0.81, 0], undefined, 6);
  for (const q of [-0.07, 0.07]) { k.box(c, [w + 0.12, 0.025, 0.09], [0, h * 1.025, q], undefined, 2); k.box(c, [0.09, 0.025, d + 0.12], [q, h * 1.03, 0], undefined, 2); for (const e of [-1, 1]) { k.box(c, [0.025, h, 0.09], [(e * (w + 0.1)) / 2, h / 2, q], undefined, 2); k.box(c, [0.09, h, 0.025], [q, h / 2, (e * (d + 0.1)) / 2], undefined, 2); } }
  k.line(c, [[0, h * 1.03, 0], [0.34, h * 1.03 + 0.16, 0.2], [0.4, h * 1.03 + 0.03, 0.42], [0.05, h * 1.03 + 0.04, 0.05]], 0.045); k.line(c, [[0, h * 1.03, 0], [-0.32, h * 1.03 + 0.15, 0.16], [-0.44, h * 1.03 + 0.03, -0.2], [0, h * 1.03 + 0.04, 0]], 0.045);
  k.face(sheet(`box:${text}`, 128, 256, (g) => { g.fillStyle = '#e9dcc0'; g.fillRect(0, 0, 128, 256); tate(g, text, 64, 118, text.length > 3 ? 46 : 58); g.fillStyle = '#a3271c'; g.fillRect(50, 218, 26, 26); }), Math.min(0.62, h * 0.36), Math.min(1.2, h * 0.7), [w / 2 + 0.03, h * 0.44, d * 0.27], [0, Math.PI / 2, 0]);
});
/** 徳利や壺の小さな影 */
const JUG: P2[] = [[0, 0], [0.34, 0], [0.46, 0.2], [0.5, 0.55], [0.36, 0.95], [0.16, 1.2], [0.15, 1.45], [0.22, 1.55]], CUP: P2[] = [[0, 0.05], [0.2, 0.05], [0.22, 0], [0.26, 0.06], [0.42, 0.2], [0.47, 0.5], [0.44, 0.5], [0.38, 0.22], [0, 0.12]], DISH: P2[] = [[0, 0.05], [0.4, 0.03], [0.42, 0], [0.46, 0.05], [0.9, 0.2], [0.92, 0.24], [0.84, 0.21], [0.4, 0.09], [0, 0.08]];

/** 神棚。小さな宮と、しめ縄、榊、瓶子 */
function kamidana(k: Kit) {
  const w = KIRI(0xf4dcb4), rope = STRAW(), leaf = stuff(0x2f5a34, 0.45), white = stuff(0xf7f3ea, 0.35, { coat: 0.6 });
  k.box(w, [8, 0.24, 2.6], [0, 0, 0]); for (const s of [-1, 1]) { k.box(w, [0.24, 0.9, 2], [s * 3.4, -0.5, -0.2]); k.box(w, [0.2, 1.2, 0.2], [s * 3.7, 0.7, 1.05]); } k.box(w, [8, 0.18, 0.18], [0, 1.25, 1.05]);
  k.box(w, [3, 0.2, 1.5], [0, 0.24, -0.3]); k.box(w, [2.5, 1.5, 1.1], [0, 1.1, -0.35]); for (const s of [-1, 1]) { k.box(KIRI(0xe2c08a), [0.55, 1.15, 0.05], [s * 0.3, 1.05, 0.23]); k.ball(BRASS(), 0.05, [s * 0.09, 1.05, 0.28]); k.rod(w, 0.08, 0.08, 1.5, [s * 1.1, 1.1, 0.42]); k.box(KIRI(0xb98f5a), [2.1, 0.16, 2.3], [s * 0.82, 2.24, -0.2], [0, 0, s * -0.5]); k.box(w, [0.1, 0.85, 0.1], [s * 0.2, 2.95, 0.8], [0, 0, s * -0.45]); }
  for (let i = -2; i <= 2; i++) k.rod(w, 0.11, 0.11, 0.5, [0, 2.76, i * 0.42 - 0.2], [0, 0, Math.PI / 2]);
  // しめ縄は、よりを掛けた二本
  for (const o of [0, Math.PI]) { const pts: P3[] = []; for (let i = 0; i <= 44; i++) { const t = i / 44, r = 0.05 + 0.13 * Math.sin(Math.PI * t); pts.push([-3.5 + 7 * t, 1.1 - 0.34 * Math.sin(Math.PI * t) + Math.cos(i * 0.95 + o) * r, 1.22 + Math.sin(i * 0.95 + o) * r]); } k.line(rope, pts, 0.12, 132, 6); }
  for (const x of [-2.2, -0.75, 0.75, 2.2]) for (let i = 0; i < 3; i++) k.box(PALE(), [0.3, 0.38, 0.015], [x + (i % 2 ? 0.13 : -0.02), 0.5 - i * 0.32, 1.32], [0, 0, i % 2 ? 0.3 : -0.3], 3); for (const x of [-2.9, -1.5, 0, 1.5, 2.9]) for (let i = 0; i < 5; i++) k.bar(rope, [x + (i - 2) * 0.03, 0.85, 1.25], [x + (i - 2) * 0.09, 0.2, 1.25], 0.014, 4);
  for (const s of [-1, 1]) { k.turn(white, [[0, 0], [0.2, 0], [0.27, 0.2], [0.24, 0.5], [0.1, 0.72], [0.12, 0.9]], [s * 2.15, 0.12, 0.3]); for (let i = 0; i < 18; i++) k.ball(leaf, 0.17, [s * 2.15 + Math.sin(i * 2.4) * 0.3, 1.1 + i * 0.07, 0.3 + Math.cos(i * 2.4) * 0.26], [1, 0.14, 0.52], [Math.sin(i) * 0.7, i * 2.4, 0.5], 8); k.turn(white, [[0, 0], [0.26, 0], [0.3, 0.3], [0.18, 0.5], [0.07, 0.66], [0.1, 0.8]], [s * 1.55, 0.12, 0.75]); }
  k.turn(white, DISH, [0, 0.12, 0.85], undefined, 0.42); k.ball(PALE(), 0.24, [0, 0.24, 0.85], [1, 0.8, 1]);
}
/** 道具掛け。刷毛・鋸・鏝・篩・縄。使い込んだ順に並ぶ */
function toolWall(k: Kit) {
  const w = WOOD(0x8a5c3c), hair = stuff(0x2b1d14, 0.95), pale = KIRI(0xd9b98a), steel = stuff(0x9a9c9e, 0.35, { metal: 0.9 });
  for (const y of [0, -4.1]) { k.box(BEAM(), [14, 0.5, 0.3], [0, y, 0]); for (let x = -6.5; x < 7; x += 1.3) k.rod(w, 0.07, 0.07, 0.5, [x, y, 0.3], [Math.PI / 2, 0, 0], 8); }
  [0.95, 0.75, 0.6, 1.2, 0.5].forEach((b, i) => k.at([-6.5 + i * 1.3, -0.1, 0.42], [0, 0, 0.02 * (i - 2)], 1, () => { k.box(pale, [0.24, 1.9, 0.12], [0, -0.85, 0], undefined, 4); k.box(pale, [b, 0.7, 0.16], [0, -2.05, 0], undefined, 4); k.box(IRON(), [b + 0.03, 0.12, 0.19], [0, -2.32, 0], undefined, 4); k.box(hair, [b * 0.96, 0.62, 0.13], [0, -2.68, 0], undefined, 2); }));
  // 鋸
  k.at([0.9, -1.5, 0.42], [0, 0, 0.04], 1, () => { k.rod(pale, 0.13, 0.12, 1.7, [0, 0.7, 0]); k.box(STRAW(), [0.27, 0.5, 0.27], [0, 0, 0]); k.add(new THREE.CylinderGeometry(0.62, 0.22, 2.1, 4, 1), steel, [0, -1.25, 0], [0, Math.PI / 4, 0], [1, 1, 0.05]); });
  // 篩と、編んだ笊
  k.at([3.2, -1.5, 0.45], [Math.PI / 2, 0, 0], 1, () => { k.add(new THREE.CylinderGeometry(1.15, 1.15, 0.5, 36, 1, true), KIRI(0xc79a66)); k.add(new THREE.CylinderGeometry(1.1, 1.1, 0.04, 36), stuff(0x8d8a7c, 0.8, { glass: 0.55 })); k.ring(KIRI(0x8a5c34), 1.17, 0.05, [0, 0.2, 0], [Math.PI / 2, 0, 0]); });
  k.at([5.7, -1.35, 0.3], [0, 0, 0], 1, () => { const m = stuff(0xa98a4c, 0.75); for (let r = 0.15; r < 1.1; r += 0.13) k.ring(m, r, 0.035, [0, 0, 0.42 - r * r * 0.36], undefined, Math.PI * 2, 24); for (let i = 0; i < 18; i++) { const a = (i / 18) * 6.283; k.line(m, [[0, 0, 0.44], [Math.cos(a) * 0.55, Math.sin(a) * 0.55, 0.34], [Math.cos(a) * 1.1, Math.sin(a) * 1.1, 0]], 0.028, 6, 4); } k.ring(m, 1.1, 0.08); });
  // 下の段：縄の束、型紙、鏝、鋏、前掛け
  k.at([-6, -5.2, 0.42], [0, 0, 0], 1, () => { for (let i = 0; i < 7; i++) k.ring(STRAW(), 0.72 + 0.06 * (i % 3), 0.085, [0, Math.sin(i * 2) * 0.05, (i - 3) * 0.07]); k.ring(STRAW(), 0.17, 0.09, [0, 0.72, 0], [0, Math.PI / 2, 0]); });
  k.face(sheet('katagami', 256, 512, (g) => { g.fillStyle = '#7a4a26'; g.fillRect(0, 0, 256, 512); g.fillStyle = '#e8d6ae'; for (let j = 0; j < 9; j++) for (let i = 0; i < 5; i++) { const x = 32 + i * 48, y = 58 + j * 50; for (let q = 0; q < 6; q++) { g.beginPath(); g.ellipse(x + Math.cos(q * 1.047) * 11, y + Math.sin(q * 1.047) * 11, 8, 3.4, q * 1.047, 0, 7); g.fill(); } } }), 1.9, 3.5, [-3.2, -5.9, 0.32], [0.03, 0, 0.02]);
  for (let i = 0; i < 3; i++) k.at([-1.3 + i * 0.95, -4.3, 0.42], [0, 0, 0], 1, () => { k.rod(pale, 0.09, 0.11, 0.9, [0, -0.45, 0]); k.rod(steel, 0.035, 0.035, 0.6, [0, -1.15, 0]); k.add(new THREE.CylinderGeometry(0.26 - i * 0.05, 0.1, 0.95, 3, 1), steel, [0, -1.85, 0], [Math.PI, 0, 0], [1, 1, 0.08]); });
  k.at([4.2, -4.2, 0.38], [0, 0, 0], 1, () => { const c = stuff(0x26365c, 0.95), g = new THREE.PlaneGeometry(2.5, 3.6, 16, 12), a = g.attributes.position!; for (let i = 0; i < a.count; i++) { const t = (1.8 - a.getY(i)) / 3.6; a.setZ(i, 0.16 * Math.sin(a.getX(i) * 5.2) * t); a.setX(i, a.getX(i) * (0.5 + 0.5 * Math.min(1, t * 1.8 + 0.1))); } g.computeVertexNormals(); k.add(g, c, [0, -1.8, 0]); k.face(sheet('apron', 128, 128, (q) => { q.clearRect(0, 0, 128, 128); q.fillStyle = '#26365c'; q.fillRect(0, 0, 128, 128); tate(q, '蔵', 64, 66, 88, '#efe6d2'); }), 0.95, 0.95, [0, -2, 0.18]); });
}
/** 日めくりと、古物商の鑑札 */
function calendar(k: Kit, day: number) {
  const d = dayOf(day), w = ['日', '月', '火', '水', '木', '金', '土'][d.week]!, sun = d.week === 0;
  k.box(WOOD(0x7a4a30), [2.3, 3.5, 0.14], [0, 0, 0], undefined, 5); for (let i = 0; i < 4; i++) k.box(PALE(), [1.86, 2.4 - i * 0.02, 0.05], [0, -0.42, 0.1 + i * 0.05], undefined, 5); k.box(RED(), [1.95, 0.24, 0.32], [0, 0.86, 0.16]);
  k.face(sheet(`himekuri${day}`, 256, 340, (g) => { g.fillStyle = '#f4eddc'; g.fillRect(0, 0, 256, 340); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = sun ? '#b3261c' : '#1d2b45'; g.font = `700 30px ${FONT}`; g.fillText(`昭和三十九年 ${d.month}月`, 128, 34); g.font = "700 170px 'Cormorant Garamond', serif"; g.fillText(String(d.date), 128, 162); g.font = `700 40px ${FONT}`; g.fillText(`${w}曜日`, 128, 290); g.fillRect(24, 252, 208, 2); }), 1.8, 2.36, [0, -0.44, 0.31]);
  k.face(sheet('himekuri-top', 256, 96, (g) => { g.fillStyle = '#7a1f16'; g.fillRect(0, 0, 256, 96); g.fillStyle = '#ecd39a'; g.font = `700 44px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('暦', 128, 50); }), 1.9, 0.62, [0, 1.32, 0.09]);
}
/** 額。右から読む「温故」 */
function plaque(k: Kit) {
  k.box(WOOD(0x6a4026), [10.6, 3.1, 0.3]); k.box(stuff(0xb98d42, 0.4, { metal: 0.8 }), [9.9, 2.44, 0.34]); k.face(sheet('gaku', 1024, 256, (g) => { g.fillStyle = '#e9dec6'; g.fillRect(0, 0, 1024, 256); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(120,90,50,${0.03 + (i % 5) * 0.012})`; g.fillRect((i * 97) % 1024, (i * 61) % 256, 22, 1); } g.fillStyle = '#17120f'; g.font = `800 178px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('温', 690, 128); g.fillText('故', 380, 128); g.font = `500 34px ${FONT}`; tate(g, '癸卯春日', 176, 104, 34, '#17120f', 500);  g.fillStyle = '#a3271c'; g.fillRect(150, 188, 48, 48); g.fillRect(884, 44, 26, 58); g.fillStyle = '#e9dec6'; g.font = `700 36px ${FONT}`; g.fillText('蔵', 174, 213); }), 9.6, 2.2, [0, 0, 0.19]);
}
/** 火鉢。灰に五徳、鉄瓶 */
function hibachi(k: Kit) {
  const blue = sheet('hibachi', 1024, 256, (g) => { g.fillStyle = '#dfe5e4'; g.fillRect(0, 0, 1024, 256); g.strokeStyle = g.fillStyle = '#23477f'; for (const y of [18, 30, 226]) { g.lineWidth = y === 18 ? 8 : 3; g.beginPath(); g.moveTo(0, y); g.lineTo(1024, y); g.stroke(); } for (let i = 0; i < 8; i++) { const x = 64 + i * 128, y = 126; g.lineWidth = 5; g.globalAlpha = 0.85; for (let r = 12; r < 62; r += 12) { g.beginPath(); g.arc(x, y + (i % 2) * 14, r, 0.4 * i, 0.4 * i + 5.1); g.stroke(); } g.globalAlpha = 0.45; g.beginPath(); g.ellipse(x + 62, y + 40, 30, 9, -0.6, 0, 7); g.fill(); g.globalAlpha = 1; } }, 0.2), ash = stuff(0xa9a49a, 1), gotoku = IRON(), pot = stuff(0x23211f, 0.75, { metal: 0.4 });
  k.turn(blue, [[0, 0], [1.5, 0], [1.6, 0.2], [2.3, 1.1], [2.5, 2.1], [2.35, 2.9], [2.55, 3.1], [2.5, 3.2], [2.1, 3.1], [2, 2.7]], undefined, undefined, 1, 48); k.turn(ash, [[0, 2.75], [0.8, 2.65], [1.6, 2.6], [2.1, 2.72]], undefined, undefined, 1, 36);
  for (let i = 0; i < 3; i++) { const a = i * 2.094; k.line(gotoku, [[Math.cos(a) * 0.95, 2.6, Math.sin(a) * 0.95], [Math.cos(a) * 0.95, 3.25, Math.sin(a) * 0.95], [Math.cos(a) * 0.6, 3.36, Math.sin(a) * 0.6]], 0.06); } k.ring(gotoku, 0.95, 0.06, [0, 2.85, 0], [Math.PI / 2, 0, 0]);
  const coal = roll(5); for (let i = 0; i < 6; i++) k.rod(stuff(i % 2 ? 0x4a1a0c : 0x15110f, 0.95), 0.16, 0.15, 0.6, [(coal() - 0.5) * 0.9, 2.78, (coal() - 0.5) * 0.9], [1.2 + coal(), coal() * 6, 0], 8);
  k.turn(pot, [[0, 3.38], [0.75, 3.4], [1.15, 3.75], [1.18, 4.2], [0.85, 4.62], [0.5, 4.74], [0.5, 4.8]], undefined, undefined, 1, 36); for (let j = 0; j < 4; j++) for (let i = 0; i < 26; i++) { const a = (i / 26 + j * 0.02) * 6.283, r = 1.19 - Math.abs(j - 1) * 0.03; k.ball(pot, 0.045, [Math.cos(a) * r, 3.72 + j * 0.16, Math.sin(a) * r], 1, undefined, 5); }
  k.turn(pot, [[0, 5.02], [0.09, 5], [0.12, 4.92], [0.06, 4.86], [0.5, 4.8]]); k.line(pot, [[1, 4.1, 0], [1.5, 4.35, 0], [1.72, 4.78, 0]], 0.13); k.line(pot, [[-0.8, 4.55, 0], [-0.82, 5.3, 0], [0, 5.78, 0], [0.82, 5.3, 0], [0.8, 4.55, 0]], 0.075); for (const s of [0, 1]) k.bar(BRASS(), [1.5 + s * 0.12, 2.8, 1 - s * 0.1], [2 + s * 0.14, 4.2, 1.5 - s * 0.1], 0.035);
}
/** 座布団。四隅の房と、綴じ糸 */
const zabuton = (k: Kit, p: P3, tint: number, r = 0) => k.at(p, [0, r, 0], 1, () => { const g = new THREE.SphereGeometry(1, 30, 18), a = g.attributes.position!, pw = (v: number, e: number) => Math.sign(v) * Math.abs(v) ** e; for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i), m = Math.max(Math.abs(x), Math.abs(z), 1e-4), l = Math.hypot(x, z), f = l / m; a.setXYZ(i, pw(x * (1 + (f - 1) * 0.9), 0.8) * 2.7, y * 0.36 - 0.12 * Math.exp(-(l * l) * 12) * Math.sign(y), pw(z * (1 + (f - 1) * 0.9), 0.8) * 2.7); } g.computeVertexNormals(); k.add(g, mat('silk', { tint }), [0, 0.36, 0]); const c = stuff(0xe6dcc2, 0.9); for (const x of [-1, 1]) for (const z of [-1, 1]) for (let i = 0; i < 4; i++) k.bar(c, [x * 2.45, 0.38, z * 2.45], [x * (2.95 + i * 0.05), 0.12, z * (2.8 + (i % 2) * 0.2)], 0.035, 5); for (let i = 0; i < 4; i++) k.bar(c, [0, 0.58, 0], [Math.cos(i * 1.57) * 0.3, 0.7, Math.sin(i * 1.57) * 0.3], 0.025, 5); });
/** 蚊遣り豚 */
function pig(k: Kit) {
  const c = stuff(0xe8e2d4, 0.28, { coat: 0.8 }), g = stuff(0x5f8f86, 0.25, { coat: 0.8 }); k.add(new THREE.LatheGeometry(([[0.42, 0], [0.5, 0.05], [0.75, 0.35], [0.95, 0.9], [0.9, 1.5], [0.55, 1.95], [0, 2.1]] as const).map(([x, y]) => new THREE.Vector2(x, y)), 32), c, [0, 1, -1], [Math.PI / 2, 0, 0]); k.ring(g, 0.45, 0.07, [0, 1, -1]);
  k.rod(c, 0.32, 0.36, 0.3, [0, 0.98, 1.16], [Math.PI / 2, 0, 0]); for (const s of [-1, 1]) { k.ball(stuff(0x201612, 0.4), 0.05, [s * 0.12, 1, 1.32]); k.ball(stuff(0x201612, 0.4), 0.06, [s * 0.36, 1.35, 0.86]); k.add(new THREE.ConeGeometry(0.2, 0.4, 10), c, [s * 0.42, 1.78, 0.5], [0.4, 0, s * -0.5]); for (const z of [-0.6, 0.5]) k.rod(c, 0.15, 0.2, 0.5, [s * 0.5, 0.22, z]); }
  const pts: P3[] = []; for (let i = 0; i < 40; i++) { const a = i * 0.36; pts.push([Math.cos(a) * (0.1 + i * 0.011), 1 + Math.sin(a) * (0.1 + i * 0.011), -1.02]); } k.line(stuff(0x3f6a3a, 0.9), pts, 0.035, 90, 5);
}
/** 漆風呂。湿り気の中で漆を乾かす戸棚。戸の隙に、待っている品が見える */
function furo(k: Kit) {
  const w = WOOD(0x8f5f40), d = stuff(0x120d0b, 0.9), iron = IRON(); k.box(w, [3.4, 0.3, 7.6], [0, 0.15, 0]); k.box(w, [3.4, 0.3, 7.6], [0, 8.85, 0]); k.box(w, [0.25, 8.6, 7.4], [-1.55, 4.5, 0]); for (const z of [-3.65, 3.65]) k.box(w, [3.2, 8.6, 0.25], [0, 4.5, z]); for (const y of [3, 5.9]) k.box(w, [3, 0.18, 7.2], [0, y, 0]); k.box(d, [0.05, 8.4, 7.1], [-1.4, 4.5, 0]);
  k.box(w, [0.2, 8.3, 3.8], [1.5, 4.5, 1.75]); k.box(w, [0.2, 8.3, 3.8], [1.28, 4.5, 1.0]); for (const y of [1.2, 4.5, 7.8]) k.box(WOOD(0x6e432a), [0.12, 0.35, 3.7], [1.63, y, 1.75]); k.ring(iron, 0.24, 0.05, [1.7, 4.4, 0.3], [0, Math.PI / 2, 0]);
  const c = [0x141012, 0x8c2216, 0x2a3e38, 0x141012, 0x6b1a12]; for (let i = 0; i < 5; i++) k.turn(stuff(c[i]!, 0.14, { coat: 1 }), i % 2 ? CUP : JUG, [0.3, [3.1, 6, 0.32][i % 3]!, -2.9 + (i * 0.93) % 2.2], undefined, i % 2 ? 1.5 : 1.15); k.face(sheet('furo', 96, 256, (g) => { g.fillStyle = '#e8dcbf'; g.fillRect(0, 0, 96, 256); tate(g, '漆乾燥中', 48, 128, 44); }), 0.7, 1.9, [1.62, 6.3, 2.2], [0, Math.PI / 2, 0.02]);
  crate(k, [0, 9, -1.8], [2.4, 1.5, 2.6], '色絵茶碗', 0x6b4a86); crate(k, [0.1, 9, 1.4], [2.2, 1.1, 2], '香合', 0x3d5a46, 0.1); crate(k, [0, 10.15, 1.3], [1.6, 0.9, 1.6], '棗', 0xa3492c, -0.1);
}
/** 作業台のそば。道具箱と、紙の筒と、筆立て */
function side(k: Kit) {
  const w = WOOD(0x9a6844), iron = IRON(); k.at([0, 0, 0], [0, 0.18, 0], 1, () => { k.box(w, [4.4, 3.3, 2.8], [0, 1.65, 0], undefined, 6); k.box(w, [4.6, 0.2, 3], [0, 3.35, 0], undefined, 6); for (let j = 0; j < 3; j++) for (let i = 0; i < (j === 2 ? 1 : 3 - j); i++) { const n = j === 2 ? 1 : 3 - j, b = 4.1 / n; k.box(WOOD(0xb27d55), [b - 0.1, 0.92, 0.08], [-2.05 + b * (i + 0.5), 0.62 + j * 1.02, 1.42], undefined, 4); k.ring(iron, 0.15, 0.035, [-2.05 + b * (i + 0.5), 0.55 + j * 1.02, 1.5]); k.box(iron, [0.42, 0.14, 0.03], [-2.05 + b * (i + 0.5), 0.72 + j * 1.02, 1.47]); }
    for (const x of [-2.1, 2.1]) for (const y of [0.3, 3]) k.box(iron, [0.32, 0.32, 0.05], [x, y, 1.42]); k.ring(iron, 0.6, 0.07, [0, 3.5, 0], undefined, Math.PI);
    // 上に、筆立てと、にかわの鍋と、砥の粉
    k.turn(stuff(0x3f5a56, 0.25, { coat: 0.7 }), [[0, 0], [0.42, 0], [0.45, 0.1], [0.4, 1.1], [0.36, 1.1], [0.36, 0.2]], [-1.4, 3.45, -0.5]); const r = roll(3); for (let i = 0; i < 11; i++) { const a = r() * 6.28, q = 0.24 * r(), l = 1.5 + r() * 0.9, t: P3 = [-1.4 + Math.cos(a) * (q + 0.25), 3.5 + l, -0.5 + Math.sin(a) * (q + 0.25)]; k.bar(KIRI([0xc99b5e, 0x8c3a22, 0xdcc394][i % 3]!), [-1.4 + Math.cos(a) * q * 0.4, 3.55, -0.5 + Math.sin(a) * q * 0.4], t, 0.045, 6); k.ball(stuff(i % 2 ? 0x2a1c14 : 0xd6c7ab, 0.95), 0.085, t, [0.7, 1.9, 0.7], undefined, 7); }
    k.turn(IRON(), [[0, 0], [0.5, 0], [0.58, 0.12], [0.58, 0.55], [0.62, 0.6]], [1.3, 3.45, -0.6]); k.bar(IRON(), [1.8, 3.95, -0.6], [2.8, 4.1, -0.9], 0.05); k.turn(PALE(), CUP, [0.25, 3.45, 0.6], undefined, 0.9); });
  k.at([-4, 0, -1.6], [0, 0, 0], 1, () => { const m = stuff(0x9c7d44, 0.8); for (let j = 0; j < 12; j++) k.ring(m, 1.05 + 0.03 * (j % 2) + j * 0.012, 0.09, [0, 0.1 + j * 0.2, 0], [Math.PI / 2, 0, 0]); const r = roll(9); for (let i = 0; i < 9; i++) { const a = i * 0.7, q = 0.55 * r(), h = 3.4 + r() * 1.8; k.rod(i % 3 ? mat('washi') : mat('silk', { tint: [0x8a3b32, 0x3e5a6b, 0xb59a5a][i % 3 === 0 ? (i / 3) % 3 : 0]! }), 0.2, 0.2, h, [Math.cos(a) * q, h / 2 + 0.1, Math.sin(a) * q], [0.09 * Math.sin(a), 0, -0.09 * Math.cos(a)], 12); } });
}
/** 棚の荷。箱書きの入った桐箱、重ねた皿、反物、裏板 */
function shelfGoods(k: Kit, big: boolean) {
  const back = mat('kiri', { tint: 0xb08a66, env: 0.2 }); for (let i = 0; i < 9; i++) k.box(back, [0.12, big ? 14.8 : 9.5, 2.12], [-26.6 + (i % 2) * 0.05, big ? 7.9 : 5.25, -2.2 + i * 2.06], undefined, 7);
  crate(k, [-24.2, 0.7, -1.4], [2.6, 2.5, 2.4], '伊万里', 0x6b4a86); crate(k, [-24.4, 0.7, 2], [2.2, 1.6, 2], '香炉', 0xa3492c, 0.06); crate(k, [-24.4, 2.35, 2.1], [1.8, 1.1, 1.7], '盃', 0x3d5a46, -0.08); crate(k, [-24.3, 0.7, 12.7], [2.7, 2.8, 2.9], '水指', 0x33507d);
  // 重ねた皿と、藁を挟んだ鉢
  k.at([-24, 0.7, 5], [0, 0, 0], 1, () => { for (let i = 0; i < 7; i++) k.turn(stuff([0xe6e6de, 0x7d978a, 0xe6e6de, 0xb9a27a][i % 4]!, 0.25, { coat: 0.7 }), DISH, [Math.sin(i * 2) * 0.05, i * 0.17, 0], undefined, 1.15); });
  k.at([-24, 0.7, 7.5], [0, 0, 0], 1, () => { for (let i = 0; i < 4; i++) { k.turn(stuff([0x2a2624, 0x6e4a34, 0x9c8a66, 0x2a2624][i]!, 0.3, { coat: 0.6 }), CUP, [0, i * 0.34, 0], undefined, 1.8); if (i < 3) for (let q = 0; q < 14; q++) { const a = q * 0.449; k.bar(STRAW(), [Math.cos(a) * 0.5, 0.62 + i * 0.34, Math.sin(a) * 0.5], [Math.cos(a + 0.5) * 1.05, 0.66 + i * 0.34 + 0.08 * Math.sin(q * 3), Math.sin(a + 0.5) * 1.05], 0.018, 4); } } });
  // 反物
  [0x7a2f38, 0x2f4a5f, 0xb08a4a, 0x56704f, 0x8c6b86].forEach((c, i) => k.at([-24.2, 1.02 + (i > 2 ? 0.56 : 0), 9 + (i % 3) * 0.72 + (i > 2 ? 0.36 : 0)], [0, 0, Math.PI / 2], 1, () => { k.rod(mat('silk', { tint: c }), 0.31, 0.31, 2.6, undefined, undefined, 20); k.rod(PALE(), 0.1, 0.1, 2.7); k.box(PALE(), [0.66, 0.36, 0.66]); }));
  // 棚の前縁に、並べ札。端に一輪
  k.at([-24.6, 4.97 + 0.05, -2.2], [0, 0, 0], 1, () => { k.turn(stuff(0x33302c, 0.5), JUG, [0, 0.02, 0], undefined, 0.95); k.line(stuff(0x4d6b3a, 0.8), [[0, 1.3, 0], [0.1, 2.2, 0.1], [0.45, 2.9, 0.3]], 0.025); k.line(stuff(0x4d6b3a, 0.8), [[0, 1.3, 0], [0.0, 2, -0.2], [0.25, 2.5, -0.55]], 0.02); for (const [y, z, s] of [[2.95, 0.32, 1], [2.52, -0.56, 0.7]] as const) for (let i = 0; i < 6; i++) k.ball(stuff(0xd9dfe8, 0.6), 0.17 * s, [0.42 * s + Math.cos(i * 1.047) * 0.17 * s, y, z + Math.sin(i * 1.047) * 0.17 * s], [1, 0.3, 0.6], [0, -i * 1.047, 0.5], 8); });
}
/** 土間の物。手桶と柄杓、箒、番傘立て、下駄と草履、消火の赤い桶 */
function doma(k: Kit) {
  const y = ROOM.doma, tub = KIRI(0xc09668), hoop = stuff(0xb98d42, 0.35, { metal: 0.9 });
  const pail = (p: P3, s: number, water: boolean) => k.at(p, [0, 0.4, 0], s, () => { for (let i = 0; i < 18; i++) { const a = (i / 18) * 6.283; k.box(tub, [0.09, 2, 0.41], [Math.cos(a) * 1.1, 1, Math.sin(a) * 1.1], [0, -a, 0], 3); } k.rod(tub, 1.05, 1.05, 0.1, [0, 0.15, 0], undefined, 24); for (const q of [0.35, 1.55]) k.ring(hoop, 1.17, 0.05, [0, q, 0], [Math.PI / 2, 0, 0]); if (water) k.rod(stuff(0x2c3c40, 0.03, { coat: 1 }), 1.04, 1.04, 0.04, [0, 1.5, 0], undefined, 28); for (const e of [-1, 1]) k.box(tub, [0.12, 3.2, 0.4], [e * 1.1, 1.6, 0], undefined, 3); k.rod(tub, 0.09, 0.09, 2.4, [0, 3.05, 0], [0, 0, Math.PI / 2]); });
  pail([10.6, y, -31.2], 1, true); k.at([10.9, y + 1.7, -31], [0, 0.6, -0.9], 1, () => { k.rod(tub, 0.05, 0.05, 3.4, [0, 1.4, 0]); k.turn(tub, [[0, -0.4], [0.36, -0.4], [0.38, 0.1], [0.34, 0.1], [0.32, -0.34]]); }); pail([-8.3, y, -30.6], 0.72, false);
  // 番傘
  k.at([24.4, y, -31.4], [0, 0, 0], 1, () => { const c = stuff(0x4a5f6a, 0.3, { coat: 0.7 }); k.turn(c, [[0, 0], [1, 0], [1.1, 0.3], [0.95, 2.6], [1.05, 2.8], [0.95, 2.8], [0.86, 2.6], [0.95, 0.3]], undefined, undefined, 1, 30); [[0xa3392c, 0.2, 0], [0xd8c493, -0.3, 0.3], [0x2f4a5f, 0, -0.4]].forEach(([t, x, z], i) => k.at([x!, 0.2, z!], [z! * 0.24, i, -x! * 0.26], 1, () => { k.turn(stuff(t!, 0.55), [[0.12, 1], [0.3, 1.6], [0.36, 3.4], [0.22, 5.2], [0.07, 5.4]], undefined, undefined, 1, 14); k.rod(KIRI(0xa5713e), 0.07, 0.07, 6.6, [0, 3.3, 0], undefined, 8); k.ring(INK(), 0.16, 0.05, [0, 5.3, 0], [Math.PI / 2, 0, 0], undefined, 10); })); });
  // 棕櫚の箒
  k.at([25.4, y, -27.6], [0, 0, 0.07], 1, () => { k.rod(stuff(0xa98a4c, 0.6), 0.09, 0.09, 8, [0, 6, 0]); k.add(new THREE.ConeGeometry(1, 2.4, 14, 1), stuff(0x5b3a22, 1), [0, 1.2, 0], undefined, [0.4, 1, 1]); for (let i = 0; i < 3; i++) k.rod(BRASS(), 0.16 + i * 0.05, 0.14 + i * 0.05, 0.08, [0, 2.2 - i * 0.2, 0], undefined, 10); });
  // 履物
  const geta = (p: P3, r: number, c: number) => k.at(p, [0, r, 0], 1, () => { for (const s of [-0.62, 0.62]) { k.box(KIRI(0xcfa673), [0.95, 0.2, 2.3], [s, 0.6, 0], undefined, 4); for (const z of [-0.6, 0.45]) k.box(KIRI(0xb98d5c), [0.93, 0.5, 0.2], [s, 0.25, z], undefined, 4); for (const q of [-1, 1]) k.line(stuff(c, 0.8), [[s, 0.7, -0.75], [s + q * 0.2, 1, -0.2], [s + q * 0.42, 0.7, 0.55]], 0.075); } });
  geta([3.4, y, -15.7], 0.12, 0xa3271c); geta([6.1, y, -15.9], -0.08, 0x1d2a44); k.at([8.9, y, -15.8], [0, 0.05, 0], 1, () => { for (const s of [-0.55, 0.55]) { k.add(new THREE.CylinderGeometry(0.5, 0.5, 0.16, 20), STRAW(), [s, 0.1, 0], undefined, [0.9, 1, 2.2]); for (const q of [-1, 1]) k.line(stuff(0xefe6d2, 0.9), [[s, 0.18, -0.65], [s + q * 0.18, 0.42, -0.2], [s + q * 0.36, 0.18, 0.4]], 0.06); } });
}
/** 帳場まわり。黒電話・筆架・煙管盆・状差し */
function counter(k: Kit) {
  const w = WOOD(0x8a5c3c), black = stuff(0x0d0d0f, 0.12, { coat: 1 });
  k.at([-19, 0.1, -12.2], [0, 0.5, 0], 1, () => { k.box(w, [2.7, 0.2, 2.4], [0, 2.8, 0], undefined, 5); for (const x of [-1.1, 1.1]) for (const z of [-0.95, 0.95]) k.box(w, [0.2, 2.8, 0.2], [x, 1.4, z]); k.box(w, [2.3, 0.14, 2], [0, 0.9, 0]); k.add(new THREE.CylinderGeometry(0.62, 1.02, 0.95, 4, 1), black, [0, 3.35, 0], [0, Math.PI / 4, 0], [1.25, 1, 1.05]); k.rod(black, 0.52, 0.48, 0.12, [0, 3.7, 0.56], [0.75, 0, 0], 28); for (let i = 0; i < 10; i++) { const a = 0.6 + i * 0.5; k.ball(PALE(), 0.062, [Math.cos(a) * 0.35, 3.78 + Math.sin(a) * 0.26, 0.6 - Math.sin(a) * 0.25], 1, undefined, 7); } k.line(black, [[-1, 4.02, 0], [-0.7, 4.18, 0], [0, 4.24, 0], [0.7, 4.18, 0], [1, 4.02, 0]], 0.13, 20, 8); for (const s of [-1, 1]) k.rod(black, 0.33, 0.27, 0.32, [s * 0.98, 3.9, 0], [0, 0, s * 0.25], 18); const c: P3[] = []; for (let i = 0; i < 50; i++) c.push([-1.1 - i * 0.012, 3.3 - i * 0.045 + 0.08 * Math.sin(i * 1.5), -0.3 + 0.08 * Math.cos(i * 1.5)]); k.line(black, c, 0.03, 200, 5); k.box(mat('washi'), [1.5, 0.3, 1.1], [0.1, 1.15, 0.2], undefined, 4); });
  k.at([-9.6, 2.9, -9.4], [0, 0, 0], 1, () => { k.box(INK(), [1, 0.14, 0.7], [0, 0.07, 0]); k.box(stuff(0x16181c, 0.2), [0.7, 0.05, 0.5], [0, 0.16, 0]); k.rod(INK(), 0.1, 0.1, 0.55, [0.62, 0.1, 0.1], [Math.PI / 2, 0, 0], 8); for (let i = 0; i < 3; i++) { k.bar(KIRI(0xb98a50), [-0.6 - i * 0.2, 0.1, -0.7], [-0.5 - i * 0.2, 0.1, 0.8], 0.045, 6); k.ball(stuff(0x1a1412, 1), 0.06, [-0.49 - i * 0.2, 0.1, 0.92], [0.8, 0.8, 2.2], undefined, 7); } });
}
/** 流しの上の棚と、軒に吊った玉葱と鷹の爪、水瓶 */
function kitchen(k: Kit) {
  const b = BEAM(); k.at([-25.2, 6.4, -16.5], [0, 0, 0], 1, () => { k.box(b, [2.2, 0.24, 6], [0, 0, 0]); for (let i = 0; i < 6; i++) k.turn(stuff([0xdfe5e4, 0x8a4a34, 0x5f7f78, 0xdfe5e4, 0x2b2725, 0xc6b48e][i]!, 0.3, { coat: 0.6 }), i % 2 ? JUG : CUP, [0.1, 0.12, -2.4 + i * 0.95], undefined, i % 2 ? 0.85 : 1.05); });
  k.at([-19.4, 13.4, -31.6], [0, 0, 0], 1, () => { const on = stuff(0xb9733a, 0.45, { coat: 0.3 }), ch = stuff(0xa8221a, 0.35, { coat: 0.5 }); k.rod(stuff(0xa98a4c, 0.6), 0.12, 0.12, 9, [0, 0, 0], [0, 0, Math.PI / 2]); for (let j = 0; j < 3; j++) for (let i = 0; i < 9; i++) k.ball(on, 0.34, [-3.4 + j * 1.5 + Math.sin(i * 2.3) * 0.32, -0.9 - i * 0.4, Math.cos(i * 2.3) * 0.32], [1, 0.86, 1], undefined, 10); for (let j = 0; j < 2; j++) for (let i = 0; i < 30; i++) k.add(new THREE.ConeGeometry(0.06, 0.55, 6), ch, [1.6 + j * 1.3 + Math.sin(i * 2.4) * 0.2, -0.6 - i * 0.1, Math.cos(i * 2.4) * 0.2], [2.6, i * 2.4, 0]); });
}
/** 梁に貼った札と、柱の飾り */
function papers(k: Kit) {
  const names = ['祇園', '八坂', '蔵', '東寺', '松尾', '愛宕', '北野', '清水']; names.forEach((n, i) => k.face(sheet(`fuda${n}`, 96, 256, (g) => { g.fillStyle = ['#e6d9bb', '#d9c79f', '#efe6d0'][i % 3]!; g.fillRect(0, 0, 96, 256); g.strokeStyle = '#17120f'; g.lineWidth = 5; g.strokeRect(6, 6, 84, 244); tate(g, n, 48, 128, n.length > 1 ? 74 : 84, '#17120f', 800); }), 0.62, 1.65, [-6.4 + i * 1.05 + (i > 3 ? 5.2 : 0), 13.5 + 0.05 * Math.sin(i * 3), ROOM.front + 1.2], [0, 0, 0.05 * Math.sin(i * 5)]));
  k.at([-26.1, 11, -13.4], [0, Math.PI / 2, 0], 1, () => { k.box(WOOD(0x6a4026), [1.1, 3.4, 0.14]); k.face(sheet('kansatsu', 96, 320, (g) => { g.fillStyle = '#5a3823'; g.fillRect(0, 0, 96, 320); tate(g, '古物商許可', 48, 160, 50, '#ecd39a', 700, 1.14); }), 0.96, 3.2, [0, 0, 0.08]); });
}
/** 白熱電球の笠。灯ともし頃に点く */
function Bulb({ p, len }: { p: P3; len: number }) {
  const g = useMemo(() => build((k) => { k.rod(stuff(0x14110f, 0.8), 0.05, 0.05, len, [0, len / 2 + 0.9, 0], undefined, 6); k.turn(stuff(0x17191a, 0.5), [[0.14, 1.1], [0.3, 0.95], [0.34, 0.5], [0.3, 0.46]]); k.turn(stuff(0xf3f0e6, 0.3, { coat: 0.8 }), [[0.3, 0.62], [0.7, 0.5], [1.7, -0.12], [1.86, -0.3], [1.82, -0.32], [1.66, -0.2], [0.68, 0.42]], undefined, undefined, 1, 48); k.turn(stuff(0x2f5a4a, 0.3, { coat: 0.8 }), [[0.32, 0.68], [0.72, 0.55], [1.72, -0.08], [1.88, -0.28]], undefined, undefined, 1, 48); }), [len]), m = useMemo(() => new THREE.MeshStandardMaterial({ color: 0xfff1d2, emissive: 0xffb469, emissiveIntensity: 0, roughness: 0.2 }), []); useEffect(() => () => discard(g), [g]);
  useFrame(() => { m.emissiveIntensity = 3.4 * Math.max(0, mixHour((h) => h.lamp) - 0.25); });
  return <group position={p as [number, number, number]}><primitive object={g} /><mesh material={m} position-y={0.1} scale={[1, 1.25, 1]}><sphereGeometry args={[0.36, 20, 16]} /></mesh></group>;
}
/** 三毛猫。座布団で丸くなり、ときどき尾を動かす。夏は板の間へ移って、涼む */
function Cat({ p, r }: { p: P3; r: number }) {
  const body = useRef<THREE.Group>(null), tail = useRef<THREE.Group>(null), ear = useRef<THREE.Group>(null);
  const [trunk, tip, flick] = useMemo(() => {
    const fur = new THREE.MeshStandardMaterial({ roughness: 1, vertexColors: true }), white = new THREE.Color(0xf0e9dc), tan = new THREE.Color(0xc27a3c), dark = new THREE.Color(0x2a221e), c = new THREE.Color();
    const paint = (g: THREE.BufferGeometry, seed: number) => { const a = g.attributes.position!, n = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i), k = Math.sin(x * 2.1 + seed) + Math.sin(z * 2.6 + seed * 2) + Math.sin(y * 3 + x), top = y > -0.1; c.copy(top && k > 0.85 ? dark : top && k > 0 ? tan : white); const s = 0.9 + 0.1 * Math.sin(x * 61 + y * 47 + z * 53); n.set([c.r * s, c.g * s, c.b * s], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(n, 3)); return g; };
    const mesh = (g: THREE.BufferGeometry, seed: number, q: P3 = [0, 0, 0]) => { const m = new THREE.Mesh(paint(g, seed), fur); m.position.set(...q); m.castShadow = m.receiveShadow = true; return m; }, soft = (r0: number, sx: number, sy: number, sz: number) => new THREE.SphereGeometry(r0, 36, 24).scale(sx, sy, sz) as THREE.BufferGeometry;
    const t = new THREE.Group(); t.add(mesh(soft(1.35, 1.25, 0.72, 1), 1, [0, 0.92, 0])); t.add(mesh(soft(0.92, 1, 0.78, 1), 2.2, [-0.95, 0.8, 0.35])); const head = mesh(soft(0.74, 1, 0.86, 0.94), 0.4, [1.15, 0.86, 0.92]); t.add(head); t.add(mesh(soft(0.3, 1.2, 0.7, 0.9), 9, [1.42, 0.66, 1.42])); t.add(mesh(soft(0.34, 1.9, 0.6, 0.8), 9, [0.35, 0.36, 1.25]));
    const eye = stuff(0x1b1210, 0.5), nose = stuff(0xc9786a, 0.5); for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.022, 5, 12, Math.PI), eye); e.position.set(1.34 + s * 0.3, 0.98, 1.54 - s * 0.12 - (s > 0 ? 0.06 : 0)); e.rotation.set(0, 0.42 + s * 0.2, Math.PI); t.add(e); } const no = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), nose); no.position.set(1.52, 0.78, 1.69); t.add(no);
    const cone = () => new THREE.ConeGeometry(0.27, 0.5, 12).scale(1, 1, 0.5) as THREE.BufferGeometry; const l = mesh(cone(), 4.2, [0.86, 1.48, 1]); l.rotation.set(-0.1, 0.4, 0.3); t.add(l); const f = new THREE.Group(); f.position.set(1.5, 1.42, 0.78); const q = mesh(cone(), 1.4); q.rotation.set(-0.1, 0.4, -0.35); f.add(q);
    const tg = new THREE.Group(), curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.1, -0.1, 0.9), new THREE.Vector3(0.7, -0.12, 1.5), new THREE.Vector3(1.6, -0.12, 1.55)]); tg.add(mesh(new THREE.TubeGeometry(curve, 24, 0.17, 10), 6)); tg.add(mesh(new THREE.SphereGeometry(0.17, 10, 8), 6, [1.6, -0.12, 1.55])); tg.position.set(-1.6, 0.36, 0.3);
    // 一緒に動く毛皮は、一つの形にまとめる
    for (const g of [t, tg]) { const l = g.children.filter((o): o is THREE.Mesh => o instanceof THREE.Mesh && o.material === fur), one = new THREE.Mesh(mergeGeometries(l.map((o) => { o.updateMatrix(); return o.geometry.applyMatrix4(o.matrix); })), fur); one.castShadow = one.receiveShadow = true; l.forEach((o) => { g.remove(o); o.geometry.dispose(); }); g.add(one); }
    return [t, tg, f] as const;
  }, []);
  useFrame(({ clock }) => { if (!settings().motion) return; const t = clock.elapsedTime; body.current!.scale.set(1 + 0.008 * Math.sin(t * 1.5), 1 + 0.028 * Math.sin(t * 1.5), 1); const w = Math.max(0, Math.sin(t * 0.37)) ** 6; tail.current!.rotation.y = 0.22 * w * Math.sin(t * 3.4); ear.current!.rotation.z = -0.4 * Math.max(0, Math.sin(t * 0.53 + 1)) ** 40; });
  return <group position={p as [number, number, number]} rotation-y={r} scale={1.05}><group ref={body}><primitive object={trunk} /><group ref={ear}><primitive object={flick} /></group></group><group ref={tail}><primitive object={tip} /></group></group>;
}

export function Goods() {
  const day = useSel((s) => s.dayNo), summer = summerRoom(day), night = useSel((s) => s.mode !== 'title' && s.view !== 'street' && s.view !== 'letter');
  const all = useMemo(() => build((k) => {
    shelfGoods(k, true);
    k.at([17.6, 15.6, ROOM.front + 1.9], [0, 0, 0], 1, () => kamidana(k)); k.at([-0.4, 15.7, ROOM.front + 1], [0.14, 0, 0], 0.8, () => plaque(k)); k.at([ROOM.x - 0.35, 11.6, -23.2], [0, -Math.PI / 2, 0], 1, () => toolWall(k)); doma(k); counter(k); kitchen(k); papers(k);
    k.at([0.7, 0.1, -10.6], [0, 0.6, 0], 0.7, () => hibachi(k)); zabuton(k, [-12, 0.12, -4.4], 0x7f9fd0, 0.05); zabuton(k, [8, 0.12, 10.6], 0xd98a7c, 0.03); zabuton(k, [6.6, 0.1, -10.6], 0xf0cf90, 0.2); k.at([1, 0.12, 3.6], [0, 0.3, 0], 0.72, () => side(k)); k.at([-25.1, 0.12, 20], [0, 0, 0], 1, () => furo(k)); k.at([4.2, 0.12, -4.8], [0, -0.5, 0], 0.72, () => pig(k));
  }), []), date = useMemo(() => build((k) => k.at([9.7, 9.8, ROOM.front + 1.75], [0, 0, 0], 0.92, () => calendar(k, day))), [day]), cushion = useMemo(() => build((k) => zabuton(k, [0, 0, 0], 0xb9cf8c)), []);
  useEffect(() => () => discard(all), [all]); useEffect(() => () => discard(date), [date]); useEffect(() => () => discard(cushion), [cushion]);
  const at: P3 = summer ? [12.6, -0.5, -11] : [-5.4, 0.12, -1.2], turn = summer ? 0.9 : 0.5;
  return <><group><primitive object={all} /><primitive object={date} /></group><group visible={night}><primitive object={cushion} visible={!summer} position={at} rotation-y={turn} /><Cat p={[at[0], at[1] + 0.62, at[2]]} r={turn} /></group><Bulb p={[8, 14.6, 1.6]} len={5} /><Bulb p={[-12, 13.4, -9]} len={6} /></>;
}
