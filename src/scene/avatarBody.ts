import * as THREE from 'three';
import { Coat, HAIR_COLORS, KINDS, RobeColors, ROBES, SKINS } from '../constants/avatar';
import { Avatar, AvatarHair, AvatarKind } from '../types';
import {
  arc, ball, bodyRadius, both, box, cone, cord, CREAM, DEPTH, HEAD_R, HEAD_Y, HEM, INK, limb, line, mark, mix, NECK, onBody, onHead, pivot, PLAIN, range, RED, ring, TAU, Vec3, WAIST, wrap
} from './avatarParts';
import { ModelBuilder } from './modelBuilder';
import { createRandom } from './noise';

// 分身の体。境内の部品と同じ、箱庭の人形として作る。顔は点の目だけにし、細工は髪と着物に置く

export interface AvatarColors {
  robe: RobeColors;
  /** 手と顔の色 */
  skin: string;
  coat: Coat | null;
}

const find = <T extends { id: string }>(list: T[], id: string): T => list.find(item => item.id === id) as T;

export const getColors = ({ kind, coat, skin, robe }: Avatar): AvatarColors => {
  const { coats } = find(KINDS, kind);
  const chosen = coats.length ? find(coats, coat) : null;
  const tone = !chosen ? find(SKINS, skin).color : kind === 'kodama' ? chosen.pale : chosen.color;
  return { robe: find(ROBES, robe), skin: tone, coat: chosen };
};

/** かぶりもののために、頭をどこまで収めるか。cap はてっぺん、hood は耳と髪のすべて */
export type HeadCover = 'none' | 'cap' | 'hood';

// =============================================================================
// 髪
// =============================================================================

interface Lock {
  /** てっぺんから下がる長さ。頭の中心から見た角度 */
  reach: number;
  /** 房の先が伸びる分 */
  tip: number;
  /** 毛先の広がり */
  flare: number;
  color: string;
}

const HAIR_R = HEAD_R * 1.07;

/** 頭のてっぺんから下がる、ひと房の髪。房の間に、彫ったような溝ができる */
const drawLock = (b: ModelBuilder, from: number, to: number, { reach, tip, flare, color }: Lock) => {
  const [columns, rows] = [8, 14];
  const positions: number[] = [];
  const normals: number[] = [];
  const index: number[] = [];
  const normal = new THREE.Vector3();
  for (let i = 0; i <= columns; i += 1) {
    const u = i / columns;
    const a = from + (to - from) * u;
    for (let k = 0; k <= rows; k += 1) {
      const w = k / rows;
      const angle = w * (reach + tip * Math.sin(Math.PI * u));
      // 首の高さから下は、まっすぐに垂らす
      const bent = Math.min(angle, Math.PI * 0.6);
      const r = HAIR_R * (1 + 0.075 * Math.sin(Math.PI * u) * Math.min(1, w * 3)) * (1 + flare * Math.max(0, w - 0.55));
      const [x, y, z] = [Math.cos(a) * Math.sin(bent) * r * 1.03, Math.cos(bent) * r - (angle - bent) * r * 0.95 + 0.008, Math.sin(a) * Math.sin(bent) * r - 0.012];
      positions.push(x, HEAD_Y + y, z);
      normal.set(x, y, z).normalize();
      normal.x -= Math.sin(a) * (u - 0.5) * 0.9;
      normal.z += Math.cos(a) * (u - 0.5) * 0.9;
      normals.push(...normal.normalize().toArray());
    }
  }
  for (let i = 0; i < columns; i += 1) {
    for (let k = 0; k < rows; k += 1) {
      const p = i * (rows + 1) + k;
      const q = p + rows + 1;
      index.push(p, q, p + 1, p + 1, q, q + 1, p, p + 1, q, p + 1, q + 1, q);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setIndex(index);
  b.add(geometry, color, { smooth: true, ...PLAIN });
};

interface Cut {
  /** 前髪、横、後ろの長さ */
  reach: [number, number, number];
  /** 顔の横から後ろを、肩へ垂らす長さ */
  long?: number;
  flare?: number;
  count?: number;
  tip?: number;
}

const tint = (color: string, i: number) => mix(color, '#c08a72', (i % 3) * 0.075 + 0.02);

const drawCut = (b: ModelBuilder, color: string, { reach, long = 0, flare = 0, count = 15, tip = 0.2 }: Cut) => {
  const random = createRandom(count + Math.round(long * 10));
  range(count).forEach(i => {
    const a = -Math.PI / 2 + ((i + 0.5) / count) * TAU;
    // 1 が正面
    const front = Math.sin(a);
    const base = front > 0.45 ? reach[0] : front > -0.1 ? reach[1] : reach[2];
    const half = (Math.PI / count) * 1.1;
    drawLock(b, a - half, a + half, { reach: base + (front > 0.45 ? 0 : long) + random() * 0.08, tip, flare, color: tint(color, i) });
  });
};

const HAIR: Record<AvatarHair, (b: ModelBuilder, color: string, isCovered: boolean) => void> = {
  short: (b, color, isCovered) => {
    drawCut(b, color, { reach: [0.98, 1.5, 1.92] });
    if (isCovered) return;
    range(3).forEach(i => limb(b, [0, HEAD_Y + HAIR_R * 0.95, -0.02], [(i - 1) * 0.045 + 0.02, HEAD_Y + HAIR_R * 1.2 - Math.abs(i - 1) * 0.015, -0.045], 0.022, 0.003, tint(color, 1)));
  },
  crop: (b, color) => drawCut(b, color, { reach: [0.78, 1.22, 1.72], count: 23, tip: 0.07 }),
  curl: (b, color, isCovered) => {
    // 頭の上半分をおおう巻き毛
    range(74).forEach(i => {
      const y = 1 - ((i + 0.5) / 74) * 1.42;
      const round = Math.sqrt(1 - y * y);
      const a = i * 2.39996;
      const [x, z] = [Math.cos(a) * round, Math.sin(a) * round];
      if ((z > 0.3 && y < 0.5) || (isCovered && y > 0.55)) return;
      ball(b, 0.043 + (i % 3) * 0.006, tint(color, i), [x * HEAD_R * 1.05, HEAD_Y + 0.01 + y * HEAD_R * 1.05, z * HEAD_R * 1.05 - 0.01], [1, 1, 1], [0, 0, 0], 10);
    });
  },
  bob: (b, color) => drawCut(b, color, { reach: [0.98, 1.5, 2.15], long: 0.38, flare: 0.12 }),
  long: (b, color) => {
    drawCut(b, color, { reach: [0.98, 1.5, 2.15], long: 1.1, flare: 0.1 });
    // 後ろで結ぶ組みひも
    cord(b, range(7).map(i => [(i - 3) * 0.05, HEAD_Y - 0.17 - (3 - Math.abs(i - 3)) * 0.008, -0.17 - Math.sqrt(9 - (i - 3) ** 2) * 0.024] as Vec3), 0.008, RED);
  },
  tail: (b, color) => {
    drawCut(b, color, { reach: [0.98, 1.42, 1.85] });
    const top: Vec3 = [0, HEAD_Y + 0.13, -0.21];
    ball(b, 0.034, RED, top, [1.1, 0.8, 1]);
    [-0.022, 0.022, 0].forEach((x, i) =>
      cord(b, [top, [x, top[1] + 0.012, -0.275], [x * 1.6, top[1] - 0.09, -0.3], [x * 1.1, top[1] - 0.21 - i * 0.012, -0.265]], 0.03 - i * 0.003, tint(color, i))
    );
  },
  bun: (b, color, isCovered) => {
    drawCut(b, color, { reach: [0.98, 1.42, 1.85] });
    // かぶりものの下では、首の後ろで結う
    const [y, z] = isCovered ? [-0.05, -0.245] : [0.245, -0.04];
    range(5).forEach(i => ball(b, 0.047, tint(color, i), [Math.cos((i / 5) * TAU) * 0.03, HEAD_Y + y + (isCovered ? Math.sin((i / 5) * TAU) * 0.03 : 0), z + (isCovered ? 0 : Math.sin((i / 5) * TAU) * 0.03)], [1, 1, 1], [0, 0, 0], 12));
    if (!isCovered) ring(b, 0.052, 0.013, RED, [0, HEAD_Y + 0.213, -0.032], -0.12);
  },
  none: () => undefined
};

// =============================================================================
// 頭
// =============================================================================

const pointedEar = (b: ModelBuilder, s: number, outer: string, inner: string, size: [number, number], tilt = 0.24) => {
  const [r, h] = size;
  cone(b, r, h, outer, [s * 0.115, HEAD_Y + 0.11 + h / 2, -0.015], [-0.05, 0, -s * tilt], [1, 1, 0.62]);
  cone(b, r * 0.58, h * 0.66, inner, [s * 0.114, HEAD_Y + 0.115 + h * 0.4, 0.012], [-0.05, 0, -s * tilt], [1, 1, 0.55]);
};

const tuft = (b: ModelBuilder, s: number, color: string, pale: string) =>
  range(3).forEach(i => limb(b, [s * 0.13, HEAD_Y - 0.06 - i * 0.022, 0.07], [s * (0.232 - i * 0.018), HEAD_Y - 0.075 - i * 0.05, 0.03], 0.042, 0.003, i ? pale : mix(color, pale, 0.5)));

const muzzle = (b: ModelBuilder, color: string, size: Vec3 = [1.08, 0.72, 1.05], nose = '#33262a') => {
  ball(b, 0.078, color, [0, HEAD_Y - 0.068, 0.148], size);
  ball(b, 0.015, nose, [0, HEAD_Y - 0.044, 0.146 + 0.078 * size[2]], [1.3, 0.9, 0.8]);
};

/** 人のほかの頭。hood では、耳を頭巾に収める */
const BEAST: Record<Exclude<AvatarKind, 'person'>, (b: ModelBuilder, coat: Coat, isHooded: boolean) => void> = {
  fox: (b, { color, pale }, isHooded) => {
    ball(b, HEAD_R, color, [0, HEAD_Y, 0], [1, 1, 1], [0, 0, 0], 30);
    muzzle(b, pale);
    if (isHooded) return;
    both(s => {
      tuft(b, s, color, pale);
      pointedEar(b, s, color, pale, [0.078, 0.19]);
      limb(b, [s * 0.137, HEAD_Y + 0.262, -0.02], [s * 0.143, HEAD_Y + 0.3, -0.022], 0.02, 0.002, mix(color, '#5d3a2c', 0.85));
    });
  },
  tanuki: (b, { color, pale }, isHooded) => {
    const dark = mix(color, '#2c2024', 0.62);
    ball(b, HEAD_R, color, [0, HEAD_Y, 0], [1.03, 0.97, 1], [0, 0, 0], 30);
    muzzle(b, pale, [1, 0.72, 1]);
    // 目のまわりの、暗いくま
    both(s => {
      mark(b, s * 0.082, -0.022, [0.05, 0.036], dark, HEAD_R + 0.001, -s * 0.5);
      mark(b, s * 0.062, 0.05, [0.034, 0.013], pale, HEAD_R + 0.001, s * 0.3);
    });
    if (isHooded) return;
    both(s => {
      tuft(b, s, color, pale);
      ball(b, 0.062, dark, [s * 0.135, HEAD_Y + 0.158, -0.01], [1, 1, 0.55]);
      ball(b, 0.04, pale, [s * 0.133, HEAD_Y + 0.156, 0.013], [1, 1, 0.5]);
    });
    // 頭にのせた葉
    ball(b, 0.055, '#7fa352', [0.012, HEAD_Y + 0.203, 0.03], [0.72, 0.14, 1.15], [0.25, 0.5, 0]);
    limb(b, [-0.012, HEAD_Y + 0.2, -0.015], [-0.03, HEAD_Y + 0.22, -0.045], 0.005, 0.004, '#5b7a38');
  },
  cat: (b, { id, color, pale }, isHooded) => {
    ball(b, HEAD_R, color, [0, HEAD_Y, 0], [1.04, 0.96, 1], [0, 0, 0], 30);
    both(s => ball(b, 0.046, pale, [s * 0.03, HEAD_Y - 0.068, 0.165], [1, 0.76, 0.8]));
    ball(b, 0.0125, '#d98078', [0, HEAD_Y - 0.047, 0.2], [1.3, 0.85, 0.9]);
    if (id === 'c') {
      [-0.045, 0, 0.045].forEach(x => line(b, [[x, 0.105], [x * 1.1, 0.165]], 0.009, '#c57f3c', HEAD_R + 0.003));
      both(s => range(2).forEach(i => line(b, [[s * 0.15, -0.03 - i * 0.04], [s * 0.185, -0.022 - i * 0.042]], 0.007, '#c57f3c', HEAD_R + 0.006)));
    }
    if (id === 'a' && !isHooded) {
      ball(b, 0.11, '#e59a4c', [0.095, HEAD_Y + 0.092, 0.03], [1, 1, 1.1]);
      ball(b, 0.11, '#4c4450', [-0.1, HEAD_Y + 0.09, -0.02], [1, 1, 1.15]);
    }
    if (isHooded) return;
    both(s => pointedEar(b, s, id === 'a' ? (s > 0 ? '#e59a4c' : '#4c4450') : color, '#efb0a4', [0.072, 0.135], 0.3));
  },
  rabbit: (b, { color, pale }, isHooded) => {
    ball(b, HEAD_R, color, [0, HEAD_Y, 0], [1, 1, 1], [0, 0, 0], 30);
    both(s => ball(b, 0.04, mix(color, '#ffffff', 0.5), [s * 0.026, HEAD_Y - 0.068, 0.168], [1, 0.78, 0.8]));
    ball(b, 0.012, '#d98078', [0, HEAD_Y - 0.047, 0.2], [1.3, 0.85, 0.9]);
    if (isHooded) return;
    both(s => {
      ball(b, 0.05, color, [s * 0.082, HEAD_Y + 0.285, -0.02], [0.9, 2.7, 0.55], [-0.12, 0, -s * 0.14]);
      ball(b, 0.031, pale, [s * 0.082, HEAD_Y + 0.28, 0.002], [0.85, 3.2, 0.4], [-0.12, 0, -s * 0.14]);
    });
  },
  kodama: (b, { color, pale }, isHooded) => {
    ball(b, HEAD_R, pale, [0, HEAD_Y, 0], [1, 1, 1], [0, 0, 0], 30);
    // 年輪のような木目
    [0.022, 0.045].forEach(r => cord(b, range(13).map(i => onHead(0.012 + Math.cos((i / 12) * TAU) * r, 0.082 + Math.sin((i / 12) * TAU) * r * 0.6, HEAD_R + 0.001)), 0.003, mix(pale, '#8a6236', 0.5)));
    if (isHooded) return;
    const random = createRandom(9);
    // 頭の後ろをおおう葉
    b.leaves([0, HEAD_Y + 0.045, -0.055], [0.215, 0.185, 0.18], { count: 420, leaf: [0.05, 0.085], colors: [mix(color, INK, 0.28), color, mix(color, '#fff2c0', 0.35)], random, core: 0.96, snow: 0 });
    limb(b, [0.01, HEAD_Y + 0.21, -0.02], [0.02, HEAD_Y + 0.29, -0.02], 0.01, 0.007, '#8a6236');
    both(s => ball(b, 0.05, mix(color, '#fff2c0', 0.25), [0.02 + s * 0.045, HEAD_Y + 0.3 + (s > 0 ? 0.012 : 0), -0.018], [1, 0.22, 0.6], [0, 0, s * 0.45]));
  }
};

/** 頭と、開いた目と、閉じた目。目は別に組み、まばたきで入れ替える */
export const buildHead = (avatar: Avatar, { skin, coat }: AvatarColors, cover: HeadCover): [ModelBuilder, ModelBuilder, ModelBuilder] => {
  const [base, open, closed] = [new ModelBuilder(false), new ModelBuilder(false), new ModelBuilder(false)] as const;
  if (avatar.kind === 'person' || !coat) {
    ball(base, HEAD_R, skin, [0, HEAD_Y, 0], [1, 1, 1], [0, 0, 0], 32);
    both(s => ball(base, 0.03, skin, [s * 0.2, HEAD_Y - 0.03, 0], [0.55, 1, 0.8]));
    if (cover === 'hood') drawLock(base, Math.PI * 0.28, Math.PI * 0.72, { reach: 0.98, tip: 0.1, flare: 0, color: find(HAIR_COLORS, avatar.hairColor).color });
    else HAIR[avatar.hair](base, find(HAIR_COLORS, avatar.hairColor).color, cover === 'cap');
  } else {
    BEAST[avatar.kind](base, coat, cover === 'hood');
  }
  const hasMuzzle = avatar.kind === 'fox' || avatar.kind === 'cat' || avatar.kind === 'rabbit';
  const y = hasMuzzle ? -0.006 : avatar.kind === 'tanuki' ? -0.018 : -0.028;
  // 暗い毛では、点の目を明るくする
  const isDark = avatar.kind === 'tanuki' || ((avatar.kind === 'cat' || avatar.kind === 'fox') && new THREE.Color(skin).getHSL({ h: 0, s: 0, l: 0 }).l < 0.2);
  const ink = isDark ? '#fff0c8' : INK;
  both(s => {
    mark(open, s * 0.066, y, [0.0125, 0.0163], ink, HEAD_R + 0.004);
    line(closed, arc(s * 0.071, y + 0.006, 0.028, -0.018), 0.0056, ink, HEAD_R + 0.002);
    if (!hasMuzzle && avatar.kind !== 'tanuki') mark(base, s * 0.112, -0.07, [0.024, 0.014], mix(skin, '#f0705c', 0.4), HEAD_R + 0.001);
  });
  return [base, open, closed].map(builder => pivot(builder, NECK)) as [ModelBuilder, ModelBuilder, ModelBuilder];
};

// =============================================================================
// 体
// =============================================================================

const drawPattern = (b: ModelBuilder, { pattern, trim }: RobeColors) => {
  const around = (count: number, y: number, shift: number, draw: (at: Vec3, angle: number) => void) =>
    range(count).forEach(i => {
      const a = ((i + shift) / count) * TAU;
      const r = bodyRadius(y);
      draw([Math.sin(a) * r, y, Math.cos(a) * r * DEPTH], a);
    });
  if (pattern === 'dots') range(2).forEach(row => around(18, 0.158 + row * 0.034, row / 2, at => ball(b, 0.0078, trim, at, [1, 1, 1], [0, 0, 0], 6)));
  if (pattern === 'stripes') {
    around(20, 0.13, 0.5, ([x, , z]) => limb(b, [x, 0.13, z], [x * 0.89, 0.24, z * 0.89], 0.0038, 0.0034, trim));
  }
  if (pattern === 'checks') range(3).forEach(row => around(16, 0.144 + row * 0.028, row / 2, (at, a) => box(b, [0.029, 0.027, 0.006], trim, at, [0.16, a, 0])));
  if (pattern === 'scales') range(2).forEach(row => around(16, 0.143 + row * 0.03, row / 2, (at, a) => b.add(new THREE.CylinderGeometry(0, 0.02, 0.028, 3), trim, { at, turn: [0.16, a, 0], size: [0.9, 1, 0.28], ...PLAIN })));
};

/** 腰から下。座るときに畳めるよう、裾を原点にする */
export const buildSkirt = ({ robe }: AvatarColors): ModelBuilder => {
  const b = new ModelBuilder(false);
  const dark = mix(robe.color, '#1d1a2a', 0.28);
  wrap(b, [[0.1, 0], [0.098, 0.158]], dark);
  wrap(b, [[HEM, 0.163], [0.128, 0.16]], robe.trim);
  wrap(b, [[0.128, 0.16], [0.24, 0.142], [0.31, 0.124], [0.34, 0.09], [0.346, 0]], robe.color);
  drawPattern(b, robe);
  // 前の合わせ
  limb(b, [0.035, 0.3, 0.111], [0.05, 0.1, 0.132], 0.005, 0.006, dark);
  return pivot(b, HEM);
};

/** 腰から上。isPlain なら、背中の帯の結びを省く */
export const buildTorso = ({ kind }: Avatar, { robe, coat }: AvatarColors, isPlain: boolean): ModelBuilder => {
  const b = new ModelBuilder(false);
  wrap(b, [[0.275, 0], [0.28, 0.124], [0.33, 0.122], [0.4, 0.125], [0.485, 0.1], [0.525, 0.05], [0.53, 0]], robe.color);
  wrap(b, [[0.278, 0.129], [0.352, 0.13]], robe.obi);
  wrap(b, [[0.308, 0.1325], [0.32, 0.1325]], CREAM);
  ball(b, 0.013, CREAM, [0, 0.314, 0.116]);
  if (!isPlain) {
    both(s => {
      box(b, [0.075, 0.055, 0.032], robe.obi, [s * 0.045, 0.34, -0.128], [0, 0, s * 0.3]);
      box(b, [0.036, 0.09, 0.014], mix(robe.obi, '#000000', 0.12), [s * 0.028, 0.255, -0.142], [0.1, 0, s * 0.14]);
    });
    box(b, [0.03, 0.045, 0.04], mix(robe.obi, '#000000', 0.12), [0, 0.332, -0.132]);
  }
  // 右前に重ねた衿
  const collar = (from: number, to: number, thick: number, color: string, out: number) =>
    cord(b, range(9).map(i => {
      const [x, y, z] = onBody(from + ((to - from) * i) / 8, 0.512 - (i / 8) * 0.158);
      return [x, y, z + out] as Vec3;
    }), thick, color);
  collar(-0.05, 0.026, 0.0115, CREAM, 0.003);
  collar(0.05, -0.026, 0.0115, CREAM, 0.006);
  collar(0.066, -0.008, 0.0095, robe.trim, 0.005);

  if (coat) {
    const { color, pale } = coat;
    if (kind === 'fox') range(5).forEach(i => ball(b, 0.05 + Math.sin((i / 4) * 2.4) * 0.028, i > 3 ? pale : color, [0.07 + i * 0.038, 0.18 + i * i * 0.013, -0.14 - i * 0.012], [1, 1.15, 0.95], [0, 0, 0], 16));
    if (kind === 'tanuki') range(5).forEach(i => ball(b, 0.055 + Math.sin((i / 4) * 2.6) * 0.022, i % 2 ? mix(color, '#2c2024', 0.62) : color, [0.05 + i * 0.03, 0.17 + i * i * 0.007, -0.15 - i * 0.014], [1, 1.05, 0.95], [0, 0, 0], 16));
    if (kind === 'cat') cord(b, [[0.03, 0.17, -0.13], [0.1, 0.13, -0.19], [0.18, 0.19, -0.2], [0.19, 0.3, -0.185], [0.235, 0.35, -0.18]], 0.021, coat.id === 'a' ? '#e59a4c' : color);
    if (kind === 'rabbit') ball(b, 0.045, mix(color, '#ffffff', 0.4), [0, 0.19, -0.15]);
  }
  return pivot(b, WAIST);
};

/** 羽織りものの袖 */
export interface Sleeve {
  color: string;
  trim: string;
  /** 洋服の、細い袖 */
  isSlim?: boolean;
}

/** 肩を原点に、まっすぐ下ろした腕。前へ上げると、たもとが下へ垂れる */
export const buildArm = ({ robe, skin }: AvatarColors, outer: Sleeve | null): ModelBuilder => {
  const b = new ModelBuilder(false);
  const { color, trim } = outer ?? robe;
  ball(b, 0.042, color, [0, 0, 0]);
  limb(b, [0, 0, 0], [0, -0.13, 0], 0.041, 0.043, color);
  if (outer?.isSlim) {
    ball(b, 0.043, color, [0, -0.125, 0], [1, 0.8, 1]);
    ring(b, 0.034, 0.012, trim, [0, -0.148, 0]);
  } else {
    box(b, [0.038, 0.098, 0.125], color, [0, -0.1, -0.034]);
    box(b, [0.041, 0.016, 0.129], trim, [0, -0.144, -0.034]);
    if (outer) box(b, [0.034, 0.014, 0.115], robe.color, [0, -0.157, -0.034]);
    ball(b, 0.028, CREAM, [0, -0.15, 0], [1, 0.6, 1], [0, 0, 0], 12);
  }
  ball(b, 0.03, skin, [0, -0.172, 0.004]);
  return b;
};

/** 腰の中を原点にした足 */
export const HIP = 0.2;
export const buildLeg = ({ skin }: AvatarColors): ModelBuilder => {
  const b = new ModelBuilder(false);
  limb(b, [0, 0.14, 0], [0, 0.055, 0.005], 0.034, 0.03, skin);
  ball(b, 0.036, '#fffaf2', [0, 0.045, 0.012], [0.95, 0.75, 1.4]);
  box(b, [0.07, 0.014, 0.12], '#9a6b42', [0, 0.021, 0.014]);
  [-0.018, 0.047].forEach(z => box(b, [0.066, 0.014, 0.014], '#7b5233', [0, 0.007, z]));
  both(s => limb(b, [0, 0.066, 0.052], [s * 0.03, 0.036, 0], 0.006, 0.006, RED));
  return pivot(b, HIP);
};
