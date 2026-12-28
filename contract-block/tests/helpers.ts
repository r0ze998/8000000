import { ACTOR_IDS, AI_IDS, createGame, held, type ActorId, type Contract, type GameState } from '../src/engine';
import { execute, transact } from '../src/engine/vm';
import type { Ctx } from '../src/engine/core';
import type { Step } from '../src/engine';

/** 契約だけを置いた静かな街。区画0があなた、区画1〜15が r1〜r15 */
export function town(shops: Record<number, Contract> = {}, cash: Partial<Record<ActorId, number>> = {}): GameState {
  const s = createGame(1);
  s.news = [];
  for (const p of s.plots) { p.owner = p.id === 0 ? 'you' : AI_IDS[p.id - 1]!; p.contract = shops[p.id] ?? null; }
  for (const id of ACTOR_IDS) s.actors[id].cash = cash[id] ?? 1000;
  return s;
}
/** 確率判定の答えを指定して執行する */
export const rig = (s: GameState, ...answers: boolean[]): Ctx => ({ s, ev: [], odds: () => answers.shift() ?? false, dry: false });
export const run = (s: GameState, who: ActorId, step: Step, ...answers: boolean[]) => { const x = rig(s, ...answers); execute(x, who, step); return x; };
export const combo = (s: GameState, who: ActorId, steps: Step[], ...answers: boolean[]) => { const x = rig(s, ...answers); transact(x, who, steps); return x; };

/** 街にある金の総量。取引では増えも減りもしない */
export const money = (s: GameState) => ACTOR_IDS.reduce((n, id) => n + s.actors[id].cash, 0) + s.plots.reduce((n, p) => n + p.pool, 0)
  + s.positions.reduce((n, p) => n + (p.contract.entry.to === 'escrow' ? p.stake : 0), 0);

/** どの瞬間にも成り立つべきこと */
export function checkInvariants(s: GameState, note = '') {
  for (const id of ACTOR_IDS) {
    const a = s.actors[id];
    if (!Number.isInteger(a.cash) || a.cash < 0) throw new Error(`${note} ${id} の所持金 ${a.cash}`);
    if (a.repaid > a.dues) throw new Error(`${note} ${id} の返済数が期日数を超えた`);
    if (a.notoriety < 0 || a.notoriety > 100) throw new Error(`${note} ${id} の悪名 ${a.notoriety}`);
    if (!Number.isInteger(held(s, id))) throw new Error(`${note} ${id} の預け金が整数でない`);
  }
  for (const p of s.plots) {
    if (!p.owner && (p.contract || p.pool)) throw new Error(`${note} 持ち主のない区画${p.id}に契約か資金が残っている`);
    if (p.pool < 0) throw new Error(`${note} 区画${p.id}の共同資金が負`);
    const waiting = s.lots.filter((l) => l.plot === p.id).length + (s.auction?.lot.plot === p.id ? 1 : 0);
    if (waiting !== (p.owner ? 0 : 1)) throw new Error(`${note} 区画${p.id}の持ち主と競売待ちが食い違う`);
  }
  for (const q of s.positions) if (!s.plots[q.plot]!.owner) throw new Error(`${note} 消えた店の契約が生きている`);
  if ((s.phase === 'auction') !== (s.auction !== null)) throw new Error(`${note} 競売の状態が食い違う`);
  if ((s.phase === 'over') !== (s.ending !== null)) throw new Error(`${note} 終局の状態が食い違う`);
}
