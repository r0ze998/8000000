/** 自動プレイヤー。シミュレーションとテスト専用。公開情報と正規の Command だけを使う */
import { BAL, casino, insurance, loan, fund, crash, make } from './data';
import { kindOf, plotValue, plotsOf, rentTotal } from './core';
import { opportunities } from './audit';
import { refusal } from './vm';
import { chance, int, pick, rnd } from './rng';
import { apply, createGame } from './index';
import { nextBid } from './town';
import type { Command, Contract, GameEvent, GameState } from './types';

/** sharp＝4軒までつないで穴を突く。pairs＝2軒までしかつながない。honest＝店だけで稼ぐ。gambler＝コンボを使わず賭ける。random＝でたらめ。idle＝何もしない */
export type Policy = 'sharp' | 'pairs' | 'honest' | 'gambler' | 'random' | 'idle';
type Mem = { rng: number };

const SHOP: Contract = casino('絶対当たる！夢の2倍', 0.34, 2, 20, 250);
function build(s: GameState): Command | null {
  const p = plotsOf(s, 'you').find((q) => !q.contract);
  return p ? { c: 'deploy', plot: p.id, contract: SHOP } : null;
}
function bid(s: GameState, limit: number): Command {
  const a = s.auction!, ask = nextBid(a);
  const max = Math.min(s.actors.you.cash - rentTotal(s, 'you') * 1.5, plotValue(s, a.lot.plot) * limit);
  return ask <= max ? { c: 'bid', amount: ask } : { c: 'pass' };
}
function randomContract(m: Mem): Contract {
  const lo = int(m, 0, 60), hi = lo + int(m, 0, 400);
  return pick(m, [
    casino('でたらめ賭場', rnd(m), Math.round(rnd(m) * 60) / 10, lo, hi), insurance('でたらめ保険', lo, rnd(m) * 1.6, chance(m, 0.3) ? null : hi, chance(m, 0.5)),
    loan('でたらめ金融', int(m, 50, 600), rnd(m), int(m, 1, 5), chance(m, 0.3) ? null : { take: chance(m, 0.5) ? 'plot' : 'sales', firstLien: chance(m, 0.5) }),
    fund('でたらめ組合', lo, hi, rnd(m) * 0.3, rnd(m)), crash('でたらめ予報', lo, hi, rnd(m) * 5, int(m, 1, 4)),
    make('ただで配る', { payout: { mult: 1, basis: 'stake', cap: null, ownerCut: 0, memberShare: 0 }, entry: { min: lo, max: hi, to: 'owner' } }),
  ]);
}

export function decide(s: GameState, policy: Policy, m: Mem): Command {
  const me = s.actors.you;
  if (s.phase === 'auction') {
    if (policy === 'idle') return { c: 'pass' };
    if (policy === 'random') { const n = nextBid(s.auction!); return chance(m, 0.4) && me.cash >= n ? { c: 'bid', amount: n } : { c: 'pass' }; }
    return bid(s, policy === 'sharp' || policy === 'pairs' ? 0.95 : 0.85);
  }
  if (policy === 'idle') return { c: 'endTurn' };
  if (policy === 'random') {
    const mine = plotsOf(s, 'you').find((p) => p.deployedOn !== s.turn);
    if (mine && chance(m, 0.3) && mine.pool === 0 && me.cash >= BAL.redeployFee) return { c: 'deploy', plot: mine.id, contract: randomContract(m) };
    const open = s.plots.filter((p) => p.contract && refusal(s, 'you', { plot: p.id, stake: p.contract.entry.min }) === null);
    if (s.ap < 1 || !open.length || chance(m, 0.2)) return { c: 'endTurn' };
    const p = pick(m, open), e = p.contract!.entry;
    return { c: 'use', steps: [{ plot: p.id, stake: int(m, e.min, Math.min(e.max, me.cash)) }] };
  }
  const b = build(s);
  if (b) return b;
  const late = s.loans.find((l) => l.borrower === 'you' && me.cash > l.due + 200);
  if (late) return { c: 'repay', loan: late.id };
  if (s.ap > 0 && policy !== 'honest') {
    const best = opportunities(s, 'you', { pairs: policy === 'sharp' || policy === 'pairs', depth: policy === 'sharp' ? BAL.chain : 2 })
      .filter((o) => policy !== 'gambler' || o.steps.every((st) => kindOf(s.plots[st.plot]!.contract!) === 'casino'))
      .map((o) => ({ o, v: policy !== 'gambler' ? o.ev - 0.2 * Math.max(0, -o.worst) : o.ev + 25 }))
      .sort((p, q) => q.v - p.v)[0];
    if (best && best.v > (policy !== 'gambler' ? 8 : 0)) return { c: 'use', steps: best.o.steps };
  }
  return { c: 'endTurn' };
}

export function playRun(seed: number, policy: Policy = 'sharp', watch?: (s: GameState, ev: GameEvent[], cmd: Command) => void) {
  let s = createGame(seed);
  const m: Mem = { rng: seed ^ 0x5bd1e995 }, commands: Command[] = [];
  for (let i = 0; i < 3000 && s.phase !== 'over'; i++) {
    let cmd = decide(s, policy, m), r = apply(s, cmd);
    if (r.error) { cmd = s.phase === 'auction' ? { c: 'pass' } : { c: 'endTurn' }; r = apply(s, cmd); if (r.error) throw new Error(r.error); }
    commands.push(cmd); s = r.state;
    watch?.(s, r.events, cmd);
  }
  if (s.phase !== 'over') throw new Error(`seed ${seed} が終わらない`);
  return { state: s, commands };
}
