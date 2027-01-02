// 当たり判定の粗いメッシュを読み、地面の高さを調べる

import { vec, type Vec } from '../engine';

export interface Mesh { points: Float32Array; faces: Uint32Array }

/** art/collider.py が書いた形を読む */
export const readMesh = (data: ArrayBuffer): Mesh => {
  const [n, m] = new Uint32Array(data, 0, 2) as unknown as [number, number];
  return { points: new Float32Array(data, 8, n * 3), faces: new Uint32Array(data, 8 + n * 12, m * 3) };
};

/** (x, z) の真下にある、from より低くていちばん高い面。無ければ null */
export const groundAt = ({ points: p, faces: f }: Mesh, x: number, z: number, from = 50): number | null => {
  let best: number | null = null;
  for (let i = 0; i < f.length; i += 3) {
    const a = f[i]! * 3, b = f[i + 1]! * 3, c = f[i + 2]! * 3;
    const bx = p[b]! - p[a]!, bz = p[b + 2]! - p[a + 2]!, cx = p[c]! - p[a]!, cz = p[c + 2]! - p[a + 2]!, dx = x - p[a]!, dz = z - p[a + 2]!;
    const area = bx * cz - cx * bz;
    if (Math.abs(area) < 1e-9) continue;
    const s = (dx * cz - cx * dz) / area, t = (bx * dz - dx * bz) / area;
    if (s < 0 || t < 0 || s + t > 1) continue;
    const y = p[a + 1]! + s * (p[b + 1]! - p[a + 1]!) + t * (p[c + 1]! - p[a + 1]!);
    if (y < from && (best === null || y > best)) best = y;
  }
  return best;
};

/** 地面に置く。up は、そこからの高さ */
export const onGround = (mesh: Mesh) => (x: number, z: number, from = 50, up = 0.02): Vec => vec(x, (groundAt(mesh, x, z, from) ?? 0) + up, z);
