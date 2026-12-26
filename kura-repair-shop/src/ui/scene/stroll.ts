/** 北野の道。歩ける所、当たる物、行き先への歩み。描くことには触れない。+x が東、-z が北 */
import type { WalkId } from '../../engine';

type Box = readonly [x0: number, x1: number, z0: number, z1: number];
/** 歩ける所。商店街・鳥居の下・参道・楼門の内・三光門の前庭・東門の道・上七軒 */
export const GROUND: readonly Box[] = [[-12.4, 12.4, 4, 100], [-8.5, 8.5, -8, 6], [-20, 20, -106, -6], [-5.6, 5.6, -136, -104], [-34, 38, -186, -134], [36, 124, -166, -148]];
/** 通れない物。[x, z, 半径] */
export const BLOCKS: readonly (readonly [number, number, number])[] = [[22, -26, 7], ...[0, 1, 2, 3, 4].flatMap((i) => [-1, 1].filter((s) => i > 0 || s < 0).map((s) => [s * 13.5, -20 - i * 19, 2.6] as const)), [-21, -30, 4.4], [15, -178, 7], [0, -160, 2.4], [-13, 66, 3.4], [12.8, 30, 2.4], [13.6, -22.6, 1.6]];
export interface At { x: number; z: number; /** 主の立つ所 */ stand: readonly [number, number]; /** 相手の向き */ face: number; /** 声の届く近さ */ near: number }
export const SPOTS: Record<WalkId, At> = {
  densha: { x: -12.6, z: 66, stand: [-4.6, 63.4], face: 1.3, near: 11 },
  hata: { x: 12.6, z: 30, stand: [4.8, 28], face: -1.35, near: 11 },
  ushi: { x: 13.6, z: -22.6, stand: [7.4, -17.6], face: -0.75, near: 9 },
  ishi: { x: -13.5, z: -58, stand: [-9.4, -62], face: 1, near: 8 },
  chaya: { x: 84, z: -165, stand: [80.4, -157.4], face: -0.3, near: 11 },
  hoshi: { x: -17, z: -190, stand: [-22, -176], face: 0, near: 13 },
};
export const START = { x: 0, z: 92, ry: Math.PI };
const R = 1.7;
const on = (x: number, z: number) => GROUND.some(([a, b, c, d]) => x >= a && x <= b && z >= c && z <= d), inside = (x: number, z: number) => on(x, z) && on(x - R, z) && on(x + R, z) && on(x, z - R) && on(x, z + R);
export const free = (x: number, z: number) => inside(x, z) && !BLOCKS.some(([a, b, r]) => Math.hypot(x - a, z - b) < r + R);
/** 一歩。塞がっていれば、沿って滑る */
export function slide(x: number, z: number, dx: number, dz: number): [number, number] {
  if (free(x + dx, z + dz)) return [x + dx, z + dz];
  const d = Math.hypot(dx, dz); if (d < 1e-6) return [x, z]; const a = Math.atan2(dx, dz);
  for (const t of [0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.5, -1.5]) { const k = Math.cos(t), u = x + Math.sin(a + t) * d * k, v = z + Math.cos(a + t) * d * k; if (free(u, v)) return [u, v]; }
  return [x, z];
}
/* 行き先を押したときの道。升目に分けて、近い順に広げる */
const CELL = 2, X0 = -40, Z0 = -192, W = 86, H = 150;
const cell = (x: number, z: number) => [Math.round((x - X0) / CELL), Math.round((z - Z0) / CELL)] as const, spot = (i: number, j: number): [number, number] => [X0 + i * CELL, Z0 + j * CELL];
let grid: Uint8Array | null = null;
const open = (i: number, j: number) => { if (!grid) { grid = new Uint8Array(W * H); for (let b = 0; b < H; b++) for (let a = 0; a < W; a++) grid[b * W + a] = free(...spot(a, b)) ? 1 : 0; } return i >= 0 && j >= 0 && i < W && j < H && grid[j * W + i] === 1; };
/** 押した所にいちばん近い、立てる升 */
function nearest(x: number, z: number): readonly [number, number] | null { const [i, j] = cell(x, z); let best: readonly [number, number] | null = null, d = 1e9; for (let b = -14; b <= 14; b++) for (let a = -14; a <= 14; a++) if (a * a + b * b < d && open(i + a, j + b)) { d = a * a + b * b; best = [i + a, j + b]; } if (!best) for (let b = 0; b < H; b++) for (let a = 0; a < W; a++) { const q = (a - i) ** 2 + (b - j) ** 2; if (q < d && open(a, b)) { d = q; best = [a, b]; } } return best; }
const STEP = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]] as const;
/** まっすぐ見通せるか */
const clear = (a: readonly [number, number], b: readonly [number, number]) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])); for (let i = 1; i < n; i++) if (!free(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n)) return false; return true; };
export function wayTo(x: number, z: number, tx: number, tz: number): [number, number][] {
  const from = nearest(x, z), to = nearest(tx, tz); if (!from || !to) return []; const end: [number, number] = free(tx, tz) ? [tx, tz] : spot(...to); if (clear([x, z], end)) return [end];
  const cost = new Float32Array(W * H).fill(Infinity), back = new Int32Array(W * H).fill(-1), done = new Uint8Array(W * H), key = (i: number, j: number) => j * W + i, goal = key(...to), rings: number[][] = [[key(...from)]]; cost[key(...from)] = 0;
  // 費用を一升ごとの棚に分けて取り出す
  for (let r = 0; r < rings.length; r++) for (let q = 0; q < (rings[r]?.length ?? 0); q++) { const n = rings[r]![q]!; if (done[n]) continue; done[n] = 1; if (n === goal) { r = rings.length; break; } const i = n % W, j = (n - i) / W; for (const [a, b, c] of STEP) { if (!open(i + a, j + b) || (a && b && !(open(i + a, j) && open(i, j + b)))) continue; const m = key(i + a, j + b), v = cost[n]! + c; if (v < cost[m]! - 1e-6) { cost[m] = v; back[m] = n; (rings[Math.floor(v)] ??= []).push(m); } } }
  if (cost[goal] === Infinity) return []; const cells: [number, number][] = [end]; for (let n = back[goal]!; n >= 0; n = back[n]!) cells.unshift(spot(n % W, Math.floor(n / W)));
  // 見通せる所まで、角を省く
  const out: [number, number][] = []; let at: [number, number] = [x, z], i = 0; while (i < cells.length) { let j = cells.length - 1; while (j > i && !clear(at, cells[j]!)) j--; at = cells[j]!; out.push(at); i = j + 1; } return out;
}
const bend = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
export const SPEED = 15, PACE = Math.PI / 2.6;
export class Stroller {
  x = START.x; z = START.z; ry = START.ry; gait = 0; step = 0; path: [number, number][] = []; /** 着いたら話しかける相手 */ goal: WalkId | null = null;
  /** 手綱。画面の右と手前が正 */ stick: [number, number] = [0, 0];
  reset() { this.x = START.x; this.z = START.z; this.ry = START.ry; this.gait = 0; this.path = []; this.goal = null; this.stick = [0, 0]; }
  walk(x: number, z: number, goal: WalkId | null = null) { this.path = wayTo(this.x, this.z, x, z); this.goal = this.path.length ? goal : null; }
  near(): WalkId | null { let best: WalkId | null = null, d = 1e9; for (const id of Object.keys(SPOTS) as WalkId[]) { const s = SPOTS[id], q = Math.min(Math.hypot(this.x - s.x, this.z - s.z), Math.hypot(this.x - s.stand[0], this.z - s.stand[1]) + 3); if (q < s.near && q < d) { d = q; best = id; } } return best; }
  /** 一こま進む。目当ての人の前に着いたら、その名を返す */
  tick(dt: number, look: number | null = null): WalkId | null {
    const [sx, sz] = this.stick, push = Math.min(1, Math.hypot(sx, sz)); let vx = 0, vz = 0; if (push > 0.12) { this.path = []; this.goal = null; vx = sx / Math.max(1, Math.hypot(sx, sz)); vz = sz / Math.max(1, Math.hypot(sx, sz)); }
    else if (this.path.length) { const [tx, tz] = this.path[0]!, dx = tx - this.x, dz = tz - this.z, d = Math.hypot(dx, dz); if (d < 0.35) { this.path.shift(); if (!this.path.length) { const g = this.goal; this.goal = null; return g; } } else { const k = this.path.length === 1 ? Math.min(1, d / 3 + 0.2) : 1; vx = (dx / d) * k; vz = (dz / d) * k; } }
    const v = Math.hypot(vx, vz); this.gait += (v - this.gait) * Math.min(1, dt * 8); if (this.gait < 0.005) this.gait = 0;
    if (v > 0.02) { const was = [this.x, this.z] as const, go = SPEED * dt; [this.x, this.z] = slide(this.x, this.z, vx * go, vz * go); const went = Math.hypot(this.x - was[0], this.z - was[1]); this.step += went * PACE; if (went < go * v * 0.05) { this.gait *= 0.8; if (this.path.length) { this.path = []; this.goal = null; } } }
    const aim = v > 0.02 ? Math.atan2(vx, vz) : look; if (aim !== null) { const d = bend(this.ry, aim); this.ry += Math.sign(d) * Math.min(Math.abs(d), dt * 7); } return null;
  }
}
/** 画面と舞台で分け合う、いまの歩み */
export const stroller = new Stroller();
