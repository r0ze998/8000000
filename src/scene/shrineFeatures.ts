// =============================================================================
// 神社ごとの、鳥居、神使、山や海などの景色。1マスの中に小さく添える
// =============================================================================

import * as THREE from 'three';
import { ShrinePaint, ShrineRoofing, ShrineTorii } from '../types';
import { PAINTS, ROOFINGS } from './honden';
import { ModelBuilder } from './modelBuilder';
import { createRandom } from './noise';

type Vec3 = [number, number, number];
type Draw = (b: ModelBuilder) => void;

const TAU = Math.PI * 2;
const STONE = '#c3c1b8';
const STONE_DARK = '#94958f';
const VERMILION = '#d63f26';
const INK = '#33292a';
const GOLD = '#efbd4a';
const WHITE = '#fdfaf3';
const ROPE = '#ecd9a6';
const TIMBER = '#7a5236';
const WATER = '#3f97ac';
const FOAM = '#c8edf0';

// =============================================================================
// 鳥居。原点に立ち、高さはおよそ1
// =============================================================================

/** 笠木が反り、貫が柱の外へ出る明神鳥居 */
const myojin = (b: ModelBuilder, color: string, cap: string, foot: string, tablet = true) => {
  [-1, 1].forEach(side => {
    b.cylinder(0.05, 0.062, 0.94, color, { at: [side * 0.33, 0.47, 0], turn: [0, 0, side * 0.035], ground: true }, 10);
    b.cylinder(0.072, 0.078, 0.12, foot, { at: [side * 0.347, 0.06, 0] }, 10);
  });
  b.box(0.92, 0.062, 0.055, color, { at: [0, 0.74, 0] });
  b.box(0.08, 0.13, 0.05, tablet ? GOLD : color, { at: [0, 0.84, 0.012] });
  const bar = (width: number, height: number, y: number, thick: number, tint: string) => {
    const g = new THREE.BoxGeometry(width, height, thick, 10, 1, 1);
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i += 1) p.setY(i, p.getY(i) + Math.pow(Math.abs(p.getX(i) / (width / 2)), 2.4) * 0.075);
    b.add(g, tint, { at: [0, y, 0], snow: tint === cap });
  };
  bar(1.0, 0.066, 0.935, 0.09, color);
  bar(1.12, 0.05, 0.99, 0.14, cap);
};

/** 反りのない神明鳥居 */
const shinmeiTorii = (b: ModelBuilder, color: string) => {
  [-1, 1].forEach(side => b.cylinder(0.05, 0.056, 0.96, color, { at: [side * 0.34, 0.48, 0], turn: [0, 0, side * 0.02], ground: true }, 10));
  b.box(0.72, 0.06, 0.05, color, { at: [0, 0.76, 0] });
  b.cylinder(0.056, 0.056, 1.08, color, { at: [0, 0.98, 0], turn: [0, 0, Math.PI / 2], snow: true }, 10);
};

/** 柱の前後に控えの柱がつく両部鳥居 */
const ryobu = (b: ModelBuilder, color: string, cap: string) => {
  myojin(b, color, cap, INK);
  [-1, 1].forEach(side => {
    [-1, 1].forEach(z => {
      b.cylinder(0.036, 0.04, 0.56, color, { at: [side * 0.35, 0.28, z * 0.2], ground: true }, 8);
      b.box(0.1, 0.03, 0.1, cap, { at: [side * 0.35, 0.575, z * 0.2], snow: true });
    });
    [0.18, 0.44].forEach(y => b.box(0.034, 0.05, 0.5, color, { at: [side * 0.35, y, 0] }));
  });
};

/** 左右に小さな鳥居を組み合わせた三ツ鳥居 */
const mitsu = (b: ModelBuilder) => {
  const wood = '#b78a5a';
  myojin(b, wood, '#7b5a3c', STONE_DARK, false);
  [-1, 1].forEach(side => {
    b.cylinder(0.034, 0.04, 0.66, wood, { at: [side * 0.66, 0.33, 0], ground: true }, 8);
    b.box(0.38, 0.04, 0.04, wood, { at: [side * 0.52, 0.52, 0] });
    b.box(0.46, 0.05, 0.09, '#7b5a3c', { at: [side * 0.56, 0.68, 0], turn: [0, 0, side * 0.05], snow: true });
  });
};

const TORII: Partial<Record<ShrineTorii, Draw>> = {
  m: b => myojin(b, VERMILION, INK, INK),
  s: b => myojin(b, STONE, '#a9a89f', STONE_DARK),
  i: b => shinmeiTorii(b, '#dcdad0'),
  w: b => shinmeiTorii(b, '#d9ae76'),
  k: b => myojin(b, '#4d5a58', '#3a4543', '#3a4543'),
  j: b => myojin(b, '#9c7048', '#7c5638', '#6b4a30'),
  r: b => ryobu(b, VERMILION, INK),
  b: b => ryobu(b, '#8a6446', '#5d4330'),
  '3': mitsu,
  white: b => myojin(b, '#fbf6ea', VERMILION, STONE_DARK),
  goldtorii: b => myojin(b, '#eec251', '#d29f34', STONE_DARK, false),
  // 肥前鳥居。太い柱が、なだらかに笠木へつながる
  hizen: b => {
    [-1, 1].forEach(side => b.cylinder(0.06, 0.13, 0.9, STONE, { at: [side * 0.32, 0.45, 0], ground: true }, 10));
    b.box(0.74, 0.08, 0.08, STONE, { at: [0, 0.68, 0] });
    b.box(0.09, 0.12, 0.07, STONE_DARK, { at: [0, 0.78, 0] });
    b.box(1.0, 0.12, 0.13, STONE, { at: [0, 0.9, 0], snow: true });
    [-1, 1].forEach(side => b.box(0.16, 0.1, 0.13, STONE, { at: [side * 0.54, 0.93, 0], turn: [0, 0, side * 0.4], snow: true }));
  },
  // 笠木に檜皮の屋根をのせた宇佐鳥居
  usa: b => {
    myojin(b, VERMILION, '#7d5c48', INK, false);
    b.roof(0.24, 1.16, 0.08, '#7d5c48', { at: [0, 1.0, 0], thickness: 0.04 });
  },
  // 笠木の上に三角の破風がのる山王鳥居
  sanno: b => {
    myojin(b, VERMILION, INK, INK);
    [-1, 1].forEach(side => b.limb([side * 0.3, 1.02, 0], [0, 1.24, 0], 0.03, 0.03, INK, { snow: true }));
    b.box(0.05, 0.2, 0.04, VERMILION, { at: [0, 1.1, 0] });
  },
  // 柱も笠木も四角い、住吉の角鳥居
  kaku: b => {
    [-1, 1].forEach(side => b.box(0.09, 0.94, 0.09, STONE, { at: [side * 0.33, 0.47, 0], turn: [0, 0, side * 0.03], ground: true }));
    b.box(0.6, 0.06, 0.06, STONE, { at: [0, 0.74, 0] });
    b.box(0.07, 0.13, 0.05, GOLD, { at: [0, 0.84, 0] });
    b.box(1.06, 0.09, 0.12, STONE, { at: [0, 0.95, 0], snow: true });
  },
  // 片方の柱だけで立つ、長崎の一本柱鳥居
  onelegged: b => {
    b.cylinder(0.055, 0.07, 0.94, STONE, { at: [0.3, 0.47, 0], ground: true }, 10);
    b.box(0.34, 0.06, 0.055, STONE, { at: [0.28, 0.74, 0] });
    b.box(0.07, 0.13, 0.05, STONE_DARK, { at: [0.12, 0.84, 0] });
    b.box(0.52, 0.09, 0.12, '#a9a89f', { at: [0.3, 0.95, 0], turn: [0, 0, 0.03], snow: true });
    b.box(0.3, 0.07, 0.1, STONE, { at: [-0.32, 0.035, 0.08], turn: [0, 0.5, 0] });
    b.box(0.16, 0.06, 0.09, STONE_DARK, { at: [-0.14, 0.03, 0.2], turn: [0, -0.4, 0] });
  },
};

export const drawTorii = (b: ModelBuilder, kind: ShrineTorii) => TORII[kind]?.(b);

// =============================================================================
// 神使。高さはおよそ1。正面は手前
// =============================================================================

/** 四つ足の体。首から先は、それぞれで足す */
const quadruped = (b: ModelBuilder, color: string, leg: string, o: { length?: number; height?: number; girth?: number } = {}) => {
  const { length = 0.5, height = 0.36, girth = 0.16 } = o;
  b.ball(girth, color, { at: [0, height + girth * 0.6, 0], size: [0.95, 1, length / girth / 1.7] }, 10);
  [-1, 1].forEach(x => [-1, 1].forEach(z =>
    b.limb([x * girth * 0.55, height + 0.02, z * length * 0.32], [x * girth * 0.6, 0, z * length * 0.34], girth * 0.34, girth * 0.2, leg)
  ));
};

const ANIMALS: Record<string, Draw> = {
  deer: b => {
    const fur = '#b5794a';
    quadruped(b, fur, '#96603a', { length: 0.52, height: 0.4, girth: 0.14 });
    b.limb([0, 0.52, 0.18], [0, 0.82, 0.3], 0.08, 0.055, fur);
    b.ball(0.085, fur, { at: [0, 0.88, 0.34], size: [0.85, 0.85, 1.3] }, 9);
    b.ball(0.035, INK, { at: [0, 0.86, 0.45] }, 6);
    [-1, 1].forEach(s => {
      b.add(new THREE.ConeGeometry(0.03, 0.11, 5), fur, { at: [s * 0.1, 0.94, 0.3], turn: [0, 0, s * -1.1] });
      b.limb([s * 0.04, 0.94, 0.3], [s * 0.16, 1.18, 0.24], 0.018, 0.01, '#e6d3ad');
      b.limb([s * 0.1, 1.06, 0.27], [s * 0.1, 1.2, 0.36], 0.013, 0.008, '#e6d3ad');
      b.limb([s * 0.13, 1.13, 0.25], [s * 0.25, 1.22, 0.28], 0.012, 0.007, '#e6d3ad');
      [0.06, -0.06, -0.16].forEach((z, i) => b.ball(0.02, '#f7ead2', { at: [s * 0.125, 0.55 - (i % 2) * 0.05, z] }, 5));
    });
    b.ball(0.05, '#f7f1e4', { at: [0, 0.52, -0.27] }, 6);
  },
  ox: b => {
    // 伏せた撫で牛
    const body = '#565a5e';
    b.box(0.62, 0.1, 0.92, STONE, { at: [0, 0.05, 0] });
    b.ball(0.26, body, { at: [0, 0.31, -0.08], size: [0.95, 0.85, 1.35] }, 12);
    b.ball(0.16, body, { at: [0, 0.46, 0.1] }, 10);
    b.ball(0.135, body, { at: [0.02, 0.47, 0.34], size: [0.9, 0.9, 1.25] }, 10);
    b.ball(0.085, '#6d7276', { at: [0.02, 0.42, 0.49] }, 8);
    [-1, 1].forEach(s => {
      b.limb([0.02 + s * 0.09, 0.56, 0.32], [0.02 + s * 0.21, 0.68, 0.36], 0.035, 0.01, '#d9d2bf');
      b.add(new THREE.ConeGeometry(0.04, 0.12, 5), body, { at: [0.02 + s * 0.17, 0.5, 0.3], turn: [0, 0, s * -1.5] });
      b.limb([s * 0.2, 0.18, 0.12], [s * 0.14, 0.13, 0.4], 0.075, 0.05, body);
    });
    b.box(0.36, 0.05, 0.05, VERMILION, { at: [0, 0.38, 0.25], turn: [0.5, 0, 0] });
  },
  dove: b => {
    const bird = (x: number, z: number, turn: number) => {
      const c = b.fresh();
      c.ball(0.15, WHITE, { at: [0, 0.2, 0], size: [0.85, 0.85, 1.35] }, 9);
      c.ball(0.095, WHITE, { at: [0, 0.37, 0.15] }, 9);
      c.add(new THREE.ConeGeometry(0.028, 0.08, 5), GOLD, { at: [0, 0.36, 0.26], turn: [Math.PI / 2, 0, 0] });
      [-1, 1].forEach(s => {
        c.ball(0.1, '#dfe3e8', { at: [s * 0.1, 0.22, -0.04], size: [0.4, 0.8, 1.6], turn: [0.2, 0, 0] }, 7);
        c.ball(0.014, INK, { at: [s * 0.08, 0.39, 0.19] }, 5);
        c.limb([s * 0.04, 0.08, 0], [s * 0.05, 0, 0.02], 0.014, 0.012, '#e07a5a');
      });
      c.box(0.13, 0.03, 0.2, '#dfe3e8', { at: [0, 0.18, -0.25], turn: [0.25, 0, 0] });
      b.graft(c, { at: [x, 0, z], turn });
    };
    bird(-0.2, 0.05, 0.6);
    bird(0.22, -0.06, -0.5);
  },
  monkey: b => {
    const fur = '#a8825c';
    b.ball(0.2, fur, { at: [0, 0.22, 0], size: [1, 1.15, 0.95] }, 10);
    b.ball(0.165, fur, { at: [0, 0.56, 0.04] }, 10);
    b.ball(0.115, '#e8937c', { at: [0, 0.54, 0.12], size: [1, 1, 0.7] }, 8);
    [-1, 1].forEach(s => {
      b.ball(0.045, '#e8937c', { at: [s * 0.16, 0.57, 0.03] }, 6);
      b.ball(0.018, INK, { at: [s * 0.045, 0.57, 0.195] }, 5);
      b.limb([s * 0.17, 0.36, 0.04], [s * 0.07, 0.24, 0.22], 0.055, 0.04, fur);
      b.ball(0.07, fur, { at: [s * 0.13, 0.07, 0.17], size: [0.8, 0.7, 1.4] }, 7);
    });
    b.box(0.26, 0.05, 0.26, VERMILION, { at: [0, 0.4, 0.04] });
    b.ball(0.03, GOLD, { at: [0, 0.37, 0.19] }, 6);
  },
  crow: b => {
    // 三本足の八咫烏
    const c = '#2c2e3a';
    b.ball(0.19, c, { at: [0, 0.46, 0], size: [0.85, 0.95, 1.35], turn: [-0.35, 0, 0] }, 10);
    b.ball(0.125, c, { at: [0, 0.72, 0.18] }, 9);
    b.add(new THREE.ConeGeometry(0.04, 0.17, 6), '#454856', { at: [0, 0.71, 0.35], turn: [Math.PI / 2 + 0.1, 0, 0] });
    [-1, 1].forEach(s => {
      b.ball(0.02, GOLD, { at: [s * 0.095, 0.75, 0.24] }, 6);
      b.box(0.05, 0.34, 0.24, '#3d4050', { at: [s * 0.27, 0.6, -0.06], turn: [0.2, 0, s * -0.75] });
      b.box(0.04, 0.24, 0.17, c, { at: [s * 0.42, 0.75, -0.08], turn: [0.2, 0, s * -0.95] });
    });
    [-0.1, 0, 0.1].forEach((x, i) => b.limb([x, 0.32, 0], [x * 1.3, 0, i === 1 ? 0.1 : 0], 0.02, 0.016, GOLD));
    b.box(0.17, 0.03, 0.28, c, { at: [0, 0.38, -0.3], turn: [0.45, 0, 0] });
  },
  rabbit: b => {
    b.ball(0.2, WHITE, { at: [0, 0.2, -0.05], size: [0.95, 0.95, 1.2] }, 10);
    b.ball(0.14, WHITE, { at: [0, 0.42, 0.13] }, 10);
    [-1, 1].forEach(s => {
      b.ball(0.05, WHITE, { at: [s * 0.055, 0.65, 0.07], size: [0.75, 3, 0.55], turn: [-0.18, 0, s * -0.14] }, 8);
      b.ball(0.03, '#f3b0b0', { at: [s * 0.057, 0.65, 0.093], size: [0.6, 3.2, 0.4], turn: [-0.18, 0, s * -0.14] }, 6);
      b.ball(0.02, '#c23b3b', { at: [s * 0.075, 0.45, 0.24] }, 6);
      b.ball(0.06, WHITE, { at: [s * 0.09, 0.05, 0.17], size: [0.75, 0.7, 1.5] }, 7);
    });
    b.ball(0.07, WHITE, { at: [0, 0.2, -0.29] }, 7);
  },
  frog: b => {
    const g = '#6fa353';
    b.ball(0.24, g, { at: [0, 0.2, -0.05], size: [1.1, 0.8, 1.15] }, 10);
    b.ball(0.19, g, { at: [0, 0.35, 0.12], size: [1.2, 0.75, 0.95] }, 10);
    b.box(0.32, 0.015, 0.02, '#3f6b34', { at: [0, 0.31, 0.29] });
    [-1, 1].forEach(s => {
      b.ball(0.065, g, { at: [s * 0.13, 0.49, 0.13] }, 8);
      b.ball(0.03, INK, { at: [s * 0.14, 0.5, 0.185] }, 6);
      b.ball(0.12, '#5f9147', { at: [s * 0.25, 0.12, -0.06], size: [0.7, 0.9, 1.5] }, 8);
      b.limb([s * 0.17, 0.22, 0.14], [s * 0.22, 0, 0.28], 0.05, 0.045, g);
    });
  },
  turtle: b => {
    b.ball(0.3, '#5d7a4c', { at: [0, 0.16, 0], size: [1, 0.62, 1.2] }, 12);
    b.ball(0.31, '#8fa46a', { at: [0, 0.1, 0], size: [1.03, 0.3, 1.22] }, 12);
    b.limb([0, 0.16, 0.3], [0, 0.34, 0.5], 0.08, 0.065, '#a7b27c');
    b.ball(0.095, '#a7b27c', { at: [0, 0.37, 0.53] }, 8);
    [-1, 1].forEach(x => [-1, 1].forEach(z => b.ball(0.08, '#a7b27c', { at: [x * 0.27, 0.05, z * 0.24], size: [1.2, 0.6, 1] }, 7)));
    [[0, 0.33, 0], [0.13, 0.28, 0.13], [-0.13, 0.28, 0.13], [0, 0.3, -0.17]].forEach(at => b.ball(0.06, '#7a9660', { at: at as Vec3, size: [1, 0.35, 1] }, 6));
  },
  snake: b => {
    // とぐろを巻いた白い巳
    for (let i = 0; i < 44; i += 1) {
      const t = i / 43;
      const a = t * TAU * 2.7;
      const r = 0.29 * (1 - t * 0.75);
      b.ball(0.065 - t * 0.012, i % 4 ? WHITE : '#e9e2cf', { at: [Math.cos(a) * r, 0.06 + t * 0.36, Math.sin(a) * r] }, 7);
    }
    b.limb([0.04, 0.42, 0.02], [0.02, 0.62, 0.14], 0.052, 0.045, WHITE);
    b.ball(0.075, WHITE, { at: [0.02, 0.66, 0.19], size: [0.9, 0.75, 1.35] }, 8);
    [-1, 1].forEach(s => b.ball(0.016, '#c23b3b', { at: [0.02 + s * 0.05, 0.69, 0.24] }, 5));
    b.box(0.014, 0.008, 0.09, VERMILION, { at: [0.02, 0.645, 0.32] });
  },
  cock: b => {
    b.ball(0.2, WHITE, { at: [0, 0.4, 0], size: [0.85, 0.95, 1.2] }, 10);
    b.limb([0, 0.48, 0.12], [0, 0.72, 0.2], 0.1, 0.07, '#e6a14a');
    b.ball(0.09, WHITE, { at: [0, 0.78, 0.22] }, 8);
    [[0.13, 0.9], [0.2, 0.93], [0.27, 0.89]].forEach(([z, y]) => b.ball(0.042, VERMILION, { at: [0, y as number, z as number], size: [0.5, 1.2, 1] }, 6));
    b.ball(0.035, VERMILION, { at: [0, 0.69, 0.3], size: [0.6, 1.4, 0.7] }, 6);
    b.add(new THREE.ConeGeometry(0.03, 0.09, 5), GOLD, { at: [0, 0.77, 0.34], turn: [Math.PI / 2, 0, 0] });
    [0, 1, 2, 3].forEach(i => b.limb([0, 0.46, -0.16], [(i - 1.5) * 0.07, 0.86 - Math.abs(i - 1.5) * 0.12, -0.36 - (i % 2) * 0.06], 0.045, 0.018, i % 2 ? '#2f4a45' : INK));
    [-1, 1].forEach(s => {
      b.ball(0.12, '#e8dfce', { at: [s * 0.15, 0.41, -0.03], size: [0.35, 0.8, 1.3] }, 7);
      b.limb([s * 0.07, 0.25, 0], [s * 0.08, 0, 0.03], 0.02, 0.018, GOLD);
      b.ball(0.014, INK, { at: [s * 0.075, 0.8, 0.27] }, 5);
    });
  },
  wolf: b => {
    const c = '#7f8890';
    b.box(0.5, 0.12, 0.6, STONE, { at: [0, 0.06, 0] });
    b.ball(0.17, c, { at: [0, 0.3, -0.1], size: [0.95, 1, 1.1] }, 9);
    b.ball(0.15, c, { at: [0, 0.48, 0.04], size: [0.9, 1.5, 0.9] }, 9);
    b.ball(0.125, c, { at: [0, 0.78, 0.09] }, 9);
    b.add(new THREE.ConeGeometry(0.075, 0.2, 7), '#a3abb1', { at: [0, 0.75, 0.24], turn: [Math.PI / 2 + 0.1, 0, 0] });
    b.ball(0.022, INK, { at: [0, 0.745, 0.34] }, 6);
    [-1, 1].forEach(s => {
      b.add(new THREE.ConeGeometry(0.05, 0.14, 4), c, { at: [s * 0.08, 0.93, 0.06], turn: [0, 0, s * -0.15] });
      b.limb([s * 0.08, 0.46, 0.12], [s * 0.09, 0.12, 0.18], 0.05, 0.035, c);
      b.ball(0.016, GOLD, { at: [s * 0.055, 0.81, 0.195] }, 5);
    });
    b.limb([0, 0.22, -0.24], [0.02, 0.52, -0.36], 0.075, 0.03, c);
  },
  boar: b => {
    const c = '#7b5d47';
    quadruped(b, c, '#5a4334', { length: 0.6, height: 0.24, girth: 0.21 });
    b.ball(0.17, c, { at: [0, 0.38, 0.32], size: [0.9, 0.95, 1.2] }, 9);
    b.cylinder(0.065, 0.08, 0.13, '#a07b60', { at: [0, 0.34, 0.54], turn: [Math.PI / 2, 0, 0] }, 9);
    [-1, 1].forEach(s => {
      b.add(new THREE.ConeGeometry(0.022, 0.11, 5), WHITE, { at: [s * 0.085, 0.36, 0.5], turn: [0.3, 0, s * -0.3] });
      b.add(new THREE.ConeGeometry(0.05, 0.12, 4), c, { at: [s * 0.1, 0.55, 0.26], turn: [0, 0, s * -0.4] });
      b.ball(0.018, INK, { at: [s * 0.095, 0.43, 0.46] }, 5);
    });
    [-0.16, -0.04, 0.08, 0.2].forEach(z => b.add(new THREE.ConeGeometry(0.035, 0.1, 4), '#4d3a2d', { at: [0, 0.57, z] }));
  },
  horse: b => {
    const c = WHITE;
    quadruped(b, c, '#ebe3d6', { length: 0.6, height: 0.42, girth: 0.17 });
    b.limb([0, 0.58, 0.2], [0, 0.92, 0.38], 0.115, 0.075, c);
    b.limb([0, 0.96, 0.36], [0, 0.82, 0.6], 0.085, 0.055, c);
    [0, 1, 2, 3].forEach(i => b.box(0.035, 0.12, 0.09, '#cfc6b6', { at: [0, 0.72 + i * 0.09, 0.2 + i * 0.045], turn: [-0.5, 0, 0] }));
    [-1, 1].forEach(s => {
      b.add(new THREE.ConeGeometry(0.028, 0.1, 4), c, { at: [s * 0.05, 1.06, 0.34] });
      b.ball(0.016, INK, { at: [s * 0.07, 0.94, 0.45] }, 5);
    });
    b.limb([0, 0.56, -0.32], [0, 0.26, -0.44], 0.05, 0.03, '#cfc6b6');
    b.box(0.36, 0.03, 0.26, VERMILION, { at: [0, 0.695, -0.02] });
    b.box(0.2, 0.05, 0.16, GOLD, { at: [0, 0.725, -0.02] });
  },
  shishi: b => {
    // 赤い獅子頭
    b.box(0.62, 0.12, 0.5, '#d9ae76', { at: [0, 0.06, 0] });
    b.box(0.5, 0.26, 0.44, '#c8372a', { at: [0, 0.42, 0] });
    b.box(0.46, 0.1, 0.42, '#a92c1b', { at: [0, 0.18, 0.02] });
    b.box(0.42, 0.045, 0.02, GOLD, { at: [0, 0.27, 0.215] });
    b.box(0.4, 0.045, 0.02, WHITE, { at: [0, 0.3, 0.225] });
    b.ball(0.09, '#c8372a', { at: [0, 0.4, 0.25], size: [1.3, 0.8, 0.9] }, 8);
    [-1, 1].forEach(s => {
      b.ball(0.07, GOLD, { at: [s * 0.13, 0.5, 0.21] }, 8);
      b.ball(0.036, INK, { at: [s * 0.13, 0.5, 0.268] }, 7);
      b.box(0.17, 0.05, 0.05, INK, { at: [s * 0.13, 0.595, 0.215], turn: [0, 0, s * 0.25] });
      b.box(0.05, 0.13, 0.11, '#a92c1b', { at: [s * 0.29, 0.52, 0], turn: [0, 0, s * -0.4] });
    });
    [-0.16, -0.05, 0.06, 0.17].forEach((x, i) => b.ball(0.11, i % 2 ? WHITE : '#ece4d4', { at: [x, 0.6, -0.08] }, 7));
    b.box(0.46, 0.4, 0.05, '#2f6b52', { at: [0, 0.32, -0.24] });
  },
  dog: b => {
    b.box(0.44, 0.14, 0.56, STONE, { at: [0, 0.07, 0] });
    const c = '#a9825a';
    b.ball(0.17, c, { at: [0, 0.31, -0.06], size: [0.95, 1.05, 1.1] }, 9);
    b.ball(0.12, c, { at: [0, 0.47, 0.04], size: [0.9, 1.4, 0.9] }, 9);
    b.ball(0.13, c, { at: [0, 0.71, 0.07] }, 9);
    b.ball(0.07, '#d9b78c', { at: [0, 0.68, 0.18], size: [0.9, 0.8, 1.2] }, 8);
    b.ball(0.022, INK, { at: [0, 0.7, 0.26] }, 6);
    [-1, 1].forEach(s => {
      b.box(0.05, 0.13, 0.08, '#80603f', { at: [s * 0.125, 0.7, 0.05], turn: [0, 0, s * 0.25] });
      b.limb([s * 0.07, 0.44, 0.1], [s * 0.08, 0.14, 0.16], 0.045, 0.035, c);
      b.ball(0.016, INK, { at: [s * 0.055, 0.75, 0.175] }, 5);
    });
    b.box(0.2, 0.035, 0.2, VERMILION, { at: [0, 0.59, 0.06] });
    // 足もとの子犬
    b.ball(0.07, '#d9b78c', { at: [0.13, 0.2, 0.2], size: [0.9, 0.8, 1.2] }, 7);
    b.ball(0.055, '#d9b78c', { at: [0.13, 0.28, 0.25] }, 7);
  },
  crane: b => {
    b.ball(0.17, WHITE, { at: [0, 0.58, -0.04], size: [0.8, 0.8, 1.45] }, 9);
    b.limb([0, 0.63, 0.14], [0, 0.95, 0.2], 0.045, 0.03, WHITE);
    b.limb([0, 0.95, 0.2], [0, 1.06, 0.24], 0.035, 0.035, INK);
    b.ball(0.055, WHITE, { at: [0, 1.09, 0.25] }, 7);
    b.ball(0.035, VERMILION, { at: [0, 1.135, 0.245] }, 6);
    b.add(new THREE.ConeGeometry(0.018, 0.2, 5), '#5b6158', { at: [0, 1.08, 0.38], turn: [Math.PI / 2, 0, 0] });
    b.ball(0.1, INK, { at: [0, 0.55, -0.27], size: [0.8, 0.7, 1.2] }, 7);
    b.limb([-0.05, 0.48, 0], [-0.05, 0, 0.02], 0.015, 0.013, '#4a4f4a');
    b.limb([0.05, 0.48, 0], [0.06, 0.26, 0.1], 0.015, 0.013, '#4a4f4a');
  },
  carp: b => {
    b.box(0.7, 0.05, 0.6, WATER, { at: [0, 0.025, 0] });
    b.ball(0.13, WHITE, { at: [0, 0.38, 0.06], size: [0.85, 2, 1], turn: [0.35, 0, 0] }, 9);
    [0.5, 0.3].forEach((y, i) => b.ball(0.09, VERMILION, { at: [0, y, 0.12 - i * 0.06], size: [0.95, 0.9, 1.1] }, 8));
    b.add(new THREE.ConeGeometry(0.13, 0.18, 4), VERMILION, { at: [0, 0.12, -0.06], size: [1, 1, 0.35] });
    [-1, 1].forEach(s => b.box(0.14, 0.02, 0.09, WHITE, { at: [s * 0.16, 0.4, 0.1], turn: [0, 0, s * 0.5] }));
    for (let i = 0; i < 8; i += 1) b.ball(0.04, FOAM, { at: [Math.cos((i / 8) * TAU) * 0.2, 0.06, Math.sin((i / 8) * TAU) * 0.18] }, 6);
  },
};

const foxStatue: Draw = b => {
  b.box(0.36, 0.2, 0.42, STONE, { at: [0, 0.1, 0] });
  b.ball(0.12, WHITE, { at: [0, 0.31, -0.06], size: [0.95, 0.95, 1.1] }, 8);
  b.ball(0.09, WHITE, { at: [0, 0.46, 0.02], size: [0.9, 1.6, 0.9] }, 8);
  b.ball(0.1, WHITE, { at: [0, 0.68, 0.05] }, 8);
  b.add(new THREE.ConeGeometry(0.055, 0.16, 8), WHITE, { at: [0, 0.655, 0.17], turn: [Math.PI / 2 + 0.12, 0, 0] });
  b.ball(0.018, INK, { at: [0, 0.65, 0.25] }, 5);
  [-1, 1].forEach(s => {
    b.add(new THREE.ConeGeometry(0.042, 0.15, 4), WHITE, { at: [s * 0.058, 0.82, 0.04], turn: [0, 0, s * -0.16] });
    b.limb([s * 0.05, 0.45, 0.08], [s * 0.06, 0.2, 0.13], 0.035, 0.026, WHITE);
  });
  b.box(0.19, 0.16, 0.06, VERMILION, { at: [0, 0.49, 0.09], turn: [-0.15, 0, 0] });
  [[0.33, -0.2, 0.07], [0.47, -0.25, 0.085], [0.61, -0.21, 0.07], [0.71, -0.15, 0.045]].forEach(([y, z, r]) => b.ball(r as number, '#f0e8da', { at: [0, y as number, z as number] }, 7));
};
ANIMALS.fox = foxStatue;

export const isAnimal = (name: string): boolean => name in ANIMALS;
/** 境内を訪れる神使にも、写しと同じ姿を使う */
export const drawAnimal = (name: string): Draw => ANIMALS[name] as Draw;

// =============================================================================
// 木。高さはおよそ1
// =============================================================================

const roundTree = (colors: [string, string, string], leaf: [number, number] = [0.13, 0.14], bark = '#6d4a35'): Draw => b => {
  const random = createRandom(colors[1].charCodeAt(3) + colors[0].charCodeAt(2));
  b.limb([0, 0, 0], [0.02, 0.5, 0], 0.07, 0.04, bark);
  [[-0.17, 0.55, 0.06, 0.24], [0.18, 0.6, 0.02, 0.25], [0, 0.8, -0.05, 0.26]].forEach(([x, y, z, r]) => {
    b.limb([0.02, 0.36, 0], [x as number, y as number, z as number], 0.03, 0.014, bark);
    b.leaves([x as number, y as number, z as number], [r as number, (r as number) * 0.75, r as number], { count: 42, leaf, colors, random });
  });
};

const TREES: Record<string, Draw> = {
  cherry: roundTree(['#dd7f9c', '#f8bccb', '#fff0f3']),
  plum: roundTree(['#c94468', '#ef7f9d', '#ffd2dc'], [0.1, 0.1], '#4b3a34'),
  maple: roundTree(['#a5281a', '#e2562b', '#f8a544'], [0.12, 0.16]),
  camphor: roundTree(['#2c6240', '#4f9150', '#9cc765'], [0.12, 0.13], '#5b4636'),
  ginkgo: roundTree(['#c7902a', '#efc038', '#ffe680'], [0.11, 0.12]),
  azalea: b => {
    const random = createRandom(12);
    [[-0.2, 0.05], [0.2, 0.1], [0, -0.16]].forEach(([x, z], i) =>
      b.leaves([x as number, 0.16, z as number], [0.24, 0.19, 0.22], { count: 56, leaf: [0.09, 0.09], colors: i % 2 ? ['#a53a6d', '#de6a9d', '#ffc1d8'] : ['#b84a35', '#ec7f5d', '#ffd0b8'], random })
    );
  },
  cedar: b => {
    const random = createRandom(41);
    b.limb([0, 0, 0], [0, 1.15, 0], 0.07, 0.015, '#6d4a35');
    [0, 1, 2, 3, 4].forEach(i => {
      const r = 0.27 - i * 0.048;
      b.leaves([0, 0.36 + i * 0.2, 0], [r, 0.13, r], { count: 40 - i * 5, leaf: [0.08, 0.15], colors: ['#1e4d3b', '#38744f', '#6ba362'], random, snow: 0.6 });
    });
  },
  pine: b => {
    const random = createRandom(63);
    b.limb([0, 0, 0], [0.1, 0.36, 0], 0.07, 0.05, '#543726');
    b.limb([0.1, 0.35, 0], [-0.04, 0.78, 0], 0.05, 0.025, '#543726');
    [[-0.24, 0.48, 0.06], [0.27, 0.58, 0], [-0.04, 0.86, 0]].forEach(at => {
      b.limb([0.05, (at[1] as number) - 0.1, 0], at as Vec3, 0.03, 0.015, '#543726');
      b.leaves(at as Vec3, [0.24, 0.1, 0.21], { count: 46, leaf: [0.05, 0.17], colors: ['#1f5540', '#3c8258', '#79b06c'], random });
    });
  },
  palm: b => {
    b.limb([0, 0, 0], [0.1, 0.72, 0], 0.05, 0.035, '#97714c');
    for (let i = 0; i < 9; i += 1) {
      const a = (i / 9) * TAU;
      const mid: Vec3 = [0.1 + Math.cos(a) * 0.2, 0.86, Math.sin(a) * 0.2];
      b.limb([0.1, 0.72, 0], mid, 0.03, 0.035, '#5f9c4a');
      b.limb(mid, [0.1 + Math.cos(a) * 0.4, 0.66, Math.sin(a) * 0.4], 0.035, 0.008, '#7cb65c');
    }
  },
  wisteria: b => {
    const random = createRandom(5);
    [-1, 1].forEach(x => [-1, 1].forEach(z => b.box(0.035, 0.6, 0.035, TIMBER, { at: [x * 0.34, 0.3, z * 0.2] })));
    [-0.2, 0, 0.2].forEach(z => b.box(0.82, 0.03, 0.03, TIMBER, { at: [0, 0.61, z] }));
    b.leaves([0, 0.67, 0], [0.45, 0.08, 0.29], { count: 60, leaf: [0.1, 0.1], colors: ['#4f8a35', '#86ba4d', '#c3df7c'], random, core: 0.8 });
    for (let i = 0; i < 12; i += 1) {
      const x = ((i % 4) - 1.5) * 0.21;
      const z = (Math.floor(i / 4) - 1) * 0.19;
      b.add(new THREE.ConeGeometry(0.05, 0.27, 6), i % 2 ? '#a58be0' : '#c9b4f2', { at: [x, 0.46 - (i % 3) * 0.02, z], turn: [Math.PI, 0, 0] });
    }
  },
  snowtree: roundTree(['#c9d8e4', '#e6eff5', '#ffffff'], [0.11, 0.12], '#7a7f86'),
};

// =============================================================================
// 背景の山と水
// =============================================================================

const peak = (b: ModelBuilder, radius: number, height: number, colors: [string, string], cap: { from: number; color: string } | null, power: number, at: Vec3, crater = 0.012) => {
  const random = createRandom(Math.round(radius * 100));
  const ridges = Array.from({ length: 18 }, () => 0.9 + random() * 0.2);
  const point = (u: number, v: number): Vec3 => {
    const a = u * TAU;
    const r = radius * (1 - v) * (ridges[Math.round(u * 18) % 18] as number) + crater;
    return [at[0] + Math.cos(a) * r, at[1] + height * (1 - Math.pow(1 - v, power)) , at[2] - Math.sin(a) * r * 0.34];
  };
  // 裾を広げるため、高さを上へ寄せる
  const rise = (u: number, v: number): Vec3 => {
    const [x, , z] = point(u, v);
    return [x, at[1] + height * Math.pow(v, power), z];
  };
  const split = cap?.from ?? 1;
  b.sheet((u, v) => rise(u, v * split), 18, 5, colors);
  if (crater > 0.02) b.cylinder(crater, crater, 0.01, '#dfe8ef', { at: [at[0], at[1] + height - 0.006, at[2]], size: [1, 1, 0.34] }, 12);
  if (cap) b.sheet((u, v) => rise(u, split - (Math.round(u * 18) % 2) * 0.07 * (1 - v) + v * (1 - split)), 18, 2, [cap.color, '#cddbe8']);
};

/** 山肌の木立 */
const wooded = (b: ModelBuilder, radius: number, height: number, power: number, at: Vec3, seed: number, count = 22) => {
  const random = createRandom(seed);
  for (let i = 0; i < count; i += 1) {
    const v = 0.04 + (i / count) * 0.84;
    const a = -0.35 + ((i * 0.618) % 1) * (Math.PI + 0.7);
    const r = radius * (1 - v) * 1.02;
    b.leaves([at[0] + Math.cos(a) * r, at[1] + height * Math.pow(v, power) + 0.02, at[2] + Math.sin(a) * r * 0.34], [0.085 * (1 - v * 0.4), 0.06, 0.06], {
      count: 8, leaf: [0.065, 0.075], colors: ['#2f6a45', '#4f8d50', '#86b562'], random,
    });
  }
};

const water = (b: ModelBuilder, color = WATER) => {
  b.box(0.98, 0.05, 0.98, color, { at: [0, 0.025, 0], ground: true });
  [[-0.3, 0.42, 0.2], [0.28, 0.3, 0.24], [-0.34, 0.16, 0.14], [0.36, -0.1, 0.12], [-0.4, -0.3, 0.12], [0.1, 0.45, 0.16]].forEach(([x, z, w]) =>
    b.box(w as number, 0.006, 0.012, FOAM, { at: [x as number, 0.052, z as number], ground: true })
  );
};

const rockPile = (b: ModelBuilder, at: Vec3, size: number, seed: number, color = STONE_DARK) => {
  const random = createRandom(seed);
  b.blob(size, color, random, { at, size: [1, 0.85, 0.9], snow: true }, 1);
};

// =============================================================================
// 建物や名物。組み込む場所と大きさまで持つ
// =============================================================================

interface Feature {
  /** 本殿の床を、この高さまで上げる */
  raise?: number;
  /** 鳥居の代わりに正面へ置く */
  front?: boolean;
  draw: (b: ModelBuilder, paint: ShrinePaint, roof: ShrineRoofing) => void;
}

/** 二層の楼門 */
const romon = (b: ModelBuilder, post: string, wall: string, roof: [string, string], trim: string) => {
  [-1, 0, 1].forEach(z => [-0.42, -0.16, 0.16, 0.42].forEach(x => b.cylinder(0.03, 0.034, 0.5, post, { at: [x, 0.25, z * 0.15] }, 7)));
  [-1, 1].forEach(s => b.box(0.24, 0.42, 0.29, wall, { at: [s * 0.29, 0.25, 0] }));
  b.box(1.0, 0.05, 0.46, trim, { at: [0, 0.5, 0] });
  b.box(1.04, 0.02, 0.5, post, { at: [0, 0.56, 0] });
  [-1, 1].forEach(s => b.box(0.018, 0.1, 0.5, post, { at: [s * 0.52, 0.61, 0] }));
  b.box(1.04, 0.018, 0.02, post, { at: [0, 0.66, 0.25] });
  b.box(0.84, 0.36, 0.3, wall, { at: [0, 0.74, 0] });
  [-0.41, -0.14, 0.14, 0.41].forEach(x => b.box(0.036, 0.36, 0.33, post, { at: [x, 0.74, 0] }));
  b.box(0.88, 0.04, 0.34, post, { at: [0, 0.9, 0] });
  b.box(0.2, 0.16, 0.34, GOLD, { at: [0, 0.76, 0] });
  b.roof(0.62, 1.16, 0.32, roof[0], { at: [0, 0.95, 0], thickness: 0.06 });
  b.roof(0.63, 1.18, 0.32, roof[1], { at: [0, 0.915, 0], thickness: 0.03, snow: false });
  b.box(1.2, 0.06, 0.08, roof[1], { at: [0, 1.28, 0], snow: true });
};

const tower = (b: ModelBuilder, tiers: number, post: string, roof: string, tierHeight: number, shrink: number) => {
  b.box(0.5, 0.06, 0.5, STONE, { at: [0, 0.03, 0] });
  for (let i = 0; i < tiers; i += 1) {
    const s = 1 - i * shrink;
    const y = 0.06 + i * tierHeight;
    b.box(0.26 * s, tierHeight, 0.26 * s, i % 2 ? '#fbf6ea' : post, { at: [0, y + tierHeight / 2, 0] });
    b.add(new THREE.CylinderGeometry(0.1 * s, 0.38 * s, tierHeight * 0.45, 4, 1), roof, { at: [0, y + tierHeight * 0.98, 0], turn: [0, Math.PI / 4, 0], snow: true });
  }
  const top = 0.06 + tiers * tierHeight;
  b.cylinder(0.01, 0.014, 0.26, GOLD, { at: [0, top + 0.2, 0] }, 6);
  [0.12, 0.17, 0.22].forEach(y => b.cylinder(0.034, 0.034, 0.012, GOLD, { at: [0, top + y, 0] }, 8));
};

const redLantern = (b: ModelBuilder, x: number, z: number, y = 0) => {
  b.box(0.016, 0.16, 0.016, VERMILION, { at: [x, y + 0.1, z] });
  b.box(0.042, 0.046, 0.042, '#ffe1a0', { at: [x, y + 0.2, z], glow: true });
  b.add(new THREE.ConeGeometry(0.044, 0.034, 4), VERMILION, { at: [x, y + 0.24, z], turn: [0, Math.PI / 4, 0], snow: true });
};

const stoneLantern = (b: ModelBuilder, x: number, z: number) => {
  b.box(0.075, 0.022, 0.075, STONE_DARK, { at: [x, 0.044, z] });
  b.cylinder(0.014, 0.02, 0.09, STONE, { at: [x, 0.1, z] }, 6);
  b.box(0.056, 0.014, 0.056, STONE, { at: [x, 0.15, z] });
  b.box(0.038, 0.04, 0.038, '#ffe1a0', { at: [x, 0.176, z], glow: true });
  b.add(new THREE.CylinderGeometry(0.012, 0.056, 0.034, 6), STONE_DARK, { at: [x, 0.212, z], snow: true });
};

const shrub = (b: ModelBuilder, x: number, z: number, seed: number) =>
  b.leaves([x, 0.075, z], [0.06, 0.048, 0.055], { count: 20, leaf: [0.035, 0.04], colors: ['#3a6a3c', '#649a4c', '#a8c96a'], random: createRandom(seed + 3) });

const steps = (b: ModelBuilder, height: number) => {
  b.box(0.92, height, 0.6, '#aeb09f', { at: [0, height / 2, -0.17] });
  b.box(0.94, 0.02, 0.62, '#8fae6a', { at: [0, height, -0.17], ground: true });
  const count = 7;
  for (let i = 0; i < count; i += 1) {
    const h = height * (1 - i / count);
    b.box(0.3, h, 0.036, i % 2 ? STONE : '#d3d1c8', { at: [0, h / 2, 0.145 + i * 0.034] });
  }
  [-1, 1].forEach(s => b.limb([s * 0.17, height + 0.05, 0.13], [s * 0.17, 0.06, 0.38], 0.014, 0.014, STONE_DARK));
};

const arch = (b: ModelBuilder, z: number, color: string, height: number) => {
  const count = 11;
  for (let i = 0; i < count; i += 1) {
    const t = i / (count - 1);
    const y = Math.sin(t * Math.PI) * height + 0.03;
    const slope = -Math.atan(Math.cos(t * Math.PI) * height * 5.2);
    const at = z + (t - 0.5) * 0.44;
    b.box(0.2, 0.02, 0.055, '#d9ae76', { at: [0, y + 0.02, at], turn: [slope, 0, 0], snow: true });
    [-1, 1].forEach(s => {
      b.box(0.018, 0.018, 0.055, color, { at: [s * 0.105, y + 0.1, at], turn: [slope, 0, 0] });
      if (i % 2 === 0) b.box(0.02, 0.1, 0.02, color, { at: [s * 0.105, y + 0.06, at] });
    });
  }
};

const FEATURES: Record<string, Feature> = {
  steps: { raise: 0.17, draw: b => steps(b, 0.17) },
  sea: { raise: 0.09, draw: b => water(b) },
  lake: { raise: 0.06, draw: b => water(b, '#4a9aa0') },
  fuji: { draw: b => peak(b, 0.5, 0.76, ['#6d8bb0', '#7a97ba'], { from: 0.58, color: '#fbfdff' }, 1.18, [0, 0.02, -0.31], 0.055) },
  miwa: { draw: b => {
    peak(b, 0.5, 0.86, ['#3f7a4e', '#4d8a57'], null, 0.85, [0, 0.02, -0.31]);
    wooded(b, 0.5, 0.86, 0.85, [0, 0.02, -0.31], 7);
  } },
  mountain: { draw: b => {
    peak(b, 0.42, 0.86, ['#5c8a68', '#6b9873'], null, 0.95, [-0.08, 0.02, -0.32]);
    peak(b, 0.27, 0.6, ['#4c7b5c', '#5a8867'], null, 0.95, [0.24, 0.02, -0.36]);
    wooded(b, 0.42, 0.86, 0.95, [-0.08, 0.02, -0.32], 11, 18);
    wooded(b, 0.27, 0.6, 0.95, [0.24, 0.02, -0.36], 13, 9);
  } },
  snowmountain: { draw: b => {
    peak(b, 0.42, 0.92, ['#7e93a8', '#8ca0b4'], { from: 0.45, color: '#ffffff' }, 1.05, [-0.06, 0.02, -0.33]);
    peak(b, 0.28, 0.66, ['#7389a0', '#8297ac'], { from: 0.5, color: '#ffffff' }, 1.05, [0.24, 0.02, -0.36]);
  } },
  cave: { raise: 0.08, draw: b => {
    // 社を覆う岩屋
    const random = createRandom(77);
    for (let i = 0; i <= 8; i += 1) {
      const a = (i / 8) * Math.PI;
      b.blob(0.17, i % 2 ? '#7f8078' : '#6d6f69', random, { at: [Math.cos(a) * 0.43, 0.08 + Math.sin(a) * 0.72, -0.3], size: [1, 1.1, 1.3], snow: true }, 1);
      b.blob(0.13, i % 2 ? '#6d6f69' : '#8b8c83', random, { at: [Math.cos(a) * 0.42, 0.08 + Math.sin(a) * 0.72, -0.08], size: [0.9, 1, 1.1], snow: true }, 1);
    }
    b.box(0.8, 0.62, 0.04, '#4d504d', { at: [0, 0.32, -0.45] });
  } },
  cliff: { raise: 0.3, draw: b => {
    water(b);
    const random = createRandom(31);
    [[-0.24, 0.17, -0.24, 0.2], [0.02, 0.18, -0.26, 0.21], [0.26, 0.17, -0.22, 0.2], [-0.2, 0.15, 0.0, 0.18], [0.2, 0.15, 0.0, 0.18], [0, 0.15, -0.04, 0.19]].forEach(([x, y, z, r], i) =>
      b.blob(r as number, i % 2 ? '#8f8c7e' : '#7d7b70', random, { at: [x as number, y as number, z as number] }, 1)
    );
    b.box(0.72, 0.04, 0.5, '#7ea35c', { at: [0, 0.29, -0.14], ground: true });
  } },
  fall: { draw: b => {
    // 社の後ろの岩壁を落ちる滝
    const random = createRandom(19);
    const walls: Array<[number, number, number]> = [
      [-0.44, 0.16, 0.17], [-0.1, 0.16, 0.17], [0.12, 0.16, 0.17], [0.34, 0.14, 0.16],
      [-0.43, 0.42, 0.16], [-0.09, 0.42, 0.17], [0.13, 0.4, 0.17], [0.32, 0.32, 0.14],
      [-0.41, 0.68, 0.15], [-0.1, 0.68, 0.16], [0.1, 0.62, 0.14], [-0.39, 0.88, 0.12], [-0.13, 0.88, 0.13],
      [-0.27, 0.3, 0.18], [-0.27, 0.62, 0.18], [-0.27, 0.86, 0.13],
    ];
    walls.forEach(([x, y, r], i) =>
      b.blob(r, i % 3 ? '#77806d' : '#68745f', random, { at: [x, y, i > 12 ? -0.47 : -0.4], size: [1, 1.15, 0.55], snow: true }, 1)
    );
    [[-0.4, 1.0], [-0.12, 1.0], [0.1, 0.77], [0.33, 0.48]].forEach(([x, y]) =>
      b.leaves([x as number, y as number, -0.42], [0.12, 0.07, 0.08], { count: 22, leaf: [0.06, 0.07], colors: ['#2c6240', '#4f9150', '#8bb85c'], random })
    );
    b.box(0.1, 0.94, 0.04, '#f2fbfd', { at: [-0.265, 0.5, -0.34], ground: true });
    [-0.03, 0.022].forEach(x => b.box(0.018, 0.94, 0.044, FOAM, { at: [-0.265 + x, 0.5, -0.338], ground: true }));
    b.cylinder(0.13, 0.13, 0.02, WATER, { at: [-0.3, 0.045, -0.26], ground: true }, 12);
    [-0.06, 0, 0.06].forEach(x => b.ball(0.045, WHITE, { at: [-0.27 + x, 0.07, -0.3] }, 6));
  } },
  castle: { draw: b => {
    // 石垣に立つ、黒い下見板の天守
    b.add(new THREE.CylinderGeometry(0.3, 0.4, 0.3, 4), '#8d8f88', { at: [-0.2, 0.17, -0.3], turn: [0, Math.PI / 4, 0], size: [1, 1, 0.6] });
    [[0.4, 0.32], [0.3, 0.53], [0.2, 0.72]].forEach(([w, y]) => {
      const size = w as number;
      const at = y as number;
      b.box(size, 0.09, size * 0.62, '#34363a', { at: [-0.2, at + 0.04, -0.3] });
      b.box(size, 0.05, size * 0.62, '#fbf8ef', { at: [-0.2, at + 0.1, -0.3] });
      b.add(new THREE.CylinderGeometry(size * 0.5, size * 0.95, 0.075, 4), '#5b626c', { at: [-0.2, at + 0.155, -0.3], turn: [0, Math.PI / 4, 0], size: [1, 1, 0.66], snow: true });
    });
    b.roof(0.17, 0.24, 0.09, '#5b626c', { at: [-0.2, 0.9, -0.3], thickness: 0.03 });
    [-1, 1].forEach(s => b.box(0.015, 0.05, 0.02, GOLD, { at: [-0.2 + s * 0.1, 1.01, -0.3] }));
  } },
  ronin: { draw: b => [-0.42, -0.35, -0.28].forEach((x, i) => {
    // 参道に並ぶ義士の石像
    b.box(0.055, 0.05, 0.055, STONE_DARK, { at: [x, 0.06, 0.4 - i * 0.02] });
    b.add(new THREE.ConeGeometry(0.03, 0.11, 7), STONE, { at: [x, 0.14, 0.4 - i * 0.02], smooth: true });
    b.ball(0.02, STONE, { at: [x, 0.205, 0.4 - i * 0.02] }, 7);
    b.limb([x + 0.026, 0.09, 0.42 - i * 0.02], [x + 0.034, 0.27, 0.42 - i * 0.02], 0.005, 0.004, STONE_DARK);
  }) },
  glassgate: { front: true, draw: b => {
    // 尾山神社の、色硝子の入った洋風の神門
    b.box(0.5, 0.17, 0.12, '#b0553f', { at: [0, 0.115, 0.34] });
    [-0.16, 0, 0.16].forEach(x => {
      b.box(0.1, 0.1, 0.125, INK, { at: [x, 0.08, 0.34] });
      b.cylinder(0.05, 0.05, 0.125, INK, { at: [x, 0.13, 0.34], turn: [Math.PI / 2, 0, 0] }, 12);
    });
    [-0.25, -0.08, 0.08, 0.25].forEach(x => b.box(0.03, 0.17, 0.13, STONE, { at: [x, 0.115, 0.34] }));
    b.box(0.54, 0.02, 0.16, WHITE, { at: [0, 0.21, 0.34] });
    b.box(0.34, 0.12, 0.1, WHITE, { at: [0, 0.28, 0.34] });
    b.box(0.38, 0.02, 0.13, '#62706e', { at: [0, 0.345, 0.34] });
    b.box(0.17, 0.12, 0.09, WHITE, { at: [0, 0.41, 0.34] });
    ['#d84b4b', '#efbd4a', '#3f8fc4', '#4fa36a'].forEach((color, i) =>
      [0, 1].forEach(row => b.box(0.034, 0.045, 0.096, i + row === 2 ? '#8b62b8' : color, { at: [(i - 1.5) * 0.037, 0.385 + row * 0.05, 0.34], glow: true }))
    );
    b.add(new THREE.CylinderGeometry(0.03, 0.15, 0.07, 4), '#62706e', { at: [0, 0.505, 0.34], turn: [0, Math.PI / 4, 0], size: [1, 1, 0.7], snow: true });
    b.limb([0, 0.53, 0.34], [0, 0.66, 0.34], 0.007, 0.003, '#4d5a58');
  } },
  'torii-rock': { raise: 0.1, front: true, draw: b => {
    // 磯の岩に立つ神磯の鳥居
    water(b);
    rockPile(b, [-0.2, 0.06, 0.36], 0.14, 3, '#6e6c64');
    rockPile(b, [0.06, 0.05, 0.38], 0.12, 9, '#5f5e58');
    rockPile(b, [0.32, 0.05, 0.3], 0.09, 5, '#6e6c64');
    const child = b.fresh();
    myojin(child, STONE, '#a9a89f', STONE_DARK);
    b.graft(child, { at: [-0.06, 0.13, 0.36], scale: 0.3 });
    [[-0.38, 0.4], [0.2, 0.42], [-0.02, 0.24]].forEach(([x, z]) => b.ball(0.03, FOAM, { at: [x as number, 0.055, z as number], size: [2, 0.5, 1] }, 6));
  } },
  ebisu: { draw: b => {
    // えびす様の鯛
    const child = b.fresh();
    child.box(0.62, 0.1, 0.4, TIMBER, { at: [0, 0.05, 0] });
    child.ball(0.2, '#e2604f', { at: [0, 0.36, 0], size: [1.35, 1, 0.5] }, 12);
    child.ball(0.17, '#ffd9cb', { at: [0.02, 0.29, 0.01], size: [1.25, 0.7, 0.5] }, 10);
    child.add(new THREE.ConeGeometry(0.17, 0.2, 4), '#e2604f', { at: [-0.33, 0.4, 0], turn: [0, 0, -Math.PI / 2], size: [1, 1, 0.25] });
    [-0.1, 0, 0.1].forEach((x, i) => child.add(new THREE.ConeGeometry(0.06, 0.13, 4), '#c94838', { at: [x, 0.58 - Math.abs(i - 1) * 0.03, 0], size: [1, 1, 0.3] }));
    child.ball(0.035, WHITE, { at: [0.17, 0.41, 0.075] }, 7);
    child.ball(0.02, INK, { at: [0.18, 0.41, 0.1] }, 6);
    b.graft(child, { at: [0.34, 0.04, 0.32], turn: -0.35, scale: 0.34 });
  } },
  statue: { draw: b => {
    // 薪を負って本を読む二宮金次郎
    b.box(0.12, 0.1, 0.12, STONE, { at: [0.34, 0.085, 0.28] });
    b.limb([0.34, 0.13, 0.28], [0.34, 0.26, 0.28], 0.032, 0.026, '#5d6a62');
    b.ball(0.03, '#5d6a62', { at: [0.34, 0.29, 0.285] }, 8);
    b.box(0.09, 0.09, 0.045, '#7b6348', { at: [0.34, 0.25, 0.235], turn: [0.2, 0, 0] });
    b.box(0.045, 0.006, 0.03, WHITE, { at: [0.34, 0.235, 0.325], turn: [0.6, 0, 0] });
  } },
  rock: { draw: b => {
    rockPile(b, [-0.36, 0.09, 0.2], 0.12, 8);
    b.cylinder(0.125, 0.125, 0.018, ROPE, { at: [-0.36, 0.1, 0.2] }, 10);
  } },
  splitrock: { draw: b => [-1, 1].forEach(s => rockPile(b, [s * 0.4, 0.26, 0.04], 0.24, 8 + s)) },
  meoto: { raise: 0.09, draw: b => {
    // 注連縄で結ばれた夫婦岩
    water(b);
    rockPile(b, [-0.3, 0.16, 0.32], 0.17, 4, '#77756c');
    rockPile(b, [0.24, 0.1, 0.34], 0.1, 6, '#77756c');
    for (let i = 0; i <= 12; i += 1) {
      const t = i / 12;
      b.ball(0.016, i % 2 ? ROPE : '#cfb679', { at: [-0.24 + t * 0.46, 0.27 - t * 0.1 - Math.sin(t * Math.PI) * 0.05, 0.33 + t * 0.01] }, 6);
    }
  } },
  onbashira: { draw: b => [[-0.44, 0.4], [0.44, 0.4], [-0.44, -0.42], [0.44, -0.42]].forEach(([x, z], i) => {
    // 四隅に立つ樅の柱
    b.cylinder(0.03, 0.036, 0.94 - i * 0.05, '#c79a68', { at: [x as number, (0.94 - i * 0.05) / 2, z as number] }, 8);
    b.add(new THREE.ConeGeometry(0.03, 0.06, 8), '#e2bd88', { at: [x as number, 0.97 - i * 0.05, z as number] });
  }) },
  cones: { draw: b => [-0.3, 0.3].forEach(x => {
    // 上賀茂の立砂
    b.add(new THREE.ConeGeometry(0.1, 0.13, 16), '#fffdf6', { at: [x * 0.75, 0.1, 0.3], smooth: true });
    b.limb([x * 0.75, 0.16, 0.3], [x * 0.75, 0.21, 0.3], 0.006, 0.004, '#3c8258');
  }) },
  bigrope: { front: true, draw: b => {
    // 大注連縄の掛かる拝殿
    [-0.31, 0.31].forEach(x => [0.12, 0.3].forEach(z => b.box(0.03, 0.4, 0.03, TIMBER, { at: [x, 0.23, z] })));
    b.box(0.68, 0.03, 0.22, TIMBER, { at: [0, 0.42, 0.21] });
    b.roof(0.38, 0.84, 0.15, '#7d5c48', { at: [0, 0.43, 0.21], thickness: 0.05 });
    b.box(0.88, 0.035, 0.05, '#4d3a31', { at: [0, 0.585, 0.21], snow: true });
    for (let i = 0; i <= 22; i += 1) {
      const t = i / 22 - 0.5;
      b.ball(0.06 * (1.2 - Math.abs(t) * 1.5), i % 2 ? ROPE : '#cfb679', { at: [t * 0.6, 0.34 - (0.25 - t * t) * 0.16, 0.34], size: [0.6, 1, 1], turn: [0, 0, 0.6] }, 8);
    }
    [-0.17, 0, 0.17].forEach(x => b.add(new THREE.ConeGeometry(0.04, 0.09, 8), ROPE, { at: [x, 0.215, 0.34], smooth: true }));
  } },
  senbon: { front: true, draw: b => [0.18, 0.27, 0.36, 0.45].forEach((z, i) => {
    const child = b.fresh();
    myojin(child, VERMILION, INK, INK, false);
    b.graft(child, { at: [-0.3 + i * 0.012, 0.03, z], scale: 0.3 });
  }) },
  gate: { front: true, draw: (b, paint, roof) => {
    const child = b.fresh();
    const { post, wall, trim } = PAINTS[paint];
    const { face, edge } = ROOFINGS[roof];
    romon(child, post, wall, [face[0], edge], trim);
    b.graft(child, { at: [0, 0.03, 0.34], scale: 0.38 });
  } },
  ryugu: { front: true, draw: b => {
    // 白い漆喰の台に載る竜宮門
    b.box(0.46, 0.22, 0.14, '#fdfaf3', { at: [0, 0.13, 0.33] });
    b.box(0.13, 0.15, 0.15, INK, { at: [0, 0.1, 0.33] });
    b.cylinder(0.065, 0.065, 0.15, INK, { at: [0, 0.175, 0.33], turn: [Math.PI / 2, 0, 0] }, 14);
    b.box(0.34, 0.1, 0.11, VERMILION, { at: [0, 0.29, 0.33] });
    b.roof(0.25, 0.48, 0.12, '#2f8a93', { at: [0, 0.34, 0.33], thickness: 0.03 });
    b.box(0.5, 0.02, 0.03, '#1f5c64', { at: [0, 0.465, 0.33] });
  } },
  yomeimon: { front: true, draw: b => {
    // 白い柱と金の彫刻の陽明門
    const child = b.fresh();
    romon(child, '#f4efe2', '#e3b03f', ['#4b4f55', '#d9a53a'], '#efbd4a');
    child.roof(0.34, 0.4, 0.17, '#4b4f55', { at: [0, 0.98, 0.18], thickness: 0.05, turn: [0, Math.PI / 2, 0] });
    child.box(0.06, 0.08, 0.02, GOLD, { at: [0, 1.06, 0.39] });
    b.graft(child, { at: [0, 0.03, 0.33], scale: 0.42 });
  } },
  karamon: { front: true, draw: b => {
    // 唐破風の唐門
    [-1, 1].forEach(s => b.box(0.04, 0.32, 0.04, INK, { at: [s * 0.15, 0.17, 0.34] }));
    b.box(0.26, 0.24, 0.02, '#c9973c', { at: [0, 0.14, 0.33] });
    const line = Array.from({ length: 13 }, (_, i) => {
      const t = (i / 12) * 2 - 1;
      return new THREE.Vector2(t * 0.27, 0.1 * (0.5 + 0.5 * Math.cos(Math.PI * t)) + 0.03 * Math.pow(Math.abs(t), 5));
    });
    const shape = new THREE.Shape([...line, ...[...line].reverse().map(v => new THREE.Vector2(v.x, v.y - 0.04))]);
    b.add(new THREE.ExtrudeGeometry(shape, { depth: 0.2, bevelEnabled: false }), '#6b4f3f', { at: [0, 0.35, 0.24], snow: true });
    b.box(0.5, 0.02, 0.2, GOLD, { at: [0, 0.335, 0.34] });
  } },
  wings: { draw: b => [-1, 1].forEach(s => {
    // 左右の回廊の先に立つ楼
    b.box(0.09, 0.2, 0.09, VERMILION, { at: [s * 0.42, 0.13, 0.12] });
    b.box(0.11, 0.05, 0.11, WHITE, { at: [s * 0.42, 0.2, 0.12] });
    b.add(new THREE.CylinderGeometry(0.02, 0.11, 0.09, 4, 1), '#2f8a93', { at: [s * 0.42, 0.28, 0.12], turn: [0, Math.PI / 4, 0], snow: true });
    b.box(0.05, 0.12, 0.3, WHITE, { at: [s * 0.42, 0.09, -0.08] });
    b.box(0.1, 0.025, 0.32, '#2f8a93', { at: [s * 0.42, 0.165, -0.08], snow: true });
  }) },
  pagoda: { draw: b => {
    const child = b.fresh();
    tower(child, 5, VERMILION, '#5a4a42', 0.2, 0.1);
    b.graft(child, { at: [0.35, 0.03, -0.32], scale: 0.62 });
  } },
  pagoda13: { draw: b => {
    // 談山神社の十三重塔
    const child = b.fresh();
    tower(child, 13, '#a92f20', '#6b4f3f', 0.1, 0.035);
    b.graft(child, { at: [0.36, 0.03, -0.3], scale: 0.6 });
  } },
  pagoda2: { draw: b => {
    const child = b.fresh();
    tower(child, 2, '#7a5236', '#6b4f3f', 0.36, 0.22);
    b.graft(child, { at: [0.32, 0.03, -0.3], scale: 0.72 });
  } },
  sobashi: { front: true, draw: b => {
    b.box(0.96, 0.02, 0.2, WATER, { at: [0, 0.045, 0.34], ground: true });
    arch(b, 0.3, VERMILION, 0.15);
  } },
  bridge: { draw: b => {
    b.box(0.96, 0.02, 0.13, WATER, { at: [0, 0.045, 0.24], ground: true });
    b.box(0.2, 0.025, 0.2, '#d9ae76', { at: [0, 0.07, 0.24], snow: true });
    [-1, 1].forEach(s => b.box(0.016, 0.06, 0.2, '#c08f58', { at: [s * 0.1, 0.11, 0.24] }));
  } },
  corridor: { draw: b => {
    // 山の斜面を下る長い廻廊
    for (let i = 0; i < 6; i += 1) {
      const z = -0.36 + i * 0.15;
      b.roof(0.13, 0.16, 0.05, '#565d68', { at: [0.42, 0.2 - i * 0.012, z], turn: [0, Math.PI / 2, 0], thickness: 0.02 });
      [-1, 1].forEach(s => b.box(0.014, 0.17 - i * 0.012, 0.014, TIMBER, { at: [0.42 + s * 0.045, 0.11, z] }));
    }
  } },
  longhall: { draw: b => [-1, 1].forEach(s => {
    b.box(0.22, 0.13, 0.14, '#a8794f', { at: [s * 0.36, 0.1, 0.02] });
    b.roof(0.24, 0.26, 0.08, '#7d5c48', { at: [s * 0.36, 0.17, 0.02], thickness: 0.03 });
  }) },
  redlanterns: { draw: b => [0.2, 0.34].forEach(z => [-1, 1].forEach(s => redLantern(b, s * 0.2, z, 0.0))) },
  lanterns: { draw: b => [0.2, 0.32, 0.44].forEach(z => [-1, 1].forEach(s => {
    // 参道に並ぶ銅灯籠
    b.cylinder(0.012, 0.022, 0.14, '#4d6a62', { at: [s * 0.3, 0.09, z] }, 6);
    b.box(0.045, 0.05, 0.045, '#ffe1a0', { at: [s * 0.3, 0.185, z], glow: true });
    b.add(new THREE.ConeGeometry(0.05, 0.04, 6), '#3a5850', { at: [s * 0.3, 0.23, z] });
  })) },
  biglantern: { draw: b => {
    b.box(0.2, 0.07, 0.2, STONE_DARK, { at: [0.36, 0.06, 0.24] });
    b.box(0.13, 0.08, 0.13, STONE, { at: [0.36, 0.13, 0.24] });
    b.cylinder(0.03, 0.045, 0.2, STONE, { at: [0.36, 0.26, 0.24] }, 8);
    b.box(0.09, 0.09, 0.09, '#ffe1a0', { at: [0.36, 0.41, 0.24], glow: true });
    [-1, 1].forEach(x => [-1, 1].forEach(z => b.box(0.02, 0.1, 0.02, STONE, { at: [0.36 + x * 0.045, 0.41, 0.24 + z * 0.045] })));
    b.add(new THREE.CylinderGeometry(0.02, 0.12, 0.08, 6), STONE_DARK, { at: [0.36, 0.5, 0.24], snow: true });
  } },
  fence: { draw: b => {
    // 幾重にも囲む板垣
    for (let i = 0; i < 17; i += 1) {
      const x = (i / 16 - 0.5) * 0.92;
      if (Math.abs(x) > 0.13) b.box(0.046, 0.13, 0.014, i % 2 ? '#e2bd88' : '#d6ae78', { at: [x, 0.1, 0.2] });
      [-1, 1].forEach(s => { if (i < 11) b.box(0.014, 0.13, 0.05, i % 2 ? '#e2bd88' : '#d6ae78', { at: [s * 0.46, 0.1, 0.19 - i * 0.062] }); });
    }
    [-1, 1].forEach(s => b.box(0.34, 0.018, 0.022, '#c08f58', { at: [s * 0.3, 0.165, 0.2] }));
  } },
  barrels: { draw: b => [[-1, 0], [0, 0], [1, 0], [-0.5, 1], [0.5, 1]].forEach(([i, row], k) => {
    // 奉納の菰樽
    const at: Vec3 = [-0.33 + (i as number) * 0.1, 0.085 + (row as number) * 0.095, 0.26];
    b.cylinder(0.048, 0.044, 0.09, '#f6efdc', { at }, 10);
    b.box(0.045, 0.05, 0.012, k % 2 ? VERMILION : '#3a5fa0', { at: [at[0], at[1], at[2] + 0.044] });
    b.cylinder(0.05, 0.05, 0.012, '#cfb679', { at: [at[0], at[1] + 0.03, at[2]] }, 10);
  }) },
  boat: { draw: b => {
    const child = b.fresh();
    child.sheet((u, v) => {
      const t = u * 2 - 1;
      const w = 0.17 * (1 - Math.pow(Math.abs(t), 2.6)) + 0.01;
      const a = (v - 0.5) * Math.PI;
      return [Math.sin(a) * w, 0.16 - Math.cos(a) * 0.13 * (1 - t * t * 0.5) + t * t * 0.09, t * 0.46];
    }, 14, 6, ['#a8794f', '#b98a5e'], { snow: false });
    child.sheet((u, v) => {
      const t = u * 2 - 1;
      const w = 0.165 * (1 - Math.pow(Math.abs(t), 2.6)) + 0.01;
      return [(0.5 - v) * 2 * w, 0.14 + t * t * 0.09, t * 0.45];
    }, 14, 1, ['#e2bd88', '#d9b27c'], { snow: false });
    child.cylinder(0.012, 0.016, 0.6, TIMBER, { at: [0, 0.42, 0] }, 6);
    child.box(0.34, 0.34, 0.012, WHITE, { at: [0, 0.5, 0.02] });
    child.ball(0.07, VERMILION, { at: [0, 0.5, 0.026], size: [1, 1, 0.15] }, 10);
    b.graft(child, { at: [-0.34, 0.03, 0.22], turn: 0.5, scale: 0.42 });
  } },
  star: { draw: b => {
    // 五芒星の晴明井
    b.cylinder(0.1, 0.11, 0.1, STONE, { at: [0.33, 0.08, 0.26] }, 12);
    b.cylinder(0.085, 0.085, 0.01, WATER, { at: [0.33, 0.132, 0.26] }, 12);
    const at = (i: number): Vec3 => [0.33 + Math.sin((i / 5) * TAU) * 0.07, 0.142, 0.26 - Math.cos((i / 5) * TAU) * 0.07];
    [0, 1, 2, 3, 4].forEach(i => b.limb(at(i), at(i + 2), 0.007, 0.007, GOLD));
  } },
  gourd: { draw: b => [[-0.38, 0.3], [-0.3, 0.38], [-0.28, 0.27]].forEach(([x, z], i) => {
    // 千成瓢箪
    b.ball(0.05, i ? '#e8b84a' : GOLD, { at: [x as number, 0.1, z as number] }, 9);
    b.ball(0.034, i ? '#e8b84a' : GOLD, { at: [x as number, 0.17, z as number] }, 8);
    b.limb([x as number, 0.19, z as number], [(x as number) + 0.01, 0.225, z as number], 0.01, 0.008, '#5f8d3d');
  }) },
  ball: { draw: b => {
    b.cylinder(0.055, 0.07, 0.14, STONE, { at: [0.33, 0.1, 0.27] }, 10);
    b.ball(0.07, WHITE, { at: [0.33, 0.235, 0.27] }, 12);
    b.cylinder(0.072, 0.072, 0.018, '#7a4fa0', { at: [0.33, 0.235, 0.27] }, 12);
  } },
  octagon: { draw: b => {
    b.cylinder(0.06, 0.06, 0.09, STONE, { at: [0.32, 0.075, 0.27], smooth: false }, 8);
    b.cylinder(0.05, 0.05, 0.006, STONE_DARK, { at: [0.32, 0.122, 0.27], smooth: false }, 8);
  } },
  mikoshi: { draw: b => {
    b.box(0.13, 0.03, 0.13, INK, { at: [0.33, 0.1, 0.27] });
    [-0.05, 0.05].forEach(x => b.box(0.018, 0.018, 0.34, TIMBER, { at: [0.33 + x, 0.08, 0.27] }));
    b.box(0.08, 0.1, 0.08, GOLD, { at: [0.33, 0.165, 0.27] });
    b.add(new THREE.CylinderGeometry(0.025, 0.1, 0.06, 4), GOLD, { at: [0.33, 0.245, 0.27], turn: [0, Math.PI / 4, 0] });
    b.ball(0.024, GOLD, { at: [0.33, 0.3, 0.27] }, 6);
  } },
  yamakasa: { draw: b => {
    // 博多の飾り山笠
    b.box(0.17, 0.06, 0.15, TIMBER, { at: [-0.35, 0.07, 0.26] });
    b.box(0.14, 0.34, 0.09, '#5b86c4', { at: [-0.35, 0.27, 0.25] });
    [[0, 0.2, VERMILION], [-0.04, 0.3, GOLD], [0.045, 0.34, '#e58bab'], [0, 0.42, '#6fae72']].forEach(([x, y, c]) => b.ball(0.042, c as string, { at: [-0.35 + (x as number), y as number, 0.3] }, 7));
    b.limb([-0.35, 0.44, 0.25], [-0.35, 0.6, 0.25], 0.008, 0.006, TIMBER);
    b.box(0.07, 0.09, 0.008, VERMILION, { at: [-0.31, 0.55, 0.25] });
  } },
  cannon: { draw: b => {
    b.limb([0.36, 0.11, 0.16], [0.3, 0.15, 0.4], 0.04, 0.03, '#454c50');
    [-1, 1].forEach(s => b.cylinder(0.05, 0.05, 0.02, TIMBER, { at: [0.345 + s * 0.055, 0.08, 0.23], turn: [0, 0, Math.PI / 2] }, 10));
  } },
  wind: { draw: b => [[0.28, 0.24], [0.36, 0.32], [0.4, 0.2]].forEach(([x, z], k) => {
    // 風の神にちなむ風車
    b.box(0.01, 0.24, 0.01, '#8fae5e', { at: [x as number, 0.15, z as number] });
    [0, 1, 2, 3].forEach(i => b.box(0.062, 0.026, 0.006, [VERMILION, GOLD, '#4a90c4', '#6fae72'][(i + k) % 4] as string, { at: [(x as number) + Math.cos((i / 4) * TAU) * 0.034, 0.27 + Math.sin((i / 4) * TAU) * 0.034, (z as number) + 0.01], turn: [0, 0, (i / 4) * TAU + 0.5] }));
  }) },
  spring: { draw: b => {
    b.cylinder(0.12, 0.13, 0.05, STONE, { at: [0.32, 0.055, 0.27] }, 12);
    b.cylinder(0.1, 0.1, 0.01, WATER, { at: [0.32, 0.082, 0.27] }, 12);
    [0.12, 0.17].forEach((y, i) => b.ball(0.026 - i * 0.008, FOAM, { at: [0.32, y, 0.27] }, 7));
  } },
  paddy: { draw: b => {
    // 御料田
    b.box(0.3, 0.02, 0.26, '#7fa9a0', { at: [0.32, 0.045, 0.3], ground: true });
    for (let i = 0; i < 20; i += 1) b.box(0.008, 0.07, 0.008, i % 2 ? '#a9c957' : '#c9bf5a', { at: [0.21 + (i % 5) * 0.055, 0.085, 0.21 + Math.floor(i / 5) * 0.06] });
  } },
  sword: { draw: b => {
    b.box(0.1, 0.05, 0.08, STONE_DARK, { at: [0.36, 0.055, 0.27] });
    b.box(0.022, 0.26, 0.007, '#dfe6ea', { at: [0.36, 0.21, 0.27] });
    b.box(0.07, 0.016, 0.02, GOLD, { at: [0.36, 0.34, 0.27] });
    b.box(0.018, 0.08, 0.016, '#4a2a26', { at: [0.36, 0.385, 0.27] });
  } },
  stilts: { raise: 0.24, draw: b => {
    // 崖に組んだ懸造の足場
    [-0.36, -0.18, 0, 0.18, 0.36].forEach(x => [-0.36, -0.14, 0.1].forEach(z => b.box(0.022, 0.24, 0.022, VERMILION, { at: [x, 0.12, z] })));
    [0.09, 0.18].forEach(y => [-0.36, -0.14, 0.1].forEach(z => b.box(0.76, 0.014, 0.014, '#a92c1b', { at: [0, y, z] })));
    b.box(0.86, 0.025, 0.62, '#c9573a', { at: [0, 0.24, -0.13] });
    [-1, 1].forEach(s => rockPile(b, [s * 0.4, 0.08, -0.38], 0.13, 5 + s));
    for (let i = 0; i < 7; i += 1) b.box(0.18, 0.02, 0.03, '#d9ae76', { at: [-0.3, 0.22 - i * 0.03, 0.2 + i * 0.03] });
  } },
  bamboo: { draw: b => [[-0.42, -0.36], [-0.36, -0.42], [-0.44, -0.24]].forEach(([x, z]) => b.limb([x as number, 0, z as number], [(x as number) + 0.03, 0.8, z as number], 0.014, 0.01, '#86ba4d')) },
};

// よく似たもので表す景色
const SAME: Record<string, string> = {
  forest: 'cedar', avenue: 'cedar', snake2: 'snake', pond: 'lake', trees: 'camphor', zelkova: 'camphor', podocarpus: 'camphor',
  hagi: 'azalea', camellia: 'azalea', bigwood: 'camphor', rope: 'bigrope', stage: 'cherry', gold: '', kara: '', chidori: '', bigtorii: '',
};

export interface ShrineScenery {
  /** 本殿を載せる高さ */
  raise: number;
  /** 正面に門や橋があり、鳥居を立てない */
  hasFront: boolean;
}

/** 神社の景色を1マスに添える。大きな物から順に、空いた場所へ置く */
export const drawFeatures = (b: ModelBuilder, names: string[], look: { paint: ShrinePaint; roof: ShrineRoofing }, seed = 0, isBare = false): ShrineScenery => {
  let raise = 0;
  let hasFront = false;
  const animals: Array<[number, number, number]> = [[0.34, 0.33, -0.35], [-0.34, 0.33, 0.35]];
  const trees: Array<[number, number, number]> = [[-0.38, -0.36, 0.52], [0.38, -0.37, 0.46]];

  const plant = (name: string, [x, z, scale]: [number, number, number]) => {
    const child = b.fresh();
    TREES[name]?.(child);
    b.graft(child, { at: [x, 0.03, z], scale: scale * (name === 'cedar' ? 1.25 : 1.1) });
  };

  names.forEach(original => {
    const name = SAME[original] ?? original;
    const feature = FEATURES[name];
    if (feature) {
      feature.draw(b, look.paint, look.roof);
      raise = Math.max(raise, feature.raise ?? 0);
      hasFront = hasFront || Boolean(feature.front);
      return;
    }
    const animal = ANIMALS[name];
    if (animal) {
      const place = animals.shift();
      if (!place) return;
      const child = b.fresh();
      animal(child);
      // 狐だけは対で置く
      b.graft(child, { at: [place[0], 0.04, place[1]], turn: place[2], scale: 0.3 });
      if (name === 'fox' && !names.includes('senbon') && !names.includes('stilts')) {
        const pair = b.fresh();
        animal(pair);
        const other = animals.shift();
        if (other) b.graft(pair, { at: [other[0], 0.04, other[1]], turn: other[2], scale: 0.3 });
      }
      return;
    }
    const tree = TREES[name];
    if (!tree) return;
    const isLow = name === 'azalea' || name === 'wisteria';
    const places = isLow ? [[-0.34, 0.3, 0.32] as [number, number, number]] : [trees.shift(), ...(original === 'forest' || original === 'avenue' ? [trees.shift()] : [])];
    places.forEach(place => {
      if (place) plant(name, place);
    });
  });

  if (isBare) return { raise, hasFront };

  // 空いた所には、鎮守の森の木と石灯籠を置く
  const has = (list: string[]) => names.some(name => list.includes(name));
  if (!has(['fuji', 'miwa', 'mountain', 'snowmountain', 'cave', 'sea', 'torii-rock', 'cliff', 'meoto', 'stilts', 'pagoda', 'pagoda2', 'pagoda13', 'fall', 'castle', 'corridor', 'onbashira'])) {
    const kinds = ['cedar', 'camphor', 'pine', 'cedar'];
    trees.forEach((place, i) => plant(kinds[(seed + i) % kinds.length] as string, place));
  }
  if (!has(['sea', 'lake', 'pond', 'cliff', 'meoto', 'fence', 'redlanterns', 'lanterns', 'steps', 'wisteria', 'azalea', 'camellia', 'hagi', 'boat', 'yamakasa', 'gourd', 'rock', 'torii-rock', 'barrels', 'sobashi', 'bridge', 'senbon', 'cones', 'stilts', 'wings', 'bigrope', 'ronin'])) {
    (animals.length === 2 && seed % 2 ? [-1, 1] : [-1]).forEach(side => stoneLantern(b, side * 0.26, 0.26));
    shrub(b, -0.4, 0.38, seed);
    if (seed % 3) shrub(b, -0.42, 0.16, seed + 1);
  }
  return { raise, hasFront };
};

/** 使える景色の名前か。データの検査に使う */
export const isKnownFeature = (name: string): boolean =>
  name in SAME || name in FEATURES || name in ANIMALS || name in TREES;

export const isKnownTorii = (kind: string): boolean => kind in TORII;
