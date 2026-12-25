/** 状態の読み書きの共通部品。金の移動は必ず receive / payOut を通す */
import { ACTOR_IDS, BAL, isVip, nameOf } from './data';
import type { Actor, ActorId, Contract, GameEvent, GameState, Hurt, Kind, Lot, Plot, Position, Tone, Claim } from './types';

export class UserError extends Error {}
/** odds は確率判定の答え。本番は乱数、監査では全分岐を順に返す（audit.ts） */
export interface Ctx { s: GameState; ev: GameEvent[]; odds: (p: number) => boolean; dry: boolean; /** 実行中の店。同じ店への再入を防ぐ */ stack?: number[] }

export const actor = (s: GameState, id: ActorId): Actor => s.actors[id];
export const plotsOf = (s: GameState, id: ActorId) => s.plots.filter((p) => p.owner === id);
export const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
export const credit = (a: Actor) => (a.dues === 0 ? 1 : a.repaid / a.dues);
export const payoutOf = (c: Contract, stake: number, loss: number) =>
  Math.floor(Math.min(c.payout.cap ?? Infinity, c.payout.mult * (c.payout.basis === 'loss' ? loss : stake)) * (1 - c.payout.ownerCut) + 1e-9);

/** 7ブロックの組み合わせから、施設の種類を導く */
export function kindOf(c: Contract): Kind {
  if (c.debt) return 'loan';
  if (c.entry.to === 'pool') return 'fund';
  if (c.crossPlot?.on === 'breach') return 'pact';
  if (c.crossPlot) return 'insurance';
  return c.condition.t === 'chance' ? 'casino' : 'relief';
}

export const rentStep = (turn: number) => BAL.rentSteps[Math.min(BAL.rentSteps.length - 1, Math.floor((turn - 1) / 3))]!;
export const rentOf = (plot: number, turn: number) => Math.round((isVip(plot) ? BAL.rentVip : BAL.rentOuter) * rentStep(turn));
export const rentTotal = (s: GameState, id: ActorId, turn = s.turn) => plotsOf(s, id).reduce((n, p) => n + rentOf(p.id, turn), 0);
/** 区画評価額。土地の基準額に、直近3日の収支を上乗せする */
export function plotValue(s: GameState, plot: number): number {
  const base = isVip(plot) ? BAL.valueVip : BAL.valueOuter;
  const h = s.plots[plot]!.history.slice(-3);
  const avg = h.length ? h.reduce((a, b) => a + b, 0) / h.length : 0;
  return Math.round(base + clamp(avg * 2, -base * 0.4, base));
}
/** 保証金や共同資金のうち、本人に戻る分 */
export function held(s: GameState, id: ActorId): number {
  let n = 0;
  for (const p of s.positions) if (p.holder === id && p.contract.entry.to === 'escrow') n += p.stake;
  for (const p of s.plots) {
    const mine = p.pool > 0 ? p.share?.members[id] ?? 0 : 0;
    if (mine) n += Math.floor((p.pool * mine) / total(p.share!.members));
  }
  return n;
}
export const owed = (s: GameState, id: ActorId) => s.loans.reduce((n, l) => n + (l.borrower === id ? l.due : 0), 0);
export const total = (m: Partial<Record<ActorId, number>>) => Object.values(m).reduce((a, b) => a + (b ?? 0), 0);
/** 総資産。勝敗を決める数字 */
export const worth = (s: GameState, id: ActorId) =>
  actor(s, id).cash + plotsOf(s, id).reduce((n, p) => n + plotValue(s, p.id), 0) + held(s, id) - owed(s, id);
export const ranking = (s: GameState) => ACTOR_IDS.map((id) => ({ id, worth: worth(s, id) })).sort((a, b) => b.worth - a.worth);
export const pledged = (s: GameState, plot: number) => s.loans.some((l) => l.pledge === plot);

/** 監査用の軽い写し。契約は書き換えないので参照のまま渡す */
export function fork(s: GameState): GameState {
  const actors = {} as GameState['actors'];
  for (const id of ACTOR_IDS) actors[id] = { ...s.actors[id] };
  return {
    ...s, actors, news: [], stats: { ...s.stats }, used: [...s.used], lots: [...s.lots],
    plots: s.plots.map((p) => ({ ...p, share: p.share && { rate: p.share.rate, members: { ...p.share.members } } })),
    loans: s.loans.map((l) => ({ ...l })), positions: [...s.positions],
  };
}

export function news(x: Ctx, text: string, tone: Tone = 'plain', plot: number | null = null) {
  if (x.dry) return;
  const n = { id: x.s.nextId++, turn: x.s.turn, text, tone, plot };
  x.s.news.push(n);
  x.ev.push({ t: 'news', news: n });
}

/** 店に金が入る。組合員への分配と、借金の天引きもここで自動執行される */
export function receive(x: Ctx, plot: Plot, from: Actor, amount: number) {
  if (amount <= 0) return;
  const owner = actor(x.s, plot.owner!);
  from.cash -= amount;
  if (from !== owner) { plot.in += amount; x.ev.push({ t: 'flow', from: from.id, to: owner.id, plot: plot.id, amount, dir: 'in' }); }
  let rest = amount - (from === owner ? 0 : shareOut(x, plot, amount));
  if (from !== owner) for (const l of x.s.loans) {
    if (!l.garnish || l.borrower !== owner.id || rest <= 0) continue;
    const take = Math.min(l.due, Math.ceil(rest * BAL.garnish));
    l.due -= take; rest -= take;
    actor(x.s, l.lender).cash += take;
    if (l.due === 0) news(x, `${nameOf(owner.id)}の売上天引きが終わり、${nameOf(l.lender)}への借金が消えた。`, 'plain', plot.id);
  }
  x.s.loans = x.s.loans.filter((l) => l.due > 0);
  owner.cash += rest;
}
/** 組合員に配った合計を返す。端数は配らない */
export function shareOut(x: Ctx, plot: Plot, amount: number): number {
  const sh = plot.share;
  if (!sh || sh.rate <= 0) return 0;
  const all = total(sh.members), pot = Math.floor(amount * sh.rate);
  let out = 0;
  if (all > 0) for (const [id, n] of Object.entries(sh.members) as [ActorId, number][]) {
    const v = Math.floor((pot * n) / all);
    actor(x.s, id).cash += v; out += v;
  }
  return out;
}

/** 店が金を払う。払い切れなければ、その場で店ごと差し押さえになる */
export function payOut(x: Ctx, plot: Plot, to: Actor, amount: number, how: Hurt['how']) {
  if (amount <= 0 || plot.owner === null) return;
  const owner = actor(x.s, plot.owner);
  if (owner === to) return;
  const paid = Math.min(owner.cash, amount);
  owner.cash -= paid; to.cash += paid; plot.out += paid;
  if (paid) x.ev.push({ t: 'flow', from: owner.id, to: to.id, plot: plot.id, amount: paid, dir: 'out' });
  if (!plot.hurt || plot.hurt.amount < amount) plot.hurt = { by: to.id, amount, how };
  breach(x, owner, to);
  if (paid === amount) { owner.honored++; return; }
  to.notoriety = clamp(to.notoriety + 12, 0, 100);
  if (to.id === 'you') x.s.stats.broke++;
  news(x, `【破綻】${nameOf(to.id)}への支払い ${amount} CR に ${amount - paid} CR 足りず、${nameOf(owner.id)}の「${plot.contract!.sign}」が契約不履行。即時差し押さえ。`, 'hot', plot.id);
  seize(x, plot, 'insolvent', [{ to: to.id, amount: amount - paid }]);
}

/** 不戦条約。相手の店から配当を取った側が、保証金ぶんを失う */
function breach(x: Ctx, victim: Actor, taker: Actor) {
  for (const p of [...x.s.positions]) {
    if (p.contract.crossPlot?.on !== 'breach' || !x.s.positions.includes(p)) continue;
    const home = x.s.plots[p.plot]!;
    if (p.holder === taker.id && home.owner === victim.id) {
      drop(x.s, p); victim.cash += p.stake;
      news(x, `${nameOf(taker.id)}が不戦条約を破り、保証金 ${p.stake} CR は${nameOf(victim.id)}のものに。`, 'bad', p.plot);
    } else if (p.holder === victim.id && home.owner === taker.id) {
      drop(x.s, p); victim.cash += p.stake;
      const fine = Math.min(taker.cash, p.stake);
      taker.cash -= fine; victim.cash += fine;
      news(x, `条約の言い出しっぺ${nameOf(taker.id)}が自分で破った。${nameOf(victim.id)}に違約金 ${fine} CR。`, 'bad', p.plot);
    }
  }
}
export const drop = (s: GameState, p: Position) => { s.positions = s.positions.filter((q) => q !== p); };

/** 差し押さえ。店の契約はすべて無効になり、翌朝の競売に回る */
export function seize(x: Ctx, plot: Plot, reason: Lot['reason'], claims: Claim[]) {
  const former = plot.owner!;
  actor(x.s, former).broken++;
  refundPool(x, plot);
  for (const p of x.s.positions) if (p.plot === plot.id && p.contract.entry.to === 'escrow') actor(x.s, p.holder).cash += p.stake;
  x.s.positions = x.s.positions.filter((p) => p.plot !== plot.id);
  Object.assign(plot, { owner: null, contract: null, share: null, hurt: null, slow: 0 });
  x.s.lots.push({ plot: plot.id, former, reason, claims, unsold: 0, seen: 0 });
  x.ev.push({ t: 'seized', plot: plot.id, former, reason });
  // 破綻を参照している契約が、ここで連鎖して発動する
  for (const p of [...x.s.positions]) {
    const cp = p.contract.crossPlot!;
    if (cp.on !== 'broke' || !x.s.positions.includes(p) || (cp.plot !== 'any' && cp.plot !== plot.id) || (cp.excludeOwn && former === p.holder)) continue;
    claim(x, p, 0);
  }
}
export function refundPool(x: Ctx, plot: Plot) {
  const sh = plot.share;
  if (plot.pool > 0 && sh) {
    const all = total(sh.members);
    for (const [id, n] of Object.entries(sh.members) as [ActorId, number][]) actor(x.s, id).cash += Math.floor((plot.pool * n) / all);
  }
  plot.pool = 0;
}

/** 待っていた契約が発動し、一度だけ支払われる */
export function claim(x: Ctx, p: Position, loss: number, selfDeal = false) {
  drop(x.s, p);
  const c = p.contract;
  if (c.condition.t === 'chance' && !x.odds(c.condition.p)) return;
  const amount = payoutOf(c, p.stake, loss);
  x.ev.push({ t: 'claim', plot: p.plot, who: p.holder, amount });
  payOut(x, x.s.plots[p.plot]!, actor(x.s, p.holder), amount, selfDeal ? 'selfDeal' : 'claim');
}
