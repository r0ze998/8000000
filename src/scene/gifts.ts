// 祈った日に授かる品の立体

import * as THREE from 'three';
import { ModelBuilder } from './modelBuilder';
import { createRandom } from './noise';

type Vec3 = [number, number, number];
type Draw = (b: ModelBuilder) => void;

const C = {
  vermilion: '#d63f26',
  vermilionDark: '#a92c1b',
  ink: '#33292a',
  gold: '#efbd4a',
  goldLight: '#ffdf8c',
  goldDark: '#c08a2c',
  hinoki: '#e2bd88',
  hinokiLight: '#f0d3a4',
  hinokiDark: '#a97a4a',
  timber: '#7a5236',
  plaster: '#fbf6ea',
  stone: '#c3c1b8',
  stoneLight: '#d8d6cd',
  stoneDark: '#94958f',
  water: '#4aa6ba',
  bamboo: '#9db866',
  bambooDark: '#7c9a4c',
};
const LEAF: [string, string, string] = ['#2f6b42', '#4d9150', '#86bd62'];
const MOSS: [string, string, string] = ['#55783a', '#7d9f4d', '#a9c46c'];
const TAU = Math.PI * 2;

/** 敷きつめた玉砂利。たくさん並べるので、1粒は上の面だけにして軽くする */
export const drawGravel: Draw = b => {
  const random = createRandom(31);
  const tones = ['#ece8de', '#dcd8cd', '#cfcbc0', '#f4f1ea', '#c3bfb5', '#d9d2c2'];
  b.box(1, 0.012, 1, '#b9b3a5', { at: [0, 0.003, 0], ground: true });
  const across = 17;
  for (let i = 0; i < across * across; i += 1) {
    // 1段ごとに半粒ずらし、端までそろえる。並べたときに継ぎ目が目立たない
    const row = Math.floor(i / across);
    const x = ((i % across) + (row % 2 ? 0.75 : 0.25)) / across - 0.5 + (random() - 0.5) * 0.022;
    const z = (row + 0.5) / across - 0.5 + (random() - 0.5) * 0.022;
    const r = 0.03 + random() * 0.012;
    const top = new THREE.CircleGeometry(r, 6).rotateX(-Math.PI / 2);
    top.getAttribute('position').setY(0, 0.02 + random() * 0.012);
    top.computeVertexNormals();
    b.add(top, tones[Math.floor(random() * tones.length)] as string, {
      at: [x, 0.009, z], size: [1.2, 1, 0.95], turn: [0, random() * 3, 0], ground: true, smooth: true,
    });
  }
};

/** こんもりした苔 */
export const drawMoss: Draw = b => {
  const random = createRandom(12);
  const mounds: Array<[number, number, number]> = [[-0.17, -0.15, 0.31], [0.2, 0.03, 0.28], [-0.09, 0.24, 0.24], [0.25, -0.29, 0.19], [-0.35, 0.17, 0.14], [0.3, 0.32, 0.15]];
  mounds.forEach(([x, z, r], i) => {
    b.leaves([x, -0.01, z], [r, r * 0.42, r], { count: Math.round(r * 760), leaf: [0.026, 0.034], colors: i % 2 ? ['#64883f', '#84a650', '#b3cc72'] : MOSS, random, core: 0.97, snow: 0.4 });
  });
  // 胞子の柄
  for (let i = 0; i < 14; i += 1) {
    const [x, z, r] = mounds[i % mounds.length] as [number, number, number];
    const at: Vec3 = [x + (random() - 0.5) * r * 0.9, r * 0.34, z + (random() - 0.5) * r * 0.9];
    b.limb(at, [at[0], at[1] + 0.05, at[2]], 0.0035, 0.003, '#c79a55');
    b.ball(0.008, '#e0b062', { at: [at[0], at[1] + 0.054, at[2]] }, 6);
  }
};

/** 株から茎を立て、先に花をつける */
const herb = (b: ModelBuilder, seed: number, count: number, height: number, bloom: (top: Vec3, i: number, random: () => number) => void) => {
  const random = createRandom(seed);
  b.leaves([0, 0.08, 0], [0.32, 0.1, 0.3], { count: 90, leaf: [0.05, 0.12], colors: LEAF, random });
  for (let i = 0; i < count; i += 1) {
    const a = i * 2.4;
    const r = 0.31 * Math.sqrt((i + 0.5) / count);
    const foot: Vec3 = [Math.cos(a) * r * 0.7, 0.03, Math.sin(a) * r * 0.7];
    const top: Vec3 = [Math.cos(a) * r, height * (0.72 + random() * 0.42), Math.sin(a) * r];
    b.limb(foot, top, 0.009, 0.006, '#5f9a4c');
    bloom(top, i, random);
  }
};

/** 花びらを輪にひらく。face は上を向く度合い */
const ring = (b: ModelBuilder, at: Vec3, petals: number, size: number, color: string, tilt: number, turn: number, long = 1.5) => {
  for (let i = 0; i < petals; i += 1) {
    const a = (i / petals) * TAU + turn;
    b.ball(size, color, {
      at: [at[0] + Math.cos(a) * size * 1.25, at[1] + Math.sin(tilt) * size * 0.5, at[2] + Math.sin(a) * size * 1.25],
      size: [long, 0.32, 0.85], turn: [0, -a, tilt],
    }, 7);
  }
};

export const drawNanohana: Draw = b =>
  herb(b, 5, 17, 0.4, ([x, y, z], i, random) => {
    for (let k = 0; k < 9; k += 1) {
      const a = k * 2.4;
      const r = 0.042 * Math.sqrt(k / 9);
      b.ball(0.016 + random() * 0.006, k % 3 ? '#ffd93b' : '#fff08a', { at: [x + Math.cos(a) * r, y + 0.03 - k * 0.0045, z + Math.sin(a) * r], size: [1.1, 0.8, 1.1] }, 6);
    }
    if (i % 3 === 0) b.leaves([x * 0.85, y * 0.55, z * 0.85], [0.05, 0.05, 0.05], { count: 5, leaf: [0.04, 0.1], colors: LEAF, random });
  });

export const drawKikyo: Draw = b =>
  herb(b, 9, 12, 0.37, (top, i, random) => {
    const color = ['#6b56c2', '#8a76dc', '#f4f0ff'][i % 5 === 4 ? 2 : i % 2] as string;
    if (i % 4 === 3) {
      // ふくらんだつぼみ
      b.ball(0.032, color, { at: top, size: [1, 1.05, 1] }, 8);
      return;
    }
    ring(b, top, 5, 0.034, color, 0.35, random() * 3, 1.35);
    b.ball(0.012, '#fff6cf', { at: [top[0], top[1] + 0.012, top[2]] }, 6);
  });

export const drawSuisen: Draw = b =>
  herb(b, 23, 12, 0.36, (top, i, random) => {
    ring(b, top, 6, 0.03, i % 3 ? '#ffffff' : '#fff7d8', 0.2, random() * 3, 1.45);
    b.cylinder(0.022, 0.013, 0.03, '#ffc02e', { at: [top[0], top[1] + 0.018, top[2]] }, 10);
    b.cylinder(0.015, 0.015, 0.006, '#e88f16', { at: [top[0], top[1] + 0.032, top[2]] }, 10);
  });

/** 竹の筧から水の落ちる、蹲踞 */
export const drawTsukubai: Draw = b => {
  const random = createRandom(44);
  for (let i = 0; i < 36; i += 1) {
    const a = i * 2.4;
    const r = 0.44 * Math.sqrt((i + 0.5) / 36);
    b.ball(0.034 + random() * 0.02, [C.stoneLight, C.stone, '#aeb0aa'][i % 3] as string, { at: [Math.cos(a) * r, 0.012, Math.sin(a) * r], size: [1.2, 0.6, 1], turn: [0, a, 0], ground: true }, 7);
  }
  // 水をたたえた石の鉢
  b.blob(0.26, C.stoneDark, random, { at: [0, 0.14, 0.02], size: [1.05, 0.74, 0.96], ground: true }, 2);
  b.cylinder(0.235, 0.25, 0.13, C.stone, { at: [0, 0.27, 0.02] }, 22);
  b.add(new THREE.TorusGeometry(0.19, 0.04, 8, 28), C.stoneLight, { at: [0, 0.335, 0.02], turn: [Math.PI / 2, 0, 0], smooth: true });
  b.cylinder(0.175, 0.175, 0.012, C.water, { at: [0, 0.342, 0.02] }, 24);
  [0.07, 0.12].forEach(r => b.add(new THREE.TorusGeometry(r, 0.0035, 5, 26), '#c9eef3', { at: [0.02, 0.35, 0], turn: [Math.PI / 2, 0, 0], smooth: true }));
  // 筧
  b.cylinder(0.034, 0.036, 0.72, C.bambooDark, { at: [0.02, 0.36, -0.36] }, 12);
  [0.2, 0.42, 0.62].forEach(y => b.cylinder(0.039, 0.039, 0.014, C.bamboo, { at: [0.02, y, -0.36] }, 12));
  b.limb([0.02, 0.64, -0.42], [0.02, 0.56, -0.02], 0.028, 0.026, C.bamboo);
  b.cylinder(0.02, 0.02, 0.01, C.ink, { at: [0.02, 0.558, -0.016], turn: [Math.PI / 2 - 0.2, 0, 0] }, 10);
  b.limb([0.02, 0.55, -0.01], [0.02, 0.35, 0.01], 0.009, 0.014, '#d8f3f7');
  // 柄杓
  b.limb([-0.27, 0.37, 0.13], [0.13, 0.385, 0.08], 0.009, 0.009, C.hinokiLight);
  b.cylinder(0.042, 0.036, 0.06, C.hinoki, { at: [0.15, 0.39, 0.08] }, 12);
  b.leaves([-0.33, 0.08, -0.2], [0.13, 0.12, 0.12], { count: 60, leaf: [0.05, 0.12], colors: LEAF, random });
  b.leaves([0.31, 0.05, 0.24], [0.12, 0.06, 0.1], { count: 50, leaf: [0.03, 0.04], colors: MOSS, random });
};

/** 朱の台に据えた大太鼓 */
export const drawTaiko: Draw = b => {
  [-1, 1].forEach(x => {
    b.box(0.09, 0.07, 0.62, C.vermilion, { at: [x * 0.24, 0.075, 0] });
    [-1, 1].forEach(z => {
      b.box(0.11, 0.05, 0.09, C.ink, { at: [x * 0.24, 0.025, z * 0.26] });
      b.box(0.06, 0.34, 0.06, C.vermilion, { at: [x * 0.24, 0.25, z * 0.19], turn: [z * 0.22, 0, 0] });
      b.box(0.068, 0.03, 0.068, C.gold, { at: [x * 0.24, 0.13, z * 0.215] });
    });
    b.box(0.07, 0.06, 0.46, C.vermilionDark, { at: [x * 0.24, 0.4, 0] });
  });
  [-0.2, 0.2].forEach(z => b.box(0.54, 0.05, 0.05, C.vermilionDark, { at: [0, 0.3, z] }));
  // 胴はふくらませる
  const round = (r: number, depth: number, z: number, color: string) => b.cylinder(r, r, depth, color, { at: [0, 0.68, z], turn: [Math.PI / 2, 0, 0] }, 30);
  const profile = Array.from({ length: 9 }, (_, i) => {
    const t = i / 8 - 0.5;
    return new THREE.Vector2(0.335 - t * t * 0.3, t * 0.46);
  });
  b.add(new THREE.LatheGeometry(profile, 32), '#8d3f22', { at: [0, 0.68, 0], turn: [Math.PI / 2, 0, 0], smooth: true });
  [-1, 1].forEach(side => {
    round(0.272, 0.03, side * 0.232, C.plaster);
    for (let i = 0; i < 26; i += 1) {
      const a = (i / 26) * TAU;
      b.ball(0.0125, C.goldLight, { at: [Math.cos(a) * 0.274, 0.68 + Math.sin(a) * 0.274, side * 0.215] }, 6);
    }
    // 三つ巴
    [0, 1, 2].forEach(k => {
      for (let i = 0; i < 7; i += 1) {
        const a = (k / 3) * TAU + i * 0.24;
        const r = 0.075 + i * 0.011;
        b.ball(0.05 - i * 0.006, C.ink, { at: [side * Math.cos(a) * r, 0.68 + Math.sin(a) * r, side * 0.247], size: [1, 1, 0.12] }, 10);
      }
    });
  });
  b.add(new THREE.TorusGeometry(0.07, 0.012, 8, 20), C.gold, { at: [0.35, 0.68, 0], turn: [0, 0, 0], smooth: true });
  // 立てかけたばち
  [-0.03, 0.05].forEach((x, i) => b.limb([x + 0.1, 0.03, 0.42], [x - 0.02, 0.43, 0.29], 0.017, 0.014, i ? C.hinoki : C.hinokiLight));
};

/** 花房の垂れる藤棚。下をくぐれる */
export const drawFuji: Draw = b => {
  const random = createRandom(66);
  const top = 1.12;
  [-1, 1].forEach(x => [-1, 1].forEach(z => {
    b.cylinder(0.055, 0.065, 0.05, C.stone, { at: [x * 0.4, 0.025, z * 0.4], ground: true }, 10);
    b.cylinder(0.03, 0.034, top, C.timber, { at: [x * 0.4, top / 2, z * 0.4] }, 10);
  }));
  [-1, 1].forEach(side => b.box(1.02, 0.05, 0.05, C.timber, { at: [0, top, side * 0.4] }));
  for (let i = 0; i < 7; i += 1) b.box(0.03, 0.03, 1.04, C.hinokiDark, { at: [-0.45 + i * 0.15, top + 0.04, 0] });
  // 幹は柱に巻きついて棚へ上がる
  let from: Vec3 = [-0.4, 0, -0.34];
  for (let i = 1; i <= 12; i += 1) {
    const a = i * 0.9;
    const to: Vec3 = [-0.4 + Math.cos(a) * 0.05, (i / 12) * (top + 0.06), -0.4 + Math.sin(a) * 0.05];
    b.limb(from, to, 0.03 - i * 0.0008, 0.029 - i * 0.0008, '#7c6150');
    from = to;
  }
  [[-0.1, -0.1], [0.25, 0.2], [-0.25, 0.3], [0.3, -0.3]].forEach(([x, z]) => b.limb(from, [x as number, top + 0.09, z as number], 0.02, 0.01, '#7c6150'));
  [[-0.22, -0.22], [0.22, -0.2], [-0.2, 0.22], [0.22, 0.24], [0, 0]].forEach(([x, z]) =>
    b.leaves([x as number, top + 0.12, z as number], [0.3, 0.1, 0.3], { count: 95, leaf: [0.05, 0.11], colors: ['#3f7d3c', '#69a84e', '#a6d06e'], random })
  );
  const tones: Array<[string, string, string]> = [['#6f57c0', '#9b83e0', '#d9ccfa'], ['#8a63c8', '#b698ea', '#e9defd']];
  for (let i = 0; i < 25; i += 1) {
    const x = ((i % 5) - 2) * 0.19 + (random() - 0.5) * 0.09;
    const z = (Math.floor(i / 5) - 2) * 0.19 + (random() - 0.5) * 0.09;
    const long = 0.19 + random() * 0.17;
    b.leaves([x, top - 0.02 - long * 0.45, z], [0.05, long * 0.62, 0.05], { count: 34, leaf: [0.026, 0.034], colors: tones[i % 2] as [string, string, string], random, core: 0.5, snow: 0 });
    b.leaves([x, top - 0.03 - long * 1.02, z], [0.022, 0.05, 0.022], { count: 8, leaf: [0.018, 0.024], colors: ['#5b45ab', '#7a63cb', '#a594e2'], random, core: 0.4, snow: 0 });
  }
};

/** 雲形の台に立つ御神鏡 */
export const drawKagami: Draw = b => {
  b.box(0.66, 0.08, 0.46, C.stone, { at: [0, 0.04, 0], ground: true });
  b.box(0.54, 0.07, 0.36, C.stoneLight, { at: [0, 0.115, 0] });
  // 白木の台
  b.box(0.44, 0.03, 0.28, C.hinokiLight, { at: [0, 0.165, 0] });
  b.box(0.36, 0.19, 0.21, C.hinoki, { at: [0, 0.275, 0] });
  b.box(0.46, 0.035, 0.29, C.hinokiLight, { at: [0, 0.385, 0] });
  [-1, 1].forEach(x => b.box(0.012, 0.15, 0.22, C.hinokiDark, { at: [x * 0.12, 0.275, 0] }));
  // 雲
  [[-0.15, 0.44, 0.052], [-0.085, 0.47, 0.06], [0, 0.455, 0.065], [0.085, 0.47, 0.06], [0.15, 0.44, 0.052], [-0.2, 0.42, 0.034], [0.2, 0.42, 0.034]].forEach(([x, y, r]) =>
    b.ball(r as number, '#dba33c', { at: [x as number, y as number, 0], size: [1, 1, 0.6] }, 12)
  );
  const y = 0.74;
  b.add(new THREE.TorusGeometry(0.225, 0.026, 10, 40), C.gold, { at: [0, y, 0], smooth: true });
  b.cylinder(0.222, 0.222, 0.024, C.goldDark, { at: [0, y, -0.012], turn: [Math.PI / 2, 0, 0] }, 36);
  // 磨いた面は、夜も淡く光る
  b.cylinder(0.205, 0.205, 0.012, '#cfd6cc', { at: [0, y, 0.012], turn: [Math.PI / 2, 0, 0], glow: true }, 36);
  b.ball(0.05, '#ffffff', { at: [-0.07, y + 0.075, 0.019], size: [1.5, 0.62, 0.08], turn: [0, 0, 0.7], glow: true }, 12);
  for (let i = 0; i < 16; i += 1) {
    const a = (i / 16) * TAU;
    b.ball(0.012, C.goldLight, { at: [Math.cos(a) * 0.226, y + Math.sin(a) * 0.226, 0.026] }, 6);
  }
  b.light(0, y, 0.2);
  // 両脇の榊
  const random = createRandom(7);
  [-1, 1].forEach(x => {
    b.cylinder(0.022, 0.032, 0.09, C.plaster, { at: [x * 0.22, 0.195, 0.11] }, 12);
    b.leaves([x * 0.22, 0.34, 0.11], [0.065, 0.1, 0.05], { count: 40, leaf: [0.036, 0.075], colors: LEAF, random });
  });
};

/** 鳳凰を戴く金の神輿 */
export const drawMikoshi: Draw = b => {
  // 担ぎ棒と馬
  [-1, 1].forEach(x => {
    b.box(0.055, 0.055, 1, C.ink, { at: [x * 0.2, 0.25, 0] });
    [-1, 1].forEach(z => b.box(0.062, 0.062, 0.05, C.gold, { at: [x * 0.2, 0.25, z * 0.48] }));
  });
  [-1, 1].forEach(z => {
    b.box(0.84, 0.045, 0.045, C.ink, { at: [0, 0.205, z * 0.22] });
    [-1, 1].forEach(x => {
      b.box(0.05, 0.05, 0.05, C.gold, { at: [x * 0.41, 0.205, z * 0.22] });
      b.box(0.05, 0.2, 0.05, C.hinokiDark, { at: [x * 0.2, 0.1, z * 0.34] });
    });
  });
  // 台輪と鳥居と玉垣
  b.box(0.5, 0.07, 0.5, C.ink, { at: [0, 0.31, 0] });
  b.box(0.52, 0.018, 0.52, C.gold, { at: [0, 0.35, 0] });
  for (let i = 0; i < 9; i += 1) {
    const t = -0.235 + i * 0.05875;
    [[t, 0.235], [t, -0.235], [0.235, t], [-0.235, t]].forEach(([x, z]) => {
      if (Math.abs(x as number) < 0.065 || Math.abs(z as number) < 0.065) return;
      b.box(0.014, 0.075, 0.014, C.vermilion, { at: [x as number, 0.395, z as number] });
    });
  }
  [0.385, 0.42].forEach(y => [-1, 1].forEach(side => [-1, 1].forEach(end => {
    b.box(0.165, 0.01, 0.01, C.vermilion, { at: [end * 0.1525, y, side * 0.235] });
    b.box(0.01, 0.01, 0.165, C.vermilion, { at: [side * 0.235, y, end * 0.1525] });
  })));
  [-1, 1].forEach(z => {
    [-1, 1].forEach(x => b.cylinder(0.011, 0.011, 0.16, C.vermilion, { at: [x * 0.06, 0.435, z * 0.24] }, 8));
    b.box(0.18, 0.016, 0.022, C.vermilion, { at: [0, 0.515, z * 0.24] });
    b.box(0.13, 0.011, 0.014, C.vermilion, { at: [0, 0.485, z * 0.24] });
  });
  // 堂
  b.box(0.27, 0.24, 0.27, C.vermilionDark, { at: [0, 0.48, 0] });
  [-1, 1].forEach(x => [-1, 1].forEach(z => b.cylinder(0.02, 0.02, 0.26, C.gold, { at: [x * 0.14, 0.485, z * 0.14] }, 10)));
  [0, 1, 2, 3].forEach(i => {
    const a = (i / 4) * TAU;
    b.box(0.14, 0.17, 0.012, C.gold, { at: [Math.sin(a) * 0.138, 0.475, Math.cos(a) * 0.138], turn: [0, a, 0] });
    b.box(0.006, 0.17, 0.014, C.goldDark, { at: [Math.sin(a) * 0.14, 0.475, Math.cos(a) * 0.14], turn: [0, a, 0] });
  });
  b.box(0.36, 0.03, 0.36, C.gold, { at: [0, 0.615, 0] });
  // 反りのある黒塗りの屋根
  const height = 0.27;
  const roofAt = (u: number, v: number, lift = 0): Vec3 => {
    const a = u * TAU;
    const square = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
    const r = (0.035 + 0.285 * Math.pow(v, 1.5)) * (1 + (square - 1) * v) + lift;
    const curl = Math.pow(square - 1, 1.4) * v * v * 0.2;
    return [Math.cos(a) * r, 0.65 + height * (1 - v) + curl + lift, Math.sin(a) * r];
  };
  b.sheet((u, v) => roofAt(u, v), 48, 9, ['#2c2527', '#3b3134']);
  b.sheet((u, v) => { const [x, y, z] = roofAt(u, v); return [x * 0.99, y - 0.028 - v * 0.012, z * 0.99]; }, 48, 5, [C.goldDark, C.gold]);
  for (let i = 0; i < 48; i += 1) {
    b.limb(roofAt(i / 48, 1), roofAt((i + 1) / 48, 1), 0.014, 0.014, C.gold);
  }
  [0, 1, 2, 3].forEach(i => {
    const u = (i + 0.5) / 4;
    for (let k = 0; k < 6; k += 1) b.limb(roofAt(u, k / 6, 0.004), roofAt(u, (k + 1) / 6, 0.004), 0.015, 0.015, C.gold);
    const [x, y, z] = roofAt(u, 1);
    // 蕨手と飾り紐、鈴
    b.add(new THREE.TorusGeometry(0.034, 0.01, 7, 14, 4.4), C.gold, { at: [x * 1.05, y + 0.03, z * 1.05], turn: [0, -u * TAU, 0], smooth: true });
    b.limb([x, y - 0.01, z], [x * 0.98, y - 0.2, z * 0.98], 0.011, 0.011, '#8c55b8');
    b.cylinder(0.008, 0.024, 0.06, '#b07fd8', { at: [x * 0.98, y - 0.225, z * 0.98] }, 8);
    b.ball(0.021, C.goldLight, { at: [x * 0.98, y - 0.05, z * 0.98] }, 8);
    const [px, py, pz] = roofAt(i / 4, 0.72, 0.012);
    b.ball(0.04, C.gold, { at: [px, py, pz], size: [1, 1, 1] }, 12);
  });
  // 鳳凰
  const y = 0.65 + height;
  b.cylinder(0.03, 0.05, 0.05, C.gold, { at: [0, y + 0.015, 0] }, 12);
  b.limb([0, y + 0.03, 0], [0, y + 0.09, 0], 0.009, 0.009, C.goldDark);
  b.ball(0.042, C.gold, { at: [0, y + 0.12, 0], size: [0.8, 0.85, 1.3] }, 12);
  b.limb([0, y + 0.13, 0.04], [0, y + 0.21, 0.065], 0.02, 0.013, C.gold);
  b.ball(0.022, C.goldLight, { at: [0, y + 0.22, 0.07] }, 10);
  b.add(new THREE.ConeGeometry(0.009, 0.032, 6), C.goldDark, { at: [0, y + 0.216, 0.1], turn: [Math.PI / 2, 0, 0] });
  [-0.4, 0, 0.4].forEach(t => b.limb([0, y + 0.235, 0.062], [t * 0.05, y + 0.275, 0.03], 0.006, 0.003, C.vermilion));
  [-1, 1].forEach(x => {
    for (let i = 0; i < 6; i += 1) b.limb([x * 0.028, y + 0.135, 0.02 - i * 0.01], [x * (0.17 - i * 0.012), y + 0.25 - i * 0.03, -0.01 - i * 0.03], 0.013, 0.006, i % 2 ? C.goldLight : C.gold);
  });
  for (let i = -2; i <= 2; i += 1) b.limb([i * 0.006, y + 0.12, -0.045], [i * 0.045, y + 0.25 - Math.abs(i) * 0.02, -0.17], 0.013, 0.008, i % 2 ? C.vermilion : C.goldLight);
};

/** 米俵と宝珠を積み、帆に「宝」の印を掲げた宝船 */
export const drawTakara: Draw = b => {
  const random = createRandom(99);
  // 波
  for (let i = 0; i < 15; i += 1) {
    const a = (i / 15) * TAU;
    b.ball(0.12, i % 2 ? '#4f9fc0' : '#6db6d0', { at: [Math.cos(a) * 0.35, 0.02, Math.sin(a) * 0.4], size: [1.15, 0.5, 1.15], ground: true }, 10);
    b.ball(0.034, '#eaf7fa', { at: [Math.cos(a) * 0.44, 0.066, Math.sin(a) * 0.49], size: [1.3, 0.7, 1.3], ground: true }, 8);
  }
  b.ball(0.38, '#5aa9c6', { at: [0, -0.02, 0], size: [1, 0.24, 1.15], ground: true }, 16);
  // 舳先と艫のそり上がる船体
  const hull = (along: number, side: number, h: number): Vec3 => {
    // 両端に点を集め、舳先を細くとがらせる
    const t = (1 - Math.cos(along * Math.PI)) / 2;
    const z = (t - 0.5) * 0.98;
    const end = Math.abs(t - 0.5) * 2;
    const width = 0.23 * Math.pow(Math.max(0, 1 - Math.pow(end, 2.4)), 0.8);
    return [side * width * (0.55 + h * 0.45), 0.09 + h * 0.17 + Math.pow(end, 2.4) * 0.15 * (0.4 + h * 0.6) + (t > 0.5 ? Math.pow(end, 4) * 0.1 : 0), z];
  };
  [-1, 1].forEach(side => {
    const at = (u: number, v: number) => (side > 0 ? hull(1 - u, side, v) : hull(u, side, v));
    b.sheet(at, 24, 6, ['#b5633a', '#a4552f']);
    // 内側からも見えるように、裏返した板を重ねる
    b.sheet((u, v) => at(1 - u, v), 24, 6, [C.hinokiDark, '#9a6d42']);
    for (let i = 0; i < 24; i += 1) {
      b.limb(hull(i / 24, side, 1), hull((i + 1) / 24, side, 1), 0.017, 0.017, C.gold);
      b.limb(hull(i / 24, side, 0.55), hull((i + 1) / 24, side, 0.55), 0.01, 0.01, C.vermilion);
    }
  });
  b.box(0.27, 0.016, 0.44, C.hinokiLight, { at: [0, 0.2, 0] });
  b.sheet((u, v) => { const [x, y, z] = hull(u, 1, 0); return [x * (1 - 2 * v), y, z]; }, 20, 2, ['#8f4a2a', '#8f4a2a']);
  // 米俵
  const bale = (x: number, y: number, z: number, turn = 0) => {
    b.cylinder(0.062, 0.062, 0.17, '#e8c66f', { at: [x, y, z], turn: [0, turn, Math.PI / 2] }, 14);
    [-0.065, -0.022, 0.022, 0.065].forEach(d => b.cylinder(0.065, 0.065, 0.008, C.goldDark, { at: [x + Math.cos(turn) * d, y, z - Math.sin(turn) * d], turn: [0, turn, Math.PI / 2] }, 14));
  };
  [[0, 0.27], [-0.088, 0.135], [0.088, 0.135], [-0.088, 0.005], [0.088, 0.005]].forEach(([x, z]) => bale(x as number, 0.27, z as number));
  bale(-0.04, 0.375, 0.075);
  // 珊瑚、小判、宝珠
  for (let i = 0; i < 26; i += 1) {
    const a = i * 2.4;
    const r = 0.12 * Math.sqrt(i / 26);
    b.cylinder(0.026, 0.026, 0.007, i % 2 ? C.gold : C.goldLight, { at: [Math.cos(a) * r, 0.22 + (0.12 - r) * 0.7, -0.27 + Math.sin(a) * r], size: [1.3, 1, 0.9], turn: [random() * 0.9 - 0.45, a, random() * 0.9 - 0.45] }, 12);
  }
  b.ball(0.055, '#f06a5a', { at: [0.03, 0.385, 0.2] }, 14);
  b.add(new THREE.ConeGeometry(0.03, 0.06, 12), '#f06a5a', { at: [0.03, 0.44, 0.2], smooth: true });
  [[0, 0.13], [0.7, 0.1], [-0.7, 0.1]].forEach(([a, h]) => b.limb([-0.1, 0.24, -0.33], [-0.1 + Math.sin(a as number) * 0.08, 0.28 + (h as number), -0.34], 0.014, 0.008, '#ef6f7c'));
  // 帆柱と帆
  b.cylinder(0.017, 0.022, 0.98, C.hinokiDark, { at: [0, 0.69, -0.06] }, 10);
  b.box(0.6, 0.026, 0.026, C.hinokiDark, { at: [0, 1.1, -0.04] });
  b.box(0.54, 0.022, 0.022, C.hinokiDark, { at: [0, 0.56, -0.04] });
  const sail = (u: number, v: number): Vec3 => [(u - 0.5) * (0.56 - v * 0.05), 1.09 - v * 0.52, -0.035 + Math.sin(v * Math.PI) * 0.11 * (0.55 + 0.45 * Math.sin(u * Math.PI))];
  b.sheet(sail, 12, 10, ['#fffaf0', '#f8efdd']);
  b.sheet((u, v) => { const [x, y, z] = sail(1 - u, v); return [x, y, z - 0.008]; }, 12, 10, ['#f1e6d0', '#f1e6d0']);
  [0.03, 0.97].forEach(u => {
    for (let i = 0; i < 10; i += 1) b.limb(sail(u, i / 10), sail(u, (i + 1) / 10), 0.012, 0.012, C.vermilion);
  });
  // 帆の印は宝珠
  const mark = (x: number, y: number, r: number, color: string, lift: number) => b.ball(r, color, { at: [x, y, 0.066 + lift], size: [1, 1, 0.16] }, 18);
  mark(0, 0.81, 0.115, C.vermilion, 0.004);
  b.add(new THREE.ConeGeometry(0.06, 0.1, 18), C.vermilion, { at: [0, 0.925, 0.062], size: [1, 1, 0.24], smooth: true });
  mark(0, 0.81, 0.066, C.goldLight, 0.016);
  b.cylinder(0.02, 0.02, 0.02, C.gold, { at: [0, 1.19, -0.06] }, 10);
  b.box(0.012, 0.09, 0.17, C.vermilion, { at: [0, 1.14, -0.15] });
};
