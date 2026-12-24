/** 確認専用：見たい局面を自動プレイから抜き出す。TRY=1 で組み立てたときだけ使う */
import { writeFileSync } from 'node:fs';
import type { GameState } from '../src/engine';
import { playRun } from '../src/engine/bot';
const D = (s: GameState) => s.day === 5 && !s.contact && s.phase === 'day';
const want: Record<string, (s: GameState) => unknown> = {
  L: (s) => s.day === 11 && s.visit && s.phase === 'day' && !s.contact, N: (s) => s.battle?.raid?.attacker === 'hunter' && s.day > 5 && s.battle.round === 2 && s.battle.tell && s.actors.you.spells.WARD,
  P: (s) => s.contact && s.day === 5, B: (s) => s.day === 7 && s.visit && !s.contact, M: (s) => s.day === 5 && s.visit?.loc === 'market' && !s.contact && s.auction,
  R: (s) => s.day === 8 && !s.contact && Object.keys(s.intel).length > 1, W: (s) => s.day === 5 && s.ap === 0 && !s.contact && s.phase === 'day', D, S: (s) => s.visit?.loc === 'spellshop' && !s.contact,
  U: (s) => s.battle?.tier === 1 && s.battle.round === 2, C: (s) => s.battle?.raid && s.battle.round === 2 && s.day > 5, G: (s) => !!s.binding && s.phase === 'day' && !s.contact,
  K: (s) => s.visit && !s.contact && s.actors.you.spells.STEAL && Object.values(s.actors).some((a) => a.id !== 'you' && a.alive && a.loc === s.actors.you.loc),
};
const got: Record<string, GameState> = {};
for (let k = 1; k <= 150 && (Object.keys(got).length < Object.keys(want).length + 2); k++) {
  const r = playRun(k, { onStep: (s) => { for (const c in want) if (!got[c] && want[c]!(s)) got[c] = structuredClone(s); } });
  const e = r.state.ending?.kind; if (e === 'escape') got.X ??= r.state; else if (e) got.Y ??= r.state;
}
const w = structuredClone(got.U!); w.battle!.foe.body = 1; w.battle!.menace = -9; got.V = w;
writeFileSync(new URL('./gen/tries.json', import.meta.url), JSON.stringify(got)); console.log(Object.keys(got).join(''));
