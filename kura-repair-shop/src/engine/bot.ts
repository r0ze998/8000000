/** 自動の店主。釣り合いの確認とテストに使う。出来の数字は、手の丁寧さに応じて直接決める */
import { FINISH_COST, FORMS, ROWS, FINISHES, UPGRADES, apply, caseOf, createGame, handsOf, itemOf, kindOf, kuraReady, nowOf, onShelf, shelfSize, wantsBright, workable, type Command, type Craft, type GameState, type Tier, type UpgradeId, type Way } from './index';
import { int, type HasRng } from './rng';
import { RARE_RATE } from './score';

export type Hand = 'careful' | 'plain' | 'rough' | 'idle';
const BASE: Record<Hand, number> = { careful: 92, plain: 78, rough: 52, idle: 0 };
const WISH: UpgradeId[] = ['brush', 'fude', 'shelf', 'andon', 'furo', 'gold', 'furin', 'loupe'];

export function playRun(seed: number, how: Hand): { state: GameState; commands: Command[] } {
  let s = createGame(seed);
  const commands: Command[] = [], r: HasRng = { rng: seed * 7 + 3 };
  const send = (c: Command) => { const o = apply(s, c); if (!o.error) { s = o.state; commands.push(c); } return !o.error; };
  const craft = (): Craft => ({ clean: Math.min(100, BASE[how] + int(r, -8, 8)), precise: Math.min(100, BASE[how] + int(r, -12, 8)), patina: Math.min(100, BASE[how] + int(r, -8, 8)) });
  for (let guard = 0; guard < 400 && !kuraReady(s); guard++) {
    if (how !== 'idle') {
      if (s.phase === 'morning') for (const o of s.offers) {
        if (workable(s).filter((i) => i.step === 0 && i.dry === null).length >= handsOf(s) - 1) break;
        // 丁寧な店主は素性を見てから買う。普通の店主は半分ほど見落とす
        const looks = how === 'careful' || (how === 'plain' && int(r, 0, 1) === 1); let worth = FORMS[o.form].value * 0.58 * (o.rare ? RARE_RATE : 1);
        if (looks) { send({ c: 'find', offer: o.id, what: 'origin' }); send({ c: 'test', offer: o.id, row: 'origin' }); if (how === 'careful') send({ c: 'find', offer: o.id, what: 'mark' }); if (o.truth.origin !== 'true') { send({ c: 'haggle', offer: o.id, claim: o.truth.origin }); worth *= o.truth.origin === 'fake' ? 0 : 0.5; } }
        if (s.offers.find((q) => q.id === o.id)!.price < Math.min(s.yen * 0.7, worth)) send({ c: 'buy', offer: o.id });
      }
      if (s.phase === 'noon') {
        for (const o of [...s.orders]) if (o.state === 'waiting') { const w = itemOf(s, o.item)!.worn; if (o.back !== null) send({ c: 'greet', order: o.id, as: how === 'rough' || w === 'use' || (w === 'tarnish' && !wantsBright(o.client)) ? 'leave' : 'care' }); else send({ c: 'answer', order: o.id, yes: true }); }
        for (const i0 of [...workable(s)].sort((a, b) => (b.order ?? 0) - (a.order ?? 0))) {
          const i = itemOf(s, i0.id)!; if (i.step === 0 && s.hands <= 0) continue;
          const o = s.orders.find((q) => q.id === i.order), best = o?.story ? (Object.entries(caseOf(s.keeps, o.story).ends) as [Way, { taste: number }][]).sort((a, b) => b[1].taste - a[1].taste)[0]![0] : null, sure = how === 'careful' || (how === 'plain' && int(r, 0, 2) > 0);
          if (!i.home) for (const [k, row] of ROWS.entries()) if (how === 'careful' || (how === 'plain' && k < 2)) { send({ c: 'discover', item: i.id, what: row }); send({ c: 'test', item: i.id, row }); send({ c: 'read', item: i.id, row, as: i.truth[row] }); if (row === 'past' && i.truth.past === 'urushi') send({ c: 'old', item: i.id, as: 'keep' }); }
          if (best === 'leave' && o && sure && send({ c: 'leave', order: o.id })) continue;
          const all = FINISHES[kindOf(i.form)], wish = sure ? (best && best !== 'leave' ? best : o?.want ?? FORMS[i.form].suits) : all[int(r, 0, all.length - 1)]!, finish = FINISH_COST[wish] <= s.yen ? wish : all.find((f) => !FINISH_COST[f])!;
          // 乾くまで待つ。雑な店主と、期日の迫った品だけは、待たずに続ける
          for (let step = nowOf(i); step; step = itemOf(s, i.id)?.result ? null : nowOf(itemOf(s, i.id)!)) { const now = itemOf(s, i.id)!; if (now.dry !== null && how !== 'rough' && !(o && o.due <= s.day)) break; if (!send({ c: 'work', item: i.id, step, marks: craft(), finish, mask: '' })) break; }
          if (!itemOf(s, i.id)?.result) continue;
          if (o) send({ c: 'deliver', order: o.id });
          else if (how === 'careful' && s.vault.length < 3 && s.yen > 15000 && send({ c: 'store', item: i.id })) continue;
          else if (onShelf(s).length < shelfSize(s)) { const g = itemOf(s, i.id)!; const tier: Tier = g.found && g.result?.grade === 'S' ? 'bold' : 'fair'; send({ c: 'shelve', item: i.id, tier }); }
        }
      }
      if (s.phase === 'night') { const u = WISH.find((k) => !s.upgrades.includes(k)); if (u && s.yen > UPGRADES[u].price + 4000) send({ c: 'upgrade', id: u }); }
    }
    send({ c: 'next' });
  }
  return { state: s, commands };
}
