/** 昭和三十九年六月の北野。主が傘を差して歩く。+x が東、-z が北 */
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { MEETS, type WalkId } from '../../engine';
import { settings } from '../settings';
import { sfx } from '../sound';
import { store, useSel } from '../store';
import { Puppet } from './Aruji';
import { stir } from './Beat';
import { gate, hip, leafTex, ox, stall, toro, tree } from './Fair';
import { Fuse, INDOOR, UNMIRRORED } from './Fuse';
import { Chochin, House, Rain, skin, skyTex } from './Town';
import { person } from './crowd';
import { coarse, type Mood } from './doll';
import { makeFolk, type Folk } from './folk';
import { chinowa, ema, pine } from './ichi';
import { type Kit, build, discard, roll, sheet, tate } from './kit';
import { manner } from './life';
import { KITANO, STREET, air, mixHour, type P3 } from './places';
import { REST } from './rig';
import { SPOTS, stroller as me } from './stroll';
import { tile } from './textures';

const STONE = (c = 0x8d8a80) => skin(c, 0.7), WOOD = (c = 0x5a3d2a) => skin(c, 0.8);
/** 築地塀。白い筋を引き、瓦を載せる */
const wall = (k: Kit, a: P3, b: P3) => { const l = Math.hypot(b[0] - a[0], b[2] - a[2]), t = Math.atan2(-(b[2] - a[2]), b[0] - a[0]); k.at([(a[0] + b[0]) / 2, 0, (a[2] + b[2]) / 2], [0, t, 0], 1, () => { k.box(STONE(0x77746c), [l, 1.4, 2.4], [0, 0.7, 0]); k.box(skin(0xc9b893, 0.9), [l, 8, 1.6], [0, 5, 0]); for (const y of [3.4, 5, 6.6]) for (const z of [-0.84, 0.84]) k.box(skin(0xe9e1cc, 0.9), [l, 0.2, 0.06], [0, y, z]); for (const s of [-1, 1]) k.box(skin(0x43474c, 0.55), [l, 0.34, 2], [0, 9.4, s * 0.9], [s * 0.42, 0, 0]); k.box(skin(0x33373c, 0.5), [l, 0.6, 0.6], [0, 9.95, 0]); for (let x = -l / 2 + 0.6; x < l / 2; x += 1.3) for (const s of [-1, 1]) k.rod(skin(0x3a3e44, 0.55), 0.16, 0.16, 1.9, [x, 9.58, s * 0.9], [Math.PI / 2 + s * 0.42, 0, 0], 5); }); };
/** 玉垣。名を刻んだ石の柱を並べる */
const fence = (k: Kit, x: number, z0: number, z1: number) => { for (let z = z0; z > z1; z -= 1.9) k.box(STONE([0x8d8a80, 0x97948a, 0x817e75][Math.abs(Math.round(z)) % 3]!), [0.9, 4.2, 0.9], [x, 2.1, z]); for (const y of [1.3, 3.3]) k.box(STONE(0x7c7970), [0.5, 0.5, z0 - z1], [x, y, (z0 + z1) / 2]); };
/** 一の鳥居。石の柱に、島木と貫と額 */
const torii = (k: Kit, z: number) => k.at([0, 0, z], [0, 0, 0], 1, () => { const a = STONE(0x9a968b), b = STONE(0x8a867b); for (const s of [-1, 1]) { k.rod(a, 1.25, 1.05, 21, [s * 11, 10.5, 0], [0, 0, s * 0.03], 20); k.rod(b, 1.7, 1.6, 1.2, [s * 11.3, 0.6, 0], undefined, 20); k.box(a, [0.7, 2.4, 1], [s * 10.6, 15.9, 0]); } k.box(b, [26, 1.5, 1.1], [0, 15.8, 0]); k.box(a, [29, 1.5, 1.9], [0, 21.2, 0]); for (const s of [-1, 1]) k.box(a, [15.6, 1.1, 2.3], [s * 7.6, 22.7, 0], [0, 0, s * 0.045]); k.box(WOOD(0x4a3322), [3, 4.4, 0.6], [0, 18.4, 0.6]); k.face(sheet('gaku', 128, 192, (g) => { g.fillStyle = '#2c3f3a'; g.fillRect(0, 0, 128, 192); g.strokeStyle = '#c8a04a'; g.lineWidth = 8; g.strokeRect(8, 8, 112, 176); tate(g, '天満宮', 64, 98, 48, '#d9b45c', 800, 1.06); }), 2.5, 3.8, [0, 18.4, 0.93]); const rope: P3[] = []; for (let i = 0; i <= 12; i++) { const t = i / 12 - 0.5; rope.push([t * 19, 14.6 - 1.4 * (1 - 4 * t * t), 0.4]); } k.line(skin(0xcdb77c, 0.8), rope, 0.34, 26, 8); for (const x of [-5.6, -1.9, 1.9, 5.6]) k.box(skin(0xf4f0e4, 0.8), [0.6, 1.7, 0.05], [x, 12.6, 0.5], [0, 0, 0.1]); });
/** 電車の道。両側の敷石と、線路を埋めた二筋 */
const lane = (k: Kit) => { const r = roll(33); k.box(skin(0x5c5b58, 0.55), [30, 0.16, 120], [0, 0.02, 60]); for (let z = 2; z < 118; z += 3) for (const s of [-1, 1]) { k.box(STONE([0x8f8a7e, 0x857f73, 0x999386][Math.floor(r() * 3)]!), [1.5, 0.08, 2.9], [s * 2.7, 0.12, z]); k.box(STONE([0x6d6a63, 0x747068][Math.floor(r() * 2)]!), [3.6, 0.3, 2.9], [s * 13.4, 0.12, z]); } for (const s of [-1, 1]) k.box(STONE(0x55524c), [0.7, 0.1, 118], [s * 11.2, 0.1, 60]); };
/** 映画の貼り紙。題は作り話 */
const posters = (k: Kit) => k.at([-16.6, 0, 33], [0, Math.PI / 2, 0], 1, () => { const w = WOOD(0x4a3322); k.box(w, [9.6, 7.4, 0.3], [0, 6, 0]); for (const x of [-4.4, 4.4]) k.box(w, [0.4, 10, 0.4], [x, 5, -0.1]); k.face(sheet('eiga', 768, 576, (g) => { g.fillStyle = '#d9c9a2'; g.fillRect(0, 0, 768, 576); ([['#a3271c', '#f3e6c4', '雨の千本', '総天然色'], ['#1f3a5c', '#f0dfa8', '帰り船', '主演 松原竜太郎'], ['#2b2420', '#e6b23c', '西陣の女', '近日上映']] as const).forEach(([bg, ink, a, b], i) => { const x = 14 + i * 250; g.fillStyle = bg; g.fillRect(x, 16, 240, 544); g.fillStyle = 'rgba(255,240,200,.16)'; g.beginPath(); g.arc(x + 90, 330, 96, 0, 7); g.fill(); g.fillStyle = 'rgba(20,12,8,.5)'; g.beginPath(); g.ellipse(x + 92, 340, 44, 58, 0, 0, 7); g.fill(); g.fillRect(x + 30, 400, 124, 160); tate(g, a, x + 180, 210, 66, ink, 800, 1.1); tate(g, b, x + 40, 150, 26, ink, 700, 1.08); }); }), 9, 6.75, [0, 6, 0.18]); });
/** 電柱と、郵便箱と、商店街の張り出し看板 */
const trade = (k: Kit) => { for (const [x, z] of [[-13.6, 88], [13.6, 50], [-13.6, 14]] as const) { k.rod(WOOD(0x4a3a2e), 0.62, 0.48, 38, [x, 19, z], undefined, 12); for (const y of [33, 35.6]) k.box(WOOD(0x3c2f26), [7, 0.4, 0.4], [x, y, z]); } for (const y of [33.4, 36]) for (const e of [-2.8, 2.8]) { k.sag(skin(0x1c1b1a, 0.6), [-13.6 + e, y, 88], [13.6 + e, y, 50], 2.2, 0.07); k.sag(skin(0x1c1b1a, 0.6), [13.6 + e, y, 50], [-13.6 + e, y, 14], 2.2, 0.07); }
  k.at([12.9, 0, 60], [0, 0, 0], 1, () => { const r = skin(0xb3271c, 0.35); k.rod(r, 1.1, 1.1, 6.2, [0, 3.9, 0], undefined, 24); k.rod(r, 1.35, 1.3, 1, [0, 0.5, 0], undefined, 24); k.ball(r, 1.3, [0, 7, 0], [1, 0.5, 1]); k.box(skin(0x1c1412, 0.6), [0.1, 0.24, 1.2], [-1.12, 6, 0]); k.box(skin(0xf0e8d4, 0.8), [0.1, 1.3, 0.9], [-1.13, 4.4, 0]); });
  ([[-1, 76, '北野湯', '#24485c', '#efe3c4'], [1, 82, '下駄', '#6e2a22', '#f0dcae'], [-1, 47, '糸と釦', '#e2d3ac', '#31291f'], [1, 45, '京菓子', '#3d5a3a', '#efe3c4'], [-1, 20, '写真館', '#28304a', '#e8d9b0'], [1, 16, '貸本', '#8a6a26', '#fbf1d6']] as const).forEach(([s, z, w, bg, ink]) => { k.box(WOOD(0x2f241c), [3.6, 8.2, 0.5], [s * 12.6, 15.6, z]); k.bar(skin(0x2a2826, 0.5), [s * 18, 19.2, z], [s * 10.8, 19.2, z], 0.12, 6); for (const e of [-1, 1]) k.face(sheet(`kan-${w}`, 160, 384, (g) => { g.fillStyle = bg; g.fillRect(0, 0, 160, 384); g.strokeStyle = ink; g.lineWidth = 5; g.strokeRect(9, 9, 142, 366); tate(g, w, 80, 194, Math.min(108, 330 / w.length), ink, 800, 1.06); }), 3.2, 7.8, [s * 12.6, 15.6, z + e * 0.27], [0, e > 0 ? 0 : Math.PI, 0]); }); };
/** 辰造の床几と、煙草の箱 */
const seat = (k: Kit) => { k.at([-13, 0, 66], [0, Math.PI / 2, 0], 1, () => { const w = WOOD(0x7a5638); k.box(w, [8.4, 0.3, 2.6], [0, 2.3, -0.6]); for (const x of [-3.6, 3.6]) for (const z of [-1.4, 0.2]) k.box(w, [0.36, 2.3, 0.36], [x, 1.15, z]); k.box(skin(0x8a2c22, 0.8), [3.4, 0.1, 2.5], [-2.3, 2.5, -0.6]); k.rod(skin(0xe8e2d2, 0.4), 0.42, 0.5, 0.8, [2.6, 2.86, -0.5]); }); };
/** 大黒さんを彫った台。口もとに窪み */
export const LIP: P3 = [-12.02, 3.62, -56.92];
const daikoku = (k: Kit) => k.at([-13.5, 0, -58], [0, 0.94, 0], 1, () => { const a = STONE(0x8f8b80), b = STONE(0xa29d90); k.box(STONE(0x76736a), [5, 1.2, 4.4], [0, 0.6, 0]); k.box(a, [4, 3.8, 3.2], [0, 3, 0]); k.ball(b, 0.95, [0, 3.95, 1.45], [1.05, 0.95, 0.5]); k.ball(b, 1.15, [0, 4.62, 1.35], [1.05, 0.4, 0.5]); k.ball(b, 1.2, [0, 2.35, 1.4], [1.1, 0.85, 0.5]); for (const s of [-1, 1]) { k.ball(b, 0.3, [s * 0.95, 3.8, 1.5], [0.6, 1.4, 0.5]); k.line(STONE(0x4e4b45), [[s * 0.18, 4.12, 1.93], [s * 0.36, 4.2, 1.92], [s * 0.55, 4.1, 1.86]], 0.05, 6, 4); k.ball(b, 0.26, [s * 0.42, 3.8, 1.85], [1, 0.8, 0.5]); } k.ball(STONE(0x4e4b45), 0.28, [0, 3.58, 1.86], [1.35, 0.5, 0.35]); k.line(b, [[-0.3, 3.42, 1.92], [0, 3.36, 2.05], [0.3, 3.42, 1.92]], 0.1, 8, 6); k.ball(b, 0.55, [-1.2, 1.9, 1.5], [1, 1, 0.5]); });
/** 三光門。梁に日と月。星は無い */
const sanko = (k: Kit) => { gate(k, [-17, 0, -193], 1.12); k.at([-17, 12.6, -187.4], [0, 0, 0], 1, () => { k.box(skin(0x2f6a5c, 0.6), [15, 3, 0.4], [0, 0, 0]); k.box(skin(0xb3301f, 0.6), [15.6, 0.4, 0.5], [0, 1.7, 0]); k.box(skin(0xb3301f, 0.6), [15.6, 0.4, 0.5], [0, -1.7, 0]); k.rod(skin(0xd8403a, 0.4), 1.15, 1.15, 0.24, [-4.4, 0, 0.3], [Math.PI / 2, 0, 0], 30); k.ring(skin(0xe0b04a, 0.35), 1.25, 0.12, [-4.4, 0, 0.36]); k.rod(skin(0xe6e2d4, 0.35), 1.15, 1.15, 0.2, [4.4, 0, 0.3], [Math.PI / 2, 0, 0], 30); k.rod(skin(0x2f6a5c, 0.6), 1.02, 1.02, 0.24, [4.85, 0.3, 0.34], [Math.PI / 2, 0, 0], 30); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) k.ball(skin([0xe6d9b4, 0x6fa39a, 0xd9b45c][i]!, 0.6), 0.55, [s * (1 + i * 0.75), -0.4 + 0.3 * Math.sin(i * 2), 0.24], [1.3, 0.5, 0.35]); }); };
/** 地主社。参道の突き当たりに、門より先からある社 */
const jinushi = (k: Kit) => k.at([15, 0, -178], [0, 0, 0], 1, () => { const w = skin(0xa8432f, 0.7), wh = skin(0xe2d8c0, 0.85); k.box(STONE(), [13, 1.4, 11], [0, 0.7, 0]); for (let i = 0; i < 3; i++) k.box(STONE(0x99958a), [5, 0.5, 1.2], [0, 1.1 - i * 0.4, 5.9 + i * 0.9]); for (const x of [-4.4, 4.4]) for (const z of [-3.4, 3.4]) k.rod(w, 0.36, 0.36, 7, [x, 4.9, z], undefined, 12); k.box(wh, [8.4, 6, 6], [0, 4.6, -0.3]); for (const x of [-1.5, 1.5]) { k.box(WOOD(0x5a3322), [2.8, 4.6, 0.3], [x, 4, 2.8]); for (let q = -2; q <= 2; q++) k.box(skin(0xc99a45, 0.5), [0.1, 4, 0.1], [x + q * 0.5, 4, 3]); } k.box(w, [9.6, 0.5, 7.6], [0, 8.2, 0]); hip(k, skin(0x55483c, 0.8), 8, 2.4, 4.4, 8.6, 6.8); const rope = skin(0xcdb77c, 0.8); k.line(rope, [[-3.6, 7.6, 3.9], [0, 6.9, 4], [3.6, 7.6, 3.9]], 0.22, 14, 7); k.line(skin(0xb3301f, 0.7), [[0, 7.4, 4], [0.1, 4.4, 4.2], [0, 2.6, 4.2]], 0.16, 10, 6); k.ball(skin(0xc99a45, 0.4), 0.46, [0, 7, 4.1]); k.box(WOOD(0x6b4a32), [3.4, 1.2, 1.4], [0, 2, 4.4]); });
/** 楼門だけは、くぐった後に目の前をふさがないよう、別に組む */
const romon = (k: Kit) => { gate(k, [0, 0, -120], 1.72); chinowa(k, [0, 7, -107.6], 7.3); for (const s of [-1, 1]) wall(k, [s * 25, 0, -121], [s * 40, 0, -121]); };
const town = (k: Kit) => {
  lane(k); posters(k); trade(k); seat(k);
  // 参道
  { const r = roll(41); for (let j = 0; j < 31; j++) { let x = -7; const a = 3.4 + r() * 2.4, b = 4 + r() * 2.4; for (const w of [a, b, 14 - a - b]) { k.box(STONE(new THREE.Color(0x97928a).multiplyScalar(0.86 + r() * 0.2).getHex()), [w - 0.12, 0.2, 5.84], [x + w / 2, 0.05 + r() * 0.03, -6 - j * 6]); x += w; } } for (const e of [-1, 1]) k.box(STONE(0x6f6c64), [0.6, 0.3, 186], [e * 7.4, 0.08, -96]); for (let i = 0; i < 9; i++) k.box(STONE([0x8f8b82, 0x99958b][i % 2]!), [5.7, 0.2, 8], [40 + i * 5.8, 0.05, -157]); for (let i = 0; i < 6; i++) k.box(STONE([0x8f8b82, 0x99958b][i % 2]!), [5.6, 0.2, 6], [5 + i * 5.8, 0.05, -157]); for (let i = 0; i < 4; i++) k.box(STONE(0x928e84), [5, 0.2, 5.4], [-4.6 - i * 3.6, 0.06, -170 - i * 3.4], [0, 0.8, 0]); }
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) if (!(i === 2 && s < 0) && !(i === 0 && s > 0)) toro(k, [s * 13.5, 0, -20 - i * 19], 1.12); daikoku(k); k.at([-13.5, 4.6, -58], [0, 0, 0], 1.02, () => toro(k, [0, -3.4, 0], 0.9));
  ox(k, [22, 0, -26], Math.PI + 0.55); ema(k, [-21, 0, -30], 0.9); fence(k, 18, -3, -14); fence(k, 28, -3, -14);
  for (const s of [-1, 1]) { fence(k, s * 36, -4, -112); for (let i = 0; i < 3; i++) stall(k, i * 2 + (s > 0 ? 1 : 0), [s * 28.5, 0, -48 - i * 21], -s * Math.PI / 2, 1, false, i + 3 * (s + 1)); for (let i = 0; i < 7; i++) tree(k, [s * (41 + (i % 2) * 9), 0, -12 - i * 17], 17 + (i % 3) * 3, 80 + i * 2 + s, [0x4f7a45, 0x5f8d4c, 0x44693c]); }
  for (let i = 0; i < 6; i++) tree(k, [-30 + i * 13 + (i > 1 ? 14 : 0), 0, -206 - (i % 2) * 6], 20 + (i % 3) * 3, 120 + i, [0x45703f, 0x547f46, 0x3c6137]);
  // 前庭と東門の道の塀
  wall(k, [-38, 0, -122], [-38, 0, -196]); wall(k, [-38, 0, -196], [-35, 0, -196]); wall(k, [2, 0, -196], [41, 0, -196]); wall(k, [41, 0, -196], [41, 0, -168.5]); wall(k, [41, 0, -145.5], [41, 0, -122]); wall(k, [41, 0, -145], [128, 0, -145]); for (const z of [-146, -168]) { k.box(WOOD(0x4b3324), [1.6, 15, 1.6], [41, 7.5, z]); } k.box(WOOD(0x4b3324), [1.8, 1.4, 26], [41, 15, -157]); for (const s of [-1, 1]) k.box(skin(0x43474c, 0.55), [4, 0.5, 28], [41 + s * 1.7, 16.6, -157], [0, 0, -s * 0.4]);
  sanko(k); jinushi(k); toro(k, [0, 0, -160], 1.2);
  // 床几とビールの箱。まだ出番の前
  k.at([98, 0, -166.4], [0, 0, 0], 1, () => { for (let i = 0; i < 3; i++) { const c = WOOD(0xa07a3e); k.box(c, [3.2, 2, 2.4], [i < 2 ? i * 3.4 : 1.6, i < 2 ? 1 : 3, 0]); k.box(skin(0x6a4a22, 0.8), [2.8, 0.5, 0.08], [i < 2 ? i * 3.4 : 1.6, (i < 2 ? 1 : 3) + 0.2, 1.22]); } k.face(sheet('beer', 192, 256, (g) => { g.fillStyle = '#efe6cf'; g.fillRect(0, 0, 192, 256); tate(g, '麦酒', 124, 128, 76, '#a3271c', 800, 1.1); tate(g, '七月より', 48, 128, 42, '#1d1713', 800, 1.1); }), 2.6, 3.5, [6.6, 5, -1.2]); });
};
/** 北と西の山。空と一緒に、主に付いてくる */
const hills = (k: Kit) => { for (const [x, z, w, h] of [[-120, -240, 120, 40], [-10, -262, 130, 32], [120, -250, 120, 46], [-230, -130, 90, 48], [230, -120, 90, 40]] as const) k.ball(skin(0x5d7478, 1), 1, [x, -4, z], [w, h, 24], undefined, 24); };
const HOMES = [[-1, 82, 0, ['湯', '#24485c', '#efe3c4']], [-1, 27, 1, ['釦', '#5a3a2c', '#efe3c4']], [1, 82, 2, ['履物', '#6e2a22', '#f0dcae']], [1, 27, 4, ['織', '#26324f', '#efe3c4']]] as const;
const LANTERN = [[-24, 0], [-8, 1], [8, 0], [24, 1]] as const;

/** 番傘。紙の色と骨 */
function kasa(i: number) { const [bg, band] = ([['#a8322a', '#efe6d2'], ['#3f6a63', '#efe6d2'], ['#c9a45a', '#7a4a22']] as const)[i]!; return build((k) => { const m = sheet(`bangasa${i}`, 1024, 128, (g) => { g.fillStyle = bg; g.fillRect(0, 0, 1024, 128); g.fillStyle = band; g.fillRect(0, 48, 1024, 30); for (let j = 0; j < 36; j++) { g.fillStyle = 'rgba(20,12,8,.34)'; g.fillRect(j * 28.45, 0, 2.4, 128); g.fillStyle = 'rgba(255,246,226,.12)'; g.fillRect(j * 28.45 + 3, 0, 9, 128); } g.fillStyle = '#17120f'; g.fillRect(0, 0, 1024, 12); g.fillRect(0, 122, 1024, 6); }, 0.4); m.side = THREE.DoubleSide; const y = 9.1; k.add(new THREE.ConeGeometry(4.5, 1.7, 36, 3, true), m, [0, y, 0]); for (let j = 0; j < 18; j++) { const a = (j / 18) * Math.PI * 2; k.bar(skin(0xb79a5a, 0.7), [0, y + 0.55, 0], [Math.cos(a) * 4.4, y - 0.88, Math.sin(a) * 4.4], 0.04, 3); k.bar(skin(0xb79a5a, 0.7), [0, y - 1.7, 0], [Math.cos(a) * 2.3, y - 0.16, Math.sin(a) * 2.3], 0.03, 3); } k.rod(skin(0x8a6238, 0.5), 0.11, 0.09, y + 1.2, [0, (y + 1.2) / 2 - 0.4, 0], undefined, 9); k.rod(skin(0x17110e, 0.4), 0.26, 0.12, 0.6, [0, y + 1, 0], undefined, 9); for (let j = 0; j < 6; j++) k.ring(skin(0x3a2417, 0.6), 0.13, 0.04, [0, -0.2 + j * 0.16, 0], [Math.PI / 2, 0, 0], undefined, 8); }); }
/** 傘の柄を握る手の高さ */
const GRIP = { r: [0.5, 0.1, 0] as const, p: [0.92, 4.66, 3.02] as P3, girl: [0.62, 4.8, 2.9] as P3 };

/** 町の人。近づくと顔を向け、話しながら身ぶりをする */
function Soul({ id, who, sit = false, umbrella }: { id: WalkId; who: Folk; sit?: boolean; umbrella?: number }) {
  const at = SPOTS[id], d = useMemo(() => coarse(0.7, () => makeFolk(who)), [who]), p = useMemo(() => new Puppet(d), [d]), shade = useMemo(() => (umbrella === undefined ? null : kasa(umbrella)), [umbrella]), root = useRef<THREE.Group>(null), look = useRef(0); useEffect(() => () => { d.dispose(); if (shade) discard(shade); }, [d, shade]);
  useFrame(({ clock }, raw) => {
    const far = Math.hypot(me.x - at.x, me.z - at.z); root.current!.visible = far < 120; if (far > 120) return; const t = settings().motion ? clock.elapsedTime : 1, dt = Math.min(0.05, raw), talk = store.meet?.id === id, saying = talk && store.meet!.line.by === true, a = manner(4 + t, t, 'calm', at.x * 0.1, false);
    const want = far < 26 ? Math.max(-0.7, Math.min(0.7, Math.atan2(Math.sin(Math.atan2(me.x - at.x, me.z - at.z) - at.face), Math.cos(Math.atan2(me.x - at.x, me.z - at.z) - at.face)))) : 0; look.current += (want - look.current) * Math.min(1, dt * 3);
    const nod = saying ? 0.07 * Math.max(0, Math.sin(t * 2.1)) ** 3 : 0, lift = saying ? 0.18 * Math.max(0, Math.sin(t * 0.9)) ** 2 : 0, mood: Mood = talk && store.meet!.warm ? 'glad' : 'calm';
    p.move({ pose: { ...REST, ...(talk ? {} : { twist: a.pose.twist }), sit: sit ? 0.55 : 0, l: [lift, 0, 0], r: shade ? GRIP.r : [lift * 0.8, 0, 0], lean: 0.02 + nod }, head: [nod * 1.4 + (talk ? 0 : a.head[0]), look.current * 0.8, talk ? 0.04 * Math.sin(t * 0.8) : a.head[2]] }, dt, t, mood);
  });
  return <group ref={root} position={[at.x, sit ? 0.55 : 0.1, at.z]} rotation-y={at.face}><primitive object={d.root} dispose={null} />{shade && <primitive object={shade} position={GRIP.girl as [number, number, number]} rotation={[-0.2, 0, 0.04]} />}</group>;
}
/** 行き交う人。主が近づけば、道を譲る */
function Passer({ look, lane: x0, from, dir, pace, tall }: { look: number; lane: number; from: number; dir: number; pace: number; tall: number }) {
  const x = useMemo(() => person(look), [look]), root = useRef<THREE.Group>(null), legs = useMemo(() => [-1, 1].map((s) => { const g = x.leg.clone(); g.position.set(s * x.stance, x.hip, 0); return g; }), [x]), s = useMemo(() => ({ z: from, side: 0, step: look }), [from, look]); useEffect(() => () => { discard(x.body); discard(x.leg); discard(x.kasa); }, [x]);
  useFrame((_, raw) => {
    const dt = settings().motion ? Math.min(0.05, raw) : 0, g = root.current!, k = x.size * tall, dz = me.z - s.z, near = Math.abs(dz) < 15 && Math.abs(me.x - x0) < 7.5, stop = Math.hypot(me.x - x0 - s.side, dz) < 5.4 && dz * dir > 0; s.side += ((near ? (me.x > x0 ? -1 : 1) * 4 : 0) - s.side) * Math.min(1, dt * 1.7); if (!stop) { s.z += dir * pace * dt; s.step += (pace * dt * 1.0) / k; } if (s.z > 112) s.z = -98; if (s.z < -98) s.z = 112;
    // 端では、傘の陰に小さくなって消える
    const edge = Math.min(1, Math.min(112 - s.z, s.z + 98) / 5); g.visible = edge > 0.05 && dz > -11 && dz < 150 && !(store.meet && Math.abs(dz) < 24); g.position.set(Math.max(-9, Math.min(9, x0 + s.side)), 0.1 + 0.16 * Math.abs(Math.sin(s.step)), s.z); g.rotation.set(0, dir > 0 ? 0 : Math.PI, 0.03 * Math.sin(s.step)); g.scale.setScalar(k * Math.max(0.001, edge)); legs.forEach((l, i) => { l.rotation.x = stop ? 0 : 0.34 * Math.sin(s.step + i * Math.PI); });
  });
  return <group ref={root}><primitive object={x.body} />{legs.map((g, i) => <primitive key={i} object={g} />)}<primitive object={x.kasa} /></group>;
}
/** 主。傘を差して歩く。足もとに影を落とす */
function Walker() {
  const d = useMemo(() => coarse(0.8, () => makeFolk('aruji')), []), p = useMemo(() => new Puppet(d), [d]), root = useRef<THREE.Group>(null), shade = useMemo(() => kasa(0), []), beat = useRef(0); useEffect(() => () => { d.dispose(); discard(shade); }, [d, shade]);
  useFrame(({ clock }, raw) => {
    const dt = Math.min(0.05, raw), t = settings().motion ? clock.elapsedTime : 1, g = root.current!, m = store.meet, talk = m !== null; let look: number | null = null; if (talk) { const s = SPOTS[m.id]; look = Math.atan2(s.x - me.x, s.z - me.z); }
    const got = me.tick(dt, look); if (got) store.meetUp(got); const near = me.near(); if (near !== store.nearby) store.come(near);
    if (me.gait > 0.05 || talk) stir(300); const n = Math.floor(me.step / Math.PI); if (n !== beat.current) { beat.current = n; if (me.gait > 0.3) sfx.step(me.z > 2); }
    g.position.set(me.x, 0.1 + 0.1 * me.gait * Math.abs(Math.cos(me.step)), me.z); g.rotation.y = me.ry; const still = 1 - Math.min(1, me.gait), stone = m?.id === 'ishi';
    p.move({ pose: { ...REST, gait: me.gait, step: me.step, r: [GRIP.r[0] + 0.02 * Math.sin(t * 1.3), GRIP.r[1], 0], l: [stone ? 0.75 : 0.16 * me.gait * Math.sin(me.step), 0, 0], lean: 0.03 + 0.03 * me.gait + (stone ? 0.12 : 0), twist: 0 }, head: [0.02, 0.1 * Math.sin(t * 0.5) * still * (talk ? 0.3 : 1), 0.02 * Math.sin(t * 0.7)] }, dt, t);
    // 茅の輪をくぐる
    if (Math.abs(me.z + 107.6) < 0.6 && store.ring !== 1) store.passRing(); else if (Math.abs(me.z + 107.6) > 6) store.ring = 0;
  });
  return <group ref={root}><primitive object={d.root} dispose={null} /><primitive object={shade} position={GRIP.p as [number, number, number]} rotation={[-0.2, 0, -0.05]} /></group>;
}
/** 大黒さんの口に乗せる石。合わなければ転がり落ちる */
function Pebble() {
  const st = useSel((s) => s.stone), ref = useRef<THREE.Mesh>(null), t = useRef(0), g = useMemo(() => { const o = new THREE.IcosahedronGeometry(0.3, 3); return o; }, []), m = useMemo(() => new THREE.MeshStandardMaterial({ color: 0x5b6470, roughness: 0.35 }), []); useEffect(() => { t.current = 0; }, [st]); useEffect(() => () => { g.dispose(); m.dispose(); }, [g, m]);
  useFrame((_, dt) => { const o = ref.current!; o.visible = !!st; if (!st) return; stir(300); t.current = settings().motion ? t.current + Math.min(0.05, dt) : 9; const q = t.current, set = Math.min(1, q / 0.6), out = [Math.sin(0.94), Math.cos(0.94)] as const; let away = 1.2 * (1 - set) * (1 - set), y = 0.5 * (1 - set), spin = 0; if (st.id !== 'flat' && q > 1) { const f = q - 1, fall = Math.min(f, 0.62); away = 0.2 + 1.5 * Math.min(f, 1.5); y = -9 * fall * fall; if (f > 0.62) y = Math.max(-3.3, -3.46 + 0.5 * Math.abs(Math.sin((f - 0.62) * 7)) * Math.exp(-(f - 0.62) * 4)); spin = Math.min(f, 1.5) * 9; } o.position.set(LIP[0] + out[0] * away, LIP[1] + y, LIP[2] + out[1] * away); o.rotation.set(spin, 0.94, 0); o.scale.set(...((st.id === 'flat' ? [1.25, 0.5, 0.8] : st.id === 'edge' ? [1, 0.9, 0.62] : [1, 1, 1]) as P3)); });
  return <mesh ref={ref} geometry={g} material={m} castShadow />;
}
/** 話せる人の頭の上の、小さな灯 */
function Beacon({ id }: { id: WalkId }) { const seen = useSel((s) => s.strolled.includes(id)), open = useSel((s) => s.meet !== null), at = SPOTS[id], ref = useRef<THREE.Mesh>(null), m = useMemo(() => new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, depthWrite: false }), []); useEffect(() => () => m.dispose(), [m]); useFrame(({ clock }) => { const o = ref.current!, d = Math.hypot(me.x - at.x, me.z - at.z), t = settings().motion ? clock.elapsedTime : 0; o.visible = !seen && !open && d < 90; m.opacity = 0.75 + 0.2 * Math.sin(t * 2.4); o.position.y = (MEETS[id].who ? 14.6 : id === 'hoshi' ? 19 : 14.8) + 0.3 * Math.sin(t * 1.8); o.rotation.y = t * 0.9; }); return <mesh ref={ref} material={m} position={[at.x, 14, id === 'hoshi' ? -183 : at.z]} scale={[0.62, 1, 0.62]}><octahedronGeometry args={[0.8]} /></mesh>; }

const HERE = new THREE.Vector3(...KITANO);
/** 話す二人の、どちら側から見るか */
const SIDE: Record<WalkId, number> = { densha: -1, hata: 1, ushi: -1, ishi: 1, chaya: 1, hoshi: 1 };
/** 目。主の後ろを付いて歩き、話の間は二人の横へ回る */
function Eye({ romonAt, toriiAt, pineAt }: Record<'romonAt' | 'toriiAt' | 'pineAt', React.RefObject<THREE.Group | null>>) {
  const { camera, size } = useThree(), eye = useMemo(() => new THREE.Vector3(), []), at = useMemo(() => new THREE.Vector3(), []), e = useMemo(() => new THREE.Vector3(), []), a = useMemo(() => new THREE.Vector3(), []), on = useRef(false), shift = useRef([0, 0]); useEffect(() => () => { (camera as THREE.PerspectiveCamera).clearViewOffset(); }, [camera]);
  useFrame((_, raw) => {
    const c = camera as THREE.PerspectiveCamera, tall = size.width / size.height, m = store.meet, slim = tall < 1, dt = Math.min(0.05, raw); let fov = slim ? 56 : 42;
    if (m) {
      // 二人を横から見る。相手の顔が斜めに見える側へ回る
      const s = SPOTS[m.id], [px, pz] = s.stand, l = Math.hypot(px - s.x, pz - s.z), fx = (px - s.x) / l, fz = (pz - s.z) / l, side = SIDE[m.id];
      if (m.id === 'hoshi') { e.set(-3, 5, -163); a.set(-16, 9.4, -185); fov = slim ? 66 : 48; }
      else if (m.id === 'ishi') { e.set(0.6, 6.2, -48.4); a.set(-10.8, 5.2, -58.6); fov = slim ? 62 : 44; }
      else { const w = m.id === 'chaya' ? 5 : 8, q = slim ? 21 : 17; e.set((s.x + px) / 2 + fx * w + fz * side * q, 8.6, (s.z + pz) / 2 + fz * w - fx * side * q); a.set((s.x + px) / 2, 7.2, (s.z + pz) / 2); fov = slim ? 60 : 46; }
    } else { const back = slim ? 31 : 27, up = slim ? 17 : 14.6; e.set(me.x * 0.94, up, me.z + back); a.set(me.x * 0.97, slim ? 5.4 : 6.6, me.z - 8); const q = Math.max(0, Math.min(1, (me.x - 26) / 14)); /* 東の道では、塀の上から見下ろす */ e.z += (-144.4 - e.z) * q; e.y += (slim ? 9 : 3.6) * q; a.y -= 1.4 * q; fov += (slim ? 20 : 10) * q; }
    const k = !on.current || !settings().motion ? 1 : 1 - Math.exp(-dt * (m ? 3.2 : 4.6)); on.current = true; eye.lerp(e, k); at.lerp(a, k); c.position.copy(eye).add(HERE); c.up.set(0, 1, 0); c.lookAt(at.x + HERE.x, at.y + HERE.y, at.z + HERE.z); const f = c.fov + (fov - c.fov) * k; if (Math.abs(f - c.fov) > 0.001) { c.fov = f; c.updateProjectionMatrix(); } /* 話の紙が載るぶん、絵を脇へ寄せる */ const o = shift.current, ox = m && !slim ? 0.21 : 0, oy = m && slim ? 0.25 : 0; if (Math.abs(o[0]! - ox) + Math.abs(o[1]! - oy) > 0.0005 || !c.view || c.view.fullWidth !== size.width || c.view.fullHeight !== size.height) { o[0]! += (ox - o[0]!) * k; o[1]! += (oy - o[1]!) * k; c.setViewOffset(size.width, size.height, o[0]! * size.width, o[1]! * size.height, size.width, size.height); } c.layers.enable(INDOOR); c.layers.enable(UNMIRRORED); c.updateMatrixWorld(); if (eye.distanceTo(e) > 0.05) stir(200);
    // 楼門をくぐったら、目の前から外す
    romonAt.current!.visible = !(me.z < -122 && eye.z < -86); toriiAt.current!.visible = me.z > -2; pineAt.current!.visible = !(me.z < -11 && me.z > -52 && eye.z < 26 && me.x > 1) || !!m && m.id !== 'ushi';
  });
  return null;
}
/** 手綱。押した所へ歩く・引いて歩く・矢印で歩く */
function Rein() {
  const { gl, camera } = useThree();
  useEffect(() => {
    const el = gl.domElement, keys = new Set<string>(), ray = new THREE.Raycaster(), floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), -KITANO[1]), hit = new THREE.Vector3(); let grip: { id: number; x: number; y: number; t: number; far: boolean } | null = null;
    const steer = () => { const x = (keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0), z = (keys.has('d') ? 1 : 0) - (keys.has('u') ? 1 : 0), n = Math.hypot(x, z) || 1; me.stick = [x / n, z / n]; }, busy = () => store.meet !== null || store.modal !== null || store.trip !== null;
    const NAME: Record<string, string> = { ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r' };
    const down = (e: PointerEvent) => { if (busy() || grip) return; grip = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), far: false }; el.setPointerCapture(e.pointerId); };
    const move = (e: PointerEvent) => { if (!grip || e.pointerId !== grip.id) return; const x = e.clientX - grip.x, y = e.clientY - grip.y, l = Math.hypot(x, y); if (l > 14) grip.far = true; if (grip.far && !busy()) { const k = Math.min(1, l / 64) / Math.max(1, l); me.stick = [x * k, y * k]; store.rein = { x: grip.x, y: grip.y, dx: x * Math.min(1, 52 / Math.max(1, l)), dy: y * Math.min(1, 52 / Math.max(1, l)) }; store.poke(); } };
    const up = (e: PointerEvent) => { if (!grip || e.pointerId !== grip.id) return; const g = grip; grip = null; if (g.far) { me.stick = [0, 0]; store.rein = null; store.poke(); return; } if (e.type === 'pointercancel' || busy()) return;
      const r = el.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), camera);
      // 人や石を押したら、その前まで行って話す。体の高さで拾う
      let best: WalkId | null = null, d = 4.6; for (const id of Object.keys(SPOTS) as WalkId[]) { const s = SPOTS[id]; for (const y of [2, 6, 10]) { const v = new THREE.Vector3(s.x + KITANO[0], y + KITANO[1], s.z + KITANO[2]), q = ray.ray.distanceToPoint(v); if (q < d && v.distanceTo(ray.ray.origin) < 110) { d = q; best = id; } } }
      if (best) { const [x, z] = SPOTS[best].stand; if (Math.hypot(me.x - x, me.z - z) < 1) store.meetUp(best); else me.walk(x, z, best); sfx.tap(); } else if (ray.ray.intersectPlane(floor, hit) && hit.distanceTo(ray.ray.origin) < 190) me.walk(hit.x - KITANO[0], hit.z - KITANO[2]); };
    const key = (e: KeyboardEvent) => { const n = NAME[e.code]; if ((e.target as HTMLElement).closest?.('input, select')) return; if (n) { if (busy()) return; e.preventDefault(); keys.add(n); steer(); } else if ((e.code === 'KeyE' || ((e.code === 'Enter' || e.code === 'Space') && !(e.target as HTMLElement).closest?.('button'))) && !busy() && store.nearby) { e.preventDefault(); store.approach(); } }, lift = (e: KeyboardEvent) => { const n = NAME[e.code]; if (n) { keys.delete(n); steer(); } }, drop = () => { keys.clear(); me.stick = [0, 0]; grip = null; store.rein = null; };
    el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); addEventListener('keydown', key); addEventListener('keyup', lift); addEventListener('blur', drop); const off = store.subscribe(() => { if (busy() && (keys.size || grip)) drop(); });
    return () => { off(); drop(); el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); removeEventListener('keydown', key); removeEventListener('keyup', lift); removeEventListener('blur', drop); };
  }, [gl, camera]);
  return null;
}
export function Kitano() {
  const g = useMemo(() => build(town), []), r = useMemo(() => build(romon), []), ishi = useMemo(() => build((k) => torii(k, 0)), []), matsu = useMemo(() => build((k) => pine(k, [23, 0, -9], 24, 5, leafTex())), []), gateAt = useRef<THREE.Group>(null), treeAt = useRef<THREE.Group>(null), h = useMemo(() => build(hills, false), []), dome = useRef<THREE.Group>(null), door = useRef<THREE.Group>(null), rain = useRef<THREE.Group>(null); useEffect(() => () => { discard(g); discard(r); discard(h); discard(ishi); discard(matsu); }, [g, r, h, ishi, matsu]);
  const t = tile('earth'), ground = useMemo(() => new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normal, color: 0x8f8672, roughness: 0.62 }), [t]), sand = useMemo(() => { const p = new THREE.PlaneGeometry(620, 620), uv = p.attributes.uv!; for (let i = 0; i < 4; i++) uv.setXY(i, uv.getX(i) * 48, uv.getY(i) * 48); return p; }, []), sky = useMemo(() => { const m = skyTex().clone(); m.wrapS = THREE.RepeatWrapping; m.repeat.x = 2; m.needsUpdate = true; return new THREE.MeshBasicMaterial({ map: m, side: THREE.BackSide, fog: false }); }, []), top = useMemo(() => new THREE.MeshBasicMaterial({ fog: false }), []), hum = useRef(0);
  useEffect(() => () => { sand.dispose(); ground.dispose(); sky.map!.dispose(); sky.dispose(); top.dispose(); }, [sand, ground, sky, top]);
  useFrame((_, dt) => {
    const c = ([0, 1, 2] as const).map((i) => mixHour((h) => h.street[i]) * 0.72), a = (c[0]! + c[1]! + c[2]!) / 3, w = air.rain * 0.75; sky.color.setRGB(c[0]! + (a * 0.56 - c[0]!) * w, c[1]! + (a * 0.62 - c[1]!) * w, c[2]! + (a * 0.7 - c[2]!) * w); top.color.set(0x9fb4cc).multiply(sky.color);
    dome.current!.position.set(me.x, 0, me.z);
    if (rain.current) rain.current.position.set(Math.round(me.x / 6) * 6, -STREET.y, Math.round((me.z + 6) / 6) * 6 + 71);
    // きぬの家の機。近いほど、はっきり聞こえる
    hum.current += dt; const far = Math.hypot(me.x - 20, me.z - 28); if (hum.current > 0.92 && far < 44) { hum.current = 0; sfx.loom(1 - far / 44); }
  });
  return (
    <group position={KITANO as [number, number, number]}>
      <group ref={dome}><primitive object={h} /><mesh material={sky} position={[0, 70, 0]} rotation-y={Math.PI}><cylinderGeometry args={[300, 300, 330, 48, 1, true]} /></mesh><mesh material={top} position={[0, 230, 0]} rotation-x={Math.PI / 2}><circleGeometry args={[302, 40]} /></mesh></group>
      <mesh geometry={sand} material={ground} position={[0, 0, -60]} rotation-x={-Math.PI / 2} receiveShadow />
      <primitive object={g} /><group ref={door}><primitive object={r} /></group><group ref={gateAt}><primitive object={ishi} /></group><group ref={treeAt}><primitive object={matsu} /></group>
      <Fuse>{HOMES.map(([s, z, v, n]) => <group key={`${s}${z}`} position={[s * 19.6, 0, z]} rotation-y={-s * Math.PI / 2}><House x={0} v={v} open={false} noren={n} /></group>)}{[64, 118].map((x, i) => <group key={x} position={[x, 0, -170]}><House x={0} v={i + 3} open={false} noren={i ? ['花', '#7c2b24', '#f0dfbf'] : ['七', '#f0e6cc', '#a3271c']} /></group>)}</Fuse>
      {[64, 118].flatMap((x) => LANTERN.map(([d, f]) => <Chochin key={`${x}${d}`} p={[x + d, 17.4, -161.6]} text={f ? '七軒' : '上'} s={0.95} />))}
      <Soul id="densha" who="tatsuzo" sit /><Soul id="hata" who="kinu" /><Soul id="ushi" who="osumi" umbrella={2} /><Soul id="chaya" who="fumi" />
      {([[2, -5, 40, -1, 9, 0.9], [3, 5, -40, 1, 8, 0.88], [4, -4, -80, 1, 10, 0.9], [6, 4.4, 96, -1, 8.4, 0.9]] as const).map(([l, x, z, d, p, h]) => <Passer key={l} look={l} lane={x} from={z} dir={d} pace={p} tall={h} />)}
      <Walker /><Pebble />{(Object.keys(SPOTS) as WalkId[]).map((id) => <Beacon key={id} id={id} />)}
      <group ref={rain}><Rain /></group><Eye romonAt={door} toriiAt={gateAt} pineAt={treeAt} /><Rein />
    </group>
  );
}
