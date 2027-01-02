import { describe, expect, it } from 'vitest';
import { PLANS, evening, playAutumn, playDay } from '../src/core/bot';
import { AUTUMN, SUMMER, dayOf } from '../src/core/days';
import * as G from '../src/core/guji';
import { suits, type Feast } from '../src/core/ryotei';
import { revive } from '../src/core/save';
import { begin, beginAutumn, bid, boxOf, canDeal, canServe, cut, deal, inspect, mindsOf, onward, pactOn, purseOf, salt, sell, serve, sellAll, shareOf, tender, toAutumn, toBid, toLook, toSell, visitRival, type Item, type Week } from '../src/core/week';

const at = (seed: number, day: number, o: Partial<Week> = {}): Week => { let w = beginAutumn(seed); for (let d = SUMMER + 1; d < day; d++) w = evening(playDay(w, PLANS.lone), PLANS.lone); return { ...w, ...o }; };
/** そばへ行って、話ができる所まで */
const near = (seed: number, day = 18, who: 'old' | 'sushi' | 'rookie' = 'old') => visitRival(toLook(at(seed, day, { owed: 0, favor: { old: 2, sushi: 2, rookie: 2, big: 0 }, sore: { old: 0, sushi: 0, rookie: 0, big: 0 } })), who);
const win = (w: Week, id: number) => { w = toBid(w); for (let i = 0; i < 400 && w.phase === 'bid'; i++) w = w.lot!.over ? onward(w) : bid(w, w.at === id); return w; };

describe('秋の進み', () => {
  it('十四日を遊びきれて、同じ種なら同じ結果になる', () => { const a = playAutumn(3, PLANS.mix), b = playAutumn(3, PLANS.mix); expect(a.phase).toBe('end'); expect(a.day).toBe(AUTUMN); expect(a.past.length).toBe(14); expect(JSON.stringify(a)).toBe(JSON.stringify(b)); });
  it('夏を終えた人は、金も借りも付き合いも目利き帳も持ち越す', () => { const w: Week = { ...begin(4), day: SUMMER, phase: 'end', cash: 654321, owed: 120000, tricks: ['ice'], ups: ['tank'], tank: 3 }, n = toAutumn(w); expect([n.day, n.phase, n.cash, n.owed, n.tricks[0], n.tank]).toEqual([SUMMER + 1, 'order', 654321, 120000, 'ice', 0]); expect(n.ups).toEqual(['tank', 'cold']); expect(n.favor.old).toBe(0); expect(toAutumn(n)).toBe(n); });
  it('秋の無かった版の保存は、途中からでもそのまま続く', () => { const w = bid(toBid(toLook(begin(8))), true), old = JSON.parse(JSON.stringify(w)); old.v = 3; for (const k of ['favor', 'deal', 'slips', 'feast', 'feasts']) delete old[k]; delete old.sore.big; const n = revive(old)!; expect(n.v).toBe(w.v); expect(n.lot).toEqual(w.lot); expect(n.favor.old).toBe(0); expect(n.sore.big).toBe(0); });
  it('どの場面の保存も、読み戻せば同じ', () => { let w = at(5, 18); const p = PLANS.mix; for (const s of [w, toLook(w), near(5), playDay(w, p)]) expect(revive(JSON.parse(JSON.stringify(s)))).toEqual(s); w = playDay(w, p); expect(w.phase).toBe('why'); });
});
describe('大店の買い付け係', () => {
  it('中身が変わっても、付ける値は変わらない', () => { const w = toLook(at(6, 15)), f = w.fish.map((x) => ({ ...x, truth: { fat: 0, hue: 0, burn: 1 } })); expect(toBid({ ...w, fish: f }).lot!.limit.big).toBe(toBid(w).lot!.limit.big); });
  it('一日の金より多くは使わない。使えば、残りが減る', () => { for (let s = 1; s < 40; s++) { let w = toBid(toLook(at(s, 15))); const had = purseOf(w); while (w.phase === 'bid') w = w.lot!.over ? onward(w) : bid(w, false); expect(purseOf(w)).toBeGreaterThanOrEqual(0); if (Object.values(w.taken).some((t) => t.who === 'big')) expect(purseOf(w)).toBeLessThan(had); } });
  it('夏には来ない', () => { expect('big' in toBid(toLook(begin(3))).lot!.limit).toBe(false); });
});
describe('人との取り決め', () => {
  it('一朝に一つだけ。そばへ行った人とだけ', () => { const w = near(7); expect(canDeal(w, 'yield', 'sushi')).toBe(false); const d = deal(w, 'yield', 'old', 0); expect(d.deal!.kind).toBe('yield'); expect(canDeal(d, 'call', 'old')).toBe(false); expect(deal(d, 'call', 'old', 0)).toBe(d); });
  it('譲った魚には、手を上げられない', () => { const w = toBid(deal(near(7), 'yield', 'old', 0)); expect(bid(w, true).lot!.me).toBe(false); });
  it('要る朝の人に、焼けていない魚を譲ると貸しになる。要らない朝や焼けた魚では、ならない', () => { let yes = 0, no = 0; for (let s = 1; s < 50; s++) { const w = { ...near(s), favor: { old: 0, sushi: 0, rookie: 0, big: 0 } }; if (w.fish.length < 2) continue; let g = toBid(deal(w, 'yield', 'old', 0)); while (g.phase === 'bid') g = g.lot!.over ? onward(g) : bid(g, false); if (g.phase === 'sell') g = sellAll(g); if (g.phase !== 'why') continue; const good = mindsOf(w).old.need > 0 && w.fish[0]!.truth.burn < 0.5; expect(g.favor.old > 0).toBe(good); if (good) yes++; else no++; } expect(yes).toBeGreaterThan(5); expect(no).toBeGreaterThan(5); });
  it('貸しを使うと、その人は今朝どの魚にも手を上げない', () => { let w = near(7); const n = deal(w, 'call', 'old', 0); expect(n.favor.old).toBe(1); w = toBid(n); while (w.phase === 'bid') { expect(w.lot!.up.includes('old')).toBe(false); w = w.lot!.over ? onward(w) : bid(w, false); } });
  it('組むと、払いも身も半分。内訳を足すと儲けに合う。要らない人には断られ、貸しは減らない', () => {
    let ok = 0, no = 0; for (let s = 1; s < 40; s++) { const w = near(s), n = deal(w, 'pair', 'old', 0); if (mindsOf(w).old.need === 0) { expect(n.deal!.ok).toBe(false); expect(n.favor.old).toBe(2); no++; continue; } if (!n.deal?.ok) continue; expect(n.deal.est).toEqual(mindsOf(w).old.est[0]); expect(shareOf(n, n.fish[0]!)).toBe(0.5); let g = win(n, 0); const h = g.haul[0]; if (!h) continue; expect(h.half).toBe('old'); expect(h.paid).toBe(Math.round(g.taken[0]!.price * g.fish[0]!.kg * 0.5)); for (let i = 0; i < 9 && g.phase !== 'sell'; i++) g = g.phase === 'cut' ? cut(g, 0.1) : toSell(g); expect(g.items.filter((x) => x.fish === 0).map((x) => x.part)).toEqual(['back', 'belly']); g = sellAll(g); const a = g.haul[0]!.account!; expect(a.hoped + a.lines.reduce((x, l) => x + l.yen, 0)).toBe(a.real); ok++; } expect(ok).toBeGreaterThan(3); expect(no).toBeGreaterThan(3); });
  it('借りがあれば、組めるのは老舗だけ', () => { expect(canDeal({ ...near(7, 18, 'sushi'), owed: 1 }, 'pair', 'sushi')).toBe(false); expect(canDeal({ ...near(7), owed: 1 }, 'pair', 'old')).toBe(true); });
  it('組んだ一本は、買える本数に数えない', () => { for (let s = 1; s < 60; s++) { const n = deal(near(s, 21), 'pair', 'old', 0); if (pactOn(n, 'pair') !== 0) continue; let w = toBid({ ...n, cash: 9e7, ups: ['helper', 'cold'] }); for (let i = 0; i < 400 && w.phase === 'bid'; i++) w = w.lot!.over ? onward(w) : bid(w, true); expect(w.haul.filter((h) => !h.half).length).toBe(1); expect(w.haul.length).toBe(2); return; } throw new Error('組める朝が無い'); });
});
describe('グジの入札', () => {
  it('一番高い紙が買う。同じ値なら、相手に落ちる。紙は一日に一度', () => { expect(G.judge({ old: 50000, me: 50000 }).who).toBe('old'); expect(G.judge({ old: 50000, me: 50500 })).toEqual({ who: 'me', price: 50500 }); const w = toLook(at(4, 17)), n = tender(w, 400000); expect(n.slips.at(-1)!.who).toBe('me'); expect(n.cash).toBe(w.cash - 400000); expect(n.items.filter((x) => x.part === 'guji').length).toBe(G.COUNT); expect(tender(n, 1000)).toBe(n); });
  it('新米は前に落ちた値に付いてくる。自分で買った次の朝は下げる', () => { const last = (who: 'old' | 'rookie', price: number): G.Slip => ({ day: 17, size: 1, seem: 0.5, bids: {}, who, price }); const w = at(4, 18), b = boxOf(w), m = mindsOf(w), f = (l: G.Slip) => G.slipsOf(4, 18, b, m, l).rookie!; expect(f(last('old', 80000))).toBeGreaterThan(80000); expect(f(last('rookie', 80000))).toBeLessThan(72000); });
  it('大店の紙は、身のよさで変わらない', () => { const w = at(4, 18), m = mindsOf(w), b = boxOf(w); expect(G.slipsOf(4, 18, { ...b, good: 0 }, m, null).big).toBe(G.slipsOf(4, 18, { ...b, good: 1 }, m, null).big); });
  it('塩をしたグジは翌日に残り、割烹で高くなる', () => { let w = tender(toLook(at(4, 17)), 300000); w = { ...w, phase: 'sell' }; const x = w.items.filter((i) => i.part === 'guji'), y = w.sales.length; w = salt(w, x[0]!.no); w = sellAll(w); expect(w.sales.slice(y).filter((k) => k.part === 'guji').length).toBe(3); expect(w.phase).toBe('why'); w = evening(w, PLANS.lone); const k = w.items.find((i) => i.part === 'guji')!; expect([k.age, k.salt]).toEqual([1, true]); const t = w.trust; expect(G.fetch('kappo', 18, 0.5, 1, true, 0, t)).toBeGreaterThan(G.fetch('kappo', 18, 0.5, 1, false, 0, t) * 1.3); });
});
describe('料亭', () => {
  const f: Feast = { ask: 16, due: 19, age: 1, part: 'belly', key: 'fat', min: 0.56, taken: true, done: false };
  it('約束の日に、約束の晩だけ寝かせた身しか受け取らない', () => { const t = { fat: 0.7, hue: 0.5, burn: 0 }, x = { part: 'belly', age: 1, fine: 0 }; expect(suits(f, 19, x, t)).toBe(true); expect(suits(f, 18, x, t)).toBe(false); expect(suits(f, 19, { ...x, age: 0 }, t)).toBe(false); expect(suits(f, 19, x, { ...t, fat: 0.4 })).toBe(false); expect(suits({ ...f, taken: false }, 19, x, t)).toBe(false); });
  it('届ければ、どの店より高い', () => { const x: Item = { no: 900, part: 'belly', t: { fat: 0.8, hue: 0.7, burn: 0 }, kg: 15, age: 1, fish: -1, fine: 0 }, w: Week = { ...at(4, 19), phase: 'sell', items: [x], feast: f }; expect(canServe(w, x)).toBe(true); const a = serve(w, 900).sales.at(-1)!.yen, b = sell(w, 900, 'sushi').sales.at(-1)!.yen; expect(a).toBeGreaterThan(b * 1.3); });
  it('約束の日も、買う日も、市場の休みに当たらない', () => { for (const [due, age] of [[19, 1], [23, 2], [28, 1]] as const) { expect(dayOf(due).shut).toBe(false); expect(dayOf(due - age).shut).toBe(false); } });
});
void inspect;
