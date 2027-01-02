import { describe, expect, it } from 'vitest';
import { PLANS, evening, playDay, playWinter } from '../src/core/bot';
import { AUTUMN, LAST, dayOf } from '../src/core/days';
import * as Z from '../src/core/hatsu';
import { revive } from '../src/core/save';
import { WAGE, ask, back, begin, beginAutumn, beginWinter, bid, call_on, canAsk, canBack, canKeep, canPay, canPledge, cut, deal, from, mindsOf, onward, pledge, power, profit, ride, sellAll, shareOf, toBid, toLook, toShop, toSell, toWinter, visitRival, type Week } from '../src/core/week';

const none = { old: 0, sushi: 0, rookie: 0, big: 0 }, two = { old: 2, sushi: 2, rookie: 2, big: 0 };
/** 初競りの朝、下見まで */
const eve = (seed: number, o: Partial<Week> = {}): Week => toLook({ ...from(seed, LAST, { cash: 9e7 }), favor: two, ...o });
const through = (w: Week, me: boolean) => { w = toBid(w); while (w.phase === 'bid') w = w.lot!.over ? onward(w) : bid(w, me); for (let i = 0; i < 9 && (w.phase === 'cut' || w.phase === 'open'); i++) w = w.phase === 'cut' ? cut(w, 0.1) : toSell(w); return w.phase === 'sell' ? sellAll(w) : w; };

describe('借りから這い上がる道', () => {
  const broke = (day: number, o: Partial<Week> = {}) => toLook({ ...from(5, day, { cash: 200000, owed: 400000 }), ...o });
  it('借りがあるか、手元が一本分に届かない朝だけ、老舗が声をかけてくる。七日目までは無い', () => { expect(ride(broke(16))).toBe(true); expect(ride(broke(8))).toBe(true); expect(ride(broke(7))).toBe(false); expect(ride(broke(16, { owed: 0, cash: 900000 }))).toBe(false); expect(ride(broke(16, { owed: 0 }))).toBe(true); });
  it('そばへ行かず、貸しも使わずに組め、手元に金が無くても手を上げられる。刻は減らない', () => { const w = broke(16), id = w.fish.findIndex((f) => canPay({ ...w, owed: 0, cash: 9e7 }, 100, f)), n = deal(w, 'pair', 'old', id); if (!n.deal) return; expect(n.deal.ok).toBe(true); expect(n.favor).toEqual(w.favor); expect(n.time).toBe(w.time); expect(shareOf(n, n.fish[id]!)).toBe(0.5); expect(canPay(n, 9000, n.fish[id]!)).toBe(true); });
  it('買わない朝は手間賃が残る。借りが無ければ場所代がかかる', () => { const q = (w: Week) => { let g = toBid(w); while (g.phase === 'bid') g = g.lot!.over ? onward(g) : bid(g, false); return g; }; const a = q(broke(16)), b = q(broke(16, { owed: 0, cash: 900000 })); expect(a.phase).toBe('why'); expect(profit(a)).toBe(WAGE); expect(profit(b)).toBeLessThan(0); });
});
describe('冬の進み', () => {
  it('十四日を遊びきれて、同じ種なら同じ。結びが必ず付く', () => { const a = playWinter(3, PLANS.mix), b = playWinter(3, PLANS.mix); expect(a.phase).toBe('end'); expect(a.day).toBe(LAST); expect(a.close).not.toBeNull(); expect(JSON.stringify(a)).toBe(JSON.stringify(b)); });
  it('秋を終えた人は、貸しも借りも持ち越す', () => { const w: Week = { ...beginAutumn(4), day: AUTUMN, phase: 'end', owed: 50000, favor: { ...none, sushi: 2 } }, n = toWinter(w); expect([n.day, n.phase, n.owed, n.favor.sushi]).toEqual([AUTUMN + 1, 'order', 50000, 2]); expect(toWinter(n)).toBe(n); expect(toWinter(begin(1)).day).toBe(1); });
  it('秋までの版の保存も、途中からそのまま続く', () => { const w = bid(toBid(toLook(beginAutumn(8))), true), old = JSON.parse(JSON.stringify(w)); old.v = 4; for (const k of ['pledges', 'rumor', 'ring', 'close', 'tried']) delete old[k]; const n = revive(old)!; expect(n.v).toBe(w.v); expect(n.lot).toEqual(w.lot); expect(n.pledges).toEqual([]); expect(n.rumor).toEqual(none); });
  it('初競りの前の晩は六日あくので、身を持ち越せない', () => { let w = beginWinter(4); for (let d = AUTUMN + 1; d < LAST - 1; d++) w = evening(playDay(w, PLANS.mix), PLANS.mix); w = playDay(w, PLANS.mix); expect(w.kept.length).toBe(0); w = evening(w, PLANS.mix); expect(w.items.length).toBe(0); expect(w.day).toBe(LAST); void canKeep; });
});
describe('噂', () => {
  it('集めるほど幅が狭くなり、三つ集めれば本当の額から大きくは外れない', () => { expect(Z.rumorOf(1, 'old', 0)).toBeNull(); for (let s = 1; s < 80; s++) for (const r of ['old', 'sushi', 'rookie', 'big'] as const) { const b = [1, 2, 3].map((n) => Z.rumorOf(s, r, n)!), v = Z.willOf(s, r); expect(b[2]![1] - b[2]![0]).toBeLessThan(b[0]![1] - b[0]![0]); expect(v).toBeGreaterThan(b[2]![0] * 0.9 - 60000); expect(v).toBeLessThan(b[2]![1] * 1.1 + 60000); } });
  it('冬は、そばへ行っても、店へ挨拶に行っても増える。秋は増えない', () => { expect(visitRival(toLook(beginWinter(3)), 'old').rumor.old).toBe(1); expect(visitRival(toLook(beginAutumn(3)), 'old').rumor.old).toBe(0); const w: Week = { ...beginWinter(3), phase: 'shop' }; expect(call_on(w, 'sushi').rumor.sushi).toBe(1); });
});
describe('初競り', () => {
  it('約束は、その晩に寄った、付き合いの深い店とだけ', () => { const w: Week = { ...from(3, 35, {}), phase: 'shop', trust: { sushi: 4, kappo: 1, shokudo: 4, shidashi: 4 } }, v = call_on(w, 'sushi'); expect(canPledge(w, 'sushi')).toBe(false); expect(canPledge(v, 'sushi')).toBe(true); const n = pledge(v, 'sushi'); expect(n.pledges.length).toBe(1); expect(canPledge(n, 'sushi')).toBe(false); expect(canPledge(call_on(w, 'kappo'), 'kappo')).toBe(false); });
  it('貸しを使えるのは二人まで。使った人は競らず、組むと払いが軽くなる', () => { let w = eve(6); w = ask(w, 'call', 'old'); w = ask(w, 'pair', 'sushi'); expect(canAsk(w, 'call', 'rookie')).toBe(false); expect(w.favor).toEqual({ old: 1, sushi: 1, rookie: 2, big: 0 }); expect(shareOf(w, w.fish[0]!)).toBe(0.5); const l = toBid(w).lot!; expect(Object.keys(l.limit).sort()).toEqual(['big', 'rookie']); expect(ask(eve(6, { favor: none }), 'call', 'old').ring.calls).toEqual([]); });
  it('借りがあれば、組めるのは老舗だけ。貸しは要らない', () => { const w = eve(6, { owed: 300000, favor: none }); expect(canAsk(w, 'pair', 'sushi')).toBe(false); expect(ask(w, 'pair', 'old').ring.mates).toEqual(['old']); });
  it('落とすと、約束の店は決めた値で一丁を買う。組めば二丁が残る', () => { const pledges = [{ shop: 'sushi' as const, yen: 1500000 }, { shop: 'kappo' as const, yen: 900000 }]; const a = through(eve(6, { pledges }), true); expect(a.phase).toBe('why'); expect(a.close).toBe('solo'); expect(a.sales.length).toBe(4); expect(a.sales.find((s) => s.shop === 'sushi')!.yen).toBe(1500000); const b = through(ask(eve(6, { pledges }), 'pair', 'old'), true); expect(b.close).toBe('ring'); expect(b.sales.length).toBe(2); expect(b.haul[0]!.paid).toBe(Math.round(b.taken[0]!.price * b.fish[0]!.kg * 0.5)); });
  it('買えなければ、約束の店との付き合いが傷む', () => { const w = eve(6, { pledges: [{ shop: 'sushi', yen: 900000 }], trust: { sushi: 4, kappo: 3, shokudo: 3, shidashi: 3 } }), n = through(w, false); expect(n.close).toBe('pass'); expect(n.trust.sushi).toBeCloseTo(4 - Z.BROKEN); expect(n.trust.kappo).toBe(3); expect(toShop(n).phase).toBe('end'); });
  it('後押しすると自分は競れず、その人が落とせば礼が入る', () => { let won = 0, lost = 0; for (let s = 1; s < 40; s++) { const w = back(eve(s), 'sushi'); expect(bid(toBid(w), true).lot!.me).toBe(false); const n = through(w, false); expect(n.close).toBe('back'); const y = n.taken[0]!.who === 'sushi' ? Z.THANKS : Z.NOD; expect(profit(n)).toBe(y); if (y === Z.THANKS) won++; else lost++; } expect(won).toBeGreaterThan(3); expect(lost).toBeGreaterThan(3); expect(canBack(ask(eve(2), 'call', 'old'), 'sushi')).toBe(false); });
  it('一度でも手を上げて負けたら「届かず」、上げなければ「見送り」', () => { const w = bid(toBid(eve(3)), true); let g = w; while (g.phase === 'bid') g = g.lot!.over ? onward(g) : bid(g, false); expect(g.close).toBe('lost'); });
  it('約束の分だけ、競りに使える金が増える', () => { const w = eve(3, { cash: 1000000, pledges: [] }), n = { ...w, pledges: [{ shop: 'sushi' as const, yen: 800000 }] }; expect(power(n) - power(w)).toBe(800000); expect(power(w)).toBe(1000000 + Z.TAB); });
});
void mindsOf; void dayOf;
