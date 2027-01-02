import { expect, it } from 'vitest';
import { PLANS, playAutumn, type Plan } from '../src/core/bot';
/** 秋の釣り合いの見張り。正式な合格線は sim の2000回で見る */
const purse = (p: Plan, n: number) => { let a = 0; for (let s = 0; s < n; s++) a += playAutumn(60001 + s, p).past.reduce((x, d) => x + d.yen, 0); return a / n; };
it('取り決めを使い分ける人がもうけ、大店の降り方を信じる人は損をする', { timeout: 300000 }, () => { const mix = purse(PLANS.mix, 90), lone = purse(PLANS.lone, 90), gull = purse(PLANS.gull, 90); console.log({ mix, lone, gull }); expect(mix).toBeGreaterThan(lone * 1.05); expect(gull).toBeLessThan(lone); });
