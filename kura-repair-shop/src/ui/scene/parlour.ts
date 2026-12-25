/** 宵山の座敷の設え。葭戸の向こうの庭、欄間、幔幕、敷物、結界、灯り、檜扇、香炉、反物。+z が通り、床は 3.92 */
import * as THREE from 'three';
import { canvasTex, board } from './textures';
import { roll, sheet, stuff, tate, type Kit } from './kit';
import type { P3 } from './places';
import { skin } from './Town';

const F = 3.92, TAU = Math.PI * 2;
export const GOLD = new THREE.MeshStandardMaterial({ color: 0xd9a441, metalness: 0.85, roughness: 0.36, emissive: 0x5a3608, emissiveIntensity: 0.35 }), FLAME = new THREE.MeshStandardMaterial({ color: 0xffe6b0, emissive: 0xffa040, emissiveIntensity: 4 });
/** 灯りを受けて透ける紙と、灯りのまわりの滲み */
export const SHADE = new THREE.MeshStandardMaterial({ color: 0xf0dcb4, emissive: 0xffa550, emissiveIntensity: 1.15, roughness: 0.95, side: THREE.DoubleSide });
/** 蝋燭の芯のある所 */
export const WICKS: readonly P3[] = [[16.5, F + 8.45, -12.5], [-14.6, F + 8.45, -12]];
/** 房。結び目と、金具、裾の広がる糸 */
export const tassel = (k: Kit, p: P3, m: THREE.Material, s = 1) => k.at(p, [0, 0, 0], s, () => { k.bar(m, [0, 1.6, 0], [0, 0, 0], 0.1, 5); k.ball(GOLD, 0.32, [0, 0, 0], 1, undefined, 8); k.turn(m, [[0.24, -0.2], [0.42, -0.5], [0.36, -0.8], [0.55, -3], [0, -3.02]], undefined, undefined, 1, 12); });
/** 透ける所のある、描いた面 */
const veils = new Map<string, THREE.MeshStandardMaterial>();
function veil(key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, o: { soft?: boolean; rough?: number; glow?: number } = {}) {
  let m = veils.get(key); if (m) return m; const t = canvasTex(board(w, h, draw)); m = new THREE.MeshStandardMaterial({ map: t, roughness: o.rough ?? 0.8, side: THREE.DoubleSide, ...(o.soft ? { transparent: true, depthWrite: false } : { alphaTest: 0.5 }), ...(o.glow ? { emissive: 0xffffff, toneMapped: true, emissiveMap: t, emissiveIntensity: o.glow } : {}) }); veils.set(key, m); return m;
}

/* ---- 襖・葭戸・庭 ---- */
const cloud = (g: CanvasRenderingContext2D, x: number, y: number, w: number, c: string) => { g.fillStyle = c; for (let i = 0; i < 5; i++) { g.beginPath(); g.ellipse(x + (i - 2) * w * 0.2, y + (i % 2) * 9, w * 0.24, 17 + (i % 3) * 5, 0, 0, TAU); g.fill(); } };
/** 襖。桐の唐紙に、金の霞と流水 */
const fusuma = () => sheet('fes-fusuma', 512, 800, (g) => {
  g.fillStyle = '#e4d9bf'; g.fillRect(0, 0, 512, 800); const r = roll(4); for (let i = 0; i < 1500; i++) { g.strokeStyle = `rgba(120,96,60,${0.05 + r() * 0.08})`; g.beginPath(); const x = r() * 512, y = r() * 800, a = r() * TAU; g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 14, y + Math.sin(a) * 14); g.stroke(); }
  g.fillStyle = 'rgba(178,146,82,.5)'; for (let j = 0; j < 9; j++) for (let i = 0; i < 5; i++) { const x = 60 + i * 100 + (j % 2) * 50, y = 60 + j * 88; for (const [dx, a] of [[-11, -0.7], [0, 0], [11, 0.7]] as const) { g.save(); g.translate(x + dx, y + Math.abs(dx) * 0.35); g.rotate(a); g.beginPath(); g.moveTo(0, 9); g.quadraticCurveTo(-11, 0, 0, -14); g.quadraticCurveTo(11, 0, 0, 9); g.fill(); g.restore(); for (let q = 0; q < 3; q++) { g.beginPath(); g.arc(x + dx, y - 15 - q * 5 + Math.abs(dx) * 0.5, 2 - q * 0.4, 0, TAU); g.fill(); } } }
  for (const [x, y, w] of [[90, 120, 300], [420, 210, 260], [60, 470, 280], [440, 560, 320]] as const) cloud(g, x, y, w, 'rgba(206,166,78,.34)'); for (let q = 0; q < 6; q++) { g.strokeStyle = `rgba(66,88,104,${0.46 - q * 0.04})`; g.lineWidth = 2.4; g.beginPath(); for (let x = 0; x <= 512; x += 8) { const y = 660 + q * 19 + 9 * Math.sin(x * 0.0245 + q * 0.9) + 4 * Math.sin(x * 0.049 + q); if (x) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke(); }
}, 0.85);
/** 葭。細い茎を隙間を空けて並べ、横糸で編む */
const reed = () => veil('fes-reed', 512, 512, (g) => { g.clearRect(0, 0, 512, 512); const r = roll(9); for (let x = 0; x < 512; x += 12) { const c = 104 + r() * 50; g.fillStyle = `rgba(${c},${c * 0.79},${c * 0.45},.92)`; g.fillRect(x, 0, 4.6, 512); g.fillStyle = 'rgba(255,240,200,.25)'; g.fillRect(x + 1, 0, 1.2, 512); g.fillStyle = 'rgba(60,40,16,.6)'; for (let q = 0; q < 3; q++) g.fillRect(x, r() * 512, 5.4, 3); } g.fillStyle = 'rgba(74,54,28,.95)'; for (const y of [64, 192, 320, 448]) g.fillRect(0, y, 512, 4); }, { soft: true });
/** 灯の入った、夜の坪庭 */
const night = () => veil('fes-garden', 768, 768, (g) => {
  const r = roll(17), s = g.createLinearGradient(0, 0, 0, 768); s.addColorStop(0, '#0c1720'); s.addColorStop(0.6, '#16281f'); s.addColorStop(1, '#0d150e'); g.fillStyle = s; g.fillRect(0, 0, 768, 768); const l = g.createRadialGradient(380, 470, 0, 380, 470, 400); l.addColorStop(0, 'rgba(255,196,104,.62)'); l.addColorStop(0.4, 'rgba(190,150,70,.26)'); l.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = l; g.fillRect(0, 0, 768, 768);
  // 土塀と、葉の重なり
  g.fillStyle = 'rgba(150,120,80,.2)'; g.fillRect(0, 250, 768, 260); g.fillStyle = 'rgba(8,10,8,.8)'; for (let x = 0; x < 768; x += 34) { g.beginPath(); g.arc(x + 17, 250, 15, 0, TAU); g.fill(); } g.fillRect(0, 226, 768, 22);
  for (let i = 0; i < 900; i++) { const x = r() * 768, y = 40 + r() * 330 + Math.abs(x - 384) * 0.3, a = r() * TAU, near = 1 - Math.min(1, Math.hypot(x - 380, y - 470) / 420), v = 0.25 + near; g.fillStyle = `rgba(${40 + 120 * v * near},${66 + 100 * v * 0.7},${40 + 30 * v},.75)`; g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.ellipse(0, 0, 12 + r() * 9, 3, 0, 0, TAU); g.fill(); g.restore(); }
  for (let i = 0; i < 500; i++) { const x = r() * 768, y = 590 + r() * 178, near = 1 - Math.min(1, Math.abs(x - 380) / 400); g.fillStyle = `rgba(${50 + 80 * near},${80 + 70 * near},${36 + 20 * near},.6)`; g.beginPath(); g.ellipse(x, y, 16 * r() + 4, 5, 0, 0, TAU); g.fill(); }
}, { glow: 1.7, rough: 1 });
/** 両脇だけ襖を外して葭戸を入れ、灯の入った庭を透かす */
function walls(k: Kit) {
  const lac = skin(0x17120f, 0.35), beam = skin(0x5a3b26, 0.65), moss = stuff(0x3d5a2c, 1), stone = stuff(0x8b8a80, 0.95), r = roll(6);
  for (let i = 0; i < 4; i++) { const x = -12.9 + i * 8.6, z = -25.4 + (i % 2) * 0.26; k.face(fusuma(), 8.5, 13.2, [x, F + 6.7, z]); for (const s of [-1, 1]) k.box(lac, [0.24, 13.4, 0.22], [x + s * 4.24, F + 6.7, z]); for (const y of [0.1, 13.3]) k.box(lac, [8.6, 0.24, 0.22], [x, F + y, z]); const h = x + (i % 2 ? -3.4 : 3.4); k.ring(GOLD, 0.36, 0.06, [h, F + 5.8, z + 0.05], undefined, undefined, 18); k.rod(lac, 0.33, 0.33, 0.04, [h, F + 5.8, z + 0.03], [Math.PI / 2, 0, 0], 18); k.ball(GOLD, 0.09, [h, F + 5.8, z + 0.06], [1, 1, 0.4], undefined, 6); }
  for (const s of [-1, 1]) {
    k.box(beam, [0.7, 16, 0.7], [s * 13.3, 12, -21.4]); k.box(skin(0xc7b38a, 0.95), [0.3, 16, 4], [s * 13.3, 12, -23.6]); k.face(night(), 12, 15, [s * 19.4, F + 7.2, -25.55]); k.box(moss, [12, 0.5, 4], [s * 19.4, F + 0.1, -23.7]);
    // 石灯籠。火袋に灯
    k.at([s * 19.2, F + 0.3, -24.4], [0, 0.2 * s, 0], 0.92, () => { k.rod(stone, 1, 1.15, 0.5, [0, 0.25, 0], undefined, 6); k.rod(stone, 0.42, 0.52, 3, [0, 2, 0], undefined, 14); k.ring(stone, 0.48, 0.09, [0, 2, 0], [Math.PI / 2, 0, 0], undefined, 14); k.rod(stone, 1.15, 0.7, 0.5, [0, 3.75, 0], undefined, 6); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; k.box(stone, [0.24, 1.2, 0.24], [Math.cos(a) * 0.7, 4.6, Math.sin(a) * 0.7], [0, -a, 0]); } k.rod(FLAME, 0.5, 0.5, 1.05, [0, 4.6, 0], undefined, 8); k.turn(stone, [[0, 6.3], [0.4, 6.15], [1.05, 5.6], [1.6, 5.3], [1.55, 5.15], [0, 5.2]], undefined, undefined, 1, 6); k.ball(stone, 0.34, [0, 6.55, 0], [1, 1.3, 1], undefined, 8); });
    // 竹と、裾の羊歯
    for (let i = 0; i < 4; i++) { const x = s * (15.2 + i * 2.7 + r()), z = -24.6 + r() * 1.4, b = stuff([0x6f8f4a, 0x86a05a][i % 2]!, 0.45), lean = (r() - 0.5) * 0.8; k.rod(b, 0.15, 0.17, 15, [x + lean / 2, F + 7.4, z], [0, 0, -lean / 15], 8); for (let q = 0; q < 6; q++) k.ring(stuff(0xb9c08a, 0.6), 0.17, 0.035, [x + (lean * q) / 7, F + 1.6 + q * 2.2, z], [Math.PI / 2, 0, 0], undefined, 8); for (let q = 0; q < 16; q++) { const a = r() * TAU, y = F + 6 + r() * 7.5; k.ball(stuff([0x587a3a, 0x7c9a4c][q % 2]!, 0.7), 0.5, [x + Math.cos(a) * 0.9, y, z + Math.sin(a) * 0.4], [1.25, 0.05, 0.2], [0.3, a, -0.5 - r() * 0.5], 6); } }
    for (let j = 0; j < 3; j++) for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI + 0.17, x = s * (15.6 + j * 3.7); k.line(stuff(0x5f8a3e, 0.8), [[x, F + 0.3, -22.9], [x + Math.cos(a) * 0.9, F + 1.2 + Math.sin(a) * 0.5, -22.8], [x + Math.cos(a) * 1.7, F + 0.9 + Math.sin(a) * 0.7, -22.6]], 0.07, 6, 4); }
    // 葭戸。腰に竪板、中ほどに横桟
    for (let i = 0; i < 2; i++) { const x = s * (16.6 + i * 6), z = -21.3 + i * 0.22; k.face(reed(), 5.7, 9.6, [x, F + 8.2, z]); for (const q of [-1, 1]) k.box(beam, [0.3, 13.4, 0.22], [x + q * 2.9, F + 6.7, z]); for (const y of [0.15, 3.3, 6, 10.4, 13.3]) k.box(beam, [6, y === 6 || y === 10.4 ? 0.14 : 0.32, 0.22], [x, F + y, z]); for (let q = -2; q <= 2; q++) k.box(beam, [1.1, 3, 0.1], [x + q * 1.13, F + 1.75, z], undefined, 5); k.ring(GOLD, 0.26, 0.05, [x - s * (i ? 2.4 : -2.4), F + 5, z + 0.12], undefined, undefined, 14); }
  }
  k.box(beam, [27.2, 0.9, 0.7], [0, F + 13.9, -25.2]); for (const s of [-1, 1]) { k.box(beam, [12.6, 0.9, 0.7], [s * 19.4, F + 13.9, -21.2]); k.box(beam, [0.5, 0.9, 22], [s * 25.6, F + 13.9, -11]); k.box(beam, [0.9, 17, 0.9], [s * 25.4, 12.2, -21.2]); k.box(beam, [0.9, 17, 0.9], [s * 25.4, 12.2, -1.2]); }
  // 釘隠し。六葉の金具
  for (const [x, z] of [[-13.3, -20.8], [13.3, -20.8], [-24.9, -20.8], [24.9, -20.8], [-8.6, -24.8], [0, -24.8], [8.6, -24.8]] as const) { for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; k.ball(GOLD, 0.2, [x + Math.cos(a) * 0.26, F + 13.9 + Math.sin(a) * 0.26, z], [1.25, 0.8, 0.3], [0, 0, a], 6); } k.ball(GOLD, 0.15, [x, F + 13.9, z + 0.07], [1, 1, 0.7], undefined, 8); }
  // 腰貼りの反故紙
  for (const s of [-1, 1]) k.face(sheet('fes-koshi', 1024, 128, (g) => { const q = roll(7); g.fillStyle = '#cbb991'; g.fillRect(0, 0, 1024, 128); for (let i = 0; i < 9; i++) { g.fillStyle = `rgba(250,238,206,${0.1 + q() * 0.16})`; g.fillRect(i * 114, 0, 112, 128); g.fillStyle = 'rgba(50,36,24,.28)'; for (let c = 0; c < 6; c++) for (let y = 12; y < 112; y += 8 + q() * 8) g.fillRect(i * 114 + 12 + c * 16, y, 2 + q() * 3, 3 + q() * 5); } }), 20, 3.2, [s * 25.6, F + 1.7, -11], [0, -s * Math.PI / 2, 0]);
  for (let x = -22; x <= 22; x += 5.5) k.box(beam, [0.4, 0.34, 26], [x, 20.2, -13]);
}
/* ---- 欄間・幔幕 ---- */
/** 欄間。波に千鳥の透かし彫り。二枚を少しずらして厚みを見せる */
const waves = (g: CanvasRenderingContext2D, line: string, fill: string) => {
  g.clearRect(0, 0, 1024, 256); g.lineCap = 'round'; for (let j = 0; j < 4; j++) for (let i = -1; i < 9; i++) { const x = i * 128 + (j % 2) * 64, y = 128 + j * 40; g.fillStyle = fill; g.beginPath(); g.arc(x + 64, y + 30, 62, Math.PI, 0); g.lineTo(x + 116, y + 30); g.arc(x + 64, y + 30, 50, 0, Math.PI, true); g.fill(); g.strokeStyle = line; g.lineWidth = 7; for (const q of [34, 18]) { g.beginPath(); g.arc(x + 64, y + 30, q, Math.PI, 0); g.stroke(); } }
  g.fillStyle = fill; for (const [x, y, s] of [[180, 76, 1], [330, 46, 0.8], [560, 84, 1.1], [700, 44, 0.8], [880, 74, 1]] as const) { g.save(); g.translate(x, y); g.scale(s, s); g.beginPath(); g.ellipse(0, 0, 27, 17, -0.2, 0, TAU); g.fill(); g.beginPath(); g.arc(24, -12, 12, 0, TAU); g.fill(); g.beginPath(); g.moveTo(34, -14); g.lineTo(50, -9); g.lineTo(34, -6); g.fill(); g.beginPath(); g.moveTo(-4, -4); g.quadraticCurveTo(-30, -48, -56, -42); g.quadraticCurveTo(-34, -20, -20, 6); g.fill(); g.restore(); } g.fillRect(0, 0, 1024, 12); g.fillRect(0, 244, 1024, 12);
};
function ranma(k: Kit) { const a = veil('fes-ranma', 1024, 256, (g) => waves(g, '#c08a52', '#a8713e'), { rough: 0.6 }), b = veil('fes-ranma2', 1024, 256, (g) => waves(g, '#4a2d1a', '#3c2415'), { rough: 0.8 }), beam = skin(0x5a3b26, 0.65); for (let i = 0; i < 3; i++) { const x = -8.9 + i * 8.9; k.face(b, 8.5, 2.3, [x, F + 15.5, -25.2]); k.face(a, 8.5, 2.3, [x, F + 15.5, -25]); for (const s of [-1, 1]) k.box(beam, [0.24, 2.5, 0.34], [x + s * 4.36, F + 15.5, -25]); } for (const s of [-1, 1]) { k.face(b, 11.6, 2.3, [s * 19.4, F + 15.5, -21.2]); k.face(a, 11.6, 2.3, [s * 19.4, F + 15.5, -21]); } }
/** 定紋を染めた幔幕。五つの縫い合わせ、乳と絞りの紐、房 */
const maku = () => sheet('fes-maku', 2048, 176, (g) => {
  g.fillStyle = '#4b2350'; g.fillRect(0, 0, 2048, 176); for (let y = 0; y < 176; y += 3) { g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(0, y, 2048, 1); } for (let x = 0; x < 2048; x += 4) { g.fillStyle = 'rgba(0,0,0,.07)'; g.fillRect(x, 0, 1, 176); }
  for (let x = 128; x < 2048; x += 256) { g.fillStyle = 'rgba(20,4,24,.5)'; g.fillRect(x, 0, 3, 176); g.fillStyle = 'rgba(255,230,255,.12)'; g.fillRect(x + 3, 0, 2, 176); } g.fillStyle = '#e9dfca'; g.fillRect(0, 0, 2048, 9); g.fillStyle = 'rgba(233,223,202,.85)'; g.fillRect(0, 164, 2048, 5);
  for (let i = 0; i < 4; i++) { const x = 256 + i * 512; g.fillStyle = '#efe6d2'; g.beginPath(); g.arc(x, 86, 60, 0, TAU); g.fill(); g.fillStyle = '#4b2350'; g.beginPath(); g.arc(x, 86, 52, 0, TAU); g.fill(); g.strokeStyle = '#efe6d2'; g.lineWidth = 2; g.beginPath(); g.arc(x, 86, 47, 0, TAU); g.stroke(); tate(g, '松', x, 89, 70, '#efe6d2', 800); }
}, 0.9);
function curtain(k: Kit) {
  const bamboo = skin(0xa98f4f, 0.5), white = stuff(0xe9dfca, 0.8), violet = stuff(0x6a2a5e, 0.7), cord = stuff(0xb5452f, 0.7); k.at([0, 0, 0.9], [0, 0, 0], 1, () => {
    const g = new THREE.PlaneGeometry(50, 3.8, 160, 8), a = g.attributes.position!; for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), t = (1.9 - y) / 3.8, d = Math.abs((((x + 25) / 12.5) % 1) - 0.5) * 2; a.setY(i, y + t * 1.7 * d ** 5 - 0.07 * t * Math.cos(x * 1.9)); a.setZ(i, (0.16 * Math.sin(x * 2.4) + 0.09 * Math.sin(x * 5.3 + 1)) * t * (1 + 1.4 * d ** 6)); } g.computeVertexNormals(); k.add(g, maku(), [0, 17.7, 0]);
    k.rod(bamboo, 0.16, 0.16, 51, [0, 19.9, 0], [0, 0, Math.PI / 2], 8); for (let x = -24.4; x < 25; x += 1.63) { k.box(white, [0.3, 0.7, 0.05], [x, 19.75, 0.17]); k.box(white, [0.3, 0.05, 0.36], [x, 20.08, 0]); }
    for (const x of [-25, -12.5, 0, 12.5, 25]) { for (let i = 0; i < 7; i++) k.ball(i % 2 ? white : cord, 0.17, [x + (i % 2 ? 0.04 : -0.04), 19.6 - i * 0.2, 0.3], [1, 0.7, 1], [0, 0, 0.5], 6); for (const s of [-1, 1]) k.line(cord, [[x, 18.4, 0.34], [x + s * 0.55, 18.7, 0.4], [x + s * 0.7, 18.3, 0.42], [x, 18.3, 0.4]], 0.07, 12, 5); tassel(k, [x, 18.1, 0.35], violet, 0.75); k.rod(GOLD, 0.3, 0.34, 0.2, [x, 17.82, 0.35], undefined, 10); }
  });
}
/* ---- 敷物・結界 ---- */
/** 紋縁。白地に黒の丸紋 */
const heri = (n: number) => sheet(`fes-heri${n}`, 1024, 32, (g) => { g.fillStyle = '#17191c'; g.fillRect(0, 0, 1024, 32); const w = 1024 / n; for (let i = 0; i < n; i++) { g.fillStyle = '#d8d2c0'; g.beginPath(); g.ellipse((i + 0.5) * w, 16, w * 0.33, 11, 0, 0, TAU); g.fill(); g.fillStyle = '#17191c'; g.beginPath(); g.ellipse((i + 0.5) * w, 16, w * 0.12, 4, 0, 0, TAU); g.fill(); } }, 0.9);
/** 緞通。雷文の縁に、蟹牡丹を並べる */
const carpet = () => sheet('fes-dantsu', 1024, 256, (g) => {
  g.fillStyle = '#d9cba6'; g.fillRect(0, 0, 1024, 256); g.fillStyle = '#25406b'; g.fillRect(12, 12, 1000, 232); g.fillStyle = '#d9cba6'; g.fillRect(40, 40, 944, 176); g.strokeStyle = '#d9cba6'; g.lineWidth = 3; const key = (x: number, y: number) => { g.strokeRect(x + 4, y + 4, 16, 16); g.strokeRect(x + 9, y + 9, 6, 6); }; for (let x = 14; x < 1000; x += 25) { key(x, 14); key(x, 218); } for (let y = 40; y < 210; y += 25) { key(14, y); key(986, y); }
  for (let i = 0; i < 7; i++) { const x = 112 + i * 133, y = 128; for (let q = 0; q < 8; q++) { const a = (q / 8) * TAU; g.fillStyle = q % 2 ? '#25406b' : '#b4543c'; g.beginPath(); g.ellipse(x + Math.cos(a) * 26, y + Math.sin(a) * 26, 19, 13, a, 0, TAU); g.fill(); } g.fillStyle = '#e8cf8e'; g.beginPath(); g.arc(x, y, 15, 0, TAU); g.fill(); g.strokeStyle = '#25406b'; g.lineWidth = 6; for (const sx of [-1, 1]) for (const sy of [-1, 1]) { g.beginPath(); g.arc(x + sx * 46, y + sy * 46, 19, sx > 0 ? 0 : Math.PI, sx > 0 ? Math.PI * 1.4 : Math.PI * 2.4); g.stroke(); } }
  const r = roll(3); for (let i = 0; i < 9000; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,250,230,.09)' : 'rgba(0,0,0,.1)'; g.fillRect(r() * 1024, r() * 256, 2, 5); }
}, 1);
function floor(k: Kit) {
  const flat: P3 = [-Math.PI / 2, 0, 0], side: P3 = [-Math.PI / 2, 0, Math.PI / 2]; for (const x of [-17.3, 0, 17.3]) for (const e of [-0.28, 0.28]) k.face(heri(26), 20, 0.5, [x + e, F + 0.02, -11], side); for (const z of [-1, -11, -21]) k.face(heri(68), 52, 0.5, [0, F + 0.022, z], flat);
  // 毛氈の縁の縫いと、香炉の前の緞通。両端に房
  const seam = stuff(0xc9a24a, 0.7); for (const s of [-1, 1]) k.box(seam, [43.4, 0.02, 0.09], [0, F + 0.15, -13 + s * 6.2]); k.box(stuff(0xcbbd98, 1), [22, 0.12, 4.9], [0, F + 0.2, -9.3]); k.face(carpet(), 22, 4.9, [0, F + 0.27, -9.3], flat); for (const s of [-1, 1]) for (let i = 0; i < 26; i++) k.bar(stuff(0xe6dabb, 1), [s * 11, F + 0.2, -11.6 + i * 0.185], [s * (11.75 + (i % 3) * 0.08), F + 0.17, -11.58 + i * 0.185], 0.035, 4);
  // 結界の青竹。節と、棕櫚縄の結び
  const bamboo = skin(0x9aa052, 0.4), node = skin(0x6f7436, 0.6), rope = stuff(0x33241a, 1), r = roll(11); for (let x = -24; x <= 24; x += 8) { k.rod(bamboo, 0.24, 0.24, 2.1, [x, F + 1.05, -1.8], undefined, 12); k.rod(stuff(0xd9cfa0, 0.7), 0.2, 0.2, 0.03, [x, F + 2.11, -1.8], undefined, 12); k.ring(node, 0.245, 0.03, [x, F + 1.35, -1.8], [Math.PI / 2, 0, 0], undefined, 12); }
  for (const y of [0.9, 1.8]) { k.rod(bamboo, 0.2, 0.2, 49.4, [0, F + y, -1.55], [0, 0, Math.PI / 2], 12); for (let x = -23.5 + r() * 2; x < 24.5; x += 2.5 + r() * 0.7) k.ring(node, 0.205, 0.032, [x, F + y, -1.55], [0, Math.PI / 2, 0], undefined, 12); for (let x = -24; x <= 24; x += 8) { for (const s of [-1, 1]) for (const d of [-0.05, 0.05]) k.ring(rope, 0.3, 0.035, [x + d, F + y, -1.68], [0, s * 0.8, 0], undefined, 12); k.ball(rope, 0.1, [x, F + y, -1.3], [1.3, 1, 0.8], undefined, 6); for (const s of [-1, 1]) k.bar(rope, [x, F + y, -1.3], [x + s * 0.22, F + y - 0.42, -1.26], 0.03, 4); } }
}
/* ---- 灯り ---- */
function lights(k: Kit) {
  const lac = skin(0x17120f, 0.35), wax = stuff(0xa3271c, 0.45);
  for (const [x, , z] of WICKS) k.at([x, F, z], [0, 0, 0], 1, () => { k.turn(lac, [[0, 0], [1.3, 0], [1.34, 0.14], [1.1, 0.26], [0.4, 0.5], [0.16, 1.2], [0.24, 1.5], [0.14, 1.8], [0.14, 3.2], [0.3, 3.4], [0.14, 3.6], [0.14, 6.2], [0.7, 6.44], [0.82, 6.62], [0.76, 6.64], [0.1, 6.56]], undefined, undefined, 1, 26); for (const [q, w] of [[1.33, 0.13], [0.82, 6.62], [0.3, 3.4]] as const) k.ring(GOLD, q, 0.03, [0, w, 0], [Math.PI / 2, 0, 0], undefined, 26);
    // 和蝋燭。上へ広がる櫨の蝋と、太い芯、垂れた蝋
    k.turn(wax, [[0.14, 6.6], [0.16, 7.1], [0.21, 7.8], [0.3, 8.26], [0.27, 8.32], [0, 8.26]], undefined, undefined, 1, 16); for (const [a, l] of [[0.4, 0.7], [2.3, 0.42], [4.4, 0.9]] as const) k.line(wax, [[Math.cos(a) * 0.29, 8.28, Math.sin(a) * 0.29], [Math.cos(a) * 0.27, 8.1 - l * 0.4, Math.sin(a) * 0.27], [Math.cos(a) * 0.23, 8.1 - l, Math.sin(a) * 0.23]], 0.045, 6, 5); k.rod(stuff(0x1a1410, 1), 0.05, 0.06, 0.3, [0, 8.4, 0], undefined, 6); });
  // 行灯。塗りの枠に、桟を透かす紙
  k.at([-15.2, F, -18.6], [0, 0.3, 0], 1, () => { k.box(lac, [2.7, 0.3, 2.7], [0, 0.35, 0]); for (const x of [-1, 1]) for (const z of [-1, 1]) { k.box(lac, [0.2, 6.4, 0.2], [x, 3.4, z]); k.box(lac, [0.3, 0.3, 0.3], [x * 1.1, 0.15, z * 1.1]); } for (let i = 0; i < 4; i++) k.at([0, 0, 0], [0, (i * Math.PI) / 2, 0], 1, () => { k.face(SHADE, 1.9, 3.9, [0, 4.4, 0.94]); for (const y of [2.4, 3.7, 5.1, 6.4]) k.box(lac, [2, y > 3 && y < 6 ? 0.07 : 0.16, 0.1], [0, y, 1]); for (const x of [-0.33, 0.33]) k.box(lac, [0.06, 4, 0.06], [x, 4.4, 1]); }); k.line(lac, [[-1, 6.6, 0], [-0.7, 7.4, 0], [0, 7.7, 0], [0.7, 7.4, 0], [1, 6.6, 0]], 0.07, 14, 6); });
}
/* ---- 檜扇・香炉・反物 ---- */
/** 檜扇。扇のように重なる葉と、赤い斑のある橙の花、蕾、しぼんだ花 */
function hiogi(k: Kit) {
  const lac = skin(0x17120f, 0.35), stem = skin(0x4a7a45, 0.6), petal = veil('fes-petal', 64, 128, (g) => { g.clearRect(0, 0, 64, 128); const q = g.createLinearGradient(0, 128, 0, 0); q.addColorStop(0, '#e9b04a'); q.addColorStop(0.35, '#ea7d2c'); q.addColorStop(1, '#e2682a'); g.fillStyle = q; g.beginPath(); g.moveTo(32, 128); g.bezierCurveTo(-6, 80, 2, 8, 32, 3); g.bezierCurveTo(62, 8, 70, 80, 32, 128); g.fill(); const r = roll(5); g.fillStyle = '#9c1f1a'; for (let i = 0; i < 22; i++) { const t = r(); g.beginPath(); g.ellipse(32 + (r() - 0.5) * 34, 24 + t * 78, 2.6, 3.6, 0, 0, TAU); g.fill(); } }, { rough: 0.7 });
  const blade = veil('fes-blade', 64, 256, (g) => { g.clearRect(0, 0, 64, 256); const q = g.createLinearGradient(0, 0, 64, 0); q.addColorStop(0, '#3f6b3b'); q.addColorStop(0.5, '#7fa869'); q.addColorStop(1, '#456f3f'); g.fillStyle = q; g.beginPath(); g.moveTo(14, 256); g.bezierCurveTo(-6, 130, 8, 50, 40, 0); g.bezierCurveTo(56, 60, 70, 140, 50, 256); g.fill(); g.strokeStyle = 'rgba(30,56,28,.5)'; g.lineWidth = 1.2; for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(14 + i * 6, 256); g.quadraticCurveTo(8 + i * 9, 120, 40, 4); g.stroke(); } }, { rough: 0.6 });
  k.at([20.4, F + 0.1, -11.4], [0, -0.3, 0], 1, () => {
    k.box(lac, [4.8, 0.26, 3.6], [0, 1.1, 0]); k.box(GOLD, [4.84, 0.05, 3.64], [0, 1, 0]); for (const x of [-2, 2]) for (const z of [-1.4, 1.4]) k.line(lac, [[x, 1, z], [x * 1.12, 0.6, z * 1.1], [x * 0.98, 0.25, z], [x * 1.14, 0.03, z * 1.12]], 0.13, 10, 6);
    // 染付の水盤
    k.turn(stuff(0xe6e8e4, 0.2, { coat: 0.8 }), [[0, 1.25], [1.2, 1.28], [1.6, 1.9], [1.5, 2.9], [1.62, 3.05], [1.45, 3.05], [1.3, 2.7]], undefined, undefined, 1, 26); for (const [r, y] of [[1.4, 1.55], [1.6, 2], [1.54, 2.7]] as const) k.ring(stuff(0x2a4a86, 0.3), r, 0.045, [0, y, 0], [Math.PI / 2, 0, 0], undefined, 26); k.rod(stuff(0x22302c, 0.05, { coat: 1 }), 1.36, 1.36, 0.03, [0, 2.75, 0], undefined, 20);
    const leaf = new THREE.PlaneGeometry(1, 1, 2, 6), a = leaf.attributes.position!; for (let i = 0; i < a.count; i++) { const t = a.getY(i) + 0.5; a.setZ(i, 0.1 * Math.abs(a.getX(i)) - 0.05 - 0.1 * t * t); a.setY(i, t); } leaf.computeVertexNormals(); for (const [x, y, z, s, t] of [[-0.7, 3, 0.2, 0.9, 0.2], [0.8, 3, -0.2, 1, -0.16], [0.1, 4.2, 0.1, 0.95, 0.02], [-0.2, 5.6, 0, 0.72, 0.1]] as const) { k.bar(stem, [x, 2.6, z], [x, y + 1.4, z], 0.1, 6); for (let i = -4; i <= 4; i++) k.add(leaf, blade, [x - i * 0.05, y + (4 - Math.abs(i)) * 0.12, z + 0.05 * (4 - Math.abs(i))], [0, 0, i * 0.2 + t], [0.85 * s, (4.9 - Math.abs(i) * 0.42) * s, 1]); }
    const flower = (x: number, y: number, z: number, s: number, tip: number) => k.at([x, y, z], [tip, 0.2 * x, x * 0.4], s, () => { const g = new THREE.PlaneGeometry(0.52, 1, 2, 4), p = g.attributes.position!; for (let i = 0; i < p.count; i++) { const t = p.getY(i) + 0.5; p.setY(i, t * 0.96); p.setZ(i, 0.24 * Math.sin(t * 2.2) - 0.08 * t); } g.computeVertexNormals(); for (let i = 0; i < 6; i++) k.add(g, petal, [0, 0, (i % 2) * 0.03], [0, 0, (i / 6) * TAU]); for (let i = 0; i < 3; i++) { const q = i * 2.09 + 0.4; k.bar(stuff(0xe8a63e, 0.6), [0, 0, 0.05], [Math.cos(q) * 0.2, Math.sin(q) * 0.2, 0.5], 0.025, 4); k.ball(stuff(0x7a2a1a, 0.7), 0.06, [Math.cos(q) * 0.2, Math.sin(q) * 0.2, 0.52], [1, 1, 1.6], undefined, 6); } k.bar(stuff(0xf0c060, 0.6), [0, 0, 0.05], [0, 0.06, 0.6], 0.04, 5); });
    for (const [x, y, z, s, t] of [[-1.7, 9.2, 0.7, 0.95, -0.2], [-0.4, 10.3, 0.6, 1, -0.3], [1.1, 9.9, 0.6, 1, -0.1], [2.3, 8.8, 0.5, 0.85, 0.1], [0.4, 8.6, 1, 0.9, 0.15]] as const) { k.line(stem, [[x * 0.25, 5.6, 0], [x * 0.7, 7.4, z * 0.5], [x, y, z]], 0.065, 10, 5); flower(x, y, z + 0.05, s, t); }
    for (const [x, y, z] of [[-1, 10.7, 0.5], [0.4, 11.3, 0.5], [1.8, 10.5, 0.5], [2.8, 9.7, 0.4], [-2.4, 9.8, 0.6]] as const) { k.line(stem, [[x * 0.6, 8, 0.2], [x * 0.9, y - 1, z], [x, y, z]], 0.045, 8, 4); k.ball(stuff(0xd9772e, 0.6), 0.15, [x, y + 0.2, z], [0.8, 2, 0.8], [0, 0, -x * 0.12], 8); k.ball(stem, 0.13, [x, y - 0.02, z], [0.9, 1.2, 0.9], undefined, 6); }
    for (const [x, y] of [[-1.3, 8.1], [1.7, 7.9]] as const) { k.line(stem, [[x * 0.4, 6.4, 0.2], [x, y, 0.7]], 0.045, 4, 4); for (let i = 0; i < 3; i++) k.ring(stuff(0xb8502a, 0.8), 0.13 - i * 0.02, 0.05, [x, y + 0.1 + i * 0.1, 0.7], [Math.PI / 2 + 0.2, 0, 0], undefined, 8); }
  });
}
function things(k: Kit) {
  const lac = skin(0x17120f, 0.35), jade = stuff(0x7fa396, 0.25, { coat: 0.7 }), silk = stuff(0xf1ece0, 0.5), wood = skin(0xc09a68, 0.6);
  // 青磁の三足香炉。火屋は金の透かし
  k.at([0, F + 0.28, -9.3], [0, 0, 0], 1.15, () => { k.box(lac, [2.8, 0.18, 2], [0, 0.62, 0]); k.box(GOLD, [2.84, 0.04, 2.04], [0, 0.55, 0]); for (const x of [-1.15, 1.15]) for (const z of [-0.75, 0.75]) k.line(lac, [[x, 0.55, z], [x * 1.15, 0.3, z * 1.15], [x, 0.04, z]], 0.09, 8, 5); for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.52; k.ball(jade, 0.17, [Math.cos(a) * 0.42, 0.86, Math.sin(a) * 0.42], [1, 1.4, 1], undefined, 8); } k.turn(jade, [[0, 0.95], [0.5, 0.98], [0.76, 1.35], [0.68, 1.75], [0.78, 1.86], [0.6, 1.86]], undefined, undefined, 1, 24); for (const s of [-1, 1]) k.line(jade, [[s * 0.7, 1.72, 0], [s * 1, 1.98, 0], [s * 0.98, 2.2, 0], [s * 0.78, 2.14, 0]], 0.07, 10, 6); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; k.line(GOLD, [[Math.cos(a) * 0.62, 1.88, Math.sin(a) * 0.62], [Math.cos(a + 0.3) * 0.5, 2.16, Math.sin(a + 0.3) * 0.5], [Math.cos(a + 0.6) * 0.16, 2.36, Math.sin(a + 0.6) * 0.16]], 0.035, 6, 4); } k.ball(GOLD, 0.16, [0, 2.44, 0], [1, 1.2, 1], undefined, 10); });
  // 白生地の反物を積んだ台。商いの品
  k.at([13, F + 0.16, -6.4], [0, -0.22, 0], 1, () => { k.box(wood, [5, 0.2, 3.4], [0, 0.9, 0], undefined, 6); for (const x of [-2, 2]) k.box(wood, [0.24, 0.8, 3], [x, 0.4, 0]); for (let j = 0; j < 3; j++) for (let i = 0; i < 4 - j; i++) k.at([(i - (3 - j) / 2) * 1.12, 1.52 + j * 0.92, 0], [Math.PI / 2, 0, 0], 1, () => { k.rod(silk, 0.52, 0.52, 2.8, undefined, undefined, 22); for (let q = 1; q < 4; q++) for (const s of [-1, 1]) k.ring(stuff(0xc9bfa6, 0.8), q * 0.13, 0.012, [0, s * 1.41, 0], [Math.PI / 2, 0, 0], undefined, 16); k.rod(wood, 0.1, 0.1, 2.86, undefined, undefined, 10); k.rod(stuff([0xa3271c, 0x2f4a5f, 0xb08a3a][(i + j) % 3]!, 0.8), 0.535, 0.535, 0.3, undefined, undefined, 22); }); });
}
export function parlour(k: Kit) { walls(k); ranma(k); curtain(k); floor(k); lights(k); hiogi(k); things(k); }
