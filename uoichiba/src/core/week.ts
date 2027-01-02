/** 夏と秋、それぞれ十四日の進み。画面はこの関数を通してだけ状態を変える。状態は丸ごと JSON にでき、同じ種と同じ手順なら必ず同じ結果になる */
import { call, next, open, type Lot } from './auction';
import { dream, mean, peril, type Dream, type Sight, type Word } from './belief';
import { AUTUMN, EVENING_FROM, GRUDGE_FROM, LAST, SUMMER, dayOf, endOf, winter } from './days';
import { COST, IDLE, LOOKS, TRICKS, landing, loin, look, skillOf, suspect, type Fish, type Look, type Part, type Trick, type Truth } from './fish';
import * as G from './guji';
import * as H from './hamo';
import * as Z from './hatsu';
import { feastOf, suits, GIFT, PROUD, SHAME, type Feast } from './ryotei';
import { EYED, RIVALS, capOf, foes, fundsOf, minds, type Mind, type Need, type Rival } from './rivals';
import { dice } from './rng';
import { KEEN, SHOPS, SORRY, SOUR, bestSale, meets, newTrust, ordersOf, priceKg, type Order, type Sale, type Shop, type Trust } from './shops';
import { clamp } from './vec';
import { account, type Account } from './why';

/** 注文、下見、競り、包丁、身を見る、売る、振り返り、夕方の店、終わり */
export type Phase = 'order' | 'look' | 'bid' | 'cut' | 'open' | 'sell' | 'why' | 'shop' | 'end';
export const VERSION = 5;
/** 元手と、市場の掛けで買える額 */
export const PURSE = 800000, CREDIT = 300000;
/** 手元が尽きたとき、老舗が立て替えて残してくれる額 */
export const MERCY = 200000;
/** 二本目にかかる氷・運び */
export const COST2 = 22000;
/** 店に足せる物 */
export type Up = 'cold' | 'second' | 'tank' | 'helper';
export const UPS: readonly Up[] = ['helper', 'cold', 'tank', 'second'];
export const PRICE: Record<Up, number> = { helper: 250000, cold: 200000, tank: 120000, second: 300000 };
/** 冷蔵庫に入る丁の数と、置ける日数 */
export const SHELF = 4, KEEP = 2;
/** 売り物の一つ。四つ割りの一丁か、骨を切ったハモの一籠 */
export interface Item { no: number; part: Part | 'hamo' | 'guji'; t: Truth; kg: number; age: number; /** その朝の何番の魚か。昨日までの物は -1 */ fish: number; /** ハモの骨切りの出来。グジなら身のよさ */ fine: number; /** 塩をしたグジ */ salt?: boolean }
export interface Haul { id: number; /** 自分が払った分 */ paid: number; /** 組んで半分ずつにした相手 */ half?: Rival; off: number[]; account: Account | null }
/** 人との取り決め。一朝に一つだけ。譲る、組む、貸しを使って、今朝は手を出さずにいてもらう。ok は、相手がうなずいたか */
export type Pact = 'yield' | 'pair' | 'call';
export interface Deal { kind: Pact; who: Rival; fish: number; ok: boolean; /** 組んだ相手の、正直な見立て */ est: Truth | null; /** 老舗の乗り合い */ ride?: boolean; /** 譲った魚が、貸しになったか。競りのあとで決まる */ won: boolean | null }
export interface Said { day: number; who: Rival; says: Need; need: Need }
export interface Past { day: number; yen: number; bought: boolean; result: number; main: string | null }
export interface Week {
  v: number; seed: number; day: number; phase: Phase; cash: number; trust: Trust; orders: Order[]; fish: Fish[]; /** 下見の残りの刻 */ time: number; heard: Rival[]; watched: Rival[]; /** 自分で決めた付け値。丸のまま一キロ */ caps: Record<number, number>;
  at: number; lot: Lot | null; taken: Record<number, { who: 'me' | Rival | 'none'; price: number; drops: Lot['drops'] }>; /** 今朝買った魚 */ haul: Haul[]; /** いま包丁を入れている魚 */ cur: number; items: Item[]; sales: Sale[]; /** 今日冷蔵庫へ入れた物の、見込みの値 */ kept: { no: number; fish: number; yen: number }[]; serial: number;
  tank: number; /** 今朝ハモに払った額 */ spent: number; ups: Up[]; /** 老舗への借り */ owed: number; /** この季節のうちに、借りを返しきったか */ freed: boolean; /** 恨みが残る日数 */ sore: Record<Rival, number>; /** 夕方に挨拶へ行った先 */ visit: Shop[]; /** 挨拶で聞いた、今朝の人の都合 */ tip: { who: Rival; need: Need } | null;
  /** 人ごとの貸し 0〜2。譲るとでき、組むか、手を引いてもらうと減る。恨みとは、どちらか片方だけ */ favor: Record<Rival, number>; deal: Deal | null; /** 開けた紙の控え */ slips: G.Slip[]; feast: Feast | null; /** 料亭の注文を果たした数 */ feasts: number;
  /** 初競りの支度。約束、噂の数、当日の組み方、結び */ pledges: Z.Pledge[]; rumor: Record<Rival, number>; ring: Z.Ring; close: Z.Close | null; /** 初競りで、一度でも手を上げたか */ tried: boolean;
  /** うまく切れた魚の数。三本で、手伝いに任せられる */ neat: number; shadow: number; tricks: Trick[]; said: Said[]; past: Past[]; hidden: { shop: Shop; yen: number }[]; news: News[];
}
export type News = { kind: 'found' | 'kept' | 'missed'; shop: Shop } | { kind: 'owed' | 'free' | 'faded' | 'rotten'; n: number } | { kind: 'favor' | 'eased' | 'vain'; who: Rival } | { kind: 'feast' | 'shamed' | 'cold'; n: 0 };
export const CUTS = 3;
const calm = (): Record<Rival, number> => ({ old: 0, sushi: 0, rookie: 0, big: 0 }), has = (w: Week, u: Up) => w.ups.includes(u);
function dawn(w: Week): Week { const d = dayOf(w.day), ask = feastOf(w.seed, w.day); return { ...w, deal: null, feast: ask ?? (w.feast && w.feast.due >= w.day ? w.feast : null), phase: 'order', orders: ordersOf(w.seed, w.day, w.trust), fish: landing(w.seed, w.day), time: d.time + (has(w, 'helper') ? 1 : 0), heard: [], watched: [], caps: {}, at: 0, lot: null, taken: {}, haul: [], cur: 0, sales: [], kept: [], spent: 0, visit: [] }; }
export const begin = (seed: number): Week => dawn({ v: VERSION, seed, day: 1, phase: 'order', cash: PURSE, trust: newTrust(), orders: [], fish: [], time: 0, heard: [], watched: [], caps: {}, at: 0, lot: null, taken: {}, haul: [], cur: 0, items: [], sales: [], kept: [], serial: 1, tank: 0, spent: 0, ups: [], owed: 0, freed: false, sore: calm(), favor: calm(), deal: null, slips: [], feast: null, feasts: 0, pledges: [], rumor: calm(), ring: Z.ring(), close: null, tried: false, visit: [], tip: null, neat: 0, shadow: 0, tricks: [], said: [], past: [], hidden: [], news: [] });
/** ある日の朝から始め直す。古い版の保存を引き継ぐのに使う */
export const from = (seed: number, day: number, keep: Partial<Pick<Week, 'cash' | 'trust' | 'tricks' | 'said' | 'past' | 'shadow' | 'ups' | 'owed' | 'tank' | 'sore'>>): Week => dawn({ ...begin(seed), ...keep, day });
/** 夏を終えた人の秋。金・借り・足した物・付き合い・目利き帳を持ち越す。恨みは、ふた月のうちに薄れる。料亭の仕事に要るので、冷蔵庫が無い人には割烹が古いのを譲ってくれる */
export function toAutumn(w: Week): Week { if (w.phase !== 'end' || w.day !== SUMMER) return w; const cold = !has(w, 'cold'); return heir(dawn({ ...w, day: SUMMER + 1, freed: false, tank: 0, items: [], tip: null, hidden: [], orders: [], sore: calm(), ups: cold ? [...w.ups, 'cold'] : w.ups, news: cold ? [{ kind: 'cold', n: 0 }] : [] })); }
/** 秋から始める人。中くらいの夏を過ごした元手（試算の目分量の遊び手の、真ん中あたり） */
export const START = { cash: 1100000, ups: ['helper', 'cold'] as Up[], tricks: ['patch'] as Trick[], neat: 3 };
/** 先代が老舗に残した貸し。初めの一つ */
const heir = (w: Week): Week => ({ ...w, favor: { ...w.favor, old: w.owed > 0 ? 0 : 1 } });
export const beginAutumn = (seed: number): Week => heir(dawn({ ...begin(seed), ...START, day: SUMMER + 1 }));
/** 秋を終えた人の冬。すべてを持ち越す。貸しも、そのまま */
export function toWinter(w: Week): Week { if (w.phase !== 'end' || w.day !== AUTUMN) return w; return dawn({ ...w, day: AUTUMN + 1, freed: false, items: [], tip: null, hidden: [], orders: [], sore: calm(), news: [] }); }
/** 冬から始める人。中くらいの秋を過ごした元手 */
export const START3 = { cash: 1900000, ups: ['helper', 'cold', 'tank', 'second'] as Up[], tricks: ['ice', 'patch'] as Trick[], neat: 3, trust: { sushi: 2.5, kappo: 2.5, shokudo: 2.5, shidashi: 2.5 } };
export const beginWinter = (seed: number): Week => heir(dawn({ ...begin(seed), ...START3, day: AUTUMN + 1 }));
export const mindsOf = (w: Week): Record<Rival, Mind> => minds(w.fish, w.seed, w.day);
/** 約束してくれた店から、買えたときに入る金 */
export const pledged = (w: Week) => w.pledges.slice(0, loinsOf(w)).reduce((a, p) => a + p.yen, 0);
/** 初競りで、手元に残る身の数 */
export const loinsOf = (w: Week) => (w.ring.mates.length ? 2 : 4);
export const power = (w: Week) => Math.max(0, w.cash) + (dayOf(w.day).hatsu ? Z.TAB + pledged(w) : CREDIT) - w.haul.reduce((a, h) => a + h.paid, 0);
/** 組んだ魚、譲った魚、貸しで降りてもらった魚。無ければ -1 */
export const pactOn = (w: Week, k: Pact) => (w.deal?.kind === k && w.deal.ok ? w.deal.fish : -1);
export const shareOf = (w: Week, f: Fish) => (dayOf(w.day).hatsu ? Z.SHARE[w.ring.mates.length]! : pactOn(w, 'pair') === f.id ? 0.5 : 1);
/** 乗り合いの魚は、老舗が先に払ってくれる。自分の分は、売ってから渡す */
export const fronted = (w: Week, f: Fish) => pactOn(w, 'pair') === f.id && !!w.deal!.ride;
export const canPay = (w: Week, yen: number, f: Fish) => (fronted(w, f) || yen * f.kg * shareOf(w, f) <= power(w)) && claimed(w) !== f.id && pactOn(w, 'yield') !== f.id && !w.ring.back;
export const fishOf = (w: Week, h: Haul) => w.fish[h.id]!;
export const wonFish = (w: Week) => (w.haul[w.cur] ? w.fish[w.haul[w.cur]!.id] : undefined);
export const limitOf = (w: Week) => (has(w, 'second') ? 2 : 1);
export const skill = (off: readonly number[]) => (off.length ? skillOf(off.reduce((a, b) => a + b, 0) / off.length) : 1);
/** 借りがある間、老舗が先に取る魚。あの人が一番いいと見た一本 */
export function claimed(w: Week): number { if (w.owed <= 0 || w.fish.length < 3) return -1; const f = w.fish, m = mindsOf(w).old; return f.reduce((b, x) => (m.est[x.id]!.fat - m.est[x.id]!.burn * 1.4 > m.est[b]!.fat - m.est[b]!.burn * 1.4 ? x.id : b), 0); }
/** 眺めて知った、その魚への様子 */
export const sightsOf = (w: Week, f: Fish): Sight[] => { const m = mindsOf(w); return w.watched.map((who) => ({ who, nod: m[who].nods[f.id]! })); };
/** 自分の見立て。札と手がかりと、眺めた様子から */
export const readOf = (w: Week, f: Fish, n = 300) => dream(f, w.day, w.orders, w.trust, w.tricks, n, sightsOf(w, f), wordOn(w, f), shareOf(w, f) < 1);
export const wordOn = (w: Week, f: Fish): Word | null => (pactOn(w, 'pair') === f.id && w.deal!.est ? { who: w.deal!.who, est: w.deal!.est } : null);

/* ---- 朝の支度 ---- */
export const take = (w: Week, i: number, on: boolean): Week => (w.phase === 'order' ? { ...w, orders: w.orders.map((o, k) => (k === i ? { ...o, taken: on } : o)) } : w);
export const toLook = (w: Week): Week => (w.phase === 'order' && !dayOf(w.day).shut ? { ...w, phase: 'look' } : w);
/** 市場が休みの朝。そのまま店を回る */
export const toRest = (w: Week): Week => (w.phase === 'order' && dayOf(w.day).shut ? { ...w, phase: 'shop', news: [], past: [...w.past, { day: w.day, yen: 0, bought: false, result: 0, main: null }] } : w);
/* ---- 下見 ---- */
export function inspect(w: Week, id: number, at: Look): Week { const f = w.fish[id]; if (w.phase !== 'look' || !f || f.seen[at] || w.time <= 0) return w; return { ...w, time: w.time - 1, fish: w.fish.map((x) => (x.id === id ? { ...x, seen: { ...x.seen, [at]: look(x, at, w.seed, w.day) } } : x)) }; }
/** 競り相手のそばへ行く。一刻で、どの魚にどんな顔をしたかと、今日どれだけ要るかの口ぶりが分かる。恨んでいる人は、口をきいてくれない */
export const visitRival = (w: Week, r: Rival): Week => (w.phase === 'look' && w.time > 0 && dayOf(w.day).watch && !w.watched.includes(r) ? { ...w, time: w.time - 1, watched: [...w.watched, r], heard: w.sore[r] ? w.heard : [...w.heard, r], rumor: hear(w, r) } : w);
/** 冬は、そばへ行くたびに、初競りの噂が一つ増える */
const hear = (w: Week, r: Rival): Week['rumor'] => (winter(w.day) ? { ...w.rumor, [r]: Math.min(Z.FULL, w.rumor[r] + 1) } : w.rumor);
export const setCap = (w: Week, id: number, yen: number): Week => (w.phase === 'look' || w.phase === 'bid' ? { ...w, caps: { ...w.caps, [id]: Math.max(0, yen) } } : w);
export const tankSize = (w: Week) => (has(w, 'tank') ? H.WIDE : H.TANK);
/** 活けのハモを籠で買う。その朝のうちなら、同じ値で戻せる */
export function buyHamo(w: Week, n: 1 | -1): Week { const c = H.cost(w.day) * n; if (w.phase !== 'look' || !H.open(w.day) || w.tank + n > tankSize(w) || (n < 0 && w.spent <= 0) || w.cash - c < 0) return w; return { ...w, tank: w.tank + n, cash: w.cash - c, spent: w.spent + c }; }
/* ---- グジの入札 ---- */
export const boxOf = (w: Week) => G.boxOf(w.seed, w.day);
export const slipToday = (w: Week) => w.slips.find((s) => s.day === w.day);
/** 紙を入れて、開ける。0 なら、書かずに見ているだけ */
export function tender(w: Week, yen: number): Week {
  if (w.phase !== 'look' || !G.open(w.day) || slipToday(w) || yen > w.cash) return w; const b = boxOf(w), bids: G.Slip['bids'] = G.slipsOf(w.seed, w.day, b, mindsOf(w), w.slips.at(-1) ?? null); if (yen > 0) bids.me = yen; const { who, price } = G.judge(bids), slips = [...w.slips, { day: w.day, size: b.size, seem: G.seem(b), bids, who, price }].slice(-6); if (who !== 'me') return { ...w, slips };
  return { ...w, slips, cash: w.cash - price, spent: w.spent + price, serial: w.serial + G.COUNT, items: [...w.items, ...Array.from({ length: G.COUNT }, (_, i): Item => ({ no: w.serial + i, part: 'guji', t: { fat: 0, hue: 0, burn: 0 }, kg: G.SIZE[b.size], age: 0, fish: -1, fine: b.good }))] };
}
/* ---- 人との取り決め ---- */
/** いまこの人と、話ができるか。そばへ行った人とだけ。一朝に一つ */
export const canTalk = (w: Week, r: Rival) => w.phase === 'look' && !w.deal && r !== 'big' && !dayOf(w.day).hatsu && (ride(w, r) || (dayOf(w.day).deals && w.watched.includes(r)));
/** 乗り合い。借りがあるか、手元が一本分に届かない朝は、老舗が自分から声をかけてくれる。貸しも要らず、断られず、そばへ行く刻も要らない */
export const RIDE_FROM = 8, ENOUGH = 800000;
export const ride = (w: Week, r: Rival = 'old') => r === 'old' && w.day >= RIDE_FROM && w.fish.length > 0 && !dayOf(w.day).hatsu && (w.owed > 0 || power(w) < ENOUGH);
export const canDeal = (w: Week, k: Pact, r: Rival) => canTalk(w, r) && (k === 'pair' && ride(w, r) ? true : !dayOf(w.day).deals || !w.watched.includes(r) ? false : k === 'yield' ? true : w.favor[r] > 0 && (k === 'call' || w.owed <= 0 || r === 'old'));
/** 譲られた人は、その魚を本気で取りに行く */
export const EAGER = 1.18;
/** 組むのも、手を引いてもらうのも、貸しを一つ使う。譲れば貸しができる。組めるのは、相手に少しでも要る気があるときだけ。要らない人に持ちかけると、断られてその朝の話は終わる（貸しは減らない） */
export function deal(w: Week, k: Pact, r: Rival, id: number): Week {
  const f = w.fish[id]; if (!f || !canDeal(w, k, r) || (k !== 'call' && claimed(w) === id)) return w; const m = mindsOf(w)[r], free = k === 'pair' && ride(w, r), ok = k !== 'pair' || free || m.need > 0;
  return { ...w, deal: { kind: k, who: r, fish: id, ok, est: k === 'pair' && ok ? m.est[id]! : null, won: null, ...(free ? { ride: true } : {}) }, favor: k === 'call' || (k === 'pair' && ok && !free) ? { ...w.favor, [r]: w.favor[r] - 1 } : w.favor };
}
/** 大店の、いま残っている金 */
export const purseOf = (w: Week) => fundsOf(w.seed, w.day) - Object.entries(w.taken).reduce((a, [i, t]) => a + (t.who === 'big' ? t.price * w.fish[Number(i)]!.kg : 0), 0);
/* ---- 初競りの支度 ---- */
/** 当日、貸しを使って人に頼む。手を引いてもらうか、組むか。合わせて二人まで。借りがあれば、組めるのは老舗だけ（貸しは要らない） */
export const canAsk = (w: Week, k: 'call' | 'pair', r: Rival) => w.phase === 'look' && dayOf(w.day).hatsu && r !== 'big' && !w.ring.back && w.ring.calls.length + w.ring.mates.length < Z.HANDS && !w.ring.calls.includes(r) && !w.ring.mates.includes(r) && (k === 'pair' && w.owed > 0 ? r === 'old' : w.favor[r] > 0);
export function ask(w: Week, k: 'call' | 'pair', r: Rival): Week { if (!canAsk(w, k, r)) return w; const free = k === 'pair' && w.owed > 0; return { ...w, favor: free ? w.favor : { ...w.favor, [r]: w.favor[r] - 1 }, ring: k === 'call' ? { ...w.ring, calls: [...w.ring.calls, r] } : { ...w.ring, mates: [...w.ring.mates, r] } }; }
/** 自分は降りて、誰かを後押しする。人に頼んだ後では、できない */
export const canBack = (w: Week, r: Rival) => w.phase === 'look' && dayOf(w.day).hatsu && r !== 'big' && !w.ring.back && !w.ring.calls.length && !w.ring.mates.length && !w.sore[r];
export const back = (w: Week, r: Rival): Week => (canBack(w, r) ? { ...w, ring: { ...w.ring, back: r } } : w);
/** 挨拶に寄った店に、初競りの一丁を約束する */
export const canPledge = (w: Week, s: Shop) => w.phase === 'shop' && w.day >= Z.PLEDGE_FROM && w.day < LAST && w.visit.includes(s) && w.trust[s] >= Z.TRUSTED && !w.pledges.some((p) => p.shop === s);
export const pledge = (w: Week, s: Shop): Week => (canPledge(w, s) ? { ...w, pledges: [...w.pledges, { shop: s, yen: Z.pledgeYen(w.trust[s]) }].sort((a, b) => b.yen - a.yen) } : w);
/** 約束の店に、まだ渡していないか */
export const owing = (w: Week, s: Shop) => (dayOf(w.day).hatsu && w.haul.length && !w.sales.some((x) => x.shop === s) ? w.pledges.find((p) => p.shop === s) : undefined);
/* ---- 競り ---- */
export const baited = (w: Week, f: Fish) => w.shadow >= 2 && Object.keys(f.seen).length === 0;
function bring(w: Week, i: number): Week {
  const f = w.fish[i]; if (!f) return bench({ ...w, at: i, lot: null }); const m = mindsOf(w), looks = Object.keys(f.seen).length;
  const limit = Object.fromEntries(foes(w.day).map((r) => [r, capOf(r, m[r], f, w.seed, w.day, { looks, bought: Object.values(w.taken).some((t) => t.who === r), trap: baited(w, f), sore: w.sore[r] > 0, funds: purseOf(w) })])) as Lot['limit']; if (dayOf(w.day).hatsu) { for (const r of foes(w.day)) { limit[r] = (Z.willOf(w.seed, r) / f.kg) * (w.ring.back === r ? Z.PUSHED : 1); if (w.ring.calls.includes(r) || w.ring.mates.includes(r)) delete limit[r]; } }
  if (w.deal?.ok && (w.deal.kind === 'call' || pactOn(w, 'pair') === i)) delete limit[w.deal.who]; if (pactOn(w, 'yield') === i && w.deal) limit[w.deal.who]! *= EAGER;
  if (claimed(w) === i) limit.old! *= 1.5; return { ...w, phase: 'bid', at: i, lot: open(f, limit, dayOf(w.day).storm) };
}
export const toBid = (w: Week): Week => { if (w.phase !== 'look') return w; if (G.open(w.day) && !slipToday(w)) w = tender(w, 0); return bring(w, 0); };
export function bid(w: Week, me: boolean): Week {
  if (w.phase !== 'bid' || !w.lot || w.lot.over) return w; const f = w.fish[w.at]!, was = w.lot, lot = call(was, me && canPay(w, was.price, f)); if (me && dayOf(w.day).hatsu && !w.tried) w = { ...w, tried: true }; if (!lot.over) return { ...w, lot };
  const out: Week = { ...w, lot, taken: { ...w.taken, [f.id]: { who: lot.over, price: lot.price, drops: lot.drops } } }; if (lot.over !== 'me') return out;
  const d = lot.drops.old, tail = Object.keys(f.seen).length === 0 && d !== undefined && lot.price <= next(next(next(d))), m = mindsOf(w), sore = { ...w.sore }; const favor = { ...w.favor }, half = pactOn(w, 'pair') === f.id ? w.deal!.who : w.ring.mates[0]; if (w.day >= GRUDGE_FROM && !dayOf(w.day).hatsu) for (const r of EYED) if (r !== half && lot.drops[r] === lot.price && m[r].need === 2 && !(w.deal?.kind === 'call' && w.deal.who === r)) { if (favor[r] > 0) favor[r]--; else sore[r] = 3; }
  return { ...out, haul: [...w.haul, { id: f.id, paid: Math.round(lot.price * f.kg * shareOf(w, f)), ...(half ? { half } : {}), off: [], account: null }], shadow: w.shadow + (tail ? 1 : 0), sore, favor };
}
/** 競り終えた魚の次へ。組んだ一本は、買える本数に数えない。買える本数を買ったら、残りは相手どうしで競られる */
export function onward(w: Week): Week {
  if (w.phase !== 'bid' || !w.lot?.over) return w; let g = w, i = w.at + 1; const full = w.haul.filter((h) => !h.half).length >= limitOf(w), mine = pactOn(w, 'pair');
  for (; full && i < w.fish.length && i !== mine; i++) { let l = bring(g, i).lot!; while (!l.over) l = call(l, false); g = { ...g, taken: { ...g.taken, [i]: { who: l.over, price: l.price, drops: l.drops } } }; } return i < w.fish.length ? bring(g, i) : bench({ ...g, lot: null });
}
/** 作業場へ。魚があれば包丁へ、売り物だけなら売り場へ、何も無ければ締めへ */
const bench = (w: Week): Week => (w.haul[w.cur] ? { ...w, phase: 'cut' } : stocked(w) ? { ...w, phase: 'sell' } : settle(w));
const stocked = (w: Week) => w.items.length > 0 || (w.tank > 0 && H.open(w.day));
/* ---- 四つ割り ---- */
export function cut(w: Week, off: number): Week {
  if (w.phase !== 'cut') return w; const h = w.haul[w.cur]!, o = [...h.off, clamp(off)], haul = w.haul.map((x, i) => (i === w.cur ? { ...x, off: o } : x)); if (o.length < CUTS) return { ...w, haul };
  const f = fishOf(w, h), s = skill(o), parts: Part[] = h.half ? ['back', 'belly'] : ['back', 'back', 'belly', 'belly'], items = parts.map((part, i): Item => ({ no: w.serial + i, part, t: f.truth, kg: loin(f.kg, part, s), age: 0, fish: f.id, fine: 0 })); return { ...w, haul, items: [...w.items, ...items], serial: w.serial + parts.length, neat: w.neat + (s >= 0.965 ? 1 : 0), phase: 'open' };
}
/** 三本うまく切れたら、包丁を手伝いに任せられる。出来は並 */
export const DEFT = 3, PLAINLY = 0.25;
export const canLeave = (w: Week) => w.phase === 'cut' && w.neat >= DEFT && w.haul[w.cur]!.off.length === 0;
export function leave(w: Week): Week { if (!canLeave(w)) return w; const was = w.neat; for (let i = 0; i < CUTS; i++) w = cut(w, PLAINLY); return { ...w, neat: was }; }
/** 身を見終えた。二本目があればもう一度包丁へ */
export const toSell = (w: Week): Week => (w.phase === 'open' ? bench({ ...w, cur: w.cur + 1 }) : w);
/* ---- 売る ---- */
export const BURNT = 0.2;
/** これより焼けていれば、切り口を見れば誰にでも分かる。黙っていても通らない */
export const PLAIN = 0.6;
export const canHide = (t: Truth) => t.burn >= BURNT && t.burn < PLAIN;
/** 寝かせた身。色は褪せ、脂は少し回る */
export const aged = (x: Item): Truth => ({ fat: clamp(x.t.fat + 0.04 * x.age), hue: clamp(x.t.hue - 0.12 * x.age), burn: x.t.burn });
export const told = (t: Truth, hid: boolean): Truth => (hid && canHide(t) ? { ...t, burn: 0.03 } : t);
export const quote = (w: Week, x: Item, s: Shop, hid = false): number => owing(w, s)?.yen ?? (x.part === 'hamo' ? H.fetch(s, w.day, x.fine, w.sales.filter((k) => k.part === 'hamo' && k.shop === s).length, w.trust) : x.part === 'guji' ? G.fetch(s, w.day, x.fine, x.kg, !!x.salt && x.age > 0, w.sales.filter((k) => k.part === 'guji' && k.shop === s).length, w.trust) : priceKg(s, x.part, told(aged(x), hid), x.kg, w.sales, w.orders, w.trust));
/** マグロの身か */
export const loinOf = (x: { part: string }) => x.part === 'back' || x.part === 'belly';
export function sell(w: Week, no: number, s: Shop, hide = false): Week {
  const x = w.items.find((i) => i.no === no); if (w.phase !== 'sell' || !x) return w; const hid = hide && loinOf(x) && canHide(aged(x)), yen = quote(w, x, s, hid), k = !loinOf(x) ? -1 : w.orders.findIndex((o) => o.taken && !o.done && o.shop === s && o.part === x.part && meets(o, told(aged(x), hid)));
  return shut({ ...w, cash: w.cash + yen, orders: w.orders.map((o, i) => (i === k ? { ...o, done: true } : o)), items: w.items.filter((i) => i !== x), sales: [...w.sales, { part: x.part, shop: s, yen, hid, kept: k >= 0, fish: x.fish }], hidden: hid ? [...w.hidden, { shop: s, yen }] : w.hidden });
}
/** 骨を切って、売れる形にする。n 籠ぶん同じ出来 */
export function bone(w: Week, n: number, fine: number): Week { const k = Math.min(n, w.tank); if (w.phase !== 'sell' || k <= 0 || !H.open(w.day)) return w; return { ...w, tank: w.tank - k, serial: w.serial + k, items: [...w.items, ...Array.from({ length: k }, (_, i): Item => ({ no: w.serial + i, part: 'hamo', t: { fat: 0, hue: 0, burn: 0 }, kg: 4, age: 0, fish: -1, fine: clamp(fine) }))] }; }
/** 冷蔵庫へ。いま注文なしで一番高く売れる値の九割を、見込みの値とする */
/** 次が初競りなら、六日あく。寝かせた身も、塩をした物も、持ち越せない */
export const gap = (w: Week) => w.day < LAST && dayOf(w.day + 1).hatsu;
export const canKeep = (w: Week, x: Item) => w.day < endOf(w.day) && !gap(w) && has(w, 'cold') && loinOf(x) && x.age < KEEP && shelved(w) < SHELF;
/** 冷蔵庫に入れた丁の数。塩をしたグジは数えない */
export const shelved = (w: Week) => w.kept.filter((k) => loinOf(w.items.find((x) => x.no === k.no) ?? { part: '' })).length;
export function keep(w: Week, no: number): Week { const x = w.items.find((i) => i.no === no); if (w.phase !== 'sell' || !x || !canKeep(w, x) || w.kept.some((k) => k.no === no)) return w; const yen = Math.round((Math.max(...SHOPS.map((s) => priceKg(s, x.part as Part, aged(x), x.kg, [], [], w.trust))) * 0.9) / 100) * 100; return shut({ ...w, kept: [...w.kept, { no, fish: x.fish, yen }] }); }
/** グジに塩をして、一晩おく。市場が無い日をまたいでもよい */
export const canSalt = (w: Week, x: Item) => w.phase === 'sell' && x.part === 'guji' && !x.salt && w.day < endOf(w.day) && !gap(w) && !w.kept.some((k) => k.no === x.no);
export function salt(w: Week, no: number): Week { const x = w.items.find((i) => i.no === no); if (!x || !canSalt(w, x)) return w; return shut({ ...w, items: w.items.map((i) => (i === x ? { ...x, salt: true } : i)), kept: [...w.kept, { no, fish: -1, yen: 0 }] }); }
/** 料亭へ届ける */
export const canServe = (w: Week, x: Item) => w.phase === 'sell' && !!w.feast && suits(w.feast, w.day, x, aged(x));
export const giftOf = (w: Week, x: Item) => Math.round((Math.max(...SHOPS.map((s) => (x.part === 'guji' ? G.fetch(s, w.day, x.fine, x.kg, true, 0, w.trust) : priceKg(s, x.part as Part, aged(x), x.kg, [], [], w.trust)))) * GIFT) / 100) * 100;
export function serve(w: Week, no: number): Week { const x = w.items.find((i) => i.no === no); if (!x || !canServe(w, x)) return w; const yen = giftOf(w, x); return shut({ ...w, cash: w.cash + yen, feast: { ...w.feast!, done: true }, feasts: w.feasts + 1, items: w.items.filter((i) => i !== x), sales: [...w.sales, { part: x.part, shop: 'ryotei', yen, hid: false, kept: true, fish: x.fish }] }); }
export const takeFeast = (w: Week, on: boolean): Week => (w.phase === 'order' && w.feast?.ask === w.day ? { ...w, feast: { ...w.feast, taken: on } } : w);
/** 残りを一つずつ、いちばん高い店へ。焼けは正直に言う */
export function sellAll(w: Week): Week { for (let n = 0; n < 40 && w.phase === 'sell' && loose(w).length; n++) { let b = -1, no = -1, to: Shop = 'shokudo'; for (const x of loose(w)) for (const s of SHOPS) { const y = quote(w, x, s); if (y > b) { b = y; no = x.no; to = s; } } w = sell(w, no, to); } return w; }
/** まだ行き先の決まっていない物 */
export const loose = (w: Week) => w.items.filter((x) => !w.kept.some((k) => k.no === x.no));
/** 売る物が無くなれば締める。生簀のハモは残しておける */
const shut = (w: Week): Week => (loose(w).length || (w.tank > 0 && H.open(w.day)) ? w : settle(w));
/** 生簀にハモを残したまま、店じまいにする */
export const close = (w: Week): Week => (w.phase === 'sell' && !loose(w).length ? settle(w) : w);
/* ---- 締め ---- */
export const income = (w: Week, fish?: number) => w.sales.filter((s) => fish === undefined || s.fish === fish).reduce((a, s) => a + s.yen, 0);
export const costOf = (w: Week, i: number) => (i === 0 ? COST : COST2) * (w.haul[i]?.half ? 0.5 : 1);
/** その一本の儲け。冷蔵庫に残した身は見込みで数える */
export const result = (w: Week, i: number) => { const h = w.haul[i]!; return income(w, h.id) + w.kept.filter((k) => k.fish === h.id).reduce((a, k) => a + k.yen, 0) - h.paid - costOf(w, i); };
/** 魚を買わなかった朝の場所代。借りがある間は、老舗の荷を手伝い、場所代を引いても手間賃が残る */
export const WAGE = 55000;
export const idleOf = (w: Week) => (w.owed > 0 && w.day >= RIDE_FROM ? -WAGE : IDLE);
/** 一日の、手元の金の動き */
export const profit = (w: Week) => income(w) - w.spent - (w.haul.length ? w.haul.reduce((a, h, i) => a + h.paid + costOf(w, i), 0) : (dayOf(w.day).hatsu ? 0 : idleOf(w))) + thanksOf(w);
export function warmed(w: Week): Trust { const t = { ...w.trust }; if (dayOf(w.day).hatsu) return t; for (const s of SHOPS) { const mine = w.sales.filter((x) => x.shop === s); let d = mine.length ? 0.05 : -0.03; for (const o of w.orders) if (o.shop === s && o.taken) d += o.done ? 0.35 : -0.5; if (w.haul.some((h) => fishOf(w, h).truth.burn >= BURNT && mine.some((x) => x.fish === h.id && !x.hid))) d += 0.2; t[s] = clamp(t[s] + d, 0, 5); } return t; }
/** 初競りの結び。礼と、果たせなかった約束をここで数える */
function crown(w: Week): Week {
  const got = w.haul.length > 0, b = w.ring.back, trust = { ...w.trust }; for (const p of w.pledges) if (!w.sales.some((s) => s.shop === p.shop)) trust[p.shop] = clamp(trust[p.shop] - Z.BROKEN, 0, 5);
  return { ...w, trust, cash: w.cash + thanksOf(w), close: got ? (w.ring.mates.length ? 'ring' : 'solo') : b ? 'back' : w.tried ? 'lost' : 'pass' };
}
/** 後押しした人からの礼 */
export const thanksOf = (w: Week) => (!w.ring.back ? 0 : w.taken[0]?.who === w.ring.back ? Z.THANKS : Z.NOD);
/** 譲った魚がこれより焼けていれば、貸しにはならない */
export const SOUND = 0.5;
function settle(w: Week): Week {
  if (dayOf(w.day).hatsu) w = crown(w);
  const haul = w.haul.map((h, i) => ({ ...h, account: account(w, i) })), m = mindsOf(w), tricks = [...w.tricks]; const d = w.deal, favor = { ...w.favor }, sore = { ...w.sore }; let won: boolean | null = null; if (d?.kind === 'yield') { won = m[d.who].need > 0 && w.fish[d.fish]!.truth.burn < SOUND; if (won) { if (sore[d.who] > 0) sore[d.who] = 0; else favor[d.who] = Math.min(2, favor[d.who] + (w.taken[d.fish]?.who === d.who && m[d.who].need === 2 ? 2 : 1)); } }
  for (const h of haul) if (h.account?.trick && !tricks.includes(h.account.trick)) tricks.push(h.account.trick);
  // 売上とハモの代は、その場で手元に動いている。ここで動くのは、競りの払いと場所代
  const pay = w.haul.length ? w.haul.reduce((a, h, i) => a + h.paid + costOf(w, i), 0) : dayOf(w.day).hatsu ? 0 : idleOf(w), worst = haul.map((h) => h.account).sort((a, b) => a!.real - b!.real)[0];
  return { ...w, phase: 'why', haul, favor, sore, deal: d && { ...d, won }, cash: w.cash - pay, trust: warmed(w), tricks, said: [...w.said, ...w.heard.map((who) => ({ day: w.day, who, says: m[who].says, need: m[who].need }))].slice(-30), past: [...w.past, { day: w.day, yen: profit(w), bought: w.haul.length > 0, result: haul.reduce((a, h) => a + h.account!.real, 0), main: worst?.verdict ?? null }] };
}
/* ---- 夕方の店 ---- */
/** 払いの日の払いと、借りの出入り。手元が尽きれば老舗が立て替え、もうかった日は二割ずつ返す */
function reckon(w: Week): Week { const news: News[] = []; let { cash, owed } = w; const yen = w.past.at(-1)!.yen; cash -= dayOf(w.day).due; if (owed > 0 && yen > 0 && cash > 0) { const back = Math.min(owed, cash, Math.round((yen * 0.2) / 1000) * 1000); owed -= back; cash -= back; if (owed === 0) news.push({ kind: 'free', n: 0 }); } if (cash < 0) { const lend = MERCY - cash; owed += lend; cash = MERCY; news.push({ kind: 'owed', n: lend }); } return { ...w, cash, owed, news, freed: owed > 0 ? false : w.owed > 0 || w.freed }; }
export const toShop = (w: Week): Week => { if (w.phase !== 'why') return w; const g = reckon(w); if (dayOf(w.day).hatsu) return tomorrow({ ...g, phase: 'shop' }); return w.day >= EVENING_FROM ? { ...g, phase: 'shop' } : tomorrow({ ...g, phase: 'shop' }); };
export const canBuy = (w: Week, u: Up) => w.phase === 'shop' && !has(w, u) && w.cash >= PRICE[u];
export const buy = (w: Week, u: Up): Week => (canBuy(w, u) ? { ...w, cash: w.cash - PRICE[u], ups: [...w.ups, u] } : w);
/** 借りを返す。十万円ずつか、残り全部 */
export const repay = (w: Week): Week => { const n = Math.min(w.owed, 100000); if (w.phase !== 'shop' || n <= 0 || w.cash < n) return w; return { ...w, owed: w.owed - n, cash: w.cash - n, freed: w.owed === n || w.freed }; };
/** 挨拶に行く。一晩に一軒、市場が休みの日は三軒。付き合いが温まり、競り相手の明日の都合が耳に入る */
export const GOSSIP: Record<Shop, Rival> = { sushi: 'sushi', kappo: 'old', shidashi: 'rookie', shokudo: 'old' };
export const visits = (w: Week) => (dayOf(w.day).shut ? 3 : 1);
export const canVisit = (w: Week, s: Shop) => w.phase === 'shop' && w.visit.length < visits(w) && !w.visit.includes(s);
export const call_on = (w: Week, s: Shop): Week => (canVisit(w, s) ? { ...w, visit: [...w.visit, s], trust: { ...w.trust, [s]: clamp(w.trust[s] + 0.2, 0, 5) }, rumor: winter(w.day) && w.day < LAST ? { ...w.rumor, [GOSSIP[s]]: Math.min(Z.FULL, w.rumor[GOSSIP[s]] + 1) } : w.rumor } : w);
/** 翌朝へ */
export function tomorrow(w: Week): Week {
  if (w.phase !== 'shop') return w; const r = dice(w.seed * 71 + w.day * 97 + 1), trust = { ...w.trust }, news: News[] = [...w.news]; let cash = w.cash; for (const o of w.orders) if (o.taken) news.push({ shop: o.shop, kind: o.done ? 'kept' : 'missed' });
  for (const s of SHOPS) { const mine = w.hidden.filter((h) => h.shop === s), y = r(); if (mine.length && y < KEEN[s]) { news.push({ shop: s, kind: 'found' }); trust[s] = Math.max(0, trust[s] - SOUR); cash -= Math.round((mine.reduce((a, x) => a + x.yen, 0) * SORRY) / 100) * 100; } }
  let tank = 0; for (let i = 0; i < w.tank; i++) if (r() > H.FADE) tank++; if (tank < w.tank) news.push({ kind: 'faded', n: w.tank - tank });
  const old = w.items.filter((x) => x.part !== 'hamo' && (x.part !== 'guji' || x.salt)).map((x) => ({ ...x, age: x.age + 1, fish: -1 })), items = old.filter((x) => x.age <= KEEP); if (items.length < old.length) news.push({ kind: 'rotten', n: old.length - items.length });
  if (w.deal?.kind === 'yield') news.push({ kind: w.deal.won ? (w.favor[w.deal.who] > 0 ? 'favor' : 'eased') : 'vain', who: w.deal.who }); const f = w.feast; if (f?.taken && f.due === w.day) { news.push({ kind: f.done ? 'feast' : 'shamed', n: 0 }); trust.kappo = clamp(trust.kappo + (f.done ? PROUD : -SHAME), 0, 5); }
  const sore = Object.fromEntries(RIVALS.map((k) => [k, Math.max(0, w.sore[k] - 1)])) as Week['sore'], n: Week = { ...w, trust, news, cash, tank, items, sore, hidden: [] }; if (w.day >= endOf(w.day)) return { ...n, phase: 'end' };
  const g = dawn({ ...n, day: w.day + 1 }); const from1 = w.visit.at(-1), who = from1 && !dayOf(g.day).shut && !dayOf(g.day).hatsu ? GOSSIP[from1] : null; return { ...g, tip: who ? { who, need: mindsOf(g)[who].need } : null };
}
/** 初競りで、その中身を、その値で買えたときの儲け。約束の店には決めた値で、残りは世間の値で売る */
export function gainAt(w: Week, f: Fish, x: Dream, price: number): number { const n = loinsOf(w), part = shareOf(w, f), held = Math.min(w.pledges.length, n), body = x.v * f.kg * (n / 4); return pledged(w) + body * (1 - held / n) - price * f.kg * part; }
/** 初競りの、見込みの勘定 */
export const netAt = (w: Week, f: Fish, price: number, d: readonly Dream[]) => d.reduce((a, x) => a + x.w * gainAt(w, f, x, price), 0) / (d.reduce((a, x) => a + x.w, 0) || 1);
/** この値で自分に落ちたときの、損の見込み。口ぶりを聞いた人の分は、それも入れる */
export const perilOf = (w: Week, f: Fish, price: number, d: readonly Dream[] = readOf(w, f)) => { if (dayOf(w.day).hatsu) return d.reduce((a, x) => a + (gainAt(w, f, x, price) < 0 ? x.w : 0), 0) / (d.reduce((a, x) => a + x.w, 0) || 1); const m = mindsOf(w); return peril(d, w.day, price, Object.fromEntries(w.heard.map((r) => [r, m[r].says]))); };
/** 「10回に何回は損」がその割合になる値。付け値の初めの目安に使う */
export function stakeOf(w: Week, f: Fish, p = 0.3, d: readonly Dream[] = readOf(w, f)): number { let a = 300, b = dayOf(w.day).hatsu ? 40000 : 16000; for (let i = 0; i < 11; i++) { const m = (a + b) / 2; if (perilOf(w, f, m, d) > p) b = m; else a = m; } return Math.round(a / 50) * 50; }
export const doubts = (f: Fish) => TRICKS.filter((k) => suspect(f, k));
export const unseen = (f: Fish) => LOOKS.filter((l) => !f.seen[l]);
/** 読みの真ん中の値 */
export const fair = (w: Week, f: Fish) => mean(readOf(w, f)); void bestSale;
