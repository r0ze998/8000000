import { describe, expect, it } from 'vitest';
import { LAST_DAY } from '../src/engine';
import { PLANS, netOf, playRun } from '../src/engine/bot';

/** 方針を一つに決めた店主と、場を読む店主を、同じ種で比べる。余裕を見て、線は試算の値より低めに引く */
describe('駆け引きの釣り合い', () => {
  const N = 60, SKILLS = [74, 86, 94], mean = (f: (seed: number, skill: number) => number) => SKILLS.reduce((a, k) => a + Array.from({ length: N }, (_, i) => f(i + 1, k)).reduce((x, y) => x + y, 0) / N, 0) / SKILLS.length;
  const worth = (p: Partial<typeof PLANS.careful>) => mean((seed, skill) => netOf(playRun(seed, { ...PLANS.careful, ...p, skill }).state));
  const smart = worth({});
  for (const [name, rest] of [['札', [{ tier: 'fair' }, { tier: 'top' }]], ['粘り', [{ deal: 'take' }, { deal: 'hold' }, { deal: 'push' }]], ['見積もり', [{ vow: 'safe' }, { vow: 'usual' }, { vow: 'vow' }]], ['仕上げ', [{ finish: 'suits' }, { finish: 'gold' }]], ['目', [{ look: 'both' }, { look: 'none' }]], ['設備', [{ up: false }]]] as const)
    it(`${name}は、場を読むほうが得をする`, () => { for (const p of rest) expect(smart / worth(p), JSON.stringify(p)).toBeGreaterThan(1.03); });
  it('一人前なら、腕が八十あれば八割の回で払い切り、屏風と十話に届く', () => {
    const r = Array.from({ length: 80 }, (_, i) => playRun(i + 1, { ...PLANS.careful, skill: 80 })), part = (f: (x: (typeof r)[number]) => boolean) => r.filter(f).length / r.length;
    expect(part((x) => !x.state.debt.length && !x.log.late)).toBeGreaterThan(0.8); expect(part((x) => x.state.keeps.some((k) => k.story === 'byobu'))).toBeGreaterThan(0.95); expect(part((x) => x.state.keeps.length === 10)).toBeGreaterThan(0.95); for (const x of r) expect(x.state.day).toBe(LAST_DAY);
  });
});
