/**
 * テクスチャの1画素が、曲面のどこにあるかの対応表。
 * ブラシは UV 上の円ではなく「3次元の球」で当てるので、継ぎ目で途切れず、歪みもしない。
 */
import { normalAt, type Shape, type V3 } from './surface';

export const N = 768;
const TILE = 16;
export interface Atlas {
  px: Float32Array; py: Float32Array; pz: Float32Array;
  nx: Float32Array; ny: Float32Array; nz: Float32Array;
  /** 画素が表す面積。0 は点数に数えない余白 */
  area: Float32Array;
  /** どの面か。255 は何もない所 */
  patch: Uint8Array;
  total: number;
  tiles: Float32Array;
}
const cache = new Map<string, Atlas>();

export function atlasOf(sh: Shape): Atlas {
  const hit = cache.get(sh.form);
  if (hit) return hit;
  const n2 = N * N, f = () => new Float32Array(n2);
  const a: Atlas = { px: f(), py: f(), pz: f(), nx: f(), ny: f(), nz: f(), area: f(), patch: new Uint8Array(n2).fill(255), total: 0, tiles: new Float32Array(0) };
  const p: V3 = [0, 0, 0], q: V3 = [0, 0, 0], w: V3 = [0, 0, 0], n: V3 = [0, 0, 0];
  sh.patches.forEach((pa, id) => {
    const [u0, v0, u1, v1] = pa.rect, x0 = Math.floor(u0 * N) - 2, x1 = Math.ceil(u1 * N) + 2, y0 = Math.floor(v0 * N) - 2, y1 = Math.ceil(v1 * N) + 2;
    const ds = 1 / ((u1 - u0) * N), dt = 1 / ((v1 - v0) * N);
    for (let y = Math.max(0, y0); y < Math.min(N, y1); y++) {
      const t0 = ((y + 0.5) / N - v0) / (v1 - v0), t = Math.min(1, Math.max(0, t0));
      for (let x = Math.max(0, x0); x < Math.min(N, x1); x++) {
        const s0 = ((x + 0.5) / N - u0) / (u1 - u0), inside = s0 >= 0 && s0 <= 1 && t0 >= 0 && t0 <= 1, i = y * N + x;
        if (!inside && a.patch[i] !== 255) continue;
        const s = pa.closed ? s0 : Math.min(1, Math.max(0, s0));
        pa.pos(s, t, p); normalAt(pa, s, t, n);
        a.px[i] = p[0]; a.py[i] = p[1]; a.pz[i] = p[2]; a.nx[i] = n[0]; a.ny[i] = n[1]; a.nz[i] = n[2]; a.patch[i] = id;
        if (!inside || !pa.scored) { a.area[i] = 0; continue; }
        pa.pos(s + ds, t, q); pa.pos(s, Math.min(1, t + dt), w);
        a.area[i] = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) * Math.hypot(w[0] - p[0], w[1] - p[1], w[2] - p[2]);
        a.total += a.area[i]!;
      }
    }
  });
  // 区画ごとの包む球。遠い区画を調べずに済ませる
  const M = N / TILE; a.tiles = new Float32Array(M * M * 4);
  for (let ty = 0; ty < M; ty++) for (let tx = 0; tx < M; tx++) {
    let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
    for (let y = ty * TILE; y < (ty + 1) * TILE; y++) for (let x = tx * TILE; x < (tx + 1) * TILE; x++) {
      const i = y * N + x; if (a.patch[i] === 255) continue;
      x0 = Math.min(x0, a.px[i]!); x1 = Math.max(x1, a.px[i]!); y0 = Math.min(y0, a.py[i]!); y1 = Math.max(y1, a.py[i]!); z0 = Math.min(z0, a.pz[i]!); z1 = Math.max(z1, a.pz[i]!);
    }
    const k = (ty * M + tx) * 4;
    a.tiles[k] = (x0 + x1) / 2; a.tiles[k + 1] = (y0 + y1) / 2; a.tiles[k + 2] = (z0 + z1) / 2; a.tiles[k + 3] = x1 < x0 ? -1 : Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2;
  }
  // 覚えておくのは直近の数点だけ
  if (cache.size > 3) cache.delete(cache.keys().next().value!);
  cache.set(sh.form, a);
  return a;
}

/** 半径 r の球に触れる画素を巡る。w は中心で1、縁で0。nx が NaN なら面の向きを問わない */
export function stamp(a: Atlas, x: number, y: number, z: number, nx: number, ny: number, nz: number, r: number, f: (i: number, w: number) => void) {
  const M = N / TILE, r2 = r * r, any = Number.isNaN(nx);
  for (let k = 0; k < M * M; k++) {
    const R = a.tiles[k * 4 + 3]!; if (R < 0) continue;
    const dx = a.tiles[k * 4]! - x, dy = a.tiles[k * 4 + 1]! - y, dz = a.tiles[k * 4 + 2]! - z, lim = R + r;
    if (dx * dx + dy * dy + dz * dz > lim * lim) continue;
    const tx = (k % M) * TILE, ty = Math.floor(k / M) * TILE;
    for (let yy = ty; yy < ty + TILE; yy++) for (let xx = tx; xx < tx + TILE; xx++) {
      const i = yy * N + xx; if (a.patch[i] === 255) continue;
      const ex = a.px[i]! - x, ey = a.py[i]! - y, ez = a.pz[i]! - z, d2 = ex * ex + ey * ey + ez * ez;
      if (d2 >= r2 || (!any && a.nx[i]! * nx + a.ny[i]! * ny + a.nz[i]! * nz < 0.15)) continue;
      const w = 1 - d2 / r2;
      f(i, w * w);
    }
  }
}
/** 面の (s, t) に最も近い画素 */
export function texelAt(sh: Shape, patch: number, s: number, t: number): number {
  const r = sh.patches[patch]!.rect, u = r[0] + (r[2] - r[0]) * (s - Math.floor(s)), v = r[1] + (r[3] - r[1]) * t;
  return Math.min(N - 1, Math.floor(v * N)) * N + Math.min(N - 1, Math.floor(u * N));
}
