// 神さまの姿。古くから姿は描かれず、木や岩、鏡に宿るとされてきた。
// ここでの姿は、話に出てくる持ち物や使いを手がかりにした、このアプリの想像。
// 雲に乗った高さおよそ 1.9。正面は手前（z の正の向き）

import * as THREE from 'three';
import { getKami, KamiCrown, KamiHair, KamiHold, KamiLook } from '../constants/kami';
import { KamiId } from '../types';
import { ModelBuilder } from './modelBuilder';
import { createRandom } from './noise';
import { drawAnimal } from './shrineFeatures';

type Vec3 = [number, number, number];
type Draw = (b: ModelBuilder, look: KamiLook) => void;

const TAU = Math.PI * 2;
const SKIN = '#ffe3d0';
const INK = '#2f2831';
const HAIR = '#3a2f3a';
const SILVER = '#eef0f2';
const GOLD = '#efc14e';
const WHITE = '#fffaf2';
const WOOD = '#a2764a';
const STEEL = '#dfe6ee';
const RED = '#d8432f';

/** 頭の中心 */
const HEAD: Vec3 = [0, 1.36, 0];
/** 持ち物を持つ手 */
const HAND: Vec3 = [-0.34, 0.86, 0.3];

const range = (count: number) => Array.from({ length: count }, (_, i) => i);
const around = (angle: number, radius: number, y = 0): Vec3 => [Math.cos(angle) * radius, y, Math.sin(angle) * radius];
const move = ([x, y, z]: Vec3, dx: number, dy: number, dz = 0): Vec3 => [x + dx, y + dy, z + dz];

/** 点をなめらかに結ぶ管 */
const tube = (b: ModelBuilder, points: Vec3[], radius: number, color: string, size?: Vec3) =>
  b.add(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(point => new THREE.Vector3(...point))), points.length * 5, radius, 7),
    color,
    { smooth: true, size }
  );

const petal = (b: ModelBuilder, at: Vec3, radius: number, color: string, heart = GOLD) => {
  range(5).forEach(i => {
    const a = (i / 5) * TAU + 0.3;
    b.ball(radius * 0.62, color, { at: move(at, Math.cos(a) * radius * 0.7, Math.sin(a) * radius * 0.7), size: [1, 1, 0.45] }, 8);
  });
  b.ball(radius * 0.34, heart, { at: move(at, 0, 0, radius * 0.25) }, 7);
};

// =============================================================================
// 足もと
// =============================================================================

const drawCloud = (b: ModelBuilder, colors: [string, string] = ['#ffffff', '#eef2fb']) => {
  range(9).forEach(i => {
    const [x, , z] = around((i / 9) * TAU, 0.44);
    b.ball(0.2 + (i % 3) * 0.035, colors[i % 2] as string, { at: [x * 1.25, 0.13 + (i % 2) * 0.03, z * 0.85], size: [1.15, 0.72, 1], ground: true }, 12);
  });
  b.ball(0.46, colors[0], { at: [0, 0.14, 0], size: [1.15, 0.42, 0.9], ground: true }, 16);
};

const BASES: Record<NonNullable<KamiLook['base']>, (b: ModelBuilder) => void> = {
  cloud: b => drawCloud(b),
  wave: b => {
    drawCloud(b, ['#8fd3de', '#6fc0d2']);
    [-1, 1].forEach(s => {
      tube(b, [[s * 0.3, 0.12, 0.34], [s * 0.6, 0.2, 0.26], [s * 0.76, 0.38, 0.16], [s * 0.66, 0.52, 0.14], [s * 0.54, 0.44, 0.16]], 0.055, '#e9fafb');
      range(3).forEach(i => b.ball(0.035 + i * 0.01, '#ffffff', { at: [s * (0.42 + i * 0.13), 0.55 + (i % 2) * 0.08, 0.2] }, 7));
    });
  },
  flame: b => {
    drawCloud(b, ['#ffe2b4', '#ffcf8a']);
    range(9).forEach(i => {
      const [x, , z] = around((i / 9) * TAU + 0.2, 0.54);
      const tall = 0.3 + (i % 3) * 0.1;
      b.add(new THREE.ConeGeometry(0.085, tall, 9), '#ff8a3a', { at: [x * 1.2, 0.2 + tall / 2, z * 0.8], glow: true, smooth: true });
      b.add(new THREE.ConeGeometry(0.045, tall * 0.6, 8), '#ffe07a', { at: [x * 1.24, 0.2 + tall * 0.3, z * 0.84 + 0.02], glow: true, smooth: true });
    });
  },
  blossom: b => {
    drawCloud(b, ['#fff4f7', '#ffe3ea']);
    range(8).forEach(i => {
      const [x, , z] = around((i / 8) * TAU + 0.3, 0.56);
      petal(b, [x * 1.15, 0.27 + (i % 2) * 0.05, z * 0.82 + 0.08], 0.075, i % 2 ? '#f8a9bf' : '#fff0f4');
    });
  },
  leaf: b => {
    drawCloud(b);
    range(10).forEach(i => {
      const a = (i / 10) * TAU;
      const [x, , z] = around(a, 0.54);
      b.ball(0.13, i % 2 ? '#86b854' : '#a5cc6a', { at: [x * 1.18, 0.29, z * 0.85], size: [0.42, 1.25, 0.2], turn: [Math.sin(a) * 0.5, 0, Math.cos(a) * -0.6] }, 8);
    });
  },
  rock: b => {
    const random = createRandom(8);
    drawCloud(b);
    range(6).forEach(i => {
      const [x, , z] = around((i / 6) * TAU + 0.4, 0.42);
      b.blob(0.2, i % 2 ? '#9b9a94' : '#b3b0a6', random, { at: [x * 1.15, 0.24, z * 0.8] });
    });
  }
};

// =============================================================================
// 体
// =============================================================================

const drawRobe = (b: ModelBuilder, { figure, robe, under, accent, hold }: KamiLook) => {
  const isGoddess = figure === 'goddess';
  // 裾の広い装束。下から、裏地、表、帯
  const lathe = (points: Array<[number, number]>, color: string) =>
    b.add(new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), 28), color, { smooth: true, size: [1, 1, 0.84] });
  lathe(isGoddess ? [[0.43, 0.22], [0.4, 0.32], [0.29, 0.6], [0.2, 0.86]] : [[0.38, 0.22], [0.37, 0.34], [0.33, 0.56], [0.22, 0.84]], under);
  lathe(isGoddess ? [[0.4, 0.34], [0.33, 0.54], [0.24, 0.8], [0.225, 0.98], [0.15, 1.13], [0.07, 1.17]] : [[0.36, 0.46], [0.32, 0.62], [0.265, 0.82], [0.255, 1.0], [0.17, 1.13], [0.07, 1.17]], robe);
  b.add(new THREE.TorusGeometry(isGoddess ? 0.236 : 0.27, 0.03, 8, 28), accent, { at: [0, 0.82, 0], turn: [Math.PI / 2, 0, 0], size: [1, 1.6, 0.86], smooth: true });
  // 前の合わせ
  [-1, 1].forEach(s => b.limb([s * 0.1, 1.15, 0.1], [s * -0.035, 0.86, 0.235], 0.026, 0.026, under));
  b.limb([-0.035, 0.86, 0.23], [-0.05, 0.42, isGoddess ? 0.31 : 0.29], 0.014, 0.02, accent);
  [-1, 1].forEach(s => b.limb([s * 0.02, 0.81, 0.25], [s * 0.075, 0.55, 0.32], 0.02, 0.026, accent));

  // 大きな袖と手
  [-1, 1].forEach(s => {
    // 岩を持ち上げる腕は、持ち物の側で描く
    if (s < 0 && hold === 'rock') return;
    const elbow: Vec3 = [s * 0.32, 0.86, 0.1];
    const hand: Vec3 = [s * -HAND[0], HAND[1], HAND[2]];
    b.limb([s * 0.15, 1.07, 0], elbow, 0.085, 0.11, robe);
    b.ball(0.112, robe, { at: elbow }, 12);
    b.limb(elbow, move(hand, 0, 0, -0.03), 0.11, 0.105, robe);
    b.ball(0.105, robe, { at: move(hand, s * 0.01, -0.13, -0.06), size: [0.6, 1.5, 1.1] }, 12);
    b.ball(0.088, under, { at: move(hand, 0, -0.02, -0.005), size: [0.9, 0.95, 0.65] }, 12);
    b.ball(0.056, SKIN, { at: move(hand, 0, 0, 0.045) }, 10);
  });
  // 勾玉の首飾り
  range(9).forEach(i => {
    const t = i / 8 - 0.5;
    const isMain = i === 4;
    b.ball(isMain ? 0.032 : 0.019, isMain ? '#4fb08a' : i % 2 ? WHITE : accent, { at: [t * 0.3, 1.075 - Math.cos(t * Math.PI) * 0.1, 0.17 + Math.cos(t * Math.PI) * 0.075] }, 8);
  });
};

/** 肩から頭の後ろへ、風にふくらむ薄布 */
const drawScarf = (b: ModelBuilder, color: string) => {
  const curve = new THREE.CatmullRomCurve3(([
    [-0.86, 0.5, 0.12], [-0.68, 0.62, 0.2], [-0.52, 0.86, 0.12], [-0.47, 1.12, -0.08], [-0.56, 1.45, -0.26], [-0.4, 1.8, -0.34], [0, 1.93, -0.36],
    [0.4, 1.8, -0.34], [0.56, 1.45, -0.26], [0.47, 1.12, -0.08], [0.52, 0.86, 0.12], [0.68, 0.62, 0.2], [0.86, 0.5, 0.12]
  ] as Vec3[]).map(point => new THREE.Vector3(...point)));
  const front = new THREE.Vector3(0, 0, 1);
  const point = (u: number, v: number): Vec3 => {
    const across = curve.getTangent(u).cross(front).normalize();
    // 端ほど細く、頭の上で広がる
    const width = 0.045 + Math.sin(u * Math.PI) * 0.075;
    const { x, y, z } = curve.getPoint(u).addScaledVector(across, (v - 0.5) * width);
    return [x, y, z + Math.sin(u * 26) * 0.02 + (v - 0.5) * Math.cos(u * 19) * 0.09];
  };
  const pale = `#${new THREE.Color(color).lerp(new THREE.Color(WHITE), 0.45).getHexString()}`;
  b.sheet((u, v) => point(u, v), 48, 1, [pale, pale], { snow: false });
  b.sheet((u, v) => point(1 - u, v), 48, 1, [color, color], { snow: false });
};

const drawFace = (b: ModelBuilder, { hair, figure, hasNose }: KamiLook) => {
  const [x, y, z] = HEAD;
  b.cylinder(0.07, 0.08, 0.12, SKIN, { at: [0, 1.15, 0] }, 12);
  b.ball(0.29, SKIN, { at: HEAD, size: [1.04, 0.97, 0.94] }, 24);
  const isElder = hair === 'elder';
  [-1, 1].forEach(s => {
    // 静かに伏せた目
    const arc = new THREE.TorusGeometry(0.05, 0.0125, 6, 12, Math.PI);
    b.add(arc, INK, { at: [x + s * 0.112, y - 0.015, z + 0.252], turn: [0, s * 0.4, Math.PI], smooth: true });
    if (figure === 'goddess') b.limb([x + s * 0.158, y - 0.018, z + 0.235], [x + s * 0.19, y + 0.008, z + 0.212], 0.01, 0.005, INK);
    b.ball(0.036, '#ffb3a4', { at: [x + s * 0.175, y - 0.085, z + 0.213], size: [1.25, 0.8, 0.35] }, 8);
    b.limb([x + s * 0.075, y + 0.075, z + 0.262], [x + s * 0.155, y + 0.078, z + 0.228], isElder ? 0.026 : 0.011, isElder ? 0.016 : 0.007, isElder ? SILVER : HAIR);
    b.ball(0.05, SKIN, { at: [x + s * 0.292, y - 0.02, z], size: [0.6, 1, 0.8] }, 8);
  });
  if (hasNose) b.limb([0, y - 0.05, z + 0.25], [-0.03, y - 0.02, z + 0.62], 0.05, 0.034, '#f0937a');
  else b.ball(0.02, '#f8c6b2', { at: [0, y - 0.058, z + 0.273] }, 7);
  b.add(new THREE.TorusGeometry(0.034, 0.009, 5, 10, Math.PI), '#c9564c', { at: [0, y - 0.112, z + 0.247], turn: [0, 0, Math.PI], smooth: true });
};

/** 頭を包む髪。前は額を残す */
const drawCap = (b: ModelBuilder, color: string) => {
  b.add(new THREE.SphereGeometry(0.318, 24, 16, 0, TAU, 0, Math.PI * 0.52), color, { at: move(HEAD, 0, 0.005, -0.022), turn: [-0.32, 0, 0], size: [1.04, 1, 0.97], smooth: true });
  b.ball(0.305, color, { at: move(HEAD, 0, -0.015, -0.062), size: [1.03, 0.97, 0.87] }, 18);
};

const HAIRS: Record<KamiHair, (b: ModelBuilder, look: KamiLook) => void> = {
  // 左右の耳もとで輪に結う、古代の結い方
  mizura: (b, { accent }) => {
    drawCap(b, HAIR);
    [-1, 1].forEach(s => {
      b.ball(0.1, HAIR, { at: move(HEAD, s * 0.33, -0.04, 0.02), size: [0.72, 1.35, 0.8] }, 12);
      b.ball(0.075, HAIR, { at: move(HEAD, s * 0.335, -0.2, 0.03), size: [0.8, 1.1, 0.8] }, 10);
      b.add(new THREE.TorusGeometry(0.052, 0.02, 7, 14), accent, { at: move(HEAD, s * 0.335, -0.125, 0.025), turn: [Math.PI / 2, 0, 0], smooth: true });
      b.limb(move(HEAD, 0, 0.3, 0.05), move(HEAD, s * 0.22, 0.12, 0.215), 0.05, 0.03, HAIR);
    });
  },
  long: b => {
    drawCap(b, HAIR);
    b.add(new THREE.CapsuleGeometry(0.235, 0.6, 8, 20), HAIR, { at: [0, 0.98, -0.2], size: [1, 1, 0.48], smooth: true });
    [-1, 1].forEach(s => {
      tube(b, [move(HEAD, s * 0.03, 0.29, 0.09), move(HEAD, s * 0.19, 0.17, 0.21), move(HEAD, s * 0.285, -0.04, 0.13), move(HEAD, s * 0.27, -0.32, 0.12), [s * 0.25, 0.86, 0.14]], 0.045, HAIR);
      b.add(new THREE.TorusGeometry(0.048, 0.016, 6, 12), WHITE, { at: [s * 0.266, 1.0, 0.128], turn: [Math.PI / 2, 0, 0], smooth: true });
    });
  },
  // 冠と、後ろへ垂れる纓
  court: b => {
    drawCap(b, HAIR);
    const black = '#25222c';
    b.cylinder(0.25, 0.285, 0.13, black, { at: move(HEAD, 0, 0.225, -0.02) }, 24);
    b.cylinder(0.1, 0.12, 0.24, black, { at: move(HEAD, 0, 0.37, -0.12), size: [1, 1, 0.75] }, 14);
    b.limb(move(HEAD, -0.24, 0.29, -0.12), move(HEAD, 0.24, 0.29, -0.12), 0.014, 0.014, GOLD);
    tube(b, [move(HEAD, 0, 0.42, -0.2), move(HEAD, 0, 0.47, -0.35), move(HEAD, 0, 0.2, -0.44), move(HEAD, 0, -0.2, -0.4)], 0.06, black);
  },
  eboshi: b => {
    drawCap(b, HAIR);
    const black = '#2a2734';
    // 先を後ろへ折った、柔らかい烏帽子
    b.cylinder(0.165, 0.27, 0.24, black, { at: move(HEAD, 0, 0.28, -0.05), turn: [-0.22, 0, 0], size: [1, 1, 0.8] }, 20);
    b.ball(0.168, black, { at: move(HEAD, 0, 0.4, -0.1), size: [0.98, 0.75, 1.05] }, 16);
    b.ball(0.11, black, { at: move(HEAD, 0, 0.4, -0.27), size: [0.85, 0.7, 1.2] }, 12);
    b.add(new THREE.TorusGeometry(0.267, 0.02, 7, 26), GOLD, { at: move(HEAD, 0, 0.175, -0.025), turn: [Math.PI / 2 - 0.12, 0, 0], size: [1, 1, 0.86], smooth: true });
  },
  // 白い髪とひげの翁
  elder: b => {
    drawCap(b, SILVER);
    b.ball(0.095, SILVER, { at: move(HEAD, 0, 0.35, -0.05), size: [1, 1.15, 1] }, 12);
    b.add(new THREE.TorusGeometry(0.06, 0.022, 7, 14), GOLD, { at: move(HEAD, 0, 0.285, -0.045), turn: [Math.PI / 2, 0, 0], smooth: true });
    b.add(new THREE.ConeGeometry(0.115, 0.42, 14), SILVER, { at: move(HEAD, 0, -0.36, 0.2), turn: [Math.PI - 0.12, 0, 0], size: [1, 1, 0.6], smooth: true });
    [-1, 1].forEach(s => {
      tube(b, [move(HEAD, 0, -0.082, 0.272), move(HEAD, s * 0.075, -0.1, 0.265), move(HEAD, s * 0.13, -0.19, 0.225)], 0.024, WHITE);
      b.ball(0.085, SILVER, { at: move(HEAD, s * 0.28, -0.12, 0.02), size: [0.7, 1.7, 0.9] }, 10);
    });
  },
  // 風に逆立つ髪
  wild: (b, { accent }) => {
    drawCap(b, '#443039');
    const random = createRandom(6);
    range(26).forEach(i => {
      // 額を残して、頭ぜんたいから跳ねる
      const a = Math.PI * 1.02 + (i / 25) * Math.PI * 0.96;
      const lift = [0.25, 0.75, 1.25][i % 3] as number;
      const out = new THREE.Vector3(Math.cos(a) * Math.cos(lift), Math.sin(lift), Math.sin(a) * Math.cos(lift) * 0.9);
      const from = out.clone().multiplyScalar(0.23);
      const tip = out.clone().add(new THREE.Vector3(Math.sign(out.x) * 0.15, -0.12 + random() * 0.3, -0.15)).normalize().multiplyScalar(0.46 + random() * 0.08);
      b.limb(move(HEAD, from.x, from.y, from.z - 0.04), move(HEAD, tip.x, tip.y, tip.z - 0.04), 0.1, 0.008, i % 4 ? '#443039' : '#5b404a');
    });
    [-1, 0, 1].forEach(i => b.limb(move(HEAD, i * 0.09, 0.27, 0.06), move(HEAD, i * 0.2 + 0.03, 0.39 - Math.abs(i) * 0.05, 0.2), 0.075, 0.008, '#443039'));
    range(5).forEach(i => b.limb(move(HEAD, (i - 2) * 0.09, 0.05, -0.26), [(i - 2) * 0.13, 1.0 - (i % 2) * 0.08, -0.36], 0.08, 0.02, '#443039'));
    b.add(new THREE.TorusGeometry(0.302, 0.021, 7, 28), accent, { at: move(HEAD, 0, 0.13, -0.02), turn: [Math.PI / 2 - 0.1, 0, 0], size: [1, 1, 0.95], smooth: true });
  }
};

const CROWNS: Record<KamiCrown, Draw> = {
  gold: b => {
    b.add(new THREE.TorusGeometry(0.275, 0.022, 7, 28), GOLD, { at: move(HEAD, 0, 0.175, 0), turn: [Math.PI / 2 - 0.12, 0, 0], size: [1, 1, 0.95], smooth: true });
    range(5).forEach(i => {
      const a = Math.PI / 2 + (i - 2) * 0.42;
      const tall = 0.2 - Math.abs(i - 2) * 0.04;
      const [x, , z] = around(a, 0.268);
      b.limb(move(HEAD, x, 0.18, z), move(HEAD, x * 1.1, 0.18 + tall, z * 1.02), 0.026, 0.006, GOLD);
      b.ball(0.022, i === 2 ? RED : WHITE, { at: move(HEAD, x * 1.06, 0.2, z * 1.09) }, 7);
    });
  },
  sun: (b, look) => {
    CROWNS.gold(b, look);
    const center = move(HEAD, 0, 0.2, -0.34);
    b.cylinder(0.4, 0.4, 0.025, '#ffd45e', { at: center, turn: [Math.PI / 2, 0, 0], glow: true }, 40);
    range(16).forEach(i => {
      const a = (i / 16) * TAU;
      const long = i % 2 ? 0.62 : 0.7;
      b.limb(move(center, Math.cos(a) * 0.44, Math.sin(a) * 0.44), move(center, Math.cos(a) * long, Math.sin(a) * long), 0.028, 0.006, i % 2 ? '#ffb84a' : '#ffe08a', { glow: true });
    });
  },
  moon: b => {
    // 頭の上に浮かぶ三日月
    const arc = new THREE.Shape();
    arc.absarc(0, 0, 0.27, Math.PI * 0.86, Math.PI * 2.14, false);
    arc.absarc(0, 0.12, 0.262, Math.PI * 1.98, Math.PI * 1.02, true);
    const geometry = new THREE.ExtrudeGeometry(arc, { depth: 0.04, bevelEnabled: false, curveSegments: 28 });
    b.add(geometry, '#fff0a8', { at: move(HEAD, 0, 0.62, -0.06), glow: true });
    [[-0.46, 0.4], [0.5, 0.5], [0.04, 0.72]].forEach(([x, y], i) => b.add(new THREE.OctahedronGeometry(0.03 + (i % 2) * 0.016), '#fff6cf', { at: move(HEAD, x as number, y as number, -0.1), glow: true }));
  },
  flower: (b, { accent, robe }) => {
    [[-0.22, 0.2, 0.16, 0.1], [-0.08, 0.275, 0.17, 0.075], [-0.3, 0.07, 0.12, 0.07], [0.2, 0.225, 0.15, 0.07]].forEach(([x, y, z, r], i) =>
      petal(b, move(HEAD, x as number, y as number, z as number), r as number, i % 2 ? WHITE : i === 0 ? accent : robe === '#eef3fa' ? '#ffd3da' : robe));
    range(3).forEach(i => b.ball(0.022, GOLD, { at: move(HEAD, -0.31, -0.05 - i * 0.06, 0.13) }, 7));
  },
  shell: b => {
    range(5).forEach(i => {
      const a = (i - 2) * 0.32;
      b.ball(0.09, i % 2 ? '#ffd9cf' : '#ff9f8a', { at: move(HEAD, Math.sin(a) * 0.09, 0.3 + Math.cos(a) * 0.06, 0.12), size: [0.36, 1, 0.3], turn: [0, 0, -a] }, 9);
    });
    [-1, 1].forEach(s => {
      // 枝分かれする珊瑚
      b.limb(move(HEAD, s * 0.17, 0.24, 0.04), move(HEAD, s * 0.33, 0.44, 0), 0.026, 0.014, '#f0705e');
      b.limb(move(HEAD, s * 0.25, 0.34, 0.02), move(HEAD, s * 0.25, 0.48, 0.02), 0.018, 0.01, '#f0705e');
      b.ball(0.026, WHITE, { at: move(HEAD, s * 0.12, 0.265, 0.17) }, 8);
    });
  },
  leaf: (b, { accent }) => range(11).forEach(i => {
    const a = Math.PI / 2 + (i - 5) * 0.36;
    const [x, , z] = around(a, 0.285);
    b.ball(0.07, i % 2 ? '#7fae4a' : '#a5cc6a', { at: move(HEAD, x, 0.16 + (i % 2) * 0.03, z * 0.95), size: [0.42, 1.2, 0.35], turn: [0.3, 0, Math.cos(a) * -0.8] }, 8);
    if (i % 3 === 1) b.ball(0.026, accent, { at: move(HEAD, x * 1.05, 0.13, z * 1.03) }, 7);
  })
};

// =============================================================================
// 持ち物。右手に持つ（向かって左）
// =============================================================================

const [HX, HY, HZ] = HAND;
const FRONT_Z = HZ + 0.07;

const drawRice = (b: ModelBuilder) => {
  // 実って垂れる稲の束
  range(7).forEach(i => {
    const lean = (i - 3) / 3;
    const y = HY + 0.4 - Math.abs(lean) * 0.07;
    const x = HX - 0.05 + lean * 0.1;
    b.limb([HX, HY - 0.18, FRONT_Z], [x, y, FRONT_Z], 0.009, 0.008, i % 2 ? '#c5b255' : '#9fae4c');
    range(7).forEach(k => {
      const t = k / 6;
      const side = lean < 0.2 ? -1 : 1;
      b.ball(0.027 - t * 0.006, (i + k) % 2 ? '#f5cf57' : '#dda92f', { at: [x + side * t * 0.15 + (k % 2) * 0.012, y + Math.sin(t * 2.6) * 0.075 - t * 0.09, FRONT_Z + 0.01 + (k % 2) * 0.014], size: [1, 1.2, 1] }, 7);
    });
  });
  b.ball(0.034, RED, { at: [HX, HY + 0.12, FRONT_Z], size: [1.2, 0.6, 1] }, 9);
};

const HOLDS: Record<KamiHold, Draw> = {
  mirror: b => {
    const at: Vec3 = [0, 0.86, 0.43];
    b.cylinder(0.17, 0.17, 0.03, GOLD, { at, turn: [Math.PI / 2, 0, 0] }, 28);
    b.cylinder(0.138, 0.138, 0.036, '#eaf6ff', { at: move(at, 0, 0, 0.004), turn: [Math.PI / 2, 0, 0], glow: true }, 28);
    b.limb([HX, HY - 0.02, HZ + 0.05], [-0.12, 0.72, 0.4], 0.03, 0.025, GOLD);
    b.limb([-HX, HY - 0.02, HZ + 0.05], [0.12, 0.72, 0.4], 0.03, 0.025, GOLD);
  },
  rice: drawRice,
  sword: b => {
    // 柄を握り、刃を上へ立てる
    b.box(0.052, 0.72, 0.02, STEEL, { at: [HX, HY + 0.5, FRONT_Z] });
    b.add(new THREE.ConeGeometry(0.036, 0.12, 4), STEEL, { at: [HX, HY + 0.92, FRONT_Z], turn: [0, Math.PI / 4, 0], size: [1, 1, 0.4] });
    b.box(0.17, 0.035, 0.05, GOLD, { at: [HX, HY + 0.12, FRONT_Z] });
    b.cylinder(0.024, 0.024, 0.2, '#7a2f2a', { at: [HX, HY, FRONT_Z] }, 9);
    b.add(new THREE.TorusGeometry(0.04, 0.014, 7, 14), GOLD, { at: [HX, HY - 0.14, FRONT_Z], smooth: true });
  },
  staff: b => {
    b.limb([HX - 0.01, 0.2, FRONT_Z], [HX, HY + 0.62, FRONT_Z], 0.024, 0.02, WOOD);
    tube(b, [[HX, HY + 0.6, FRONT_Z], [HX - 0.02, HY + 0.76, FRONT_Z], [HX + 0.1, HY + 0.82, FRONT_Z], [HX + 0.13, HY + 0.7, FRONT_Z], [HX + 0.05, HY + 0.66, FRONT_Z]], 0.024, WOOD);
    b.ball(0.02, RED, { at: [HX, HY + 0.52, FRONT_Z], size: [1.6, 0.8, 1.6] }, 8);
  },
  rod: b => {
    tube(b, [[HX + 0.03, HY - 0.16, FRONT_Z], [HX - 0.06, HY + 0.3, FRONT_Z], [HX - 0.2, HY + 0.72, FRONT_Z], [HX - 0.42, HY + 0.94, FRONT_Z]], 0.014, '#c9a24f');
    b.limb([HX - 0.42, HY + 0.94, FRONT_Z], [HX - 0.44, HY + 0.02, FRONT_Z], 0.004, 0.004, WHITE);
  },
  biwa: b => {
    const lute = b.fresh();
    lute.ball(0.2, '#b9743c', { size: [0.95, 1.2, 0.34] }, 18);
    lute.ball(0.19, '#e6b06a', { at: [0, 0, 0.022], size: [0.9, 1.14, 0.3] }, 18);
    lute.limb([0, 0.18, 0.01], [0, 0.5, 0.01], 0.034, 0.024, '#7d4a2c');
    lute.limb([0, 0.5, 0.01], [0, 0.57, -0.07], 0.026, 0.02, '#7d4a2c');
    range(4).forEach(i => lute.limb([(i - 1.5) * 0.022, -0.13, 0.085], [(i - 1.5) * 0.01, 0.48, 0.04], 0.003, 0.003, WHITE));
    lute.box(0.12, 0.024, 0.03, INK, { at: [0, -0.12, 0.076] });
    const slanted = b.fresh();
    lute.chunks.forEach(chunk => {
      const geometry = chunk.geometry.translate(...chunk.at).rotateZ(0.95);
      slanted.chunks.push({ ...chunk, geometry, at: [0, 0, 0] });
    });
    b.graft(slanted, { at: [0.1, 0.8, 0.4] });
  },
  mallet: b => {
    b.limb([HX, HY - 0.12, FRONT_Z], [HX, HY + 0.22, FRONT_Z], 0.022, 0.022, WOOD);
    b.cylinder(0.105, 0.105, 0.26, '#d59a4a', { at: [HX, HY + 0.29, FRONT_Z], turn: [0, 0, Math.PI / 2] }, 18);
    [-1, 0, 1].forEach(s => b.add(new THREE.TorusGeometry(0.106, 0.014, 6, 20), GOLD, { at: [HX + s * 0.115, HY + 0.29, FRONT_Z], turn: [0, Math.PI / 2, 0], smooth: true }));
    b.ball(0.05, '#4fb08a', { at: [HX, HY + 0.29, FRONT_Z + 0.1], size: [1, 1, 0.4] }, 9);
  },
  bow: b => {
    // 上が長い和弓
    tube(b, [[HX + 0.1, HY - 0.52, FRONT_Z], [HX - 0.02, HY - 0.36, FRONT_Z], [HX - 0.03, HY, FRONT_Z], [HX - 0.09, HY + 0.4, FRONT_Z], [HX + 0.02, HY + 0.72, FRONT_Z], [HX + 0.1, HY + 0.8, FRONT_Z]], 0.018, '#8d3b2c');
    b.limb([HX + 0.1, HY - 0.52, FRONT_Z], [HX + 0.1, HY + 0.8, FRONT_Z], 0.004, 0.004, WHITE);
    // 背の矢
    range(3).forEach(i => {
      const x = 0.2 + i * 0.07;
      b.limb([x - 0.12, 0.85, -0.3], [x, 1.62 - i * 0.04, -0.3], 0.011, 0.011, WOOD);
      b.box(0.05, 0.13, 0.014, i % 2 ? RED : WHITE, { at: [x - 0.012, 1.55 - i * 0.04, -0.3], turn: [0, 0, -0.15] });
    });
  },
  shaku: b => {
    b.box(0.085, 0.42, 0.018, '#e2bd84', { at: [0, 0.98, 0.42], turn: [0.12, 0, 0] });
    [-1, 1].forEach(s => {
      b.limb([s * -HX, HY, HZ], [s * 0.05, 0.83, 0.4], 0.075, 0.06, SKIN);
    });
  },
  fan: b => {
    const at: Vec3 = [HX - 0.02, HY + 0.05, FRONT_Z];
    range(9).forEach(i => {
      const a = Math.PI / 2 + (i - 4) * 0.2;
      b.limb(at, move(at, Math.cos(a) * 0.33, Math.sin(a) * 0.33, (i % 2) * 0.014), 0.012, 0.055, i % 2 ? GOLD : WHITE, { size: [1, 1, 1] });
    });
    b.ball(0.055, RED, { at: move(at, 0, 0.23, 0.045), size: [1, 1, 0.35] }, 12);
  },
  spear: b => {
    b.limb([HX, 0.18, FRONT_Z], [HX, HY + 0.72, FRONT_Z], 0.021, 0.021, WOOD);
    b.add(new THREE.ConeGeometry(0.06, 0.26, 4), STEEL, { at: [HX, HY + 0.86, FRONT_Z], size: [1, 1, 0.4] });
    b.ball(0.045, RED, { at: [HX, HY + 0.69, FRONT_Z], size: [1, 1.2, 1] }, 9);
    range(3).forEach(i => b.ball(0.026, WHITE, { at: [HX + (i - 1) * 0.034, HY + 0.62 - (i % 2) * 0.03, FRONT_Z + 0.02] }, 7));
  },
  branch: b => {
    const curve: Vec3[] = [[HX + 0.04, HY - 0.16, FRONT_Z], [HX - 0.02, HY + 0.16, FRONT_Z], [HX - 0.13, HY + 0.42, FRONT_Z], [HX - 0.1, HY + 0.68, FRONT_Z]];
    tube(b, curve, 0.017, '#7b5240');
    b.limb([HX - 0.07, HY + 0.3, FRONT_Z], [HX + 0.08, HY + 0.52, FRONT_Z], 0.014, 0.008, '#7b5240');
    [[-0.1, 0.7, 0.085], [-0.15, 0.5, 0.075], [0.08, 0.53, 0.08], [-0.06, 0.34, 0.06], [0.02, 0.41, 0.05], [-0.2, 0.62, 0.05]].forEach(([x, y, r], i) =>
      petal(b, [HX + (x as number), HY + (y as number), FRONT_Z + 0.03], r as number, i % 3 === 1 ? '#fff0f4' : '#f8a9bf'));
  },
  jewel: b => {
    const at: Vec3 = [0, 0.93, 0.44];
    b.ball(0.115, '#d8f3ff', { at, glow: true }, 20);
    b.ball(0.05, '#ffffff', { at: move(at, -0.035, 0.04, 0.08), glow: true }, 10);
    [-1, 1].forEach(s => b.limb([s * -HX, HY, HZ + 0.02], [s * 0.08, 0.83, 0.42], 0.06, 0.05, SKIN));
  },
  comb: b => {
    const at: Vec3 = [HX, HY + 0.16, FRONT_Z];
    b.add(new THREE.TorusGeometry(0.115, 0.038, 8, 18, Math.PI), '#c0693a', { at, size: [1, 1, 0.6], smooth: true });
    range(9).forEach(i => b.limb(move(at, (i - 4) * 0.026, 0.07), move(at, (i - 4) * 0.028, -0.09), 0.009, 0.005, '#c0693a'));
    petal(b, move(at, 0, 0.115, 0.03), 0.034, WHITE);
  },
  bells: b => {
    b.limb([HX, HY - 0.16, FRONT_Z], [HX, HY + 0.44, FRONT_Z], 0.018, 0.013, GOLD);
    [[3, 0.42, 0.06], [5, 0.29, 0.1], [7, 0.15, 0.14]].forEach(([count, y, r]) => range(count as number).forEach(i => {
      const [x, , z] = around((i / (count as number)) * TAU, r as number);
      b.ball(0.036, i % 2 ? GOLD : '#f7d777', { at: [HX + x, HY + (y as number), FRONT_Z + z] }, 9);
    }));
    ['#d8432f', '#3f8f6a', '#f0c24a', '#fdf9f0', '#6a5aa8'].forEach((color, i) =>
      tube(b, [[HX, HY - 0.15, FRONT_Z], [HX - 0.06 + i * 0.03, HY - 0.32, FRONT_Z + 0.03], [HX - 0.12 + i * 0.055, HY - 0.52, FRONT_Z + 0.01]], 0.013, color));
  },
  bowl: b => {
    const at: Vec3 = [0, 0.86, 0.43];
    b.add(new THREE.SphereGeometry(0.15, 20, 10, 0, TAU, Math.PI / 2, Math.PI / 2), '#b8372a', { at: move(at, 0, 0.06), size: [1, 0.85, 1], smooth: true });
    b.cylinder(0.05, 0.065, 0.04, '#b8372a', { at: move(at, 0, -0.07) }, 14);
    b.ball(0.135, WHITE, { at: move(at, 0, 0.06), size: [1, 0.55, 1] }, 16);
    [-1, 1].forEach(s => b.limb([s * -HX, HY, HZ + 0.02], [s * 0.13, 0.82, 0.42], 0.06, 0.05, SKIN));
  },
  torch: b => {
    b.limb([HX, HY - 0.24, FRONT_Z], [HX, HY + 0.3, FRONT_Z], 0.024, 0.04, WOOD);
    b.ball(0.12, '#ff8a3a', { at: [HX, HY + 0.42, FRONT_Z], size: [0.9, 1.25, 0.9], glow: true }, 14);
    b.add(new THREE.ConeGeometry(0.085, 0.26, 12), '#ff8a3a', { at: [HX, HY + 0.6, FRONT_Z], glow: true, smooth: true });
    b.ball(0.07, '#ffe58a', { at: [HX, HY + 0.4, FRONT_Z + 0.055], size: [0.9, 1.3, 0.9], glow: true }, 12);
  },
  rock: (b, look) => {
    // 片手で頭の上へ持ち上げた岩
    const random = createRandom(5);
    b.limb([-0.2, 1.05, 0.02], [-0.46, 1.42, 0.06], 0.12, 0.1, look.robe);
    b.limb([-0.44, 1.38, 0.06], [-0.48, 1.6, 0.07], 0.055, 0.05, SKIN);
    b.blob(0.3, '#a9a69c', random, { at: [-0.5, 1.86, 0.05], size: [1.15, 0.85, 1] });
    b.blob(0.11, '#7da155', random, { at: [-0.42, 2.06, 0.1], size: [1.5, 0.4, 1.2] });
  },
  sapling: b => {
    b.ball(0.075, '#8a6240', { at: [HX, HY + 0.05, FRONT_Z] }, 12);
    b.limb([HX, HY + 0.08, FRONT_Z], [HX - 0.01, HY + 0.34, FRONT_Z], 0.017, 0.012, '#7b5a3c');
    [[0, 0.44, 0.13], [-0.1, 0.34, 0.09], [0.09, 0.36, 0.095]].forEach(([x, y, r], i) => b.ball(r as number, i ? '#7fb04c' : '#9acb5e', { at: [HX + (x as number), HY + (y as number), FRONT_Z] }, 12));
  },
  scroll: b => {
    const at: Vec3 = [0, 0.9, 0.42];
    b.box(0.3, 0.22, 0.008, '#fbf2d8', { at });
    [-1, 1].forEach(s => {
      b.cylinder(0.03, 0.03, 0.27, '#f3e2b4', { at: move(at, s * 0.16, 0) }, 12);
      [-1, 1].forEach(k => b.ball(0.026, '#7a2f2a', { at: move(at, s * 0.16, k * 0.15) }, 8));
      b.limb([s * -HX, HY, HZ + 0.03], move(at, s * 0.18, -0.03, 0), 0.055, 0.05, SKIN);
    });
    range(5).forEach(i => b.box(0.011, 0.13 - (i % 2) * 0.03, 0.004, INK, { at: move(at, 0.1 - i * 0.05, 0.01, 0.008) }));
  },
  thread: b => {
    // 両手の間に渡した赤い糸
    tube(b, [[HX, HY + 0.05, FRONT_Z + 0.03], [-0.18, HY - 0.05, 0.45], [-0.05, HY + 0.02, 0.48], [0.05, HY + 0.02, 0.48], [0.18, HY - 0.05, 0.45], [-HX, HY + 0.05, FRONT_Z + 0.03]], 0.014, '#e0344c');
    [-1, 1].forEach(s => b.add(new THREE.TorusGeometry(0.066, 0.016, 7, 18), '#e0344c', { at: [s * 0.07, HY + 0.055, 0.48], turn: [0, 0, s * 0.5], size: [1.2, 0.8, 1], smooth: true }));
    [-1, 1].forEach(s => tube(b, [[s * 0.02, HY + 0.01, 0.485], [s * 0.06, HY - 0.12, 0.49], [s * 0.05, HY - 0.24, 0.48]], 0.013, '#e0344c'));
  },
  gourd: b => {
    b.ball(0.105, '#d98f3f', { at: [HX, HY - 0.02, FRONT_Z + 0.03] }, 14);
    b.ball(0.068, '#e2a052', { at: [HX, HY + 0.13, FRONT_Z + 0.03] }, 12);
    b.cylinder(0.018, 0.026, 0.07, '#7b5a3c', { at: [HX, HY + 0.22, FRONT_Z + 0.03] }, 9);
    b.add(new THREE.TorusGeometry(0.05, 0.016, 7, 14), RED, { at: [HX, HY + 0.075, FRONT_Z + 0.03], turn: [Math.PI / 2, 0, 0], smooth: true });
  },
  hammer: b => {
    b.limb([HX, HY - 0.16, FRONT_Z], [HX, HY + 0.34, FRONT_Z], 0.022, 0.022, WOOD);
    b.box(0.26, 0.13, 0.13, '#6c7480', { at: [HX - 0.02, HY + 0.38, FRONT_Z] });
    b.box(0.05, 0.142, 0.142, GOLD, { at: [HX - 0.02, HY + 0.38, FRONT_Z] });
    range(4).forEach(i => b.add(new THREE.OctahedronGeometry(0.02 + (i % 2) * 0.012), '#ffd45e', { at: [HX - 0.2 - (i % 2) * 0.09, HY + 0.3 + i * 0.09, FRONT_Z], glow: true }));
  }
};

// =============================================================================
// そばにいるもの
// =============================================================================

/** えびすさまの鯛 */
const drawBream: (b: ModelBuilder) => void = b => {
  b.ball(0.3, '#e8604c', { at: [0, 0.42, 0], size: [1.25, 0.86, 0.42] }, 18);
  b.ball(0.27, '#ffd9c8', { at: [0, 0.35, 0.012], size: [1.1, 0.7, 0.42] }, 16);
  b.add(new THREE.ConeGeometry(0.22, 0.32, 3), '#d8432f', { at: [0.47, 0.44, 0], turn: [0, 0, Math.PI / 2], size: [1, 1, 0.18] });
  range(6).forEach(i => b.limb([-0.12 + i * 0.075, 0.62, 0], [-0.1 + i * 0.085, 0.77 - i * 0.02, 0], 0.024, 0.008, '#d8432f'));
  b.ball(0.05, WHITE, { at: [-0.22, 0.48, 0.105], size: [1, 1, 0.5] }, 10);
  b.ball(0.026, INK, { at: [-0.225, 0.48, 0.13] }, 8);
  b.ball(0.08, '#f7907a', { at: [-0.03, 0.38, 0.125], size: [1.2, 0.7, 0.35], turn: [0, 0, 0.4] }, 9);
};

/** 光だけで現れる神さま。雲の上の鏡に、光が宿る */
const drawLight = (b: ModelBuilder, { robe, under, accent }: KamiLook) => {
  const at: Vec3 = [0, 1.12, 0];
  b.cylinder(0.43, 0.43, 0.05, GOLD, { at, turn: [Math.PI / 2, 0, 0] }, 40);
  b.cylinder(0.375, 0.375, 0.07, robe, { at, turn: [Math.PI / 2, 0, 0], glow: true }, 40);
  b.ball(0.13, '#ffffff', { at: move(at, -0.12, 0.13, 0.036), size: [1.2, 0.7, 0.05], turn: [0, 0, 0.7], glow: true }, 14);
  range(24).forEach(i => {
    const a = (i / 24) * TAU;
    const long = [0.78, 0.6, 0.68, 0.6][i % 4] as number;
    b.limb(move(at, Math.cos(a) * 0.5, Math.sin(a) * 0.5, -0.05), move(at, Math.cos(a) * long, Math.sin(a) * long, -0.05), 0.021, 0.004, i % 4 ? under : accent, { glow: true });
  });
  // 鏡を支える、雲の形の台
  [-1, 1].forEach(s => tube(b, [[0, 0.4, 0.04], [s * 0.2, 0.5, 0.05], [s * 0.4, 0.66, 0.05], [s * 0.45, 0.84, 0.05], [s * 0.34, 0.86, 0.05]], 0.04, '#8c3f2e'));
  b.box(0.5, 0.06, 0.24, '#8c3f2e', { at: [0, 0.37, 0.03] });
  [[-0.78, 1.6], [0.8, 1.42], [0.6, 1.88], [-0.62, 0.72]].forEach(([x, y], i) => b.add(new THREE.OctahedronGeometry(0.035 + (i % 2) * 0.018), i % 2 ? accent : '#fffbe6', { at: [x as number, y as number, 0], glow: true }));
};

const drawFigure = (b: ModelBuilder, look: KamiLook) => {
  drawRobe(b, look);
  drawFace(b, look);
  HAIRS[look.hair ?? 'mizura'](b, look);
  if (look.crown) CROWNS[look.crown](b, look);
  if (look.figure === 'goddess') drawScarf(b, look.crown === 'sun' ? '#ffd98a' : look.accent);
};

export const buildKami = (id: KamiId): ModelBuilder => {
  const { look } = getKami(id);
  const b = new ModelBuilder(false);
  BASES[look.base ?? 'cloud'](b);
  if (look.figure === 'light') {
    drawLight(b, look);
    return b;
  }
  drawFigure(b, look);
  if (look.hold) HOLDS[look.hold](b, look);
  if (look.mate) {
    const mate = b.fresh();
    if (look.mate === 'bream') drawBream(mate);
    else drawAnimal(look.mate)(mate);
    b.graft(mate, { at: [0.72, 0.24, 0.24], turn: -0.25, scale: 0.55 });
  }
  if (look.isTrio) {
    // 左右の後ろに、残りの二柱
    [-1, 1].forEach(s => {
      const twin = b.fresh();
      drawCloud(twin);
      drawFigure(twin, { ...look, robe: s < 0 ? look.accent : look.under, under: look.robe, accent: s < 0 ? look.under : look.accent });
      b.graft(twin, { at: [s * 0.74, 0.34, -0.42], turn: s * -0.2, scale: 0.66 });
    });
  }
  return b;
};
