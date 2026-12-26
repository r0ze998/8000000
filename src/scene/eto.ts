// 十二支。神使と同じ姿があるものは借り、ねずみ、とら、たつ、ひつじはここで描く。高さはおよそ 1、正面は手前

import * as THREE from 'three';
import { ModelBuilder } from './modelBuilder';
import { drawAnimal } from './shrineFeatures';

type Vec3 = [number, number, number];
type Draw = (b: ModelBuilder) => void;

const INK = '#2e2a30';
const WHITE = '#fdfaf3';
const GOLD = '#efc14e';
const RED = '#d8432f';
const TAU = Math.PI * 2;
const range = (count: number) => Array.from({ length: count }, (_, i) => i);

/** 点をなめらかに結ぶ、先の細い体 */
const taper = (b: ModelBuilder, points: Vec3[], radius: (t: number) => number, color: string, count = 40) => {
  const curve = new THREE.CatmullRomCurve3(points.map(point => new THREE.Vector3(...point)));
  range(count).forEach(i => {
    const t = i / (count - 1);
    const { x, y, z } = curve.getPoint(t);
    b.ball(radius(t), color, { at: [x, y, z] }, 10);
  });
  return curve;
};

const eyes = (b: ModelBuilder, x: number, y: number, z: number, size = 0.02) =>
  [-1, 1].forEach(s => {
    b.ball(size, INK, { at: [s * x, y, z] }, 8);
    b.ball(size * 0.36, '#ffffff', { at: [s * x + size * 0.35, y + size * 0.4, z + size * 0.75] }, 5);
  });

const rat: Draw = b => {
  const fur = '#f4f1ea';
  const pink = '#f0b3ae';
  b.ball(0.25, fur, { at: [0, 0.24, -0.04], size: [0.95, 0.95, 1.12] }, 16);
  b.ball(0.18, fur, { at: [0, 0.5, 0.12], size: [1, 0.95, 1.1] }, 16);
  b.ball(0.1, fur, { at: [0, 0.46, 0.28], size: [0.9, 0.8, 1.2] }, 12);
  b.ball(0.026, '#e2857f', { at: [0, 0.475, 0.4] }, 8);
  eyes(b, 0.085, 0.545, 0.275, 0.024);
  [-1, 1].forEach(s => {
    b.ball(0.12, fur, { at: [s * 0.15, 0.68, 0.06], size: [1, 1, 0.35] }, 14);
    b.ball(0.085, pink, { at: [s * 0.15, 0.68, 0.09], size: [1, 1, 0.3] }, 12);
    b.ball(0.05, pink, { at: [s * 0.075, 0.29, 0.22] }, 8);
    b.ball(0.065, pink, { at: [s * 0.12, 0.035, 0.17], size: [0.8, 0.5, 1.5] }, 8);
    range(2).forEach(k => b.limb([s * 0.06, 0.45, 0.36], [s * 0.25, 0.48 - k * 0.07, 0.36], 0.005, 0.003, '#a79f97'));
  });
  taper(b, [[0, 0.08, -0.28], [0.2, 0.05, -0.38], [0.4, 0.1, -0.24], [0.42, 0.26, -0.1]], t => 0.026 - t * 0.014, pink, 26);
  // 抱えた米俵
  b.cylinder(0.075, 0.075, 0.2, '#dcbf7c', { at: [0, 0.26, 0.29], turn: [0, 0, Math.PI / 2] }, 14);
  [-0.055, 0.055].forEach(x => b.add(new THREE.TorusGeometry(0.077, 0.009, 5, 16), '#b08d4b', { at: [x, 0.26, 0.29], turn: [0, Math.PI / 2, 0] }));
};

const tiger: Draw = b => {
  const fur = '#f0b03f';
  b.ball(0.26, fur, { at: [0, 0.26, -0.08], size: [1, 1, 1.05] }, 16);
  b.ball(0.2, fur, { at: [0, 0.4, 0.04], size: [1, 1.15, 0.9] }, 16);
  b.ball(0.14, WHITE, { at: [0, 0.34, 0.14], size: [0.95, 1.3, 0.6] }, 14);
  b.ball(0.23, fur, { at: [0, 0.7, 0.08], size: [1.1, 0.95, 0.95] }, 18);
  [-1, 1].forEach(s => {
    b.ball(0.08, WHITE, { at: [s * 0.065, 0.635, 0.265], size: [1, 0.8, 0.7] }, 12);
    b.ball(0.065, fur, { at: [s * 0.18, 0.89, 0.04], size: [1, 1, 0.6] }, 12);
    b.ball(0.035, '#7a4a2a', { at: [s * 0.18, 0.89, 0.08], size: [1, 1, 0.5] }, 8);
    b.limb([s * 0.13, 0.34, 0.12], [s * 0.12, 0.05, 0.22], 0.075, 0.062, fur);
    b.ball(0.075, WHITE, { at: [s * 0.12, 0.05, 0.25], size: [1, 0.7, 1.2] }, 10);
    b.ball(0.13, fur, { at: [s * 0.23, 0.12, 0.02], size: [0.75, 0.9, 1.4] }, 12);
    // 縞
    [[0.2, 0.72, 0.18, 0.5], [0.215, 0.66, 0.15, 0.2]].forEach(([x, y, z, turn]) => b.box(0.09, 0.022, 0.05, INK, { at: [s * (x as number), y as number, z as number], turn: [0, s * 0.9, s * (turn as number)] }));
    [0.24, 0.34, 0.44].forEach((y, k) => b.box(0.05, 0.026, 0.13, INK, { at: [s * (0.235 - k * 0.012), y, -0.08 + k * 0.02], turn: [0.2, 0, s * 0.2] }));
    b.box(0.07, 0.02, 0.03, INK, { at: [s * 0.13, 0.2, 0.225], turn: [0, 0, s * 0.1] });
  });
  // 額の「王」
  [0.79, 0.83, 0.87].forEach((y, k) => b.box(0.11 - k * 0.018, 0.016, 0.03, INK, { at: [0, y, 0.275 - k * 0.026], turn: [-0.5, 0, 0] }));
  b.ball(0.032, '#d4705f', { at: [0, 0.68, 0.32], size: [1.2, 0.8, 0.8] }, 9);
  eyes(b, 0.095, 0.735, 0.275, 0.027);
  const tail = taper(b, [[0.14, 0.12, -0.3], [0.36, 0.14, -0.34], [0.42, 0.4, -0.3], [0.32, 0.6, -0.26]], () => 0.042, fur, 22);
  [0.3, 0.55, 0.8, 1].forEach(t => { const { x, y, z } = tail.getPoint(t); b.ball(0.046, INK, { at: [x, y, z], size: [1, 0.6, 1] }, 9); });
};

const dragon: Draw = b => {
  const scale = '#3f9f86';
  const belly = '#f0dfa0';
  // 雲の上で、ひと巻きして顔を上げる
  range(7).forEach(i => { const a = (i / 7) * TAU; b.ball(0.15 + (i % 2) * 0.03, '#f3f6fb', { at: [Math.cos(a) * 0.32, 0.08, Math.sin(a) * 0.26 - 0.04], size: [1.2, 0.6, 1], ground: true }, 11); });
  const body = taper(
    b,
    [[-0.46, 0.5, -0.24], [-0.42, 0.26, -0.12], [-0.12, 0.2, 0.2], [0.3, 0.24, 0.12], [0.34, 0.36, -0.2], [0, 0.42, -0.26], [-0.16, 0.56, -0.08], [-0.04, 0.76, 0.08]],
    t => 0.035 + Math.min(1, t * 2.4) * 0.075,
    scale,
    74
  );
  range(17).forEach(i => {
    const point = body.getPoint(0.1 + i * 0.05);
    b.add(new THREE.ConeGeometry(0.03, 0.1, 5), '#f0b03f', { at: [point.x, point.y + 0.13, point.z - 0.02] });
  });
  range(4).forEach(i => b.ball(0.075, belly, { at: [-0.12 + i * 0.028, 0.53 + i * 0.062, 0.02 + i * 0.03], size: [1.1, 0.55, 0.8] }, 9));
  range(3).forEach(i => b.add(new THREE.ConeGeometry(0.035, 0.15, 6), '#f0b03f', { at: [-0.46 + (i - 1) * 0.05, 0.57, -0.25], turn: [0, 0, (1 - i) * 0.5] }));
  b.ball(0.15, scale, { at: [0, 0.84, 0.14], size: [1.05, 0.92, 1.1] }, 16);
  b.ball(0.1, scale, { at: [0, 0.8, 0.3], size: [1, 0.72, 1.2] }, 12);
  b.ball(0.075, belly, { at: [0, 0.755, 0.29], size: [1, 0.6, 1.2] }, 10);
  eyes(b, 0.09, 0.88, 0.265, 0.026);
  [-1, 1].forEach(s => {
    b.ball(0.024, '#2f7f6b', { at: [s * 0.05, 0.835, 0.41] }, 7);
    b.limb([s * 0.07, 0.95, 0.1], [s * 0.17, 1.12, 0.02], 0.022, 0.012, '#e8c99a');
    b.limb([s * 0.125, 1.04, 0.06], [s * 0.23, 1.08, 0.06], 0.014, 0.007, '#e8c99a');
    range(3).forEach(k => b.add(new THREE.ConeGeometry(0.035, 0.17, 6), '#f0b03f', { at: [s * (0.17 - k * 0.01), 0.87 - k * 0.075, 0.04], turn: [-0.4, 0, s * -(1.5 + k * 0.3)] }));
    taper(b, [[s * 0.07, 0.8, 0.38], [s * 0.2, 0.78, 0.42], [s * 0.28, 0.88, 0.36]], t => 0.011 - t * 0.006, GOLD, 14);
  });
  // 持っている玉
  b.ball(0.075, '#ffe9a8', { at: [0.23, 0.42, 0.3], glow: true }, 14);
  b.limb([0.16, 0.3, 0.16], [0.2, 0.37, 0.26], 0.035, 0.026, scale);
};

const sheep: Draw = b => {
  const face = '#5a4a44';
  [-1, 1].forEach(x => [-1, 1].forEach(z => b.limb([x * 0.13, 0.28, z * 0.15], [x * 0.14, 0, z * 0.16], 0.045, 0.038, face)));
  b.ball(0.26, WHITE, { at: [0, 0.4, -0.02], size: [1, 0.92, 1.2] }, 14);
  // もこもこの毛
  range(46).forEach(i => {
    const y = 1 - ((i + 0.5) / 46) * 1.75;
    const ring = Math.sqrt(1 - y * y);
    const a = i * 2.39996;
    b.ball(0.085, i % 3 ? WHITE : '#efe8da', { at: [Math.cos(a) * ring * 0.27, 0.41 + y * 0.24, -0.02 + Math.sin(a) * ring * 0.32] }, 9);
  });
  b.ball(0.125, face, { at: [0, 0.62, 0.34], size: [0.88, 1.12, 1.05] }, 14);
  range(7).forEach(i => { const a = (i / 7) * TAU; b.ball(0.065, WHITE, { at: [Math.cos(a) * 0.08, 0.76 + Math.sin(a) * 0.035, 0.31 + Math.sin(a) * 0.05] }, 9); });
  [-1, 1].forEach(s => {
    b.ball(0.05, face, { at: [s * 0.17, 0.64, 0.29], size: [1.5, 0.6, 0.7], turn: [0, 0, s * -0.35] }, 9);
    taper(b, [[s * 0.1, 0.74, 0.26], [s * 0.22, 0.8, 0.2], [s * 0.29, 0.68, 0.24], [s * 0.23, 0.58, 0.33]], t => 0.042 - t * 0.026, '#d9b98a', 18);
    b.ball(0.028, '#fff6da', { at: [s * 0.062, 0.65, 0.45], size: [1, 1, 0.6] }, 9);
    b.ball(0.015, INK, { at: [s * 0.062, 0.648, 0.47] }, 7);
  });
  b.ball(0.022, '#3b2f2c', { at: [0, 0.57, 0.475], size: [1.4, 0.7, 0.7] }, 8);
  b.ball(0.045, GOLD, { at: [0, 0.44, 0.4] }, 10);
  b.add(new THREE.TorusGeometry(0.13, 0.018, 6, 20), RED, { at: [0, 0.49, 0.32], turn: [1.1, 0, 0] });
};

/** 子から亥まで */
const ETO: Draw[] = [
  rat, drawAnimal('ox'), tiger, drawAnimal('rabbit'), dragon, drawAnimal('snake'),
  drawAnimal('horse'), sheep, drawAnimal('monkey'), drawAnimal('cock'), drawAnimal('dog'), drawAnimal('boar')
];

export type EtoId = `eto-${number}`;
export const isEtoId = (id: string): id is EtoId => id.startsWith('eto-');

export const buildEto = (id: EtoId): ModelBuilder => {
  const builder = new ModelBuilder(false);
  (ETO[Number(id.slice('eto-'.length))] as Draw)(builder);
  return builder;
};
