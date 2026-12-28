import { expect, it } from 'vitest';
import { apply, createGame, type GameEvent } from '../src/engine';
import { playRun, type Policy } from '../src/engine/bot';
import { checkInvariants, money } from './helpers';

/** 自動対戦で最後まで回し、毎手の整合・金の総量・再現性を確かめる */
export function soak(policy: Policy, from: number, to: number) {
  it(`${policy}：シード ${from}〜${to} が最後まで矛盾なく終わる`, () => {
    for (let seed = from; seed <= to; seed++) {
      let before = money(createGame(seed));
      const { state, commands } = playRun(seed, policy, (s, ev, cmd) => {
        const note = `seed ${seed} ${s.turn}日 ${cmd.c}`;
        checkInvariants(s, note);
        const now = money(s);
        // 金が街の外と出入りするのは、給料・家賃・手数料だけ。取引では、ガス代と分配の端数だけ減る
        const gas = ev.reduce((n: number, e: GameEvent) => n + (e.t === 'gas' ? e.amount : 0), 0);
        if (cmd.c === 'use' || cmd.c === 'repay') { if (now > before - gas || now < before - gas - 16 * ev.filter((e: GameEvent) => e.t === 'seized').length) throw new Error(`${note} 金が ${before} → ${now}`); }
        before = now;
      });
      expect(state.turn).toBeLessThanOrEqual(15);
      if (seed === from) { let s = createGame(seed); for (const c of commands) s = apply(JSON.parse(JSON.stringify(s)), c).state; expect(s).toEqual(JSON.parse(JSON.stringify(state))); }
    }
  }, 40_000);
}
