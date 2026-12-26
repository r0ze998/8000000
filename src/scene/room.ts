// 社の中。手前と右手の壁を開いた、箱庭の部屋。1マス 1、床の高さは 0、正面の奥が御扉（z の負の向き）

import * as THREE from 'three';
import { RoomItemId, RoomPlace, Season } from '../types';
import { drawOffering } from './matsuri';
import { ModelBuilder } from './modelBuilder';
import { createRandom } from './noise';

type Vec3 = [number, number, number];

const TAU = Math.PI * 2;
const C = {
  hinoki: '#e2bd88',
  hinokiLight: '#f0d3a4',
  hinokiDark: '#b98a58',
  timber: '#7a5236',
  ink: '#33292a',
  vermilion: '#d63f26',
  vermilionDark: '#a92c1b',
  gold: '#efbd4a',
  goldLight: '#ffdf8c',
  goldDark: '#c08a2c',
  white: '#fffaf0',
  paper: '#fff3d6',
  flame: '#ffd27a',
  straw: '#e3c98a',
  strawDark: '#c4a261',
};
const LEAF: [string, string, string] = ['#24583a', '#3d8049', '#74b05c'];
/** 五行の色 */
const FIVE = ['#3f8f6a', '#e7b93c', '#cf3a2a', '#fbf6ea', '#6a4a93'];

const ROOM = { half: 2.15, back: -1.75, front: 1.55, height: 2.25 } as const;

/** 品を置く場所。対になるものは2か所 */
export const ROOM_SPOTS: Record<RoomPlace, Array<{ at: Vec3; turn: number }>> = {
  offering: [{ at: [0, 0, -0.22], turn: 0 }],
  light: [{ at: [-1.05, 0, -0.38], turn: 0 }, { at: [1.05, 0, -0.38], turn: 0 }],
  flower: [{ at: [-0.68, 0, -0.4], turn: 0 }, { at: [0.68, 0, -0.4], turn: 0 }],
  seat: [{ at: [0, 0, 0.78], turn: 0 }],
  veil: [{ at: [0, 0, -1.02], turn: 0 }],
  left: [{ at: [-1.52, 0, 0.5], turn: 0.8 }],
  right: [{ at: [1.52, 0, 0.52], turn: -0.72 }],
  wall: [{ at: [0, 0, 0], turn: 0 }]
};

// =============================================================================
// 部屋
// =============================================================================

/** 部屋の造り。isGrand は、境内が大きく育ったあとの、朱と金の造り */
export const buildRoom = (isGrand: boolean, isResting = false, isRenewed = false): ModelBuilder => {
  const b = new ModelBuilder(false);
  const random = createRandom(14);
  const { half, back, front, height } = ROOM;
  const post = isGrand ? C.vermilion : C.hinokiDark;
  const beam = isGrand ? C.vermilionDark : '#a97a4a';
  const depth = front - back;
  const middle = (front + back) / 2;

  // 床下と、縁
  b.box(half * 2 + 0.36, 0.16, depth + 0.3, C.timber, { at: [0, -0.16, middle + 0.02], ground: true });
  b.box(half * 2 + 0.24, 0.14, depth + 0.18, '#8a6040', { at: [0, -0.31, middle], ground: true });
  b.box(half * 2 + 0.44, 0.06, depth + 0.36, C.hinokiDark, { at: [0, -0.06, middle + 0.02], ground: true });
  // 床板。1枚ずつ色と長さを変える
  const planks = 19;
  for (let i = 0; i < planks; i += 1) {
    const w = (half * 2 + 0.3) / planks;
    const cut = 0.25 + random() * 0.5;
    [[0, cut], [cut, 1]].forEach(([from, to]) => {
      const tone = ['#d9ae76', '#d2a56c', '#dfb780', '#cfa069'][Math.floor(random() * 4)] as string;
      const length = ((to as number) - (from as number)) * (depth + 0.24);
      b.box(w - 0.012, 0.03, length - 0.012, tone, { at: [-half - 0.15 + w * (i + 0.5), -0.015, back - 0.06 + (from as number) * (depth + 0.24) + length / 2], ground: true });
    });
  }
  // 奥の壁と左の壁。板を横に張る
  const boards = 9;
  for (let i = 0; i < boards; i += 1) {
    const h = height / boards;
    const y = h * (i + 0.5);
    const tone = ['#f0d6a8', '#ecd0a0', '#f3dbb0'][i % 3] as string;
    b.box(half * 2, h - 0.008, 0.06, tone, { at: [0, y, back - 0.05], ground: true });
    if (y < 0.72 || y > 1.72) b.box(0.06, h - 0.008, depth, tone, { at: [-half - 0.05, y, middle], ground: true });
    else [[back, back + 0.72], [front - 0.62, front]].forEach(([from, to]) => b.box(0.06, h - 0.008, (to as number) - (from as number), tone, { at: [-half - 0.05, y, ((from as number) + (to as number)) / 2], ground: true }));
  }
  // 左の蔀戸。格子の向こうの明るさは、時刻で変わるので roomLight で入れる
  const [w0, w1] = [back + 0.72, front - 0.62];
  for (let i = 0; i <= 10; i += 1) b.box(0.03, 1.02, 0.018, C.timber, { at: [-half - 0.045, 1.24, w0 + ((w1 - w0) * i) / 10] });
  for (let i = 0; i <= 5; i += 1) b.box(0.03, 0.018, w1 - w0, C.timber, { at: [-half - 0.043, 0.75 + (0.98 * i) / 5, (w0 + w1) / 2] });
  [0.72, 1.76].forEach(y => b.box(0.09, 0.05, w1 - w0 + 0.1, post, { at: [-half - 0.03, y, (w0 + w1) / 2] }));
  // 柱と長押
  const pillar = (x: number, z: number, h: number) => {
    b.cylinder(0.075, 0.08, h, post, { at: [x, h / 2, z] }, 16);
    b.cylinder(0.1, 0.105, 0.05, C.ink, { at: [x, 0.025, z] }, 16);
    [0.14, h - 0.12].forEach(y => b.cylinder(0.084, 0.084, 0.045, C.gold, { at: [x, y, z] }, 16));
  };
  [[-half, back], [-1.32, back], [1.32, back], [half, back], [-half, front - 0.05]].forEach(([x, z]) => pillar(x as number, z as number, height + 0.1));
  b.box(half * 2 + 0.3, 0.13, 0.12, beam, { at: [0, height, back + 0.02] });
  b.box(0.12, 0.13, depth + 0.2, beam, { at: [-half, height, middle] });
  b.box(half * 2, 0.06, 0.1, beam, { at: [0, 1.78, back + 0.01] });
  // 梁の上の、短い垂木。屋根は見せないが、社の中だと分かる
  for (let i = 0; i <= 14; i += 1) {
    b.box(0.055, 0.07, 0.42, C.hinokiLight, { at: [-half + (half * 2 * i) / 14, height + 0.11, back + 0.14], turn: [-0.18, 0, 0] });
    b.box(0.03, 0.045, 0.012, C.gold, { at: [-half + (half * 2 * i) / 14, height + 0.075, back + 0.35] });
  }
  // 右の、低い高欄。向こう側から光が入る
  for (let i = 0; i <= 6; i += 1) {
    const z = back + 0.5 + ((depth - 0.55) * i) / 6;
    b.box(0.05, 0.34, 0.05, post, { at: [half + 0.02, 0.17, z] });
    b.ball(0.036, C.gold, { at: [half + 0.02, 0.37, z], size: [1, 1.3, 1] }, 10);
  }
  [0.14, 0.29].forEach(y => b.box(0.034, 0.034, depth - 0.5, post, { at: [half + 0.02, y, middle + 0.24] }));

  sanctuary(b, isGrand);
  // 今日新しくした、毎月一日のお供え。階の下に据える
  if (isRenewed) {
    const tray = b.fresh();
    drawOffering(tray);
    b.graft(tray, { at: [0, 0.345, -0.99], scale: 0.72 });
  }
  // 忌中のあいだは、御扉の合わせ目に白い半紙を貼って、祭りを休む
  if (isResting) b.box(0.4, 0.56, 0.008, '#fffdf8', { at: [0, 1.1, -1.35] });
  return b;
};

/** 一段高い内陣。御扉はいつも閉じている */
const sanctuary = (b: ModelBuilder, isGrand: boolean) => {
  const post = isGrand ? C.vermilion : C.hinokiDark;
  const door = isGrand ? '#2f2829' : '#c99a62';
  const top = 0.46;
  const z = -1.42;
  b.box(2.36, top - 0.04, 0.62, C.hinokiLight, { at: [0, top / 2 - 0.02, z] });
  b.box(2.5, 0.05, 0.72, C.hinoki, { at: [0, top - 0.02, z + 0.02] });
  b.box(2.4, 0.035, 0.66, C.gold, { at: [0, top - 0.065, z + 0.02] });
  for (let i = 0; i < 6; i += 1) {
    if (i === 2 || i === 3) continue;
    // 格狭間
    b.box(0.3, 0.2, 0.012, C.timber, { at: [-1.0 + i * 0.4, 0.2, z + 0.316] });
    b.ball(0.1, C.goldLight, { at: [-1.0 + i * 0.4, 0.19, z + 0.322], size: [1.25, 0.72, 0.06] }, 14);
  }
  // 階
  [0, 1, 2].forEach(i => {
    const h = top - (i + 1) * 0.115;
    b.box(0.86, 0.04, 0.17, C.hinoki, { at: [0, h - 0.01, -0.99 + i * 0.155] });
    b.box(0.82, h - 0.02, 0.13, C.hinokiLight, { at: [0, h / 2 - 0.01, -1.0 + i * 0.155] });
  });
  [-1, 1].forEach(s => {
    b.limb([s * 0.47, 0.32, -0.62], [s * 0.47, 0.7, -1.05], 0.022, 0.022, post);
    [[0.16, -0.62], [0.34, -0.84]].forEach(([y, at]) => b.box(0.04, 0.34, 0.04, post, { at: [s * 0.47, (y as number) + 0.02, at as number] }));
    b.ball(0.04, C.gold, { at: [s * 0.47, 0.39, -0.62], size: [1, 1.4, 1] }, 12);
    // 台の上の高欄
    [0.12, 0.24].forEach(y => b.box(0.66, 0.026, 0.026, post, { at: [s * 0.84, top + y, -1.09] }));
    [0.5, 0.84, 1.17].forEach(x => {
      b.box(0.038, 0.28, 0.038, post, { at: [s * x, top + 0.14, -1.09] });
      b.ball(0.028, C.gold, { at: [s * x, top + 0.3, -1.09], size: [1, 1.3, 1] }, 10);
    });
  });
  // 内陣の柱と、正面の壁
  [-1.12, -0.6, 0.6, 1.12].forEach(x => {
    b.cylinder(0.05, 0.052, 1.32, post, { at: [x, top + 0.66, z + 0.02] }, 14);
    b.cylinder(0.057, 0.057, 0.035, C.gold, { at: [x, top + 1.2, z + 0.02] }, 14);
  });
  [-1, 1].forEach(s => {
    b.box(0.46, 1.24, 0.03, C.white, { at: [s * 0.86, top + 0.62, z - 0.02] });
    // 連子窓
    for (let i = 0; i < 6; i += 1) b.box(0.022, 0.5, 0.022, isGrand ? '#3d7f63' : C.timber, { at: [s * 0.86 - 0.15 + i * 0.06, top + 0.74, z + 0.004] });
    [0.48, 1.0].forEach(y => b.box(0.42, 0.03, 0.026, post, { at: [s * 0.86, top + y, z + 0.004] }));
  });
  b.box(2.42, 0.09, 0.12, post, { at: [0, top + 1.3, z + 0.03] });
  b.box(2.42, 0.03, 0.13, C.gold, { at: [0, top + 1.245, z + 0.03] });
  // 御扉
  [-1, 1].forEach(s => {
    b.box(0.53, 1.18, 0.045, door, { at: [s * 0.272, top + 0.6, z] });
    [0.1, 0.62, 1.12].forEach(y => b.box(0.53, 0.05, 0.055, isGrand ? '#463a38' : C.hinokiDark, { at: [s * 0.272, top + y, z + 0.004] }));
    [0.36, 0.88].forEach(y => b.box(0.36, 0.34, 0.01, isGrand ? '#3a2f30' : '#d8ab72', { at: [s * 0.272, top + y, z + 0.026] }));
    // 金具
    [0.1, 1.12].forEach(y => [0.05, 0.5].forEach(x => b.box(0.075, 0.062, 0.062, C.gold, { at: [s * x, top + y, z + 0.004] })));
    [0.36, 0.88].forEach(y => {
      b.cylinder(0.05, 0.05, 0.012, C.gold, { at: [s * 0.272, top + y, z + 0.034], turn: [Math.PI / 2, 0, 0] }, 20);
      for (let i = 0; i < 8; i += 1) b.ball(0.015, C.goldLight, { at: [s * 0.272 + Math.cos((i / 8) * TAU) * 0.055, top + y + Math.sin((i / 8) * TAU) * 0.055, z + 0.036], size: [1, 1, 0.5] }, 6);
    });
    b.add(new THREE.TorusGeometry(0.032, 0.008, 8, 18), C.goldLight, { at: [s * 0.055, top + 0.6, z + 0.045], smooth: true });
  });
  // 錠前
  b.box(0.15, 0.05, 0.03, C.gold, { at: [0, top + 0.685, z + 0.04] });
  b.box(0.024, 0.024, 0.09, C.goldDark, { at: [0, top + 0.685, z + 0.05] });
};

// =============================================================================
// 品
// =============================================================================

type Draw = (b: ModelBuilder, season: Season) => void;

/** 白木の案。上の面の高さは 0.34 */
const TABLE = 0.34;
const table = (b: ModelBuilder) => {
  b.box(0.98, 0.04, 0.36, C.hinokiLight, { at: [0, TABLE - 0.02, 0] });
  b.box(0.92, 0.03, 0.3, C.hinoki, { at: [0, TABLE - 0.052, 0] });
  [-1, 1].forEach(x => {
    [-1, 1].forEach(z => {
      for (let i = 0; i < 2; i += 1) b.box(0.028, TABLE - 0.09, 0.028, C.hinoki, { at: [x * (0.4 - i * 0.06), (TABLE - 0.09) / 2 + 0.03, z * 0.11] });
    });
    b.box(0.13, 0.03, 0.3, C.hinokiDark, { at: [x * 0.37, 0.015, 0] });
  });
};

/** 三方。折敷の上の高さを返す */
const sanbo = (b: ModelBuilder, x: number, z: number, s = 1): number => {
  const y = TABLE;
  b.box(0.17 * s, 0.1 * s, 0.17 * s, C.hinokiLight, { at: [x, y + 0.05 * s, z] });
  b.ball(0.03 * s, C.timber, { at: [x, y + 0.05 * s, z + 0.086 * s], size: [1, 1.15, 0.06] }, 12);
  b.box(0.25 * s, 0.014, 0.25 * s, C.hinoki, { at: [x, y + 0.107 * s, z] });
  [-1, 1].forEach(k => {
    b.box(0.25 * s, 0.035, 0.01, C.hinokiLight, { at: [x, y + 0.107 * s + 0.018, z + k * 0.122 * s] });
    b.box(0.01, 0.035, 0.25 * s, C.hinokiLight, { at: [x + k * 0.122 * s, y + 0.107 * s + 0.018, z] });
  });
  b.box(0.2 * s, 0.004, 0.2 * s, '#ffffff', { at: [x, y + 0.107 * s + 0.01, z], turn: [0, Math.PI / 4, 0] });
  return y + 0.107 * s + 0.012;
};

/** 御神酒を入れる白い徳利 */
const heishi = (b: ModelBuilder, x: number, y: number, z: number, s = 1) => {
  const profile = [[0, 0], [0.036, 0], [0.042, 0.02], [0.058, 0.09], [0.054, 0.125], [0.026, 0.165], [0.016, 0.19], [0.022, 0.205], [0, 0.205]].map(([r, h]) => new THREE.Vector2((r as number) * s, (h as number) * s));
  b.add(new THREE.LatheGeometry(profile, 20), '#ffffff', { at: [x, y, z], smooth: true });
  b.cylinder(0.012 * s, 0.016 * s, 0.04 * s, C.white, { at: [x, y + 0.22 * s, z] }, 10);
};

/** 火をともす所 */
const flame = (b: ModelBuilder, x: number, y: number, z: number) => {
  b.light(x, y, z);
};

const FRUITS: Record<Season, Array<[string, string]>> = {
  spring: [['#e9465a', '#5da35c'], ['#f2c14a', '#5da35c']],
  summer: [['#f39a86', '#6fae5c'], ['#8a4a9b', '#5da35c']],
  autumn: [['#ee7b2b', '#5c8a45'], ['#7d3f7f', '#5da35c']],
  winter: [['#f59b2e', '#4d9150'], ['#d5402f', '#4d9150']]
};
const FLOWERS: Record<Season, { petal: string; heart: string; big: boolean }> = {
  spring: { petal: '#fbc4d2', heart: '#e2788f', big: false },
  summer: { petal: '#7d8fe0', heart: '#f6e08a', big: true },
  autumn: { petal: '#f2b53a', heart: '#c9772a', big: true },
  winter: { petal: '#d5324a', heart: '#f8d45c', big: true }
};

const lantern = (b: ModelBuilder, x: number, y: number, z: number, s: number) => {
  b.cylinder(0.1 * s, 0.1 * s, 0.19 * s, '#ffe6ab', { at: [x, y, z], glow: true, smooth: false }, 6);
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * TAU + Math.PI / 6;
    b.box(0.014 * s, 0.21 * s, 0.014 * s, C.goldDark, { at: [x + Math.sin(a - Math.PI / 6) * 0.105 * s, y, z + Math.cos(a - Math.PI / 6) * 0.105 * s] });
    // 透かし彫り
    [-0.055, 0, 0.055].forEach(dy => b.add(new THREE.TorusGeometry(0.02 * s, 0.005 * s, 6, 12), C.goldDark, { at: [x + Math.sin(a) * 0.093 * s, y + dy * s, z + Math.cos(a) * 0.093 * s], turn: [0, a, 0], smooth: true }));
  }
  b.cylinder(0.12 * s, 0.115 * s, 0.022 * s, C.gold, { at: [x, y - 0.11 * s, z], smooth: false }, 6);
  b.cylinder(0.045 * s, 0.18 * s, 0.085 * s, C.goldDark, { at: [x, y + 0.145 * s, z], smooth: false }, 6);
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * TAU;
    b.ball(0.016 * s, C.goldLight, { at: [x + Math.sin(a) * 0.178 * s, y + 0.115 * s, z + Math.cos(a) * 0.178 * s] }, 8);
  }
  b.ball(0.03 * s, C.gold, { at: [x, y + 0.205 * s, z], size: [1, 1.3, 1] }, 12);
};

const ITEMS: Record<RoomItemId, Draw> = {
  rice: b => {
    table(b);
    [-0.31, 0, 0.31].forEach((x, i) => {
      const y = sanbo(b, x, 0, 0.9);
      if (i === 1) {
        // 山に盛った米
        b.cylinder(0.075, 0.05, 0.035, C.white, { at: [x, y + 0.018, 0] }, 18);
        b.add(new THREE.ConeGeometry(0.066, 0.085, 18), '#fffdf6', { at: [x, y + 0.078, 0], smooth: true });
        const random = createRandom(3);
        for (let k = 0; k < 46; k += 1) {
          const a = random() * TAU;
          const t = random();
          b.ball(0.0065, k % 3 ? '#ffffff' : '#f1ead8', { at: [x + Math.cos(a) * 0.064 * (1 - t), y + 0.038 + t * 0.082, Math.sin(a) * 0.064 * (1 - t)], size: [1.5, 0.8, 0.8], turn: [0, a, 0] }, 5);
        }
      } else if (i === 0) {
        [-0.05, 0.05].forEach(dx => heishi(b, x + dx, y, 0, 0.78));
      } else {
        b.cylinder(0.05, 0.036, 0.03, C.white, { at: [x - 0.045, y + 0.015, 0.02] }, 16);
        b.add(new THREE.ConeGeometry(0.042, 0.06, 16), '#ffffff', { at: [x - 0.045, y + 0.058, 0.02], smooth: true });
        // 水器
        b.cylinder(0.04, 0.034, 0.055, C.white, { at: [x + 0.05, y + 0.028, -0.02] }, 16);
        b.cylinder(0.042, 0.042, 0.01, C.white, { at: [x + 0.05, y + 0.06, -0.02] }, 16);
        b.ball(0.011, C.white, { at: [x + 0.05, y + 0.072, -0.02] }, 8);
      }
    });
  },
  mochi: b => {
    table(b);
    const y = sanbo(b, 0, 0, 1.3);
    b.box(0.3, 0.004, 0.13, '#ffffff', { at: [0, y + 0.004, 0.05] });
    b.box(0.3, 0.005, 0.02, C.vermilion, { at: [0, y + 0.005, 0.105] });
    // 裏白
    [-1, 1].forEach(s => {
      for (let i = 0; i < 9; i += 1) {
        const t = i / 8;
        [-1, 1].forEach(k => b.box(0.05 * (1 - t * 0.6), 0.004, 0.012, i % 2 ? '#4d9150' : '#6fae5c', { at: [s * (0.1 + t * 0.14), y + 0.014 - t * 0.02, k * 0.024 * (1 - t * 0.5)], turn: [0, k * s * 0.6, -s * 0.2] }));
      }
    });
    b.ball(0.13, '#fffdf7', { at: [0, y + 0.062, 0], size: [1, 0.5, 1] }, 26);
    b.ball(0.096, '#fffdf7', { at: [0, y + 0.155, 0], size: [1, 0.5, 1] }, 24);
    b.ball(0.05, '#f59331', { at: [0, y + 0.24, 0], size: [1, 0.9, 1] }, 18);
    b.leaves([0.02, y + 0.29, 0], [0.035, 0.02, 0.03], { count: 5, leaf: [0.028, 0.06], colors: LEAF, random: createRandom(5) });
    // 紙垂
    [-1, 1].forEach(s => [0, 1, 2].forEach(i => b.box(0.034, 0.034, 0.004, '#ffffff', { at: [s * (0.11 + (i % 2) * 0.02), y - 0.0 - i * 0.03, 0.166] })));
    [-0.36, 0.36].forEach(x => heishi(b, x, TABLE, 0.02, 0.95));
  },
  sake: b => {
    table(b);
    const y = sanbo(b, 0, 0.02, 1.05);
    [-0.055, 0.055].forEach(x => heishi(b, x, y, 0.02, 1.08));
    // 菰樽
    const barrel = (x: number, base: number, z: number, mark: string) => {
      b.cylinder(0.118, 0.108, 0.2, '#f6ecd2', { at: [x, base + 0.1, z] }, 24);
      b.cylinder(0.12, 0.12, 0.012, C.hinokiLight, { at: [x, base + 0.206, z] }, 24);
      [0.03, 0.17].forEach(h => b.add(new THREE.TorusGeometry(0.119, 0.008, 6, 28), C.strawDark, { at: [x, base + h, z], turn: [Math.PI / 2, 0, 0], smooth: true }));
      b.cylinder(0.121, 0.117, 0.09, mark, { at: [x, base + 0.1, z] }, 24);
      b.cylinder(0.06, 0.06, 0.01, C.white, { at: [x, base + 0.1, z + 0.119], turn: [Math.PI / 2, 0, 0] }, 20);
      b.box(0.014, 0.07, 0.012, C.ink, { at: [x, base + 0.1, z + 0.122] });
      b.box(0.06, 0.012, 0.012, C.ink, { at: [x, base + 0.112, z + 0.122] });
      [-1, 1].forEach(s => b.limb([x + s * 0.03, base + 0.1, z + 0.126], [x + s * 0.034, base + 0.066, z + 0.126], 0.006, 0.004, C.ink));
    };
    barrel(-0.33, TABLE, -0.02, C.vermilion);
    barrel(0.33, TABLE, -0.02, '#2f5f8f');
  },
  fruit: (b, season) => {
    table(b);
    const [first, second] = FRUITS[season] as [[string, string], [string, string]];
    const y = sanbo(b, 0, 0, 1.3);
    // 山盛りの実
    [[0, 0, 0.0], [-0.075, 0, 0.05], [0.075, 0, 0.05], [-0.075, 0, -0.055], [0.075, 0, -0.055], [0, 0, 0.09], [0, 0.075, 0.03], [-0.045, 0.075, -0.03], [0.045, 0.075, -0.03], [0, 0.14, 0]].forEach(([x, dy, z], i) => {
      b.ball(0.046, first[0], { at: [x as number, y + 0.045 + (dy as number), z as number], size: [1.05, season === 'autumn' ? 0.86 : 0.98, 1.05] }, 16);
      if (i > 3) [0, 1, 2, 3].forEach(k => b.box(0.028, 0.004, 0.012, first[1], { at: [(x as number) + Math.cos(k * 1.57) * 0.013, y + 0.088 + (dy as number), (z as number) + Math.sin(k * 1.57) * 0.013], turn: [0, -k * 1.57, 0] }));
    });
    // 房の実と、季節の野菜
    const left = sanbo(b, -0.35, 0, 0.85);
    const random = createRandom(9);
    for (let i = 0; i < 26; i += 1) {
      const t = i / 26;
      const a = random() * TAU;
      b.ball(0.021, second[0], { at: [-0.35 - 0.05 + t * 0.11 + Math.cos(a) * 0.03 * (1 - t * 0.5), left + 0.03 + random() * 0.05 * (1 - t), Math.sin(a) * 0.045 * (1 - t * 0.6)] }, 10);
    }
    b.limb([-0.4, left + 0.07, 0], [-0.43, left + 0.11, 0], 0.006, 0.005, C.timber);
    const right = sanbo(b, 0.35, 0, 0.85);
    [-0.045, 0, 0.045].forEach((dx, i) => {
      // 大根と人参
      const color = i === 1 ? '#f08a3c' : '#fffdf4';
      b.limb([0.35 + dx, right + 0.03, -0.045], [0.35 + dx * 1.1, right + 0.03, 0.085], 0.027 - (i === 1 ? 0.006 : 0), 0.005, color);
      b.leaves([0.35 + dx, right + 0.05, -0.07], [0.018, 0.03, 0.022], { count: 9, leaf: [0.014, 0.05], colors: ['#3d8049', '#5da35c', '#8cc26a'], random });
    });
  },
  fish: b => {
    table(b);
    b.box(0.56, 0.02, 0.27, C.hinokiLight, { at: [0, TABLE + 0.06, 0] });
    [-0.2, 0.2].forEach(x => b.box(0.03, 0.05, 0.24, C.hinoki, { at: [x, TABLE + 0.025, 0] }));
    const y = TABLE + 0.075;
    b.leaves([0, y + 0.01, 0], [0.24, 0.012, 0.11], { count: 34, leaf: [0.05, 0.09], colors: LEAF, random: createRandom(4), core: 0 });
    // 尾と頭を上げて反らせた鯛
    const at = (t: number): Vec3 => [-0.2 + t * 0.37, y + 0.085 + (t - 0.45) ** 2 * 0.42, 0.01];
    const girth = [0.05, 0.078, 0.092, 0.094, 0.085, 0.068, 0.048, 0.03];
    girth.forEach((r, i) => {
      const [x, h, z] = at(i / 7);
      b.ball(r, i % 2 ? '#e8604f' : '#ec6b58', { at: [x, h, z], size: [0.78, 1, 0.5] }, 18);
      b.ball(r * 0.86, '#fbd9cc', { at: [x, h - r * 0.26, z], size: [0.76, 0.84, 0.5] }, 14);
    });
    const [tx, ty, tz] = at(1.02);
    [-1, 1].forEach(s => b.add(new THREE.ConeGeometry(0.045, 0.13, 4), '#d84a3a', { at: [tx + 0.045, ty + 0.03 + s * 0.045, tz], size: [1, 1, 0.22], turn: [0, 0, -0.95 + s * 0.52] }));
    for (let i = 0; i < 8; i += 1) {
      const [x, h, z] = at(0.2 + i * 0.075);
      b.box(0.03, 0.05 - i * 0.003, 0.008, '#d84a3a', { at: [x, h + (girth[Math.min(7, i + 1)] as number) * 0.95 + 0.012, z], turn: [0, 0, -0.35] });
    }
    b.add(new THREE.ConeGeometry(0.026, 0.09, 4), '#d84a3a', { at: [-0.06, y + 0.075, 0.056], size: [1, 1, 0.3], turn: [0.3, 0, -2.0] });
    const [hx, hy, hz] = at(0.06);
    b.ball(0.014, '#ffffff', { at: [hx - 0.002, hy + 0.016, hz + 0.034] }, 10);
    b.ball(0.0085, C.ink, { at: [hx - 0.004, hy + 0.017, hz + 0.044] }, 8);
    b.box(0.03, 0.005, 0.01, C.vermilionDark, { at: [hx - 0.03, hy - 0.02, hz + 0.022], turn: [0, 0, 0.3] });
    [-0.38, 0.38].forEach(x => heishi(b, x, TABLE, 0, 0.95));
  },

  dish: b => {
    b.cylinder(0.1, 0.12, 0.035, C.timber, { at: [0, 0.018, 0] }, 20);
    b.cylinder(0.022, 0.026, 0.5, C.timber, { at: [0, 0.28, 0] }, 12);
    b.cylinder(0.075, 0.04, 0.03, C.timber, { at: [0, 0.535, 0] }, 18);
    b.cylinder(0.078, 0.05, 0.025, '#e9dcc3', { at: [0, 0.562, 0] }, 20);
    b.cylinder(0.066, 0.066, 0.006, '#d9a441', { at: [0, 0.573, 0] }, 20);
    b.limb([0, 0.575, 0.02], [0, 0.592, 0.062], 0.006, 0.006, C.white);
    flame(b, 0, 0.592, 0.064);
  },
  candle: b => {
    b.cylinder(0.05, 0.13, 0.05, C.ink, { at: [0, 0.025, 0] }, 24);
    b.cylinder(0.133, 0.135, 0.014, C.gold, { at: [0, 0.007, 0] }, 24);
    const profile = [[0.018, 0], [0.024, 0.08], [0.045, 0.14], [0.024, 0.2], [0.018, 0.3], [0.034, 0.36], [0.018, 0.4], [0.02, 0.46], [0.085, 0.5], [0.09, 0.515], [0, 0.515]].map(([r, h]) => new THREE.Vector2(r, h));
    b.add(new THREE.LatheGeometry(profile, 20), C.ink, { at: [0, 0.045, 0], smooth: true });
    [0.185, 0.405].forEach((y, i) => b.add(new THREE.TorusGeometry(i ? 0.033 : 0.044, 0.006, 8, 22), C.gold, { at: [0, y, 0], turn: [Math.PI / 2, 0, 0], smooth: true }));
    // 上の広い和ろうそく
    b.cylinder(0.036, 0.025, 0.17, '#d8402c', { at: [0, 0.645, 0] }, 18);
    b.cylinder(0.034, 0.036, 0.008, '#f0695a', { at: [0, 0.734, 0] }, 18);
    b.cylinder(0.005, 0.005, 0.03, C.ink, { at: [0, 0.75, 0] }, 6);
    flame(b, 0, 0.762, 0);
  },
  bonbori: b => {
    b.cylinder(0.1, 0.15, 0.045, C.ink, { at: [0, 0.023, 0], smooth: false }, 6);
    b.cylinder(0.152, 0.152, 0.012, C.gold, { at: [0, 0.006, 0], smooth: false }, 6);
    b.cylinder(0.02, 0.024, 0.5, C.ink, { at: [0, 0.29, 0] }, 12);
    b.cylinder(0.1, 0.04, 0.05, C.ink, { at: [0, 0.555, 0], smooth: false }, 6);
    b.cylinder(0.15, 0.1, 0.25, '#fff0cc', { at: [0, 0.705, 0], glow: true, smooth: false }, 6);
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * TAU;
      b.limb([Math.sin(a) * 0.101, 0.58, Math.cos(a) * 0.101], [Math.sin(a) * 0.152, 0.835, Math.cos(a) * 0.152], 0.008, 0.008, C.ink);
      const n = a + Math.PI / 6;
      // 紙に描いた梅
      if (i % 2 === 0) for (let k = 0; k < 5; k += 1) b.ball(0.0125, '#e2788f', { at: [Math.sin(n) * 0.114 + Math.cos(n) * Math.cos((k / 5) * TAU) * 0.017, 0.72 + Math.sin((k / 5) * TAU) * 0.017, Math.cos(n) * 0.114 - Math.sin(n) * Math.cos((k / 5) * TAU) * 0.017], size: [1, 1, 1] }, 6);
    }
    b.cylinder(0.158, 0.155, 0.016, C.ink, { at: [0, 0.838, 0], smooth: false }, 6);
    b.light(0, 0.7, 0.05);
  },
  hanging: b => {
    // 金の柱から腕を伸ばして釣る
    b.cylinder(0.09, 0.13, 0.05, C.ink, { at: [0, 0.025, 0] }, 20);
    b.cylinder(0.018, 0.022, 1.24, C.ink, { at: [0, 0.64, -0.02] }, 12);
    [0.12, 0.6, 1.1].forEach(y => b.cylinder(0.026, 0.026, 0.03, C.gold, { at: [0, y, -0.02] }, 12));
    b.add(new THREE.TorusGeometry(0.1, 0.014, 8, 20, Math.PI), C.ink, { at: [0, 1.25, 0.08], turn: [0, -Math.PI / 2, 0], smooth: true });
    b.ball(0.024, C.gold, { at: [0, 1.25, 0.18] }, 10);
    for (let i = 0; i < 4; i += 1) b.add(new THREE.TorusGeometry(0.014, 0.004, 6, 10), C.gold, { at: [0, 1.215 - i * 0.022, 0.18], turn: [0, (i % 2) * 1.57, 0], smooth: true });
    lantern(b, 0, 0.92, 0.18, 1);
    b.light(0, 0.92, 0.24);
  },

  sakaki: b => {
    b.box(0.17, 0.12, 0.17, C.hinokiLight, { at: [0, 0.06, 0] });
    b.box(0.2, 0.02, 0.2, C.hinoki, { at: [0, 0.13, 0] });
    const profile = [[0, 0], [0.04, 0], [0.056, 0.05], [0.05, 0.1], [0.026, 0.15], [0.036, 0.185], [0, 0.185]].map(([r, h]) => new THREE.Vector2(r, h));
    b.add(new THREE.LatheGeometry(profile, 20), '#ffffff', { at: [0, 0.14, 0], smooth: true });
    const random = createRandom(7);
    [[0, 0.52, 0, 0.12, 0.2], [-0.05, 0.42, 0.03, 0.08, 0.11], [0.055, 0.44, 0.02, 0.08, 0.12]].forEach(([x, y, z, r, h]) => {
      b.limb([0, 0.31, 0], [x as number, y as number, z as number], 0.008, 0.005, C.timber);
      b.leaves([x as number, y as number, z as number], [r as number, h as number, (r as number) * 0.72], { count: 44, leaf: [0.05, 0.1], colors: LEAF, random, core: 0.5 });
    });
    // 木綿と紙垂
    [0, 1, 2, 3].forEach(i => b.box(0.042, 0.05, 0.005, '#ffffff', { at: [0.02 + (i % 2) * 0.024, 0.44 - i * 0.042, 0.105] }));
  },
  vase: (b, season) => {
    b.cylinder(0.1, 0.11, 0.05, C.timber, { at: [0, 0.025, 0] }, 20);
    const profile = [[0, 0], [0.05, 0], [0.085, 0.08], [0.09, 0.13], [0.06, 0.2], [0.036, 0.24], [0.052, 0.27], [0, 0.265]].map(([r, h]) => new THREE.Vector2(r, h));
    b.add(new THREE.LatheGeometry(profile, 24), '#6fa39a', { at: [0, 0.05, 0], smooth: true });
    b.add(new THREE.TorusGeometry(0.0885, 0.005, 6, 26), '#dfeee6', { at: [0, 0.18, 0], turn: [Math.PI / 2, 0, 0], smooth: true });
    const { petal, heart, big } = FLOWERS[season];
    const random = createRandom(11);
    const stems = big ? [[-0.13, 0.55, 0.04], [0.12, 0.6, 0.03], [0, 0.72, 0], [0.03, 0.47, 0.1], [-0.06, 0.64, -0.05]] : [[-0.2, 0.68, 0.02], [0.17, 0.78, 0], [0.02, 0.9, -0.02], [-0.07, 0.56, 0.08]];
    stems.forEach(([x, y, z]) => {
      const tip: Vec3 = [x as number, y as number, z as number];
      b.limb([0, 0.3, 0], tip, big ? 0.008 : 0.011, 0.005, big ? '#4d8a48' : C.timber);
      const count = big ? 1 : 7;
      for (let i = 0; i < count; i += 1) {
        const t = big ? 1 : 0.4 + (i / 6) * 0.62;
        const at: Vec3 = [tip[0] * t + (big ? 0 : (random() - 0.5) * 0.09), 0.3 + (tip[1] - 0.3) * t + (big ? 0 : (random() - 0.5) * 0.05), tip[2] * t + (big ? 0.012 : (random() - 0.2) * 0.07)];
        const r = big ? 0.044 : 0.02;
        for (let k = 0; k < 5; k += 1) {
          const a = (k / 5) * TAU + i;
          b.ball(r * 0.72, petal, { at: [at[0] + Math.cos(a) * r, at[1] + Math.sin(a) * r, at[2]], size: [1, 1, 0.5] }, 8);
          if (season === 'autumn') b.ball(r * 0.6, '#f7cf6a', { at: [at[0] + Math.cos(a + 0.6) * r * 1.25, at[1] + Math.sin(a + 0.6) * r * 1.25, at[2] - 0.006], size: [1, 1, 0.5] }, 8);
        }
        b.ball(r * 0.5, heart, { at: [at[0], at[1], at[2] + r * 0.36], size: [1, 1, 0.7] }, 8);
      }
      if (big) b.leaves([(x as number) * 0.6, (y as number) * 0.72, (z as number) * 0.6], [0.05, 0.07, 0.04], { count: 9, leaf: [0.04, 0.09], colors: LEAF, random, core: 0 });
    });
  },
  masakaki: b => {
    b.box(0.26, 0.05, 0.26, C.ink, { at: [0, 0.025, 0] });
    b.box(0.18, 0.05, 0.18, C.ink, { at: [0, 0.075, 0] });
    b.box(0.19, 0.012, 0.19, C.gold, { at: [0, 0.104, 0] });
    b.cylinder(0.02, 0.022, 1.0, C.ink, { at: [0, 0.6, 0] }, 12);
    b.box(0.32, 0.024, 0.024, C.ink, { at: [0, 0.98, 0.012] });
    [-1, 1].forEach(s => b.box(0.03, 0.032, 0.032, C.gold, { at: [s * 0.16, 0.98, 0.012] }));
    // 五色の布。下へ行くほど、ゆるく波打つ
    FIVE.forEach((color, i) => {
      const x = -0.112 + i * 0.056;
      b.sheet((u, v) => [x + (u - 0.5) * 0.052, 0.965 - v * 0.7, 0.03 + Math.sin(v * 5 + i) * 0.014 * v + Math.sin(u * 3) * 0.004], 2, 12, [color, color]);
      b.sheet((u, v) => [x + (0.5 - u) * 0.052, 0.965 - v * 0.7, 0.028 + Math.sin(v * 5 + i) * 0.014 * v], 2, 12, [color, color]);
    });
    b.leaves([0, 1.16, 0], [0.13, 0.17, 0.1], { count: 80, leaf: [0.05, 0.1], colors: LEAF, random: createRandom(7) });
    // 鏡と勾玉
    b.add(new THREE.TorusGeometry(0.052, 0.008, 8, 24), C.gold, { at: [0, 1.1, 0.12], smooth: true });
    b.cylinder(0.05, 0.05, 0.01, '#dfe6e0', { at: [0, 1.1, 0.12], turn: [Math.PI / 2, 0, 0], glow: true }, 24);
    for (let i = 0; i < 9; i += 1) {
      const t = i / 8 - 0.5;
      b.ball(0.013, i === 4 ? '#3f8f6a' : '#8fc7a4', { at: [t * 0.18, 1.0 + t * t * 0.18, 0.11] }, 8);
    }
  },

  round: b => {
    for (let i = 0; i < 7; i += 1) b.add(new THREE.TorusGeometry(0.03 + i * 0.05, 0.027, 8, 34), i % 2 ? C.straw : '#d9bb78', { at: [0, 0.024, 0], turn: [Math.PI / 2, 0, 0], smooth: true, ground: true });
    // 編み目
    for (let i = 0; i < 28; i += 1) {
      const a = (i / 28) * TAU;
      b.box(0.014, 0.006, 0.05, C.strawDark, { at: [Math.cos(a) * 0.33, 0.05, Math.sin(a) * 0.33], turn: [0, -a + 0.5, 0], ground: true });
    }
  },
  tatami: b => {
    b.box(1.04, 0.1, 0.8, '#d8cf94', { at: [0, 0.05, 0], ground: true });
    for (let i = 0; i < 26; i += 1) b.box(0.004, 0.003, 0.8, '#b9b472', { at: [-0.4 + i * 0.032, 0.101, 0], ground: true });
    // 繧繝縁。色を段々に並べる
    [-1, 1].forEach(s => {
      ['#8a2f3a', '#d5605a', '#f3b9a4', '#fff3dc', '#a7c98f', '#4d8a63'].forEach((color, i) => {
        b.box(0.018, 0.106, 0.806, color, { at: [s * (0.418 + i * 0.018), 0.05, 0], ground: true });
      });
      for (let i = 0; i < 9; i += 1) b.ball(0.022, C.gold, { at: [s * 0.463, 0.103, -0.35 + i * 0.0875], size: [1, 0.12, 1], ground: true }, 10);
    });
    // 上の褥
    b.box(0.56, 0.035, 0.54, '#7a5aa0', { at: [0, 0.118, 0], ground: true });
    b.box(0.46, 0.04, 0.44, '#f6ecd2', { at: [0, 0.12, 0], ground: true });
  },
  felt: b => {
    b.box(1.5, 0.014, 0.98, C.vermilion, { at: [0, 0.007, 0], ground: true });
    [-1, 1].forEach(s => {
      b.box(1.5, 0.016, 0.03, '#f2a08c', { at: [0, 0.008, s * 0.44], ground: true });
      for (let i = 0; i < 26; i += 1) b.box(0.03, 0.008, 0.012, '#ffd9c4', { at: [s * 0.763, 0.005, -0.47 + i * 0.0376], ground: true });
    });
    // 座布団と、茶碗と団子
    b.box(0.5, 0.07, 0.5, '#f3e3c0', { at: [0, 0.045, 0], ground: true });
    b.ball(0.23, '#f8ebcc', { at: [0, 0.07, 0], size: [1.02, 0.2, 1.02], ground: true }, 20);
    b.ball(0.016, C.vermilion, { at: [0, 0.114, 0], ground: true }, 8);
    b.cylinder(0.13, 0.13, 0.014, C.ink, { at: [0.52, 0.02, 0.1] }, 24);
    b.cylinder(0.042, 0.03, 0.05, '#5f7f63', { at: [0.48, 0.05, 0.14] }, 18);
    b.cylinder(0.036, 0.036, 0.004, '#93b85a', { at: [0.48, 0.073, 0.14] }, 18);
    ['#fbc4d2', '#ffffff', '#a9cf7a'].forEach((color, i) => b.ball(0.022, color, { at: [0.535 + i * 0.036, 0.047, 0.05], size: [1, 1, 1] }, 12));
    b.limb([0.5, 0.047, 0.05], [0.67, 0.047, 0.05], 0.004, 0.004, C.hinoki);
  },

  rope: b => {
    const [y, half] = [1.62, 1.1];
    for (let i = 0; i <= 74; i += 1) {
      const t = i / 74 - 0.5;
      const r = 0.028 + 0.04 * (1 - (t * 2) ** 2);
      b.ball(r, i % 2 ? '#e9d197' : '#d3b571', { at: [t * half * 2, y - 0.09 * (1 - (t * 2) ** 2), -0.17], size: [0.62, 1, 1], turn: [0, 0, 0.6] }, 9);
    }
    [-0.66, -0.22, 0.22, 0.66].forEach(x => {
      const top = y - 0.13 * (1 - (x / half) ** 2) - 0.03;
      [0, 1, 2, 3].forEach(i => b.box(0.075, 0.075, 0.006, '#ffffff', { at: [x + (i % 2 ? 0.032 : -0.012), top - 0.03 - i * 0.062, -0.12] }));
    });
    [-0.44, 0, 0.44].forEach(x => {
      const top = y - 0.13 * (1 - (x / half) ** 2);
      for (let k = 0; k < 7; k += 1) b.limb([x + (k - 3) * 0.006, top, -0.15], [x + (k - 3) * 0.017, top - 0.2, -0.13], 0.007, 0.004, k % 2 ? '#e9d197' : '#d3b571');
      b.add(new THREE.TorusGeometry(0.02, 0.006, 6, 14), C.vermilion, { at: [x, top - 0.06, -0.147], turn: [Math.PI / 2, 0, 0], smooth: true });
    });
  },
  blind: b => {
    // 巻き上げた御簾を3枚
    [-0.86, 0, 0.86].forEach((x, i) => {
      const w = i === 1 ? 1.08 : 0.46;
      const drop = i === 1 ? 0.34 : 0.62;
      const top = 1.72;
      for (let k = 0; k < drop / 0.016; k += 1) b.box(w, 0.012, 0.01, k % 2 ? '#c9b765' : '#b7a553', { at: [x, top - k * 0.016, -0.3] });
      const cuts = i === 1 ? [-0.5, -0.17, 0.17, 0.5] : [-0.5, 0.5];
      cuts.forEach(t => b.box(0.045, drop, 0.016, '#3f7f57', { at: [x + t * (w - 0.04), top - drop / 2 + 0.008, -0.296] }));
      b.box(w + 0.02, 0.06, 0.02, '#3f7f57', { at: [x, top + 0.01, -0.296] });
      for (let k = 0; k < Math.round(w / 0.09); k += 1) b.ball(0.015, C.gold, { at: [x - w / 2 + 0.05 + k * 0.09, top + 0.01, -0.284], size: [1, 1, 0.3] }, 8);
      // 巻いたところ
      b.cylinder(0.05, 0.05, w, '#c9b765', { at: [x, top - drop - 0.03, -0.28], turn: [0, 0, Math.PI / 2] }, 16);
      [-0.32, 0.32].forEach(t => {
        b.cylinder(0.055, 0.055, 0.03, C.gold, { at: [x + t * w, top - drop - 0.03, -0.28], turn: [0, 0, Math.PI / 2] }, 16);
        b.limb([x + t * w, top - drop - 0.07, -0.24], [x + t * w, top - drop - 0.2, -0.24], 0.012, 0.024, C.vermilion);
        b.ball(0.022, C.vermilionDark, { at: [x + t * w, top - drop - 0.07, -0.24] }, 10);
      });
    });
  },
  curtain: b => {
    const top = 1.74;
    // 上の帽額と、左右へ寄せて結んだ五色の布
    for (let i = 0; i < 20; i += 1) {
      const x = -1.13 + (i + 0.5) * 0.113;
      const color = FIVE[i % 5] as string;
      b.sheet((u, v) => [x + (0.5 - u) * 0.116, top - v * (0.2 + Math.sin(u * Math.PI) * 0.035), -0.25 + Math.sin(u * Math.PI) * 0.02], 4, 3, [color, color]);
    }
    [-1, 1].forEach(s => {
      for (let i = 0; i < 10; i += 1) {
        const color = FIVE[i % 5] as string;
        const knot = 0.86;
        const line = (u: number, v: number): Vec3 => {
          const y = top - 0.12 - v * 1.12;
          const from = 0.42 + (i + u) * 0.07;
          const waist = 1.0 + (i + u - 5) * 0.014;
          const near = Math.exp(-(((y - knot) * 3.2) ** 2));
          const open = y < knot ? 0.6 : 1;
          const x = THREE.MathUtils.lerp(THREE.MathUtils.lerp(waist, from, open * (1 - near * 0.2)), waist, near);
          return [s * x, y, -0.28 + Math.sin((i + u) * Math.PI) * 0.02 + 0.03 * (1 - near)];
        };
        b.sheet((u, v) => line(s > 0 ? 1 - u : u, v), 2, 18, [color, color]);
      }
      b.add(new THREE.TorusGeometry(0.075, 0.018, 8, 20), C.gold, { at: [s * 1.0, 0.86, -0.25], turn: [Math.PI / 2, 0, 0], size: [1, 1, 1], smooth: true });
      b.limb([s * 1.0, 0.85, -0.17], [s * 1.02, 0.64, -0.16], 0.01, 0.028, C.vermilion);
      b.ball(0.026, C.gold, { at: [s * 1.0, 0.84, -0.17] }, 10);
    });
  },

  screen: b => {
    [-1, 1].forEach(s => {
      b.box(0.09, 0.06, 0.3, C.ink, { at: [s * 0.34, 0.03, 0] });
      b.cylinder(0.016, 0.018, 1.12, C.ink, { at: [s * 0.34, 0.6, 0] }, 12);
      b.ball(0.024, C.gold, { at: [s * 0.34, 1.17, 0] }, 10);
    });
    b.box(0.94, 0.028, 0.028, C.ink, { at: [0, 1.12, 0] });
    [-1, 1].forEach(s => b.box(0.04, 0.036, 0.036, C.gold, { at: [s * 0.47, 1.12, 0] }));
    // 朽木形の布と、野筋の紐
    const tones: Array<[string, string]> = [['#f8ead9', '#f3dfc6'], ['#f3dfc6', '#f8ead9']];
    for (let i = 0; i < 4; i += 1) {
      const x = -0.32 + i * 0.213;
      [0, 1].forEach(back =>
        b.sheet((u, v) => {
          const t = back ? 1 - u : u;
          return [x + (t - 0.5) * 0.21, 1.1 - v * 1.02, Math.sin(t * Math.PI * 2 + i) * 0.022 * (0.4 + v) + (back ? -0.004 : 0.004) + v * v * 0.05];
        }, 6, 8, tones[i % 2] as [string, string])
      );
      b.sheet((u, v) => [x + (u - 0.5) * 0.03, 1.1 - v * 0.96, 0.034 + v * v * 0.05 + Math.sin(v * 6 + i) * 0.006], 1, 10, [C.vermilion, C.vermilion]);
      [[-0.06, 0.8], [0.06, 0.58], [-0.055, 0.34]].forEach(([dx, y], k) => {
        for (let p = 0; p < 5; p += 1) b.ball(0.014, k % 2 ? '#c98aa8' : '#8a6fae', { at: [x + (dx as number) + Math.cos((p / 5) * TAU) * 0.018, (y as number) + Math.sin((p / 5) * TAU) * 0.018, 0.036 + (1 - (y as number)) ** 2 * 0.045], size: [1, 1, 0.3] }, 6);
      });
    }
  },
  koto: b => {
    [-0.36, 0.36].forEach(z => b.box(0.26, 0.09, 0.05, C.ink, { at: [0, 0.045, z] }));
    // 反りのある胴
    for (let i = 0; i < 16; i += 1) {
      const t = i / 15 - 0.5;
      const y = 0.15 - t * t * 0.14;
      b.box(0.24 - Math.abs(t) * 0.03, 0.05, 0.078, i % 2 ? '#a8653a' : '#b06c40', { at: [0, y, t * 1.16], turn: [t * 0.26, 0, 0] });
    }
    [-0.55, 0.55].forEach(z => {
      b.box(0.23, 0.02, 0.04, C.ink, { at: [0, 0.142, z] });
      b.box(0.235, 0.026, 0.012, C.gold, { at: [0, 0.142, z * 1.05] });
    });
    for (let i = 0; i < 6; i += 1) {
      const x = -0.085 + i * 0.034;
      const z = -0.26 + i * 0.075;
      b.limb([x, 0.17, -0.52], [x, 0.225, z], 0.0028, 0.0028, '#fff6dc');
      b.limb([x, 0.225, z], [x, 0.17, 0.52], 0.0028, 0.0028, '#fff6dc');
      // 楓の枝の琴柱
      [-1, 1].forEach(s => b.limb([x + s * 0.013, 0.172, z], [x, 0.225, z], 0.005, 0.004, C.timber));
    }
    for (let i = 0; i < 6; i += 1) b.limb([-0.085 + i * 0.034, 0.15, 0.58], [-0.085 + i * 0.034, 0.05, 0.64], 0.007, 0.012, i % 2 ? '#6a4a93' : '#8a6fae');
  },
  gakudaiko: b => {
    [-1, 1].forEach(s => {
      b.box(0.1, 0.06, 0.4, C.ink, { at: [s * 0.3, 0.03, 0] });
      b.box(0.045, 0.5, 0.05, C.vermilion, { at: [s * 0.3, 0.3, 0] });
      b.ball(0.034, C.gold, { at: [s * 0.3, 0.57, 0], size: [1, 1.2, 1] }, 12);
    });
    [0.12, 0.2].forEach(y => b.box(0.62, 0.035, 0.035, C.vermilion, { at: [0, y, 0] }));
    const y = 0.76;
    b.add(new THREE.TorusGeometry(0.375, 0.03, 10, 44), C.vermilion, { at: [0, y, 0], smooth: true });
    b.add(new THREE.TorusGeometry(0.375, 0.012, 8, 44), C.gold, { at: [0, y, 0.026], smooth: true });
    b.cylinder(0.25, 0.25, 0.14, '#3f7f57', { at: [0, y, 0], turn: [Math.PI / 2, 0, 0] }, 34);
    for (let i = 0; i < 20; i += 1) b.box(0.012, 0.012, 0.15, C.gold, { at: [Math.cos((i / 20) * TAU) * 0.253, y + Math.sin((i / 20) * TAU) * 0.253, 0] });
    b.cylinder(0.246, 0.246, 0.156, '#f8ecd0', { at: [0, y, 0], turn: [Math.PI / 2, 0, 0] }, 34);
    // 皮に描いた唐花
    b.cylinder(0.17, 0.17, 0.162, '#d5605a', { at: [0, y, 0], turn: [Math.PI / 2, 0, 0] }, 30);
    b.cylinder(0.14, 0.14, 0.166, '#f3c96a', { at: [0, y, 0], turn: [Math.PI / 2, 0, 0] }, 30);
    for (let i = 0; i < 8; i += 1) b.ball(0.036, i % 2 ? '#3f8f6a' : '#4c6fae', { at: [Math.cos((i / 8) * TAU) * 0.085, y + Math.sin((i / 8) * TAU) * 0.085, 0.083], size: [1, 1, 0.12] }, 12);
    b.ball(0.034, C.vermilion, { at: [0, y, 0.084], size: [1, 1, 0.14] }, 14);
    [0, 1, 2].forEach(i => b.limb([Math.cos((i / 3) * TAU + 0.52) * 0.26, y + Math.sin((i / 3) * TAU + 0.52) * 0.26, 0], [Math.cos((i / 3) * TAU + 0.52) * 0.36, y + Math.sin((i / 3) * TAU + 0.52) * 0.36, 0], 0.012, 0.012, C.vermilion));
    // 火焔
    for (let i = 0; i < 15; i += 1) {
      const a = Math.PI * (-0.08 + (i / 14) * 1.16);
      const h = 0.1 + Math.sin((i / 14) * Math.PI) * 0.13 + (i % 2) * 0.03;
      const r = 0.4 + h / 2;
      b.add(new THREE.ConeGeometry(0.044, h, 5), i % 2 ? C.gold : '#ef7d3a', { at: [Math.cos(a) * r, y + Math.sin(a) * r, 0], size: [1, 1, 0.34], turn: [0, 0, a - Math.PI / 2 + (i % 2 ? 0.18 : -0.18)] });
    }
    b.ball(0.06, C.goldLight, { at: [0, y + 0.68, 0] }, 16);
    [-1, 1].forEach(s => b.limb([s * 0.2, 0.18, 0.05], [s * 0.05, 0.28, 0.08], 0.012, 0.01, C.hinokiLight));
  },

  komainu: b => {
    [[-0.3, 1], [0.3, -1]].forEach(([x, s]) => {
      const X = x as number;
      const S = s as number;
      const [body, shade, mane] = S > 0 ? ['#c9964f', '#a9783a', '#e0b56a'] : ['#8fa3a0', '#6f8582', '#b4c4bf'];
      b.box(0.3, 0.08, 0.36, C.ink, { at: [X, 0.04, 0] });
      b.box(0.31, 0.018, 0.37, C.gold, { at: [X, 0.07, 0] });
      const y = 0.08;
      // 腰と胸
      b.ball(0.1, body as string, { at: [X, y + 0.1, -0.075], size: [0.95, 1, 1.05] }, 18);
      b.ball(0.088, body as string, { at: [X, y + 0.2, 0.03], size: [0.95, 1.35, 0.88] }, 18);
      [-1, 1].forEach(k => {
        b.limb([X + k * 0.05, y + 0.2, 0.06], [X + k * 0.055, y + 0.02, 0.1], 0.034, 0.028, body as string);
        b.ball(0.034, shade as string, { at: [X + k * 0.055, y + 0.02, 0.115], size: [1, 0.7, 1.25] }, 12);
        b.ball(0.058, body as string, { at: [X + k * 0.075, y + 0.06, -0.05], size: [0.7, 1, 1.15] }, 14);
        b.ball(0.034, shade as string, { at: [X + k * 0.085, y + 0.018, 0.01], size: [1, 0.65, 1.4] }, 12);
      });
      // 頭。片方は口をあける
      b.ball(0.092, body as string, { at: [X, y + 0.36, 0.055], size: [1, 0.95, 1] }, 20);
      b.ball(0.054, body as string, { at: [X, y + 0.34, 0.13], size: [1.1, 0.7, 0.9] }, 16);
      b.ball(0.018, shade as string, { at: [X, y + 0.365, 0.176], size: [1.4, 0.8, 0.8] }, 10);
      b.box(0.07, S > 0 ? 0.028 : 0.007, 0.02, S > 0 ? '#a92c1b' : C.ink, { at: [X, y + 0.313, 0.168] });
      if (S > 0) [-0.022, 0.022].forEach(d => b.box(0.01, 0.014, 0.01, '#ffffff', { at: [X + d, y + 0.321, 0.178] }));
      [-1, 1].forEach(k => {
        b.ball(0.019, '#fffaf0', { at: [X + k * 0.041, y + 0.388, 0.13] }, 12);
        b.ball(0.01, C.ink, { at: [X + k * 0.042, y + 0.388, 0.147] }, 8);
        b.add(new THREE.ConeGeometry(0.03, 0.06, 8), shade as string, { at: [X + k * 0.08, y + 0.43, 0.03], turn: [0, 0, -k * 0.7], smooth: true });
      });
      // 渦を巻くたてがみと尾
      for (let i = 0; i < 13; i += 1) {
        const a = (i / 12) * Math.PI * 1.2 - Math.PI * 0.1;
        b.ball(0.034, mane as string, { at: [X + Math.cos(a) * 0.098, y + 0.33 + Math.sin(a) * 0.1, -0.005] }, 12);
        if (i % 2) b.ball(0.034, mane as string, { at: [X + Math.cos(a) * 0.07, y + 0.29 + Math.sin(a) * 0.08, -0.05] }, 12);
      }
      [[0, 0.2, -0.16, 0.05], [-0.045, 0.26, -0.165, 0.042], [0.045, 0.26, -0.165, 0.042], [0, 0.32, -0.17, 0.045]].forEach(([dx, dy, z, r]) => b.ball(r as number, mane as string, { at: [X + (dx as number), y + (dy as number), z as number], size: [1, 1.1, 0.8] }, 14));
      if (S < 0) b.add(new THREE.ConeGeometry(0.014, 0.07, 8), C.goldLight, { at: [X, y + 0.475, 0.06], smooth: true });
    });
  },
  byobu: b => {
    const [w, h] = [0.4, 1.12];
    let x = -0.78;
    let z = 0;
    [0, 1, 2, 3].forEach(i => {
      const turn = i % 2 ? -0.42 : 0.42;
      const panel = b.fresh();
      panel.box(w, h, 0.022, C.ink, { at: [0, h / 2, 0] });
      panel.box(w - 0.035, h - 0.035, 0.026, '#e9bf57', { at: [0, h / 2, 0], ground: true });
      // 箔の継ぎ目
      for (let k = 1; k < 5; k += 1) panel.box(w - 0.035, 0.003, 0.0275, '#d8a944', { at: [0, (h / 5) * k, 0], ground: true });
      panel.box(0.003, h - 0.035, 0.0275, '#d8a944', { at: [0, h / 2, 0], ground: true });
      [-1, 1].forEach(sx => [0.02, h - 0.02].forEach(y => panel.box(0.05, 0.05, 0.03, C.goldDark, { at: [sx * (w / 2 - 0.02), y, 0] })));
      const front = 0.0145;
      const blob = (px: number, py: number, r: number, color: string, sx = 1, sy = 1) => panel.ball(r, color, { at: [px, py, front], size: [sx, sy, 0.05], ground: true }, 16);
      if (i === 3) {
        blob(-0.02, 0.82, 0.12, '#d8402c');
      }
      // 松の幹は、屏風を横切って伸びる
      const trunk = [[[0.02, 0], [-0.04, 0.32], [0.08, 0.56], [0.2, 0.68]], [[-0.2, 0.68], [0.0, 0.76], [0.2, 0.72]], [[-0.2, 0.72], [-0.06, 0.66], [0.06, 0.7]], []][i] as number[][];
      trunk.slice(1).forEach(([tx, ty], k) => {
        const [fx, fy] = trunk[k] as [number, number];
        panel.limb([fx, fy, front], [tx as number, ty as number, front], 0.034 - i * 0.008 - k * 0.003, 0.03 - i * 0.008 - k * 0.003, '#6b4a35', { ground: true });
      });
      const crowns = [[[-0.09, 0.42], [0.07, 0.72], [-0.06, 0.88]], [[-0.1, 0.84], [0.1, 0.9], [0.05, 0.62]], [[-0.1, 0.8], [0.06, 0.78]], []][i] as number[][];
      crowns.forEach(([cx, cy]) => {
        blob(cx as number, cy as number, 0.09, '#2f6b42', 1, 0.52);
        blob((cx as number) + 0.02, (cy as number) + 0.026, 0.07, '#4d8f55', 1, 0.42);
      });
      // 下を流れる波と、金の雲
      for (let k = 0; k < 4; k += 1) blob(-0.14 + k * 0.095, 0.075 + (k % 2) * 0.012, 0.062, k % 2 ? '#3f7fa0' : '#5b9dbb', 1, 0.62);
      for (let k = 0; k < 4; k += 1) blob(-0.14 + k * 0.095, 0.108 + (k % 2) * 0.012, 0.034, '#ffffff', 1, 0.2);
      if (i > 1) [[-0.06, 0.4], [0.06, 0.43], [0.0, 0.37]].forEach(([cx, cy]) => blob(cx as number, cy as number, 0.08, '#f8e0a0', 1.3, 0.4));
      const dx = Math.cos(turn) * (w / 2);
      const dz = -Math.sin(turn) * (w / 2);
      b.graft(panel, { at: [x + dx, 0, z + dz], turn });
      x += dx * 2 + 0.012;
      z += dz * 2;
    });
  },
  ema: b => {
    // 台に載せた大きな絵馬
    [-1, 1].forEach(s => {
      b.limb([s * 0.42, 0, 0.12], [s * 0.36, 0.98, -0.05], 0.022, 0.018, C.timber);
      b.limb([s * 0.4, 0, -0.26], [s * 0.36, 0.9, -0.06], 0.018, 0.016, C.timber);
    });
    b.box(0.98, 0.04, 0.09, C.timber, { at: [0, 0.3, 0.1] });
    const board = b.fresh();
    const shape = new THREE.Shape();
    ([[-0.46, 0], [0.46, 0], [0.46, 0.5], [0.5, 0.52], [0, 0.72], [-0.5, 0.52], [-0.46, 0.5]] as Array<[number, number]>).forEach(([px, py], i) => (i ? shape.lineTo(px, py) : shape.moveTo(px, py)));
    board.add(new THREE.ExtrudeGeometry(shape, { depth: 0.03, bevelEnabled: false }), C.hinokiLight, { at: [0, 0, 0] });
    [-1, 1].forEach(s => board.limb([0, 0.74, 0.018], [s * 0.54, 0.525, 0.018], 0.026, 0.026, C.ink));
    [[0, 0.012], [0, 0.49]].forEach(([, y]) => board.box(0.92, 0.024, 0.044, C.ink, { at: [0, y as number, 0.016] }));
    [-1, 1].forEach(s => board.box(0.024, 0.49, 0.044, C.ink, { at: [s * 0.455, 0.25, 0.016] }));
    // 白い馬。朱の鞍に、金の鈴
    const f = 0.034;
    const blob = (x: number, y: number, r: number, color: string, sx = 1, sy = 1, turn = 0) => board.ball(r, color, { at: [x, y, f], size: [sx, sy, 0.12], turn: [0, 0, turn] }, 18);
    blob(0.02, 0.235, 0.1, '#ffffff', 1.55, 0.8);
    blob(-0.13, 0.3, 0.06, '#ffffff', 0.85, 1.5, 0.6);
    blob(-0.205, 0.375, 0.045, '#ffffff', 1.45, 0.75, 0.5);
    board.add(new THREE.ConeGeometry(0.012, 0.036, 6), '#ffffff', { at: [-0.175, 0.418, f], size: [1, 1, 0.4] });
    [[-0.1, 0.17, -0.15, 0.05], [-0.06, 0.17, -0.03, 0.045], [0.12, 0.17, 0.09, 0.045], [0.15, 0.18, 0.2, 0.055]].forEach(([x0, y0, x1, y1]) => {
      board.limb([x0 as number, y0 as number, f], [x1 as number, y1 as number, f], 0.021, 0.013, '#ffffff', { size: [1, 1, 1] });
      board.ball(0.015, C.ink, { at: [x1 as number, y1 as number, f], size: [1.2, 0.7, 0.6] }, 8);
    });
    for (let i = 0; i < 6; i += 1) blob(-0.105 + i * 0.013 - 0.02, 0.385 - i * 0.026, 0.021, '#5d4a45', 1, 1.1, 0.6);
    for (let i = 0; i < 5; i += 1) blob(0.185 + i * 0.012, 0.27 - i * 0.035, 0.021, '#5d4a45', 0.8, 1.2, 0.3);
    blob(0.03, 0.29, 0.06, C.vermilion, 1.1, 0.75);
    blob(0.03, 0.325, 0.03, C.gold, 1.4, 0.5);
    [0, 1, 2].forEach(i => board.ball(0.012, C.gold, { at: [-0.13 + i * 0.022, 0.235 - i * 0.004, f + 0.008] }, 8));
    board.ball(0.006, C.ink, { at: [-0.212, 0.388, f + 0.006] }, 6);
    [[-0.34, 0.1], [0.36, 0.12], [0.33, 0.4], [-0.36, 0.44]].forEach(([x, y]) => [0, 1, 2].forEach(k => blob((x as number) + (k - 1) * 0.04, (y as number) + (k % 2) * 0.012, 0.032, '#efc56a', 1.2, 0.5)));
    // 組紐
    board.add(new THREE.TorusGeometry(0.05, 0.01, 8, 18), C.vermilion, { at: [0, 0.79, 0.018], smooth: true });
    b.graft(board, { at: [0, 0.32, 0.075] });
  },

  plain: () => undefined,
  pine: b => mural(b, 'pine'),
  crane: b => mural(b, 'crane')
};

/** 奥の壁の左右と、左の壁に描く絵 */
const mural = (b: ModelBuilder, kind: 'pine' | 'crane') => {
  const z = ROOM.back - 0.012;
  const panel = (x: number, w: number, draw: (blob: (px: number, py: number, r: number, color: string, sx?: number, sy?: number, turn?: number) => void, line: (a: [number, number], c: [number, number], r0: number, r1: number, color: string) => void) => void) => {
    b.box(w, 1.66, 0.014, kind === 'crane' ? '#eac768' : '#f6e6bf', { at: [x, 0.92, z], ground: true });
    [0.095, 1.745].forEach(y => b.box(w, 0.02, 0.03, C.goldDark, { at: [x, y, z + 0.004] }));
    draw(
      (px, py, r, color, sx = 1, sy = 1, turn = 0) => b.ball(r, color, { at: [x + px, py, z + 0.008], size: [sx, sy, 0.05], turn: [0, 0, turn], ground: true }, 16),
      (from, to, r0, r1, color) => b.limb([x + from[0], from[1], z + 0.008], [x + to[0], to[1], z + 0.008], r0, r1, color, { ground: true })
    );
  };
  if (kind === 'pine') {
    [-1.73, 1.73].forEach((x, side) => {
      const s = side ? -1 : 1;
      panel(x, 0.68, (blob, line) => {
        const path: Array<[number, number]> = [[-0.14, 0.1], [-0.02, 0.45], [-0.12, 0.8], [0.04, 1.12], [-0.04, 1.42]].map(([px, py]) => [(px as number) * s, py as number]);
        path.slice(1).forEach((to, i) => line(path[i] as [number, number], to, 0.07 - i * 0.012, 0.058 - i * 0.012, '#6b4a35'));
        [[0.16, 0.62], [-0.2, 0.92], [0.2, 1.08], [-0.16, 1.3], [0.12, 1.42], [-0.02, 1.58]].forEach(([px, py], i) => {
          line([(px as number) * s * 0.2, (py as number) - 0.05], [(px as number) * s, py as number], 0.02, 0.012, '#6b4a35');
          blob((px as number) * s, py as number, 0.14, '#2f6b42', 1, 0.48);
          blob((px as number) * s + 0.02, (py as number) + 0.03, 0.115, '#4d8f55', 1, 0.42);
          if (i % 2) blob((px as number) * s - 0.03, (py as number) + 0.055, 0.06, '#7fb56a', 1, 0.4);
        });
        [[-0.1, 0.16], [0.08, 0.13], [0.22, 0.17]].forEach(([px, py]) => blob(px as number, py as number, 0.09, '#9dbb6a', 1.2, 0.4));
      });
    });
    return;
  }
  [-1.73, 1.73].forEach((x, side) =>
    panel(x, 0.68, blob => {
      const s = side ? -1 : 1;
      const cloud = (cx: number, cy: number, k: number) => [[-0.12, 0, 0.07], [-0.04, 0.03, 0.085], [0.06, 0.02, 0.09], [0.15, -0.005, 0.06]].forEach(([dx, dy, r]) => {
        blob(cx + (dx as number) * k, cy + (dy as number) * k - 0.012, (r as number) * k, '#ffffff', 1.25, 0.6);
        blob(cx + (dx as number) * k, cy + (dy as number) * k, (r as number) * k * 0.86, '#f8e2a6', 1.25, 0.6);
      });
      cloud(0.1 * s, 0.4, 1.15);
      cloud(-0.12 * s, 0.98, 0.95);
      cloud(0.12 * s, 1.58, 1);
      [[-0.06, 0.68, 1], [0.08, 1.28, 0.86]].forEach(([cx, cy, k]) => {
        const X = (cx as number) * s;
        const [Y, K] = [cy as number, k as number];
        // 羽を広げた鶴
        blob(X, Y, 0.055 * K, '#ffffff', 1.7, 0.75, 0.25 * s);
        [-1, 1].forEach(w => {
          blob(X + w * 0.08 * K, Y + 0.075 * K, 0.075 * K, '#ffffff', 0.62, 1.35, -w * 0.75);
          [0, 1, 2].forEach(i => blob(X + w * (0.13 + i * 0.022) * K, Y + (0.135 - i * 0.03) * K, 0.034 * K, '#3a3436', 0.4, 1.3, -w * (0.7 + i * 0.25)));
        });
        for (let i = 0; i < 5; i += 1) blob(X + s * (0.08 + i * 0.024) * K, Y + (0.03 + i * 0.012) * K, 0.018 * K, i < 3 ? '#3a3436' : '#ffffff', 1.3, 0.9);
        blob(X + s * 0.205 * K, Y + 0.085 * K, 0.022 * K, '#ffffff', 1.2, 0.95);
        blob(X + s * 0.205 * K, Y + 0.103 * K, 0.012 * K, '#d8402c', 1.3, 0.8);
        blob(X + s * 0.24 * K, Y + 0.082 * K, 0.014 * K, '#8a7a4a', 1.9, 0.4);
        [-0.014, 0.014].forEach(d => blob(X - s * 0.14 * K, Y - 0.03 * K + d, 0.022 * K, '#3a3436', 2.4, 0.22, 0.3 * s));
      });
    })
  );
};

/** 火がゆれる灯り。形は動かすので、別に組み立てる */
export const FLAMES: Partial<Record<RoomItemId, number>> = { dish: 0.8, candle: 1.15 };

/** 窓の範囲。光の筋を差しこませるのに使う */
export const ROOM_WINDOW = { x: -ROOM.half, from: ROOM.back + 0.72, to: ROOM.front - 0.62, bottom: 0.75, top: 1.73 } as const;

/** 品を1つ。対になるものも、片方だけを描く */
export const buildRoomItem = (id: RoomItemId, season: Season): ModelBuilder => {
  const b = new ModelBuilder(false);
  ITEMS[id](b, season);
  return b;
};

/** 一覧に出す絵。壁は、社の中の一角を切り取って見せる */
export const buildRoomPicture = (id: RoomItemId, season: Season): ModelBuilder => {
  if (id !== 'plain' && id !== 'pine' && id !== 'crane') return buildRoomItem(id, season);
  const b = new ModelBuilder(false);
  const x = 1.73;
  for (let i = 0; i < 7; i += 1) b.box(0.78, 0.236, 0.05, ['#f0d6a8', '#ecd0a0', '#f3dbb0'][i % 3] as string, { at: [x, 0.12 + i * 0.25, ROOM.back - 0.05], ground: true });
  ITEMS[id](b, season);
  // 反対側の壁の分は、写さない
  const kept = b.chunks.filter(({ at }) => at[0] > 0);
  b.chunks.splice(0, b.chunks.length, ...kept);
  return b;
};
