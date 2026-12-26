// 候のしるし。暦の小島に、七十二候と行事の日の景色をひとつずつ載せる。
// 小島は半径 1、地面の高さは 0。正面は手前（z の正の向き）

import * as THREE from 'three';
import { FestivalId } from '../constants/festivals';
import { fireflies, dragonfly, smallBird, sparrow } from './guests';
import { drawAndon } from './lamps';
import { ModelBuilder } from './modelBuilder';
import { createNoise, createRandom } from './noise';
import { drawAnimal } from './shrineFeatures';

type Vec3 = [number, number, number];
type Draw = (b: ModelBuilder) => void;
type Ground = 'spring' | 'summer' | 'autumn' | 'soil' | 'snow' | 'water' | 'ice' | 'stream' | 'paddy' | 'boards';

const TAU = Math.PI * 2;
const INK = '#2e2a30';
const WHITE = '#fdfaf3';
const STEM = '#5f8f42';
const BARK = '#6d4a35';
const STRAW = '#d9bd78';
const DROP = '#a9dcef';
const CLOUD = '#f6f8fb';
const STORM = '#8792a6';

const range = (count: number) => Array.from({ length: count }, (_, i) => i);
const around = (angle: number, radius: number, y = 0): Vec3 => [Math.cos(angle) * radius, y, Math.sin(angle) * radius];
/** 小島の上に、かたよらず散らす */
const scatter = (count: number, reach: number, seed: number): Array<[number, number]> => {
  const random = createRandom(seed);
  return range(count).map(i => {
    const [x, , z] = around(i * 2.39996 + random() * 0.5, Math.sqrt((i + 0.5) / count) * reach);
    return [x, z];
  });
};

// =============================================================================
// 小島
// =============================================================================

const TOPS: Record<Ground, [top: string, side: string]> = {
  spring: ['#a3cb6c', '#7aad54'], summer: ['#7fb956', '#579743'], autumn: ['#c5b45d', '#9c9148'], soil: ['#7b583a', '#5f432c'],
  snow: ['#eef3f7', '#cfdbe4'], water: ['#63b3bd', '#4d8f95'], ice: ['#cfe8f2', '#9cc3d6'], stream: ['#a3cb6c', '#7aad54'],
  paddy: ['#7ea99a', '#7a5f42'], boards: ['#c99f6b', '#a37a4b']
};

/** 縁の崩れた円い地面と、下へ細くなる岩 */
export const drawIslet = (b: ModelBuilder, ground: Ground) => {
  const [top, side] = TOPS[ground];
  const noise = createNoise(ground.length + 3);
  const layers: Array<[number, number, string]> = [
    [0, 0, top], [0.9, 0, top], [1, -0.035, side], [0.98, -0.12, side], [0.9, -0.2, '#8a654a'], [0.72, -0.42, '#94867b'], [0.42, -0.7, '#7b706a'], [0, -0.95, '#6d6461']
  ];
  const sides = 26;
  const at = ([radius, y]: [number, number, string], i: number, k: number): Vec3 => {
    const a = ((i % sides) / sides) * TAU;
    const rough = noise(Math.cos(a) * 1.8 + 6, Math.sin(a) * 1.8 + 6 + (k > 3 ? k * 0.5 : 0)) - 0.5;
    return around(a, radius * (1 + rough * (k ? 0.18 : 0)), y + (k > 4 ? rough * 0.22 : 0));
  };
  layers.slice(1).forEach((layer, k) => {
    const upper = layers[k] as [number, number, string];
    const positions: number[] = [];
    range(sides).forEach(i => {
      const [p, q, r, s] = [at(upper, i, k), at(upper, i + 1, k), at(layer, i + 1, k + 1), at(layer, i, k + 1)];
      positions.push(...p, ...q, ...r, ...p, ...r, ...s);
    });
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    b.add(geometry, layer[2], { ground: true });
  });
  if (ground === 'stream') {
    // 手前を斜めに流れる川
    b.sheet((u, v) => [(u - 0.5) * 1.72, 0.006, 0.34 + Math.sin(u * 5) * 0.09 + (0.5 - v) * (0.52 - Math.abs(u - 0.5) * 0.25)], 16, 2, ['#63b3bd', '#6dbdc6'], { ground: true });
    [[-0.5, 0.36], [0.12, 0.44], [0.56, 0.2]].forEach(([x, z]) => b.box(0.24, 0.006, 0.022, '#dff3f4', { at: [x as number, 0.014, z as number], ground: true }));
  }
};

// =============================================================================
// 草花
// =============================================================================

/** 根元から弓なりに伸びる細い葉 */
const blade = (b: ModelBuilder, [x, y, z]: Vec3, height: number, lean: number, angle: number, color = STEM, width = 0.035) => {
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  [1, -1].forEach(face =>
    b.sheet((u, v) => {
      const t = face > 0 ? u : 1 - u;
      const w = (v - 0.5) * width * Math.sin(Math.PI * (0.2 + t * 0.8));
      const out = lean * t * t;
      return [x + cos * out - sin * w, y + height * t * (1 - (lean / (height + 0.01)) * t * 0.16), z + sin * out + cos * w];
    }, 5, 1, [color, color])
  );
};

const tuft = (b: ModelBuilder, x: number, z: number, height: number, count: number, color = STEM, seed = 1) => {
  const random = createRandom(seed * 31 + Math.round(x * 100));
  range(count).forEach(i => blade(b, [x + (random() - 0.5) * 0.06, -0.01, z + (random() - 0.5) * 0.06], height * (0.7 + random() * 0.5), height * (0.25 + random() * 0.5), (i / count) * TAU + random(), color));
};

const meadow = (b: ModelBuilder, color: string, seed: number, count = 14, height = 0.13) => scatter(count, 0.86, seed).forEach(([x, z], i) => tuft(b, x, z, height, 4, color, seed + i));

interface Bloom {
  petals: number;
  /** 花びらの長さと幅 */
  size: [number, number];
  colors: string[];
  heart?: string;
  /** 花の重なり */
  layers?: number;
  /** 0 で平ら、1 で立ち上がる */
  cup?: number;
  tilt?: Vec3;
}

const bloom = (b: ModelBuilder, at: Vec3, { petals, size, colors, heart = '#f3cf5a', layers = 1, cup = 0.25, tilt = [0.7, 0, 0] }: Bloom) => {
  const flower = new THREE.Euler(...tilt);
  range(layers).forEach(k => {
    const shrink = 1 - k * (0.72 / Math.max(2, layers));
    const lift = Math.min(1.35, cup + k * 0.24);
    range(petals).forEach(i => {
      const a = (i / petals) * TAU + k * 0.45;
      const petal = new THREE.SphereGeometry(1, 9, 6);
      petal.scale(size[0] / 2, size[1] * 0.09, size[1] / 2);
      petal.translate(size[0] * 0.48, 0, 0);
      petal.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, -a, lift, 'YZX')));
      petal.scale(shrink, shrink, shrink);
      petal.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(flower));
      b.add(petal, colors[(i + k) % colors.length] as string, { at, smooth: true, ground: true });
    });
  });
  const center = new THREE.Vector3(0, size[0] * 0.1 + layers * 0.008, 0).applyEuler(flower);
  b.ball(size[1] * 0.3, heart, { at: [at[0] + center.x, at[1] + center.y, at[2] + center.z], ground: true }, 8);
};

const leafPlate = (b: ModelBuilder, at: Vec3, length: number, width: number, angle: number, rise: number, color: string) =>
  b.ball(1, color, { at: [at[0] + Math.cos(angle) * length * 0.45, at[1] + rise * length * 0.45, at[2] + Math.sin(angle) * length * 0.45], size: [length / 2, 0.012, width / 2], turn: [0, -angle, 0] }, 9);

const stalk = (b: ModelBuilder, x: number, z: number, height: number, lean: [number, number] = [0, 0], color = STEM, thick = 0.018): Vec3 => {
  const tip: Vec3 = [x + lean[0], height, z + lean[1]];
  b.limb([x, -0.01, z], tip, thick, thick * 0.7, color);
  return tip;
};

/** 枝を張った小さな木。葉か花を枝先に載せる */
const tree = (b: ModelBuilder, colors: [string, string, string] | null, { height = 1, bark = BARK, leaf = [0.1, 0.1] as [number, number], count = 46, x = 0, z = -0.1, seed = 4, core = 0.84 } = {}) => {
  const random = createRandom(seed);
  b.limb([x, -0.02, z], [x + 0.03, height * 0.5, z], 0.075, 0.05, bark);
  const tips: Vec3[] = [[-0.34, 0.68, 0.08], [0.36, 0.74, 0.04], [0.02, 0.98, -0.06], [-0.1, 0.72, -0.26], [0.16, 0.66, 0.26]];
  tips.forEach(([tx, ty, tz], i) => {
    const tip: Vec3 = [x + tx * height, ty * height, z + tz * height];
    b.limb([x + 0.02, height * (0.3 + (i % 3) * 0.07), z], tip, 0.036, 0.014, bark);
    if (colors) b.leaves(tip, [0.27 * height, 0.2 * height, 0.26 * height], { count, leaf, colors, random, core });
    else [-0.5, 0.4].forEach(d => b.limb([x + tx * height * 0.7, ty * height * 0.82, z + tz * height * 0.7], [tip[0] + d * 0.24, tip[1] + 0.1, tip[2] + d * 0.1], 0.014, 0.005, bark));
  });
  return tips.map(([tx, ty, tz]): Vec3 => [x + tx * height, ty * height, z + tz * height]);
};

/** 地面から斜めに伸びる、花の枝 */
const branch = (b: ModelBuilder, bark: string, seed = 2): Vec3[] => {
  const random = createRandom(seed);
  const path: Vec3[] = [[-0.62, -0.02, -0.2], [-0.42, 0.34, -0.16], [-0.06, 0.56, -0.06], [0.34, 0.66, 0], [0.72, 0.86, 0.02]];
  path.slice(1).forEach((to, i) => b.limb(path[i] as Vec3, to, 0.07 - i * 0.014, 0.056 - i * 0.014, bark));
  const buds: Vec3[] = [];
  [[1, -0.3, 0.32], [2, -0.12, 0.42], [2, 0.18, 0.26], [3, 0.1, 0.34], [3, 0.34, -0.12], [1, 0.04, -0.12]].forEach(([k, dx, dy]) => {
    const from = path[k as number] as Vec3;
    const to: Vec3 = [from[0] + (dx as number), from[1] + (dy as number), from[2] + (random() - 0.3) * 0.3];
    b.limb(from, to, 0.022, 0.01, bark);
    buds.push(to, [(from[0] + to[0] * 2) / 3 + 0.03, (from[1] + to[1] * 2) / 3, (from[2] + to[2] * 2) / 3 + 0.03]);
  });
  return [...buds, path[4] as Vec3, [0.5, 0.75, 0.05]];
};

const stone = (b: ModelBuilder, x: number, z: number, r: number, color = '#a9a7a0', seed = 1) =>
  b.blob(r, color, createRandom(seed + Math.round(x * 50)), { at: [x, r * 0.35, z], size: [1.25, 0.8, 1], snow: true, ground: true });

// =============================================================================
// 空のもの
// =============================================================================

const cloud = (b: ModelBuilder, x: number, y: number, z: number, scale: number, color = CLOUD) =>
  [[-0.42, 0, 0.17], [-0.18, 0.09, 0.24], [0.1, 0.12, 0.28], [0.36, 0.02, 0.2], [0.02, -0.03, 0.24]].forEach(([dx, dy, r]) =>
    b.ball((r as number) * scale, color, { at: [x + (dx as number) * scale, y + (dy as number) * scale, z], size: [1.15, 0.78, 0.85], ground: true }, 14)
  );

const rain = (b: ModelBuilder, top: number, count: number, seed: number, length = 0.14, reach = 0.7) =>
  scatter(count, reach, seed).forEach(([x, z], i) => b.limb([x, 0.12 + ((i * 0.37) % 1) * (top - 0.2), z], [x + 0.02, 0.12 + ((i * 0.37) % 1) * (top - 0.2) + length, z], 0.009, 0.006, DROP, { ground: true }));

const bolt = (b: ModelBuilder, x: number, y: number, z: number, scale: number) => {
  const shape = new THREE.Shape();
  [[0.02, 0], [0.16, 0], [0.07, -0.22], [0.19, -0.22], [-0.07, -0.62], [0, -0.32], [-0.12, -0.32]].forEach(([px, py], i) => (i ? shape.lineTo((px as number) * scale, (py as number) * scale) : shape.moveTo((px as number) * scale, (py as number) * scale)));
  b.add(new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: false }), '#ffd84a', { at: [x, y, z], glow: true });
};

const rainbow = (b: ModelBuilder, colors: string[], radius = 0.78) =>
  colors.forEach((color, i) => b.add(new THREE.TorusGeometry(radius - i * 0.056, 0.03, 6, 34, Math.PI), color, { at: [0, 0.02, -0.12], ground: true, smooth: true }));

/** 横に長い、霞か霧の帯 */
const mist = (b: ModelBuilder, x: number, y: number, z: number, length: number, color = '#f3f6f8') => {
  [[0, 0, 1, 1], [-0.27, 0.035, 0.52, 0.8], [0.25, -0.03, 0.6, 0.85]].forEach(([dx, dy, w, h]) =>
    b.ball(1, color, { at: [x + (dx as number) * length, y + (dy as number), z + (dx as number) * 0.05], size: [(length / 2) * (w as number), 0.036 * (h as number), 0.085 * (h as number)], ground: true }, 18)
  );
};

/** 翼を広げて飛ぶ鳥。頭は x の正の向き */
const flying = (b: ModelBuilder, at: Vec3, scale: number, back: string, belly: string, { turn = 0, lift = 0.3, fork = false, neck = 0 } = {}) => {
  const c = b.fresh();
  c.ball(0.1, back, { at: [0, 0, 0], size: [2, 0.8, 0.85], ground: true }, 10);
  c.ball(0.09, belly, { at: [0.02, -0.03, 0], size: [1.8, 0.7, 0.8], ground: true }, 10);
  if (neck) c.limb([0.14, 0, 0], [0.14 + neck, 0.05, 0], 0.045, 0.035, back, { ground: true });
  c.ball(0.065, back, { at: [0.18 + neck, 0.05, 0], ground: true }, 9);
  c.add(new THREE.ConeGeometry(0.022, 0.09, 6), '#d79a3a', { at: [0.27 + neck, 0.045, 0], turn: [0, 0, -Math.PI / 2], ground: true });
  [-1, 1].forEach(s => {
    [1, -1].forEach(face => c.sheet((u, v) => {
      const t = face > 0 ? u : 1 - u;
      return [0.1 - t * 0.2 + (v - 0.5) * 0.17 * (1 - t * 0.75), 0.03 + Math.sin(t * 1.9) * lift * 0.5, s * (0.06 + t * 0.46)];
    }, 6, 1, [back, back], { ground: true }));
    c.ball(0.012, INK, { at: [0.215 + neck, 0.066, s * 0.045], ground: true }, 5);
    if (fork) c.limb([-0.16, 0, 0], [-0.46, 0.02, s * 0.13], 0.024, 0.005, back, { ground: true });
  });
  if (!fork) c.box(0.16, 0.02, 0.12, back, { at: [-0.23, 0.01, 0], ground: true });
  b.graft(c, { at, turn, scale });
};

/** 水から跳ねる魚。頭は x の正の向き */
const fish = (b: ModelBuilder, at: Vec3, scale: number, back: string, belly: string, rise: number, turn = 0) => {
  const c = b.fresh();
  const place = (t: number): Vec3 => [t * Math.cos(rise), t * Math.sin(rise), 0];
  c.ball(0.13, back, { at: place(0), size: [2.3, 0.85, 0.6], turn: [0, 0, rise], ground: true }, 14);
  c.ball(0.12, belly, { at: [place(0.02)[0] + Math.sin(rise) * 0.035, place(0.02)[1] - Math.cos(rise) * 0.035, 0], size: [2.1, 0.7, 0.62], turn: [0, 0, rise], ground: true }, 14);
  [-1, 1].forEach(s => {
    const eye = place(0.2);
    c.ball(0.02, INK, { at: [eye[0], eye[1] + 0.02, s * 0.062], ground: true }, 6);
    const end = place(-0.44);
    c.limb(place(-0.24), [end[0] - Math.sin(rise) * s * 0.12, end[1] + Math.cos(rise) * s * 0.12, 0], 0.036, 0.022, back, { ground: true });
  });
  c.box(0.13, 0.09, 0.014, back, { at: [place(-0.02)[0] - Math.sin(rise) * 0.12, place(-0.02)[1] + Math.cos(rise) * 0.12, 0], turn: [0, 0, rise - 0.3], ground: true });
  b.graft(c, { at, turn, scale });
};

const splash = (b: ModelBuilder, x: number, z: number, r: number) => {
  b.add(new THREE.TorusGeometry(r, 0.014, 5, 24), '#eefafb', { at: [x, 0.016, z], turn: [Math.PI / 2, 0, 0], ground: true, smooth: true });
  range(9).forEach(i => b.ball(0.022, '#dff5f8', { at: around((i / 9) * TAU, r * (0.7 + (i % 3) * 0.2), 0.08 + (i % 4) * 0.05).map((n, k) => n + ([x, 0, z][k] as number)) as Vec3, ground: true }, 6));
};

const nest = (b: ModelBuilder, at: Vec3, r: number, eggs: string | null, color = '#a8875a') => {
  range(3).forEach(k => b.add(new THREE.TorusGeometry(r * (0.72 + k * 0.14), r * 0.2, 6, 20), k % 2 ? color : '#c3a270', { at: [at[0], at[1] + k * r * 0.19, at[2]], turn: [Math.PI / 2, 0, 0] }));
  b.cylinder(r * 0.8, r * 0.7, 0.03, '#8c6d45', { at }, 14);
  const random = createRandom(7);
  range(12).forEach(i => {
    const a = i * 2.4;
    const [x, , z] = around(a, r * 0.95);
    b.limb([at[0] + x, at[1] + r * 0.3 * random(), at[2] + z], [at[0] + x + Math.cos(a + 1.3) * r * 0.45, at[1] + r * 0.6 * random(), at[2] + z + Math.sin(a + 1.3) * r * 0.45], 0.008, 0.005, STRAW);
  });
  if (eggs) range(3).forEach(i => b.ball(r * 0.27, eggs, { at: [at[0] + Math.cos(i * 2.1) * r * 0.3, at[1] + r * 0.4, at[2] + Math.sin(i * 2.1) * r * 0.3], size: [1, 1.25, 1], turn: [0.4, i, 0] }, 12));
};

const bird = (b: ModelBuilder, look: Parameters<typeof smallBird>[1], at: Vec3, scale: number, turn = 0.4) => {
  const c = b.fresh();
  smallBird(c, look);
  b.graft(c, { at, scale, turn });
};

const animal = (b: ModelBuilder, draw: Draw, at: Vec3, scale: number, turn = 0.4) => {
  const c = b.fresh();
  draw(c);
  b.graft(c, { at, scale, turn });
};

const hills = (b: ModelBuilder, colors: string[]) =>
  [[-0.4, -0.3, 0.42, 0.62], [0.3, -0.42, 0.5, 0.86], [0.62, -0.06, 0.28, 0.4]].forEach(([x, z, r, h], i) =>
    b.add(new THREE.ConeGeometry(r, h, 9), colors[i % colors.length] as string, { at: [x as number, (h as number) / 2 - 0.02, z as number], snow: true, ground: true })
  );

const hole = (b: ModelBuilder, x: number, z: number, r: number) => {
  range(9).forEach(i => {
    const [dx, , dz] = around((i / 9) * TAU, r);
    b.blob(r * 0.42, i % 2 ? '#8f6a46' : '#6f4e33', createRandom(i), { at: [x + dx, r * 0.12, z + dz * 0.85], ground: true });
  });
  b.ball(1, '#2f2119', { at: [x, 0.02, z], size: [r * 0.8, 0.02, r * 0.68], ground: true }, 12);
};

const beetle = (b: ModelBuilder, at: Vec3, scale: number, shell: string, dots: string | null, turn = 0) => {
  const c = b.fresh();
  c.ball(0.2, shell, { at: [0, 0.14, 0], size: [0.95, 0.72, 1.15] }, 14);
  c.ball(0.1, INK, { at: [0, 0.13, 0.21] }, 9);
  c.box(0.012, 0.02, 0.36, INK, { at: [0, 0.275, -0.02] });
  if (dots) [[-0.09, 0.08], [0.09, 0.08], [-0.1, -0.09], [0.1, -0.09]].forEach(([x, z]) => c.ball(0.036, dots, { at: [x as number, 0.255, z as number], size: [1, 0.5, 1] }, 8));
  [-1, 1].forEach(s => {
    [-0.1, 0.02, 0.13].forEach(z => c.limb([s * 0.13, 0.1, z], [s * 0.27, 0, z * 1.4], 0.014, 0.01, INK));
    c.limb([s * 0.03, 0.18, 0.28], [s * 0.1, 0.28, 0.38], 0.008, 0.006, INK);
    c.ball(0.018, WHITE, { at: [s * 0.05, 0.17, 0.28] }, 6);
  });
  b.graft(c, { at, scale, turn });
};

/** 白い蝶。羽を立てぎみに開く */
const whiteButterfly = (b: ModelBuilder, at: Vec3, scale: number, turn: number) => {
  const c = b.fresh();
  c.limb([0, 0, -0.14], [0, 0.03, 0.16], 0.022, 0.02, '#5b554e', { ground: true });
  [-1, 1].forEach(s => {
    [[0.22, 0.17, 0.1, 0.42], [0.16, 0.13, -0.12, 0.3]].forEach(([w, d, z, lift]) => {
      const wing = new THREE.SphereGeometry(1, 12, 6);
      wing.scale(w as number, 0.012, d as number);
      wing.translate((w as number) * 0.92, 0, 0);
      wing.applyMatrix4(new THREE.Matrix4().makeRotationZ(lift as number));
      if (s < 0) wing.applyMatrix4(new THREE.Matrix4().makeRotationY(Math.PI));
      c.add(wing, '#ffffff', { at: [0, 0.02, z as number], ground: true, smooth: true });
    });
    c.ball(0.026, '#4b4a50', { at: [s * 0.27, 0.155, 0.13], size: [1, 1, 0.5], ground: true }, 7);
    c.limb([0, 0.03, 0.15], [s * 0.07, 0.12, 0.26], 0.006, 0.004, INK, { ground: true });
  });
  b.graft(c, { at, scale, turn });
};

const riceEar = (b: ModelBuilder, x: number, z: number, height: number, angle: number, color: string, droop = 0.26) => {
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const at = (t: number): Vec3 => [x + cos * droop * t * t, height * (Math.sin(t * 1.95) / Math.sin(1.5)), z + sin * droop * t * t];
  range(6).forEach(i => b.limb(at(i / 6), at((i + 1) / 6), 0.011, 0.009, color));
  range(9).forEach(i => {
    const [px, py, pz] = at(0.62 + i * 0.043);
    b.ball(0.026, i % 2 ? color : '#f0d27e', { at: [px + (i % 2 ? 0.018 : -0.018), py, pz + (i % 3 ? 0.014 : -0.014)], size: [0.75, 1.35, 0.75] }, 6);
  });
};

const reeds = (b: ModelBuilder, count: number, height: number, color: string, seed: number, z = -0.1) =>
  scatter(count, 0.62, seed).forEach(([x, dz], i) => {
    const h = height * (0.7 + ((i * 0.37) % 1) * 0.5);
    b.limb([x, -0.02, z + dz * 0.6], [x + 0.03, h, z + dz * 0.6], 0.018, 0.008, color);
    blade(b, [x, h * 0.35, z + dz * 0.6], h * 0.5, 0.16, i * 1.9, color, 0.045);
    blade(b, [x, h * 0.55, z + dz * 0.6], h * 0.42, 0.12, i * 1.9 + 2.6, color, 0.04);
  });

/** 芒の穂 */
export const drawPampas = (b: ModelBuilder, x: number, z: number, height: number, angle: number, color = '#f1e4c4') => {
  const tip = stalk(b, x, z, height, [Math.cos(angle) * 0.1, Math.sin(angle) * 0.1], '#b9a765', 0.012);
  range(9).forEach(i => {
    const t = i / 9;
    const a = angle + (i % 2 ? 0.5 : -0.5);
    b.limb([tip[0], tip[1] - t * 0.16, tip[2]], [tip[0] + Math.cos(a) * (0.08 + t * 0.09), tip[1] + 0.1 - t * 0.2, tip[2] + Math.sin(a) * (0.08 + t * 0.09)], 0.014, 0.006, color);
  });
  blade(b, [x, 0, z], height * 0.6, 0.26, angle + 2, '#a5a35a', 0.03);
};

const swallow = { back: '#2f3a63', belly: '#fbf4ea' };
const eaves = (b: ModelBuilder) => {
  // 軒先。奥の柱と、手前へせり出す梁
  [-0.62, 0.62].forEach(x => b.box(0.1, 1.15, 0.1, '#8a6446', { at: [x, 0.57, -0.42] }));
  b.box(1.5, 0.1, 0.12, '#8a6446', { at: [0, 1.1, -0.42] });
  b.roof(1.0, 1.7, 0.3, '#5f6672', { at: [0, 1.16, -0.32], thickness: 0.06 });
};

const oni = (b: ModelBuilder, at: Vec3, scale: number, skin: string, turn = 0) => {
  const c = b.fresh();
  drawOni(c, skin);
  b.graft(c, { at, scale, turn });
};

/** 豆まきで払う、小さな鬼 */
export const drawOni = (b: ModelBuilder, skin: string) => {
  b.ball(0.2, skin, { at: [0, 0.27, 0], size: [1, 1.05, 0.9] }, 14);
  b.cylinder(0.2, 0.22, 0.13, '#e8b53a', { at: [0, 0.2, 0], size: [1, 1, 0.92] }, 16);
  [-0.12, 0, 0.12].forEach(x => b.box(0.035, 0.1, 0.02, INK, { at: [x, 0.2, 0.2], turn: [0, 0, 0.3] }));
  b.ball(0.235, skin, { at: [0, 0.6, 0.02], size: [1.05, 0.95, 0.95] }, 16);
  const hair = createRandom(3);
  range(11).forEach(i => b.ball(0.085, i % 2 ? '#3a2c28' : '#54403a', { at: [Math.cos((i / 11) * TAU) * 0.15, 0.77 + hair() * 0.04, Math.sin((i / 11) * TAU) * 0.13 - 0.02] }, 8));
  [-1, 1].forEach(s => {
    b.add(new THREE.ConeGeometry(0.045, 0.16, 8), '#f4e3b2', { at: [s * 0.1, 0.89, 0.04], turn: [0, 0, s * -0.2], smooth: true });
    b.ball(0.062, WHITE, { at: [s * 0.09, 0.63, 0.205], size: [1, 1.1, 0.5] }, 10);
    b.ball(0.032, INK, { at: [s * 0.085, 0.625, 0.235] }, 8);
    b.box(0.1, 0.028, 0.03, '#3a2c28', { at: [s * 0.095, 0.725, 0.225], turn: [0, 0, s * 0.35] });
    b.add(new THREE.ConeGeometry(0.018, 0.05, 5), WHITE, { at: [s * 0.055, 0.515, 0.225] });
    b.limb([s * 0.17, 0.36, 0.02], [s * 0.3, 0.24, 0.1], 0.055, 0.045, skin);
    b.limb([s * 0.09, 0.14, 0.02], [s * 0.1, 0, 0.04], 0.065, 0.06, skin);
  });
  b.ball(0.036, skin, { at: [0, 0.57, 0.255] }, 8);
  b.box(0.17, 0.026, 0.02, '#6b2620', { at: [0, 0.505, 0.215] });
};

/** 笹。飾りをつける枝先を返す */
export const drawBamboo = (b: ModelBuilder, height = 1.7): Vec3[] => {
  const at = (t: number): Vec3 => [-0.12 + t * t * 0.42, height * t * (1 - t * 0.1), 0];
  range(8).forEach(i => {
    b.limb(at(i / 8), at((i + 1) / 8), 0.036 - i * 0.003, 0.034 - i * 0.003, i % 2 ? '#7fae4a' : '#8bbb54');
    b.ball(0.041 - i * 0.003, '#5f8f3a', { at: at(i / 8), size: [1, 0.35, 1] }, 9);
  });
  const tips: Vec3[] = [];
  range(9).forEach(i => {
    const from = at(0.36 + i * 0.076);
    const a = i * 2.2 + 0.5;
    const reach = 0.5 - i * 0.026;
    const tip: Vec3 = [from[0] + Math.cos(a) * reach, from[1] + 0.1, from[2] + Math.sin(a) * reach * 0.75];
    b.limb(from, tip, 0.012, 0.005, '#7fae4a');
    range(7).forEach(k => {
      const t = 0.35 + k * 0.11;
      leafPlate(b, [from[0] + (tip[0] - from[0]) * t, from[1] + (tip[1] - from[1]) * t, from[2] + (tip[2] - from[2]) * t], 0.21, 0.05, a + (k % 2 ? 0.75 : -0.75), -0.5, k % 3 ? '#77ad48' : '#97c75f');
    });
    tips.push(tip);
  });
  return tips;
};

export const TANZAKU = ['#3f7fc0', '#d8432f', '#f0bf3c', '#fbf8ef', '#7a4a9a'] as const;

const tanzaku = (b: ModelBuilder, [x, y, z]: Vec3, color: string, turn = 0) => {
  b.limb([x, y, z], [x, y - 0.07, z], 0.005, 0.005, WHITE, { ground: true });
  b.box(0.085, 0.26, 0.008, color, { at: [x, y - 0.2, z], turn: [0, turn, 0.04], ground: true });
};

/** 三方に積んだ月見団子。下から9つ、4つ、2つ */
export const drawDango = (b: ModelBuilder) => {
  b.box(0.42, 0.24, 0.42, '#e0b984', { at: [0, 0.12, 0] });
  b.ball(0.045, '#8a6446', { at: [0, 0.13, 0.212], size: [1, 1, 0.12] }, 12);
  b.box(0.62, 0.035, 0.62, '#edcb99', { at: [0, 0.255, 0] });
  [-1, 1].forEach(s => {
    b.box(0.62, 0.07, 0.022, '#edcb99', { at: [0, 0.3, s * 0.3] });
    b.box(0.022, 0.07, 0.62, '#edcb99', { at: [s * 0.3, 0.3, 0] });
  });
  const ball = (x: number, y: number, z: number) => b.ball(0.083, '#fffdf4', { at: [x, y, z], ground: true }, 14);
  range(9).forEach(i => ball(((i % 3) - 1) * 0.165, 0.355, (Math.floor(i / 3) - 1) * 0.165));
  range(4).forEach(i => ball(((i % 2) - 0.5) * 0.165, 0.475, (Math.floor(i / 2) - 0.5) * 0.165));
  range(2).forEach(i => ball(0, 0.595, (i - 0.5) * 0.165));
};

/** 茅の輪 */
export const drawChinowa = (b: ModelBuilder, radius = 0.62) => {
  const middle = radius + 0.1;
  range(44).forEach(i => {
    const a = (i / 44) * TAU;
    b.ball(0.095, ['#6f9a45', '#86ad55', '#5f8a3c'][i % 3] as string, { at: [Math.cos(a) * radius, middle + Math.sin(a) * radius, 0], size: [0.85, 1.25, 0.95], turn: [0, 0, a + 0.4] }, 8);
  });
  range(8).forEach(i => {
    const a = (i / 8) * TAU + 0.2;
    b.add(new THREE.TorusGeometry(0.098, 0.014, 6, 16), '#efe0b0', { at: [Math.cos(a) * radius, middle + Math.sin(a) * radius, 0], turn: [Math.PI / 2, 0, a], ground: true, smooth: true });
  });
  [-1, 1].forEach(s => {
    b.limb([s * (radius + 0.16), -0.02, 0], [s * (radius + 0.13), middle + 0.34, 0], 0.035, 0.03, '#8bbb54');
    b.box(0.07, 0.13, 0.008, WHITE, { at: [s * radius * 0.4, middle * 2 - 0.3, 0.09], turn: [0, 0, s * 0.1], ground: true });
    b.box(0.07, 0.1, 0.008, WHITE, { at: [s * radius * 0.4 + 0.045, middle * 2 - 0.4, 0.09], turn: [0, 0, s * 0.1], ground: true });
  });
  b.limb([-(radius + 0.2), middle * 2 + 0.02, 0], [radius + 0.2, middle * 2 + 0.02, 0], 0.026, 0.026, '#8bbb54');
};

/** 井桁に組んだ薪。炎は別に重ねる */
export const drawPyre = (b: ModelBuilder) => {
  range(10).forEach(i => stone(b, ...(around((i / 10) * TAU, 0.52).filter((_, k) => k !== 1) as [number, number]), 0.11, i % 2 ? '#8b8a86' : '#a3a29b', i));
  range(4).forEach(k => [-1, 1].forEach(s => {
    const y = 0.06 + k * 0.105;
    const size = 0.3 - k * 0.03;
    if (k % 2) b.limb([s * size * 0.8, y, -size], [s * size * 0.8, y, size], 0.05, 0.046, k > 2 ? '#8a6446' : BARK);
    else b.limb([-size, y, s * size * 0.8], [size, y, s * size * 0.8], 0.05, 0.046, k > 2 ? '#8a6446' : BARK);
  }));
};

const flames = (b: ModelBuilder) => {
  [['#f26a26', 0.2, 0.62, 0], ['#ffab35', 0.14, 0.44, 0.13], ['#ffe88a', 0.08, 0.27, 0.22]].forEach(([color, r, h, z]) => {
    [[-0.1, 0.8], [0, 1], [0.11, 0.7]].forEach(([x, k]) => b.add(new THREE.ConeGeometry((r as number) * (k as number), (h as number) * (k as number), 9), color as string, { at: [x as number, 0.42 + ((h as number) * (k as number)) / 2, z as number], glow: true, smooth: true }));
  });
  b.light(0, 0.7, 0.1);
};

// =============================================================================
// 七十二候
// =============================================================================

type Sign = [Ground, Draw];

const plumLook = { petals: 5, size: [0.1, 0.1] as [number, number], cup: 0.35 };

const SIGNS: Sign[] = [
  // 立春
  ['ice', b => { // 東風解凍
    b.ball(1, '#4d9fb0', { at: [0.12, 0.006, 0.18], size: [0.56, 0.01, 0.42], ground: true }, 22);
    [[-0.45, -0.35, 0.34], [0.5, -0.4, 0.28], [-0.62, 0.22, 0.2], [0.72, 0.16, 0.16], [0, -0.6, 0.24], [0.1, 0.2, 0.13], [0.32, 0.32, 0.08]].forEach(([x, z, r], i) =>
      b.blob(r as number, i % 2 ? '#e3f3f9' : '#f4fbfd', createRandom(i), { at: [x as number, 0.025, z as number], size: [1, 0.16, 0.85], ground: true }));
    stone(b, -0.68, -0.4, 0.16);
    [-0.2, 0.12, 0.42].forEach((x, i) => tuft(b, x - 0.3, -0.62, 0.3, 5, i % 2 ? '#b0a663' : '#8fae58', i));
  }],
  ['spring', b => { // 黄鶯睍睆
    const buds = branch(b, '#4b3a34');
    buds.forEach((at, i) => (i % 3 === 1 ? b.ball(0.035, '#e06a8a', { at }, 8) : bloom(b, at, { ...plumLook, colors: ['#fff3f5', '#ffe1e8'], tilt: [1.1, 0, (i % 3) * 0.4 - 0.4] })));
    bird(b, { body: '#8f9a4e', belly: '#ece6c8', cap: '#98a356', wing: '#75803c', beak: '#6b5a40', ring: '#e8e6c4' }, [0.12, 0.6, 0.02], 0.56, 0.5);
    meadow(b, '#8fae58', 5, 9);
  }],
  ['ice', b => { // 魚上氷
    b.ball(1, '#2f7f95', { at: [0, 0.008, 0.1], size: [0.44, 0.012, 0.36], ground: true }, 20);
    range(9).forEach(i => { const [x, , z] = around((i / 9) * TAU, 0.46); b.blob(0.13, '#f2fafd', createRandom(i), { at: [x, 0.05, z * 0.84 + 0.1], size: [1.2, 0.5, 0.8], turn: [0, i, 0.3], ground: true }); });
    fish(b, [0, 0.42, 0.08], 1.25, '#6f8a5c', '#f1ecd8', 1.0);
    splash(b, -0.08, 0.1, 0.22);
  }],
  // 雨水
  ['soil', b => { // 土脉潤起
    cloud(b, 0, 1.06, -0.2, 0.9, '#dfe6ee');
    rain(b, 0.95, 20, 3);
    scatter(9, 0.78, 8).forEach(([x, z], i) => b.blob(0.09, i % 2 ? '#8b6644' : '#6a4a31', createRandom(i), { at: [x, 0.02, z], size: [1.4, 0.6, 1], ground: true }));
    [[-0.3, 0.42], [0.36, 0.3]].forEach(([x, z]) => b.ball(1, '#7fb9c9', { at: [x as number, 0.012, z as number], size: [0.2, 0.012, 0.12], ground: true }, 14));
    [[0.05, 0.5], [-0.55, 0.05], [0.6, -0.1]].forEach(([x, z]) => [0, 2.6].forEach(a => leafPlate(b, [x as number, 0.07, z as number], 0.13, 0.07, a, 0.6, '#a5d468')));
  }],
  ['spring', b => { // 霞始靆
    hills(b, ['#8fb7a4', '#a5c3c0', '#87ad8a']);
    [[-0.16, 0.24, 0.06, 1.05], [0.28, 0.42, -0.1, 0.9], [-0.2, 0.6, -0.16, 0.66]].forEach(([x, y, z, l], i) => mist(b, x as number, y as number, z as number, l as number, i % 2 ? '#fdf3f4' : '#f6f2fa'));
    meadow(b, '#94bd62', 9, 8);
  }],
  ['spring', b => { // 草木萌動
    b.cylinder(0.24, 0.3, 0.34, '#8b6547', { at: [-0.12, 0.16, -0.12] }, 12);
    b.cylinder(0.22, 0.22, 0.02, '#dcbd8b', { at: [-0.12, 0.335, -0.12], ground: true }, 14);
    [0.06, 0.13].forEach(r => b.add(new THREE.TorusGeometry(r, 0.006, 4, 20), '#b98f5c', { at: [-0.12, 0.348, -0.12], turn: [Math.PI / 2, 0, 0], ground: true }));
    const tip = stalk(b, 0.06, -0.06, 0.66, [0.08, 0.04], '#9a7a4e', 0.022);
    [[0.3, 0.35], [2.6, 0.5], [0.9, 0.62], [3.6, 0.66]].forEach(([a, y]) => leafPlate(b, [tip[0] - 0.02, y as number, tip[2]], 0.2, 0.09, a as number, 0.7, '#a9d86a'));
    scatter(11, 0.78, 12).forEach(([x, z]) => { if (Math.hypot(x + 0.12, z + 0.12) < 0.34) return; stalk(b, x, z, 0.1, [0.01, 0], '#9ccc62', 0.012); [0.4, 3.4].forEach(a => leafPlate(b, [x, 0.1, z], 0.12, 0.06, a, 0.6, '#b5df74')); });
  }],
  // 啓蟄
  ['spring', b => { // 蟄虫啓戸
    hole(b, -0.08, -0.12, 0.3);
    beetle(b, [0.24, 0.02, 0.36], 1.05, '#d8412c', INK, 0.6);
    beetle(b, [-0.2, 0.05, -0.02], 0.7, '#d8412c', INK, -0.4);
    const top = stalk(b, 0.6, -0.3, 0.44, [0.02, 0]);
    bloom(b, top, { petals: 13, size: [0.16, 0.05], colors: ['#f7c93a', '#ffdf66'], cup: 0.15, layers: 2 });
    [0.2, 2.2, 4.1].forEach(a => leafPlate(b, [0.6, 0.02, -0.3], 0.28, 0.08, a, 0.2, '#79ad4c'));
    meadow(b, '#86b558', 3, 9);
  }],
  ['spring', b => { // 桃始笑
    const tips = tree(b, ['#d95f86', '#f490ad', '#ffc9d6'], { count: 34, leaf: [0.09, 0.09], core: 0.6 });
    tips.forEach((at, i) => range(3).forEach(k => bloom(b, [at[0] + Math.cos(i + k * 2.1) * 0.2, at[1] + 0.06 + k * 0.03, at[2] + 0.2], { petals: 5, size: [0.09, 0.08], colors: ['#ff9db9', '#ffb6ca'], heart: '#c43a63', tilt: [1.1, 0, 0] })));
    scatter(8, 0.7, 6).forEach(([x, z]) => b.ball(1, '#ffb0c6', { at: [x, 0.012, z], size: [0.04, 0.008, 0.03], ground: true }, 6));
    meadow(b, '#86b558', 6, 8);
  }],
  ['spring', b => { // 菜虫化蝶
    scatter(9, 0.66, 14).forEach(([x, z], i) => {
      const top = stalk(b, x, z - 0.1, 0.42 + (i % 4) * 0.08, [0.02, 0.01], '#79a845');
      range(7).forEach(k => b.ball(0.038, k % 2 ? '#ffd931' : '#ffe763', { at: [top[0] + Math.cos(k * 2.4) * 0.055, top[1] - k * 0.014 + 0.04, top[2] + Math.sin(k * 2.4) * 0.055], ground: true }, 7));
      leafPlate(b, [x, 0.14, z - 0.1], 0.2, 0.08, i * 1.7, 0.5, '#8bbb54');
    });
    whiteButterfly(b, [0.36, 0.98, 0.2], 0.95, 0.5);
    whiteButterfly(b, [-0.36, 1.12, 0], 0.72, -0.6);
  }],
  // 春分
  ['spring', b => { // 雀始巣
    nest(b, [-0.24, 0.06, 0.12], 0.3, '#e6e2d3');
    const c = b.fresh(); sparrow(c); b.graft(c, { at: [0.34, 0, 0.12], scale: 0.86, turn: -0.5 });
    b.limb([0.16, 0.48, 0.42], [0.46, 0.55, 0.56], 0.011, 0.007, STRAW);
    meadow(b, '#86b558', 8, 10);
  }],
  ['spring', b => { // 桜始開
    const buds = branch(b, '#5d4238', 5);
    buds.forEach((at, i) => (i % 4 === 3 ? b.ball(0.04, '#ee8fac', { at, size: [0.8, 1.2, 0.8] }, 8) : bloom(b, at, { petals: 5, size: [0.15, 0.12], colors: ['#ffe3ea', '#ffd0dc'], heart: '#e2708f', tilt: [1.1, 0, (i % 3) * 0.5 - 0.5] })));
    [[0.24, 0.92, 0.12], [-0.3, 0.62, 0.1], [0.62, 0.7, 0.12]].forEach((at, i) => bloom(b, at as Vec3, { petals: 5, size: [0.17, 0.13], colors: ['#fff0f3', '#ffdbe4'], heart: '#e2708f', tilt: [1.15, 0, i * 0.4 - 0.4] }));
    scatter(7, 0.6, 3).forEach(([x, z]) => b.ball(1, '#ffd3de', { at: [x, 0.012, z], size: [0.045, 0.008, 0.032], ground: true }, 6));
    meadow(b, '#86b558', 11, 8);
  }],
  ['spring', b => { // 雷乃発声
    cloud(b, 0, 0.96, -0.12, 1.25, STORM);
    cloud(b, 0.3, 1.12, -0.24, 0.8, '#a4aec0');
    bolt(b, 0.02, 0.8, 0.02, 1.0);
    rain(b, 0.75, 9, 5, 0.12);
    tree(b, ['#5f9a48', '#8abf5c', '#c2e283'], { height: 0.4, x: -0.6, z: 0.16, leaf: [0.08, 0.08] });
    meadow(b, '#79ad4c', 4, 11);
  }],
  // 清明
  ['spring', b => { // 玄鳥至
    eaves(b);
    nest(b, [0.24, 0.86, -0.26], 0.15, null, '#8b6a4a');
    flying(b, [-0.2, 0.66, 0.36], 1.15, swallow.back, swallow.belly, { fork: true, turn: 0.35, lift: 0.26 });
    b.ball(0.05, '#c0492c', { at: [0.03, 0.66, 0.29], ground: true }, 8);
    meadow(b, '#86b558', 2, 8);
  }],
  ['spring', b => { // 鴻雁北
    hills(b, ['#7fae8a', '#93bda0', '#76a27a']);
    [[0.42, 1.2, 0], [0.1, 1.08, 0.2], [0.12, 1.28, -0.2], [-0.24, 0.98, 0.4], [-0.2, 1.36, -0.38]].forEach((at, i) => flying(b, at as Vec3, 0.66 - i * 0.03, '#7a6450', '#e5d8c2', { neck: 0.12, turn: 0.25, lift: i % 2 ? 0.5 : 0.1 }));
    meadow(b, '#86b558', 12, 8);
  }],
  ['spring', b => { // 虹始見
    rainbow(b, ['#ea5b4d', '#f5a13f', '#f8dd5a', '#7cc56a', '#59a5dd', '#8b74c8']);
    cloud(b, -0.66, 0.12, 0.02, 0.62);
    cloud(b, 0.66, 0.12, 0.02, 0.62);
    b.ball(1, '#8cc9d8', { at: [0, 0.012, 0.42], size: [0.3, 0.012, 0.16], ground: true }, 18);
    meadow(b, '#7fb552', 7, 9);
  }],
  // 穀雨
  ['water', b => { // 葭始生
    reeds(b, 13, 0.6, '#93c65c', 4);
    [[-0.5, 0.42], [0.36, 0.5], [0.66, 0.02]].forEach(([x, z], i) => { b.limb([x as number, -0.02, z as number], [(x as number) + 0.02, 0.24, z as number], 0.026, 0.004, '#b3d96f'); b.add(new THREE.TorusGeometry(0.1 + i * 0.02, 0.008, 4, 20), '#dff3f4', { at: [x as number, 0.014, z as number], turn: [Math.PI / 2, 0, 0], ground: true }); });
    stone(b, -0.72, -0.22, 0.14);
  }],
  ['paddy', b => { // 霜止出苗
    range(4).forEach(i => range(5).forEach(k => { const [x, z] = [(k - 2) * 0.28, (i - 1.5) * 0.34]; if (Math.hypot(x, z) < 0.84) tuft(b, x, z, 0.3, 6, '#9fd25c', i * 5 + k); }));
    [[0.14, 0.1], [-0.42, 0.34]].forEach(([x, z]) => b.box(0.2, 0.005, 0.02, '#dff0ec', { at: [x as number, 0.012, z as number], ground: true }));
  }],
  ['spring', b => { // 牡丹華
    b.leaves([0, 0.22, -0.1], [0.62, 0.26, 0.5], { count: 90, leaf: [0.16, 0.2], colors: ['#2f6b41', '#4f9150', '#86bd62'], random: createRandom(2) });
    bloom(b, [0.06, 0.56, 0.18], { petals: 9, size: [0.3, 0.26], colors: ['#e0567f', '#ee7f9f', '#f7a5bb'], layers: 5, cup: 0.12, tilt: [0.75, 0, -0.1] });
    bloom(b, [-0.42, 0.42, 0.16], { petals: 8, size: [0.2, 0.18], colors: ['#fff2f4', '#ffd9e2'], layers: 4, cup: 0.2, tilt: [0.7, 0, 0.35] });
    b.ball(0.075, '#e0567f', { at: [0.46, 0.5, 0.06], size: [0.9, 1.15, 0.9] }, 10);
  }],
  // 立夏
  ['water', b => { // 蛙始鳴
    [[0, 0.1, 0.42], [-0.56, 0.42, 0.24], [0.6, -0.3, 0.26]].forEach(([x, z, r], i) => b.add(new THREE.CylinderGeometry(r, r, 0.025, 22, 1, false, 0.3 + i, TAU - 0.5), i % 2 ? '#6fae5a' : '#7fbd62', { at: [x as number, 0.02, z as number], ground: true }));
    animal(b, drawAnimal('frog'), [0, 0.03, 0.08], 0.92, 0.35);
    b.ball(0.12, '#e9f6d4', { at: [0.11, 0.24, 0.35], size: [1, 0.9, 0.9], ground: true }, 14);
    [0.24, 0.34].forEach((r, i) => b.add(new THREE.TorusGeometry(r, 0.012, 5, 18, 1.1), '#fff3b8', { at: [0.28, 0.42, 0.42], turn: [0, 0.4, -0.3 + i * 0.04], ground: true }));
    reeds(b, 5, 0.6, '#79ad4c', 9, -0.6);
  }],
  ['soil', b => { // 蚯蚓出
    const body = (t: number): Vec3 => [-0.52 + t * 1.05, 0.05 + Math.abs(Math.sin(t * 6.4)) * 0.3, 0.16 + Math.sin(t * 5) * 0.16];
    range(26).forEach(i => b.ball(0.066, i > 16 && i < 21 ? '#f0b3a2' : i % 2 ? '#d98775' : '#cf7a69', { at: body(i / 25), ground: true }, 9));
    [-0.02, 0.05].forEach(d => b.ball(0.014, INK, { at: [body(1)[0] + 0.045, body(1)[1] + 0.03, body(1)[2] + d + 0.02], ground: true }, 6));
    hole(b, -0.55, 0.14, 0.16);
    scatter(8, 0.8, 5).forEach(([x, z], i) => b.blob(0.08, i % 2 ? '#8b6644' : '#6a4a31', createRandom(i), { at: [x, 0.02, z - 0.1], ground: true }));
    [[0.5, -0.4], [-0.1, -0.55], [-0.62, -0.3]].forEach(([x, z], i) => tuft(b, x as number, z as number, 0.26, 6, '#8bbb54', i));
  }],
  ['summer', b => { // 竹笋生
    [[0.1, 0.14, 0.62, 0.17], [-0.36, 0.3, 0.34, 0.12], [0.5, 0.3, 0.22, 0.09]].forEach(([x, z, h, r]) => {
      range(6).forEach(k => {
        const t = k / 6;
        b.add(new THREE.ConeGeometry((r as number) * (1.08 - t * 0.7), (h as number) * 0.42, 9), k % 2 ? '#8b6a45' : '#a98757', { at: [x as number, (h as number) * (0.16 + t * 0.78), z as number], turn: [0, k * 0.9, 0] });
      });
      [0.3, 2.5, 4.5].forEach(a => blade(b, [x as number, (h as number) * 0.92, z as number], 0.14, 0.06, a, '#9ccc55', 0.05));
    });
    [[-0.4, -0.4], [0.02, -0.5], [0.44, -0.36]].forEach(([x, z], i) => {
      range(5).forEach(k => b.cylinder(0.05, 0.05, 0.27, k % 2 ? '#7fae4a' : '#8fbd58', { at: [x as number, 0.12 + k * 0.28, z as number] }, 10));
      range(5).forEach(k => b.cylinder(0.056, 0.056, 0.018, '#dfe8b0', { at: [x as number, 0.26 + k * 0.28, z as number] }, 10));
      range(4).forEach(k => leafPlate(b, [x as number, 1.0 + k * 0.1, z as number], 0.3, 0.06, i + k * 1.7, -0.2, '#86b84e'));
    });
  }],
  // 小満
  ['boards', b => { // 蚕起食桑
    [[0, 0.2, 0.9, 0.62, 0.1], [-0.4, -0.3, 0.6, 0.42, 2.4], [0.5, -0.36, 0.56, 0.4, 1]].forEach(([x, z, l, w, a]) => {
      b.ball(1, '#6fae4c', { at: [x as number, 0.06, z as number], size: [(l as number) / 1.6, 0.03, (w as number) / 1.5], turn: [0, a as number, 0.05] }, 18);
      b.limb([(x as number) - 0.42 * (l as number), 0.09, z as number], [(x as number) + 0.5 * (l as number), 0.095, z as number], 0.012, 0.006, '#a9d67a');
    });
    range(12).forEach(i => b.ball(0.095 - Math.abs(i - 7) * 0.003, i % 3 === 2 ? '#e6e2d4' : '#fbf8ee', { at: [-0.36 + i * 0.066, 0.17 + Math.sin(i * 0.55) * 0.045 + (i > 9 ? 0.05 : 0), 0.2 + Math.sin(i * 0.4) * 0.05], ground: true }, 11));
    [0.03, 0.1].forEach(d => b.ball(0.014, INK, { at: [0.42, 0.24, 0.12 + d * 1.3], ground: true }, 6));
    range(7).forEach(i => b.ball(0.07, '#fdfbf4', { at: [-0.62 + i * 0.05, 0.13, -0.24 + i * 0.02], ground: true }, 9));
    b.ball(0.15, '#fffaf0', { at: [0.6, 0.16, -0.32], size: [1.35, 0.9, 0.9], ground: true }, 14);
  }],
  ['summer', b => { // 紅花栄
    scatter(8, 0.6, 21).forEach(([x, z], i) => {
      const top = stalk(b, x, z - 0.06, 0.42 + (i % 3) * 0.13, [0.03, 0.02], '#6d9a48');
      b.ball(0.075, '#7aa552', { at: top, size: [1, 0.9, 1] }, 10);
      range(16).forEach(k => { const a = k * 2.4; const r = 0.03 + (k / 16) * 0.075; b.limb([top[0], top[1] + 0.04, top[2]], [top[0] + Math.cos(a) * r, top[1] + 0.2 - r * 0.7, top[2] + Math.sin(a) * r], 0.012, 0.008, k % 3 ? '#f7a823' : '#e9632b', { ground: true }); });
      [0.18, 0.3].forEach((y, k) => leafPlate(b, [x, y, z - 0.06], 0.2, 0.07, i + k * 2.5, 0.5, '#7fae4a'));
    });
    meadow(b, '#79ad4c', 5, 7);
  }],
  ['autumn', b => { // 麦秋至
    scatter(26, 0.78, 17).forEach(([x, z], i) => {
      const top = stalk(b, x, z, 0.52 + (i % 5) * 0.04, [0.05, 0.02], '#d9b04e', 0.011);
      range(7).forEach(k => b.ball(0.026, k % 2 ? '#e8bd4e' : '#f3d376', { at: [top[0] + (k % 2 ? 0.02 : -0.02) + k * 0.004, top[1] + k * 0.03, top[2]], size: [0.8, 1.4, 0.8], ground: true }, 6));
      [-0.4, 0, 0.4].forEach(d => b.limb([top[0] + 0.02, top[1] + 0.19, top[2]], [top[0] + 0.05 + d * 0.12, top[1] + 0.36, top[2]], 0.004, 0.002, '#f3d98d', { ground: true }));
    });
  }],
  // 芒種
  ['summer', b => { // 螳螂生
    const g = '#8cc152';
    leafPlate(b, [-0.62, 0.24, 0.06], 1.24, 0.5, 0, 0, '#5f9a48');
    b.limb([-0.5, -0.02, -0.1], [-0.4, 0.24, 0.05], 0.03, 0.02, STEM);
    b.limb([-0.34, 0.42, 0.06], [0.06, 0.52, 0.08], 0.085, 0.05, g);
    b.limb([0.05, 0.52, 0.08], [0.24, 0.86, 0.12], 0.036, 0.03, g);
    b.add(new THREE.ConeGeometry(0.1, 0.13, 3), g, { at: [0.28, 0.91, 0.14], turn: [Math.PI, 0.5, 0], size: [1.15, 1, 0.8] });
    [-1, 1].forEach(s => {
      b.ball(0.042, '#d8f08a', { at: [0.28 + s * 0.075, 0.96, 0.17] }, 9);
      b.ball(0.017, INK, { at: [0.285 + s * 0.08, 0.965, 0.207] }, 6);
      b.limb([0.28 + s * 0.02, 0.97, 0.14], [0.36 + s * 0.12, 1.22, 0.2], 0.007, 0.004, '#6f9a3c');
      b.limb([0.2, 0.78, 0.12], [0.34, 0.6 + s * 0.02, 0.14 + s * 0.18], 0.03, 0.026, g);
      b.limb([0.34, 0.6 + s * 0.02, 0.14 + s * 0.18], [0.48, 0.86, 0.14 + s * 0.14], 0.034, 0.012, '#a5d468');
      b.limb([0.48, 0.86, 0.14 + s * 0.14], [0.56, 0.7, 0.14 + s * 0.13], 0.014, 0.005, '#a5d468');
      b.limb([0, 0.5, 0.08], [0.06, 0.62, 0.08 + s * 0.26], 0.013, 0.01, g);
      b.limb([0.06, 0.62, 0.08 + s * 0.26], [0.14, 0.27, 0.08 + s * 0.32], 0.01, 0.007, g);
      b.limb([-0.16, 0.46, 0.06], [-0.24, 0.62, 0.06 + s * 0.26], 0.013, 0.01, g);
      b.limb([-0.24, 0.62, 0.06 + s * 0.26], [-0.34, 0.26, 0.06 + s * 0.3], 0.01, 0.007, g);
    });
    meadow(b, '#79ad4c', 3, 10);
  }],
  ['summer', b => { // 腐草為蛍
    scatter(15, 0.8, 19).forEach(([x, z], i) => tuft(b, x, z, 0.36, 5, i % 3 ? '#4f8a45' : '#8b8a4a', i));
    const c = b.fresh(); fireflies(c); b.graft(c, { at: [0, 0.42, 0.06], scale: 1.15 });
    b.ball(1, '#4f9fb0', { at: [0.1, 0.01, 0.52], size: [0.36, 0.012, 0.16], ground: true }, 16);
  }],
  ['summer', b => { // 梅子黄
    const tips = tree(b, ['#3f7f42', '#62a24c', '#a4d06a'], { bark: '#5b4636', count: 44, leaf: [0.1, 0.13] });
    tips.forEach((at, i) => range(3).forEach(k => b.ball(0.058, k % 2 ? '#f3c943' : '#e2d95c', { at: [at[0] + Math.cos(i + k * 2.1) * 0.22, at[1] - 0.06 + Math.sin(k * 3) * 0.07, at[2] + 0.2], ground: true }, 11)));
    [[0.34, 0.46], [-0.28, 0.5], [0.06, 0.62]].forEach(([x, z]) => b.ball(0.058, '#f3c943', { at: [x as number, 0.05, z as number] }, 11));
    rain(b, 1.2, 8, 23, 0.12, 0.85);
    meadow(b, '#6fae4c', 9, 8);
  }],
  // 夏至
  ['summer', b => { // 乃東枯
    scatter(8, 0.56, 25).forEach(([x, z], i) => {
      const top = stalk(b, x, z, 0.36 + (i % 3) * 0.08, [0.03, 0.01], '#9a7a4a');
      range(6).forEach(k => range(4).forEach(n => { const a = n * 1.57 + k * 0.8; b.ball(0.034, k % 2 ? '#7a5636' : '#96704a', { at: [top[0] + Math.cos(a) * 0.036, top[1] - 0.06 + k * 0.036, top[2] + Math.sin(a) * 0.036], size: [1, 0.7, 1], ground: true }, 6); }));
      [0.1, 0.2].forEach((y, k) => leafPlate(b, [x, y, z], 0.16, 0.06, i + k * 3, 0.1, '#b39a5a'));
    });
    meadow(b, '#5f9a48', 4, 13, 0.16);
  }],
  ['water', b => { // 菖蒲華
    [[0, 0.1, 0.72], [-0.44, 0, 0.6], [0.44, -0.08, 0.64], [0.2, 0.42, 0.5]].forEach(([x, z, h], i) => {
      const top = stalk(b, x as number, z as number, h as number, [0.01, 0], '#5f9a48');
      const tone = i === 1 ? ['#fbf6ff', '#e9defa'] : ['#6a4fb5', '#8468cc'];
      range(3).forEach(k => {
        const a = (k / 3) * TAU + 0.5;
        const petal = new THREE.SphereGeometry(1, 12, 8);
        petal.scale(0.16, 0.014, 0.1).translate(0.13, -0.02, 0).applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, -a, -0.45, 'YZX')));
        b.add(petal, tone[0] as string, { at: top, ground: true, smooth: true });
        b.ball(0.03, '#f7d23e', { at: [top[0] + Math.cos(a) * 0.07, top[1] + 0.004, top[2] + Math.sin(a) * 0.07], size: [1.4, 0.6, 0.8], turn: [0, -a, 0], ground: true }, 7);
        b.ball(0.055, tone[1] as string, { at: [top[0] + Math.cos(a + 1.05) * 0.04, top[1] + 0.09, top[2] + Math.sin(a + 1.05) * 0.04], size: [0.7, 1.7, 0.45], turn: [0, -a, -0.2], ground: true }, 9);
      });
      range(5).forEach(k => blade(b, [(x as number) + Math.cos(k * 1.3) * 0.06, -0.01, (z as number) + Math.sin(k * 1.3) * 0.06], (h as number) * 0.95, 0.1, k * 1.3, k % 2 ? '#5f9a48' : '#79b355', 0.06));
    });
  }],
  ['summer', b => { // 半夏生
    scatter(7, 0.5, 27).forEach(([x, z], i) => {
      const h = 0.42 + (i % 3) * 0.1;
      const top = stalk(b, x, z, h, [0.02, 0.02]);
      [[0.4, '#fdfbf0'], [2.5, '#fdfbf0'], [4.4, '#8cc05e']].forEach(([a, color]) => leafPlate(b, [top[0], top[1] - 0.03, top[2]], 0.26, 0.15, (a as number) + i, 0.25, color as string));
      [1.3, 3.6].forEach(a => leafPlate(b, [x, h * 0.55, z], 0.24, 0.13, a + i, 0.2, '#6fae4c'));
      range(6).forEach(k => b.ball(0.016, '#f0efb8', { at: [top[0] + k * 0.014, top[1] + 0.03 + k * 0.022 - k * k * 0.0025, top[2]], ground: true }, 6));
    });
    b.ball(1, '#63b3bd', { at: [0.3, 0.01, 0.56], size: [0.34, 0.012, 0.15], ground: true }, 16);
    meadow(b, '#5f9a48', 6, 8);
  }],
  // 小暑
  ['summer', b => { // 温風至
    b.limb([-0.5, -0.02, -0.2], [-0.5, 1.2, -0.2], 0.04, 0.036, '#8a6446');
    b.limb([-0.56, 1.14, -0.2], [0.42, 1.18, 0.02], 0.034, 0.028, '#8a6446');
    b.limb([0.2, 1.16, 0], [0.2, 1.0, 0.04], 0.006, 0.006, WHITE);
    b.add(new THREE.SphereGeometry(0.21, 22, 12, 0, TAU, 0, Math.PI * 0.62), '#bfe4ee', { at: [0.2, 0.82, 0.04], ground: true, smooth: true });
    b.add(new THREE.TorusGeometry(0.195, 0.014, 6, 26), '#eaf7fb', { at: [0.2, 0.745, 0.04], turn: [Math.PI / 2, 0, 0], ground: true });
    [[0.08, 0.86, 0.21], [0.27, 0.8, 0.235]].forEach(([x, y, z]) => { b.ball(0.05, '#e2462f', { at: [x as number, y as number, z as number], size: [1.3, 0.8, 0.3], ground: true }, 9); b.box(0.05, 0.05, 0.01, '#e2462f', { at: [(x as number) - 0.075, y as number, z as number], turn: [0, 0, 0.8], ground: true }); });
    b.limb([0.2, 0.86, 0.04], [0.25, 0.52, 0.08], 0.005, 0.005, WHITE);
    b.box(0.1, 0.27, 0.008, '#fdf6e0', { at: [0.27, 0.4, 0.09], turn: [0, 0.2, 0.2], ground: true });
    scatter(4, 0.5, 6).forEach(([x, z], i) => { const top = stalk(b, x - 0.1, z + 0.2, 0.24 + i * 0.05); bloom(b, top, { petals: 5, size: [0.15, 0.15], colors: ['#5f86d8', '#7da0e6'], heart: WHITE, cup: 0.3 }); });
    meadow(b, '#6fae4c', 7, 10);
  }],
  ['water', b => { // 蓮始開
    [[-0.44, 0.34, 0.26, 0.02], [0.56, 0.2, 0.24, 0.02], [-0.4, -0.36, 0.3, 0.36], [0.4, -0.4, 0.28, 0.46]].forEach(([x, z, r, y]) => {
      if ((y as number) > 0.1) stalk(b, x as number, z as number, y as number);
      b.cylinder(r as number, (r as number) * 0.5, 0.05, '#6fae62', { at: [x as number, y as number, z as number], ground: true }, 20);
      b.ball(0.035, '#dff3f4', { at: [(x as number) + 0.05, (y as number) + 0.045, z as number], ground: true }, 8);
    });
    const top = stalk(b, 0.02, 0.08, 0.5, [0, 0], '#6d9a48', 0.024);
    bloom(b, [top[0], top[1] + 0.04, top[2]], { petals: 8, size: [0.32, 0.17], colors: ['#ffd6e2', '#ffb8cc'], layers: 3, cup: 0.35, tilt: [0.25, 0, 0] });
    const bud = stalk(b, -0.2, -0.1, 0.72, [0.02, 0]);
    b.ball(0.08, '#ff9fba', { at: [bud[0], bud[1] + 0.07, bud[2]], size: [0.85, 1.6, 0.85], ground: true }, 12);
  }],
  ['summer', b => { // 鷹乃学習
    b.limb([-0.1, -0.02, -0.1], [-0.04, 0.66, -0.06], 0.075, 0.055, BARK);
    b.limb([-0.05, 0.6, -0.06], [0.5, 0.72, 0.02], 0.045, 0.03, BARK);
    const c = b.fresh();
    smallBird(c, { body: '#7a5c42', belly: '#f1e2c6', cap: '#6b4e38', wing: '#5b412e', beak: '#3a3a42' });
    [-1, 1].forEach(s => range(5).forEach(k => c.ball(1, k % 2 ? '#5b412e' : '#7a5c42', { at: [s * (0.34 + k * 0.11), 0.56 + k * 0.07 - k * k * 0.006, -0.08], size: [0.09, 0.23 - k * 0.018, 0.022], turn: [0, 0, s * (-0.5 - k * 0.12)], ground: true }, 9)));
    [[-0.07, 0.3], [0.07, 0.3], [0, 0.22], [-0.09, 0.18], [0.09, 0.18]].forEach(([x, y]) => c.ball(0.022, '#9b7a58', { at: [x as number, y as number, 0.3], size: [1, 1.7, 0.4], ground: true }, 6));
    b.graft(c, { at: [0.14, 0.66, 0], scale: 0.82, turn: 0.35 });
    meadow(b, '#6fae4c', 10, 11);
  }],
  // 大暑
  ['summer', b => { // 桐始結花
    const tips = tree(b, null, { height: 1.05, bark: '#8b7460' });
    tips.forEach((at, i) => {
      range(3).forEach(k => b.ball(1, k % 2 ? '#5f9a48' : '#79b355', { at: [at[0] + Math.cos(i + k * 2.1) * 0.17, at[1] - 0.05, at[2] + Math.sin(i + k * 2.1) * 0.15], size: [0.2, 0.02, 0.17], turn: [0.3, i + k, 0.25], ground: true }, 12));
      range(8).forEach(k => b.ball(0.03, k % 2 ? '#b08a4a' : '#c9a35e', { at: [at[0] + Math.cos(k * 2.4) * (0.07 - k * 0.006), at[1] + 0.05 + k * 0.03, at[2] + Math.sin(k * 2.4) * (0.07 - k * 0.006)], ground: true }, 7));
    });
    meadow(b, '#6fae4c', 12, 9);
  }],
  ['soil', b => { // 土潤溽暑
    b.cylinder(0.21, 0.17, 0.3, '#d3a56a', { at: [0.18, 0.15, 0.06] }, 18);
    b.cylinder(0.185, 0.185, 0.01, '#7fc4d4', { at: [0.18, 0.28, 0.06], ground: true }, 18);
    [0.07, 0.23].forEach(y => b.add(new THREE.TorusGeometry(0.196, 0.012, 5, 26), '#8fae58', { at: [0.18, y, 0.06], turn: [Math.PI / 2, 0, 0], ground: true }));
    b.add(new THREE.TorusGeometry(0.2, 0.017, 6, 22, Math.PI), '#b98a52', { at: [0.18, 0.28, 0.06], ground: true });
    b.limb([0.3, 0.3, 0.14], [0.66, 0.44, 0.34], 0.014, 0.012, '#d9b47a');
    b.cylinder(0.055, 0.055, 0.09, '#d9b47a', { at: [0.29, 0.31, 0.13] }, 12);
    [[-0.36, 0.3, 0.3], [0.3, 0.56, 0.22], [-0.5, -0.24, 0.2]].forEach(([x, z, r]) => b.ball(1, '#5a4030', { at: [x as number, 0.008, z as number], size: [r as number, 0.01, (r as number) * 0.6], ground: true }, 16));
    range(8).forEach(i => b.ball(0.026, DROP, { at: [-0.1 - i * 0.07, 0.34 - i * i * 0.0052 + i * 0.012, 0.2 + i * 0.03], ground: true }, 7));
    [[-0.52, -0.36, 0.9], [-0.2, -0.56, 0.74]].forEach(([x, z, h], n) => { b.limb([x as number, 0, z as number], [x as number, h as number, z as number], 0.013, 0.013, '#c9b47a'); range(5).forEach(k => leafPlate(b, [x as number, 0.12 + k * 0.15, z as number], 0.2, 0.15, k * 2.3, 0.1, '#6fae4c')); range(3).forEach(k => bloom(b, [(x as number) + (k % 2 ? 0.1 : -0.08), 0.24 + k * 0.2, (z as number) + 0.1], { petals: 5, size: [0.12, 0.13], colors: n ? ['#7a5cc2', '#8f73d2'] : ['#4f7fd6', '#6f98e4'], heart: WHITE, tilt: [1.2, 0, 0] })); });
  }],
  ['summer', b => { // 大雨時行
    cloud(b, -0.1, 0.94, -0.1, 1.3, STORM);
    [[0.12, 1.24, 0.95], [-0.06, 1.5, 0.6]].forEach(([x, y, s]) => cloud(b, x as number, y as number, -0.22, s as number, '#f1f4f8'));
    rain(b, 0.85, 40, 9, 0.24, 0.82);
    [[-0.2, 0.36, 0.24], [0.4, 0.14, 0.18]].forEach(([x, z, r]) => { b.ball(1, '#7fc4d4', { at: [x as number, 0.01, z as number], size: [r as number, 0.012, (r as number) * 0.7], ground: true }, 16); splash(b, x as number, z as number, (r as number) * 0.4); });
    meadow(b, '#5f9a48', 4, 11);
  }],
  // 立秋
  ['summer', b => { // 涼風至
    [[0, 0.1, 0.8, 0.3, ['#e2562b', '#f5a13f']], [-0.46, 0.2, 0.56, 0.2, ['#4f8fd0', '#9cc8ec']], [0.48, 0.26, 0.48, 0.18, ['#f0bf3c', '#fbe08a']]].forEach(([x, z, h, r, colors]) => {
      const [px, pz, ph, pr] = [x, z, h, r] as [number, number, number, number];
      b.limb([px, -0.02, pz], [px, ph, pz], 0.014, 0.012, '#d9bd8a');
      range(6).forEach(i => {
        const a = (i / 6) * TAU + 0.3;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        const shape = new THREE.Shape();
        shape.moveTo(0, 0);
        shape.lineTo(c * pr, s * pr);
        shape.lineTo((c - s) * pr * 0.55, (s + c) * pr * 0.55);
        b.add(new THREE.ExtrudeGeometry(shape, { depth: 0.012, bevelEnabled: false }), (colors as string[])[i % 2] as string, { at: [px, ph, pz + 0.03 + (i % 2) * 0.01], ground: true });
      });
      b.ball(0.028, WHITE, { at: [px, ph, pz + 0.07], ground: true }, 9);
    });
    [[-0.3, 0.98, 0.7], [0.3, 1.18, 0.5]].forEach(([x, y, l]) => { mist(b, x as number, y as number, -0.3, l as number, '#eaf6fa'); });
    scatter(10, 0.8, 8).forEach(([x, z], i) => range(4).forEach(k => blade(b, [x + k * 0.02, 0, z], 0.24, 0.2, 0.1 + k * 0.12, i % 2 ? '#7fb552' : '#a9c45c')));
  }],
  ['summer', b => { // 寒蝉鳴
    b.cylinder(0.2, 0.27, 1.25, '#b08c68', { at: [-0.06, 0.6, -0.12] }, 12);
    range(9).forEach(i => b.box(0.03, 0.2, 0.03, '#95734f', { at: [-0.06 + Math.cos(i * 0.7) * 0.225, 0.2 + ((i * 0.37) % 1) * 0.9, -0.12 + Math.sin(i * 0.7) * 0.225], turn: [0, i, 0.05] }));
    b.ball(0.1, '#6a7a48', { at: [0, 0.78, 0.13], size: [0.95, 1.5, 0.8], ground: true }, 12);
    b.ball(0.085, '#4c5a3a', { at: [0, 0.94, 0.14], size: [1.25, 0.7, 0.85], ground: true }, 12);
    b.ball(0.07, '#8b6a45', { at: [0, 0.6, 0.12], size: [0.85, 1.6, 0.8], ground: true }, 10);
    [-1, 1].forEach(s => {
      b.ball(0.03, '#c2542f', { at: [s * 0.095, 0.965, 0.18], ground: true }, 8);
      b.ball(1, '#d9ebe6', { at: [s * 0.1, 0.64, 0.2], size: [0.085, 0.3, 0.014], turn: [0.08, 0, s * 0.16], ground: true }, 12);
      b.limb([s * 0.03, 0.88, 0.21], [s * 0.13, 0.46, 0.21], 0.007, 0.005, '#5f7a4a', { ground: true });
      [0.72, 0.84].forEach(y => b.limb([s * 0.07, y, 0.13], [s * 0.19, y + 0.05, 0.1], 0.012, 0.008, '#4c5a3a', { ground: true }));
    });
    b.leaves([-0.1, 1.3, -0.16], [0.6, 0.26, 0.5], { count: 80, leaf: [0.12, 0.15], colors: ['#3f7f42', '#62a24c', '#a4d06a'], random: createRandom(9) });
    [0.2, 0.31].forEach(r => b.add(new THREE.TorusGeometry(r, 0.012, 5, 18, 1.2), '#ffe9a8', { at: [0.2, 0.8, 0.24], turn: [0, 0, -0.6], ground: true }));
    meadow(b, '#6fae4c', 3, 10);
  }],
  ['summer', b => { // 蒙霧升降
    [[-0.44, -0.3, 0.95], [0.1, -0.4, 1.15], [0.54, -0.16, 0.8], [-0.12, 0.1, 0.62]].forEach(([x, z, h], i) => {
      b.limb([x as number, -0.02, z as number], [x as number, (h as number) * 0.4, z as number], 0.045, 0.035, BARK);
      range(4).forEach(k => b.add(new THREE.ConeGeometry(0.25 * (1 - k * 0.19), (h as number) * 0.36, 9), ['#4f7f62', '#5f8f70', '#6f9f80'][(i + k) % 3] as string, { at: [x as number, (h as number) * (0.32 + k * 0.2), z as number], ground: true }));
    });
    [[-0.2, 0.16, 0.42, 1.2], [0.2, 0.36, 0.26, 1.0], [-0.3, 0.6, 0.08, 0.8], [0.26, 0.84, -0.1, 0.6]].forEach(([x, y, z, l]) => mist(b, x as number, y as number, z as number, l as number));
  }],
  // 処暑
  ['summer', b => { // 綿柎開
    [[0, 0, 0.72], [-0.46, 0.12, 0.54], [0.44, 0.16, 0.58]].forEach(([x, z, h], n) => {
      stalk(b, x as number, z as number, h as number, [0.02, 0], '#8b6a45', 0.022);
      [[0.4, 0.95], [2.6, 0.7], [4.6, 0.8]].forEach(([a, t], k) => {
        const from: Vec3 = [(x as number) + 0.015, (h as number) * (t as number) * 0.9, z as number];
        const at: Vec3 = [from[0] + Math.cos((a as number) + n) * 0.17, from[1] + 0.12, from[2] + Math.sin((a as number) + n) * 0.17];
        b.limb(from, at, 0.012, 0.009, '#8b6a45');
        range(4).forEach(i => b.ball(1, '#a8814f', { at: [at[0] + Math.cos(i * 1.57) * 0.07, at[1] - 0.02, at[2] + Math.sin(i * 1.57) * 0.07], size: [0.06, 0.012, 0.035], turn: [0, -i * 1.57, 0.4], ground: true }, 7));
        range(5).forEach(i => b.ball(0.068, i % 2 ? '#ffffff' : '#f6f2e8', { at: [at[0] + Math.cos(i * 1.57) * 0.045 * (i < 4 ? 1 : 0), at[1] + 0.045 + (i === 4 ? 0.045 : 0), at[2] + Math.sin(i * 1.57) * 0.045 * (i < 4 ? 1 : 0)], ground: true }, 11));
        leafPlate(b, [from[0], from[1] - 0.1 - k * 0.03, from[2]], 0.22, 0.17, (a as number) + n + 1.4, 0.1, '#7fae4a');
      });
    });
    meadow(b, '#8bb04e', 5, 9);
  }],
  ['summer', b => { // 天地始粛
    scatter(6, 0.5, 31).forEach(([x, z], i) => {
      const top = stalk(b, x, z, 0.44 + (i % 3) * 0.14, [0.04, 0.02]);
      bloom(b, top, { petals: 5, size: [0.17, 0.15], colors: ['#6a5cc8', '#7f74da'], heart: '#f6f0c8', cup: 0.35, tilt: [0.85, 0, (i % 2) * 0.4 - 0.2] });
      if (i % 2) { b.limb([x, 0.3, z], [x - 0.12, 0.46, z + 0.04], 0.01, 0.008, STEM); b.ball(0.05, '#8f86e0', { at: [x - 0.13, 0.5, z + 0.04], ground: true }, 6); }
      [0.14, 0.26].forEach((y, k) => leafPlate(b, [x, y, z], 0.18, 0.06, i * 1.3 + k * 2.8, 0.4, '#79ad4c'));
    });
    [[-0.5, -0.34, 0.9, 2.8], [0.56, -0.36, 0.84, 0.3]].forEach(([x, z, h, a]) => drawPampas(b, x as number, z as number, h as number, a as number, '#d9b8a0'));
    meadow(b, '#8bb04e', 9, 10);
  }],
  ['autumn', b => { // 禾乃登
    scatter(24, 0.74, 33).forEach(([x, z], i) => { riceEar(b, x, z, 0.52 + (i % 4) * 0.04, 0.3 + (i % 3) * 0.3, '#e0b445'); blade(b, [x, 0, z], 0.4, 0.14, i * 1.7, '#bdb553', 0.03); });
    const c = b.fresh(); dragonfly(c); b.graft(c, { at: [0.1, 0.92, 0.2], scale: 0.62, turn: 0.9 });
  }],
  // 白露
  ['summer', b => { // 草露白
    scatter(8, 0.6, 35).forEach(([x, z], i) => range(5).forEach(k => {
      const [h, lean, a] = [0.56 - k * 0.05, 0.26 + k * 0.02, i * 1.1 + k * 1.26];
      blade(b, [x, -0.01, z], h, lean, a, k % 2 ? '#6fa353' : '#8dbb66', 0.05);
      if ((i + k) % 2) return;
      [0.62, 0.96].forEach(t => b.ball(t > 0.9 ? 0.034 : 0.025, '#eafaff', { at: [x + Math.cos(a) * lean * t * t, h * t * (1 - (lean / h) * t * 0.16) + 0.012, z + Math.sin(a) * lean * t * t], ground: true }, 9));
    }));
  }],
  ['stream', b => { // 鶺鴒鳴
    stone(b, 0, 0.26, 0.24, '#a9a7a0', 3); stone(b, -0.56, 0.42, 0.13, '#8f8d88', 4); stone(b, 0.6, 0.5, 0.11, '#b9b5ac', 6);
    const c = b.fresh();
    smallBird(c, { body: '#8a93a0', belly: '#fdfbf4', cap: '#3a3f4a', wing: '#4b525e', beak: INK });
    c.ball(0.1, INK, { at: [0, 0.44, 0.25], size: [1.1, 0.7, 0.6] }, 9);
    c.box(0.09, 0.025, 0.5, INK, { at: [0, 0.52, -0.6], turn: [0.35, 0, 0] });
    b.graft(c, { at: [0, 0.24, 0.26], scale: 0.78, turn: 0.95 });
    [[-0.5, -0.36], [0.4, -0.4], [0, -0.6]].forEach(([x, z], i) => drawPampas(b, x as number, z as number, 0.7 + i * 0.08, i * 2));
    meadow(b, '#86a852', 5, 6);
  }],
  ['autumn', b => { // 玄鳥去
    eaves(b);
    nest(b, [-0.3, 0.86, -0.26], 0.15, null, '#8b6a4a');
    [[0.1, 0.5, 0.44, 0.95], [0.6, 0.82, 0.34, 0.72], [-0.36, 0.36, 0.56, 0.72]].forEach(([x, y, z, s], i) => flying(b, [x, y, z] as Vec3, s as number, swallow.back, swallow.belly, { fork: true, turn: 0.5, lift: i % 2 ? 0.1 : 0.34 }));
    meadow(b, '#b3a552', 2, 9);
  }],
  // 秋分
  ['autumn', b => { // 雷乃収声
    scatter(8, 0.56, 37).forEach(([x, z], i) => {
      const top = stalk(b, x, z, 0.46 + (i % 3) * 0.1, [0, 0], '#7fa04c');
      range(8).forEach(k => {
        const a = (k / 8) * TAU;
        range(3).forEach(n => { const p = (t: number): Vec3 => [top[0] + Math.cos(a) * (0.03 + t * 0.13), top[1] + Math.sin(t * 2.6) * 0.075, top[2] + Math.sin(a) * (0.03 + t * 0.13)]; b.limb(p(n / 3), p((n + 1) / 3), 0.014, 0.01, n % 2 ? '#e8432f' : '#d6301f', { ground: true }); });
        b.limb(top, [top[0] + Math.cos(a + 0.4) * 0.19, top[1] + 0.15, top[2] + Math.sin(a + 0.4) * 0.19], 0.005, 0.004, '#f0634a', { ground: true });
      });
    });
    cloud(b, 0.3, 1.2, -0.3, 0.7); cloud(b, -0.44, 1.02, -0.4, 0.45);
    meadow(b, '#a8a24e', 4, 11);
  }],
  ['autumn', b => { // 蟄虫坏戸
    b.ball(0.42, '#8f6a46', { at: [-0.12, 0, -0.1], size: [1.25, 0.75, 1] }, 16);
    b.ball(0.15, '#2f2119', { at: [0.06, 0.12, 0.25], size: [1, 0.95, 0.4], ground: true }, 14);
    b.ball(1, '#c9693a', { at: [0.22, 0.17, 0.33], size: [0.13, 0.2, 0.016], turn: [-0.15, 0.4, -0.35], ground: true }, 12);
    b.limb([0.16, 0, 0.36], [0.29, 0.34, 0.33], 0.008, 0.005, '#8d4422', { ground: true });
    beetle(b, [-0.12, 0.02, 0.52], 0.72, '#3f6a4a', null, 2.5);
    scatter(10, 0.84, 7).forEach(([x, z], i) => b.ball(1, ['#d8763a', '#c2502b', '#e0a746'][i % 3] as string, { at: [x, Math.hypot(x + 0.12, z + 0.1) < 0.5 ? 0.3 : 0.02, z], size: [0.075, 0.012, 0.05], turn: [0, i, 0.1], ground: true }, 8));
    meadow(b, '#a8a24e', 8, 8);
  }],
  ['soil', b => { // 水始涸
    [[-0.6, 0.04], [0.6, 0.04]].forEach(([x, z]) => { b.limb([(x as number) - 0.1, 0, (z as number) - 0.14], [x as number, 0.74, z as number], 0.022, 0.02, '#a8875a'); b.limb([(x as number) + 0.1, 0, (z as number) + 0.14], [x as number, 0.74, z as number], 0.022, 0.02, '#a8875a'); });
    b.limb([-0.74, 0.68, 0.04], [0.74, 0.68, 0.04], 0.024, 0.024, '#a8875a');
    range(9).forEach(i => [-1, 1].forEach(s => { const x = -0.52 + i * 0.13; b.limb([x, 0.7, 0.04], [x, 0.24, 0.04 + s * 0.16], 0.026, 0.052, i % 2 ? '#e6c66c' : '#c2983a'); b.add(new THREE.TorusGeometry(0.034, 0.01, 5, 12), '#f3e2ac', { at: [x, 0.6, 0.04 + s * 0.035], turn: [Math.PI / 2, 0, 0], ground: true }); }));
    range(12).forEach(i => { const [x, z] = [((i % 4) - 1.5) * 0.34, i < 4 ? 0.42 : i < 8 ? 0.66 : -0.46]; if (Math.hypot(x, z) < 0.86) tuft(b, x, z, 0.09, 6, '#cbb568', i); });
  }],
  // 寒露
  ['water', b => { // 鴻雁来
    const goose = (at: Vec3, scale: number, turn: number) => {
      const c = b.fresh();
      c.ball(0.27, '#8b7259', { at: [0, 0.16, -0.03], size: [0.86, 0.72, 1.45], ground: true });
      c.ball(0.2, '#e5d8c2', { at: [0, 0.14, 0.2], size: [0.9, 0.8, 1], ground: true });
      c.limb([0, 0.24, 0.26], [0, 0.6, 0.34], 0.085, 0.06, '#7a6450', { ground: true });
      c.ball(0.095, '#7a6450', { at: [0, 0.64, 0.37], size: [0.9, 0.9, 1.15], ground: true }, 11);
      c.add(new THREE.ConeGeometry(0.04, 0.14, 7), '#e08a3a', { at: [0, 0.625, 0.52], turn: [Math.PI / 2, 0, 0], ground: true });
      [-1, 1].forEach(s => { c.ball(0.014, INK, { at: [s * 0.07, 0.67, 0.42], ground: true }, 6); c.ball(0.2, '#6b5542', { at: [s * 0.18, 0.21, -0.1], size: [0.34, 0.66, 1.5], ground: true }, 10); });
      b.graft(c, { at, scale, turn });
    };
    goose([0.08, -0.04, 0.26], 0.95, 0.9); goose([-0.44, -0.03, -0.1], 0.7, 0.4);
    flying(b, [0.36, 0.98, -0.2], 0.72, '#7a6450', '#e5d8c2', { neck: 0.12, turn: -2.6, lift: 0.6 });
    reeds(b, 7, 0.75, '#c2b05a', 6, -0.5);
  }],
  ['autumn', b => { // 菊花開
    b.leaves([0, 0.14, -0.06], [0.62, 0.17, 0.5], { count: 80, leaf: [0.12, 0.14], colors: ['#3f6b42', '#5f8f50', '#8fb566'], random: createRandom(5) });
    [[0.02, 0.46, 0.2, 0.24, ['#f5bf2f', '#ffda5e']], [-0.4, 0.36, 0.14, 0.18, ['#fffdf4', '#f3ead4']], [0.42, 0.38, 0.12, 0.18, ['#b8487a', '#d46f9b']], [-0.12, 0.56, -0.24, 0.17, ['#fffdf4', '#f3ead4']], [0.26, 0.58, -0.22, 0.16, ['#f5bf2f', '#ffda5e']]].forEach(([x, y, z, r, colors]) => {
      stalk(b, x as number, z as number, y as number);
      bloom(b, [x, y, z] as Vec3, { petals: 15, size: [r as number, 0.05], colors: colors as string[], layers: 4, cup: 0.1, tilt: [0.75, 0, 0], heart: (colors as string[])[0] });
    });
  }],
  ['boards', b => { // 蟋蟀在戸
    b.box(1.24, 1.05, 0.05, '#8a6446', { at: [0, 0.54, -0.44] });
    [-0.3, 0.3].forEach(x => { b.box(0.55, 0.95, 0.02, '#fff6df', { at: [x, 0.54, -0.41], glow: true }); [0.24, 0.48, 0.72].forEach(y => b.box(0.55, 0.018, 0.02, '#6f4e36', { at: [x, y + 0.04, -0.395] })); [-0.09, 0.09].forEach(d => b.box(0.018, 0.95, 0.02, '#6f4e36', { at: [x + d, 0.54, -0.395] })); });
    b.light(0, 0.6, -0.2);
    [-0.5, -0.17, 0.16, 0.49].forEach(z => b.box(1.7, 0.006, 0.014, '#a37a4b', { at: [0, 0.004, z], ground: true }));
    b.ball(0.13, '#7a4a2c', { at: [0.06, 0.14, 0.26], size: [0.8, 0.8, 1.5], turn: [0, 0.9, 0] }, 12);
    b.ball(0.095, '#5b3420', { at: [0.2, 0.17, 0.38] }, 11);
    [-1, 1].forEach(s => {
      b.ball(0.02, WHITE, { at: [0.255 - s * 0.03, 0.2, 0.42 + s * 0.045] }, 7);
      b.limb([0.25, 0.23, 0.42], [0.62 - s * 0.05, 0.46 + s * 0.04, 0.5 + s * 0.16], 0.006, 0.003, '#5b3420');
      const [hx, hz] = [0.02 + s * 0.13, 0.22 - s * 0.16];
      b.limb([0.04, 0.12, 0.22], [hx - 0.13, 0.34, hz - 0.06], 0.036, 0.018, '#7a4a2c');
      b.limb([hx - 0.13, 0.34, hz - 0.06], [hx - 0.26, 0.01, hz - 0.16], 0.014, 0.009, '#5b3420');
      b.limb([0.14, 0.1, 0.32], [0.16 + s * 0.13, 0, 0.36 - s * 0.14], 0.013, 0.009, '#5b3420');
    });
  }],
  // 霜降
  ['autumn', b => { // 霜始降
    scatter(12, 0.76, 41).forEach(([x, z], i) => {
      const a = i * 1.9;
      b.ball(1, ['#c9693a', '#d99a45', '#a8492b', '#b8a052'][i % 4] as string, { at: [x, 0.045 + (i % 3) * 0.012, z], size: [0.17, 0.016, 0.11], turn: [0.1, a, 0.12], ground: true }, 11);
      range(9).forEach(k => { const t = (k / 9) * TAU; b.ball(0.016, '#f7fcff', { at: [x + Math.cos(t) * Math.cos(a) * 0.155 + Math.sin(t) * Math.sin(a) * 0.1, 0.068 + (i % 3) * 0.012, z - Math.cos(t) * Math.sin(a) * 0.155 + Math.sin(t) * Math.cos(a) * 0.1], ground: true }, 5); });
    });
    scatter(9, 0.86, 4).forEach(([x, z], i) => tuft(b, x, z, 0.24, 5, i % 2 ? '#e6f0ee' : '#c2cfae', i));
    tree(b, null, { height: 0.85, x: 0.3, z: -0.42 });
    [[0.02, 0.62], [0.6, 0.66], [0.34, 0.84]].forEach(([x, y]) => b.ball(0.075, '#ec7a2c', { at: [x as number, y as number, -0.34], size: [1.1, 0.85, 1.1], ground: true }, 12));
  }],
  ['autumn', b => { // 霎時施
    b.limb([0.12, 0.05, 0.16], [-0.1, 0.72, -0.06], 0.02, 0.018, '#8a6446');
    const top = new THREE.ConeGeometry(0.6, 0.26, 16, 1, false);
    b.add(top, '#c8372a', { at: [-0.14, 0.76, -0.08], turn: [0.2, 0, 0.26], ground: true });
    b.add(new THREE.CylinderGeometry(0.3, 0.42, 0.075, 16, 1, true), '#fbf1dc', { at: [-0.135, 0.77, -0.075], turn: [0.2, 0, 0.26], ground: true });
    b.ball(0.034, '#3a2c28', { at: [-0.175, 0.9, -0.05], ground: true }, 8);
    cloud(b, 0.44, 1.2, -0.3, 0.72, '#c9d2de');
    rain(b, 1.1, 12, 4, 0.1, 0.86);
    b.ball(1, '#7fb9c9', { at: [-0.36, 0.01, 0.44], size: [0.24, 0.012, 0.13], ground: true }, 14);
    scatter(9, 0.84, 9).forEach(([x, z], i) => b.ball(1, i % 2 ? '#d8763a' : '#c2502b', { at: [x, 0.02, z], size: [0.065, 0.012, 0.045], turn: [0, i, 0], ground: true }, 8));
    meadow(b, '#a8a24e', 6, 8);
  }],
  ['autumn', b => { // 楓蔦黄
    tree(b, ['#a5281a', '#e2562b', '#f8a544'], { count: 60, leaf: [0.11, 0.15], x: -0.12 });
    stone(b, 0.5, 0.2, 0.24, '#a3a29b', 2);
    range(12).forEach(i => b.ball(1, ['#f0b63c', '#e07a2e', '#c23a22'][i % 3] as string, { at: [0.32 + (i % 4) * 0.12, 0.1 + ((i * 0.29) % 1) * 0.24, 0.4 - (i % 3) * 0.06], size: [0.055, 0.05, 0.014], turn: [0.6, 0, i], ground: true }, 7));
    scatter(16, 0.84, 13).forEach(([x, z], i) => b.ball(1, ['#e2562b', '#f0983a', '#c23a22'][i % 3] as string, { at: [x, 0.02, z], size: [0.06, 0.012, 0.05], turn: [0, i, 0], ground: true }, 7));
  }],
  // 立冬
  ['autumn', b => { // 山茶始開
    b.leaves([0, 0.44, -0.14], [0.62, 0.5, 0.46], { count: 150, leaf: [0.12, 0.16], colors: ['#23553a', '#3a7748', '#6ba25c'], random: createRandom(8) });
    [[-0.34, 0.5, 0.26], [0.06, 0.74, 0.24], [0.4, 0.42, 0.24], [0.02, 0.3, 0.36], [-0.12, 0.94, 0.02], [0.44, 0.76, 0.06]].forEach((at, i) => bloom(b, at as Vec3, { petals: 7, size: [0.16, 0.14], colors: i % 3 ? ['#e2587c', '#f07f9c'] : ['#fff5f6', '#ffdfe7'], heart: '#f3cf4a', cup: 0.2, tilt: [1.05, 0, 0] }));
    scatter(12, 0.8, 9).forEach(([x, z], i) => z > -0.1 && b.ball(1, i % 3 ? '#ee7a98' : '#ffe6ec', { at: [x, 0.018, z], size: [0.055, 0.01, 0.04], turn: [0, i, 0], ground: true }, 7));
  }],
  ['soil', b => { // 地始凍
    scatter(56, 0.72, 43).forEach(([x, z], i) => { const h = 0.12 + ((i * 0.41) % 1) * 0.2; b.limb([x, -0.01, z], [x + 0.02, h, z + 0.01], 0.022, 0.016, i % 3 ? '#e4f3fa' : '#c9e4f0', { ground: true }); if (i % 3 === 0) b.blob(0.075, i % 2 ? '#7b583a' : '#93704e', createRandom(i), { at: [x + 0.02, h + 0.02, z], size: [1.3, 0.6, 1.1], ground: true }); });
    [[-0.62, 0.44], [0.66, 0.3], [0.1, 0.8]].forEach(([x, z], i) => tuft(b, x as number, z as number, 0.2, 5, '#c5cfaa', i));
  }],
  ['autumn', b => { // 金盞香
    [[0, 0.12, 0.6], [-0.36, 0.2, 0.5], [0.36, 0.2, 0.54], [-0.16, -0.24, 0.64], [0.24, -0.24, 0.58]].forEach(([x, z, h], i) => {
      const top = stalk(b, x as number, z as number, h as number, [0.02, 0.05], '#6d9a48');
      bloom(b, top, { petals: 6, size: [0.16, 0.12], colors: ['#ffffff', '#f7f6ec'], heart: '#f5b52a', cup: 0.05, tilt: [1.2, 0, i * 0.3 - 0.6] });
      b.add(new THREE.CylinderGeometry(0.052, 0.034, 0.06, 12, 1, false), '#f9c838', { at: [top[0], top[1] + 0.015, top[2] + 0.045], turn: [1.2, 0, 0], ground: true });
      range(4).forEach(k => blade(b, [x as number, -0.01, z as number], (h as number) * 0.9, 0.12, i + k * 1.6, '#6fa353', 0.05));
    });
    meadow(b, '#a8a24e', 4, 7);
  }],
  // 小雪
  ['autumn', b => { // 虹蔵不見
    const tips = tree(b, null, { height: 0.95, x: -0.16 });
    b.ball(0.085, '#ec7a2c', { at: [(tips[1] as Vec3)[0], (tips[1] as Vec3)[1] - 0.1, (tips[1] as Vec3)[2] + 0.02], size: [1.1, 0.85, 1.1], ground: true }, 14);
    range(4).forEach(i => leafPlate(b, [(tips[1] as Vec3)[0], (tips[1] as Vec3)[1] - 0.03, (tips[1] as Vec3)[2]], 0.08, 0.04, i * 1.57, 0, '#6d7a3a'));
    b.limb([(tips[1] as Vec3)[0], (tips[1] as Vec3)[1], (tips[1] as Vec3)[2]], [(tips[1] as Vec3)[0], (tips[1] as Vec3)[1] - 0.05, (tips[1] as Vec3)[2]], 0.008, 0.008, BARK);
    [[-0.34, 1.2, 0.95], [0.4, 1.08, 0.85]].forEach(([x, y, s]) => cloud(b, x as number, y as number, -0.34, s as number, '#dfe5ec'));
    const c = b.fresh(); sparrow(c); b.graft(c, { at: [0.46, 0, 0.4], scale: 0.42, turn: -0.4 });
    meadow(b, '#b3a552', 3, 12);
  }],
  ['autumn', b => { // 朔風払葉
    tree(b, null, { height: 1.1, x: -0.36, z: -0.16, seed: 6 });
    range(18).forEach(i => { const t = i / 18; b.ball(1, ['#d8763a', '#c2502b', '#e0a746', '#9c6a3a'][i % 4] as string, { at: [-0.3 + t * 1.15, 0.28 + ((i * 0.37) % 1) * 0.85, 0.1 + ((i * 0.61) % 1) * 0.5 - 0.1], size: [0.075, 0.012, 0.05], turn: [i, i * 0.7, i * 1.3], ground: true }, 8); });
    [[0.24, 0.98, 0.7], [0.1, 0.62, 0.9], [0.36, 0.34, 0.56]].forEach(([x, y, l]) => mist(b, x as number, y as number, -0.3, l as number, '#e6eff4'));
    scatter(10, 0.8, 6).forEach(([x, z]) => range(3).forEach(k => blade(b, [x + k * 0.02, 0, z], 0.18, 0.2, 0.1 + k * 0.1, '#b9a765')));
  }],
  ['autumn', b => { // 橘始黄
    const tips = tree(b, ['#23553a', '#3f7f42', '#7bb05c'], { count: 62, leaf: [0.1, 0.15] });
    tips.forEach((at, i) => range(3).forEach(k => b.ball(0.062, k % 2 ? '#f6b72f' : '#f39a26', { at: [at[0] + Math.cos(i + k * 2.1) * 0.2, at[1] - 0.05 + Math.sin(k * 2.7) * 0.09, at[2] + 0.2], size: [1.08, 0.92, 1.08], ground: true }, 12)));
    [[0.3, 0.5], [-0.34, 0.44]].forEach(([x, z]) => b.ball(0.062, '#f39a26', { at: [x as number, 0.05, z as number] }, 12));
    meadow(b, '#b3a552', 5, 9);
  }],
  // 大雪
  ['snow', b => { // 閉塞成冬
    hills(b, ['#e6edf3', '#f2f6f9', '#d8e3ec']);
    [[-0.4, 0.94, 1.0, '#8b97ab'], [0.34, 1.02, 1.15, '#a1acbe'], [0, 1.24, 0.95, '#b6c0ce']].forEach(([x, y, s, c]) => cloud(b, x as number, y as number, -0.16, s as number, c as string));
    scatter(20, 0.84, 7).forEach(([x, z], i) => b.ball(0.022, '#ffffff', { at: [x, 0.16 + ((i * 0.41) % 1) * 0.6, z], ground: true }, 7));
    [[-0.3, 0.4, 0.34], [0.44, 0.44, 0.26]].forEach(([x, z, h]) => range(3).forEach(k => b.add(new THREE.ConeGeometry(0.16 - k * 0.04, (h as number) * 0.6, 8), '#4f7f62', { at: [x as number, (h as number) * (0.3 + k * 0.3), z as number], snow: true })));
  }],
  ['snow', b => { // 熊蟄穴
    range(9).forEach(i => { const a = Math.PI * (i / 8); b.blob(0.26, i % 2 ? '#8f8a84' : '#a5a099', createRandom(i + 2), { at: [Math.cos(a) * 0.52, Math.sin(a) * 0.54 + 0.06, -0.14], size: [1, 1, 1.3], snow: true }); });
    b.ball(0.44, '#2b2430', { at: [0, 0.2, -0.16], size: [1, 1, 0.6], ground: true }, 16);
    b.ball(0.33, '#5f4433', { at: [0.02, 0.14, 0.1], size: [1.2, 0.72, 0.85], ground: true }, 16);
    b.ball(0.19, '#6b4e3a', { at: [-0.2, 0.2, 0.32], ground: true }, 14);
    b.ball(0.085, '#b08a68', { at: [-0.23, 0.155, 0.48], size: [1.2, 0.8, 0.8], ground: true }, 10);
    b.ball(0.03, INK, { at: [-0.235, 0.185, 0.55], ground: true }, 7);
    [-1, 1].forEach(s => { b.ball(0.06, '#5f4433', { at: [-0.2 + s * 0.15, 0.36, 0.28], ground: true }, 9); b.box(0.055, 0.012, 0.01, INK, { at: [-0.215 + s * 0.09, 0.225, 0.505], ground: true }); });
    b.ball(0.09, '#5f4433', { at: [0.06, 0.06, 0.42], size: [1.2, 0.65, 1.1], ground: true }, 9);
    [[0.66, 0.36], [-0.7, 0.3]].forEach(([x, z]) => stone(b, x as number, z as number, 0.13));
  }],
  ['stream', b => { // 鱖魚群
    b.ball(1, '#63b3bd', { at: [0, 0.007, 0.2], size: [0.86, 0.01, 0.5], ground: true }, 26);
    [[-0.3, 0.3, 0.34, 0.75, 0.95], [0.26, 0.2, 0.16, 0.5, 0.85], [0.46, 0.07, 0.48, 0.12, 0.75], [-0.52, 0.06, 0.06, 0.1, 0.7]].forEach(([x, y, z, rise, s]) => { fish(b, [x, y, z] as Vec3, s as number, '#a8604f', '#f0d3bd', rise as number); splash(b, (x as number) - 0.06, z as number, 0.13); });
    stone(b, 0.72, -0.14, 0.17); stone(b, -0.74, -0.3, 0.2, '#8f8d88', 4); stone(b, 0.1, -0.56, 0.16, '#b9b5ac', 5);
    scatter(7, 0.8, 3).forEach(([x, z], i) => z < -0.2 && tuft(b, x, z, 0.2, 5, '#b3a552', i));
  }],
  // 冬至
  ['snow', b => { // 乃東生
    scatter(6, 0.5, 45).forEach(([x, z], i) => {
      b.ball(1, '#7b583a', { at: [x, 0.004, z], size: [0.14, 0.014, 0.1], ground: true }, 12);
      const h = 0.13 + (i % 3) * 0.05;
      stalk(b, x, z, h, [0.01, 0], '#8bbb54');
      [0, 1.57, 3.14, 4.71].forEach((a, k) => leafPlate(b, [x, h * (k % 2 ? 0.55 : 1), z], 0.16, 0.08, a + i, 0.6, k % 2 ? '#7fae4a' : '#a5d468'));
    });
    scatter(9, 0.86, 8).forEach(([x, z]) => b.ball(1, '#ffffff', { at: [x, 0, z], size: [0.17, 0.05, 0.13], ground: true }, 12));
    b.ball(0.13, '#ffb53d', { at: [0.5, 0.94, -0.4], glow: true }, 16);
  }],
  ['snow', b => { // 麋角解
    const c = b.fresh();
    c.ball(0.15, '#a8754a', { at: [0, 0.5, 0], size: [0.95, 1, 1.9] }, 14);
    [-1, 1].forEach(x => [-1, 1].forEach(z => c.limb([x * 0.08, 0.44, z * 0.17], [x * 0.085, 0, z * 0.18], 0.045, 0.026, '#8b5c38')));
    c.limb([0, 0.55, 0.2], [0, 0.82, 0.32], 0.085, 0.06, '#a8754a');
    c.ball(0.09, '#a8754a', { at: [0, 0.88, 0.37], size: [0.85, 0.85, 1.3] }, 11);
    c.ball(0.034, INK, { at: [0, 0.86, 0.485] }, 7);
    [-1, 1].forEach(s => { c.ball(0.05, '#a8754a', { at: [s * 0.12, 0.93, 0.31], size: [1.3, 0.5, 0.7], turn: [0, 0, s * 0.4] }, 8); c.ball(0.026, '#d9b48a', { at: [s * 0.045, 0.97, 0.33] }, 7); c.ball(0.014, INK, { at: [s * 0.068, 0.905, 0.43] }, 6); });
    b.graft(c, { at: [-0.18, 0, -0.08], scale: 0.98, turn: 0.8 });
    [[0.4, 0.4, 0.3], [0.02, 0.62, -0.5]].forEach(([x, z, a]) => {
      const at = (r: number, y: number, d = 0): Vec3 => [(x as number) + Math.cos((a as number) + d) * r, y, (z as number) + Math.sin((a as number) + d) * r];
      b.limb(at(0, 0.04), at(0.2, 0.12), 0.026, 0.02, '#e2cda2'); b.limb(at(0.2, 0.12), at(0.4, 0.22), 0.02, 0.008, '#e2cda2');
      b.limb(at(0.09, 0.07), at(0.17, 0.24, 0.5), 0.016, 0.006, '#e2cda2'); b.limb(at(0.24, 0.14), at(0.32, 0.32, 0.3), 0.015, 0.006, '#e2cda2');
    });
    [[0.6, -0.36, 0.6], [-0.66, -0.4, 0.44]].forEach(([x, z, h]) => range(3).forEach(k => b.add(new THREE.ConeGeometry(0.21 - k * 0.05, (h as number) * 0.5, 8), '#4f7f62', { at: [x as number, (h as number) * (0.3 + k * 0.3), z as number], snow: true })));
  }],
  ['snow', b => { // 雪下出麦
    range(5).forEach(i => range(6).forEach(k => { const [x, z] = [(k - 2.5) * 0.25, (i - 2) * 0.3]; if (Math.hypot(x, z) > 0.8) return; b.ball(1, '#6d8a4a', { at: [x, 0.004, z], size: [0.075, 0.012, 0.055], ground: true }, 8); tuft(b, x, z, 0.17, 5, k % 2 ? '#7fbd5a' : '#98cc66', i * 6 + k); }));
    range(4).forEach(i => mist(b, 0, 0.012, (i - 1.5) * 0.3, 1.2 - Math.abs(i - 1.5) * 0.24, '#ffffff'));
  }],
  // 小寒
  ['stream', b => { // 芹乃栄
    [[-0.44, -0.1], [0.02, -0.16], [0.44, -0.18], [-0.2, -0.46], [0.24, -0.5], [-0.5, 0.62], [0.36, 0.72]].forEach(([x, z], i) => range(5).forEach(k => {
      const a = k * 1.26 + i;
      const top: Vec3 = [(x as number) + Math.cos(a) * 0.13, 0.22 + (k % 3) * 0.07, (z as number) + Math.sin(a) * 0.1];
      b.limb([x as number, -0.01, z as number], top, 0.01, 0.007, '#8cc05e');
      [0, 0.9, -0.9].forEach(d => leafPlate(b, top, 0.13, 0.075, a + d, 0.25, (k + i) % 2 ? '#5fa84a' : '#7fc45c'));
    }));
    stone(b, 0.72, 0.1, 0.13); stone(b, -0.74, 0.14, 0.11, '#8f8d88', 3);
  }],
  ['snow', b => { // 水泉動
    b.ball(1, '#6dbdc6', { at: [0, 0.012, 0.1], size: [0.52, 0.014, 0.4], ground: true }, 24);
    range(11).forEach(i => { const [x, , z] = around((i / 11) * TAU, 0.6); stone(b, x, z * 0.8 + 0.08, 0.13 + (i % 3) * 0.03, i % 2 ? '#9a9891' : '#b1afa8', i); });
    [[0, 0.1, 0.1], [0.06, 0.18, 0.075], [-0.07, 0.17, 0.06], [0, 0.27, 0.055], [0.05, 0.33, 0.032]].forEach(([x, y, r]) => b.ball(r as number, '#e6f8fb', { at: [x as number, y as number, 0.1], ground: true }, 12));
    [0.18, 0.3, 0.42].forEach(r => b.add(new THREE.TorusGeometry(r, 0.011, 5, 30), '#e6f8fb', { at: [0, 0.03, 0.1], turn: [Math.PI / 2, 0, 0], size: [1, 1, 0.78], ground: true }));
    [[-0.3, 0.52, 0.42], [0.16, 0.66, 0.5], [0.42, 0.5, 0.3]].forEach(([x, y, l]) => mist(b, x as number, y as number, -0.2, l as number, '#f6fbfd'));
  }],
  ['snow', b => { // 雉始雊
    const c = b.fresh();
    c.ball(0.2, '#2f6b52', { at: [0, 0.36, 0.04], size: [0.9, 0.95, 1.3] }, 14);
    c.ball(0.17, '#a8743e', { at: [0, 0.4, -0.1], size: [1, 0.85, 1.25] }, 12);
    c.limb([0, 0.44, 0.2], [0, 0.72, 0.3], 0.1, 0.07, '#2b4f8a');
    c.ball(0.088, '#23614a', { at: [0, 0.78, 0.33] }, 11);
    c.add(new THREE.ConeGeometry(0.03, 0.09, 6), '#e6d9b0', { at: [0, 0.79, 0.44], turn: [Math.PI / 2 - 0.3, 0, 0] });
    [-1, 1].forEach(s => { c.ball(0.052, '#d8301f', { at: [s * 0.058, 0.785, 0.355], size: [0.5, 1.1, 1] }, 9); c.ball(0.015, INK, { at: [s * 0.088, 0.795, 0.37] }, 6); c.ball(0.14, '#8b9a9a', { at: [s * 0.15, 0.38, -0.06], size: [0.35, 0.75, 1.4] }, 9); c.limb([s * 0.07, 0.22, 0.04], [s * 0.08, 0, 0.06], 0.018, 0.015, '#8b7a5a'); });
    range(3).forEach(k => { c.limb([(k - 1) * 0.05, 0.42, -0.26], [(k - 1) * 0.1, 0.66 - Math.abs(k - 1) * 0.08, -0.92], 0.04, 0.012, '#c9a35e'); range(6).forEach(n => c.box(0.075 - n * 0.008, 0.012, 0.022, '#4b3a2a', { at: [(k - 1) * (0.055 + n * 0.008), 0.485 + n * (0.034 - Math.abs(k - 1) * 0.013), -0.34 - n * 0.09], turn: [0.35, 0, 0] })); });
    b.graft(c, { at: [0.06, 0, 0.1], scale: 0.98, turn: 0.75 });
    [[-0.62, 0.36], [0.64, 0.42], [0.3, -0.62], [-0.5, -0.5]].forEach(([x, z], i) => tuft(b, x as number, z as number, 0.22, 6, '#b9ac6a', i));
  }],
  // 大寒
  ['snow', b => { // 款冬華
    [[0, 0.14, 1], [-0.4, 0.34, 0.68], [0.42, 0.26, 0.76]].forEach(([x, z, s], n) => {
      const [px, pz, ps] = [x, z, s] as [number, number, number];
      b.ball(1, '#7b583a', { at: [px, 0.004, pz], size: [0.3 * ps, 0.014, 0.24 * ps], ground: true }, 14);
      b.ball(0.15 * ps, '#cfe58a', { at: [px, 0.2 * ps, pz], size: [1, 1.05, 1], ground: true }, 14);
      range(7).forEach(i => { const a = (i / 7) * TAU + n; b.ball(1, i % 2 ? '#a9d268' : '#bfe07e', { at: [px + Math.cos(a) * 0.15 * ps, 0.17 * ps, pz + Math.sin(a) * 0.15 * ps], size: [0.045 * ps, 0.19 * ps, 0.1 * ps], turn: [0, -a, -0.35], ground: true }, 11); });
      scatter(13, 0.12 * ps, 5).forEach(([dx, dz], i) => b.ball(0.031 * ps, i % 2 ? '#fdfbe6' : '#f0ecb0', { at: [px + dx, 0.345 * ps - Math.hypot(dx, dz) * 0.4, pz + dz], ground: true }, 8));
    });
    scatter(10, 0.86, 11).forEach(([x, z]) => z < 0 && b.ball(1, '#ffffff', { at: [x, 0.01, z], size: [0.24, 0.12, 0.19], ground: true }, 14));
  }],
  ['ice', b => { // 水沢腹堅
    [[-0.42, -0.36, 0.34], [0.1, -0.5, 0.42], [0.54, -0.28, 0.3]].forEach(([x, z, r], i) => stone(b, x as number, z as number, r as number, i % 2 ? '#8f9298' : '#a5a8ad', i));
    range(13).forEach(i => { const x = -0.68 + i * 0.112; const h = 0.16 + ((i * 0.47) % 1) * 0.24; b.add(new THREE.ConeGeometry(0.036, h, 7), i % 2 ? '#dff2fa' : '#c5e4f1', { at: [x, 0.42 - h / 2 - Math.abs(x) * 0.12, -0.08 - Math.abs(x) * 0.2], turn: [Math.PI, 0, 0], ground: true }); });
    b.limb([-0.66, 0.36, -0.2], [0.66, 0.36, -0.2], 0.055, 0.055, '#f4fafd', { ground: true });
    [[[-0.5, 0.3], [-0.1, 0.42]], [[-0.1, 0.42], [0.34, 0.24]], [[-0.1, 0.42], [0.04, 0.76]], [[0.34, 0.24], [0.7, 0.36]]].forEach(([p, q]) => b.limb([(p as number[])[0] as number, 0.006, (p as number[])[1] as number], [(q as number[])[0] as number, 0.006, (q as number[])[1] as number], 0.009, 0.006, '#ffffff', { ground: true }));
    scatter(7, 0.7, 4).forEach(([x, z]) => z > 0.1 && b.ball(1, '#ffffff', { at: [x, 0.006, z + 0.1], size: [0.12, 0.02, 0.08], ground: true }, 10));
  }],
  ['boards', b => { // 鶏始乳
    nest(b, [0.36, 0.04, 0.34], 0.26, '#fdf6ea');
    const c = b.fresh();
    c.ball(0.27, WHITE, { at: [0, 0.32, -0.02], size: [0.95, 0.92, 1.2] }, 16);
    c.ball(0.13, WHITE, { at: [0, 0.6, 0.2], size: [1, 1.15, 1] }, 13);
    c.limb([0, 0.42, 0.14], [0, 0.6, 0.2], 0.17, 0.12, WHITE);
    [[0.12, 0.74], [0.19, 0.77], [0.26, 0.74]].forEach(([z, y]) => c.ball(0.042, '#d8402c', { at: [0, y as number, z as number], size: [0.5, 1.1, 1] }, 9));
    c.ball(0.034, '#d8402c', { at: [0, 0.5, 0.325], size: [0.7, 1.4, 0.8] }, 8);
    c.add(new THREE.ConeGeometry(0.036, 0.1, 7), '#efb73e', { at: [0, 0.59, 0.36], turn: [Math.PI / 2, 0, 0] });
    [-1, 1].forEach(s => { c.ball(0.018, INK, { at: [s * 0.095, 0.635, 0.29] }, 7); c.ball(0.18, '#ece4d4', { at: [s * 0.22, 0.34, -0.04], size: [0.35, 0.72, 1.25] }, 11); c.limb([s * 0.09, 0.12, 0.02], [s * 0.1, 0, 0.05], 0.02, 0.018, '#efb73e'); });
    range(4).forEach(k => c.ball(0.1, k % 2 ? '#ece4d4' : WHITE, { at: [(k - 1.5) * 0.07, 0.5 + (k % 2) * 0.05, -0.32], size: [0.6, 1.4, 0.9], turn: [-0.5, 0, 0] }, 9));
    b.graft(c, { at: [-0.24, 0, 0], scale: 1.06, turn: 0.7 });
    const straw = createRandom(6);
    range(22).forEach(i => { const [x, , z] = around(i * 2.4, 0.2 + straw() * 0.6); b.limb([x, 0.014, z], [x + (straw() - 0.5) * 0.3, 0.02, z + (straw() - 0.5) * 0.3], 0.008, 0.006, i % 2 ? STRAW : '#c3a263', { ground: true }); });
  }]
];

// =============================================================================
// 行事の日
// =============================================================================

const FESTIVAL_SIGNS: Record<FestivalId, Sign> = {
  birthday: ['spring', b => {
    // 行灯と、紅白の餅
    [[-0.5, -0.1, 1.15, 0.3], [0.5, -0.2, 1.3, -0.3], [-0.02, -0.52, 1.55, 0.1]].forEach(([x, z, scale, turn]) => {
      const lamp = b.fresh();
      drawAndon(lamp, true);
      b.graft(lamp, { at: [x as number, 0, z as number], scale, turn });
    });
    b.box(0.3, 0.16, 0.3, '#e0b984', { at: [0, 0.08, 0.36] });
    b.box(0.5, 0.03, 0.42, '#edcb99', { at: [0, 0.175, 0.36] });
    [-1, 1].forEach(s => b.ball(0.12, s < 0 ? '#f2a3ae' : '#fffdf6', { at: [s * 0.115, 0.245, 0.36], size: [1, 0.62, 1], ground: true }, 18));
    leafPlate(b, [0, 0.32, 0.42], 0.12, 0.06, 0.4, 0.3, '#4f9150');
    meadow(b, '#86b854', 6, 10);
  }],
  newyear: ['snow', b => {
    // 門松と、鏡餅
    [-0.46, 0.46].forEach(x => {
      b.cylinder(0.2, 0.2, 0.3, '#c9a35e', { at: [x, 0.15, -0.04] }, 16);
      [0.07, 0.22].forEach(y => b.add(new THREE.TorusGeometry(0.203, 0.016, 6, 24), '#efe0b0', { at: [x, y, -0.04], turn: [Math.PI / 2, 0, 0], ground: true }));
      [[0, 1.08, 0.03], [-0.09, 0.9, -0.05], [0.09, 0.78, -0.03]].forEach(([dx, h, dz]) => { b.cylinder(0.062, 0.062, h as number, '#6fa04a', { at: [x + (dx as number), (h as number) / 2, -0.04 + (dz as number)] }, 12); b.ball(0.064, '#f3efc8', { at: [x + (dx as number), h as number, -0.035 + (dz as number)], size: [1, 1.5, 0.4], turn: [-0.7, 0, 0], ground: true }, 11); });
      b.leaves([x, 0.36, 0.02], [0.24, 0.13, 0.2], { count: 44, leaf: [0.03, 0.17], colors: ['#23553a', '#3a7748', '#6ba25c'], random: createRandom(4), core: 0.6 });
      bloom(b, [x + 0.08, 0.42, 0.18], { ...plumLook, colors: ['#e2466a', '#f07f9c'], tilt: [1.1, 0, 0] });
    });
    b.box(0.32, 0.17, 0.32, '#e0b984', { at: [0, 0.085, 0.4] });
    b.box(0.44, 0.03, 0.44, '#edcb99', { at: [0, 0.185, 0.4] });
    b.ball(0.18, '#fffdf6', { at: [0, 0.27, 0.4], size: [1, 0.5, 1], ground: true }, 18);
    b.ball(0.135, '#fffdf6', { at: [0, 0.395, 0.4], size: [1, 0.5, 1], ground: true }, 18);
    b.ball(0.065, '#f0852c', { at: [0, 0.495, 0.4], ground: true }, 13);
    leafPlate(b, [0, 0.555, 0.4], 0.12, 0.06, 0.4, 0.3, '#4f9150');
  }],
  setsubun: ['autumn', b => {
    oni(b, [-0.36, 0, -0.12], 0.86, '#d8513a', 0.3);
    oni(b, [0.4, 0, -0.3], 0.74, '#5a8fc4', -0.1);
    b.box(0.34, 0.2, 0.34, '#e0b984', { at: [0.12, 0.1, 0.44] });
    [-1, 1].forEach(s => { b.box(0.36, 0.05, 0.03, '#c99f6b', { at: [0.12, 0.215, 0.44 + s * 0.165] }); b.box(0.03, 0.05, 0.36, '#c99f6b', { at: [0.12 + s * 0.165, 0.215, 0.44] }); });
    scatter(26, 0.15, 5).forEach(([x, z], i) => b.ball(0.032, i % 2 ? '#e8c987' : '#d9b26a', { at: [0.12 + x, 0.22 + ((i * 0.37) % 1) * 0.05, 0.44 + z], ground: true }, 8));
    scatter(9, 0.8, 3).forEach(([x, z]) => b.ball(0.028, '#e8c987', { at: [x, 0.028, z] }, 8));
  }],
  nagoshi: ['summer', b => {
    const c = b.fresh(); drawChinowa(c, 0.5); b.graft(c, { at: [0, 0, -0.05] });
    [[-0.1, 0.62], [0.1, 0.36], [0.02, 0.14]].forEach(([x, z]) => b.box(0.34, 0.02, 0.17, '#cfcabd', { at: [x as number, 0.008, z as number], ground: true }));
    meadow(b, '#6fae4c', 6, 9);
  }],
  tanabata: ['summer', b => {
    const c = b.fresh();
    const tips = drawBamboo(c, 1.5);
    tips.forEach((tip, i) => tanzaku(c, [tip[0], tip[1] - 0.02, tip[2] + 0.02], TANZAKU[i % 5] as string, i * 0.4));
    b.graft(c, { at: [-0.06, 0, 0] });
    [[-0.5, 1.5], [0.56, 1.42], [0.7, 0.86]].forEach(([x, y]) => b.add(new THREE.OctahedronGeometry(0.055), '#ffe58a', { at: [x as number, y as number, -0.2], glow: true }));
    meadow(b, '#5f9a48', 5, 9);
  }],
  jugoya: ['autumn', b => {
    b.ball(0.46, '#ffeaa6', { at: [0.18, 1.0, -0.5], size: [1, 1, 0.3], glow: true }, 26);
    const c = b.fresh(); drawDango(c); b.graft(c, { at: [0.12, 0, 0.22], scale: 0.95, turn: 0.2 });
    [[-0.5, 0, 1.0, 2.8], [-0.36, -0.2, 1.16, 1.4], [-0.6, -0.24, 0.84, 3.4]].forEach(([x, z, h, a]) => drawPampas(b, x as number, z as number, h as number, a as number));
    const r = b.fresh(); drawAnimal('rabbit')(r); b.graft(r, { at: [-0.36, 0, 0.46], scale: 0.5, turn: 0.9 });
    meadow(b, '#a8a24e', 3, 8);
  }],
  omisoka: ['snow', b => {
    const c = b.fresh(); drawPyre(c); flames(c); b.graft(c, { at: [0, 0, 0.02], scale: 1.05 });
    range(9).forEach(i => b.ball(0.017, i % 2 ? '#ffd36a' : '#ff9a3c', { at: [Math.sin(i * 2.1) * 0.26, 1.05 + i * 0.075, Math.cos(i * 1.7) * 0.18], glow: true }, 6));
    [[-0.7, 0.3], [0.7, 0.24]].forEach(([x, z]) => range(3).forEach(k => b.limb([(x as number) - 0.13, 0.05 + (k === 2 ? 0.085 : 0), (z as number) + (k === 1 ? 0.1 : k === 2 ? 0.05 : 0)], [(x as number) + 0.13, 0.05 + (k === 2 ? 0.085 : 0), (z as number) + (k === 1 ? 0.1 : k === 2 ? 0.05 : 0)], 0.045, 0.045, BARK)));
  }]
};

export type SignId = `sign-${number}` | `sign-${FestivalId}`;
export const isSignId = (id: string): id is SignId => id.startsWith('sign-');

const drawSign = (sign: Sign): ModelBuilder => {
  const [ground, draw] = sign;
  const builder = new ModelBuilder(ground === 'snow' || ground === 'ice');
  drawIslet(builder, ground);
  draw(builder);
  return builder;
};

/** 暦の小島。候の番号か、行事の名で決まる */
export const buildSign = (id: SignId): ModelBuilder => {
  const key = id.slice('sign-'.length);
  return drawSign(FESTIVAL_SIGNS[key as FestivalId] ?? (SIGNS[Number(key)] as Sign));
};

