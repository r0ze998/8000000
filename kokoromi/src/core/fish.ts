/** マグロの目利き。本当の中身は切るまで見えず、外からは手がかりだけが見える。値はすべて遊びのための数字 */
import { clamp } from './vec';
import { dice } from './rng';

export interface Truth { /** 脂の乗り 0〜1 */ fat: number; /** 赤身の色の良さ 0〜1 */ hue: number; /** 身焼け 0〜1。暴れて熱を持ち、白く濁った身 */ burn: number }
export type Look = 'tail' | 'belly' | 'dig';
export const LOOKS: readonly Look[] = ['tail', 'belly', 'dig'];
export interface Fish { id: number; kg: number; from: number; truth: Truth; /** 見ただけで分かる太り具合 */ plump: number; /** 調べて得た読み。まだなら無い */ seen: Partial<Record<Look, Partial<Truth>>> }
/** 調べられる回数。三本に三か所ずつあるので、全部は見られない */
export const EYES = 4;
export const YIELD = 0.52;
/** 枝肉になったときの、一本の部位の割合。背は赤身が主、腹は脂が主 */
export const PART = { back: 0.56, belly: 0.44 } as const;
export type Part = keyof typeof PART;

export function landing(seed: number): Fish[] {
  const r = dice(seed * 7919 + 13), bell = () => (r() + r() + r()) / 3;
  return [0, 1, 2].map((id) => { const fat = clamp(0.06 + bell() * 0.95 + (r() - 0.5) * 0.35), burn = r() < 0.3 ? 0.35 + r() * 0.6 : r() * 0.08, hue = clamp(0.35 + bell() * 0.7 - burn * 0.3); return { id, kg: Math.round(95 + r() * 125), from: Math.floor(r() * 4), truth: { fat, hue, burn }, plump: clamp(fat * 0.55 + r() * 0.45), seen: {} }; });
}
/** 一か所を調べる。尾は脂と色、腹は脂、背骨の脇を掘ると身焼けが分かる。どれも少しだけ外れる */
export function look(f: Fish, at: Look, seed: number): Partial<Truth> {
  const r = dice(seed * 131 + f.id * 17 + LOOKS.indexOf(at) * 5 + 3), off = (k: number) => (r() + r() - 1) * k, t = f.truth;
  const s: Partial<Truth> = at === 'tail' ? { fat: clamp(t.fat + off(0.3)), hue: clamp(t.hue + off(0.2)) } : at === 'belly' ? { fat: clamp(t.fat + off(0.2)) } : { burn: clamp(t.burn + off(0.2)) }; f.seen[at] = s; return s;
}
/** 調べた分から思う中身。見ていない所は、世間並みで埋める */
export function guess(f: Fish): Truth { const a = f.seen.tail, b = f.seen.belly, fats = [a?.fat, b?.fat, b?.fat].filter((x) => x !== undefined), fat = fats.length ? fats.reduce((p, q) => p + q, 0) / fats.length : 0.28 + f.plump * 0.45; return { fat, hue: a?.hue ?? 0.62, burn: f.seen.dig?.burn ?? 0.22 }; }

/** 得意先。何を喜ぶかが違う */
export type Shop = 'sushi' | 'kappo' | 'shokudo';
export const SHOPS: readonly Shop[] = ['sushi', 'kappo', 'shokudo'];
/** 身一キロの買い値 */
export function offer(s: Shop, p: Part, t: Truth): number {
  const fat = p === 'belly' ? clamp(t.fat * 1.1) : t.fat * 0.35, good = 1 - t.burn;
  const y = s === 'sushi' ? 2600 + 27000 * fat ** 1.5 * good ** 1.6 : s === 'kappo' ? 3000 + 13500 * t.hue ** 1.5 * (1 - fat * 0.75) * good ** 2.2 : 5200 + 2600 * (1 - t.burn * 0.35); return Math.round(y / 100) * 100;
}
export const meat = (f: Fish, p: Part, skill = 1) => f.kg * YIELD * PART[p] * skill;
export const best = (p: Part, t: Truth) => Math.max(...SHOPS.map((s) => offer(s, p, t)));
/** その中身なら、丸のまま一キロいくらまで出して損がないか */
export const worth = (t: Truth) => YIELD * (PART.back * best('back', t) + PART.belly * best('belly', t));
/** 調べた分だけで言える、引き合う値の幅。見ていない所が多いほど広い */
export function range(f: Fish): [number, number] { const g = guess(f), a = f.seen.belly ? 0.1 : f.seen.tail ? 0.15 : 0.25, lo = f.seen.dig ? 0.1 : 0.22, hi = f.seen.dig ? 0.1 : 0.22, t = (k: number): Truth => ({ fat: clamp(g.fat + k * a), hue: clamp(g.hue + k * (f.seen.tail ? 0.1 : 0.2)), burn: clamp(g.burn - k * (k > 0 ? hi : lo)) }); return [worth(t(-1)), worth(t(1))]; }
/** 氷・運び・場所代 */
export const COST = 38000;
/** 買わずに帰る朝にかかる場所代 */
export const IDLE = 12000;
/** 包丁の狂いを歩留まりに。狂い 0 なら減らず、どんなに荒くても一割五分まで */
export const skillOf = (off: number) => 1 - 0.15 * clamp(off);
