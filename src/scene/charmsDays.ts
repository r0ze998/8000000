// 行事の日のおみくじで授かる縁起物。色柄の並びに、珍しさの差は無い

import * as THREE from 'three';
import { DayCharmKind } from '../types';
import { C, Draw, Egg, egg, koban, onEgg, place, range, spot, stand, stroke, TAU, trace, turned, Vec3 } from './charmTools';
import { ModelBuilder } from './modelBuilder';
import { createRandom } from './noise';

const RED = '#d23b28';
const LEAF: [string, string, string] = ['#2f6b3e', '#55944c', '#9cc56a'];

/** 正面を向いた、平たい花 */
const bloom = (b: ModelBuilder, [x, y, z]: Vec3, r: number, color: string, heart: string = C.gold) => {
  range(5).forEach(k => b.ball(r * 0.62, color, { at: [x + Math.sin((k / 5) * TAU) * r * 0.72, y + Math.cos((k / 5) * TAU) * r * 0.72, z], size: [1, 1, 0.35] }, 8));
  b.ball(r * 0.34, heart, { at: [x, y, z + r * 0.2], size: [1, 1, 0.5] }, 7);
};

/** 紙垂。折って下げた白い紙 */
const shide = (b: ModelBuilder, [x, y, z]: Vec3, s = 1) =>
  range(4).forEach(i => b.box(0.034 * s, 0.036 * s, 0.004, C.white, { at: [x + (i % 2 ? 0.014 : -0.008) * s, y - i * 0.031 * s, z + (i % 2) * 0.004], turn: [0, 0, 0.22] }));

/** 笹の一枝。葉を左右へ広げる */
const bamboo = (b: ModelBuilder, from: Vec3, to: Vec3, count: number, seed: number, size = 1) => {
  const random = createRandom(seed);
  stroke(b, [from, to], 0.0065, '#7fa04e', 0.004);
  const angle = Math.atan2(to[0] - from[0], to[1] - from[1]);
  range(count).forEach(i => {
    const t = 0.25 + (i / count) * 0.8;
    const at: Vec3 = [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t, from[2] + (to[2] - from[2]) * t];
    const a = angle + (i % 2 ? 1 : -1) * (0.75 + random() * 0.5);
    const length = (0.105 + random() * 0.035) * size;
    const tilt = (random() - 0.5) * 0.7;
    const leaf = (u: number, v: number): Vec3 => {
      const w = Math.sin(Math.pow(v, 0.72) * Math.PI) * 0.0145 * size * (u - 0.5) * 2;
      const l = v * length;
      return [at[0] + Math.sin(a) * l + Math.cos(a) * w, at[1] + Math.cos(a) * l - Math.sin(a) * w - v * v * 0.045 * size, at[2] + tilt * l + Math.abs(u - 0.5) * 0.012];
    };
    const color = LEAF[i % 3] as string;
    [false, true].forEach(back => b.sheet((u, v) => leaf(back ? 1 - u : u, v), 2, 5, [color, color], { snow: false }));
  });
};

/** 節のある竹の幹 */
const culm = (b: ModelBuilder, from: Vec3, to: Vec3, r: number, joints: number) => {
  b.limb(from, to, r, r * 0.8, '#7fae55');
  range(joints).forEach(i => {
    const t = (i + 1) / (joints + 1);
    b.ball(r * 1.18, '#b9d083', { at: [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t, from[2] + (to[2] - from[2]) * t], size: [1, 0.32, 1] }, 12);
  });
};

const hagoita: Draw = (b, look) => {
  const [robe, second, back, obi] = ([
    ['#cf3a2c', '#fff1dc', '#f2c14e', '#2f6d5e'],
    ['#2f5f94', '#f7d2d8', '#e9e2cf', '#d8432b'],
    ['#7a4a9a', '#fbe3a4', '#f2b9c4', '#2f7f72'],
    ['#2f7a58', '#ffe9d0', '#f2c14e', '#c8362a'],
  ] as const)[look];
  stand(b, 0.6, 0.4, 0.085, C.lacquer);
  const d = b.fresh();
  // 羽子板の形。上へ広がる板に、柄が付く
  const board = (grow: number) => {
    const shape = new THREE.Shape();
    shape.moveTo(-0.028 - grow, 0);
    shape.lineTo(-0.036 - grow, 0.16);
    shape.lineTo(-0.098 - grow, 0.215);
    shape.lineTo(-0.165 - grow, 0.66 + grow);
    shape.quadraticCurveTo(0, 0.705 + grow * 1.4, 0.165 + grow, 0.66 + grow);
    shape.lineTo(0.098 + grow, 0.215);
    shape.lineTo(0.036 + grow, 0.16);
    shape.lineTo(0.028 + grow, 0);
    shape.closePath();
    return shape;
  };
  d.add(new THREE.ExtrudeGeometry(board(0), { depth: 0.024, bevelEnabled: false }), C.hinokiLight, { at: [0, 0, -0.012] });
  d.add(new THREE.ExtrudeGeometry(board(0.009), { depth: 0.012, bevelEnabled: false }), C.lacquer, { at: [0, -0.002, -0.022] });
  d.add(new THREE.ShapeGeometry(board(-0.012)), back, { at: [0, 0.004, 0.0135] });
  range(4).forEach(i => d.cylinder(0.04, 0.04, 0.014, i % 2 ? C.gold : robe, { at: [0, 0.035 + i * 0.026, 0], size: [1, 1, 0.55] }, 16));
  // 綿を入れて盛り上げた、押し絵の娘
  const pad = (x: number, y: number, r: number, size: Vec3, color: string, turn = 0, z = 0.02) => d.ball(r, color, { at: [x, y, z], size, turn: [0, 0, turn] }, 20);
  pad(0, 0.29, 0.13, [0.82, 0.92, 0.34], robe);
  [-1, 1].forEach(x => {
    pad(x * 0.075, 0.335, 0.08, [0.8, 1.15, 0.45], robe, x * 0.5, 0.03);
    pad(x * 0.1, 0.262, 0.056, [0.72, 1.25, 0.4], second, x * 0.12, 0.036);
    bloom(d, [x * 0.1, 0.262, 0.06], 0.021, robe);
    stroke(d, [[x * 0.052, 0.4, 0.062], [x * 0.012, 0.335, 0.078]], 0.0135, second, 0.01);
  });
  bloom(d, [-0.045, 0.232, 0.062], 0.024, second);
  bloom(d, [0.03, 0.215, 0.06], 0.019, C.goldLight, RED);
  d.box(0.15, 0.05, 0.018, obi, { at: [0, 0.29, 0.07] });
  d.box(0.152, 0.01, 0.022, C.gold, { at: [0, 0.29, 0.072] });
  const face: Egg = { at: [0, 0.475, 0.032], r: 0.084, size: [0.94, 1.08, 0.5] };
  pad(0, 0.51, 0.1, [1.12, 1.0, 0.42], C.ink, 0, 0.02);
  [-1, 1].forEach(x => pad(x * 0.093, 0.48, 0.048, [0.8, 1.25, 0.6], C.ink, x * 0.25, 0.026));
  pad(0, 0.6, 0.052, [1.35, 0.8, 0.6], C.ink, 0, 0.026);
  egg(d, face, '#fff4e8', 24);
  spot(d, face, 0, 1.0, 0.5, C.ink, 1.012, [1.2, 0.8]);
  [-1, 1].forEach(x => {
    trace(d, face, [[x * 0.2, 0.03], [x * 0.36, 0.08], [x * 0.54, 0.05]], 0.0044, C.ink, 0.003);
    trace(d, face, [[x * 0.2, 0.26], [x * 0.38, 0.32], [x * 0.56, 0.27]], 0.0032, C.ink, 0.002);
    spot(d, face, x * 0.62, -0.17, 0.17, '#f8b0a6', 1.012);
    bloom(d, [x * 0.092, 0.575, 0.062], 0.03, x > 0 ? RED : second, C.gold);
    stroke(d, [[x * 0.1, 0.555, 0.066], [x * 0.115, 0.5, 0.068], [x * 0.112, 0.455, 0.066]], 0.0042, C.gold);
    d.ball(0.0085, x > 0 ? RED : C.gold, { at: [x * 0.112, 0.446, 0.066] }, 8);
  });
  d.ball(0.01, RED, { at: onEgg(face, 0, -0.42, 1), size: [1.2, 0.85, 0.5] }, 8);
  d.box(0.15, 0.011, 0.01, C.gold, { at: [0, 0.628, 0.052], turn: [0, 0, 0.16] });
  place(b, d, [-0.055, 0.082, -0.02], [-0.16, 0.1, 0.07], 1.02);
  b.box(0.05, 0.3, 0.02, C.timber, { at: [-0.04, 0.22, -0.13], turn: [0.36, 0, 0] });
  // 羽根をふたつ
  ([[0.2, 0.115, 0.09, -0.5, RED], [0.1, 0.112, 0.145, 0.75, '#2f6f9f']] as Array<[number, number, number, number, string]>).forEach(([x, y, z, lean, color]) => {
    const f = b.fresh();
    f.ball(0.026, '#2a2526', { at: [0, 0, 0] }, 14);
    range(5).forEach(k => {
      const a = (k / 5) * TAU;
      const out = (v: number) => 0.012 + v * 0.052;
      [0, 1].forEach(back => f.sheet((u, v) => {
        const s = (back ? 1 - u : u) - 0.5;
        return [Math.sin(a + s * 0.95 * Math.min(1, v * 1.6)) * out(v), 0.018 + v * 0.105, Math.cos(a + s * 0.95 * Math.min(1, v * 1.6)) * out(v)];
      }, 2, 4, k % 2 ? [color, color] : [C.white, C.white], { snow: false }));
    });
    place(b, f, [x, y, z], [0.35, 0, lean], 1.1);
  });
};

const fukuzasa: Draw = (b, look) => {
  const [pot, cloth, tie] = ([
    [RED, '#fff6e6', C.gold],
    ['#2f5f94', '#fbe3a4', C.cord],
    ['#fbf4e6', RED, '#2f7a58'],
    ['#37302f', '#f2c14e', C.cord],
  ] as const)[look];
  b.cylinder(0.19, 0.205, 0.04, C.lacquer, { at: [0, 0.02, 0] }, 28);
  turned(b, [[0, 0], [0.1, 0], [0.128, 0.03], [0.138, 0.09], [0.118, 0.15], [0.09, 0.18], [0.1, 0.2], [0.085, 0.2], [0.07, 0.17], [0, 0.16]], pot, [0, 0.04, 0]);
  // 福の一字の代わりに、宝珠を描いた札
  const belly: Egg = { at: [0, 0.128, 0], r: 0.14, size: [1, 0.72, 1] };
  spot(b, belly, 0, 0, 0.42, cloth, 1.012);
  spot(b, belly, 0, -0.06, 0.2, look === 1 ? RED : look === 3 ? RED : pot === '#fbf4e6' ? C.gold : pot, 1.03);
  trace(b, belly, [[0, 0.1], [0, 0.24]], 0.0095, look === 1 || look === 3 ? RED : pot === '#fbf4e6' ? C.gold : pot, 0.002);
  b.add(new THREE.TorusGeometry(0.096, 0.012, 7, 26), tie, { at: [0, 0.212, 0], turn: [Math.PI / 2, 0, 0], smooth: true });
  // 弓なりにしなる笹
  const arc: Vec3[] = [[0, 0.2, 0], [-0.03, 0.42, 0], [-0.02, 0.62, 0.01], [0.05, 0.8, 0.03], [0.16, 0.9, 0.06]];
  arc.slice(1).forEach((to, i) => culm(b, arc[i] as Vec3, to, 0.0155 - i * 0.002, 1));
  ([[arc[1], [-0.24, 0.58, 0.06]], [arc[1], [0.19, 0.52, 0.09]], [arc[2], [-0.25, 0.77, 0.02]], [arc[2], [0.25, 0.69, 0.05]], [arc[3], [-0.1, 0.94, 0.03]], [arc[3], [0.3, 0.83, 0.09]], [arc[4], [0.28, 0.93, 0.1]]] as Array<[Vec3, Vec3]>)
    .forEach(([from, to], i) => bamboo(b, from, to, 7, 31 + i * 5 + look, 1));
  // 吉兆の飾り: 小判、鯛、米俵、打ち出の小槌、絵馬
  const hang = ([x, y, z]: Vec3, drop: number) => stroke(b, [[x, y, z], [x, y - drop, z]], 0.0028, C.cord);
  hang([-0.215, 0.555, 0.07], 0.07);
  koban(b, [-0.215, 0.445, 0.075], 0.05);
  hang([0.18, 0.51, 0.1], 0.06);
  // 鯛
  const tai: Egg = { at: [0.185, 0.4, 0.115], r: 0.066, size: [1.25, 0.86, 0.5] };
  egg(b, tai, '#e8553f', 18);
  spot(b, tai, 0.1, -0.45, 0.5, '#ffd9c0', 1.012, [1.4, 0.6]);
  spot(b, tai, 0.62, 0.22, 0.15, '#ffffff', 1.05);
  spot(b, tai, 0.62, 0.22, 0.08, C.ink, 1.09);
  [[0.05, -0.05], [-0.04, 0.05]].forEach(([yaw]) => [0.3, 0, -0.3].forEach(pitch => spot(b, tai, (yaw as number) - 0.3, pitch, 0.05, '#ffffff', 1.03)));
  [-1, 1].forEach(s => b.ball(0.03, '#c93a2a', { at: [0.098, 0.4 + s * 0.024, 0.115], size: [1.1, 0.5, 0.3], turn: [0, 0, -s * 0.7] }, 10));
  b.ball(0.034, '#c93a2a', { at: [0.175, 0.457, 0.115], size: [1.3, 0.5, 0.25] }, 10);
  hang([-0.225, 0.755, 0.03], 0.055);
  b.cylinder(0.036, 0.036, 0.09, '#e4c478', { at: [-0.225, 0.665, 0.04], turn: [0, 0, Math.PI / 2] }, 14);
  [-0.028, 0, 0.028].forEach(d => b.cylinder(0.0385, 0.0385, 0.008, C.cord, { at: [-0.225 + d, 0.665, 0.04], turn: [0, 0, Math.PI / 2] }, 14));
  hang([0.28, 0.82, 0.1], 0.07);
  b.box(0.115, 0.075, 0.012, C.hinokiLight, { at: [0.28, 0.7, 0.105] });
  b.add(new THREE.CylinderGeometry(0.074, 0.074, 0.012, 3), C.hinokiLight, { at: [0.28, 0.742, 0.105], turn: [Math.PI / 2, 0, Math.PI], size: [1, 1, 0.42] });
  b.add(new THREE.CircleGeometry(0.024, 18), RED, { at: [0.28, 0.702, 0.112] });
  hang([0.04, 0.72, 0.05], 0.09);
  koban(b, [0.04, 0.585, 0.055], 0.044);
  koban(b, [0.04, 0.5, 0.055], 0.044);
  [-1, 1].forEach(x => stroke(b, [[0, 0.225, 0.095], [x * 0.055, 0.255, 0.12], [x * 0.085, 0.222, 0.12], [x * 0.045, 0.2, 0.115], [0, 0.222, 0.1]], 0.009, tie));
};

const oni: Draw = (b, look) => {
  const [skin, deep, hair, horn] = ([
    ['#d8432f', '#9a2a1d', '#3a2e2c', C.goldLight],
    ['#3f7fae', '#265274', '#e9e2cf', C.gold],
    ['#5a9a5c', '#376a41', '#7a4326', C.goldLight],
    ['#4a4346', '#2a2628', '#c8433a', C.gold],
  ] as const)[look];
  stand(b, 0.66, 0.46, 0.09, C.hinoki, C.hinokiDark);
  const y = 0.09;
  // 面を立てかける台
  b.box(0.3, 0.03, 0.14, C.lacquer, { at: [-0.06, y + 0.015, -0.05] });
  b.box(0.06, 0.32, 0.022, C.lacquer, { at: [-0.06, y + 0.17, -0.12], turn: [-0.1, 0, 0] });
  const d = b.fresh();
  const face: Egg = { at: [0, 0, 0], r: 0.21, size: [1, 1.06, 0.6] };
  // 乱れ髪
  range(17).forEach(i => {
    const a = ((i - 8) / 8) * 2.0;
    const r = 0.21;
    stroke(d, [[Math.sin(a) * r * 0.86, 0.02 + Math.cos(a) * r * 0.9, 0.02], [Math.sin(a) * r * 1.14, 0.03 + Math.cos(a) * r * 1.16, -0.015], [Math.sin(a + 0.12) * r * 1.27, 0.0 + Math.cos(a + 0.12) * r * 1.24, -0.03]], 0.036, hair, 0.01);
  });
  egg(d, face, skin, 32);
  range(7).forEach(i => d.ball(0.041, hair, { at: [(i - 3) * 0.04, 0.198 - Math.abs(i - 3) * 0.0095, 0.045] }, 10));
  [-1, 1].forEach(x => {
    // 角
    stroke(d, [[x * 0.09, 0.2, 0.05], [x * 0.118, 0.262, 0.05], [x * 0.112, 0.325, 0.045]], 0.034, horn, 0.006);
    [0.225, 0.262].forEach((h, i) => d.add(new THREE.TorusGeometry(0.0285 - i * 0.007, 0.0045, 5, 16), C.goldDark, { at: [x * (0.103 + i * 0.013), h, 0.05], turn: [Math.PI / 2, 0, 0], smooth: true }));
    // どんぐりまなこ、怒り眉、牙
    const eye: Egg = { at: [x * 0.082, 0.045, 0.112], r: 0.047, size: [1.08, 0.95, 0.7] };
    d.ball(0.057, deep, { at: [x * 0.082, 0.045, 0.102], size: [1.1, 1, 0.65] }, 16);
    egg(d, eye, '#fffdf2', 18);
    spot(d, eye, -x * 0.1, -0.05, 0.62, C.gold, 1.03);
    spot(d, eye, -x * 0.1, -0.05, 0.36, C.ink, 1.07);
    spot(d, eye, -x * 0.1 - 0.14, 0.16, 0.12, '#ffffff', 1.11);
    stroke(d, [[x * 0.025, 0.082, 0.142], [x * 0.075, 0.122, 0.132], [x * 0.142, 0.13, 0.095]], 0.0235, hair, 0.011);
    d.ball(0.036, skin, { at: [x * 0.046, -0.038, 0.135], size: [0.95, 0.8, 0.8] }, 14);
    d.ball(0.0135, C.ink, { at: [x * 0.036, -0.047, 0.162], size: [1, 0.75, 0.5] }, 8);
    d.ball(0.05, skin, { at: [x * 0.128, -0.045, 0.09], size: [1, 0.9, 0.7] }, 14);
    d.ball(0.045, skin, { at: [x * 0.213, 0.0, 0.0], size: [0.55, 1.25, 0.8], turn: [0, 0, -x * 0.25] }, 14);
    trace(d, { ...face, r: face.r * 1.005 }, [[x * 0.26, -0.1], [x * 0.52, -0.32], [x * 0.55, -0.55]], 0.0085, deep, 0.004);
    d.cylinder(0.016, 0.001, 0.056, '#fffdf2', { at: [x * 0.062, -0.093, 0.136], turn: [0.1, 0, 0] }, 10);
    d.cylinder(0.001, 0.013, 0.042, '#fffdf2', { at: [x * 0.036, -0.12, 0.136], turn: [-0.05, 0, 0] }, 10);
  });
  d.ball(0.044, skin, { at: [0, -0.018, 0.15], size: [0.95, 1, 0.85] }, 16);
  d.ball(0.088, '#5c1a14', { at: [0, -0.107, 0.082], size: [1.12, 0.42, 0.55] }, 18);
  range(5).forEach(i => d.box(0.0225, 0.019, 0.01, '#fffdf2', { at: [(i - 2) * 0.0235, -0.083, 0.128 - Math.abs(i - 2) * 0.004] }));
  range(3).forEach(i => trace(d, { ...face, r: face.r * 1.004 }, [[-0.17 + i * 0.02, 0.52 + i * 0.1], [0, 0.48 + i * 0.1], [0.17 - i * 0.02, 0.52 + i * 0.1]], 0.007, deep, 0.007));
  place(b, d, [-0.06, y + 0.285, 0.0], [-0.12, 0.08, 0]);
  // 福豆を盛った一合ます
  const [mx, mz] = [0.215, 0.1];
  b.box(0.15, 0.012, 0.15, C.hinoki, { at: [mx, y + 0.006, mz] });
  [-1, 1].forEach(s => {
    b.box(0.15, 0.1, 0.013, C.hinokiLight, { at: [mx, y + 0.05, mz + s * 0.0685] });
    b.box(0.013, 0.1, 0.15, C.hinokiLight, { at: [mx + s * 0.0685, y + 0.05, mz] });
  });
  b.box(0.06, 0.05, 0.004, RED, { at: [mx, y + 0.05, mz + 0.077] });
  b.box(0.034, 0.006, 0.004, C.goldLight, { at: [mx, y + 0.058, mz + 0.08] });
  b.box(0.006, 0.034, 0.004, C.goldLight, { at: [mx, y + 0.05, mz + 0.08] });
  const random = createRandom(5);
  range(34).forEach(i => {
    const a = i * 2.4;
    const r = 0.054 * Math.sqrt(i / 34);
    b.ball(0.0145, i % 3 ? '#e9c682' : '#d9ad60', { at: [mx + Math.cos(a) * r, y + 0.112 - r * 0.42 + random() * 0.006, mz + Math.sin(a) * r] }, 8);
  });
  [[0.1, 0.17], [0.13, 0.2], [0.29, 0.195], [-0.2, 0.18]].forEach(([x, z]) => b.ball(0.0145, '#e9c682', { at: [x as number, y + 0.0135, z as number] }, 8));
  // 柊の葉
  [-1, 1].forEach(s => b.ball(0.045, '#2f6b3e', { at: [-0.235 + s * 0.035, y + 0.012, 0.15], size: [1.1, 0.18, 0.55], turn: [0, s * 0.7, 0] }, 10));
  b.ball(0.012, RED, { at: [-0.235, y + 0.026, 0.155] }, 8);
};

const hina: Draw = (b, look) => {
  const [his, hers, screen, under] = ([
    ['#2f4f86', '#d6453a', C.goldLight, '#fff1dc'],
    ['#3f7a5c', '#e58aa6', '#f7e8c4', '#fff6ee'],
    ['#6a4597', '#f0a63c', '#fbd9dd', '#fff1dc'],
    ['#3a3a48', '#b8436f', '#cfe4dc', '#fbe3a4'],
  ] as const)[look];
  b.box(0.76, 0.045, 0.44, C.lacquer, { at: [0, 0.0225, 0] });
  b.box(0.77, 0.008, 0.45, C.gold, { at: [0, 0.034, 0] });
  b.box(0.7, 0.014, 0.38, '#c8362a', { at: [0, 0.051, 0] });
  // 屏風
  range(4).forEach(i => {
    const x = -0.2475 + i * 0.165;
    const turn = i % 2 ? -0.32 : 0.32;
    b.box(0.17, 0.52, 0.012, C.lacquer, { at: [x, 0.318, -0.135], turn: [0, turn, 0] });
    b.box(0.154, 0.5, 0.014, screen, { at: [x, 0.318, -0.134], turn: [0, turn, 0] });
  });
  [[-0.29, 0.5], [-0.23, 0.44], [0.24, 0.49], [0.3, 0.42], [0.02, 0.53]].forEach(([x, y], i) => bloom(b, [x as number, y as number, -0.105], 0.022, i % 2 ? '#fff6f0' : '#ef8fa8'));
  stroke(b, [[-0.33, 0.36, -0.1], [-0.27, 0.46, -0.1], [-0.18, 0.5, -0.09]], 0.0055, C.timber, 0.003);
  stroke(b, [[0.33, 0.34, -0.1], [0.28, 0.44, -0.1], [0.2, 0.5, -0.09]], 0.0055, C.timber, 0.003);
  const doll = (x: number, robe: string, isLady: boolean) => {
    const d = b.fresh();
    // 重ねた衣。袖を左右へ張る
    const layers = [under, isLady ? '#f2b63e' : '#e8dcc0', isLady ? '#5a9f78' : C.goldLight, robe];
    layers.forEach((color, k) => {
      const w = 0.175 - k * 0.0085;
      const lift = 0.007 * (3 - k);
      d.sheet((u, v) => {
        const a = (u - 0.5) * Math.PI * 1.98;
        const r = (w - v * (w - 0.045)) * (1 + Math.cos(a * 2) * 0.06);
        return [Math.sin(-a) * -r * 1.03, 0.012 + lift * -0.8 + 0.02 - k * 0.0002 + v * 0.29 + k * 0.004, Math.cos(a) * r * 0.74 + 0.0042 * k];
      }, 26, 4, [color, color], { snow: false, smooth: false });
    });
    [-1, 1].forEach(s => {
      [under, layers[2] as string, robe].forEach((color, k) => {
        const p = (u: number, v: number): Vec3 => [s * (0.03 + u * (0.158 - k * 0.006)), 0.265 - u * 0.045 - v * (0.05 + u * 0.115) + k * 0.004, 0.072 + k * 0.0055 + Math.sin(u * Math.PI) * 0.024 - u * 0.028];
        [0, 1].forEach(back => d.sheet((u, v) => {
          const [px, py, pz] = p(back ? 1 - u : u, v);
          return [px, py, pz + (back ? -0.004 : 0)];
        }, 6, 4, [color, color], { snow: false }));
      });
      bloom(d, [s * 0.135, 0.182, 0.096], 0.0185, C.goldLight, isLady ? '#fff6ee' : robe);
      stroke(d, [[s * 0.034, 0.318, 0.04], [0, 0.258, 0.108]], 0.0105, under, 0.008);
      stroke(d, [[s * 0.046, 0.312, 0.042], [s * 0.012, 0.246, 0.107]], 0.0085, layers[2] as string, 0.006);
    });
    bloom(d, [0.0, 0.115, 0.122], 0.021, C.goldLight, isLady ? '#fff6ee' : robe);
    const face: Egg = { at: [0, 0.393, 0.012], r: 0.077, size: [0.98, 1.05, 0.94] };
    d.ball(0.083, C.ink, { at: [0, 0.405, -0.006], size: [1.05, 1.05, 0.98] }, 20);
    egg(d, face, '#fff6ea', 24);
    spot(d, face, 0, 1.05, 0.5, C.ink, 1.02, [1.25, 0.9]);
    [-1, 1].forEach(s => {
      spot(d, face, s * 1.2, 0.3, 0.42, C.ink, 1.016, [0.7, 1.2]);
      trace(d, face, [[s * 0.18, 0.02], [s * 0.32, 0.055], [s * 0.46, 0.02]], 0.0036, C.ink, 0.0022);
      spot(d, face, s * 0.3, 0.42, 0.055, '#6b5a58', 1.012, [1.4, 0.8]);
      spot(d, face, s * 0.52, -0.2, 0.15, '#f8b7ad', 1.01);
    });
    d.ball(0.0078, RED, { at: onEgg(face, 0, -0.36), size: [1.1, 0.85, 0.5] }, 7);
    if (isLady) {
      // 垂らした髪と、金の冠、檜扇
      stroke(d, [[0, 0.4, -0.075], [0, 0.26, -0.1], [0, 0.1, -0.13]], 0.05, C.ink, 0.022);
      range(5).forEach(i => d.limb([(i - 2) * 0.016, 0.475, 0.03], [(i - 2) * 0.027, 0.522 - Math.abs(i - 2) * 0.009, 0.035], 0.004, 0.002, C.gold));
      d.ball(0.0115, RED, { at: [0, 0.489, 0.052] }, 8);
      d.box(0.07, 0.01, 0.01, C.gold, { at: [0, 0.476, 0.042] });
      const fan = new THREE.CircleGeometry(0.06, 14, Math.PI * 0.12, Math.PI * 0.76);
      d.add(fan, C.goldLight, { at: [0, 0.172, 0.126], turn: [-0.15, 0, 0] });
      d.add(new THREE.RingGeometry(0.038, 0.047, 14, 1, Math.PI * 0.12, Math.PI * 0.76), RED, { at: [0, 0.172, 0.128], turn: [-0.15, 0, 0] });
    } else {
      // 冠と、笏
      d.box(0.066, 0.036, 0.062, '#262022', { at: [0, 0.488, -0.008] });
      d.box(0.03, 0.062, 0.018, '#262022', { at: [0, 0.516, -0.035] });
      d.box(0.026, 0.115, 0.005, '#262022', { at: [0, 0.565, -0.047], turn: [-0.16, 0, 0] });
      d.box(0.022, 0.108, 0.007, C.hinokiLight, { at: [0, 0.225, 0.13], turn: [-0.1, 0, 0] });
    }
    b.graft(d, { at: [x, 0.055, 0.045], turn: x < 0 ? 0.1 : -0.1, scale: 0.98 });
  };
  doll(-0.17, his, false);
  doll(0.17, hers, true);
};

const koi: Draw = (b, look) => {
  const fish = ([
    ['#2f3a4c', '#d6453a', '#3f7fae'],
    ['#3f6fa5', '#e58aa6', '#5a9a5c'],
    ['#6a4597', '#f0a63c', '#3f9a8a'],
    ['#37302f', '#efb93f', '#d6453a'],
  ] as const)[look];
  // 若草の土台に、矢車を付けた竿を立てる
  b.cylinder(0.24, 0.265, 0.045, C.lacquer, { at: [0, 0.0225, 0] }, 32);
  b.leaves([0, 0.045, 0], [0.225, 0.03, 0.225], { count: 190, leaf: [0.018, 0.034], colors: ['#5f8f3e', '#86b352', '#b5d676'], random: createRandom(77), core: 0.97, snow: 0.3 });
  // 菖蒲
  range(9).forEach(i => {
    const a = 0.6 + i * 0.42;
    const [x, z] = [Math.cos(a) * 0.15, Math.sin(a) * 0.15];
    b.limb([x, 0.05, z], [x * 1.12, 0.19 + (i % 3) * 0.028, z * 1.12], 0.0105, 0.002, i % 2 ? '#4f8a48' : '#6fa556');
  });
  ([[-0.09, 0.235, 0.14], [0.1, 0.215, 0.135]] as Vec3[]).forEach(at => {
    b.limb([at[0], 0.05, at[2]], at, 0.0055, 0.0045, '#4f8a48');
    range(3).forEach(k => b.ball(0.026, '#6a4fae', { at: [at[0] + Math.sin(k * TAU / 3) * 0.02, at[1] - 0.004, at[2] + Math.cos(k * TAU / 3) * 0.02], size: [0.75, 1, 0.75], turn: [Math.cos(k * TAU / 3) * 0.7, 0, -Math.sin(k * TAU / 3) * 0.7] }, 10));
    b.ball(0.012, C.gold, { at: [at[0], at[1] + 0.004, at[2] + 0.012] }, 8);
  });
  const px = -0.2;
  b.cylinder(0.0115, 0.0155, 0.88, C.hinokiLight, { at: [px, 0.48, 0] }, 14);
  b.ball(0.026, C.gold, { at: [px, 0.965, 0] }, 14);
  // 矢車
  b.cylinder(0.018, 0.018, 0.03, RED, { at: [px, 0.905, 0.018], turn: [Math.PI / 2, 0, 0] }, 14);
  range(8).forEach(k => {
    const a = (k / 8) * TAU + 0.2;
    const at = (r: number, off = 0): Vec3 => [px + Math.sin(a + off) * r, 0.905 + Math.cos(a + off) * r, 0.03];
    b.limb(at(0.012), at(0.07), 0.0032, 0.0032, C.goldDark);
    b.limb(at(0.05), at(0.078, 0.2), 0.0075, 0.002, k % 2 ? C.gold : RED);
    b.limb(at(0.05), at(0.078, -0.2), 0.0075, 0.002, k % 2 ? C.gold : RED);
  });
  // 五色の吹き流し
  ['#d6453a', '#fff6e6', '#3f7fae', '#efb93f', '#5a9a5c'].forEach((color, i) => {
    const z = (i - 2) * 0.017;
    const p = (u: number, v: number): Vec3 => [px + 0.025 + u * 0.33, 0.835 - (v - 0.5) * 0.024 + Math.sin(u * 6 + i * 0.7) * 0.017 * u - u * 0.012, z * (1 + u * 0.5) + (v - 0.5) * 0.012];
    [0, 1].forEach(back => b.sheet((u, v) => p(u, back ? 1 - v : v), 12, 1, [color, color], { snow: false }));
  });
  b.add(new THREE.TorusGeometry(0.036, 0.005, 6, 20), C.white, { at: [px + 0.024, 0.835, 0], turn: [0, Math.PI / 2, 0], smooth: true });
  // 口を開けて泳ぐ三匹
  const swim = (y: number, length: number, r: number, color: string, wave: number) => {
    const point = (u: number, v: number, grow = 1): Vec3 => {
      const a = -v * TAU;
      const fat = r * (0.78 + Math.sin(Math.min(1, u * 1.35) * Math.PI) * 0.26 - Math.pow(u, 2.2) * 0.5) * grow;
      return [px + 0.028 + u * length, y + Math.cos(a) * fat * 1.02 + Math.sin(u * 4.6 + wave) * 0.022 * u - u * 0.014, Math.sin(a) * fat * 0.68 + Math.sin(u * 4 + wave) * 0.03 * u];
    };
    const n = 13;
    const pale = new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.62).getStyle();
    // 頭、うろこの段、尾
    b.sheet((u, v) => point(u * 0.25, v), 4, 20, ['#fff6e6', '#fff6e6'], { snow: false, smooth: false });
    range(n).forEach(i => b.sheet((u, v) => point(0.25 + ((i + u) / n) * 0.6, v, i % 2 ? 1 : 1.03), 1, 20, i % 2 ? [pale, pale] : [color, color], { snow: false }));
    [-1, 1].forEach(s => [0, 1].forEach(back => b.sheet((u, v) => {
      const [cx, cy, cz] = point(0.85, 0);
      const h = (back ? 1 - v : v) * 0.052 * (r / 0.06);
      return [cx + u * length * 0.19, cy - r * 0.44 + s * (h * (0.5 + u) + u * 0.006), cz + u * 0.012];
    }, 3, 1, [color, color], { snow: false })));
    b.add(new THREE.TorusGeometry(r * 0.78, 0.005, 6, 22), C.gold, { at: [px + 0.028, y, 0], turn: [0, Math.PI / 2, 0], size: [0.68, 1.02, 1], smooth: true });
    b.limb([px, y + r * 0.6, 0], [px + 0.03, y + r * 0.6, 0], 0.003, 0.003, C.goldDark);
    [-1, 1].forEach(s => {
      const [ex, ey] = point(0.13, 0);
      const z = s * r * 0.6;
      b.cylinder(r * 0.34, r * 0.34, 0.006, color, { at: [ex, ey - r * 0.68, z], turn: [Math.PI / 2, 0, 0] }, 18);
      b.cylinder(r * 0.27, r * 0.27, 0.0075, '#ffffff', { at: [ex, ey - r * 0.68, z], turn: [Math.PI / 2, 0, 0] }, 18);
      b.cylinder(r * 0.16, r * 0.16, 0.009, C.ink, { at: [ex, ey - r * 0.68, z], turn: [Math.PI / 2, 0, 0] }, 14);
      b.ball(r * 0.42, color, { at: [px + 0.028 + length * 0.36, y - r * 0.42, s * r * 0.68], size: [1.25, 0.5, 0.18], turn: [0, 0, -0.5] }, 10);
    });
  };
  swim(0.69, 0.5, 0.068, fish[0], 0);
  swim(0.535, 0.43, 0.057, fish[1], 1.2);
  swim(0.4, 0.35, 0.047, fish[2], 2.2);
};

const chinowa: Draw = (b, look) => {
  const [post, accent, flower] = ([
    ['#cf3a2a', '#cf3a2a', '#6a4fae'],
    [C.hinoki, '#2f5f94', '#5f9fd0'],
    [C.hinoki, '#7a4a9a', '#e58aa6'],
    ['#cf3a2a', '#2f7a58', '#ffffff'],
  ] as const)[look];
  b.box(0.8, 0.035, 0.4, '#b9b5a8', { at: [0, 0.0175, 0], ground: true });
  b.box(0.72, 0.014, 0.34, '#cfcabb', { at: [0, 0.041, 0] });
  range(5).forEach(i => b.box(0.11, 0.008, 0.1, i % 2 ? '#a9a598' : '#beb9aa', { at: [0, 0.05, 0.14 - i * 0.07] }));
  const y = 0.045;
  // 鳥居の形に組んだ柱と、しめ縄
  [-1, 1].forEach(x => {
    b.cylinder(0.0205, 0.024, 0.76, post, { at: [x * 0.34, y + 0.38, 0] }, 16);
    b.cylinder(0.036, 0.042, 0.03, '#8d897e', { at: [x * 0.34, y + 0.015, 0] }, 16);
  });
  b.box(0.86, 0.034, 0.05, post, { at: [0, y + 0.79, 0] });
  b.box(0.9, 0.02, 0.064, post === C.hinoki ? C.hinokiDark : '#37302f', { at: [0, y + 0.816, 0] });
  b.box(0.76, 0.026, 0.034, post, { at: [0, y + 0.7, 0] });
  const rope = range(13).map((i): Vec3 => [-0.33 + i * 0.055, y + 0.69 - Math.sin((i / 12) * Math.PI) * 0.035, 0.032]);
  stroke(b, rope, 0.0125, '#e4cd88');
  [-0.24, -0.08, 0.08, 0.24].forEach(x => shide(b, [x, y + 0.63 - (Math.abs(x) < 0.1 ? 0.014 : 0), 0.045]));
  // 茅を束ねて巻いた輪
  const R = 0.262;
  const cy = y + 0.31;
  b.add(new THREE.TorusGeometry(R, 0.036, 10, 52), '#6f9446', { at: [0, cy, 0], smooth: true });
  const random = createRandom(23);
  range(150).forEach(i => {
    const a = (i / 150) * TAU + random() * 0.03;
    const roll = random() * TAU;
    const at = (t: number, lift: number): Vec3 => [Math.sin(a + t) * (R + Math.cos(roll) * lift), cy + Math.cos(a + t) * (R + Math.cos(roll) * lift), Math.sin(roll) * lift];
    b.limb(at(0, 0.037), at(0.17, 0.046 + random() * 0.012), 0.0042, 0.0012, ['#5c8238', '#86ab52', '#a8c46a'][i % 3] as string);
  });
  range(12).forEach(i => {
    const a = (i / 12) * TAU + 0.13;
    b.add(new THREE.TorusGeometry(0.0445, 0.006, 6, 14), i % 3 ? '#e4cd88' : accent, { at: [Math.sin(a) * R, cy + Math.cos(a) * R, 0], turn: [Math.PI / 2, 0, 0].map((v, k) => (k === 0 ? v : 0)) as Vec3, size: [1, 1, 1], smooth: true });
  });
  shide(b, [0.0, cy + R - 0.055, 0.052], 1.15);
  [-1, 1].forEach(s => shide(b, [s * 0.185, cy + 0.155, 0.052], 1.05));
  // 足もとの花菖蒲か、紫陽花
  [-1, 1].forEach(x => {
    const at: Vec3 = [x * 0.325, y + 0.06, 0.12];
    b.leaves([at[0], y + 0.028, at[2]], [0.075, 0.035, 0.05], { count: 34, leaf: [0.03, 0.042], colors: LEAF, random: createRandom(40 + x), core: 0.7, snow: 0.3 });
    range(3).forEach(k => {
      const [cx, ch, cz] = [at[0] + (k - 1) * 0.045, at[1] + (k === 1 ? 0.024 : 0), at[2] + (k === 1 ? 0 : 0.014)];
      range(12).forEach(n => {
        const h = 1 - (n / 12) * 1.2;
        const ring = Math.sqrt(Math.max(0, 1 - h * h));
        b.ball(0.0115, n % 4 ? flower : '#ffffff', { at: [cx + Math.cos(n * 2.4) * ring * 0.026, ch + h * 0.024, cz + Math.sin(n * 2.4) * ring * 0.026] }, 6);
      });
    });
  });
};

const sasa: Draw = (b, look) => {
  const [pot, main] = ([['#2f5f94', '#d6453a'], ['#fbf4e6', '#7a4a9a'], ['#c8433a', '#3f7fae'], ['#37304f', '#f2c14e']] as const)[look];
  const papers = [main, '#fff6e6', '#efb93f', '#5a9a5c', '#e58aa6', '#7fb3d6'];
  b.cylinder(0.215, 0.235, 0.04, C.lacquer, { at: [0, 0.02, 0] }, 30);
  turned(b, [[0, 0], [0.12, 0], [0.142, 0.02], [0.15, 0.12], [0.158, 0.135], [0.14, 0.135], [0.13, 0.12], [0, 0.115]], pot, [0, 0.04, 0], undefined, 30);
  // 鉢に描いた天の川
  range(16).forEach(i => {
    const yaw = -1 + i * 0.13;
    b.ball(i % 4 ? 0.005 : 0.0088, look === 1 ? '#7a9fd0' : C.goldLight, { at: [Math.sin(yaw) * 0.149, 0.105 + Math.sin(i * 0.7) * 0.024, Math.cos(yaw) * 0.149] }, 7);
  });
  b.leaves([0, 0.16, 0], [0.125, 0.022, 0.125], { count: 90, leaf: [0.016, 0.026], colors: ['#55783a', '#7d9f4d', '#a9c46c'], random: createRandom(9), core: 0.97, snow: 0.3 });
  const main1: Vec3[] = [[0.0, 0.15, 0], [-0.015, 0.4, 0], [0.0, 0.63, 0.01], [0.05, 0.83, 0.03], [0.13, 0.95, 0.06]];
  const main2: Vec3[] = [[0.05, 0.15, -0.03], [0.09, 0.36, -0.04], [0.15, 0.55, -0.03]];
  [main1, main2].forEach(line => line.slice(1).forEach((to, i) => culm(b, line[i] as Vec3, to, 0.017 - i * 0.002, 1)));
  const twigs: Array<[Vec3, Vec3]> = [
    [[-0.012, 0.36, 0], [-0.27, 0.48, 0.07]], [[-0.01, 0.42, 0], [0.13, 0.52, 0.17]], [[0, 0.56, 0], [-0.29, 0.7, 0.05]],
    [[0.0, 0.62, 0.01], [0.28, 0.72, 0.09]], [[0.03, 0.75, 0.02], [-0.19, 0.89, 0.05]], [[0.06, 0.85, 0.03], [0.31, 0.88, 0.1]],
    [[0.12, 0.45, -0.03], [0.31, 0.53, 0.03]], [[0.13, 0.94, 0.06], [0.24, 0.99, 0.09]], [[0.0, 0.5, 0], [-0.1, 0.62, 0.17]],
  ];
  twigs.forEach(([from, to], i) => bamboo(b, from, to, 6, 60 + i * 3 + look, 0.95));
  // 五色の短冊
  twigs.slice(0, 7).forEach(([, [x, y, z]], i) => {
    const turn = [0.3, -0.25, 0.15, -0.35, 0.2, -0.15, 0.3][i] as number;
    stroke(b, [[x * 0.92, y, z + 0.01], [x * 0.92, y - 0.045, z + 0.014]], 0.0024, C.white);
    const d = b.fresh();
    d.box(0.042, 0.135, 0.004, papers[i % papers.length] as string);
    d.box(0.044, 0.006, 0.005, C.gold, { at: [0, 0.058, 0] });
    range(3).forEach(k => d.box(0.0055, 0.022, 0.0055, papers[i % papers.length] === '#fff6e6' || i % 6 === 2 ? C.ink : '#fff6e6', { at: [(k % 2) * 0.004 - 0.002, 0.03 - k * 0.029, 0] }));
    place(b, d, [x * 0.92, y - 0.11, z + 0.016], [0.06, turn, (i % 2 ? 1 : -1) * 0.07]);
  });
  // 網飾り、折り鶴、星
  const net: Vec3 = [-0.1, 0.55, 0.175];
  range(5).forEach(k => range(4).forEach(n => {
    const w = 0.012 + k * 0.0055;
    const s = n % 2 ? 1 : -1;
    b.limb([net[0] + (n - 1.5) * w, net[1] - k * 0.028, net[2]], [net[0] + (n - 1.5 + s * 0.7) * w, net[1] - (k + 1) * 0.028, net[2]], 0.0028, 0.0028, papers[(look + 4) % 6] as string);
  }));
  const star = (at: Vec3, r: number, color: string) => {
    const shape = new THREE.Shape();
    range(10).forEach(i => {
      const a = (i / 10) * TAU;
      const d = i % 2 ? r * 0.45 : r;
      if (i) shape.lineTo(Math.sin(a) * d, Math.cos(a) * d);
      else shape.moveTo(0, r);
    });
    shape.closePath();
    b.add(new THREE.ExtrudeGeometry(shape, { depth: 0.01, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 1 }), color, { at });
  };
  star([0.135, 0.985, 0.07], 0.045, C.gold);
  star([0.135, 0.455, 0.19], 0.028, main);
  star([-0.2, 0.83, 0.075], 0.026, '#efb93f');
};

const usagi: Draw = (b, look) => {
  const [coat, inner, cloth, moon] = ([
    ['#fffaf0', '#f5a7a2', '#cf3a2a', '#f7d774'],
    ['#b98a5f', '#f0b7a0', '#2f5f94', '#f7d774'],
    ['#5a5358', '#e89a9a', '#efb93f', '#ffe9a8'],
    ['#e9e4ea', '#e58aa6', '#6a4597', '#f2b63e'],
  ] as const)[look];
  b.cylinder(0.36, 0.375, 0.045, C.lacquer, { at: [0, 0.0225, 0], size: [1, 1, 0.68] }, 36);
  b.cylinder(0.345, 0.345, 0.008, '#c9b974', { at: [0, 0.048, 0], size: [1, 1, 0.66] }, 36);
  const y = 0.05;
  // 満月
  b.cylinder(0.27, 0.27, 0.02, moon, { at: [0.015, y + 0.36, -0.165], turn: [Math.PI / 2, 0, 0] }, 44);
  b.add(new THREE.TorusGeometry(0.27, 0.011, 7, 44), C.gold, { at: [0.015, y + 0.36, -0.162], smooth: true });
  [[-0.1, 0.45, 0.034], [0.12, 0.5, 0.024], [0.15, 0.28, 0.03], [-0.02, 0.55, 0.018]].forEach(([x, h, r]) => b.cylinder(r as number, r as number, 0.004, '#f0c65c', { at: [x as number, y + (h as number), -0.153], turn: [Math.PI / 2, 0, 0] }, 18));
  b.box(0.18, 0.09, 0.05, C.lacquer, { at: [0.015, y + 0.06, -0.165] });
  // 見上げるうさぎ
  const body: Egg = { at: [-0.13, y + 0.135, 0.015], r: 0.135, size: [0.98, 1, 1.12] };
  const head: Egg = { at: [-0.13, y + 0.315, 0.06], r: 0.112, size: [1.06, 0.96, 0.98] };
  egg(b, body, coat, 24);
  egg(b, head, coat, 24);
  b.ball(0.042, '#ffffff', { at: [-0.13, y + 0.09, -0.135] }, 14);
  [-1, 1].forEach(x => {
    const ex = -0.13 + x * 0.045;
    stroke(b, [[ex, y + 0.39, 0.035], [ex + x * 0.014, y + 0.48, 0.02], [ex + x * 0.03, y + 0.56, 0.0]], 0.034, coat, 0.02);
    b.ball(0.0245, inner, { at: [ex + x * 0.014, y + 0.475, 0.038], size: [0.62, 2.6, 0.5], turn: [-0.18, 0, -x * 0.17] }, 12);
    b.ball(0.05, coat, { at: [-0.13 + x * 0.088, y + 0.05, 0.08], size: [0.85, 0.75, 1.45] }, 12);
    stroke(b, [[-0.13 + x * 0.09, y + 0.2, 0.085], [-0.13 + x * 0.07, y + 0.165, 0.15], [-0.13 + x * 0.025, y + 0.165, 0.175]], 0.032, coat, 0.027);
    spot(b, head, x * 0.5, 0.06, 0.125, look === 0 ? '#c8332a' : C.ink, 1.016, [0.95, 1.1]);
    spot(b, head, x * 0.45, 0.11, 0.04, '#ffffff', 1.032);
    spot(b, head, x * 0.72, -0.18, 0.15, '#f7b0a4', 1.012);
    trace(b, head, range(4).map(i => [x * i * 0.06, -0.2 - Math.sin((i / 3) * Math.PI) * 0.06]), 0.0036, C.ink);
  });
  b.ball(0.0115, inner, { at: onEgg(head, 0, -0.1), size: [1.25, 0.85, 0.7] }, 8);
  b.add(new THREE.TorusGeometry(0.079, 0.0155, 8, 26), cloth, { at: [-0.13, y + 0.228, 0.045], turn: [Math.PI / 2 + 0.22, 0, 0], smooth: true });
  [-1, 1].forEach(x => b.ball(0.026, cloth, { at: [-0.13 + x * 0.03, y + 0.21, 0.13], size: [1.2, 0.75, 0.6], turn: [0, 0, x * 0.4] }, 10));
  // 三方に積んだ月見団子
  const [dx, dz] = [0.165, 0.075];
  b.box(0.15, 0.085, 0.15, C.hinokiLight, { at: [dx, y + 0.0425, dz] });
  b.cylinder(0.021, 0.021, 0.004, '#8a5f3a', { at: [dx, y + 0.045, dz + 0.0755], turn: [Math.PI / 2, 0, 0] }, 16);
  b.box(0.22, 0.012, 0.22, C.hinoki, { at: [dx, y + 0.09, dz] });
  [-1, 1].forEach(s => {
    b.box(0.22, 0.024, 0.009, C.hinokiLight, { at: [dx, y + 0.105, dz + s * 0.106] });
    b.box(0.009, 0.024, 0.22, C.hinokiLight, { at: [dx + s * 0.106, y + 0.105, dz] });
  });
  [3, 2, 1].forEach((n, k) => range(n).forEach(i => range(n).forEach(j =>
    b.ball(0.032, k === 2 && look === 3 ? '#f7d774' : '#fffaf0', { at: [dx + (i - (n - 1) / 2) * 0.058, y + 0.126 + k * 0.046, dz + (j - (n - 1) / 2) * 0.058] }, 12))));
  // すすき
  range(6).forEach(i => {
    const x = 0.28 + (i % 3) * 0.014;
    const lean = (i - 2.2) * 0.035;
    const top: Vec3 = [x + lean, y + 0.5 + (i % 3) * 0.06, -0.06 + (i % 2) * 0.05];
    stroke(b, [[x, y, -0.06], [x + lean * 0.4, y + 0.26, -0.06], top], 0.0052, '#a9b060', 0.0032);
    stroke(b, [top, [top[0] + 0.022, top[1] + 0.05, top[2] + 0.008], [top[0] + 0.062, top[1] + 0.07, top[2] + 0.016], [top[0] + 0.098, top[1] + 0.05, top[2] + 0.02]], 0.0145, i % 2 ? '#efe2c0' : '#dfc994', 0.006);
  });
};

const kane: Draw = (b, look) => {
  const [bronze, dark, wood, cloth] = ([
    ['#5f8f7f', '#3d6659', '#a5432f', '#f6efe0'],
    ['#a9804a', '#775630', C.hinokiDark, RED],
    ['#4d5560', '#323942', '#37302f', '#e4cd88'],
    ['#efb93f', '#b57f26', '#a5432f', '#6a4597'],
  ] as const)[look];
  // 雪をのせた、小さな鐘楼
  b.box(0.76, 0.05, 0.6, '#a9a598', { at: [0, 0.025, 0], ground: true });
  b.box(0.66, 0.035, 0.5, '#c3beb0', { at: [0, 0.066, 0] });
  const y = 0.083;
  [-1, 1].forEach(x => {
    [-1, 1].forEach(z => {
      b.limb([x * 0.27, y, z * 0.19], [x * 0.225, y + 0.52, z * 0.15], 0.022, 0.02, wood);
      b.cylinder(0.033, 0.037, 0.022, '#8d897e', { at: [x * 0.27, y + 0.011, z * 0.19] }, 12);
    });
    b.box(0.028, 0.03, 0.42, wood, { at: [x * 0.23, y + 0.46, 0] });
    b.box(0.02, 0.022, 0.38, wood, { at: [x * 0.256, y + 0.16, 0] });
  });
  [-1, 1].forEach(z => {
    b.box(0.56, 0.032, 0.028, wood, { at: [0, y + 0.5, z * 0.155] });
    b.box(0.5, 0.012, 0.03, C.gold, { at: [0, y + 0.472, z * 0.155] });
  });
  b.box(0.5, 0.045, 0.05, wood, { at: [0, y + 0.51, 0] });
  b.roof(0.5, 0.78, 0.15, look === 3 ? '#4a4346' : '#5d6470', { at: [0, y + 0.53, 0], thickness: 0.035 });
  b.box(0.8, 0.035, 0.05, look === 3 ? C.gold : '#454b55', { at: [0, y + 0.67, 0] });
  // 積もった雪
  b.box(0.79, 0.022, 0.046, '#f7fbff', { at: [0, y + 0.69, 0] });
  [-1, 1].forEach(z => range(9).forEach(i => {
    // 軒へ向かって、長さをふぞろいに溶け残す
    const reach = 0.105 + ((i * 7) % 5) * 0.014;
    const top = (v: number) => y + 0.545 + 0.135 * Math.pow(1 - v * reach / 0.25, 1.55);
    [0, 1].forEach(back => b.sheet((u, v) => {
      const s = (back ? 1 - u : u);
      return [-0.385 + (i + s) * 0.0856, top(v) + (back ? -0.004 : 0.012) * (1 - v * 0.6), z * (0.012 + v * reach * (0.84 + Math.sin(s * Math.PI) * 0.16))];
    }, 4, 5, ['#f7fbff', '#f7fbff'], { snow: false }));
  }));
  // 鐘
  const o = y + 0.11;
  b.cylinder(0.009, 0.009, 0.06, dark, { at: [0, o + 0.37, 0] }, 10);
  b.add(new THREE.TorusGeometry(0.025, 0.0105, 8, 18), dark, { at: [0, o + 0.338, 0], smooth: true });
  turned(b, [[0.128, 0], [0.138, 0.004], [0.139, 0.028], [0.128, 0.04], [0.122, 0.14], [0.116, 0.23], [0.1, 0.285], [0.065, 0.314], [0, 0.323]], bronze, [0, o, 0], undefined, 36);
  turned(b, [[0, 0.03], [0.12, 0.012], [0.128, 0]], dark, [0, o, 0], undefined, 30);
  [0.046, 0.108, 0.122, 0.205].forEach((h, i) => b.add(new THREE.TorusGeometry(0.1285 - h * 0.052, 0.0045, 6, 36), dark, { at: [0, o + h, 0], turn: [Math.PI / 2, 0, 0], size: [1, 1, i === 1 ? 1.5 : 1], smooth: true }));
  range(4).forEach(k => {
    const a = (k / 4) * TAU + Math.PI / 4;
    b.limb([Math.sin(a) * 0.1255, o + 0.05, Math.cos(a) * 0.1255], [Math.sin(a) * 0.1175, o + 0.21, Math.cos(a) * 0.1175], 0.006, 0.006, dark);
    range(9).forEach(n => {
      const t = (k / 4) * TAU + ((n % 3) - 1) * 0.3;
      b.ball(0.0085, dark, { at: [Math.sin(t) * 0.1155, o + 0.225 + Math.floor(n / 3) * 0.021 - 0.001, Math.cos(t) * 0.1155].map((v, i) => (i === 1 ? v : v * (1 - Math.floor(n / 3) * 0.05))) as Vec3 }, 7);
    });
  });
  [0, Math.PI / 2, Math.PI, -Math.PI / 2].forEach(a => b.ball(0.021, look === 3 ? RED : C.gold, { at: [Math.sin(a) * 0.123, o + 0.083, Math.cos(a) * 0.123], size: [1, 1, 1] }, 12));
  // 横から突く撞木
  b.cylinder(0.021, 0.021, 0.27, C.hinokiLight, { at: [0.305, o + 0.083, 0], turn: [0, 0, Math.PI / 2] }, 14);
  b.cylinder(0.0235, 0.0235, 0.022, dark, { at: [0.185, o + 0.083, 0], turn: [0, 0, Math.PI / 2] }, 14);
  [0.225, 0.37].forEach(x => stroke(b, [[x, o + 0.1, 0], [x - 0.004, y + 0.49, 0]], 0.0042, cloth));
  stroke(b, [[0.41, o + 0.083, 0], [0.418, o - 0.02, 0.03]], 0.0085, cloth);
  b.ball(0.0155, cloth, { at: [0.418, o - 0.025, 0.03], size: [1, 1.4, 1] }, 9);
};

export const DAYS: Record<Exclude<DayCharmKind, 'kumade'>, Draw> = { hagoita, fukuzasa, oni, hina, koi, chinowa, sasa, usagi, kane };
