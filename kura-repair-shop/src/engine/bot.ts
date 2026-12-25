/** 自動の店主。釣り合いの確認とテストに使う。出来の数字は、手の丁寧さに応じて直接決める */
import { FORMS, STEPS, UPGRADES, apply, createGame, handsOf, itemOf, kindOf, kuraReady, onShelf, shelfSize, workable, type Command, type Craft, type GameState, type Tier, type UpgradeId } from './index';
import { int, type HasRng } from './rng';

export type Hand = 'careful' | 'plain' | 'rough' | 'idle';
const BASE: Record<Hand, number> = { careful: 92, plain: 78, rough: 52, idle: 0 };
const WISH: UpgradeId[] = ['brush', 'fude', 'shelf', 'andon', 'gold', 'furin', 'loupe'];

export function playRun(seed: number, how: Hand): { state: GameState; commands: Command[] } {
  let s = createGame(seed);
  const commands: Command[] = [], r: HasRng = { rng: seed * 7 + 3 };
  const send = (c: Command) => { const o = apply(s, c); if (!o.error) { s = o.state; commands.push(c); } return !o.error; };
  const craft = (): Craft => ({ clean: Math.min(100, BASE[how] + int(r, -8, 8)), precise: Math.min(100, BASE[how] + int(r, -12, 8)), patina: Math.min(100, BASE[how] + int(r, -8, 8)) });
  for (let guard = 0; guard < 400 && !kuraReady(s); guard++) {
    if (how !== 'idle') {
      if (s.phase === 'morning') for (const o of s.offers) if (workable(s).length < handsOf(s) - 1 && o.price < s.yen * 0.7 && o.price < FORMS[o.form].value * 0.44) { if (how === 'careful') send({ c: 'find', offer: o.id }); send({ c: 'buy', offer: o.id }); }
      if (s.phase === 'noon') {
        for (const o of s.orders) if (o.state === 'waiting') send({ c: 'answer', order: o.id, yes: true });
        for (const i of [...workable(s)].sort((a, b) => (b.order ?? 0) - (a.order ?? 0))) {
          if (i.step === 0 && s.hands <= 0) continue;
          const o = s.orders.find((q) => q.id === i.order), finish = o?.want ?? FORMS[i.form].suits;
          for (const step of STEPS[kindOf(i.form)]) send({ c: 'work', item: i.id, step, marks: craft(), finish, mask: '' });
          if (o) send({ c: 'deliver', order: o.id });
          else if (onShelf(s).length < shelfSize(s)) { const g = itemOf(s, i.id)!; const tier: Tier = g.found && g.result?.grade === 'S' ? 'bold' : 'fair'; send({ c: 'shelve', item: i.id, tier }); }
        }
      }
      if (s.phase === 'night') { const u = WISH.find((k) => !s.upgrades.includes(k)); if (u && s.yen > UPGRADES[u].price + 45000) send({ c: 'upgrade', id: u }); }
    }
    send({ c: 'next' });
  }
  return { state: s, commands };
}
