// この遊びの、ただ1つの規則。
//
// 「写真の中で、足もとに触れて見えるものと、同じ距離にあることになる」
//
// 動かし方は、カメラを中心にした拡大と縮小だけ。だから切った瞬間の絵は、1点も変わらない。
// 変わったことに気づくのは、そのあと何かが動いたときになる。
// 物理にも画面にも触れない。調べるのに要るのは「この向きに何が見えるか」だけ。

import { TUNE } from './data';
import { project, rayAt, type Lens } from './lens';
import type { Vec } from './math';

/** 視線の先にあるもの。id が null なら動かない場所、HAND なら撮る人の手のひら */
export interface Sight { id: string | null; t: number }
export const HAND = '@hand';
export const SKY = '@sky';

export interface Subject { id: string; points: Vec[] }
export interface Scene {
  subjects: Subject[];
  /** 何も無ければ null（空） */
  look(dir: Vec): Sight | null;
  /** 指でつまむ形をしているときの、指のあいだまでの距離と、写真の中の位置 */
  pinch: { u: number; v: number; t: number } | null;
  /** いま指でつまんでいるもの。もう一度つまみ直さない */
  pinched: string[];
}

/** 何に触れて見えたか */
export interface Touch { id: string; /** 触れた相手。null は動かない場所 */ on: string | null; /** 距離が何倍になるか */ ratio: number; /** 写真の中の、足もとの高さ */ v: number }
export interface Change { id: string; k: number; on: string | null }

interface Foot { v: number; ratio: number; on: string | null }

/** 1列ずつ下から見上げて、足もとと、そのすぐ下に見えるものを調べる */
const readFeet = (lens: Lens, scene: Scene, s: Subject): { feet: Foot[]; seen: number; box: [number, number, number, number] } | null => {
  let [u0, u1, v0, v1] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const p of s.points) {
    const q = project(lens, p);
    if (!q) return null;
    u0 = Math.min(u0, q.u); u1 = Math.max(u1, q.u); v0 = Math.min(v0, q.v); v1 = Math.max(v1, q.v);
  }
  if (u1 < -1 || u0 > 1 || v1 < -1 || v0 > 1) return null;
  const floor = Math.min(...s.points.map((p) => p.y)) - lens.eye.y;
  const { columns, rows } = TUNE.scan;
  const step = (v1 - v0) / rows;
  const feet: Foot[] = [];
  let seen = 0;
  for (let c = 0; c < columns; c++) {
    const u = u0 + (u1 - u0) * (0.1 + (0.8 * c) / (columns - 1));
    if (u < -1 || u > 1) continue;
    const at = (v: number) => scene.look(rayAt(lens, u, v));
    let v = Math.max(v0 - step, -1);
    // 足もとが写真の下に切れていたら、何に触れているかは写っていない
    if (at(v)?.id === s.id) { seen++; continue; }
    while (v < Math.min(v1, 1) && at(v)?.id !== s.id) v += step;
    if (v >= Math.min(v1, 1)) continue;
    seen++;
    let low = v - step, high = v;
    for (let i = 0; i < 6; i++) {
      const mid = (low + high) / 2;
      if (at(mid)?.id === s.id) high = mid; else low = mid;
    }
    const foot = at(high);
    if (!foot) continue;
    const under = TUNE.gaps.map((g) => {
      const dir = rayAt(lens, u, low - (v1 - v0) * g), b = scene.look(dir);
      // 足もとと地続きの地面は、下へ行くほど手前に見える。それは「手前のもの」に数えない
      const level = dir.y * floor > 0 ? floor / dir.y : foot.t;
      const same = b && (Math.abs(b.t / level - 1) < TUNE.same || Math.abs(b.t / foot.t - 1) < TUNE.same);
      return b && { id: b.id, ratio: same ? 1 : b.t / foot.t };
    });
    // 手前のものには、ぴったりでなくても、ほぼ乗って見えればよい
    const near = under.find((b) => b && b.ratio < 1 && b.id !== s.id);
    const below = near ?? under[0];
    feet.push(below ? { v: high, ratio: below.ratio, on: below.id } : { v: high, ratio: Infinity, on: SKY });
  }
  return { feet, seen, box: [u0, u1, v0, v1] };
};

/** 足もとに触れて見えるものを1つに決める。手前のものを先に取る */
const decide = (feet: Foot[], height: number): Foot | null => {
  const lowest = Math.min(...feet.map((f) => f.v));
  const soles = feet.filter((f) => f.v < lowest + height * TUNE.sole).sort((a, b) => a.ratio - b.ratio);
  if (!soles.length) return null;
  const near = soles.filter((f) => f.ratio < 1 - TUNE.same);
  // 手のひらや塀など、手前のものに4分の1でも触れて見えれば、そこに乗っている
  if (near.length >= Math.max(1, soles.length * TUNE.share)) return near[near.length >> 1]!;
  return soles[soles.length >> 1]!;
};

/** 写っているものが、それぞれ何に触れて見えるか */
export const readPhoto = (lens: Lens, scene: Scene): Touch[] => {
  const touches: Touch[] = [];
  const p = scene.pinch;
  const between = p && scene.look(rayAt(lens, p.u, p.v));
  for (const s of scene.subjects) {
    const read = readFeet(lens, scene, s);
    if (!read || read.seen < TUNE.scan.columns * TUNE.visible) continue;
    const [u0, u1, v0, v1] = read.box;
    // 指のあいだに収まって見えるものは、つまんだことになる
    if (p && between?.id === s.id && !scene.pinched.includes(s.id) && (u1 - u0) / 2 < TUNE.pinchWide && (v1 - v0) / 2 < TUNE.pinchTall) {
      touches.push({ id: s.id, on: HAND, ratio: p.t / between.t, v: Infinity });
      continue;
    }
    const foot = read.feet.length ? decide(read.feet, v1 - v0) : null;
    if (foot) touches.push({ id: s.id, on: foot.on, ratio: foot.ratio, v: foot.v });
  }
  return touches;
};

/**
 * 触れて見える相手も一緒に動くなら、その分もかける。
 * 手のひらの友達の頭に犬が乗って見えれば、犬も手のひらの大きさになる。
 */
export const resolve = (touches: Touch[]): Change[] => {
  const by = new Map(touches.map((t) => [t.id, t]));
  const known = new Map<string, number>();
  const find = (id: string, path: string[]): number => {
    const t = by.get(id);
    if (!t || path.includes(id)) return 1;
    const done = known.get(id);
    if (done !== undefined) return done;
    const base = t.on && by.has(t.on) ? find(t.on, [...path, id]) : 1;
    const own = Math.abs(t.ratio - 1) < TUNE.same ? 1 : t.ratio;
    known.set(id, base * own);
    return base * own;
  };
  return touches.map((t) => ({ id: t.id, k: find(t.id, []), on: t.on })).filter((c) => c.k !== 1);
};
