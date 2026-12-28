// 留守の間に来た生きものが残したもの。1マスの地面に置く

import * as THREE from 'three';
import { GuestId } from '../types';
import { ModelBuilder } from './modelBuilder';
import { createRandom } from './noise';

type Vec3 = [number, number, number];
type Draw = (b: ModelBuilder) => void;

const TAU = Math.PI * 2;
const PRINT = '#6a5038';
const WET = '#5f8fa8';

/** 軸の両側に羽枝を並べた、反りのある1枚の羽。根元から先へ x の向きに寝かせる */
const feather = (color: string, { band, length = 0.62, width = 0.085, tip }: { band?: string; length?: number; width?: number; tip?: string } = {}): Draw => b => {
  const steps = 11;
  const curve = (t: number): Vec3 => [(t - 0.5) * length, 0.035 + Math.sin(t * Math.PI) * 0.055, Math.sin(t * 2.2) * 0.07 - 0.04];
  for (let i = 0; i < steps; i += 1) b.limb(curve(i / steps), curve((i + 1) / steps), 0.012 * (1.15 - i / steps), 0.012 * (1.05 - i / steps), '#efe6d2');
  for (let i = 3; i <= steps; i += 1) {
    const t = i / steps;
    const [x, y, z] = curve(t);
    const reach = width * Math.sin(Math.min(1, (t - 0.12) * 1.15) * Math.PI * 0.93) + 0.016;
    const tone = tip && t > 0.78 ? tip : band && i % 3 === 0 ? band : color;
    [-1, 1].forEach(side =>
      b.ball(1, tone, { at: [x - reach * 0.2, y + 0.004, z + side * reach * 0.55], size: [0.045, 0.007, reach * 0.72], turn: [0, side * 0.5, 0], ground: true }, 8)
    );
  }
};

/** 丸い肉球の足あと。手前から奥へ、左右に振って並べる */
const prints = (draw: (b: ModelBuilder, x: number, z: number, turn: number) => void, spread = 0.1, count = 4): Draw => b => {
  for (let i = 0; i < count; i += 1) draw(b, (i % 2 ? 1 : -1) * spread + (i - 1.5) * 0.05, 0.36 - (i / (count - 1)) * 0.72, -0.16);
};

const dent = (b: ModelBuilder, x: number, z: number, w: number, d: number, color = PRINT, turn = 0) =>
  b.ball(1, color, { at: [x, 0.018, z], size: [w, 0.014, d], turn: [0, turn, 0], ground: true }, 10);

const paw = (size: number) => (b: ModelBuilder, x: number, z: number, turn: number) => {
  dent(b, x, z, 0.05 * size, 0.042 * size);
  [-0.6, -0.2, 0.2, 0.6].forEach(a => dent(b, x + Math.sin(a + turn) * 0.072 * size, z - Math.cos(a + turn) * 0.072 * size, 0.017 * size, 0.022 * size));
};

const hoof = (b: ModelBuilder, x: number, z: number) => [-1, 1].forEach(s => dent(b, x + s * 0.026, z, 0.02, 0.058, PRINT, s * 0.18));

const webbed = (b: ModelBuilder, x: number, z: number, turn: number) => {
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.05);
  [[-0.075, 0.07], [-0.036, 0.05], [0, 0.09], [0.036, 0.05], [0.075, 0.07]].forEach(([px, py]) => shape.lineTo(px as number, py as number));
  b.add(new THREE.ExtrudeGeometry(shape, { depth: 0.012, bevelEnabled: false }), PRINT, { at: [x, 0.03, z], turn: [-Math.PI / 2, 0, turn * 0.5], ground: true });
};

const shoe = (b: ModelBuilder, x: number, z: number) =>
  b.add(new THREE.TorusGeometry(0.07, 0.022, 6, 16, Math.PI * 1.5), PRINT, { at: [x, 0.022, z], turn: [Math.PI / 2, 0, Math.PI * 0.75], size: [1, 1.15, 1], ground: true, smooth: true });

/** 前に大きな後ろ足、後ろに小さな前足。跳んだ跡 */
const hops: Draw = b =>
  [0.24, -0.2].forEach((z, i) => {
    const x = i * 0.08 - 0.04;
    [-1, 1].forEach(s => dent(b, x + s * 0.07, z - 0.08, 0.03, 0.07));
    dent(b, x - 0.012, z + 0.06, 0.024, 0.03);
    dent(b, x + 0.02, z + 0.14, 0.024, 0.03);
  });

const straight: Draw = b => [0.36, 0.13, -0.1, -0.33].forEach(z => paw(0.9)(b, 0.02, z, 0));

/** ひだのある1枚の葉。中央が少し持ち上がる */
const leaf = (color: string, vein: string, length = 0.4, width = 0.15, lobes = 0): Draw => b => {
  const rim = (t: number) => width * Math.sin(Math.PI * Math.pow(t, 0.8)) * (1 + (lobes ? 0.3 * Math.abs(Math.sin(t * Math.PI * lobes)) : 0));
  [-1, 1].forEach(side =>
    b.sheet(
      (u, v) => {
        const t = side > 0 ? 1 - u : u;
        return [(t - 0.5) * length * 2, 0.05 + Math.sin(t * Math.PI) * 0.07 - v * v * 0.045, side * v * rim(t)];
      },
      14,
      3,
      [color, color]
    )
  );
  b.limb([-length, 0.05, 0], [0, 0.128, 0], 0.012, 0.009, vein);
  b.limb([0, 0.128, 0], [length * 0.95, 0.055, 0], 0.009, 0.004, vein);
  b.limb([-length, 0.05, 0], [-length - 0.12, 0.03, 0.03], 0.012, 0.012, vein);
};

const petals: Draw = b => {
  const random = createRandom(12);
  [[-0.16, 0.1], [0.05, -0.12], [0.2, 0.12], [-0.05, 0.24], [-0.24, -0.16]].forEach(([x, z], i) =>
    b.ball(1, i % 2 ? '#8f86d6' : '#b3a4ea', { at: [x as number, 0.03, z as number], size: [0.075, 0.016, 0.055], turn: [0.2 * random(), random() * TAU, 0.25 * random()], ground: true }, 9)
  );
};

const blossom: Draw = b => {
  [[-0.12, 0.04, 0.3], [0.17, -0.1, 1]].forEach(([x, z, turn], k) => {
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * TAU + (turn as number);
      b.ball(1, i % 2 ? '#f7b6c8' : '#fbcbd8', { at: [(x as number) + Math.cos(a) * 0.075, 0.05, (z as number) + Math.sin(a) * 0.075], size: [0.062, 0.016, 0.047], turn: [0, -a, 0.35], ground: true }, 9);
    }
    b.ball(0.03, '#e2607f', { at: [x as number, 0.055, z as number], size: [1, 0.6, 1] }, 8);
    for (let i = 0; i < 5; i += 1) b.ball(0.01, '#f3cf5a', { at: [(x as number) + Math.cos(i * 1.26) * 0.034, 0.085, (z as number) + Math.sin(i * 1.26) * 0.034] }, 5);
    if (!k) b.limb([x as number, 0.03, z as number], [(x as number) - 0.17, 0.025, (z as number) + 0.12], 0.009, 0.009, '#7b8f45');
  });
};

const glowGrass: Draw = b => {
  const random = createRandom(5);
  for (let i = 0; i < 16; i += 1) {
    const a = random() * TAU;
    const r = random() * 0.2;
    const lean = 0.05 + random() * 0.1;
    b.limb([Math.cos(a) * r, 0, Math.sin(a) * r], [Math.cos(a) * (r + lean), 0.16 + random() * 0.14, Math.sin(a) * (r + lean)], 0.014, 0.003, i % 3 ? '#6ea54c' : '#8cc05e');
  }
  [[0.06, 0.2, 0.05], [-0.11, 0.14, 0.1], [0.02, 0.27, -0.09]].forEach(([x, y, z]) => {
    b.ball(0.03, '#e6ff7a', { at: [x as number, y as number, z as number], glow: true }, 9);
    b.light(x as number, y as number, z as number);
  });
};

/** 端に鱗が残り、芯だけになった松ぼっくり */
const cone: Draw = b => {
  b.limb([-0.24, 0.07, 0.03], [0.12, 0.075, -0.02], 0.04, 0.036, '#c08a52');
  for (let i = 0; i < 26; i += 1) {
    const a = i * 2.4;
    const x = 0.1 + (i / 26) * 0.19;
    const r = 0.085 * Math.sin(0.65 + (i / 26) * 2.1);
    b.ball(1, i % 2 ? '#8a5a35' : '#a06d42', { at: [x, 0.085 + Math.sin(a) * r, Math.cos(a) * r - 0.03], size: [0.045, 0.018, 0.036], turn: [a, 0, 0.7] }, 7);
  }
  for (let i = 0; i < 12; i += 1) b.ball(0.011, '#a87a4c', { at: [-0.2 + i * 0.027, 0.075 + Math.sin(i * 2.4) * 0.037, 0.02 + Math.cos(i * 2.4) * 0.037] }, 5);
  [[-0.1, 0.22], [0.06, 0.2], [-0.25, -0.14], [0.2, 0.24]].forEach(([x, z], i) => b.ball(1, '#a06d42', { at: [x as number, 0.018, z as number], size: [0.045, 0.012, 0.034], turn: [0, i, 0], ground: true }, 7));
};

const wetHands: Draw = b =>
  prints((builder, x, z, turn) => {
    dent(builder, x, z, 0.026, 0.026, WET);
    [-0.9, -0.3, 0.3, 0.9].forEach(a => {
      const [dx, dz] = [Math.sin(a + turn), -Math.cos(a + turn)];
      builder.limb([x, 0.02, z], [x + dx * 0.085, 0.02, z + dz * 0.085], 0.009, 0.008, WET, { ground: true });
      dent(builder, x + dx * 0.092, z + dz * 0.092, 0.017, 0.017, WET);
    });
  }, 0.12)(b);

const wetStone: Draw = b => {
  const random = createRandom(8);
  b.blob(0.27, '#7f8a8e', random, { at: [0, 0.05, 0], size: [1.2, 0.5, 0.95], smooth: true });
  b.ball(1, '#55666f', { at: [0.02, 0.172, 0.01], size: [0.2, 0.022, 0.15], ground: true }, 14);
  [[0.31, 0.15], [0.37, 0.03], [0.24, 0.27]].forEach(([x, z], i) => dent(b, x as number, z as number, 0.036 - i * 0.007, 0.028, WET));
};

/** 花のように開いてむいた皮。表を上にして伏せてある */
const peel: Draw = b => {
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * TAU + 0.3;
    const [cos, sin] = [Math.cos(a), Math.sin(a)];
    const skin = (lift: number, wide: number) => (u: number, v: number): Vec3 => {
      const t = 1 - u;
      const w = (v - 0.5) * wide * Math.sin(Math.PI * (0.2 + t * 0.78));
      const r = t * 0.3 * (0.94 + wide * 0.3);
      return [cos * r - sin * w, lift + 0.12 * (1 - t * t) + 0.03 * Math.sin(t * 7 + i), sin * r + cos * w];
    };
    b.sheet(skin(0.012, 0.24), 7, 2, ['#fbe7bd', '#fbe7bd'], { ground: true });
    b.sheet(skin(0.026, 0.2), 7, 2, ['#ef8b22', '#f29a35'], { ground: true });
  }
  b.ball(0.028, '#7c9a45', { at: [0, 0.15, 0], size: [1, 0.5, 1], ground: true }, 8);
};

const soil: Draw = b => {
  const random = createRandom(3);
  dent(b, 0, 0, 0.23, 0.15, '#4d3626');
  for (let i = 0; i < 17; i += 1) {
    const a = 0.4 + (i / 17) * TAU * 0.82;
    b.blob(0.05 + random() * 0.045, i % 3 ? '#7a5738' : '#8f6a46', random, { at: [Math.cos(a) * (0.23 + random() * 0.06), 0.02, Math.sin(a) * (0.17 + random() * 0.06)], size: [1.1, 0.75, 1] });
  }
};

const shed: Draw = b => {
  const at = (t: number): Vec3 => [(t - 0.5) * 0.82, 0.035, Math.sin(t * 9.5) * 0.12 * (1 - t * 0.35)];
  const steps = 34;
  for (let i = 0; i < steps; i += 1) {
    const t = i / steps;
    b.limb(at(t), at((i + 1) / steps), 0.04 * (1 - t * 0.72), 0.036 * (1 - t * 0.72), i % 2 ? '#f3eee0' : '#ddd5c0', { ground: true });
  }
  const [x, y, z] = at(0);
  b.ball(0.055, '#f3eee0', { at: [x - 0.03, y + 0.005, z], size: [1.35, 0.7, 1], ground: true }, 10);
};

/** 折り重ねてかじるので、真ん中に丸い穴のあく葉 */
const bitten: Draw = b => {
  leaf('#6f9d4a', '#55793a', 0.3, 0.17)(b);
  b.ball(1, '#c9b58c', { at: [0.03, 0.128, 0], size: [0.085, 0.012, 0.062], ground: true }, 12);
  b.ball(1, '#4d3a28', { at: [0.03, 0.134, 0], size: [0.066, 0.012, 0.046], ground: true }, 12);
};

const FINDS: Record<GuestId, Draw> = {
  'guest-sparrow': feather('#a8774a', { band: '#5f412a', length: 0.46, width: 0.08 }),
  'guest-cat': prints(paw(0.95)),
  'guest-tanuki': leaf('#7ba648', '#5a7d33', 0.27, 0.17),
  'guest-owl': feather('#c7a987', { band: '#7a5c42', width: 0.12 }),
  'guest-mejiro': blossom,
  'guest-butterfly': petals,
  'guest-frog': wetHands,
  'guest-firefly': glowGrass,
  'guest-dragonfly': leaf('#cf4a2a', '#8d2f1c', 0.24, 0.14, 4),
  'guest-squirrel': cone,
  'guest-duck': prints(webbed, 0.1),
  'guest-turtle': wetStone,
  'guest-crane': feather('#fbf8f0', { length: 0.8, width: 0.1, tip: '#3a3a42' }),
  'guest-fox': straight,
  'guest-redstart': feather('#e8853c', { length: 0.44, width: 0.07, tip: '#5a4038' }),
  'guest-musasabi': bitten,
  'guest-deer': prints(hoof, 0.09),
  'guest-crow': feather('#34343f', { band: '#4b4f68', width: 0.1 }),
  'guest-rabbit': hops,
  'guest-monkey': peel,
  'guest-cock': feather('#b4512c', { length: 0.78, width: 0.085, tip: '#2d5e56' }),
  'guest-dove': feather('#fbf8f0', { length: 0.52, width: 0.1 }),
  'guest-boar': soil,
  'guest-snake': shed,
  'guest-horse': prints(shoe, 0.12)
};

export const buildFind = (id: GuestId): ModelBuilder => {
  const builder = new ModelBuilder(false);
  FINDS[id](builder);
  return builder;
};

/** 遠くからでも気づけるよう、上に浮かべる光 */
export const buildGlint = (): ModelBuilder => {
  const builder = new ModelBuilder(false);
  const shape = (width: number, height: number) => new THREE.OctahedronGeometry(1).scale(width, height, width);
  builder.add(shape(0.055, 0.15), '#ffd75e', { glow: true });
  builder.add(shape(0.028, 0.075).rotateZ(Math.PI / 2), '#fff1b8', { glow: true });
  return builder;
};
