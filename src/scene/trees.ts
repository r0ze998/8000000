// 祈りで育つ木。種（たね）から枝ぶりを決めるので、1本ごとに姿が違う。
// 種と少数の値で木を決める考え方は ez-tree にならい、枝の組み方は木ごとに書き分けている

import * as THREE from 'three';
import { isGreatTree, TREE_STAGES, TreeLook } from '../constants/trees';
import { TreeSpecies } from '../types';
import { ModelBuilder } from './modelBuilder';
import { createRandom } from './noise';

type Vec3 = [number, number, number];
type LeafColors = [string, string, string];

/** 1本を描くときの条件 */
interface Growth {
  random: () => number;
  /** 背の高さ。1 がふつう */
  tall: number;
  variety: number;
  /** 大木の一部として描く。幹が離れないよう、傾きを抑える */
  isJoined: boolean;
}

/** 根元に近い、縄を巻く高さの幹 */
interface Trunk {
  x: number;
  z: number;
  radius: number;
}

type Draw = (b: ModelBuilder, growth: Growth) => Trunk;

const TAU = Math.PI * 2;
const BARK = '#6d4a35';
const BARK_DARK = '#543726';
const ROPE = ['#ecd9a6', '#cfb679'] as const;

const between = (random: () => number, low: number, high: number) => low + (high - low) * random();
const mix = (a: Vec3, b: Vec3, t: number): Vec3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const polar = (angle: number, radius: number, y: number, from: Vec3 = [0, 0, 0]): Vec3 => [
  from[0] + Math.cos(angle) * radius,
  y,
  from[2] + Math.sin(angle) * radius
];

const roots = (b: ModelBuilder, count: number, reach: number, thick: number, start: number, color = BARK_DARK) => {
  for (let i = 0; i < count; i += 1) {
    const at = polar(start + (i / count) * TAU, reach, -0.01);
    b.limb([0, thick * 1.7, 0], at, thick, thick * 0.4, color);
  }
};

/** 根元に落ちた花びらと葉 */
const litter = (b: ModelBuilder, colors: string[], random: () => number, count = 16) => {
  for (let i = 0; i < count; i += 1) {
    const a = random() * TAU;
    b.add(new THREE.CircleGeometry(0.018 + random() * 0.012, 4), colors[i % colors.length] as string, {
      at: polar(a, 0.16 + random() * 0.3, 0.012),
      turn: [-Math.PI / 2, 0, a],
      ground: true,
      birth: 0.8
    });
  }
};

/** 途中で曲がる枝 */
const bough = (b: ModelBuilder, from: Vec3, to: Vec3, thick: number, bend: number, color: string, birth: number) => {
  const middle = mix(from, to, 0.5);
  middle[1] += bend;
  b.limb(from, middle, thick, thick * 0.72, color, { birth });
  b.limb(mix(from, middle, 0.97), to, thick * 0.74, thick * 0.4, color, { birth: birth + 0.05 });
};

interface Broadleaf {
  colors: LeafColors;
  leaf: [number, number];
  bark?: string;
  /** 茂みの縦のつぶれ具合 */
  flat?: number;
  /** 茂みに混ぜる、色の違う葉 */
  accent?: LeafColors;
}

/** 枝分かれした幹に、葉の茂みを重ねる木。枝の数、向き、長さが1本ごとに違う */
const broadleaf = (b: ModelBuilder, { random, tall, isJoined }: Growth, style: Broadleaf): Trunk => {
  const { colors, leaf, bark = BARK, flat = 1, accent } = style;
  const fork: Vec3 = polar(random() * TAU, between(random, 0.02, isJoined ? 0.04 : 0.1), between(random, 0.29, 0.38) * tall);
  const turn = random() * TAU;
  b.limb([0, 0, 0], fork, 0.105, 0.07, bark);
  roots(b, 4, 0.17, 0.05, turn);

  const limbs = 3 + Math.floor(random() * 2.4);
  const canopies: Array<[Vec3, Vec3, number]> = [];
  const top = between(random, 0.94, 1.08) * tall;
  const crown: Vec3 = [fork[0] * 1.6 + between(random, -0.05, 0.05), top, fork[2] * 1.6 + between(random, -0.05, 0.05)];
  b.limb(mix([0, 0, 0], fork, 0.95), mix(fork, crown, 0.82), 0.06, 0.026, bark, { birth: 0.12 });
  for (let i = 0; i < limbs; i += 1) {
    const angle = turn + ((i + between(random, -0.24, 0.24)) / limbs) * TAU;
    const reach = between(random, 0.25, 0.35);
    const end = polar(angle, reach, between(random, 0.66, 0.86) * tall, fork);
    bough(b, mix([0, 0, 0], fork, 0.94), end, 0.056, between(random, -0.03, 0.05), bark, 0.1 + i * 0.02);
    const size = between(random, 0.23, 0.29) * (limbs > 4 ? 0.92 : 1);
    canopies.push([[end[0], end[1] + 0.05, end[2]], [size, size * 0.76 * flat, size * 0.96], Math.round(460 / limbs)]);
  }
  const broad = between(random, 0.28, 0.35);
  canopies.push([[crown[0], crown[1] - 0.04, crown[2]], [broad, broad * 0.8 * flat, broad], 200]);
  // こずえのふくらみは、偏った所に出る
  const tilt = random() * TAU;
  canopies.push([polar(tilt, 0.13, crown[1] + 0.13 * flat, crown), [0.21, 0.155 * flat, 0.2], 90]);
  canopies.push([polar(tilt + between(random, 2, 4), 0.16, crown[1] + 0.07 * flat, crown), [0.2, 0.15 * flat, 0.2], 85]);
  canopies.forEach(([at, radii, count], i) => {
    const birth = 0.2 + (i / canopies.length) * 0.66;
    b.leaves(at, radii, { count, leaf, colors, random, birth });
    if (accent) {
      b.leaves(at, [radii[0] * 1.05, radii[1] * 1.05, radii[2] * 1.05], {
        count: Math.round(count * 0.2), leaf: [leaf[0] * 0.62, leaf[1]], colors: accent, random, birth, core: 0
      });
    }
  });
  litter(b, colors.slice(1), random);
  return { x: fork[0] * 0.7, z: fork[2] * 0.7, radius: 0.095 };
};

/** 弓なりの枝から、花の糸を垂らす */
const weeping = (b: ModelBuilder, { random, tall, isJoined }: Growth, colors: LeafColors): Trunk => {
  const fork: Vec3 = polar(random() * TAU, between(random, 0.02, isJoined ? 0.04 : 0.09), between(random, 0.5, 0.6) * tall);
  const turn = random() * TAU;
  b.limb([0, 0, 0], fork, 0.1, 0.06, BARK);
  roots(b, 4, 0.16, 0.048, turn);
  const top = fork[1] + 0.38 * tall;
  b.limb(mix([0, 0, 0], fork, 0.95), [fork[0], top - 0.05, fork[2]], 0.055, 0.02, BARK, { birth: 0.1 });
  b.leaves([fork[0], top, fork[2]], [0.25, 0.14, 0.25], { count: 150, leaf: [0.055, 0.075], colors, random, birth: 0.24 });

  const arms = 6 + Math.floor(random() * 2);
  for (let i = 0; i < arms; i += 1) {
    const angle = turn + ((i + between(random, -0.2, 0.2)) / arms) * TAU;
    const reach = between(random, 0.26, 0.38);
    const shoulder = polar(angle, reach * 0.62, top - between(random, 0.02, 0.08), fork);
    const tip = polar(angle, reach, top - between(random, 0.16, 0.24), fork);
    const birth = 0.16 + (i / arms) * 0.3;
    b.limb(mix([0, 0, 0], fork, 1), shoulder, 0.034, 0.02, BARK, { birth });
    b.limb(shoulder, tip, 0.02, 0.01, BARK, { birth: birth + 0.04 });
    b.leaves(mix(shoulder, tip, 0.4), [0.15, 0.085, 0.15], { count: 55, leaf: [0.05, 0.07], colors, random, birth: birth + 0.1 });
    // 枝先ほど長く垂れる
    [0.35, 0.72, 1].forEach((t, k) => {
      const at = mix(shoulder, tip, t);
      const side = (random() - 0.5) * 0.2;
      const x = at[0] - Math.sin(angle) * side;
      const z = at[2] + Math.cos(angle) * side;
      const length = Math.min(at[1] - 0.1, between(random, 0.34, 0.62) * tall * (0.75 + k * 0.16));
      b.leaves([x, at[1] - length / 2, z], [0.05, length / 2, 0.05], {
        count: 40, leaf: [0.036, 0.062], colors, random, birth: Math.min(0.86, birth + 0.26 + k * 0.08), core: 0.4, snow: 0.3
      });
    });
  }
  litter(b, colors.slice(1), random);
  return { x: fork[0] * 0.45, z: fork[2] * 0.45, radius: 0.092 };
};

const SAKURA: LeafColors = ['#dd7f9c', '#f8bccb', '#fff0f3'];
const sakura: Draw = (b, growth) => {
  if (growth.variety === 3) return weeping(b, growth, ['#d9779a', '#f4a9c0', '#ffe0e9']);
  if (growth.variety === 2) return broadleaf(b, growth, { colors: ['#c9507c', '#ee86a8', '#fcc3d3'], leaf: [0.088, 0.092] });
  if (growth.variety === 1) {
    return broadleaf(b, growth, {
      colors: ['#dcaebb', '#fae6ea', '#ffffff'], leaf: [0.072, 0.08], accent: ['#8d4a35', '#b5674a', '#cf8a63'], bark: '#61443a'
    });
  }
  return broadleaf(b, growth, { colors: SAKURA, leaf: [0.075, 0.085] });
};

const MAPLES: LeafColors[] = [
  ['#a5281a', '#e2562b', '#f8a544'],
  ['#4a8a34', '#86bd4b', '#c9e27c'],
  ['#c7832a', '#efb438', '#ffe382'],
  ['#4d1a33', '#8a2b46', '#c4566a']
];
const maple: Draw = (b, growth) =>
  broadleaf(b, growth, { colors: MAPLES[growth.variety] as LeafColors, leaf: [0.075, 0.1], flat: 0.8 });

const PINES: LeafColors[] = [
  ['#1f5540', '#3c8258', '#79b06c'],
  ['#2b5f62', '#4d8f8a', '#93bfae'],
  ['#3a6b34', '#649c49', '#a3c66a'],
  ['#1f5540', '#3c8258', '#79b06c']
];
const RED_BARK = '#a85f3e';

/** 節ごとに向きを変えて登る幹と、枝先に棚のように並ぶ葉 */
const pine: Draw = (b, { random, tall, variety, isJoined }) => {
  const colors = PINES[variety] as LeafColors;
  const isRed = variety === 2;
  const bark = isRed ? RED_BARK : BARK;
  const turn = random() * TAU;
  roots(b, 3, 0.16, 0.045, turn, isRed ? '#7d4630' : BARK_DARK);
  const pads: Array<[Vec3, Vec3, number]> = [];
  const pad = (at: Vec3, size: number, count: number) =>
    pads.push([[at[0], at[1] + 0.055, at[2]], [size, size * 0.38, size * 0.9], count]);

  if (variety === 3) {
    // 低い所で折れて、1方向へ長く伸びる。先は支え木で受ける
    const bend: Vec3 = polar(turn + Math.PI, 0.16, 0.3);
    const back = polar(turn, 0.06, 0.52);
    const end = polar(turn + between(random, -0.2, 0.2), 0.46, 0.42);
    b.limb([0, 0, 0], bend, 0.105, 0.08, bark);
    b.limb(mix([0, 0, 0], bend, 0.95), back, 0.08, 0.058, bark, { birth: 0.1 });
    b.limb(mix(bend, back, 0.95), end, 0.056, 0.026, bark, { birth: 0.18 });
    b.limb(polar(turn, 0.36, 0), polar(turn, 0.36, 0.43), 0.014, 0.014, '#a98556', { birth: 0.3 });
    const high = polar(turn + Math.PI + between(random, -0.5, 0.5), 0.14, 0.78 * tall);
    b.limb(back, high, 0.045, 0.02, bark, { birth: 0.2 });
    pad(end, 0.22, 100);
    pad(polar(turn + 0.5, 0.26, 0.5), 0.2, 85);
    pad(polar(turn - 0.6, 0.24, 0.56), 0.19, 80);
    pad(polar(turn + Math.PI, 0.3, 0.46), 0.18, 75);
    b.limb(bend, polar(turn + Math.PI, 0.3, 0.46), 0.04, 0.018, bark, { birth: 0.22 });
    pad(high, 0.24, 110);
  } else {
    const steps = 3;
    const top = (isRed ? 1.12 : variety === 1 ? 0.86 : 0.98) * tall;
    const sway = (isRed ? 0.05 : 0.13) * (isJoined ? 0.6 : 1);
    let from: Vec3 = [0, 0, 0];
    let thick = 0.1;
    const joints: Vec3[] = [];
    for (let i = 1; i <= steps; i += 1) {
      const to = polar(turn + i * between(random, 2.6, 3.6), i === steps ? sway * 0.3 : sway, (i / steps) * top);
      b.limb(from, to, thick, thick * 0.72, bark, { birth: (i - 1) * 0.1 });
      thick *= 0.74;
      from = mix(from, to, 0.96);
      joints.push(to);
    }
    const arms = variety === 1 ? 5 : isRed ? 4 : 4 + Math.floor(random() * 1.6);
    for (let i = 0; i < arms; i += 1) {
      const t = i / (arms - 1);
      const height = (isRed ? 0.66 + t * 0.24 : 0.46 + t * 0.34) * top;
      const joint = joints[height > top * 0.66 ? 1 : 0] as Vec3;
      const reach = between(random, 0.27, 0.35) * (1 - t * 0.25) * (variety === 1 ? 0.84 : 1);
      const end = polar(turn + i * 2.4 + between(random, -0.35, 0.35), reach, height);
      b.limb([joint[0] * 0.8, height - 0.13, joint[2] * 0.8], end, 0.042, 0.018, bark, { birth: 0.18 + i * 0.04 });
      pad(end, between(random, 0.2, 0.25) * (1 - t * 0.12), 100);
    }
    const crown = joints[steps - 1] as Vec3;
    pad(crown, isRed ? 0.31 : variety === 1 ? 0.21 : 0.26, 135);
  }
  const leaf: [number, number] = variety === 1 ? [0.036, 0.088] : [0.032, 0.13];
  pads.forEach(([at, radii, count], i) =>
    b.leaves(at, radii, { count, leaf, colors, random, birth: 0.28 + (i / pads.length) * 0.58, core: 0.88 })
  );
  return { x: 0, z: 0, radius: 0.11 };
};

const CEDAR: LeafColors = ['#1e4d3b', '#38744f', '#6ba362'];
const CEDARS: LeafColors[] = [CEDAR, CEDAR, ['#4c6b34', '#93a545', '#eedb78'], CEDAR];

/** 円すいに重なる葉。from から to までの高さに並べる */
const tiers = (
  b: ModelBuilder,
  random: () => number,
  center: Vec3,
  { from, to, radius, count, colors, leaf, birth }: { from: number; to: number; radius: number; count: number; colors: LeafColors; leaf: [number, number]; birth: number }
) => {
  for (let i = 0; i < count; i += 1) {
    const t = i / (count - 1);
    const r = radius * Math.pow(1 - t * 0.86, 0.9) * between(random, 0.92, 1.08);
    const lean = 0.03 * (1 - t);
    b.leaves(
      [center[0] + between(random, -lean, lean), from + (to - from) * t, center[2] + between(random, -lean, lean)],
      [r, radius * (0.42 - t * 0.1), r],
      { count: Math.round((135 - t * 80) * Math.min(1, radius / 0.34)), leaf, colors, random, birth: birth + (i / count) * 0.74, snow: 0.6 }
    );
  }
};

/** 杉。scale で大木にも使う */
export const drawCedar = (b: ModelBuilder, scale: number, seed: number) => {
  const random = createRandom(seed);
  const s = (n: number) => n * scale;
  b.limb([0, 0, 0], [0, s(1.5), 0], s(0.095), s(0.02), BARK);
  roots(b, 5, s(0.16), s(0.045), 0);
  tiers(b, random, [0, 0, 0], { from: s(0.5), to: s(1.58), radius: s(0.4), count: 7, colors: CEDAR, leaf: [s(0.05), s(0.13)], birth: 0.12 });
};

const cedar: Draw = (b, { random, tall, variety }) => {
  const colors = CEDARS[variety] as LeafColors;
  if (variety === 3) {
    // 太い株から、何本もの幹が立つ
    b.limb([0, 0, 0], [0, 0.24, 0], 0.16, 0.13, BARK);
    roots(b, 5, 0.22, 0.05, random() * TAU);
    b.blob(0.17, '#7a5640', random, { at: [0, 0.27, 0], size: [1, 0.55, 1], smooth: true });
    const stems = 4 + Math.floor(random() * 2);
    const turn = random() * TAU;
    for (let i = 0; i < stems; i += 1) {
      const angle = turn + (i / stems) * TAU;
      const foot = polar(angle, 0.12, 0.28);
      const height = between(random, 0.95, 1.4) * tall;
      const at = polar(angle, between(random, 0.17, 0.24), 0.5);
      b.limb(foot, at, 0.04, 0.034, BARK, { birth: 0.08 + i * 0.03 });
      b.limb(mix(foot, at, 0.95), [at[0], height, at[2]], 0.033, 0.012, '#8a6448', { birth: 0.12 + i * 0.03 });
      tiers(b, random, at, { from: height * 0.72, to: height + 0.05, radius: 0.16, count: 4, colors, leaf: [0.04, 0.095], birth: 0.2 });
    }
    return { x: 0, z: 0, radius: 0.15 };
  }
  const isPolished = variety === 1;
  const height = (isPolished ? 1.62 : 1.5) * tall;
  const width = between(random, 0.35, 0.43);
  b.limb([0, 0, 0], [0, height, 0], isPolished ? 0.07 : 0.095, 0.02, isPolished ? '#a57c59' : BARK);
  roots(b, 5, isPolished ? 0.12 : 0.16, isPolished ? 0.034 : 0.045, random() * TAU);
  tiers(b, random, [0, 0, 0], {
    from: isPolished ? height * 0.64 : between(random, 0.42, 0.56),
    to: height + 0.08,
    radius: isPolished ? 0.27 : width,
    count: isPolished ? 5 : 6 + Math.floor(random() * 2.4),
    colors,
    leaf: [0.05, 0.13],
    birth: 0.12
  });
  return { x: 0, z: 0, radius: isPolished ? 0.064 : 0.09 };
};

/** 幹の2色、節、葉 */
const BAMBOOS: Array<{ stalk: [string, string]; joint: string; leaf: LeafColors }> = [
  { stalk: ['#8cb65a', '#7cab4f'], joint: '#d7e3a5', leaf: ['#4f8a35', '#86ba4d', '#c3df7c'] },
  { stalk: ['#f0cd5a', '#e2b945'], joint: '#6f9d43', leaf: ['#5d9138', '#97c053', '#d6e88c'] },
  { stalk: ['#9a4f5b', '#7f3f50'], joint: '#d9b0a0', leaf: ['#4c8240', '#7fb056', '#bcd884'] },
  { stalk: ['#3f3a42', '#2f2b34'], joint: '#8d8790', leaf: ['#3f7a36', '#74aa4b', '#b2d376'] }
];

const bamboo: Draw = (b, { random, tall, variety }) => {
  const { stalk, joint: ring, leaf } = BAMBOOS[variety] as typeof BAMBOOS[number];
  const count = 5 + Math.floor(random() * 2.6);
  const turn = random() * TAU;
  for (let i = 0; i < count; i += 1) {
    const birth = i * (0.62 / count);
    const foot = polar(turn + i * 2.4, 0.08 + 0.27 * Math.sqrt((i + 0.4) / count), 0);
    const height = between(random, 0.98, 1.6) * tall;
    const lean: [number, number] = [between(random, -0.1, 0.1), between(random, -0.1, 0.1)];
    const joint = (t: number): Vec3 => [foot[0] + lean[0] * t * t, height * t, foot[2] + lean[1] * t * t];
    const joints = 6;
    for (let k = 0; k < joints; k += 1) {
      b.limb(joint(k / joints), joint((k + 1) / joints), 0.034 - k * 0.003, 0.032 - k * 0.003, stalk[(i + k) % 2] as string, { birth: birth + k * 0.03 });
      if (k > 0) b.cylinder(0.04 - k * 0.003, 0.04 - k * 0.003, 0.014, ring, { at: joint(k / joints), birth: birth + k * 0.03 });
    }
    [0.98, 0.8, 0.62].forEach((t, k) => {
      const at = joint(t);
      const a = random() * TAU;
      b.leaves([at[0] + Math.cos(a) * 0.06 * k, at[1], at[2] + Math.sin(a) * 0.06 * k], [0.17, 0.11, 0.17], {
        count: 34, leaf: [0.034, 0.17], colors: leaf, random, birth: Math.min(0.88, birth + 0.2 + k * 0.05), core: 0, snow: 0.4
      });
    });
  }
  [0.7, 3.4].forEach(a =>
    b.add(new THREE.ConeGeometry(0.035, 0.15, 7), '#a98556', { at: polar(turn + a, 0.15, 0.07), smooth: true })
  );
  return { x: 0, z: 0, radius: 0 };
};

const DRAWS: Record<TreeSpecies, Draw> = { sakura, maple, pine, cedar, bamboo };
/** 大木にしたときの大きさと、縄を巻く高さ */
const GREAT: Record<TreeSpecies, { scale: number; rope: number }> = {
  sakura: { scale: 1.5, rope: 0.36 },
  maple: { scale: 1.5, rope: 0.36 },
  pine: { scale: 1.42, rope: 0.22 },
  cedar: { scale: 1.42, rope: 0.36 },
  bamboo: { scale: 1.28, rope: 0 }
};

/** 幹に巻いた太い縄 */
export const trunkRope = (b: ModelBuilder, radius: number, y: number, x = 0, z = 0) => {
  const beads = 26;
  for (let i = 0; i < beads; i += 1) {
    const a = (i / beads) * TAU;
    b.ball(0.042, ROPE[i % 2] as string, { at: [x + Math.sin(a) * radius, y, z + Math.cos(a) * radius], size: [0.8, 1, 1], turn: [0, a, 0.5] }, 7);
  }
};

const fence = (b: ModelBuilder) =>
  [-1, 1].forEach(z => {
    [-0.4, -0.2, 0, 0.2, 0.4].forEach(x => b.cylinder(0.016, 0.018, 0.34, '#c9b06a', { at: [x, 0.17, z * 0.44] }));
    [0.12, 0.26].forEach(y => b.cylinder(0.013, 0.013, 0.92, '#b89c56', { at: [0, y, z * 0.44], turn: [0, 0, Math.PI / 2] }));
  });

/** 稲妻の形に折った紙 */
export const shide = (b: ModelBuilder, x: number, y: number, z: number, scale = 1, turn = 0) => {
  [0, 1, 2].forEach(i => {
    const shift = (i % 2 ? 0.014 : -0.014) * scale;
    b.box(0.042 * scale, 0.046 * scale, 0.006, '#ffffff', {
      at: [x + Math.cos(turn) * shift, y - (0.03 + i * 0.038) * scale, z - Math.sin(turn) * shift],
      turn: [0, turn, 0.18],
      ground: true
    });
  });
};

const MOSS = ['#5f8a3c', '#7da24a', '#92b558'] as const;

/** 古い木の足もと。太く張り出した根と、苔と、根じめの石 */
const agedFoot = (b: ModelBuilder, random: () => number, radius: number, isBamboo: boolean) => {
  const turn = random() * TAU;
  if (!isBamboo) {
    for (let i = 0; i < 7; i += 1) {
      const angle = turn + ((i + between(random, -0.25, 0.25)) / 7) * TAU;
      const reach = radius + between(random, 0.17, 0.27);
      b.limb(polar(angle, radius * 0.7, radius * 1.5), polar(angle, reach, 0), radius * 0.42, 0.018, BARK_DARK);
    }
  }
  for (let i = 0; i < 9; i += 1) {
    const size = between(random, 0.05, 0.095);
    b.blob(size, MOSS[i % 3] as string, random, {
      at: polar(turn + i * 2.4, isBamboo ? between(random, 0.1, 0.4) : radius + between(random, 0.04, 0.22), 0.005),
      size: [1.2, 0.42, 1.1],
      smooth: true
    });
  }
  [0.4, 2.7, 4.3].forEach((a, i) =>
    b.blob(0.075 - i * 0.012, i % 2 ? '#a7a79c' : '#8f938c', random, { at: polar(turn + a, 0.43, 0.02), size: [1.15, 0.75, 1] })
  );
};

/** 広がった枝を受ける、頬杖の柱 */
const props = (b: ModelBuilder, random: () => number, reach: number, height: number) => {
  const turn = between(random, 0.35, 0.75);
  [turn, turn + 2.3, turn + 4.1].forEach(angle => {
    const foot = polar(angle, 0.47, 0);
    const top = polar(angle, reach, height);
    b.limb(foot, top, 0.022, 0.02, '#b08a5a');
    const [dx, dz] = [-Math.sin(angle) * 0.09, Math.cos(angle) * 0.09];
    b.limb([top[0] - dx, height, top[2] - dz], [top[0] + dx, height, top[2] + dz], 0.021, 0.021, '#8d6b43');
  });
};

/** 神木の足もとを囲む、低い石の玉垣。夜は四隅に灯りがともる */
const sacredFence = (b: ModelBuilder) => {
  const reach = 0.46;
  [0, 1, 2, 3].forEach(side => {
    const turn = side * (Math.PI / 2);
    const place = (along: number, y: number): Vec3 => [
      Math.cos(turn) * reach - Math.sin(turn) * along,
      y,
      Math.sin(turn) * reach + Math.cos(turn) * along
    ];
    // 正面は、手を合わせに寄れるように開けておく
    const posts = side === 1 ? [-0.3, 0.3] : [-0.3, -0.15, 0, 0.15, 0.3];
    posts.forEach(along => b.box(0.05, 0.17, 0.05, '#c9c5b8', { at: place(along, 0.085), snow: true }));
    if (side !== 1) b.box(0.035, 0.035, 0.9, '#b7b3a6', { at: place(0, 0.12), turn: [0, -turn, 0] });
    const corner = place(reach, 0);
    b.box(0.08, 0.24, 0.08, '#d6d2c5', { at: [corner[0], 0.12, corner[2]], snow: true });
    b.ball(0.03, '#ffe3a3', { at: [corner[0], 0.275, corner[2]], glow: true }, 8);
    b.light(corner[0], 0.3, corner[2]);
  });
};

/** 段階の間も、祈った日ごとに少しずつ大きくなる */
const getSize = (growth: number): number => {
  const [young, full, great, old, sacred] = TREE_STAGES.map(stage => stage.growth) as [number, number, number, number, number];
  const ease = (from: number, to: number, a: number, b: number) => a + (b - a) * Math.min(1, (growth - from) / (to - from));
  if (growth < full) return ease(young, full, 0.66, 1);
  if (growth < great) return ease(full, great, 1, 1.22);
  if (growth < old) return ease(great, old, 1, 1.1);
  return ease(old, sacred * 2, 1.1, 1.2);
};

export const drawTree = (b: ModelBuilder, look: TreeLook) => {
  const { species, variety, height, seed, growth } = look;
  const draw = DRAWS[species];
  const tall = 0.86 + height * 0.034;
  const size = getSize(growth);
  if (!isGreatTree(look)) {
    const young = size === 1 ? b : b.fresh();
    draw(young, { random: createRandom(seed), tall, variety, isJoined: false });
    if (young !== b) b.graft(young, { scale: size });
    return;
  }
  // 若木を2本、向きを変えて重ねる。葉の隙間が埋まり、樹冠が広がる
  const { rope } = GREAT[species];
  const scale = GREAT[species].scale * size;
  const outer = b.fresh();
  const trunk = draw(outer, { random: createRandom(seed), tall: Math.min(tall, 1.04), variety, isJoined: true });
  b.graft(outer, { scale });
  const inner = b.fresh();
  draw(inner, { random: createRandom(seed + 1), tall: Math.min(tall, 1.04), variety, isJoined: true });
  b.graft(inner, { turn: 2.3, scale: scale * 0.86, at: [0, species === 'bamboo' ? 0 : scale * 0.12, 0] });

  const isBamboo = species === 'bamboo';
  const [, , , old, sacred] = TREE_STAGES;
  const isSacred = growth >= sacred.growth;
  if (growth >= old.growth) {
    const random = createRandom(seed + 2);
    agedFoot(b, random, Math.max(0.1, trunk.radius * scale), isBamboo);
    if (species === 'sakura' || species === 'maple') props(b, random, 0.56, 0.62 * scale);
    if (species === 'pine') props(b, random, 0.5, 0.5 * scale);
  }
  if (isSacred) sacredFence(b);
  else if (isBamboo) fence(b);
  if (isBamboo) return;
  const at = { x: trunk.x * scale, z: trunk.z * scale };
  const radius = trunk.radius * scale + 0.028;
  trunkRope(b, radius, rope * size, at.x, at.z);
  if (!isSacred) return;
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * TAU + 0.2;
    shide(b, at.x + Math.sin(a) * (radius + 0.036), rope * size - 0.02, at.z + Math.cos(a) * (radius + 0.036), 1.15, a);
  }
};
