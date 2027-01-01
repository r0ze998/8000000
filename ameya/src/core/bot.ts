/** 自動の店主。釣り合いを確かめるためだけに使う。人の遊び方の代わりにはならない */
import { CUT, done, ready, rodOf, thick, warm, STIFF, type Design, type Rod } from './kumi';
import { fingers, slide, stroke } from './pull';
import { dice } from './rng';
import { TEHON, TEHON_IDS, chance, dye, own } from './tehon';
import { KINDS, liking } from './taste';
import { FAIR, TOOLS, YEN, again, match, askOf, buy, callers, cook, due, hand, odds, openShop, owed, place, potsOf, price, serve, settle, sleep, slotsOf, staple, start, batchOf, patOf, type State, type Tier, type Tool } from './shop';

export interface Plan { /** 柄の出どころ */ art: 'asis' | 'dye' | 'own' | 'one'; /** 値の付け方 */ tier: 'read' | 'any' | Tier; /** 棚の並べ方 */ shelf: 'read' | 'leave'; /** 手の確かさ 0〜1 */ hand: number; tools: boolean; order: boolean; /** 定番を使うか */ staple: boolean; /** 鍋を空けておく割合 */ lazy: number }
export const PLANS = {
  read: { art: 'own', tier: 'read', shelf: 'read', hand: 0.8, tools: true, order: true, staple: true, lazy: 0 },
  dye: { art: 'dye', tier: 1, shelf: 'read', hand: 0.6, tools: true, order: true, staple: true, lazy: 0 },
  asis: { art: 'asis', tier: 1, shelf: 'leave', hand: 0.6, tools: false, order: false, staple: true, lazy: 0 },
  careless: { art: 'one', tier: 'any', shelf: 'leave', hand: 0.6, tools: true, order: false, staple: false, lazy: 0.1 },
} satisfies Record<string, Plan>;

const rods = new Map<string, Rod>();
/** 手の確かさごとに、実際の指の動きから棒を作る */
export function pulled(hand: number, seed: number): Rod { const n = seed % 24, key = `${hand}/${n}`, had = rods.get(key); if (had) return had; const r = dice(n + 5), c = rodOf(n), f = fingers(), w = 3.4 + (1 - hand) * r() * 12, rad = 120, thin = hand > 0.7 ? 0.3 : 0.34; let t = 0, a = 0, x = rad, y = 0; while (!(ready(c) && thick(c) <= Math.min(CUT, thin)) && !done(c) && t < 90) { a += w * (1 + (1 - hand) * Math.sin(t * 2) * 0.5) / 60; const X = Math.cos(a) * rad, Y = Math.sin(a) * rad * (r() < (1 - hand) * 0.3 ? 0.1 : 1); slide(f, X - x, Y - y); x = X; y = Y; stroke(f, c, 1 / 60); t += 1 / 60; if (c.heat < STIFF + 0.03 && hand > 0.5) warm(c); } rods.set(key, c); return c; }
const mean = (d: Design) => KINDS.reduce((a, k) => a + liking(k, d), 0) / KINDS.length;
const slotValue = (s: State, i: number) => { const cs = callers(s); return cs.reduce((a, c) => a + odds(s, c, i).p, 0) / cs.length; };

export function playWeek(seed: number, p: Plan): State {
  const r = dice(seed * 31 + 7); let s = start(seed), n = 0; const design = (): Design => { if (p.art === 'one') return TEHON.sun; if (p.art === 'asis') return TEHON[TEHON_IDS[(seed + n++) % 6]!]; if (p.art === 'dye') return dye(TEHON[TEHON_IDS[(seed + n++) % 6]!], 1 + Math.floor(r() * 4)); return Array.from({ length: 5 }, () => chance(Math.floor(r() * 1e6))).filter((d) => own(d) === 2).sort((a, b) => mean(b) - mean(a))[0] ?? chance(seed); };
  const ordered = (s: State): Design | null => { for (let k = 0; k < 60; k++) { const d = k < 30 ? dye(TEHON[TEHON_IDS[k % 6]!], Math.floor(k / 6)) : chance(k * 13 + seed), hits = askOf(s).test(d).filter(Boolean).length; if (hits >= (k < 30 ? 3 : 2)) return d; } return null; };
  for (let guard = 0; guard < 20 && s.phase !== 'end' && s.phase !== 'shut'; guard++) {
    while (s.pots > 0) { if (r() < p.lazy) { s = { ...s, pots: s.pots - 1 }; continue; } const good = s.book.filter((b) => staple(b) && b.tired < 0.25).sort((a, b) => mean(b.design) - mean(a.design))[0]; if (p.staple && good && r() < 0.5) { s = again(s, good.id); continue; } const fav = s.book.filter((b) => b.well === 1 && b.tired < 0.2).sort((a, b) => mean(b.design) - mean(a.design))[0], want = p.order && s.order.state === 'open' && !s.book.some((b) => askOf(s).test(b.design).every(Boolean)) ? ordered(s) : null; s = cook(s, want ?? (fav && p.art !== 'one' && r() < 0.5 ? fav.design : design()), pulled(p.hand, Math.floor(r() * 1000)), '').s; }
    if (p.order && due(s)) { const b = [...s.stock].filter((b) => b.bags >= 4).sort((x, y) => askOf(s).test(patOf(s, y.pat)!.design).filter(Boolean).length - askOf(s).test(patOf(s, x.pat)!.design).filter(Boolean).length)[0]; if (b && (askOf(s).test(patOf(s, b.pat)!.design).every(Boolean) || s.day >= 6)) s = hand(s, b.id); }
    if (p.shelf === 'read') { const ranked = [...s.stock].sort((a, b) => mean(patOf(s, b.pat)!.design) - patOf(s, b.pat)!.tired - mean(patOf(s, a.pat)!.design) + patOf(s, a.pat)!.tired); ranked.slice(0, slotsOf(s)).forEach((b, i) => { s = place(s, i, b.id); }); for (const b of ranked.slice(1)) { if (match(s)) break; s = place(s, 1, b.id); } }
    const left = [0, 1, 2, 3, 4, 5, 6].slice(s.day - 1), supply = s.stock.reduce((a, b) => a + b.bags, 0) + left.slice(1).reduce((a, d) => a + potsOf(d + 1) * 12, 0), crowd = left.reduce((a, d) => a + [9, 10, 12, 8, 13, 13, 33][d]! * 0.75, 0), keepFor = supply < crowd ? 16 : 2; for (let i = 0; i < slotsOf(s); i++) { if (!batchOf(s, s.shelf[i]?.batch)) continue; if (p.tier !== 'read') { s = price(s, i, p.tier === 'any' ? (Math.floor(r() * 3) as Tier) : p.tier); continue; } let best: Tier = 1, top = -1; for (const t of [0, 1, 2] as const) { s = price(s, i, t); const y = slotValue(s, i) * (YEN.price[t] - keepFor); if (y > top) { top = y; best = t; } } s = price(s, i, best); }
    s = openShop(settle(s)); while (s.phase === 'open') s = serve(s, s.taste > 0 && callers(s)[s.at]?.roll[2]! > 0.4)!.s;
    if (p.order && due(s) && s.day === 6) { const b = s.stock.find((b) => b.bags >= 4); if (b) s = hand(s, b.id); }
    if (p.tools) for (const t of ['shelf', 'paper', 'brazier'] as Tool[]) if (s.cash - YEN.living - owed(s) > (p.art === 'one' ? 180 : 330) + (s.day < 3 ? s.tab : 0) && s.day < 6) s = buy(s, t);
    s = sleep(s);
  } return s;
}
/** 払った後に残る身代。道具は買った値で数える */
export const worth = (s: State) => s.cash + s.tools.reduce((a, t) => a + TOOLS[t].yen, 0) - s.bills.filter((b) => b.what === 'late' && b.day > FAIR).reduce((a, b) => a + b.yen, 0);
