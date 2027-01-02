import { expect, it } from 'vitest';
import { PLANS, playWeek, type Plan } from '../src/core/bot';

// 正式な線（1.2倍）は npm run sim の2000週で判定する。ここは220週なので一割ほどぶれる。崩れに気づくための見張りとして、少し低く置く
/** 調整には使っていない種 */
const FRESH = 50001, seeds = (n: number) => Array.from({ length: n }, (_, i) => FRESH + i), purse = (p: Plan, n: number) => seeds(n).reduce((a, s) => a + playWeek(s, p).past.reduce((x, d) => x + d.yen, 0), 0) / n;
it('影を追うだけ、順に押すだけ、札だけでは届かない', { timeout: 180000 }, () => { const n = 140, go = purse(PLANS.sense, n); expect(purse(PLANS.shadow, n)).toBeLessThan(go * 0.3); expect(purse(PLANS.fixed, n)).toBeLessThan(go * 0.5); expect(purse(PLANS.tags, n)).toBeLessThan(go * 0.5); });
