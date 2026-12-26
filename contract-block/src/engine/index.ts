/** エンジンの入口。UI もボットもここだけを使う */
import { ACTOR_IDS, AI_IDS, BAL, PLOTS, RESIDENTS, VIP, address } from './data';
import { UserError, actor, news, plotsOf, type Ctx } from './core';
import { go, live, order } from './ai';
import { opportunities } from './audit';
import { invalid } from './vm';
import { checkMonopoly, closeBooks, hammer, nextBid, proceed, put, raise, settle } from './town';
import { chance, shuffle } from './rng';
import type { Actor, ActorId, Command, GameState, Plot, Result } from './types';

export const STATE_VERSION = 2;

export function createGame(seed: number): GameState {
  const mk = (id: ActorId): Actor => ({ id, cash: id === 'you' ? BAL.startCash : RESIDENTS[id].cash, repaid: 0, dues: 0, broken: 0, honored: 0, notoriety: 0, lossToday: 0 });
  const s: GameState = {
    version: STATE_VERSION, seed: seed | 0, rng: seed | 0, turn: 1, phase: 'day', ap: BAL.ap,
    actors: Object.fromEntries(ACTOR_IDS.map((id) => [id, mk(id)])) as GameState['actors'],
    plots: PLOTS.map((id): Plot => ({ id, owner: null, contract: null, pool: 0, share: null, in: 0, out: 0, lastIn: 0, lastOut: 0, history: [], visits: 0, slow: 0, hurt: null, deployedOn: 0 })),
    loans: [], positions: [], lots: [], auction: null, nextId: 1, used: [], tip: null, news: [], ending: null,
    stats: { earned: 0, broke: 0, combos: 0, won: 0, best: 0 },
  };
  const vip = shuffle(s, VIP), outer = shuffle(s, PLOTS.filter((p) => !VIP.includes(p)));
  s.plots[outer.pop()!]!.owner = 'you';
  for (const id of AI_IDS) {
    const p = s.plots[(RESIDENTS[id].vip ? vip : outer).pop()!]!;
    p.owner = id; p.contract = structuredClone(RESIDENTS[id].open);
  }
  // 初日から、他人の保険に寄りかかっている賭場が1軒ある
  const by = (id: ActorId) => s.plots.find((p) => p.owner === id)!;
  by('r6').contract!.call = { plot: by('r7').id, holder: 'owner' };
  const x = ctx(s);
  news(x, `15日間の営業許可が下りた。あなたの土地は${address(plotsOf(s, 'you')[0]!.id)}。`, 'good', plotsOf(s, 'you')[0]!.id);
  return s;
}
const ctx = (s: GameState): Ctx => ({ s, ev: [], odds: (p) => chance(s, p), dry: false });

/** 元の state は変更しない。操作が無効なら error を付けて元の state をそのまま返す */
export function apply(state: GameState, cmd: Command): Result {
  if (state.phase === 'over') return { state, events: [], error: '勝負は終わっている。' };
  const x = ctx(structuredClone(state));
  try {
    dispatch(x, cmd);
  } catch (e) {
    if (e instanceof UserError) return { state, events: [], error: e.message };
    throw e;
  }
  return { state: x.s, events: x.ev };
}

function dispatch(x: Ctx, cmd: Command) {
  const s = x.s, me = actor(s, 'you');
  const inAuction = cmd.c === 'bid' || cmd.c === 'pass';
  if (inAuction !== (s.phase === 'auction')) throw new UserError(inAuction ? 'いまは競売が開かれていない。' : '先に競売を終わらせる。');
  switch (cmd.c) {
    case 'use': {
      if (s.ap < 1) throw new UserError('今日の行動は使い切った。日を進めよう。');
      const before = me.cash, debt = cmd.steps.some((st) => s.plots[st.plot]?.contract?.debt);
      go(x, 'you', cmd.steps);
      s.ap--;
      const net = me.cash - before;
      if (cmd.steps.length >= 2) s.stats.combos++;
      if (!debt) { s.stats.earned += net; s.stats.best = Math.max(s.stats.best, net); }
      checkMonopoly(x);
      return;
    }
    case 'deploy': {
      const p = s.plots[cmd.plot];
      if (!p || p.owner !== 'you') throw new UserError('自分の区画にしか建てられない。');
      if (p.contract && p.deployedOn === s.turn) throw new UserError('書き換えは1日1回まで。');
      const no = invalid(cmd.contract) ?? (cmd.contract.call?.plot === p.id ? '自分の区画は組み込めない。' : null);
      if (no) throw new UserError(no);
      const fee = p.contract ? BAL.redeployFee : 0;
      if (me.cash < fee) throw new UserError(`書き換えには ${fee} CR かかる。`);
      if (p.pool > 0 && cmd.contract.entry.to !== 'pool') throw new UserError('共同資金を預かっている間は、カルテルのまま条件だけを変えられる。');
      me.cash -= fee;
      p.contract = { ...structuredClone(cmd.contract), sign: cmd.contract.sign.trim(), version: (p.contract?.version ?? 0) + 1 };
      p.deployedOn = s.turn; p.slow = 0; p.hurt = null;
      if (p.share && (p.contract.entry.to === 'pool')) p.share.rate = p.contract.payout.memberShare;
      news(x, `あなたが${address(p.id)}に「${p.contract.sign}」v${p.contract.version} をデプロイ。`, 'good', p.id);
      return;
    }
    case 'repay': {
      const l = s.loans.find((m) => m.id === cmd.loan && m.borrower === 'you');
      if (!l) throw new UserError('その借金はもうない。');
      if (me.cash < l.due) throw new UserError(`完済には ${l.due} CR いる。`);
      me.cash -= l.due; actor(s, l.lender).cash += l.due;
      if (!l.garnish) { me.dues++; me.repaid++; me.honored++; }
      s.loans = s.loans.filter((m) => m !== l);
      news(x, `借金 ${l.due} CR を完済。信用が上がった。`, 'good', l.plot);
      return;
    }
    case 'tip': {
      if (s.tip) throw new UserError('今日の情報はもう買った。');
      if (me.cash < BAL.tipFee) throw new UserError(`情報料は ${BAL.tipFee} CR。`);
      me.cash -= BAL.tipFee;
      const best = opportunities(s, 'you', { pairs: true, depth: BAL.chain }).find((o) => o.ev > 0 && o.worst >= -0.35 * Math.max(200, me.cash));
      s.tip = best ? best.steps.map((st) => st.plot) : [];
      news(x, best ? `情報屋「${best.steps.map((st) => address(st.plot)).join(best.steps.length > 2 ? ' → ' : ' と ')}。条件をよく読め」` : '情報屋「今日はどこも堅い。無理はするな」', 'good', s.tip[0] ?? null);
      return;
    }
    case 'bid': {
      const a = s.auction!;
      if (a.leader?.id === 'you') throw new UserError('すでに最高額を出している。');
      if (!Number.isInteger(cmd.amount) || cmd.amount < nextBid(a)) throw new UserError(`${nextBid(a)} CR 以上で入札する。`);
      if (cmd.amount > me.cash) throw new UserError('所持金を超えて入札はできない。');
      put(x, { id: 'you', fund: null }, cmd.amount);
      if (!raise(x)) { hammer(x); proceed(x); }
      return;
    }
    case 'pass':
      while (raise(x)) { /* 残った者だけで決着がつくまで競る */ }
      hammer(x); proceed(x);
      return;
    case 'endTurn': {
      const mine = plotsOf(s, 'you').map((p) => p.id);
      for (const id of order(x)) live(x, id);
      const visits = mine.reduce((n, p) => n + s.plots[p]!.visits, 0), net = mine.reduce((n, p) => n + s.plots[p]!.in - s.plots[p]!.out, 0);
      if (visits) news(x, `あなたの店に ${visits} 人が来て、収支は ${net >= 0 ? '+' : ''}${net} CR。`, net >= 0 ? 'good' : 'bad', mine[0]);
      settle(x);
      if (checkMonopoly(x)) return;
      if (s.turn >= BAL.lastTurn) { closeBooks(x); return; }
      s.turn++; s.ap = BAL.ap;
      x.ev.push({ t: 'dawn', turn: s.turn });
      proceed(x);
    }
  }
}

export * from './types';
export * from './data';
export { credit, held, kindOf, owed, payoutOf, plotValue, plotsOf, pledged, ranking, rentOf, rentTotal, worth, rentStep } from './core';
export { audit, danger, exposure, findings, opportunities, type Audit, type Chance, type Finding, type Outcome } from './audit';
export { nextBid } from './town';
export { invalid, refusal, callable, gasOf } from './vm';
export { parseContract, normalize, EXAMPLES, starter, type Reading } from './parser';
