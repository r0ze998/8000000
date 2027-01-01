import { describe, expect, it } from 'vitest';
import { PLANS, playWeek } from '../src/core/bot';
import { CELLS, PIECES, STIFF, THIN, bagsOf, bent, blank, done, from, goodOf, placeOf, rodOf, six, thick, twin, warm } from '../src/core/kumi';
import { fingers, slide, stroke } from '../src/core/pull';
import { pack, unpack } from '../src/core/save';
import { DAYS, FAIR, NEED, YEN, again, askOf, callers, cook, hand, odds, openShop, owed, place, price, serve, settle, sleep, slotsOf, staple, start, type State } from '../src/core/shop';
import { KINDS, liking } from '../src/core/taste';
import { PART_IDS, TEHON, TEHON_IDS, chance, cover, dye, mirror, own } from '../src/core/tehon';
import { ASKS } from '../src/core/words';

/** 指で円を描いて伸ばす。画面の大きさは入らない */
function pull(rad: number, w: number, seed: number, o: { fps?: number; flat?: boolean; still?: boolean; thin?: number; helped?: boolean } = {}) {
  const c = rodOf(seed), f = fingers(), s = 1 / (o.fps ?? 60), n = Math.ceil(s / 0.016); let t = 0, x = rad, y = 0;
  while (thick(c) > (o.thin ?? 0.3) && !done(c) && t < 120) { for (let i = 1; i <= n; i++) { const a = w * (t + (s * i) / n), X = rad * Math.cos(a), Y = o.flat ? 0 : rad * Math.sin(a); slide(f, X - x, Y - y); x = X; y = Y; } stroke(f, c, s, o.helped); t += s; if (c.heat < STIFF + 0.02) warm(c); } return { c, t, good: goodOf(c) };
}
const mean = (f: (seed: number) => number, n = 12) => Array.from({ length: n }, (_, i) => f(i + 1)).reduce((a, b) => a + b, 0) / n, rod = (seed = 1) => pull(120, 3.4, seed).c;
const day = (s: State) => { while (s.pots) s = cook(s, TEHON[TEHON_IDS[s.book.length % 6]!], rod(), '').s; s = openShop(settle(s)); while (s.phase === 'open') s = serve(s)!.s; return s; };

describe('伸ばす', () => {
  it('ふつうの速さと大きさの円なら、どれでもよく出来る', () => { for (const r of [90, 110, 150]) for (const w of [2, 3.4, 5, 6]) expect(mean((s) => pull(r, w, s).good), `r${r} w${w}`).toBeGreaterThanOrEqual(12); });
  it('急ぎすぎる、回さない、では崩れる', () => { expect(mean((s) => pull(150, 9, s).good)).toBeLessThanOrEqual(6); expect(mean((s) => pull(150, 3.4, s, { flat: true }).good)).toBeLessThanOrEqual(6); });
  it('画面が遅くても、出来は変わらない', () => { for (const w of [3.4, 6]) expect(Math.abs(mean((s) => pull(140, w, s, { fps: 8 }).good) - mean((s) => pull(140, w, s).good))).toBeLessThanOrEqual(2); });
  it('回す手を添えてもらえば、横に引くだけでもよい', () => expect(mean((s) => pull(130, 3.4, s, { flat: true, helped: true }).good)).toBeGreaterThanOrEqual(12));
  it('細く伸ばすほど、袋は増える', () => { const a = pull(120, 3.4, 2, { thin: 0.39 }).c, b = pull(120, 3.4, 2, { thin: THIN * 1.02 }).c; expect(bagsOf(b)).toBeGreaterThan(bagsOf(a) + 3); });
  it('狂いのない棒は、組んだままの断面になる', () => { const c = rodOf(1); expect(from(c, 0.5, 0.3, -0.2)).toEqual([0.3, -0.2]); for (let k = 0; k < PIECES; k++) expect(bent(c, placeOf(k))).toBe(0); });
});
describe('柄', () => {
  it('左右の対は行って戻り、六方は六つか一つ', () => CELLS.forEach((_, i) => { expect(twin(twin(i))).toBe(i); expect([1, 6]).toContain(six(i).length); expect(six(i)).toContain(i); }));
  it('手本はそのまま、色替えは一段、描けば自分の柄', () => { for (const k of TEHON_IDS) { expect(own(TEHON[k]), k).toBe(0); expect(own(dye(TEHON[k], 2)), k).toBe(1); } const d = blank(); mirror('six', cover('petal', 20)).forEach((i) => (d.cells[i] = 'blue')); expect(own(d)).toBe(2); expect(own(blank())).toBe(0); });
  it('部品は、どこに置いても何かが入る', () => { for (const p of PART_IDS) CELLS.forEach((_, i) => { const n = cover(p, i).length; expect(n).toBeGreaterThan(0); expect(n, `${p} ${i}`).toBeLessThan(40); }); });
  it('どの客にも、よろこぶ柄がある', () => { const all = [...TEHON_IDS.flatMap((k) => [0, 1, 2, 3, 4].map((n) => dye(TEHON[k], n))), ...Array.from({ length: 80 }, (_, i) => chance(i))]; for (const k of KINDS) expect(Math.max(...all.map((d) => liking(k, d))), k).toBeGreaterThan(0.7); });
  it('一つの柄で、みんなは満足しない', () => { for (const k of TEHON_IDS) expect(Math.min(...KINDS.map((x) => liking(x, TEHON[k]))), k).toBeLessThan(0.55); });
  it('注文の三つの言葉は同時に満たせて、手本のままでは足りない', () => { for (const a of ASKS) { const tries = [...Array.from({ length: 3000 }, (_, i) => chance(i)), ...TEHON_IDS.flatMap((k) => [1, 2, 3, 4].map((n) => dye(TEHON[k], n)))]; const face = { cells: [...TEHON.face.cells], rim: 'red' as const }; mirror('pair', cover('dot', 3)).forEach((i) => (face.cells[i] = 'blue')); expect(Math.max(...[...tries, face].map((d) => a.test(d).filter(Boolean).length)), String(a.id)).toBe(3); for (const k of TEHON_IDS) expect(a.test(TEHON[k]).every(Boolean), `${a.id} ${k}`).toBe(false); } });
});
describe('店', () => {
  it('同じ種と同じ手なら、同じ一週間', () => expect(playWeek(5, PLANS.dye)).toEqual(playWeek(5, PLANS.dye)));
  it('二度よく出来た柄は定番になり、手を動かさずに作れる', () => { let s = start(1); s = { ...s, pots: 3 }; s = cook(s, TEHON.sun, rod(), 'ひ').s; expect(staple(s.book[0]!)).toBe(false); expect(again(s, s.book[0]!.id).pots).toBe(2); s = cook(s, TEHON.sun, rod(), '').s; expect(s.book).toHaveLength(1); expect(staple(s.book[0]!)).toBe(true); const n = s.stock[0]!.bags; s = again(s, s.book[0]!.id); expect(s.pots).toBe(0); expect(s.stock[0]!.bags).toBeGreaterThan(n); });
  it('高い値は買われにくく、安い値は買われやすい', () => { let s = cook(start(2), TEHON.hana, rod(), '').s; const p = ([0, 1, 2] as const).map((t) => { s = price(s, 0, t); return callers(s).reduce((a, c) => a + odds(s, c, 0).p, 0); }); expect(p[0]).toBeGreaterThan(p[1]!); expect(p[1]).toBeGreaterThan(p[2]!); });
  it('棚の瓶は入れ替わり、同じ飴が二つの瓶に入らない', () => { let s: State = { ...start(3), pots: 2 }; s = cook(s, TEHON.sun, rod(), '').s; s = cook(s, TEHON.sea, rod(), '').s; const [a, b] = s.shelf.map((x) => x?.batch); s = place(s, 0, b!); expect(s.shelf.slice(0, 2).map((x) => x?.batch)).toEqual([b, a]); });
  it('来る人の数は、昼の途中で変わらない', () => { let s = openShop(cook(start(4), TEHON.face, rod(), '').s); const n = callers(s).length; s = { ...s, fame: 40 }; expect(callers(s)).toHaveLength(n); });
  it('飴が無くても一日は終わる', () => { const s = day({ ...start(6), pots: 0 }); expect(s.phase).toBe('night'); expect(s.sales.every((x) => x.why === 'empty')).toBe(true); });
  it('払いは一度だけ待ってもらえ、二度目は店じまい。柄帳は残る', () => { let s = start(7); for (let d = 1; d <= 3; d++) s = sleep({ ...day(s), cash: 0 }); expect(s.grace).toBe(false); expect(s.day).toBe(4); s = sleep({ ...day(s), cash: 0 }); s = { ...day(s), cash: 0 }; expect(owed(s)).toBeGreaterThan(0); s = sleep(s); expect(s.phase).toBe('shut'); const t = start(8, s.book, 1); expect(t.book.length).toBe(s.book.length); expect(t.cash).toBe(YEN.start); });
  it('注文は四袋で渡し、渡さなければ市の朝に流れる', () => { let s: State = { ...start(0), day: 6, pots: 3 }; s.order.state = 'open'; s = cook(s, TEHON.sea, rod(), '').s; const b = s.stock[0]!, n = b.bags, c = s.cash, t = hand(s, b.id); expect(t.order.state).toBe('done'); expect(t.stock[0]!.bags).toBe(n - NEED); expect(t.cash).toBeGreaterThan(c); expect(askOf(t).test(TEHON.sea).filter(Boolean)).toHaveLength(t.order.hits); expect(settle({ ...s, day: FAIR }).order.state).toBe('missed'); });
  it('市の日は棚が増え、一週間で終わる', () => { expect(slotsOf({ ...start(1), day: FAIR })).toBe(4); expect(playWeek(3, PLANS.read)).toMatchObject({ phase: 'end', day: DAYS }); });
});
describe('保存', () => {
  it('どの区切りで閉じても、同じ続きになる', () => { let s = cook(start(9), TEHON.sun, rod(), 'あ').s; const check = () => expect(unpack(pack(s, null))!.state).toEqual(s); check(); s = openShop(s); check(); s = serve(s)!.s; check(); const a = serve(s)!.s, b = serve(unpack(pack(s, null))!.state)!.s; expect(b).toEqual(a); while (s.phase === 'open') s = serve(s)!.s; check(); s = sleep(s); check(); });
  it('組みかけと切りかけも残る', () => { const c = rod(), s = start(1); expect(unpack(pack(s, { design: TEHON.ume, step: 'build', rod: null, cuts: 0 }))!.bench!.design).toEqual(TEHON.ume); expect(unpack(pack(s, { design: TEHON.ume, step: 'chop', rod: c, cuts: 4 }))!.bench!.rod).toEqual(c); });
  it('壊れた保存は読まない', () => { for (const t of [null, '', '{', '{}', '{"app":"ameya","state":{}}', pack({ ...start(1), day: 99 }, null), pack({ ...start(1), cash: NaN }, null)]) expect(unpack(t)).toBeNull(); expect(unpack(pack(start(1), { design: TEHON.sun, step: 'chop', rod: null, cuts: 0 }))!.bench).toBeNull(); });
});
describe('釣り合い', () => {
  const rate = (k: keyof typeof PLANS, n = 120) => { const a = Array.from({ length: n }, (_, i) => playWeek(i + 1, PLANS[k])); return { end: a.filter((s) => s.phase === 'end').length / n, clean: a.filter((s) => s.phase === 'end' && s.grace).length / n, yen: a.reduce((x, s) => x + s.log.reduce((y, l) => y + l.yen, 0), 0) / n }; };
  it('手本の色替えだけで、九割は払い切る', () => expect(rate('dye').end).toBeGreaterThanOrEqual(0.9));
  it('自分の柄は一割から四割の得', () => { const k = rate('read').yen / rate('dye').yen; expect(k).toBeGreaterThan(1.1); expect(k).toBeLessThan(1.4); });
  it('値を一つに決めきるより、日と柄を読むほうが得', () => { const take = (tier: 'read' | 0 | 1 | 2) => Array.from({ length: 120 }, (_, i) => playWeek(i + 1, { ...PLANS.read, tier })).reduce((a, s) => a + s.log.reduce((y, l) => y + l.yen, 0), 0), best = take('read'); for (const t of [0, 1, 2] as const) expect(take(t) / best, String(t)).toBeLessThan(0.96); });
  it('考えないと、三割から五割はつぶれる', () => { const e = 1 - rate('careless').end; expect(e).toBeGreaterThanOrEqual(0.3); expect(e).toBeLessThanOrEqual(0.5); });
});
