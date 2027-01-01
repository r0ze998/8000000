/** 店のひと月。画面に触れない。同じ種と同じ手なら、いつも同じ一日になる。金額はどれも遊びのために作った数で、当時の相場ではない */
import { bagsOf, goodOf, neat, sameDesign, thick, type Design, type Plain, type Rod } from './kumi';
import { dice } from './rng';
import { FOLK, lacking, liking, loved, traitsOf, type Kind, type Trait } from './taste';
import { own } from './tehon';
import { clamp } from './vec';
import { DAYS, MIX, closing, dayOf, weekOf } from './calendar';
import { ASKS, DEAR, EMPTY, GLAD, HUM, LIKE, NAMES, ORDERS, ROUGH, TIRED, WANT, WHO, say, visitOf, type Name } from './words';

export const VERSION = 2;
/** 作った数（円） */
export const YEN = { price: [24, 34, 46], pot: 75, start: 300, supply: 180, living: 110, late: 1.1, core: 2, bulk: 14 } as const;
/** 週ごとの家賃 */
export const RENT = [1600, 1700, 2200, 2900] as const;
export const PRICE_NAME = ['控えめ', 'ふつう', '強気'] as const;
export type Tier = 0 | 1 | 2;
export type Tool = 'shelf' | 'brazier' | 'paper' | 'twin' | 'eaves' | 'dish';
/** from は、店に並ぶ日 */
export const TOOLS: Record<Tool, { name: string; does: string; yen: number; from: number }> = {
  shelf: { name: '源さんの棚板', does: '瓶を、もう二つ並べられる', yen: 190, from: 1 }, brazier: { name: '大きな火鉢', does: '飴が冷めるまでが、四割長くなる', yen: 120, from: 1 }, paper: { name: '刷りの袋', does: '店の名が広まり、来る人が増える', yen: 160, from: 1 },
  twin: { name: '二枚刃の包丁', does: '芯が、一度に倍の十二本取れる', yen: 260, from: 8 }, eaves: { name: '軒の張り出し', does: '雨の日も、人が足を止める', yen: 240, from: 8 }, dish: { name: '味見の小皿', does: '味見を、日に二度多く勧められる', yen: 200, from: 8 } };

/** 取っておいた芯。n は残りの本数 */
export interface Core { id: number; name: string; d: Plain; n: number }
export interface Pattern { id: number; name: string; design: Design; /** よく出来た回数。二度で定番 */ well: number; /** 出来のならし */ skill: number; bags: number; /** 人の見飽き 0〜1 */ tired: number; sold: number; day: number; asked?: boolean }
export interface Batch { id: number; pat: number; bags: number; q: number }
export interface Slot { batch: number; tier: Tier }
export interface Caller { kind: Kind; who: Name | null; roll: readonly number[] }
export interface Sale { caller: number; slot: number; pat: number | null; n: number; yen: number; line: string; why: 'glad' | 'dear' | 'tired' | 'rough' | 'want' | 'empty' | 'hum' }
/** week は週の終わりの控え */
export type Phase = 'morning' | 'open' | 'night' | 'week' | 'end' | 'shut';
export interface Bill { what: 'supply' | 'rent' | 'late'; yen: number; day: number }
export interface State { version: number; seed: number; day: number; phase: Phase; cash: number; pots: number; /** 材料屋のつけ */ tab: number; book: Pattern[]; stock: Batch[]; shelf: (Slot | null)[]; next: number; fame: number; love: Record<Name, number>; known: Partial<Record<Kind, Trait[]>>; tools: Tool[]; at: number; taste: number; sales: Sale[]; bills: Bill[]; /** 一度だけ待ってもらえる */ grace: boolean; paid: { what: string; yen: number }[]; order: { ask: number; state: 'none' | 'open' | 'done' | 'missed'; hits: number; /** 納めた柄 */ given: number[] }; cores: Core[]; /** 顔なじみが、最後に買った柄 */ had: Partial<Record<Name, number>>; /** 済んだ注文の数と、かなった言葉の数 */ done: { orders: number; hits: number }; log: { day: number; sold: number; yen: number; cash: number }[]; tries: number; /** 店を開けた時に決まる、その日の客の数 */ crowd: number }

export const potsOf = (day: number) => dayOf(day).pots;
export const slotsOf = (s: State) => 3 + (s.tools.includes('shelf') ? 2 : 0) + (dayOf(s.day).fair ? 1 : 0);
/** 表の段は、初めの二つ */
export const front = (slot: number) => slot < 2;
export const batchOf = (s: State, id: number | undefined) => s.stock.find((b) => b.id === id);
export const patOf = (s: State, id: number | null | undefined) => s.book.find((p) => p.id === id);
export const staple = (p: Pattern) => p.well >= 2;

const fresh = (b: readonly Pattern[]) => b.map((p) => ({ ...p, tired: 0, sold: 0, asked: false }));
/** その週の初めの姿へ戻る。柄帳には、その後に組んだ柄も残す */
export function rewind(back: State, now: State): State { const more = now.book.filter((p) => !back.book.some((q) => sameDesign(q.design, p.design))); let next = Math.max(back.next, now.next); return { ...copy(back), book: [...back.book.map((p) => ({ ...p })), ...fresh(more).map((p) => ({ ...p, id: next++ }))], next, tries: now.tries + 1 }; }
export function start(seed: number, keep: readonly Pattern[] = [], tries = 0): State {
  return { version: VERSION, seed, day: 1, phase: 'morning', cash: YEN.start, pots: potsOf(1), tab: YEN.supply, book: fresh(keep), stock: [], shelf: [null, null, null, null, null, null], next: 1 + keep.reduce((a, p) => Math.max(a, p.id), 0), fame: 0, love: { mitsu: 0, gen: 0, sono: 0, kashiwagi: 0, shin: 0, toyo: 0, yoko: 0 }, known: {}, tools: [], at: 0, taste: 2, sales: [], bills: [], grace: true, paid: [], order: { ask: 0, state: 'none', hits: 0, given: [] }, log: [], tries, crowd: 0, cores: [], had: {}, done: { orders: 0, hits: 0 } };
}
/** 柄そのものは書き換えないので、共有したまま写す */
const copy = (s: State): State => ({ ...s, book: s.book.map((p) => ({ ...p })), stock: s.stock.map((b) => ({ ...b })), shelf: s.shelf.map((x) => x && { ...x }), love: { ...s.love }, known: Object.fromEntries(Object.entries(s.known).map(([k, v]) => [k, [...v]])), tools: [...s.tools], sales: [...s.sales], bills: s.bills.map((b) => ({ ...b })), paid: [...s.paid], order: { ...s.order, given: [...s.order.given] }, log: [...s.log], cores: s.cores.map((c) => ({ ...c })), had: { ...s.had }, done: { ...s.done } });
export const findSame = (s: State, d: Design) => s.book.find((p) => sameDesign(p.design, d));
/** 出来。細かくしすぎると、柄は読みにくくなる */
export const craftOf = (c: Rod) => clamp(neat(c) * (1 - clamp(0.3 - thick(c)) * 2.2) * (goodOf(c) < 4 ? 0.6 : 1));

/* ---- 朝：鍋 ---- */
function add(s: State, p: Pattern, bags: number, q: number) { const b = s.stock.find((x) => x.pat === p.id && Math.abs(x.q - q) < 0.08); if (b) { b.q = (b.q * b.bags + q * bags) / (b.bags + bags); b.bags += bags; return b; } const n = { id: s.next++, pat: p.id, bags, q }; s.stock.push(n); return n; }
/* 芯 */
export const coreOf = (s: State, d: Plain) => s.cores.find((c) => sameDesign(c.d, d));
/** 芯を使う。足りなければ false（その鍋で芯も一緒に作るので、袋が減る） */
function spend(s: State, d: Design): boolean { let ok = true; for (const g of d.inlays ?? []) { const c = coreOf(s, g.d); if (c && c.n > 0) c.n--; else ok = false; } s.cores = s.cores.filter((c) => c.n > 0); return ok; }
/** 出来た飴の一本を、芯に取っておく。二袋減る */
export const canKeep = (s: State, d: Design, bags: number, q: number) => s.day >= 8 && !d.inlays?.length && bags >= 6 && q >= 0.6;
export function keepCore(s: State, pat: number, batch: number): State { const p = patOf(s, pat), b = batchOf(s, batch); if (!p || !b || p.design.inlays?.length || b.bags <= YEN.core) return s; s = copy(s); batchOf(s, batch)!.bags -= YEN.core; const n = s.tools.includes('twin') ? 12 : 6, had = coreOf(s, p.design); if (had) had.n += n; else s.cores.push({ id: s.next++, name: p.name, d: { cells: [...p.design.cells], rim: p.design.rim }, n }); return s; }
/** 手で一鍋。同じ柄なら柄帳の同じ頁に重ねる */
export function cook(s: State, d: Design, c: Rod, name: string): { s: State; pat: Pattern; bags: number; q: number } {
  s = copy(s); const q = craftOf(c), bags = Math.max(3, bagsOf(c) - (spend(s, d) ? 0 : YEN.core)); let p = findSame(s, d); if (!p) { p = { id: s.next++, name: name.trim().slice(0, 12) || `柄 ${s.book.length + 1}`, design: structuredClone(d), well: 0, skill: 0, bags: 0, tired: 0, sold: 0, day: s.day }; s.book.push(p); }
  const n = Math.min(3, p.well); p.skill = p.skill ? (p.skill * (n + 1) + q) / (n + 2) : q; p.bags = p.bags ? Math.round((p.bags * (n + 1) + bags) / (n + 2)) : bags; if (q >= 0.8) p.well++; s.pots--; s.tab += YEN.pot; stockUp(s, add(s, p, bags, q)); return { s, pat: p, bags, q };
}
/** 定番は、手を動かさずに、いつもの出来で作れる */
export function again(s: State, id: number): State { s = copy(s); const p = patOf(s, id); if (!p || !staple(p) || s.pots < 1) return s; s.pots--; s.tab += YEN.pot; stockUp(s, add(s, p, Math.max(3, p.bags), p.skill)); return s; }
/** 棚が空いていれば、そのまま並べておく */
function stockUp(s: State, b: Batch) { if (s.shelf.some((x) => x?.batch === b.id)) return; const i = s.shelf.slice(0, slotsOf(s)).findIndex((x) => !x); if (i >= 0) s.shelf[i] = { batch: b.id, tier: 1 }; }
export function place(s: State, slot: number, batch: number | null): State { s = copy(s); if (slot >= slotsOf(s)) return s; const was = s.shelf.findIndex((x) => x?.batch === batch), old = s.shelf[slot] ?? null; if (batch === null) { s.shelf[slot] = null; return s; } if (was >= 0) { s.shelf[slot] = s.shelf[was]!; if (was !== slot) s.shelf[was] = old; } else s.shelf[slot] = { batch, tier: old?.tier ?? 1 }; return s; }
export function price(s: State, slot: number, tier: Tier): State { s = copy(s); const x = s.shelf[slot]; if (x) x.tier = tier; return s; }

/* ---- 昼：客 ---- */
/** 段の上の二つが、どれだけ人の足を止めるか。珍しさ、細工、色の取り合わせで増え、見飽きられると減る */
export function pull(s: State): number { const mix: readonly Kind[] = MIX[dayOf(s.day).mix]; let v = match(s) ? 1.6 : 0; for (const i of [0, 1]) { const p = patOf(s, batchOf(s, s.shelf[i]?.batch)?.pat); if (!p) { v -= 0.3; continue; } v += 0.1 + mix.reduce((a, k) => a + liking(k, p.design), 0) / mix.length * 3.4 + own(p.design) * 0.2 + (rare(p) ? 1 : 0) + traitsOf(p.design).fine * 0.8 - p.tired * 2.4; } return Math.max(-1, v); }
const crowdOf = (s: State) => { const d = dayOf(s.day), base = d.crowd + (d.sky === '雨' && s.tools.includes('eaves') ? 5 : 0) + Math.min(3.5 + 0.5 * weekOf(s.day), s.fame * 0.22) + (s.tools.includes('paper') ? 3 : 0); return Math.max(4, Math.round(base * (0.58 + 0.065 * pull(s)))); };
/** いまの棚で、足を止めそうな人の数 */
export const expected = (s: State) => (s.phase === 'open' ? s.crowd : crowdOf(s));
/** その日に来る人 */
export function callers(s: State): Caller[] {
  const r = dice(s.seed * 131 + s.day * 977), n = expected(s), mix: readonly Kind[] = MIX[dayOf(s.day).mix], o: Caller[] = Array.from({ length: n }, () => ({ kind: mix[Math.floor(r() * mix.length)]!, who: null, roll: [r(), r(), r(), r()] })); NAMES.filter((w) => visitOf(w, s.day)).forEach((w, k) => o.splice(Math.min(o.length, 1 + k * 3), 0, { kind: WHO[w].kind, who: w, roll: [r(), r(), r(), r()] })); return o;
}
/** 表の二つの色が違うと、足を止める人が増える */
export function match(s: State): boolean { const [a, b] = [0, 1].map((i) => patOf(s, batchOf(s, s.shelf[i]?.batch)?.pat)); if (!a || !b) return false; const x = traitsOf(a.design), y = traitsOf(b.design); return Math.abs(x.warm - y.warm) + Math.abs(x.cool - y.cool) + Math.abs(x.sweet - y.sweet) > 0.9; }
/** 出たばかりの自分の柄は、珍しがられる。八袋売れるころには、ふつうの柄になる */
export const rare = (p: Pattern) => own(p.design) > 0 && p.sold < 8;
/** 買う見込み */
export function odds(s: State, c: Caller, slot: number): { p: number; like: number; own: number } {
  const x = s.shelf[slot], b = batchOf(s, x?.batch), pt = patOf(s, b?.pat); if (!x || !b || !pt || b.bags < 1) return { p: 0, like: 0, own: 0 }; const like = liking(c.kind, pt.design), o = own(pt.design), purse = dayOf(s.day).purse, t = traitsOf(pt.design), cost = [0.2 - like * 0.14 + (purse < 0 ? 0.12 : 0) + pt.tired * 0.35, purse < 0 ? -0.19 : 0, -0.75 + like * 0.42 + purse * 0.3 + (rare(pt) ? 0.2 : 0) + t.fine * 0.14][x.tier]! + FOLK[c.kind].purse * x.tier * 0.5 + (dayOf(s.day).fair ? 0.07 : 0);
  const p = 0.1 + 0.72 * like * (0.35 + 0.65 * b.q) + o * 0.045 * (1 - pt.tired) + cost - pt.tired * 0.34 + 0.1 + (c.who ? 0.12 + s.love[c.who] * 0.06 : 0) - (1 - b.q) * 0.12; return { p: clamp(p, 0.02, 0.96), like, own: o };
}
const pick = <T>(a: readonly T[], u: number) => a[Math.min(a.length - 1, Math.floor(u * a.length))]!;
/** いちばん気を引く瓶。顔なじみは、下の瓶から見る */
export function eye(s: State, c: Caller): number { let best = -1, top = -1; for (let i = 0; i < slotsOf(s); i++) { const o = odds(s, c, i); if (!o.p) continue; const v = o.p + (c.who && !front(i) ? 0.06 : 0) + (pick([0, 0.05, 0.1], (c.roll[0]! * (i + 3)) % 1)); if (v > top) { top = v; best = i; } } return best; }
/** 次の客。help は味見を勧めた */
export function serve(s: State, help = false): { s: State; sale: Sale; caller: Caller } | null {
  const all = callers(s), c = all[s.at]; if (!c || s.phase !== 'open') return null; s = copy(s); const i = eye(s, c), put = (x: Omit<Sale, 'caller'>) => { const sale = { caller: s.at, ...x }; s.sales.push(sale); s.at++; if (s.at >= all.length) close(s); return { s, sale, caller: c }; };
  if (i < 0) return put({ slot: -1, pat: null, n: 0, yen: 0, line: say(EMPTY, c.roll[1]!, s.day), why: 'empty' });
  const x = s.shelf[i]!, b = batchOf(s, x.batch)!, pt = patOf(s, b.pat)!, o = odds(s, c, i), learn = (t: Trait) => { const k = (s.known[c.kind] ??= []); if (!k.includes(t)) k.push(t); }; let p = o.p; if (help && s.taste > 0) { s.taste--; p = clamp(p + 0.3, 0, 0.97); }
  if (c.roll[2]! < p) {
    const n = Math.min(b.bags, c.roll[3]! < FOLK[c.kind].many * (0.5 + o.like) ? 2 : 1), yen = n * YEN.price[x.tier]!; b.bags -= n; s.cash += yen; pt.sold += n; pt.tired = clamp(pt.tired + n * (dayOf(s.day).crowd > 24 ? 0.009 : 0.03) * (1 - pt.tired)); s.fame += 0.3 + o.like * 0.6 + o.own * 0.15; if (c.who) { s.love[c.who]++; s.had[c.who] = pt.id; } if (b.bags < 1) { s.stock = s.stock.filter((q) => q !== b); s.shelf[i] = null; refill(s, i); }
    const t = loved(c.kind, pt.design), fond = o.like > 0.5; if (fond) learn(t); return put({ slot: i, pat: pt.id, n, yen, line: c.who ? visitOf(c.who, s.day)!.buy : fond && c.roll[3]! < 0.55 ? say(LIKE[t], c.roll[1]!, s.day) : say(GLAD[c.kind], c.roll[1]!, s.day), why: 'glad' });
  }
  const t = lacking(c.kind, pt.design), miss = (why: Sale['why'], line: string) => put({ slot: i, pat: pt.id, n: 0, yen: 0, line, why });
  if (b.q < 0.55) return miss('rough', say(ROUGH, c.roll[1]!, s.day)); if (x.tier === 2 && c.roll[2]! < p + 0.3) s.fame = Math.max(0, s.fame - 0.5); if (x.tier === 2 && c.roll[2]! < p + 0.3) return miss('dear', say(DEAR, c.roll[1]!, s.day)); if (pt.tired > 0.28 && c.roll[2]! < p + pt.tired * 0.34) return miss('tired', say(TIRED, c.roll[1]!, s.day)); if (o.like < 0.72) { learn(t); return miss('want', c.who ? (visitOf(c.who, s.day)!.pass ?? WHO[c.who].pass) : say(WANT[t], c.roll[1]!, s.day)); } return miss('hum', say(HUM, c.roll[1]!, s.day));
}
/** 空いた瓶へ、裏にある飴を足す */
function refill(s: State, i: number) { const spare = s.stock.find((b) => b.bags > 0 && !s.shelf.some((x) => x?.batch === b.id)); if (spare) s.shelf[i] = { batch: spare.id, tier: 1 }; }
/** その日に勧められる味見 */
export const tastesOf = (s: State) => (dayOf(s.day).fair ? 4 : 2) + (s.tools.includes('dish') ? 2 : 0);
export function openShop(s: State): State { s = copy(s); if (s.phase !== 'morning') return s; s.crowd = crowdOf(s); s.phase = 'open'; s.at = 0; s.taste = tastesOf(s); s.sales = []; return s; }
function close(s: State) { s.phase = 'night'; s.paid = []; const yen = s.sales.reduce((a, x) => a + x.yen, 0), sold = s.sales.reduce((a, x) => a + x.n, 0); s.log.push({ day: s.day, sold, yen, cash: s.cash }); }
export const shutEarly = (s: State): State => { s = copy(s); if (s.phase === 'open') close(s); return s; };

/* ---- 特別な注文 ---- */
export const askOf = (s: State) => ASKS[s.order.ask]!;
export const orderOf = (s: State) => ORDERS[weekOf(s.day) - 1]!;
export const due = (s: State) => { const o = orderOf(s); return s.order.state === 'open' && s.day >= o.from && (s.day < o.until || (s.day === o.until && s.phase === 'morning')); };
/** この柄を、いま納められるか。二つ納める注文では、同じ柄は二度受けない */
export const canHand = (s: State, b: Batch | undefined) => !!b && due(s) && b.bags >= orderOf(s).need && !s.order.given.includes(b.pat);
export function hand(s: State, id: number): State { s = copy(s); const b = batchOf(s, id), p = patOf(s, b?.pat), o = orderOf(s); if (!b || !p || !canHand(s, b)) return s; const hits = askOf(s).test(p.design).filter(Boolean).length, yen = Math.round((o.gift * (0.4 + 0.2 * hits) * (0.6 + 0.4 * b.q)) / 10) * 10; b.bags -= o.need; s.cash += yen; s.order.given.push(p.id); s.order.hits += hits; s.done.hits += hits; if (s.order.given.length >= o.parts) { s.order.state = 'done'; s.done.orders++; } s.fame += 1 + hits * 2; s.love[askOf(s).who] += hits; p.asked = true; s.paid.push({ what: `${WHO[askOf(s).who].name}の注文`, yen }); if (b.bags < 1) { s.stock = s.stock.filter((q) => q !== b); s.shelf = s.shelf.map((x) => (x?.batch === b.id ? null : x)); } return s; }

/* ---- 夜 ---- */
/** 今夜の払い。材料屋には、その日までのつけを払う */
export const billsOf = (s: State): Bill[] => [...s.bills.filter((b) => b.day === s.day), ...(closing(s.day) ? [{ what: 'rent' as const, yen: RENT[weekOf(s.day) - 1]!, day: s.day }] : []), ...(closing(s.day) || dayOf(s.day).collect ? [{ what: 'supply' as const, yen: s.tab, day: s.day }] : [])];
export const owed = (s: State) => billsOf(s).reduce((a, b) => a + b.yen, 0);
/** 払いが足りない夜は、売れ残りを問屋へ安く譲る。足りる分だけの袋の数 */
export const bulkOf = (s: State) => { const gap = owed(s) - Math.max(0, s.cash - YEN.living); return owed(s) && gap > 0 ? Math.min(s.stock.reduce((a, b) => a + b.bags, 0), Math.ceil(gap / YEN.bulk)) : 0; };
/** この先、いちばん近い払い */
export function nextBill(s: State): { days: number; yen: number; what: 'supply' | 'rent' | 'late' } | null { for (let d = s.day; d <= DAYS; d++) { const late = s.bills.filter((b) => b.day === d).reduce((a, b) => a + b.yen, 0); if (closing(d)) return { days: d - s.day, yen: RENT[weekOf(d) - 1]! + s.tab + late, what: 'rent' }; if (dayOf(d).collect) return { days: d - s.day, yen: s.tab + late, what: 'supply' }; if (late) return { days: d - s.day, yen: late, what: 'late' }; } return null; }
export const sells = (s: State, t: Tool) => s.day >= TOOLS[t].from && !s.tools.includes(t);
export function buy(s: State, t: Tool): State { s = copy(s); if (s.phase !== 'night' || !sells(s, t) || s.cash < TOOLS[t].yen) return s; s.cash -= TOOLS[t].yen; s.tools.push(t); return s; }
/** 灯りを消す。暮らしの掛かりと払いを済ませる。足りなければ週に一度だけ待ってもらい、続けて足りなければ店じまい */
export function sleep(s: State): State {
  s = copy(s); if (s.phase !== 'night') return s; const need = owed(s), bulk = bulkOf(s), settled = closing(s.day) || dayOf(s.day).collect; s.cash -= Math.min(Math.max(0, s.cash), YEN.living);
  if (bulk) { s.cash += bulk * YEN.bulk; let n = bulk; for (const b of [...s.stock].sort((a, b) => a.q - b.q || b.bags - a.bags)) { const k = Math.min(n, b.bags); b.bags -= k; n -= k; } s.stock = s.stock.filter((b) => b.bags > 0); s.shelf = s.shelf.map((x) => (x && s.stock.some((b) => b.id === x.batch) ? x : null)); for (let i = 0; i < slotsOf(s); i++) if (!s.shelf[i]) refill(s, i); }
  if (need) { if (s.cash >= need) s.cash -= need; else if (!s.grace) { s.phase = 'shut'; return s; } else { s.grace = false; s.bills.push({ what: 'late', yen: Math.round((need - Math.max(0, s.cash)) * YEN.late), day: s.day + (closing(s.day) ? 7 : 2) }); s.cash = 0; } if (settled) s.tab = 0; }
  s.bills = s.bills.filter((b) => b.day > s.day); if (s.day === DAYS) { s.phase = 'end'; return s; } if (closing(s.day)) { s.phase = 'week'; return s; } return dawn(s);
}
/** 次の朝 */
function dawn(s: State): State { for (const p of s.book) p.tired = clamp(p.tired - (s.sales.some((x) => x.pat === p.id && x.n) ? 0.07 : 0.18)); s.day++; s.pots = potsOf(s.day); s.phase = 'morning'; s.at = 0; s.sales = []; s.paid = []; /* 市が終われば、屋台の分の瓶は片づける */ s.shelf = s.shelf.map((x, i) => (i < slotsOf(s) ? x : null)); const o = orderOf(s); if (s.day === o.from) s.order = { ask: o.pool[s.seed % o.pool.length]!, state: 'open', hits: 0, given: [] }; if (dayOf(s.day).fair) for (let i = 0; i < slotsOf(s); i++) if (!s.shelf[i]) refill(s, i); return s; }
/** 次の週へ。払いの残りが無ければ、また一度だけ待ってもらえる */
export function nextWeek(s: State): State { if (s.phase !== 'week') return s; s = copy(s); if (!s.bills.length) s.grace = true; if (s.order.state !== 'open') s.order.state = 'none'; return dawn(s); }
/** 注文を渡さないまま約束の日が始まったら、そこで流れる。半分だけ納めていれば、済んだことにする */
export const settle = (s: State): State => { const o = orderOf(s); if (s.day !== o.until || s.order.state !== 'open') return s; s = copy(s); if (s.order.given.length) { s.order.state = 'done'; s.done.orders++; } else { s.order.state = 'missed'; s.fame = Math.max(0, s.fame - 3); } return s; };
/** ひと月の終わりに、顔なじみが柄帳から選ぶ一つ */
export function choices(s: State): { who: Name; pat: Pattern }[] { const used = new Set<number>(); return NAMES.flatMap((w) => { if (!s.book.length) return []; const had = patOf(s, s.had[w]), by = [...s.book].sort((a, b) => liking(WHO[w].kind, b.design) - liking(WHO[w].kind, a.design) || a.id - b.id), pat = had && !used.has(had.id) ? had : (by.find((p) => !used.has(p.id)) ?? had ?? by[0]!); used.add(pat.id); return [{ who: w, pat }]; }); }
