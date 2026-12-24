/** 攻撃と防御の解決。昼のプレイヤーも夜のAIも同じ関数を通る */
import { BAL, CARDS, cardLabel, nameOf } from './data';
import { breakPact, feel, hurt, isNpc, living, log, lose, missing, move, pactOf, surplusOf, type Ctx } from './core';
import { startRaid } from './battle';
import { chance, pick, weighted } from './rng';
import type { Actor, AttackKind } from './types';

const HINTS: Record<AttackKind, string> = {
  STEAL: '指の気配。バインダーの背をなぞっている。',
  DUMP: '風の気配。フリーページの頁だけがめくれる。',
  BOMB: '煙の気配。火薬の匂いが近い。',
};
export const HINT_TRUTH = 0.8;

export function fightBack(x: Ctx, def: Actor, kind: AttackKind): 'WARD' | 'COUNTER' | null {
  if (def.sleep > 0) return null;
  const c = def.spells.COUNTER > 0;
  const w = def.spells.WARD > 0;
  if (c && kind === 'STEAL' && (!w || chance(x.s, 0.6))) return 'COUNTER';
  // 種類を読み違えて反射を切ることもある（AIにも伏せ札の情報しかない）
  if (c && !w && chance(x.s, 0.4)) return 'COUNTER';
  return w ? 'WARD' : null;
}

/** 攻撃を始める。プレイヤーが襲われたら札合わせで止まり true を返す */
export function launch(x: Ctx, atk: Actor, def: Actor, kind: AttackKind, card: number): boolean {
  const { s } = x;
  s.raids[def.id] = (s.raids[def.id] ?? 0) + 1;
  if (pactOf(s, atk.id, def.id)) {
    breakPact(s, atk.id, def.id);
    feel(s, def.id, atk.id, -70);
    for (const o of living(s)) feel(s, o.id, atk.id, -8);
    x.ev.push({ t: 'betray', by: atk.id });
    log(x, `裏切り。${nameOf(atk.id)}が${nameOf(def.id)}との盟約を破った。`, atk.id === 'you' ? 'alarm' : def.id === 'you' ? 'bad' : 'plain');
  }
  // 製本の夜だけは鐘が効かない。安い札1枚で山場が消えるのを防ぐ
  if (def.hushed && s.binding?.actor !== def.id) {
    const text = `潮が引き、${nameOf(atk.id)}の呪符は${nameOf(def.id)}に届かなかった。`;
    if (def.id === 'you' || atk.id === 'you') x.ev.push({ t: 'spell', spell: 'WARD', by: def.id, target: atk.id, text, ok: true });
    log(x, text, def.id === 'you' ? 'good' : 'plain', def.id !== 'you' && atk.id !== 'you');
    return false;
  }
  if (def.id === 'you' && isNpc(atk.id)) {
    const kinds: AttackKind[] = ['STEAL', 'DUMP', 'BOMB'];
    const shown = chance(s, HINT_TRUTH) ? kind : pick(s, kinds.filter((k) => k !== kind));
    startRaid(x, atk, { attacker: atk.id, kind, card, hint: HINTS[shown] });
    return true;
  }
  resolve(x, atk, def, kind, card, def.id === 'you' ? null : fightBack(x, def, kind));
  return false;
}

export function resolve(x: Ctx, atk: Actor, def: Actor, kind: AttackKind, card: number, use: 'WARD' | 'COUNTER' | null) {
  const { s } = x;
  const mine = atk.id === 'you' || def.id === 'you';
  const show = (spell: 'WARD' | 'COUNTER' | 'STEAL' | 'DUMP', by: Actor, target: Actor, text: string, ok: boolean) => {
    if (mine) x.ev.push({ t: 'spell', spell, by: by.id, target: target.id, text, ok });
    log(x, text, !mine ? 'plain' : (by.id === 'you') === ok ? 'good' : 'bad', !mine);
  };
  feel(s, def.id, atk.id, kind === 'BOMB' ? -45 : -30);

  if (use) def.spells[use]--;
  if (use === 'WARD') {
    const fine = Math.min(atk.gold, BAL.wardFine);
    atk.gold -= fine;
    def.gold += fine;
    show('WARD', def, atk, `${nameOf(def.id)}の「聖域」。${nameOf(atk.id)}を弾き、罰金${fine}両を取った。`, true);
    return;
  }
  if (use === 'COUNTER') {
    if (kind === 'STEAL') {
      const loot = bestLoot(x, def, atk);
      if (loot === null) {
        const g = Math.min(atk.gold, 300);
        atk.gold -= g;
        def.gold += g;
        show('COUNTER', def, atk, `${nameOf(def.id)}の「反射」。${nameOf(atk.id)}に札はなく、${g}両を取り上げた。`, true);
      } else {
        show('COUNTER', def, atk, `${nameOf(def.id)}の「反射」。${nameOf(atk.id)}から${cardLabel(loot)}を奪い返した。`, true);
        move(x, atk, def, loot, '反射');
        if (def.id === 'you') s.stats.stolen++;
        if (atk.id === 'you') s.stats.robbed++;
      }
      return;
    }
    show('COUNTER', def, atk, `${nameOf(def.id)}は「反射」を構えたが、相手の狙いは強奪ではなかった。`, false);
  }

  if (kind === 'STEAL') {
    if (def.cards[card]! <= 0) {
      if (def.fakes[card]! > 0) {
        def.fakes[card]!--;
        atk.fakes[card]!++;
        show('STEAL', atk, def, `${nameOf(atk.id)}が${nameOf(def.id)}から${cardLabel(card)}を奪った。`, true);
        return;
      }
      show('STEAL', atk, def, `${nameOf(atk.id)}の「強奪」は空を掴んだ。${nameOf(def.id)}は${cardLabel(card)}を持っていない。`, false);
      return;
    }
    show('STEAL', atk, def, `${nameOf(atk.id)}が${nameOf(def.id)}から${cardLabel(card)}を奪った。`, true);
    move(x, def, atk, card, '強奪');
    if (atk.id === 'you') s.stats.stolen++;
    if (def.id === 'you') s.stats.robbed++;
  } else if (kind === 'DUMP') {
    const dup = surplusOf(def);
    if (!dup.length) {
      show('DUMP', atk, def, `${nameOf(atk.id)}の「強制放出」は不発。${nameOf(def.id)}に重なった札はない。`, false);
      return;
    }
    const c = dup.includes(card) ? card : weighted(s, dup, (i) => s.prices[i]!)!;
    lose(x, def, c, '強制放出');
    s.listings.push({ id: s.nextId++, seller: def.id, card: c, price: s.prices[c]!, fake: false });
    show('DUMP', atk, def, `${nameOf(atk.id)}の「強制放出」。${nameOf(def.id)}の${cardLabel(c)}が闇市に流れた。`, true);
  } else {
    def.bomb = { by: atk.id, fuse: BAL.bombFuse, demand: card };
    if (def.id === 'you') x.ev.push({ t: 'bomb', by: atk.id, fuse: BAL.bombFuse, demand: card });
    log(x, `${nameOf(atk.id)}が${nameOf(def.id)}に導火を仕掛けた。${BAL.bombFuse}日以内に${cardLabel(card)}を渡さなければ爆ぜる。`, def.id === 'you' ? 'bad' : 'plain', def.id !== 'you');
  }
}

/** taker が victim から選ぶなら、どの札か */
export function bestLoot(x: Ctx, taker: Actor, victim: Actor): number | null {
  const held = CARDS.map((_, i) => i).filter((i) => victim.cards[i]! > 0);
  if (!held.length) return null;
  const needed = held.filter((i) => !taker.cards[i]);
  const pool = needed.length ? needed : held;
  return pool.reduce((a, b) => (x.s.prices[b]! > x.s.prices[a]! ? b : a));
}

export function explodeBomb(x: Ctx, a: Actor) {
  const by = a.bomb!.by;
  a.bomb = null;
  x.ev.push({ t: 'explode', actor: a.id });
  log(x, `爆発。${nameOf(a.id)}の導火が尽きた。`, a.id === 'you' ? 'bad' : 'alarm');
  hurt(x, a, BAL.bombDamage, `${nameOf(by)}の導火`);
}

/** 要求された札を渡して導火を消す */
export function complyBomb(x: Ctx, a: Actor): boolean {
  const b = a.bomb;
  if (!b || a.cards[b.demand]! <= 0) return false;
  a.bomb = null;
  const who = x.s.actors[b.by];
  if (who.alive) move(x, a, who, b.demand, '導火の代償');
  log(x, `${nameOf(a.id)}は${cardLabel(b.demand)}を差し出し、導火は消えた。`, a.id === 'you' ? 'bad' : 'plain', a.id !== 'you');
  return true;
}

export function strikeBomber(x: Ctx, hunter: Actor, foe: Actor): boolean {
  const { s } = x;
  const allies = living(s).filter((o) => o.id !== foe.id && pactOf(s, hunter.id, o.id)).length;
  if (chance(s, huntOdds(allies))) {
    const needed = missing(hunter).filter((i) => foe.cards[i]! > 0);
    const loot = needed.length ? weighted(s, needed, (i) => s.prices[i]!) : null;
    const g = foe.gold;
    foe.gold = 0;
    hunter.gold += g;
    log(x, `${nameOf(hunter.id)}が${nameOf(foe.id)}を討った。${g}両を得た。`, 'good');
    if (loot !== null) move(x, foe, hunter, loot, '討伐');
    foe.hp = 0;
    foe.bomb = null;
    for (const o of living(s)) if (o.id !== hunter.id) feel(s, o.id, hunter.id, 15);
    killNow(x, foe);
    return true;
  }
  log(x, `${nameOf(foe.id)}は火の粉を撒いて逃れた。`, 'bad');
  hurt(x, hunter, 25, '討伐の失敗');
  return false;
}
export const huntOdds = (allies: number) => Math.min(0.9, 0.35 + 0.25 * allies);

function killNow(x: Ctx, foe: Actor) {
  foe.hp = 1;
  hurt(x, foe, 1, '討伐');
}
