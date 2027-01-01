import { describe, expect, it } from 'vitest';
import { PLANS, playDay, playWeek, type Plan } from '../src/core/bot';
import { dream, mean, span } from '../src/core/belief';
import { DAYS, LAST } from '../src/core/days';
import { LOOKS, TRICKS, landing, look, suspect } from '../src/core/fish';
import { minds } from '../src/core/rivals';
import { SAVE, load, revive, store, type Box } from '../src/core/save';
import { bestSale, bestYen, newTrust, ordersOf, worth } from '../src/core/shops';
import { PURSE, begin, bid, canHide, cut, inspect, left, mindsOf, onward, power, profit, sell, take, talk, toBid, toLook, toSell, tomorrow, watch, wonFish, type Week } from '../src/core/week';
import { truthTest } from '../scripts/why';

/** 調整には使っていない種 */
const FRESH = 50001, seeds = (n: number) => Array.from({ length: n }, (_, i) => FRESH + i), purse = (p: Plan, n: number) => seeds(n).reduce((a, s) => a + playWeek(s, p).cash - PURSE, 0) / n;
describe('魚と手がかり', () => {
  it('同じ種なら、同じ魚・同じ手がかり・同じ相手', () => { expect(landing(5, 3)).toEqual(landing(5, 3)); const f = landing(5, 3)[0]!; expect(look(f, 'tail', 5, 3)).toEqual(look(f, 'tail', 5, 3)); expect(minds(landing(5, 3), 5, 3)).toEqual(minds(landing(5, 3), 5, 3)); });
  it('旋網と暑い日は焼けが多く、脳を締めた魚は少ない', () => { const rate = (q: (d: number, f: ReturnType<typeof landing>[number]) => boolean) => { let a = 0, n = 0; for (let s = 0; s < 500; s++) for (let d = 1; d <= LAST; d++) for (const f of landing(s, d)) if (q(d, f)) { n++; if (f.truth.burn > 0.3) a++; } return a / n; }; expect(rate((_, f) => f.gear === 'purse')).toBeGreaterThan(rate((_, f) => f.gear === 'line') + 0.12); expect(rate((d, f) => d === 4 && f.gear === 'line')).toBeGreaterThan(rate((d, f) => d === 1 && f.gear === 'line') + 0.05); expect(rate((_, f) => f.gear === 'line' && f.spiked)).toBeLessThan(rate((_, f) => f.gear === 'line' && !f.spiked)); });
  it('騙される条件がそろうと、手がかりは決まった向きに外れる。そろわなければ、ほぼ外れない', () => { const e: Record<string, number[]> = { ice: [], ice0: [], soft: [], soft0: [] }; for (let s = 0; s < 600; s++) for (const f of landing(s, 3)) { e[f.iced ? 'ice' : 'ice0']!.push(look(f, 'tail', s, 3).hue! - f.truth.hue); e[f.days === 3 ? 'soft' : 'soft0']!.push(look(f, 'belly', s, 3).fat! - f.truth.fat); } const m = (k: string) => e[k]!.reduce((a, b) => a + b, 0) / e[k]!.length; expect(m('ice')).toBeGreaterThan(0.15); expect(Math.abs(m('ice0'))).toBeLessThan(0.02); expect(m('soft')).toBeGreaterThan(0.15); expect(Math.abs(m('soft0'))).toBeLessThan(0.02); });
  it('画面の目安は、騙し方を知っていれば八割がた本当の値を含む。知らないと、それより外れる', () => { let a = 0, b = 0, n = 0; for (let s = 0; s < 150; s++) for (const d of [3, 4, 7]) for (const f0 of landing(s, d)) { const f = { ...f0, seen: Object.fromEntries(LOOKS.map((l) => [l, look(f0, l, s, d)])) }; if (!TRICKS.some((k) => suspect(f, k))) continue; const v = (bestYen(f.truth, f.kg, [], newTrust(), 0.97) - 38000) / f.kg, inn = (x: [number, number]) => v >= x[0] && v <= x[1]; n++; if (inn(span(dream(f, d, [], newTrust(), TRICKS)))) a++; if (inn(span(dream(f, d, [], newTrust(), [])))) b++; } expect(a / n).toBeGreaterThan(0.68); expect(a / n).toBeLessThan(0.95); expect(b / n).toBeLessThan(a / n - 0.05); });
});
describe('店と注文', () => {
  it('速い合計は、ゆっくりの合計と同じ', () => { for (let s = 0; s < 300; s++) { const t = newTrust(), o = ordersOf(s, 7, t).map((x) => ({ ...x, taken: true })), f = landing(s, 7)[0]!; expect(Math.abs(bestYen(f.truth, f.kg, o, t) - bestSale(f.truth, f.kg, o, t).yen)).toBeLessThan(600); } });
  it('脂が乗るほど高く、身焼けすると安い', () => { expect(worth({ fat: 0.9, hue: 0.6, burn: 0 })).toBeGreaterThan(worth({ fat: 0.4, hue: 0.6, burn: 0 }) * 1.15); expect(worth({ fat: 0.9, hue: 0.6, burn: 0.7 })).toBeLessThan(worth({ fat: 0.9, hue: 0.6, burn: 0 }) * 0.6); });
});
describe('七日の進み', () => {
  const upTo = (s: number, p: (w: Week) => boolean) => { let w = begin(s); for (let i = 0; i < LAST; i++) { let a = w; if (a.phase === 'order') a = toLook(a); if (p(a)) return a; w = tomorrow(playDay(w, PLANS.both)); } throw new Error('無い'); };
  it('刻は使った分だけ減り、無くなれば何も見られない。開いていない手は使えない', () => { let w = begin(3); expect(watch(w, 'old')).toBe(w); expect(talk(w, 'old').heard.length).toBe(DAYS[0]!.talk ? 1 : 0); for (const f of w.fish) for (const l of LOOKS) w = inspect(w, f.id, l); expect(w.time).toBe(0); expect(w.fish.flatMap((f) => Object.keys(f.seen)).length).toBe(DAYS[0]!.time); });
  it('払えない値では手が上がらない。元手を割っても、買える額は残る', () => { let w: Week = { ...begin(3), cash: -900000 }; expect(power(w)).toBeGreaterThan(300000); w = toBid(w); while (w.phase === 'bid') { while (!w.lot!.over) w = bid(w, true); w = onward(w); } if (w.won >= 0) expect(w.paid).toBeLessThanOrEqual(power({ ...w, cash: -900000 })); });
  it('一つも買わない週も、何でも買う週も、終わりまで行く', () => { let w = begin(9); for (let d = 0; d < LAST; d++) { w = toLook(w); w = toBid(w); while (w.phase === 'bid') { while (!w.lot!.over) w = bid(w, false); w = onward(w); } expect(w.phase).toBe('why'); w = tomorrow(w); } expect(w.phase).toBe('end'); expect(w.cash).toBe(PURSE - 12000 * LAST); expect(playWeek(9, PLANS.greedy).phase).toBe('end'); });
  it('見ずに老舗の影を二度追うと、三度目からは老舗がわざと粘る', () => { const w = begin(4), f = w.fish[0]!, a = toBid(w).lot!.limit.old, b = toBid({ ...w, shadow: 2 }).lot!.limit.old, c = toBid({ ...inspect(w, f.id, 'dig'), shadow: 2 }).lot!.limit.old; expect(b).toBeGreaterThan(a * 1.2); expect(c).toBe(a); });
  it('果たせない注文は付き合いを傷め、黙って売った焼けは、たいてい知れる', () => {
    const w0 = upTo(12, (w) => w.orders.length > 0 && w.day === 3); let w = toLook(take({ ...w0, phase: 'order' }, 0, true)); const shop = w.orders[0]!.shop, was = w.trust[shop]; w = toBid(w); while (w.phase === 'bid') { while (!w.lot!.over) w = bid(w, false); w = onward(w); } expect(w.trust[shop]).toBeLessThan(was);
    let found = 0, n = 0; for (let s = 1; s < 900 && n < 40; s++) { let x = playDayTo(begin(s)); if (x?.phase !== 'sell' || !canHide(wonFish(x)!.truth)) continue; n++; while (left(x).length && x.phase === 'sell') x = sell(x, left(x)[0]!, 'sushi', true); const y = tomorrow(x); if (y.news.some((k) => k.kind === 'found')) { found++; expect(y.trust.sushi).toBeLessThan(x.trust.sushi); } } expect(n).toBeGreaterThan(10); expect(found / n).toBeGreaterThan(0.8); });
  const playDayTo = (w: Week): Week | null => { w = toBid(toLook(w)); while (w.phase === 'bid') { while (!w.lot!.over) w = bid(w, true); w = onward(w); } while (w.phase === 'cut') w = cut(w, 0); return w.phase === 'open' ? toSell(w) : null; };
  it('一手ごとに保存して読み直した週は、通した週と同じ結果になる', () => {
    const go = (reload: boolean) => { const m = new Map<string, string>(), b: Box = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) }, $ = (w: Week) => { if (!reload) return w; expect(store(b, w)).toBe(true); return load(b)!; }; let w = $(begin(77)); while (w.phase !== 'end') { if (w.phase === 'order') w = $(toLook($(take(w, 0, true)))); else if (w.phase === 'look') { w = $(watch(w, 'old')); w = $(talk(w, 'sushi')); w = $(inspect(w, 0, 'dig')); w = $(toBid(w)); } else if (w.phase === 'bid') { w = $(bid(w, w.lot!.price < 3600)); if (w.lot!.over) w = $(onward(w)); } else if (w.phase === 'cut') w = $(cut(w, 0.3)); else if (w.phase === 'open') w = $(toSell(w)); else if (w.phase === 'sell') w = $(sell(w, left(w)[0]!, 'kappo', true)); else w = $(tomorrow(w)); } return w; };
    expect(go(true)).toEqual(go(false)); });
  it('壊れた保存や知らない版は、読まずに捨てる', () => { const b = (v: string): Box => ({ getItem: () => v, setItem: () => { throw new Error('満杯'); }, removeItem: () => {} }); expect(load(b('{oops'))).toBeNull(); expect(load(b('{"v":99}'))).toBeNull(); expect(load(null)).toBeNull(); expect(store(b(''), begin(1))).toBe(false); expect(revive(begin(1))?.day).toBe(1); expect(SAVE).toContain('uoichiba'); });
  it('もうけは、売上から払いを引いた額。相手の胸の内は保存に入らない', () => { const w = playDay(begin(21), PLANS.both); if (w.won >= 0) expect(w.cash - PURSE).toBe(profit(w)); expect(JSON.stringify(w)).not.toContain('est'); expect(mindsOf(w).old.nods.length).toBe(w.fish.length); });
});
// 正式な線（1.2倍）は npm run sim の2000週で判定する。ここは220週なので一割ほどぶれる。崩れに気づくための見張りとして、少し低く置く
describe('読み合いの見張り（調整に使っていない種で）', () => {
  it('魚も人も読む人が、どちらか片方の人より、はっきりもうける。影を追うだけ、順に押すだけは届かない', { timeout: 180000 }, () => { const n = 220, both = purse(PLANS.both, n), eyes = purse(PLANS.eyes, n), people = purse(PLANS.people, n); console.log({ both, eyes, people }); expect(both).toBeGreaterThan(eyes * 1.1); expect(both).toBeGreaterThan(people * 1.1); expect(people).toBeLessThan(eyes * 1.05); expect(purse(PLANS.shadow, n)).toBeLessThan(eyes * 0.5); expect(purse(PLANS.tags, n)).toBeLessThan(eyes * 0.5); expect(purse(PLANS.fixed, n)).toBeLessThan(both * 0.8); });
  it('人がその場でできる目分量でも、目安に従うだけの人に勝つ', { timeout: 120000 }, () => { expect(purse(PLANS.thumb, 110)).toBeGreaterThan(purse(PLANS.band, 110) * 1.2); });
  it('振り返りは嘘をつかない。名指しした訳を正してやり直すと、もうかる', { timeout: 120000 }, () => { const t = truthTest(FRESH, 60); for (const k of ['blind', 'tricked', 'people'] as const) expect(t[k]!['正した後'], k).toBeGreaterThan(t[k]!['前の万円'] + 5); });
});
void mean;
