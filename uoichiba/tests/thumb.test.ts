import { expect, it } from 'vitest';
import { PLANS, playWeek, type Plan } from '../src/core/bot';

/** 調整には使っていない種 */
const FRESH = 50001, seeds = (n: number) => Array.from({ length: n }, (_, i) => FRESH + i), purse = (p: Plan, n: number) => seeds(n).reduce((a, s) => a + playWeek(s, p, 7).past.reduce((x, d) => x + d.yen, 0), 0) / n;
it('人がその場でできる目分量では、人のそばへ行くほどもうかる', { timeout: 120000 }, () => { const go = purse(PLANS.thumb, 160), stay = purse({ ...PLANS.thumb, spend: 0 }, 160), band = purse(PLANS.band, 160); console.log({ go, stay, band }); expect(go).toBeGreaterThan(stay * 1.1); expect(go).toBeGreaterThan(band * 1.2); });
