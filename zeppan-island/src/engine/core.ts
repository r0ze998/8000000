/** 状態の読み書きの共通部品。ここより上のルールは札を直接いじらず transfer 系を通す */
import { ALARM_AT, CARDS, LAST_DAY, MAX_HP, RANK_BASE, RIGHT_PAGE_SLOTS, SET_SIZE, SPELL_IDS, cardLabel, nameOf, ACTOR_IDS } from './data';
import type { Actor, ActorId, Ending, GameEvent, GameState, NpcId, Pact, SpellId, Tone } from './types';

export interface Ctx { s: GameState; ev: GameEvent[] }

export const you = (s: GameState) => s.actors.you;
export const living = (s: GameState) => ACTOR_IDS.map((i) => s.actors[i]).filter((a) => a.alive);
export const rivals = (s: GameState) => living(s).filter((a) => a.id !== 'you');
export const distinct = (a: Actor) => a.cards.filter((n) => n > 0).length;
export const missing = (a: Actor) => CARDS.map((_, i) => i).filter((i) => !a.cards[i]);
export const surplusOf = (a: Actor) => CARDS.map((_, i) => i).filter((i) => a.cards[i]! >= 2);
export const emptySpells = () => Object.fromEntries(SPELL_IDS.map((k) => [k, 0])) as Record<SpellId, number>;
export const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

/** 残部。保存せず毎回数えるので、発行上限と食い違うことがない */
export function remaining(s: GameState, i: number): number {
  let out = CARDS[i]!.limit;
  for (const id of ACTOR_IDS) out -= s.actors[id].cards[i]!;
  for (const l of s.listings) if (l.card === i && !l.fake) out--;
  if (s.auction?.card === i) out--;
  return out;
}
export const inMarket = (s: GameState, i: number) => s.listings.filter((l) => l.card === i).length;

export function rightPageUsed(a: Actor): number {
  const extra = a.cards.reduce((n, c, i) => n + Math.max(0, c + a.fakes[i]! - 1), 0);
  return extra + SPELL_IDS.reduce((n, k) => n + a.spells[k], 0);
}
export const rightPageFree = (a: Actor) => RIGHT_PAGE_SLOTS - rightPageUsed(a);

export function log(x: Ctx, text: string, tone: Tone = 'plain', secret = false) {
  x.s.log.push({ day: x.s.day, text, tone, secret });
  if (!secret) x.ev.push({ t: 'log', text, tone });
}

export const pactOf = (s: GameState, a: ActorId, b: ActorId): Pact | undefined =>
  s.pacts.find((p) => p.until >= s.day && ((p.a === a && p.b === b) || (p.a === b && p.b === a)));
export const alliesOf = (s: GameState, id: ActorId) =>
  living(s).filter((a) => a.id !== id && pactOf(s, id, a.id)).map((a) => a.id);
export const breakPact = (s: GameState, a: ActorId, b: ActorId) => {
  s.pacts = s.pacts.filter((p) => !((p.a === a && p.b === b) || (p.a === b && p.b === a)));
};
export function feel(s: GameState, who: ActorId, about: ActorId, d: number) {
  if (who === 'you' || who === about) return;
  s.actors[who].att[about] = clamp(s.actors[who].att[about] + d, -100, 100);
}

/** 札を受け取る。右頁が満杯なら市の元締めが引き取る */
export function gain(x: Ctx, a: Actor, card: number, how: string) {
  if (a.id === 'you' && a.cards[card]! + a.fakes[card]! >= 1 && rightPageFree(a) <= 0) {
    x.s.listings.push({ id: x.s.nextId++, seller: 'house', card, price: x.s.prices[card]!, fake: false });
    const pay = Math.round(x.s.prices[card]! * 0.6);
    a.gold += pay;
    log(x, `フリーページが足りず、${cardLabel(card)}は元締めに${pay}両で引き取られた。`, 'bad');
    return;
  }
  a.cards[card]!++;
  if (a.id === 'you') x.ev.push({ t: 'obtain', card, how });
  watchSets(x);
}
export function lose(x: Ctx, a: Actor, card: number, how: string) {
  if (a.cards[card]! <= 0) throw new Error(`${a.id} has no card ${card}`);
  a.cards[card]!--;
  if (a.id === 'you') x.ev.push({ t: 'lose', card, how });
  watchSets(x);
}
export function move(x: Ctx, from: Actor, to: Actor, card: number, how: string) {
  lose(x, from, card, how);
  gain(x, to, card, how);
}

/** 8種の警鐘と、10種が揃った／崩れたことの検知 */
export function watchSets(x: Ctx) {
  const { s } = x;
  if (s.phase === 'over') return;
  if (s.binding && distinct(s.actors[s.binding.actor]) < SET_SIZE) {
    const who = s.binding.actor;
    s.binding = null;
    x.ev.push({ t: 'bindingBroken', actor: who });
    log(x, `${nameOf(who)}の製本が破れた。`, who === 'you' ? 'bad' : 'good');
  }
  for (const a of living(s)) {
    const n = distinct(a);
    if (n >= ALARM_AT && !s.alarmed.includes(a.id)) {
      s.alarmed.push(a.id);
      for (const o of rivals(s)) feel(s, o.id, a.id, -45);
      x.ev.push({ t: 'alarm', actor: a.id });
      log(x, `鐘が鳴る。${nameOf(a.id)}が${n}種に達した。島の全員が、その名を覚えた。`, 'alarm');
    }
    if (n >= SET_SIZE && !s.binding) {
      s.binding = { actor: a.id, night: s.phase === 'day' ? s.day : s.day + 1 };
      x.ev.push({ t: 'binding', actor: a.id });
      log(x, `${nameOf(a.id)}が10種を揃えた。${s.binding.night === s.day ? '今夜' : '次の夜'}を越えれば製本が終わる。`, 'alarm');
    }
  }
}

/** 競りの台にある札は、まだ誰の物でもないので絶版とは数えない */
export const unclaimed = (s: GameState, i: number) => remaining(s, i) + (s.auction?.card === i ? 1 : 0);

export function noteDepletion(x: Ctx) {
  CARDS.forEach((_, i) => {
    const now = unclaimed(x.s, i);
    const was = x.s.lastRemaining[i]!;
    if (now === 0 && was > 0) {
      x.ev.push({ t: 'depleted', card: i });
      log(x, `絶版。${cardLabel(i)}の残部が0になった。`, 'alarm');
    } else if (now > 0 && was === 0) {
      x.ev.push({ t: 'reissued', card: i });
      log(x, `再版。${cardLabel(i)}が${now}枚、版に還った。`, 'gold');
    }
    x.s.lastRemaining[i] = now;
  });
}

export function hurt(x: Ctx, a: Actor, amount: number, why: string) {
  if (!a.alive) return;
  a.hp = Math.max(0, a.hp - amount);
  if (a.id === 'you') x.ev.push({ t: 'damage', amount, why });
  if (a.hp <= 0) die(x, a, why);
}
export const heal = (a: Actor, n: number) => { a.hp = Math.min(MAX_HP, a.hp + n); };

export function die(x: Ctx, a: Actor, why: string) {
  a.alive = false;
  const held = a.cards.reduce((n, c) => n + c, 0);
  a.cards = a.cards.map(() => 0);
  a.fakes = a.fakes.map(() => 0);
  a.spells = emptySpells();
  a.bomb = null;
  x.s.listings = x.s.listings.filter((l) => l.seller !== a.id);
  x.s.pacts = x.s.pacts.filter((p) => p.a !== a.id && p.b !== a.id);
  if (x.s.auction?.leader === a.id) x.s.auction.leader = null;
  if (x.s.contact?.ai === a.id) x.s.contact = null;
  for (const o of living(x.s)) if (o.bomb?.by === a.id) { o.bomb = null; log(x, `${nameOf(o.id)}の導火が消えた。`, o.id === 'you' ? 'good' : 'plain'); }
  x.ev.push({ t: 'death', actor: a.id });
  log(x, `${nameOf(a.id)}が脱落した（${why}）。${held ? `${held}枚の札が版に還る。` : ''}`, 'alarm');
  watchSets(x);
  if (a.id === 'you') finish(x, { kind: 'dead', day: x.s.day, cause: why });
}

export function finish(x: Ctx, ending: Ending) {
  if (x.s.ending) return;
  x.s.phase = 'over';
  x.s.ending = ending;
  x.s.queue = [];
  x.s.contact = null;
  x.s.battle = null;
  x.s.hilo = null;
  x.ev.push({ t: 'end', ending });
}

/** 相場の目標値。希少性 × 需要 ÷ 在庫 */
export function targetPrice(s: GameState, i: number): number {
  const c = CARDS[i]!;
  const rem = remaining(s, i);
  const scarcity = 1 + 0.55 * (1 - rem / c.limit) ** 1.6 + (rem === 0 ? 0.25 : 0);
  const alive = living(s);
  const lacking = alive.filter((a) => !a.cards[i]).length / Math.max(1, alive.length);
  const chasing = alive.filter((a) => !a.cards[i] && distinct(a) >= 6).length;
  const supply = 1 + 0.22 * inMarket(s, i);
  return (RANK_BASE[c.rank] * scarcity * (0.75 + 0.4 * lacking + 0.06 * chasing)) / supply;
}
export const round10 = (n: number) => Math.max(10, Math.round(n / 10) * 10);

/** 勝ち目が薄れ、札を金に替え始めた者。終盤に札が市へ戻り、上位へ集まる流れを作る */
export function fading(s: GameState, a: Actor): boolean {
  if (a.id === 'you' || a.id === 'reseller') return false;
  if (s.day < 5) return false;
  const top = Math.max(...living(s).filter((o) => o.id !== a.id).map(distinct));
  return distinct(a) < 7 && distinct(a) <= top - (s.day >= 8 ? 1 : 2);
}

/** その札が a にとっていくらの価値か */
export function worth(s: GameState, a: Actor, i: number, losing: boolean): number {
  const p = s.prices[i]!;
  const n = distinct(a);
  const isReseller = a.id === 'reseller';
  if (losing) {
    if (isReseller) return p * 1.9;
    if (a.cards[i]! >= 2) return p * 0.85;
    if (fading(s, a)) return p * 1.15;
    return p * (1.35 + 0.13 * n) * (remaining(s, i) === 0 ? 1.25 : 1);
  }
  if (a.cards[i]! > 0) return p * (isReseller && CARDS[i]!.rank !== 'C' ? 1 : 0.6);
  return p * (1.05 + 0.07 * n) * (remaining(s, i) === 0 ? 1.12 : 1);
}

export const daysLeft = (s: GameState) => LAST_DAY - s.day;
export const isNpc = (id: ActorId): id is NpcId => id !== 'you';
