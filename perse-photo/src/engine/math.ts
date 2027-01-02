// 位置と向きの計算。描画の道具に頼らず、どこで動かしても同じ答えになるようにする

export interface Vec { x: number; y: number; z: number }
export interface Quat extends Vec { w: number }

export const vec = (x = 0, y = 0, z = 0): Vec => ({ x, y, z });
export const add = (a: Vec, b: Vec): Vec => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
export const sub = (a: Vec, b: Vec): Vec => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
export const mul = (a: Vec, s: number): Vec => ({ x: a.x * s, y: a.y * s, z: a.z * s });
export const dot = (a: Vec, b: Vec) => a.x * b.x + a.y * b.y + a.z * b.z;
export const len = (a: Vec) => Math.sqrt(dot(a, a));
export const unit = (a: Vec): Vec => mul(a, 1 / (len(a) || 1));
export const cross = (a: Vec, b: Vec): Vec => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
export const mix = (a: Vec, b: Vec, t: number): Vec => add(a, mul(sub(b, a), t));
export const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));

export const IDENTITY: Quat = { x: 0, y: 0, z: 0, w: 1 };
export const axis = (a: Vec, angle: number): Quat => {
  const s = Math.sin(angle / 2);
  return { x: a.x * s, y: a.y * s, z: a.z * s, w: Math.cos(angle / 2) };
};
export const times = (a: Quat, b: Quat): Quat => ({
  x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
  y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
  z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
  w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
});
export const flip = (q: Quat): Quat => ({ x: -q.x, y: -q.y, z: -q.z, w: q.w });
export const turn = (q: Quat, v: Vec): Vec => {
  const t = mul(cross(q, v), 2);
  return add(add(v, mul(t, q.w)), cross(q, t));
};
const Y = vec(0, 1, 0), X = vec(1, 0, 0);
/** 左右の向きだけ。0 のとき −Z を向く */
export const heading = (yaw: number): Quat => axis(Y, yaw);
/** 左右と上下の向き */
export const gaze = (yaw: number, pitch: number): Quat => times(axis(Y, yaw), axis(X, pitch));
