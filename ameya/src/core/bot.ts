/** 自動の店主。釣り合いを確かめるためだけに使う。人の遊び方の代わりにはならない */
import { DAYS, closing, dayOf } from './calendar';
import { done, rodOf, thick, warm, STIFF, blank, nearest, under, type Design, type Inlay, type Rod } from './kumi';
import { drag, fingers, grab, loose, stroke, type Fingers } from './pull';
import { dice } from './rng';
import { TEHON, TEHON_IDS, chance, dye, mirror, own } from './tehon';
import { KINDS, liking } from './taste';
import { TOOLS, YEN, again, askOf, batchOf, buy, callers, canHand, canKeep, cook, due, hand, keepCore, match, nextBill, nextWeek, odds, openShop, orderOf, patOf, place, potsOf, price, sells, serve, settle, sleep, slotsOf, staple, start, type State, type Tier, type Tool } from './shop';

export interface Plan { /** 柄の出どころ */ art: 'asis' | 'dye' | 'own' | 'one'; /** 値の付け方 */ tier: 'read' | 'any' | Tier; /** 棚の並べ方 */ shelf: 'read' | 'leave'; /** 手の確かさ 0〜1 */ hand: number; tools: boolean; order: boolean; /** 定番を使うか */ staple: boolean; /** 鍋を空けておく割合 */ lazy: number; /** 合わせ組みを使うか */ cores: boolean }
export const PLANS = {
  read: { art: 'own', tier: 'read', shelf: 'read', hand: 0.8, tools: true, order: true, staple: true, lazy: 0, cores: true },
  dye: { art: 'dye', tier: 1, shelf: 'read', hand: 0.6, tools: true, order: true, staple: true, lazy: 0, cores: false },
  asis: { art: 'asis', tier: 1, shelf: 'leave', hand: 0.6, tools: false, order: false, staple: true, lazy: 0, cores: false },
  careless: { art: 'asis', tier: 'any', shelf: 'leave', hand: 0.6, tools: true, order: false, staple: false, lazy: 0.1, cores: false },
  same: { art: 'one', tier: 'any', shelf: 'leave', hand: 0.6, tools: true, order: false, staple: false, lazy: 0.1, cores: false },
} satisfies Record<string, Plan>;

const rods = new Map<string, Rod>();
/** 一回つかんで引く動き。sec 秒かけて more だけ伸ばし、少し休む。上下にも揺れる */
export function tug(f: Fingers, c: Rod, side: number, sec: number, o: { more?: number; roll?: number; rest?: number; fps?: number; thin?: number; helped?: boolean } = {}): number { const { more = 0.85, roll = 2.4, rest = 0.3, fps = 60, thin = 0, helped = false } = o; let t = 0; const end = () => done(c) || thick(c) <= thin; grab(f, 0.5 + side * 0.22); for (let u = 0; u < sec && !end(); u += 1 / fps) { drag(f, more / sec / fps, (roll * Math.cos(u * 7) * 2) / fps); stroke(f, c, 1 / fps, helped); t += 1 / fps; } loose(f); for (let u = 0; u < rest && !end(); u += 1 / fps) { stroke(f, c, 1 / fps, helped); t += 1 / fps; } return t; }
/** 手の確かさごとに、実際の指の動きから棒を作る */
export function pulled(hand: number, seed: number): Rod { const n = seed % 24, key = `${hand}/${n}`, had = rods.get(key); if (had) return had; const r = dice(n + 5), c = rodOf(n), f = fingers(), thin = hand > 0.7 ? 0.3 : 0.34; for (let t = 0, k = 0; thick(c) > thin && !done(c) && t < 60; k++) { t += tug(f, c, k % 2 ? 1 : -1, Math.max(0.16, 1.2 - (1 - hand) * (0.3 + r())), { thin, roll: r() < (1 - hand) * 0.5 ? 0 : 2.4, rest: 0.25 + r() * (1 - hand) }); if (c.heat < STIFF + 0.06 && hand > 0.5) warm(c); } rods.set(key, c); return c; }
const mean = (d: Design) => KINDS.reduce((a, k) => a + liking(k, d), 0) / KINDS.length;
const slotValue = (s: State, i: number) => { const cs = callers(s); return cs.reduce((a, c) => a + odds(s, c, i).p, 0) / cs.length; };

/** 手持ちの芯から、合わせ組みの柄を一つ考える */
function layered(s: State, r: () => number): Design | null { const c = [...s.cores].sort((a, b) => mean(b.d) - mean(a.d))[0]; if (!c) return null; const tries = Array.from({ length: 8 }, () => { const g = r() < 0.6 ? chance(Math.floor(r() * 1e6)) : blank(), big = r() < 0.5, at = big ? [nearest(0, 0)] : mirror(r() < 0.6 && c.n >= 6 ? 'six' : 'pair', [nearest(0, 0.55)]), inlays: Inlay[] = at.filter((i, k) => at.slice(0, k).every((j) => !under(j, 1).includes(i))).slice(0, c.n).map((i) => ({ at: i, r: big ? 2 : 1, d: c.d })); return { ...g, inlays }; }); return tries.sort((a, b) => mean(b) - mean(a))[0]!; }
/** last の日の夜まで回す */
export function playMonth(seed: number, p: Plan, last = DAYS, from?: State): State {
  const r = dice(seed * 31 + 7); let s = from ?? start(seed), n = 0; const design = (): Design => { if (p.art === 'one') return TEHON.sun; if (p.cores && s.cores.length && r() < 0.6) { const d = layered(s, r); if (d) return d; } if (p.art === 'asis') return TEHON[TEHON_IDS[(seed + n++) % 6]!]; if (p.art === 'dye') return dye(TEHON[TEHON_IDS[(seed + n++) % 6]!], 1 + Math.floor(r() * 4)); return Array.from({ length: 5 }, () => chance(Math.floor(r() * 1e6))).filter((d) => own(d) === 2).sort((a, b) => mean(b) - mean(a))[0] ?? chance(seed); };
  const hits = (s: State, d: Design) => askOf(s).test(d).filter(Boolean).length, ordered = (s: State): Design | null => { let best: Design | null = null, top = 1; for (let k = 0; k < 60; k++) { const d = k < 30 ? dye(TEHON[TEHON_IDS[k % 6]!], Math.floor(k / 6)) : chance(k * 13 + seed), h = hits(s, d); if (h > top) { top = h; best = d; } } return best; };
  for (let guard = 0; guard < 40 && s.phase !== 'end' && s.phase !== 'shut' && s.day <= last; guard++) {
    if (s.phase === 'week') { if (s.day >= last) break; s = nextWeek(s); continue; }
    while (s.pots > 0) { if (r() < p.lazy) { s = { ...s, pots: s.pots - 1 }; continue; } const open = p.order && s.order.state === 'open', need = open ? orderOf(s).need : 0, fit = open ? s.book.filter((b) => !s.order.given.includes(b.id) && hits(s, b.design) >= 2).sort((a, b) => hits(s, b.design) - hits(s, a.design))[0] : undefined, held = fit && s.stock.some((b) => b.pat === fit.id && b.bags >= need); if (fit && !held && staple(fit)) { s = again(s, fit.id); continue; } const good = s.book.filter((b) => staple(b) && b.tired < 0.25).sort((a, b) => mean(b.design) - mean(a.design))[0]; if (p.staple && good && r() < 0.5) { s = again(s, good.id); continue; } const fav = s.book.filter((b) => b.well === 1 && b.tired < 0.2).sort((a, b) => mean(b.design) - mean(a.design))[0], want = open && !held ? (fit?.design ?? ordered(s)) : null, x = cook(s, want ?? (fav && p.art !== 'one' && r() < 0.5 ? fav.design : design()), pulled(p.hand, Math.floor(r() * 1000)), ''); s = x.s; if (p.cores && s.cores.length < 2 && canKeep(s, x.pat.design, x.bags, x.q)) s = keepCore(s, x.pat.id, s.stock.find((b) => b.pat === x.pat.id)!.id); }
    if (p.order && due(s)) for (let k = 0; k < 2; k++) { const b = s.stock.filter((b) => canHand(s, b)).sort((x, y) => hits(s, patOf(s, y.pat)!.design) - hits(s, patOf(s, x.pat)!.design))[0], late = s.day >= orderOf(s).until - 1; if (b && (hits(s, patOf(s, b.pat)!.design) === 3 || late)) s = hand(s, b.id); }
    if (p.shelf === 'read') { const val = (id: number) => { const q = patOf(s, id)!; return mean(q.design) - q.tired; }, ranked = [...s.stock].sort((a, b) => val(b.pat) - val(a.pat)); ranked.slice(0, slotsOf(s)).forEach((b, i) => { s = place(s, i, b.id); }); for (const b of ranked.slice(1)) { if (match(s)) break; s = place(s, 1, b.id); } }
    let supply = s.stock.reduce((a, b) => a + b.bags, 0), crowd = 0; for (let d = s.day; d <= Math.min(DAYS, s.day + 6); d++) { crowd += dayOf(d).crowd * 0.75; if (d > s.day) supply += potsOf(d) * 12; } const keepFor = supply < crowd ? 16 : 2; for (let i = 0; i < slotsOf(s); i++) { if (!batchOf(s, s.shelf[i]?.batch)) continue; if (p.tier !== 'read') { s = price(s, i, p.tier === 'any' ? (Math.floor(r() * 3) as Tier) : p.tier); continue; } let best: Tier = 1, top = -1; for (const t of [0, 1, 2] as const) { s = price(s, i, t); const y = slotValue(s, i) * (YEN.price[t] - keepFor); if (y > top) { top = y; best = t; } } s = price(s, i, best); }
    s = openShop(settle(s)); while (s.phase === 'open') s = serve(s, s.taste > 0 && callers(s)[s.at]?.roll[2]! > 0.4)!.s;
    if (p.tools && !closing(s.day) && (p.lazy === 0 || r() < 0.2)) { const b = nextBill(s); for (const t of ['shelf', 'paper', 'twin', 'dish', 'eaves', 'brazier'] as Tool[]) if (sells(s, t) && (t !== 'twin' || p.cores) && s.cash - YEN.living - TOOLS[t].yen > (b && b.days < 3 ? b.yen : 0) + (p.art === 'one' ? 0 : 140)) s = buy(s, t); }
    if (s.day === last) { const t = sleep(s); return t.phase === 'shut' || t.phase === 'end' ? t : s.day === last && t.phase === 'week' ? t : s; } s = sleep(s);
  } return s;
}
/** 払った後に残る身代。道具は買った値で数える */
export const worth = (s: State) => s.cash + s.tools.reduce((a, t) => a + TOOLS[t].yen, 0) - s.bills.filter((b) => b.what === 'late').reduce((a, b) => a + b.yen, 0);
