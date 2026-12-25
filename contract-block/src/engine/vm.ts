/** 契約の実行器。6ブロックを上から順に執行するだけで、店の種類による特別扱いはしない */
import { BAL } from './data';
import { UserError, actor, claim, credit, payOut, payoutOf, pledged, plotValue, plotsOf, receive, rentTotal, type Ctx } from './core';
import type { ActorId, Contract, GameState, Plot, Step } from './types';

const yen = (n: number) => `${n} CR`;

/** 利用できない理由。null なら利用できる */
export function refusal(s: GameState, who: ActorId, step: Step, contract?: Contract): string | null {
  const plot = s.plots[step.plot];
  const c = contract ?? plot?.contract;
  if (!plot || !plot.owner || !c) return 'この区画には、いま動いている契約がない。';
  if (s.used.includes(`${who}:${step.plot}`)) return '同じ店は1日1回まで。明日また来よう。';
  const me = actor(s, who), owner = actor(s, plot.owner);
  if (!Number.isInteger(step.stake) || step.stake < c.entry.min || step.stake > c.entry.max) return `この店で出せるのは ${c.entry.min}〜${yen(c.entry.max)}。`;
  if (me.cash < step.stake) return `所持金が足りない（必要 ${yen(step.stake)}）。`;
  const own = plot.owner === who;
  if (own && (c.debt || c.crossPlot)) return '自分の店とは、この種類の契約を結べない。';
  const q = c.condition;
  if (q.t === 'lossToday' && me.lossToday < q.min) return `今日 ${yen(q.min)} 以上負けた人だけが使える。`;
  if (q.t === 'cashMax' && me.cash > q.max) return `所持金が ${yen(q.max)} 以下の人だけが使える。`;
  if (q.t === 'creditMin' && credit(me) < q.min) return `返済率 ${Math.round(q.min * 100)}% 以上の人だけが使える。`;
  if (q.t === 'notorietyMax' && me.notoriety > q.max) return `悪名度 ${q.max} 以下の人だけが使える。`;
  if (c.debt) {
    if (owner.cash < c.debt.principal + rentTotal(s, owner.id)) return '貸し手の金庫に、家賃を引いて貸せるだけの金がない。';
    if (s.loans.some((l) => l.borrower === who && l.plot === plot.id)) return 'この店からの借金がまだ残っている。';
    if (c.collateral?.take === 'plot') {
      const mine = plotsOf(s, who);
      if (!mine.length) return '担保にする区画がない。';
      if (c.collateral.firstLien && mine.every((p) => pledged(s, p.id))) return '他で担保に入れた区画しかない（二重担保お断り）。';
    }
  }
  if (c.crossPlot?.on === 'breach' && s.positions.some((p) => p.holder === who && p.plot === plot.id)) return 'この条約には署名済み。';
  return null;
}

/** 契約を1件執行する */
export function execute(x: Ctx, who: ActorId, step: Step) {
  const no = refusal(x.s, who, step);
  if (no) throw new UserError(no);
  const plot = x.s.plots[step.plot]!, c = plot.contract!, me = actor(x.s, who), stake = step.stake;
  x.s.used.push(`${who}:${plot.id}`);
  if (plot.owner !== who) plot.visits++;

  // 1. entry
  if (c.entry.to === 'owner') receive(x, plot, me, stake);
  else if (c.entry.to === 'escrow') me.cash -= stake;
  else deposit(x, plot, who, stake);
  // 4. debt ＋ 5. collateral
  if (c.debt) return lend(x, plot, who);
  // 6. crossPlot：いまは払わず、他の区画で条件が起きるのを待つ
  if (c.crossPlot) {
    if (c.crossPlot.on !== 'auction') x.s.positions.push({ id: x.s.nextId++, plot: plot.id, holder: who, stake, contract: c, until: x.s.turn + c.crossPlot.term - 1 });
    return;
  }
  // 2. condition → 3. payout
  const win = c.condition.t !== 'chance' || x.odds(c.condition.p);
  const amount = win ? payoutOf(c, stake, me.lossToday) : 0;
  if (c.payout.basis === 'stake') x.ev.push({ t: 'roll', plot: plot.id, who, win, amount });
  else x.ev.push({ t: 'claim', plot: plot.id, who, amount });
  const owner = plot.owner;
  payOut(x, plot, me, amount, c.payout.basis === 'loss' ? 'relief' : 'win');
  if (c.payout.basis === 'stake' && amount < stake) suffer(x, who, plot.id, stake - amount, owner);
}

/** 損失が起きたことを、それを参照している契約に伝える */
function suffer(x: Ctx, who: ActorId, at: number, loss: number, shop: ActorId | null) {
  actor(x.s, who).lossToday += loss;
  for (const p of [...x.s.positions]) {
    const cp = p.contract.crossPlot!;
    if (p.holder !== who || cp.on !== 'loss' || p.plot === at || !x.s.positions.includes(p)) continue;
    if ((cp.plot !== 'any' && cp.plot !== at) || (cp.excludeOwn && shop === who)) continue;
    claim(x, p, loss, shop === who);
  }
}

function deposit(x: Ctx, plot: Plot, who: ActorId, stake: number) {
  const c = plot.contract!, me = actor(x.s, who);
  plot.share ??= { rate: c.payout.memberShare, members: {} };
  me.cash -= stake;
  const fee = Math.floor(stake * c.payout.ownerCut);
  actor(x.s, plot.owner!).cash += fee;
  plot.in += fee;
  plot.pool += stake - fee;
  plot.share.members[who] = (plot.share.members[who] ?? 0) + stake;
  x.ev.push({ t: 'flow', from: who, to: plot.owner, plot: plot.id, amount: stake, dir: 'in' });
}

function lend(x: Ctx, plot: Plot, who: ActorId) {
  const c = plot.contract!, d = c.debt!;
  const lender = actor(x.s, plot.owner!), me = actor(x.s, who);
  lender.cash -= d.principal; me.cash += d.principal; plot.out += d.principal;
  const byValue = plotsOf(x.s, who).sort((a, b) => plotValue(x.s, b.id) - plotValue(x.s, a.id));
  const pledge = c.collateral?.take === 'plot' ? (byValue.find((p) => !pledged(x.s, p.id)) ?? byValue[0]!).id : null;
  x.s.loans.push({
    id: x.s.nextId++, plot: plot.id, lender: lender.id, borrower: who, due: Math.round(d.principal * (1 + d.interest)),
    dueTurn: Math.min(BAL.lastTurn, x.s.turn + d.term), take: c.collateral?.take ?? null, pledge, garnish: false,
  });
  x.ev.push({ t: 'flow', from: lender.id, to: who, plot: plot.id, amount: d.principal, dir: 'out' });
}

/**
 * 1〜2件の契約を続けて執行する。1件目が使えなければ全体が不成立。
 * 2件目は1件目の結果しだいで使えなくなることがあり、そのときは1件目だけが確定する。
 * （不成立にすると「負けたときだけ取り消す」無限の抜け道になるため）
 */
export function transact(x: Ctx, who: ActorId, steps: Step[]) {
  if (steps.length < 1 || steps.length > 2) throw new UserError('一度に連結できるのは2件まで。');
  if (steps.length === 2) {
    const [a, b] = steps as [Step, Step];
    if (a.plot === b.plot) throw new UserError('コンボには、別々の区画を2つ選ぶ。');
    const c = x.s.plots[b.plot]?.contract;
    if (!c || !x.s.plots[b.plot]!.owner) throw new UserError('2件目の区画に、動いている契約がない。');
    if (x.s.used.includes(`${who}:${b.plot}`)) throw new UserError('2件目の店は、今日もう使っている。');
    if (!Number.isInteger(b.stake) || b.stake < c.entry.min || b.stake > c.entry.max) throw new UserError(`2件目で出せるのは ${c.entry.min}〜${yen(c.entry.max)}。`);
  }
  execute(x, who, steps[0]!);
  const next = steps[1];
  if (next && refusal(x.s, who, next) === null) execute(x, who, next);
}

/** 配置できる契約かどうか。壊れた数値だけを弾き、損な条件は止めない */
export function invalid(c: Contract): string | null {
  const whole = (n: number, lo: number, hi: number) => Number.isInteger(n) && n >= lo && n <= hi;
  const real = (n: number, lo: number, hi: number) => Number.isFinite(n) && n >= lo && n <= hi;
  if (!c.sign.trim() || c.sign.length > 24) return '看板は1〜24文字で書く。';
  if (!whole(c.entry.min, 0, BAL.maxStake) || !whole(c.entry.max, c.entry.min, BAL.maxStake)) return `参加費は 0〜${BAL.maxStake} CR で、下限を上限より大きくできない。`;
  if (c.condition.t === 'chance' && !real(c.condition.p, 0, 1)) return '勝率は 0〜100%。';
  if (!real(c.payout.mult, 0, 100) || !real(c.payout.ownerCut, 0, 1) || !real(c.payout.memberShare, 0, 1)) return '配当の数値が範囲の外にある。';
  if (c.payout.cap !== null && !whole(c.payout.cap, 0, 100000)) return '支払い上限が範囲の外にある。';
  if (c.debt && (!whole(c.debt.principal, 1, 5000) || !real(c.debt.interest, 0, 10) || !whole(c.debt.term, 1, BAL.lastTurn))) return '貸出の条件が範囲の外にある。';
  if (c.crossPlot && !whole(c.crossPlot.term, 1, BAL.lastTurn)) return '有効期間は1日以上。';
  if (c.crossPlot && c.crossPlot.plot !== 'any' && !whole(c.crossPlot.plot, 0, 15)) return '参照する区画がない。';
  return null;
}
