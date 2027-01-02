/** 料亭。三日前に、細かい注文を一つだけくれる。いつ買い、いつまで寝かせるかを、逆算して間に合わせる */
import { AUTUMN, SUMMER } from './days';
import type { Part, Truth } from './fish';
import { dice } from './rng';

export interface Feast { ask: number; /** この日に届ける */ due: number; part: Part | 'guji'; /** 何晩寝かせた物か */ age: 1 | 2; key: 'fat' | 'hue' | 'good'; min: number; taken: boolean; done: boolean }
/** 一番高い店の値に、これだけ上乗せしてくれる */
export const GIFT = 1.5;
/** 割烹の口利きで来た話。果たせば割烹との付き合いも温まり、果たせなければ顔をつぶす */
export const PROUD = 0.6, SHAME = 0.6;
const DAYS: readonly [ask: number, due: number, age: 1 | 2][] = [[SUMMER + 2, SUMMER + 5, 1], [SUMMER + 6, SUMMER + 9, 2], [SUMMER + 11, SUMMER + 14, 1], [AUTUMN + 1, AUTUMN + 4, 1], [AUTUMN + 8, AUTUMN + 11, 2]];
/** その朝に届く注文。無い朝が多い */
export function feastOf(seed: number, day: number): Feast | null {
  const k = DAYS.find((x) => x[0] === day); if (!k) return null; const r = dice(seed * 929 + day * 37 + 1)(), [ask, due, age] = k, base = { ask, due, age, taken: false, done: false };
  return ask === SUMMER + 11 && r < 0.5 ? { ...base, part: 'guji', key: 'good', min: 0.5 } : r < 0.55 ? { ...base, part: 'belly', key: 'fat', min: 0.56 } : { ...base, part: 'back', key: 'hue', min: age === 2 ? 0.4 : 0.48 };
}
/** 届ける日の身が、注文に合うか。t は寝かせた後の中身 */
export const suits = (f: Feast, day: number, x: { part: string; age: number; fine: number; salt?: boolean }, t: Truth) => f.taken && !f.done && f.due === day && x.part === f.part && x.age === f.age && (f.part === 'guji' ? !!x.salt && x.fine >= f.min : t[f.key as 'fat' | 'hue'] >= f.min && t.burn < 0.3);
