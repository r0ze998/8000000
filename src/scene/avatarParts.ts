import * as THREE from 'three';
import { ModelBuilder } from './modelBuilder';

// 分身の体と装いで使う、寸法と描き方。座標は、立った姿の足の裏を原点、正面を +z とする

export type Vec3 = [number, number, number];

export const TAU = Math.PI * 2;
export const INK = '#2c2430';
export const CREAM = '#fdf6e8';
export const RED = '#d5432f';
/** 動くので、地面からの高さで暗くする陰は付けない */
export const PLAIN = { ground: true };

/** 裾、腰、肩、首、頭の中心の高さと、頭の半径 */
export const HEM = 0.094;
export const WAIST = 0.29;
export const SHOULDER = 0.465;
export const NECK = 0.505;
export const HEAD_Y = 0.705;
export const HEAD_R = 0.2;
/** 体の厚みは、幅のこの割合 */
export const DEPTH = 0.86;

export const range = (count: number): number[] => Array.from({ length: count }, (_, i) => i);
export const both = (draw: (side: number) => void) => [-1, 1].forEach(draw);
export const mix = (from: string, to: string, amount: number) => `#${new THREE.Color(from).lerp(new THREE.Color(to), amount).getHexString()}`;

export const ball = (b: ModelBuilder, radius: number, color: string, at: Vec3, size: Vec3 = [1, 1, 1], turn: Vec3 = [0, 0, 0], sides = 18) =>
  b.ball(radius, color, { at, size, turn, ...PLAIN }, sides);

export const cone = (b: ModelBuilder, radius: number, height: number, color: string, at: Vec3, turn: Vec3 = [0, 0, 0], size: Vec3 = [1, 1, 1], sides = 18) =>
  b.add(new THREE.ConeGeometry(radius, height, sides), color, { at, turn, size, smooth: true, ...PLAIN });

export const limb = (b: ModelBuilder, from: Vec3, to: Vec3, thick: number, thin: number, color: string) => b.limb(from, to, thick, thin, color, PLAIN);

export const box = (b: ModelBuilder, size: Vec3, color: string, at: Vec3, turn: Vec3 = [0, 0, 0]) => b.box(...size, color, { at, turn, ...PLAIN });

/** 体を包む筒。points は [高さ, 半径]。gap は、正面に空ける角度の半分 */
export const wrap = (b: ModelBuilder, points: Array<[number, number]>, color: string, gap = 0, at: Vec3 = [0, 0, 0], depth = DEPTH) =>
  b.add(new THREE.LatheGeometry(points.map(([y, r]) => new THREE.Vector2(r, y)), 34, gap, TAU - gap * 2), color, { at, size: [1, 1, depth], smooth: true, ...PLAIN });

/** 水平な輪 */
export const ring = (b: ModelBuilder, radius: number, thick: number, color: string, at: Vec3, tilt = 0, size: Vec3 = [1, 1, 1]) =>
  b.add(new THREE.TorusGeometry(radius, thick, 7, 36), color, { at, turn: [Math.PI / 2 + tilt, 0, 0], size, smooth: true, ...PLAIN });

/** 点をなめらかに結ぶひも */
export const cord = (b: ModelBuilder, points: Vec3[], thick: number, color: string) =>
  b.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(point => new THREE.Vector3(...point))), points.length * 3, thick, 7), color, { smooth: true, ...PLAIN });

const BODY: Array<[number, number]> = [[HEM, 0.163], [0.128, 0.16], [0.24, 0.142], [0.33, 0.122], [0.4, 0.125], [0.485, 0.1], [0.525, 0.05]];

/** 着物の表面の半径 */
export const bodyRadius = (y: number): number => {
  const i = Math.max(1, BODY.findIndex(([height]) => height >= y));
  const [[y0, r0], [y1, r1]] = [BODY[i - 1], BODY[i]] as [[number, number], [number, number]];
  return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0);
};

/** 着物の表面の点。out だけ外へ浮かせる。isBack なら背中側 */
export const onBody = (x: number, y: number, out = 0, isBack = false): Vec3 => {
  const r = bodyRadius(y) + out;
  return [x, y, Math.sqrt(Math.max(0.0002, r * r - x * x)) * DEPTH * (isBack ? -1 : 1)];
};

/** 体に沿って斜めに渡すひも */
export const strap = (b: ModelBuilder, from: [number, number], to: [number, number], thick: number, color: string, out = 0, isBack = false) =>
  cord(b, range(8).map(i => onBody(from[0] + ((to[0] - from[0]) * i) / 7, from[1] + ((to[1] - from[1]) * i) / 7, out, isBack)), thick, color);

/** 頭の表面の点。x と y は、頭の中心から */
export const onHead = (x: number, y: number, r = HEAD_R): Vec3 => [x, HEAD_Y + y, Math.sqrt(Math.max(0, r * r - x * x - y * y))];

/** 顔に描いた、平たい点 */
export const mark = (b: ModelBuilder, x: number, y: number, size: [number, number], color: string, r = HEAD_R, roll = 0) => {
  const [, height, z] = onHead(x, y, r);
  return b.ball(1, color, { at: [x, height, z - 0.001], size: [size[0], size[1], 0.007], turn: [(-y / r) * 0.92, (x / r) * 0.96, roll], ...PLAIN }, 14);
};

/** 顔に描いた線 */
export const line = (b: ModelBuilder, points: Array<[number, number]>, thick: number, color: string, r = HEAD_R) => cord(b, points.map(([x, y]) => onHead(x, y, r)), thick, color);

/** 弧の上の点。height が負なら、下へふくらむ */
export const arc = (x: number, y: number, width: number, height: number): Array<[number, number]> =>
  range(9).map(i => {
    const t = i / 4 - 1;
    return [x + t * width, y + (1 - t * t) * height];
  });

/** 部分ごとに回せるよう、関節を原点へ移す */
export const pivot = (b: ModelBuilder, y: number, x = 0, z = 0): ModelBuilder => {
  b.chunks.forEach(chunk => {
    chunk.at = [chunk.at[0] - x, chunk.at[1] - y, chunk.at[2] - z];
  });
  return b;
};
