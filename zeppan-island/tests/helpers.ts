import { expect } from 'vitest';
import { ACTOR_IDS, CARDS, SPELL_IDS, remaining, rightPageUsed, RIGHT_PAGE_SLOTS, type GameState } from '../src/engine';

/** どの瞬間にも成り立つべきこと */
export function checkInvariants(s: GameState, note = '') {
  CARDS.forEach((c, i) => {
    const r = remaining(s, i);
    if (r < 0 || r > c.limit) throw new Error(`${note} No.${i + 1} の残部が ${r}`);
  });
  for (const id of ACTOR_IDS) {
    const a = s.actors[id];
    if (a.gold < 0 || !Number.isInteger(a.gold)) throw new Error(`${note} ${id} の金 ${a.gold}`);
    if (a.hp < 0 || a.hp > 100) throw new Error(`${note} ${id} のHP ${a.hp}`);
    if (a.cards.some((n) => n < 0) || a.fakes.some((n) => n < 0)) throw new Error(`${note} ${id} の札が負`);
    if (SPELL_IDS.some((k) => a.spells[k] < 0)) throw new Error(`${note} ${id} の呪符が負`);
    if (!a.alive && a.cards.some((n) => n > 0)) throw new Error(`${note} 脱落した ${id} が札を持っている`);
  }
  if ((s.phase === 'over') !== (s.ending !== null)) throw new Error(`${note} 終局の状態が食い違う`);
  const b = s.battle;
  if (b) {
    if ((b.raid === null) === (b.tier === null)) throw new Error(`${note} 夜襲か闘技場か定まらない`);
    if (b.raid ? s.phase !== 'night' : s.phase !== 'day') throw new Error(`${note} 勝負の時間帯が違う`);
    for (const d of [b.you, b.foe]) {
      if (!d.hand.length || d.body <= 0 || d.body > d.max) throw new Error(`${note} 勝負の途中で手札か体勢が尽きた`);
      if (new Set(d.hand).size !== d.hand.length) throw new Error(`${note} 手札に同じ札`);
    }
    if (!b.foe.hand.includes(b.plan)) throw new Error(`${note} 相手の札が手札にない`);
  }
  expect(rightPageUsed(s.actors.you)).toBeLessThanOrEqual(RIGHT_PAGE_SLOTS + 4);
}
