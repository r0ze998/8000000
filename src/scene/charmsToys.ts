// おみくじでいつでも授かる縁起物のうち、郷土玩具と祝いの品。色柄は 0 と 1 がふだん、2 がめずらしい、3 がとっておき

import * as THREE from 'three';
import { CharmKind } from '../types';
import { C, cushion, Draw, Egg, egg, onEgg, place, range, spot, stand, stroke, TAU, trace, turned, Vec3 } from './charmTools';

const RED = '#d23b28';

/** 五弁の花を、面に貼る */
const flower = (b: Parameters<Draw>[0], shape: Egg, yaw: number, pitch: number, r: number, color: string, heart: string, lift = 1.014) => {
  range(5).forEach(k => {
    const a = (k / 5) * TAU + 0.3;
    spot(b, shape, yaw + Math.cos(a) * r, pitch + Math.sin(a) * r, r * 0.72, color, lift);
  });
  spot(b, shape, yaw, pitch, r * 0.4, heart, lift + 0.014);
};

/** 金の鈴 */
const bell = (b: Parameters<Draw>[0], [x, y, z]: Vec3, r: number) => {
  b.ball(r, C.gold, { at: [x, y, z] }, 14);
  b.box(r * 1.2, r * 0.17, r * 0.3, C.goldDark, { at: [x, y - r * 0.2, z + r * 0.88] });
  b.ball(r * 0.22, C.ink, { at: [x, y - r * 0.46, z + r * 0.84] }, 6);
};

const inu: Draw = (b, look) => {
  const [coat, patch, bib, trim] = ([
    ['#fffaf0', '#3a3032', RED, '#f2c14e'],
    ['#dfa15d', '#8a5230', '#2f6f9f', '#fff3d6'],
    ['#fffaf0', '#3a3032', '#4b9468', '#f5a7b4'],
    ['#f0bd49', '#b9782a', RED, '#fff3d6'],
  ] as const)[look];
  cushion(b, look === 3 ? '#6b4597' : look === 1 ? '#c94a35' : '#3f6d9d', C.goldLight, 0.27);
  const body: Egg = { at: [0, 0.27, -0.045], r: 0.17, size: [0.98, 0.95, 1.22] };
  const head: Egg = { at: [0, 0.485, 0.105], r: 0.17, size: [1.1, 0.93, 0.95] };
  egg(b, body, coat, 26);
  [-1, 1].forEach(x => [0.075, -0.16].forEach(z => {
    b.cylinder(0.05, 0.047, 0.17, coat, { at: [x * 0.092, 0.13, z] }, 14);
    b.ball(0.052, coat, { at: [x * 0.092, 0.07, z + 0.012], size: [1, 0.62, 1.2] }, 12);
  }));
  stroke(b, range(7).map((i): Vec3 => [0.02, 0.35 + Math.sin(i * 0.5) * 0.09, -0.235 - Math.cos(i * 0.55) * 0.035 + i * 0.012]), 0.034, coat, 0.022);
  egg(b, head, coat, 26);
  // 垂れた耳
  [-1, 1].forEach(x => {
    b.ball(0.062, x < 0 || look === 1 || look === 3 ? patch : coat, { at: [x * 0.165, 0.548, 0.08], size: [0.55, 1.15, 0.95], turn: [0, 0, x * 0.42] }, 14);
    if (x > 0 && look !== 1 && look !== 3) spot(b, { at: [0.165, 0.548, 0.08], r: 0.062, size: [0.6, 1.17, 0.97] }, 1.1, 0, 0.6, C.pink);
  });
  spot(b, head, -0.42, 0.24, 0.42, patch, 1.01, [0.95, 1.15]);
  // 張り子の笑い顔
  [-1, 1].forEach(x => {
    spot(b, head, x * 0.36, 0.09, 0.135, '#ffffff', 1.022, [1.2, 0.85]);
    spot(b, head, x * 0.34, 0.085, 0.082, C.ink, 1.034);
    spot(b, head, x * 0.31, 0.12, 0.026, '#ffffff', 1.044);
    trace(b, head, [[x * 0.2, 0.32], [x * 0.33, 0.4], [x * 0.5, 0.36]], 0.0072, x < 0 ? '#8a7467' : C.ink, 0.004);
    trace(b, head, range(5).map(i => [x * i * 0.06, -0.2 - Math.sin((i / 4) * Math.PI) * 0.1]), 0.0055, C.ink);
    spot(b, head, x * 0.66, -0.13, 0.13, '#f5a79c', 1.014);
    [0, 1].forEach(k => trace(b, head, [[x * 0.6, -0.26 - k * 0.12], [x * 0.86, -0.24 - k * 0.15]], 0.003, C.ink, 0.002));
  });
  b.ball(0.02, C.ink, { at: onEgg(head, 0, -0.08), size: [1.3, 0.9, 0.7] }, 10);
  // 子の健やかさを願う前掛けと鈴
  b.add(new THREE.TorusGeometry(0.108, 0.018, 9, 28), bib, { at: [0, 0.365, 0.065], turn: [Math.PI / 2 + 0.35, 0, 0], smooth: true });
  spot(b, body, 0, 0.12, 0.62, trim, 1.024, [1.05, 0.95]);
  spot(b, body, 0, 0.13, 0.56, bib, 1.034, [1.05, 0.95]);
  flower(b, body, 0, -0.02, 0.12, trim, look === 0 ? '#ffffff' : C.gold, 1.05);
  bell(b, [0, 0.335, 0.18], 0.028);
  [-1, 1].forEach(x => {
    flower(b, body, x * 1.55, 0.22, 0.17, bib, trim);
    flower(b, body, x * 2.3, 0.1, 0.13, trim, bib);
  });
  if (look === 2) {
    // 竹の笊をかぶせると「笑」の字になる、という縁起
    turned(b, [[0.195, 0], [0.185, 0.045], [0.14, 0.09], [0.07, 0.117], [0, 0.123]], '#d8b46a', [0, 0.6, 0.085], [-0.1, 0, 0.05]);
    range(12).forEach(i => {
      const a = (i / 12) * Math.PI;
      stroke(b, range(7).map((k): Vec3 => {
        const t = (k / 6) * Math.PI;
        return [Math.cos(t) * Math.cos(a) * 0.193, 0.602 + Math.sin(t) * 0.124, 0.085 + Math.cos(t) * Math.sin(a) * 0.193];
      }), 0.0046, i % 2 ? '#a87c3c' : '#edd193');
    });
    [0.198, 0.176, 0.13].forEach((r, i) => b.add(new THREE.TorusGeometry(r, i ? 0.005 : 0.0105, 6, 30), i ? '#b98a45' : '#a87c3c', { at: [0, 0.602 + i * 0.052, 0.085], turn: [Math.PI / 2, 0, 0], smooth: true }));
  } else {
    // 背負った、でんでん太鼓
    stroke(b, [[0, 0.4, -0.12], [0, 0.61, -0.17]], 0.0125, C.hinokiDark);
    b.cylinder(0.075, 0.075, 0.05, bib, { at: [0, 0.66, -0.17], turn: [Math.PI / 2, 0, 0] }, 22);
    [-1, 1].forEach(z => {
      b.cylinder(0.066, 0.066, 0.006, C.cream, { at: [0, 0.66, -0.17 + z * 0.0265], turn: [Math.PI / 2, 0, 0] }, 22);
      b.cylinder(0.024, 0.024, 0.006, RED, { at: [0, 0.66, -0.17 + z * 0.029], turn: [Math.PI / 2, 0, 0] }, 14);
    });
    [-1, 1].forEach(x => {
      stroke(b, [[x * 0.073, 0.66, -0.17], [x * 0.105, 0.625, -0.165], [x * 0.112, 0.585, -0.165]], 0.0036, C.cord);
      b.ball(0.014, C.gold, { at: [x * 0.112, 0.577, -0.165] }, 9);
    });
  }
};

const tora: Draw = (b, look) => {
  const [coat, belly, stripe, bib] = ([
    ['#f0b43c', '#fff1cf', C.ink, RED],
    ['#e2672f', '#ffe9c9', '#3a2320', '#2f6f7f'],
    ['#4f8fb5', '#e8f4f5', '#1d3550', '#f0b43c'],
    ['#fffaf2', '#ffffff', '#4a4146', '#c99a2e'],
  ] as const)[look];
  stand(b, 0.54, 0.74, 0.085, C.lacquer);
  const y = 0.085;
  const body: Egg = { at: [0, y + 0.235, -0.09], r: 0.165, size: [0.95, 0.9, 1.45] };
  const head: Egg = { at: [0, y + 0.4, 0.185], r: 0.165, size: [1.12, 0.96, 0.88] };
  egg(b, body, coat, 26);
  [-1, 1].forEach(x => [0.085, -0.24].forEach(z => {
    b.cylinder(0.052, 0.046, 0.18, coat, { at: [x * 0.092, y + 0.09, z] }, 14);
    b.ball(0.056, coat, { at: [x * 0.092, y + 0.034, z + 0.018], size: [1, 0.62, 1.2] }, 12);
    [0.075, 0.115].forEach(h => b.add(new THREE.TorusGeometry(0.0495, 0.006, 5, 18), stripe, { at: [x * 0.092, y + h, z], turn: [Math.PI / 2, 0, 0], smooth: true }));
    [-0.018, 0.018].forEach(d => b.box(0.005, 0.02, 0.006, stripe, { at: [x * 0.092 + d, y + 0.034, z + 0.083] }));
  }));
  // 立てた尾
  const tail = range(9).map((i): Vec3 => [0.03 + Math.sin(i * 0.5) * 0.045, y + 0.3 + i * 0.043, -0.32 - Math.sin(i * 0.36) * 0.06]);
  stroke(b, tail, 0.029, coat, 0.022);
  tail.slice(2).forEach((at, i) => i % 2 === 0 && b.ball(0.0275, stripe, { at, size: [1, 0.55, 1] }, 10));
  // 胴の縞
  [-1, 1].forEach(x => range(5).forEach(k => {
    const yaw = x * (0.95 + k * 0.42);
    trace(b, body, [[yaw, 0.95 - k * 0.04], [yaw + x * 0.06, 0.5], [yaw - x * 0.03, 0.05 + (k % 2) * 0.12]], 0.0145, stripe, 0.004);
  }));
  // 首は糸で下がり、うなずくように揺れる
  b.cylinder(0.1, 0.12, 0.045, bib, { at: [0, y + 0.325, 0.085], turn: [1.05, 0, 0] }, 24);
  egg(b, head, coat, 28);
  [-1, 1].forEach(x => {
    b.ball(0.05, coat, { at: [x * 0.135, y + 0.535, 0.15], size: [1, 1, 0.55] }, 14);
    b.ball(0.031, C.pink, { at: [x * 0.135, y + 0.533, 0.173], size: [1, 1, 0.4] }, 12);
    spot(b, head, x * 0.38, 0.12, 0.19, '#ffffff', 1.014, [1.1, 0.95]);
    spot(b, head, x * 0.35, 0.12, 0.13, look === 3 ? '#5fa7c8' : C.gold, 1.026);
    spot(b, head, x * 0.33, 0.12, 0.07, C.ink, 1.038);
    spot(b, head, x * 0.29, 0.16, 0.024, '#ffffff', 1.048);
    // 太い眉と、張った頬の縞
    trace(b, head, [[x * 0.14, 0.33], [x * 0.3, 0.44], [x * 0.55, 0.42], [x * 0.68, 0.32]], 0.0165, stripe, 0.007);
    [0, 1, 2].forEach(k => trace(b, head, [[x * (0.98 + k * 0.05), 0.28 - k * 0.22], [x * (0.72 + k * 0.02), 0.2 - k * 0.2]], 0.0115, stripe, 0.003));
    [0, 1, 2].forEach(k => stroke(b, [onEgg(head, x * 0.34, -0.3 - k * 0.06), [x * 0.2, y + 0.375 - k * 0.026, 0.3], [x * (0.25 - k * 0.012), y + 0.385 - k * 0.035, 0.285]], 0.0038, C.white, 0.0018));
    trace(b, head, [[x * 0.42, 0.74], [x * 0.56, 0.96]], 0.0105, stripe, 0.004);
  });
  // 額の「王」。球の丸みで曲がらないよう、正面から見た位置で引く
  const brow = (x: number, h: number): Vec3 => {
    const [sx, sy, sz] = [head.r * 1.12, head.r * 0.96, head.r * 0.88];
    return [x, head.at[1] + h, head.at[2] + sz * 1.01 * Math.sqrt(1 - (x / sx) ** 2 - (h / sy) ** 2)];
  };
  [0.086, 0.11, 0.134].forEach(h => stroke(b, range(5).map(k => brow((k - 2) * 0.0135, h)), 0.0052, stripe));
  stroke(b, range(5).map(k => brow(0, 0.086 + k * 0.012)), 0.0052, stripe);
  const muzzle: Egg = { at: [0, y + 0.352, 0.305], r: 0.07, size: [1.35, 0.8, 0.72] };
  egg(b, muzzle, belly, 18);
  b.ball(0.021, '#d9675c', { at: [0, y + 0.392, 0.342], size: [1.5, 0.9, 0.8] }, 10);
  [-1, 1].forEach(x => {
    trace(b, muzzle, [[0, 0.15], [x * 0.25, -0.16], [x * 0.62, -0.1], [x * 0.85, 0.12]], 0.0058, C.ink, 0.004);
    b.cylinder(0.009, 0.001, 0.034, '#ffffff', { at: [x * 0.038, y + 0.327, 0.35] }, 8);
  });
  bell(b, [0, y + 0.245, 0.18], 0.032);
};

const hato: Draw = (b, look) => {
  const [coat, wing, band, dot] = ([
    ['#5f9fc4', '#2f6795', '#fff3d6', RED],
    ['#d9604c', '#9f3328', '#fff3d6', '#2f6f7f'],
    ['#fff8ea', '#e8d9bd', '#8fb7a4', '#d9604c'],
    ['#fff8ea', '#7d56a8', '#f2c14e', '#3f9a7a'],
  ] as const)[look];
  // 桐の小箱に、土の鳩笛をのせる
  b.box(0.5, 0.075, 0.42, C.hinokiLight, { at: [0, 0.0375, 0] });
  b.box(0.52, 0.016, 0.44, C.hinoki, { at: [0, 0.083, 0] });
  b.box(0.16, 0.034, 0.004, RED, { at: [0, 0.038, 0.212] });
  const y = 0.09;
  const body: Egg = { at: [0, y + 0.2, 0.0], r: 0.185, size: [0.98, 1.0, 1.22] };
  egg(b, body, coat, 28);
  b.cylinder(0.095, 0.115, 0.04, wing, { at: [0, y + 0.018, 0] }, 22);
  const head: Egg = { at: [0, y + 0.43, 0.13], r: 0.112, size: [0.98, 0.98, 1.05] };
  stroke(b, [[0, y + 0.28, 0.1], [0, y + 0.4, 0.125]], 0.112, coat, 0.095);
  egg(b, head, coat, 24);
  // 吹き口になっている尾
  stroke(b, [[0, y + 0.23, -0.15], [0, y + 0.275, -0.29], [0, y + 0.285, -0.36]], 0.085, coat, 0.05);
  b.box(0.11, 0.045, 0.1, wing, { at: [0, y + 0.285, -0.37], turn: [-0.05, 0, 0] });
  b.box(0.07, 0.012, 0.012, C.ink, { at: [0, y + 0.29, -0.42] });
  [-1, 1].forEach(x => [0, 1].forEach(k => b.cylinder(0.014, 0.014, 0.004, C.ink, { at: [x * 0.036, y + 0.376, -0.03 - k * 0.055], turn: [-0.28, 0, x * -0.2] }, 12)));
  b.cylinder(0.006, 0.026, 0.066, look === 1 ? '#f2c14e' : '#e39a45', { at: [0, y + 0.418, 0.262], turn: [Math.PI / 2 + 0.2, 0, 0], size: [1, 1, 0.9] }, 12);
  b.ball(0.02, '#ffffff', { at: [0, y + 0.44, 0.24], size: [1.3, 0.7, 0.7] }, 10);
  [-1, 1].forEach(x => {
    spot(b, head, x * 0.78, 0.16, 0.21, '#ffffff', 1.014);
    spot(b, head, x * 0.77, 0.16, 0.13, C.ink, 1.028);
    spot(b, head, x * 0.7, 0.22, 0.04, '#ffffff', 1.04);
    spot(b, head, x * 0.62, -0.22, 0.14, '#f2a08c', 1.012);
    // 筆で描いた羽
    spot(b, body, x * 1.72, 0.12, 0.6, wing, 1.012, [1.3, 0.72]);
    range(4).forEach(k => trace(b, { ...body, r: body.r * 1.014 }, range(6).map(i => [x * (1.28 + k * 0.17 + i * 0.12), -0.12 + k * 0.05 + Math.sin(i * 0.55) * 0.14 - i * 0.012]), 0.0095, k % 2 ? dot : band, 0.004));
    range(3).forEach(k => spot(b, body, x * (0.62 + k * 0.2), -0.16 - k * 0.05, 0.055, k === 1 ? band : dot, 1.016));
  });
  b.add(new THREE.TorusGeometry(0.106, 0.0125, 7, 28), band, { at: [0, y + 0.345, 0.112], turn: [Math.PI / 2 + 0.18, 0, 0], smooth: true });
  b.add(new THREE.TorusGeometry(0.115, 0.009, 7, 28), dot, { at: [0, y + 0.322, 0.107], turn: [Math.PI / 2 + 0.18, 0, 0], smooth: true });
  flower(b, body, 0, 0.12, 0.13, dot, band);
  if (look === 3) {
    [RED, '#2f6f9f', '#3f9a7a', '#f2c14e', '#7d56a8'].forEach((color, k) => trace(b, body, range(13).map(i => [-0.72 + i * 0.12, -0.34 - k * 0.095 - Math.sin((i / 12) * Math.PI) * 0.12]), 0.0085, color));
  }
};

const kokeshi: Draw = (b, look) => {
  const [paint, second, hair] = ([
    [RED, '#3f8a5a', C.ink],
    ['#7a4a9a', '#e08aa8', C.ink],
    ['#2f6f9f', '#e3b13f', '#3b2a2a'],
    ['#e0708e', '#f2c14e', '#5a2f3a'],
  ] as const)[look];
  b.cylinder(0.31, 0.33, 0.045, C.lacquer, { at: [0, 0.0225, 0], size: [1, 1, 0.68] }, 36);
  b.cylinder(0.285, 0.285, 0.01, look === 3 ? C.gold : '#b8443a', { at: [0, 0.049, 0], size: [1, 1, 0.66] }, 36);
  // 大小ふたり並ぶ
  const doll = (x: number, z: number, s: number, turn: number, way: 0 | 1) => {
    const d = b.fresh();
    const wood = '#f3dcb0';
    const profile: Array<[number, number]> = [[0, 0], [0.112, 0], [0.116, 0.02], [0.103, 0.12], [0.092, 0.24], [0.098, 0.34], [0.104, 0.37], [0.09, 0.4], [0.05, 0.415], [0, 0.418]];
    turned(d, profile, wood, [0, 0, 0], undefined, 24);
    // ろくろで引いた輪
    const rings: Array<[number, number, string]> = look === 2
      ? [[0.03, 0.013, paint], [0.075, 0.01, second], [0.115, 0.013, paint], [0.155, 0.01, '#cf4a35'], [0.195, 0.013, paint], [0.235, 0.01, second], [0.275, 0.013, paint], [0.315, 0.01, '#cf4a35'], [0.355, 0.012, paint]]
      : [[0.03, 0.012, paint], [0.055, 0.006, second], [0.33, 0.006, second], [0.355, 0.012, paint], [0.378, 0.006, second]];
    const radius = (h: number) => {
      const k = profile.findIndex(([, py]) => py >= h);
      const [r1, y1] = profile[k] as [number, number];
      const [r0, y0] = profile[k - 1] as [number, number];
      return r0 + ((r1 - r0) * (h - y0)) / Math.max(0.001, y1 - y0);
    };
    rings.forEach(([h, t, color]) => d.cylinder(radius(h) + 0.0025, radius(h) + 0.0025, t * 1.6, color, { at: [0, h, 0] }, 22));
    const trunk: Egg = { at: [0, 0.2, 0], r: 0.099, size: [1, 1.8, 1] };
    if (look === 0) {
      // 重ね菊
      [[0.075, 0.34], [-0.25, 0.3]].forEach(([pitch, r]) => {
        range(7).forEach(k => {
          const a = (k / 6) * Math.PI;
          trace(d, trunk, [[0, pitch as number], [Math.cos(a) * (r as number) * 1.5, (pitch as number) + Math.sin(a) * (r as number) * 0.62]], 0.0062, paint, 0.0095);
        });
        [-1, 1].forEach(s => trace(d, trunk, [[s * 0.1, (pitch as number) - 0.04], [s * 0.4, (pitch as number) - 0.12], [s * 0.6, (pitch as number) - 0.07]], 0.0075, second, 0.003));
      });
    } else if (look !== 2) {
      [[0, 0.17], [0.55, -0.12], [-0.5, -0.05], [0.1, -0.34], [2.6, 0.1], [-2.5, -0.2], [1.7, 0.1], [-1.7, 0.15]].forEach(([yaw, pitch], i) =>
        flower(d, trunk, yaw as number, (pitch as number) * 0.9, 0.15, i % 3 === 1 ? second : paint, look === 3 ? '#fff6d8' : C.gold, 1.02));
      if (look === 1) stroke(d, [onEgg(trunk, -0.75, -0.4, 1.02), onEgg(trunk, -0.25, -0.12, 1.02), onEgg(trunk, 0.2, -0.02, 1.02), onEgg(trunk, 0.7, 0.25, 1.02)], 0.005, '#6b4a37', 0.003);
    }
    const head: Egg = { at: [0, 0.535, 0], r: 0.135, size: [1.03, 0.96, 1] };
    egg(d, head, wood, 22);
    // 前髪、びん、髪飾り
    spot(d, head, 0, 1.25, 0.62, hair, 1.01);
    range(7).forEach(k => trace(d, head, [[(k - 3) * 0.1, 0.72], [(k - 3) * 0.075, 0.5]], 0.0115, hair, 0.005));
    [-1, 1].forEach(s => {
      [0, 1, 2].forEach(k => trace(d, head, [[s * (0.95 + k * 0.14), 0.42 - k * 0.02], [s * (0.92 + k * 0.17), 0.1], [s * (0.8 + k * 0.16), -0.16]], 0.013, hair, 0.004));
      [0, 1, 2].forEach(k => trace(d, head, [[s * 0.16, 0.82 + k * 0.1], [s * 0.42, 0.88 + k * 0.1], [s * 0.72, 0.72 + k * 0.1]], 0.01, paint, 0.004));
      trace(d, head, [[s * 0.2, 0.06], [s * 0.31, 0.095], [s * 0.43, 0.05]], 0.0055, C.ink, 0.0035);
      trace(d, head, [[s * 0.19, 0.24], [s * 0.32, 0.29], [s * 0.45, 0.24]], 0.004, C.ink, 0.0025);
      spot(d, head, s * 0.5, -0.13, 0.12, '#f4a898', 1.012);
    });
    trace(d, head, [[0.012, 0.04], [-0.03, -0.08], [0.012, -0.1]], 0.0034, '#8a5a40', 0.003);
    trace(d, head, [[-0.055, -0.25], [0, -0.27], [0.055, -0.25]], 0.007, '#cf3a2a', 0.005);
    d.ball(0.022, way ? second : paint, { at: [0, 0.667, 0], size: [1.2, 0.7, 1.2] }, 12);
    b.graft(d, { at: [x, 0.053, z], turn, scale: s });
  };
  doll(-0.085, -0.03, 1, 0.12, 0);
  doll(0.15, 0.075, 0.68, -0.2, 1);
};

const koboshi: Draw = (b, look) => {
  const sets = ([
    [RED, RED, RED, RED, RED],
    ['#2f5f94', '#2f5f94', '#2f5f94', '#2f5f94', '#2f5f94'],
    ['#7a4a9a', RED, '#7a4a9a', RED, '#7a4a9a'],
    [RED, '#f2c14e', '#3f9a7a', '#7d56a8', '#2f6f9f'],
  ] as const)[look];
  // 家族の数より一つ多く求める習わしにちなみ、大きさをそろえず並べる
  b.box(0.76, 0.03, 0.5, C.lacquer, { at: [0, 0.03, 0] });
  b.box(0.7, 0.012, 0.44, look === 3 ? '#2f6d5e' : '#a92c1b', { at: [0, 0.047, 0] });
  [-1, 1].forEach(s => {
    b.box(0.76, 0.028, 0.022, C.lacquer, { at: [0, 0.055, s * 0.239] });
    b.box(0.022, 0.028, 0.5, C.lacquer, { at: [s * 0.369, 0.055, 0] });
    b.box(0.76, 0.006, 0.024, C.gold, { at: [0, 0.071, s * 0.239] });
    b.box(0.6, 0.016, 0.05, C.lacquer, { at: [0, 0.008, s * 0.17] });
  });
  const one = (at: Vec3, s: number, lean: number, turn: number, robe: string, mood: number) => {
    const d = b.fresh();
    turned(d, [[0, 0], [0.07, 0.006], [0.115, 0.04], [0.13, 0.09], [0.122, 0.15], [0.1, 0.21], [0.075, 0.27], [0.045, 0.315], [0.015, 0.335], [0, 0.337]], robe, [0, 0, 0], undefined, 28);
    const face: Egg = { at: [0, 0.175, 0.052], r: 0.09, size: [0.98, 1, 0.86] };
    egg(d, face, '#fff4e4', 22);
    [-1, 1].forEach(x => {
      if (mood === 1) trace(d, face, range(5).map(i => [x * (0.2 + i * 0.075), 0.12 + Math.sin((i / 4) * Math.PI) * 0.1]), 0.0055, C.ink);
      else spot(d, face, x * 0.34, 0.14, mood === 2 ? 0.075 : 0.06, C.ink, 1.014, [1.1, 0.95]);
      trace(d, face, [[x * 0.18, 0.4], [x * 0.34, 0.48], [x * 0.52, 0.4]], 0.0062, C.ink, 0.003);
      spot(d, face, x * 0.6, -0.12, 0.17, '#f6a79a', 1.01);
    });
    trace(d, face, [[-0.1, -0.24], [0, -0.32], [0.1, -0.24]], 0.0055, '#cf3a2a');
    d.add(new THREE.TorusGeometry(0.122, 0.0085, 6, 26), C.goldLight, { at: [0, 0.082, 0], turn: [Math.PI / 2, 0, 0], size: [1.055, 1, 1.055], smooth: true });
    [-1, 1].forEach(x => stroke(d, [[0, 0.085, 0.128], [x * 0.035, 0.105, 0.124], [x * 0.045, 0.085, 0.124], [0, 0.085, 0.128]], 0.0065, C.goldLight));
    place(b, d, at, [0, turn, lean], s);
  };
  one([-0.2, 0.053, -0.09], 1.12, 0.05, 0.15, sets[0], 0);
  one([0.03, 0.053, -0.11], 1.3, 0, 0, sets[1], 1);
  one([0.245, 0.053, -0.075], 1.04, -0.12, -0.2, sets[2], 2);
  one([-0.105, 0.053, 0.115], 0.86, -0.18, 0.1, sets[3], 1);
  one([0.13, 0.053, 0.125], 0.78, 0.2, -0.1, sets[4], 0);
};

const uso: Draw = (b, look) => {
  const [breast, wing, wood, edge] = ([
    ['#db4632', '#2f7a58', '#f1dcb2', '#2c2a30'],
    ['#e27a9a', '#3f6fa5', '#f1dcb2', '#2c2a30'],
    ['#b98a5a', '#8a6242', '#ecd2a0', '#5a3d2b'],
    ['#f2c14e', '#c4483a', '#fff3da', '#2c2a30'],
  ] as const)[look];
  // 一本の木から削り出した鳥。背の羽は、削り花がくるりと巻く
  b.cylinder(0.2, 0.215, 0.05, C.lacquer, { at: [0, 0.025, 0] }, 8);
  b.cylinder(0.188, 0.188, 0.01, C.gold, { at: [0, 0.054, 0] }, 8);
  const y = 0.058;
  b.cylinder(0.125, 0.135, 0.2, wood, { at: [0, y + 0.1, 0] }, 28);
  b.cylinder(0.137, 0.137, 0.022, wing, { at: [0, y + 0.03, 0] }, 28);
  b.cylinder(0.134, 0.134, 0.01, breast, { at: [0, y + 0.058, 0] }, 28);
  const body: Egg = { at: [0, y + 0.31, 0.0], r: 0.165, size: [0.95, 1.12, 0.95] };
  egg(b, body, wood, 28);
  spot(b, body, 0, -0.02, 0.72, breast, 1.012, [0.95, 1.05]);
  spot(b, body, 0, -0.42, 0.42, wood, 1.022);
  range(3).forEach(k => trace(b, body, range(7).map(i => [-0.36 + i * 0.12, -0.32 - k * 0.12 - Math.sin((i / 6) * Math.PI) * 0.06]), 0.0055, look === 2 ? edge : wing, 0.004));
  const head: Egg = { at: [0, y + 0.51, 0.035], r: 0.128, size: [1.02, 0.94, 1] };
  egg(b, head, edge, 26);
  [-1, 1].forEach(x => {
    spot(b, head, x * 0.75, -0.2, 0.42, look === 2 ? '#e3b98a' : breast, 1.014, [1.1, 0.95]);
    spot(b, head, x * 0.5, 0.16, 0.16, '#ffffff', 1.03);
    spot(b, head, x * 0.48, 0.16, 0.095, C.ink, 1.044);
    spot(b, head, x * 0.43, 0.2, 0.032, '#ffffff', 1.056);
    // 羽
    spot(b, body, x * 1.75, 0.02, 0.62, wing, 1.014, [0.8, 1.15]);
    range(4).forEach(k => trace(b, body, [[x * (1.35 + k * 0.2), 0.34 - k * 0.05], [x * (1.48 + k * 0.2), -0.1], [x * (1.62 + k * 0.17), -0.5]], 0.0085, k % 2 ? C.goldLight : wood, 0.004));
  });
  b.cylinder(0.003, 0.036, 0.075, C.gold, { at: [0, y + 0.5, 0.182], turn: [Math.PI / 2 + 0.25, 0, 0] }, 12);
  // 削り花の尾
  range(11).forEach(i => {
    const a = ((i - 5) / 5) * 1.05;
    const ring = i % 2;
    const point = (u: number, v: number): Vec3 => {
      const curl = v * (3.6 + ring * 0.8);
      const reach = 0.15 + Math.sin(Math.min(curl, 2.1) * 0.75) * 0.11;
      const roll = curl > 2.1 ? (curl - 2.1) * 0.02 : 0;
      const up = y + 0.12 + v * (0.33 - ring * 0.09) - Math.max(0, curl - 2.4) * 0.05;
      const side = (u - 0.5) * 0.06;
      const r = reach - roll;
      return [Math.sin(a) * r + Math.cos(a) * side, up, -Math.cos(a) * r + Math.sin(a) * side];
    };
    [false, true].forEach(back => b.sheet((u, v) => point(back ? 1 - u : u, v), 2, 9, i % 3 === 1 ? [breast, breast] : [wood, wood], { snow: false }));
  });
  spot(b, head, 0, 1.3, 0.34, wood, 1.01);
};

const fukusuke: Draw = (b, look) => {
  const [robe, kami, crest, seat] = ([
    ['#3a4a63', '#7fb3c9', '#ffffff', '#c8362a'],
    ['#5a3a2c', '#5f8f5a', '#fff3d6', '#6b4597'],
    ['#2f3038', '#d65a48', '#fff3d6', '#2f6d5e'],
    ['#a5291f', '#f0bd49', '#a5291f', '#6b4597'],
  ] as const)[look];
  cushion(b, seat, C.goldLight, 0.3);
  const y = 0.05;
  const skin = '#ffe6cf';
  // 正座した膝と袴
  b.ball(0.2, kami, { at: [0, y + 0.085, 0.045], size: [1.28, 0.5, 1.08] }, 24);
  [-1, 1].forEach(x => range(3).forEach(k => stroke(b, [[x * (0.03 + k * 0.06), y + 0.17 - k * 0.012, 0.12], [x * (0.04 + k * 0.068), y + 0.1, 0.24 - k * 0.012], [x * (0.043 + k * 0.064), y + 0.045, 0.25 - k * 0.018]], 0.0055, robe)));
  const chest: Egg = { at: [0, y + 0.22, 0], r: 0.135, size: [1.05, 1.05, 0.88] };
  egg(b, chest, robe, 24);
  // 張り出した肩衣
  [-1, 1].forEach(x => {
    const wing = (u: number, v: number): Vec3 => [x * (0.045 + u * 0.215), y + 0.345 - u * 0.03 - v * (0.18 - u * 0.09), 0.098 - u * 0.055 - v * (1 - u) * -0.03];
    [false, true].forEach(back => b.sheet((u, v) => {
      const [px, py, pz] = wing(back ? 1 - u : u, v);
      return [px, py, pz + (back ? -0.012 : 0.004)];
    }, 6, 4, [kami, kami], { snow: false }));
    b.add(new THREE.CircleGeometry(0.024, 18), crest, { at: [x * 0.13, y + 0.288, 0.094], turn: [0, x * 0.25, 0] });
    b.add(new THREE.RingGeometry(0.011, 0.015, 14), look === 3 ? C.gold : robe, { at: [x * 0.13, y + 0.288, 0.0965], turn: [0, x * 0.25, 0] });
    // 白い襟と、膝の前についた手
    stroke(b, [[x * 0.062, y + 0.352, 0.075], [x * 0.03, y + 0.27, 0.13], [0, y + 0.21, 0.14]], 0.0125, C.white, 0.009);
    stroke(b, [[x * 0.145, y + 0.26, 0.03], [x * 0.19, y + 0.17, 0.12], [x * 0.105, y + 0.135, 0.21]], 0.046, robe, 0.036);
    b.ball(0.034, skin, { at: [x * 0.082, y + 0.135, 0.232], size: [1.1, 0.7, 1.15] }, 12);
  });
  b.box(0.18, 0.026, 0.018, kami, { at: [0, y + 0.176, 0.128], turn: [-0.2, 0, 0] });
  // 扇子
  b.box(0.17, 0.013, 0.021, C.gold, { at: [0, y + 0.014, 0.292] });
  // 大きな頭と、ちょんまげ
  const head: Egg = { at: [0, y + 0.51, 0.02], r: 0.178, size: [1.12, 0.98, 0.98] };
  egg(b, head, skin, 30);
  spot(b, head, Math.PI, 0.28, 1.05, C.ink, 1.012);
  [-1, 1].forEach(x => {
    spot(b, head, x * 1.32, 0.18, 0.42, C.ink, 1.014, [0.75, 1.25]);
    b.ball(0.036, skin, { at: [x * 0.198, y + 0.475, 0.012], size: [0.6, 1.5, 0.95] }, 12);
    trace(b, head, [[x * 0.18, 0.05], [x * 0.3, 0.085], [x * 0.44, 0.045]], 0.0065, C.ink, 0.004);
    trace(b, head, [[x * 0.15, 0.25], [x * 0.3, 0.32], [x * 0.47, 0.26]], 0.0078, C.ink, 0.004);
    spot(b, head, x * 0.52, -0.16, 0.14, '#f7ab9b', 1.01);
  });
  stroke(b, [[0, y + 0.655, -0.115], [0, y + 0.72, -0.075], [0, y + 0.71, 0.01], [0, y + 0.695, 0.05]], 0.028, C.ink, 0.021);
  b.add(new THREE.TorusGeometry(0.028, 0.008, 6, 16), C.white, { at: [0, y + 0.715, -0.055], turn: [0.2, 0, 0], smooth: true });
  b.ball(0.0145, '#f4cbb0', { at: onEgg(head, 0, -0.06), size: [1.2, 0.9, 0.8] }, 9);
  trace(b, head, [[-0.13, -0.25], [-0.06, -0.31], [0, -0.325], [0.06, -0.31], [0.13, -0.25]], 0.0075, '#cf3a2a', 0.0055);
};

const kaeru: Draw = (b, look) => {
  const [coat, belly, dark, leaf] = ([
    ['#6fa84f', '#f4efc9', '#3f7336', '#3f8a5a'],
    ['#a9804f', '#f3e3c0', '#6e4d2f', '#5f8f4a'],
    ['#d95a45', '#ffe9cf', '#9a3226', '#4b8a50'],
    ['#efbb44', '#fff3cf', '#b8812a', '#3f8a5a'],
  ] as const)[look];
  // 蓮の葉の上に、子を背負って座る
  const pad = b.fresh();
  pad.sheet((u, v) => {
    const a = 0.12 + u * (TAU - 0.24);
    const r = v * 0.36;
    return [Math.sin(-a) * -r, 0.03 + v * v * 0.022 + Math.sin(a * 7) * 0.006 * v, Math.cos(a) * r];
  }, 44, 4, [leaf, '#5aa56a'], { snow: false });
  b.graft(pad, { at: [0, 0, 0], turn: 2.6 });
  b.cylinder(0.32, 0.28, 0.026, '#2f6b46', { at: [0, 0.014, 0], ground: true }, 32);
  const frog = (at: Vec3, s: number, turn: Vec3) => {
    const d = b.fresh();
    const body: Egg = { at: [0, 0.17, 0], r: 0.185, size: [1.05, 0.9, 1.05] };
    egg(d, body, coat, 22);
    spot(d, body, 0, -0.14, 0.78, belly, 1.014, [0.95, 0.95]);
    const head: Egg = { at: [0, 0.32, 0.06], r: 0.165, size: [1.18, 0.78, 1] };
    egg(d, head, coat, 22);
    [-1, 1].forEach(x => {
      const eye: Egg = { at: [x * 0.105, 0.425, 0.09], r: 0.062 };
      egg(d, eye, coat, 14);
      spot(d, eye, x * 0.18, 0.1, 0.78, '#ffffff', 1.02);
      spot(d, eye, x * 0.12, 0.1, 0.48, C.ink, 1.05);
      spot(d, eye, x * 0.12 - 0.17, 0.34, 0.16, '#ffffff', 1.08);
      spot(d, head, x * 0.75, -0.1, 0.16, '#f7a08f', 1.012);
      trace(d, head, range(8).map(i => [x * i * 0.125, -0.12 + i * i * 0.0065]), 0.0078, dark, 0.005);
      spot(d, head, x * 0.09, 0.14, 0.028, dark, 1.012);
      // たたんだ後ろ足と、ついた前足
      d.ball(0.088, coat, { at: [x * 0.175, 0.1, -0.03], size: [0.85, 0.95, 1.4], turn: [0.2, 0, 0] }, 16);
      stroke(d, [[x * 0.19, 0.045, -0.06], [x * 0.215, 0.022, 0.07]], 0.032, coat, 0.027);
      [-0.35, 0, 0.35].forEach(t => {
        stroke(d, [[x * 0.215, 0.018, 0.07], [x * 0.215 + Math.sin(t + x * 0.3) * 0.062, 0.014, 0.07 + Math.cos(t) * 0.058]], 0.0135, coat, 0.011);
        d.ball(0.0165, coat, { at: [x * 0.215 + Math.sin(t + x * 0.3) * 0.064, 0.015, 0.07 + Math.cos(t) * 0.06] }, 8);
        stroke(d, [[x * 0.095, 0.02, 0.185], [x * 0.095 + Math.sin(t) * 0.045, 0.014, 0.185 + Math.cos(t) * 0.042]], 0.0105, coat, 0.009);
      });
      stroke(d, [[x * 0.135, 0.2, 0.09], [x * 0.14, 0.11, 0.16], [x * 0.095, 0.03, 0.18]], 0.035, coat, 0.026);
      [[2.4, 0.4, 0.17], [1.9, 0.1, 0.13], [2.9, 0.62, 0.12]].forEach(([yaw, pitch, a]) => spot(d, body, x * (yaw as number), pitch as number, a as number, dark, 1.012));
    });
    spot(d, head, 0, 0.75, 0.14, dark, 1.012, [1.5, 0.8]);
    place(b, d, at, turn, s);
  };
  frog([0, 0.03, 0.05], 1, [0, 0, 0]);
  frog([0.0, 0.335, -0.115], 0.46, [0.12, -0.12, 0]);
  // 首に下げた札
  stroke(b, [[-0.15, 0.255, 0.13], [-0.105, 0.232, 0.185], [-0.045, 0.21, 0.222], [0.045, 0.21, 0.222], [0.105, 0.232, 0.185], [0.15, 0.255, 0.13]], 0.0058, C.cord);
  b.box(0.072, 0.096, 0.012, C.hinokiLight, { at: [0, 0.166, 0.255], turn: [-0.08, 0, 0] });
  [0.02, 0, -0.02].forEach((d, i) => b.box(0.034 - i * 0.004, 0.0062, 0.004, C.ink, { at: [0, 0.166 + d, 0.2625], turn: [-0.08, 0, 0] }));
  b.box(0.006, 0.058, 0.004, C.ink, { at: [0, 0.166, 0.263], turn: [-0.08, 0, 0] });
};

const hyotan: Draw = (b, look) => {
  const [skin, art, cord, light] = ([
    ['#d9a35a', '#7a4a2a', '#7a3f94', '#efc787'],
    ['#c93a28', C.gold, '#f6efe0', '#ea6a50'],
    ['#2f5f94', '#f5e6bd', '#d8432b', '#5f92c0'],
    ['#efbb42', '#b5432c', '#c8362a', '#ffe08a'],
  ] as const)[look];
  stand(b, 0.52, 0.44, 0.1, C.lacquer);
  const y = 0.1;
  cushion(b, look === 1 ? '#2f6d5e' : '#a5342a', C.goldLight, 0.16, y);
  const o = y + 0.04;
  // 大きな瓢箪と、その実
  const profile: Array<[number, number]> = [[0, 0], [0.06, 0.004], [0.13, 0.04], [0.168, 0.105], [0.17, 0.165], [0.14, 0.228], [0.092, 0.272], [0.07, 0.3], [0.077, 0.328], [0.106, 0.37], [0.112, 0.415], [0.094, 0.462], [0.058, 0.498], [0.032, 0.528], [0.024, 0.56], [0, 0.562]];
  const smooth = new THREE.SplineCurve(profile.map(([r, h]) => new THREE.Vector2(r, h))).getPoints(40).map((p): [number, number] => [Math.max(0, p.x), p.y]);
  turned(b, smooth, skin, [0, o, 0], undefined, 34);
  b.cylinder(0.019, 0.026, 0.05, C.hinokiDark, { at: [0.002, o + 0.58, 0], turn: [0, 0, -0.06] }, 12);
  b.ball(0.024, C.hinokiDark, { at: [0.004, o + 0.608, 0], size: [1.1, 0.7, 1.1] }, 12);
  const low: Egg = { at: [0, o + 0.135, 0], r: 0.172, size: [1, 0.82, 1] };
  const high: Egg = { at: [0, o + 0.4, 0], r: 0.113, size: [1, 0.86, 1] };
  spot(b, low, -0.62, 0.55, 0.13, light, 1.012, [0.6, 1.5]);
  spot(b, high, -0.62, 0.45, 0.13, light, 1.012, [0.6, 1.5]);
  // 絵付け: 蔓と葉、または六つの瓢箪で無病息災
  if (look === 0 || look === 2) {
    [0, 2.1, -2.1].forEach(turn => {
      trace(b, low, range(9).map(i => [turn - 0.7 + i * 0.18, -0.1 + Math.sin(i * 0.9) * 0.22]), 0.0055, art);
      [[-0.35, 0.22], [0.12, -0.22], [0.5, 0.2]].forEach(([yaw, pitch]) => {
        spot(b, low, turn + (yaw as number), pitch as number, 0.15, art, 1.016, [1.2, 0.85]);
        trace(b, low, [[turn + (yaw as number) - 0.12, pitch as number], [turn + (yaw as number) + 0.12, pitch as number]], 0.0028, skin);
      });
    });
    [0, 2.1, -2.1].forEach(turn => flower(b, high, turn, 0.0, 0.19, look === 0 ? '#fff3da' : art, look === 0 ? C.gold : '#d8432b', 1.02));
  } else {
    range(6).forEach(k => {
      const yaw = (k / 6) * TAU;
      spot(b, low, yaw, -0.1, 0.15, art, 1.016, [1, 0.95]);
      spot(b, low, yaw, 0.14, 0.1, art, 1.016);
      trace(b, low, [[yaw, 0.22], [yaw + 0.04, 0.34]], 0.0065, art, 0.004);
      trace(b, low, [[yaw - 0.1, 0.05], [yaw + 0.1, 0.05]], 0.0048, look === 1 ? '#fff1dc' : '#fff1dc');
    });
    // 肩の三つ巴
    [0, Math.PI].forEach(turn => range(3).forEach(k => {
      const a = (k / 3) * TAU + 0.4;
      spot(b, high, turn + Math.cos(a) * 0.15, Math.sin(a) * 0.17, 0.12, art, 1.018);
      trace(b, high, range(5).map(i => [turn + Math.cos(a + 0.4 + i * 0.32) * (0.2 + i * 0.03), Math.sin(a + 0.4 + i * 0.32) * (0.23 + i * 0.03)]), 0.0105, art, 0.003);
    }));
  }
  // くびれの緒
  [0, 1, 2].forEach(k => b.add(new THREE.TorusGeometry(0.076, 0.0098, 7, 28), cord, { at: [0, o + 0.29 + k * 0.015, 0], turn: [Math.PI / 2, 0, 0], smooth: true }));
  [-1, 1].forEach(x => {
    stroke(b, [[0, o + 0.305, 0.082], [x * 0.05, o + 0.338, 0.112], [x * 0.09, o + 0.312, 0.115], [x * 0.055, o + 0.285, 0.112], [0, o + 0.3, 0.088]], 0.0085, cord);
    stroke(b, [[0, o + 0.3, 0.09], [x * 0.03, o + 0.23, 0.163], [x * 0.045, o + 0.15, 0.187]], 0.0085, cord);
    b.ball(0.018, cord, { at: [x * 0.045, o + 0.145, 0.188] }, 10);
    b.cylinder(0.011, 0.028, 0.08, cord, { at: [x * 0.047, o + 0.1, 0.19] }, 14);
    b.cylinder(0.0135, 0.0135, 0.01, C.gold, { at: [x * 0.047, o + 0.133, 0.19] }, 12);
  });
  b.ball(0.02, cord, { at: [0, o + 0.303, 0.094], size: [1.2, 1, 0.8] }, 10);
};

const shishi: Draw = (b, look) => {
  const [skin, deep, mane, cloth] = ([
    ['#cf3522', '#8f2015', '#f7f0e2', '#2f7a58'],
    ['#37302f', '#1f1a1a', '#d9b26a', '#a92c1b'],
    ['#2f6f9f', '#1d4569', '#f7f0e2', '#c8433a'],
    ['#efb93f', '#b57f26', '#fffaf0', '#6b4597'],
  ] as const)[look];
  const line = look === 3 ? '#c8362a' : C.gold;
  // 唐草の布を敷いた台
  b.box(0.66, 0.09, 0.56, C.hinokiLight, { at: [0, 0.045, 0] });
  b.box(0.7, 0.02, 0.6, C.hinoki, { at: [0, 0.1, 0] });
  b.box(0.6, 0.01, 0.62, cloth, { at: [0, 0.114, 0] });
  b.box(0.6, 0.09, 0.008, cloth, { at: [0, 0.07, 0.308] });
  range(5).forEach(i => {
    const x = -0.22 + i * 0.11;
    b.add(new THREE.TorusGeometry(0.02, 0.0036, 5, 16, Math.PI * 1.6), C.cream, { at: [x, 0.078 + (i % 2) * 0.012, 0.314], turn: [0, 0, i], smooth: true });
    b.ball(0.006, C.cream, { at: [x, 0.078 + (i % 2) * 0.012, 0.314] }, 6);
  });
  b.box(0.6, 0.008, 0.01, C.gold, { at: [0, 0.03, 0.31] });
  const y = 0.12;
  // 上あごと額、下あご
  const skull: Egg = { at: [0, y + 0.3, -0.03], r: 0.215, size: [1.1, 0.78, 1.0] };
  egg(b, skull, skin, 30);
  b.box(0.36, 0.12, 0.3, skin, { at: [0, y + 0.24, 0.1] });
  b.box(0.38, 0.045, 0.33, skin, { at: [0, y + 0.205, 0.105] });
  b.box(0.34, 0.016, 0.29, deep, { at: [0, y + 0.176, 0.1] });
  b.box(0.34, 0.05, 0.3, skin, { at: [0, y + 0.055, 0.09] });
  b.box(0.3, 0.012, 0.27, '#8f2015', { at: [0, y + 0.086, 0.09] });
  b.ball(0.09, '#e0705c', { at: [0, y + 0.092, 0.13], size: [0.95, 0.25, 1.1] }, 14);
  b.box(0.3, 0.13, 0.16, deep, { at: [0, y + 0.12, -0.06] });
  // 金の歯
  range(8).forEach(i => {
    const x = -0.14 + i * 0.04;
    b.box(0.034, 0.03, 0.02, look === 3 ? '#fff6e0' : C.gold, { at: [x, y + 0.166, 0.245] });
    b.box(0.034, 0.028, 0.02, look === 3 ? '#fff6e0' : C.gold, { at: [x, y + 0.094, 0.228] });
  });
  [-1, 1].forEach(x => range(4).forEach(i => {
    b.box(0.02, 0.03, 0.045, look === 3 ? '#fff6e0' : C.gold, { at: [x * 0.166, y + 0.166, 0.2 - i * 0.055] });
    b.box(0.02, 0.028, 0.045, look === 3 ? '#fff6e0' : C.gold, { at: [x * 0.152, y + 0.094, 0.19 - i * 0.055] });
  }));
  // 鼻と、いからせた眉
  const nose: Egg = { at: [0, y + 0.285, 0.255], r: 0.066, size: [1.5, 0.78, 0.7] };
  egg(b, nose, skin, 20);
  [-1, 1].forEach(x => {
    b.ball(0.034, skin, { at: [x * 0.082, y + 0.278, 0.25], size: [1, 0.9, 0.9] }, 14);
    b.ball(0.018, C.ink, { at: [x * 0.07, y + 0.268, 0.282], size: [1, 0.8, 0.5] }, 10);
    stroke(b, range(6).map((i): Vec3 => [x * (0.115 + Math.sin(i * 0.8) * 0.02 - i * 0.004), y + 0.27 + Math.cos(i * 0.8) * 0.028, 0.268 - i * 0.004]), 0.0065, line);
    const eye: Egg = { at: [x * 0.115, y + 0.36, 0.145], r: 0.058, size: [1.15, 0.95, 0.85] };
    b.ball(0.07, line, { at: [x * 0.115, y + 0.36, 0.134], size: [1.16, 0.98, 0.8] }, 18);
    egg(b, eye, '#fffdf4', 18);
    spot(b, eye, -x * 0.12, -0.02, 0.62, '#f2b93c', 1.03);
    spot(b, eye, -x * 0.12, -0.02, 0.38, C.ink, 1.06);
    spot(b, eye, -x * 0.12 - 0.16, 0.2, 0.13, '#ffffff', 1.1);
    stroke(b, [[x * 0.035, y + 0.38, 0.2], [x * 0.09, y + 0.435, 0.178], [x * 0.17, y + 0.445, 0.13], [x * 0.225, y + 0.41, 0.07]], 0.026, deep, 0.013);
    stroke(b, [[x * 0.04, y + 0.405, 0.205], [x * 0.095, y + 0.458, 0.182], [x * 0.17, y + 0.47, 0.135]], 0.0075, line, 0.004);
    // 渦を巻く頬と、金の筋
    stroke(b, range(9).map((i): Vec3 => {
      const a = i * 0.72;
      const r = 0.042 - i * 0.0042;
      return [x * 0.192, y + 0.262 + Math.sin(a) * r, 0.1 + Math.cos(a) * r];
    }), 0.0065, line, 0.004);
    // 立てた耳
    b.cylinder(0.006, 0.05, 0.13, skin, { at: [x * 0.215, y + 0.485, -0.06], turn: [-0.2, 0, -x * 0.55], size: [1, 1, 0.55] }, 14);
    b.cylinder(0.004, 0.031, 0.092, line, { at: [x * 0.213, y + 0.478, -0.043], turn: [-0.2, 0, -x * 0.55], size: [1, 1, 0.45] }, 12);
  });
  // 額の宝珠
  b.ball(0.032, line, { at: [0, y + 0.462, 0.1], size: [1, 1, 0.7] }, 14);
  b.cylinder(0.002, 0.02, 0.034, line, { at: [0, y + 0.498, 0.092], turn: [-0.2, 0, 0] }, 10);
  // 流れるたてがみ
  range(15).forEach(i => {
    const a = ((i - 7) / 7) * 1.75;
    const top: Vec3 = [Math.sin(a) * 0.15, y + 0.4 + Math.cos(a) * 0.075, -0.1];
    const mid: Vec3 = [Math.sin(a) * 0.28, y + 0.33 + Math.cos(a) * 0.12, -0.2 - (i % 2) * 0.03];
    const end: Vec3 = [Math.sin(a) * 0.325, y + 0.14 + Math.cos(a) * 0.08, -0.26 - (i % 2) * 0.025];
    stroke(b, [top, mid, end], 0.034, mane, 0.013);
  });
  range(7).forEach(i => stroke(b, [[(i - 3) * 0.045, y + 0.455, -0.05], [(i - 3) * 0.06, y + 0.49, -0.13], [(i - 3) * 0.066, y + 0.4, -0.23]], 0.03, mane, 0.018));
  // あごひげ
  range(7).forEach(i => stroke(b, [[(i - 3) * 0.036, y + 0.04, 0.238], [(i - 3) * 0.04, y + 0.012, 0.268], [(i - 3) * 0.042, y - 0.012 - (i % 2) * 0.01, 0.285]], 0.0125, mane, 0.005));
};

const denden: Draw = (b, look) => {
  const [rim, skin, art, cord] = ([
    [RED, '#fff1d6', '#2c2a30', C.gold],
    ['#2f5f94', '#fff1d6', '#d8432b', '#f6efe0'],
    ['#e58aa6', '#fff6ee', '#e0607f', '#7a4a9a'],
    ['#37302f', '#f6cf68', '#c8362a', C.cord],
  ] as const)[look];
  // 桐の台に立てた、大きな太鼓
  b.cylinder(0.2, 0.225, 0.05, C.lacquer, { at: [0, 0.025, 0] }, 28);
  b.cylinder(0.13, 0.19, 0.035, C.hinokiDark, { at: [0, 0.067, 0] }, 28);
  b.cylinder(0.015, 0.02, 0.32, C.hinokiLight, { at: [0, 0.23, 0] }, 14);
  [0.12, 0.31].forEach(h => b.cylinder(0.025, 0.025, 0.022, rim, { at: [0, h, 0] }, 14));
  range(5).forEach(i => b.add(new THREE.TorusGeometry(0.0205, 0.006, 6, 16), cord, { at: [0, 0.165 + i * 0.02, 0], turn: [Math.PI / 2 + 0.2, 0, 0], smooth: true }));
  const y = 0.545;
  const flat: Vec3 = [Math.PI / 2, 0, 0];
  b.cylinder(0.215, 0.215, 0.13, rim, { at: [0, y, 0], turn: flat }, 40);
  b.cylinder(0.223, 0.223, 0.045, look === 3 ? C.gold : skin, { at: [0, y, 0], turn: flat }, 40);
  range(12).forEach(i => {
    const a = (i / 12) * TAU;
    flowerFlat(b, [Math.sin(a) * 0.224, y + Math.cos(a) * 0.224, 0], a, art, C.gold);
  });
  [-1, 1].forEach(z => {
    b.cylinder(0.198, 0.198, 0.01, skin, { at: [0, y, z * 0.066], turn: flat }, 40);
    b.add(new THREE.TorusGeometry(0.203, 0.012, 7, 40), rim, { at: [0, y, z * 0.066], smooth: true });
    range(20).forEach(i => {
      const a = (i / 20) * TAU;
      b.ball(0.0085, C.gold, { at: [Math.sin(a) * 0.205, y + Math.cos(a) * 0.205, z * 0.077] }, 7);
    });
    const disc = (x: number, h: number, r: number, color: string, lift = 0) => b.cylinder(r, r, 0.004, color, { at: [x * z, y + h, z * (0.073 + lift)], turn: flat }, 20);
    if (look === 2) {
      // 桜
      range(5).forEach(k => {
        const a = (k / 5) * TAU;
        disc(Math.sin(a) * 0.068, Math.cos(a) * 0.068, 0.046, art);
        disc(Math.sin(a) * 0.075, Math.cos(a) * 0.075, 0.034, '#f7b3c6', 0.002);
        b.limb([0, y, z * 0.08], [Math.sin(a) * 0.055 * z, y + Math.cos(a) * 0.055, z * 0.08], 0.003, 0.002, '#fff3d6');
        disc(Math.sin(a + 0.63) * 0.145, Math.cos(a + 0.63) * 0.145, 0.018, '#f7b3c6');
      });
      disc(0, 0, 0.018, C.gold, 0.006);
    } else {
      // 三つ巴
      range(3).forEach(k => {
        const a = (k / 3) * TAU + 0.5;
        disc(Math.sin(a) * 0.065, Math.cos(a) * 0.065, 0.047, art);
        stroke(b, range(7).map((i): Vec3 => {
          const t = a + 0.35 + i * 0.26;
          const r = 0.088 + i * 0.007;
          return [Math.sin(t) * r * z, y + Math.cos(t) * r, z * 0.0725];
        }), 0.019, art, 0.004);
      });
      if (look === 3) b.add(new THREE.TorusGeometry(0.158, 0.006, 6, 40), art, { at: [0, y, z * 0.073], smooth: true });
    }
  });
  b.ball(0.026, C.gold, { at: [0, y + 0.236, 0] }, 14);
  // 振ると打つ、紐の先の玉
  [-1, 1].forEach(x => {
    stroke(b, [[x * 0.22, y, 0], [x * 0.285, y - 0.02, 0.03], [x * 0.325, y - 0.09, 0.05], [x * 0.33, y - 0.17, 0.055]], 0.0062, cord);
    b.ball(0.033, look === 3 ? C.gold : rim, { at: [x * 0.33, y - 0.2, 0.055] }, 16);
    b.add(new THREE.TorusGeometry(0.0335, 0.0045, 6, 20), C.goldLight, { at: [x * 0.33, y - 0.2, 0.055], turn: [Math.PI / 2, 0, 0], smooth: true });
    // 柄に結んだ房
    stroke(b, [[0, 0.3, 0.02], [x * 0.05, 0.325, 0.05], [x * 0.085, 0.285, 0.055], [x * 0.045, 0.265, 0.05], [0, 0.298, 0.03]], 0.0088, cord);
    stroke(b, [[0, 0.295, 0.03], [x * 0.035, 0.22, 0.055], [x * 0.045, 0.17, 0.06]], 0.0085, cord, 0.012);
  });
};

/** 胴のまわりに並べる、平たい小花 */
const flowerFlat = (b: Parameters<Draw>[0], [x, y, z]: Vec3, a: number, color: string, heart: string) => {
  range(5).forEach(k => {
    const t = (k / 5) * TAU;
    const side = Math.cos(t) * 0.011;
    b.ball(0.0085, color, { at: [x + Math.cos(a) * side, y - Math.sin(a) * side, z + Math.sin(t) * 0.011], size: [0.9, 0.9, 0.9] }, 6);
  });
  b.ball(0.0062, heart, { at: [x * 1.012, y + Math.cos(a) * 0.004, z] }, 6);
};

export const TOYS: Record<Extract<CharmKind, 'inu' | 'tora' | 'hato' | 'kokeshi' | 'koboshi' | 'uso' | 'fukusuke' | 'kaeru' | 'hyotan' | 'shishi' | 'denden'>, Draw> = {
  inu, tora, hato, kokeshi, koboshi, uso, fukusuke, kaeru, hyotan, shishi, denden
};
