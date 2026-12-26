/** 蔵の中の設え。厚い土壁と骨組み、重ね扉の戸口、深い窓、棚、敷物と共箱、しまい物。床は 0、奥の壁は WALL */
import * as THREE from 'three';
import { FORMS, type FormId } from '../../engine';
import { say } from '../i18n';
import { FONT, roll, sheet, stuff, tate, type Kit } from './kit';
import { VAULT_WALL, type P3 } from './places';
import { mat } from './Room';

export const WALL = VAULT_WALL;
/** 戸口（左の壁）と窓（右の壁）の開き。z の両端と、下端・上端 */
export const DOOR = { a: -8.7, b: -2.7, lo: 0.5, hi: 12.2 }, PANE = { a: -5.7, b: -1.5, lo: 10, hi: 13.4 };
const TAU = Math.PI * 2, WOOD = () => mat('beam', { env: 0.6 }), KIRI = (tint = 0xc79a68) => mat('kiri', { tint }), IRON = () => stuff(0x1b1a1c, 0.6, { metal: 0.7 }), LIME = () => stuff(0xe9e2d0, 0.95), ROPE = () => stuff(0x8f7444, 1), UKON = () => stuff(0xc9952f, 0.95);

/* ---- 建物 ---- */
export function frame(k: Kit) {
  const w = WOOD(), iron = IRON();
  // 奥の太い柱と梁、軸を掛ける長押
  for (const x of [-12.7, 12.7]) k.box(w, [1.1, 17, 1.1], [x, 8.5, WALL + 0.5]); k.box(w, [27, 1.1, 1], [0, 15.6, WALL + 0.6]); for (const x of [-9.9, 9.9]) { k.box(w, [4.6, 0.22, 0.3], [x, 10.9, WALL + 0.35]); k.ball(iron, 0.09, [x, 10.6, WALL + 0.55]); k.line(ROPE(), [[x - 0.7, 9.7, WALL + 0.5], [x, 10.62, WALL + 0.56], [x + 0.7, 9.7, WALL + 0.5]], 0.025, 8, 4); }
  // 蔵は骨組みが内へ露れる。両脇の壁に柱を立て、貫を通し、楔で締める
  for (const [side, zs] of [[-1, [-9.2, -2.2, 3.2, 8.6, 14]], [1, [-7.2, 1.4, 6, 10.4, 14]]] as const) { const x = side * 12.95; for (const z of zs) { k.box(w, [0.8, 17, 0.8], [x, 8.5, z]); for (const y of [4.4, 8.9, 14.1]) if (!(side < 0 && z < -2 && y < 12) && !(side > 0 && z < 0 && y > 9 && y < 14)) k.box(KIRI(0x9a6c44), [0.22, 0.3, 0.18], [x - side * 0.42, y + 0.24, z + 0.1]); }
    for (const y of [4.4, 8.9, 14.1]) { const from = side < 0 && y < 12.5 ? -2.2 : WALL; k.box(w, [0.3, 0.42, 26 + -from - 10], [x + side * 0.16, y, (from + 16) / 2]); } }
  // 天井。曲がりのある太い丸太を渡し、その上に垂木を並べる
  for (const x of [-10.4, -5.2, 0, 5.2, 10.4]) k.box(w, [0.5, 0.6, 26], [x, 17.2, 2]); for (const [z, sag] of [[-4.6, 0.5], [2.6, -0.4]] as const) { const pts: P3[] = []; for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push([-13.2 + t * 26.4, 16.2 + sag * Math.sin(t * Math.PI) - 0.16 * Math.sin(t * 9), z + 0.24 * Math.sin(t * 5)]); } k.line(mat('beam', { env: 0.6, tint: 0xd8c0a4 }), pts, 0.62, 30, 11); }
  // 棟札と、火の用心。どちらも煤けている
  k.at([-9.9, 13.2, WALL + 0.08], [0, 0, 0], 1, () => { const s = new THREE.Shape([[-0.42, -1.2], [0.42, -1.2], [0.5, 0.95], [0, 1.28], [-0.5, 0.95]].map(([x, y]) => new THREE.Vector2(x, y))); k.add(new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: false }), stuff(0x8d6a45, 0.8)); k.face(sheet('kura/muna', 96, 256, (g) => { g.fillStyle = '#8d6a45'; g.fillRect(0, 0, 96, 256); const r = roll(6); for (let x = 0; x < 96; x += 2) { g.fillStyle = `rgba(50,28,12,${r() * 0.26})`; g.fillRect(x, 0, 1.4, 256); } tate(g, '上棟　文政十年', 50, 124, 29, '#20140c'); tate(g, '丁亥', 18, 186, 16, '#20140c'); }), 0.8, 2.06, [0, -0.13, 0.09]); for (const y of [-1, 0.8]) k.ball(iron, 0.04, [0, y, 0.1]); });
  k.face(sheet('kura/hi', 88, 230, (g) => { g.fillStyle = '#dccba0'; g.fillRect(0, 0, 88, 230); g.strokeStyle = '#9c2b1c'; g.lineWidth = 4; g.strokeRect(8, 8, 72, 214); tate(g, '火の用心', 44, 116, 42, '#241a12', 800); }), 0.86, 2.24, [9.9, 13.2, WALL + 0.05], [0, 0, -0.02]);
}
/** 開きを残して、壁を四つに分ける。side は -1 が左、1 が右 */
export function walls(k: Kit) {
  const m = mat('plaster', { tint: 0xe2d6bc });
  k.box(m, [28.4, 20, 0.6], [0, 9, WALL - 0.3], [0, 0, 0], 14);
  for (const [side, o] of [[-1, DOOR], [1, PANE]] as const) { const x = side * 13.5; k.box(m, [0.6, 20, o.a - WALL + 0.6], [x, 9, (o.a + WALL - 0.6) / 2], [0, 0, 0], 14); k.box(m, [0.6, 20, 26 - o.b], [x, 9, (26 + o.b) / 2], [0, 0, 0], 14); k.box(m, [0.6, 19 - o.hi, o.b - o.a], [x, (19 + o.hi) / 2, (o.a + o.b) / 2], [0, 0, 0], 14); if (o.lo > 0) k.box(m, [0.6, o.lo + 1, o.b - o.a], [x, (o.lo - 1) / 2, (o.a + o.b) / 2], [0, 0, 0], 14); }
}
/** 戸口。外へ開いた厚い扉は、召し合わせが三段に欠き込んである。内側に、漆喰塗りの引き戸と、鼠よけの網戸 */
export function doorway(k: Kit) {
  const { a, b, lo, hi } = DOOR, c = (a + b) / 2, w = b - a, lime = LIME(), wood = WOOD(), iron = IRON();
  for (let i = 0; i < 3; i++) { const g = i * 0.34, x = -13.98 - i * 0.45; for (const [z, s] of [[a, -1], [b, 1]] as const) k.box(lime, [0.45, hi - lo + g * 2, 0.6], [x, (hi + lo) / 2, z + s * (0.3 + g)]); k.box(lime, [0.45, 0.6, w + g * 2 + 1], [x, hi + g + 0.3, c]); k.box(stuff(0x8b867b, 0.9), [0.45, 0.5, w + g * 2 + 1], [x, lo - 0.25 - i * 0.12, c]); }
  for (const [z, s] of [[a - 1, -1], [b + 1, 1]] as const) k.at([-15.4, (hi + lo) / 2, z], [0, s * 1.42, 0], 1, () => { for (let i = 0; i < 3; i++) k.box(lime, [2.9 - i * 0.44, hi - lo + 0.9 - i * 0.5, 0.36], [-1.45 - i * 0.05, 0, s * (0.6 - i * 0.36)]); for (const y of [-4, 4]) k.box(iron, [1.7, 0.34, 0.1], [-0.8, y, -s * 0.34]); k.ring(iron, 0.32, 0.06, [-1.9, -0.4, -s * 0.4]); });
  // 内の枠。敷居に溝を二本
  for (const z of [a - 0.2, b + 0.2]) k.box(wood, [0.5, hi - lo + 0.8, 0.5], [-13.1, (hi + lo) / 2 + 0.2, z]); k.box(wood, [0.6, 0.6, w + 7], [-13.05, hi + 0.3, c + 3]); k.box(wood, [1, 0.5, w + 7], [-13, lo - 0.2, c + 3]); for (const x of [-12.8, -13.15]) k.box(stuff(0x1c120c, 0.7), [0.1, 0.03, w + 6.8], [x, lo + 0.06, c + 3]);
  // 裏白戸は半ばまで引き、網戸はその手前に寄せる
  k.at([-13.14, (hi + lo) / 2, b + 0.8], [0, 0, 0], 1, () => { k.box(lime, [0.22, hi - lo - 0.3, 2.8], [0, 0, 0]); for (const z of [-1.4, 1.4]) k.box(wood, [0.3, hi - lo - 0.2, 0.3], [0, 0, z]); for (const y of [-5.6, -1.6, 5.6]) k.box(wood, [0.3, 0.3, 2.8], [0, y, 0]); k.box(iron, [0.06, 0.8, 0.4], [0.16, -0.6, -0.95]); });
  k.at([-12.8, (hi + lo) / 2, b + 1.5], [0, 0, 0], 1, () => { for (const z of [-1.5, 1.5]) k.box(KIRI(0x8a5c3a), [0.18, hi - lo - 0.2, 0.26], [0, 0, z]); for (const y of [-5.6, -2, 5.6]) k.box(KIRI(0x8a5c3a), [0.18, 0.26, 3], [0, y, 0]); k.box(KIRI(0x7a4f32), [0.06, 3.4, 2.8], [0, -3.8, 0]); const net = stuff(0x55524c, 0.5, { metal: 0.6 }); for (let i = 1; i < 14; i++) k.box(net, [0.02, 7.4, 0.02], [0, 1.8, -1.5 + i * 0.214]); for (let i = 1; i < 26; i++) k.box(net, [0.02, 0.02, 2.8], [0, -1.9 + i * 0.29, 0]); });
  // 踏み石と、外してある錠前
  k.box(stuff(0x7d786e, 0.9), [1.8, 0.36, w - 1], [-11.8, 0.18, c]); k.at([-12.5, 6.4, b + 0.9], [0, Math.PI / 2, 0], 1, () => { k.bar(iron, [0, 0, 0], [0, 0, 0.3], 0.05); k.ring(iron, 0.3, 0.05, [0, -0.3, 0.2]); k.box(stuff(0x2a2624, 0.4, { metal: 0.8 }), [0.8, 0.5, 0.22], [0, -0.8, 0.2]); k.bar(iron, [0.5, -0.1, 0.24], [0.42, -1.5, 0.24], 0.05); k.box(iron, [0.3, 0.12, 0.05], [0.42, -1.5, 0.24]); });
}
/** 高窓。壁の厚みのぶん奥まり、鉄の棒と金網、外に土の扉 */
export function window2(k: Kit) {
  const { a, b, lo, hi } = PANE, c = (a + b) / 2, w = b - a, lime = LIME(), wood = WOOD(), iron = IRON(), net = stuff(0x4c4a46, 0.5, { metal: 0.6 });
  for (const [z, s] of [[a, -1], [b, 1]] as const) { k.box(lime, [2.4, hi - lo, 0.3], [15, (hi + lo) / 2, z + s * 0.15]); k.box(wood, [0.5, hi - lo + 0.8, 0.36], [13.05, (hi + lo) / 2, z + s * 0.18]); } for (const [y, s] of [[lo, -1], [hi, 1]] as const) { k.box(lime, [2.4, 0.3, w], [15, y + s * 0.15, c]); k.box(wood, [0.6, 0.36, w + 1], [13.02, y + s * 0.18, c]); }
  for (let i = 1; i < 6; i++) k.bar(iron, [13.6, lo, a + (w * i) / 6], [13.6, hi, a + (w * i) / 6], 0.1); k.box(iron, [0.1, 0.16, w], [13.6, (hi + lo) / 2, c]); for (let i = 1; i < 20; i++) k.box(net, [0.02, hi - lo, 0.02], [14.1, (hi + lo) / 2, a + (w * i) / 20]); for (let i = 1; i < 16; i++) k.box(net, [0.02, 0.02, w], [14.1, lo + ((hi - lo) * i) / 16, c]);
  for (const [z, s] of [[a, -1], [b, 1]] as const) k.box(lime, [0.5, hi - lo, 1.5], [16.6, (hi + lo) / 2, z + s * -0.1], [0, s * 0.9, 0]);
}
/* ---- 棚 ---- */
export function shelves(k: Kit) {
  const w = WOOD(), pale = KIRI(), iron = IRON(), r = roll(41);
  for (const x of [-7.2, 0, 7.2]) { k.box(w, [0.42, 13.3, 3.3], [x, 6.65, WALL + 1.7]); k.box(w, [0.62, 0.4, 3.6], [x, 0.2, WALL + 1.75]); } for (const y of [0.7, 2.8, 6.3, 9.8, 13.3]) k.box(w, [14.8, 0.3, 3.4], [0, y, WALL + 1.75]);
  k.box(stuff(0x1a0f09, 0.9), [14.4, 12.6, 0.04], [0, 6.8, WALL + 0.14]); for (let i = 0; i < 12; i++) k.box(mat('kiri', { env: 0.35, tint: [0x86603e, 0x7a5636, 0x8c6644, 0x765030][(i * 7) % 4]! }), [1.17, 12.6, 0.1], [-6.6 + i * 1.2, 6.8, WALL + 0.2]); for (const y of [4.6, 8.1, 11.6]) k.box(KIRI(0x6b4a2e), [14, 0.24, 0.08], [0, y, WALL + 0.29]);
  // 棚板の面取り、通し枘の頭と楔、角の鉄
  for (const y of [2.8, 6.3, 9.8]) { k.box(pale, [14, 0.04, 2.9], [0, y + 0.17, WALL + 1.8]); k.box(KIRI(0x5f3f27), [14, 0.07, 0.05], [0, y + 0.16, WALL + 3.46]); for (const x of [-7.2, 0, 7.2]) { k.box(KIRI(0xa87a4c), [0.2, 0.34, 0.04], [x, y, WALL + 3.47]); k.box(KIRI(0x4a2f1d), [0.05, 0.34, 0.05], [x + 0.03, y, WALL + 3.48]); } }
  for (const x of [-1, 1]) { for (const y of [0.9, 13]) { k.box(iron, [0.5, 0.5, 0.04], [x * 7.2, y, WALL + 3.38]); for (const [p, q] of [[-0.16, -0.16], [0.16, 0.16], [-0.16, 0.16], [0.16, -0.16]] as const) k.ball(iron, 0.045, [x * 7.2 + p, y + q, WALL + 3.41], 1, undefined, 6); } k.box(w, [0.3, 0.5, 3.7], [x * 7.45, 13.6, WALL + 1.8]); } k.box(w, [15.2, 0.24, 0.3], [0, 13.55, WALL + 3.5]);
  // 棚の上。先代からのしまい物
  k.at([-5.6, 13.45, WALL + 1.6], [0, 0.06, 0], 1, () => wicker(k, 2.6, 1.1, 1.9)); k.at([5.5, 13.45, WALL + 1.6], [0, -0.05, 0], 1, () => { for (let i = 0; i < 5; i++) { const y = Math.floor(i / 2) * 0.46, x = i === 4 ? 0 : (i % 2) * 0.62 - 0.31; k.box(KIRI([0xb98a58, 0xa87a4c, 0xc79a68][i % 3]!), [3 - (i % 2) * 0.2, 0.42, 0.56], [0, y + 0.21, x]); k.box(stuff([0x35506e, 0x7c2f26, 0x4f5a34][i % 3]!, 0.8), [0.1, 0.45, 0.59], [0.5 - r(), y + 0.21, x]); } });
}
/** 柳行李。編み目と、縁の布、十字の紐 */
export function wicker(k: Kit, w: number, h: number, d: number) {
  const m = sheet('kura/kori', 128, 128, (g) => { g.fillStyle = '#7d5f36'; g.fillRect(0, 0, 128, 128); const r = roll(12); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const c = 150 + r() * 50, up = (x + y) & 1; g.fillStyle = `rgb(${c},${c * 0.79},${c * 0.48})`; g.fillRect(x * 8 + (up ? 1 : 0), y * 8 + (up ? 0 : 1), up ? 6 : 8, up ? 8 : 6); } });
  k.box(m, [w, h * 0.55, d], [0, h * 0.28, 0], undefined, 1.6); k.box(m, [w + 0.12, h * 0.6, d + 0.12], [0, h * 0.7, 0], undefined, 1.6); const e = stuff(0x4a3524, 0.8); for (const x of [-1, 1]) for (const z of [-1, 1]) k.box(e, [0.24, h * 0.6, 0.24], [x * (w / 2 - 0.02), h * 0.7, z * (d / 2 - 0.02)]); for (const x of [-w * 0.26, w * 0.26]) k.box(ROPE(), [0.09, h + 0.06, d + 0.2], [x, h / 2 + 0.01, 0]);
}
/* ---- 床の物 ---- */
export function stowed(k: Kit) {
  const iron = IRON(), r = roll(9);
  // 長持。右の壁ぎわ
  k.at([11, 0, 1.4], [0, -Math.PI / 2, 0], 1, () => { const c = KIRI(0x6f452a); for (const x of [-2.5, 2.5]) k.box(WOOD(), [0.6, 0.3, 2.9], [x, 0.15, 0]); k.box(c, [6.4, 2.3, 2.8], [0, 1.45, 0]); k.box(KIRI(0x7d5133), [6.7, 0.3, 3], [0, 2.75, 0]); k.box(KIRI(0x5a3722), [6.44, 0.08, 2.84], [0, 1.3, 0]); for (const x of [-3.1, -1.6, 1.6, 3.1]) { k.box(iron, [0.24, 2.5, 0.05], [x, 1.45, 1.43]); k.box(iron, [0.24, 0.05, 3.04], [x, 2.92, 0]); for (let i = 0; i < 6; i++) k.ball(iron, 0.05, [x, 0.4 + i * 0.42, 1.47], 1, undefined, 6); } k.box(iron, [1, 0.9, 0.06], [0, 2.1, 1.44]); k.turn(iron, [[0, 0], [0.34, 0], [0.28, 0.1], [0, 0.14]], [0, 2.1, 1.46], [Math.PI / 2, 0, 0], 1, 16); for (const x of [-3.24, 3.24]) k.ring(iron, 0.3, 0.05, [x, 1.9, 0], [0, Math.PI / 2, 0]); });
  k.at([11.1, 2.92, 2.6], [0, 0.3, 0], 1, () => { for (let i = 0; i < 4; i++) k.box(stuff([0x2f4a68, 0x8a7a5a, 0x6e2e2a, 0x33513c][i]!, 0.95), [1.9 - i * 0.08, 0.2, 1.5 - i * 0.05], [r() * 0.08, 0.1 + i * 0.2, 0]); });
  // 葛籠と茶箱。軸の下
  k.at([9.7, 0, WALL + 1.7], [0, -0.1, 0], 1, () => { const l = stuff(0x2a1a14, 0.8); k.box(l, [3, 1.2, 1.9], [0, 0.6, 0]); k.box(l, [3.16, 0.6, 2.04], [0, 1.2, 0]); for (const x of [-1.5, 1.5]) for (const z of [-0.98, 0.98]) k.box(stuff(0x7a2a1c, 0.5), [0.2, 1.5, 0.2], [x, 0.75, z]); k.ring(stuff(0xb8923e, 0.4, { metal: 0.8 }), 0.34, 0.04, [0, 1.2, 1.04]); for (const e of [0, TAU / 3, (TAU * 2) / 3]) k.ball(stuff(0xb8923e, 0.4, { metal: 0.8 }), 0.11, [Math.sin(e) * 0.14, 1.2 + Math.cos(e) * 0.14, 1.03], [1, 1, 0.3], undefined, 8); });
  k.at([-9.9, 0, WALL + 1.7], [0, 0.12, 0], 1, () => { k.box(KIRI(0xb18a5c), [2.7, 1.9, 1.9], [0, 0.95, 0]); k.box(KIRI(0xbe976a), [2.8, 0.24, 2], [0, 1.96, 0]); for (const y of [0.16, 1.66]) k.box(stuff(0x9c9a90, 0.35, { metal: 0.7 }), [2.74, 0.12, 1.94], [0, y, 0]); k.face(sheet('kura/cha', 128, 128, (g) => { g.fillStyle = '#e4d3a6'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#33513c'; g.lineWidth = 6; g.strokeRect(6, 6, 116, 116); g.fillStyle = '#33513c'; g.beginPath(); g.arc(64, 54, 35, 0, TAU); g.fill(); g.fillStyle = '#e4d3a6'; g.font = `800 44px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('茶', 64, 57); g.fillStyle = '#33513c'; g.font = `700 20px ${FONT}`; g.fillText('宇　治', 64, 105); }), 1.2, 1.2, [0, 0.92, 0.98]); });
  // 真ん中に薄縁を敷き、小机で蔵の控えを付ける。脇に、ほどきかけの桐箱
  k.box(mat('tatami'), [8.4, 0.06, 4.6], [-1.2, 0.03, -2.2], undefined, 9); for (const z of [-4.4, 0]) k.box(stuff(0x26324a, 0.9), [8.4, 0.07, 0.24], [-1.2, 0.035, z]);
  k.at([-2.6, 0.06, -2.6], [0, 0.16, 0], 1, () => { const d = KIRI(0x6a4128); k.box(d, [3.4, 0.14, 1.7], [0, 1.1, 0]); for (const x of [-1.45, 1.45]) { k.box(d, [0.14, 1.04, 1.4], [x, 0.52, 0]); k.box(d, [0.24, 0.12, 1.7], [x, 0.06, 0]); } k.box(d, [2.9, 0.2, 0.1], [0, 0.84, 0.6]);
    k.at([-0.3, 1.18, 0.06], [0, 0.05, 0], 1, () => { for (const s of [-1, 1]) k.box(stuff(0xe9dfc6, 0.95), [0.86, 0.07, 1.16], [s * 0.44, 0.035, 0], [0, 0, s * -0.03]); k.face(sheet('kura/cho', 256, 172, (g) => { g.fillStyle = '#ece2c9'; g.fillRect(0, 0, 256, 172); g.fillStyle = 'rgba(120,90,50,.35)'; g.fillRect(126, 0, 4, 172); g.fillStyle = 'rgba(150,60,40,.35)'; for (let x = 14; x < 256; x += 18) g.fillRect(x, 10, 1, 152); ['一　黒楽茶碗', '一　染付皿', '一　霰文鉄瓶', '一　色絵茶碗', '蔵之控', '一　山水図', '一　黒漆棗'].forEach((s, i) => tate(g, s, 239 - i * 36, 82, i === 4 ? 22 : 18, '#241a12', 600, 1.02)); }), 1.7, 1.14, [0, 0.082, 0], [-Math.PI / 2, 0, 0]); });
    k.box(stuff(0x24211f, 0.4), [0.42, 0.1, 0.66], [1.1, 1.22, 0.1]); k.box(stuff(0x0c0b0b, 0.1), [0.3, 0.02, 0.28], [1.1, 1.27, 0.2]); k.bar(KIRI(0xc9a25a), [1.42, 1.22, -0.4], [1.5, 1.22, 0.7], 0.035); k.turn(stuff(0x2a2320, 0.12, { coat: 1 }), [[0.034, 0], [0.04, 0.1], [0, 0.26]], [1.5, 1.22, 0.7], [Math.PI / 2, 0, 0], 1, 8);
    // 手燭
    k.at([-1.3, 1.17, -0.4], [0, 0, 0], 1, () => { k.turn(iron, [[0, 0], [0.34, 0], [0.38, 0.08], [0.33, 0.06], [0, 0.05]]); k.bar(iron, [0.3, 0.06, 0], [1, 0.12, 0.2], 0.03); k.turn(stuff(0xf0e6d0, 0.6), [[0, 0.05], [0.09, 0.05], [0.12, 0.66], [0.02, 0.62]]); k.bar(stuff(0x1a1512, 0.9), [0, 0.6, 0], [0.01, 0.74, 0], 0.015); }); });
  k.at([1.5, 0.06, -2.5], [0, -0.24, 0], 1, () => { const c = KIRI(0xd0a878), t = 0.09; for (const x of [-0.85, 0.85]) k.box(c, [t, 1.3, 1.7], [x, 0.65, 0]); for (const z of [-0.85, 0.85]) k.box(c, [1.7, 1.3, t], [0, 0.65, z]); k.box(c, [1.7, t, 1.7], [0, 0.05, 0]); const cloth = new THREE.PlaneGeometry(1.62, 1.62, 14, 14), p = cloth.attributes.position!; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, 0.12 * Math.sin(x * 7 + y * 3) + 0.09 * Math.sin(y * 9 - x * 2) - 0.28 * Math.exp(-(x * x + y * y) * 3)); } cloth.computeVertexNormals(); k.add(cloth, UKON(), [0, 1.12, 0], [-Math.PI / 2, 0, 0]); k.box(c, [1.94, 0.12, 1.94], [1.32, 0.92, 0.1], [0, 0, 1.24]); });
  k.at([5.9, 0.02, -3.4], [0, -0.35, 0], 1, () => { for (const [w, y] of [[2, 1.5], [2.5, 0.75]] as const) k.box(KIRI(0x94683f), [w, 0.12, 1], [0, y, y > 1 ? -0.4 : 0.3]); for (const x of [-0.95, 0.95]) k.box(KIRI(0x7d5533), [0.14, 1.5, 1.9], [x, 0.75, 0]); });
  // 羽箒と、棕櫚の箒
  k.at([0.2, 0.12, -0.7], [0, 0.9, 0], 1, () => { k.bar(KIRI(0x9b7a44), [0, 0, 0], [0.7, 0, 0], 0.05); for (let i = 0; i < 7; i++) k.ball(stuff(i % 2 ? 0xe9e4da : 0x6b5d4e, 0.95), 0.12, [1.1, 0.01 * i, (i - 3) * 0.05], [4, 0.2, 0.7], [0, (i - 3) * 0.09, 0], 8); });
  k.at([12.1, 0, -8.8], [0, 0.4, -0.06], 1, () => { k.bar(KIRI(0xb59a5a), [0, 2, 0], [0, 7.4, 0], 0.09); k.turn(stuff(0x4d3420, 1), [[0.12, 2.3], [0.3, 2], [0.8, 0.05], [0, 0.05]], undefined, undefined, [1, 1, 0.4], 14); for (const y of [1.3, 1.7, 2.1]) k.ring(ROPE(), 0.5 - (y - 1.3) * 0.28, 0.03, [0, y, 0], [Math.PI / 2, 0, 0]); });
  // 横に掛けた梯子、縄の束、巻いた筵
  for (const y of [15, 16.1]) k.bar(KIRI(0xb98a58), [-12.2, y, -8.6], [-12.2, y, 5], 0.13); for (let i = 0; i < 10; i++) k.bar(KIRI(0xc79a68), [-12.2, 15, -8 + i * 1.36], [-12.2, 16.1, -8 + i * 1.36], 0.09); for (const z of [-7.4, 2.4]) k.line(iron, [[-12.9, 14.9, z + 0.6], [-12.1, 14.7, z + 0.6], [-11.95, 15.1, z + 0.6]], 0.08, 8, 5);
  k.at([12.45, 7.6, -7.9], [0, 0, 0], 1, () => { k.bar(iron, [0.5, 0.5, 0], [-0.2, 0.6, 0], 0.07); for (let i = 0; i < 6; i++) k.ring(ROPE(), 0.8 + r() * 0.12, 0.07, [-0.05 - i * 0.05, -0.3 - r() * 0.12, 0], [0, Math.PI / 2, 0]); });
  for (const [x, z, h] of [[-11.9, -0.7, 6.2], [-11.8, 0.6, 5.4]] as const) { k.rod(mat('tatami', { tint: 0xd8c48a }), 0.5, 0.5, h, [x, h / 2, z], [0, 0, 0.05], 14); for (const y of [0.22, 0.75]) k.ring(ROPE(), 0.53, 0.05, [x, h * y, z], [Math.PI / 2, 0, 0]); }
  // 寒暖計と、壁の守宮
  k.at([7.98, 8.2, WALL + 0.1], [0, 0, 0], 1, () => { k.box(KIRI(0xa9773f), [0.52, 2.2, 0.1]); k.face(sheet('kura/ondo', 64, 256, (g) => { g.fillStyle = '#e8dcbc'; g.fillRect(0, 0, 64, 256); g.fillStyle = '#241a12'; g.font = '700 13px serif'; g.textAlign = 'right'; for (let i = 0; i <= 25; i++) { g.fillRect(38, 30 + i * 7.4, i % 5 ? 7 : 13, 1.4); if (i % 5 === 0) g.fillText(String(40 - i * 2), 24, 34 + i * 7.4); } g.fillStyle = '#b0261a'; g.fillRect(31, 100, 4, 128); g.beginPath(); g.arc(33, 234, 9, 0, TAU); g.fill(); }), 0.42, 2.02, [0, 0, 0.06]); });
  k.at([-8.3, 12.5, WALL + 0.06], [0, 0, 0.7], 0.8, () => { const g = stuff(0x8d8068, 0.9); k.line(g, [[0, 0.62, 0.06], [0.02, 0.2, 0.09], [-0.03, -0.25, 0.07], [0.1, -0.7, 0.04], [-0.06, -1.15, 0.02]], 0.07, 20, 6); k.ball(g, 0.12, [0, 0.72, 0.07], [0.9, 1.4, 0.6], undefined, 8); k.ball(g, 0.12, [0, 0.08, 0.07], [0.9, 2.2, 0.6], undefined, 8); for (const [x, y] of [[-1, 0.36], [1, 0.36], [-1, -0.2], [1, -0.2]] as const) { const up = y > 0 ? 0.16 : -0.16; k.line(g, [[0, y, 0.06], [x * 0.24, y + up * 0.3, 0.06], [x * 0.3, y + up, 0.02]], 0.03, 8, 4); for (const q of [-0.06, 0, 0.06]) k.ball(g, 0.025, [x * 0.32 + q, y + up * 1.25, 0.02], 1, undefined, 5); } for (const x of [-0.08, 0.08]) k.ball(stuff(0x0a0908, 0.1), 0.022, [x, 0.78, 0.11], 1, undefined, 6); });
}

/* ---- 品ごとの敷物と箱 ---- */
const CLOTH = [['#5a2c2a', '#c79a4c'], ['#2c4258', '#b9b08a'], ['#3b4a30', '#c2a25a'], ['#6b5230', '#d9c79a'], ['#43304c', '#b99a5c']] as const;
/** 古い裂地。石畳・縞・菱・格子 */
const weave = (n: number) => sheet(`kura/kire${n}`, 96, 96, (g) => { const [a, b] = CLOTH[n % 5]!; g.fillStyle = a; g.fillRect(0, 0, 96, 96); g.fillStyle = b; g.strokeStyle = b; g.lineWidth = 2; g.globalAlpha = 0.72; if (n % 4 === 0) for (let i = 0; i < 64; i++) { if ((i + (i >> 3)) & 1) g.fillRect((i % 8) * 12, (i >> 3) * 12, 12, 12); } else if (n % 4 === 1) for (let x = 0; x < 96; x += 12) { g.fillRect(x, 0, 4, 96); g.fillRect(x + 7, 0, 1, 96); } else if (n % 4 === 2) for (let i = 0; i < 16; i++) { const x = (i % 4) * 24 + 12, y = (i >> 2) * 24 + 12; g.beginPath(); g.moveTo(x, y - 11); g.lineTo(x + 11, y); g.lineTo(x, y + 11); g.lineTo(x - 11, y); g.closePath(); g.stroke(); g.fillRect(x - 2, y - 2, 4, 4); } else for (let i = 0; i < 96; i += 16) { g.fillRect(i, 0, 3, 96); g.fillRect(0, i, 96, 3); } g.globalAlpha = 1; });
export const isDish = (f: FormId) => f === 'imari' || f === 'kenzan';
/** 品の座。納まれば裂を敷き、皿は立てて見せる。空きには、畳んだ鬱金布が待つ */
export function seat(k: Kit, p: P3, f: FormId, n: number, full: boolean) {
  const dark = KIRI(0x4f3322);
  k.at([p[0], p[1], p[2]], [0, 0, 0], 1, () => {
    k.box(dark, [2.4, 0.07, 1.9], [0, 0.05, 0]); k.box(KIRI(0x3c2618), [2.44, 0.03, 1.94], [0, 0.02, 0]);
    if (!full) { k.at([0, 0.085, 0.1], [0, 0.1 * ((n % 3) - 1), 0], 1, () => { for (let i = 0; i < 3; i++) k.box(UKON(), [1.2 - i * 0.03, 0.07, 0.9 - i * 0.03], [i * 0.012, 0.04 + i * 0.075, 0], [0, 0, 0]); k.box(stuff(0xa87a20, 0.95), [1.16, 0.012, 0.02], [0, 0.155, 0.45]); }); return; }
    k.add(new THREE.BoxGeometry(1.75, 0.025, 1.5), weave(n), [0, 0.1, 0], [0, 0.08, 0]);
    if (isDish(f)) { const l = stuff(0x1b1412, 0.35, { coat: 0.6 }); for (const x of [-0.5, 0.5]) { k.line(l, [[x, 0.12, 0.62], [x, 0.2, 0.5], [x, 0.16, 0.2], [x, 0.5, -0.2], [x, 1.25, -0.5]], 0.05, 16, 6); k.line(l, [[x, 0.4, -0.1], [x, 0.3, -0.45], [x, 0.12, -0.72]], 0.045, 8, 6); k.ball(l, 0.075, [x, 0.17, 0.66], 1, undefined, 8); } k.bar(l, [-0.5, 0.2, 0.3], [0.5, 0.2, 0.3], 0.035); k.bar(l, [-0.5, 0.75, -0.34], [0.5, 0.75, -0.34], 0.035); }
  });
}
/** 納めた品の共箱。下の段に、納めた順に並ぶ。真田紐を十字に掛け、蓋の上で結ぶ */
export function boxes(k: Kit, forms: readonly FormId[]) {
  forms.slice(0, 14).forEach((f, i) => {
    const r = roll(f.length * 31 + i * 7 + 3), up = i > 11, w = 0.94, h = up ? 0.42 : 1 + r() * 0.18, d = 1.5, x = up ? (i === 12 ? -3.6 : 3.6) : -6.35 + (i % 6) * 1.1 + (i > 5 ? 7.2 : 0), name = say(FORMS[f].label), cord = stuff([0x7c2f26, 0x35506e, 0x6b5a2a, 0x3f5a3c][i % 4]!, 0.8), wide = up ? 2.6 : w;
    k.at([x, up ? 2.08 : 0.85, WALL + 2.2], [0, (r() - 0.5) * 0.12, 0], 1, () => {
      k.box(KIRI([0xd8b283, 0xcda474, 0xe0bd90][i % 3]!), [wide, h - 0.1, d], [0, (h - 0.1) / 2, 0]); k.box(KIRI(0xe3c296), [wide + 0.05, 0.1, d + 0.05], [0, h - 0.05, 0]); k.box(stuff(0x7a5a38, 0.8), [wide + 0.01, 0.014, d + 0.01], [0, h - 0.106, 0]); k.box(cord, [0.09, h + 0.02, d + 0.07], [-wide * 0.3, h / 2, 0]); k.box(cord, [wide + 0.07, 0.02, 0.09], [0, h + 0.005, 0]);
      for (const e of [-1, 1]) k.line(cord, [[-wide * 0.3, h + 0.03, 0], [-wide * 0.3 + e * 0.16, h + 0.09, 0.1], [-wide * 0.3 + e * 0.2, h + 0.03, 0.2], [-wide * 0.3, h + 0.03, 0]], 0.022, 9, 4);
      const lw = up ? 1.3 : 0.42, lh = up ? 0.26 : 0.78; k.face(sheet(`kura/hako/${name}`, up ? 260 : 92, up ? 52 : 170, (g) => { const W = g.canvas.width, H = g.canvas.height; g.fillStyle = '#eadfc4'; g.fillRect(0, 0, W, H); const s = name.replace(/[「」・ 　]/g, '').slice(0, 7); if (up) { g.fillStyle = '#1d1713'; g.font = `700 28px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(name, W / 2, H / 2 + 1, W - 12); } else if (/^[\x20-\x7e\u00c0-\u024f]+$/.test(name)) { g.save(); g.translate(W / 2, H / 2); g.rotate(Math.PI / 2); g.fillStyle = '#1d1713'; g.font = `700 32px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(name, 0, 2, H - 12); g.restore(); } else tate(g, s, W / 2, H / 2, Math.min(36, 142 / s.length), '#1d1713', 700, 1.06); }), lw, lh, [up ? 0.3 : 0.12, h * 0.46, d / 2 + 0.012]);
    });
  });
}
