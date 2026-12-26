/**
 * 割れ方。先に割れ線を曲面の座標 (s, t) の上で引き、器の面も破片も割れ口もその線から組み立てる。
 * だから、なぞるべき線と見えている割れ目が必ず一致する。
 */
import type { FormId, Kind, Row } from '../engine';
import { kindOf } from '../engine/data';
import { int, rnd, type HasRng } from '../engine/rng';
import { fbm, lerp } from './noise';
import { MeshBuilder, SHEET, shapeOf, type Mesh, type Patch, type Shape, type V3 } from './surface';

export type Line = readonly (readonly [number, number])[];
export interface Path { patch: number; line: Line }
export interface Piece { mesh: Mesh | null; /** 重心。はめ込む先でもある */ home: V3; /** 掛け軸の軸先なら左右どちらか */ side: number }
export interface Broken { shape: Shape; kind: Kind; body: Mesh; pieces: Piece[]; paths: Path[]; /** 止めずにいると、入が伸びていく先 */ run?: Line }

const TAU = Math.PI * 2;
/** 縁の近くを割る高さ。形ごとに、割れて自然な範囲 */
const LOW: Partial<Record<FormId, readonly [number, number]>> = { raku: [0.42, 0.6], shino: [0.42, 0.6], seiji: [0.6, 0.72], imari: [0.45, 0.66], bizen: [0.6, 0.74], ninsei: [0.42, 0.6], kenzan: [0.45, 0.66] };

function whole(sh: Shape): Mesh {
  const b = new MeshBuilder();
  for (const p of sh.patches) b.grid(p, p.cols, p.rows, (i, j) => [i / p.cols, j / p.rows]);
  return b.done();
}

function shatter(sh: Shape, r: HasRng, many?: number): Broken {
  const [outer, inner] = sh.patches as [Patch, Patch];
  const [lo, hi] = many ? ([0.5, 0.7] as const) : LOW[sh.form]!;
  const loose = many ?? int(r, 2, 3), k = rnd(r) * 90;
  // 手前から見える所に、隣り合う破片を並べる。残りは割れていない胴
  const wide = Array.from({ length: loose }, () => 0.13 + rnd(r) * 0.08);
  const from = 0.62 + rnd(r) * 0.12, edges = [from];
  for (const w of wide) edges.push(edges[edges.length - 1]! + w);
  const depth = edges.map(() => lerp(lo, hi, rnd(r)));
  /** i 本目の縦の割れ線が、高さ t で通る s。縁へ向けて揺れが大きい */
  const seam = (i: number, t: number) => edges[i]! + (fbm(t * 5 + i * 13, k, i, 3) * 0.05 + fbm(t * 19 + i * 7, k, 4, 2) * 0.012) * Math.min(1, (t - depth[i]!) * 6 + 0.1);
  const bottom = (i: number, x: number) => lerp(depth[i]!, depth[i + 1]!, x) + (fbm(x * 3 + i * 5, k, 8, 3) * 0.16 - 0.03) * Math.sin(Math.PI * x);
  const at = (i: number, x: number, y: number): [number, number] => {
    const b = bottom(i, x), t = lerp(b, 1, y);
    return [lerp(seam(i, Math.max(t, depth[i]!)), seam(i + 1, Math.max(t, depth[i + 1]!)), x), t];
  };
  const NI = 28, NJ = 44, body = new MeshBuilder(), pieces: Piece[] = [], paths: Path[] = [];
  const col = (i: number, x: number): Line => Array.from({ length: NJ + 1 }, (_, j) => at(i, x, j / NJ));
  const row = (i: number): Line => Array.from({ length: NI + 1 }, (_, j) => at(i, j / NI, 0));
  // 破片の下にあたる胴
  for (let i = 0; i < loose; i++) {
    const line = row(i);
    for (const p of [outer, inner]) body.grid(p, NI, 56, (a, b) => [line[a]![0], line[a]![1] * (b / 56)]);
    body.rim(outer, inner, line, false);
  }
  // 割れていない側の胴。左右の端は割れ線に沿う
  const L = (t: number) => (t > depth[loose]! ? seam(loose, t) : edges[loose]! + (seam(loose, depth[loose]!) - edges[loose]!) * 1), R = (t: number) => (t > depth[0]! ? seam(0, t) : seam(0, depth[0]!)) + 1;
  const NB = 120, NR = 96;
  // 高さの格子に、両端の割れ始めの点を必ず含める
  const ts = [...Array.from({ length: NR + 1 }, (_, j) => j / NR), depth[0]!, depth[loose]!].sort((a, b) => a - b);
  for (const p of [outer, inner]) body.grid(p, NB, ts.length - 1, (a, b) => [lerp(L(ts[b]!), R(ts[b]!), a / NB), ts[b]!], [ts.indexOf(depth[0]!), ts.indexOf(depth[loose]!)]);
  body.rim(outer, inner, col(loose - 1, 1), false);
  body.rim(outer, inner, col(0, 0).map(([s, t]) => [s, t] as const), true);

  for (let i = 0; i < loose; i++) {
    const m = new MeshBuilder();
    for (const p of [outer, inner]) m.grid(p, NI, NJ, (a, b) => at(i, a / NI, b / NJ));
    m.rim(outer, inner, col(i, 0), false); m.rim(outer, inner, col(i, 1), true); m.rim(outer, inner, row(i), true);
    const home: V3 = [0, 0, 0], a: V3 = [0, 0, 0];
    let n = 0;
    for (let x = 0; x <= 4; x++) for (let y = 0; y <= 4; y++) { outer.pos(...at(i, x / 4, y / 4), a); home[0] += a[0]; home[1] += a[1]; home[2] += a[2]; n++; }
    pieces.push({ mesh: m.done(), home: [home[0] / n, home[1] / n, home[2] / n], side: 0 });
    paths.push({ patch: 0, line: col(i, 0) }, { patch: 0, line: row(i) });
  }
  paths.push({ patch: 0, line: col(loose - 1, 1) });
  // 胴へ伸びる入（にゅう）。破片は外れないが、漆で留める
  const c = 1 + int(r, 0, loose - 2 < 0 ? 0 : loose - 2), [s0, t0] = [seam(c, depth[c]!), depth[c]!];
  const hair = (from: number, to: number): Line => Array.from({ length: 24 }, (_, j) => { const y = from + ((to - from) * j) / 23; return [s0 + fbm(y * 4, k, 21, 3) * 0.06 * y, t0 - y * 0.17] as const; });
  paths.push({ patch: 0, line: hair(0, 1) });
  // 大きく割れた時は、残った破片の中へも、細い入が枝分かれする
  if (many) {
    const m = many >> 1, bend = (u: number, q: number, z: number) => fbm(u * 3.2 + z, k, q, 3) * 0.1 * Math.sin(Math.PI * Math.min(1, u * 0.9)), pen = (i: number, a: readonly [number, number], b: readonly [number, number], q: number) => (u: number) => [i, lerp(a[0], b[0], u) + bend(u, q, 0), lerp(a[1], b[1], u) + bend(u, q, 9)] as const, line = (f: (u: number) => readonly [number, number, number]): Line => Array.from({ length: 26 }, (_, j) => at(...f(j / 25)));
    // 二本めは、一本めの途中から分かれる
    const up = pen(m, [0.52, 0], [0.7, 0.66], 31), [, fx, fy] = up(0.42); for (const l of [up, pen(m, [fx, fy], [0.24, 0.7], 32), pen(m + 1, [0, 0.52], [0.5, 0.3], 33), pen(m - 1, [1, 0.6], [0.5, 0.44], 34)]) paths.push({ patch: 0, line: line(l) });
  }
  return { shape: sh, kind: 'ceramic', body: body.done(), pieces, paths, run: hair(1, 1.9) };
}

/** 掛け軸の破れ。横の折れから裂けた線と、端から入った裂け目 */
function tears(sh: Shape, r: HasRng): Broken {
  const k = rnd(r) * 50;
  const run = (x0: number, y0: number, x1: number, y1: number, j: number): Path => ({ patch: 0, line: Array.from({ length: 60 }, (_, i) => { const t = i / 59; return [lerp(x0, x1, t) + fbm(t * 6, k, j, 3) * 0.02, lerp(y0, y1, t) + fbm(t * 7, k + 5, j, 3) * 0.022] as const; }) });
  const y = 0.52 + rnd(r) * 0.1;
  return {
    shape: sh, kind: 'scroll', body: whole(sh), paths: [run(0.2, y, 0.62, y - 0.03, 1), run(0.82, 0.36, 0.55, 0.42, 2), run(0.36, 0.72, 0.42, 0.62, 3)],
    pieces: [-1, 1].map((side) => ({ mesh: null, home: [side * (SHEET.w / 2 + 0.13), -0.06, 0] as V3, side })),
  };
}

/** 屏風の破れ。蝶番のそばの裂けと、火の粉の抜けた穴から走る裂け目 */
function rips(sh: Shape, r: HasRng): Broken {
  const k = rnd(r) * 50, run = (x0: number, y0: number, x1: number, y1: number, j: number): Path => ({ patch: 0, line: Array.from({ length: 48 }, (_, i) => { const t = i / 47; return [lerp(x0, x1, t) + fbm(t * 6, k, j, 3) * 0.012, lerp(y0, y1, t) + fbm(t * 7, k + 5, j, 3) * 0.03] as const; }) });
  return { shape: sh, kind: 'screen', body: whole(sh), pieces: [], paths: [run(0.8, 0.86, 0.72, 0.56, 1), run(0.55, 0.12, 0.63, 0.34, 2), run(0.93, 0.5, 0.86, 0.3, 3)] };
}
/** 蒔絵の下絵。棗と茶入は月に薄、椀は流水 */
function motif(sh: Shape, r: HasRng): Broken {
  const paths: Path[] = [], outer = sh.patches[0]!, a: V3 = [0, 0, 0], b: V3 = [0, 0, 0];
  outer.pos(0, 0.5, a); outer.pos(0.02, 0.5, b); const sx = Math.hypot(a[0] - b[0], a[2] - b[2]) / 0.02;
  outer.pos(0, 0.5, a); outer.pos(0, 0.52, b); const sy = Math.hypot(a[0] - b[0], a[1] - b[1]) / 0.02;
  const add = (n: number, f: (t: number) => readonly [number, number]) => paths.push({ patch: 0, line: Array.from({ length: n }, (_, i) => { const [x, y] = f(i / (n - 1)); return [0.75 + x / sx, y / sy] as const; }) });
  const mid = (sh.form === 'wan' ? 0.76 : 0.5) * sy, k = rnd(r) * 40;
  if (sh.form === 'wan') {
    for (let j = 0; j < 3; j++) add(60, (t) => [(t - 0.5) * 0.95 + j * 0.05, mid - 0.1 + j * 0.085 + Math.sin(t * 9 + j * 0.7) * 0.034 + fbm(t * 3, k, j, 2) * 0.02]);
    add(40, (t) => { const q = t * TAU * 1.6, rr = 0.012 + t * 0.055; return [0.3 + Math.cos(q) * rr, mid + 0.2 + Math.sin(q) * rr * 0.9]; });
  } else {
    add(60, (t) => [0.17 + Math.cos(t * TAU) * 0.12, mid + 0.12 + Math.sin(t * TAU) * 0.12]);
    for (let j = 0; j < 4; j++) { const lean = 0.09 + j * 0.055 + rnd(r) * 0.03, x0 = -0.28 + j * 0.045, h = 0.36 + rnd(r) * 0.1; add(44, (t) => [x0 + lean * t * t * 1.5, mid - 0.24 + h * t - 0.09 * t ** 4 * (1 + j * 0.3)]); }
    add(40, (t) => [-0.32 + t * 0.66, mid - 0.25 + Math.sin(t * 6 + k) * 0.012]);
  }
  return { shape: sh, kind: 'lacquer', body: whole(sh), pieces: [], paths };
}

/** many は破片の数。語りの場面のように、大きく割れた姿が要る時だけ決めて渡す */
export function breakUp(form: FormId, seed: number, many?: number): Broken {
  const sh = shapeOf(form), r: HasRng = { rng: (seed ^ 0x51ab) | 0 }, kind = kindOf(form);
  if (kind === 'ceramic') return shatter(sh, r, many);
  if (kind === 'scroll') return tears(sh, r);
  if (kind === 'screen') return rips(sh, r);
  if (kind === 'lacquer') return motif(sh, r);
  return { shape: sh, kind, body: whole(sh), pieces: [], paths: [] };
}

/** 手がかりのある所 [面, s, t, 大きさ]。割れたわけは割れのそばに、素性は手の触れる縁に残る */
export type Clue = readonly [patch: number, s: number, t: number, size: number];
export function cluesOf(b: Broken): Record<Row, Clue> {
  const { shape: sh, kind, paths } = b, [mp, ms, mt, size] = sh.mark, mid = (k: number, dt: number): readonly [number, number] => { const q = paths[k % paths.length]!.line; const [s, t] = q[q.length >> 1]!; return [s, clamp(t + dt)]; };
  if (kind === 'ceramic') { const flat = sh.height < 0.4, [cs, ct] = mid(1, -0.055), [ps, pt] = mid(paths.length - 1, -0.02), z = flat ? 0.13 : 0.085; return { origin: [mp, ms + 0.52, mt, size * 1.1], cause: [0, cs, ct, z], past: [0, ps + 0.035, pt, z] }; }
  if (kind === 'scroll') { const [cs, ct] = mid(0, 0.02), [ps, pt] = mid(1, 0.015); return { origin: [0, 0.74, 0.68, 0.2], cause: [0, cs, ct, 0.2], past: [0, ps, pt, 0.2] }; }
  if (kind === 'screen') { const [ps, pt] = mid(0, 0); return { origin: [0, 0.22, 0.62, 0.2], cause: [0, 0.905, 0.72, 0.24], past: [0, ps, pt, 0.2] }; }
  if (kind === 'lacquer') { const [cs] = mid(0, 0); return { origin: [0, ms + 0.45, 0.3, size], cause: [0, cs - 0.14, 0.56, 0.1], past: [0, cs + 0.16, sh.form === 'wan' ? 0.86 : 0.45, 0.09] }; }
  return { origin: [0, ms + 0.5, 0.14, 0.12], cause: [0, 0.78, sh.form === 'kodo' ? 0.4 : 0.3, 0.12], past: [0, 0.6, 0.62, 0.11] };
}
const clamp = (t: number) => Math.min(0.97, Math.max(0.03, t));
