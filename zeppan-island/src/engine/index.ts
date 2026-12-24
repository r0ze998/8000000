/** エンジンの入口。UI もボットもここだけを使う */
import { ACTOR_IDS, CARDS, NPCS, ORIGINS, cardLabel, nameOf } from './data';
import { shuffle } from './rng';
import { emptySpells, isNpc, log, noteDepletion, unclaimed, type Ctx } from './core';
import { dispatch, UserError } from './actions';
import { morning } from './world';
import type { Actor, ActorId, Command, GameState, OriginId, Result } from './types';

export const STATE_VERSION = 2;

export function createGame(seed: number, origin: OriginId = 'drifter'): GameState {
  const mk = (id: ActorId): Actor => {
    const spells = emptySpells();
    for (const k of id === 'you' ? ORIGINS[origin].spells : NPCS[id].start) spells[k]++;
    return {
      id, hp: 100, gold: id === 'you' ? ORIGINS[origin].gold : NPCS[id].gold,
      cards: CARDS.map(() => 0), fakes: CARDS.map(() => 0), spells, loc: 'inn', alive: true, sleep: 0, bomb: null, hushed: false,
      att: Object.fromEntries(ACTOR_IDS.map((o) => [o, isNpc(id) && o === 'you' && origin === 'thief' ? -12 : 0])) as Actor['att'],
    };
  };
  const s: GameState = {
    version: STATE_VERSION, seed: seed | 0, rng: seed | 0, origin, day: 1, phase: 'day', ap: 2,
    actors: Object.fromEntries(ACTOR_IDS.map((id) => [id, mk(id)])) as GameState['actors'],
    prices: [], priceHistory: [], listings: [], nextId: 1, shop: [], auction: null, event: 'calm', rumors: [], sightings: [], raids: {},
    pacts: [], binding: null, alarmed: [], intel: {}, listIntel: null, visit: null, contact: null, battle: null, hilo: null, queue: [],
    fakeFrom: [], lastRemaining: CARDS.map((c) => c.limit), log: [], ending: null,
    stats: { stolen: 0, robbed: 0, traded: 0, used: 0, explored: 0, won: 0, lost: 0 },
  };
  const x: Ctx = { s, ev: [] };
  log(x, '船は沖で沈んだ。10種を揃えた者だけが、次の船に乗れる。');
  // 全員が、岸に流れ着いた札を1枚ずつ拾って始まる
  const driftwood = shuffle(s, [0, 0, 1, 1, 2, 2, 3, 3]);
  ACTOR_IDS.forEach((id, k) => { s.actors[id].cards[driftwood[k]!]!++; });
  log(x, `足もとの砂に、${cardLabel(s.actors.you.cards.findIndex((n) => n > 0))}が半分埋まっていた。`, 'good');
  morning(x, true);
  s.lastRemaining = CARDS.map((_, i) => unclaimed(s, i));
  return s;
}

/** 元の state は変更しない。操作が無効なら error を付けて元の state をそのまま返す */
export function apply(state: GameState, cmd: Command): Result {
  if (state.phase === 'over') return { state, events: [], error: '勝負は終わっている。' };
  const x: Ctx = { s: structuredClone(state), ev: [] };
  try {
    dispatch(x, cmd);
    noteDepletion(x);
  } catch (e) {
    if (e instanceof UserError) return { state, events: [], error: e.message };
    throw e;
  }
  return { state: x.s, events: x.ev };
}

export { nameOf };
export * from './types';
export * from './data';
export { remaining, unclaimed, distinct, missing, surplusOf, pactOf, alliesOf, rightPageUsed, living, rivals, inMarket } from './core';
export { threatsTo } from './ai';
export { sellPrice, hiloMultiplier } from './actions';
export { buyPrice, sinkRate, nextBid, trapOdds, cardOdds } from './world';
export { judge, edgeOf, deckOf, menaceOf, foeName, outlook } from './battle';
export { huntOdds, HINT_TRUTH } from './combat';
export { actionsOn } from './night';
