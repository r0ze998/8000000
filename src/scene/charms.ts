// おみくじに付いてくる縁起物の立体。1種につき4つの色柄がある (constants/charms.ts)

import * as THREE from 'three';
import { CharmKind, CharmLook } from '../types';
import { ModelBuilder } from './modelBuilder';
import { createRandom } from './noise';

type Vec3 = [number, number, number];
type Draw = (b: ModelBuilder, look: CharmLook) => void;

const C = {
  ink: '#33292a',
  gold: '#efbd4a',
  goldLight: '#ffdf8c',
  goldDark: '#c08a2c',
  hinoki: '#e2bd88',
  hinokiLight: '#f0d3a4',
  hinokiDark: '#a97a4a',
  timber: '#7a5236',
  lacquer: '#4a2b26',
  white: '#fffaf0',
  cream: '#f7e6c8',
  red: '#d63f26',
  redDark: '#a92c1b',
  pink: '#f3a5a0',
  bamboo: '#b9bd6a',
  bambooDark: '#8f9a4e',
  cord: '#d8432b',
};
const TAU = Math.PI * 2;

// =============================================================================
// 丸い形の上に描く道具
// =============================================================================

/** つぶした球。yaw は左右、pitch は上下の向きで、0 と 0 が正面 */
interface Egg {
  at: Vec3;
  r: number;
  size?: Vec3;
}

const onEgg = ({ at, r, size = [1, 1, 1] }: Egg, yaw: number, pitch: number, lift = 1.01): Vec3 => [
  at[0] + Math.sin(yaw) * Math.cos(pitch) * r * size[0] * lift,
  at[1] + Math.sin(pitch) * r * size[1] * lift,
  at[2] + Math.cos(yaw) * Math.cos(pitch) * r * size[2] * lift,
];

const egg = (b: ModelBuilder, shape: Egg, color: string, sides = 22) => b.ball(shape.r, color, { at: shape.at, size: shape.size }, sides);

/** 丸い模様を、面に沿って貼る。stretch で縦長にも横長にもなる */
const spot = (b: ModelBuilder, { at, r, size }: Egg, yaw: number, pitch: number, angle: number, color: string, lift = 1.012, stretch: [number, number] = [1, 1]) => {
  const geometry = new THREE.SphereGeometry(r * lift, 20, 5, 0, TAU, 0, angle);
  const position = geometry.getAttribute('position');
  const point = new THREE.Vector3();
  for (let i = 0; i < position.count; i += 1) {
    // 伸ばしたあとも、球の面から離れないようにする
    point.fromBufferAttribute(position as THREE.BufferAttribute, i);
    point.set(point.x * stretch[0], point.y, point.z * stretch[1]).setLength(r * lift);
    position.setXYZ(i, point.x, point.y, point.z);
  }
  geometry.rotateX(Math.PI / 2 - pitch).rotateY(yaw);
  geometry.computeVertexNormals();
  b.add(geometry, color, { at, size, smooth: true });
};

/** 点をつないだ、丸い筆の線 */
const stroke = (b: ModelBuilder, points: Vec3[], thick: number, color: string, end = thick) => {
  points.slice(1).forEach((to, i) => {
    const at = (k: number) => thick + (end - thick) * (k / (points.length - 1));
    b.limb(points[i] as Vec3, to, at(i), at(i + 1), color);
    b.ball(at(i + 1), color, { at: to }, 6);
  });
  b.ball(thick, color, { at: points[0] }, 6);
};

/** 球の上に引く線 */
const trace = (b: ModelBuilder, shape: Egg, path: Array<[number, number]>, thick: number, color: string, end = thick) =>
  stroke(b, path.map(([yaw, pitch]) => onEgg(shape, yaw, pitch)), thick, color, end);

const range = (count: number) => Array.from({ length: count }, (_, i) => i);

/** 回して作る器。[半径, 高さ] を下から並べる */
const turned = (b: ModelBuilder, profile: Array<[number, number]>, color: string, at: Vec3, turn?: Vec3, sides = 26) =>
  b.add(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), sides), color, { at, turn, smooth: true });

/** 座布団。角をふくらませ、四隅に房を付ける */
const cushion = (b: ModelBuilder, color: string, tassel: string, half = 0.27, y = 0) => {
  const shape = new THREE.Shape();
  range(48).forEach(i => {
    const a = (i / 48) * TAU;
    const r = half / Math.pow(Math.pow(Math.abs(Math.cos(a)), 5) + Math.pow(Math.abs(Math.sin(a)), 5), 1 / 5);
    if (i) shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    else shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  });
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.022, bevelEnabled: true, bevelSize: 0.022, bevelThickness: 0.022, bevelSegments: 3 });
  b.add(geometry.rotateX(-Math.PI / 2), color, { at: [0, y + 0.022, 0] });
  [-1, 1].forEach(x => [-1, 1].forEach(z => {
    b.ball(0.016, tassel, { at: [x * half * 0.97, y + 0.045, z * half * 0.97] }, 8);
    b.cylinder(0.007, 0.019, 0.05, tassel, { at: [x * half * 1.06, y + 0.026, z * half * 1.06], turn: [z * 0.9, 0, -x * 0.9] }, 8);
  }));
};

/** 脚のある、低い塗りの台 */
const stand = (b: ModelBuilder, w: number, d: number, h: number, color: string, edge = C.gold) => {
  b.box(w, 0.032, d, color, { at: [0, h - 0.016, 0] });
  b.box(w + 0.012, 0.008, d + 0.012, edge, { at: [0, h - 0.026, 0] });
  [-1, 1].forEach(x => [-1, 1].forEach(z => {
    b.box(0.04, h - 0.03, 0.04, color, { at: [x * (w / 2 - 0.035), (h - 0.03) / 2, z * (d / 2 - 0.035)] });
    b.box(0.056, 0.016, 0.056, color, { at: [x * (w / 2 - 0.035), 0.008, z * (d / 2 - 0.035)] });
  }));
};

/** 小判。正面を向けて立てる */
const koban = (b: ModelBuilder, at: Vec3, r: number, turn: Vec3 = [0, 0, 0]) => {
  const child = b.fresh();
  child.cylinder(r, r, 0.016, C.gold, { turn: [Math.PI / 2, 0, 0], size: [0.72, 1, 1] }, 26);
  child.add(new THREE.TorusGeometry(r * 0.9, r * 0.07, 6, 26), C.goldLight, { at: [0, 0, 0.008], size: [0.7, 1, 1], smooth: true });
  range(5).forEach(i => child.box(r * 0.62, r * 0.05, 0.004, C.goldDark, { at: [0, r * (0.46 - i * 0.23), 0.0095] }));
  const matrix = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...turn)).setPosition(...at);
  child.chunks.forEach(chunk => b.chunks.push({ ...chunk, geometry: chunk.geometry.translate(...chunk.at).applyMatrix4(matrix), at: [0, 0, 0] }));
};

// =============================================================================
// 置きもの
// =============================================================================

const maneki: Draw = (b, look) => {
  const [coat, shade, collar, seat, line] = ([
    ['#fffaf0', '#f1e4d0', C.red, '#c8362a', C.ink],
    ['#3d3738', '#2c2728', C.red, '#6b4ba0', '#f7e0b0'],
    ['#f1bf49', '#d79a2c', '#7b3fa0', '#2f6d5e', '#5a3510'],
    ['#fffaf0', '#f1e4d0', '#2f7f70', '#e29a3a', C.ink],
  ] as const)[look];
  cushion(b, seat, C.goldLight, 0.25);
  const body: Egg = { at: [0, 0.235, 0], r: 0.185, size: [1, 1.08, 0.92] };
  const head: Egg = { at: [0, 0.5, 0.025], r: 0.165, size: [1.12, 0.94, 0.96] };
  egg(b, body, coat);
  egg(b, head, coat);
  // 座った足と、背中へ回したしっぽ
  [-1, 1].forEach(x => {
    b.ball(0.085, coat, { at: [x * 0.13, 0.125, 0.09], size: [0.85, 0.9, 1.25] }, 14);
    b.ball(0.045, coat, { at: [x * 0.105, 0.085, 0.19], size: [1.1, 0.75, 1.2] }, 12);
    [-0.018, 0.018].forEach(d => b.box(0.005, 0.02, 0.006, shade, { at: [x * 0.105 + d, 0.085, 0.243] }));
  });
  stroke(b, range(9).map((i): Vec3 => [0.06 + Math.sin(i * 0.34) * 0.16, 0.11 + i * 0.022, -0.16 - Math.cos(i * 0.36) * 0.035]), 0.033, look === 3 ? '#e0812c' : coat, 0.026);
  // 左手で招く
  stroke(b, [[0.14, 0.33, 0.05], [0.215, 0.41, 0.075], [0.225, 0.52, 0.09]], 0.048, coat, 0.044);
  b.ball(0.058, coat, { at: [0.222, 0.585, 0.105], size: [0.95, 1.05, 0.9] }, 14);
  [-0.02, 0.004, 0.028].forEach(d => b.ball(0.0115, C.pink, { at: [0.216 + d, 0.6 - Math.abs(d) * 0.3, 0.155] }, 7));
  b.ball(0.02, C.pink, { at: [0.22, 0.572, 0.15], size: [1.2, 0.85, 0.5] }, 8);
  // 右手は小判を抱える
  koban(b, [-0.03, 0.215, 0.205], 0.112, [-0.1, 0, 0.12]);
  stroke(b, [[-0.15, 0.31, 0.06], [-0.165, 0.235, 0.15], [-0.095, 0.2, 0.215]], 0.044, coat, 0.04);
  // 耳
  [-1, 1].forEach(x => {
    b.cylinder(0.004, 0.062, 0.115, coat, { at: [x * 0.112, 0.658, 0.02], turn: [0.05, 0, -x * 0.24], size: [1, 1, 0.62] }, 14);
    b.cylinder(0.003, 0.038, 0.078, C.pink, { at: [x * 0.112, 0.647, 0.043], turn: [0.05, 0, -x * 0.24], size: [1, 1, 0.45] }, 12);
  });
  if (look === 3) {
    spot(b, head, 0.75, 0.62, 0.5, '#e0812c', 1.012, [1, 1.25]);
    spot(b, head, -0.95, 0.75, 0.42, '#463b3a', 1.012, [1.1, 1]);
    spot(b, body, 2.5, 0.35, 0.62, '#e0812c');
    spot(b, body, -2.2, -0.05, 0.5, '#463b3a');
    spot(b, body, -1.25, 0.1, 0.32, '#e0812c', 1.012, [1, 1.3]);
  }
  // 笑った目、鼻、口、ひげ、頬
  [-1, 1].forEach(x => {
    trace(b, head, range(7).map(i => [x * (0.24 + i * 0.062), 0.06 + Math.sin((i / 6) * Math.PI) * 0.13]), 0.0068, line);
    trace(b, head, range(5).map(i => [x * i * 0.05, -0.2 - Math.sin((i / 4) * Math.PI) * 0.08]), 0.0052, line);
    [0, 1].forEach(k => trace(b, head, [[x * 0.62, -0.1 - k * 0.15], [x * 0.98, -0.05 - k * 0.2]], 0.0036, line, 0.002));
    spot(b, head, x * 0.62, -0.17, 0.13, '#f5a79c');
  });
  b.ball(0.014, '#e8716b', { at: onEgg(head, 0, -0.1), size: [1.3, 0.85, 0.7] }, 9);
  // 首輪と鈴
  b.add(new THREE.TorusGeometry(0.132, 0.017, 9, 30), collar, { at: [0, 0.383, 0.015], turn: [Math.PI / 2 + 0.06, 0, 0], smooth: true });
  b.ball(0.033, C.gold, { at: [0, 0.358, 0.158] }, 14);
  b.box(0.036, 0.006, 0.008, C.goldDark, { at: [0, 0.352, 0.188] });
  b.ball(0.0075, C.ink, { at: [0, 0.343, 0.186] }, 6);
};

const daruma: Draw = (b, look) => {
  const [coat, seat, ink] = ([
    ['#cf3522', '#3d5fa3', C.gold],
    ['#fbf4e6', '#c8362a', C.gold],
    ['#edb93f', '#7a3f94', '#b5502a'],
    ['#2f5f94', '#d98a33', C.goldLight],
  ] as const)[look];
  cushion(b, seat, C.goldLight, 0.27);
  const body: Egg = { at: [0, 0.325, 0], r: 0.285, size: [1, 0.98, 0.96] };
  egg(b, body, coat, 30);
  // 顔のくぼみと、その縁
  spot(b, body, 0, 0.3, 0.66, look === 1 ? '#d9493a' : ink, 1.008, [1.12, 0.92]);
  spot(b, body, 0, 0.3, 0.61, C.cream, 1.02, [1.12, 0.92]);
  [-1, 1].forEach(x => {
    spot(b, body, x * 0.27, 0.31, 0.155, '#ffffff', 1.032);
    trace(b, { ...body, r: body.r * 1.026 }, range(13).map(i => {
      const a = (i / 12) * TAU;
      return [x * 0.27 + Math.cos(a) * 0.165, 0.31 + Math.sin(a) * 0.155];
    }), 0.0036, C.ink);
    // 眉は鶴、ひげは亀に見立てる
    trace(b, { ...body, r: body.r * 1.026 }, [[x * 0.08, 0.5], [x * 0.2, 0.6], [x * 0.38, 0.62], [x * 0.54, 0.5], [x * 0.6, 0.38]], 0.017, C.ink, 0.007);
    trace(b, { ...body, r: body.r * 1.026 }, [[x * 0.17, 0.11], [x * 0.32, 0.03], [x * 0.48, 0.06], [x * 0.57, 0.18]], 0.0135, C.ink, 0.006);
    [0.24, 0.38].forEach(yaw => trace(b, { ...body, r: body.r * 1.022 }, [[x * yaw, 0.06], [x * (yaw + 0.04), -0.08]], 0.0055, C.ink, 0.003));
    spot(b, body, x * 0.46, 0.15, 0.065, '#f2a08c', 1.026);
    // 衣のひだ
    [0, 1, 2].forEach(k => trace(b, body, range(8).map(i => [x * (0.34 + k * 0.2 + Math.sin(i * 0.4) * 0.22), -0.2 - k * 0.02 - i * 0.12]), 0.0085, ink, 0.005));
    trace(b, body, range(9).map(i => [x * (0.95 + i * 0.09), 0.62 - i * 0.1]), 0.0085, ink, 0.005);
    trace(b, body, range(7).map(i => [x * (1.15 + i * 0.09), 0.72 - i * 0.1]), 0.0065, ink, 0.004);
  });
  // 片目だけ入れてある。願いがかなったら、もう片方を入れる
  spot(b, body, -0.26, 0.31, 0.082, C.ink, 1.04);
  spot(b, body, -0.235, 0.345, 0.022, '#ffffff', 1.05);
  b.ball(0.019, '#eeb99a', { at: onEgg(body, 0, 0.21, 1.03), size: [1.15, 1, 0.8] }, 10);
  trace(b, { ...body, r: body.r * 1.026 }, [[-0.085, 0.045], [0, 0.02], [0.085, 0.045]], 0.0085, '#c23b2c');
  // 腹の宝珠
  const gem = onEgg(body, 0, -0.5, 1.0);
  b.ball(0.05, ink, { at: gem, size: [1, 1, 0.4], turn: [0.5, 0, 0] }, 14);
  b.cylinder(0.002, 0.03, 0.05, ink, { at: [gem[0], gem[1] + 0.052, gem[2] + 0.024], turn: [-0.4, 0, 0], size: [1, 1, 0.5] }, 10);
};

const tanuki: Draw = (b, look) => {
  const [coat, dark, hat, flask] = ([
    ['#8d5a37', '#5a3826', '#dcb266', '#f4ecdc'],
    ['#8b8f8c', '#4f5555', '#c7a25d', '#3f6f9d'],
    ['#4c4140', '#2f2829', '#c9552f', '#e8dcc0'],
    ['#e9dcc4', '#8a6a4c', '#6f8f5a', '#b5492f'],
  ] as const)[look];
  b.cylinder(0.25, 0.27, 0.04, '#aaa79c', { at: [0, 0.02, 0], size: [1, 1, 0.9], ground: true }, 24);
  const body: Egg = { at: [0, 0.27, 0], r: 0.2, size: [1, 1.05, 0.95] };
  const head: Egg = { at: [0, 0.53, 0.03], r: 0.145, size: [1.14, 0.94, 0.98] };
  egg(b, body, coat);
  spot(b, body, 0, -0.06, 0.83, C.cream, 1.02, [0.95, 1]);
  b.ball(0.011, '#c9a27c', { at: onEgg(body, 0, -0.2, 1.025) }, 8);
  [-1, 1].forEach(x => {
    b.ball(0.062, dark, { at: [x * 0.105, 0.07, 0.1], size: [1, 0.72, 1.45] }, 12);
    b.ball(0.034, dark, { at: [x * 0.118, 0.61, -0.005], size: [1, 1.1, 0.6] }, 10);
  });
  // しま模様の太いしっぽ
  [[0.17, 0.12, -0.13, 0.075], [0.245, 0.175, -0.155, 0.082], [0.285, 0.255, -0.155, 0.07], [0.29, 0.325, -0.14, 0.045]].forEach(([x, y, z, r], i) =>
    b.ball(r as number, i % 2 ? dark : coat, { at: [x as number, y as number, z as number] }, 12));
  egg(b, head, coat);
  // 目のまわりの黒い模様と、とぼけた顔
  [-1, 1].forEach(x => {
    spot(b, head, x * 0.47, 0.03, 0.34, dark, 1.012, [1.1, 0.85]);
    spot(b, head, x * 0.4, 0.07, 0.15, '#ffffff', 1.03);
    spot(b, head, x * 0.37, 0.05, 0.085, C.ink, 1.042);
    spot(b, head, x * 0.33, 0.1, 0.027, '#ffffff', 1.05);
  });
  const muzzle: Egg = { at: [0, 0.492, 0.152], r: 0.058, size: [1.2, 0.86, 0.85] };
  egg(b, muzzle, C.cream, 14);
  b.ball(0.019, C.ink, { at: [0, 0.517, 0.196], size: [1.25, 0.9, 0.8] }, 10);
  [-1, 1].forEach(x => trace(b, muzzle, range(5).map(i => [x * i * 0.19, -0.2 - Math.sin((i / 4) * Math.PI) * 0.28]), 0.0042, C.ink));
  // 編笠と、あごのひも
  turned(b, [[0.245, 0], [0.238, 0.014], [0.17, 0.062], [0.09, 0.104], [0.012, 0.13], [0, 0.131]], hat, [0, 0.605, 0.005], [-0.2, 0, 0]);
  turned(b, [[0, 0.02], [0.236, 0.0]], C.hinokiDark, [0, 0.603, 0.005], [-0.2, 0, 0]);
  range(3).forEach(i => b.add(new THREE.TorusGeometry([0.215, 0.145, 0.075][i] as number, 0.0042, 5, 30), C.hinokiDark, {
    at: [0, 0.605 + ([0.034, 0.078, 0.113][i] as number) * 0.98, 0.005 - ([0.034, 0.078, 0.113][i] as number) * 0.2], turn: [Math.PI / 2 - 0.2, 0, 0], smooth: true
  }));
  [-1, 1].forEach(x => stroke(b, [[x * 0.158, 0.59, 0.05], [x * 0.135, 0.47, 0.085], [x * 0.05, 0.408, 0.125]], 0.007, C.cord));
  b.ball(0.016, C.cord, { at: [0, 0.402, 0.142], size: [1.7, 0.9, 0.8] }, 8);
  // 右手に徳利、左手に通い帳
  stroke(b, [[-0.165, 0.375, 0.03], [-0.235, 0.3, 0.085], [-0.225, 0.26, 0.135]], 0.047, dark, 0.04);
  turned(b, [[0, 0], [0.058, 0], [0.078, 0.03], [0.079, 0.08], [0.052, 0.125], [0.02, 0.152], [0.02, 0.18], [0.03, 0.192], [0, 0.192]], flask, [-0.245, 0.09, 0.165], [0, 0, 0.1]);
  b.add(new THREE.TorusGeometry(0.0235, 0.008, 6, 16), C.cord, { at: [-0.26, 0.247, 0.165], turn: [Math.PI / 2, 0.1, 0], smooth: true });
  b.add(new THREE.CircleGeometry(0.03, 18), look === 1 || look === 3 ? '#fff6e0' : C.red, { at: [-0.252, 0.148, 0.2455], turn: [-0.05, 0, 0] });
  stroke(b, [[0.165, 0.375, 0.03], [0.225, 0.3, 0.09], [0.165, 0.27, 0.165]], 0.047, dark, 0.04);
  b.box(0.09, 0.125, 0.026, C.white, { at: [0.155, 0.275, 0.21], turn: [-0.12, 0.25, -0.12] });
  b.box(0.095, 0.13, 0.006, '#c9b48c', { at: [0.1505, 0.275, 0.193], turn: [-0.12, 0.25, -0.12] });
  [-0.018, 0.006].forEach((d, i) => b.box(0.009, 0.08 - i * 0.02, 0.004, C.ink, { at: [0.16 + d, 0.278, 0.2255 - d * 0.25], turn: [-0.12, 0.25, -0.12] }));
};

const beko: Draw = (b, look) => {
  const [coat, mark, rim, cloth] = ([
    ['#cf3a24', C.ink, C.white, C.gold],
    ['#3a3436', '#d8432b', C.gold, '#d8432b'],
    ['#fbf3e3', '#3b69a8', '#a9cbe6', '#3b69a8'],
    ['#ecb93e', '#c2452b', C.white, '#2f7f70'],
  ] as const)[look];
  stand(b, 0.52, 0.76, 0.085, C.lacquer);
  const y = 0.085;
  const body: Egg = { at: [0, y + 0.245, -0.06], r: 0.2, size: [0.82, 0.76, 1.32] };
  egg(b, body, coat, 26);
  [-1, 1].forEach(x => [0.12, -0.22].forEach(z => {
    b.cylinder(0.05, 0.044, 0.19, coat, { at: [x * 0.088, y + 0.095, z] }, 14);
    b.cylinder(0.047, 0.049, 0.04, mark, { at: [x * 0.088, y + 0.02, z] }, 14);
  }));
  // 首は胴の穴から下がり、ゆらゆら揺れる
  b.cylinder(0.078, 0.095, 0.05, rim, { at: [0, y + 0.31, 0.165], turn: [1.1, 0, 0] }, 18);
  b.cylinder(0.07, 0.07, 0.054, C.ink, { at: [0, y + 0.312, 0.169], turn: [1.1, 0, 0] }, 18);
  stroke(b, [[0, y + 0.31, 0.15], [0, y + 0.345, 0.25]], 0.05, coat, 0.056);
  const head: Egg = { at: [0, y + 0.365, 0.305], r: 0.115, size: [0.98, 0.94, 1.18] };
  egg(b, head, coat);
  const nose: Egg = { at: [0, y + 0.322, 0.4], r: 0.07, size: [1.15, 0.8, 0.75] };
  egg(b, nose, look === 2 ? '#dbe9f3' : C.white, 16);
  [-1, 1].forEach(x => {
    b.ball(0.0095, C.ink, { at: onEgg(nose, x * 0.4, 0.3) }, 7);
    stroke(b, [[x * 0.06, y + 0.455, 0.285], [x * 0.105, y + 0.49, 0.285], [x * 0.112, y + 0.545, 0.295]], 0.021, look === 1 ? C.gold : C.ink, 0.007);
    b.ball(0.044, coat, { at: [x * 0.145, y + 0.405, 0.27], size: [1.25, 0.58, 0.5], turn: [0, x * 0.35, x * 0.18] }, 12);
    b.ball(0.026, C.pink, { at: [x * 0.152, y + 0.404, 0.285], size: [1.2, 0.5, 0.4], turn: [0, x * 0.35, x * 0.18] }, 10);
    spot(b, head, x * 0.62, 0.12, 0.23, C.white, 1.015);
    spot(b, head, x * 0.6, 0.1, 0.135, C.ink, 1.035);
    spot(b, head, x * 0.54, 0.17, 0.045, '#ffffff', 1.05);
    trace(b, head, [[x * 0.4, 0.42], [x * 0.62, 0.5], [x * 0.86, 0.4]], 0.0075, look === 1 ? C.gold : C.ink, 0.004);
    trace(b, nose, [[0, -0.35], [x * 0.4, -0.42], [x * 0.75, -0.2]], 0.0045, C.ink, 0.003);
    // 病をよけたという、丸い斑
    [[1.25, 0.12, 0.26], [2.05, 0.2, 0.21]].forEach(([yaw, pitch, a]) => {
      spot(b, body, x * (yaw as number), pitch as number, (a as number) + 0.075, rim, 1.01);
      spot(b, body, x * (yaw as number), pitch as number, a as number, mark, 1.022);
    });
  });
  spot(b, head, 0, 0.52, 0.17, look === 1 ? mark : C.gold, 1.02, [0.75, 1.2]);
  // 背に掛けた布と、房
  range(3).forEach(k => b.add(new THREE.TorusGeometry(0.158, 0.0125, 7, 26, Math.PI * 1.06), k === 1 ? rim : cloth, {
    at: [0, y + 0.243, -0.03 - k * 0.026], turn: [0, 0, -0.1], size: [1.07, 1, 1], smooth: true
  }));
  b.ball(0.028, cloth, { at: [0, y + 0.405, -0.056], size: [1, 0.8, 1] }, 12);
  stroke(b, [[0, y + 0.3, -0.31], [0.035, y + 0.255, -0.345], [0.04, y + 0.17, -0.345]], 0.0125, coat, 0.01);
  b.ball(0.03, mark, { at: [0.04, y + 0.14, -0.345], size: [0.8, 1.4, 0.8] }, 10);
};

// =============================================================================
// 飾り
// =============================================================================

const kumade: Draw = (b, look) => {
  const [cloth, trim, blossom] = ([
    ['#cc3626', C.white, '#ffffff'],
    ['#6a4597', C.goldLight, '#f6c6d6'],
    ['#2f7663', C.goldLight, '#ffe48a'],
    ['#2c4f86', '#f3b1bd', '#ff9d8e'],
  ] as const)[look];
  // 太い竹の台に、柄を差して立てる
  b.box(0.34, 0.05, 0.22, C.lacquer, { at: [0, 0.025, 0] });
  b.box(0.26, 0.04, 0.16, C.hinokiDark, { at: [0, 0.07, 0] });
  b.cylinder(0.021, 0.024, 0.62, C.bamboo, { at: [0, 0.35, -0.02] }, 12);
  [0.17, 0.3, 0.43].forEach(y => b.cylinder(0.026, 0.026, 0.012, C.bambooDark, { at: [0, y, -0.02] }, 12));
  // 扇にひらく竹の爪。先は手前へ曲がる
  range(9).forEach(i => {
    const a = ((i - 4) / 4) * 0.92;
    const at = (r: number, z: number): Vec3 => [Math.sin(a) * r, 0.43 + Math.cos(a) * r, z];
    stroke(b, [at(0.06, -0.02), at(0.26, -0.03), at(0.45, -0.015), at(0.495, 0.02), at(0.485, 0.065)], 0.0165, i % 2 ? '#d3c878' : '#c4b765', 0.009);
  });
  [0.2, 0.335].forEach((r, k) => stroke(b, range(15).map((i): Vec3 => {
    const a = ((i - 7) / 7) * 0.97;
    return [Math.sin(a) * r, 0.43 + Math.cos(a) * r, -0.004];
  }), 0.0095, k ? cloth : C.goldDark));
  // 布を巻いた手もと
  turned(b, [[0.03, 0], [0.056, 0.03], [0.05, 0.08], [0.03, 0.1]], cloth, [0, 0.4, -0.01]);
  // 松と、梅の花
  [-1, 1].forEach(x => {
    b.leaves([x * 0.2, 0.62, 0.03], [0.115, 0.06, 0.05], { count: 70, leaf: [0.012, 0.075], colors: ['#24583a', '#3a7d4b', '#78ad5c'], random: createRandom(8 + x) });
    [[0.255, 0.665], [0.165, 0.585], [0.29, 0.6]].forEach(([fx, fy], i) => {
      range(5).forEach(k => b.ball(0.0155, i % 2 ? cloth : blossom, { at: [x * (fx as number) + Math.cos(k * TAU / 5) * 0.018, (fy as number) + Math.sin(k * TAU / 5) * 0.018, 0.088], size: [1, 1, 0.5] }, 7));
      b.ball(0.009, C.gold, { at: [x * (fx as number), fy as number, 0.098] }, 7);
    });
    // 米俵
    b.cylinder(0.047, 0.047, 0.115, '#e4c478', { at: [x * 0.105, 0.5, 0.055], turn: [0, 0, Math.PI / 2] }, 14);
    [-0.035, 0, 0.035].forEach(d => b.cylinder(0.05, 0.05, 0.009, C.cord, { at: [x * 0.105 + d, 0.5, 0.055], turn: [0, 0, Math.PI / 2] }, 14));
    [-1, 1].forEach(s => b.cylinder(0.034, 0.034, 0.006, '#f3dfa8', { at: [x * 0.105 + s * 0.059, 0.5, 0.055], turn: [0, 0, Math.PI / 2] }, 14));
    // 垂れる金の小判
    stroke(b, [[x * 0.35, 0.67, 0.045], [x * 0.352, 0.58, 0.05]], 0.0035, C.cord);
    koban(b, [x * 0.352, 0.54, 0.055], 0.044);
    koban(b, [x * 0.352, 0.462, 0.055], 0.044);
  });
  b.cylinder(0.05, 0.05, 0.12, '#ecd08a', { at: [0, 0.575, 0.05], turn: [0, 0, Math.PI / 2] }, 14);
  [-0.036, 0, 0.036].forEach(d => b.cylinder(0.053, 0.053, 0.009, C.cord, { at: [d, 0.575, 0.05], turn: [0, 0, Math.PI / 2] }, 14));
  // 真ん中のおかめ
  const face: Egg = { at: [0, 0.725, 0.045], r: 0.108, size: [1, 1.04, 0.55] };
  b.ball(0.124, C.ink, { at: [0, 0.742, 0.024], size: [1.03, 1.04, 0.5] }, 20);
  egg(b, face, '#fff6ec', 22);
  [-1, 1].forEach(x => {
    trace(b, face, range(5).map(i => [x * (0.24 + i * 0.085), 0.12 + Math.sin((i / 4) * Math.PI) * 0.09]), 0.0052, C.ink);
    spot(b, face, x * 0.27, 0.52, 0.075, C.ink, 1.02, [1.3, 0.8]);
    spot(b, face, x * 0.6, -0.17, 0.2, '#f7aaa0', 1.012);
  });
  b.ball(0.01, '#f2cdb8', { at: onEgg(face, 0, -0.05), size: [1.2, 0.9, 0.7] }, 8);
  b.ball(0.0135, C.red, { at: onEgg(face, 0, -0.38, 1.0), size: [1.4, 0.8, 0.5] }, 8);
  // 上の扇
  const fan = new THREE.CircleGeometry(0.12, 18, Math.PI * 0.14, Math.PI * 0.72);
  b.add(fan, cloth, { at: [0, 0.8, 0.0] });
  b.add(new THREE.RingGeometry(0.092, 0.122, 18, 1, Math.PI * 0.14, Math.PI * 0.72), trim, { at: [0, 0.8, 0.003] });
  b.add(new THREE.CircleGeometry(0.12, 18, Math.PI * 0.14, Math.PI * 0.72), trim, { at: [0, 0.8, -0.003], turn: [0, Math.PI, 0] });
  b.add(new THREE.CircleGeometry(0.03, 18), look === 0 ? C.gold : C.red, { at: [0, 0.872, 0.005] });
};

const kazaguruma: Draw = (b, look) => {
  const papers: [string, string][] = ([
    [['#dc4430', '#fff6ea'], ['#fff6ea', '#dc4430'], ['#f08a7a', '#fff6ea']],
    [['#2f5f94', '#cfe4ee'], ['#6fa7cf', '#fff6ea'], ['#24406b', '#f5d67a']],
    [['#f0a0b4', '#fff2f2'], ['#e56f8e', '#ffd9df'], ['#fbd0d6', '#d9567a']],
    [['#f0b93c', '#d8432b'], ['#4c9a72', '#f7e6a8'], ['#7d56a8', '#f3b9cf']],
  ] as [string, string][][])[look] as [string, string][];
  // 藁づとに差した、3本の風車
  turned(b, [[0, 0], [0.17, 0], [0.18, 0.03], [0.165, 0.12], [0.15, 0.2], [0.13, 0.225], [0, 0.235]], '#dcb969', [0, 0, 0]);
  range(26).forEach(i => {
    const a = (i / 26) * TAU;
    b.limb([Math.cos(a) * 0.178, 0.01, Math.sin(a) * 0.178], [Math.cos(a) * 0.137, 0.226, Math.sin(a) * 0.137], 0.0085, 0.0075, i % 2 ? '#c99f4f' : '#ecd08a');
  });
  [0.06, 0.165].forEach((y, i) => b.add(new THREE.TorusGeometry(i ? 0.167 : 0.184, 0.0125, 7, 30), C.cord, { at: [0, y, 0], turn: [Math.PI / 2, 0, 0], smooth: true }));
  const wheel = (foot: Vec3, hub: Vec3, r: number, turn: number, spin: number, [front, back]: [string, string]) => {
    stroke(b, [foot, [hub[0], hub[1], hub[2] - 0.045]], 0.0095, C.hinokiLight, 0.008);
    const child = b.fresh();
    range(8).forEach(i => {
      const a = (i / 8) * TAU + spin;
      // 折り返した紙の羽根。縁が前へふくらむ
      const point = (u: number, v: number): Vec3 => {
        const angle = a + u * 0.8 * (0.35 + v * 0.65);
        const reach = v * r * (1 - u * 0.24);
        return [Math.cos(angle) * reach, Math.sin(angle) * reach, Math.sin(u * Math.PI * 0.85) * v * r * 0.27];
      };
      [false, true].forEach(isBack => child.sheet((u, v) => {
        const [x, y, z] = point(isBack ? 1 - u : u, v);
        return [x, y, z - (isBack ? 0.003 : 0)];
      }, 6, 5, (i % 2) === (isBack ? 1 : 0) ? [front, front] : [back, back], { snow: false }));
    });
    child.ball(r * 0.115, C.gold, { at: [0, 0, r * 0.13], size: [1, 1, 0.7] }, 12);
    child.limb([0, 0, -0.05], [0, 0, r * 0.13], 0.006, 0.006, C.goldDark);
    b.graft(child, { at: hub, turn });
  };
  wheel([0, 0.2, 0], [0, 0.72, 0.03], 0.215, 0, 0.1, papers[0] as [string, string]);
  wheel([-0.05, 0.2, 0.02], [-0.25, 0.46, 0.11], 0.145, -0.22, 0.35, papers[1] as [string, string]);
  wheel([0.05, 0.2, 0.02], [0.255, 0.5, 0.09], 0.155, 0.22, 0.6, papers[2] as [string, string]);
};

const furin: Draw = (b, look) => {
  const [glass, deep, strip] = ([
    ['#d9f0f2', '#8ccbd6', '#fff6e6'],
    ['#e6e3f7', '#a59bdc', '#e8f3d8'],
    ['#2f4e86', '#1f3560', '#ffe9b8'],
    ['#fde3df', '#f0a7a0', '#e4f1f4'],
  ] as const)[look];
  // 竹を組んだ掛け台
  b.box(0.6, 0.035, 0.3, C.lacquer, { at: [0, 0.0175, 0] });
  range(13).forEach(i => b.box(0.034, 0.012, 0.25, i % 2 ? '#d7c98a' : '#c9b974', { at: [-0.24 + i * 0.04, 0.041, 0] }));
  [-1, 1].forEach(x => {
    b.cylinder(0.018, 0.021, 0.78, C.bamboo, { at: [x * 0.24, 0.42, 0] }, 12);
    [0.2, 0.42, 0.64].forEach(y => b.cylinder(0.023, 0.023, 0.011, C.bambooDark, { at: [x * 0.24, y, 0] }, 12));
    stroke(b, [[x * 0.24, 0.79, 0], [x * 0.262, 0.757, 0.012], [x * 0.222, 0.747, 0.018]], 0.0075, C.timber);
  });
  b.cylinder(0.019, 0.019, 0.66, C.bamboo, { at: [0, 0.795, 0], turn: [0, 0, Math.PI / 2] }, 12);
  [-0.15, 0.02, 0.17].forEach(x => b.cylinder(0.0235, 0.0235, 0.011, C.bambooDark, { at: [x, 0.795, 0], turn: [0, 0, Math.PI / 2] }, 12));
  stroke(b, [[0, 0.79, 0], [0, 0.705, 0]], 0.0045, C.cord);
  b.ball(0.014, C.cord, { at: [0, 0.708, 0] }, 9);
  // 硝子の鉢を伏せた形
  const bowl: Egg = { at: [0, 0.565, 0], r: 0.142, size: [1, 0.96, 1] };
  turned(b, [[0.106, -0.092], [0.128, -0.056], [0.141, -0.005], [0.137, 0.045], [0.112, 0.09], [0.07, 0.122], [0.02, 0.137], [0, 0.138]], glass, bowl.at, undefined, 32);
  turned(b, [[0, 0.1], [0.07, 0.09], [0.118, 0.02], [0.102, -0.09]], deep, bowl.at, undefined, 32);
  b.add(new THREE.TorusGeometry(0.106, 0.0055, 7, 34), deep, { at: [0, 0.474, 0], turn: [Math.PI / 2, 0, 0], smooth: true });
  spot(b, bowl, -0.75, 0.65, 0.13, '#ffffff', 1.015, [0.6, 1.5]);
  // 手描きの絵
  if (look === 0) {
    [[0.05, 0.12, 1], [1.75, -0.05, -1], [-1.75, 0.1, 1], [3.1, -0.02, 1]].forEach(([yaw, pitch, way]) => {
      const [u, v, s] = [yaw as number, pitch as number, way as number];
      spot(b, bowl, u, v, 0.21, '#e4472f', 1.014, [1.35, 0.75]);
      [0.3, 0, -0.3].forEach(d => trace(b, bowl, [[u + s * 0.24, v], [u + s * 0.46, v + d * 0.75]], 0.0125, '#ee6a4a', 0.006));
      spot(b, bowl, u - s * 0.17, v + 0.04, 0.032, C.ink, 1.03);
      spot(b, bowl, u - s * 0.02, v - 0.03, 0.06, '#ffd9b0', 1.025);
    });
    range(6).forEach(i => trace(b, bowl, [[i * 1.05 + 0.4, -0.52], [i * 1.05 + 0.5, -0.36], [i * 1.05 + 0.4, -0.2]], 0.006, '#4f9b72', 0.003));
  } else if (look === 1) {
    [[0, 0.16, '#5b49b8'], [1.6, 0, '#c94f8d'], [-1.6, 0.02, '#c94f8d'], [3.1, 0.1, '#5b49b8']].forEach(([yaw, pitch, color]) => {
      spot(b, bowl, yaw as number, pitch as number, 0.31, color as string, 1.012);
      range(5).forEach(k => trace(b, bowl, [[yaw as number, pitch as number], [(yaw as number) + Math.cos(k * TAU / 5) * 0.27, (pitch as number) + Math.sin(k * TAU / 5) * 0.27]], 0.0035, '#ffffff', 0.006));
      spot(b, bowl, yaw as number, pitch as number, 0.085, '#fff6d8', 1.03);
      trace(b, bowl, [[(yaw as number) + 0.3, -0.12], [(yaw as number) + 0.62, -0.3], [(yaw as number) + 0.85, -0.12], [(yaw as number) + 0.95, 0.12]], 0.0058, '#4f9b56');
      spot(b, bowl, (yaw as number) + 0.6, -0.42, 0.12, '#5fa85e', 1.014, [1.3, 0.8]);
    });
  } else if (look === 2) {
    [[0, 0.16, '#ffd45c', 0.33], [1.45, 0.05, '#ff8f9f', 0.26], [-1.45, 0.1, '#8fe0d0', 0.27], [2.9, 0.15, '#ffd45c', 0.3]].forEach(([yaw, pitch, color, r]) => {
      range(12).forEach(k => {
        const a = (k / 12) * TAU;
        const at = (d: number): [number, number] => [(yaw as number) + Math.cos(a) * d, (pitch as number) + Math.sin(a) * d];
        trace(b, bowl, [at((r as number) * 0.32), at(r as number)], 0.0024, color as string, 0.0052);
        spot(b, bowl, ...at((r as number) * 1.2), 0.026, '#ffffff', 1.02);
      });
      spot(b, bowl, yaw as number, pitch as number, 0.045, '#fff6d8', 1.02);
    });
  } else {
    [[0.05, 0.12], [1.3, -0.08], [2.55, 0.12], [-2.45, -0.05], [-1.2, 0.08]].forEach(([yaw, pitch], i) => {
      range(5).forEach(k => spot(b, bowl, (yaw as number) + Math.cos(k * TAU / 5 + i) * 0.145, (pitch as number) + Math.sin(k * TAU / 5 + i) * 0.145, 0.105, i % 2 ? '#fff6f4' : '#e8607c', 1.014));
      spot(b, bowl, yaw as number, pitch as number, 0.055, '#ffd45c', 1.03);
      spot(b, bowl, (yaw as number) + 0.52, 0.42 - (i % 2) * 0.75, 0.055, '#e8607c', 1.014, [1.4, 0.8]);
    });
  }
  // 舌と、風を受ける短冊
  stroke(b, [[0, 0.62, 0], [0, 0.36, 0]], 0.0032, C.cord);
  b.ball(0.02, glass, { at: [0, 0.462, 0] }, 12);
  const child = b.fresh();
  child.box(0.085, 0.215, 0.006, strip, { at: [0, 0, 0] });
  child.box(0.085, 0.03, 0.008, deep, { at: [0, 0.092, 0] });
  child.box(0.085, 0.012, 0.008, deep, { at: [0, -0.096, 0] });
  [[0.012, 0.03, 0.055], [-0.014, 0.0, 0.075]].forEach(([x, y, h]) => child.box(0.0075, h as number, 0.009, C.ink, { at: [x as number, y as number, 0] }));
  b.graft(child, { at: [0, 0.255, 0], turn: 0.42 });
};

const temari: Draw = (b, look) => {
  const [base, main, second, seat] = ([
    ['#c93a45', '#fff1e2', '#f2b94a', '#2f6d5e'],
    ['#27497e', '#eaf3f6', '#6fb2d6', '#c8362a'],
    ['#4c8a5c', '#fff1cf', '#f09bb0', '#7a4b94'],
    ['#f7ead2', '#d5506f', '#5a8f7a', '#2c4f86'],
  ] as const)[look];
  cushion(b, seat, C.goldLight, 0.25);
  const ball: Egg = { at: [0, 0.325, 0], r: 0.265 };
  egg(b, ball, base, 34);
  // 正面、背、左右、天地に、糸を重ねた菊をかがる
  const centers: Array<[number, number]> = [[0, 0.1], [Math.PI, -0.1], [Math.PI / 2, 0], [-Math.PI / 2, 0], [0, 0.1 + Math.PI / 2], [0, 0.1 - Math.PI / 2]];
  const facing = new THREE.Vector3();
  const around = (yaw: number, pitch: number, reach: number, a: number, lift: number): Vec3 => {
    facing.setFromSphericalCoords(ball.r * lift, reach, a);
    facing.applyAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2 - pitch).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    return [ball.at[0] + facing.x, ball.at[1] + facing.y, ball.at[2] + facing.z];
  };
  centers.forEach(([yaw, pitch], n) => {
    // 花びらは外から内へ、細い糸を何重にも
    [0.66, 0.57, 0.48, 0.39, 0.3].forEach((reach, k) => {
      const color = n % 2 ? [second, main, second, main, C.goldLight][k] : [main, second, main, second, C.goldLight][k];
      const points = range(25).map(i => around(yaw, pitch, i % 2 ? reach * 0.52 : reach, (i / 24) * TAU, 1.006 + k * 0.004));
      points.slice(1).forEach((to, i) => {
        // 数が多いので、糸は平たい帯にして軽くする
        const from = new THREE.Vector3(...(points[i] as Vec3));
        const along = new THREE.Vector3(...to).sub(from);
        const strand = new THREE.BoxGeometry(0.014, along.length() + 0.008, 0.008);
        strand.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), along.clone().normalize()));
        b.add(strand, color as string, { at: [from.x + along.x / 2, from.y + along.y / 2, from.z + along.z / 2] });
      });
    });
    const heart = around(yaw, pitch, 0, 0, 1.012);
    b.ball(0.019, C.gold, { at: heart }, 9);
  });
  // 花の間を渡る帯
  [[0, 0, 0], [Math.PI / 2, 0, 0], [0, Math.PI / 2, 0]].forEach(([x, y]) => [Math.PI / 4, -Math.PI / 4].forEach(tilt => {
    const geometry = new THREE.TorusGeometry(ball.r * 1.002, 0.0055, 6, 60);
    geometry.rotateY(tilt);
    b.add(geometry, second, { at: ball.at, turn: [(x as number) + 0.1, y as number, 0], smooth: true });
  }));
  // 下げ緒と房
  stroke(b, [[0.05, 0.575, 0.05], [0.13, 0.6, 0.1], [0.22, 0.52, 0.18], [0.27, 0.35, 0.22], [0.27, 0.19, 0.24]], 0.0085, C.gold);
  b.ball(0.021, C.gold, { at: [0.27, 0.185, 0.24] }, 10);
  b.cylinder(0.015, 0.033, 0.1, main === '#d5506f' ? main : second, { at: [0.27, 0.125, 0.24] }, 14);
};

const kozuchi: Draw = (b, look) => {
  const [barrel, band, cord, gem] = ([
    ['#cc3a28', C.gold, '#f6efe0', '#4a9a80'],
    ['#edb840', '#b34a2a', '#c8362a', '#c8362a'],
    ['#37302f', C.gold, '#c8362a', '#efbd4a'],
    ['#2f7f72', C.goldLight, '#e9849a', '#f7a6b2'],
  ] as const)[look];
  stand(b, 0.62, 0.5, 0.11, C.lacquer);
  const y = 0.11;
  // 小判の山
  const random = createRandom(17 + look);
  range(17).forEach(i => {
    const a = i * 2.4;
    const r = 0.06 + 0.16 * Math.sqrt(i / 17);
    b.cylinder(0.05, 0.05, 0.013, i % 3 ? C.gold : C.goldLight, {
      at: [Math.cos(a) * r * 1.15, y + 0.012 + Math.max(0, 0.052 - r * 0.24) + (i % 4) * 0.004, Math.sin(a) * r * 0.9],
      size: [0.72, 1, 1], turn: [(random() - 0.5) * 0.5, random() * 3, (random() - 0.5) * 0.5]
    }, 18);
  });
  // 太鼓のような胴を、斜めに据える
  const child = b.fresh();
  const side: Vec3 = [0, 0, Math.PI / 2];
  turned(child, [[0, -0.2], [0.125, -0.2], [0.147, -0.185], [0.163, -0.1], [0.168, 0], [0.163, 0.1], [0.147, 0.185], [0.125, 0.2], [0, 0.2]], barrel, [0, 0, 0], side, 32);
  [-1, 1].forEach(x => {
    child.cylinder(0.157, 0.157, 0.026, band, { at: [x * 0.15, 0, 0], turn: side }, 32);
    child.cylinder(0.169, 0.169, 0.016, band, { at: [x * 0.075, 0, 0], turn: side }, 32);
    child.cylinder(0.118, 0.118, 0.008, band, { at: [x * 0.202, 0, 0], turn: side }, 28);
    child.cylinder(0.102, 0.102, 0.01, barrel, { at: [x * 0.204, 0, 0], turn: side }, 28);
    // 三つ巴
    range(3).forEach(k => {
      const a = (k / 3) * TAU;
      child.ball(0.026, band, { at: [x * 0.209, Math.sin(a) * 0.043, Math.cos(a) * 0.043], size: [0.3, 1, 1] }, 12);
      stroke(child, range(5).map((i): Vec3 => [x * 0.209, Math.sin(a + 0.35 + i * 0.3) * (0.05 + i * 0.008), Math.cos(a + 0.35 + i * 0.3) * (0.05 + i * 0.008)]), 0.011, band, 0.004);
    });
  });
  // 胴の宝珠
  child.ball(0.052, gem, { at: [0, 0.0, 0.166], size: [1, 1, 0.45] }, 16);
  child.cylinder(0.002, 0.032, 0.05, gem, { at: [0, 0.056, 0.164], size: [1, 1, 0.5] }, 12);
  child.add(new THREE.TorusGeometry(0.066, 0.0065, 7, 26), band, { at: [0, 0.004, 0.163], smooth: true });
  // 柄と房
  child.cylinder(0.026, 0.03, 0.34, C.hinokiDark, { at: [0, 0.3, 0] }, 16);
  [0.185, 0.45].forEach(h => child.cylinder(0.036, 0.036, 0.026, band, { at: [0, h, 0] }, 16));
  child.ball(0.035, band, { at: [0, 0.482, 0], size: [1, 0.75, 1] }, 14);
  range(6).forEach(i => child.add(new THREE.TorusGeometry(0.0305, 0.0065, 6, 18), cord, { at: [0, 0.255 + i * 0.024, 0], turn: [Math.PI / 2 + 0.25, 0, 0], smooth: true }));
  stroke(child, [[0.03, 0.435, 0.02], [0.1, 0.41, 0.06], [0.135, 0.31, 0.085]], 0.009, cord);
  child.ball(0.021, cord, { at: [0.137, 0.3, 0.086] }, 10);
  child.cylinder(0.013, 0.036, 0.11, cord, { at: [0.14, 0.235, 0.088], turn: [0, 0, 0.05] }, 14);
  const matrix = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-0.12, 0.2, -0.26)).setPosition(-0.02, y + 0.215, 0);
  child.chunks.forEach(chunk => b.chunks.push({ ...chunk, geometry: chunk.geometry.translate(...chunk.at).applyMatrix4(matrix), at: [0, 0, 0] }));
};

// =============================================================================
// 庭のもの
// =============================================================================

const bonsai: Draw = (b, look) => {
  const random = createRandom(61 + look * 7);
  const [pot, rim] = ([['#3f6286', '#5b82a8'], ['#7c4a35', '#9b6448'], ['#e8e2d2', '#fbf7ec'], ['#3f6b58', '#5d8c76']] as const)[look];
  stand(b, 0.66, 0.46, 0.13, C.lacquer, C.hinokiDark);
  const y = 0.13;
  // 浅い鉢
  b.box(0.48, 0.095, 0.32, pot, { at: [0, y + 0.068, 0] });
  b.box(0.52, 0.026, 0.36, rim, { at: [0, y + 0.117, 0] });
  [-1, 1].forEach(x => [-1, 1].forEach(z => b.box(0.07, 0.024, 0.05, pot, { at: [x * 0.19, y + 0.012, z * 0.12] })));
  b.leaves([0, y + 0.115, 0], [0.235, 0.036, 0.155], { count: 170, leaf: [0.016, 0.024], colors: ['#55783a', '#7d9f4d', '#a9c46c'], random, core: 0.97, snow: 0.3 });
  b.blob(0.036, '#a5a69f', random, { at: [0.165, y + 0.145, 0.07], size: [1.2, 0.9, 1] });
  // くねらせた幹。根は四方へ張る
  const bark = ['#6b4a37', '#75604f', '#5c4038', '#584a44'][look] as string;
  const top = y + 0.135;
  const trunk: Vec3[] = [[-0.075, top, 0], [-0.105, top + 0.075, 0.012], [-0.045, top + 0.15, 0.022], [0.035, top + 0.205, 0.0], [0.035, top + 0.285, -0.02], [-0.015, top + 0.36, -0.005]];
  stroke(b, trunk, 0.047, bark, 0.016);
  [0.4, 1.7, 2.9, 4.1, 5.3].forEach(a => b.limb([-0.078, top + 0.028, 0], [-0.078 + Math.cos(a) * 0.1, top - 0.008, Math.sin(a) * 0.08], 0.024, 0.008, bark));
  const pads: Array<[Vec3, Vec3, Vec3]> = [
    [[-0.05, top + 0.13, 0.02], [-0.235, top + 0.2, 0.05], [0.125, 0.058, 0.105]],
    [[0.03, top + 0.2, 0.0], [0.225, top + 0.2, 0.045], [0.13, 0.058, 0.11]],
    [[0.035, top + 0.255, -0.01], [-0.13, top + 0.31, -0.075], [0.105, 0.052, 0.09]],
    [[0.03, top + 0.29, -0.02], [0.145, top + 0.335, -0.02], [0.1, 0.05, 0.085]],
    [[-0.01, top + 0.345, 0], [-0.02, top + 0.405, 0.01], [0.115, 0.066, 0.095]],
  ];
  pads.forEach(([from, to]) => stroke(b, [from, [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2 - 0.012, (from[2] + to[2]) / 2], [to[0], to[1] - 0.018, to[2]]], 0.0165, bark, 0.008));
  const leaf: Record<CharmLook, { colors: [string, string, string]; size: [number, number]; count: number; core: number }> = {
    0: { colors: ['#1f5238', '#357a4a', '#7fb562'], size: [0.0105, 0.05], count: 210, core: 0.86 },
    1: { colors: ['#a82d1f', '#dd5a2b', '#f6a545'], size: [0.028, 0.034], count: 165, core: 0.8 },
    2: { colors: ['#e58aa6', '#f7b9ca', '#fff0f3'], size: [0.026, 0.028], count: 190, core: 0.82 },
    3: { colors: ['#e58aa6', '#f7b9ca', '#fff0f3'], size: [0.02, 0.02], count: 0, core: 0 },
  };
  const { colors, size, count, core } = leaf[look];
  if (count) {
    pads.forEach(([, to, radii]) => b.leaves(to, radii, { count: Math.round(count * (radii[0] / 0.13)), leaf: size, colors, random, core }));
  } else {
    // 梅は葉の出る前に、枝に直に咲く
    pads.forEach(([, to, radii], n) => {
      range(5).forEach(k => {
        const a = k * 1.3 + n;
        const tip: Vec3 = [to[0] + Math.cos(a) * radii[0] * 0.95, to[1] + 0.03 + (k % 3) * 0.035, to[2] + Math.sin(a) * radii[2] * 0.9];
        stroke(b, [[to[0], to[1] - 0.018, to[2]], tip], 0.007, bark, 0.0035);
        [0.6, 1].forEach((t, i) => {
          const at: Vec3 = [to[0] + (tip[0] - to[0]) * t, to[1] + (tip[1] - to[1]) * t + 0.012, to[2] + (tip[2] - to[2]) * t + 0.01];
          const color = (k + i + n) % 3 ? '#e0476a' : '#ffe3e8';
          range(5).forEach(p => b.ball(0.0125, color, { at: [at[0] + Math.cos(p * TAU / 5) * 0.0145, at[1] + Math.sin(p * TAU / 5) * 0.0145, at[2]], size: [1, 1, 0.6] }, 6));
          b.ball(0.0075, '#ffd45c', { at: [at[0], at[1], at[2] + 0.009] }, 6);
        });
      });
    });
  }
  // 鉢の銘
  b.box(0.13, 0.034, 0.004, rim, { at: [0, y + 0.068, 0.162] });
};

const DRAWS: Record<CharmKind, Draw> = { maneki, daruma, tanuki, beko, kumade, kazaguruma, furin, temari, kozuchi, bonsai };

export const drawCharm = (b: ModelBuilder, kind: CharmKind, look: CharmLook) => DRAWS[kind](b, look);
