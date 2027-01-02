/** マグロの生い立ちと、中身と、手がかり。中身は切るまで見えない。手がかりには、それぞれ騙される条件がある。断りのない数字は、すべて遊びのための数字（docs/数字の出どころ.md） */
import { clamp } from './vec';
import { dice } from './rng';
import { dayOf } from './days';

export interface Truth { /** 脂の乗り 0〜1 */ fat: number; /** 赤身の色の良さ 0〜1 */ hue: number; /** 身焼け 0〜1。熱を持ち、芯から白く濁った身 */ burn: number }
export const KEYS = ['fat', 'hue', 'burn'] as const;
export type Key = (typeof KEYS)[number];
export type Look = 'tail' | 'belly' | 'dig';
export const LOOKS: readonly Look[] = ['tail', 'belly', 'dig'];
/** 獲り方。一本釣り、延縄、旋網、定置 */
export type Gear = 'pole' | 'line' | 'purse' | 'trap';
export const GEARS: readonly Gear[] = ['pole', 'line', 'purse', 'trap'];
/** 札と、見ただけで分かること */
export interface Tag { gear: Gear; /** 揚がってからの日数 */ days: 1 | 2 | 3; /** 尾まで氷がよく効いている */ iced: boolean; /** 頭に、脳を締めた穴がある */ spiked: boolean; kg: number; /** 太り具合 */ plump: number; /** 獲れた海 */ sea: number }
export interface Fish extends Tag { id: number; truth: Truth; /** 焼けがまだらで、一か所削いでも当たらないことがある */ patchy: boolean; seen: Partial<Record<Look, Partial<Truth>>> }
/** 手がかりに騙される条件 */
export type Trick = 'ice' | 'soft' | 'patch';
export const TRICKS: readonly Trick[] = ['ice', 'soft', 'patch'];
/** その手がかりが、どの条件で、中身のどこを見誤らせるか */
export const TRICK_OF: Record<Look, { trick: Trick; key: Key }> = { tail: { trick: 'ice', key: 'hue' }, belly: { trick: 'soft', key: 'fat' }, dig: { trick: 'patch', key: 'burn' } };
export const suspect = (t: Tag, k: Trick) => (k === 'ice' ? t.iced : k === 'soft' ? t.days === 3 : t.gear === 'purse');

export const YIELD = 0.52;
/** 枝肉になったときの、一本の部位の割合。背は赤身が主、腹は脂が主 */
export const PART = { back: 0.56, belly: 0.44 } as const;
export type Part = keyof typeof PART;

/** 焼けている見込み。旋網と暑い日と大きな体で上がり、脳を締めてあれば下がる（向きは調べた事、大きさは遊びの数字） */
export const risk = (t: Tag, heat: number) => clamp({ pole: 0.12, line: 0.2, purse: 0.44, trap: 0.24 }[t.gear] + heat * 0.24 + (t.kg > 170 ? 0.06 : 0) - (t.spiked ? 0.12 : 0), 0.03, 0.8);
/** 札から、ありそうな中身を一つ引く。魚を作るのも、人が当てをつけるのも、この同じ規則を使う */
export function draw(t: Tag, heat: number, r: () => number, /** 冬の脂 */ rich = 0): { truth: Truth; patchy: boolean } {
  const bell = () => (r() + r() + r()) / 3, fat = clamp((t.plump - 0.5) * 0.62 + 0.04 + bell() * 0.96 + rich), burn = r() < risk(t, heat) ? 0.35 + r() * 0.6 : r() * 0.08, hue = clamp(0.3 + bell() * 0.75 - burn * 0.3);
  return { truth: { fat, hue, burn }, patchy: t.gear === 'purse' && burn > 0.3 && r() < 0.5 };
}
export function landing(seed: number, day: number): Fish[] {
  const d = dayOf(day), r = dice(seed * 7919 + day * 613 + 13);
  return Array.from({ length: d.fish }, (_, id) => {
    const gear = r() < d.purse ? 'purse' : (['pole', 'line', 'line', 'trap'] as const)[Math.floor(r() * 4)]!, old = r();
    const tag: Tag = { gear, days: old < 0.4 ? 1 : old < 0.68 ? 2 : 3, iced: r() < 0.38, spiked: gear !== 'purse' && r() < 0.5, kg: Math.round(d.hatsu ? 250 + r() * 50 : d.giant ? 225 + r() * 40 : 95 + r() * 115), plump: clamp(0.15 + (r() + r()) * 0.4 + (d.giant ? 0.25 : 0) + (d.hatsu ? 0.15 : 0)), sea: Math.floor(r() * 4) };
    return { id, ...tag, ...draw(tag, d.heat, r, d.rich), seen: {} };
  });
}
/** 手がかりの、いつもの狂い */
export const BLUR: Record<Look, Partial<Record<Key, number>>> = { tail: { fat: 0.18, hue: 0.12 }, belly: { fat: 0.09 }, dig: { burn: 0.09 } };
/** 騙される条件の下で、その中身が平均どう見えるか */
export function shows(at: Look, key: Key, t: Truth, tag: Tag, patchy: boolean): number {
  if (at === 'tail' && key === 'hue' && tag.iced) return clamp(t.hue + t.burn * 0.3 + 0.24);
  if (at === 'belly' && tag.days === 3) return clamp(t.fat + 0.26);
  return at === 'dig' && patchy ? t.burn * 0.2 : t[key];
}
/** 一か所を調べる。尾は脂と色、腹は脂、背骨の脇を削ぐと身焼けが分かる */
export function look(f: Fish, at: Look, seed: number, day: number): Partial<Truth> {
  const r = dice(seed * 131 + day * 977 + f.id * 17 + LOOKS.indexOf(at) * 5 + 3), s: Partial<Truth> = {};
  for (const k of KEYS) { const b = BLUR[at][k]; if (b !== undefined) s[k] = clamp(shows(at, k, f.truth, f, f.patchy) + (r() + r() - 1) * b); } return s;
}
/** 一丁（四つ割りの一つ）の重さ */
export const loin = (kg: number, p: Part, skill = 1) => (kg * YIELD * PART[p] * skill) / 2;
/** 氷・運び・場所代 */
export const COST = 38000;
/** 買わずに帰る朝にかかる場所代 */
export const IDLE = 12000;
/** 包丁の狂いを歩留まりに。どんなに荒くても一割五分まで */
export const skillOf = (off: number) => 1 - 0.15 * clamp(off);
