/** 試算の遊び手。方針を一つずつ替えて、どの遊び方がもうかるかを比べる */
import { dayOf } from './days';
import { LAST } from './days';
import { LOOKS, TRICKS, suspect, type Fish, type Look } from './fish';
import { dream, fits, logWorth, mean, nodFits, odds, type Dream, type Odds } from './belief';
import { NEEDS, RIVALS, type Rival } from './rivals';
import { KEEN, SORRY, bestSale } from './shops';
import { BURNT, begin, bid, cut, inspect, left, mindsOf, onward, sell, setCap, take, talk, toBid, toLook, toSell, told, tomorrow, watch, wonFish, type Week } from './week';
import { price, SHOPS } from './shops';

export interface Plan { /** 魚を見る */ eyes: boolean; /** 人を読む */ people: boolean; /** 騙される条件を知っている */ wise: boolean; /** 人に使う刻 */ spend: number; /** いつも同じ順で押す */ fixed?: boolean; /** 影を追うだけ。老舗が降りた値の何倍まで */ shadow?: number; /** 何でも買う */ greedy?: boolean; /** 中身を全部知っている */ all?: boolean; /** 次の魚を待つ値打ち。円 */ wait: number; /** 注文を受ける */ orders: boolean; /** 焼けを黙って売る */ hide?: boolean; /** 人がその場でできる目分量。目利き帳に書けた騙し方だけを知っている。thumb は人の様子で値を上げ下げし、band は画面の目安だけに従う */ hand?: 'thumb' | 'band' }
export const PLANS = {
  both: { eyes: true, people: true, wise: true, spend: 2, wait: 20000, orders: true }, eyes: { eyes: true, people: false, wise: true, spend: 0, wait: 20000, orders: true }, people: { eyes: false, people: true, wise: true, spend: 6, wait: 20000, orders: true },
  fixed: { eyes: true, people: false, wise: false, spend: 0, fixed: true, wait: 20000, orders: true }, shadow: { eyes: false, people: false, wise: false, spend: 0, shadow: 1.1, wait: 0, orders: true }, tags: { eyes: false, people: false, wise: true, spend: 0, wait: 20000, orders: true }, greedy: { eyes: false, people: false, wise: false, spend: 0, greedy: true, wait: 0, orders: true }, all: { eyes: false, people: false, wise: true, spend: 0, all: true, wait: 20000, orders: true },
  thumb: { eyes: true, people: true, wise: false, spend: 2, hand: 'thumb', wait: 20000, orders: true }, band: { eyes: true, people: false, wise: false, spend: 0, hand: 'band', wait: 20000, orders: true }, liar: { eyes: true, people: true, wise: true, spend: 2, wait: 20000, orders: true, hide: true },
} satisfies Record<string, Plan>;
const N = 160;
const knows = (w: Week, p: Plan) => (p.hand ? w.tricks : p.wise ? TRICKS : []), best = (w: Week, p: Plan) => w.fish.map((f) => ({ f, v: mean(dream(f, w.day, w.orders, w.trust, knows(w, p), 60)) })).sort((a, b) => b.v - a.v).map((x) => x.f);
/** その魚で、次に見る値打ちが一番ある所。騙される条件がそろった所は後回し */
const nextLook = (f: Fish): Look | undefined => (['dig', 'belly', 'tail'] as const).filter((l) => !f.seen[l]).sort((a, b) => rank(f, a) - rank(f, b))[0];
const rank = (f: Fish, l: Look) => ({ dig: 0, belly: 1, tail: 2 })[l] + (suspect(f, l === 'dig' ? 'patch' : l === 'belly' ? 'soft' : 'ice') ? (l === 'dig' ? 0.5 : 1.6) : 0);
export function scout(w: Week, p: Plan): Week {
  if (p.people) { const order: [Rival, 'talk' | 'watch'][] = [['old', 'watch'], ['sushi', 'watch'], ['old', 'talk'], ['sushi', 'talk'], ['rookie', 'talk'], ['rookie', 'watch']]; let n = p.spend; for (const [r, how] of order) { if (n <= 0) break; const t = w.time; w = how === 'talk' ? talk(w, r) : watch(w, r); if (w.time < t) n--; } }
  if (p.fixed) for (const f of w.fish) for (const l of LOOKS) w = inspect(w, f.id, l);
  else if (p.eyes) for (let k = 0; w.time > 0 && k < 12; k++) { const o = best(w, p), f = o.find((x, i) => nextLook(x) && (i < 2 || k > 5)) ?? w.fish.find((x) => nextLook(x)); if (!f) break; const t = w.time; w = inspect(w, f.id, nextLook(f)!); if (w.time === t) break; } return w;
}
/** 目分量。首をかしげたら引き、うなずいたら足す。要る朝の人が早く降りたら引き、老舗が粘れば足す */
function thumb(w: Week, f: Fish, v: number): number {
  const m = mindsOf(w), l = w.lot!; for (const r of w.watched) v *= r === 'old' ? (m[r].nods[f.id] ? 1.05 : 0.78) : m[r].nods[f.id] ? 1.07 : 0.85;
  const d = l.drops.old; if (d !== undefined && d < v * 0.7 && !(w.heard.includes('old') && m.old.says === 0)) v *= 0.87; if (l.up.includes('old') && l.price > v * 0.8) v *= 1.1; return v;
}
export function auctions(w: Week, p: Plan): Week {
  const m = mindsOf(w), storm = dayOf(w.day).storm, belief = Object.fromEntries(RIVALS.map((r) => [r, odds(r, p.people && w.heard.includes(r) ? m[r].says : null, storm)])) as Record<Rival, Odds>; w = toBid(w);
  while (w.phase === 'bid') {
    const f = w.fish[w.at]!, last = w.at === w.fish.length - 1, base: Dream[] = dream(f, w.day, w.orders, w.trust, knows(w, p), N), truth = (bestSale(f.truth, f.kg, w.orders, w.trust, 0.97).yen - 38000) / f.kg, wait = (last ? -12000 : p.wait) / f.kg, flat = mean(base); if (p.people && !p.hand) for (const r of w.watched) for (const d of base) d.w *= nodFits(r, d.t, m[r].nods[f.id]!);
    const logs: Partial<Record<Rival, number[]>> = {}, lw = (r: Rival) => (logs[r] ??= base.map((d) => logWorth(r, d.t)));
    const fitsOf = (at: number, drops: Partial<Record<Rival, number>>, up: readonly Rival[]) => RIVALS.map((r) => { const x = drops[r] ?? (up.includes(r) ? at : null), bought = Object.values(w.taken).some((t) => t.who === r); return x === null ? null : base.map((_, i) => NEEDS.map((n) => fits(r, lw(r)[i]!, n, x, drops[r] !== undefined, bought))); });
    let seen = -1, now = flat; const value = () => { const l = w.lot!; if (p.hand === 'thumb') return thumb(w, f, flat); if (!p.people) return flat; if (seen === l.calls) return now; seen = l.calls; const F = fitsOf(l.price, l.drops, l.up); let a = 0, b = 0; base.forEach((d, i) => { let k = d.w; RIVALS.forEach((r, j) => { const q = F[j]; if (q) k *= NEEDS.reduce<number>((s, n) => s + belief[r][n] * q[i]![n]!, 0); }); a += k * d.v; b += k; }); return (now = b ? a / b : 0); };
    w = setCap(w, f.id, Math.round(flat));
    while (!w.lot!.over) { const l = w.lot!; let on: boolean; if (p.greedy) on = true; else if (p.all) on = l.price <= truth - wait; else if (p.shadow) { const d = l.drops.old; on = d === undefined || l.price <= d * p.shadow; } else on = l.price <= (l.price < flat * 0.45 ? flat : value()) - wait; w = bid(w, on); }
    if (p.people && !p.hand) { const l = w.lot!, F = fitsOf(l.price, l.drops, l.over !== 'me' ? [l.over as Rival] : []); RIVALS.forEach((r, j) => { const q = F[j]; if (!q) return; const o = NEEDS.map((n) => belief[r][n] * base.reduce((s, d, i) => s + d.w * q[i]![n]!, 0)), s = o[0]! + o[1]! + o[2]! || 1; belief[r] = { 0: o[0]! / s, 1: o[1]! / s, 2: o[2]! / s }; }); } w = onward(w);
  }
  return w;
}
function market(w: Week, p: Plan): Week {
  const f = wonFish(w)!; while (w.phase === 'sell') { let b = -1, go: Parameters<typeof sell> = [w, 'back', 'shokudo']; for (const q of new Set(left(w))) for (const s of SHOPS) for (const h of p.hide && f.truth.burn >= BURNT ? [false, true] : [false]) { const y = price(s, q, told(f.truth, h), f.kg, w.sales, w.orders, w.trust) * (h ? 1 - KEEN[s] * SORRY : 1); if (y > b) { b = y; go = [w, q, s, h]; } } w = sell(...go); } return w;
}
/** 一日を遊ぶ。締めの画面まで */
export function playDay(w: Week, p: Plan, off = 0.2): Week { if (w.phase === 'order') { w.orders.forEach((_, i) => { w = take(w, i, p.orders); }); w = toLook(w); } w = scout(w, p); w = auctions(w, p); while (w.phase === 'cut') w = cut(w, off); w = toSell(w); return market2(w, p); }
const market2 = (w: Week, p: Plan) => (w.phase === 'sell' ? market(w, p) : w);
export function playWeek(seed: number, p: Plan): Week { let w = begin(seed); for (let d = 0; d < LAST; d++) w = tomorrow(playDay(w, p)); return w; }
