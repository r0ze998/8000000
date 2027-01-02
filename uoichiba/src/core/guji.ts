/** グジ（甘鯛）。競らずに、紙に一度だけ値を書く。いちばん高く書いた人が買う。中身は見たまま。読むのは、ほかの四人がいくら書くか。一箱に四本。その日に売るか、塩をして一晩おくかを選ぶ。断りのない数字は、すべて遊びのための数字 */
import { dayOf } from './days';
import { dice } from './rng';
import { EYED, foes, type Mind, type Need, type Rival } from './rivals';
import { warm, type Shop, type Trust } from './shops';
import { clamp } from './vec';

export const COUNT = 4, /** 並の一本の売り値 */ SELL = 21000;
/** 一箱。good は身のよさ 0〜1、size は 0 小ぶり 1 並 2 大ぶり。signs は、ぬめり・目の張り・うろこの見た目 0〜2 */
export interface Box { good: number; size: 0 | 1 | 2; signs: readonly [slime: number, eye: number, scale: number] }
export const SIZE = [0.82, 1, 1.2] as const;
export const open = (day: number) => dayOf(day).guji > 0;
export function boxOf(seed: number, day: number): Box {
  const r = dice(seed * 1201 + day * 419 + 17), good = clamp(0.1 + (r() + r()) * 0.45), size = Math.floor(r() * 3) as 0 | 1 | 2, sign = () => { const x = good + (r() + r() - 1) * 0.3; return x < 0.36 ? 0 : x < 0.66 ? 1 : 2; }; return { good, size, signs: [sign(), sign(), sign()] };
}
/** 見た目からの読み。三つの平均 */
export const seem = (b: Box) => clamp(0.16 + (b.signs[0] + b.signs[1] + b.signs[2]) * 0.115);
const FRESH: Record<Shop, number> = { sushi: 1, kappo: 0.85, shidashi: 0.75, shokudo: 0.45 }, SALTED: Record<Shop, number> = { kappo: 1.4, shidashi: 1.05, sushi: 0.75, shokudo: 0.5 }, MORE = [1, 0.8, 0.62, 0.48] as const;
/** 一本の売り値。塩は、一晩おいてから効く */
export const fetch = (s: Shop, day: number, good: number, size: number, salted: boolean, n: number, trust: Trust) => Math.round((SELL * (dayOf(day).guji || 1) * size * (0.55 + 0.6 * good) * (salted ? SALTED : FRESH)[s] * warm(trust[s]) * (MORE[n] ?? 0.4)) / 100) * 100;
/** 一箱を、半分は今日、半分は塩をして売るときの、だいたいの値打ち */
export const boxWorth = (b: { size: 0 | 1 | 2 }, good: number, day: number) => SELL * COUNT * dayOf(day).guji * SIZE[b.size] * (0.55 + 0.6 * good) * 0.97;
/** 開けた紙。書かなかった人は無し */
export interface Slip { day: number; size: 0 | 1 | 2; seem: number; bids: Partial<Record<Rival | 'me', number>>; who: Rival | 'me' | 'none'; price: number }
/** 大店は、大きさごとに決めた値を書く。身は見ない */
export const TABLE = [45000, 55000, 66000] as const;
/** 書き方の癖。老舗は自分の見立ての七掛けで、端数を付ける。鮨屋は要る朝だけ強く書く。新米は前に落ちた値に少し乗せるが、自分で買った次の朝は懲りて下げる。大店は大きさで決まった値 */
export const OLD = 0.7, SUSHI: Record<Need, number> = { 0: 0, 1: 0.62, 2: 0.82 }, STEP = 1.05, SOBER = 0.84;
/** 新米が次に書く、だいたいの値 */
export const follow = (last: Pick<Slip, 'who' | 'price'> | null | undefined) => (last ? last.price * (last.who === 'rookie' ? SOBER : STEP) : 52000);
export function slipsOf(seed: number, day: number, b: Box, m: Record<Rival, Mind>, last: Slip | null): Partial<Record<Rival, number>> {
  const r = dice(seed * 367 + day * 743 + 29), out: Partial<Record<Rival, number>> = {}, eye = (k: number) => clamp(b.good + (r() + r() - 1) * k), old = eye(0.16), su = eye(0.2), push = [0.94, 1, 1.07][m.old.need]!;
  out.old = Math.round((boxWorth(b, old, day) * OLD * push) / 1000) * 1000 + 800; if (m.sushi.need) out.sushi = Math.round((boxWorth(b, su, day) * SUSHI[m.sushi.need]) / 1000) * 1000; out.rookie = Math.round((follow(last) * (1 + (r() - 0.5) * 0.04)) / 500) * 500; if (foes(day).length > EYED.length) out.big = Math.round((TABLE[b.size] * dayOf(day).guji) / 1000) * 1000; return out;
}
/** 紙を開ける。同じ値なら、先に入れていた相手に落ちる */
export function judge(bids: Slip['bids']): Pick<Slip, 'who' | 'price'> { let who: Slip['who'] = 'none', price = 0; for (const k of ['old', 'sushi', 'rookie', 'big', 'me'] as const) { const b = bids[k]; if (b && b > price) { who = k; price = b; } } return { who, price }; }
