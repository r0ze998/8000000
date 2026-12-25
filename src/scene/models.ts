import * as THREE from 'three';
import { getGreatShrine } from '../constants/greatShrines';
import { BasicPartId, PartId, Season } from '../types';
import { ModelBuilder } from './modelBuilder';
import { createRandom } from './noise';
import { drawYashiro } from './yashiro';

type Vec3 = [number, number, number];

const C = {
  vermilion: '#d63f26',
  vermilionDark: '#a92c1b',
  ink: '#33292a',
  copper: '#4a9484',
  copperLight: '#6db3a2',
  copperDark: '#2f6a60',
  hinoki: '#e2bd88',
  hinokiLight: '#f0d3a4',
  hinokiDark: '#a97a4a',
  timber: '#7a5236',
  plaster: '#fbf6ea',
  stone: '#c3c1b8',
  stoneLight: '#d8d6cd',
  stoneDark: '#94958f',
  bark: '#6d4a35',
  barkDark: '#543726',
  gold: '#efbd4a',
  rope: '#ecd9a6',
  ropeDark: '#cfb679',
  lamp: '#ffe1a0',
  moss: '#7f9d5a',
  water: '#3f97ac',
  white: '#ffffff',
};

type LeafColors = [string, string, string];

const LEAVES: Record<'sakura' | 'maple' | 'pine' | 'cedar' | 'bamboo' | 'shrub', LeafColors> = {
  sakura: ['#dd7f9c', '#f8bccb', '#fff0f3'],
  maple: ['#a5281a', '#e2562b', '#f8a544'],
  pine: ['#1f5540', '#3c8258', '#79b06c'],
  cedar: ['#1e4d3b', '#38744f', '#6ba362'],
  bamboo: ['#4f8a35', '#86ba4d', '#c3df7c'],
  shrub: ['#2f6b42', '#4d9150', '#86bd62'],
};

const TAU = Math.PI * 2;

// =============================================================================
// 木
// =============================================================================

/** 枝分かれした幹に、葉の茂みを段違いに重ねる */
const roundTree = (b: ModelBuilder, colors: LeafColors, seed: number, leaf: [number, number]) => {
  const random = createRandom(seed);
  b.limb([0, 0, 0], [0.03, 0.34, 0.01], 0.105, 0.07, C.bark);
  [0, 1, 2, 3].forEach(i => {
    const a = (i / 4) * TAU + 0.5;
    b.limb([0, 0.09, 0], [Math.cos(a) * 0.17, -0.01, Math.sin(a) * 0.17], 0.05, 0.02, C.barkDark);
  });
  b.limb([0.03, 0.32, 0.01], [0.24, 0.72, 0.06], 0.062, 0.03, C.bark, { birth: 0.1 });
  b.limb([0.03, 0.33, 0.01], [-0.25, 0.7, 0.05], 0.058, 0.026, C.bark, { birth: 0.14 });
  b.limb([0.03, 0.34, 0.01], [0.02, 0.86, -0.12], 0.06, 0.026, C.bark, { birth: 0.12 });

  const canopies: Array<[Vec3, Vec3, number]> = [
    [[0, 0.94, -0.02], [0.34, 0.27, 0.33], 210],
    [[0.29, 0.78, 0.1], [0.25, 0.19, 0.24], 120],
    [[-0.3, 0.77, 0.07], [0.26, 0.2, 0.25], 125],
    [[0.09, 0.78, -0.3], [0.25, 0.18, 0.22], 105],
    [[-0.07, 0.72, 0.29], [0.24, 0.17, 0.2], 105],
    [[0.13, 1.14, 0.03], [0.21, 0.16, 0.2], 90],
    [[-0.15, 1.08, -0.06], [0.2, 0.15, 0.2], 85]
  ];
  canopies.forEach(([at, radii, count], i) =>
    b.leaves(at, radii, { count, leaf, colors, random, birth: 0.2 + i * 0.1 })
  );
  // 根元に落ちた花びらと葉
  for (let i = 0; i < 16; i += 1) {
    const a = random() * TAU;
    const r = 0.16 + random() * 0.3;
    b.add(new THREE.CircleGeometry(0.018 + random() * 0.012, 4), colors[1 + (i % 2)] as string, {
      at: [Math.cos(a) * r, 0.012, Math.sin(a) * r],
      turn: [-Math.PI / 2, 0, a],
      ground: true,
      birth: 0.8,
    });
  }
};

const pine = (b: ModelBuilder) => {
  const random = createRandom(11);
  b.limb([0.02, 0, 0], [-0.13, 0.32, 0.02], 0.1, 0.075, C.bark);
  b.limb([-0.13, 0.3, 0.02], [0.06, 0.62, -0.02], 0.075, 0.055, C.bark, { birth: 0.1 });
  b.limb([0.06, 0.6, -0.02], [-0.02, 0.96, 0.01], 0.055, 0.03, C.bark, { birth: 0.2 });
  b.limb([-0.13, 0.32, 0.02], [-0.34, 0.5, 0.1], 0.045, 0.02, C.bark, { birth: 0.18 });
  b.limb([0.03, 0.56, 0], [0.32, 0.64, 0.04], 0.042, 0.02, C.bark, { birth: 0.24 });
  [0, 1, 2].forEach(i => {
    const a = (i / 3) * TAU;
    b.limb([0.02, 0.07, 0], [Math.cos(a) * 0.16, -0.01, Math.sin(a) * 0.16], 0.045, 0.018, C.barkDark);
  });
  const pads: Array<[Vec3, Vec3, number]> = [
    [[-0.34, 0.56, 0.1], [0.25, 0.09, 0.22], 110],
    [[0.33, 0.7, 0.05], [0.24, 0.09, 0.22], 110],
    [[-0.12, 0.78, 0.16], [0.24, 0.09, 0.19], 100],
    [[0.08, 0.76, -0.24], [0.22, 0.08, 0.18], 90],
    [[-0.02, 1.02, 0], [0.27, 0.12, 0.25], 135]
  ];
  pads.forEach(([at, radii, count], i) =>
    b.leaves(at, radii, { count, leaf: [0.032, 0.13], colors: LEAVES.pine, random, birth: 0.28 + i * 0.12, core: 0.88 })
  );
};

const cedar = (b: ModelBuilder, scale = 1) => {
  const random = createRandom(scale > 1 ? 63 : 41);
  const s = (n: number) => n * scale;
  b.limb([0, 0, 0], [0, s(1.5), 0], s(0.095), s(0.02), C.bark);
  [0, 1, 2, 3, 4].forEach(i => {
    const a = (i / 5) * TAU;
    b.limb([0, s(0.09), 0], [Math.cos(a) * s(0.16), -0.01, Math.sin(a) * s(0.16)], s(0.045), s(0.018), C.barkDark);
  });
  const tiers = 7;
  for (let i = 0; i < tiers; i += 1) {
    const t = i / (tiers - 1);
    const r = s(0.4 * Math.pow(1 - t * 0.86, 0.9));
    b.leaves([0, s(0.5 + t * 1.08), 0], [r, s(0.17 - t * 0.04), r], {
      count: Math.round(135 - t * 80),
      leaf: [s(0.05), s(0.13)],
      colors: LEAVES.cedar,
      random,
      birth: 0.12 + i * 0.11,
      snow: 0.6,
    });
  }
};

const bamboo = (b: ModelBuilder) => {
  const random = createRandom(5);
  const stalks: Vec3[] = [
    [-0.22, 1.42, 0.1],
    [0.03, 1.62, -0.2],
    [0.24, 1.28, 0.13],
    [-0.05, 1.12, 0.26],
    [0.29, 1.02, -0.2],
    [-0.28, 1.0, -0.2]
  ];
  stalks.forEach(([x, h, z], i) => {
    const birth = i * 0.11;
    const lean: [number, number] = [(random() - 0.5) * 0.18, (random() - 0.5) * 0.18];
    const joint = (t: number): Vec3 => [x + lean[0] * t * t, h * t, z + lean[1] * t * t];
    const joints = 6;
    for (let k = 0; k < joints; k += 1) {
      const green = (i + k) % 2 ? '#8cb65a' : '#7cab4f';
      b.limb(joint(k / joints), joint((k + 1) / joints), 0.034 - k * 0.003, 0.032 - k * 0.003, green, { birth: birth + k * 0.03 });
      if (k > 0) b.cylinder(0.04 - k * 0.003, 0.04 - k * 0.003, 0.014, '#d7e3a5', { at: joint(k / joints), birth: birth + k * 0.03 });
    }
    [0.98, 0.8, 0.62].forEach((t, k) => {
      const at = joint(t);
      const a = random() * TAU;
      b.leaves([at[0] + Math.cos(a) * 0.06 * k, at[1], at[2] + Math.sin(a) * 0.06 * k], [0.17, 0.11, 0.17], {
        count: 34, leaf: [0.034, 0.17], colors: LEAVES.bamboo, random, birth: Math.min(0.88, birth + 0.2 + k * 0.05), core: 0, snow: 0.4,
      });
    });
  });
  [[0.12, 0.05], [-0.14, -0.06]].forEach(([x, z]) =>
    b.add(new THREE.ConeGeometry(0.035, 0.15, 7), '#a98556', { at: [x as number, 0.07, z as number], smooth: true })
  );
};

/** 幹に巻いた太い縄 */
const trunkRope = (b: ModelBuilder, radius: number, y: number, x = 0) => {
  const beads = 26;
  for (let i = 0; i < beads; i += 1) {
    const a = (i / beads) * TAU;
    b.ball(0.042, i % 2 ? C.rope : C.ropeDark, { at: [x + Math.sin(a) * radius, y, Math.cos(a) * radius], size: [0.8, 1, 1], turn: [0, a, 0.5] }, 7);
  }
};

/** 若木を2本、向きを変えて重ねた大木。葉の隙間が埋まり、樹冠が広がる */
const greatTree = (b: ModelBuilder, scale: number, draw: (tree: ModelBuilder, isInner: boolean) => void) => {
  [false, true].forEach(isInner => {
    const tree = b.fresh();
    draw(tree, isInner);
    b.graft(tree, isInner ? { turn: 2.3, scale: scale * 0.86, at: [0, scale * 0.16, 0] } : { scale });
  });
};

// =============================================================================
// 屋根としめ縄
// =============================================================================

interface ShrineRoof {
  /** 前後の幅 */
  span: number;
  /** 左右の長さ */
  length: number;
  height: number;
  y: number;
  z?: number;
  /** 前へ伸ばす長さ。流造の庇になる */
  front?: number;
  gable?: string;
  /** 千木と鰹木を載せる */
  crest?: boolean;
}

/** 銅板葺きの屋根。葺き板の筋、軒の垂木、破風と懸魚までそろえる */
const shrineRoof = (b: ModelBuilder, o: ShrineRoof) => {
  const { span, length, height, y, z = 0, front = span / 2, gable = C.hinokiLight, crest = false } = o;
  const thick = 0.045;
  b.roof(span, length, height, C.copper, { at: [0, y, z], front, thickness: thick });
  // 軒の下の一段。二重の軒に見せる
  b.roof(span * 0.95, length * 0.95, height * 0.97, C.hinokiDark, { at: [0, y - 0.035, z], front: front * 0.95, thickness: 0.035, snow: false });

  const seams = Math.max(6, Math.round(length / 0.085));
  for (let i = 0; i <= seams; i += 1) {
    const x = -length / 2 + 0.012 + (i / seams) * (length - 0.024);
    b.roof(span * 1.005, 0.018, height, i % 2 ? C.copperLight : C.copper, { at: [x, y + 0.013, z], front: front * 1.004, thickness: 0.03, snow: false });
  }
  [-1, 1].forEach(side => {
    b.roof(span * 1.01, 0.03, height, gable, { at: [side * (length / 2 + 0.012), y - 0.012, z], front: front * 1.01, thickness: 0.075, snow: false });
    b.box(0.022, 0.09, 0.07, C.gold, { at: [side * (length / 2 + 0.032), y + height - 0.12, z] });
  });

  const drop = (front - span / 2) * 0.35;
  const rafters = Math.round(length / 0.09);
  for (let i = 0; i <= rafters; i += 1) {
    const x = -length * 0.45 + (i / rafters) * length * 0.9;
    b.box(0.026, 0.026, 0.16, C.timber, { at: [x, y - drop - 0.062, z + front - 0.12], turn: [0.16, 0, 0] });
    b.box(0.028, 0.028, 0.012, C.plaster, { at: [x, y - drop - 0.076, z + front - 0.038], turn: [0.16, 0, 0] });
  }

  const ridge = y + height;
  b.box(length + 0.07, 0.05, 0.085, C.copperDark, { at: [0, ridge + 0.012, z] });
  b.box(length + 0.1, 0.022, 0.11, C.copperLight, { at: [0, ridge + 0.045, z], snow: true });
  [-1, 1].forEach(side => b.box(0.03, 0.1, 0.12, C.copperDark, { at: [side * (length / 2 + 0.05), ridge + 0.02, z] }));
  if (crest) {
    [-1, 1].forEach(x => [-1, 1].forEach(side => {
      b.box(0.034, 0.36, 0.044, C.hinokiLight, { at: [x * (length / 2 - 0.05), ridge + 0.12, z + side * 0.075], turn: [side * 0.62, 0, 0] });
      b.box(0.038, 0.03, 0.048, C.gold, { at: [x * (length / 2 - 0.05), ridge + 0.26, z + side * 0.176], turn: [side * 0.62, 0, 0] });
    }));
    const logs = 4;
    for (let i = 0; i < logs; i += 1) {
      const x = ((i + 0.5) / logs - 0.5) * (length - 0.24);
      b.cylinder(0.034, 0.034, 0.22, C.hinokiLight, { at: [x, ridge + 0.09, z], turn: [Math.PI / 2, 0, 0] }, 10);
      [-1, 1].forEach(side => b.cylinder(0.037, 0.037, 0.018, C.gold, { at: [x, ridge + 0.09, z + side * 0.108], turn: [Math.PI / 2, 0, 0] }, 10));
    }
  }
};

/** 稲妻の形に折った紙 */
const shide = (b: ModelBuilder, x: number, y: number, z: number, scale = 1, turn = 0) => {
  [0, 1, 2].forEach(i => {
    const shift = (i % 2 ? 0.014 : -0.014) * scale;
    b.box(0.042 * scale, 0.046 * scale, 0.006, C.white, {
      at: [x + Math.cos(turn) * shift, y - (0.03 + i * 0.038) * scale, z - Math.sin(turn) * shift],
      turn: [0, turn, 0.18],
      ground: true,
    });
  });
};

/** 中ほどの太い、縒ったしめ縄 */
const shimenawa = (b: ModelBuilder, width: number, y: number, z: number, thick = 0.034) => {
  const beads = Math.round(width / 0.03);
  for (let i = 0; i <= beads; i += 1) {
    const t = i / beads - 0.5;
    const r = thick * (1.15 - Math.abs(t) * 1.3);
    b.ball(r, i % 2 ? C.rope : C.ropeDark, { at: [t * width, y - (0.25 - t * t) * 0.12, z], size: [0.75, 1, 1], turn: [0, 0, 0.5] }, 7);
  }
  [-0.3, 0, 0.3].forEach(t => {
    const top = y - (0.25 - t * t) * 0.12 - thick;
    shide(b, t * width + 0.05, top, z + 0.012);
    b.cylinder(0.008, 0.024, 0.085, C.rope, { at: [t * width - 0.02, top - 0.035, z] }, 8);
  });
};

// =============================================================================
// 建物と小物
// =============================================================================

const torii = (b: ModelBuilder, scale = 1, depth = 0, dressed = true) => {
  const s = scale;
  [-1, 1].forEach(side => {
    b.cylinder(0.05 * s, 0.062 * s, 0.98 * s, C.vermilion, { at: [side * 0.32 * s, 0.5 * s, depth], turn: [0, 0, side * 0.035], ground: true }, 14);
    b.cylinder(0.07 * s, 0.074 * s, 0.13 * s, C.ink, { at: [side * 0.337 * s, 0.085 * s, depth], ground: true }, 14);
    b.cylinder(0.09 * s, 0.11 * s, 0.04 * s, C.stone, { at: [side * 0.338 * s, 0.02 * s, depth] }, 14);
    b.cylinder(0.062 * s, 0.062 * s, 0.022 * s, C.ink, { at: [side * 0.306 * s, 0.915 * s, depth] }, 14);
    if (dressed) b.box(0.03 * s, 0.032 * s, 0.09 * s, C.ink, { at: [side * 0.375 * s, 0.8 * s, depth], turn: [0, 0, side * 0.2] });
  });
  b.box(0.84 * s, 0.062 * s, 0.056 * s, C.vermilion, { at: [0, 0.77 * s, depth] });
  if (dressed) {
    // 額束に掛けた神額
    b.box(0.13 * s, 0.16 * s, 0.03 * s, C.gold, { at: [0, 0.865 * s, depth + 0.045 * s], turn: [0.12, 0, 0] });
    b.box(0.095 * s, 0.125 * s, 0.032 * s, C.ink, { at: [0, 0.865 * s, depth + 0.048 * s], turn: [0.12, 0, 0] });
    b.box(0.018 * s, 0.08 * s, 0.034 * s, C.gold, { at: [0, 0.865 * s, depth + 0.05 * s], turn: [0.12, 0, 0] });
  } else {
    b.box(0.07 * s, 0.13 * s, 0.05 * s, C.vermilionDark, { at: [0, 0.86 * s, depth] });
  }
  // 両端が反り上がる島木と笠木
  const bar = (width: number, height: number, y: number, thick: number, color: string, snow: boolean) => {
    const g = new THREE.BoxGeometry(width * s, height * s, thick * s, 16, 1, 1);
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i += 1) p.setY(i, p.getY(i) + Math.pow(Math.abs(p.getX(i) / (width * s * 0.5)), 2.4) * 0.075 * s);
    b.add(g, color, { at: [0, y * s, depth], snow });
  };
  bar(0.96, 0.062, 0.955, 0.09, C.vermilion, false);
  bar(1.02, 0.036, 1.003, 0.115, C.vermilionDark, false);
  bar(1.1, 0.036, 1.037, 0.16, C.ink, true);
  if (dressed) shimenawa(b, 0.56 * s, 0.735 * s, depth + 0.045 * s, 0.03 * s);
};

const stoneLantern = (b: ModelBuilder) => {
  b.cylinder(0.2, 0.23, 0.06, C.stoneDark, { at: [0, 0.03, 0], smooth: false }, 6);
  b.cylinder(0.12, 0.18, 0.06, C.stone, { at: [0, 0.09, 0] }, 12);
  b.cylinder(0.056, 0.072, 0.32, C.stoneLight, { at: [0, 0.27, 0] }, 12);
  b.cylinder(0.072, 0.072, 0.03, C.stone, { at: [0, 0.28, 0] }, 12);
  b.cylinder(0.165, 0.075, 0.075, C.stone, { at: [0, 0.465, 0], smooth: false }, 6);
  b.cylinder(0.088, 0.088, 0.15, C.lamp, { at: [0, 0.578, 0], glow: true, smooth: false }, 6);
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * TAU;
    b.box(0.03, 0.16, 0.03, C.stone, { at: [Math.sin(a) * 0.1, 0.578, Math.cos(a) * 0.1], turn: [0, a, 0] });
    // 笠の先で巻き上がる蕨手
    b.ball(0.026, C.stoneDark, { at: [Math.sin(a) * 0.225, 0.69, Math.cos(a) * 0.225] }, 8);
  }
  b.cylinder(0.23, 0.215, 0.026, C.stoneDark, { at: [0, 0.665, 0], smooth: false }, 6);
  b.cylinder(0.05, 0.225, 0.1, C.stone, { at: [0, 0.725, 0], snow: true, smooth: false }, 6);
  b.cylinder(0.05, 0.03, 0.03, C.stoneDark, { at: [0, 0.785, 0] }, 10);
  b.ball(0.042, C.stoneLight, { at: [0, 0.83, 0], snow: true }, 10);
  b.add(new THREE.ConeGeometry(0.022, 0.05, 8), C.stoneLight, { at: [0, 0.875, 0], smooth: true });
  b.leaves([0.15, 0.03, 0.12], [0.08, 0.05, 0.07], { count: 24, leaf: [0.04, 0.06], colors: LEAVES.shrub, random: createRandom(2) });
  b.light(0, 0.58, 0);
};

const paperLantern = (b: ModelBuilder) => {
  b.box(0.12, 0.05, 0.12, C.stoneDark, { at: [-0.17, 0.025, 0] });
  b.box(0.045, 0.94, 0.045, C.timber, { at: [-0.17, 0.49, 0] });
  b.box(0.46, 0.036, 0.04, C.timber, { at: [0, 0.9, 0] });
  b.limb([-0.17, 0.74, 0], [0.0, 0.89, 0], 0.016, 0.016, C.timber);
  b.roof(0.24, 0.56, 0.08, C.copper, { at: [0, 0.94, 0], thickness: 0.026 });
  b.box(0.58, 0.022, 0.035, C.copperDark, { at: [0, 1.025, 0], snow: true });
  b.cylinder(0.004, 0.004, 0.05, C.ink, { at: [0.09, 0.875, 0] }, 5);
  // 骨の浮き出た提灯
  const ribs = 9;
  for (let i = 0; i < ribs; i += 1) {
    const t = (i + 0.5) / ribs;
    const width = (n: number) => 0.07 + Math.sin(Math.min(1, Math.max(0, n)) * Math.PI) * 0.07;
    const y = 0.53 + t * 0.29;
    b.cylinder(width(t + 0.5 / ribs), width(t - 0.5 / ribs), 0.29 / ribs, i === 1 || i === ribs - 2 ? '#e8543a' : '#ffdfae', { at: [0.09, y, 0], glow: true }, 16);
    if (i > 0) b.cylinder(width(t - 0.5 / ribs) + 0.003, width(t - 0.5 / ribs) + 0.003, 0.005, '#d9a96a', { at: [0.09, y - 0.145 / ribs, 0], glow: true }, 16);
  }
  [0.52, 0.835].forEach(y => b.cylinder(0.074, 0.074, 0.03, C.ink, { at: [0.09, y, 0] }, 14));
  b.box(0.045, 0.1, 0.01, C.vermilionDark, { at: [0.09, 0.675, 0.138] });
  b.cylinder(0.006, 0.02, 0.08, C.vermilion, { at: [0.09, 0.465, 0] }, 8);
  b.light(0.09, 0.68, 0);
};

/** 巻いた毛の一房 */
const curl = (b: ModelBuilder, at: Vec3, r: number, color: string) => {
  b.ball(r, color, { at }, 8);
  b.add(new THREE.TorusGeometry(r * 0.62, r * 0.28, 5, 10), C.stoneLight, { at: [at[0] * 1.16, at[1], at[2] + (at[2] > 0.02 ? r * 0.55 : 0)], turn: [0, at[0] > 0 ? 1.1 : -1.1, 0], smooth: true });
};

const guardian = (b: ModelBuilder) => {
  b.box(0.48, 0.07, 0.54, C.stoneDark, { at: [0, 0.035, 0] });
  b.box(0.4, 0.17, 0.46, C.stone, { at: [0, 0.155, 0] });
  b.box(0.44, 0.045, 0.5, C.stoneLight, { at: [0, 0.262, 0], snow: true });
  b.box(0.2, 0.07, 0.01, C.stoneDark, { at: [0, 0.155, 0.234] });

  const y = 0.285;
  b.ball(0.135, C.stone, { at: [0, y + 0.11, -0.1], size: [1.02, 0.95, 1.05] });
  [-1, 1].forEach(side => {
    b.ball(0.085, C.stoneLight, { at: [side * 0.1, y + 0.08, -0.06], size: [0.7, 1, 1.25] });
    b.ball(0.045, C.stoneLight, { at: [side * 0.11, y + 0.03, 0.05], size: [0.9, 0.7, 1.5] });
    b.limb([side * 0.075, y + 0.26, 0.05], [side * 0.08, y + 0.03, 0.13], 0.05, 0.036, C.stone);
    b.ball(0.046, C.stoneLight, { at: [side * 0.08, y + 0.03, 0.155], size: [0.95, 0.72, 1.3] });
  });
  b.ball(0.125, C.stone, { at: [0, y + 0.23, 0.02], size: [1, 1.2, 0.92] });
  b.ball(0.128, C.stoneLight, { at: [0, y + 0.43, 0.07], size: [1.02, 0.94, 0.98] });
  // 口を開けた阿形
  b.box(0.13, 0.055, 0.1, C.stoneLight, { at: [0, y + 0.42, 0.175] });
  b.box(0.1, 0.035, 0.07, C.vermilionDark, { at: [0, y + 0.375, 0.175] });
  b.box(0.115, 0.026, 0.09, C.stoneLight, { at: [0, y + 0.345, 0.17] });
  [-0.036, 0.036].forEach(x => b.add(new THREE.ConeGeometry(0.01, 0.026, 5), C.white, { at: [x, y + 0.385, 0.212], turn: [Math.PI, 0, 0] }));
  b.ball(0.034, C.stoneDark, { at: [0, y + 0.455, 0.215], size: [1.35, 0.8, 0.8] }, 8);
  [-1, 1].forEach(side => {
    b.ball(0.026, C.white, { at: [side * 0.056, y + 0.483, 0.166] }, 8);
    b.ball(0.013, C.ink, { at: [side * 0.06, y + 0.484, 0.187] }, 6);
    b.box(0.056, 0.018, 0.03, C.stoneDark, { at: [side * 0.056, y + 0.513, 0.17], turn: [0, 0, side * 0.35] });
    b.add(new THREE.ConeGeometry(0.036, 0.1, 6), C.stone, { at: [side * 0.108, y + 0.54, 0.04], turn: [0, 0, side * -0.5], smooth: true });
    [[0.125, 0.43, 0.05], [0.128, 0.36, 0.03], [0.105, 0.3, 0.06], [0.1, 0.48, -0.02], [0.11, 0.38, -0.05]].forEach(([cx, cy, cz]) =>
      curl(b, [side * (cx as number), y + (cy as number), cz as number], 0.036, C.stoneDark)
    );
  });
  // 炎の形に立つ尾
  [[0, 0.2, -0.22, 0.06], [0.045, 0.29, -0.23, 0.045], [-0.045, 0.29, -0.23, 0.045], [0, 0.35, -0.22, 0.05]].forEach(([x, up, z, r], i) =>
    b.ball(r as number, i % 2 ? C.stoneDark : C.stone, { at: [x as number, y + (up as number), z as number], size: [0.8, 1.35, 0.8] }, 9)
  );
  b.add(new THREE.ConeGeometry(0.04, 0.13, 8), C.stone, { at: [0, y + 0.45, -0.21], smooth: true });
  // 赤い前掛け
  b.cylinder(0.118, 0.135, 0.035, C.vermilion, { at: [0, y + 0.31, 0.035] }, 14);
  b.ball(0.022, C.gold, { at: [0, y + 0.285, 0.165] }, 8);
};

const fox = (b: ModelBuilder) => {
  const white = '#fdfaf3';
  const shade = '#ebe3d6';
  b.box(0.44, 0.06, 0.48, C.stoneDark, { at: [0, 0.03, 0] });
  b.box(0.36, 0.17, 0.4, C.stone, { at: [0, 0.145, 0] });
  b.box(0.4, 0.04, 0.44, C.stoneLight, { at: [0, 0.25, 0], snow: true });

  const y = 0.27;
  b.ball(0.115, white, { at: [0, y + 0.1, -0.07], size: [0.95, 0.95, 1.1] });
  b.ball(0.088, white, { at: [0, y + 0.23, 0.0], size: [0.9, 1.7, 0.92] });
  [-1, 1].forEach(side => {
    b.ball(0.068, shade, { at: [side * 0.08, y + 0.07, -0.05], size: [0.62, 1, 1.3] });
    b.limb([side * 0.05, y + 0.24, 0.04], [side * 0.055, y + 0.02, 0.1], 0.032, 0.021, white);
    b.ball(0.028, shade, { at: [side * 0.055, y + 0.018, 0.115], size: [0.9, 0.66, 1.4] }, 8);
  });
  b.ball(0.092, white, { at: [0, y + 0.45, 0.03], size: [1, 0.92, 1] });
  b.add(new THREE.ConeGeometry(0.052, 0.14, 12), white, { at: [0, y + 0.43, 0.13], turn: [Math.PI / 2 + 0.12, 0, 0], smooth: true });
  b.ball(0.014, C.ink, { at: [0, y + 0.424, 0.2] }, 8);
  [-1, 1].forEach(side => {
    b.add(new THREE.ConeGeometry(0.036, 0.13, 4), white, { at: [side * 0.054, y + 0.56, 0.02], turn: [0, 0, side * -0.16] });
    b.add(new THREE.ConeGeometry(0.02, 0.085, 4), '#e06b55', { at: [side * 0.055, y + 0.552, 0.036], turn: [0, 0, side * -0.16] });
    b.box(0.042, 0.01, 0.012, C.vermilionDark, { at: [side * 0.044, y + 0.472, 0.108], turn: [0, side * 0.45, side * 0.38] });
    b.box(0.03, 0.007, 0.008, C.vermilion, { at: [side * 0.042, y + 0.418, 0.135], turn: [0, side * 0.7, side * -0.2] });
  });
  b.ball(0.011, C.vermilion, { at: [0, y + 0.51, 0.112] }, 6);
  // 前掛けと鈴
  b.cylinder(0.078, 0.082, 0.026, C.vermilion, { at: [0, y + 0.345, 0.012] }, 14);
  b.add(new THREE.SphereGeometry(0.092, 12, 8, 0, Math.PI, 0.35, 1.25), C.vermilion, { at: [0, y + 0.265, 0.012], size: [0.95, 1.1, 1.02], smooth: true });
  b.ball(0.022, C.gold, { at: [0, y + 0.325, 0.096] }, 10);
  // くわえた宝珠の鍵
  b.limb([-0.07, y + 0.4, 0.165], [0.075, y + 0.4, 0.165], 0.007, 0.007, C.gold);
  b.ball(0.02, C.gold, { at: [0.085, y + 0.4, 0.165] }, 8);
  // 立ち上がって先の曲がる、大きな尾
  const tail: Array<[number, number, number]> = [[0.04, -0.17, 0.045], [0.12, -0.23, 0.066], [0.23, -0.25, 0.078], [0.34, -0.225, 0.074], [0.43, -0.18, 0.055], [0.49, -0.13, 0.034]];
  tail.forEach(([up, z, r], i) => b.ball(r, i > 3 ? shade : white, { at: [0, y + up, z], size: [0.92, 1.15, 0.95] }, 12));
};

const waterPavilion = (b: ModelBuilder) => {
  b.box(0.94, 0.04, 0.8, C.stoneDark, { at: [0, 0.02, 0] });
  b.box(0.88, 0.03, 0.74, C.stoneLight, { at: [0, 0.05, 0] });
  [-1, 1].forEach(x => [-1, 1].forEach(z => {
    b.box(0.1, 0.05, 0.1, C.stone, { at: [x * 0.34, 0.085, z * 0.25] });
    b.box(0.055, 0.68, 0.055, C.hinoki, { at: [x * 0.335, 0.42, z * 0.245], turn: [z * -0.03, 0, x * 0.03] });
    b.box(0.1, 0.045, 0.06, C.hinokiLight, { at: [x * 0.32, 0.725, z * 0.24] });
  }));
  [-1, 1].forEach(z => {
    b.box(0.82, 0.05, 0.05, C.hinoki, { at: [0, 0.765, z * 0.24] });
    b.box(0.74, 0.03, 0.03, C.hinokiDark, { at: [0, 0.66, z * 0.24] });
  });
  [-1, 1].forEach(x => b.box(0.05, 0.05, 0.6, C.hinoki, { at: [x * 0.33, 0.765, 0] }));

  // 水盤と柄杓、注ぎ口の竹
  b.box(0.54, 0.22, 0.32, C.stoneDark, { at: [0, 0.17, 0] });
  b.box(0.58, 0.035, 0.36, C.stone, { at: [0, 0.285, 0] });
  b.box(0.48, 0.012, 0.26, C.water, { at: [0, 0.302, 0] });
  b.box(0.3, 0.004, 0.012, '#c8edf0', { at: [-0.03, 0.31, 0.06] });
  b.box(0.18, 0.004, 0.01, '#c8edf0', { at: [0.08, 0.31, -0.05] });
  b.box(0.05, 0.004, 0.36, '#93b768', { at: [0.13, 0.33, 0] });
  b.box(0.05, 0.004, 0.36, '#93b768', { at: [-0.13, 0.33, 0] });
  b.limb([-0.27, 0.47, -0.02], [-0.17, 0.43, 0], 0.018, 0.018, '#93b768');
  b.limb([-0.27, 0.3, -0.02], [-0.27, 0.49, -0.02], 0.02, 0.02, '#7fa553');
  b.cylinder(0.007, 0.009, 0.11, '#c8edf0', { at: [-0.165, 0.375, 0] }, 6);
  [-0.05, 0.07].forEach(x => {
    b.limb([x, 0.345, 0.2], [x, 0.345, -0.1], 0.008, 0.008, C.hinokiLight);
    b.cylinder(0.034, 0.03, 0.046, C.hinokiLight, { at: [x, 0.35, -0.11] }, 10);
    b.cylinder(0.027, 0.027, 0.006, C.water, { at: [x, 0.372, -0.11] }, 10);
  });
  shrineRoof(b, { span: 0.9, length: 0.98, height: 0.3, y: 0.82 });
  shimenawa(b, 0.6, 0.735, 0.275, 0.026);
};

const archBridge = (b: ModelBuilder) => {
  const steps = 15;
  const along = (t: number) => ({
    z: (t - 0.5) * 1.0,
    y: Math.sin(t * Math.PI) * 0.27 + 0.05,
    slope: -Math.atan(Math.cos(t * Math.PI) * 0.85),
  });
  for (let i = 0; i < steps; i += 1) {
    const { z, y, slope } = along(i / (steps - 1));
    b.box(0.54, 0.028, 0.082, i % 2 ? C.hinokiLight : C.hinoki, { at: [0, y + 0.01, z], turn: [slope, 0, 0], snow: true, ground: true });
    [-1, 1].forEach(side => {
      b.box(0.045, 0.07, 0.096, C.vermilionDark, { at: [side * 0.262, y - 0.02, z], turn: [slope, 0, 0], ground: true });
      b.box(0.04, 0.036, 0.096, C.vermilion, { at: [side * 0.27, y + 0.24, z], turn: [slope, 0, 0] });
      b.box(0.022, 0.022, 0.096, C.vermilion, { at: [side * 0.27, y + 0.145, z], turn: [slope, 0, 0] });
      if (i % 2 === 1) b.box(0.026, 0.22, 0.026, C.vermilion, { at: [side * 0.27, y + 0.12, z], ground: true });
    });
  }
  // 擬宝珠のついた親柱
  [0, 0.5, 1].forEach(t => [-1, 1].forEach(side => {
    const { y, z } = along(t);
    b.cylinder(0.034, 0.036, 0.34, C.vermilion, { at: [side * 0.27, y + 0.15, z], ground: true }, 12);
    b.cylinder(0.038, 0.038, 0.024, C.gold, { at: [side * 0.27, y + 0.325, z] }, 12);
    b.ball(0.038, C.gold, { at: [side * 0.27, y + 0.362, z] }, 10);
    b.add(new THREE.ConeGeometry(0.018, 0.05, 8), C.gold, { at: [side * 0.27, y + 0.405, z], smooth: true });
  }));
  [0.25, 0.75].forEach(t => [-1, 1].forEach(side => {
    const { y, z } = along(t);
    b.cylinder(0.03, 0.034, y + 0.2, C.vermilionDark, { at: [side * 0.2, (y - 0.2) / 2, z], ground: true }, 10);
  }));
};

interface Hall {
  w: number;
  d: number;
  wall: number;
  roofHeight: number;
  post: string;
  /** 壁のない舞台 */
  open?: boolean;
  crest?: boolean;
}

/** 本殿と神楽殿に共通する、高床の社 */
const hall = (b: ModelBuilder, o: Hall) => {
  const floor = 0.22;
  const top = floor + o.wall;
  b.box(o.w + 0.34, 0.04, o.d + 0.34, C.stoneDark, { at: [0, 0.02, 0] });
  b.box(o.w + 0.28, 0.04, o.d + 0.28, C.stoneLight, { at: [0, 0.055, 0] });
  [-1, 0, 1].forEach(x => [-1, 1].forEach(z => {
    b.cylinder(0.044, 0.05, 0.03, C.stone, { at: [x * (o.w / 2), 0.09, z * (o.d / 2)] }, 10);
    if (x === 0 && z === 1) return;
    b.cylinder(0.03, 0.03, top - 0.08, o.post, { at: [x * (o.w / 2), (top + 0.08) / 2, z * (o.d / 2)] }, 12);
    b.box(0.09, 0.028, 0.09, C.hinokiLight, { at: [x * (o.w / 2), top - 0.015, z * (o.d / 2)] });
  }));

  // 縁側と高欄
  b.box(o.w + 0.2, 0.032, o.d + 0.2, C.hinoki, { at: [0, floor, 0.02] });
  b.box(o.w + 0.22, 0.02, o.d + 0.22, C.hinokiDark, { at: [0, floor - 0.024, 0.02] });
  const edge = o.w / 2 + 0.085;
  const face = o.d / 2 + 0.105;
  [-1, 1].forEach(side => {
    [0.045, 0.1].forEach((h, i) => {
      b.box(0.018, 0.018, o.d + 0.18, o.post, { at: [side * edge, floor + h + 0.016, 0.02] });
      b.box(edge - 0.19, 0.018, 0.018, o.post, { at: [side * (edge + 0.19) / 2, floor + h + 0.016, face] });
      if (i) b.ball(0.02, C.gold, { at: [side * 0.19, floor + 0.155, face] }, 8);
    });
    [-1, 0, 1].forEach(t => b.box(0.022, 0.12, 0.022, o.post, { at: [side * edge, floor + 0.06, 0.02 + t * (o.d / 2 + 0.085)] }));
    b.box(0.024, 0.13, 0.024, o.post, { at: [side * 0.19, floor + 0.065, face] });
    b.ball(0.02, C.gold, { at: [side * edge, floor + 0.14, face] }, 8);
  });

  if (o.open) {
    b.box(o.w - 0.04, o.wall, 0.025, C.hinokiLight, { at: [0, floor + o.wall / 2, -o.d / 2 + 0.02] });
    // 松を描いた鏡板
    b.limb([-0.05, floor + 0.05, -o.d / 2 + 0.04], [0.03, floor + 0.24, -o.d / 2 + 0.04], 0.018, 0.012, C.bark);
    [[-0.1, 0.2, 0.09], [0.08, 0.27, 0.1], [-0.02, 0.33, 0.08]].forEach(([x, y, r]) =>
      b.ball(r as number, '#3f8a5f', { at: [x as number, floor + (y as number), -o.d / 2 + 0.035], size: [1, 0.42, 0.12] }, 10)
    );
  } else {
    b.box(o.w - 0.05, o.wall, o.d - 0.05, C.plaster, { at: [0, floor + o.wall / 2, 0] });
    [0.1, 0.62, 0.94].forEach(t => {
      b.box(o.w + 0.012, 0.026, o.d + 0.012, o.post, { at: [0, floor + o.wall * t, 0] });
    });
    // 格子戸。内側の灯りが透ける
    const doorWidth = o.w * 0.5;
    const doorHeight = o.wall * 0.74;
    const doorY = floor + 0.02 + doorHeight / 2;
    const z = o.d / 2 + 0.006;
    b.box(doorWidth, doorHeight, 0.012, C.lamp, { at: [0, doorY, z], glow: true });
    [-1, 1].forEach(side => b.box(0.026, doorHeight + 0.03, 0.03, C.timber, { at: [side * doorWidth / 2, doorY, z + 0.008] }));
    b.box(doorWidth + 0.03, 0.026, 0.03, C.timber, { at: [0, doorY + doorHeight / 2, z + 0.008] });
    b.box(0.02, doorHeight, 0.026, C.timber, { at: [0, doorY, z + 0.01] });
    for (let i = 1; i < 8; i += 1) if (i !== 4) b.box(0.007, doorHeight, 0.016, C.timber, { at: [(i / 8 - 0.5) * doorWidth, doorY, z + 0.008] });
    for (let i = 1; i < 6; i += 1) b.box(doorWidth, 0.007, 0.016, C.timber, { at: [0, doorY + (i / 6 - 0.5) * doorHeight, z + 0.008] });
    b.box(doorWidth, doorHeight * 0.24, 0.02, C.hinokiDark, { at: [0, floor + 0.02 + doorHeight * 0.12, z + 0.008] });
  }

  [0, 1, 2, 3].forEach(i => b.box(0.36, 0.034, 0.07, i % 2 ? C.hinoki : C.hinokiLight, { at: [0, floor - 0.025 - i * 0.045, face + 0.035 + i * 0.05] }));
  [-1, 1].forEach(side => b.limb([side * 0.19, floor + 0.12, face], [side * 0.19, 0.17, face + 0.2], 0.01, 0.01, o.post));

  b.box(o.w + 0.1, 0.045, o.d + 0.08, o.post, { at: [0, top + 0.012, 0] });
  b.box(o.w + 0.13, 0.014, o.d + 0.11, C.gold, { at: [0, top + 0.04, 0] });
  const span = o.d + 0.4;
  shrineRoof(b, {
    span,
    length: o.w + 0.36,
    height: o.roofHeight,
    y: top + 0.075,
    front: span / 2 + (o.open ? 0 : 0.14),
    gable: o.post === C.vermilion ? C.vermilion : C.hinokiLight,
    crest: o.crest,
  });
  return top;
};

/** 鈴と、五色をねじった鈴緒 */
const bell = (b: ModelBuilder, y: number, z: number) => {
  b.ball(0.04, C.gold, { at: [0, y, z] }, 12);
  b.cylinder(0.042, 0.042, 0.008, '#b9862a', { at: [0, y, z] }, 12);
  for (let i = 0; i < 9; i += 1) b.ball(0.016, [C.vermilion, C.white, '#5f4b9a'][i % 3] as string, { at: [0, y - 0.045 - i * 0.022, z], size: [1, 0.9, 1], ground: true }, 7);
  b.cylinder(0.012, 0.028, 0.05, C.vermilion, { at: [0, y - 0.26, z] }, 8);
};

const offeringBox = (b: ModelBuilder, z: number) => {
  b.box(0.25, 0.09, 0.11, C.timber, { at: [0, 0.12, z] });
  b.box(0.27, 0.014, 0.13, C.hinokiDark, { at: [0, 0.17, z] });
  for (let i = 0; i < 6; i += 1) b.box(0.24, 0.012, 0.007, C.hinokiLight, { at: [0, 0.18, z - 0.045 + i * 0.018] });
  b.ball(0.02, C.gold, { at: [0, 0.12, z + 0.053], size: [1, 1, 0.3] }, 8);
};

const BUILDERS: Record<BasicPartId, (b: ModelBuilder) => void> = {
  'path-1': b => {
    const random = createRandom(3);
    const tones = ['#cfcabb', '#beb9a9', '#d9d4c6', '#c7c2b1', '#d2ccbb'];
    // 目地をずらして並べた切石
    const rows: number[][] = [[0.34, 0.66], [0.52, 0.48], [0.28, 0.44, 0.28], [0.6, 0.4]];
    rows.forEach((widths, row) => {
      let x = -0.49;
      widths.forEach((width, i) => {
        const w = width * 0.98;
        const h = 0.034 + random() * 0.012;
        b.box(w - 0.022, h, 0.228, tones[(row * 2 + i) % tones.length] as string, {
          at: [x + w / 2, h / 2, -0.37 + row * 0.247],
          ground: true,
        });
        x += w;
      });
    });
    for (let i = 0; i < 5; i += 1) {
      b.ball(0.018 + random() * 0.014, C.moss, { at: [(random() - 0.5) * 0.9, 0.022, -0.247 + (i % 3) * 0.247], size: [1.8, 0.5, 0.8], ground: true }, 6);
    }
  },
  'water-1': b => {
    b.box(1, 0.02, 1, C.water, { at: [0, -0.075, 0], ground: true });
    // 光の筋
    [[-0.2, 0.2, 0.3], [0.2, -0.24, 0.24], [-0.26, -0.12, 0.14], [0.1, 0.04, 0.18]].forEach(([x, z, w]) =>
      b.box(w as number, 0.004, 0.014, '#a9dfe6', { at: [x as number, -0.063, z as number], ground: true })
    );
    // 睡蓮
    [[0.27, 0.24, 0.085], [0.14, 0.33, 0.06], [-0.3, -0.29, 0.07]].forEach(([x, z, r], i) =>
      b.add(new THREE.CircleGeometry(r as number, 14, 0.3, TAU - 0.6), i % 2 ? '#7cbb6c' : '#5da35c', { at: [x as number, -0.058, z as number], turn: [-Math.PI / 2, 0, i * 2], ground: true })
    );
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * TAU;
      b.ball(0.026, i % 2 ? '#fbd3de' : '#f3a8bf', { at: [0.27 + Math.cos(a) * 0.026, -0.03, 0.24 + Math.sin(a) * 0.026], size: [0.55, 1.2, 0.55], turn: [Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5], ground: true }, 7);
    }
    b.ball(0.014, C.gold, { at: [0.27, -0.02, 0.24], ground: true }, 6);
    // 錦鯉
    [[-0.08, -0.02, 0.6, '#fbf4ea', '#e2512f'], [0.16, -0.12, 2.5, '#ef7b3a', '#fbf4ea']].forEach(([x, z, turn, body, spot]) => {
      const a = turn as number;
      const put = (forward: number): Vec3 => [(x as number) + Math.sin(a) * forward, -0.066, (z as number) + Math.cos(a) * forward];
      b.ball(0.034, body as string, { at: put(0), size: [0.8, 0.42, 2.2], turn: [0, a, 0], ground: true }, 10);
      b.ball(0.022, spot as string, { at: put(0.03).map((n, i) => (i === 1 ? n + 0.006 : n)) as Vec3, size: [0.85, 0.5, 1.1], turn: [0, a, 0], ground: true }, 8);
      b.add(new THREE.ConeGeometry(0.03, 0.06, 4), spot as string, { at: put(-0.09), size: [1, 1, 0.3], turn: [Math.PI / 2, 0, -a], ground: true });
    });
  },
  'sakura-1': b => roundTree(b, LEAVES.sakura, 21, [0.075, 0.085]),
  'maple-1': b => roundTree(b, LEAVES.maple, 34, [0.075, 0.1]),
  'pine-1': pine,
  'cedar-1': b => cedar(b),
  'bamboo-1': bamboo,
  'sakura-2': b => {
    greatTree(b, 1.5, (tree, isInner) => roundTree(tree, LEAVES.sakura, isInner ? 22 : 21, [0.055, 0.062]));
    trunkRope(b, 0.17, 0.36, 0.02);
  },
  'maple-2': b => {
    greatTree(b, 1.5, (tree, isInner) => roundTree(tree, LEAVES.maple, isInner ? 35 : 34, [0.055, 0.074]));
    trunkRope(b, 0.17, 0.36, 0.02);
  },
  'pine-2': b => {
    greatTree(b, 1.42, pine);
    trunkRope(b, 0.21, 0.32, -0.04);
  },
  'cedar-2': b => {
    greatTree(b, 1.45, tree => cedar(tree));
    trunkRope(b, 0.15, 0.38);
  },
  'bamboo-2': b => {
    greatTree(b, 1.28, bamboo);
    // 四つ目垣
    [-1, 1].forEach(z => {
      [-0.4, -0.2, 0, 0.2, 0.4].forEach(x => b.cylinder(0.016, 0.018, 0.34, '#c9b06a', { at: [x, 0.17, z * 0.44] }));
      [0.12, 0.26].forEach(y => b.cylinder(0.013, 0.013, 0.92, '#b89c56', { at: [0, y, z * 0.44], turn: [0, 0, Math.PI / 2] }));
    });
  },
  'lantern-stone': stoneLantern,
  'lantern-1': paperLantern,
  'flag-1': b => {
    [-0.2, 0.22].forEach((x, i) => {
      const cloth = i ? C.plaster : C.vermilion;
      const mark = i ? C.vermilion : C.plaster;
      b.cylinder(0.05, 0.06, 0.05, C.stone, { at: [x - 0.1, 0.025, 0] }, 10);
      b.cylinder(0.013, 0.017, 1.2, '#8fae5e', { at: [x - 0.1, 0.6, 0] }, 8);
      b.ball(0.024, C.gold, { at: [x - 0.1, 1.21, 0] }, 8);
      b.box(0.25, 0.016, 0.016, C.timber, { at: [x + 0.01, 1.12, 0] });
      // 風をはらむ布
      const g = new THREE.BoxGeometry(0.21, 0.82, 0.008, 5, 9, 1);
      const p = g.getAttribute('position');
      const wave = (u: number, v: number) => Math.sin(v * 7 + u * 9 + i) * 0.022 * (0.5 - v);
      for (let k = 0; k < p.count; k += 1) p.setZ(k, p.getZ(k) + wave(p.getX(k), p.getY(k)));
      b.add(g, cloth, { at: [x + 0.018, 0.69, 0] });
      [0.24, 0.1, -0.04, -0.18].forEach(v => {
        b.box(0.1, 0.018, 0.016, mark, { at: [x + 0.018, 0.69 + v + 0.035, wave(0, v)] });
        b.box(0.02, 0.09, 0.016, mark, { at: [x + 0.018, 0.69 + v, wave(0, v)] });
        b.box(0.075, 0.016, 0.016, mark, { at: [x + 0.018, 0.69 + v - 0.012, wave(0, v)] });
      });
      [0.38, -0.36].forEach(v => b.box(0.2, 0.026, 0.014, mark, { at: [x + 0.018, 0.69 + v, wave(0, v)] }));
    });
  },
  'rock-1': b => {
    const random = createRandom(8);
    b.blob(0.27, C.stoneDark, random, { at: [-0.09, 0.17, -0.02], size: [1.05, 1.1, 0.88], snow: true }, 2);
    b.blob(0.16, C.stone, random, { at: [0.23, 0.09, 0.1], size: [1.1, 0.9, 1], snow: true }, 2);
    b.blob(0.09, C.stoneLight, random, { at: [0.02, 0.05, 0.28], size: [1.2, 0.8, 1], snow: true }, 1);
    const moss: LeafColors = ['#55783a', '#7d9f4d', '#a9c46c'];
    b.leaves([-0.1, 0.36, -0.02], [0.19, 0.07, 0.16], { count: 90, leaf: [0.035, 0.045], colors: moss, random });
    b.leaves([0.22, 0.17, 0.1], [0.11, 0.05, 0.1], { count: 45, leaf: [0.03, 0.04], colors: moss, random });
    b.leaves([-0.3, 0.05, 0.2], [0.1, 0.07, 0.09], { count: 40, leaf: [0.05, 0.08], colors: LEAVES.shrub, random });
  },
  'flower-1': b => {
    const random = createRandom(17);
    b.leaves([0, 0.16, 0], [0.34, 0.2, 0.31], { count: 150, leaf: [0.09, 0.13], colors: LEAVES.shrub, random });
    const tones: LeafColors[] = [
      ['#5b6cc4', '#8f9fe4', '#cdd6fb'],
      ['#8469c0', '#b096dd', '#e2d3f6'],
      ['#4a8bc9', '#83b8e6', '#cbe6fa'],
      ['#b26bbd', '#d59edb', '#f5dbf5'],
    ];
    const heads: Vec3[] = [[0, 0.38, 0.02], [0.23, 0.3, 0.12], [-0.24, 0.31, 0.1], [0.12, 0.31, -0.23], [-0.13, 0.33, -0.2], [0.02, 0.26, 0.29], [0.3, 0.2, -0.08], [-0.31, 0.19, -0.05]];
    heads.forEach((at, i) =>
      b.leaves(at, [0.1, 0.082, 0.1], { count: 62, leaf: [0.036, 0.036], colors: tones[i % 4] as LeafColors, random, core: 0.9, snow: 0.5 })
    );
  },
  'ema-1': b => {
    const random = createRandom(9);
    [-1, 1].forEach(x => {
      b.box(0.1, 0.04, 0.14, C.stone, { at: [x * 0.38, 0.02, 0] });
      b.box(0.05, 0.74, 0.05, C.timber, { at: [x * 0.38, 0.4, 0] });
    });
    [0.24, 0.42, 0.62].forEach(y => b.box(0.8, 0.026, 0.032, C.timber, { at: [0, y + 0.08, 0] }));
    [0.15, 0.33, 0.52].forEach((y, row) =>
      [-0.29, -0.175, -0.06, 0.06, 0.175, 0.29].forEach((x, i) => {
        const tilt = (random() - 0.5) * 0.3;
        const z = 0.03 + random() * 0.016;
        const pick = (row + i) % 3;
        // 屋根形の板と、赤い紐、筆のあと
        b.box(0.098, 0.066, 0.012, pick ? C.hinokiLight : C.hinoki, { at: [x, y + 0.042, z], turn: [0, 0, tilt] });
        b.add(new THREE.CylinderGeometry(0.056, 0.056, 0.012, 3), C.hinokiLight, { at: [x, y + 0.083, z], size: [1, 1, 0.55], turn: [Math.PI / 2, 0, tilt + Math.PI] });
        b.box(0.008, 0.04, 0.008, C.vermilion, { at: [x, y + 0.11, z] });
        if (pick === 1) b.ball(0.018, C.vermilion, { at: [x, y + 0.045, z + 0.006], size: [1, 1, 0.3] }, 8);
        else [-0.02, 0, 0.02].forEach(dx => b.box(0.006, 0.036, 0.004, C.ink, { at: [x + dx, y + 0.043, z + 0.007], turn: [0, 0, tilt] }));
      })
    );
    shrineRoof(b, { span: 0.4, length: 0.98, height: 0.17, y: 0.79 });
  },
  'musubi-1': b => {
    const random = createRandom(13);
    [-1, 1].forEach(x => {
      b.cylinder(0.05, 0.06, 0.04, C.stone, { at: [x * 0.36, 0.02, 0] }, 10);
      b.cylinder(0.026, 0.028, 0.7, C.vermilion, { at: [x * 0.36, 0.37, 0], ground: true }, 12);
      b.ball(0.034, C.gold, { at: [x * 0.36, 0.745, 0] }, 10);
    });
    b.box(0.78, 0.034, 0.04, C.vermilion, { at: [0, 0.68, 0], snow: true });
    [0.2, 0.36, 0.52].forEach(y => {
      b.cylinder(0.007, 0.007, 0.72, C.rope, { at: [0, y + 0.05, 0], turn: [0, 0, Math.PI / 2] }, 6);
      for (let i = 0; i < 13; i += 1) {
        const x = -0.31 + i * 0.052 + (random() - 0.5) * 0.012;
        const tilt = (random() - 0.5) * 0.5;
        const paper = i % 5 === 2 ? '#fbdede' : '#fffdf7';
        b.ball(0.017, paper, { at: [x, y + 0.05, 0.004], size: [0.9, 1, 1.1], ground: true }, 6);
        [-1, 1].forEach(side => b.box(0.017, 0.07 + random() * 0.03, 0.006, paper, { at: [x + side * 0.012, y + 0.004, side * 0.012], turn: [0, side * 0.4, tilt + side * 0.2], ground: true }));
      }
    });
  },
  'torii-1': b => torii(b, 1.08),
  'temizu-1': waterPavilion,
  'komainu-1': guardian,
  'bridge-1': archBridge,
  'fox-1': fox,
  'kagura-1': b => {
    const top = hall(b, { w: 0.64, d: 0.52, wall: 0.44, roofHeight: 0.36, post: C.vermilion, open: true });
    // 三つ巴の太鼓
    b.cylinder(0.075, 0.075, 0.09, C.vermilionDark, { at: [0.17, 0.36, -0.04], turn: [Math.PI / 2, 0, 0] }, 16);
    b.cylinder(0.068, 0.068, 0.1, C.plaster, { at: [0.17, 0.36, -0.04], turn: [Math.PI / 2, 0, 0] }, 16);
    [0, 1, 2].forEach(i => b.ball(0.02, C.ink, { at: [0.17 + Math.cos((i / 3) * TAU) * 0.028, 0.36 + Math.sin((i / 3) * TAU) * 0.028, 0.012], size: [1, 1, 0.2] }, 8));
    b.box(0.13, 0.04, 0.09, C.timber, { at: [0.17, 0.265, -0.04] });
    [-1, 1].forEach(x => {
      b.ball(0.05, '#ffd9a0', { at: [x * 0.33, top - 0.1, 0.33], size: [1, 1.2, 1], glow: true }, 12);
      [-0.055, 0.055].forEach(y => b.cylinder(0.026, 0.026, 0.014, C.ink, { at: [x * 0.33, top - 0.1 + y, 0.33] }, 10));
      b.light(x * 0.33, top - 0.1, 0.33);
    });
    shimenawa(b, 0.52, top - 0.01, 0.3, 0.026);
  },
  'senbon-1': b => [-0.4, -0.2, 0, 0.2, 0.4].forEach(z => torii(b, 0.86, z, false)),
  'goshinboku-1': b => {
    cedar(b, 1.55);
    b.cylinder(0.15, 0.2, 0.7, C.bark, { at: [0, 0.35, 0] }, 14);
    for (let i = 0; i < 9; i += 1) {
      const a = (i / 9) * TAU;
      b.limb([Math.cos(a) * 0.17, 0.02, Math.sin(a) * 0.17], [Math.cos(a) * 0.14, 0.68, Math.sin(a) * 0.14], 0.028, 0.02, C.barkDark);
    }
    trunkRope(b, 0.195, 0.47);
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * TAU + 0.2;
      shide(b, Math.sin(a) * 0.232, 0.45, Math.cos(a) * 0.232, 1.15, a);
    }
  },
};

export const buildPart = (id: PartId, season: Season): ModelBuilder => {
  const builder = new ModelBuilder(season === 'winter');
  const shrine = getGreatShrine(id);
  if (shrine) drawYashiro(builder, shrine);
  else BUILDERS[id as BasicPartId](builder);
  return builder;
};

/** 境内の中心。土地が広がると社も立派になる */
export const buildHonden = (radius: number, season: Season): ModelBuilder => {
  const b = new ModelBuilder(season === 'winter');
  if (radius <= 2) {
    // 石積みの上の小さな祠
    b.box(0.8, 0.07, 0.76, C.stoneDark, { at: [0, 0.035, 0] });
    b.box(0.68, 0.08, 0.64, C.stone, { at: [0, 0.11, 0] });
    b.box(0.58, 0.05, 0.52, C.stoneLight, { at: [0, 0.175, -0.01] });
    b.box(0.46, 0.04, 0.42, C.hinokiDark, { at: [0, 0.22, -0.01] });
    b.box(0.36, 0.36, 0.28, C.hinokiLight, { at: [0, 0.42, -0.03] });
    [-1, 1].forEach(x => {
      b.box(0.034, 0.38, 0.034, C.hinokiDark, { at: [x * 0.18, 0.42, 0.11] });
      // 榊と白い瓶子
      b.cylinder(0.018, 0.024, 0.06, C.white, { at: [x * 0.24, 0.23, 0.2] }, 10);
      b.leaves([x * 0.24, 0.31, 0.2], [0.05, 0.065, 0.05], { count: 26, leaf: [0.03, 0.06], colors: LEAVES.shrub, random: createRandom(6) });
    });
    b.box(0.22, 0.27, 0.012, C.lamp, { at: [0, 0.4, 0.116], glow: true });
    [-0.11, 0, 0.11].forEach(x => b.box(0.014, 0.28, 0.02, C.timber, { at: [x, 0.4, 0.124] }));
    [-0.073, -0.037, 0.037, 0.073].forEach(x => b.box(0.006, 0.27, 0.014, C.timber, { at: [x, 0.4, 0.122] }));
    [0.28, 0.34, 0.4, 0.46, 0.53].forEach(y => b.box(0.23, 0.007, 0.014, C.timber, { at: [0, y, 0.122] }));
    shrineRoof(b, { span: 0.58, length: 0.66, height: 0.26, y: 0.64, z: -0.03, front: 0.38, crest: true });
    shimenawa(b, 0.4, 0.61, 0.21, 0.028);
    b.light(0, 0.42, 0.24);
    return b;
  }
  const grand = radius >= 5;
  const size = grand ? { w: 0.76, d: 0.56, wall: 0.48, roofHeight: 0.54 } : { w: 0.62, d: 0.48, wall: 0.42, roofHeight: 0.44 };
  const top = hall(b, { ...size, post: grand ? C.vermilion : C.hinokiDark, crest: true });
  const porch = size.d / 2 + 0.19;
  shimenawa(b, size.w * 0.86, top + 0.0, porch, 0.032);
  bell(b, top - 0.06, porch - 0.05);
  offeringBox(b, porch + 0.17);
  b.light(0, 0.44, porch);
  return b;
};
