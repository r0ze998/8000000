/** プレイヤーの操作。検証に落ちたら UserError を投げ、apply が元の状態を返す */
import {
  BAL, CARDS, DEPTHS, MAX_HP, NPCS, NPC_IDS, SPELLS, TIERS, cardLabel, nameOf, ACTOR_IDS, LOCS,
} from './data';
import {
  alliesOf, breakPact, distinct, feel, gain, heal, hurt, living, log, lose, move, pactOf, remaining, rightPageFree, rivals, round10, worth, you, type Ctx,
} from './core';
import { castInRaid, play, settle, startDuel } from './battle';
import { complyBomb, launch, strikeBomber } from './combat';
import { runQueue, startNight } from './night';
import { chance, int, pick, rnd } from './rng';
import type { Command, Contact, GameState, LocId, NpcId, Offer, SpellId } from './types';
import { buyPrice, dig, drawRank, nextBid, purchase, settleAuction, trueRumor } from './world';

export class UserError extends Error {}
const need: (ok: unknown, msg: string) => asserts ok = (ok, msg) => { if (!ok) throw new UserError(msg); };

const at = (s: GameState, loc: LocId) => need(s.visit?.loc === loc, `${LOCS[loc].name}にいるときだけできる。`);
const spend = (s: GameState, n: number) => { need(you(s).gold >= n, '金が足りない。'); you(s).gold -= n; };
function activity(s: GameState) {
  need(s.visit && s.visit.activity > 0, 'ここでの営みは、もう終えた。');
  s.visit.activity--;
}
const npc = (s: GameState, id: NpcId) => { const a = s.actors[id]; need(a.alive, 'その者はもういない。'); return a; };

export function dispatch(x: Ctx, cmd: Command) {
  const { s } = x;
  if (s.battle) {
    const b = s.battle;
    if (cmd.c === 'play') { need(b.you.hand.includes(cmd.card), 'その札は手札にない。'); play(x, cmd.card); }
    else if (cmd.c === 'yield') settle(x, false, true);
    else if (cmd.c === 'ward') {
      need(b.raid, '呪符は、夜襲のときだけ切れる。');
      need(cmd.use === 'WARD' || cmd.use === 'COUNTER', '防御の呪符ではない。');
      need(you(s).spells[cmd.use] > 0, 'その呪符はない。');
      need(!(cmd.use === 'COUNTER' && b.exposed), '狙いは強奪ではない。反射は効かない。');
      castInRaid(x, cmd.use);
    } else throw new UserError('勝負の最中だ。');
    if (s.phase === 'night' && !s.battle) runQueue(x);
    return;
  }
  need(cmd.c !== 'play' && cmd.c !== 'ward' && cmd.c !== 'yield', '勝負は始まっていない。');
  need(s.phase === 'day', '今は動けない。');
  if (s.hilo && cmd.c !== 'hiloGuess' && cmd.c !== 'hiloCash') throw new UserError('賭けの最中だ。');
  const me = you(s);

  switch (cmd.c) {
    case 'visit': {
      need(s.ap > 0, '今日はもう動けない。');
      s.ap--;
      me.loc = cmd.loc;
      s.contact = null;
      s.visit = { loc: cmd.loc, activity: 1, contact: 1 };
      return;
    }
    case 'explore': {
      at(s, 'ruins');
      need(DEPTHS[cmd.depth], '段がない。');
      activity(s);
      s.stats.explored++;
      const r = dig(x, me, cmd.depth);
      const found = r.card !== null ? `${cardLabel(r.card)}を見つけた。` : `札はない。${r.gold}両を拾った。`;
      log(x, `${DEPTHS[cmd.depth]!.name}。${found}`, r.card !== null ? 'good' : 'plain');
      if (r.trap) { log(x, `罠。HPを${r.trap}失った。`, 'bad'); hurt(x, me, r.trap, '遺跡の罠'); }
      return;
    }
    case 'rest':
      at(s, 'inn');
      activity(s);
      heal(me, BAL.restHeal);
      log(x, `ひと眠りした。HPが${me.hp}になった。`, 'good');
      return;
    case 'hearsay':
      at(s, 'inn');
      need(me.gold >= BAL.hearsayPrice, '金が足りない。');
      activity(s);
      spend(s, BAL.hearsayPrice);
      log(x, `宿の主人「${trueRumor(x)}」`, 'gold');
      return;
    case 'buy': {
      at(s, 'market');
      const l = s.listings.find((o) => o.id === cmd.id);
      need(l, 'もう売れてしまった。');
      need(l.seller !== 'you', '自分の出品だ。');
      need(me.gold >= buyPrice(s, l), '金が足りない。');
      const price = buyPrice(s, l);
      if (l.seller !== 'house') feel(s, l.seller, 'you', 3);
      purchase(x, me, l);
      log(x, `${cardLabel(l.card)}を${price}両で買った。`, 'good');
      return;
    }
    case 'sell': {
      at(s, 'market');
      need(me.cards[cmd.card]! > 0, 'その札は持っていない。');
      const pay = sellPrice(s, cmd.card);
      lose(x, me, cmd.card, '売却');
      me.gold += pay;
      s.stats.traded++;
      s.listings.push({ id: s.nextId++, seller: 'house', card: cmd.card, price: round10(s.prices[cmd.card]! * 1.1), fake: false });
      log(x, `${cardLabel(cmd.card)}を元締めに${pay}両で売った。`, 'plain');
      return;
    }
    case 'list': {
      at(s, 'market');
      const p = Math.round(cmd.price);
      need(p >= 10 && p <= s.prices[cmd.card]! * 4, '値付けは10両から相場の4倍まで。');
      need(s.listings.filter((l) => l.seller === 'you').length < 4, '出品は4枚まで。');
      if (cmd.fake) { need(me.spells.FAKE > 0, '「偽造」がない。'); me.spells.FAKE--; }
      else { need(me.cards[cmd.card]! > 0, 'その札は持っていない。'); lose(x, me, cmd.card, '出品'); }
      s.listings.push({ id: s.nextId++, seller: 'you', card: cmd.card, price: p, fake: cmd.fake });
      log(x, `${cardLabel(cmd.card)}${cmd.fake ? 'の偽札' : ''}を${p}両で市に並べた。`, 'plain');
      return;
    }
    case 'bid': return bid(x);
    case 'buySpell': {
      at(s, 'spellshop');
      const o = s.shop.find((k) => k.spell === cmd.spell);
      need(o && o.stock > 0, '売り切れだ。');
      need(rightPageFree(me) > 0, 'フリーページがいっぱいだ。');
      spend(s, o.price);
      o.stock--;
      me.spells[cmd.spell]++;
      log(x, `呪符「${SPELLS[cmd.spell].name}」を${o.price}両で買った。`, 'plain');
      return;
    }
    case 'defuse':
      at(s, 'spellshop');
      need(me.bomb, '導火は仕掛けられていない。');
      spend(s, BAL.defusePrice);
      me.bomb = null;
      log(x, `札屋が導火を断った。${BAL.defusePrice}両。`, 'good');
      return;
    case 'duelStart': {
      at(s, 'arena');
      const t = TIERS[cmd.tier];
      need(t, '相手がいない。');
      need(me.gold >= t.fee, '金が足りない。');
      activity(s);
      spend(s, t.fee);
      startDuel(x, cmd.tier);
      return;
    }
    case 'hiloStart': {
      at(s, 'casino');
      const stake = Math.floor(cmd.stake);
      need(stake >= 50 && stake <= 1500, '賭けは50〜1,500両。');
      need(me.gold >= stake, '金が足りない。');
      activity(s);
      spend(s, stake);
      s.hilo = { stake, pot: stake, card: int(s, 3, 11), streak: 0 };
      return;
    }
    case 'hiloGuess': {
      const h = s.hilo;
      need(h, '賭けは始まっていない。');
      const mul = hiloMultiplier(h.card, cmd.high);
      need(mul > 0, 'その目は出ない。');
      let next = int(s, 1, 12);
      if (next >= h.card) next++; // 同じ目は出ない
      const win = cmd.high ? next > h.card : next < h.card;
      const was = h.card;
      h.card = next;
      if (!win) { s.hilo = null; log(x, `${was}の次は${next}。${h.pot}両が消えた。`, 'bad'); return; }
      h.pot = Math.round(h.pot * mul);
      h.streak++;
      if (h.streak >= BAL.hiloMax) cash(x);
      return;
    }
    case 'hiloCash': need(s.hilo, '賭けは始まっていない。'); cash(x); return;
    case 'wager': {
      at(s, 'casino');
      need(me.cards[cmd.card]! > 0, 'その札は持っていない。');
      const rank = CARDS[cmd.card]!.rank;
      need(rank === 'C' || rank === 'B', '賭けられるのはCかBの札だけ。');
      const up = drawRank(s, rank === 'C' ? { B: 1 } : { A: 1 });
      need(up !== null, '一段上の札は、もう島に残っていない。');
      activity(s);
      lose(x, me, cmd.card, '賭け');
      if (chance(s, BAL.wagerWin)) {
        log(x, `壺が開く。勝ち。${cardLabel(cmd.card)}が${cardLabel(up)}に化けた。`, 'good');
        gain(x, me, up, '賭け');
      } else {
        s.listings.push({ id: s.nextId++, seller: 'house', card: cmd.card, price: round10(s.prices[cmd.card]! * 1.1), fake: false });
        log(x, `壺が開く。負け。${cardLabel(cmd.card)}は市に流れた。`, 'bad');
      }
      return;
    }
    case 'contact': {
      need(s.visit, 'まず拠点を訪ねること。');
      need(s.visit.contact > 0, 'ここでの接触は、もう終えた。');
      const a = npc(s, cmd.ai);
      need(a.loc === me.loc, 'ここにはいない。');
      need(a.sleep <= 0, '眠っている。話はできないが、奪うことはできる。');
      s.visit.contact--;
      s.contact = open(cmd.ai);
      return;
    }
    case 'leave': s.contact = null; return;
    case 'propose': return propose(x, cmd.offer);
    case 'pact': return askPact(x);
    case 'tip': {
      const c = talking(s);
      need(!c.tipped, '噂は一度きりだ。');
      need(cmd.about !== c.ai, '本人の噂は流せない。');
      npc(s, cmd.about);
      c.tipped = true;
      const trust = (s.actors[c.ai].att.you + 100) / 200;
      feel(s, c.ai, cmd.about, -Math.round(16 + 34 * trust));
      log(x, `${nameOf(c.ai)}に${nameOf(cmd.about)}の噂を流した。目つきが変わった。`, 'plain');
      if (chance(s, 0.2)) { feel(s, cmd.about, 'you', -18); log(x, `噂の出どころが、${nameOf(cmd.about)}の耳に入った。`, 'bad'); }
      return;
    }
    case 'comply': need(me.bomb, '導火は仕掛けられていない。'); need(complyBomb(x, me), '要求された札を持っていない。'); return;
    case 'hunt': {
      const c = talking(s);
      need(c.ai === 'bomber', '討つべき相手ではない。');
      s.contact = null;
      const foe = s.actors.bomber;
      if (!strikeBomber(x, me, foe) && me.alive) feel(s, 'bomber', 'you', -40);
      return;
    }
    case 'cast': return cast(x, cmd.spell, cmd.target, cmd.card);
    case 'useCard': return useCard(x, cmd.card, cmd.target, cmd.pick);
    case 'endDay': startNight(x); return;
  }
}

export const sellPrice = (s: GameState, card: number) => round10(s.prices[card]! * (you(s).cards[card]! >= 2 ? 0.75 : 0.65));
const open = (ai: NpcId): Contact => ({ ai, offers: 3, tipped: false, pactAsked: false, last: null });
function talking(s: GameState): Contact { need(s.contact, '話し相手がいない。'); return s.contact; }

function bid(x: Ctx) {
  const { s } = x;
  at(s, 'market');
  const a = s.auction;
  need(a, '今日の競売は終わった。');
  const mine = nextBid(a.bid);
  need(you(s).gold >= mine, '金が足りない。');
  a.bid = mine;
  a.leader = 'you';
  const over = nextBid(mine);
  const rival = NPC_IDS.filter((id) => s.actors[id].alive && Math.min(a.limits[id] ?? 0, s.actors[id].gold) >= over);
  if (!rival.length) { settleAuction(x, 'you'); return; }
  const who = pick(s, rival);
  a.bid = over;
  a.leader = who;
  log(x, `あなた${mine}両。すかさず${nameOf(who)}が${over}両。`, 'plain');
}

/** 次の目は「今の目以外の12通り」から等確率 */
export function hiloMultiplier(card: number, high: boolean): number {
  const ways = high ? 13 - card : card - 1;
  return ways <= 0 ? 0 : Math.max(1.05, (12 / ways) * BAL.hiloEdge);
}
function cash(x: Ctx) {
  const h = x.s.hilo!;
  x.s.hilo = null;
  you(x.s).gold += h.pot;
  log(x, h.streak ? `賭場を降りた。${h.pot}両を持ち帰る。` : `賭けを取り下げた。`, h.streak ? 'good' : 'plain');
}

function propose(x: Ctx, o: Offer) {
  const { s } = x;
  const c = talking(s);
  const me = you(s);
  const a = s.actors[c.ai];
  const lines = NPCS[c.ai].lines;
  need(c.offers > 0, '相手はもう聞く耳を持たない。');
  need(Number.isFinite(o.gold), '金額が正しくない。');
  const gold = Math.round(o.gold);
  need(o.give !== null || o.want !== null || gold > 0, '何も差し出していない。');
  need(gold <= 0 || me.gold >= gold, '金が足りない。');
  if (o.give !== null) {
    if (o.giveFake) need(me.spells.FAKE > 0, '「偽造」がない。');
    else need(me.cards[o.give]! > 0, 'その札は持っていない。');
  }
  c.offers--;
  const reply = (accepted: boolean, gap: number, line: string) => { c.last = { accepted, gap, line }; };

  if (o.want !== null && a.cards[o.want]! <= 0) { reply(false, 0, `${cardLabel(o.want)}？　持っていないものは売れない。`); return; }
  if (gold < 0 && a.gold < -gold) { reply(false, 0, 'そんな金はない。'); return; }
  const lossV = o.want !== null ? worth(s, a, o.want, true) : 0;
  if (o.want !== null && distinct(a) >= 8 && a.cards[o.want]! === 1 && !(o.give !== null && !a.cards[o.give])) {
    reply(false, 0, 'ここまで来て、頁を減らす者がいると思うか。'); return;
  }
  const mood = 1 - a.att.you / 260 - (pactOf(s, 'you', a.id) ? 0.1 : 0);
  const gainV = (o.give !== null ? worth(s, a, o.give, false) : 0) + gold;
  const gap = Math.ceil(lossV * mood - gainV);
  if (gap > 0) {
    if (gap > lossV * 0.6) feel(s, a.id, 'you', -2);
    reply(false, round10(gap), gap < lossV * 0.35 ? lines.near : lines.no);
    return;
  }
  if (o.give !== null && o.giveFake) {
    me.spells.FAKE--;
    if (chance(s, NPCS[c.ai].eye)) {
      feel(s, a.id, 'you', -35);
      s.contact = null;
      log(x, `${nameOf(a.id)}は札を光に透かし、黙って席を立った。偽札が露見した。`, 'bad');
      return;
    }
    a.fakes[o.give]!++;
    (s.fakeFrom ??= []).push({ victim: a.id, by: 'you', card: o.give });
  }
  if (gold) { me.gold -= gold; a.gold += gold; }
  // 先に渡してから受け取る。フリーページが満杯でも等価交換は成立する
  if (o.give !== null && !o.giveFake) move(x, me, a, o.give, '取引');
  if (o.want !== null) move(x, a, me, o.want, '取引');
  const bonus = Math.min(30, 6 + Math.max(0, -gap) / 60);
  feel(s, a.id, 'you', bonus);
  s.stats.traded++;
  reply(true, 0, lines.yes);
  log(x, o.want !== null ? `${nameOf(a.id)}から${cardLabel(o.want)}を得る取引が成立した。` : `${nameOf(a.id)}が取引に応じた。`, 'good');
}

function askPact(x: Ctx) {
  const { s } = x;
  const c = talking(s);
  const a = s.actors[c.ai];
  const def = NPCS[c.ai];
  need(!pactOf(s, 'you', a.id), 'すでに盟約がある。');
  need(!c.pactAsked, '返事はもう聞いた。');
  need(alliesOf(s, 'you').length < BAL.maxPacts, `盟約は${BAL.maxPacts}人まで。`);
  c.pactAsked = true;
  const common = living(s).some((o) => o.id !== a.id && o.id !== 'you' && distinct(o) >= 7) ? 20 : 0;
  const fear = distinct(you(s)) >= 8 ? -70 : 0;
  const score = def.ally + a.att.you + common + fear + rnd(s) * 20;
  if (score >= 25) {
    s.pacts.push({ a: 'you', b: a.id, until: s.day + BAL.pactDays - 1 });
    feel(s, a.id, 'you', 12);
    c.last = { accepted: true, gap: 0, line: def.lines.pact };
    s.intel[a.id] = { day: s.day, cards: [...a.cards], spells: { ...a.spells }, gold: a.gold };
    log(x, `${nameOf(a.id)}と盟約を結んだ。${BAL.pactDays}日のあいだ、互いのバインダーを見せ合う。`, 'good');
  } else {
    c.last = { accepted: false, gap: 0, line: def.lines.refuse };
    log(x, `${nameOf(a.id)}は盟約を断った。`, 'plain');
  }
}

function cast(x: Ctx, spell: SpellId, target?: NpcId, card?: number) {
  const { s } = x;
  const me = you(s);
  need(me.spells[spell] > 0, `「${SPELLS[spell].name}」がない。`);
  if (spell === 'LIST') {
    me.spells.LIST--;
    const all = living(s);
    s.listIntel = {
      day: s.day,
      holders: CARDS.map((_, i) => all.filter((a) => a.cards[i]! + a.fakes[i]! > 0).length),
      copies: CARDS.map((_, i) => all.reduce((n, a) => n + a.cards[i]! + a.fakes[i]!, 0) + s.listings.filter((l) => l.card === i).length),
      distinct: Object.fromEntries(all.map((a) => [a.id, distinct(a)])),
    };
    x.ev.push({ t: 'spell', spell, by: 'you', text: '島じゅうのバインダーが、一瞬だけ透けた。', ok: true });
    log(x, '「一覧」を使った。全員の種類数が見えた。', 'good');
    return;
  }
  need(spell !== 'WARD' && spell !== 'COUNTER', '防御の呪符は、夜に襲われたときに使う。');
  need(spell !== 'FAKE', '「偽造」は、市への出品か交渉の席で使う。');
  need(target, '相手を選ぶこと。');
  const t = npc(s, target);
  if (spell === 'PEEK') {
    me.spells.PEEK--;
    s.intel[target] = { day: s.day, cards: t.cards.map((n, i) => n + t.fakes[i]!), spells: { ...t.spells }, gold: t.gold };
    x.ev.push({ t: 'spell', spell, by: 'you', target, text: `${nameOf(target)}のバインダーを盗み見た。${distinct(t)}種。`, ok: true });
    log(x, `「盗視」で${nameOf(target)}のバインダーを見た。${distinct(t)}種。`, 'good');
    return;
  }
  if (spell === 'MAGNET') {
    need(t.sleep <= 0 || t.loc !== me.loc, 'すでに隣で眠っている。');
    me.spells.MAGNET--;
    me.loc = t.loc;
    s.visit = { loc: t.loc, activity: 0, contact: 0 };
    s.contact = t.sleep > 0 ? null : open(target);
    x.ev.push({ t: 'spell', spell, by: 'you', target, text: `「磁力」で${nameOf(target)}のもとへ飛んだ。`, ok: true });
    log(x, `「磁力」で${nameOf(target)}のもとへ飛んだ。`, 'plain');
    return;
  }
  need(s.visit && t.loc === me.loc, '同じ拠点にいる相手にしか届かない。');
  if (spell === 'STEAL') {
    need(card !== undefined && CARDS[card], '奪う札を名指しすること。');
    me.spells.STEAL--;
    s.contact = null;
    launch(x, me, t, 'STEAL', card);
  } else {
    me.spells.DUMP--;
    s.contact = null;
    launch(x, me, t, 'DUMP', card ?? -1);
  }
}

function useCard(x: Ctx, card: number, target?: NpcId, choice?: number) {
  const { s } = x;
  const me = you(s);
  need(me.cards[card]! > 0, 'その札は持っていない。');
  const spendCard = () => { lose(x, me, card, '使用'); s.stats.used++; };
  let text = '';
  switch (card) {
    case 0: need(!me.hushed, 'もう鐘は鳴っている。'); spendCard(); me.hushed = true; text = '鐘が鳴り、潮が引く。今夜は誰も近づけない。'; break;
    case 1: need(me.hp < MAX_HP, '傷はない。'); spendCard(); me.hp = MAX_HP; text = '二つ目の心臓が脈を打つ。HPが全快した。'; break;
    case 2: spendCard(); me.gold += 800; text = '財布が800両を吐き出した。'; break;
    case 3: spendCard();
      if (me.bomb) { me.bomb = null; text = '導火が湿り、火が消えた。'; } else { me.spells.WARD++; text = '湿った火薬が盾になる。「聖域」を得た。'; }
      break;
    case 4:
      need(choice !== undefined && CARDS[choice]?.rank === 'C', '写すCの札を選ぶこと。');
      need(remaining(s, choice) > 0, 'その札は絶版だ。写せない。');
      spendCard(); gain(x, me, choice, '双子の版木'); text = `版木が${cardLabel(choice)}を写し取った。`; break;
    case 5: {
      need(target, '眠らせる相手を選ぶこと。');
      const t = npc(s, target);
      spendCard(); t.sleep = Math.max(t.sleep, 2); feel(s, target, 'you', -20);
      if (s.contact?.ai === target) s.contact = null;
      text = `${nameOf(target)}が棺の中で寝息を立てる。二日は起きない。`; break;
    }
    case 6: spendCard(); me.gold += 2200; text = '借用書が2,200両に化けた。'; break;
    case 7: spendCard(); me.spells.MAGNET += 2;
      for (const a of rivals(s)) s.intel[a.id] = { day: s.day, cards: a.cards.map((n, i) => n + a.fakes[i]!), spells: { ...a.spells }, gold: a.gold };
      text = '目を閉じると、七人のバインダーが見えた。「磁力」を2枚得た。'; break;
    case 8: spendCard(); s.ap += 2; text = '針が戻る。今日があと2回ぶん長くなった。'; break;
    case 9: {
      need(choice !== undefined && choice !== 9 && CARDS[choice], '欲しい札を名指しすること。');
      const holders = ACTOR_IDS.filter((id) => id !== 'you' && s.actors[id].cards[choice]! > 0);
      const listing = s.listings.find((l) => l.card === choice && !l.fake);
      need(holders.length || listing || remaining(s, choice) > 0, 'その札は、いま競りの台にある。');
      spendCard();
      if (remaining(s, choice) > 0) gain(x, me, choice, '最初の一葉');
      else if (listing) { s.listings = s.listings.filter((l) => l.id !== listing.id); gain(x, me, choice, '最初の一葉'); }
      else {
        const from = holders.sort((p, q) => s.actors[p].att.you - s.actors[q].att.you)[0]!;
        if (pactOf(s, 'you', from)) breakPact(s, 'you', from);
        feel(s, from, 'you', -40);
        move(x, s.actors[from], me, choice, '最初の一葉');
      }
      text = `最初の一葉が燃え、灰の中に${cardLabel(choice)}が残った。`; break;
    }
    default: throw new UserError('知らない札だ。');
  }
  x.ev.push({ t: 'useCard', card, text });
  log(x, text, 'gold');
}
