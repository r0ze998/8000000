import { describe, expect, it } from 'vitest';
import { call, open, type Lot } from '../src/core/auction';
import { COST, EYES, IDLE, LOOKS, PART, best, guess, landing, look, meat, range, skillOf, worth, type Fish, type Look } from '../src/core/fish';
import { CELLS, PIECES, THIN, WISHES, bent, blank, done, fits, from, neat, placeOf, rodOf, sale, thick, twin, work } from '../src/core/kumi';
import { EMAS, FIXES, folk, helped, meets, type Fix } from '../src/core/yashiro';

const gain = (f: Fish, price: number, skill = skillOf(0.2)) => (Object.keys(PART) as (keyof typeof PART)[]).reduce((a, p) => a + meat(f, p, skill) * best(p, f.truth), 0) - f.kg * price - COST;
type Hand = 'careful' | 'blind' | 'random' | 'greedy';
/** 一朝を自動で遊ぶ。もうけを返す。買わなければ場所代だけかかる */
function morning(seed: number, how: Hand): { yen: number; bought: boolean } {
  const fish = landing(seed); let eyes = EYES; const use = (f: Fish, a: Look) => { if (eyes > 0 && !f.seen[a]) { look(f, a, seed); eyes--; } };
  if (how === 'careful') { const by = [...fish].sort((a, b) => b.plump - a.plump); use(by[0]!, 'belly'); use(by[1]!, 'belly'); const top = [by[0]!, by[1]!].sort((a, b) => guess(b).fat - guess(a).fat); use(top[0]!, 'dig'); use(top[(top[0]!.seen.dig?.burn ?? 0) > 0.3 ? 1 : 0]!, (top[0]!.seen.dig?.burn ?? 0) > 0.3 ? 'dig' : 'tail'); }
  for (const f of fish) { const cap = how === 'careful' ? (f.seen.dig ? worth(guess(f)) * 0.93 : 0) : how === 'blind' ? worth({ fat: 0.5, hue: 0.6, burn: 0.1 }) * 0.86 : how === 'greedy' ? Infinity : worth({ fat: 0.5, hue: 0.6, burn: 0.1 }) * (0.5 + 0.7 * ((seed * 7 + f.id * 3) % 10) / 10); let l: Lot = open(f, seed), n = 0; while (!l.over && n++ < 200) l = call(l, l.price <= cap); if (l.over === 'me') return { yen: gain(f, l.price), bought: true }; } return { yen: -IDLE, bought: false };
}
describe('魚市場', () => {
  it('同じ種なら、同じ魚・同じ手がかり・同じ競り', () => { expect(landing(5)).toEqual(landing(5)); expect(look(landing(5)[1]!, 'tail', 5)).toEqual(look(landing(5)[1]!, 'tail', 5)); expect(open(landing(5)[0]!, 5)).toEqual(open(landing(5)[0]!, 5)); });
  it('どの手がかりも当てになるが、ぴたりとは分からない', () => { let e = 0, n = 0; for (let s = 0; s < 200; s++) for (const f of landing(s)) for (const a of LOOKS) { const v = look(f, a, s); for (const k of Object.keys(v) as (keyof typeof v)[]) { e += Math.abs(v[k]! - f.truth[k]); n++; } } expect(e / n).toBeLessThan(0.1); expect(e / n).toBeGreaterThan(0.02); });
  it('脂が乗るほど高く、身焼けすると安い', () => { expect(worth({ fat: 0.9, hue: 0.6, burn: 0 })).toBeGreaterThan(worth({ fat: 0.4, hue: 0.6, burn: 0 }) * 1.3); expect(worth({ fat: 0.9, hue: 0.6, burn: 0.7 })).toBeLessThan(worth({ fat: 0.9, hue: 0.6, burn: 0 }) * 0.6); });
  it('見立ての幅は、調べるほど狭くなり、たいてい本当の値を含む', () => { let inn = 0, n = 0; for (let s = 0; s < 300; s++) for (const f of landing(s)) { const a = range(f); look(f, 'belly', s); look(f, 'dig', s); look(f, 'tail', s); const b = range(f), w = worth(f.truth); expect(b[1] - b[0]).toBeLessThan((a[1] - a[0]) * 1.25); n++; if (w >= b[0] * 0.97 && w <= b[1] * 1.03) inn++; } expect(inn / n).toBeGreaterThan(0.75); });
  it('よく見て競る人が一番もうかり、それでも時々損をする。当てずっぽうや意地は損', () => {
    const run = (h: Hand) => { const a = Array.from({ length: 500 }, (_, s) => morning(s + 1, h)), b = a.filter((x) => x.bought); return { mean: a.reduce((p, x) => p + x.yen, 0) / 500, buy: b.length / 500, lose: b.filter((x) => x.yen < 0).length / Math.max(1, b.length), top: Math.max(...a.map((x) => x.yen)), low: Math.min(...a.map((x) => x.yen)) }; };
    const r = { careful: run('careful'), blind: run('blind'), random: run('random'), greedy: run('greedy') }; console.log(JSON.stringify(r, (_, v) => (typeof v === 'number' ? Math.round(v * 100) / 100 : v)));
    expect(r.careful.mean).toBeGreaterThan(0); for (const k of ['blind', 'random', 'greedy'] as const) expect(r.careful.mean).toBeGreaterThan(r[k].mean + 20000); expect(r.careful.buy).toBeGreaterThan(0.35); expect(r.careful.lose).toBeGreaterThan(0.05); expect(r.careful.lose).toBeLessThan(0.45); });
});
describe('組み飴', () => {
  const pull = (p: number, roll: number, seed = 1) => { const c = rodOf(seed); let t = 0; while (!done(c) && t < 90) { work(c, p, roll, 1 / 60); t += 1 / 60; } return { c, t }; };
  it('左右の対は行って戻る', () => { CELLS.forEach((_, i) => expect(twin(twin(i))).toBe(i)); });
  it('程よく回して引けば、柄は保たれ、冷める前に仕上がる', () => { const { c, t } = pull(1, 6); expect(thick(c)).toBeLessThanOrEqual(THIN * 1.05); expect(t).toBeLessThan(40); expect(neat(c)).toBeGreaterThan(0.85); });
  it('回さない、急ぐ、冷めてから引く。どれも出来が落ちる', () => { const good = neat(pull(1, 6).c); expect(neat(pull(1, 0).c)).toBeLessThan(good - 0.2); expect(neat(pull(2.5, 6).c)).toBeLessThan(good - 0.08); const c = rodOf(1); c.heat = 0.1; const r = thick(c); for (let i = 0; i < 60; i++) work(c, 1, 5, 1 / 60); expect(thick(c)).toBe(r); expect(c.cracks).toBeGreaterThan(0.5); });
  it('狂いのない棒は、組んだままの断面になる', () => { const c = rodOf(1); expect(from(c, 0.5, 0.3, -0.2)).toEqual([0.3, -0.2]); for (let k = 0; k < PIECES; k++) expect(bent(c, placeOf(k))).toBe(0); });
  it('三つの言葉は、どれも満たせる。白いままでは満たせない', () => { for (const w of WISHES) expect(fits(blank(), w).rate).toBeLessThan(1); const sun = blank(); CELLS.forEach((c, i) => { const l = Math.hypot(c.x, c.y); sun.cells[i] = l < 0.35 ? 'yellow' : l < 0.75 ? 'red' : 'white'; }); expect(fits(sun, 'sun').rate).toBe(1); const sea = blank(); CELLS.forEach((c, i) => { if (c.y < -0.1) sea.cells[i] = 'blue'; if (Math.hypot(c.x - 0.1, c.y - 0.45) < 0.2) sea.cells[i] = 'red'; }); expect(fits(sea, 'sea').rate).toBe(1); const face = blank(); CELLS.forEach((c, i) => { if (Math.hypot(Math.abs(c.x) - 0.35, c.y - 0.2) < 0.12) face.cells[i] = 'black'; if (Math.abs(c.x) < 0.3 && Math.abs(c.y + 0.46) < 0.08) face.cells[i] = 'red'; }); expect(fits(face, 'face').rate).toBe(1); expect(sale(face, pull(1, 6).c, 'face').yen).toBeGreaterThan(sale(blank(), pull(1, 0).c, 'face').yen * 2); });
});
describe('神社', () => {
  const pairs = FIXES.flatMap((a, i) => FIXES.slice(i + 1).map((b): Fix[] => [a, b])), full = { leaves: 1, moss: 1, water: 1 };
  it('どの二つを直しても、誰かの助けになり、人が来る', () => { for (const p of pairs) { expect(EMAS.some((e) => helped(e, p) > 0)).toBe(true); expect(folk(full, p)).toBeGreaterThanOrEqual(8); } });
  it('三人とも会える組は無く、選ぶ意味がある', () => { for (const p of pairs) expect(EMAS.every((e) => helped(e, p) === 2)).toBe(false); expect(new Set(pairs.map((p) => EMAS.map((e) => helped(e, p)).join())).size).toBeGreaterThan(5); expect(pairs.filter((p) => meets(p)).length).toBeGreaterThan(2); });
  it('掃除をさぼると、来る人が減る', () => { expect(folk({ leaves: 0.2, moss: 0.1, water: 0 }, ['lamps', 'bench'])).toBeLessThan(folk(full, ['lamps', 'bench'])); });
});
