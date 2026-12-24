import { expect, it } from 'vitest';
import { playRun } from '../src/engine/bot';
import { checkInvariants } from './helpers';

it('定石どおりの100ランが落ちずに終局し、勝敗が分かれる', () => {
  const kinds: Record<string, number> = {};
  for (let seed = 1; seed <= 100; seed++) {
    const { state } = playRun(seed, { onStep: (s, cmd) => checkInvariants(s, `seed ${seed} ${JSON.stringify(cmd)}`) });
    expect(state.phase, `seed ${seed}`).toBe('over');
    expect(state.ending!.day).toBeLessThanOrEqual(12);
    kinds[state.ending!.kind] = (kinds[state.ending!.kind] ?? 0) + 1;
  }
  expect(kinds.escape).toBeGreaterThanOrEqual(10);
  expect(kinds.escape).toBeLessThanOrEqual(60);
  expect(kinds.rival).toBeGreaterThanOrEqual(1);
  expect(kinds.timeout).toBeGreaterThanOrEqual(10);
}, 60_000);
