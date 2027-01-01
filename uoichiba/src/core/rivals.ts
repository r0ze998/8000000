/** 競り相手。本当の中身は誰も知らない。自分の見立て（得意な所だけ鋭い）と、今日どれだけ要るかで、どこまで上げるかを決める。だから、降りた訳は「魚が悪い」か「今日は要らない」のどちらかになる */
import { clamp } from './vec';
import { dice } from './rng';
import { dayOf } from './days';
import type { Fish, Key, Truth } from './fish';
import { worth } from './shops';

export type Rival = 'old' | 'sushi' | 'rookie';
export const RIVALS: readonly Rival[] = ['old', 'sushi', 'rookie'];
/** 今日どれだけ要るか。0 要らない、1 並、2 どうしても */
export type Need = 0 | 1 | 2;
export const NEEDS: readonly Need[] = [0, 1, 2];
export const PUSH = [0.72, 0.95, 1.16] as const;
/** 見立ての狂い。数が無い所は見ておらず、世間並みと決めてかかる */
export const EYE: Record<Rival, Partial<Record<Key, number>>> = { old: { fat: 0.5, hue: 0.45, burn: 0.44 }, sushi: { fat: 0.42, hue: 0.5 }, rookie: { fat: 0.55, hue: 0.5 } };
/** その人が一番よく見ている所 */
export const KEEN_ON: Record<Rival, Key> = { old: 'burn', sushi: 'fat', rookie: 'fat' };
/** 見ていない所に置く、世間並み */
export const COMMON: Truth = { fat: 0.5, hue: 0.6, burn: 0.18 };
export interface Mind { need: Need; est: Truth[]; /** 立ち話で口にする「要り具合」 */ says: Need; /** 魚ごとに、うなずいたか首をかしげたか */ nods: boolean[] }
/** 口ぶりの癖。老舗は控えめに、鮨屋は大きく言う。新米は正直。[本当][口にした] の見込み */
export const TALK: Record<Rival, readonly (readonly number[])[]> = { old: [[0.9, 0.1, 0], [0.5, 0.45, 0.05], [0.05, 0.75, 0.2]], sushi: [[0.15, 0.8, 0.05], [0, 0.25, 0.75], [0, 0.05, 0.95]], rookie: [[0.9, 0.1, 0], [0.05, 0.9, 0.05], [0, 0.1, 0.9]] };
/** うなずくか、首をかしげるかの境 */
export const nods = (r: Rival, e: Truth) => (r === 'old' ? e.burn < 0.25 : e.fat > 0.5);

export function minds(fish: readonly Fish[], seed: number, day: number): Record<Rival, Mind> {
  const out = {} as Record<Rival, Mind>, storm = dayOf(day).storm;
  for (const r of RIVALS) {
    const d = dice(seed * 977 + day * 331 + RIVALS.indexOf(r) * 71 + 5), x = d(), need: Need = storm ? (x < 0.3 ? 1 : 2) : x < 0.34 ? 0 : x < 0.72 ? 1 : 2, e = EYE[r];
    const est = fish.map((f, i) => { const see = (k: Key) => (e[k] === undefined ? COMMON[k] : clamp(f.truth[k] + (d() + d() - 1) * e[k])), own: Truth = { fat: see('fat'), hue: see('hue'), burn: see('burn') }, boss = out.old?.est[i]; return r === 'rookie' && boss ? { fat: (own.fat + boss.fat) / 2, hue: (own.hue + boss.hue) / 2, burn: boss.burn * 0.5 + COMMON.burn * 0.5 } : own; });
    const y = d(), row = TALK[r][need]!, says = (y < row[0]! ? 0 : y < row[0]! + row[1]! ? 1 : 2) as Need; out[r] = { need, est, says, nods: est.map((e2) => nods(r, e2)) };
  }
  return out;
}
/** こちらが長く見た魚は、相手も気にする。一か所ごとに、これだけ強気になる */
export const ENVY: Record<Rival, number> = { old: 0.015, sushi: 0.02, rookie: 0.05 };
export const GRIT = 0.08;
/** 丸のまま一キロ、どこまで上げるか。bought はもう一本買った人。trap は、影を踏まれていると気づいた老舗が、わざと粘る分 */
export function capOf(r: Rival, m: Mind, f: Fish, seed: number, day: number, o: { looks: number; bought: boolean; trap: boolean }): number {
  const d = dice(seed * 53 + day * 211 + f.id * 11 + RIVALS.indexOf(r)), push = o.bought ? PUSH[0] * 0.8 : PUSH[m.need];
  return worth(m.est[f.id]!) * push * (1 + (d() + d() - 1) * GRIT * 2) * (1 + (day >= 5 ? ENVY[r] * o.looks : 0)) * (r === 'old' && o.trap ? 1.28 : 1);
}
