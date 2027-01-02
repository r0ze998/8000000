/** 得意先。何を喜ぶかが違い、先に注文をくれる。付き合いが深いほど、値も注文もよくなる */
import { clamp } from './vec';
import { dice } from './rng';
import { dayOf } from './days';
import { PART, YIELD, loin, type Part, type Truth } from './fish';

export type Shop = 'sushi' | 'kappo' | 'shokudo' | 'shidashi';
export const SHOPS: readonly Shop[] = ['sushi', 'kappo', 'shokudo', 'shidashi'];
export type Trust = Record<Shop, number>;
/** 付き合いの深さは 0〜5。初めは 2 */
export const newTrust = (): Trust => ({ sushi: 2, kappo: 2, shokudo: 2, shidashi: 2 });
/** 身一キロの買い値 */
export function offer(s: Shop, p: Part, t: Truth): number {
  const fat = p === 'belly' ? clamp(t.fat * 1.1) : t.fat * 0.35, good = 1 - t.burn;
  const y = s === 'sushi' ? 2600 + 27000 * fat ** 1.5 * good ** 1.6 : s === 'kappo' ? 3000 + 13500 * t.hue ** 1.5 * (1 - fat * 0.75) * good ** 2.2 : s === 'shidashi' ? 3600 + 9000 * (0.55 * t.hue + 0.45 * fat) * good ** 1.5 : 4600 + 2400 * (1 - t.burn * 0.35); return Math.round(y / 100) * 100;
}
/** 世間の値打ち。丸のまま一キロ、だいたいいくらの魚か */
export const worth = (t: Truth) => YIELD * (['back', 'belly'] as const).reduce((a, p) => { const o = SHOPS.map((s) => offer(s, p, t)).sort((x, y) => y - x); return a + PART[p] * (o[0]! + o[1]!) / 2; }, 0);
/** 注文。満たせば約束の色が付き、受けて果たせなければ付き合いが傷む */
export interface Order { shop: Shop; part: Part; key: 'fat' | 'hue' | 'sound'; min: number; taken: boolean; done: boolean }
export const BONUS = 1.35;
export const meets = (o: Order, t: Truth) => (o.key === 'fat' ? t.fat >= o.min && t.burn < 0.3 : o.key === 'hue' ? t.hue >= o.min && t.burn < 0.3 : t.burn < o.min);
export function ordersOf(seed: number, day: number, trust: Trust): Order[] {
  const r = dice(seed * 401 + day * 59 + 7), all: Order[] = [{ shop: 'sushi', part: 'belly', key: 'fat', min: 0.5, taken: false, done: false }, { shop: 'kappo', part: 'back', key: 'hue', min: 0.58, taken: false, done: false }, { shop: 'shidashi', part: day % 7 === 0 ? 'belly' : 'back', key: 'sound', min: 0.25, taken: false, done: false }];
  return all.map((o) => ({ o, k: r() + trust[o.shop] * 0.12 + (day % 7 === 0 && o.shop === 'shidashi' ? 9 : day === 25 && o.shop === 'kappo' ? 9 : 0) })).sort((a, b) => b.k - a.k).slice(0, dayOf(day).orders).map((x) => x.o);
}
export const warm = (trust: number) => 0.92 + 0.04 * trust;
/** 同じ店に重ねて売ると、二丁目からは値が下がる */
export const MORE = [1, 0.85, 0.7, 0.55] as const;
/** 売った一つ */
export interface Sale { part: Part | 'hamo' | 'guji'; shop: Shop | 'ryotei'; yen: number; /** 焼けを黙って売った */ hid: boolean; /** 注文を果たした */ kept: boolean; /** その朝の何番の魚か */ fish: number }
/** いまその店に出すと、いくらになるか。told は、店に伝える中身、kg は身の重さ */
export function priceKg(s: Shop, p: Part, told: Truth, kg: number, before: readonly { shop: Shop | 'ryotei'; part?: Part | 'hamo' | 'guji' }[], orders: readonly Order[], trust: Trust): number {
  const o = orders.find((x) => x.taken && !x.done && x.shop === s && x.part === p && meets(x, told)), n = before.filter((x) => x.shop === s && x.part !== 'hamo' && x.part !== 'guji').length;
  return Math.round((offer(s, p, told) * kg * warm(trust[s]) * (MORE[n] ?? 0.4) * (o ? BONUS : 1)) / 100) * 100;
}
/** 魚の重さから見積もるとき */
export const price = (s: Shop, p: Part, told: Truth, kg: number, before: readonly { shop: Shop | 'ryotei' }[], orders: readonly Order[], trust: Trust, skill = 1) => priceKg(s, p, told, loin(kg, p, skill), before, orders, trust);
/** 四丁を正直に一番よく売ったときの合計と、その売り先 */
export function bestSale(t: Truth, kg: number, orders: readonly Order[], trust: Trust, skill = 1, left: readonly Part[] = ['back', 'back', 'belly', 'belly'], sold: readonly { shop: Shop }[] = []): { yen: number; way: { part: Part; shop: Shop }[] } {
  // 一丁ずつ、いま一番高い先へ。注文は一つずつしか効かない
  const rest = [...left], os = orders.map((o) => ({ ...o })), way: { part: Part; shop: Shop }[] = [...sold].map((x) => ({ part: 'back', shop: x.shop })), out: { part: Part; shop: Shop }[] = []; let sum = 0;
  while (rest.length) { let b = -1, bp: Part = 'back', bs: Shop = 'shokudo'; for (const p of new Set(rest)) for (const s of SHOPS) { const y = price(s, p, t, kg, way, os, trust, skill); if (y > b) { b = y; bp = p; bs = s; } } sum += b; rest.splice(rest.indexOf(bp), 1); way.push({ part: bp, shop: bs }); out.push({ part: bp, shop: bs }); const o = os.find((x) => x.taken && !x.done && x.shop === bs && x.part === bp && meets(x, t)); if (o) o.done = true; }
  return { yen: sum, way: out };
}
/** 上の合計だけを速く出す。当て推量で何百回も使う（同じ答えになることは試験で確かめる） */
export function bestYen(t: Truth, kg: number, orders: readonly Order[], trust: Trust, skill = 1, /** 背と腹、それぞれ何丁あるか。組んで分けた魚は一丁ずつ */ each = 2): number {
  const back = loin(kg, 'back', skill), belly = loin(kg, 'belly', skill), y = SHOPS.map((s) => [offer(s, 'back', t) * back * warm(trust[s]), offer(s, 'belly', t) * belly * warm(trust[s])] as const), os = orders.filter((o) => o.taken && !o.done && meets(o, t)).map((o) => ({ s: SHOPS.indexOf(o.shop), p: o.part === 'back' ? 0 : 1, on: true })), n = [0, 0, 0, 0], left = [each, each]; let sum = 0;
  for (let k = 0; k < each * 2; k++) { let b = -1, bp = 0, bs = 0, bo = -1; for (let p = 0; p < 2; p++) if (left[p]) for (let s = 0; s < 4; s++) { const o = os.findIndex((x) => x.on && x.s === s && x.p === p), v = Math.round((y[s]![p]! * MORE[n[s]!]! * (o >= 0 ? BONUS : 1)) / 100) * 100; if (v > b) { b = v; bp = p; bs = s; bo = o; } } sum += b; left[bp]!--; n[bs]!++; if (bo >= 0) os[bo]!.on = false; } return sum;
}
/** 知れたときに返すお代の割合と、傷む付き合い */
export const SORRY = 0.5, SOUR = 1.6;
/** 黙って売った焼けに、翌朝までに気づく見込み */
export const KEEN: Trust = { sushi: 0.95, kappo: 0.9, shidashi: 0.6, shokudo: 0.15 };
