/**
 * 金継ぎの話の時間割。目の置き場・光・漆と金の進み・破片の居場所は、すべて時刻だけで決まる。
 * だから、飛ばしても、止め絵にしても、いつも同じ絵になる。舞台（TaleSet）はここを読んで動き、語り（Tale）が時計を進める
 */
import type { TaleId } from '../store';
import { about, poseAt, qmul, turnBy, type Q4 } from '../../craft/tumble';
import type { V3 } from '../../craft/surface';
import type { Pen, TaleKit } from '../../craft/tale';

/** 進んでいる話。t は秒 */
export const film = { t: 0, /** 舞台が立ち、最初の一枚が描けた */ ready: false, /** 止め絵。揺れるものも止める */ still: false };

export const cut = (a: number, b: number, t: number) => Math.min(1, Math.max(0, (t - a) / (b - a))), ease = (t: number) => t * t * (3 - 2 * t), glide = (a: number, b: number, t: number) => ease(cut(a, b, t));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/* ---- 場面 ---- */
/** 一節の始まりと、動きを止める設定で見せる一瞬 */
export interface Verse { at: number; still: number }
export const VERSES: Record<TaleId, readonly Verse[]> = {
  intro: [{ at: 0, still: 6.4 }, { at: 6.8, still: 11.7 }, { at: 11.9, still: 20.6 }, { at: 22.8, still: 26.8 }, { at: 27.6, still: 38 }],
  urushi: [{ at: 0, still: 3.4 }, { at: 9.2, still: 13 }], keshiki: [{ at: 0, still: 11 }], yobi: [{ at: 0, still: 11 }],
};
/** その時刻の節 */
export const verseAt = (id: TaleId, t: number) => { const l = VERSES[id]; let i = l.length - 1; while (i > 0 && t < l[i]!.at) i--; return i; };

/* ---- 落ちて割れるまで ---- */
/** 茶碗の大きさ。器の座標からの倍率 */
export const SIZE = 2;
export const HIT = 2.9;
const DROP = 3.6, SLOW = 0.055;
/** 割れた後に流れる、床の上の時間。割れる瞬間だけ、十八分の一ほどに引き延ばす */
export function fallen(t: number): number { const s = t - HIT; if (s <= 0) return 0; const a = Math.min(s, 1.15) * SLOW, q = Math.min(1, Math.max(0, s - 1.15) / 1.3), b = 1.3 * (SLOW * q + (0.62 - SLOW) * q * q * 0.5), c = Math.max(0, s - 2.45) * 0.62; return a + b + c; }
/** fallen の逆。床の上の時刻が、語りの何秒めに当たるか */
export function seenAt(sec: number): number { let a = HIT, b = HIT + 12; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (fallen(m) < sec) a = m; else b = m; } return a; }

/* ---- 寄せて継ぐ ---- */
/** 胴が据わる時刻と、破片が嵌まる時刻（破片の番号順）。手前の一枚が最後に入る */
export const SEAT = 8.9, SNAP = [10.05, 10.55, 11.5, 11.0, 9.55] as const;
export const DRAW = [12, 15.3] as const, DUST = [17, 21.6] as const;
/** 金を磨く間。くすんだ粉が、ここで光り始める */
export const SHINE = [23.2, 26.8] as const;
/** 粉筒を指で弾く時刻 */
export const TAPS = [16.9, 17.75, 18.6, 19.45, 20.3] as const;
/** 迎える欠片が嵌まる時刻（呼継ぎ） */
export const GUEST_IN = 4.1;

const bez = (a: V3, b: V3, c: V3, d: V3, t: number): V3 => { const s = 1 - t, w = [s * s * s, 3 * s * s * t, 3 * s * t * t, t * t * t]; return [0, 1, 2].map((i) => a[i]! * w[0]! + b[i]! * w[1]! + c[i]! * w[2]! + d[i]! * w[3]!) as V3; };
function slerp(a: Q4, b: Q4, t: number): Q4 { let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3], s = 1; if (d < 0) { d = -d; s = -1; } const w = Math.acos(Math.min(1, d)), n = Math.sin(w), p = n < 1e-4 ? 1 - t : Math.sin((1 - t) * w) / n, q = (n < 1e-4 ? t : Math.sin(t * w) / n) * s; return [a[0] * p + b[0] * q, a[1] * p + b[1] * q, a[2] * p + b[2] * q, a[3] * p + b[3] * q]; }
export interface Pose { p: V3; q: Q4 }
const tmp = [0, 0, 0, 0, 0, 0, 1];
/** 器の向き。話ごとに、見せたい破片を手前へ回す */
export const faceOf = (id: TaleId, k: TaleKit) => { if (id !== 'yobi') return k.face + 0.12; const h = k.raw.broken.pieces[1]!.home; return -Math.atan2(h[0], h[2]) + 0.1; };
/** 部品 k（0 は胴、1 からは破片）の置き方。p は形の原点の位置 */
export function poseOf(id: TaleId, kit: TaleKit, k: number, t: number): Pose {
  const T = kit.tumble, com = T.com[k]!, S = SIZE, yaw = about([0, 1, 0], faceOf(id, kit)), seat = (c: V3, q: Q4): Pose => { const o = turnBy(q, com); return { p: [c[0] - o[0] * S, c[1] - o[1] * S, c[2] - o[2] * S], q }; }, hc = turnBy(yaw, com), home: V3 = [hc[0] * S, hc[1] * S, hc[2] * S];
  if (id === 'yobi' && k === 2) {
    const u = cut(0.4, GUEST_IN, t), side = Math.hypot(hc[0], hc[2]), out: V3 = [hc[0] / side, 0, hc[2] / side], e = ease(u), c = bez([home[0] + out[0] * 1.2 + 2.3, home[1] + 1.7, home[2] + out[2] * 1.5], [home[0] + out[0] * 1.6 + 0.9, home[1] + 1.1, home[2] + out[2] * 1.7], [home[0] + out[0] * 0.75, home[1] + 0.12, home[2] + out[2] * 0.75], home, e);
    return seat(c, slerp(qmul(about([0.4, 1, 0.3], 1.5 * (1 - 0.3 * u)), yaw), yaw, ease(cut(0, 0.86, u))));
  }
  if (id !== 'intro') return seat(home, yaw);
  if (t < HIT) { const w = Math.hypot(...kit.spin), q = qmul(about(kit.spin, w * SLOW * (t - HIT)), kit.tilt), y = DROP * (1 - Math.max(0, t / HIT) ** 3); return { p: [T.from[0] * S, T.from[1] * S + y, T.from[2] * S], q }; }
  poseAt(T, k, fallen(t), tmp); const at: V3 = [tmp[0]! * S, tmp[1]! * S + 0.02, tmp[2]! * S], q: Q4 = [tmp[3]!, tmp[4]!, tmp[5]!, tmp[6]!];
  if (!k) { const u = cut(7.2, SEAT, t); if (!u) return seat(at, q); const e = ease(u); return seat(bez(at, [at[0], at[1] + 0.5, at[2]], [home[0], home[1] + 0.5, home[2]], home, e), slerp(q, yaw, e)); }
  const on = SNAP[k - 1]!, u = cut(on - 2.9 - 0.12 * k, on, t); if (!u) return seat(at, q);
  // 床を離れて浮かび、器のまわりを少し回り込み、外から真っすぐ嵌まる
  const side = Math.hypot(hc[0], hc[2]), out: V3 = [hc[0] / side, 0, hc[2] / side], e = ease(u) * 0.8 + u * 0.2, c = bez(at, [at[0] * 0.95, at[1] + 2.3, at[2] * 0.95], [home[0] + out[0] * 1.15, home[1] + 0.3, home[2] + out[2] * 1.15], home, e);
  return seat(c, slerp(q, yaw, ease(cut(0.05, 0.84, u))));
}

/* ---- 筆と粉筒 ---- */
/** 引き終わりへの近づき方。入りと払いを緩める */
const inked = (id: TaleId, t: number) => (id === 'intro' ? mix(cut(...DRAW, t), glide(...DRAW, t), 0.35) : 1);
/** 穂先の位置と、器の面の向き（器の座標）。on は器に付いているか */
export function penAt(pen: readonly Pen[], at: number): { p: V3; n: V3; on: boolean } {
  let a = 0, b = pen.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (pen[m]!.at <= at) a = m; else b = m; } const P = pen[a]!, Q = pen[b]!, f = Math.min(1, Math.max(0, (at - P.at) / Math.max(1e-6, Q.at - P.at))), hop = P.down ? 0 : Math.sin(Math.PI * f) * 0.16;
  return { p: [0, 1, 2].map((i) => mix(P.p[i]!, Q.p[i]!, f) + P.n[i]! * hop) as V3, n: [0, 1, 2].map((i) => mix(P.n[i]!, Q.n[i]!, f)) as V3, on: P.down };
}
export interface Hand { p: V3; /** 画面への出入り（0〜1） */ in: number; at: number }
export const brushAt = (id: TaleId, t: number): Hand | null => (id !== 'intro' || t < DRAW[0] - 1 || t > DRAW[1] + 0.9 ? null : { p: [0, 0, 0], in: glide(DRAW[0] - 1, DRAW[0], t) * (1 - glide(DRAW[1] + 0.05, DRAW[1] + 0.9, t)), at: inked(id, t) });
/** 粉筒の口の位置（舞台の座標）。弾くたびに、わずかに沈む */
export function tubeAt(t: number): Hand | null {
  const a = TAPS[0] - 1.2, b = TAPS[TAPS.length - 1]! + 0.7; if (t < a || t > b + 1.1) return null; let dip = 0; for (const x of TAPS) { const s = t - x; if (s > -0.09 && s < 0.4) dip += s < 0 ? 0.05 * ((s + 0.09) / 0.09) : 0.05 * Math.exp(-s * 13) * Math.cos(s * 38); }
  const s = cut(TAPS[0] - 0.3, b, t), go = 1 - glide(a, TAPS[0] - 0.15, t) + glide(b, b + 1.1, t); return { p: [-0.5 + 0.95 * ease(s) + go * 2.4, 2.1 - dip + go * 1.7 + 0.03 * Math.sin(t * 1.7), 1.02 + 0.06 * Math.sin(t * 1.1)], in: 1 - go, at: s };
}

/* ---- 目と光 ---- */
/** 時刻 / 目 / 見る先 / 画角 */
type Key = readonly [t: number, eye: V3, at: V3, fov: number];
const EYES: Record<TaleId, readonly Key[]> = {
  intro: [
    [0, [1.5, 2.5, 8.8], [0, 4.05, 0], 31], [1.4, [1.2, 2.1, 8.4], [0, 3.5, 0], 31], [HIT, [0.75, 1.25, 7.7], [0, 1.25, 0], 31], [4.3, [0.2, 1.05, 7.3], [0, 0.95, 0], 31], [6.6, [-0.9, 2.5, 9], [0, 0.55, 0.2], 32],
    [9, [-2, 1.9, 8], [0, 0.95, 0], 31], [11.3, [-1.2, 1.55, 6], [0, 0.88, 0], 30], [12.3, [-0.2, 1.7, 4.1], [0, 0.92, 0.7], 30], [15.3, [1.1, 1.35, 4], [0.05, 0.8, 0.7], 30],
    [16.8, [1.1, 2.1, 6.7], [0, 1.62, 0.4], 30], [19.8, [-0.4, 1.7, 5.6], [0, 1.36, 0.5], 30], [22.6, [-1.35, 1.25, 3.3], [-0.2, 0.9, 0.8], 30],
    [26.8, [0.85, 1.2, 2.9], [0.2, 0.85, 0.9], 30], [33.6, [1.1, 1.8, 6.9], [0, 1.36, 0], 31], [40, [0.3, 1.7, 7.4], [0, 1.42, 0], 31],
  ],
  urushi: [[0, [2.7, 2.5, 7.2], [0.6, 1.5, 0], 31], [4, [1.9, 1.9, 5.9], [0.9, 1.35, 0], 31], [9, [0.5, 2.7, 9.6], [0.2, 2, 0], 33]],
  keshiki: [[0, [-0.75, 1.75, 2.7], [-0.3, 1.2, 0.85], 30], [4.6, [0.75, 1.15, 2.75], [0.2, 0.75, 0.9], 30], [10, [1.2, 1.95, 7.7], [0, 1.4, 0], 31], [16, [0.4, 1.85, 8.4], [0, 1.48, 0], 31]],
  yobi: [[0, [1.5, 2.1, 7.4], [0.3, 1.3, 0.2], 31], [4.1, [0.5, 1.5, 5.2], [0, 1.02, 0.5], 30], [6.6, [-0.7, 1.35, 4], [0, 0.95, 0.7], 30], [12, [0.6, 1.9, 7.8], [0, 1.4, 0], 31]],
};
/** 点を滑らかに結ぶ。両端では止まり、行き過ぎない（単調な三次） */
export function along(l: readonly Key[], t: number, f: (k: Key) => number): number {
  if (t <= l[0]![0]) return f(l[0]!); const n = l.length - 1; if (t >= l[n]![0]) return f(l[n]!); let i = 0; while (t > l[i + 1]![0]) i++;
  const d = (k: number) => (f(l[k + 1]!) - f(l[k]!)) / (l[k + 1]![0] - l[k]![0]), m = (k: number) => { if (k <= 0 || k >= n) return 0; const a = d(k - 1), b = d(k); return a * b <= 0 ? 0 : (2 * a * b) / (a + b); };
  const h = l[i + 1]![0] - l[i]![0], u = (t - l[i]![0]) / h, u2 = u * u, u3 = u2 * u; return f(l[i]!) * (2 * u3 - 3 * u2 + 1) + m(i) * h * (u3 - 2 * u2 + u) + f(l[i + 1]!) * (3 * u2 - 2 * u3) + m(i + 1) * h * (u3 - u2);
}
export interface Shot { eye: V3; at: V3; fov: number; /** 漆・金の進み（0〜1を少し越える） */ ink: number; gold: number; /** 割れ目の見え方 */ crack: number; /** 割れ目に入れたもの（1 麦漆・2 埋めて研いだ錆漆） */ fill: number; /** 金の光り（0 蒔いたまま〜1 磨き終えた） */ shine: number; /** 金の線を渡る照り。渡り終えるごとに 1 増える */ flow: number; /** 夜（0）から朝（1）へ */ dawn: number; rain: number; /** 手もとの灯り */ lamp: number; /** 蓋の戸の閉まり（漆風呂） */ lid: number }
export function shotOf(id: TaleId, t: number): Shot {
  const l = EYES[id], g = (f: (k: Key) => number) => along(l, t, f), end = l[l.length - 1]![0], late = Math.max(0, t - end), sway = 0.55 * Math.sin(late * 0.09) * Math.min(1, late / 6), jolt = id === 'intro' && t > HIT ? 0.05 * Math.exp(-(t - HIT) * 4.5) * Math.sin((t - HIT) * 41) : 0;
  const eye: V3 = [g((k) => k[1][0]) + sway, g((k) => k[1][1]) + jolt, g((k) => k[1][2])], at: V3 = [g((k) => k[2][0]), g((k) => k[2][1]) + jolt * 0.7, g((k) => k[2][2])], fov = g((k) => k[3]);
  const base = { eye, at, fov, crack: 1, fill: 2, shine: 1, rain: 0, lid: 0, lamp: 1 };
  if (id === 'intro') return { ...base, crack: t < HIT ? 0 : 1, ink: t < DRAW[0] ? 0 : inked(id, t), gold: 1.12 * cut(DUST[0], DUST[1], t) ** 0.85, fill: t < DRAW[0] - 0.4 ? glide(7.1, 9.2, t) : 2, shine: glide(...SHINE, t), flow: Math.max(0, t - SHINE[0]) / 3.6, dawn: glide(27, 33.6, t), lamp: 0.62 + 0.38 * glide(7, 11, t) };
  if (id === 'urushi') return { ...base, fill: 1, ink: 0, gold: 0, flow: 0, dawn: 0, rain: 1, lamp: 0.5, lid: glide(5.4, 7.6, t) };
  if (id === 'keshiki') return { ...base, ink: 1, gold: 1.12, flow: (t + 0.4) / 4.2, dawn: 0.35 + 0.65 * glide(2, 9, t) };
  return { ...base, ink: 1, gold: 1.12 * cut(GUEST_IN + 0.5, GUEST_IN + 3.4, t), shine: glide(GUEST_IN + 3, GUEST_IN + 5, t), flow: Math.max(0, t - 7.6) / 4.2, dawn: 0.2 * glide(6, 12, t) };
}
