import * as THREE from 'three';
import { GuestId } from '../types';
import { Chunk, ModelBuilder } from './modelBuilder';
import { ActId, chooseAct, getActSeconds, getHabit, GuestPose, POSE_KEYS, poseAt, STILL_POSE } from './guestActs';
import { drawAnimal } from './shrineFeatures';

type Vec3 = [number, number, number];
type Draw = (b: ModelBuilder) => void;

/** 居場所と動き方。hover は宙を舞い、perch は枝、swim は水面 */
export type GuestMotion = 'hop' | 'rest' | 'hover' | 'perch' | 'swim';

interface GuestModel {
  draw: Draw;
  /** 境内に置くときの大きさ */
  scale: number;
  motion: GuestMotion;
  /** 部品のマスから見た、決まった止まり場所 */
  seat?: Vec3;
}

const INK = '#2e2a30';
const WHITE = '#fdfaf3';

const eyes = (b: ModelBuilder, x: number, y: number, z: number, r: number) =>
  [-1, 1].forEach(s => {
    b.ball(r, INK, { at: [s * x, y, z] }, 7);
    b.ball(r * 0.36, WHITE, { at: [s * x - r * 0.25, y + r * 0.4, z + r * 0.75] }, 5);
  });

interface BirdLook {
  body: string;
  belly: string;
  cap: string;
  wing: string;
  beak: string;
  /** 目のまわり */
  ring?: string;
}

/** 丸くふくらんだ小鳥。候のしるしにも使う */
export const smallBird = (b: ModelBuilder, o: BirdLook) => {
  b.ball(0.28, o.belly, { at: [0, 0.34, 0.02], size: [1, 0.96, 1.08] });
  b.ball(0.275, o.body, { at: [0, 0.38, -0.05], size: [1.02, 0.94, 1.08] });
  b.ball(0.2, o.cap, { at: [0, 0.6, 0.12], size: [1.04, 0.92, 1] });
  b.ball(0.15, o.belly, { at: [0, 0.53, 0.19], size: [1.12, 0.8, 1] });
  b.add(new THREE.ConeGeometry(0.045, 0.12, 7), o.beak, { at: [0, 0.58, 0.35], turn: [Math.PI / 2, 0, 0], smooth: true });
  if (o.ring) [-1, 1].forEach(s => b.ball(0.056, o.ring as string, { at: [s * 0.125, 0.625, 0.245] }, 8));
  eyes(b, 0.135, 0.625, 0.272, 0.034);
  [-1, 1].forEach(s => {
    b.ball(0.17, o.wing, { at: [s * 0.24, 0.38, -0.08], size: [0.38, 0.82, 1.35], turn: [0.25, 0, 0] }, 10);
    b.limb([s * 0.08, 0.12, 0.04], [s * 0.09, 0, 0.06], 0.018, 0.016, '#b98a5a');
    b.box(0.06, 0.02, 0.11, '#b98a5a', { at: [s * 0.09, 0.012, 0.09] });
  });
  b.box(0.14, 0.03, 0.26, o.wing, { at: [0, 0.4, -0.4], turn: [0.35, 0, 0] });
};

export const sparrow: Draw = b => {
  smallBird(b, { body: '#a87447', belly: '#f3e8d5', cap: '#8f5030', wing: '#7c5233', beak: '#4b4038' });
  // ほおの黒い点とのど
  [-1, 1].forEach(s => b.ball(0.045, INK, { at: [s * 0.17, 0.535, 0.24], size: [0.6, 1, 1] }, 7));
  b.ball(0.05, INK, { at: [0, 0.49, 0.32], size: [1.1, 0.8, 0.6] }, 7);
  [-1, 1].forEach(s => [0.02, -0.12].forEach(z => b.box(0.02, 0.03, 0.09, '#d9b98c', { at: [s * 0.305, 0.42, z], turn: [0.25, 0, 0] })));
};

const mejiro: Draw = b =>
  smallBird(b, { body: '#9fb548', belly: '#f2f0d0', cap: '#a9c04e', wing: '#7f9a3b', beak: '#4b4038', ring: '#ffffff' });

const wingShape = (points: Array<[number, number]>) => {
  const shape = new THREE.Shape();
  points.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
  return new THREE.ExtrudeGeometry(shape, { depth: 0.012, bevelEnabled: false });
};

const butterfly: Draw = b => {
  b.limb([0, 0, -0.2], [0, 0.02, 0.18], 0.03, 0.026, INK);
  b.ball(0.045, INK, { at: [0, 0.03, 0.2] }, 7);
  [-1, 1].forEach(s => {
    b.limb([s * 0.015, 0.05, 0.22], [s * 0.09, 0.14, 0.36], 0.007, 0.006, INK);
    const wing = (points: Array<[number, number]>, color: string, lift: number) => {
      const geometry = wingShape(points.map(([x, y]) => [x * s, y]));
      b.add(geometry, color, { at: [0, lift, 0], turn: [Math.PI / 2, 0, s * -0.0] });
    };
    wing([[0.02, 0.02], [0.2, 0.3], [0.46, 0.36], [0.44, 0.12], [0.22, -0.02]], INK, 0.03);
    wing([[0.06, 0.05], [0.21, 0.25], [0.4, 0.3], [0.38, 0.14], [0.22, 0.02]], '#f6df7c', 0.042);
    wing([[0.02, 0], [0.26, -0.04], [0.32, -0.22], [0.2, -0.3], [0.17, -0.44], [0.12, -0.28]], INK, 0.026);
    wing([[0.05, -0.03], [0.23, -0.07], [0.26, -0.2], [0.14, -0.25]], '#f6df7c', 0.038);
    b.ball(0.03, '#e2562b', { at: [s * 0.18, 0.05, -0.24], size: [1, 0.3, 1] }, 7);
    b.ball(0.024, '#5a8fd0', { at: [s * 0.25, 0.05, -0.2], size: [1, 0.3, 1] }, 7);
  });
};

export const fireflies: Draw = b => {
  const spots: Vec3[] = [[0, 0, 0], [0.42, 0.24, 0.2], [-0.4, 0.34, -0.12], [0.18, 0.52, -0.34], [-0.24, 0.12, 0.38], [-0.06, 0.66, 0.14]];
  spots.forEach(([x, y, z], i) => {
    b.ball(0.034, INK, { at: [x, y + 0.02, z + 0.03], size: [0.8, 0.8, 1.4] }, 6);
    b.ball(0.05, '#e4ff8a', { at: [x, y, z - 0.03], glow: true }, 8);
    if (i % 2 === 0) b.light(x, y, z - 0.03);
  });
};

export const dragonfly: Draw = b => {
  const red = '#d6402a';
  b.limb([0, 0, 0.04], [0, 0.02, -0.5], 0.034, 0.02, red);
  b.ball(0.065, '#b5331f', { at: [0, 0.01, 0.06], size: [0.9, 0.9, 1.3] }, 9);
  b.ball(0.055, red, { at: [0, 0.02, 0.18] }, 9);
  [-1, 1].forEach(s => {
    b.ball(0.036, '#7d2013', { at: [s * 0.036, 0.035, 0.2] }, 8);
    [[0.08, 0.16], [-0.02, -0.14]].forEach(([z, sweep]) => {
      const wing = b.fresh();
      wing.ball(0.24, '#e9f3f4', { at: [s * 0.25, 0, 0], size: [1, 0.03, 0.22] }, 12);
      wing.box(0.05, 0.014, 0.03, '#7d2013', { at: [s * 0.42, 0.006, 0.03] });
      b.graft(wing, { at: [0, 0.055, z as number], turn: s * -(sweep as number) });
    });
  });
};

/** 座った、四つ足の小さな獣 */
interface SitLook {
  fur: string;
  belly: string;
  ear: [number, number];
  earInner?: string;
  muzzle: string;
}

const sitting = (b: ModelBuilder, o: SitLook) => {
  b.ball(0.24, o.fur, { at: [0, 0.23, -0.08], size: [1, 0.98, 1.12] });
  b.ball(0.18, o.fur, { at: [0, 0.38, 0.03], size: [0.96, 1.25, 0.92] });
  b.ball(0.13, o.belly, { at: [0, 0.34, 0.11], size: [0.86, 1.25, 0.7] });
  b.ball(0.205, o.fur, { at: [0, 0.68, 0.09], size: [1.08, 0.92, 0.96] });
  b.ball(0.09, o.muzzle, { at: [0, 0.625, 0.245], size: [1.15, 0.72, 0.8] }, 10);
  b.ball(0.026, INK, { at: [0, 0.655, 0.315], size: [1.2, 0.8, 0.8] }, 7);
  eyes(b, 0.095, 0.71, 0.262, 0.032);
  [-1, 1].forEach(s => {
    b.add(new THREE.ConeGeometry(o.ear[0], o.ear[1], 5), o.fur, { at: [s * 0.135, 0.85 + o.ear[1] * 0.25, 0.06], turn: [0, 0, s * -0.24] });
    if (o.earInner) b.add(new THREE.ConeGeometry(o.ear[0] * 0.55, o.ear[1] * 0.65, 5), o.earInner, { at: [s * 0.135, 0.84 + o.ear[1] * 0.22, 0.095], turn: [0, 0, s * -0.24] });
    b.limb([s * 0.09, 0.38, 0.13], [s * 0.095, 0.03, 0.2], 0.06, 0.05, o.fur);
    b.ball(0.058, o.belly, { at: [s * 0.095, 0.035, 0.225], size: [0.95, 0.6, 1.25] }, 8);
    b.ball(0.11, o.fur, { at: [s * 0.18, 0.12, -0.03], size: [0.75, 1, 1.35] }, 9);
  });
};

const tailCurve = (b: ModelBuilder, points: Array<[Vec3, number, string]>) =>
  points.forEach(([at, r, color]) => b.ball(r, color, { at }, 10));

const cat: Draw = b => {
  // 三毛
  sitting(b, { fur: '#fbf6ec', belly: '#fffdf8', ear: [0.075, 0.15], earInner: '#f0a8a0', muzzle: '#fffdf8' });
  b.ball(0.12, '#e2954a', { at: [0.1, 0.8, 0.07], size: [1, 0.62, 1.05] }, 10);
  b.ball(0.1, '#4a4142', { at: [-0.12, 0.8, 0.05], size: [1, 0.65, 1] }, 10);
  b.ball(0.15, '#e2954a', { at: [-0.13, 0.3, -0.14], size: [0.8, 0.95, 1.1] }, 10);
  b.ball(0.13, '#4a4142', { at: [0.14, 0.3, -0.18], size: [0.8, 0.9, 1] }, 10);
  tailCurve(b, [[[0.12, 0.07, -0.32], 0.055, '#fbf6ec'], [[0.22, 0.06, -0.26], 0.055, '#fbf6ec'], [[0.29, 0.06, -0.16], 0.053, '#e2954a'], [[0.31, 0.06, -0.05], 0.05, '#e2954a'], [[0.29, 0.06, 0.06], 0.046, '#4a4142']]);
  b.cylinder(0.125, 0.135, 0.03, '#d63f26', { at: [0, 0.525, 0.06], turn: [0.12, 0, 0] }, 14);
  b.ball(0.034, '#efbd4a', { at: [0, 0.495, 0.195] }, 9);
};

const tanuki: Draw = b => {
  sitting(b, { fur: '#8d6f52', belly: '#ecdcc0', ear: [0.075, 0.1], earInner: '#4a3a30', muzzle: '#ecdcc0' });
  b.ball(0.17, '#ecdcc0', { at: [0, 0.29, 0.1], size: [1.05, 1.05, 0.75] }, 12);
  [-1, 1].forEach(s => b.ball(0.07, '#4a3a30', { at: [s * 0.1, 0.695, 0.225], size: [1.2, 0.85, 0.6], turn: [0, 0, s * -0.5] }, 9));
  eyes(b, 0.098, 0.705, 0.27, 0.028);
  tailCurve(b, [[[0, 0.13, -0.36], 0.1, '#8d6f52'], [[0, 0.17, -0.46], 0.115, '#6d543e'], [[0, 0.22, -0.55], 0.1, '#8d6f52'], [[0, 0.27, -0.62], 0.07, '#4a3a30']]);
  // 頭にのせた葉
  b.ball(0.09, '#6fa353', { at: [0.02, 0.88, 0.1], size: [1.1, 0.16, 0.8], turn: [0.1, 0.4, 0] }, 8);
};

const fox: Draw = b => {
  sitting(b, { fur: '#fffdf8', belly: '#f3eadb', ear: [0.075, 0.21], earInner: '#e07a62', muzzle: '#fffdf8' });
  b.add(new THREE.ConeGeometry(0.075, 0.19, 10), '#fffdf8', { at: [0, 0.625, 0.32], turn: [Math.PI / 2 + 0.1, 0, 0], smooth: true });
  b.ball(0.024, INK, { at: [0, 0.615, 0.42] }, 7);
  [-1, 1].forEach(s => b.box(0.06, 0.014, 0.014, '#c8372a', { at: [s * 0.105, 0.755, 0.268], turn: [0, s * 0.4, s * 0.4] }));
  b.ball(0.018, '#c8372a', { at: [0, 0.8, 0.26] }, 7);
  tailCurve(b, [[[0, 0.14, -0.34], 0.085, '#fffdf8'], [[0.02, 0.26, -0.45], 0.12, '#fffdf8'], [[0.04, 0.42, -0.5], 0.135, '#fffdf8'], [[0.05, 0.58, -0.48], 0.115, '#f3eadb'], [[0.05, 0.71, -0.43], 0.075, '#e9b98f']]);
};

const squirrel: Draw = b => {
  const fur = '#b4713d';
  sitting(b, { fur, belly: '#fbf1df', ear: [0.045, 0.17], muzzle: '#fbf1df' });
  tailCurve(b, [[[0, 0.14, -0.32], 0.09, fur], [[0, 0.3, -0.42], 0.13, fur], [[0, 0.5, -0.45], 0.155, '#c78550'], [[0, 0.7, -0.4], 0.145, fur], [[0, 0.85, -0.29], 0.1, '#c78550']]);
  // 抱えた松ぼっくり
  [-1, 1].forEach(s => b.limb([s * 0.14, 0.46, 0.12], [s * 0.05, 0.4, 0.29], 0.04, 0.032, fur));
  b.ball(0.075, '#7a5236', { at: [0, 0.4, 0.31], size: [0.9, 1.25, 0.9] }, 6);
};

const owl: Draw = b => {
  const c = '#8a6a4d';
  b.ball(0.27, c, { at: [0, 0.34, 0], size: [1, 1.22, 0.95] });
  b.ball(0.2, '#eadcc2', { at: [0, 0.28, 0.1], size: [0.95, 1.2, 0.85] });
  [[-0.08, 0.36], [0.08, 0.36], [0, 0.28], [-0.09, 0.2], [0.09, 0.2]].forEach(([x, y]) => b.ball(0.022, '#a08463', { at: [x as number, y as number, 0.268], size: [1, 1.6, 0.5] }, 6));
  b.ball(0.25, c, { at: [0, 0.68, 0.01], size: [1.06, 0.86, 0.95] });
  [-1, 1].forEach(s => {
    b.ball(0.12, '#f5ecd9', { at: [s * 0.1, 0.68, 0.165], size: [1, 1, 0.55] }, 12);
    b.ball(0.062, '#efbd4a', { at: [s * 0.095, 0.69, 0.215], size: [1, 1, 0.6] }, 10);
    b.ball(0.036, INK, { at: [s * 0.092, 0.69, 0.242] }, 8);
    b.add(new THREE.ConeGeometry(0.06, 0.14, 5), '#6f523a', { at: [s * 0.17, 0.89, 0.02], turn: [0, 0, s * -0.45] });
    b.ball(0.19, '#6f523a', { at: [s * 0.24, 0.36, -0.03], size: [0.42, 1.25, 0.95] }, 10);
    b.box(0.09, 0.03, 0.08, '#d9a441', { at: [s * 0.09, 0.02, 0.15] });
  });
  b.add(new THREE.ConeGeometry(0.036, 0.09, 6), '#d9a441', { at: [0, 0.63, 0.25], turn: [Math.PI * 0.8, 0, 0] });
};

const duck: Draw = b => {
  b.ball(0.27, '#d8d5cc', { at: [0, 0.16, -0.03], size: [0.86, 0.72, 1.4] });
  b.ball(0.18, '#7a4a30', { at: [0, 0.22, 0.22], size: [0.95, 0.95, 0.9] });
  b.cylinder(0.1, 0.11, 0.035, WHITE, { at: [0, 0.37, 0.24] }, 12);
  b.ball(0.13, '#1f6b4a', { at: [0, 0.48, 0.26] });
  b.box(0.1, 0.03, 0.17, '#efb73e', { at: [0, 0.455, 0.42] });
  eyes(b, 0.082, 0.51, 0.34, 0.021);
  [-1, 1].forEach(s => {
    b.ball(0.19, '#9b948a', { at: [s * 0.18, 0.21, -0.07], size: [0.35, 0.72, 1.4] }, 10);
    b.box(0.02, 0.05, 0.12, '#3f62a8', { at: [s * 0.25, 0.2, -0.12] });
  });
  b.ball(0.09, INK, { at: [0, 0.2, -0.4], size: [0.8, 0.7, 1.2] }, 8);
};

/** じょうびたきの雄。銀の頭に黒い顔、橙の腹、翼に白い斑 */
const redstart: Draw = b => {
  smallBird(b, { body: '#4a4446', belly: '#e8853c', cap: '#cfd2d4', wing: '#3b3638', beak: INK });
  b.ball(0.15, INK, { at: [0, 0.545, 0.2], size: [1.18, 0.86, 1] });
  eyes(b, 0.135, 0.62, 0.285, 0.03);
  [-1, 1].forEach(s => b.box(0.02, 0.07, 0.11, WHITE, { at: [s * 0.306, 0.4, -0.05], turn: [0.25, 0, 0] }));
  b.box(0.15, 0.035, 0.27, '#d9702b', { at: [0, 0.4, -0.42], turn: [0.35, 0, 0] });
};

/** 飛膜を広げ、木に取りついたところのむささび。膜の形が見えるよう、体を起こす */
const musasabi: Draw = b => {
  const fur = '#8b5e3c';
  const cream = '#f6e8d0';
  b.ball(0.36, '#9c6b45', { at: [0, 0.36, -0.03], size: [1.05, 0.92, 0.16] }, 20);
  b.ball(0.33, cream, { at: [0, 0.36, 0.005], size: [1.03, 0.9, 0.14] }, 20);
  b.ball(0.17, cream, { at: [0, 0.36, 0.02], size: [0.95, 1.5, 0.6] });
  [-1, 1].forEach(s => {
    b.limb([s * 0.12, 0.52, 0.02], [s * 0.35, 0.62, 0.03], 0.05, 0.036, fur);
    b.limb([s * 0.11, 0.2, 0.02], [s * 0.33, 0.1, 0.03], 0.055, 0.04, fur);
    [0.63, 0.09].forEach(y => b.ball(0.042, '#f0b9a0', { at: [s * 0.365, y, 0.045] }, 8));
    b.ball(0.06, fur, { at: [s * 0.13, 0.88, 0.06], size: [0.9, 1, 0.55] }, 9);
    b.ball(0.034, '#e8b49c', { at: [s * 0.132, 0.88, 0.088], size: [0.9, 1, 0.5] }, 8);
  });
  b.ball(0.19, fur, { at: [0, 0.74, 0.08], size: [1.1, 0.92, 0.9] });
  [-1, 1].forEach(s => b.ball(0.075, WHITE, { at: [s * 0.135, 0.695, 0.165], size: [0.75, 1.25, 0.7], turn: [0, 0, s * 0.35] }, 10));
  b.ball(0.078, '#ecd3b0', { at: [0, 0.695, 0.215], size: [1.15, 0.75, 0.7] }, 10);
  b.ball(0.022, INK, { at: [0, 0.725, 0.268], size: [1.2, 0.8, 0.8] }, 7);
  eyes(b, 0.085, 0.77, 0.222, 0.04);
  tailCurve(b, [[[0.02, 0.05, -0.05], 0.07, fur], [[0.05, -0.05, -0.04], 0.085, '#7a5033'], [[0.1, -0.15, -0.02], 0.09, fur], [[0.17, -0.23, 0], 0.08, '#7a5033'], [[0.25, -0.28, 0.02], 0.058, '#5c3b26']]);
};

const MODELS: Record<GuestId, GuestModel> = {
  'guest-sparrow': { draw: sparrow, scale: 0.51, motion: 'hop' },
  'guest-cat': { draw: cat, scale: 0.69, motion: 'rest' },
  'guest-tanuki': { draw: tanuki, scale: 0.69, motion: 'rest' },
  'guest-owl': { draw: owl, scale: 0.6, motion: 'perch' },
  'guest-mejiro': { draw: mejiro, scale: 0.45, motion: 'perch' },
  'guest-butterfly': { draw: butterfly, scale: 0.54, motion: 'hover' },
  'guest-frog': { draw: drawAnimal('frog'), scale: 0.6, motion: 'hop' },
  'guest-firefly': { draw: fireflies, scale: 1.2, motion: 'hover' },
  'guest-dragonfly': { draw: dragonfly, scale: 0.69, motion: 'hover' },
  'guest-squirrel': { draw: squirrel, scale: 0.54, motion: 'hop' },
  'guest-duck': { draw: duck, scale: 0.62, motion: 'swim' },
  'guest-turtle': { draw: drawAnimal('turtle'), scale: 0.63, motion: 'rest' },
  'guest-crane': { draw: drawAnimal('crane'), scale: 0.99, motion: 'rest' },
  'guest-fox': { draw: fox, scale: 0.72, motion: 'rest' },
  'guest-redstart': { draw: redstart, scale: 0.5, motion: 'perch', seat: [0, 1.2, 0] },
  'guest-musasabi': { draw: musasabi, scale: 0.72, motion: 'perch', seat: [0.2, 0.62, 0.42] },
  'guest-deer': { draw: drawAnimal('deer'), scale: 0.93, motion: 'rest' },
  'guest-crow': { draw: drawAnimal('crow'), scale: 0.69, motion: 'hop' },
  'guest-rabbit': { draw: drawAnimal('rabbit'), scale: 0.66, motion: 'hop' },
  'guest-monkey': { draw: drawAnimal('monkey'), scale: 0.75, motion: 'rest' },
  'guest-cock': { draw: drawAnimal('cock'), scale: 0.69, motion: 'hop' },
  'guest-dove': { draw: drawAnimal('dove'), scale: 0.87, motion: 'hop' },
  'guest-boar': { draw: drawAnimal('boar'), scale: 0.9, motion: 'rest' },
  'guest-snake': { draw: drawAnimal('snake'), scale: 0.75, motion: 'rest' },
  'guest-horse': { draw: drawAnimal('horse'), scale: 1.08, motion: 'rest' }
};

export const buildGuest = (id: GuestId): ModelBuilder => {
  const builder = new ModelBuilder(false);
  MODELS[id].draw(builder);
  return builder;
};

/** 体から分けて動かす部分。どこで分かれ、どの形が入るか */
interface Joint {
  at: Vec3;
  has: (x: number, y: number, z: number) => boolean;
}

interface Joints {
  head?: Joint;
  tail?: Joint;
}

const BIRD: Joints = { head: { at: [0, 0.48, 0.08], has: (_, y) => y > 0.48 }, tail: { at: [0, 0.38, -0.26], has: (_, y, z) => y < 0.45 && z < -0.3 } };
const neck = (y: number, z: number, from: number): Joint => ({ at: [0, y, z], has: (_, cy, cz) => cy > from && cz > -0.25 });

const JOINTS: Partial<Record<GuestId, Joints>> = {
  'guest-sparrow': BIRD,
  'guest-mejiro': BIRD,
  'guest-redstart': BIRD,
  'guest-cat': { head: neck(0.55, 0.05, 0.56), tail: { at: [0.1, 0.07, -0.3], has: (x, y) => x > 0.11 && y < 0.08 } },
  'guest-tanuki': { head: neck(0.55, 0.05, 0.56), tail: { at: [0, 0.14, -0.3], has: (_, __, z) => z < -0.33 } },
  'guest-fox': { head: neck(0.55, 0.05, 0.56), tail: { at: [0, 0.14, -0.28], has: (_, __, z) => z < -0.3 } },
  'guest-squirrel': { head: neck(0.55, 0.05, 0.56), tail: { at: [0, 0.14, -0.28], has: (_, __, z) => z < -0.25 } },
  'guest-owl': { head: neck(0.55, 0, 0.6) },
  'guest-duck': { head: neck(0.36, 0.24, 0.42) },
  'guest-frog': { head: neck(0.26, 0.04, 0.3) },
  'guest-turtle': { head: { at: [0, 0.16, 0.28], has: (_, __, z) => z > 0.35 } },
  'guest-crane': { head: neck(0.63, 0.12, 0.7) },
  'guest-musasabi': { head: neck(0.62, 0.02, 0.68), tail: { at: [0, 0.08, -0.04], has: (_, y) => y < 0.07 } },
  'guest-deer': { head: neck(0.52, 0.17, 0.6) },
  'guest-crow': { head: { at: [0, 0.6, 0.12], has: (x, y) => y > 0.65 && Math.abs(x) < 0.2 } },
  'guest-rabbit': { head: neck(0.32, 0.08, 0.35) },
  'guest-monkey': { head: neck(0.42, 0.02, 0.45) },
  'guest-cock': { head: { at: [0, 0.48, 0.12], has: (_, y, z) => y > 0.55 && z > 0.1 } },
  // つがいの2羽を、別々に動かす
  'guest-dove': { head: { at: [-0.2, 0, 0.05], has: x => x < 0 }, tail: { at: [0.22, 0, -0.06], has: x => x >= 0 } },
  'guest-boar': { head: { at: [0, 0.36, 0.2], has: (_, y, z) => y > 0.28 && z > 0.22 } },
  'guest-snake': { head: neck(0.42, 0.02, 0.48) },
  'guest-horse': { head: { at: [0, 0.58, 0.19], has: (_, y, z) => y > 0.66 && z > 0.15 }, tail: { at: [0, 0.56, -0.32], has: (_, y, z) => y < 0.5 && z < -0.35 } }
};

const findMiddle = ({ geometry, at }: Chunk): Vec3 => {
  geometry.computeBoundingBox();
  const { x, y, z } = (geometry.boundingBox as THREE.Box3).getCenter(new THREE.Vector3());
  return [x + at[0], y + at[1], z + at[2]];
};

/** 頭と尾を体から分けて組み立てた、動く来客 */
export const createGuest = (stage: { createObject: (builder: ModelBuilder) => THREE.Group }, id: GuestId): THREE.Group => {
  const whole = buildGuest(id);
  const { head, tail } = JOINTS[id] ?? {};
  const body = whole.fresh();
  const pieces = { head: whole.fresh(), tail: whole.fresh() };
  whole.lights.forEach(light => body.lights.push(light));
  whole.chunks.forEach(chunk => {
    const middle = findMiddle(chunk);
    const joint = tail?.has(...middle) ? tail : head?.has(...middle) ? head : null;
    if (!joint) {
      body.chunks.push(chunk);
      return;
    }
    const [x, y, z] = chunk.at;
    pieces[joint === tail ? 'tail' : 'head'].chunks.push({ ...chunk, at: [x - joint.at[0], y - joint.at[1], z - joint.at[2]] });
  });
  const object = stage.createObject(body);
  ([['head', head], ['tail', tail]] as const).forEach(([name, joint]) => {
    if (!joint) return;
    const piece = stage.createObject(pieces[name]);
    piece.position.set(...joint.at);
    piece.userData.at = new THREE.Vector3(...joint.at);
    object.add(piece);
    object.userData[name] = piece;
  });
  return object;
};

/** 部品のマスから見た位置。hop と rest は、近くに空きがあればそこに立つ */
const SPOTS: Record<GuestMotion, Vec3> = {
  hop: [0.3, 0, 0.42],
  rest: [0.3, 0, 0.42],
  hover: [0.1, 1.15, 0.4],
  perch: [0.2, 0.8, 0.42],
  swim: [0, -0.07, 0]
};

/** 境内に置くときの大きさと、地面からの高さ。isOnTop は、部品のてっぺんにとまる相手 */
export const getGuestPlace = (id: GuestId) => {
  const { scale, motion, seat } = MODELS[id];
  const [x, height, z] = seat ?? SPOTS[motion];
  return { scale, motion, height, isOnTop: motion === 'perch' && x === 0 && z === 0 };
};

type IsOpen = (x: number, y: number) => boolean;

/** 近くて、手前に物のない空きマス。はじめの視点は右下から見下ろす */
const findOpenSpot = (x: number, y: number, isOpen: IsOpen): [number, number] | null => {
  let best: [number, number] | null = null;
  let least = Infinity;
  for (let dx = -2; dx <= 2; dx += 1) {
    for (let dy = -2; dy <= 2; dy += 1) {
      const [cx, cy] = [x + dx, y + dy];
      const blocked = [[0, 1], [1, 1], [1, 2], [1, 0]].filter(([a, b]) => !isOpen(cx + (a as number), cy + (b as number))).length;
      const cost = Math.hypot(dx, dy) + blocked * 0.8;
      if (isOpen(cx, cy) && cost < least) {
        least = cost;
        best = [cx, cy];
      }
    }
  }
  return best;
};

export const placeGuest = (object: THREE.Object3D, id: GuestId, x: number, y: number, isOpen: IsOpen) => {
  const { scale, motion, seat } = MODELS[id];
  const [dx, dy, dz] = seat ?? SPOTS[motion];
  const open = motion === 'hop' || motion === 'rest' ? findOpenSpot(x, y, isOpen) : null;
  if (open) object.position.set(open[0], dy, open[1]);
  else object.position.set(x + dx, dy, y + dz);
  object.scale.setScalar(scale);
  object.rotation.y = 0.35;
  Object.assign(object.userData, { cell: open ?? [x, y], id, motion, home: object.position.clone(), scale, turn: object.rotation.y, phase: Math.abs(x * 2.3 + y * 1.7) + id.length, seat: [dx, dy, dz] });
};

/** 残していったもの。来客と同じく、近くの空いたマスに置く */
export const placeTrace = (object: THREE.Object3D, x: number, y: number, isOpen: IsOpen) => {
  const open = findOpenSpot(x, y, isOpen);
  if (open) object.position.set(open[0], 0.05, open[1]);
  else object.position.set(x + 0.3, 0.05, y + 0.42);
  object.rotation.y = 0.35;
  Object.assign(object.userData, { cell: open ?? [x, y], home: object.position.clone() });
};

/** そばにあるもの。どれも境内での場所 */
export interface Surroundings {
  /** 好きなもの。y は、そのてっぺん */
  fond?: THREE.Vector3;
  /** 羽を休める所や、飛び移る先 */
  far?: THREE.Vector3;
}

export const setSurroundings = (object: THREE.Object3D, { fond, far }: Surroundings) => Object.assign(object.userData, { fond, far });

/** 隣の木の、とまる所 */
export const seatAt = (object: THREE.Object3D, x: number, y: number): THREE.Vector3 => {
  const [dx, dy, dz] = object.userData.seat as Vec3;
  return new THREE.Vector3(x + dx, dy, y + dz);
};

/** 触れられたときに、その生きものらしいしぐさを見せる。好きなもののそばなら、とっておきを */
export const callGuest = (object: THREE.Object3D, act?: ActId) => {
  const { sign, fond } = getHabit(object.userData.id as GuestId);
  object.userData.call = act ?? (object.userData.fond ? fond : sign);
  object.userData.calledAt = null;
};

/** 気づく近さ。なじみの相手は、遠くからでも気づく */
const NOTICE = 1.35;
const NOTICE_FAMILIAR = 2.4;
/** 縁のある組は、離れていても互いを見る */
const PAIR_RANGE = 5;
const NEAR_RANGE = 2.3;

/** 分身か、近くの来客のうち、目を向ける相手を決める。なじみの相手は、分身が近づくとあいさつする */
export const noticeOthers = (guests: Map<GuestId, THREE.Object3D>, avatar: THREE.Vector3 | null, isFamiliar: (id: GuestId) => boolean, isPair: (a: GuestId, b: GuestId) => boolean) =>
  guests.forEach((object, id) => {
    const { data, home } = { data: object.userData, home: object.userData.home as THREE.Vector3 };
    const far = avatar ? Math.hypot(avatar.x - home.x, avatar.z - home.z) : Infinity;
    const known = isFamiliar(id);
    // 出たり入ったりで繰り返さないよう、離れたと見なす距離は少し遠くする
    const isNear = far < (known ? NOTICE_FAMILIAR : NOTICE) + (data.isNear ? 0.4 : 0);
    if (isNear && !data.isNear && known && data.motion !== 'hover' && data.motion !== 'swim') callGuest(object, 'nod');
    data.isNear = isNear;
    if (isNear) {
      data.glance = avatar;
      return;
    }
    let [best, least]: [THREE.Vector3 | null, number] = [null, Infinity];
    guests.forEach((other, otherId) => {
      if (other === object) return;
      const away = (other.userData.home as THREE.Vector3).distanceTo(home);
      if (away < (isPair(id, otherId) ? PAIR_RANGE : NEAR_RANGE) && away < least) [best, least] = [other.position, away];
    });
    data.glance = best;
  });

const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));
const limit = (value: number, most: number) => Math.max(-most, Math.min(most, value));
/** 首だけで向ける角度。これより横なら、体ごと向く */
const HEAD_TURN = 0.8;
const TURN_ORDER = 'YXZ';

interface GuestData {
  id: GuestId;
  motion: GuestMotion;
  home: THREE.Vector3;
  scale: number;
  turn: number;
  phase: number;
  head?: THREE.Object3D;
  tail?: THREE.Object3D;
  pose?: GuestPose;
  facing?: number;
  headTurn?: number;
  glance?: THREE.Vector3 | null;
  fond?: THREE.Vector3;
  far?: THREE.Vector3;
  call?: ActId | null;
  calledAt?: number | null;
}

/** 蛍は、2秒おきにそろって明滅する */
const blink = (object: THREE.Object3D, t: number) => {
  const light = 0.25 + 0.75 * THREE.MathUtils.smoothstep(Math.sin((t / 2) * Math.PI * 2), -0.5, 0.6);
  object.children.forEach(child => {
    if (child instanceof THREE.Sprite) child.scale.setScalar(1.1 * light);
    else if (child instanceof THREE.Mesh && child.geometry instanceof THREE.PlaneGeometry) child.scale.setScalar(light);
  });
};

/** いま見せるしぐさ。呼ばれていれば、順番より先に */
const findPose = (data: GuestData, elapsed: number, t: number): { target: GuestPose; isFond: boolean } => {
  if (data.call) {
    data.calledAt = data.calledAt ?? elapsed;
    const s = elapsed - data.calledAt;
    if (s < getActSeconds(data.call)) return { target: poseAt(data.call, s), isFond: Boolean(data.fond) && data.call === getHabit(data.id).fond };
    data.call = null;
  }
  const { act, s } = chooseAct(data.id, t, Boolean(data.fond));
  // 飛び移る先が無ければ、その場にいる
  if (act === 'glide' && !data.far) return { target: STILL_POSE, isFond: false };
  return { target: poseAt(act, s), isFond: Boolean(data.fond) && act === getHabit(data.id).fond && s > 0 && s < getActSeconds(act) };
};

/** 息をし、しぐさを見せ、近くの相手に目を向ける。宙と水面のものは、めぐりながら動く */
export const moveGuest = (object: THREE.Object3D, elapsed: number, delta: number) => {
  const data = object.userData as GuestData;
  const { id, motion, home, scale, turn, phase, far, head, tail } = data;
  const t = elapsed + phase;
  const { target, isFond } = findPose(data, elapsed, t);
  const pose = (data.pose = data.pose ?? { ...STILL_POSE });
  const ease = 1 - Math.exp(-delta * 26);
  POSE_KEYS.forEach(key => {
    pose[key] += (target[key] - pose[key]) * ease;
  });
  const travel = far ? pose.travel : 0;

  const breath = 1 + Math.sin(t * 2.2) * 0.018;
  object.scale.set(scale * (2 - breath) * (1 + pose.squash * 0.5), scale * breath * (1 - pose.squash), scale * (2 - breath) * (1 + pose.squash * 0.5));
  object.rotation.order = TURN_ORDER;

  if (motion === 'hover') {
    const flying = 1 - travel;
    object.position.set(home.x + Math.sin(t * 0.7) * 0.26 * flying, home.y + Math.sin(t * 1.3) * 0.12 * flying, home.z + Math.sin(t * 1.1) * 0.16 * flying);
    if (far) object.position.lerp(far, travel);
    object.rotation.y = turn + Math.sin(t * 0.5) * 0.9 * flying;
    // 羽ばたき。体ごと幅を縮めて、羽を閉じたように見せる。とまっている間は、ゆっくり開いて閉じる
    if (id === 'guest-butterfly') object.scale.x = scale * (0.35 + 0.65 * THREE.MathUtils.lerp(Math.abs(Math.sin(t * 5)), 0.5 + Math.sin(t * 1.4) * 0.5, travel));
    if (id === 'guest-firefly') blink(object, t);
    return;
  }
  if (motion === 'swim') {
    object.position.set(home.x + Math.sin(t * 0.4) * 0.2, home.y + Math.sin(t * 1.8) * 0.008 + pose.lift, home.z + Math.cos(t * 0.4) * 0.16);
    object.rotation.set(pose.pitch, t * 0.4 + Math.PI / 2 + pose.yaw, pose.roll);
    head?.rotation.set(pose.headPitch, pose.headYaw, pose.headRoll, TURN_ORDER);
    return;
  }

  // 目を向ける相手。首で足りなければ、体ごと向く
  const facing = data.facing ?? turn;
  const target3 = (isFond ? data.fond : null) ?? data.glance ?? null;
  const toward = target3 ? wrap(Math.atan2(target3.x - home.x, target3.z - home.z) - facing) : 0;
  const slow = 1 - Math.exp(-delta * 3.2);
  // 木に取りついているものは、向きを変えない
  const isFixed = id === 'guest-musasabi';
  const goal = target3 ? (Math.abs(toward) > HEAD_TURN ? toward - Math.sign(toward) * HEAD_TURN * 0.6 : 0) : wrap(turn - facing);
  data.facing = isFixed ? turn : facing + goal * slow;
  const isBusy = Math.abs(target.headYaw) + Math.abs(target.headPitch) > 0.01;
  data.headTurn = (data.headTurn ?? 0) + ((target3 && !isBusy ? limit(toward, HEAD_TURN) : 0) - (data.headTurn ?? 0)) * slow;

  // 跳ねるものは、しぐさの合間に、ちょんちょんと2回跳ねる
  const since = t % 9;
  const hop = motion === 'hop' && since < 0.7 ? Math.abs(Math.sin((since / 0.35) * Math.PI)) * 0.1 : 0;
  object.position.copy(home);
  if (far && travel > 0.001) {
    object.position.lerp(far, travel);
    object.position.y += Math.sin(travel * Math.PI) * 0.16;
  }
  object.position.y += hop + pose.lift;
  // 飛んでいる間は腹を下にして、行く先を向く
  const way = far && Math.abs(pose.flight) > 0.01 ? wrap(Math.atan2((far.x - home.x) * Math.sign(pose.flight), (far.z - home.z) * Math.sign(pose.flight)) - data.facing) : 0;
  const idle = Math.sin(t * 0.55) * (target3 ? 0.05 : motion === 'rest' ? 0.12 : isFixed ? 0.04 : 0.3);
  object.rotation.set(pose.pitch + Math.abs(pose.flight) * 1.3, data.facing + idle + pose.yaw + way * Math.abs(pose.flight), pose.roll);

  if (head) {
    const at = head.userData.at as THREE.Vector3;
    if (id === 'guest-dove') {
      // 2羽が、かわるがわる
      head.rotation.set(pose.headPitch * 0.55, data.headTurn + pose.headYaw * 0.4, pose.headRoll * 0.4, TURN_ORDER);
      tail?.rotation.set(Math.max(0, 0.27 * Math.sign(pose.headPitch) - pose.headPitch * 0.55) * (pose.headPitch > 0.02 ? 1 : 0), data.headTurn - pose.headYaw * 0.4, pose.headRoll * -0.4, TURN_ORDER);
      return;
    }
    head.rotation.set(pose.headPitch, pose.headYaw + data.headTurn, pose.headRoll, TURN_ORDER);
    head.position.set(at.x, at.y + pose.headReach * 0.5, at.z + pose.headReach);
  }
  tail?.rotation.set(pose.tailPitch, pose.tailYaw + Math.sin(t * 0.9) * 0.06, 0, TURN_ORDER);
};
