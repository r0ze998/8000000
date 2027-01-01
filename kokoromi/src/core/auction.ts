/** 競り。値は一声ごとに上がり、手を下ろした人から抜ける。最後まで手を上げていた人が買う */
import { dice } from './rng';
import { worth, type Fish, type Truth } from './fish';

export type Rival = 'old' | 'sushi' | 'rookie';
export const RIVALS: readonly Rival[] = ['old', 'sushi', 'rookie'];
/** 人によって、その日に欲しい強さも違う。老舗は目が確かで渋い。鮨の買い方は脂に目がない。新米は読みがぶれる。この二人は身焼けを見落としやすい。降り方が、そのまま手がかりになる */
const WAY: Record<Rival, { blur: number; bold: number; fond: number; /** 身焼けをどれだけ見抜くか */ wise: number }> = { old: { blur: 0.07, bold: 0.8, fond: 0, wise: 1 }, sushi: { blur: 0.16, bold: 0.8, fond: 0.1, wise: 0.35 }, rookie: { blur: 0.42, bold: 0.74, fond: 0, wise: 0.3 } };
export interface Lot { price: number; step: number; /** 手を上げている相手 */ up: Rival[]; limit: Record<Rival, number>; me: boolean; calls: number; over: null | 'me' | Rival | 'none' }
export const capOf = (r: Rival, f: Fish, seed: number) => { const d = dice(seed * 53 + f.id * 11 + RIVALS.indexOf(r)), w = WAY[r], blur = (d() + d() - 1) * w.blur, t: Truth = { ...f.truth, fat: Math.min(1, f.truth.fat * (1 + w.fond)), burn: f.truth.burn * w.wise }; return worth(t) * w.bold * (1 + blur) * (0.82 + 0.2 * d()); };
const round = (x: number) => Math.round(x / 50) * 50;
export function open(f: Fish, seed: number): Lot { const limit = Object.fromEntries(RIVALS.map((r) => [r, capOf(r, f, seed)])) as Lot['limit'], price = Math.max(600, round(Math.max(...RIVALS.map((r) => limit[r])) * (0.35 + 0.1 * dice(seed + f.id)()))); return { price, step: 100, up: RIVALS.filter((r) => limit[r] >= price), limit, me: false, calls: 0, over: null }; }
/** 次の一声。手を上げている人がいる間だけ値が上がる */
export function call(l: Lot, me: boolean): Lot {
  if (l.over) return l; l = { ...l, me, calls: l.calls + 1 }; const n = l.up.length + (me ? 1 : 0);
  if (n <= 1) return { ...l, over: me ? 'me' : (l.up[0] ?? 'none') };
  const price = l.price + Math.max(100, round(l.price * 0.055)), up = l.up.filter((r) => l.limit[r] >= price);
  // 同じ声で全員が降りたら、いちばん深く読んでいた人に落ちる
  if (!up.length && !me) { const last = [...l.up].sort((a, b) => l.limit[b] - l.limit[a])[0]!; return { ...l, over: last }; } return { ...l, price, up };
}
/** 降りかけているか。顔や手に迷いが出る */
export const wavers = (l: Lot, r: Rival) => l.up.includes(r) && l.limit[r] < l.price * 1.13;
