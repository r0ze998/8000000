import { breaks, castVote, closeSift, endDebate, liesLeft, liveStatements, newGame, resolveSecret, search, startDebate, strike, writeGuess, type GameState, type PersonId } from '../../engine';
import { recast } from './act1';
import { MAIN_SEED } from './index';

/** 試作だけ。二幕の終わり、または夜明け前まで、論戦を解いた状態を作る。罪を黙った相手は、あらすじの中で選ぶ */
export function shortcut(at: 'dusk' | 'dawn', hush: PersonId[]): GameState {
  const solve = (g0: GameState): GameState => {
    let g = g0;
    for (let n = 0; liesLeft(g) > 0 && n < 60; n++) {
      const s = liveStatements(g).find((x) => x.lie)!, id = Object.keys(g.case.cards).find((k) => breaks(g.case.cards[k]!, s))!;
      g = strike(g.found.includes(id) ? g : { ...g, found: [...g.found, id] }, s.id, id, false).state;
      if (g.pending) g = resolveSecret(g, hush.includes(g.pending) ? 'deal' : 'expose');
    }
    return endDebate(g);
  };
  const collect = (g0: GameState) => { let g = g0; for (const s of g.case.acts[g.act]!.spots.filter((x) => x.kind === 'key')) g = search(g, s.id).state; return startDebate(g).state; };
  const none = { who: null, why: 'none', card: null };
  let g = solve(collect({ ...newGame(MAIN_SEED, recast), swap: true }));
  g = solve(writeGuess(g, none));
  g = closeSift(solve(collect(writeGuess(g, none))), null);
  return at === 'dusk' ? g : solve(collect(castVote(g, 'renji')));
}
