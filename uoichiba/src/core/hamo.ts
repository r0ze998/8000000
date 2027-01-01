/** ハモ。活けのまま籠で仕入れ、生簀に置き、骨を切って売る。祭りの前に買いためるか、その日に売り切るか */
import { clamp } from './vec';
import { dayOf } from './days';
import { warm, type Shop, type Trust } from './shops';

/** 一籠の、並の日の仕入れ値と売り値 */
export const BUY = 24000, SELL = 35000;
/** 生簀に入る籠の数と、造り増した後 */
export const TANK = 3, WIDE = 6;
/** 一夜で弱る見込み */
export const FADE = 0.08;
const LIKES: Record<Shop, number> = { kappo: 1, shidashi: 0.95, sushi: 0.82, shokudo: 0.5 }, MORE = [1, 0.8, 0.6, 0.45, 0.3] as const;
export const open = (day: number) => dayOf(day).hamo[0] > 0;
export const cost = (day: number) => Math.round((BUY * dayOf(day).hamo[0]) / 500) * 500;
/** 骨切りの出来 0〜1 で、値が六割から十一割まで変わる */
export const fetch = (s: Shop, day: number, cut: number, n: number, trust: Trust) => Math.round((SELL * dayOf(day).hamo[1] * LIKES[s] * warm(trust[s]) * (MORE[Math.min(n, 4)] ?? 0.3) * (0.6 + 0.5 * clamp(cut))) / 100) * 100;
/** 一寸に二十四。細かく、むらなく入れるほどよい */
export const FINE = 24;
/** 骨切りの出来。at は、身の端から端までを 0〜1 とした包丁の入った所 */
export function grade(at: readonly number[]): { score: number; count: number; even: number } {
  at = at.filter((x) => x > 0.005 && x < 0.995); const p = [0, ...[...at].sort((a, b) => a - b), 1], g = p.slice(1).map((x, i) => x - p[i]!), m = 1 / g.length, even = at.length < 3 ? 0 : 1 - clamp((g.reduce((a, x) => a + Math.abs(x - m), 0) / g.length / m) * 1.15), cover = clamp(at.length / FINE), torn = clamp((at.length - 40) / 20);
  return { score: clamp(cover * (0.35 + 0.65 * even) - torn * 0.4), count: at.length, even };
}
/** 手伝いに任せたときの出来 */
export const HELPED = 0.6;
