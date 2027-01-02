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
export interface Plain { cells: Ink[]; rim: Ink }
/** 飴の中に入れた飴。at は真ん中の棒、r は大きさ（1 で七本分、2 で十九本分）。中の飴に、さらに芯は入れない */
export interface Inlay { at: number; r: 1 | 2; d: Plain }
export interface Design extends Plain { inlays?: readonly Inlay[] }
const K = RINGS + 0.62;
/** 断面の一点がどの棒か。六角の升目へ丸める */
export function cellAt(x: number, y: number): number { const r = (-y * K) / 0.8660254, q = x * K - r / 2, s = -q - r; let a = Math.round(q), b = Math.round(r); const c = Math.round(s), da = Math.abs(a - q), db = Math.abs(b - r), dc = Math.abs(c - s); if (da > db && da > dc) a = -b - c; else if (db > dc) b = -a - c; return KEY.get(a * 100 + b) ?? -1; }
/** 芯の半径 */
export const wide = (r: 1 | 2) => (r === 1 ? 1.5 : 2.45) / K;
/** 断面の一点の色。芯の中なら、その小さな柄から取る */
export function inkAt(d: Design, x: number, y: number): Ink { if (d.inlays) for (const g of d.inlays) { const c = CELLS[g.at]!, R = wide(g.r), u = (x - c.x) / R, v = (y - c.y) / R, l = Math.hypot(u, v); if (l <= 1) { if (l > 0.84) return g.d.rim; const m = cellAt(u / 0.86, v / 0.86); return m < 0 ? 'white' : g.d.cells[m]!; } } const m = cellAt(x, y); return m < 0 ? 'white' : d.cells[m]!; }
/** 棒一本分の広さで、いちばん目立つ色。小さな柄の細かい色を取りこぼさないよう、白は半分より多いときだけ */
function main(d: Design, x: number, y: number): Ink { const n = new Map<Ink, number>(), r = 0.3 / K; let all = 0; for (let k = 0; k < 13; k++) { const a = k * 1.0472, l = k === 0 ? 0 : k < 7 ? r : r * 1.5, i = inkAt(d, x + Math.cos(a + (k > 6 ? 0.5236 : 0)) * l, y + Math.sin(a + (k > 6 ? 0.5236 : 0)) * l); n.set(i, (n.get(i) ?? 0) + 1); all++; } if ((n.get('white') ?? 0) > all / 2) return 'white'; n.delete('white'); return [...n.entries()].reduce((a, b) => (b[1] > a[1] ? b : a))[0]; }
const flats = new WeakMap<Design, readonly Ink[]>();
/** 芯の中の色も数えた、九十一本の色 */
export function flat(d: Design): readonly Ink[] { if (!d.inlays?.length) return d.cells; let f = flats.get(d); if (!f) { const on = new Set(d.inlays.flatMap((g) => under(g.at, g.r))); f = CELLS.map((c, i) => (on.has(i) ? main(d, c.x, c.y) : d.cells[i]!)); flats.set(d, f); } return f; }
/** 芯が覆う棒 */
export const under = (at: number, r: 1 | 2): number[] => { const o = CELLS[at]!; return CELLS.flatMap((c, i) => (Math.hypot(c.x - o.x, c.y - o.y) < wide(r) + 0.02 ? [i] : [])); };
export const sameDesign = (a: Design, b: Design): boolean => a.rim === b.rim && a.cells.every((k, i) => k === b.cells[i]) && (a.inlays?.length ?? 0) === (b.inlays?.length ?? 0) && (a.inlays ?? []).every((g) => b.inlays!.some((h) => h.at === g.at && h.r === g.r && sameDesign(g.d, h.d)));
export const blank = (): Design => ({ cells: CELLS.map(() => 'white'), rim: 'red' });
export function nearest(x: number, y: number): number { let b = -1, d = 0.16; CELLS.forEach((c, i) => { const e = Math.hypot(c.x - x, c.y - y); if (e < d) { d = e; b = i; } }); return b; }

/* ---- 伸ばす ---- */
export const SEG = 40, FAT = 1, HEAT_SEC = 24, STIFF = 0.16;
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
/** pull 長さが一秒に伸びる割合、roll 回す速さ（rad/s）、rush 急ぎすぎ、hold つかんだ所。触らずにいると自分の重みでつぶれ、急ぐと柔らかい所とつかんだ所が細り、ねじれる。転がすと直る */
export function work(c: Rod, pull: number, roll: number, dt: number, rush = 0, hold = 0.5): void {
  c.heat = Math.max(0, c.heat - dt / c.sec); const flow = clamp((c.heat - STIFF) / (1 - STIFF)), spin = Math.abs(roll); c.turn += roll * dt; c.idle = spin > 0.8 || pull > 0.1 ? 0 : c.idle + dt;
  const sink = clamp(c.idle - 0.9) * 0.032 * (0.4 + flow), heal = clamp(spin / 5) * 0.9 * flow; for (let i = 0; i < SEG; i++) { c.sag[i] = clamp(c.sag[i]! + (sink * c.soft[i]! - heal * c.sag[i]!) * dt, 0, 0.42); c.side[i]! += (sink * 0.5 * Math.sin(i * 0.5 + c.turn) - heal * c.side[i]!) * dt; if (rush <= 0) c.twist[i]! *= 1 - heal * 0.6 * dt; }
  if (pull <= 0 || done(c)) return; if (c.heat <= STIFF) { if (pull > 0.15) c.cracks += pull * dt * 1.6; return; }
  /* 体積は変わらないので、太さは長さの伸びの半分だけ細る */
  const v = pull * 0.5 * dt; for (let i = 0; i < SEG; i++) { const near = Math.exp(-(((i / (SEG - 1) - hold) * 9) ** 2)), k = 1 + (c.soft[i]! - 1) * (0.3 + rush * 3) + near * rush * 0.5; c.r[i] = Math.max(THIN * 0.5, c.r[i]! * (1 - v * Math.max(0.05, k))); c.twist[i]! += rush * (c.soft[i]! - 1) * pull * dt * 5; }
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
export const share = (d: Design, ...k: Ink[]) => flat(d).filter((c) => k.includes(c)).length / CELLS.length;
export const even = (d: Design) => { const f = flat(d); return f.filter((c, i) => c === f[twin(i)]).length / f.length; };
/** となりの棒 */
export const NEAR: readonly number[][] = CELLS.map((c) => ([[1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]] as const).map(([a, b]) => KEY.get((c.q + a) * 100 + c.r + b)).filter((j): j is number => j !== undefined));
/** 真ん中を軸に 60 度ずつ回した棒。六つとは限らない（真ん中は一つ） */
export const six = (i: number) => { let { q, r } = CELLS[i]!; const o = new Set<number>(); for (let k = 0; k < 6; k++) { o.add(KEY.get(q * 100 + r)!); [q, r] = [-r, q + r]; } return [...o]; };
/** 塗られた色のかたまりの数 */
export function blobs(d: Design, k: Ink): number { const cells = flat(d), seen = new Set<number>(); let n = 0; for (let i = 0; i < CELLS.length; i++) { if (cells[i] !== k || seen.has(i)) continue; n++; const st = [i]; seen.add(i); while (st.length) for (const j of NEAR[st.pop()!]!) if (!seen.has(j) && cells[j] === k) { seen.add(j); st.push(j); } } return n; }
