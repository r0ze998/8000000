/** 金継ぎの話に出る茶碗。大きく割れた姿と、床での転がり、漆を引く道順、金の広がる順を、一度に用意する */
import { N } from './atlas';
import { clamp01, fbm } from './noise';
import type { Broken, Line } from './fracture';
import { Session, type Raw } from './session';
import type { V3 } from './surface';
import { normalAt } from './surface';
import { about, qmul, tumble, type Q4, type Tumble } from './tumble';

/** 破片どうしが重ならずに散り、胴が起き上がって止まる割れ方 */
export const BOWL = { form: 'raku', seed: 14, shards: 5 } as const;
/** 床に触れた瞬間の傾きと勢い。少し傾いで落ち、縁に近い所から当たる */
const FALL = { tilt: qmul(about([0, 1, 0], BOWL.seed * 1.3), about([0.3, 0, 1], 0.42)), speed: 34, spin: [1.5, 0.6, -3] as V3 };
export const LONG = 1.8;
/** 筆の一点。at は引き始めから引き終わりまで（0〜1）、down は穂先が器に付いているか */
export interface Pen { at: number; p: V3; n: V3; down: boolean }
export interface TaleKit { raw: Pick<Raw, 'broken' | 'mask' | 'map'>; tumble: Tumble; tilt: Q4; spin: V3; /** 画素ごとの順。R は漆、G は金（0〜255） */ order: Uint8Array; pen: Pen[]; /** 主に見せる破片が正面へ来る向き */ face: number; /** 金を蒔き始める縁の点 */ first: V3 }

/** 線の上の点。w は太さの割合 */
interface Dot { p: V3; at: number; w: number }
const len = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** 割れ線を、筆の運びに並べ直す。手前の破片の縁を一筆で巡り、右、左の順に継ぐ。裏へ回った線は、その間に進む */
export function strokes(b: Pick<Broken, 'paths'>, shards: number): { seen: Line[]; hid: Line[] } {
  const col = (i: number) => b.paths[2 * i]!.line, row = (i: number) => b.paths[2 * i + 1]!.line, back = (l: Line): Line => [...l].reverse(), join = (...l: Line[]): Line => l.flatMap((q, i) => (i ? q.slice(1) : q)), at = 2 * shards + 1, [hair, up, fork, right, left] = [0, 1, 2, 3, 4].map((i) => b.paths[at + i]!.line) as [Line, Line, Line, Line, Line], m = shards >> 1;
  // 縦の線は下から上へ記してある。一筆めは縁から下り、底を渡って、隣の縁へ上がる
  return { seen: [join(back(col(m)), row(m), col(m + 1)), up, fork, right, join(row(m + 1), col(m + 2)), left, join(back(row(m - 1)), col(m - 1))], hid: [hair, join(back(row(m - 2)), col(m - 2)), ...(shards > 4 ? [join(row(m + 2), col(m + 3))] : [])] };
}

export function prepareTale(): TaleKit {
  const ses = new Session(BOWL.form, BOWL.seed, 99, null, undefined, null, BOWL.shards), { broken, atlas, mask, map } = ses.raw(), sh = ses.shape, [outer, inner] = [sh.patches[0]!, sh.patches[1]!];
  const T = tumble([broken.body, ...broken.pieces.map((p) => p.mesh!)], FALL, BOWL.seed, LONG);
  const { seen, hid } = strokes(broken, BOWL.shards);
  // 道のりに合わせて時を割り振る。筆を持ち替える間も、短い道のりとして数える
  const LIFT = 0.13, pen: Pen[] = [], dots: Dot[] = []; let way = 0;
  const walk = (l: Line, f: (o: V3, n: V3, i: V3, d: number, u: number) => void) => { let was: V3 | null = null; const A: V3 = [0, 0, 0], B: V3 = [0, 0, 0]; for (let j = 0; j < l.length - 1; j++) { outer.pos(...l[j]!, A); outer.pos(...l[j + 1]!, B); /* 急な所でも点が離れないよう、道のりで刻む */ const m = Math.max(1, Math.ceil(len(A, B) / 0.0045)); for (let q = 0; q < m; q++) { const t = q / m, s = l[j]![0] + (l[j + 1]![0] - l[j]![0]) * t, y = l[j]![1] + (l[j + 1]![1] - l[j]![1]) * t, o: V3 = [0, 0, 0], n: V3 = [0, 0, 0], i: V3 = [0, 0, 0]; outer.pos(s, y, o); normalAt(outer, s, y, n); inner.pos(s, y, i); f(o, n, i, was ? len(was, o) : 0, (j + t) / (l.length - 1)); was = o; } } };
  /** 細い枝は、先へ行くほど細る */
  const twigs = new Set(broken.paths.slice(2 * BOWL.shards + 1).map((p) => p.line));
  for (const l of seen) { let first = true; const thin = twigs.has(l); walk(l, (o, n, i, d, u) => { if (first) { way += LIFT; first = false; } way += d; pen.push({ at: way, p: o, n, down: true }); const w = thin ? 0.78 - 0.5 * u : 1; dots.push({ p: o, at: way, w }, { p: i, at: way, w }); }); pen.push({ ...pen[pen.length - 1]!, at: way + 0.001, down: false }); }
  for (const p of pen) p.at /= way; for (const d of dots) d.at /= way;
  for (const l of hid) { let own = 0; const mine: Dot[] = [], w = twigs.has(l) ? 0.6 : 1; walk(l, (o, _n, i, d) => { own += d; mine.push({ p: o, at: own, w }, { p: i, at: own, w }); }); for (const d of mine) dots.push({ ...d, at: 0.2 + (0.7 * d.at) / own }); }
  const first = pen[0]!.p, order = new Uint8Array(N * N * 2), { px, py, pz } = atlas; let far = 0; for (const d of dots) far = Math.max(far, len(d.p, first));
  // 近くの線だけを調べれば済むよう、升目に分けておく
  const S = 0.09, key = (x: number, y: number, z: number) => `${Math.floor(x / S)},${Math.floor(y / S)},${Math.floor(z / S)}`, grid = new Map<string, Dot[]>(); for (const d of dots) { const k = key(...d.p), l = grid.get(k); if (l) l.push(d); else grid.set(k, [d]); }
  for (let i = 0; i < N * N; i++) {
    mask[i * 4 + 1] = 0; order[i * 2] = order[i * 2 + 1] = 255; if (atlas.patch[i] === 255 || ses.near[i]! > 0.08) continue;
    let best = 1e9, at = 1, wide = 1; const x = px[i]!, y = py[i]!, z = pz[i]!; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) for (const d of grid.get(key(x + a * S, y + b * S, z + c * S)) ?? []) { const q = (d.p[0] - x) ** 2 + (d.p[1] - y) ** 2 + (d.p[2] - z) ** 2; if (q < best) { best = q; at = d.at; wide = d.w; } }
    if (best > 1) continue;
    // 筆の線。太りと細りがある。太さの四倍までの遠さを入れておき、縁は描く時に決める。間近に寄っても、画素の段が出ない
    const w = Math.max(0.0075, 0.021 * wide * (0.72 + 0.62 * fbm(x * 4 + 3, y * 4, z * 4, 3))); mask[i * 4 + 1] = 255 * (1 - Math.min(1, Math.sqrt(best) / (w * 4))); if (!mask[i * 4 + 1]) continue;
    order[i * 2] = 250 * clamp01(at); order[i * 2 + 1] = 250 * clamp01(Math.hypot(x - first[0], y - first[1], z - first[2]) / far);
  }
  const home = broken.pieces[BOWL.shards >> 1]!.home;
  return { raw: { broken, mask, map }, tumble: T, tilt: FALL.tilt, spin: FALL.spin, order, pen, face: -Math.atan2(home[0], home[2]), first };
}
