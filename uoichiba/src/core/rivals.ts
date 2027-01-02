/** 競り相手。本当の中身は誰も知らない。自分の見立て（得意な所だけ鋭い）と、今日どれだけ要るかで、どこまで上げるかを決める。だから、降りた訳は「魚が悪い」か「今日は要らない」のどちらかになる */
import { clamp } from './vec';
import { dice } from './rng';
import { AUTUMN, dayOf } from './days';
import type { Fish, Key, Truth } from './fish';
import { worth } from './shops';

export type Rival = 'old' | 'sushi' | 'rookie' | 'big';
export const RIVALS: readonly Rival[] = ['old', 'sushi', 'rookie', 'big'];
/** 魚の中身を見ている人。大店の買い付け係は、札しか見ない。だから、あの人の降り方に意味は無い */
export const EYED = ['old', 'sushi', 'rookie'] as const;
/** その朝に、市場へ来ている人 */
export const foes = (day: number): readonly Rival[] => (dayOf(day).big ? RIVALS : EYED);
/** 今日どれだけ要るか。0 要らない、1 並、2 どうしても */
export type Need = 0 | 1 | 2;
export const NEEDS: readonly Need[] = [0, 1, 2];
/** そばで見る顔の狂い。競りの手と違って、都合も好みも混じらない */
export const FACE: Record<Rival, number> = { old: 0.22, sushi: 0.2, rookie: 0.4, big: 0 };
/** 秋は、大店が来てから、皆が顔に出さなくなる */
export const GUARD: Record<Rival, number> = { old: 0.46, sushi: 0.34, rookie: 0.34, big: 0 };
/** 冬は、歳末で気が緩む */
export const LOOSE: Record<Rival, number> = { old: 0.22, sushi: 0.18, rookie: 0.24, big: 0 };
export interface Air { solo: boolean; soft: boolean }
export const faceOf = (r: Rival, a: Air) => (a.soft ? LOOSE : a.solo ? GUARD : FACE)[r];
export const PUSH = [0.79, 1.04, 1.27] as const;
/** 見立ての狂い。数が無い所は見ておらず、世間並みと決めてかかる */
export const EYE: Record<Rival, Partial<Record<Key, number>>> = { old: { fat: 0.5, hue: 0.45, burn: 0.44 }, sushi: { fat: 0.42, hue: 0.5 }, rookie: { fat: 0.55, hue: 0.5 }, big: {} };
/** 独り立ちした新米は、自分で脂を見る。口も覚えて、要る朝ほど隠す */
export const SOLO = { fat: 0.45, hue: 0.5 } as const;
/** その人が一番よく見ている所 */
export const KEEN_ON: Record<Rival, Key> = { old: 'burn', sushi: 'fat', rookie: 'fat', big: 'fat' };
/** 見ていない所に置く、世間並み */
export const COMMON: Truth = { fat: 0.5, hue: 0.6, burn: 0.18 };
export type Nod = 0 | 1 | 2;
export interface Mind { need: Need; est: Truth[]; /** 立ち話で口にする「要り具合」 */ says: Need; /** 魚ごとの様子。0 顔をしかめる、1 首をかしげる、2 うなずく */ nods: Nod[] }
/** 口ぶりの癖。老舗は控えめに、鮨屋は大きく言う。新米は正直。[本当][口にした] の見込み */
export const TALK: Record<Rival, readonly (readonly number[])[]> = { old: [[0.9, 0.1, 0], [0.5, 0.45, 0.05], [0.05, 0.75, 0.2]], sushi: [[0.15, 0.8, 0.05], [0, 0.25, 0.75], [0, 0.05, 0.95]], rookie: [[0.9, 0.1, 0], [0.05, 0.9, 0.05], [0, 0.1, 0.9]], big: [[1, 0, 0], [0, 1, 0], [0, 0, 1]] };
const SLY = [[0.7, 0.3, 0], [0.45, 0.5, 0.05], [0.15, 0.75, 0.1]] as const;
/** その朝の口ぶり。独り立ちした新米だけ、夏とは変わる */
export const talk = (r: Rival, solo: boolean): readonly (readonly number[])[] => (r === 'rookie' && solo ? SLY : TALK[r]);
/** 様子の分かれ目。老舗は身焼け、ほかの二人は脂で決まる */
export const EDGE: Record<Rival, readonly [low: number, high: number]> = { old: [0.5, 0.2], sushi: [0.4, 0.58], rookie: [0.4, 0.58], big: [0, 0] };
export const nods = (r: Rival, e: Truth): Nod => { const [a, b] = EDGE[r]; return r === 'old' ? (e.burn > a ? 0 : e.burn > b ? 1 : 2) : e.fat < a ? 0 : e.fat < b ? 1 : 2; };

/* ---- 大店の買い付け係。札の産地と大きさだけで値を付け、一日の金が尽きれば静かになる ---- */
/** 獲れた海の名の通りのよさ。中身とは関わりが無い */
export const FAME = [1.12, 1, 1.28, 0.86] as const;
/** 札だけで付ける値。丸のまま一キロ */
export const brand = (t: Pick<Fish, 'sea' | 'kg'>) => 4700 * FAME[t.sea]! * (0.84 + 0.36 * clamp((t.kg - 95) / 130));
/** 今朝の金 */
export const fundsOf = (seed: number, day: number) => Math.round((dayOf(day).big * (0.7 + 0.6 * dice(seed * 613 + day * 89 + 3)())) / 100000) * 100000;

export function minds(fish: readonly Fish[], seed: number, day: number): Record<Rival, Mind> {
  const out = {} as Record<Rival, Mind>, { storm, lull, solo } = dayOf(day), air = dayOf(day); { const n = fundsOf(seed, day), need: Need = n < 900000 ? 0 : n < 1500000 ? 1 : 2; out.big = { need, says: need, est: fish.map(() => COMMON), nods: fish.map((f) => { const b = brand(f) / 4700; return b > 1.15 ? 2 : b > 0.92 ? 1 : 0; }) }; }
  for (const r of EYED) {
    const d = dice(seed * 977 + day * 331 + RIVALS.indexOf(r) * 71 + 5), x = d(), need: Need = storm ? (x < 0.3 ? 1 : 2) : lull ? (x < 0.6 ? 0 : x < 0.92 ? 1 : 2) : x < 0.34 ? 0 : x < 0.72 ? 1 : 2, alone = r === 'rookie' && solo, e: Partial<Record<Key, number>> = alone ? SOLO : EYE[r];
    const est = fish.map((f, i) => { const see = (k: Key) => (e[k] === undefined ? COMMON[k] : clamp(f.truth[k] + (d() + d() - 1) * e[k])), own: Truth = { fat: see('fat'), hue: see('hue'), burn: see('burn') }, boss = out.old?.est[i]; return r === 'rookie' && boss && !alone ? { fat: (own.fat + boss.fat) / 2, hue: (own.hue + boss.hue) / 2, burn: boss.burn * 0.5 + COMMON.burn * 0.5 } : own; });
    const y = d(), row = talk(r, solo)[need]!, says = (y < row[0]! ? 0 : y < row[0]! + row[1]! ? 1 : 2) as Need; out[r] = { need, est, says, nods: fish.map((f) => nods(r, { ...f.truth, [KEEN_ON[r]]: clamp(f.truth[KEEN_ON[r]] + (d() + d() - 1) * faceOf(r, air)) })) };
  }
  return out;
}
/** こちらが長く見た魚は、相手も気にする。一か所ごとに、これだけ強気になる */
export const ENVY: Record<Rival, number> = { old: 0.015, sushi: 0.02, rookie: 0.05, big: 0 };
export const GRIT = 0.16, SPITE = 1.1, /** 週ごとに、相手もこちらを手強いと見て強気になる */ WARY = 0.04;
/** 丸のまま一キロ、どこまで上げるか。bought はもう一本買った人。trap は、影を踏まれていると気づいた老舗が、わざと粘る分 */
export function capOf(r: Rival, m: Mind, f: Fish, seed: number, day: number, o: { looks: number; bought: boolean; trap: boolean; /** 大事な魚を取られて、恨んでいる */ sore?: boolean; /** 大店の、残りの金 */ funds?: number }): number {
  const d = dice(seed * 53 + day * 211 + f.id * 11 + RIVALS.indexOf(r)); if (r === 'big') return Math.min((o.funds ?? 0) / f.kg, brand(f) * (1 + (d() + d() - 1) * 0.12)); const push = o.bought ? PUSH[0] * 0.8 : PUSH[m.need];
  return worth(m.est[f.id]!) * push * (1 + (d() + d() - 1) * GRIT * 2) * (1 + (day >= 5 ? ENVY[r] * o.looks : 0)) * (r === 'old' && o.trap ? 1.28 : 1) * (o.sore ? SPITE : 1) * (1 + WARY * (day > AUTUMN ? 4 : Math.min(2, Math.floor((day - 1) / 7))));
}
