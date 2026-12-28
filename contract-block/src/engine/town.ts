/** 街の決まりごと。返済・家賃・差し押さえ・競売・決着。すべて自動で執行される */
import { ACTOR_IDS, AI_IDS, ARCHETYPES, BAL, RESIDENTS, address, nameOf } from './data';
import { actor, clamp, news, owed, payOut, plotValue, plotsOf, ranking, refundPool, rentOf, rentTotal, seize, drop, type Ctx } from './core';
import { openShops } from './ai';
import { pick, rnd } from './rng';
import type { Auction, Bidder, EndKind, Loan, Lot } from './types';

/** 返済日の処理。足りなければ、契約に書かれた担保だけが動く */
function settleLoan(x: Ctx, l: Loan) {
  const b = actor(x.s, l.borrower), lender = actor(x.s, l.lender), home = x.s.plots[l.plot]!;
  b.dues++;
  if (b.cash >= l.due) {
    b.cash -= l.due; lender.cash += l.due; b.repaid++; b.honored++;
    if (home.owner === l.lender) home.in += l.due;
    x.ev.push({ t: 'flow', from: b.id, to: lender.id, plot: l.plot, amount: l.due, dir: 'in' });
    x.s.loans = x.s.loans.filter((m) => m !== l);
    if (b.id === 'you' || lender.id === 'you') news(x, `${nameOf(b.id)}が${nameOf(lender.id)}に ${l.due} CR を完済。`, 'plain', l.plot);
    return;
  }
  b.notoriety = clamp(b.notoriety + 8, 0, 100);
  if (home.owner === l.lender) home.hurt = { by: b.id, amount: l.due, how: 'default' };
  // 担保のある契約だけが、手元の現金を取り立てる力を持つ
  if (l.take) { const got = b.cash; b.cash = 0; lender.cash += got; l.due -= got; if (home.owner === l.lender) home.in += got; }
  if (l.take === 'sales') {
    l.garnish = true;
    news(x, `${nameOf(b.id)}、返済不能。${nameOf(lender.id)}が今後の売上の半分を天引きする。`, 'bad', l.plot);
    return;
  }
  x.s.loans = x.s.loans.filter((m) => m !== l);
  const mine = plotsOf(x.s, b.id);
  const target = l.take === 'plot' ? mine.find((p) => p.id === l.pledge) ?? mine[0] : undefined;
  if (!target) { news(x, `${nameOf(b.id)}が ${l.due} CR を踏み倒した。${l.take ? '取れる区画はもうない' : '担保はどこにも書かれていない'}。`, 'hot', l.plot); return; }
  b.broken++;
  refundPool(x, target);
  for (const p of [...x.s.positions]) if (p.plot === target.id) { if (p.contract.entry.to === 'escrow') actor(x.s, p.holder).cash += p.stake; drop(x.s, p); }
  Object.assign(target, { owner: lender.id, share: null, slow: 0 });
  x.ev.push({ t: 'taken', plot: target.id, from: b.id, to: lender.id });
  news(x, `【没収】${nameOf(b.id)}、借金が ${l.due} CR 足りず。${address(target.id)}の権利が${nameOf(lender.id)}に自動で移った。`, 'hot', target.id);
}

/** 1日の締め。返済 → 家賃 → 差し押さえ の順に執行する */
export function settle(x: Ctx) {
  const s = x.s, last = s.turn >= BAL.lastTurn;
  for (const p of [...s.positions]) {
    if ((p.until > s.turn && !last) || !s.positions.includes(p)) continue;
    drop(s, p);
    if (p.contract.entry.to !== 'escrow') continue;
    const h = actor(s, p.holder), bonus = Math.max(0, Math.floor(p.stake * p.contract.payout.mult) - p.stake);
    h.cash += p.stake; h.honored++;
    payOut(x, s.plots[p.plot]!, h, bonus, 'claim');
    if (p.holder === 'you') news(x, `不戦条約が満了。保証金 ${p.stake} CR が戻った。`, 'good', p.plot);
  }
  for (const l of [...s.loans]) if (l.dueTurn <= s.turn && !l.garnish && s.loans.includes(l)) settleLoan(x, l);
  for (const id of ACTOR_IDS) {
    // 値打ちの高い区画から順に家賃を払い、払えなくなったところから取り上げられる
    for (const p of plotsOf(s, id).sort((a, b) => plotValue(s, b.id) - plotValue(s, a.id))) {
      if (p.owner !== id) continue; // 連鎖破綻で、いま失ったばかりの区画
      const rent = rentOf(p.id, s.turn), a = actor(s, id);
      if (a.cash >= rent) { a.cash -= rent; continue; }
      news(x, `【差し押さえ】${nameOf(id)}、${address(p.id)}の家賃 ${rent} CR を払えず。明朝、強制競売。`, 'gavel', p.id);
      a.cash = 0;
      seize(x, p, 'rent', []);
    }
  }
  for (const p of s.plots) {
    p.history.push(p.in - p.out);
    p.slow = p.owner && p.contract && p.visits === 0 ? p.slow + 1 : 0;
    p.lastIn = p.in; p.lastOut = p.out; p.in = 0; p.out = 0; p.visits = 0;
  }
  for (const id of ACTOR_IDS) { const a = actor(s, id); a.lossToday = 0; a.notoriety = Math.max(0, a.notoriety - 2); }
  s.used = []; s.tip = null;
}

export function finish(x: Ctx, kind: EndKind) {
  const s = x.s;
  s.phase = 'over'; s.auction = null;
  s.ending = { kind, turn: s.turn, ranking: ranking(s) };
  x.ev.push({ t: 'ending', ending: s.ending });
}
export function checkMonopoly(x: Ctx): boolean {
  if (x.s.ending) return true;
  const boss = ACTOR_IDS.find((id) => plotsOf(x.s, id).length >= BAL.monopoly);
  if (!boss) return false;
  news(x, `【独占】${nameOf(boss)}が街の過半数を押さえた。`, 'gavel');
  finish(x, boss === 'you' ? 'monopoly' : 'monopolized');
  return true;
}
/** 最終日の締め。残った借金と共同資金をすべて清算してから順位を決める */
export function closeBooks(x: Ctx) {
  const s = x.s;
  for (const p of s.plots) refundPool(x, p);
  for (const l of [...s.loans]) {
    const b = actor(s, l.borrower), pay = Math.min(b.cash, l.due);
    b.cash -= pay; actor(s, l.lender).cash += pay;
  }
  s.loans = [];
  finish(x, ranking(s)[0]!.id === 'you' ? 'top' : 'beaten');
}

// ── 強制競売 ───────────────────────────────────
export const floorPrice = (value: number, unsold: number) => Math.max(10, Math.round((value * [0.4, 0.2, 0.08][Math.min(2, unsold)]!) / 10) * 10);
export const nextBid = (a: Auction) => (a.leader ? a.price + stepOf(a.price) : a.price);
const stepOf = (price: number) => Math.max(10, Math.round((price * 0.08) / 10) * 10);

export function openAuction(x: Ctx, lot: Lot) {
  const s = x.s, value = plotValue(s, lot.plot);
  const limits: Auction['limits'] = [];
  for (const id of AI_IDS) {
    const a = actor(s, id);
    const reserve = Math.round(rentTotal(s, id) * 1.2 + owed(s, id) * 0.5);
    const want = value * ARCHETYPES[RESIDENTS[id].kind].bid * (0.75 + rnd(s) * 0.45);
    limits.push({ who: { id, fund: null }, max: Math.floor(Math.min(a.cash - reserve, want)) });
  }
  for (const p of s.plots) if (p.owner && p.pool > 0 && p.contract?.crossPlot?.on === 'auction') limits.push({ who: { id: p.owner, fund: p.id }, max: Math.floor(Math.min(p.pool, value * (0.9 + rnd(s) * 0.2))) });
  s.auction = { lot, price: floorPrice(value, lot.unsold), leader: null, bids: [], limits };
  s.phase = 'auction';
  raise(x); raise(x);
}
/** 入札していない側から1人が競り上げる。誰も応じなければ false */
export function raise(x: Ctx): boolean {
  const a = x.s.auction!, ask = nextBid(a);
  const able = a.limits.filter((l) => l.max >= ask && l.who.id !== a.leader?.id);
  if (!able.length) return false;
  const l = pick(x.s, able);
  // ときどき、相手をひるませる大きな一声が出る
  const jump = rnd(x.s) < 0.3 ? stepOf(ask) * 2 : 0;
  put(x, l.who, Math.min(l.max, ask + jump));
  return true;
}
export function put(x: Ctx, who: Bidder, price: number) {
  const a = x.s.auction!;
  a.price = price; a.leader = who; a.bids.push({ who, price });
  x.ev.push({ t: 'bid', who, price });
}
/** 落札。代金は未払いの相手に先に回り、残りは元の持ち主に戻る */
export function hammer(x: Ctx) {
  const s = x.s, a = s.auction!, plot = s.plots[a.lot.plot]!;
  s.auction = null;
  if (!a.leader) {
    s.lots.push({ ...a.lot, unsold: a.lot.unsold + 1 });
    news(x, `${address(plot.id)}は買い手がつかず、明朝に値を下げて再び競売。`, 'plain', plot.id);
    x.ev.push({ t: 'sold', plot: plot.id, to: null, price: 0 });
    return;
  }
  const w = a.leader;
  let rest = a.price;
  if (w.fund !== null) {
    const home = s.plots[w.fund]!;
    home.pool -= a.price;
    plot.share = home.share && { rate: home.share.rate, members: { ...home.share.members } };
  } else actor(s, w.id).cash -= a.price;
  const claims = a.lot.claims.reduce((n, c) => n + c.amount, 0);
  for (const c of a.lot.claims) {
    const v = Math.min(c.amount, Math.floor((a.price * c.amount) / Math.max(claims, a.price)));
    actor(s, c.to).cash += v; rest -= v;
    if (v && c.to === 'you') news(x, `競売代金から、未払いだった ${v} CR があなたに支払われた。`, 'good', plot.id);
  }
  if (a.lot.former !== w.id) actor(s, a.lot.former).cash += rest;
  Object.assign(plot, { owner: w.id, contract: null, hurt: null, slow: 0, deployedOn: 0, history: [] });
  if (w.id === 'you') s.stats.won++;
  x.ev.push({ t: 'sold', plot: plot.id, to: w.id, price: a.price });
  const buyer = w.fund === null ? nameOf(w.id) : `${nameOf(w.id)}の買収カルテル`;
  news(x, `【落札】${address(plot.id)}は${buyer}が ${a.price} CR で${a.lot.former === w.id ? '買い戻した' : `奪取。元の持ち主は${nameOf(a.lot.former)}`}。`, 'gavel', plot.id);
}

/** 競売がすべて終わったら昼になる */
export function proceed(x: Ctx) {
  const s = x.s;
  if (checkMonopoly(x)) return;
  // 流れた区画は明朝まで待つ
  const next = s.lots.findIndex((l) => l.seen !== s.turn);
  if (next >= 0) {
    const [lot] = s.lots.splice(next, 1);
    openAuction(x, { ...lot!, seen: s.turn });
    return;
  }
  s.phase = 'day';
  openShops(x);
  if (plotsOf(s, 'you').length === 0 && actor(s, 'you').cash <= 0) finish(x, 'bankrupt');
}
