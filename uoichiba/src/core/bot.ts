/** 試算の遊び手。方針を一つずつ替えて、どの遊び方がもうかるかを比べる */
import { AUTUMN, LAST, SUMMER, WEEK, dayOf, endOf, winter } from './days';
import { LOOKS, TRICKS, suspect, type Fish, type Look } from './fish';
import { dream, fits, logWorth, mean, odds, type Dream, type Odds } from './belief';
import * as G from './guji';
import * as H from './hamo';
import * as Z from './hatsu';
import { EYED, NEEDS, type Rival } from './rivals';
import { KEEN, SHOPS, SORRY, bestSale, priceKg } from './shops';
import { PRICE, UPS, aged, begin, beginAutumn, beginWinter, ask, canAsk, canPledge, gainAt, netAt, pledge, boxOf, canDeal, claimed, ride, canSalt, canServe, canTalk, deal, loinOf, pactOn, readOf, salt, serve, shareOf, slipToday, takeFeast, tender, type Pact, bid, bone, buy, buyHamo, call_on, canHide, canKeep, canPay, close, cut, inspect, keep, loose, mindsOf, onward, perilOf, quote, repay, sell, setCap, sightsOf, take, tankSize, toBid, toLook, toRest, toSell, toShop, tomorrow, visitRival, type Item, type Week } from './week';

export interface Plan { /** 魚を見る */ eyes: boolean; /** 人を読む */ people: boolean; /** 騙される条件を知っている */ wise: boolean; /** 人に使う刻 */ spend: number; /** いつも同じ順で押す */ fixed?: boolean; /** 影を追うだけ。老舗が降りた値の何倍まで */ shadow?: number; /** 何でも買う */ greedy?: boolean; /** 中身を全部知っている */ all?: boolean; /** 次の魚を待つ値打ち。円 */ wait: number; /** 注文を受ける */ orders: boolean; /** 焼けを黙って売る */ hide?: boolean; /** ハモを扱わない */ nohamo?: boolean; /** 店に何も足さない */ bare?: boolean; /** 人がその場でできる目分量。目利き帳に書けた騙し方だけを知っている。thumb は人の様子で値を上げ下げし、band は画面の目安だけに従う */ hand?: 'thumb' | 'band'; /** 画面の「10回に何回は損」だけを見て、この割合まで上げる */ dare?: number; /** 人との取り決め。mix は朝ごとに使い分け、ほかは一つの手だけを繰り返す */ pact?: Pact | 'mix'; /** グジの紙。flat は自分の値打ちから引くだけ、read は相手の癖を読む */ paper?: 'flat' | 'read'; /** 大店の降り方まで信じる */ gull?: boolean; /** 初競りの支度。all は組み合わせ、ほかは一つだけに頼る */ prep?: 'all' | 'money' | 'favor' | 'pledge'; /** 初競りで、店の名のために、いくらまで損をしてよいか */ pride?: number }
export const PLANS = {
  both: { eyes: true, people: true, wise: true, spend: 1, wait: 20000, orders: true }, eyes: { eyes: true, people: false, wise: true, spend: 0, wait: 20000, orders: true }, people: { eyes: false, people: true, wise: true, spend: 6, wait: 20000, orders: true },
  fixed: { eyes: true, people: false, wise: false, spend: 0, fixed: true, wait: 20000, orders: true }, shadow: { eyes: false, people: false, wise: false, spend: 0, shadow: 1.1, wait: 0, orders: true }, tags: { eyes: false, people: false, wise: true, spend: 0, wait: 20000, orders: true }, greedy: { eyes: false, people: false, wise: false, spend: 0, greedy: true, wait: 0, orders: true }, all: { eyes: false, people: false, wise: true, spend: 0, all: true, wait: 20000, orders: true },
  thumb: { eyes: true, people: true, wise: false, spend: 2, hand: 'thumb', wait: 20000, orders: true }, band: { eyes: true, people: false, wise: false, spend: 0, hand: 'band', wait: 20000, orders: true }, liar: { eyes: true, people: true, wise: true, spend: 2, wait: 20000, orders: true, hide: true },
  odds: { eyes: true, people: false, wise: false, spend: 0, hand: 'band', dare: 0.25, wait: 0, orders: true },
  sense: { eyes: true, people: true, wise: false, spend: 2, hand: 'thumb', dare: 0.25, wait: 0, orders: true },
  ace: { eyes: true, people: true, wise: false, spend: 2, dare: 0.25, wait: 0, orders: true },
  folk: { eyes: false, people: true, wise: false, spend: 3, hand: 'thumb', dare: 0.25, wait: 0, orders: true },
  bare: { eyes: true, people: true, wise: false, spend: 2, hand: 'thumb', wait: 20000, orders: true, bare: true }, nohamo: { eyes: true, people: true, wise: false, spend: 2, hand: 'thumb', wait: 20000, orders: true, nohamo: true },
  lone: { eyes: true, people: true, wise: false, spend: 2, hand: 'thumb', dare: 0.25, wait: 0, orders: true, paper: 'read' },
  flat: { eyes: true, people: true, wise: false, spend: 2, hand: 'thumb', dare: 0.25, wait: 0, orders: true, paper: 'flat' },
  gull: { eyes: true, people: true, wise: false, spend: 2, hand: 'thumb', dare: 0.25, wait: 0, orders: true, paper: 'read', gull: true },
  mix: { eyes: true, people: true, wise: false, spend: 2, hand: 'thumb', dare: 0.25, wait: 0, orders: true, paper: 'read', pact: 'mix', prep: 'all' },
  purse: { eyes: true, people: true, wise: false, spend: 2, hand: 'thumb', dare: 0.25, wait: 0, orders: true, paper: 'read', pact: 'mix', prep: 'money' },
  owes: { eyes: true, people: true, wise: false, spend: 2, hand: 'thumb', dare: 0.25, wait: 0, orders: true, paper: 'read', pact: 'mix', prep: 'favor' },
  vows: { eyes: true, people: true, wise: false, spend: 2, hand: 'thumb', dare: 0.25, wait: 0, orders: true, paper: 'read', pact: 'mix', prep: 'pledge' },
  folks: { eyes: false, people: true, wise: false, spend: 3, hand: 'thumb', dare: 0.25, wait: 0, orders: true, paper: 'read', pact: 'mix' },
  yielder: { eyes: true, people: true, wise: false, spend: 2, hand: 'thumb', dare: 0.25, wait: 0, orders: true, paper: 'read', pact: 'yield' },
  pairer: { eyes: true, people: true, wise: false, spend: 2, hand: 'thumb', dare: 0.25, wait: 0, orders: true, paper: 'read', pact: 'pair' },
} satisfies Record<string, Plan>;
const N = 160;
const knows = (w: Week, p: Plan) => (p.hand ? w.tricks : p.wise ? TRICKS : []), best = (w: Week, p: Plan) => w.fish.map((f) => ({ f, v: mean(dream(f, w.day, w.orders, w.trust, knows(w, p), 60, p.people ? sightsOf(w, f) : [])) })).sort((a, b) => b.v - a.v).map((x) => x.f);
/** その魚で、次に見る値打ちが一番ある所。騙される条件がそろった所は後回し */
const nextLook = (f: Fish): Look | undefined => (['dig', 'belly', 'tail'] as const).filter((l) => !f.seen[l]).sort((a, b) => rank(f, a) - rank(f, b))[0];
const rank = (f: Fish, l: Look) => ({ dig: 0, belly: 1, tail: 2 })[l] + (suspect(f, l === 'dig' ? 'patch' : l === 'belly' ? 'soft' : 'ice') ? (l === 'dig' ? 0.5 : 1.6) : 0);
/** 初競りの組み方。噂から、残る相手の一番高い値を読み、頼む人の組み合わせを比べて、一番見込みのあるものを選ぶ */
function gather(w: Week, p: Plan): Week {
  if (p.prep !== 'all' && p.prep !== 'favor') return w; const f = w.fish[0]!, d = readOf(w, f, 120), B = d.reduce((a, x) => a + x.w, 0), read = (r: Rival) => { const b = Z.rumorOf(w.seed, r, w.rumor[r]); return b ? (b[0] + b[1]) / 2 : 3900000; }; let best = w, top = -Infinity;
  const look = (v: Week, n: number) => { const price = Math.max(...([...EYED, 'big'] as Rival[]).filter((r) => !v.ring.calls.includes(r) && !v.ring.mates.includes(r)).map(read)) * 1.05 / f.kg, g = d.reduce((a, x) => a + x.w * gainAt(v, f, x, price), 0) / B, y = canPay(v, price, f) ? g : -9e7; if (y > top) { top = y; best = v; } if (n < Z.HANDS) for (const r of EYED) for (const k of ['call', 'pair'] as const) if (canAsk(v, k, r)) look(ask(v, k, r), n + 1); }; look(w, 0); return best;
}
/** 初競りの一本。見込みの儲けが、店の名のために失ってよい額を下回ったら手を下ろす */
const dares = (w: Week, f: Fish, price: number, d: readonly Dream[], p: Plan) => netAt(w, f, price, d) >= -(p.pride ?? 800000);
export function scout(w: Week, p: Plan): Week {
  const open = (r: Rival) => (p.pact && p.pact !== 'yield' && w.sore[r] ? 1 : 0) - (p.pact !== 'yield' && w.favor[r] > 0 ? 2 : 0); if (p.people) for (const r of (['old', 'sushi', 'rookie'] as const).slice().sort((a, b) => open(a) - open(b)).slice(0, p.spend)) w = visitRival(w, r);
  if (p.fixed) for (const f of w.fish) for (const l of LOOKS) w = inspect(w, f.id, l);
  else if (p.eyes) for (let k = 0; w.time > 0 && k < 12; k++) { const o = best(w, p), f = o.find((x, i) => nextLook(x) && (i < 2 || k > 5)) ?? w.fish.find((x) => nextLook(x)); if (!f) break; const t = w.time; w = inspect(w, f.id, nextLook(f)!); if (w.time === t) break; } return dayOf(w.day).hatsu ? gather(w, p) : pact(w, p);
}
/** 取り決め。そばへ行った人とだけ。口ぶりと顔から決め、本当の都合は見ない */
function pact(w: Week, p: Plan): Week {
  const m = mindsOf(w), who = EYED.filter((r) => canTalk(w, r)), rank = best(w, p), top = rank[0]; if (!top) return w; if (ride(w)) { const f = rank.find((x) => x.id !== claimed(w)); return f ? deal(w, 'pair', 'old', f.id) : w; } if (!p.pact || !who.length) return w; const keen = (r: Rival) => (r === 'old' ? m[r].says >= 1 : r === 'sushi' ? m[r].says === 2 : m[r].says >= 1);
  const calling = who.find((r) => canDeal(w, 'call', r) && keen(r)), give = who.flatMap((r) => (keen(r) ? w.fish.filter((f) => m[r].nods[f.id]! >= 1 && !(w.watched.includes('old') && m.old.nods[f.id] === 0) && !((f.seen.dig?.burn ?? 0) > 0.4) && (f !== top || p.pact === 'yield')).map((f) => ({ r, f })) : [])).sort((a, b) => w.favor[a.r] - w.favor[b.r] || m[b.r].nods[b.f.id]! - m[a.r].nods[a.f.id]! || rank.indexOf(b.f) - rank.indexOf(a.f))[0], mate = who.find((r) => canDeal(w, 'pair', r) && m[r].says >= 1);
  if (p.pact === 'pair') return mate ? deal(w, 'pair', mate, top.id) : w; if (p.pact === 'yield') return give ? deal(w, 'yield', give.r, give.f.id) : w;
  // 貸しは惜しまず使う。大物や魚の少ない朝は組み、ふだんは手を引いてもらう。貸しの無い朝は、譲って作る
  const spare = give && (w.fish.length < 3 || rank.indexOf(give.f) >= 1); if (mate && w.fish.length < 3) return deal(w, 'pair', mate, top.id); if (calling) return deal(w, 'call', calling, top.id); if (mate) return deal(w, 'pair', mate, top.id); if (give && spare && w.favor[give.r] < 2) return deal(w, 'yield', give.r, give.f.id); return w;
}
/** グジの紙。見た目から値打ちを出し、癖を読む人は、ほかの四人が書きそうな値の少し上を書く */
function paper(w: Week, p: Plan): Week {
  if (!G.open(w.day) || slipToday(w)) return w; const b = boxOf(w), v = G.boxWorth(b, G.seem(b), w.day); if (p.paper !== 'read') return tender(w, Math.round((v * 0.75) / 500) * 500);
  const m = mindsOf(w), last = G.follow(w.slips.at(-1)), su = w.heard.includes('sushi') ? (m.sushi.says === 2 ? 0.7 : 0) : 0.55, top = Math.max(v * G.OLD, last, G.TABLE[b.size] * dayOf(w.day).guji, v * su) + 1500; return tender(w, top < v * 0.9 ? Math.round(top / 500) * 500 : 0);
}
/** 目分量。首をかしげたら引き、うなずいたら足す。要る朝の人が早く降りたら引き、老舗が粘れば足す */
function thumb(w: Week, v: number, gull = false): number {
  const m = mindsOf(w), l = w.lot!; const d = l.drops.old; if (d !== undefined && d < v * 0.7 && !(w.heard.includes('old') && m.old.says === 0)) v *= 0.87; if (l.up.includes('old') && l.price > v * 0.8) v *= 1.1; if (gull && l.drops.big !== undefined && l.drops.big < v * 0.8) v *= 0.85; if (gull && l.up.includes('big') && l.price > v * 0.8) v *= 1.12; return v;
}
export function auctions(w: Week, p: Plan): Week {
  const m = mindsOf(w), sky = dayOf(w.day), belief = Object.fromEntries(EYED.map((r) => [r, odds(r, p.people && w.heard.includes(r) ? m[r].says : null, sky)])) as Record<Rival, Odds>; w = toBid(w);
  while (w.phase === 'bid') {
    const f = w.fish[w.at]!, last = w.at === w.fish.length - 1, fete = sky.hatsu, half = shareOf(w, f) < 1, base: Dream[] = half ? readOf(w, f, N) : dream(f, w.day, w.orders, w.trust, knows(w, p), N, p.people ? sightsOf(w, f) : []), truth = (bestSale(f.truth, f.kg, w.orders, w.trust, 0.97).yen - 38000) / f.kg, wait = (last ? -12000 : p.wait) / f.kg, flat = mean(base);
    const logs: Partial<Record<Rival, number[]>> = {}, lw = (r: Rival) => (logs[r] ??= base.map((d) => logWorth(r, d.t, sky.solo)));
    const fitsOf = (at: number, drops: Partial<Record<Rival, number>>, up: readonly Rival[]) => EYED.map((r) => { const x = drops[r] ?? (up.includes(r) ? at : null), bought = Object.values(w.taken).some((t) => t.who === r); return x === null ? null : base.map((_, i) => NEEDS.map((n) => fits(r, lw(r)[i]!, n, x, drops[r] !== undefined, bought))); });
    let seen = -1, now = flat; const value = () => { const l = w.lot!; if (p.hand === 'thumb') return thumb(w, flat, p.gull); if (!p.people) return flat; if (seen === l.calls) return now; seen = l.calls; const F = fitsOf(l.price, l.drops, l.up); let a = 0, b = 0; base.forEach((d, i) => { let k = d.w; EYED.forEach((r, j) => { const q = F[j]; if (q) k *= NEEDS.reduce<number>((s, n) => s + belief[r][n] * q[i]![n]!, 0); }); a += k * d.v; b += k; post[i] = k; }); return (now = b ? a / b : 0); }; const post: number[] = [], sharp = (price: number) => { value(); let a = 0, b = 0; base.forEach((d, i) => { const k = post[i] ?? d.w; b += k; if (d.v < price) a += k; }); return b ? a / b : 0; };
    w = setCap(w, f.id, Math.round(flat));
    while (!w.lot!.over) { const l = w.lot!; let on: boolean; if (fete) on = dares(w, f, l.price, base, p); else if (p.greedy) on = true; else if (p.dare !== undefined) on = l.price < flat * 0.45 || (p.people && !p.hand ? sharp(l.price) : perilOf(w, f, l.price / (p.people ? thumb(w, flat, p.gull) / flat : 1), base)) <= p.dare; else if (p.all) on = l.price <= truth - wait; else if (p.shadow) { const d = l.drops.old; on = d === undefined || l.price <= d * p.shadow; } else on = l.price <= (l.price < flat * 0.45 ? flat : value()) - wait; w = bid(w, on && canPay(w, l.price, f)); }
    if (p.people && !p.hand) { const l = w.lot!, F = fitsOf(l.price, l.drops, l.over !== 'me' ? [l.over as Rival] : []); EYED.forEach((r, j) => { const q = F[j]; if (!q) return; const o = NEEDS.map((n) => belief[r][n] * base.reduce((s, d, i) => s + d.w * q[i]![n]!, 0)), s = o[0]! + o[1]! + o[2]! || 1; belief[r] = { 0: o[0]! / s, 1: o[1]! / s, 2: o[2]! / s }; }); } w = onward(w);
  }
  return w;
}
/** 一つずつ、いま一番高い先へ。寝かせた方が高くつくなら冷蔵庫へ */
export function market(w: Week, p: Plan): Week {
  const fine = 0.75; if (H.open(w.day) && w.tank > 0 && w.phase === 'sell') { const next = w.day < SUMMER && H.open(w.day + 1) ? H.cost(w.day + 1) * 0.95 * (1 - H.FADE) : 0, n = [0, 0, 0, 0]; let k = 0; while (k < w.tank) { const y = SHOPS.map((s, i) => H.fetch(s, w.day, fine, n[i]!, w.trust)), b = y.indexOf(Math.max(...y)); if (y[b]! < next) break; n[b]!++; k++; } if (k) w = bone(w, k, fine); }
  for (const x of loose(w)) if (canServe(w, x)) { w = serve(w, x.no); break; } const F = w.feast; if (F?.taken && !F.done && F.due > w.day && F.due - F.age === w.day) { const x = loose(w).filter((k) => k.part === F.part && k.age === 0 && (F.part === 'guji' ? k.fine >= F.min : k.t.burn < 0.3 && (F.key === 'fat' ? k.t.fat : k.t.hue - 0.12 * F.age) >= F.min))[0]; if (x) w = F.part === 'guji' ? salt(w, x.no) : keep(w, x.no); }
  { const L = loose(w).filter((x) => canSalt(w, x)); L.slice(0, 2).forEach((x) => { w = salt(w, x.no); }); }
  for (let guard = 0; w.phase === 'sell' && guard < 40; guard++) {
    let b = -1, go: [Item, (typeof SHOPS)[number], boolean] | null = null; for (const x of loose(w)) for (const s of SHOPS) for (const h of p.hide && loinOf(x) && canHide(aged(x)) ? [false, true] : [false]) { const y = quote(w, x, s, h) * (h ? 1 - KEEN[s] * SORRY : 1); if (y > b) { b = y; go = [x, s, h]; } }
    if (!go) { w = close(w); break; } const x = go[0], later = !loinOf(x) ? 0 : Math.max(...SHOPS.map((s) => priceKg(s, x.part as 'back', { ...aged(x), hue: aged(x).hue - 0.12 }, x.kg, [], [], w.trust))) * 0.92; w = canKeep(w, x) && later > b && w.day < endOf(w.day) ? keep(w, x.no) : sell(w, x.no, go[1], go[2]);
  } return w;
}
/** ハモを買う。すぐ売れる分と、祭りの前なら祭りの分 */
function stock(w: Week): Week { if (!H.open(w.day)) return w; const c = H.cost(w.day), n = [0, 0, 0, 0]; let want = 0; for (;;) { const y = SHOPS.map((s, i) => H.fetch(s, w.day, 0.75, n[i]!, w.trust)), b = y.indexOf(Math.max(...y)); if (y[b]! < c * 1.08 || want >= 12) break; n[b]!++; want++; } if (w.day === 13) want = 12; while (w.tank < Math.min(want, tankSize(w))) { const v = buyHamo(w, 1); if (v === w) break; w = v; } return w; }
/** 一日を遊ぶ。締めの画面まで */
export function playDay(w: Week, p: Plan, off = 0.2): Week { w.orders.forEach((_, i) => { w = take(w, i, p.orders); }); if (dayOf(w.day).shut) return toRest(w); w = takeFeast(w, true); w = toLook(w); w = scout(w, p); w = paper(w, p); if (!p.nohamo) w = stock(w); w = auctions(w, p); while (w.phase === 'cut' || w.phase === 'open') w = w.phase === 'cut' ? cut(w, off) : toSell(w); return market(w, p); }
/** 夕方。借りを先に返し、払いの分を残して店に足し、注文の深い先へ挨拶に行く */
export function evening(w: Week, p: Plan): Week { if (w.phase === 'why') w = toShop(w); if (w.phase !== 'shop') return w; while (w.owed > 0 && (w.day === endOf(w.day) ? w.cash >= Math.min(w.owed, 100000) : w.cash > 900000)) w = repay(w); if (!p.bare) for (const u of UPS) if (!w.ups.includes(u) && w.cash - PRICE[u] > 700000 && w.day < endOf(w.day) - 3) w = buy(w, u); const ready = (s: (typeof SHOPS)[number]) => (winter(w.day) && (p.prep === 'all' || p.prep === 'pledge') && w.day >= Z.PLEDGE_FROM && w.trust[s] >= Z.TRUSTED - 0.2 && !w.pledges.some((x) => x.shop === s) ? 1 : 0); for (const s of [...SHOPS].sort((a, b) => ready(b) - ready(a) || w.trust[a] - w.trust[b])) { w = call_on(w, s); if (ready(s) && canPledge(w, s)) w = pledge(w, s); } return tomorrow(w); }
export function playWeek(seed: number, p: Plan, days = SUMMER): Week { let w = begin(seed); for (let d = 0; d < days; d++) w = evening(playDay(w, p), p); return w; }
/** 秋から始めて、十四日を遊ぶ */
export function playAutumn(seed: number, p: Plan, days = AUTUMN - SUMMER): Week { let w = beginAutumn(seed); for (let d = 0; d < days; d++) w = evening(playDay(w, p), p); return w; } void WEEK; void pactOn;
/** 冬から始めて、初競りまで遊ぶ */
export function playWinter(seed: number, p: Plan, days = LAST - AUTUMN, extra: Partial<Week> = {}): Week { let w: Week = { ...beginWinter(seed), ...extra }; for (let d = 0; d < days; d++) w = evening(playDay(w, p), p); return w; }
