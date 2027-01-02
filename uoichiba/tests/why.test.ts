import { expect, it } from 'vitest';
import { truthTest } from '../scripts/why';
import { PLANS, evening, playDay } from '../src/core/bot';
import { SAMPLES, play } from '../src/core/sample';
import { begin } from '../src/core/week';

/** 調整には使っていない種 */
const FRESH = 50001;
it('言われたとおりに直すと良くなる。出した「10回に何回」は、実際の損と合う', { timeout: 120000 }, () => {
  const t = truthTest(FRESH, 90, PLANS.band); console.table(t.直して); for (const [k, x] of Object.entries(t.直して)) if (x.朝 >= 10) expect(x.直した後, k).toBeGreaterThan(x.前の万円 + 5);
  const on = (a: number, b: number) => { const x = t.見込み.filter((r) => r.出した数 >= a && r.出した数 <= b), n = x.reduce((p, r) => p + r.朝, 0); return [x.reduce((p, r) => p + r.出した数 * r.朝, 0) / n, x.reduce((p, r) => p + r.損 * r.朝, 0) / n] as const; }; for (const [a, b] of [[0, 0.2], [0.3, 0.5], [0.6, 0.8]] as const) { const [said, was] = on(a, b); expect(Math.abs(said - was), `${a}〜${b}：出した ${said.toFixed(2)} 実際 ${was.toFixed(2)}`).toBeLessThan(0.1); } });
it('一つの朝に言うことは一つだけ。承知の上の賭けは責めず、責める朝には必ず、外れた事実がある', () => {
  for (let s = FRESH; s < FRESH + 40; s++) { let w = begin(s); for (let d = 0; d < 14; d++) { w = playDay(w, PLANS.band); for (const h of w.haul) { const a = h.account!, f = w.fish[h.id]!; expect(a.hoped + a.lines.reduce((p, l) => p + l.yen, 0)).toBe(a.real); expect(a.verdict === 'won').toBe(a.real >= 0); if (a.verdict === 'tricked') { expect(f.truth[a.key!] < a.band[a.key!][0] || f.truth[a.key!] > a.band[a.key!][1]).toBe(true); expect(a.could!).toBeLessThan(a.each); } if (a.verdict === 'chase') expect(a.peril).toBeGreaterThanOrEqual(0.5); if (a.verdict === 'bet') expect(a.peril).toBeLessThan(0.5); if (a.verdict === 'unseen') expect(w.time).toBeGreaterThan(0); } w = evening(w, PLANS.band); } } });
it('表紙の見本は、三つとも違う訳で、どれも損の朝', () => { const v = SAMPLES.map((s) => { const a = play(s).haul[0]!.account!; expect(a.real).toBeLessThan(0); expect(a.verdict).toBe(s.verdict); return a.verdict; }); expect(new Set(v).size).toBe(3); });
