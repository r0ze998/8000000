/** 自動プレイヤー。シミュレーションとテスト専用。公開情報と正規の Command だけを使う */
import { CARDS, SPELLS } from './data';
import { distinct, missing, remaining, rightPageFree, rivals, surplusOf, worth } from './core';
import { chance, pick, rnd } from './rng';
import type { Command, GameEvent, GameState, LocId, NpcId, SpellId } from './types';
import { LOC_IDS, NPC_IDS, BAL } from './data';
import { outlook } from './battle';
import { apply, createGame } from './index';
import type { OriginId } from './types';
import { buyPrice, nextBid } from './world';

export type Policy = 'steady' | 'random' | 'idle';
type Mem = { rng: number };

/** 構えを信じて一番得な札を出し、負けそうなら呪符を切る */
function fight(s: GameState, m: Mem): Command {
  const b = s.battle!, me = s.actors.you;
  if (b.raid) {
    const steal = b.raid.hint.startsWith('指') && !b.exposed;
    if (steal && me.spells.COUNTER) return { c: 'ward', use: 'COUNTER' };
    const behind = b.you.body - b.foe.body;
    if (me.spells.WARD && (b.you.body <= 4 || (b.round >= 4 && behind < 0) || (distinct(me) >= 9 && behind < 2))) return { c: 'ward', use: 'WARD' };
  }
  return { c: 'play', card: b.you.hand.map((f) => [f, outlook(b, f) + rnd(m) * 0.5] as const).reduce((p, q) => (q[1] > p[1] ? q : p))[0] };
}

/** 一手を決める。null なら日を終える */
function steady(s: GameState, m: Mem): Command {
  const me = s.actors.you;
  const need = missing(me);
  if (s.battle) return fight(s, m);
  if (s.hilo) return { c: 'hiloCash' };
  const extra = surplusOf(me);
  if (me.hp < 35 && me.cards[1]! > (distinct(me) >= 9 ? 1 : 0)) return { c: 'useCard', card: 1 };
  if (me.bomb && me.bomb.fuse <= 1) {
    if (me.cards[3]! > (distinct(me) >= 9 && me.hp > BAL.bombDamage ? 1 : 0)) return { c: 'useCard', card: 3 };
    if (me.hp <= BAL.bombDamage && me.cards[me.bomb.demand]! > 0) return { c: 'comply' };
  }
  if (me.cards[2]! > 1 && me.gold < 900) return { c: 'useCard', card: 2 };
  if (me.cards[6]! > 1) return { c: 'useCard', card: 6 };
  if (me.cards[4]! > 1) { const c = need.find((i) => i < 4 && remaining(s, i) > 0); if (c !== undefined) return { c: 'useCard', card: 4, pick: c }; }
  if (s.ap === 0 && !me.hushed && !s.binding && distinct(me) >= 8 && me.cards[0]! > 1) return { c: 'useCard', card: 0 };
  if (me.spells.PEEK && rivals(s).length) {
    const t = rivals(s).filter((a) => (s.intel[a.id]?.day ?? -9) < s.day - 2).sort((a, b) => a.att.you - b.att.you)[0];
    if (t && s.day >= 4) return { c: 'cast', spell: 'PEEK', target: t.id as NpcId };
  }

  const knownHolder = (loc?: LocId) => {
    for (const c of [...need].sort((a, b) => s.prices[b]! - s.prices[a]!)) {
      for (const a of rivals(s)) {
        if (loc && a.loc !== loc) continue;
        const it = s.intel[a.id];
        const seen = (it && it.day >= s.day - 2 && it.cards[c]! > 0) || s.sightings.some((k) => k.actor === a.id && k.card === c && k.day >= s.day - 2);
        if (seen) return { ai: a.id as NpcId, card: c, loc: a.loc };
      }
    }
    return null;
  };

  if (s.contact) {
    const a = s.actors[s.contact.ai];
    const it = s.intel[a.id];
    if (!s.contact.pactAsked && !s.pacts.length && (a.id === 'allier' || a.att.you > 10) && distinct(me) < 8) return { c: 'pact' };
    if (!s.contact.tipped && s.day >= 3) { const top = rivals(s).filter((o) => o.id !== a.id).sort((p, q) => distinct(q) - distinct(p))[0]; if (top) return { c: 'tip', about: top.id as NpcId }; }
    if (s.contact.offers > 0 && !s.contact.last?.accepted) {
      const want = need.filter((c) => a.cards[c]! >= 2 || (it && it.cards[c]! > 0)).sort((p, q) => s.prices[p]! - s.prices[q]!)[0];
      if (want !== undefined) {
        const give = extra.find((c) => !a.cards[c]) ?? null;
        const gold = Math.round(worth(s, a, want, true) * 1.05 - (give !== null ? worth(s, a, give, false) : 0));
        if (gold <= me.gold && gold < s.prices[want]! * 3) return { c: 'propose', offer: { give, giveFake: false, gold: Math.max(0, gold), want } };
      }
    }
    return { c: 'leave' };
  }

  if (s.visit) {
    const v = s.visit;
    const h = knownHolder(v.loc);
    if (me.spells.STEAL && h && s.event) return { c: 'cast', spell: 'STEAL', target: h.ai, card: h.card };
    if (v.loc === 'market') {
      const l = s.listings.filter((o) => o.seller !== 'you' && need.includes(o.card) && buyPrice(s, o) <= Math.min(me.gold, s.prices[o.card]! * (1.35 + s.day * 0.12)))
        .sort((p, q) => s.prices[q.card]! - s.prices[p.card]!)[0];
      if (l) return { c: 'buy', id: l.id };
      if (s.auction && need.includes(s.auction.card) && nextBid(s.auction.bid) <= Math.min(me.gold, s.prices[s.auction.card]! * 2)) return { c: 'bid' };
      if (extra.length && s.day > 1) return { c: 'sell', card: extra[0]! };
    }
    if (v.loc === 'spellshop') {
      const prefer: SpellId[] = [];
      if (me.spells.WARD + me.spells.COUNTER < (distinct(me) >= 6 ? 4 : 2)) prefer.push('WARD', 'COUNTER');
      if (s.day >= 4 && me.spells.STEAL < 3) prefer.unshift('STEAL');
      if (me.spells.PEEK < 2) prefer.push('PEEK');
      if (me.spells.STEAL > 1 && me.spells.MAGNET < 1) prefer.unshift('MAGNET');
      if (me.spells.STEAL && me.spells.MAGNET < 1) prefer.push('MAGNET');
      const o = prefer.map((k) => s.shop.find((q) => q.spell === k && q.stock > 0 && q.price <= me.gold)).find(Boolean);
      if (o && rightPageFree(me) > 1) return { c: 'buySpell', spell: o.spell };
    }
    if (v.activity > 0) {
      if (v.loc === 'ruins') {
        const low = need.filter((i) => i < 4 && remaining(s, i) > 0).length;
        const mid = need.filter((i) => i >= 4 && remaining(s, i) > 0).length;
        return { c: 'explore', depth: me.hp > 55 && (mid || !low) && low <= 1 ? 2 : me.hp > 35 && (mid || !low) ? 1 : 0 };
      }
      if (v.loc === 'arena' && me.hp > 45) {
        const tier = me.gold >= 600 && me.hp > 60 && need.some((i) => i >= 4 && i < 9 && remaining(s, i) > 0) ? 2 : me.gold >= 250 ? 1 : 0;
        if (me.gold >= 100) return { c: 'duelStart', tier };
      }
      if (v.loc === 'inn') return me.hp < 70 || me.gold < 300 ? { c: 'rest' } : { c: 'hearsay' };
      if (v.loc === 'casino' && extra.some((i) => i < 7)) { const c = extra.find((i) => i < 7)!; if (CARDS.some((k, i) => k.rank === (c < 4 ? 'B' : 'A') && remaining(s, i) > 0)) return { c: 'wager', card: c }; }
    }
    if (v.contact > 0) {
      const p = rivals(s).filter((a) => a.loc === v.loc && a.sleep <= 0 && a.id !== 'bomber').sort((a, b) => Number(b.id === h?.ai) - Number(a.id === h?.ai))[0];
      if (p) return { c: 'contact', ai: p.id as NpcId };
    }
  }
  const far = knownHolder();
  if (far && me.spells.STEAL && me.spells.MAGNET && s.day >= 4) return { c: 'cast', spell: 'MAGNET', target: far.ai };
  if (s.ap <= 0) return { c: 'endDay' };

  const u: [LocId, number][] = [
    ['ruins', me.hp < 32 ? 0 : need.some((i) => remaining(s, i) > 0) ? 1.5 : 0.5],
    ['market', (s.listings.some((l) => l.seller !== 'you' && need.includes(l.card) && buyPrice(s, l) <= Math.min(me.gold, s.prices[l.card]! * 1.6)) ? 2 : 0.2)
      + (s.auction && need.includes(s.auction.card) && me.gold > nextBid(s.auction.bid) ? 1.2 : 0)],
    ['spellshop', me.gold > 500 && me.spells.WARD + me.spells.COUNTER < (distinct(me) >= 6 ? 3 : 1) ? 1.7 : me.gold > 800 && s.day >= 4 && me.spells.STEAL < 2 ? 1.7 : 0.1],
    ['arena', me.hp > 60 && me.gold > 250 ? 1.2 : 0.2],
    ['inn', me.hp < 45 ? 2 : !far && need.length && need.filter((i) => remaining(s, i) === 0).length >= need.length - 1 ? (me.spells.STEAL ? 2.1 : 1.2) : 0.4],
    ['casino', extra.length ? 0.8 : 0],
  ];
  if (far) u.push([far.loc, me.spells.STEAL ? 2.5 : 1.4]);
  if (s.visit) for (const e of u) if (e[0] === s.visit.loc && e[0] !== 'ruins' && e[0] !== 'arena') e[1] -= 1.5;
  return { c: 'visit', loc: u.map(([l, v]) => [l, v * (0.8 + rnd(m) * 0.4)] as const).reduce((a, b) => (b[1] > a[1] ? b : a))[0] };
}

/** 有効・無効を問わず雑に押す。落ちないことの確認用 */
function random(s: GameState, m: Mem): Command {
  const card = Math.floor(rnd(m) * 10);
  const ai = pick(m, NPC_IDS);
  if (s.battle) return pick<Command>(m, [{ c: 'play', card: pick(m, s.battle.you.hand) }, { c: 'play', card: pick(m, s.battle.you.hand) }, { c: 'play', card }, { c: 'ward', use: pick(m, ['WARD', 'COUNTER'] as const) }, { c: 'yield' }]);
  if (s.hilo) return chance(m, 0.5) ? { c: 'hiloCash' } : { c: 'hiloGuess', high: chance(m, 0.5) };
  if (chance(m, 0.1)) return { c: 'endDay' };
  return pick<Command>(m, [
    { c: 'visit', loc: pick(m, LOC_IDS) }, { c: 'visit', loc: pick(m, LOC_IDS) }, { c: 'explore', depth: pick(m, [0, 1, 2] as const) }, { c: 'rest' }, { c: 'hearsay' },
    { c: 'buy', id: s.listings.length ? pick(m, s.listings).id : 0 }, { c: 'sell', card }, { c: 'list', card, price: s.prices[card]! * (0.5 + rnd(m) * 2), fake: chance(m, 0.5) },
    { c: 'bid' }, { c: 'buySpell', spell: pick(m, Object.keys(SPELLS) as SpellId[]) }, { c: 'defuse' }, { c: 'duelStart', tier: pick(m, [0, 1, 2] as const) },
    { c: 'hiloStart', stake: 100 }, { c: 'wager', card }, { c: 'contact', ai }, { c: 'leave' },
    { c: 'propose', offer: { give: chance(m, 0.5) ? card : null, giveFake: chance(m, 0.3), gold: Math.round(rnd(m) * 1500 - 300), want: chance(m, 0.7) ? Math.floor(rnd(m) * 10) : null } },
    { c: 'pact' }, { c: 'tip', about: ai }, { c: 'comply' }, { c: 'hunt' },
    { c: 'cast', spell: pick(m, Object.keys(SPELLS) as SpellId[]), target: ai, card }, { c: 'useCard', card, target: ai, pick: Math.floor(rnd(m) * 10) },
  ]);
}

export interface RunOptions { origin?: OriginId; policy?: Policy; onStep?: (s: GameState, cmd: Command, error?: string) => void; onEvents?: (ev: GameEvent[]) => void }
export function playRun(seed: number, { origin = 'drifter', policy = 'steady', onStep, onEvents }: RunOptions = {}): { state: GameState; commands: Command[] } {
  let s = createGame(seed, origin);
  const m: Mem = { rng: seed ^ 0x5bd1e995 };
  const commands: Command[] = [];
  let misses = 0;
  for (let i = 0; i < 4000 && s.phase !== 'over'; i++) {
    let cmd: Command = policy === 'steady' ? steady(s, m) : policy === 'random' ? random(s, m)
      : s.battle ? { c: 'yield' } : { c: 'endDay' };
    // 定石ボットが無効手を続けたら日を進める
    if (policy === 'steady' && misses >= 1) cmd = s.battle ? { c: 'yield' } : s.contact ? { c: 'leave' } : s.ap > 0 && misses < 2 ? { c: 'visit', loc: 'ruins' } : { c: 'endDay' };
    const r = apply(s, cmd);
    onStep?.(r.state, cmd, r.error);
    onEvents?.(r.events);
    misses = r.error ? misses + 1 : 0;
    commands.push(cmd);
    s = r.state;
  }
  return { state: s, commands };
}
