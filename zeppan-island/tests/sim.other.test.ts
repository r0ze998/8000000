import { describe, expect, it } from 'vitest';
import { playRun } from '../src/engine/bot';
import type { OriginId } from '../src/engine';
import { checkInvariants } from './helpers';

describe('極端な遊び方でも壊れない', () => {
  it('でたらめな操作の100ランが終局し、ほぼ勝てない', () => {
    let wins = 0;
    for (let seed = 1; seed <= 100; seed++) {
      const { state } = playRun(seed, { policy: 'random', onStep: (s, cmd) => checkInvariants(s, `seed ${seed} ${JSON.stringify(cmd)}`) });
      expect(state.phase).toBe('over');
      if (state.ending!.kind === 'escape') wins++;
    }
    expect(wins).toBeLessThan(5);
  }, 60_000);

  it('何もしなければ勝てず、先着・時間切れ・死亡のどれかになる', () => {
    const kinds = new Set<string>();
    for (let seed = 1; seed <= 100; seed++) kinds.add(playRun(seed, { policy: 'idle' }).state.ending!.kind);
    expect([...kinds].sort()).toEqual(['dead', 'rival', 'timeout']);
  }, 60_000);

  it.each(['merchant', 'thief'] as OriginId[])('出自 %s でも終局する', (origin) => {
    for (let seed = 1; seed <= 30; seed++) expect(playRun(seed, { origin, onStep: (s) => checkInvariants(s) }).state.phase).toBe('over');
  }, 60_000);
});
