/** 店の一週間。画面に触れない。同じ種と同じ手なら、いつも同じ一日になる。金額はどれも遊びのために作った数で、当時の相場ではない */
import { bagsOf, goodOf, neat, thick, type Design, type Rod } from './kumi';
import { dice } from './rng';
import { FOLK, lacking, liking, loved, traitsOf, type Kind, type Trait } from './taste';
import { own } from './tehon';
import { clamp } from './vec';
import { ASKS, DEAR, EMPTY, GLAD, HUM, LIKE, NAMES, ROUGH, SKY, TIRED, WANT, WHO, type Name } from './words';

export const VERSION = 1, DAYS = 7, FAIR = 7;
/** 作った数（円） */
export const YEN = { price: [24, 34, 46], pot: 75, start: 300, supply: 180, living: 110, rent: 1800, late: 1.1, gift: 300, scrap: 3 } as const;
export const PRICE_NAME = ['控えめ', 'ふつう', '強気'] as const;
export type Tier = 0 | 1 | 2;
export type Tool = 'shelf' | 'brazier' | 'paper';
export const TOOLS: Record<Tool, { name: string; does: string; yen: number }> = { shelf: { name: '源さんの棚板', does: '瓶を、もう二つ並べられる', yen: 190 }, brazier: { name: '大きな火鉢', does: '飴が冷めるまでが、四割長くなる', yen: 120 }, paper: { name: '刷りの袋', does: '店の名が広まり、来る人が増える', yen: 160 } };

export interface Pattern { id: number; name: string; design: Design; /** よく出来た回数。二度で定番 */ well: number; /** 出来のならし */ skill: number; bags: number; /** 人の見飽き 0〜1 */ tired: number; sold: number; day: number; asked?: boolean }
export interface Batch { id: number; pat: number; bags: number; q: number }
export interface Slot { batch: number; tier: Tier }
export interface Caller { kind: Kind; who: Name | null; roll: readonly number[] }
export interface Sale { caller: number; slot: number; pat: number | null; n: number; yen: number; line: string; why: 'glad' | 'dear' | 'tired' | 'rough' | 'want' | 'empty' | 'hum' }
export type Phase = 'morning' | 'open' | 'night' | 'end' | 'shut';
export interface Bill { what: 'supply' | 'rent' | 'late'; yen: number; day: number }
export interface State { version: number; seed: number; day: number; phase: Phase; cash: number; pots: number; /** 材料屋のつけ */ tab: number; book: Pattern[]; stock: Batch[]; shelf: (Slot | null)[]; next: number; fame: number; love: Record<Name, number>; known: Partial<Record<Kind, Trait[]>>; tools: Tool[]; at: number; taste: number; sales: Sale[]; bills: Bill[]; /** 一度だけ待ってもらえる */ grace: boolean; paid: { what: string; yen: number }[]; order: { ask: number; state: 'none' | 'open' | 'done' | 'missed'; hits: number; seen: boolean }; log: { day: number; sold: number; yen: number; cash: number }[]; tries: number; /** 店を開けた時に決まる、その日の客の数 */ crowd: number }

const POTS = [1, 1, 2, 2, 2, 3, 0], CALLERS = [9, 10, 12, 8, 13, 13, 30];
export const potsOf = (day: number) => POTS[day - 1]!;
export const slotsOf = (s: State) => 3 + (s.tools.includes('shelf') ? 2 : 0) + (s.day === FAIR ? 1 : 0);
/** 表の段は、初めの二つ */
export const front = (slot: number) => slot < 2;
export const batchOf = (s: State, id: number | undefined) => s.stock.find((b) => b.id === id);
export const patOf = (s: State, id: number | null | undefined) => s.book.find((p) => p.id === id);
export const staple = (p: Pattern) => p.well >= 2;

export function start(seed: number, keep: readonly Pattern[] = [], tries = 0): State {
  return { version: VERSION, seed, day: 1, phase: 'morning', cash: YEN.start, pots: POTS[0]!, tab: YEN.supply, book: keep.map((p) => ({ ...p, tired: 0, sold: 0, asked: false })), stock: [], shelf: [null, null, null, null, null, null], next: 1 + keep.reduce((a, p) => Math.max(a, p.id), 0), fame: 0, love: { mitsu: 0, gen: 0, sono: 0, kashiwagi: 0 }, known: {}, tools: [], at: 0, taste: 2, sales: [], bills: [{ what: 'supply', yen: 0, day: 3 }, { what: 'rent', yen: YEN.rent, day: 7 }], grace: true, paid: [], order: { ask: seed % ASKS.length, state: 'none', hits: 0, seen: false }, log: [], tries, crowd: 0 };
}
/** 柄そのものは書き換えないので、共有したまま写す */
const copy = (s: State): State => ({ ...s, book: s.book.map((p) => ({ ...p })), stock: s.stock.map((b) => ({ ...b })), shelf: s.shelf.map((x) => x && { ...x }), love: { ...s.love }, known: Object.fromEntries(Object.entries(s.known).map(([k, v]) => [k, [...v]])), tools: [...s.tools], sales: [...s.sales], bills: s.bills.map((b) => ({ ...b })), paid: [...s.paid], order: { ...s.order }, log: [...s.log] });
const same = (a: Design, b: Design) => a.rim === b.rim && a.cells.every((k, i) => k === b.cells[i]);
export const findSame = (s: State, d: Design) => s.book.find((p) => same(p.design, d));
/** 出来。細かくしすぎると、柄は読みにくくなる */
export const craftOf = (c: Rod) => clamp(neat(c) * (1 - clamp(0.3 - thick(c)) * 2.2) * (goodOf(c) < 4 ? 0.6 : 1));

/* ---- 朝：鍋 ---- */
function add(s: State, p: Pattern, bags: number, q: number) { const b = s.stock.find((x) => x.pat === p.id && Math.abs(x.q - q) < 0.08); if (b) { b.q = (b.q * b.bags + q * bags) / (b.bags + bags); b.bags += bags; return b; } const n = { id: s.next++, pat: p.id, bags, q }; s.stock.push(n); return n; }
/** 手で一鍋。同じ柄なら柄帳の同じ頁に重ねる */
export function cook(s: State, d: Design, c: Rod, name: string): { s: State; pat: Pattern; bags: number; q: number } {
  s = copy(s); const q = craftOf(c), bags = bagsOf(c); let p = findSame(s, d); if (!p) { p = { id: s.next++, name: name.trim().slice(0, 12) || `柄 ${s.book.length + 1}`, design: structuredClone(d), well: 0, skill: 0, bags: 0, tired: 0, sold: 0, day: s.day }; s.book.push(p); }
  const n = Math.min(3, p.well); p.skill = p.skill ? (p.skill * (n + 1) + q) / (n + 2) : q; p.bags = p.bags ? Math.round((p.bags * (n + 1) + bags) / (n + 2)) : bags; if (q >= 0.8) p.well++; s.pots--; s.tab += YEN.pot; stockUp(s, add(s, p, bags, q)); return { s, pat: p, bags, q };
}
/** 定番は、手を動かさずに、いつもの出来で作れる */
export function again(s: State, id: number): State { s = copy(s); const p = patOf(s, id); if (!p || !staple(p) || s.pots < 1) return s; s.pots--; s.tab += YEN.pot; stockUp(s, add(s, p, p.bags, p.skill)); return s; }
/** 棚が空いていれば、そのまま並べておく */
function stockUp(s: State, b: Batch) { if (s.shelf.some((x) => x?.batch === b.id)) return; const i = s.shelf.slice(0, slotsOf(s)).findIndex((x) => !x); if (i >= 0) s.shelf[i] = { batch: b.id, tier: 1 }; }
export function place(s: State, slot: number, batch: number | null): State { s = copy(s); if (slot >= slotsOf(s)) return s; const was = s.shelf.findIndex((x) => x?.batch === batch), old = s.shelf[slot] ?? null; if (batch === null) { s.shelf[slot] = null; return s; } if (was >= 0) { s.shelf[slot] = s.shelf[was]!; if (was !== slot) s.shelf[was] = old; } else s.shelf[slot] = { batch, tier: old?.tier ?? 1 }; return s; }
export function price(s: State, slot: number, tier: Tier): State { s = copy(s); const x = s.shelf[slot]; if (x) x.tier = tier; return s; }

/* ---- 昼：客 ---- */
const crowdOf = (s: State) => Math.round((CALLERS[s.day - 1]! + Math.min(5, s.fame * 0.22) + (s.tools.includes('paper') ? 4 : 0)) * (s.day === FAIR ? 1.1 : 1));
/** その日に来る人。店の名と、表の二つの色の取り合わせと、空で決まる */
export function callers(s: State): Caller[] {
  const r = dice(s.seed * 131 + s.day * 977), rain = SKY[s.day - 1] === '雨', n = s.phase === 'morning' ? crowdOf(s) : s.crowd, mix: Kind[] = s.day === FAIR ? ['traveler', 'child', 'elder', 'traveler', 'girl', 'child', 'worker', 'student', 'traveler'] : rain ? ['student', 'elder', 'worker', 'girl', 'child'] : ['child', 'girl', 'worker', 'child', 'elder', 'student', 'girl', 'traveler'];
  const o: Caller[] = Array.from({ length: n }, () => ({ kind: mix[Math.floor(r() * mix.length)]!, who: null, roll: [r(), r(), r(), r()] })); NAMES.filter((w) => WHO[w].days.includes(s.day) && !(w === 'sono' && s.day === 5)).forEach((w, k) => o.splice(Math.min(o.length, 1 + k * 3), 0, { kind: WHO[w].kind, who: w, roll: [r(), r(), r(), r()] })); return o;
}
/** 表の二つの色が違うと、足を止める人が増える */
export function match(s: State): boolean { const [a, b] = [0, 1].map((i) => patOf(s, batchOf(s, s.shelf[i]?.batch)?.pat)); if (!a || !b) return false; const x = traitsOf(a.design), y = traitsOf(b.design); return Math.abs(x.warm - y.warm) + Math.abs(x.cool - y.cool) + Math.abs(x.sweet - y.sweet) > 0.9; }
/** その日の財布。-1 かたい、1 ゆるい。朝の一言と見出しに出る */
export const purseOf = (day: number): -1 | 0 | 1 => ([0, -1, 0, 1, 1, -1, 0] as const)[day - 1] ?? 0;
/** 出たばかりの自分の柄は、珍しがられる。八袋売れるころには、ふつうの柄になる */
export const rare = (p: Pattern) => own(p.design) > 0 && p.sold < 8;
/** 買う見込み */
export function odds(s: State, c: Caller, slot: number): { p: number; like: number; own: number } {
  const x = s.shelf[slot], b = batchOf(s, x?.batch), pt = patOf(s, b?.pat); if (!x || !b || !pt || b.bags < 1) return { p: 0, like: 0, own: 0 }; const like = liking(c.kind, pt.design), o = own(pt.design), purse = purseOf(s.day), cost = [0.2 - like * 0.14 + (purse < 0 ? 0.12 : 0) + pt.tired * 0.35, purse < 0 ? -0.19 : 0, -0.68 + like * 0.42 + purse * 0.3 + (rare(pt) ? 0.24 : 0)][x.tier]! + FOLK[c.kind].purse * x.tier * 0.5 + (s.day === FAIR ? 0.07 : 0);
  const p = 0.1 + 0.72 * like * (0.35 + 0.65 * b.q) + o * 0.045 * (1 - pt.tired) + cost - pt.tired * 0.34 + (front(slot) ? 0.1 : 0) + (match(s) ? 0.07 : 0) + (c.who ? 0.12 + s.love[c.who] * 0.06 : 0) - (1 - b.q) * 0.12; return { p: clamp(p, 0.02, 0.96), like, own: o };
}
const pick = <T>(a: readonly T[], u: number) => a[Math.min(a.length - 1, Math.floor(u * a.length))]!;
/** いちばん気を引く瓶。表のほうが目に入りやすい */
export function eye(s: State, c: Caller): number { let best = -1, top = -1; for (let i = 0; i < slotsOf(s); i++) { const o = odds(s, c, i); if (!o.p) continue; const v = o.p + (front(i) ? 0.1 : 0) + (pick([0, 0.05, 0.1], (c.roll[0]! * (i + 3)) % 1)); if (v > top) { top = v; best = i; } } return best; }
/** 次の客。help は味見を勧めた */
export function serve(s: State, help = false): { s: State; sale: Sale; caller: Caller } | null {
  const all = callers(s), c = all[s.at]; if (!c || s.phase !== 'open') return null; s = copy(s); const i = eye(s, c), put = (x: Omit<Sale, 'caller'>) => { const sale = { caller: s.at, ...x }; s.sales.push(sale); s.at++; if (s.at >= all.length) close(s); return { s, sale, caller: c }; };
  if (i < 0) return put({ slot: -1, pat: null, n: 0, yen: 0, line: pick(EMPTY, c.roll[1]!), why: 'empty' });
  const x = s.shelf[i]!, b = batchOf(s, x.batch)!, pt = patOf(s, b.pat)!, o = odds(s, c, i), learn = (t: Trait) => { const k = (s.known[c.kind] ??= []); if (!k.includes(t)) k.push(t); }; let p = o.p; if (help && s.taste > 0) { s.taste--; p = clamp(p + 0.3, 0, 0.97); }
  if (c.roll[2]! < p) {
    const n = Math.min(b.bags, c.roll[3]! < FOLK[c.kind].many * (0.5 + o.like) ? 2 : 1), yen = n * YEN.price[x.tier]!; b.bags -= n; s.cash += yen; pt.sold += n; pt.tired = clamp(pt.tired + n * (s.day === FAIR ? 0.006 : 0.028)); s.fame += 0.3 + o.like * 0.6 + o.own * 0.15; if (c.who) s.love[c.who]++; if (b.bags < 1) { s.stock = s.stock.filter((q) => q !== b); s.shelf[i] = null; refill(s, i); }
    const t = loved(c.kind, pt.design), fond = o.like > 0.5; if (fond) learn(t); return put({ slot: i, pat: pt.id, n, yen, line: c.who ? WHO[c.who].buy[WHO[c.who].days.indexOf(s.day)]! : fond && c.roll[1]! < 0.55 ? LIKE[t] : pick(GLAD[c.kind], c.roll[1]!), why: 'glad' });
  }
  const t = lacking(c.kind, pt.design), miss = (why: Sale['why'], line: string) => put({ slot: i, pat: pt.id, n: 0, yen: 0, line, why });
  if (b.q < 0.55) return miss('rough', pick(ROUGH, c.roll[1]!)); if (x.tier === 2 && c.roll[2]! < p + 0.3) s.fame = Math.max(0, s.fame - 0.5); if (x.tier === 2 && c.roll[2]! < p + 0.3) return miss('dear', pick(DEAR, c.roll[1]!)); if (pt.tired > 0.28 && c.roll[2]! < p + pt.tired * 0.34) return miss('tired', pick(TIRED, c.roll[1]!)); if (o.like < 0.72) { learn(t); return miss('want', c.who ? WHO[c.who].pass : WANT[t]); } return miss('hum', pick(HUM, c.roll[1]!));
}
/** 空いた瓶へ、裏にある飴を足す */
function refill(s: State, i: number) { const spare = s.stock.find((b) => b.bags > 0 && !s.shelf.some((x) => x?.batch === b.id)); if (spare) s.shelf[i] = { batch: spare.id, tier: 1 }; }
export function openShop(s: State): State { s = copy(s); if (s.phase !== 'morning') return s; s.crowd = crowdOf(s); s.phase = 'open'; s.at = 0; s.taste = s.day === FAIR ? 4 : 2; s.sales = []; return s; }
function close(s: State) { s.phase = 'night'; s.paid = []; const yen = s.sales.reduce((a, x) => a + x.yen, 0), sold = s.sales.reduce((a, x) => a + x.n, 0); s.log.push({ day: s.day, sold, yen, cash: s.cash }); }
export const shutEarly = (s: State): State => { s = copy(s); if (s.phase === 'open') close(s); return s; };

/* ---- お園さんの注文 ---- */
export const NEED = 4;
export const askOf = (s: State) => ASKS[s.order.ask]!;
export const due = (s: State) => s.order.state === 'open' && (s.day === 5 || s.day === 6 || (s.day === FAIR && s.phase === 'morning'));
export function hand(s: State, id: number): State { s = copy(s); const b = batchOf(s, id), p = patOf(s, b?.pat); if (!b || !p || b.bags < NEED || !due(s)) return s; const hits = askOf(s).test(p.design).filter(Boolean).length, yen = Math.round((YEN.gift * (0.4 + 0.2 * hits) * (0.6 + 0.4 * b.q)) / 10) * 10; b.bags -= NEED; s.cash += yen; s.order = { ...s.order, state: 'done', hits }; s.fame += 1 + hits * 2; s.love.sono += hits; p.asked = true; s.paid.push({ what: 'お園さんの注文', yen }); if (b.bags < 1) { s.stock = s.stock.filter((q) => q !== b); s.shelf = s.shelf.map((x) => (x?.batch === b.id ? null : x)); } return s; }

/* ---- 夜 ---- */
/** 今夜の払い。材料屋には、その日までのつけを払う */
export const billsOf = (s: State): Bill[] => [...s.bills.filter((b) => b.day === s.day).map((b) => (b.what === 'supply' ? { ...b, yen: s.tab } : b)), ...(s.day === DAYS ? [{ what: 'supply' as const, yen: s.tab, day: DAYS }] : [])];
/** 市の終わりに、売れ残りをまとめて譲った分 */
export const scrapOf = (s: State) => (s.day === DAYS ? s.stock.reduce((a, b) => a + b.bags, 0) * YEN.scrap : 0);
export const owed = (s: State) => billsOf(s).reduce((a, b) => a + b.yen, 0);
export function buy(s: State, t: Tool): State { s = copy(s); if (s.phase !== 'night' || s.tools.includes(t) || s.cash < TOOLS[t].yen) return s; s.cash -= TOOLS[t].yen; s.tools.push(t); return s; }
/** 灯りを消す。暮らしの掛かりと払いを済ませ、次の朝へ。足りなければ一度だけ待ってもらい、二度目は店じまい */
export function sleep(s: State): State {
  s = copy(s); if (s.phase !== 'night') return s; s.cash -= Math.min(Math.max(0, s.cash), YEN.living); if (s.day === DAYS) { s.cash += scrapOf(s); s.stock = []; s.shelf = s.shelf.map(() => null); } const need = owed(s);
  if (need) { if (s.cash >= need) { s.cash -= need; if (s.day === 3 || s.day === DAYS) s.tab = 0; } else if (!s.grace) { s.phase = 'shut'; return s; } else { s.grace = false; const rest = need - Math.max(0, s.cash); s.cash = 0; if (s.day === 3 || s.day === DAYS) s.tab = 0; s.bills.push({ what: 'late', yen: Math.round(rest * YEN.late), day: s.day === DAYS ? DAYS + 7 : 5 }); } }
  if (s.day === DAYS) { s.phase = 'end'; return s; } for (const p of s.book) p.tired = clamp(p.tired - (s.sales.some((x) => x.pat === p.id && x.n) ? 0.05 : 0.14)); s.day++; s.pots = potsOf(s.day); s.phase = 'morning'; s.at = 0; s.sales = []; s.paid = []; if (s.day === 5) s.order.state = 'open'; if (s.day === FAIR) for (let i = 0; i < slotsOf(s); i++) if (!s.shelf[i]) refill(s, i); return s;
}
/** 注文を渡さないまま市が始まったら、そこで流れる */
export const settle = (s: State): State => { if (s.day !== FAIR || s.order.state !== 'open') return s; s = copy(s); s.order.state = 'missed'; s.fame = Math.max(0, s.fame - 3); return s; };
