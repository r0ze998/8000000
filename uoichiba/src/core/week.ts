/** 七日の進み。画面はこの関数を通してだけ状態を変える。状態は丸ごと JSON にでき、同じ種と同じ手順なら必ず同じ結果になる */
import { call, next, open, type Lot } from './auction';
import { LAST, dayOf } from './days';
import { COST, IDLE, LOOKS, TRICKS, landing, look, skillOf, suspect, type Fish, type Look, type Part, type Trick, type Truth } from './fish';
import { RIVALS, capOf, minds, type Mind, type Need, type Rival } from './rivals';
import { dice } from './rng';
import { KEEN, SHOPS, SORRY, SOUR, meets, newTrust, ordersOf, price, type Order, type Sale, type Shop, type Trust } from './shops';
import { clamp } from './vec';
import { account, type Account } from './why';

export type Phase = 'order' | 'look' | 'bid' | 'cut' | 'open' | 'sell' | 'why' | 'end';
export const VERSION = 1;
/** 元手と、市場の掛けで買える額。つぶれはしないが、元手を割ると狙える魚が狭まる */
export const PURSE = 800000, CREDIT = 300000, FLOOR = 450000;
/** 目利き帳の一行。競り相手が朝に言った事と、あとで分かった本当の都合 */
export interface Said { day: number; who: Rival; says: Need; need: Need }
export interface Past { day: number; yen: number; bought: boolean; account: Account | null; trust: Trust }
export interface Week {
  v: number; seed: number; day: number; phase: Phase; cash: number; trust: Trust; orders: Order[]; fish: Fish[]; /** 下見の残りの刻 */ time: number; heard: Rival[]; watched: Rival[]; /** 自分で決めた付け値。丸のまま一キロ */ caps: Record<number, number>;
  at: number; lot: Lot | null; /** 競り終えた魚が、誰にいくらで落ちたか */ taken: Record<number, { who: 'me' | Rival | 'none'; price: number; drops: Lot['drops'] }>; won: number; paid: number; off: number[]; sales: Sale[];
  /** 見てもいない魚を、老舗の影を追って買った回数 */ shadow: number; tricks: Trick[]; said: Said[]; past: Past[]; /** 黙って売った焼け。翌朝に知れる */ hidden: Shop[]; /** 今朝届いた便り */ news: { shop: Shop; kind: 'found' | 'kept' | 'missed' }[];
}
export const CUTS = 3;
function dawn(w: Week): Week { const d = dayOf(w.day); return { ...w, phase: d.orders ? 'order' : 'look', orders: ordersOf(w.seed, w.day, w.trust), fish: landing(w.seed, w.day), time: d.time, heard: [], watched: [], caps: {}, at: 0, lot: null, taken: {}, won: -1, paid: 0, off: [], sales: [] }; }
export const begin = (seed: number): Week => dawn({ v: VERSION, seed, day: 1, phase: 'look', cash: PURSE, trust: newTrust(), orders: [], fish: [], time: 0, heard: [], watched: [], caps: {}, at: 0, lot: null, taken: {}, won: -1, paid: 0, off: [], sales: [], shadow: 0, tricks: [], said: [], past: [], hidden: [], news: [] });
/** 今朝の相手の胸の内。保存には入れず、いつでも同じ物を作り直す */
export const mindsOf = (w: Week): Record<Rival, Mind> => minds(w.fish, w.seed, w.day);
export const power = (w: Week) => Math.max(FLOOR, w.cash + CREDIT);
export const canPay = (w: Week, yen: number, f: Fish) => yen * f.kg <= power(w);
export const wonFish = (w: Week) => w.fish[w.won];
export const skill = (w: Week) => (w.off.length ? skillOf(w.off.reduce((a, b) => a + b, 0) / w.off.length) : 1);

/* ---- 注文 ---- */
export const take = (w: Week, i: number, on: boolean): Week => (w.phase === 'order' ? { ...w, orders: w.orders.map((o, k) => (k === i ? { ...o, taken: on } : o)) } : w);
export const toLook = (w: Week): Week => (w.phase === 'order' ? { ...w, phase: 'look' } : w);
/* ---- 下見 ---- */
export function inspect(w: Week, id: number, at: Look): Week { const f = w.fish[id]; if (w.phase !== 'look' || !f || f.seen[at] || w.time <= 0) return w; return { ...w, time: w.time - 1, fish: w.fish.map((x) => (x.id === id ? { ...x, seen: { ...x.seen, [at]: look(x, at, w.seed, w.day) } } : x)) }; }
export const watch = (w: Week, r: Rival): Week => (w.phase === 'look' && w.time > 0 && dayOf(w.day).watch && !w.watched.includes(r) ? { ...w, time: w.time - 1, watched: [...w.watched, r] } : w);
export const talk = (w: Week, r: Rival): Week => (w.phase === 'look' && w.time > 0 && dayOf(w.day).talk && !w.heard.includes(r) ? { ...w, time: w.time - 1, heard: [...w.heard, r] } : w);
export const setCap = (w: Week, id: number, yen: number): Week => (w.phase === 'look' || w.phase === 'bid' ? { ...w, caps: { ...w.caps, [id]: Math.max(0, yen) } } : w);
/* ---- 競り ---- */
/** 老舗が、影を踏まれていると気づいて、わざと粘る魚か */
export const baited = (w: Week, f: Fish) => w.shadow >= 2 && Object.keys(f.seen).length === 0;
function bring(w: Week, i: number): Week {
  const f = w.fish[i]; if (!f) return settle({ ...w, at: i, lot: null }); const m = mindsOf(w), looks = Object.keys(f.seen).length;
  const limit = Object.fromEntries(RIVALS.map((r) => [r, capOf(r, m[r], f, w.seed, w.day, { looks, bought: Object.values(w.taken).some((t) => t.who === r), trap: baited(w, f) })])) as Lot['limit'];
  return { ...w, phase: 'bid', at: i, lot: open(f, limit, dayOf(w.day).storm) };
}
export const toBid = (w: Week): Week => (w.phase === 'look' ? bring(w, 0) : w);
/** 一声。払えない値になったら、手は自然に下りる */
export function bid(w: Week, me: boolean): Week {
  if (w.phase !== 'bid' || !w.lot || w.lot.over) return w; const f = w.fish[w.at]!, lot = call(w.lot, me && canPay(w, w.lot.price, f)); if (!lot.over) return { ...w, lot };
  const out: Week = { ...w, lot, taken: { ...w.taken, [f.id]: { who: lot.over, price: lot.price, drops: lot.drops } } }; if (lot.over !== 'me') return out;
  const d = lot.drops.old, tail = Object.keys(f.seen).length === 0 && d !== undefined && lot.price <= next(next(next(d))); return { ...out, won: f.id, paid: lot.price * f.kg, shadow: w.shadow + (tail ? 1 : 0) };
}
/** 競り終えた魚の次へ。買ったら包丁へ、買わなければ次の魚へ */
export function onward(w: Week): Week { if (w.phase !== 'bid' || !w.lot?.over) return w; if (w.won < 0) return bring(w, w.at + 1); return { ...rest(w), phase: 'cut', lot: null }; }
/** 買ったあとの魚も、残りの人で競られる */
function rest(w: Week): Week { let g = w; for (let i = w.at + 1; i < w.fish.length; i++) { const b = bring({ ...g, won: -1 }, i); let l = b.lot!; while (!l.over) l = call(l, false); g = { ...g, taken: { ...g.taken, [i]: { who: l.over, price: l.price, drops: l.drops } } }; } return g; }
/* ---- 四つ割り ---- */
export function cut(w: Week, off: number): Week { if (w.phase !== 'cut') return w; const o = [...w.off, clamp(off)]; return { ...w, off: o, phase: o.length >= CUTS ? 'open' : 'cut' }; }
export const toSell = (w: Week): Week => (w.phase === 'open' ? { ...w, phase: 'sell' } : w);
/* ---- 売る ---- */
/** これより焼けていれば、店に言うか黙るかを選ぶ */
export const BURNT = 0.2;
/** これより焼けていれば、切り口を見れば誰にでも分かる。黙っていても通らない */
export const PLAIN = 0.6;
export const canHide = (t: Truth) => t.burn >= BURNT && t.burn < PLAIN;
export const told = (t: Truth, hid: boolean): Truth => (hid ? { ...t, burn: 0.03 } : t);
export const left = (w: Week): Part[] => { const a: Part[] = ['back', 'back', 'belly', 'belly']; for (const s of w.sales) a.splice(a.indexOf(s.part), 1); return a; };
export const quote = (w: Week, p: Part, s: Shop, hid: boolean) => { const f = wonFish(w)!; return price(s, p, told(f.truth, hid && canHide(f.truth)), f.kg, w.sales, w.orders, w.trust, skill(w)); };
export function sell(w: Week, p: Part, s: Shop, hide = false): Week {
  const f = wonFish(w); if (w.phase !== 'sell' || !f || !left(w).includes(p)) return w; const hid = hide && canHide(f.truth), yen = quote(w, p, s, hid), k = w.orders.findIndex((o) => o.taken && !o.done && o.shop === s && o.part === p && meets(o, told(f.truth, hid)));
  const n: Week = { ...w, orders: w.orders.map((o, i) => (i === k ? { ...o, done: true } : o)), sales: [...w.sales, { part: p, shop: s, yen, hid, kept: k >= 0 }], hidden: hid && !w.hidden.includes(s) ? [...w.hidden, s] : w.hidden }; return left(n).length ? n : settle(n);
}
/* ---- 締め ---- */
export const income = (w: Week) => w.sales.reduce((a, s) => a + s.yen, 0);
export const profit = (w: Week) => (w.won < 0 ? -IDLE : income(w) - w.paid - COST);
/** 付き合いの動き。約束を果たす・破る、焼けを正直に言う */
export function warmed(w: Week): Trust { const t = { ...w.trust }, f = wonFish(w); for (const s of SHOPS) { const mine = w.sales.filter((x) => x.shop === s); let d = mine.length ? 0.1 : 0; for (const o of w.orders) if (o.shop === s && o.taken) d += o.done ? 0.5 : -0.6; if (f && f.truth.burn >= BURNT && mine.some((x) => !x.hid)) d += 0.25; t[s] = clamp(t[s] + d, 0, 5); } return t; }
function settle(w: Week): Week {
  const yen = profit(w), a = w.won < 0 ? null : account(w), trust = warmed(w), m = mindsOf(w); return { ...w, phase: 'why', cash: w.cash + yen, trust, tricks: a?.trick && !w.tricks.includes(a.trick) ? [...w.tricks, a.trick] : w.tricks, said: [...w.said, ...w.heard.map((who) => ({ day: w.day, who, says: m[who].says, need: m[who].need }))], past: [...w.past, { day: w.day, yen, bought: w.won >= 0, account: a, trust }] };
}
/** 翌朝へ。黙って売った焼けは、店によっては知れる */
export function tomorrow(w: Week): Week {
  if (w.phase !== 'why') return w; const r = dice(w.seed * 71 + w.day * 97 + 1), trust = { ...w.trust }, news: Week['news'] = []; let cash = w.cash; for (const o of w.orders) if (o.taken) news.push({ shop: o.shop, kind: o.done ? 'kept' : 'missed' });
  for (const s of w.hidden) { const y = r(); if (y < KEEN[s]) { news.push({ shop: s, kind: 'found' }); trust[s] = Math.max(0, trust[s] - SOUR); cash -= Math.round(w.sales.filter((x) => x.shop === s && x.hid).reduce((a, x) => a + x.yen, 0) * SORRY / 100) * 100; } }
  const n: Week = { ...w, trust, news, cash, hidden: [] }; return w.day >= LAST ? { ...n, phase: 'end' } : dawn({ ...n, day: w.day + 1 });
}
/** 騙される条件のうち、この魚に当てはまるもの */
export const doubts = (f: Fish) => TRICKS.filter((k) => suspect(f, k));
export const unseen = (f: Fish) => LOOKS.filter((l) => !f.seen[l]);
