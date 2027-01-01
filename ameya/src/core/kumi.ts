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
export const SEG = 40, FAT = 1, HEAT_SEC = 48, STIFF = 0.16;
/** ここまで細くすると、切り始められる／いちばん袋が取れる細さ */
export const CUT = 0.4, THIN = 0.26;
/** r 太さ、sag つぶれ、side 片寄り、twist ねじれ。棒の場所ごとに持つ */
export interface Rod { r: number[]; sag: number[]; side: number[]; twist: number[]; heat: number; turn: number; /** 止めていた時間 */ idle: number; cracks: number; soft: number[]; /** 冷めるまでの秒 */ sec: number }
export function rodOf(seed: number, sec = HEAT_SEC): Rod { const d = dice(seed + 77), a = d() * 6, b = d() * 6; return { r: Array(SEG).fill(FAT), sag: Array(SEG).fill(0), side: Array(SEG).fill(0), twist: Array(SEG).fill(0), heat: 1, turn: 0, idle: 0, cracks: 0, soft: Array.from({ length: SEG }, (_, i) => 1 + 0.16 * Math.sin(i * 0.31 + a) + 0.1 * Math.sin(i * 0.83 + b)), sec }; }
export const thick = (c: Rod) => c.r.reduce((a, b) => a + b, 0) / SEG;
/** 体積が変わらないので、細くなった分だけ長くなる */
export const longOf = (c: Rod) => c.r.reduce((a, r) => a + 1 / (r * r), 0) / SEG;
export const ready = (c: Rod) => thick(c) <= CUT;
export const done = (c: Rod) => thick(c) <= THIN * 1.02;
/** 火鉢で温め直す */
export const warm = (c: Rod) => { c.heat = Math.min(1, c.heat + 0.5); };
/** pull 伸びる速さ（1 で程よい）、roll 回す速さ（rad/s）、rush 急ぎすぎ。回さずにいると自分の重みでつぶれ、急ぐと柔らかい所だけが細り、ねじれる */
export function work(c: Rod, pull: number, roll: number, dt: number, rush = 0): void {
  c.heat = Math.max(0, c.heat - dt / c.sec); const flow = clamp((c.heat - STIFF) / (1 - STIFF)), spin = Math.abs(roll); c.turn += roll * dt; c.idle = spin > 0.8 ? 0 : c.idle + dt;
  const sink = clamp(c.idle - 0.35) * 0.05 * (0.4 + flow), heal = clamp(spin / 5) * 0.32 * flow; for (let i = 0; i < SEG; i++) { c.sag[i] = clamp(c.sag[i]! + (sink * c.soft[i]! - heal * c.sag[i]!) * dt, 0, 0.42); c.side[i]! += (sink * 0.5 * Math.sin(i * 0.5 + c.turn) - heal * c.side[i]!) * dt; if (rush <= 0) c.twist[i]! *= 1 - heal * 0.45 * dt; }
  if (pull <= 0 || done(c)) return; if (c.heat <= STIFF) { if (pull > 0.15) c.cracks += pull * dt; return; }
  const v = pull * 0.09 * (0.35 + 0.65 * flow) * dt; for (let i = 0; i < SEG; i++) { const k = 1 + (c.soft[i]! - 1) * (0.5 + rush * 4); c.r[i] = Math.max(THIN * 0.5, c.r[i]! * (1 - v * Math.max(0.05, k))); c.twist[i]! += rush * (c.soft[i]! - 1) * dt * 2.2; }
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

/** 売り物になる粒の数。十四粒のうち */
export const goodOf = (c: Rod) => Array.from({ length: PIECES }, (_, k) => bent(c, placeOf(k)) + Math.min(0.4, c.cracks * 0.12) < 0.3).filter(Boolean).length;
/** 一鍋から取れる袋。細く伸ばすほど増える。崩れた粒ばかりでも、くず飴として三袋は残る */
export const bagsOf = (c: Rod) => Math.max(3, Math.round(14 * (0.3 / Math.max(THIN, thick(c))) ** 1.35 * goodOf(c) / PIECES));

/* ---- 柄の見方。上手下手は見ない。色と、かたまりと、そろい方だけ ---- */
export const share = (d: Design, ...k: Ink[]) => d.cells.filter((c) => k.includes(c)).length / d.cells.length;
export const even = (d: Design) => d.cells.filter((c, i) => c === d.cells[twin(i)]).length / d.cells.length;
/** となりの棒 */
export const NEAR: readonly number[][] = CELLS.map((c) => ([[1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]] as const).map(([a, b]) => KEY.get((c.q + a) * 100 + c.r + b)).filter((j): j is number => j !== undefined));
/** 真ん中を軸に 60 度ずつ回した棒。六つとは限らない（真ん中は一つ） */
export const six = (i: number) => { let { q, r } = CELLS[i]!; const o = new Set<number>(); for (let k = 0; k < 6; k++) { o.add(KEY.get(q * 100 + r)!); [q, r] = [-r, q + r]; } return [...o]; };
/** 塗られた色のかたまりの数 */
export function blobs(d: Design, k: Ink): number { const seen = new Set<number>(); let n = 0; for (let i = 0; i < CELLS.length; i++) { if (d.cells[i] !== k || seen.has(i)) continue; n++; const st = [i]; seen.add(i); while (st.length) for (const j of NEAR[st.pop()!]!) if (!seen.has(j) && d.cells[j] === k) { seen.add(j); st.push(j); } } return n; }
