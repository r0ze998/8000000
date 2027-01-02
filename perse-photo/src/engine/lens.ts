// カメラ。写真の中の位置 (u: 左右, v: 上下、どちらも −1〜1) と、空間の向きを行き来する

import { flip, gaze, sub, turn, unit, type Quat, type Vec } from './math';

export interface Lens { eye: Vec; rot: Quat; /** 縦の画角（ラジアン） */ fov: number; aspect: number }

export const createLens = (eye: Vec, yaw: number, pitch: number, fov: number, aspect: number): Lens => ({ eye, rot: gaze(yaw, pitch), fov, aspect });

export const rayAt = (lens: Lens, u: number, v: number): Vec => {
  const h = Math.tan(lens.fov / 2);
  return unit(turn(lens.rot, { x: u * h * lens.aspect, y: v * h, z: -1 }));
};

/** 後ろにあるものは null */
export const project = (lens: Lens, p: Vec): { u: number; v: number } | null => {
  const q = turn(flip(lens.rot), sub(p, lens.eye));
  if (q.z > -1e-4) return null;
  const h = Math.tan(lens.fov / 2);
  return { u: q.x / -q.z / h / lens.aspect, v: q.y / -q.z / h };
};
