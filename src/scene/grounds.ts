// 本物の神社の境内にあるものの立体。石段、磐座、玉垣、楼門など

import * as THREE from 'three';
import { GroundsId } from '../types';
import { ModelBuilder } from './modelBuilder';
import { createRandom } from './noise';
import { shide } from './trees';

type Vec3 = [number, number, number];
type Draw = (b: ModelBuilder) => void;

const C = {
  vermilion: '#d63f26',
  vermilionDark: '#a92c1b',
  ink: '#33292a',
  gold: '#efbd4a',
  hinoki: '#e2bd88',
  hinokiLight: '#f0d3a4',
  hinokiDark: '#a97a4a',
  timber: '#7a5236',
  plaster: '#fbf6ea',
  copper: '#4a9484',
  copperLight: '#6db3a2',
  copperDark: '#2f6a60',
  stone: '#c3c1b8',
  stoneLight: '#d8d6cd',
  stoneDark: '#94958f',
  stoneDeep: '#7b7d79',
  rope: '#ecd9a6',
  ropeDark: '#cfb679',
  straw: '#dfc27c',
  water: '#4aa6ba',
  bronze: '#5f7a68',
  bronzeLight: '#86a48d',
  bronzeDark: '#43584c',
};
const MOSS: [string, string, string] = ['#55783a', '#7d9f4d', '#a9c46c'];
const TAU = Math.PI * 2;
const range = (count: number) => Array.from({ length: count }, (_, i) => i);
const pick = <T>(items: T[], random: () => number) => items[Math.floor(random() * items.length)] as T;

/** 点をつないだ、丸い線 */
const stroke = (b: ModelBuilder, points: Vec3[], thick: number, color: string, end = thick) =>
  points.forEach((to, i) => {
    const r = thick + (end - thick) * (i / Math.max(1, points.length - 1));
    b.ball(r, color, { at: to }, 8);
    if (i) b.limb(points[i - 1] as Vec3, to, r, r, color);
  });

/** 角を少し落とした石。天面だけ明るい */
const slab = (b: ModelBuilder, w: number, h: number, d: number, at: Vec3, color: string, top = C.stoneLight) => {
  b.box(w, h, d, color, { at, ground: at[1] < 0.06 });
  b.box(w - 0.016, 0.008, d - 0.016, top, { at: [at[0], at[1] + h / 2 + 0.003, at[2]], snow: true, ground: at[1] < 0.06 });
};

/** 縒った太いしめ縄を、輪にして巻く */
const girdle = (b: ModelBuilder, center: Vec3, rx: number, rz: number, thick: number) => {
  const count = Math.round(((rx + rz) * Math.PI) / (thick * 1.05));
  range(count).forEach(i => {
    const a = (i / count) * TAU;
    b.ball(thick, i % 2 ? C.rope : C.ropeDark, {
      at: [center[0] + Math.sin(a) * rx, center[1] - Math.cos(a) * 0.02, center[2] + Math.cos(a) * rz], size: [0.8, 1.05, 1], turn: [0, a, 0.5]
    }, 7);
  });
};

// =============================================================================
// 足もと
// =============================================================================

/** 苔むした石段。上の壇に、小さな鳥居と石の祠がある */
const drawSteps: Draw = b => {
  const random = createRandom(4);
  const rise = 0.066;
  // 壇の石積み
  b.box(0.94, rise * 5, 0.42, C.stoneDeep, { at: [0, rise * 2.5, -0.27] });
  range(5).forEach(row => range(7).forEach(i => {
    const w = 0.94 / 6.5;
    const x = -0.47 + (i + (row % 2 ? 0 : 0.5)) * w;
    if (x > 0.45) return;
    [-1, 1].forEach(side => {
      b.box(0.02, rise * 0.86, w * 0.6, pick([C.stone, C.stoneDark, '#adaea6'], random), { at: [side * 0.474, rise * (row + 0.5), -0.46 + ((i % 5) + (row % 2) * 0.5) * 0.085] });
    });
    b.box(w * 0.88, rise * 0.86, 0.02, pick([C.stone, C.stoneDark, '#adaea6'], random), { at: [x, rise * (row + 0.5), -0.482] });
  }));
  slab(b, 0.97, 0.03, 0.45, [0, rise * 5 + 0.005, -0.265], C.stone);
  // 段。踏み面のすり減りを、石ごとの高さの違いで見せる
  range(5).forEach(i => {
    const z = 0.43 - i * 0.098;
    const h = rise * (i + 1);
    range(3).forEach(k => {
      const w = 0.213;
      slab(b, w - 0.006, h, 0.1, [(k - 1) * w, h / 2 - (k === 1 ? 0.004 : 0), z], pick([C.stone, '#b8b7ad', '#cbc9bf'], random), pick([C.stoneLight, '#e2e0d6', '#cfcdc3'], random));
    });
  });
  // 両脇の耳石
  [-1, 1].forEach(side => {
    range(5).forEach(i => slab(b, 0.12, rise * (i + 1) + 0.06, 0.1, [side * 0.385, (rise * (i + 1) + 0.06) / 2, 0.43 - i * 0.098], i % 2 ? '#aeb0a8' : C.stoneDark, C.stone));
    range(4).forEach(i => b.leaves([side * (0.385 + (random() - 0.5) * 0.06), rise * (i + 1) + 0.062, 0.43 - i * 0.098], [0.055, 0.02, 0.045], { count: 20, leaf: [0.016, 0.024], colors: MOSS, random, core: 0.96, snow: 0.3 }));
    b.leaves([side * 0.36, rise * 5 + 0.03, -0.36], [0.1, 0.045, 0.1], { count: 60, leaf: [0.018, 0.05], colors: ['#2f6b42', '#4d9150', '#86bd62'], random });
  });
  [[-0.2, 0.445, 0], [0.22, 0.345, 1], [-0.12, 0.25, 2]].forEach(([x, z, i]) => b.leaves([x as number, rise * ((i as number) + 1) + 0.008, z as number], [0.06, 0.012, 0.03], { count: 18, leaf: [0.014, 0.02], colors: MOSS, random, core: 0.96, snow: 0.3 }));
  // 壇の上
  const top = rise * 5 + 0.026;
  [-1, 1].forEach(x => b.cylinder(0.0165, 0.021, 0.34, C.vermilion, { at: [x * 0.125, top + 0.17, -0.12], turn: [0, 0, x * 0.03] }, 12));
  b.box(0.3, 0.021, 0.021, C.vermilion, { at: [0, top + 0.27, -0.12] });
  b.box(0.36, 0.024, 0.03, C.vermilion, { at: [0, top + 0.334, -0.12] });
  b.box(0.385, 0.014, 0.036, C.ink, { at: [0, top + 0.352, -0.12], snow: true });
  slab(b, 0.21, 0.05, 0.17, [0, top + 0.025, -0.34], C.stoneDark);
  b.box(0.13, 0.12, 0.11, C.stone, { at: [0, top + 0.11, -0.345] });
  b.box(0.066, 0.078, 0.006, C.ink, { at: [0, top + 0.105, -0.288] });
  b.roof(0.2, 0.2, 0.075, C.stoneDark, { at: [0, top + 0.17, -0.345], thickness: 0.026 });
};

/** 苔の中の飛び石 */
const drawStepping: Draw = b => {
  const random = createRandom(26);
  b.box(1, 0.012, 1, '#8aa65a', { at: [0, 0.004, 0], ground: true });
  range(26).forEach(i => {
    const x = (random() - 0.5) * 0.84;
    const z = (random() - 0.5) * 0.84;
    b.leaves([x, 0.004, z], [0.1, 0.018, 0.1], { count: 26, leaf: [0.016, 0.022], colors: i % 2 ? MOSS : ['#64883f', '#84a650', '#b3cc72'], random, core: 0.98, snow: 0.35 });
  });
  const stones: Array<[number, number, number, number]> = [[-0.1, 0.36, 0.165, 0.3], [0.15, 0.1, 0.18, 1.2], [-0.13, -0.13, 0.16, 2.2], [0.1, -0.38, 0.17, 0.8]];
  stones.forEach(([x, z, r, turn], i) => {
    const shape = new THREE.Shape();
    const wave = range(11).map(() => 0.88 + random() * 0.2);
    range(44).forEach(k => {
      const t = (k / 44) * 11;
      const a = (k / 44) * TAU;
      const u = t - Math.floor(t);
      const w = (wave[Math.floor(t)] as number) * (1 - u) + (wave[(Math.floor(t) + 1) % 11] as number) * u;
      if (k) shape.lineTo(Math.cos(a) * r * w * 1.12, Math.sin(a) * r * w * 0.9);
      else shape.moveTo(Math.cos(a) * r * w * 1.12, Math.sin(a) * r * w * 0.9);
    });
    shape.closePath();
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.022, bevelEnabled: true, bevelSize: 0.014, bevelThickness: 0.014, bevelSegments: 2 });
    b.add(geometry.rotateX(-Math.PI / 2), ['#b9b8b0', '#a9aba6', '#c4c1b6', '#b0b0a8'][i] as string, { at: [x, 0.016, z], turn: [0, turn, 0], ground: true, snow: true });
    range(4).forEach(() => {
      const a = random() * TAU;
      b.ball(0.012, '#cfcec6', { at: [x + Math.cos(a) * r * 0.5, 0.053, z + Math.sin(a) * r * 0.45], size: [1.6, 0.12, 1], ground: true }, 6);
    });
  });
  [[0.36, 0.34], [-0.38, 0.04], [0.37, -0.18], [-0.34, -0.38]].forEach(([x, z], i) => {
    b.blob(0.035 + (i % 2) * 0.014, '#a5a69f', random, { at: [x as number, 0.018, z as number], size: [1.2, 0.75, 1] });
    b.leaves([(x as number) + 0.05, 0.035, (z as number) - 0.035], [0.05, 0.04, 0.05], { count: 16, leaf: [0.012, 0.085], colors: ['#3c7a47', '#5c9a55', '#9cc86f'], random, core: 0 });
  });
};

// =============================================================================
// 石と水
// =============================================================================

/** 神さまの降りる大岩。しめ縄を張る */
const drawIwakura: Draw = b => {
  const random = createRandom(91);
  const rock = (at: Vec3, r: number, size: Vec3, color: string, turn: Vec3 = [0, 0, 0]) => b.blob(r, color, random, { at, size, turn, snow: true }, 2);
  rock([0, 0.3, -0.03], 0.36, [1, 1.14, 0.82], '#989a94', [0.05, 0.3, 0.05]);
  rock([-0.05, 0.47, -0.06], 0.27, [0.95, 1.1, 0.8], '#a9aaa3', [0, 0.9, 0.12]);
  rock([0.29, 0.14, 0.12], 0.19, [1, 1, 0.9], '#8b8e89', [0, 0.4, 0]);
  rock([-0.31, 0.11, 0.14], 0.165, [1.1, 0.9, 1], '#a1a29b', [0, 1.4, 0]);
  rock([0.12, 0.05, 0.34], 0.09, [1.3, 0.8, 1], '#b0b1a9');
  // 苔と羊歯
  [[-0.1, 0.74, -0.04, 0.15], [0.12, 0.6, 0.02, 0.1], [0.3, 0.31, 0.11, 0.11], [-0.31, 0.25, 0.13, 0.1], [-0.25, 0.5, -0.02, 0.08]].forEach(([x, y, z, r]) =>
    b.leaves([x as number, y as number, z as number], [r as number, (r as number) * 0.3, (r as number) * 0.85], { count: Math.round((r as number) * 560), leaf: [0.02, 0.03], colors: MOSS, random, core: 0.95, snow: 0.4 }));
  [[-0.41, 0.3], [0.4, 0.29], [-0.08, 0.4], [0.38, -0.2]].forEach(([x, z]) =>
    b.leaves([x as number, 0.06, z as number], [0.075, 0.065, 0.075], { count: 26, leaf: [0.022, 0.12], colors: ['#2f6b42', '#4d9150', '#86bd62'], random, core: 0 }));
  // しめ縄と紙垂
  girdle(b, [-0.02, 0.44, -0.045], 0.348, 0.312, 0.032);
  [-0.62, -0.05, 0.52].forEach(a => shide(b, -0.02 + Math.sin(a) * 0.37, 0.415, -0.045 + Math.cos(a) * 0.337));
  [-0.34, 0.24].forEach(a => b.cylinder(0.006, 0.022, 0.1, C.rope, { at: [-0.02 + Math.sin(a) * 0.36, 0.365, -0.045 + Math.cos(a) * 0.337] }, 8));
};

/** 御神水のわく井戸。木の屋根に、つるべを下げる */
const drawWell: Draw = b => {
  const random = createRandom(35);
  slab(b, 0.92, 0.04, 0.8, [0, 0.02, 0], C.stone);
  // 切り石を組んだ井筒
  const w = 0.5;
  range(3).forEach(row => {
    const y = 0.075 + row * 0.07;
    const long = row % 2 ? w + 0.07 : w - 0.07;
    const cross = row % 2 ? w - 0.07 : w + 0.07;
    const tone = [C.stoneDark, '#b3b3aa', C.stone][row] as string;
    [-1, 1].forEach(s => {
      b.box(long, 0.064, 0.07, tone, { at: [0, y, s * (w / 2 - 0.035 + 0.035)] });
      b.box(0.07, 0.064, cross, tone, { at: [s * (w / 2), y, 0] });
    });
  });
  b.box(w, 0.012, w, C.water, { at: [0, 0.185, 0] });
  [0.08, 0.14].forEach(r => b.add(new THREE.TorusGeometry(r, 0.0035, 5, 26), '#c9eef3', { at: [0.03, 0.193, 0.02], turn: [Math.PI / 2, 0, 0], smooth: true }));
  [[-1, 1], [1, -1]].forEach(([x, z]) => b.leaves([(x as number) * 0.27, 0.245, (z as number) * 0.2], [0.05, 0.018, 0.09], { count: 26, leaf: [0.016, 0.022], colors: MOSS, random, core: 0.95, snow: 0.3 }));
  // 柱と屋根
  [-1, 1].forEach(x => {
    b.cylinder(0.03, 0.034, 0.8, C.hinokiDark, { at: [x * 0.36, 0.43, 0] }, 14);
    b.cylinder(0.052, 0.06, 0.04, C.stoneDark, { at: [x * 0.36, 0.055, 0] }, 14);
    b.limb([x * 0.36, 0.66, 0], [x * 0.24, 0.79, 0], 0.015, 0.015, C.timber);
    b.box(0.036, 0.04, 0.44, C.timber, { at: [x * 0.36, 0.81, 0] });
  });
  b.box(0.82, 0.045, 0.045, C.timber, { at: [0, 0.79, 0] });
  b.roof(0.66, 0.96, 0.2, '#8d6a49', { at: [0, 0.83, 0], thickness: 0.05 });
  range(13).forEach(i => b.roof(0.668, 0.016, 0.2, i % 2 ? '#a88460' : '#765438', { at: [-0.456 + i * 0.076, 0.842, 0], thickness: 0.03, snow: false }));
  b.box(1.0, 0.045, 0.075, C.timber, { at: [0, 1.045, 0], snow: true });
  // 滑車と縄、つるべ
  b.cylinder(0.055, 0.055, 0.03, C.hinoki, { at: [0, 0.7, 0], turn: [Math.PI / 2, 0, 0] }, 20);
  b.add(new THREE.TorusGeometry(0.055, 0.0085, 7, 22), C.ink, { at: [0, 0.7, 0.012], smooth: true });
  stroke(b, [[0, 0.79, 0], [0, 0.75, 0]], 0.009, C.ink);
  stroke(b, [[0.057, 0.7, 0], [0.06, 0.42, 0]], 0.0075, C.rope);
  stroke(b, [[-0.057, 0.7, 0], [-0.07, 0.42, 0.06], [-0.18, 0.26, 0.25]], 0.0075, C.rope);
  b.cylinder(0.062, 0.05, 0.1, C.hinokiLight, { at: [0.06, 0.33, 0] }, 18);
  b.cylinder(0.053, 0.053, 0.006, C.water, { at: [0.06, 0.379, 0] }, 18);
  [0.3, 0.36].forEach(y => b.add(new THREE.TorusGeometry(y > 0.33 ? 0.061 : 0.055, 0.0045, 6, 24), C.gold, { at: [0.06, y, 0], turn: [Math.PI / 2, 0, 0], smooth: true }));
  stroke(b, [[0.003, 0.375, 0], [0.02, 0.425, 0], [0.06, 0.435, 0], [0.1, 0.425, 0], [0.117, 0.375, 0]], 0.0055, C.timber);
  // 正面のしめ縄
  range(17).forEach(i => b.ball(0.017 - Math.abs(i - 8) * 0.0007, i % 2 ? C.rope : C.ropeDark, { at: [-0.32 + i * 0.04, 0.735 - (1 - ((i - 8) / 8) ** 2) * 0.03, 0.045], size: [1.35, 1, 1], turn: [0, 0, 0.5] }, 7));
  [-0.18, 0.18].forEach(x => shide(b, x, 0.7, 0.055));
};

// =============================================================================
// 囲いと入口
// =============================================================================

/** 朱の玉垣。並べるとつながる */
const drawFence: Draw = b => {
  slab(b, 1, 0.075, 0.15, [0, 0.0375, 0], C.stone);
  [-0.47, 0, 0.47].forEach(x => {
    b.box(0.066, 0.52, 0.066, C.vermilion, { at: [x, 0.335, 0] });
    b.box(0.082, 0.03, 0.082, C.ink, { at: [x, 0.605, 0], snow: true });
    b.cylinder(0.002, 0.05, 0.045, C.gold, { at: [x, 0.642, 0], turn: [0, Math.PI / 4, 0] }, 4);
    b.box(0.076, 0.045, 0.076, C.ink, { at: [x, 0.1, 0] });
  });
  [0.2, 0.46].forEach(y => {
    b.box(1, 0.042, 0.036, C.vermilion, { at: [0, y, 0] });
    [-0.47, 0, 0.47].forEach(x => b.cylinder(0.017, 0.017, 0.01, C.gold, { at: [x, y, 0.036], turn: [Math.PI / 2, 0, 0] }, 12));
  });
  [-1, 1].forEach(side => range(5).forEach(i => {
    const x = side * (0.081 + i * 0.0775);
    b.box(0.036, 0.4, 0.02, i % 2 ? '#de4d32' : C.vermilion, { at: [x, 0.315, 0.024] });
    b.box(0.036, 0.4, 0.02, C.vermilionDark, { at: [x, 0.315, -0.024] });
    b.box(0.038, 0.016, 0.022, C.plaster, { at: [x, 0.522, 0.024], snow: true });
    b.box(0.038, 0.016, 0.022, C.plaster, { at: [x, 0.522, -0.024] });
  }));
};

/** 社の名を刻む石柱 */
const drawPillar: Draw = b => {
  const random = createRandom(70);
  slab(b, 0.62, 0.09, 0.56, [0, 0.045, 0], C.stoneDark, C.stone);
  slab(b, 0.46, 0.09, 0.42, [0, 0.135, 0], '#afb0a7');
  slab(b, 0.33, 0.055, 0.3, [0, 0.208, 0], C.stone);
  b.box(0.215, 0.86, 0.19, '#c9c8bf', { at: [0, 0.665, 0] });
  // 頭は四方へ流す
  b.cylinder(0.02, 0.151, 0.07, '#d6d5cc', { at: [0, 1.13, 0], turn: [0, Math.PI / 4, 0], size: [1, 1, 0.9], snow: true }, 4);
  // 「八百万」と彫って、墨を入れる
  b.box(0.15, 0.7, 0.004, '#bdbcb2', { at: [0, 0.68, 0.0955] });
  const line = (x: number, y: number, w: number, h: number, turn = 0) => b.box(w, h, 0.006, C.ink, { at: [x, y, 0.098], turn: [0, 0, turn] });
  line(-0.03, 0.9, 0.014, 0.115, -0.4);
  line(0.032, 0.9, 0.015, 0.125, 0.45);
  line(0, 0.755, 0.122, 0.013);
  line(-0.004, 0.734, 0.012, 0.034, -0.35);
  [-0.041, 0.041].forEach(x => line(x, 0.667, 0.013, 0.106));
  [0.714, 0.668, 0.62].forEach(y => line(0, y, 0.09, 0.012));
  line(0, 0.525, 0.126, 0.013);
  line(-0.026, 0.462, 0.013, 0.122, -0.32);
  line(0.012, 0.482, 0.07, 0.012);
  line(0.044, 0.443, 0.013, 0.082, -0.1);
  line(0.028, 0.402, 0.032, 0.012, -0.5);
  [[-0.2, 0.185, 0.17, 0.08], [0.22, 0.095, 0.2, 0.09], [-0.25, 0.095, -0.2, 0.07], [0.09, 1.13, 0.02, 0.045]].forEach(([x, y, z, r]) =>
    b.leaves([x as number, y as number, z as number], [r as number, 0.018, (r as number) * 0.7], { count: 24, leaf: [0.016, 0.022], colors: MOSS, random, core: 0.95, snow: 0.3 }));
  b.leaves([0.33, 0.05, 0.2], [0.08, 0.075, 0.08], { count: 26, leaf: [0.016, 0.12], colors: ['#3c7a47', '#5c9a55', '#9cc86f'], random, core: 0 });
};

/** 四方へ流れ、角の反った屋根の裾 */
const skirt = (b: ModelBuilder, y: number, outer: [number, number], inner: [number, number], rise: number) => {
  const flare = (t: number) => Math.pow(Math.abs(t * 2 - 1), 3) * 0.045;
  range(4).forEach(side => {
    const isFront = side % 2 === 0;
    const [ow, od] = isFront ? outer : [outer[1], outer[0]];
    const [iw, id] = isFront ? inner : [inner[1], inner[0]];
    const turn = side * (Math.PI / 2);
    const place = (x: number, h: number, z: number): Vec3 => [Math.cos(turn) * x + Math.sin(turn) * z, h, -Math.sin(turn) * x + Math.cos(turn) * z];
    const at = (u: number, v: number, lift = 0): Vec3 => {
      const half = (ow + (iw - ow) * v) / 2;
      return place((u * 2 - 1) * half, y + rise * Math.pow(v, 1.4) + flare(u) * (1 - v) + lift, (od + (id - od) * v) / 2);
    };
    b.sheet((u, v) => at(u, v), Math.round(ow / 0.05), 5, [C.copper, C.copperLight]);
    b.sheet((u, v) => at(1 - u, v, -0.022), 8, 3, [C.hinokiDark, C.hinokiDark], { snow: false });
    // 軒先
    b.sheet((u, v) => { const [px, py, pz] = at(u, 0); return [px, py - 0.026 * (1 - v), pz]; }, 10, 1, [C.copperDark, C.copperDark], { snow: false });
    range(Math.round(ow / 0.075)).forEach((i, _, all) => {
      const u = (i + 0.5) / all.length;
      const from = at(u, 0.02, -0.032);
      const to = at(u, 0.8, -0.032);
      b.limb(from, to, 0.0085, 0.0085, C.vermilion);
    });
  });
};

/** 二階建ての門 */
const drawGate: Draw = b => {
  slab(b, 0.96, 0.05, 0.66, [0, 0.025, 0], C.stone);
  const columns = [-0.36, -0.14, 0.14, 0.36];
  columns.forEach(x => [-0.2, 0.2].forEach(z => {
    b.cylinder(0.03, 0.032, 0.5, C.vermilion, { at: [x, 0.3, z] }, 14);
    b.cylinder(0.045, 0.05, 0.022, C.stoneDark, { at: [x, 0.06, z] }, 14);
    b.cylinder(0.034, 0.034, 0.022, C.gold, { at: [x, 0.1, z] }, 14);
  }));
  // 両脇の間は、下が白壁で上が格子
  [-1, 1].forEach(side => {
    b.box(0.19, 0.43, 0.3, '#7a2a20', { at: [side * 0.25, 0.3, -0.02] });
    [1, -1].forEach(face => {
      b.box(0.17, 0.14, 0.012, C.plaster, { at: [side * 0.25, 0.155, face * 0.195] });
      range(5).forEach(i => b.box(0.0105, 0.24, 0.012, C.vermilion, { at: [side * (0.182 + i * 0.034), 0.355, face * 0.198] }));
      [0.232, 0.475].forEach(y => b.box(0.19, 0.022, 0.022, C.vermilion, { at: [side * 0.25, y, face * 0.198] }));
    });
    b.box(0.014, 0.16, 0.36, C.plaster, { at: [side * 0.368, 0.17, 0] });
    b.box(0.014, 0.2, 0.36, C.plaster, { at: [side * 0.368, 0.39, 0] });
    [0.262, 0.5].forEach(y => b.box(0.026, 0.024, 0.4, C.vermilion, { at: [side * 0.366, y, 0] }));
    // 開いた扉
    b.box(0.014, 0.4, 0.2, C.vermilionDark, { at: [side * 0.112, 0.27, -0.09] });
    [0.16, 0.38].forEach(y => b.box(0.018, 0.022, 0.2, C.gold, { at: [side * 0.112, y, -0.09] }));
  });
  [-0.2, 0.2].forEach(z => {
    b.box(0.84, 0.045, 0.045, C.vermilion, { at: [0, 0.535, z] });
    b.box(0.24, 0.03, 0.03, C.vermilion, { at: [0, 0.475, z] });
  });
  // 組物と縁
  const bracket = (y: number, xs: number[], z: number) => [-1, 1].forEach(face => xs.forEach(x => {
    b.box(0.05, 0.026, 0.05, C.vermilion, { at: [x, y, face * z] });
    b.box(0.1, 0.022, 0.036, C.vermilionDark, { at: [x, y + 0.024, face * (z + 0.014)] });
    [-0.04, 0, 0.04].forEach(d => b.box(0.022, 0.02, 0.03, C.plaster, { at: [x + d, y + 0.044, face * (z + 0.03)] }));
  }));
  bracket(0.57, [-0.36, -0.14, 0, 0.14, 0.36], 0.21);
  b.box(0.98, 0.026, 0.64, C.hinokiDark, { at: [0, 0.642, 0] });
  b.box(1.0, 0.012, 0.66, C.vermilion, { at: [0, 0.658, 0] });
  [-1, 1].forEach(face => {
    [0.7, 0.745].forEach(y => b.box(1.0, 0.0125, 0.0125, C.vermilion, { at: [0, y, face * 0.318] }));
    range(9).forEach(i => b.box(0.014, 0.1, 0.014, i % 4 ? C.vermilion : C.ink, { at: [-0.492 + i * 0.123, 0.705, face * 0.318] }));
    [0.7, 0.745].forEach(y => b.box(0.0125, 0.0125, 0.63, C.vermilion, { at: [face * 0.492, y, 0] }));
    range(4).forEach(i => b.box(0.014, 0.1, 0.014, C.vermilion, { at: [face * 0.492, 0.705, -0.19 + i * 0.127] }));
  });
  // 二階
  b.box(0.68, 0.2, 0.36, C.plaster, { at: [0, 0.765, 0] });
  [-1, 1].forEach(face => {
    [-0.34, -0.13, 0.13, 0.34].forEach(x => b.cylinder(0.022, 0.022, 0.21, C.vermilion, { at: [x, 0.767, face * 0.182] }, 12));
    b.box(0.21, 0.15, 0.008, C.vermilionDark, { at: [0, 0.755, face * 0.182] });
    [-0.052, 0.052].forEach(x => b.box(0.09, 0.13, 0.012, C.vermilion, { at: [x, 0.755, face * 0.184] }));
    [-1, 1].forEach(s => {
      b.box(0.15, 0.09, 0.008, '#2f6d5e', { at: [s * 0.235, 0.77, face * 0.182] });
      range(6).forEach(i => b.box(0.009, 0.09, 0.012, '#57a08c', { at: [s * (0.177 + i * 0.0235), 0.77, face * 0.184] }));
    });
    b.box(0.74, 0.03, 0.03, C.vermilion, { at: [0, 0.862, face * 0.186] });
    b.cylinder(0.02, 0.02, 0.2, C.vermilion, { at: [face * 0.342, 0.767, 0] }, 12);
  });
  bracket(0.884, [-0.34, -0.17, 0, 0.17, 0.34], 0.19);
  skirt(b, 0.93, [1.14, 0.84], [0.66, 0.34], 0.125);
  b.roof(0.4, 0.72, 0.2, C.copper, { at: [0, 1.045, 0], thickness: 0.03 });
  range(13).forEach(i => b.roof(0.406, 0.014, 0.2, i % 2 ? C.copperLight : C.copper, { at: [-0.342 + i * 0.057, 1.056, 0], thickness: 0.024, snow: false }));
  [-1, 1].forEach(x => {
    b.roof(0.4, 0.022, 0.2, C.hinokiLight, { at: [x * 0.368, 1.038, 0], thickness: 0.046, snow: false });
    b.add(new THREE.CylinderGeometry(0.001, 0.155, 0.15, 3), C.plaster, { at: [x * 0.335, 1.11, 0], size: [0.08, 1, 1] });
    b.box(0.014, 0.075, 0.045, C.gold, { at: [x * 0.384, 1.165, 0] });
    b.box(0.032, 0.1, 0.1, C.copperDark, { at: [x * 0.385, 1.27, 0] });
  });
  b.box(0.77, 0.055, 0.07, C.copperDark, { at: [0, 1.262, 0] });
  b.box(0.8, 0.018, 0.092, C.copperLight, { at: [0, 1.295, 0], snow: true });
  // 額と、提灯
  b.box(0.1, 0.135, 0.018, C.ink, { at: [0, 0.6, 0.262], turn: [0.16, 0, 0] });
  b.box(0.078, 0.112, 0.02, C.gold, { at: [0, 0.6, 0.263], turn: [0.16, 0, 0] });
  [0.024, -0.02].forEach(y => b.box(0.03, 0.03, 0.022, C.ink, { at: [0, 0.6 + y, 0.264], turn: [0.16, 0, 0] }));
  b.ball(0.062, '#ffe1a0', { at: [0, 0.375, 0], size: [1, 1.2, 1], glow: true }, 16);
  [-0.036, 0, 0.036].forEach(d => b.add(new THREE.TorusGeometry(0.061 - Math.abs(d) * 0.28, 0.0028, 5, 24), C.vermilion, { at: [0, 0.375 + d, 0], turn: [Math.PI / 2, 0, 0], smooth: true }));
  [0.448, 0.303].forEach(y => b.cylinder(0.034, 0.034, 0.02, C.ink, { at: [0, y, 0] }, 14));
  b.light(0, 0.375, 0.05);
};

// =============================================================================
// 奉納のもの
// =============================================================================

/** 積み上げた、奉納の酒樽 */
const drawBarrels: Draw = b => {
  b.box(0.9, 0.05, 0.36, C.timber, { at: [0, 0.025, 0.02] });
  [[-0.42, 0], [0.42, 0]].forEach(([x]) => {
    b.box(0.036, 0.88, 0.036, C.hinokiDark, { at: [x as number, 0.47, -0.16] });
    b.box(0.036, 0.88, 0.036, C.hinokiDark, { at: [x as number, 0.47, 0.18] });
  });
  const labels: Array<[string, string, string]> = [
    [C.vermilion, C.gold, 'sun'], ['#2f5f94', '#ffffff', 'wave'], [C.ink, C.gold, 'peak'],
    ['#2f7663', '#f6e2a0', 'pine'], ['#d5506f', '#fff2f4', 'plum'], ['#6a4597', C.gold, 'sun'],
  ];
  const barrel = (x: number, y: number, [main, sub, mark]: [string, string, string]) => {
    const r = 0.127;
    const z = 0.02;
    b.add(new THREE.LatheGeometry([[0, 0], [r * 0.9, 0], [r, 0.035], [r * 1.03, 0.115], [r, 0.2], [r * 0.9, 0.235], [0, 0.235]].map(([p, q]) => new THREE.Vector2(p, q)), 26), '#f4ead2', { at: [x, y, z], smooth: true });
    // 菰の縄目
    [0.028, 0.208].forEach(h => b.add(new THREE.TorusGeometry(r * 0.99, 0.0095, 7, 28), C.straw, { at: [x, y + h, z], turn: [Math.PI / 2, 0, 0], smooth: true }));
    range(10).forEach(i => {
      const a = (i / 10) * TAU;
      b.limb([x + Math.cos(a) * r * 0.99, y + 0.21, z + Math.sin(a) * r * 0.99], [x + Math.cos(a + 0.62) * r * 0.62, y + 0.241, z + Math.sin(a + 0.62) * r * 0.62], 0.0052, 0.0052, C.straw);
    });
    b.cylinder(r * 0.66, r * 0.66, 0.012, C.hinokiLight, { at: [x, y + 0.24, z], snow: true }, 24);
    // 正面の印
    const disc = (dx: number, dy: number, size: number, color: string, lift: number, w = 1, h = 1) => {
      const geometry = new THREE.CircleGeometry(size, 22);
      const position = geometry.getAttribute('position');
      range(position.count).forEach(i => {
        const px = position.getX(i) * w + dx;
        position.setXYZ(i, px, position.getY(i) * h + dy, Math.sqrt(Math.max(0, (r * 1.03) ** 2 - px * px)) + lift);
      });
      b.add(geometry, color, { at: [x, y + 0.118, z] });
    };
    disc(0, 0, 0.074, main, 0.003);
    if (mark === 'sun') { disc(0, 0, 0.05, sub, 0.006); disc(0, 0, 0.034, main, 0.009); }
    if (mark === 'wave') [-0.026, 0.004, 0.034].forEach(dy => [-0.03, 0.012].forEach(dx => disc(dx + 0.008, dy, 0.019, sub, 0.006, 1.2, 0.42)));
    if (mark === 'peak') { disc(0, -0.016, 0.05, sub, 0.006, 1, 0.55); disc(0, 0.016, 0.026, '#ffffff', 0.009, 1, 0.7); }
    if (mark === 'pine') [[0, 0.026, 0.024], [-0.024, 0, 0.022], [0.024, 0, 0.022], [0, -0.026, 0.02]].forEach(([dx, dy, s]) => disc(dx as number, dy as number, s as number, sub, 0.006, 1.2, 0.7));
    if (mark === 'plum') { range(5).forEach(k => disc(Math.sin(k * TAU / 5) * 0.029, Math.cos(k * TAU / 5) * 0.029, 0.0195, sub, 0.006)); disc(0, 0, 0.011, C.gold, 0.01); }
    [-1, 1].forEach(s => b.box(0.013, 0.12, 0.004, C.ink, { at: [x + s * 0.092, y + 0.118, z + 0.0945], turn: [0, s * 0.8, 0] }));
  };
  [-0.27, 0, 0.27].forEach((x, i) => barrel(x, 0.05, labels[i] as [string, string, string]));
  b.box(0.86, 0.022, 0.34, C.hinokiDark, { at: [0, 0.308, 0.02] });
  [-0.27, 0, 0.27].forEach((x, i) => barrel(x, 0.319, labels[i + 3] as [string, string, string]));
  b.box(0.86, 0.022, 0.34, C.hinokiDark, { at: [0, 0.577, 0.02] });
  [-0.135, 0.135].forEach((x, i) => barrel(x, 0.588, labels[i * 2 + 1] as [string, string, string]));
  // 板葺きの庇
  b.roof(0.5, 1.0, 0.12, '#8d6a49', { at: [0, 0.905, 0.01], thickness: 0.032, bend: 1 });
  range(9).forEach(i => b.roof(0.506, 0.016, 0.12, '#765438', { at: [-0.46 + i * 0.115, 0.912, 0.01], thickness: 0.026, bend: 1, snow: false }));
  b.box(1.02, 0.03, 0.055, C.timber, { at: [0, 1.032, 0.01], snow: true });
};

/** 石の台に立つ、青銅の神馬 */
const drawHorse: Draw = b => {
  slab(b, 0.52, 0.1, 0.92, [0, 0.05, 0], C.stoneDark, C.stone);
  slab(b, 0.42, 0.16, 0.8, [0, 0.18, 0], C.stone);
  b.box(0.2, 0.075, 0.006, C.ink, { at: [0, 0.18, 0.402] });
  const y = 0.265;
  const [coat, light, dark] = [C.bronze, C.bronzeLight, C.bronzeDark];
  // 胴
  b.ball(0.135, coat, { at: [0, y + 0.4, 0.13], size: [0.92, 1.05, 1.05] }, 20);
  b.ball(0.13, coat, { at: [0, y + 0.395, -0.02], size: [0.9, 0.94, 1.5] }, 20);
  b.ball(0.138, coat, { at: [0, y + 0.405, -0.17], size: [0.92, 1.03, 1.05] }, 20);
  // 首と頭
  stroke(b, [[0, y + 0.43, 0.17], [0, y + 0.53, 0.235], [0, y + 0.63, 0.27], [0, y + 0.7, 0.275]], 0.103, coat, 0.064);
  stroke(b, [[0, y + 0.71, 0.285], [0, y + 0.66, 0.36], [0, y + 0.6, 0.415]], 0.062, coat, 0.041);
  b.ball(0.044, light, { at: [0, y + 0.592, 0.424], size: [0.95, 0.9, 0.9] }, 14);
  [-1, 1].forEach(x => {
    b.cylinder(0.002, 0.021, 0.075, coat, { at: [x * 0.034, y + 0.79, 0.265], turn: [-0.15, 0, -x * 0.16], size: [1, 1, 0.6] }, 10);
    b.ball(0.0125, C.ink, { at: [x * 0.053, y + 0.7, 0.325] }, 10);
    b.ball(0.0075, C.ink, { at: [x * 0.026, y + 0.602, 0.456] }, 8);
    // 前足は片方だけ上げる
    const isRaised = x > 0;
    stroke(b, isRaised
      ? [[x * 0.075, y + 0.36, 0.16], [x * 0.078, y + 0.265, 0.265], [x * 0.078, y + 0.155, 0.225]]
      : [[x * 0.075, y + 0.36, 0.15], [x * 0.076, y + 0.2, 0.17], [x * 0.076, y + 0.05, 0.155]], 0.052, coat, 0.026);
    b.cylinder(0.029, 0.037, 0.05, C.ink, { at: isRaised ? [x * 0.078, y + 0.118, 0.2] : [x * 0.076, y + 0.025, 0.158], turn: [isRaised ? 0.65 : 0, 0, 0] }, 14);
    stroke(b, [[x * 0.08, y + 0.35, -0.2], [x * 0.084, y + 0.215, -0.165], [x * 0.084, y + 0.14, -0.225], [x * 0.084, y + 0.05, -0.215]], 0.066, coat, 0.027);
    b.cylinder(0.029, 0.038, 0.05, C.ink, { at: [x * 0.084, y + 0.025, -0.21] }, 14);
  });
  // たてがみとしっぽ
  range(9).forEach(i => {
    const t = i / 8;
    b.ball(0.034, dark, { at: [0, y + 0.8 - t * 0.29, 0.25 - t * 0.11 - Math.sin(t * Math.PI) * 0.012], size: [0.62, 1.25, 0.95], turn: [0.55, 0, 0] }, 10);
    if (i < 7) b.ball(0.024, dark, { at: [0.047 + t * 0.022, y + 0.745 - t * 0.27, 0.235 - t * 0.075], size: [0.55, 1.9, 0.9], turn: [0.35, 0, 0.12] }, 8);
  });
  b.ball(0.024, dark, { at: [0, y + 0.775, 0.315], size: [0.8, 1.5, 0.6], turn: [-0.5, 0, 0] }, 10);
  stroke(b, [[0, y + 0.47, -0.295], [0, y + 0.46, -0.36], [0.01, y + 0.34, -0.39], [0.02, y + 0.2, -0.375], [0.02, y + 0.13, -0.395]], 0.036, dark, 0.016);
  // 鞍と、朱の飾り紐
  b.ball(0.131, C.vermilion, { at: [0, y + 0.41, -0.02], size: [0.975, 0.99, 0.68] }, 20);
  b.ball(0.131, C.gold, { at: [0, y + 0.405, -0.02], size: [0.96, 0.975, 0.76] }, 20);
  b.ball(0.09, C.ink, { at: [0, y + 0.525, -0.02], size: [0.72, 0.42, 0.85] }, 16);
  [0.052, -0.095].forEach(z => b.ball(0.05, C.gold, { at: [0, y + 0.545, z], size: [1.15, 0.72, 0.28] }, 14));
  b.add(new THREE.TorusGeometry(0.139, 0.0095, 7, 28), C.vermilion, { at: [0, y + 0.42, 0.205], turn: [0.5, 0, 0], size: [0.93, 1, 1], smooth: true });
  [-0.6, 0, 0.6].forEach(a => {
    const at: Vec3 = [Math.sin(a) * 0.132, y + 0.335 + (1 - Math.cos(a)) * 0.13, 0.262 - (1 - Math.cos(a)) * 0.13];
    b.ball(0.015, C.gold, { at }, 10);
    b.cylinder(0.008, 0.02, 0.055, C.vermilion, { at: [at[0], at[1] - 0.035, at[2]] }, 10);
  });
  [[0, 0.663, 0.352, 0.051], [0, 0.61, 0.404, 0.0425]].forEach(([x, h, z, r]) => b.add(new THREE.TorusGeometry(r as number, 0.006, 6, 20), C.vermilion, { at: [x as number, y + (h as number), z as number], turn: [-0.65, 0, 0], smooth: true }));
};

/** なでると良くなるという、伏せた牛 */
const drawOx: Draw = b => {
  slab(b, 0.74, 0.12, 0.9, [0, 0.06, 0], C.stoneDark, C.stone);
  slab(b, 0.64, 0.08, 0.8, [0, 0.16, 0], '#b3b3aa');
  const y = 0.2;
  // 長く撫でられて、黒く光る石
  const [coat, shine, dark] = ['#5b5f63', '#8d9398', '#3f4347'];
  b.ball(0.2, coat, { at: [0.02, y + 0.17, -0.12], size: [1.02, 0.86, 1.18] }, 24);
  b.ball(0.18, coat, { at: [0, y + 0.195, 0.06], size: [1, 0.92, 1] }, 22);
  b.ball(0.09, shine, { at: [0.0, y + 0.31, -0.08], size: [0.9, 0.33, 1.9] }, 16);
  // たたんだ足
  [-1, 1].forEach(x => {
    stroke(b, [[x * 0.13, y + 0.13, 0.12], [x * 0.2, y + 0.05, 0.2], [x * 0.14, y + 0.042, 0.3]], 0.05, coat, 0.038);
    b.ball(0.036, dark, { at: [x * 0.125, y + 0.032, 0.32], size: [1, 0.8, 1.1] }, 12);
    b.ball(0.095, coat, { at: [x * 0.17, y + 0.09, -0.18], size: [0.75, 0.9, 1.25] }, 16);
    stroke(b, [[x * 0.21, y + 0.045, -0.14], [x * 0.225, y + 0.038, 0.0]], 0.036, coat, 0.03);
    b.ball(0.032, dark, { at: [x * 0.225, y + 0.03, 0.025], size: [1, 0.8, 1.1] }, 12);
  });
  // 少し横を向いた頭
  const head = b.fresh();
  head.ball(0.118, coat, { at: [0, 0, 0], size: [1, 0.95, 1.12] }, 22);
  head.ball(0.079, shine, { at: [0, -0.042, 0.115], size: [1.08, 0.82, 0.86] }, 18);
  head.ball(0.05, shine, { at: [0, 0.075, 0.07], size: [1.1, 0.7, 1] }, 14);
  head.box(0.07, 0.006, 0.008, dark, { at: [0, -0.07, 0.178] });
  [-1, 1].forEach(x => {
    head.ball(0.0105, dark, { at: [x * 0.03, -0.027, 0.18] }, 8);
    head.ball(0.0155, dark, { at: [x * 0.082, 0.022, 0.092], size: [0.8, 1, 0.8] }, 10);
    stroke(head, [[x * 0.075, 0.09, -0.005], [x * 0.135, 0.115, 0.0], [x * 0.16, 0.165, 0.025]], 0.026, '#a7a9a4', 0.007);
    head.ball(0.045, coat, { at: [x * 0.148, 0.03, -0.03], size: [1.3, 0.55, 0.5], turn: [0, x * 0.3, -x * 0.15] }, 12);
  });
  b.graft(head, { at: [-0.02, y + 0.315, 0.235], turn: -0.32 });
  stroke(b, [[0.03, y + 0.26, -0.335], [0.12, y + 0.17, -0.36], [0.2, y + 0.09, -0.28]], 0.016, coat, 0.012);
  b.ball(0.026, dark, { at: [0.215, y + 0.075, -0.25], size: [0.8, 0.8, 1.4] }, 10);
  // 赤い前掛け
  b.add(new THREE.TorusGeometry(0.132, 0.016, 8, 30), C.vermilion, { at: [0, y + 0.235, 0.145], turn: [0.55, 0, 0], smooth: true });
  b.sheet((u, v) => {
    const a = (u - 0.5) * 1.75;
    return [Math.sin(a) * (0.145 + v * 0.02), y + 0.17 - v * 0.115 + Math.sin(a) ** 2 * 0.05, 0.09 + Math.cos(a) * (0.155 + v * 0.012)];
  }, 12, 4, ['#d63f26', '#de5138'], { snow: false });
  b.sheet((u, v) => {
    const a = (0.5 - u) * 1.75;
    return [Math.sin(a) * (0.142 + v * 0.02), y + 0.17 - v * 0.115 + Math.sin(a) ** 2 * 0.05, 0.087 + Math.cos(a) * (0.155 + v * 0.012)];
  }, 12, 4, ['#a92c1b', '#a92c1b'], { snow: false });
};

const DRAWS: Record<GroundsId, Draw> = {
  'steps-1': drawSteps,
  'stepping-1': drawStepping,
  'iwakura-1': drawIwakura,
  'well-1': drawWell,
  'fence-1': drawFence,
  'pillar-1': drawPillar,
  'gate-1': drawGate,
  'barrels-1': drawBarrels,
  'horse-1': drawHorse,
  'ox-1': drawOx,
};

export const drawGrounds = (b: ModelBuilder, id: GroundsId) => DRAWS[id](b);
export const isGroundsId = (id: string): id is GroundsId => id in DRAWS;
