import { expect, it } from 'vitest';
import { PLANS, playWeek, type Plan } from '../src/core/bot';

// 正式な線（1.2倍）は npm run sim の2000週で判定する。ここは220週なので一割ほどぶれる。崩れに気づくための見張りとして、少し低く置く
/** 調整には使っていない種 */
const FRESH = 50001, seeds = (n: number) => Array.from({ length: n }, (_, i) => FRESH + i), purse = (p: Plan, n: number) => seeds(n).reduce((a, s) => a + playWeek(s, p, 7).past.reduce((x, d) => x + d.yen, 0), 0) / n;
it('魚も人も読む人が、どちらか片方の人より、はっきりもうける。影を追うだけ、順に押すだけは届かない', { timeout: 180000 }, () => { const n = 220, both = purse(PLANS.both, n), eyes = purse(PLANS.eyes, n), people = purse(PLANS.people, n); console.log({ both, eyes, people }); expect(both).toBeGreaterThan(eyes * 1.1); expect(both).toBeGreaterThan(people * 1.1); expect(purse(PLANS.shadow, n)).toBeLessThan(eyes * 0.5); expect(purse(PLANS.fixed, n)).toBeLessThan(both * 0.8); });
