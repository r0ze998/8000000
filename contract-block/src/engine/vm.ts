/** 契約の実行器。ブロックを上から順に執行するだけで、店の種類による特別扱いはしない */
import { BAL } from './data';
import { UserError, actor, claim, credit, drop, kindOf, payOut, payoutOf, pledged, plotValue, plotsOf, receive, rentTotal, type Ctx } from './core';
import type { ActorId, Contract, GameState, Plot, Step } from './types';

const yen = (n: number) => `${n} CR`;

/** 利用できない理由。null なら利用できる */
export function refusal(s: GameState, who: ActorId, step: Step, payer: ActorId = who, called = false): string | null {
  const plot = s.plots[step.plot];
  const c = plot?.contract;
  if (!plot || !plot.owner || !c) return 'この区画には、いま動いている契約がない。';
  if (!called && s.used.includes(`${who}:${step.plot}`)) return '同じ店は1日1回まで。明日また来よう。';
  const me = actor(s, who), owner = actor(s, plot.owner);
  if (!Number.isInteger(step.stake) || step.stake < c.entry.min || step.stake > c.entry.max) return `この店で出せるのは ${c.entry.min}〜${yen(c.entry.max)}。`;
  if (actor(s, payer).cash < step.stake) return `所持金が足りない（必要 ${yen(step.stake)}）。`;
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

/** 組み込める店か。賭場と、負けや破綻に反応する保険だけ */
export const callable = (p: Plot | undefined): p is Plot & { contract: Contract } => !!p?.owner && !!p.contract && ['casino', 'insurance'].includes(kindOf(p.contract));

/**
 * 契約を1件執行する。from は組み込みで呼ばれたときの呼び出し元で、参加費はその店主が払う。
 * 呼ばれた側から見れば、相手が人でも店でも同じ契約でしかない
 */
export function execute(x: Ctx, who: ActorId, step: Step, from: Plot | null = null) {
  const payer = from ? from.owner! : who, no = refusal(x.s, who, step, payer, from !== null);
  if (no) throw new UserError(no);
  const plot = x.s.plots[step.plot]!, c = plot.contract!, me = actor(x.s, who), stake = step.stake, owner = plot.owner!;
  if (!from) x.s.used.push(`${who}:${plot.id}`);
  if (owner !== who) plot.visits++;

  // 1. entry
  if (c.entry.to === 'owner') receive(x, plot, actor(x.s, payer), stake);
  else if (c.entry.to === 'escrow') me.cash -= stake;
  else deposit(x, plot, who, stake);
  // 4. debt ＋ 5. collateral
  if (c.debt) return lend(x, plot, who);
  // 6. crossPlot：いまは払わず、他の区画で条件が起きるのを待つ
  if (c.crossPlot) {
    if (c.crossPlot.on !== 'auction') x.s.positions.push({ id: x.s.nextId++, plot: plot.id, holder: who, stake, contract: c, until: x.s.turn + c.crossPlot.term - 1, via: from && c.crossPlot.on === 'loss' ? from.id : null });
    return;
  }
  // 7. call：賭けの結果が出る前に、組み込んだ店を呼ぶ
  if (c.call && who !== owner) invoke(x, plot, who, stake);
  // 2. condition → 3. payout
  const win = c.condition.t !== 'chance' || x.odds(c.condition.p);
  const amount = win ? payoutOf(c, stake, me.lossToday) : 0;
  if (c.payout.basis === 'stake') x.ev.push({ t: 'roll', plot: plot.id, who, win, amount });
  else x.ev.push({ t: 'claim', plot: plot.id, who, amount });
  // 当てられた店は、払う前に組み込んだ保険から受け取る。保険屋が倒れれば、店も払えない
  if (c.payout.basis === 'stake' && amount > stake && owner !== who) cover(x, plot, owner, amount - stake);
  if (plot.owner === owner) payOut(x, plot, me, amount, c.payout.basis === 'loss' ? 'relief' : 'win');
  // おまけで回した分は、客の負けに数えない
  if (c.payout.basis === 'stake' && amount < stake && payer === who) { cover(x, plot, who, stake - amount); suffer(x, who, plot.id, stake - amount, owner); }
  for (const p of x.s.positions) if (p.via === plot.id) drop(x.s, p);
}

/** 組み込んだ店を、賭け金の中から払える範囲で1回使う。断られたら素通りする */
function invoke(x: Ctx, home: Plot, guest: ActorId, stake: number) {
  const { plot, holder } = home.contract!.call!, to = x.s.plots[plot], stack = (x.stack ??= []), who = holder === 'owner' ? home.owner! : guest;
  const skip = (why: string, fee = 0) => { x.ev.push({ t: 'call', from: home.id, plot, who, stake: fee, why }); };
  if (!callable(to)) return skip('組み込み先の店が消えている');
  if (to.owner === home.owner || to.id === home.id) return skip('自分の店は呼び出せない');
  if (stack.includes(plot) || stack.length >= BAL.depth) return skip('呼び出しが一周した');
  const fee = to.contract.entry.min;
  if (fee > stake) return skip('賭け金が参加費に足りない', fee);
  if (to.owner === who) return skip('自分の店とは契約できない', fee);
  const step = { plot, stake: fee }, no = refusal(x.s, who, step, home.owner!, true);
  if (no) return skip(no, fee);
  x.ev.push({ t: 'call', from: home.id, plot, who, stake: fee, why: null });
  stack.push(home.id);
  execute(x, who, step, home);
  stack.pop();
}
/** その1回のために組み込みで結んだ保険を発動させる */
function cover(x: Ctx, home: Plot, who: ActorId, loss: number) {
  for (const p of [...x.s.positions]) {
    if (p.via !== home.id || p.holder !== who || !x.s.positions.includes(p)) continue;
    const own = home.owner === who, cp = p.contract.crossPlot!;
    if ((cp.plot !== 'any' && cp.plot !== home.id) || (cp.excludeOwn && own)) continue;
    claim(x, p, loss, own);
  }
}

/** 損失が起きたことを、それを参照している契約に伝える */
function suffer(x: Ctx, who: ActorId, at: number, loss: number, shop: ActorId | null) {
  actor(x.s, who).lossToday += loss;
  for (const p of [...x.s.positions]) {
    const cp = p.contract.crossPlot!;
    if (p.holder !== who || p.via !== null || cp.on !== 'loss' || p.plot === at || !x.s.positions.includes(p)) continue;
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

/** つなぐ軒数に応じたガス代。街の外へ消える */
export const gasOf = (n: number) => BAL.gas.slice(0, n).reduce<number>((a, b) => a + b, 0);
/**
 * 1〜4件の契約を続けて執行する。1件目が使えなければ全体が不成立。
 * 2件目からは前の結果しだいで使えなくなることがあり、そのときはそこだけ飛ばして先へ進む。
 * （不成立にすると「負けたときだけ取り消す」無限の抜け道になるため）
 */
export function transact(x: Ctx, who: ActorId, steps: Step[]) {
  if (steps.length < 1 || steps.length > BAL.chain) throw new UserError(`一度につなげるのは${BAL.chain}軒まで。`);
  if (new Set(steps.map((t) => t.plot)).size < steps.length) throw new UserError('つなぐ店は、別々の区画から選ぶ。');
  steps.slice(1).forEach((b, i) => {
    const p = x.s.plots[b.plot], c = p?.contract, n = `${i + 2}件目`;
    if (!c || !p.owner) throw new UserError(`${n}の区画に、動いている契約がない。`);
    if (x.s.used.includes(`${who}:${b.plot}`)) throw new UserError(`${n}の店は、今日もう使っている。`);
    if (!Number.isInteger(b.stake) || b.stake < c.entry.min || b.stake > c.entry.max) throw new UserError(`${n}で出せるのは ${c.entry.min}〜${yen(c.entry.max)}。`);
  });
  const no = refusal(x.s, who, steps[0]!), gas = gasOf(steps.length), me = actor(x.s, who);
  if (no) throw new UserError(no);
  if (me.cash < gas + steps[0]!.stake) throw new UserError(`ガス代 ${yen(gas)} が足りない。`);
  if (gas) { me.cash -= gas; x.ev.push({ t: 'gas', who, amount: gas }); }
  execute(x, who, steps[0]!);
  for (const t of steps.slice(1)) if (refusal(x.s, who, t) === null) execute(x, who, t);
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
  if (c.call && (kindOf(c) !== 'casino' || !whole(c.call.plot, 0, 15))) return '他の店を組み込めるのは賭博場だけ。';
  if (c.debt && (!whole(c.debt.principal, 1, 5000) || !real(c.debt.interest, 0, 10) || !whole(c.debt.term, 1, BAL.lastTurn))) return '貸出の条件が範囲の外にある。';
  if (c.crossPlot && !whole(c.crossPlot.term, 1, BAL.lastTurn)) return '有効期間は1日以上。';
  if (c.crossPlot && c.crossPlot.plot !== 'any' && !whole(c.crossPlot.plot, 0, 15)) return '参照する区画がない。';
  return null;
}
