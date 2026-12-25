/** 七人の思考。できる行動を全部並べ、効用×性格×揺らぎで一番高いものを選ぶ */
import { ALARM_AT, BAL, CARDS, NPCS, NPC_IDS, SPELLS, TIERS, cardLabel, nameOf } from './data';
import {
  alliesOf, clamp, distinct, fading, feel, gain, heal, hurt, isNpc, living, log, lose, missing, move, pactOf, remaining, round10, surplusOf, worth, type Ctx,
} from './core';
import { complyBomb, launch } from './combat';
import { chance, int, pick, rnd, weighted } from './rng';
import type { Actor, ActorId, GameState, SpellId } from './types';
import { buyPrice, dig, digWeight, drawRank, purchase, relocate } from './world';

interface Option { name: string; u: number; run: () => boolean | void }

/** 敵意。負の感情 + 相手の進み具合 + 警鐘・製本 */
export function hostility(s: GameState, a: Actor, t: Actor): number {
  let h = -a.att[t.id] / 100 + distinct(t) * 0.05;
  if (s.alarmed.includes(t.id) && distinct(t) >= ALARM_AT) h += 0.6;
  if (s.binding?.actor === t.id) h += 1.6;
  if (a.id === 'hunter') {
    const top = Math.max(...living(s).filter((o) => o.id !== a.id).map(distinct));
    if (distinct(t) === top) h += 0.7;
  }
  return h;
}

function willBetray(a: Actor, t: Actor): boolean {
  if (!isNpc(a.id)) return false;
  const pressure = (distinct(a) >= ALARM_AT ? 0.75 : 0) + (distinct(t) >= ALARM_AT ? 0.5 : 0);
  return pressure > 0 && NPCS[a.id].betray * pressure > 0.35;
}
export function canTarget(s: GameState, a: Actor, t: Actor, armed: boolean): boolean {
  if (!t.alive || t.id === a.id) return false;
  if (pactOf(s, a.id, t.id) && !willBetray(a, t)) return false;
  const cap = s.binding?.actor === t.id || s.event === 'raid' ? BAL.raidsAlarm : BAL.raidsNormal;
  if ((s.raids[t.id] ?? 0) >= cap) return false;
  return t.loc === a.loc || (armed && a.spells.MAGNET > 0);
}
function approach(x: Ctx, a: Actor, t: Actor) {
  if (t.loc === a.loc) return;
  a.spells.MAGNET--;
  a.loc = t.loc;
  if (t.id === 'you') x.ev.push({ t: 'spell', spell: 'MAGNET', by: a.id, target: 'you', text: `${nameOf(a.id)}が「磁力」であなたの隣に降り立った。`, ok: true });
  log(x, `${nameOf(a.id)}が「磁力」で${nameOf(t.id)}のもとへ飛んだ。`, t.id === 'you' ? 'bad' : 'plain', t.id !== 'you');
}

/** 1手。プレイヤーの防御待ちになったら true */
export function act(x: Ctx, a: Actor, step: 0 | 1 | 2): boolean {
  const { s } = x;
  if (!isNpc(a.id) || !a.alive || a.sleep > 0) return false;
  const id = a.id;
  const def = NPCS[id];
  const w = def.w;
  if (step > 0 && chance(s, 0.5)) relocate(s, a);
  selfCare(x, a);

  const need = missing(a);
  const isReseller = id === 'reseller';
  const quit = fading(s, a);
  const wants = new Set(isReseller ? [] : need);
  const late = s.day / 12;
  // 欲しい札がもう版に残っていない首位争いの者は、買うか奪うしかないと悟る
  const dry = !quit && !isReseller && distinct(a) >= 5 && need.every((i) => remaining(s, i) === 0);
  const opts: Option[] = [];
  const add = (name: string, u: number, run: Option['run']) => { if (u > 0) opts.push({ name, u: u * (0.75 + rnd(s) * 0.5), run }); };

  // 探索
  if (w.explore > 0 && a.hp > 18) {
    let d = def.depth;
    if (a.hp < 45 && d > 0) d = (d - 1) as typeof d;
    const lackHigh = need.filter((i) => i >= 4).length;
    if (id === 'collector' && lackHigh >= need.length * 0.8 && a.hp > 60) d = 2;
    const all = CARDS.reduce((n, _, i) => n + digWeight(s, d, i), 0);
    const good = need.reduce((n, i) => n + digWeight(s, d, i), 0);
    add('explore', w.explore * ((dry ? 0.15 : 0.35) + 0.8 * (all > 0 ? good / all : 0)), () => {
      const r = dig(x, a, d);
      if (r.trap) hurt(x, a, r.trap, '遺跡の罠');
      if (a.alive) log(x, r.card !== null ? `${nameOf(id)}が遺跡で${cardLabel(r.card)}を得た。` : `${nameOf(id)}が遺跡で${r.gold}両を拾った。`, 'plain', true);
    });
  }
  // 購入
  for (const l of s.listings) {
    if (l.seller === id) continue;
    const price = buyPrice(s, l);
    if (price > a.gold) continue;
    const hoard = isReseller && CARDS[l.card]!.rank !== 'C' && l.seller !== 'reseller' && price <= s.prices[l.card]! * 1.25;
    if (!wants.has(l.card) && !hoard) continue;
    const v = hoard ? s.prices[l.card]! * 1.5 : worth(s, a, l.card, false) * (id === 'tycoon' ? 1.9 : 1) * (1 + late * 0.8);
    if (v < price) continue;
    add('buy', w.buy * (quit ? 0.35 : 1 + distinct(a) * 0.03) * clamp(v / price, 1, 1.7), () => {
      if (l.fake && chance(s, def.eye)) {
        s.listings = s.listings.filter((o) => o.id !== l.id);
        if (l.seller !== 'house') feel(s, id, l.seller, -30);
        log(x, `${nameOf(id)}が${cardLabel(l.card)}の偽札を見破った。`, l.seller === 'you' ? 'bad' : 'plain', l.seller !== 'you');
        return;
      }
      purchase(x, a, l);
      log(x, `${nameOf(id)}が闇市で${cardLabel(l.card)}を${price}両で買った。`, 'plain', true);
      // プレイヤーと同じく、一度の訪問で何枚でも買える
      for (const m of [...s.listings].sort((p, q) => s.prices[q.card]! - s.prices[p.card]!)) {
        const c = buyPrice(s, m);
        if (hoard || m.seller === id || m.fake || a.cards[m.card]! > 0 || c > a.gold || c > worth(s, a, m.card, false) * (1 + late * 0.4)) continue;
        purchase(x, a, m);
        log(x, `${nameOf(id)}が続けて${cardLabel(m.card)}を${c}両で買った。`, 'plain', true);
      }
    });
  }
  // 出品
  const extra = surplusOf(a);
  // 転売屋には持ち札すべてが商品。見切りをつけた者も一枚ずつ手放す
  const goods = isReseller || quit ? CARDS.map((_, i) => i).filter((i) => a.cards[i]! > 0) : extra;
  if (goods.length && s.listings.filter((l) => l.seller === id).length < (isReseller ? 5 : 3)) {
    const c = goods.reduce((p, q) => (s.prices[q]! > s.prices[p]! ? q : p));
    add('sell', w.sell * 0.95 + (quit ? 0.35 : 0), () => {
      lose(x, a, c, '出品');
      const price = round10(s.prices[c]! * (isReseller ? (s.day >= BAL.sinkFrom ? 1.7 : def.markup) + (rnd(s) - 0.4) * 0.5 : quit ? 1.15 : def.markup));
      s.listings.push({ id: s.nextId++, seller: id, card: c, price, fake: false });
      log(x, `${nameOf(id)}が${cardLabel(c)}を${price}両で市に並べた。`, 'plain', CARDS[c]!.rank === 'C');
    });
  }
  if (a.spells.FAKE > 0) {
    add('fake', 0.7, () => {
      a.spells.FAKE--;
      const c = weighted(s, [4, 5, 6, 7, 8], (i) => (remaining(s, i) === 0 ? 3 : 1))!;
      s.listings.push({ id: s.nextId++, seller: id, card: c, price: round10(s.prices[c]! * 0.85), fake: true });
      log(x, `${nameOf(id)}が${cardLabel(c)}の偽札を市に流した。`, 'plain', true);
    });
  }
  // 呪符の仕入れ
  const wish = dry && a.spells.STEAL < 1 ? 'STEAL' : dry && a.spells.MAGNET < 1 && a.spells.STEAL > 0 ? 'MAGNET' : wishlist(a);
  if (wish && a.gold >= SPELLS[wish].price * 1.1) {
    add('shop', w.shop * 0.95 + (dry ? 0.7 : 0), () => {
      a.gold -= SPELLS[wish].price;
      a.spells[wish]++;
      log(x, `${nameOf(id)}が呪符「${SPELLS[wish].name}」を仕入れた。`, 'plain', true);
    });
  }
  // 強奪
  if (a.spells.STEAL > 0 && s.event !== 'truce') {
    const best = living(s)
      .filter((t) => canTarget(s, a, t, true) && need.some((i) => t.cards[i]! > 0))
      .map((t) => ({ t, h: hostility(s, a, t) }))
      .sort((p, q) => q.h - p.h)[0];
    const rally = best && s.binding?.actor === best.t.id ? 0.9 : best && distinct(best.t) >= ALARM_AT ? 0.7 : 0;
    if (best) {
      add('steal', (w.steal + rally) * (0.45 + Math.max(0, best.h)) + (distinct(a) >= 7 ? 0.5 : 0) + (dry ? 0.6 : 0), () => {
        approach(x, a, best.t);
        a.spells.STEAL--;
        const held = need.filter((i) => best.t.cards[i]! > 0);
        const c = chance(s, BAL.stealGuess) && held.length ? weighted(s, held, (i) => s.prices[i]!)! : pick(s, need.length ? need : [int(s, 0, 9)]);
        return launch(x, a, best.t, 'STEAL', c);
      });
    }
  }
  // 強制放出
  if (a.spells.DUMP > 0) {
    const t = living(s).find((o) => canTarget(s, a, o, false) && surplusOf(o).some((i) => wants.has(i)));
    if (t) {
      const c = surplusOf(t).filter((i) => wants.has(i)).sort((p, q) => s.prices[q]! - s.prices[p]!)[0]!;
      add('dump', w.dump + 0.7, () => { a.spells.DUMP--; return launch(x, a, t, 'DUMP', c); });
    }
  }
  // 導火
  if (id === 'bomber') {
    const t = living(s)
      .filter((o) => !o.bomb && distinct(o) > 0 && canTarget(s, a, o, true) && (o.loc === a.loc || chance(s, 0.45)))
      .map((o) => ({ o, h: hostility(s, a, o) + need.filter((i) => o.cards[i]! > 0).length * 0.12 + rnd(s) * 0.4 }))
      .sort((p, q) => q.h - p.h)[0]?.o;
    const live = living(s).filter((o) => o.bomb?.by === id).length;
    if (t && live < 2) {
      add('bomb', 1.6, () => {
        approach(x, a, t);
        const held = need.filter((i) => t.cards[i]! > 0);
        const any = CARDS.map((_, i) => i).filter((i) => t.cards[i]! > 0);
        return launch(x, a, t, 'BOMB', weighted(s, held.length ? held : any, (i) => s.prices[i]!)!);
      });
    }
  }
  // 闘技場・賭場
  if (w.arena > 0 && a.hp > 40 && a.gold >= 250) {
    add('arena', w.arena * 0.75, () => {
      const tier = TIERS[1]!;
      a.gold -= tier.fee;
      hurt(x, a, int(s, 0, 2) * tier.dmg, '闘技場');
      if (!a.alive) return;
      if (chance(s, 0.55)) {
        const c = drawRank(s, { C: 2, B: 3, A: id === 'gambler' ? 2 : 0.4 });
        if (c !== null) { gain(x, a, c, '闘技場'); log(x, `${nameOf(id)}が闘技場で${cardLabel(c)}を勝ち取った。`, 'plain', true); }
      }
    });
  }
  if (w.casino > 0 && a.gold >= 200) {
    add('casino', w.casino * 0.7, () => {
      const stake = round10(Math.min(a.gold * 0.4, 900));
      if (extra.length && chance(s, 0.6)) {
        const c = extra[0]!;
        const up = drawRank(s, CARDS[c]!.rank === 'C' ? { B: 1 } : { A: 1 });
        lose(x, a, c, '賭け');
        if (up !== null && chance(s, BAL.wagerWin)) { gain(x, a, up, '賭け'); log(x, `${nameOf(id)}が賭けに勝ち、${cardLabel(up)}を得た。`, 'plain', true); }
        else { s.listings.push({ id: s.nextId++, seller: 'house', card: c, price: round10(s.prices[c]! * 1.05), fake: false }); }
      } else {
        const win = chance(s, 0.48);
        a.gold += win ? stake : -stake;
        log(x, `${nameOf(id)}が賭場で${stake}両を${win ? '儲けた' : '失った'}。`, 'plain', true);
      }
    });
  }
  // AI同士の交換
  const partner = living(s).filter((t) => t.id !== 'you' && t.id !== id && t.loc === a.loc && a.att[t.id] > -40 && t.att[id] > -40);
  for (const t of partner) {
    const shelf = t.id === 'reseller' || fading(s, t) ? CARDS.map((_, i) => i).filter((i) => t.cards[i]! > 0) : surplusOf(t);
    const get = shelf.filter((i) => wants.has(i)).sort((p, q) => s.prices[q]! - s.prices[p]!)[0];
    if (get === undefined) continue;
    const give = extra.find((i) => !t.cards[i]);
    const gold = give !== undefined ? 0 : Math.round(worth(s, t, get, true) * 1.1);
    if (give === undefined && a.gold < gold) continue;
    add('swap', w.swap * 1.1, () => {
      move(x, t, a, get, '交換');
      if (give !== undefined) move(x, a, t, give, '交換');
      else { a.gold -= gold; t.gold += gold; }
      feel(s, id, t.id, 6);
      feel(s, t.id, id, 6);
      log(x, `${nameOf(id)}と${nameOf(t.id)}が札を取引した。`, 'plain', true);
    });
  }
  // 売れ残りの値下げ。市で札が死蔵されるのを防ぐ
  for (const l of s.listings) if (l.seller === id && step === 0) l.price = Math.max(round10(s.prices[l.card]! * (isReseller ? 1.15 : 0.85)), round10(l.price * 0.78));
  add('rest', a.hp < 40 ? 1.1 : 0.12, () => heal(a, BAL.restHeal));

  if (!opts.length) return false;
  const best = opts.reduce((p, q) => (q.u > p.u ? q : p));
  return best.run() === true;
}

/** 手番を使わずにする自衛 */
function selfCare(x: Ctx, a: Actor) {
  const { s } = x;
  if (a.hp <= 35 && a.cards[1]! > 0 && (a.cards[1]! > 1 || distinct(a) < 7)) { lose(x, a, 1, '使用'); a.hp = 100; }
  if (a.gold < 300 && a.cards[2]! > 1) { lose(x, a, 2, '使用'); a.gold += 800; }
  if (a.gold < 900 && a.cards[6]! > 1) { lose(x, a, 6, '使用'); a.gold += 2200; }
  // 製本の夜を迎える者は、手番を待たずに聖域を買い足す
  if (s.binding?.actor === a.id && a.spells.WARD < 2 && a.gold >= SPELLS.WARD.price) { a.gold -= SPELLS.WARD.price; a.spells.WARD++; }
  const b = a.bomb;
  if (b) {
    if (a.cards[3]! > 1) { lose(x, a, 3, '使用'); a.bomb = null; }
    else if (b.fuse <= 2 && a.gold > BAL.defusePrice * 1.4) { a.gold -= BAL.defusePrice; a.bomb = null; }
    else if (b.fuse <= 1 && (a.hp <= BAL.bombDamage || a.cards[b.demand]! > 1 || chance(s, 0.35))) complyBomb(x, a);
  }
}

function wishlist(a: Actor): SpellId | null {
  const has = a.spells;
  // 終わりが見えた者は、まず守りを固める
  if (distinct(a) >= 8 && has.WARD < 3) return 'WARD';
  if (a.id === 'hunter') return has.STEAL < 2 ? 'STEAL' : has.MAGNET < 2 ? 'MAGNET' : has.COUNTER < 1 ? 'COUNTER' : null;
  if (a.id === 'bomber') return has.MAGNET < 2 ? 'MAGNET' : has.WARD < 1 ? 'WARD' : null;
  if (a.id === 'gambler') return has.STEAL < 1 ? 'STEAL' : has.FAKE < 1 ? 'FAKE' : null;
  if (a.id === 'reseller') return has.WARD < 1 ? 'WARD' : has.FAKE < 1 ? 'FAKE' : null;
  if (a.id === 'allier') return has.STEAL < 1 ? 'STEAL' : has.WARD < 1 ? 'WARD' : has.MAGNET < 1 ? 'MAGNET' : null;
  if (a.id === 'collector') return has.WARD < 2 ? 'WARD' : distinct(a) >= 7 && has.STEAL < 1 ? 'STEAL' : null;
  if (a.id === 'tycoon') return distinct(a) >= 7 && has.WARD < 1 ? 'WARD' : distinct(a) >= 8 && has.STEAL < 1 ? 'STEAL' : null;
  return null;
}

/** 総力戦：製本を止めるため、守られていない全員が武器を取る */
export function armForRally(x: Ctx) {
  const { s } = x;
  const b = s.binding;
  if (!b) return;
  for (const id of NPC_IDS) {
    const a = s.actors[id];
    if (!a.alive || id === b.actor || a.sleep > 0) continue;
    if (pactOf(s, id, b.actor) && !willBetray(a, s.actors[b.actor])) continue;
    if (a.spells.STEAL === 0 && a.gold >= SPELLS.STEAL.price && chance(s, 0.25)) { a.gold -= SPELLS.STEAL.price; a.spells.STEAL++; }
    if (a.spells.MAGNET === 0 && a.gold >= SPELLS.MAGNET.price && chance(s, 0.25)) { a.gold -= SPELLS.MAGNET.price; a.spells.MAGNET++; }
  }
}

/** 今夜プレイヤーを狙いそうな者。UIの警戒表示用で、確率ではなく目安 */
export function threatsTo(s: GameState): { id: ActorId; level: 1 | 2 | 3 }[] {
  const me = s.actors.you;
  return living(s)
    .filter((a) => a.id !== 'you' && a.sleep <= 0 && !alliesOf(s, 'you').includes(a.id))
    .map((a) => {
      const reach = a.loc === me.loc ? 1 : 0.45;
      const nature = isNpc(a.id) ? (a.id === 'bomber' ? 1.1 : 0.25 + NPCS[a.id].w.steal) : 0;
      const v = reach * nature * (0.5 + Math.max(0, hostility(s, a, me)));
      return { id: a.id, level: (v > 1 ? 3 : v > 0.5 ? 2 : 1) as 1 | 2 | 3 };
    })
    .filter((t) => t.level > 1)
    .sort((p, q) => q.level - p.level);
}
