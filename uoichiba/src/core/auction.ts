/** 競り。値は一声ごとに上がり、手を下ろした人から抜ける。最後まで手を上げていた人が買う。始まりの値は、誰にでも見える太り具合だけで決まる */
import type { Fish } from './fish';
import { type Rival } from './rivals';

export interface Lot { price: number; /** 手を上げている相手 */ up: Rival[]; /** その朝に来ている人だけ */ limit: Partial<Record<Rival, number>>; me: boolean; calls: number; over: null | 'me' | Rival | 'none'; /** 誰がいくらで降りたか */ drops: Partial<Record<Rival, number>> }
const round = (x: number) => Math.round(x / 50) * 50;
export function open(f: Fish, limit: Partial<Record<Rival, number>>, storm: boolean): Lot { const price = round((900 + 900 * f.plump) * (storm ? 1.25 : 1)), who = Object.keys(limit) as Rival[], up = who.filter((r) => limit[r]! >= price); return { price, up, limit, me: false, calls: 0, over: null, drops: Object.fromEntries(who.filter((r) => !up.includes(r)).map((r) => [r, price])) }; }
export const next = (p: number) => p + Math.max(50, round(p * 0.06));
/** 次の一声。手を上げている人がいる間だけ値が上がる */
export function call(l: Lot, me: boolean): Lot {
  if (l.over) return l; l = { ...l, me, calls: l.calls + 1 }; const n = l.up.length + (me ? 1 : 0);
  if (n <= 1) return { ...l, over: me ? 'me' : (l.up[0] ?? 'none') };
  const price = next(l.price), up = l.up.filter((r) => l.limit[r]! >= price), gone = l.up.filter((r) => !up.includes(r));
  // 同じ声で全員が降りたら、いちばん深く読んでいた人に落ちる
  if (!up.length && !me) return { ...l, over: [...l.up].sort((a, b) => l.limit[b]! - l.limit[a]!)[0]! }; return { ...l, price, up, drops: { ...l.drops, ...Object.fromEntries(gone.map((r) => [r, price])) } };
}
/** 降りかけているか。顔や手に迷いが出る */
export const wavers = (l: Lot, r: Rival) => l.up.includes(r) && l.limit[r]! < next(next(l.price));
