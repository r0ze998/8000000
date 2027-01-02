/** 試算の遊び手。方針を一つずつ替えて、どの遊び方がもうかるかを比べる */
import { LAST, WEEK, dayOf } from './days';
import { LOOKS, TRICKS, suspect, type Fish, type Look } from './fish';
import { dream, fits, logWorth, mean, odds, type Dream, type Odds } from './belief';
import * as H from './hamo';
import { NEEDS, RIVALS, type Rival } from './rivals';
import { KEEN, SHOPS, SORRY, bestSale, priceKg } from './shops';
import { PRICE, UPS, aged, begin, bid, bone, buy, buyHamo, call_on, canHide, canKeep, canPay, close, cut, inspect, keep, loose, mindsOf, onward, perilOf, quote, repay, sell, setCap, sightsOf, take, tankSize, toBid, toLook, toRest, toSell, toShop, tomorrow, visitRival, type Item, type Week } from './week';

export interface Plan { /** 魚を見る */ eyes: boolean; /** 人を読む */ people: boolean; /** 騙される条件を知っている */ wise: boolean; /** 人に使う刻 */ spend: number; /** いつも同じ順で押す */ fixed?: boolean; /** 影を追うだけ。老舗が降りた値の何倍まで */ shadow?: number; /** 何でも買う */ greedy?: boolean; /** 中身を全部知っている */ all?: boolean; /** 次の魚を待つ値打ち。円 */ wait: number; /** 注文を受ける */ orders: boolean; /** 焼けを黙って売る */ hide?: boolean; /** ハモを扱わない */ nohamo?: boolean; /** 店に何も足さない */ bare?: boolean; /** 人がその場でできる目分量。目利き帳に書けた騙し方だけを知っている。thumb は人の様子で値を上げ下げし、band は画面の目安だけに従う */ hand?: 'thumb' | 'band'; /** 画面の「10回に何回は損」だけを見て、この割合まで上げる */ dare?: number }
export const PLANS = {
  both: { eyes: true, people: true, wise: true, spend: 1, wait: 20000, orders: true }, eyes: { eyes: true, people: false, wise: true, spend: 0, wait: 20000, orders: true }, people: { eyes: false, people: true, wise: true, spend: 6, wait: 20000, orders: true },
  fixed: { eyes: true, people: false, wise: false, spend: 0, fixed: true, wait: 20000, orders: true }, shadow: { eyes: false, people: false, wise: false, spend: 0, shadow: 1.1, wait: 0, orders: true }, tags: { eyes: false, people: false, wise: true, spend: 0, wait: 20000, orders: true }, greedy: { eyes: false, people: false, wise: false, spend: 0, greedy: true, wait: 0, orders: true }, all: { eyes: false, people: false, wise: true, spend: 0, all: true, wait: 20000, orders: true },
  thumb: { eyes: true, people: true, wise: false, spend: 2, hand: 'thumb', wait: 20000, orders: true }, band: { eyes: true, people: false, wise: false, spend: 0, hand: 'band', wait: 20000, orders: true }, liar: { eyes: true, people: true, wise: true, spend: 2, wait: 20000, orders: true, hide: true },
  odds: { eyes: true, people: false, wise: false, spend: 0, hand: 'band', dare: 0.25, wait: 0, orders: true },
  sense: { eyes: true, people: true, wise: false, spend: 2, hand: 'thumb', dare: 0.25, wait: 0, orders: true },
  ace: { eyes: true, people: true, wise: false, spend: 2, dare: 0.25, wait: 0, orders: true },
  folk: { eyes: false, people: true, wise: false, spend: 3, hand: 'thumb', dare: 0.25, wait: 0, orders: true },
  bare: { eyes: true, people: true, wise: false, spend: 2, hand: 'thumb', wait: 20000, orders: true, bare: true }, nohamo: { eyes: true, people: true, wise: false, spend: 2, hand: 'thumb', wait: 20000, orders: true, nohamo: true },
} satisfies Record<string, Plan>;
const N = 160;
const knows = (w: Week, p: Plan) => (p.hand ? w.tricks : p.wise ? TRICKS : []), best = (w: Week, p: Plan) => w.fish.map((f) => ({ f, v: mean(dream(f, w.day, w.orders, w.trust, knows(w, p), 60, p.people ? sightsOf(w, f) : [])) })).sort((a, b) => b.v - a.v).map((x) => x.f);
/** その魚で、次に見る値打ちが一番ある所。騙される条件がそろった所は後回し */
const nextLook = (f: Fish): Look | undefined => (['dig', 'belly', 'tail'] as const).filter((l) => !f.seen[l]).sort((a, b) => rank(f, a) - rank(f, b))[0];
const rank = (f: Fish, l: Look) => ({ dig: 0, belly: 1, tail: 2 })[l] + (suspect(f, l === 'dig' ? 'patch' : l === 'belly' ? 'soft' : 'ice') ? (l === 'dig' ? 0.5 : 1.6) : 0);
export function scout(w: Week, p: Plan): Week {
  if (p.people) for (const r of (['old', 'sushi', 'rookie'] as const).slice(0, p.spend)) w = visitRival(w, r);
  if (p.fixed) for (const f of w.fish) for (const l of LOOKS) w = inspect(w, f.id, l);
  else if (p.eyes) for (let k = 0; w.time > 0 && k < 12; k++) { const o = best(w, p), f = o.find((x, i) => nextLook(x) && (i < 2 || k > 5)) ?? w.fish.find((x) => nextLook(x)); if (!f) break; const t = w.time; w = inspect(w, f.id, nextLook(f)!); if (w.time === t) break; } return w;
}
/** 目分量。首をかしげたら引き、うなずいたら足す。要る朝の人が早く降りたら引き、老舗が粘れば足す */
function thumb(w: Week, v: number): number {
  const m = mindsOf(w), l = w.lot!; const d = l.drops.old; if (d !== undefined && d < v * 0.7 && !(w.heard.includes('old') && m.old.says === 0)) v *= 0.87; if (l.up.includes('old') && l.price > v * 0.8) v *= 1.1; return v;
}
export function auctions(w: Week, p: Plan): Week {
  const m = mindsOf(w), sky = dayOf(w.day), belief = Object.fromEntries(RIVALS.map((r) => [r, odds(r, p.people && w.heard.includes(r) ? m[r].says : null, sky)])) as Record<Rival, Odds>; w = toBid(w);
  while (w.phase === 'bid') {
    const f = w.fish[w.at]!, last = w.at === w.fish.length - 1, base: Dream[] = dream(f, w.day, w.orders, w.trust, knows(w, p), N, p.people ? sightsOf(w, f) : []), truth = (bestSale(f.truth, f.kg, w.orders, w.trust, 0.97).yen - 38000) / f.kg, wait = (last ? -12000 : p.wait) / f.kg, flat = mean(base);
    const logs: Partial<Record<Rival, number[]>> = {}, lw = (r: Rival) => (logs[r] ??= base.map((d) => logWorth(r, d.t)));
    const fitsOf = (at: number, drops: Partial<Record<Rival, number>>, up: readonly Rival[]) => RIVALS.map((r) => { const x = drops[r] ?? (up.includes(r) ? at : null), bought = Object.values(w.taken).some((t) => t.who === r); return x === null ? null : base.map((_, i) => NEEDS.map((n) => fits(r, lw(r)[i]!, n, x, drops[r] !== undefined, bought))); });
    let seen = -1, now = flat; const value = () => { const l = w.lot!; if (p.hand === 'thumb') return thumb(w, flat); if (!p.people) return flat; if (seen === l.calls) return now; seen = l.calls; const F = fitsOf(l.price, l.drops, l.up); let a = 0, b = 0; base.forEach((d, i) => { let k = d.w; RIVALS.forEach((r, j) => { const q = F[j]; if (q) k *= NEEDS.reduce<number>((s, n) => s + belief[r][n] * q[i]![n]!, 0); }); a += k * d.v; b += k; post[i] = k; }); return (now = b ? a / b : 0); }; const post: number[] = [], sharp = (price: number) => { value(); let a = 0, b = 0; base.forEach((d, i) => { const k = post[i] ?? d.w; b += k; if (d.v < price) a += k; }); return b ? a / b : 0; };
    w = setCap(w, f.id, Math.round(flat));
    while (!w.lot!.over) { const l = w.lot!; let on: boolean; if (p.greedy) on = true; else if (p.dare !== undefined) on = l.price < flat * 0.45 || (p.people && !p.hand ? sharp(l.price) : perilOf(w, f, l.price / (p.people ? thumb(w, flat) / flat : 1), base)) <= p.dare; else if (p.all) on = l.price <= truth - wait; else if (p.shadow) { const d = l.drops.old; on = d === undefined || l.price <= d * p.shadow; } else on = l.price <= (l.price < flat * 0.45 ? flat : value()) - wait; w = bid(w, on && canPay(w, l.price, f)); }
    if (p.people && !p.hand) { const l = w.lot!, F = fitsOf(l.price, l.drops, l.over !== 'me' ? [l.over as Rival] : []); RIVALS.forEach((r, j) => { const q = F[j]; if (!q) return; const o = NEEDS.map((n) => belief[r][n] * base.reduce((s, d, i) => s + d.w * q[i]![n]!, 0)), s = o[0]! + o[1]! + o[2]! || 1; belief[r] = { 0: o[0]! / s, 1: o[1]! / s, 2: o[2]! / s }; }); } w = onward(w);
  }
  return w;
}
/** 一つずつ、いま一番高い先へ。寝かせた方が高くつくなら冷蔵庫へ */
export function market(w: Week, p: Plan): Week {
  const fine = 0.75; if (H.open(w.day) && w.tank > 0 && w.phase === 'sell') { const next = w.day < LAST && H.open(w.day + 1) ? H.cost(w.day + 1) * 0.95 * (1 - H.FADE) : 0, n = [0, 0, 0, 0]; let k = 0; while (k < w.tank) { const y = SHOPS.map((s, i) => H.fetch(s, w.day, fine, n[i]!, w.trust)), b = y.indexOf(Math.max(...y)); if (y[b]! < next) break; n[b]!++; k++; } if (k) w = bone(w, k, fine); }
  for (let guard = 0; w.phase === 'sell' && guard < 40; guard++) {
    let b = -1, go: [Item, (typeof SHOPS)[number], boolean] | null = null; for (const x of loose(w)) for (const s of SHOPS) for (const h of p.hide && x.part !== 'hamo' && canHide(aged(x)) ? [false, true] : [false]) { const y = quote(w, x, s, h) * (h ? 1 - KEEN[s] * SORRY : 1); if (y > b) { b = y; go = [x, s, h]; } }
    if (!go) { w = close(w); break; } const x = go[0], later = x.part === 'hamo' ? 0 : Math.max(...SHOPS.map((s) => priceKg(s, x.part as 'back', { ...aged(x), hue: aged(x).hue - 0.12 }, x.kg, [], [], w.trust))) * 0.92; w = canKeep(w, x) && later > b && w.day < LAST ? keep(w, x.no) : sell(w, x.no, go[1], go[2]);
  } return w;
}
/** ハモを買う。すぐ売れる分と、祭りの前なら祭りの分 */
function stock(w: Week): Week { if (!H.open(w.day)) return w; const c = H.cost(w.day), n = [0, 0, 0, 0]; let want = 0; for (;;) { const y = SHOPS.map((s, i) => H.fetch(s, w.day, 0.75, n[i]!, w.trust)), b = y.indexOf(Math.max(...y)); if (y[b]! < c * 1.08 || want >= 12) break; n[b]!++; want++; } if (w.day === 13) want = 12; while (w.tank < Math.min(want, tankSize(w))) { const v = buyHamo(w, 1); if (v === w) break; w = v; } return w; }
/** 一日を遊ぶ。締めの画面まで */
export function playDay(w: Week, p: Plan, off = 0.2): Week { w.orders.forEach((_, i) => { w = take(w, i, p.orders); }); if (dayOf(w.day).shut) return toRest(w); w = toLook(w); w = scout(w, p); if (!p.nohamo) w = stock(w); w = auctions(w, p); while (w.phase === 'cut' || w.phase === 'open') w = w.phase === 'cut' ? cut(w, off) : toSell(w); return market(w, p); }
/** 夕方。借りを先に返し、払いの分を残して店に足し、注文の深い先へ挨拶に行く */
export function evening(w: Week, p: Plan): Week { if (w.phase === 'why') w = toShop(w); if (w.phase !== 'shop') return w; while (w.owed > 0 && w.cash > 900000) w = repay(w); if (!p.bare) for (const u of UPS) if (!w.ups.includes(u) && w.cash - PRICE[u] > 700000 && w.day < LAST - 3) w = buy(w, u); for (const s of [...SHOPS].sort((a, b) => w.trust[a] - w.trust[b])) w = call_on(w, s); return tomorrow(w); }
export function playWeek(seed: number, p: Plan, days = LAST): Week { let w = begin(seed); for (let d = 0; d < days; d++) w = evening(playDay(w, p), p); return w; }
void WEEK;
