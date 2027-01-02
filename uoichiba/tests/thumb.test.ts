import { expect, it } from 'vitest';
import { PLANS, playWeek, type Plan } from '../src/core/bot';

/** 調整には使っていない種 */
const FRESH = 50001, seeds = (n: number) => Array.from({ length: n }, (_, i) => FRESH + i), purse = (p: Plan, n: number) => seeds(n).reduce((a, s) => a + playWeek(s, p).past.reduce((x, d) => x + d.yen, 0), 0) / n;
it('「10回に何回」の数だけに従う人より、人のそばへも行く人が、はっきりもうける', { timeout: 300000 }, () => { const go = purse(PLANS.sense, 160), num = purse(PLANS.odds, 160), band = purse(PLANS.band, 160); console.log({ go, num, band }); expect(go).toBeGreaterThan(num * 1.1); expect(num).toBeGreaterThan(band); });
