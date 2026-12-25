/** 通りの細部。電柱と電線、丸ポスト、自転車、屋根看板、軒灯、鉢植え、敷石、そして行き交う人 */
import { useFrame } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { settings, useSettings } from '../settings';
import { store, useSel } from '../store';
import { LOOKS, person } from './crowd';
import { FONT, Kit, build, discard, roll, tate } from './kit';
import { ROOM, STREET, air, type P3 } from './places';
import { skin } from './Town';
import { board, canvasTex, softDot } from './textures';

/** 日が落ちると点く、軒灯と街灯の玉 */
const lit = new THREE.MeshStandardMaterial({ color: 0xf6efdc, emissive: 0xffb662, emissiveIntensity: 0, roughness: 0.25 });
let blot: THREE.Texture | null = null; const dot = () => (blot ??= softDot());
const pics = new Map<string, THREE.Texture>();
/** 外の光を受ける、絵や字の面 */
const pic = (key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, rough = 0.75, k = 0.85) => { let t = pics.get(key); if (!t) pics.set(key, (t = canvasTex(board(w, h, draw), true, THREE.RepeatWrapping))); return skin(0xffffff, rough, t, k); };
const WOOD = () => skin(0x4b3324, 0.7), OLD = () => skin(0x6d5a49, 0.9), IRON = () => skin(0x26282b, 0.5), POT = () => skin(0x9a5434, 0.85), GREEN = () => skin(0x4f7a3f, 0.7), STRAW = () => skin(0xb79a5a, 0.9), WHITE = () => skin(0xe9e4d6, 0.5);
const yoko = (g: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, ink: string, gap = 1.05) => { g.fillStyle = ink; g.font = `800 ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; [...s].forEach((c, i) => g.fillText(c, x + (i - (s.length - 1) / 2) * size * gap, y)); };
/** 風雨にさらされた板 */
const weather = (g: CanvasRenderingContext2D, w: number, h: number, base: string) => { g.fillStyle = base; g.fillRect(0, 0, w, h); for (let i = 0; i < 700; i++) { g.fillStyle = i & 1 ? 'rgba(255,240,210,.05)' : 'rgba(0,0,0,.09)'; g.fillRect((i * 97) % w, (i * 61) % h, 20 + (i * 13) % 90, 1.4); } };

/** 朝顔・万年青・羊歯の鉢 */
function plant(k: Kit, p: P3, kind: 0 | 1 | 2, s = 1) {
  k.at(p, [0, p[0], 0], s, () => {
    k.turn(kind === 1 ? skin(0x31506b, 0.35) : POT(), [[0, 0.1], [0.8, 0], [1.1, 1.7], [1.24, 1.72], [1.24, 2], [1.06, 2], [1, 1.75]], undefined, undefined, 1, 18); k.rod(skin(0x2f241b, 1), 1.02, 1.02, 0.1, [0, 1.7, 0], undefined, 14); const r = roll(Math.round(p[0] * 7 + 50)), g = GREEN();
    if (kind === 0) { for (let i = 0; i < 3; i++) { const a = i * 2.094; k.bar(STRAW(), [Math.cos(a) * 0.8, 1.7, Math.sin(a) * 0.8], [Math.cos(a) * 0.62, 7.6, Math.sin(a) * 0.62], 0.06, 5); } for (const y of [3.4, 5.2, 7]) k.ring(STRAW(), 0.74, 0.045, [0, y, 0], [Math.PI / 2, 0, 0], undefined, 14); const v: P3[] = []; for (let i = 0; i < 26; i++) v.push([Math.cos(i * 0.62) * 0.78, 1.8 + i * 0.22, Math.sin(i * 0.62) * 0.78]); k.line(g, v, 0.05, 70, 4); for (let i = 0; i < 34; i++) { const a = r() * 6.28; k.ball(g, 0.4, [Math.cos(a) * 0.95, 2.2 + r() * 5.2, Math.sin(a) * 0.95], [1, 0.16, 0.9], [r() - 0.2, -a, 0.9], 7); } for (let i = 0; i < 9; i++) { const a = i * 0.9, y = 2.6 + r() * 4.6; k.at([Math.cos(a) * 1.2, y, Math.sin(a) * 1.2], [0, -a, -1.2], 1, () => { k.add(new THREE.ConeGeometry(0.52, 0.5, 14, 1, true), skin([0x3b4fa0, 0x8f3f86, 0x4b7fc0][i % 3]!, 0.6), undefined, [Math.PI, 0, 0]); k.ball(WHITE(), 0.14, [0, 0, 0], 1, undefined, 6); }); } }
    else for (let i = 0; i < (kind === 1 ? 16 : 24); i++) { const a = i * 2.4, l = kind === 1 ? 3 + r() : 2.1 + r() * 0.8, sp = kind === 1 ? 0.7 : 1.7; k.line(g, [[Math.cos(a) * 0.15, 1.7, Math.sin(a) * 0.15], [Math.cos(a) * sp * 0.5, 1.7 + l * 0.75, Math.sin(a) * sp * 0.5], [Math.cos(a) * sp, 1.7 + l * (kind === 1 ? 1 : 0.62), Math.sin(a) * sp]], kind === 1 ? 0.13 : 0.08, 6, 4); }
  });
}
/** 軒に下げた簾 */
const blind = (k: Kit, x: number, w: number, h: number) => { const m = pic('sudare', 128, 256, (g) => { g.fillStyle = '#a98f58'; g.fillRect(0, 0, 128, 256); for (let y = 0; y < 256; y += 4) { g.fillStyle = `rgba(${60 + (y * 7) % 40},42,20,.6)`; g.fillRect(0, y, 128, 1.3); } g.fillStyle = '#3c2a18'; for (const q of [16, 64, 112]) g.fillRect(q - 1, 0, 2, 256); }); k.face(m, w, h, [x, 17.6 - h / 2, 8.1]); k.rod(STRAW(), 0.14, 0.14, w + 0.4, [x, 17.6, 8.1], [0, 0, Math.PI / 2], 7); k.rod(STRAW(), 0.17, 0.17, w + 0.3, [x, 17.6 - h, 8.1], [0, 0, Math.PI / 2], 7); for (const q of [-0.38, 0.38]) { k.bar(skin(0x8c2a1e), [x + q * w, 18.8, 8.1], [x + q * w, 17.6, 8.1], 0.035, 4); for (let i = 0; i < 3; i++) k.bar(skin(0x8c2a1e), [x + q * w, 17.4, 8.2], [x + q * w + (i - 1) * 0.12, 16.1, 8.25], 0.05, 4); } };
/** 町家一軒ぶんの、表の小物。x は軒の並びの向き、+z が通り */
function dress(k: Kit, v: number, trade: string, open: boolean) {
  const f = v & 1 ? -1 : 1, w = WOOD(), tel = skin(0x8a8c88, 0.6);
  // 小屋根の上の看板
  const boardM = pic(`roof${trade}`, 1024, 220, (g) => { weather(g, 1024, 220, v % 3 === 1 ? '#23201d' : '#6b4a30'); g.strokeStyle = v % 3 === 1 ? '#b98d42' : '#2b1a10'; g.lineWidth = 12; g.strokeRect(8, 8, 1008, 204); yoko(g, trade, 512, 114, 132, v % 3 === 1 ? '#d8b25c' : '#efe0bd', Math.min(1.5, 7 / trade.length)); });
  k.at([-7 * f, 24.4, 5.6], [0.06, 0, 0], 1, () => { k.box(w, [19, 4.5, 0.36]); k.face(boardM, 18.6, 4.1, [0, 0, 0.2]); k.box(w, [19.8, 0.3, 1.2], [0, 2.4, 0.2]); for (const x of [-7, 7]) k.bar(w, [x, -2, 0], [x, -1.4, -4], 0.2, 5); });
  if (open) return;
  // 軒灯と、突き出し看板
  k.at([7 * f, 14.8, 2.2], [0, 0, 0], 1, () => { k.line(IRON(), [[0, 0.8, -1.4], [0, 1.6, -0.4], [0, 1.4, 0.5], [0, 0.9, 0.6]], 0.08); k.turn(IRON(), [[0.1, 0.9], [0.5, 0.75], [0.55, 0.55]], [0, 0, 0.6], undefined, 1, 14); k.ball(lit, 0.62, [0, 0.12, 0.6]); });
  const tag = trade.slice(0, 2); k.at([21.6 * f, 11.6, 2.2], [0, Math.PI / 2, 0], 1, () => { k.box(w, [2.6, 6.4, 0.4]); k.box(IRON(), [3, 0.14, 0.14], [0, 3.5, 0]); for (const s of [-1, 1]) k.face(pic(`side${tag}`, 256, 640, (g) => { weather(g, 256, 640, '#e3d3ae'); g.strokeStyle = '#2b1a10'; g.lineWidth = 10; g.strokeRect(9, 9, 238, 622); tate(g, tag, 128, 320, 190, '#1d1611', 800, 1.25); }), 2.4, 6.2, [0, 0, s * 0.22], [0, s > 0 ? 0 : Math.PI, 0]); });
  // 表札・郵便受け・牛乳箱・電気の計器
  k.at([22 * f, 9.6, 1], [0, 0, 0], 1, () => { k.box(skin(0xc9a977, 0.8), [0.62, 1.7, 0.16], [0, 1.6, 0]); k.box(OLD(), [1.05, 1.5, 0.7], [0, -1.5, 0.3]); k.box(IRON(), [0.8, 0.12, 0.05], [0, -1.05, 0.67]); if (v % 2 === 0) { k.box(skin(0xd9c98a, 0.6), [1.1, 1.2, 0.9], [0, -4.4, 0.4]); k.box(skin(0x3a6a8c, 0.6), [1.14, 0.3, 0.94], [0, -3.7, 0.4]); } });
  k.at([-26.3 * f, 12.6, 1.1], [0, 0, 0], 1, () => { k.box(OLD(), [1.5, 2.4, 0.3], [0, 0, 0]); k.box(tel, [1.05, 1.7, 0.5], [0, 0, 0.2]); k.rod(IRON(), 0.4, 0.4, 0.1, [0, 0.28, 0.46], [Math.PI / 2, 0, 0], 18); k.rod(WHITE(), 0.32, 0.32, 0.1, [0, 0.28, 0.49], [Math.PI / 2, 0, 0], 18); k.bar(IRON(), [0, 1, 0], [0, 6, 0], 0.07, 5); });
  // 粽。去年の祭の、疫病よけ
  k.at([14.5 * f, 18, 1.6], [0, 0, 0], 1, () => { for (let i = 0; i < 9; i++) { const a = (i - 4) * 0.12; k.rod(STRAW(), 0.05, 0.13, 2.6, [Math.sin(a) * 1.4, -Math.cos(a) * 1.3, 0.1 * (i % 2)], [0, 0, a + Math.PI], 6); } k.box(WHITE(), [0.5, 0.8, 0.12], [0, -0.6, 0.24]); k.box(skin(0xa3271c), [0.9, 0.16, 0.3], [0, -0.3, 0.1]); });
  blind(k, (-15.4 + (v % 2) * 3) * f, 13, 6 + (v % 3) * 1.2); if (v % 3 !== 1) blind(k, (-1.4 + (v % 2) * 2) * f, 11, 5);
  // 足もとの鉢と、桶
  const e = 5.2; plant(k, [24.4 * f, 0, 3.4], (v % 3) as 0 | 1 | 2); plant(k, [21.8 * f, 0, 4.1], ((v + 1) % 3) as 0 | 1 | 2, 0.8); if (v % 2) { k.at([-20 * f, 0, e], [0, 0, 0], 1, () => { k.box(w, [11, 0.35, 3.4], [0, 3.4, 0]); for (const x of [-4.6, 4.6]) for (const z of [-1.2, 1.2]) k.box(w, [0.4, 3.4, 0.4], [x, 1.7, z]); plant(k, [3.6, 3.55, 0], 1, 0.7); plant(k, [-3.4, 3.55, 0.2], 2, 0.75); k.turn(WHITE(), [[0, 0], [0.4, 0], [0.55, 0.5], [0.5, 0.5]], [0, 3.6, 0.4]); }); } else k.at([-20.5 * f, 0, e], [0, 0, 0], 1, () => { const c = skin(0x8f8c84, 0.95); k.box(c, [5, 3.2, 2.8], [0, 1.6, 0]); k.box(skin(0x23302f, 0.1), [4.3, 0.05, 2.1], [0, 3.22, 0]); k.face(pic('bouka', 256, 128, (g) => { g.fillStyle = '#8f8c84'; g.fillRect(0, 0, 256, 128); yoko(g, '防火用水', 128, 64, 52, '#8c2a1e'); }), 4, 2, [0, 1.6, 1.42]); for (const s of [-1, 1]) k.at([s * 1.2, 3.3, 0], [0, 0, 0], 1, () => { k.turn(skin(0xa3271c, 0.45), [[0, 0], [0.6, 0], [0.85, 1.4], [0.9, 1.45]], undefined, undefined, 1, 16); k.ring(IRON(), 0.82, 0.04, [0, 1.4, 0], undefined, Math.PI, 14); }); });
  // 二階の物干しと、屋根の上の受像機の櫓
  if (v % 3 === 0) k.at([12 * f, 49, -14], [0, 0.4, 0], 1, () => { k.bar(tel, [0, -8, 0], [0, 6, 0], 0.13, 5); k.bar(tel, [-3, 5, 0], [3, 5, 0], 0.07, 4); for (let i = 0; i < 6; i++) k.bar(tel, [-2.8 + i * 1.1, 5, -1.6 + i * 0.12], [-2.8 + i * 1.1, 5, 1.6 - i * 0.12], 0.06, 4); });
}
/** 木の電柱。腕木・碍子・変圧器・足場釘・広告板・裸電球の街灯 */
function pole(k: Kit, x: number, ad: string, side = false) {
  k.at([x, 0, -46.6], [0, 0, 0.008 * Math.sin(x)], 1, () => {
    const w = OLD(), g = WHITE(); k.rod(w, 1, 0.68, 58, [0, 29, 0], undefined, 14); k.rod(skin(0x1c1a19, 0.9), 1.04, 1.02, 6, [0, 3, 0], undefined, 14); for (let y = 15; y < 50; y += 2.6) k.bar(IRON(), [0, y, 0], [(Math.round(y / 2.6) % 2 ? 1 : -1) * 1.7, y, 0], 0.09, 5);
    for (const [y, l] of [[54, 11], [49, 9]] as const) { k.box(w, [0.5, 0.6, l], [0.8, y, 0]); for (const s of [-1, 1]) k.bar(IRON(), [0.8, y - 2.4, 0], [0.8, y, s * l * 0.36], 0.08, 4); for (const z of [-0.44, -0.2, 0.2, 0.44]) k.turn(g, [[0.12, 0.3], [0.36, 0.4], [0.24, 0.7], [0.34, 0.85], [0.2, 1.2], [0, 1.25]], [0.8, y, z * l], undefined, 1, 10); }
    k.rod(skin(0x5d6462, 0.6), 1.5, 1.5, 4, [-1.6, 43, 1.7], undefined, 16); k.rod(skin(0x5d6462, 0.6), 1.62, 1.4, 0.4, [-1.6, 45.2, 1.7], undefined, 16); for (let i = 0; i < 8; i++) { const a = i * 0.785; k.box(skin(0x5d6462, 0.6), [0.14, 3, 0.5], [-1.6 + Math.cos(a) * 1.6, 43, 1.7 + Math.sin(a) * 1.6], [0, -a, 0]); }
    k.box(skin(0x9a7650, 0.8), [2, 9, 0.16], [0, 11.6, -1.05]); k.face(pic(`ad${ad}`, 200, 900, (c) => { c.fillStyle = '#23406e'; c.fillRect(0, 0, 200, 900); c.strokeStyle = '#efe6d0'; c.lineWidth = 8; c.strokeRect(12, 12, 176, 876); tate(c, ad, 100, 430, 132, '#efe6d0', 800, 1.12); c.fillStyle = '#7a4a2c'; for (const [q, r, z] of [[20, 30, 16], [176, 860, 22], [160, 40, 9], [30, 700, 8]] as const) { c.beginPath(); c.arc(q, r, z, 0, 7); c.fill(); } }, 0.35), 1.9, 8.8, [0, 11.6, -1.16], [0, Math.PI, 0]);
    // 鉾の前の一本だけは、灯を通りに沿わせる。見上げる視線を塞がない
    k.at([0, 0, 0], [0, side ? Math.PI / 2 : 0, 0], 1, () => { k.line(IRON(), [[0, 27, -0.6], [0, 28.4, -3], [0, 28, -5], [0, 27, -5.4]], 0.1); k.turn(skin(0x2f5a4a, 0.4), [[0.2, 0.5], [0.6, 0.4], [1.9, -0.5], [2, -0.6]], [0, 26.8, -5.4], undefined, 1, 24); k.ball(lit, 0.6, [0, 26.2, -5.4], [1, 1.2, 1]); });
  });
}
/** 丸い郵便ポスト */
function post(k: Kit, p: P3) {
  const r = skin(0xb3261a, 0.4), b = IRON(); k.at(p, [0, Math.PI, 0], 1, () => { k.turn(skin(0x3a3632, 0.9), [[0, 0], [2.3, 0], [2.3, 0.6], [2.05, 0.8]]); k.turn(r, [[2, 0.8], [2, 1.5], [1.8, 1.7], [1.8, 10], [2.15, 10.2], [2.2, 10.7], [2, 11], [1.75, 11.9], [1, 12.7], [0.3, 13], [0, 13.1]], undefined, undefined, 1, 32); k.box(b, [1.9, 0.3, 0.3], [0, 9.1, 1.72]); k.box(r, [2.3, 0.18, 0.7], [0, 9.45, 1.85], [0.3, 0, 0]);
    k.face(pic('post', 256, 256, (g) => { g.fillStyle = '#b3261a'; g.fillRect(0, 0, 256, 256); yoko(g, '郵便', 128, 128, 104, '#f3ead6'); }, 0.4), 1.7, 1.7, [0, 7.3, 1.83]); k.box(skin(0xe9e4d6), [1.2, 1.7, 0.06], [0, 4.6, 1.82]); k.ring(b, 0.2, 0.05, [0.85, 3, 1.68]); });
}
/** 実用自転車。太い荷台と、ロッドの制動 */
function bicycle(k: Kit, p: P3, r: number) {
  const b = skin(0x17191b, 0.35), c = skin(0xa9acac, 0.25), t = skin(0x1a1816, 0.95); k.at(p, [0.1, r, 0], 0.78, () => {
    for (const x of [-5.6, 5.6]) { k.ring(t, 3.3, 0.24, [x, 3.5, 0], undefined, undefined, 40); k.ring(c, 3.02, 0.09, [x, 3.5, 0], undefined, undefined, 36); for (let i = 0; i < 18; i++) { const a = i * 0.349; k.bar(c, [x, 3.5, i % 2 ? 0.2 : -0.2], [x + Math.cos(a) * 3, 3.5 + Math.sin(a) * 3, 0], 0.022, 3); } k.rod(c, 0.22, 0.22, 0.7, [x, 3.5, 0], [Math.PI / 2, 0, 0], 10); k.ring(b, 3.72, 0.14, [x, 3.5, 0], [0, 0, x > 0 ? 0.2 : 0.4], x > 0 ? 2.2 : 2.7, 24); }
    for (const [q, w] of [[[-5.6, 3.5, 0], [-1, 3.2, 0]], [[-1, 3.2, 0], [-2.2, 8.4, 0]], [[-5.6, 3.5, 0], [-1.9, 7.4, 0]], [[-1.9, 7.6, 0], [4, 8.4, 0]], [[-1, 3.2, 0], [4.1, 7.6, 0]], [[3.8, 9.6, 0], [5.6, 3.5, 0]]] as const) k.bar(b, q, w, 0.17, 8);
    k.ball(skin(0x4a2f1e, 0.5), 1, [-2.4, 8.9, 0], [1.25, 0.3, 0.75]); k.line(c, [[3, 10, -2.2], [3.7, 10.1, -1.2], [3.8, 10, 0], [3.7, 10.1, 1.2], [3, 10, 2.2]], 0.11, 20, 6); for (const s of [-1, 1]) k.rod(t, 0.2, 0.2, 1, [2.7, 9.98, s * 2.4], [Math.PI / 2, 0.5, 0], 8); k.ring(c, 0.75, 0.1, [-1, 3.2, 0.25]); k.bar(c, [-1, 3.2, 0.4], [-0.2, 1.7, 0.4], 0.1, 5); k.box(t, [0.9, 0.2, 0.7], [-0.1, 1.6, 0.7]);
    k.box(b, [4.6, 0.16, 2.2], [-6.2, 7.6, 0]); for (const s of [-1, 1]) k.bar(b, [-7.6, 7.5, s * 0.9], [-5.6, 3.5, s * 0.3], 0.09, 5); k.box(skin(0x8b6a44, 0.85), [4.2, 2.2, 3], [-6.2, 8.8, 0]); for (const s of [-1, 1]) k.face(pic('okamochi', 128, 128, (g) => { weather(g, 128, 128, '#8b6a44'); yoko(g, '豆腐', 64, 64, 46, '#1d1611'); }), 2.4, 2, [-6.2, 8.8, s * 1.52], [0, s > 0 ? 0 : Math.PI, 0]); k.add(new THREE.ConeGeometry(0.5, 0.6, 14), c, [4.6, 8.5, 0], [0, 0, 1.5]); k.bar(b, [-5.6, 3.5, 0.4], [-6.6, 0.2, 1.2], 0.1, 5); });
}
const TRADE = ['白生地問屋', '京扇子老舗', '松居商店', '筆墨硯紙', '京御菓子司'], NEAR = [[-110, 1, '京表具処'], [110, 2, '荒物雑貨'], [-55.2, 2, '伊勢屋豆腐'], [55.2, 3, '千枚漬所']] as const;
/** 通りぜんたいの小物。素材ごとに一つへまとめ、描く回数は十数回で済ませる */
function whole(k: Kit) {
  const stone = pic('slab', 256, 256, (g) => { g.fillStyle = '#8a867d'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 2600; i++) { g.fillStyle = ['rgba(255,255,255,.12)', 'rgba(0,0,0,.14)', 'rgba(120,96,70,.12)'][i % 3]!; g.fillRect((i * 97.3) % 256, (i * 61.7) % 256, 2, 2); } }), rnd = roll(12);
  // 敷石は一枚ずつ、わずかに高さと色が違う
  for (const z of [-47, STREET.far + 7]) for (let x = -130; x < 130; x += 4.3) k.box(rnd() > 0.45 ? stone : skin(rnd() > 0.5 ? 0x77736b : 0x8e897f, 0.92), [4.14, 0.3, 3.1], [x + 2.1, -0.06 + rnd() * 0.05, z], [0, (rnd() - 0.5) * 0.02, 0]);
  [-88, -26, 37, 99].forEach((x, i) => pole(k, x, ['御仕立物', '質', '骨接ぎ', '活版印刷'][i]!, i === 2));
  const wire = skin(0x17181a, 0.8); for (const [y, l] of [[55.2, 11], [50.2, 9]] as const) for (const z of [-0.44, -0.2, 0.2, 0.44]) [[-151, -88], [-88, -26], [-26, 37], [37, 99], [99, 162]].forEach(([a, b], i) => k.sag(wire, [a! + 0.8, y, -46.6 + z * l], [b! + 0.8, y, -46.6 + z * l], 2 + 0.5 * Math.sin(i + z * 9), 0.055)); [[-26, -26, -38], [37, 30, -38], [37, 44, -97], [-26, -40, -97], [-88, -70, -97], [99, 84, -97]].forEach(([a, b, z]) => k.sag(wire, [a! + 0.8, 49, -46.6 + (z! < -60 ? -3 : 3)], [b!, 36, z!], 2.4, 0.055));
  post(k, [30.2, 0, -43]);
  for (const [x, z] of [[-9, -64], [46, -78], [-70, -60]] as const) { k.rod(IRON(), 3.1, 3.1, 0.12, [x, 0.02, z], undefined, 36); for (let r = 0.6; r < 3; r += 0.55) k.ring(skin(0x3a3c3f, 0.45), r, 0.09, [x, 0.08, z], [Math.PI / 2, 0, 0], undefined, 28); }
  NEAR.forEach(([x, v, t]) => k.at([x, 0, ROOM.front - 0.6], [0, Math.PI, 0], 1, () => dress(k, v, t, false))); TRADE.forEach((t, v) => { if (v !== 2) k.at([(v - 2) * 54, 0, STREET.far], [0, 0, 0], 1, () => dress(k, v, t, false)); });
}
/** 店の表まわり。戸口から見える分だけ */
function front(k: Kit) {
  k.at([0, 0, ROOM.front - 0.6], [0, Math.PI, 0], 1, () => {
    const w = WOOD(); plant(k, [-12.4, 0, 5.4], 0, 1.05); plant(k, [-15.2, 0, 5.8], 1, 0.85); plant(k, [-17.6, 0, 5.2], 2, 0.9); plant(k, [12, 4.1, 5.4], 2, 0.6);
    // 床几に、煙草盆と団扇。下に水桶
    k.at([18, 4.1, 5.2], [0, 0, 0], 1, () => { k.box(skin(0xa3271c, 0.95), [8, 0.08, 4.04], [1.4, 0.04, 0]); k.box(w, [2, 0.9, 1.6], [3.4, 0.5, 0]); k.turn(skin(0x3f5a56, 0.4), [[0, 0], [0.4, 0], [0.45, 0.6], [0.4, 0.6]], [3.1, 0.95, 0]); k.at([-0.6, 0.12, 0.6], [-Math.PI / 2 + 0.05, 0, 0.5], 1, () => { k.add(new THREE.CircleGeometry(1.05, 24), pic('uchiwa', 128, 128, (g) => { g.fillStyle = '#efe6d0'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#23477f'; for (let i = 0; i < 6; i++) { g.beginPath(); g.ellipse(64 + Math.cos(i) * 26, 60 + Math.sin(i * 1.9) * 26, 15, 6, i, 0, 7); g.fill(); } }), [0, 1.2, 0]); k.rod(STRAW(), 0.1, 0.1, 1.6, [0, -0.5, 0], undefined, 6); }); });
    k.at([11.8, 0, 6.2], [0, 0.5, 0], 1, () => { k.turn(skin(0xa07a4c, 0.8), [[0, 0.1], [1.05, 0], [1.25, 2], [1.1, 2], [1.02, 0.4]], undefined, undefined, 1, 20); for (const y of [0.5, 1.5]) k.ring(skin(0xb98d42, 0.4), 1.12 + y * 0.09, 0.06, [0, y, 0], [Math.PI / 2, 0, 0], undefined, 20); k.rod(skin(0x2c3c40, 0.05), 1.05, 1.05, 0.05, [0, 1.55, 0], undefined, 20); k.bar(STRAW(), [0.3, 1.2, 0], [2.4, 3.4, 0.4], 0.09, 6); });
    // 戸口の粽と、盛り塩と、暖簾の竿受け
    k.at([0, 18.4, 1.8], [0, 0, 0], 1.1, () => { for (let i = 0; i < 9; i++) { const a = (i - 4) * 0.12; k.rod(STRAW(), 0.05, 0.13, 2.6, [Math.sin(a) * 1.4, -Math.cos(a) * 1.3, 0.1 * (i % 2)], [0, 0, a + Math.PI], 6); } k.box(WHITE(), [0.5, 0.8, 0.12], [0, -0.6, 0.24]); k.box(skin(0xa3271c), [0.9, 0.16, 0.3], [0, -0.3, 0.1]); });
    for (const s of [-1, 1]) { k.rod(skin(0x33302c), 0.7, 0.6, 0.16, [s * 8.6, 0.72, 3], undefined, 18); k.add(new THREE.ConeGeometry(0.46, 0.8, 18), WHITE(), [s * 8.6, 1.2, 3]); }
    k.box(OLD(), [1.05, 1.5, 0.7], [9.9, 7.6, 1.6]); k.box(IRON(), [0.8, 0.12, 0.05], [9.9, 8, 1.98]); k.box(skin(0xc9a977, 0.8), [0.7, 1.9, 0.16], [9.9, 11, 1.4]);
    k.face(pic('machi', 128, 512, (g) => { g.fillStyle = '#e9e4d6'; g.fillRect(0, 0, 128, 512); g.strokeStyle = '#23406e'; g.lineWidth = 7; g.strokeRect(6, 6, 116, 500); tate(g, '新町通上ル', 64, 256, 78, '#23406e', 800, 1.12); }, 0.35), 1.3, 5.2, [26.8, 12.4, 1.34]);
  }); bicycle(k, [20.6, 0, -43.4], 0.05);
}

/* ---- 人 ---- */
/** 同じ柄でも、染めの色みを一人ずつずらす */
const TINT = [0xffffff, 0xffe2d2, 0xd6e6f4, 0xeef0d2, 0xe6d4e8].map((c) => new THREE.Color(c));
export interface Body { p: P3; dir: number; pace: number; look: number; /** 背丈と、布の色みの違い */ tall: number; tint: number; /** 屋根の下にいて、傘を差さない */ roof?: boolean }
/** 人出。ふだんは数人、宵山は通りが人で埋まる。座敷と鉾の前は、見る者のために空けておく */
const cast = (n: number, fest: boolean): readonly Body[] => { const r = roll(fest ? 31 : 8), own = (i: number) => ({ tall: 0.96 + 0.08 * ((i * 0.618) % 1), tint: (i * 5 + Math.floor(i / LOOKS.length)) % TINT.length }); return Array.from({ length: n }, (_, i): Body => { const still = fest && i % 5 > 2, dir = r() > 0.5 ? 1 : -1; if (!still) return { p: [r() * 260, 0, -49.5 - (i % 4) * 2.6 - r()], dir, pace: 1.6 + r() * 1.5, look: i % LOOKS.length, ...own(i) }; const far = i % 2; return { p: [far ? 26 + r() * 22 : 48 + r() * 26, 0, far ? -87 + r() * 6 : -50.4 - r() * 1.8], dir: (far ? 0 : Math.PI / 2) + r() * 0.9 - 0.45, pace: 0, look: (i * 3 + 1) % LOOKS.length, ...own(i) }; }); };
/** 差していない傘。潰して隠す */
const FOLDED = new THREE.Matrix4().makeScale(0, 0, 0);
export function Crowd({ at, who }: { /** 組んだ場所のずれ */ at?: P3; who?: readonly Body[] }) {
  const q = useSettings().quality, night = useSel((s) => s.view === 'street'), title = useSel((s) => s.mode === 'title'), rainy = useSel((s) => s.today.weather === 'rain'), n = night ? (q === 'low' ? 14 : q === 'medium' ? 26 : 38) : title ? 6 : 3, bodies = useMemo(() => who ?? cast(n, night), [who, n, night]), root = useRef<THREE.Group>(null);
  const kinds = useMemo(() => LOOKS.map((_, i) => person(i)), []);
  useEffect(() => () => kinds.forEach((x) => { discard(x.body); discard(x.leg); discard(x.kasa); }), [kinds]);
  const sets = useMemo(() => kinds.map((x, i) => {
    const who = bodies.map((b, j) => [b, j] as const).filter(([b]) => b.look === i), of = (g: THREE.Group, per: number) => g.children.map((c) => { const m = c as THREE.Mesh, o = new THREE.InstancedMesh(m.geometry, m.material, Math.max(1, who.length * per)); o.count = who.length * per; o.frustumCulled = false; o.userData.look = i; o.userData.cloth = !!(m.material as THREE.Material).userData.cloth; if (o.userData.cloth) who.forEach(([b], n) => { for (let q = 0; q < per; q++) o.setColorAt(n * per + q, TINT[b.tint]!); }); return o; });
    return { who, x, body: of(x.body, 1), legs: of(x.leg, 2), kasa: of(x.kasa, 1) };
  }), [kinds, bodies]);
  const shade = useMemo(() => { const o = new THREE.InstancedMesh(new THREE.PlaneGeometry(6.4, 5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: dot(), color: 0x000000, transparent: true, opacity: 0.5, depthWrite: false }), bodies.length); o.frustumCulled = false; return o; }, [bodies]);
  useLayoutEffect(() => { const g = root.current!; const all = sets.flatMap((s) => [...s.body, ...s.legs, ...s.kasa]); all.forEach((o) => g.add(o)); g.add(shade); return () => { all.forEach((o) => { g.remove(o); o.dispose(); }); g.remove(shade); shade.geometry.dispose(); (shade.material as THREE.Material).dispose(); shade.dispose(); }; }, [sets, shade]);
  const o = useMemo(() => new THREE.Object3D(), []), l = useMemo(() => new THREE.Object3D(), []), leg = useMemo(() => new THREE.Matrix4(), []), eye = useMemo(() => ({ m: new THREE.Matrix4(), f: new THREE.Frustum(), s: new THREE.Sphere(new THREE.Vector3(), 13) }), []);
  useFrame(({ clock, camera }) => {
    eye.f.setFromProjectionMatrix(eye.m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const near = !who && store.pages[store.page]?.scene === 'hoko', t = settings().motion ? clock.elapsedTime : 12, wet = rainy && air.rain > 0.3;
    for (const s of sets) { let i = 0; s.who.forEach(([b, j]) => { const go = b.pace > 0, size = s.x.size * b.tall, step = (t * b.pace * 1.9) / size + j, x = go ? (((b.p[0] + b.dir * b.pace * t) % 260) + 260) % 260 - 130 : b.p[0]; o.position.set(x, STREET.y + (go ? 0.2 * Math.abs(Math.sin(step)) : 0.04 * Math.sin(t * 1.3 + j)), b.p[2]); o.rotation.set(0, go ? (b.dir * Math.PI) / 2 + 0.05 * Math.sin(step) : Math.PI / 2 + b.dir + 0.12 * Math.sin(t * 0.4 + j * 2), go ? 0.035 * Math.sin(step) : 0.012 * Math.sin(t * 0.9 + j)); o.scale.setScalar(near && go && x < 46 ? 0.0001 : size); o.updateMatrix(); // 画面の外にいる人は描かない。見えている人だけを前へ詰める
      eye.s.center.copy(o.position).y += 7; if (at) { eye.s.center.x += at[0]; eye.s.center.y += at[1]; eye.s.center.z += at[2]; } if (eye.f.intersectsSphere(eye.s) && o.scale.x > 0.01) {
      for (const m of s.body) { m.setMatrixAt(i, o.matrix); if (m.userData.cloth) m.setColorAt(i, TINT[b.tint]!); } if (wet) for (const m of s.kasa) m.setMatrixAt(i, b.roof ? FOLDED : o.matrix);
      // 足。踏んでいる間は、体が進むぶんだけ後ろへまっすぐ送り、地面を滑らせない。背の低い人ほど小刻みになる
      for (const q of [0, 1]) { const f = q ? 1 : -1, c = (step / (Math.PI * 2) + q * 0.5) % 1, back = c < 0.5, w = (c - 0.5) * Math.PI * 2, z = 0.827 * (back ? 1 - 4 * c : -Math.cos(w)); l.position.set(f * s.x.stance, s.x.hip + (go && !back ? 0.2 * Math.sin(w) : 0), 0); l.rotation.set(go ? -Math.asin(z / s.x.hip) : 0, go ? 0 : f * 0.16, 0); l.updateMatrix(); leg.multiplyMatrices(o.matrix, l.matrix); for (const m of s.legs) m.setMatrixAt(i * 2 + q, leg); }
      i++; }
       o.position.y = STREET.y + 0.32; o.rotation.set(0, o.rotation.y, 0); o.updateMatrix(); shade.setMatrixAt(j, o.matrix); }); for (const m of s.body) { m.count = i; if (m.instanceColor) m.instanceColor.needsUpdate = true; } for (const m of s.legs) m.count = i * 2; for (const m of s.kasa) m.count = wet ? i : 0; for (const m of [...s.body, ...s.legs, ...s.kasa]) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = m.visible; } } shade.instanceMatrix.needsUpdate = true;
  });
  return <group ref={root} />;
}
/** 打ち水の跡 */
function Splash() { const m = useMemo(() => new THREE.MeshStandardMaterial({ color: 0x17130f, map: dot(), transparent: true, opacity: 0.55, roughness: 0.12, depthWrite: false }), []), dry = useSel((s) => s.today.weather !== 'rain'); return dry ? <group>{([[-4, -48, 13, 5], [8, -52, 9, 4], [-16, -50, 8, 4], [40, -90, 12, 5], [-34, -88, 11, 4]] as const).map(([x, z, w, d], i) => <mesh key={i} material={m} position={[x, STREET.y + 0.24 + i * 0.004, z]} rotation-x={-Math.PI / 2} scale={[w * 2, d * 2, 1]}><planeGeometry /></mesh>)}</group> : null; }
export function Block() {
  const out = useSel((s) => s.mode === 'title' || s.view === 'street'), night = useSel((s) => s.view === 'street'), refused = useSel((s) => s.game?.keeps.find((q) => q.story === 'byobu')?.way === 'leave'), all = useMemo(() => build((k) => k.at([0, STREET.y, 0], [0, 0, 0], 1, () => whole(k)), false), []), near = useMemo(() => build((k) => k.at([0, STREET.y, 0], [0, 0, 0], 1, () => front(k)), false), []), over = useMemo(() => build((k) => k.at([0, STREET.y, STREET.far], [0, 0, 0], 1, () => dress(k, 2, TRADE[2]!, night && !refused)), false), [night, refused]);
  useEffect(() => () => discard(all), [all]); useEffect(() => () => discard(near), [near]); useEffect(() => () => discard(over), [over]); useFrame(() => { lit.emissiveIntensity = 0.1 + 3.2 * air.glow; });
  return <><primitive object={all} visible={out} /><primitive object={near} /><primitive object={over} /><Splash /><Crowd /></>;
}
