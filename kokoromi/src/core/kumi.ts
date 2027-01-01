/** 組み飴。色の棒を並べて断面を組み、回しながら引き伸ばし、どこを切っても同じ規則から断面を描く */
import { clamp } from './vec';
import { dice } from './rng';

export const INKS = ['white', 'red', 'pink', 'yellow', 'green', 'blue', 'black'] as const;
export type Ink = (typeof INKS)[number];
/** 六角に並べた棒。半径 RINGS の蜂の巣 */
export const RINGS = 5;
export interface Cell { q: number; r: number; x: number; y: number }
export const CELLS: readonly Cell[] = (() => { const o: Cell[] = []; for (let r = -RINGS; r <= RINGS; r++) for (let q = -RINGS; q <= RINGS; q++) { if (Math.abs(q + r) > RINGS) continue; o.push({ q, r, x: (q + r / 2) / (RINGS + 0.62), y: (-r * 0.8660254) / (RINGS + 0.62) }); } return o; })();
const KEY = new Map(CELLS.map((c, i) => [c.q * 100 + c.r, i]));
/** 左右で対になる棒 */
export const twin = (i: number) => { const c = CELLS[i]!; return KEY.get((-c.q - c.r) * 100 + c.r) ?? i; };
export interface Design { cells: Ink[]; rim: Ink }
export const blank = (): Design => ({ cells: CELLS.map(() => 'white'), rim: 'red' });
export function nearest(x: number, y: number): number { let b = -1, d = 0.16; CELLS.forEach((c, i) => { const e = Math.hypot(c.x - x, c.y - y); if (e < d) { d = e; b = i; } }); return b; }

/* ---- 伸ばす ---- */
export const SEG = 40, FAT = 1, THIN = 0.3, HEAT_SEC = 48, STIFF = 0.16;
/** r 太さ、sag つぶれ、side 片寄り、twist ねじれ。棒の場所ごとに持つ */
export interface Rod { r: number[]; sag: number[]; side: number[]; twist: number[]; heat: number; turn: number; /** 止めていた時間 */ idle: number; cracks: number; soft: number[] }
export function rodOf(seed: number): Rod { const d = dice(seed + 77), a = d() * 6, b = d() * 6; return { r: Array(SEG).fill(FAT), sag: Array(SEG).fill(0), side: Array(SEG).fill(0), twist: Array(SEG).fill(0), heat: 1, turn: 0, idle: 0, cracks: 0, soft: Array.from({ length: SEG }, (_, i) => 1 + 0.16 * Math.sin(i * 0.31 + a) + 0.1 * Math.sin(i * 0.83 + b)) }; }
export const thick = (c: Rod) => c.r.reduce((a, b) => a + b, 0) / SEG;
/** 体積が変わらないので、細くなった分だけ長くなる */
export const longOf = (c: Rod) => c.r.reduce((a, r) => a + 1 / (r * r), 0) / SEG;
export const done = (c: Rod) => thick(c) <= THIN * 1.04;
/** pull 引く速さ（1 で程よい）、roll 回す速さ（rad/s）。回さずにいると自分の重みでつぶれ、急に引くと柔らかい所だけが細る */
export function work(c: Rod, pull: number, roll: number, dt: number): void {
  c.heat = Math.max(0, c.heat - dt / HEAT_SEC); const flow = clamp((c.heat - STIFF) / (1 - STIFF)), spin = Math.abs(roll); c.turn += roll * dt; c.idle = spin > 0.8 ? 0 : c.idle + dt;
  const sink = clamp(c.idle - 0.35) * 0.05 * (0.4 + flow), heal = clamp(spin / 5) * 0.32 * flow; for (let i = 0; i < SEG; i++) { c.sag[i] = clamp(c.sag[i]! + (sink * c.soft[i]! - heal * c.sag[i]!) * dt, 0, 0.42); c.side[i]! += (sink * 0.5 * Math.sin(i * 0.5 + c.turn) - heal * c.side[i]!) * dt; }
  if (pull <= 0 || done(c)) return; if (c.heat <= STIFF) { if (pull > 0.15) c.cracks += pull * dt; return; }
  const rush = Math.max(0, pull - 1.15), v = Math.min(pull, 2.6) * 0.09 * (0.35 + 0.65 * flow) * dt; for (let i = 0; i < SEG; i++) { const k = 1 + (c.soft[i]! - 1) * (0.5 + rush * 5.5); c.r[i] = Math.max(THIN * 0.5, c.r[i]! * (1 - v * Math.max(0.05, k))); c.twist[i]! += rush * (c.soft[i]! - 1) * dt * 2.2; }
  // 隣とならして、ちぎれない太さに保つ
  const m = thick(c); for (let i = 0; i < SEG; i++) c.r[i] = clamp(c.r[i]!, m * 0.62, m * 1.5);
}
/** 断面の場所 (x, y) に、組んだときのどの場所が来ているか。p は棒の端からの割合 */
export function from(c: Rod, p: number, x: number, y: number): [number, number] { const i = clamp(Math.round(p * (SEG - 1)), 0, SEG - 1), s = c.sag[i]!, t = c.twist[i]! * Math.hypot(x, y), co = Math.cos(t), si = Math.sin(t), X = x * (1 - s * 0.75) - c.side[i]! * (1 - x * x - y * y), Y = y * (1 + s * 0.35) + s * 0.3 * (1 - x * x - y * y); return [X * co - Y * si, X * si + Y * co]; }
/** 一粒の柄の崩れ。0 が組んだまま */
export function warp(c: Rod, p: number): number { let e = 0, n = 0; for (const k of CELLS) { const [x, y] = from(c, p, k.x, k.y); e += Math.hypot(x - k.x, y - k.y); n++; } return clamp(e / n * 4.2); }
/** 一粒の大きさのずれ。0 が平均どおり */
export const uneven = (c: Rod, p: number) => Math.abs(c.r[clamp(Math.round(p * (SEG - 1)), 0, SEG - 1)]! / thick(c) - 1);
/** 一粒の狂い。柄の崩れと、大きさのずれを合わせる */
export const bent = (c: Rod, p: number) => clamp(warp(c, p) + uneven(c, p) * 0.8);
export const PIECES = 14;
export const placeOf = (k: number) => (k + 0.5) / PIECES;
export const neat = (c: Rod) => { let s = 0; for (let k = 0; k < PIECES; k++) s += 1 - bent(c, placeOf(k)); return Math.max(0, s / PIECES - Math.min(0.4, c.cracks * 0.12)); };

/* ---- 客の言葉 ---- */
export type Wish = 'sun' | 'sea' | 'face';
export const WISHES: readonly Wish[] = ['sun', 'sea', 'face'];
const share = (d: Design, ...k: Ink[]) => d.cells.filter((c) => k.includes(c)).length / d.cells.length;
export const even = (d: Design) => d.cells.filter((c, i) => c === d.cells[twin(i)]).length / d.cells.length;
/** 塗られた色のかたまりの数 */
export function blobs(d: Design, k: Ink): number { const seen = new Set<number>(); let n = 0; CELLS.forEach((c0, i0) => { if (d.cells[i0] !== k || seen.has(i0)) return; n++; const st = [i0]; seen.add(i0); while (st.length) { const c = CELLS[st.pop()!]!; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]] as const) { const j = KEY.get((c.q + a) * 100 + c.r + b); if (j !== undefined && !seen.has(j) && d.cells[j] === k) { seen.add(j); st.push(j); } } } void c0; }); return n; }
/** 客の言葉にどれだけ合っているか。どれも、いろいろな絵で満たせる */
export function fits(d: Design, w: Wish): { ok: boolean[]; rate: number } {
  const mid = CELLS.map((c, i) => [Math.hypot(c.x, c.y), d.cells[i]!] as const).filter(([l]) => l < 0.3).map(([, k]) => k), most = (k: Ink) => mid.filter((m) => m === k).length * 2 >= mid.length; let ok: boolean[];
  if (w === 'sun') ok = [most('yellow'), share(d, 'red', 'pink') >= 0.2, even(d) > 0.9]; else if (w === 'sea') ok = [share(d, 'blue') >= 0.2, share(d, 'white') >= 0.35, share(d, 'red', 'pink', 'yellow', 'green') > 0.02 && share(d, 'red', 'pink', 'yellow', 'green') < 0.25]; else ok = [blobs(d, 'black') === 2, blobs(d, 'red') + blobs(d, 'pink') >= 1, even(d) > 0.9]; return { ok, rate: ok.filter(Boolean).length / ok.length };
}
/** 一粒の値と、売れた数。粒の出来と、客の言葉との合い方で決まる */
export function sale(d: Design, c: Rod, w: Wish): { good: number; price: number; yen: number; glad: number } { const n = neat(c), f = fits(d, w).rate, good = Array.from({ length: PIECES }, (_, k) => bent(c, placeOf(k)) + Math.min(0.4, c.cracks * 0.12) < 0.3).filter(Boolean).length, glad = n * 0.5 + f * 0.5, price = Math.round((40 + 140 * f * n + 20 * f) / 10) * 10; return { good, price, yen: good * price, glad }; }
