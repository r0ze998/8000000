import * as THREE from 'three';
import { getWear } from '../constants/wear';
import { WearId } from '../types';
import type { HeadCover, Sleeve } from './avatarBody';
import {
  arc, ball, both, box, cone, cord, HEAD_R, HEAD_Y, INK, limb, line, mark, mix, NECK, onHead, pivot, PLAIN, range, RED, ring, strap, TAU, Vec3, WAIST, wrap
} from './avatarParts';
import { ModelBuilder } from './modelBuilder';

// 分身の装い。かぶりものと面は頭に、羽織りものと背負うものは胴に、持ち物は右手に付ける。
// 持ち物だけは、握ったところを原点にする

const STRAW: [string, string, string] = ['#dcb870', '#cda45a', '#e9cd8d'];
const GOLD = '#e3b04b';

type Draw = (b: ModelBuilder) => void;

// =============================================================================
// かぶりもの
// =============================================================================

const flower = (b: ModelBuilder, at: Vec3, out: Vec3, size: number, color: string, center = '#f6d060') => {
  const normal = new THREE.Vector3(...out).normalize();
  const side = new THREE.Vector3(0, 1, 0).cross(normal).normalize();
  const up = normal.clone().cross(side);
  range(5).forEach(i => {
    const a = (i / 5) * TAU;
    const petal = side.clone().multiplyScalar(Math.cos(a) * size).addScaledVector(up, Math.sin(a) * size).add(new THREE.Vector3(...at));
    ball(b, size * 0.72, color, petal.toArray() as Vec3, [1, 1, 1], [0, 0, 0], 8);
  });
  ball(b, size * 0.5, center, new THREE.Vector3(...at).addScaledVector(normal, size * 0.55).toArray() as Vec3, [1, 1, 1], [0, 0, 0], 8);
};

const drawSugegasa: Draw = b => {
  const y = HEAD_Y + 0.155;
  range(34).forEach(i =>
    b.add(new THREE.LatheGeometry([[0.335, 0], [0.18, 0.085], [0.015, 0.185]].map(([x, h]) => new THREE.Vector2(x, h)), 1, (i / 34) * TAU, TAU / 34 + 0.004), STRAW[i % 3] as string, { at: [0, y, 0], turn: [0.1, 0, 0], ...PLAIN })
  );
  b.add(new THREE.ConeGeometry(0.33, 0.17, 34, 1, true).scale(-1, 1, 1), '#8d6a38', { at: [0, y + 0.082, 0], turn: [0.1, 0, 0], smooth: true, ...PLAIN });
  [0.332, 0.225, 0.12].forEach((r, i) => ring(b, r, i ? 0.0045 : 0.009, '#a87f3f', [0, y + (0.335 - r) * 0.565, (0.335 - r) * 0.05], 0.1));
  both(s => limb(b, [s * 0.19, y - 0.01, 0.05], [s * 0.05, HEAD_Y - 0.195, 0.105], 0.006, 0.006, RED));
};

const HEAD: Partial<Record<WearId, { cover: HeadCover; draw: Draw }>> = {
  sugegasa: { cover: 'cap', draw: drawSugegasa },
  antlers: {
    cover: 'none',
    draw: b => {
      ring(b, 0.214, 0.012, '#7a4a30', [0, HEAD_Y + 0.085, -0.008], -0.12);
      both(s => {
        const branch = (from: Vec3, to: Vec3, thick: number) => limb(b, [s * from[0], HEAD_Y + from[1], from[2]], [s * to[0], HEAD_Y + to[1], to[2]], thick, thick * 0.62, '#c79a62');
        branch([0.075, 0.19, 0], [0.12, 0.29, -0.02], 0.017);
        branch([0.12, 0.285, -0.02], [0.185, 0.37, -0.035], 0.012);
        branch([0.115, 0.275, -0.02], [0.085, 0.36, 0.01], 0.011);
        branch([0.15, 0.325, -0.03], [0.21, 0.33, -0.01], 0.009);
        [[0.185, 0.37, -0.035], [0.085, 0.36, 0.01], [0.21, 0.33, -0.01]].forEach(([x, y, z]) => ball(b, 0.009, '#efd9ae', [s * (x as number), HEAD_Y + (y as number), z as number], [1, 1, 1], [0, 0, 0], 8));
        // 根もとの紅葉
        range(3).forEach(i => ball(b, 0.024, i === 1 ? '#e08a3c' : '#cf4a30', [s * (0.075 + i * 0.02), HEAD_Y + 0.185 - i * 0.012, 0.035 - i * 0.012], [1, 0.4, 0.8], [0.6, i, s * 0.4], 8));
      });
    }
  },
  'rabbit-hood': {
    cover: 'hood',
    draw: b => {
      const [white, pink] = ['#fbf4ec', '#f3b3b0'];
      const [r, gap] = [0.232, 0.98];
      b.add(new THREE.SphereGeometry(r, 34, 24, 0, TAU, gap, Math.PI - gap).rotateX(Math.PI / 2), white, { at: [0, HEAD_Y, -0.006], smooth: true, ...PLAIN });
      b.add(new THREE.TorusGeometry(r * Math.sin(gap), 0.0165, 8, 40), pink, { at: [0, HEAD_Y, r * Math.cos(gap) - 0.004], smooth: true, ...PLAIN });
      wrap(b, [[0.478, 0.135], [0.5, 0.142], [0.545, 0.118], [0.6, 0.12]], white, 0.5, [0, 0, 0], 0.95);
      both(s => {
        ball(b, 0.05, white, [s * 0.088, HEAD_Y + 0.31, -0.03], [0.9, 2.5, 0.55], [-0.12, 0, -s * 0.16]);
        ball(b, 0.031, pink, [s * 0.088, HEAD_Y + 0.305, -0.008], [0.85, 2.9, 0.4], [-0.12, 0, -s * 0.16]);
        ball(b, 0.022, RED, [s * 0.026, NECK + 0.002, 0.138], [1.2, 0.8, 0.6], [0, 0, s * 0.4], 10);
      });
      ball(b, 0.011, RED, [0, NECK + 0.002, 0.146], [1, 1, 1], [0, 0, 0], 8);
    }
  },
  hachimaki: {
    cover: 'none',
    draw: b => {
      const at = (a: number, y: number, r = 0.226): Vec3 => [Math.sin(a) * r, HEAD_Y + y + Math.cos(a) * 0.012, Math.cos(a) * r - 0.01];
      [0.07, 0.086, 0.102].forEach((y, i) => cord(b, range(33).map(k => at((k / 32) * TAU, y, 0.223 - i * 0.004)), 0.0125, i === 1 ? '#f1ece0' : '#fbf8f0'));
      range(26).forEach(i => ball(b, 0.0066, '#3d5a8a', at((i / 26) * TAU, 0.078 + (i % 2) * 0.018, 0.2345), [1, 1, 1], [0, 0, 0], 6));
      const knot = at(0.62, 0.092, 0.243);
      ball(b, 0.024, '#fbf8f0', knot);
      both(s => limb(b, knot, [knot[0] + s * 0.035 + 0.02, knot[1] + 0.055 - (s > 0 ? 0.012 : 0), knot[2] + 0.012], 0.01, 0.024, '#fbf8f0'));
    }
  },
  beret: {
    cover: 'cap',
    draw: b => {
      const cloth = '#a8483a';
      ball(b, 0.2, cloth, [0.022, HEAD_Y + 0.165, -0.035], [1.12, 0.42, 1.08], [-0.16, 0, -0.2], 26);
      ring(b, 0.176, 0.016, mix(cloth, INK, 0.3), [0.004, HEAD_Y + 0.124, -0.02], -0.14);
      limb(b, [0.036, HEAD_Y + 0.243, -0.044], [0.05, HEAD_Y + 0.28, -0.048], 0.009, 0.006, mix(cloth, INK, 0.3));
    }
  },
  'flower-crown': {
    cover: 'none',
    draw: b => {
      const colors = ['#f7c3cf', '#fffaf0', '#f4d06a', '#b7a5dc'];
      range(28).forEach(i => {
        const a = (i / 28) * TAU;
        ball(b, 0.026, i % 2 ? '#7fa352' : '#5f8a48', [Math.sin(a) * 0.212, HEAD_Y + 0.098 + (i % 3) * 0.008, Math.cos(a) * 0.212 - 0.01], [1, 0.45, 0.7], [0.5, a, i], 8);
      });
      range(13).forEach(i => {
        const a = (i / 13) * TAU;
        flower(b, [Math.sin(a) * 0.226, HEAD_Y + 0.107 + (i % 2) * 0.012, Math.cos(a) * 0.226 - 0.01], [Math.sin(a), 0.4, Math.cos(a)], i % 3 ? 0.0165 : 0.022, colors[i % 4] as string, i % 4 === 2 ? '#b9652e' : '#f6d060');
      });
    }
  }
};

// =============================================================================
// お面。顔に着けた形で作り、ふだんは頭の横へ回して見せる
// =============================================================================

const MASK_R = 0.242;

const shell = (b: ModelBuilder, color: string, rim: string, size: Vec3 = [1, 1, 1], span = 0.8) => {
  b.add(new THREE.SphereGeometry(MASK_R, 30, 14, 0, TAU, 0, span).rotateX(Math.PI / 2), color, { at: [0, HEAD_Y, 0], size, smooth: true, ...PLAIN });
  b.add(new THREE.TorusGeometry(MASK_R * Math.sin(span), 0.008, 7, 36), rim, { at: [0, HEAD_Y, MASK_R * Math.cos(span)], size: [size[0], size[1], 1], smooth: true, ...PLAIN });
};
const paint = (b: ModelBuilder, x: number, y: number, size: [number, number], color: string, roll = 0) => mark(b, x, y, size, color, MASK_R + 0.002, roll);
const stroke = (b: ModelBuilder, points: Array<[number, number]>, thick: number, color: string) => line(b, points, thick, color, MASK_R + 0.002);

const MASK: Partial<Record<WearId, Draw>> = {
  'fox-mask': b => {
    shell(b, '#fffaf2', '#e7dccb', [0.96, 1.02, 1]);
    both(s => {
      cone(b, 0.056, 0.13, '#fffaf2', [s * 0.1, HEAD_Y + 0.195, 0.135], [0.1, 0, -s * 0.22], [1, 1, 0.42]);
      cone(b, 0.033, 0.088, RED, [s * 0.099, HEAD_Y + 0.186, 0.153], [0.1, 0, -s * 0.22], [1, 1, 0.35]);
      stroke(b, [[s * 0.04, 0.012], [s * 0.074, 0.034], [s * 0.112, 0.056]], 0.0075, INK);
      stroke(b, [[s * 0.05, 0.036], [s * 0.082, 0.062], [s * 0.112, 0.082]], 0.005, RED);
      range(2).forEach(i => stroke(b, [[s * 0.085, -0.05 - i * 0.026], [s * 0.132, -0.034 - i * 0.03]], 0.0052, RED));
    });
    ball(b, 0.055, '#fffaf2', [0, HEAD_Y - 0.055, MASK_R - 0.028], [1, 0.72, 1.1]);
    ball(b, 0.0115, INK, [0, HEAD_Y - 0.04, MASK_R + 0.032], [1.3, 0.9, 0.8], [0, 0, 0], 10);
    paint(b, 0, 0.105, [0.011, 0.026], RED);
    ball(b, 0.012, GOLD, [0, HEAD_Y - 0.165, 0.18], [1, 1, 1], [0, 0, 0], 10);
  },
  'cock-mask': b => {
    shell(b, '#fffaf2', '#eadfce');
    [-0.05, 0, 0.05].forEach((x, i) => ball(b, i === 1 ? 0.044 : 0.036, RED, [0, HEAD_Y + 0.185 + (i === 1 ? 0.026 : 0.004), 0.15 - x], [0.42, 1.2, 0.9]));
    cone(b, 0.042, 0.095, '#e9ac3c', [0, HEAD_Y - 0.024, MASK_R + 0.028], [Math.PI / 2 + 0.2, 0, 0], [1.05, 1, 0.8]);
    both(s => {
      ball(b, 0.026, RED, [s * 0.02, HEAD_Y - 0.088, MASK_R - 0.012], [0.7, 1.4, 0.6]);
      paint(b, s * 0.082, 0.03, [0.031, 0.031], '#f0c14e');
      mark(b, s * 0.082, 0.03, [0.016, 0.018], INK, MASK_R + 0.008);
      range(2).forEach(i => stroke(b, [[s * (0.1 + i * 0.022), -0.06 + i * 0.016], [s * (0.108 + i * 0.022), -0.1 + i * 0.016]], 0.005, '#d8cbb6'));
    });
  },
  'crow-mask': b => {
    const black = '#3b3644';
    shell(b, black, '#262230', [0.98, 1, 1]);
    b.limb([0, HEAD_Y - 0.012, MASK_R - 0.03], [0, HEAD_Y - 0.075, MASK_R + 0.115], 0.05, 0.007, '#5c5564', PLAIN);
    limb(b, [0, HEAD_Y - 0.048, MASK_R - 0.03], [0, HEAD_Y - 0.082, MASK_R + 0.08], 0.034, 0.006, '#45404e');
    both(s => {
      paint(b, s * 0.085, 0.036, [0.03, 0.03], GOLD);
      mark(b, s * 0.085, 0.036, [0.019, 0.021], '#1d1922', MASK_R + 0.007);
      range(3).forEach(i => limb(b, [s * 0.1, HEAD_Y + 0.11 - i * 0.05, 0.17], [s * (0.2 - i * 0.004), HEAD_Y + 0.165 - i * 0.075, 0.09], 0.026, 0.004, i % 2 ? '#4d4758' : black));
    });
    range(3).forEach(i => limb(b, [(i - 1) * 0.03, HEAD_Y + 0.15, 0.17], [(i - 1) * 0.055, HEAD_Y + 0.23, 0.1], 0.024, 0.003, '#4d4758'));
  },
  'monkey-mask': b => {
    const [fur, face] = ['#a87a4e', '#ee9a80'];
    shell(b, fur, '#8a6038');
    both(s => {
      ball(b, 0.036, fur, [s * 0.17, HEAD_Y, 0.15], [0.7, 1, 0.7]);
      ball(b, 0.022, face, [s * 0.176, HEAD_Y, 0.165], [0.7, 1, 0.7]);
      paint(b, s * 0.05, 0.03, [0.062, 0.056], face);
      mark(b, s * 0.052, 0.022, [0.0115, 0.015], INK, MASK_R + 0.009);
      stroke(b, arc(s * 0.054, 0.06, 0.022, 0.009), 0.005, '#7b4a30');
    });
    ball(b, 0.082, face, [0, HEAD_Y - 0.06, MASK_R - 0.05], [1.12, 0.78, 0.85]);
    both(s => ball(b, 0.0055, '#7b3a30', [s * 0.012, HEAD_Y - 0.034, MASK_R + 0.018], [1, 1, 1], [0, 0, 0], 6));
    cord(b, arc(0, -0.072, 0.04, -0.018).map(([x, y]) => [x, HEAD_Y + y, MASK_R + 0.02 - x * x * 7] as Vec3), 0.005, '#a33c34');
  },
  'tengu-mask': b => {
    const red = '#cc3f30';
    shell(b, red, '#8d2a22');
    limb(b, [0, HEAD_Y - 0.01, MASK_R - 0.02], [0, HEAD_Y + 0.022, MASK_R + 0.17], 0.029, 0.021, '#d64c3a');
    ball(b, 0.0215, '#d64c3a', [0, HEAD_Y + 0.022, MASK_R + 0.17]);
    both(s => {
      paint(b, s * 0.075, 0.03, [0.026, 0.02], GOLD);
      mark(b, s * 0.073, 0.028, [0.011, 0.013], INK, MASK_R + 0.007);
      range(3).forEach(i => limb(b, [s * (0.045 + i * 0.022), HEAD_Y + 0.066 + i * 0.006, MASK_R - 0.012 - i * 0.012], [s * (0.07 + i * 0.03), HEAD_Y + 0.098 + i * 0.01, MASK_R - 0.012 - i * 0.024], 0.015, 0.004, '#fffaf0'));
      range(3).forEach(i => limb(b, [s * (0.014 + i * 0.016), HEAD_Y - 0.06, MASK_R - 0.006 - i * 0.004], [s * (0.034 + i * 0.032), HEAD_Y - 0.094 - i * 0.004, MASK_R - 0.008 - i * 0.014], 0.013, 0.004, '#fffaf0'));
    });
    stroke(b, arc(0, -0.102, 0.036, -0.008), 0.0065, '#5d1a18');
    range(5).forEach(i => limb(b, [(i - 2) * 0.017, HEAD_Y - 0.125, MASK_R - 0.03], [(i - 2) * 0.013, HEAD_Y - 0.195 + Math.abs(i - 2) * 0.012, MASK_R - 0.045], 0.015, 0.003, '#fffaf0'));
  },
  'hyottoko-mask': b => {
    const skin = '#f6d3a8';
    shell(b, skin, '#c99f6e', [0.98, 1.02, 1]);
    // 豆絞りの頬かむり
    b.add(new THREE.SphereGeometry(MASK_R + 0.006, 30, 8, Math.PI, Math.PI, 0.52, 0.32).rotateX(Math.PI / 2), '#fbf8f0', { at: [0, HEAD_Y, 0], smooth: true, ...PLAIN });
    range(9).forEach(i => {
      const a = Math.PI * (0.08 + (i / 8) * 0.84);
      mark(b, Math.cos(a) * 0.152, Math.sin(a) * 0.152, [0.009, 0.009], '#3d5a8a', MASK_R + 0.009);
    });
    paint(b, -0.062, 0.034, [0.025, 0.027], '#ffffff');
    paint(b, 0.068, 0.036, [0.021, 0.019], '#ffffff');
    mark(b, -0.056, 0.032, [0.011, 0.013], INK, MASK_R + 0.007);
    mark(b, 0.071, 0.034, [0.0095, 0.011], INK, MASK_R + 0.007);
    stroke(b, arc(-0.066, 0.076, 0.03, 0.013), 0.0068, INK);
    stroke(b, arc(0.07, 0.066, 0.026, 0.006), 0.0068, INK);
    ball(b, 0.022, '#eeb888', [0, HEAD_Y - 0.008, MASK_R], [1.1, 0.9, 0.9], [0, 0, 0], 12);
    both(s => paint(b, s * 0.1, -0.05, [0.024, 0.02], '#ef9478'));
    // 横へとがらせた口
    limb(b, [0.012, HEAD_Y - 0.076, MASK_R - 0.03], [0.05, HEAD_Y - 0.07, MASK_R + 0.034], 0.034, 0.02, '#eeb888');
    b.add(new THREE.TorusGeometry(0.0165, 0.0085, 7, 18), '#c8503f', { at: [0.05, HEAD_Y - 0.07, MASK_R + 0.034], turn: [0, 0.55, 0], smooth: true, ...PLAIN });
  },
  'okame-mask': b => {
    const white = '#fff6ee';
    shell(b, white, '#e4cfc2', [1, 1, 1], 0.82);
    // 分けた髪
    b.add(new THREE.SphereGeometry(MASK_R + 0.005, 30, 8, Math.PI * 1.02, Math.PI * 0.96, 0.5, 0.34).rotateX(Math.PI / 2), '#332a36', { at: [0, HEAD_Y, 0], smooth: true, ...PLAIN });
    both(s => {
      ball(b, 0.052, '#fff1e8', [s * 0.074, HEAD_Y - 0.055, MASK_R - 0.05], [1, 0.95, 0.75]);
      mark(b, s * 0.092, -0.052, [0.022, 0.017], '#f3a99b', MASK_R + 0.007);
      stroke(b, arc(s * 0.06, 0.012, 0.027, 0.013), 0.006, INK);
      paint(b, s * 0.048, 0.078, [0.018, 0.0105], '#6b5a66', s * 0.2);
    });
    ball(b, 0.0125, '#fbe3d6', [0, HEAD_Y - 0.022, MASK_R + 0.003], [1.15, 0.9, 0.9], [0, 0, 0], 10);
    paint(b, 0, -0.084, [0.018, 0.0125], RED);
    stroke(b, [[-0.014, -0.084], [0, -0.086], [0.014, -0.084]], 0.0022, '#8c241d');
  },
  glasses: b => {
    const z = HEAD_R + 0.014;
    both(s => {
      const [, y, depth] = onHead(s * 0.068, -0.02, z);
      b.add(new THREE.TorusGeometry(0.042, 0.0052, 8, 30), GOLD, { at: [s * 0.068, y, depth + 0.004], turn: [0, s * 0.3, 0], smooth: true, ...PLAIN });
      cord(b, [[s * 0.108, y + 0.006, depth - 0.012], [s * 0.18, y + 0.012, 0.12], [s * 0.222, y + 0.012, 0.01]], 0.0045, GOLD);
    });
    cord(b, [[-0.028, HEAD_Y - 0.016, z + 0.001], [0, HEAD_Y - 0.008, z + 0.005], [0.028, HEAD_Y - 0.016, z + 0.001]], 0.0045, GOLD);
  }
};

/** 顔に着けたままで、頭の横へは回さない面 */
export const isFixedMask = (id: WearId): boolean => id === 'glasses';

// =============================================================================
// 羽織りもの
// =============================================================================

const COAT: Array<[number, number]> = [[0.168, 0.184], [0.25, 0.166], [0.33, 0.15], [0.4, 0.142], [0.487, 0.113], [0.524, 0.064]];
const coatRadius = (y: number) => {
  const i = Math.max(1, COAT.findIndex(([height]) => height >= y));
  const [[y0, r0], [y1, r1]] = [COAT[i - 1], COAT[i]] as [[number, number], [number, number]];
  return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0);
};
const GAP = 0.34;
const onCoat = (a: number, y: number, out = 0): Vec3 => [Math.sin(a) * (coatRadius(y) + out), y, Math.cos(a) * (coatRadius(y) + out) * 0.86];

/** 前を開けて羽織る、短い着物 */
const drawCoat = (b: ModelBuilder, color: string, edge: string) => {
  wrap(b, COAT, color, GAP);
  // 裏地。前の開きからのぞく
  b.add(new THREE.LatheGeometry(COAT.map(([y, r]) => new THREE.Vector2(r - 0.004, y)), 34, GAP, TAU - GAP * 2).scale(-1, 1, 1), mix(color, INK, 0.35), { size: [1, 1, 0.86], smooth: true, ...PLAIN });
  both(s => cord(b, range(9).map(i => onCoat(s * (GAP + 0.02) * (1 + Math.max(0, i - 6) * 0.35), 0.17 + (i / 8) * 0.348, 0.002)), 0.012, edge));
  cord(b, range(25).map(i => onCoat(GAP + (i / 24) * (TAU - GAP * 2), 0.172, 0.001)), 0.0065, edge);
};

const OUTER: Partial<Record<WearId, { sleeve: Sleeve | null; draw: Draw }>> = {
  happi: {
    sleeve: { color: '#2f4f86', trim: '#f6f0e0' },
    draw: b => {
      drawCoat(b, '#2f4f86', RED);
      // 裾の波と、背に立つ御柱
      range(20).forEach(i => {
        const a = GAP + 0.14 + (i / 19) * (TAU - GAP * 2 - 0.28);
        ball(b, 0.013, '#f6f0e0', onCoat(a, 0.2 + (i % 2) * 0.014), [1, 0.62, 0.6], [0, a, 0], 8);
      });
      const [x, , z] = onCoat(Math.PI, 0.38, 0.013);
      b.add(new THREE.CylinderGeometry(0.056, 0.056, 0.006, 28), '#f6f0e0', { at: [x, 0.382, z], turn: [Math.PI / 2 - 0.12, 0, 0], smooth: true, ...PLAIN });
      [-0.026, 0, 0.026].forEach((dx, i) => box(b, [0.011, i === 1 ? 0.074 : 0.052, 0.006], RED, [dx, 0.38, z - 0.005], [-0.12, 0, 0]));
    }
  },
  'cloud-haori': {
    sleeve: { color: '#a9b7d6', trim: '#fbfaf6' },
    draw: b => {
      drawCoat(b, '#a9b7d6', '#fbfaf6');
      // 幾重にも立つ雲
      range(9).forEach(i => {
        const a = GAP + 0.3 + (i / 8) * (TAU - GAP * 2 - 0.6);
        const y = 0.215 + (i % 2) * 0.075;
        [[-0.13, 0, 0.018], [0, 0.012, 0.025], [0.14, 0.002, 0.017]].forEach(([da, dy, r]) => ball(b, r as number, '#fbfaf6', onCoat(a + (da as number), y + (dy as number), -0.004), [1.1, 0.85, 0.5], [0, a + (da as number), 0], 12));
        cord(b, range(5).map(k => onCoat(a - 0.26 + k * 0.13, y - 0.013, 0.003)), 0.005, '#fbfaf6');
      });
      both(s => limb(b, [s * 0.052, 0.375, 0.128], [0, 0.365, 0.142], 0.005, 0.005, '#6f5aa8'));
      ball(b, 0.013, '#6f5aa8', [0, 0.362, 0.143]);
    }
  },
  'maple-haori': {
    sleeve: { color: '#f3e3c3', trim: '#c9502f' },
    draw: b => {
      drawCoat(b, '#f3e3c3', '#c9502f');
      const colors = ['#cf4a30', '#e08a3c', '#b53a38', '#dba63f'];
      range(17).forEach(i => {
        const a = GAP + 0.2 + (i / 16) * (TAU - GAP * 2 - 0.4);
        const y = 0.205 + ((i * 7) % 5) * 0.034 + (i % 4 === 0 ? 0.06 : 0);
        const center = onCoat(a, y, 0.002);
        range(5).forEach(k => {
          const t = (k - 2) * 0.72 + i;
          const reach = 0.032 - Math.abs(k - 2) * 0.003;
          limb(b, center, onCoat(a + (Math.sin(t) * reach) / coatRadius(y), y + Math.cos(t) * reach, 0.002), 0.009, 0.0012, colors[i % 4] as string);
        });
      });
      both(s => limb(b, [s * 0.052, 0.375, 0.128], [0, 0.365, 0.142], 0.005, 0.005, '#8a3a2c'));
      ball(b, 0.013, '#8a3a2c', [0, 0.362, 0.143]);
    }
  },
  mino: {
    sleeve: null,
    draw: b => {
      wrap(b, [[0.33, 0.165], [0.42, 0.15], [0.52, 0.06]], '#a8843f');
      range(3).forEach(row =>
        range(36).forEach(i => {
          const a = (i / 36) * TAU + row * 0.09;
          const [y, r] = [0.52 - row * 0.075, 0.058 + row * 0.045];
          limb(b, [Math.cos(a) * r, y, Math.sin(a) * r * 0.86], [Math.cos(a) * (r + 0.098), y - 0.13, Math.sin(a) * (r + 0.098) * 0.92], 0.0165, 0.0085, STRAW[(i + row) % 3] as string);
        })
      );
      cord(b, [[-0.03, 0.5, 0.115], [0, 0.485, 0.128], [0.03, 0.5, 0.115]], 0.0075, RED);
      both(s => limb(b, [0, 0.487, 0.128], [s * 0.022, 0.42, 0.163], 0.006, 0.0075, RED));
    }
  },
  hoodie: {
    sleeve: { color: '#e9e4d8', trim: '#d2cbbb', isSlim: true },
    draw: b => {
      const [cloth, dark] = ['#e9e4d8', '#cfc7b6'];
      wrap(b, [[0.222, 0.152], [0.25, 0.163], [0.33, 0.156], [0.41, 0.144], [0.487, 0.114], [0.526, 0.068]], cloth);
      wrap(b, [[0.205, 0.155], [0.238, 0.157]], dark);
      // 前のポケットと、首の後ろに垂れた頭巾
      box(b, [0.115, 0.06, 0.012], dark, [0, 0.29, 0.135], [0.02, 0, 0]);
      b.add(new THREE.TorusGeometry(0.082, 0.03, 10, 26), cloth, { at: [0, 0.515, -0.012], turn: [Math.PI / 2 - 0.24, 0, 0], smooth: true, ...PLAIN });
      ball(b, 0.09, cloth, [0, 0.472, -0.122], [1.05, 0.72, 0.62], [0.5, 0, 0]);
      ball(b, 0.06, dark, [0, 0.503, -0.118], [1.05, 0.4, 0.62], [0.5, 0, 0]);
      both(s => {
        limb(b, [s * 0.032, 0.505, 0.094], [s * 0.036, 0.425, 0.13], 0.0048, 0.0048, '#c9653f');
        ball(b, 0.0085, '#c9653f', [s * 0.036, 0.422, 0.131], [1, 1, 1], [0, 0, 0], 8);
      });
    }
  },
  scarf: {
    sleeve: null,
    draw: b => {
      const [wool, light] = ['#b8453a', '#f3e8d2'];
      range(24).forEach(i => {
        const a = (i / 24) * TAU;
        const next = ((i + 1) / 24) * TAU;
        const at = (t: number, y: number): Vec3 => [Math.sin(t) * 0.108, y, Math.cos(t) * 0.1];
        [0.5, 0.532].forEach((y, row) => limb(b, at(a, y), at(next, y), 0.026, 0.026, (i + row) % 6 === 0 ? light : wool));
      });
      ball(b, 0.034, wool, [0.055, 0.503, 0.106], [1, 1.1, 0.8]);
      range(6).forEach(i => box(b, [0.05, 0.024, 0.02], i % 3 === 1 ? light : wool, [0.062 + i * 0.002, 0.475 - i * 0.022, 0.136 - (i ? 0 : 0.006) + i * 0.002], [-0.08, 0.2, 0]));
      range(4).forEach(i => limb(b, [0.054 + i * 0.012, 0.352, 0.148 - i * 0.002], [0.053 + i * 0.013, 0.33, 0.148], 0.0042, 0.003, light));
    }
  }
};

// =============================================================================
// 背に負うもの
// =============================================================================

const BACK: Partial<Record<WearId, Draw>> = {
  bow: b => {
    // 弓は背に斜めに掛け、矢は矢筒に収める
    const at = (t: number, out: number): Vec3 => {
      const [x, y] = [t * 0.24, out];
      return [x * 0.72 - y * 0.69, 0.41 + x * 0.98 + y * 0.6, -0.175];
    };
    cord(b, range(13).map(i => at(i / 6 - 1, 0.07 * (1 - (i / 6 - 1) ** 2))), 0.0098, '#8c3f2a');
    limb(b, at(-1, 0), at(1, 0), 0.0032, 0.0032, '#fff6e2');
    [-0.12, 0, 0.12].forEach(t => ball(b, 0.0125, GOLD, at(t, 0.07 * (1 - t * t)), [1, 1, 1], [0, 0, 0], 8));
    limb(b, [0.09, 0.27, -0.16], [-0.07, 0.49, -0.16], 0.03, 0.036, '#6b4630');
    ring(b, 0.036, 0.006, GOLD, [-0.07, 0.49, -0.16], 0);
    range(3).forEach(i => {
      const from: Vec3 = [-0.062 - i * 0.012, 0.485, -0.17 + i * 0.012];
      const to: Vec3 = [from[0] - 0.082 - (i - 1) * 0.012, from[1] + 0.115 + (i % 2) * 0.014, from[2]];
      limb(b, from, to, 0.005, 0.005, '#d9b888');
      limb(b, [to[0] + 0.03, to[1] - 0.042, to[2]], to, 0.0145, 0.0115, i === 1 ? RED : '#fffaf0');
    });
    strap(b, [0.085, 0.485], [-0.1, 0.33], 0.0085, '#6b4630', 0.018);
  },
  'wood-sword': b => {
    const at = (t: number): Vec3 => [0.17 - t * 0.33, 0.21 + t * 0.4, -0.165];
    limb(b, at(0), at(0.72), 0.017, 0.02, '#a87a4a');
    limb(b, at(0.72), at(1), 0.0165, 0.0155, '#7a4f30');
    ring(b, 0.026, 0.0085, GOLD, at(0.72), 0.5);
    range(4).forEach(i => ball(b, 0.0185, '#c9502f', at(0.78 + i * 0.055), [1, 0.55, 1], [0, 0, 0.68], 10));
    [0.2, 0.5].forEach(t => ball(b, 0.022, '#c9502f', at(t), [1, 0.5, 1], [0, 0, 0.68], 10));
    strap(b, [-0.085, 0.485], [0.1, 0.33], 0.0085, '#c9502f', 0.018);
  },
  biwa: b => {
    const [wood, face] = ['#8a5130', '#d9a765'];
    const turn: Vec3 = [0, 0, 0.62];
    ball(b, 0.108, wood, [0.045, 0.34, -0.17], [0.94, 1.25, 0.34], turn, 24);
    ball(b, 0.098, face, [0.045, 0.34, -0.186], [0.92, 1.24, 0.28], turn, 24);
    limb(b, [-0.02, 0.43, -0.182], [-0.125, 0.578, -0.178], 0.019, 0.013, wood);
    limb(b, [-0.125, 0.578, -0.178], [-0.158, 0.592, -0.142], 0.0135, 0.01, wood);
    range(2).forEach(i => both(s => limb(b, [-0.13 - i * 0.012, 0.58 + i * 0.004, -0.168 + i * 0.016], [-0.13 - i * 0.012 + s * 0.022, 0.58 + i * 0.004 + s * 0.02, -0.168 + i * 0.016], 0.0045, 0.0045, GOLD)));
    range(4).forEach(i => {
      const d = (i - 1.5) * 0.0085;
      limb(b, [0.082 + d, 0.283 + d * 0.8, -0.214], [-0.12 + d * 0.6, 0.572 + d * 0.5, -0.194], 0.0017, 0.0017, '#fff6e2');
    });
    box(b, [0.062, 0.014, 0.011], '#5d3522', [0.082, 0.284, -0.211], turn);
    both(s => ball(b, 0.013, '#5d3522', [0.03 + s * 0.031, 0.355 + s * 0.022, -0.2135], [0.6, 1.2, 0.3], turn, 10));
    strap(b, [-0.085, 0.485], [0.1, 0.33], 0.0085, '#7a5ea0', 0.018);
  },
  furoshiki: b => {
    const [cloth, dot] = ['#e8b93e', '#fff4d2'];
    ball(b, 0.112, cloth, [0, 0.41, -0.2], [1.25, 0.88, 0.78]);
    range(11).forEach(i => {
      const a = i * 2.4;
      const r = 0.1 * Math.sqrt((i + 0.6) / 11.5);
      const [x, y] = [Math.cos(a) * r * 1.2, Math.sin(a) * r * 0.82];
      ball(b, 0.0085, dot, [x, 0.41 + y, -0.2 - 0.0875 * Math.sqrt(Math.max(0, 1 - (x / 0.14) ** 2 - (y / 0.0986) ** 2))], [1, 1, 0.6], [0, 0, 0], 8);
    });
    both(s => {
      limb(b, [0, 0.488, -0.215], [s * 0.075, 0.535, -0.235], 0.028, 0.01, cloth);
      cord(b, [[s * 0.1, 0.44, -0.15], [s * 0.115, 0.5, -0.05], [s * 0.095, 0.5, 0.04], [s * 0.03, 0.445, 0.145]], 0.0185, cloth);
      limb(b, [0, 0.438, 0.15], [s * 0.05, 0.4, 0.168], 0.019, 0.008, cloth);
    });
    ball(b, 0.026, cloth, [0, 0.44, 0.152]);
  },
  'big-sack': b => {
    const cloth = '#fbf3e2';
    ball(b, 0.155, cloth, [0.045, 0.4, -0.245], [1.02, 1, 0.86], [0, 0, 0.2], 26);
    range(9).forEach(i => {
      const a = (i / 9) * TAU;
      limb(b, [-0.02 + Math.cos(a) * 0.075, 0.5 + Math.sin(a) * 0.025, -0.215 + Math.sin(a) * 0.045], [-0.073, 0.545, -0.14], 0.032, 0.017, i % 2 ? cloth : mix(cloth, '#c9a878', 0.22));
    });
    ball(b, 0.03, RED, [-0.077, 0.543, -0.132], [1, 0.55, 1], [0.6, 0, 0.7]);
    range(5).forEach(i => limb(b, [-0.08, 0.545, -0.125], [-0.1 + Math.cos(i * 1.26) * 0.032, 0.565 + Math.sin(i * 1.26) * 0.014, -0.085], 0.012, 0.018, cloth));
    cord(b, [[-0.085, 0.535, -0.1], [-0.105, 0.51, -0.03], [-0.098, 0.485, 0.05], [-0.082, 0.43, 0.105]], 0.0105, RED);
    // 袋の継ぎ
    box(b, [0.055, 0.05, 0.006], '#e9b9a2', [0.085, 0.385, -0.378], [0, -0.22, 0.25]);
  },
  satchel: b => {
    const leather = '#8a5a3a';
    box(b, [0.05, 0.105, 0.14], leather, [0.18, 0.225, -0.01], [0, 0, 0.1]);
    box(b, [0.056, 0.058, 0.146], mix(leather, '#f0c890', 0.22), [0.184, 0.252, -0.01], [0, 0, 0.1]);
    [-0.04, 0.035].forEach(z => box(b, [0.007, 0.05, 0.013], '#5d3a26', [0.211, 0.228, z - 0.008], [0, 0, 0.1]));
    [-0.04, 0.035].forEach(z => box(b, [0.008, 0.013, 0.017], GOLD, [0.2145, 0.214, z - 0.008], [0, 0, 0.1]));
    // 差しこんだ御朱印帳
    box(b, [0.02, 0.05, 0.078], '#3f6a8a', [0.168, 0.292, -0.01], [0, 0, 0.1]);
    [false, true].forEach(isBack => strap(b, [-0.085, 0.49], [0.128, 0.3], 0.0095, '#5d3a26', 0.019, isBack));
  }
};

// =============================================================================
// 手に持つもの。握ったところが原点
// =============================================================================

/** 傘の柄の先と、頭の上へ寄せる分 */
const CANOPY: Vec3 = [-0.08, 0.68, -0.11];

const HAND: Partial<Record<WearId, { draw: Draw; /** 立てて持つときの傾き */ tilt?: Vec3 }>> = {
  plum: {
    tilt: [0.35, 0, -0.25],
    draw: b => {
      const wood = '#6d4a3e';
      cord(b, [[0, -0.07, 0], [0.004, 0.06, 0.004], [-0.015, 0.16, 0], [0.012, 0.27, 0.008]], 0.0085, wood);
      limb(b, [-0.004, 0.09, 0], [0.075, 0.19, 0.015], 0.007, 0.003, wood);
      limb(b, [-0.012, 0.15, 0], [-0.08, 0.235, -0.012], 0.0065, 0.003, wood);
      const spots: Array<[number, number, number, number]> = [[0.012, 0.275, 0.018, 0.02], [0.074, 0.19, 0.026, 0.02], [-0.078, 0.232, 0.002, 0.019], [-0.022, 0.19, 0.016, 0.018], [0.036, 0.14, 0.02, 0.016], [-0.05, 0.19, 0.012, 0.014]];
      spots.forEach(([x, y, z, size], i) => flower(b, [x, y, z], [x * 2, 0.35, 1], size, i % 3 === 1 ? '#fff4f0' : '#ec8ba2'));
      [[0.05, 0.225, 0.01], [-0.09, 0.262, -0.01], [-0.002, 0.225, 0.014]].forEach(([x, y, z]) => ball(b, 0.0095, '#d95f7d', [x as number, y as number, z as number], [1, 1, 1], [0, 0, 0], 8));
    }
  },
  fan: {
    tilt: [0.1, 0, -0.18],
    draw: b => {
      limb(b, [0, -0.06, 0], [0, 0.09, 0], 0.0085, 0.0075, '#c79c52');
      b.add(new THREE.CylinderGeometry(0.105, 0.105, 0.008, 36), '#fff6e2', { at: [0, 0.165, 0], turn: [Math.PI / 2, 0, 0], size: [1, 1, 1], smooth: true, ...PLAIN });
      b.add(new THREE.TorusGeometry(0.105, 0.0062, 7, 40), RED, { at: [0, 0.165, 0], smooth: true, ...PLAIN });
      // 表は渦、裏も同じ
      both(s => {
        cord(b, range(22).map(i => {
          const a = i * 0.52;
          const r = 0.008 + i * 0.0031;
          return [Math.cos(a) * r, 0.17 + Math.sin(a) * r, s * 0.0055] as Vec3;
        }), 0.0072, '#3d6aa6');
        range(3).forEach(i => ball(b, 0.0085, RED, [(i - 1) * 0.026, 0.087 + Math.abs(i - 1) * 0.006, s * 0.006], [1, 1, 0.5], [0, 0, 0], 8));
      });
    }
  },
  staff: {
    tilt: [0.03, 0, 0],
    draw: b => {
      b.add(new THREE.CylinderGeometry(0.0125, 0.014, 0.76, 8), '#c99c62', { at: [0, 0.015, 0], ...PLAIN });
      [-0.1, 0.12, 0.2].forEach(y => ring(b, 0.0145, 0.0042, '#7b4a2c', [0, y, 0]));
      // 焼き印と、鈴と、赤と白のひも
      range(3).forEach(i => box(b, [0.012, 0.016, 0.005], '#6b3a22', [0, 0.16 - i * 0.035, 0.0125]));
      ball(b, 0.018, '#a87a48', [0, 0.4, 0], [1, 0.7, 1]);
      cord(b, [[0.01, 0.335, 0.008], [0.036, 0.315, 0.018], [0.036, 0.275, 0.02]], 0.0042, RED);
      cord(b, [[0.01, 0.335, 0.008], [0.03, 0.31, 0.03], [0.022, 0.255, 0.034]], 0.0042, '#fffaf0');
      ball(b, 0.0175, GOLD, [0.036, 0.262, 0.02]);
      ball(b, 0.0145, GOLD, [0.022, 0.244, 0.034]);
    }
  },
  'leaf-umbrella': {
    draw: b => {
      const [green, light] = ['#5f9a4c', '#a5cc78'];
      cord(b, [[0, -0.1, 0], [0, 0.12, 0], [-0.02, 0.38, -0.05], CANOPY], 0.0115, '#7fa352');
      // 里芋の葉。縁をゆるく波打たせる
      const [rings, sides] = [6, 40];
      const point = (k: number, i: number): Vec3 => {
        const a = (i / sides) * TAU;
        const t = k / rings;
        const heart = 0.3 * (1 + 0.24 * Math.cos(a)) * (1 - 0.3 * Math.max(0, Math.cos(a - Math.PI)) ** 6);
        return [Math.sin(a) * heart * t * 0.94, 0.028 - t * t * 0.105 + Math.sin(a * 7) * 0.011 * t * t, Math.cos(a) * heart * t];
      };
      const mesh = { positions: [] as number[], normals: [] as number[], colors: [] as number[] };
      const [under, over] = [new THREE.Color(mix(green, light, 0.45)), new THREE.Color(green)];
      for (let k = 0; k < rings; k += 1) {
        for (let i = 0; i < sides; i += 1) {
          const corners = [point(k, i), point(k + 1, i), point(k + 1, i + 1), point(k, i + 1)] as [Vec3, Vec3, Vec3, Vec3];
          const add = (order: number[], side: number, color: THREE.Color) =>
            order.forEach(index => {
              const [x, y, z] = corners[index] as Vec3;
              const normal = new THREE.Vector3(x * 1.6, 0.5, z * 1.6).normalize().multiplyScalar(side);
              mesh.positions.push(x, y, z);
              mesh.normals.push(normal.x, normal.y, normal.z);
              mesh.colors.push(color.r, color.g, color.b);
            });
          add([0, 1, 2, 0, 2, 3], 1, over);
          add([0, 2, 1, 0, 3, 2], -1, under);
        }
      }
      b.raw(mesh, { at: CANOPY });
      range(9).forEach(i => {
        const k = (i / 9) * sides;
        both(s => cord(b, range(6).map(n => {
          const [x, y, z] = point(n + 0.05, k);
          return [CANOPY[0] + x, CANOPY[1] + y + s * 0.003, CANOPY[2] + z] as Vec3;
        }), 0.0038, light));
      });
    }
  },
  'fishing-rod': {
    tilt: [0.36, 1.0, -0.2],
    draw: b => {
      limb(b, [0, -0.1, 0], [0, 0.5, 0], 0.0115, 0.0045, '#b9974e');
      range(5).forEach(i => ring(b, 0.0115 - i * 0.0012, 0.0032, '#8c6d34', [0, -0.03 + i * 0.11, 0]));
      limb(b, [0, -0.1, 0], [0, -0.03, 0], 0.0145, 0.0145, RED);
      limb(b, [0, 0.498, 0], [0, 0.32, 0.135], 0.0018, 0.0018, '#fffaf0');
      // めでたい鯛
      const at: Vec3 = [0, 0.245, 0.155];
      const [red, belly] = ['#e0604c', '#fbd9c8'];
      ball(b, 0.064, red, at, [0.42, 1.2, 0.82], [0.25, 0, 0]);
      ball(b, 0.054, belly, [0, at[1] + 0.002, at[2] + 0.017], [0.4, 1.12, 0.72], [0.25, 0, 0]);
      both(s => {
        ball(b, 0.0095, '#ffffff', [s * 0.022, at[1] + 0.045, at[2] - 0.002], [0.6, 1, 1], [0, 0, 0], 8);
        ball(b, 0.0055, INK, [s * 0.0265, at[1] + 0.045, at[2] - 0.001], [0.6, 1, 1], [0, 0, 0], 8);
        limb(b, [0, at[1] - 0.066, at[2] + 0.014], [0, at[1] - 0.118, at[2] + 0.012 + s * 0.036], 0.012, 0.015, '#c94a3a');
      });
      range(4).forEach(i => limb(b, [0, at[1] + 0.036 - i * 0.026, at[2] - 0.044 + i * 0.002], [0, at[1] + 0.03 - i * 0.028, at[2] - 0.076 + i * 0.006], 0.012, 0.004, '#c94a3a'));
    }
  },
  'candy-apple': {
    tilt: [0.2, 0, -0.15],
    draw: b => {
      limb(b, [0, -0.07, 0], [0, 0.1, 0], 0.0068, 0.0068, '#eadcb6');
      ball(b, 0.062, '#c9252c', [0, 0.14, 0], [1, 0.94, 1], [0, 0, 0], 24);
      ball(b, 0.058, '#e2473f', [-0.006, 0.146, 0.006], [1, 0.94, 1], [0, 0, 0], 24);
      ring(b, 0.032, 0.012, '#c9252c', [0, 0.196, 0]);
      ball(b, 0.0125, '#ffe3da', [-0.028, 0.165, 0.049], [1, 1.5, 0.5], [-0.3, -0.5, 0.5], 10);
      limb(b, [0, 0.188, 0], [0.012, 0.222, 0], 0.0048, 0.004, '#6b4630');
      ball(b, 0.018, '#7fa352', [0.028, 0.217, 0], [1.2, 0.3, 0.7], [0, 0, 0.4], 8);
    }
  },
  'paper-umbrella': {
    draw: b => {
      const [red, paper] = ['#c03a36', '#fbf0dc'];
      const top: Vec3 = [CANOPY[0], CANOPY[1] + 0.09, CANOPY[2]];
      limb(b, [0, -0.09, 0], [top[0], top[1] + 0.02, top[2]], 0.0095, 0.0085, '#6b4630');
      range(3).forEach(i => ball(b, 0.013, '#3a2c30', [0, -0.085 + i * 0.022, 0], [1, 0.8, 1], [0, 0, 0], 10));
      const turn: Vec3 = [-0.12, 0, 0.09];
      const canopy = (from: number, to: number, color: string) =>
        range(18).forEach(i => {
          const height = (r: number) => -((r / 0.34) ** 1.35) * 0.15;
          const profile = [from, (from + to) / 2, to].map(r => new THREE.Vector2(r, height(r)));
          const wedge = () => new THREE.LatheGeometry(profile, 1, (i / 18) * TAU, TAU / 18);
          const shade = i % 2 ? color : mix(color, '#2c1a1a', 0.07);
          // 外からも内からも見える
          b.add(wedge(), shade, { at: top, turn, ...PLAIN });
          b.add(wedge().scale(-1, 1, 1), mix(shade, '#5a2a22', 0.25), { at: [top[0], top[1] - 0.003, top[2]], turn, ...PLAIN });
        });
      canopy(0.34, 0.225, red);
      canopy(0.225, 0.145, paper);
      canopy(0.145, 0.003, red);
      cone(b, 0.026, 0.05, '#3a2c30', [top[0], top[1] + 0.022, top[2]], turn);
      const spin = new THREE.Euler(...turn);
      range(18).forEach(i => {
        const a = (i / 18) * TAU;
        const tip = new THREE.Vector3(Math.sin(a) * 0.342, -0.151, Math.cos(a) * 0.342).applyEuler(spin).add(new THREE.Vector3(...top));
        const middle = new THREE.Vector3(Math.sin(a) * 0.17, -0.075, Math.cos(a) * 0.17).applyEuler(spin).add(new THREE.Vector3(...top));
        ball(b, 0.0065, '#3a2c30', tip.toArray() as Vec3, [1, 1, 1], [0, 0, 0], 6);
        limb(b, [top[0] + 0.008, top[1] - 0.15, top[2] + 0.014], middle.toArray() as Vec3, 0.0025, 0.0025, '#c79c52');
      });
    }
  }
};

// =============================================================================
// 取り出し口
// =============================================================================

const build = (draw: Draw | undefined): ModelBuilder => {
  const b = new ModelBuilder(false);
  draw?.(b);
  return b;
};

export const getCover = (id: WearId | undefined): HeadCover => (id && HEAD[id]?.cover) || 'none';
export const getSleeve = (id: WearId | undefined): Sleeve | null => (id && OUTER[id]?.sleeve) || null;
export const getTilt = (id: WearId | undefined): Vec3 => (id && HAND[id]?.tilt) || [0, 0, 0];

/** 首を原点にした、かぶりもの */
export const buildHeadwear = (id: WearId) => pivot(build(HEAD[id]?.draw), NECK);
/** 頭の中心を原点にした、お面 */
export const buildMask = (id: WearId) => pivot(build(MASK[id]), HEAD_Y);
/** 腰を原点にした、羽織りものと背に負うもの */
export const buildOuter = (id: WearId) => pivot(build(OUTER[id]?.draw), WAIST);
export const buildBack = (id: WearId) => pivot(build(BACK[id]), WAIST);
export const buildHeld = (id: WearId) => build(HAND[id]?.draw);

/** 一覧に並べる、ひとつだけの絵 */
export const buildWear = (id: WearId): ModelBuilder => {
  const { slot } = getWear(id);
  return build({ head: HEAD[id]?.draw, mask: MASK[id], outer: OUTER[id]?.draw, back: BACK[id], hand: HAND[id]?.draw }[slot]);
};
