/** 店の中の人の動き。どこへ行き、何をしているか。描くことには触れない */
import { REST, type Pose, type V3 } from './rig';

export type Deed = 'mend' | 'write' | 'warm' | 'watch' | 'greet' | 'check' | 'sell' | 'stand';
export interface Stop { x: number; z: number; /** 向く先 */ to: readonly [number, number]; sit: boolean; deed: Deed; /** 通り道の、いちばん近い角 */ via: number }
/** 畳と板の間の通り道。家具と座布団と猫をよけて結ぶ */
export const CORNERS: readonly (readonly [number, number])[] = [[-2.6, -7.2], [-2.6, 3.4], [-8.6, -7.6], [19.6, -6.4], [8.6, -6.6]];
const LINKS: readonly (readonly [number, number])[] = [[0, 1], [0, 2], [0, 4], [4, 3]];
export const STOPS = {
  mend: { x: 8, z: -0.7, to: [8, 5], sit: true, deed: 'mend', via: 4 },
  write: { x: -12, z: -4.2, to: [-12, -8.5], sit: true, deed: 'write', via: 1 },
  warm: { x: 3.6, z: -8.6, to: [0.7, -10.6], sit: true, deed: 'warm', via: 4 },
  watch: { x: 21, z: -3.4, to: [40, -3], sit: false, deed: 'watch', via: 3 },
  greet: { x: -9, z: -11.2, to: [-3.5, -19], sit: true, deed: 'greet', via: 0 },
  check: { x: -6.6, z: 3.2, to: [-12.2, 5], sit: false, deed: 'check', via: 1 },
} as const satisfies Record<string, Stop>;
export type Place = keyof typeof STOPS;

/** 角から角への道。来た所をさかのぼって並べる */
export function route(a: number, b: number): number[] {
  const back = new Map<number, number>([[a, a]]), queue = [a]; while (queue.length) { const n = queue.shift()!; if (n === b) break; for (const [p, q] of LINKS) for (const [u, v] of [[p, q], [q, p]] as const) if (u === n && !back.has(v)) { back.set(v, n); queue.push(v); } }
  const out = [b]; while (out[0] !== a) out.unshift(back.get(out[0]!)!); return out;
}
const bend = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const SPEED = 6.2, /** 一歩で進む長さに合わせた、足の拍 */ PACE = Math.PI / 2.1;
/** 立って、歩いて、着いた所で向きを直して座る */
export class Walker {
  x: number; z: number; ry: number; sit: number; gait = 0; step = 0; /** その場に落ち着いてからの秒数 */ since = 0; private path: (readonly [number, number])[] = [];
  constructor(public stop: Stop) { this.x = stop.x; this.z = stop.z; this.ry = Math.atan2(stop.to[0] - stop.x, stop.to[1] - stop.z); this.sit = stop.sit ? 1 : 0; }
  get still() { return this.path.length === 0 && this.gait < 0.02; }
  put(s: Stop) { this.stop = s; this.path = []; this.x = s.x; this.z = s.z; this.ry = Math.atan2(s.to[0] - s.x, s.to[1] - s.z); this.sit = s.sit ? 1 : 0; this.gait = 0; this.since = 9; }
  go(s: Stop) { if (s === this.stop) return; this.path = [...(s.via === this.stop.via && Math.hypot(s.x - this.x, s.z - this.z) < 9 ? [] : route(this.near(), s.via).map((i) => CORNERS[i]!)), [s.x, s.z]]; this.stop = s; this.since = 0; }
  private near() { let best = 0, d = 1e9; CORNERS.forEach(([x, z], i) => { const q = Math.hypot(x - this.x, z - this.z) - (i === this.stop.via && this.path.length === 0 ? 99 : 0); if (q < d) { d = q; best = i; } }); return best; }
  tick(dt: number) {
    const face = (a: number, k: number) => { const d = bend(this.ry, a); this.ry += Math.sign(d) * Math.min(Math.abs(d), dt * k); return Math.abs(d); };
    if (this.path.length) {
      this.since = 0; if (this.sit > 0.02) { this.sit = Math.max(0, this.sit - dt * 1.7); return; } this.sit = 0;
      const [tx, tz] = this.path[0]!, dx = tx - this.x, dz = tz - this.z, d = Math.hypot(dx, dz), off = d > 0.05 ? face(Math.atan2(dx, dz), 5.4) : 0, last = this.path.length === 1, want = off > 1.2 ? 0 : last ? Math.min(1, d / 2 + 0.25) : 1; this.gait += (want - this.gait) * Math.min(1, dt * 7);
      const go = Math.min(d, SPEED * this.gait * dt); if (d > 1e-4) { this.x += (dx / d) * go; this.z += (dz / d) * go; } this.step += go * PACE; if (d - go < 0.06) this.path.shift(); return;
    }
    this.gait = Math.max(0, this.gait - dt * 5); const s = this.stop, off = face(Math.atan2(s.to[0] - this.x, s.to[1] - this.z), 4.4); if (off > 0.15 || this.gait > 0.05) return; if (s.sit) this.sit = Math.min(1, this.sit + dt * 1.5); if (!s.sit || this.sit >= 1) this.since += dt;
  }
}

/** 体の構えと、首の向き */
export interface Act { pose: Pose; head: V3 }
const S = Math.sin, swell = (x: number, n: number) => Math.max(0, S(x)) ** n, hump = (x: number) => (x <= 0 || x >= 1 ? 0 : S(x * Math.PI) ** 2);
/** なめらかに上がり、しばらく保ち、下りる */
export const hold = (t: number, a: number, b: number, k = 0.5) => { const q = (x: number) => { const v = Math.max(0, Math.min(1, x)); return v * v * (3 - 2 * v); }; return q((t - a) / k) * (1 - q((t - b) / k)); };
/** 店主の手元。t は時計、since はその場に落ち着いてからの秒数 */
export function deed(d: Deed, t: number, since: number): Act {
  const on = Math.min(1, since / 0.8), act = (l: V3, r: V3, lean: number, head: V3, twist = 0): Act => ({ pose: { ...REST, l: l.map((v) => v * on) as unknown as V3, r: r.map((v) => v * on) as unknown as V3, lean: lean * on, twist: twist * on }, head: head.map((v) => v * on) as unknown as V3 });
  switch (d) {
    // 筆を細かく運び、ときどき持ち上げて光にかざす
    case 'mend': { const c = t % 13, up = hold(c, 8.6, 11.4, 0.7), w = 1 - up; return act([0.3 + 0.55 * up, -0.05 * w, 0], [0.36 + 0.05 * S(t * 2.6) * w + 0.5 * up, 0.1 * S(t * 1.1) * w - 0.05, 0.12 * S(t * 1.7) * w], 0.17 - 0.1 * up, [0.3 - 0.24 * up, 0.07 * S(t * 1.1) * w + 0.12 * S(c * 2) * up, 0.1 * up]); }
    case 'write': { const c = t % 11, think = hold(c, 7.6, 10, 0.6), f = (t * 0.28) % 1, line = f < 0.8 ? f / 0.8 : (1 - f) / 0.2; return act([0.22, 0, 0], [0.3 + 0.03 * S(t * 7) * (1 - think) + 0.62 * think, -0.12 + 0.2 * line * (1 - think), 0.06 * S(t * 5) * (1 - think)], 0.14 - 0.08 * think, [0.26 - 0.3 * think, 0.1 * S(t * 0.7) * (1 - think) + 0.2 * think, 0.08 * think]); }
    // 火鉢に手をかざし、ときどき揉む
    case 'warm': { const rub = swell(t * 0.5, 4); return act([0.62 + 0.05 * S(t * 6) * rub, -0.1 * rub, 0], [0.62 - 0.05 * S(t * 6) * rub, -0.1 * rub, 0], 0.1, [0.12 + 0.04 * S(t * 0.8), 0.3 * swell(t * 0.23, 6), 0.03 * S(t * 0.6)]); }
    // 庭を眺めて、手で扇ぐ
    case 'watch': { const fan = swell(t * 0.42, 2); return act([0, 0, 0], [0.95 * fan + 0.14 * S(t * 7.5) * fan, 0.1 * fan, -0.1 * fan], -0.02, [-0.08 + 0.05 * S(t * 0.5), 0.16 * S(t * 0.33), 0.03 * S(t * 0.7)]); }
    // 手をついて迎え、話にうなずく
    case 'greet': { const bow = hump((since - 0.2) / 1.7), nod = swell(t * 0.9, 12) * (1 - bow); return act([0.32 * bow, 0, 0], [0.32 * bow, 0, 0], 0.5 * bow + 0.03, [0.3 * bow + 0.16 * nod + 0.04, 0.05 * S(t * 0.7), 0.05 * S(t * 0.43)]); }
    case 'check': { const peek = hold(t % 9, 1, 6.5, 0.9); return act([0.25 * peek, 0.06 * peek, 0], [0.75 * peek, 0.12 * peek, 0], 0.1 + 0.16 * peek, [0.1 + 0.12 * peek, 0.12 * S(t * 0.8) * peek, 0.08 * peek]); }
    case 'sell': { const nod = swell(t * 0.7, 10); return act([0.1, 0, 0], [0.1 + 0.55 * swell(t * 0.31, 6), 0.2 * swell(t * 0.31, 6), 0], 0.04 + 0.12 * nod, [0.05 + 0.15 * nod, 0.06 * S(t * 0.6), 0.03 * S(t * 0.9)]); }
    default: return act([0, 0, 0], [0, 0, 0], 0, [0.02, 0.1 * S(t * 0.4), 0.02 * S(t * 0.7)]);
  }
}

/** 客の身ぶり。着いてからの秒数で、頭を下げ、品を差し出し、あとは人ごとに間をずらして動く */
export const GIVE = [0.9, 2.1] as const;
export function manner(since: number, t: number, mood: 'calm' | 'worry' | 'glad' | 'sad' | 'blink', seed: number, gives: boolean): Act {
  const bow = hump((since - 0.05) / 0.95), give = gives ? hold(since, GIVE[0], GIVE[1] - 0.45, 0.42) : 0, idle = Math.min(1, Math.max(0, since - (gives ? 2.6 : 1.2))), c = (t + seed * 5.3) % 17, n = Math.floor((t + seed * 5.3) / 17) + Math.round(seed * 10);
  let l: V3 = [0, 0, 0], r: V3 = [0, 0, 0], lean = 0, twist = 0.035 * S(t * 0.42 + seed) * idle, head: V3 = [0, 0, 0];
  if (mood === 'glad') { const clap = hold(c, 0.4, 4.6, 0.5) * idle; l = [0.34 * clap + 0.04 * S(t * 7) * clap, -0.05 * clap, 0]; r = [0.34 * clap - 0.04 * S(t * 7) * clap, -0.05 * clap, 0]; lean = 0.05 * S(t * 2.2) * clap; head = [-0.05 * clap, 0.06 * S(t * 2.2) * clap, 0.06 * S(t * 1.6) * clap]; }
  else {
    const a = hold(c, 2, 5.6, 0.6) * idle, b = hold(c, 9.5, 13, 0.6) * idle, kind = (n % 3 + 3) % 3;
    // 頬に手をやって考える・店を見回す・手で扇ぐ
    if (mood === 'worry' || kind === 0) { r = [1.16 * a, -0.16 * a, 0]; head = [0.05 * a, -0.05 * a, 0.13 * a]; } else if (kind === 1) { twist += 0.28 * a; head = [-0.1 * a, 0.42 * a, 0]; } else { r = [0.98 * a + 0.15 * S(t * 8) * a, 0.08 * a, 0]; head = [-0.05 * a, 0, 0.04 * a]; }
    twist -= 0.22 * b; head = [head[0] + 0.02 * b, head[1] - 0.34 * b, head[2]];
  }
  return { pose: { ...REST, l: [l[0] + 0.62 * give + 0.05 * bow, l[1], l[2]], r: [r[0] + 0.62 * give + 0.05 * bow, r[1], r[2]], lean: lean + 0.34 * bow + 0.2 * give, twist }, head: [head[0] + 0.2 * bow + 0.12 * give, head[1], head[2]] };
}
