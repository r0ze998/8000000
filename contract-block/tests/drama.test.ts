import { expect, it } from 'vitest';
import { apply, audit, createGame, opportunities, plotsOf, starter, type Audit } from '../src/engine';

it('初日に「穴を突く→店を建てる→翌朝の競売」が、ほぼすべての街で体験できる', () => {
  let auctions = 0;
  const n = 60;
  for (let seed = 1; seed <= n; seed++) {
    let s = createGame(seed);
    const best = opportunities(s, 'you').find((o) => o.steps.length === 2 && o.worst > 0);
    expect(best, `seed ${seed} に負けないコンボがある`).toBeTruthy();
    expect((audit(s, 'you', best!.steps) as Audit).pLoss).toBe(0);
    s = apply(s, { c: 'use', steps: best!.steps }).state;
    s = apply(s, { c: 'deploy', plot: plotsOf(s, 'you')[0]!.id, contract: starter('casino') }).state;
    s = apply(s, { c: 'endTurn' }).state;
    if (s.phase === 'auction') auctions++;
  }
  expect(auctions / n).toBeGreaterThan(0.9);
});
