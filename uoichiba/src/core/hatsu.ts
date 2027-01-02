/** 初競り。大物が一本だけ、やり直しは無い。皆が身の値打ちを越えて上げる。一年で積んだ物（付き合い、貸し、噂、目利き、金）を、この一本へ持っていく。数字はすべて、遊びのための数字 */
import { LAST } from './days';
import { dice } from './rng';
import type { Rival } from './rivals';
import type { Shop } from './shops';

/** 得意先との約束。買えたら一丁をこの値で渡す。買えなければ、付き合いが傷む */
export interface Pledge { shop: Shop; yen: number }
/** 当日の組み方。calls は手を引いてもらった人、mates は組んだ人、back は後押しすると決めた人 */
export interface Ring { calls: Rival[]; mates: Rival[]; back: Rival | null }
export const ring = (): Ring => ({ calls: [], mates: [], back: null });
/** 貸しを使えるのは、合わせて二人まで */
export const HANDS = 2;
/** 自分の払う割合。一人なら全部、二人なら半分、三人なら四割。組めば、手元に残る身は背と腹の二丁 */
export const SHARE = [1, 0.5, 0.4] as const;
/** この日だけ、市場の掛けが増える */
export const TAB = 1000000;
/** 一本に、総額でいくらまで出す気か。老舗は店の格、鮨屋は看板、新米は名を上げるため、大店は本店の命令。冬の初めには、もう腹を決めている */
const WILL: Record<Rival, readonly [low: number, high: number]> = { old: [2600000, 5200000], sushi: [2600000, 5800000], rookie: [2000000, 4200000], big: [2400000, 6200000] };
/** その年の熱。静かな年も、荒れる年もある。噂を集めれば、だんだん分かる */
export const heatOf = (seed: number) => 0.34 + 0.86 * dice(seed * 2347 + 5)();
/** 本店が、何としても落とせと言ってくる年。五年に一度ほど */
export const MAD = 0.2;
export const madOf = (seed: number) => dice(seed * 3319 + 17)() < MAD;
export function willOf(seed: number, r: Rival): number { if (r === 'big' && madOf(seed)) return Math.round((9000000 + 6000000 * dice(seed * 4451 + 3)()) / 50000) * 50000; const d = dice(seed * 1543 + { old: 1, sushi: 2, rookie: 3, big: 4 }[r] * 197 + 11), [a, b] = WILL[r]; return Math.round((a + (b - a) * ((d() + d()) / 2)) * heatOf(seed) / 50000) * 50000; }
/** 後押しを受けた人は、さらに上げる */
export const PUSHED = 1.25;
/** 後押しした人が落としたときの礼と、落とせなかったときの礼 */
export const THANKS = 500000, NOD = 100000;
/* ---- 噂。集めるほど、誰がいくらまで出す気かの幅が狭くなる ---- */
export const FULL = 3, WIDTH = [1, 0.34, 0.2, 0.09] as const;
/** 0 なら何も聞いていない */
export function rumorOf(seed: number, r: Rival, n: number): readonly [lo: number, hi: number] | null { if (n <= 0) return null; const k = Math.min(FULL, n), v = willOf(seed, r), w = WIDTH[k]!, d = dice(seed * 719 + k * 83 + r.length * 31 + r.charCodeAt(0))(), mid = v * (1 + (d - 0.5) * w * 1.4), f = (x: number) => Math.round(x / 100000) * 100000; return [f(mid * (1 - w)), f(mid * (1 + w))]; }
/* ---- 得意先との約束 ---- */
export const PLEDGE_FROM = LAST - 11, TRUSTED = 2.4;
/** 付き合いが深いほど、高く約束してくれる */
export const pledgeYen = (trust: number) => Math.round((700000 + 300000 * (trust - TRUSTED)) / 10000) * 10000;
/** 果たせなかった約束で傷む付き合い */
export const BROKEN = 1.2;
/** 一年の結び */
export type Close = 'solo' | 'ring' | 'back' | 'pass' | 'lost';
