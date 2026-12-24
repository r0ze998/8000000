/** 朝の更新・遺跡・市・競売。人ではなく島の側のルール */
import {
  BAL, CARDS, DEPTHS, EVENTS, LOC_IDS, NPCS, NPC_IDS, SPELLS, SPELL_IDS, SS_FROM_DAY, cardLabel, nameOf, LOCS,
} from './data';
import { distinct, gain, isNpc, living, log, missing, remaining, rivals, round10, targetPrice, worth, type Ctx } from './core';
import { chance, int, pick, rnd, shuffle, weighted } from './rng';
import type { Actor, ActorId, Depth, GameState, IslandEventId, Listing, LocId, NpcId, Rank } from './types';

export interface Dig { trap: number; card: number | null; gold: number }

export const trapOdds = (s: GameState, d: Depth) => DEPTHS[d]!.trap + (s.event === 'fog' ? 0.12 : 0);
export const cardOdds = (s: GameState, d: Depth) => DEPTHS[d]!.card + (s.event === 'fog' ? 0.12 : 0);
export function digWeight(s: GameState, d: Depth, i: number): number {
  const rank = CARDS[i]!.rank;
  if (rank === 'SS' && s.day < SS_FROM_DAY) return 0;
  const tide = s.event === 'tide' && d === 2 && (rank === 'A' || rank === 'SS') ? 1.8 : 1;
  return DEPTHS[d]!.w[rank] * remaining(s, i) * tide;
}
/** 遺跡を1回探る。札の受け渡しまで行い、罠のダメージは呼び出し側が与える */
export function dig(x: Ctx, a: Actor, d: Depth): Dig {
  const { s } = x;
  const def = DEPTHS[d]!;
  const trap = chance(s, trapOdds(s, d)) ? int(s, def.dmg[0], def.dmg[1]) : 0;
  let card: number | null = null;
  let gold = 0;
  if (chance(s, cardOdds(s, d))) card = weighted(s, CARDS.map((_, i) => i), (i) => digWeight(s, d, i));
  if (card === null) {
    gold = round10(int(s, def.gold[0], def.gold[1]));
    a.gold += gold;
  } else {
    if (a.id !== 'you' && CARDS[card]!.rank === 'SS') log(x, `誰かが遺跡で${cardLabel(card)}を引き当てたらしい。`, 'alarm');
    gain(x, a, card, '探索');
  }
  return { trap, card, gold };
}

/** 階級を指定して残部から1枚引く */
export function drawRank(s: GameState, w: Partial<Record<Rank, number>>): number | null {
  return weighted(s, CARDS.map((_, i) => i), (i) => (w[CARDS[i]!.rank] ?? 0) * remaining(s, i));
}

/** 島が沈み始めると、市は値崩れする */
export const sinkRate = (s: GameState) => (s.day < BAL.sinkFrom ? 1 : 1 - BAL.sinkStep * (s.day - BAL.sinkFrom + 1));
export const buyPrice = (s: GameState, l: Listing) => round10(l.price * (s.event === 'fair' ? 0.8 : 1) * sinkRate(s));

export function purchase(x: Ctx, buyer: Actor, l: Listing) {
  const { s } = x;
  const price = buyPrice(s, l);
  s.listings = s.listings.filter((o) => o.id !== l.id);
  buyer.gold -= price;
  if (l.seller !== 'house') s.actors[l.seller].gold += price;
  if (l.seller === 'you') { log(x, `出品した${cardLabel(l.card)}が${price}両で売れた。`, 'good'); s.stats.traded++; }
  if (buyer.id === 'you') s.stats.traded++;
  if (l.fake) buyer.fakes[l.card]!++;
  else gain(x, buyer, l.card, '購入');
  if (l.fake && l.seller !== 'house') (s.fakeFrom ??= []).push({ victim: buyer.id, by: l.seller, card: l.card });
  if (buyer.id === 'you' && l.fake) x.ev.push({ t: 'obtain', card: l.card, how: '購入' });
}

const roll = (s: GameState, id: NpcId): LocId => weighted(s, LOC_IDS, (l) => NPCS[id].haunts[l] ?? 0.25)!;
export function relocate(s: GameState, a: Actor) { if (isNpc(a.id)) a.loc = roll(s, a.id); }

export function updatePrices(s: GameState, first = false) {
  s.prices = CARDS.map((_, i) => {
    const goal = targetPrice(s, i) * (0.94 + rnd(s) * 0.12);
    return round10(first ? goal : s.prices[i]! + (goal - s.prices[i]!) * 0.65);
  });
  s.priceHistory.push([...s.prices]);
}

export function restock(s: GameState) {
  const picks: typeof SPELL_IDS = [];
  // 防御は毎日1種は必ず並ぶ。詰みを避けるため
  picks.push(pick(s, ['WARD', 'COUNTER'] as const));
  while (picks.length < 5) picks.push(weighted(s, SPELL_IDS.filter((k) => !picks.includes(k)), (k) => SPELLS[k].weight)!);
  s.shop = picks.map((spell) => ({ spell, price: round10(SPELLS[spell].price * (0.85 + rnd(s) * 0.35)), stock: int(s, 1, 2) }));
  s.shop.sort((a, b) => SPELL_IDS.indexOf(a.spell) - SPELL_IDS.indexOf(b.spell));
}

function openAuction(x: Ctx) {
  const { s } = x;
  s.auction = null;
  const ssOut = remaining(s, 9) === 0;
  if (s.day >= BAL.ssAuctionDay && !ssOut) { start(x, 9); return; }
  if (s.day % BAL.auctionEvery !== 2) return;
  const c = drawRank(s, { B: 1, A: 4 });
  if (c !== null) start(x, c);
}
function start(x: Ctx, card: number) {
  const { s } = x;
  s.auction = { card, seller: 'house', bid: round10(s.prices[card]! * 0.5), leader: null, limits: {} };
  for (const a of rivals(s)) {
    if (!isNpc(a.id) || a.sleep > 0) continue;
    const v = worth(s, a, card, false) * (0.65 + rnd(s) * 0.5);
    s.auction.limits[a.id] = Math.floor(Math.min(a.gold, v));
  }
  log(x, `今日の闇市に${cardLabel(card)}の競売が立つ。`, 'gold');
}
export const nextBid = (bid: number) => round10(bid * 1.15 + 20);
export function settleAuction(x: Ctx, winner: ActorId | null) {
  const { s } = x;
  const a = s.auction;
  if (!a) return;
  s.auction = null;
  if (!winner) return;
  const w = s.actors[winner];
  w.gold -= a.bid;
  log(x, `競売成立。${nameOf(winner)}が${cardLabel(a.card)}を${a.bid}両で落札。`, winner === 'you' ? 'good' : 'gold');
  s.sightings.push({ actor: winner, card: a.card, day: s.day });
  gain(x, w, a.card, '落札');
}
/** プレイヤーが競らなかった分を、AI同士の上限額で決着させる */
export function hammerAlone(x: Ctx) {
  const { s } = x;
  const a = s.auction;
  if (!a) return;
  const ranked = NPC_IDS.filter((id) => s.actors[id].alive && Math.min(a.limits[id] ?? 0, s.actors[id].gold) >= a.bid)
    .sort((p, q) => a.limits[q]! - a.limits[p]!);
  if (!ranked.length) {
    // 誰も買わなければ札は版に戻る
    settleAuction(x, a.leader);
    return;
  }
  const top = s.actors[ranked[0]!];
  a.bid = Math.min(top.gold, Math.max(a.bid, round10((ranked[1] ? a.limits[ranked[1]]! : a.bid) * 1.02)));
  settleAuction(x, top.id);
}

function makeRumors(x: Ctx) {
  const { s } = x;
  const out: string[] = [];
  const others = rivals(s);
  if (!others.length) { s.rumors = ['島に、あなたの足音だけが響く。']; return; }
  const truths: (() => string | null)[] = [
    () => { // 誰かの所持札
      const a = pick(s, others);
      const held = CARDS.map((_, i) => i).filter((i) => a.cards[i]! > 0 && CARDS[i]!.rank !== 'C');
      const c = chance(s, 0.8) && held.length ? pick(s, held) : int(s, 4, 9);
      return `${nameOf(a.id)}が${cardLabel(c)}を隠しているらしい。`;
    },
    () => {
      const a = [...others].sort((p, q) => q.gold - p.gold)[0]!;
      return `いま島で一番の金持ちは${nameOf(a.id)}だという。`;
    },
    () => {
      const a = [...others].sort((p, q) => p.att.you - q.att.you)[0]!;
      return a.att.you < -20 ? `${nameOf(a.id)}が、あなたの名を帳面に書いていた。` : null;
    },
    () => {
      const a = [...others].sort((p, q) => distinct(q) - distinct(p))[0]!;
      const n = distinct(a);
      return n >= 4 ? `${nameOf(a.id)}のバインダーは、もう${n}種埋まっているそうだ。` : null;
    },
    () => {
      const b = living(s).find((a) => a.id !== 'you' && a.bomb);
      return b ? `${nameOf(b.id)}から火薬の匂いがする。` : null;
    },
  ];
  for (const f of shuffle(s, truths)) {
    const t = f();
    if (t) out.push(t);
    if (out.length >= 2) break;
  }
  s.rumors = out;
}

export function morning(x: Ctx, first = false) {
  const { s } = x;
  const prev = s.event;
  s.event = first ? 'calm' : weighted(s, Object.keys(EVENTS) as IslandEventId[], (e) => (e === prev && e !== 'calm' ? 0 : EVENTS[e].weight))!;
  updatePrices(s, first);
  restock(s);
  for (const a of rivals(s)) relocate(s, a);
  openAuction(x);
  makeRumors(x);
  // 元締めの在庫は少しずつ値が下がる。売れ残りで市が詰まらないように
  for (const l of s.listings) if (l.seller === 'house') l.price = round10(Math.max(s.prices[l.card]! * 0.9, l.price * 0.92));
  if (s.day === BAL.sinkFrom) log(x, '島が傾いた。市の品が、日ごとに値崩れを始める。', 'alarm');
  if (s.event !== 'calm') log(x, `${EVENTS[s.event].name}。${EVENTS[s.event].text}`, 'plain');
}

/** 確かな噂。まだ持っていない札のうち、いちばん手に入りにくい物の持ち主を教える */
export function trueRumor(x: Ctx): string {
  const { s } = x;
  const me = s.actors.you;
  const seek = missing(me).sort((a, b) => remaining(s, a) - remaining(s, b) || b - a);
  for (const c of seek) {
    const known = (id: ActorId) => s.sightings.some((k) => k.actor === id && k.card === c && k.day >= s.day - 1);
    const holder = rivals(s).filter((a) => a.cards[c]! > 0 && !known(a.id));
    if (!holder.length) continue;
    const a = pick(s, holder);
    s.sightings.push({ actor: a.id, card: c, day: s.day });
    return `${cardLabel(c)}なら${nameOf(a.id)}が持っている。今日は${LOCS[a.loc].name}にいるよ。`;
  }
  return 'あんたの欲しがる札は、まだ誰の手にもないね。蔵か市を当たりな。';
}
