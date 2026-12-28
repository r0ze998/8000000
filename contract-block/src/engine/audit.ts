/** 監査。本番と同じ実行器を、確率の全分岐で走らせて厳密な期待値を出す。近似も別計算もしない */
import { ACTOR_IDS, BAL, address } from './data';
import { UserError, actor, fork, held, kindOf, owed, payoutOf, rentTotal, type Ctx } from './core';
import { callable, transact } from './vm';
import type { ActorId, Contract, GameState, Step } from './types';

export interface Outcome {
  p: number;
  /** 手取りの増減。戻る保証金は足し、返す借金は引いてある */
  net: number;
  cash: number;
  hits: { id: ActorId; amount: number }[];
  broke: ActorId[];
  /** 店ごとに、その店とのやりとりで自分の手元がいくら動いたか */
  by: Partial<Record<number, number>>;
  /** この分岐で差し押さえになる区画 */
  fallen: number[];
  rolls: boolean[];
}
export interface Audit { outcomes: Outcome[]; ev: number; worst: number; best: number; pLoss: number; pRuin: number; pBreak: number; damage: { id: ActorId; amount: number }[]; pending: string[] }

/** 確率判定に「当たり・外れ」の全組み合わせで答え、経路ごとの確率を付けて返す */
export function explore<T>(run: (odds: (p: number) => boolean) => T): { p: number; value: T; rolls: boolean[] }[] {
  const out: { p: number; value: T; rolls: boolean[] }[] = [], todo: boolean[][] = [[]];
  while (todo.length) {
    const plan = todo.pop()!, rolls: boolean[] = [];
    let p = 1;
    const value = run((q) => {
      if (q <= 0 || q >= 1) return q >= 1;
      const hit = plan[rolls.length] ?? true;
      if (rolls.length >= plan.length) todo.push([...rolls, false]);
      rolls.push(hit); p *= hit ? q : 1 - q;
      return hit;
    });
    out.push({ p, value, rolls });
  }
  return out;
}

const liquid = (s: GameState, id: ActorId) => actor(s, id).cash + held(s, id) - owed(s, id);

/** 取引を実行した場合の結果。実行できなければ理由の文字列を返す */
export function audit(s: GameState, who: ActorId, steps: Step[]): Audit | string {
  const before = liquid(s, who), rent = rentTotal(s, who);
  let outcomes: Outcome[];
  try {
    outcomes = explore((odds) => {
      const x: Ctx = { s: fork(s), ev: [], odds, dry: true };
      transact(x, who, steps);
      const hits: Outcome['hits'] = [];
      for (const id of ACTOR_IDS) {
        const d = x.s.actors[id].cash - s.actors[id].cash;
        if (id !== who && d < 0) hits.push({ id, amount: -d });
      }
      const by: Outcome['by'] = {};
      for (const e of x.ev) if (e.t === 'flow' && (e.from === who || e.to === who)) by[e.plot] = (by[e.plot] ?? 0) + (e.to === who ? e.amount : -e.amount);
      return { by, fallen: x.s.lots.slice(s.lots.length).map((l) => l.plot), net: liquid(x.s, who) - before, cash: x.s.actors[who].cash, hits, broke: x.s.lots.slice(s.lots.length).map((l) => l.former) };
    }).map((o) => ({ p: o.p, rolls: o.rolls, ...o.value })).sort((a, b) => b.net - a.net);
  } catch (e) {
    if (e instanceof UserError) return e.message;
    throw e;
  }
  const sum = (f: (o: Outcome) => number) => outcomes.reduce((n, o) => n + o.p * f(o), 0);
  const damage = ACTOR_IDS.map((id) => ({ id, amount: sum((o) => o.hits.find((h) => h.id === id)?.amount ?? 0) })).filter((d) => d.amount >= 0.5);
  return {
    outcomes, damage, ev: sum((o) => o.net),
    worst: Math.min(...outcomes.map((o) => o.net)), best: Math.max(...outcomes.map((o) => o.net)),
    pLoss: sum((o) => (o.net < 0 ? 1 : 0)), pRuin: sum((o) => (o.cash < rent ? 1 : 0)), pBreak: sum((o) => (o.broke.length ? 1 : 0)),
    pending: steps.flatMap((st) => pendingOf(s, st)),
  };
}
/** この取引のあとで起きうることのうち、期待値に入っていないもの */
function pendingOf(s: GameState, st: Step): string[] {
  const c = s.plots[st.plot]!.contract!, cp = c.crossPlot;
  if (c.debt) return [`返済 ${Math.round(c.debt.principal * (1 + c.debt.interest))} CR を${c.debt.term}日後の夜に自動で支払う${c.collateral?.take === 'plot' ? '。足りなければ区画を失う' : ''}`];
  if (cp?.on === 'broke') return [`${cp.plot === 'any' ? 'どこかの区画' : address(cp.plot)}が${cp.term}日以内に破綻すると +${payoutOf(c, st.stake, 0)} CR`];
  if (cp?.on === 'auction') return ['預けた金は競売で使われ、落札した区画の売上から分配が出る'];
  if (cp?.on === 'breach') return [`${cp.term}日間、互いに手を出さなければ ${payoutOf(c, st.stake, 0)} CR が戻る`];
  return [];
}

// ── 穴の指摘 ───────────────────────────────────
export interface Finding { side: 'user' | 'owner'; text: string }
/** 契約の条文だけを読んで分かる、有利・不利。side はどちらが得をするか */
export function findings(s: GameState, plot: number, c: Contract): Finding[] {
  const out: Finding[] = [], f = (side: Finding['side'], text: string) => out.push({ side, text });
  const owner = s.plots[plot]!.owner, cash = owner ? actor(s, owner).cash : 0;
  const kind = kindOf(c), { payout: y, condition: q, crossPlot: cp } = c;
  if (kind === 'casino' && q.t === 'chance') {
    const rtp = q.p * y.mult * (1 - y.ownerCut);
    if (rtp > 1) f('user', `100 CR 賭けると平均 ${Math.round(rtp * 100)} CR 戻る。賭けるほど客が得をする`);
    else f('owner', `100 CR 賭けると平均 ${Math.round(rtp * 100)} CR しか戻らない。単体では客が損`);
    const most = payoutOf(c, c.entry.max, 0);
    if (most > cash + c.entry.max) f('user', `最高額で当てると ${most} CR。店の金庫（${cash} CR）では払い切れず破綻する`);
  }
  if (c.call) {
    const to = s.plots[c.call.plot], y2 = callable(to) ? to.contract : null;
    if (!y2) f('user', `組み込み先の ${address(c.call.plot)} が消えている。いまは素通し`);
    else if (c.call.holder === 'guest') f('user', `客が賭けるたび、店の払いで ${address(c.call.plot)}「${y2.sign}」がついてくる`);
    else if (y2.crossPlot?.on === 'loss' && y2.crossPlot.excludeOwn) f('user', `${address(c.call.plot)} は「自分の店での負け」を断っている。組み込んでも掛金だけが消える`);
    else f('owner', `店は ${address(c.call.plot)}「${y2.sign}」に寄りかかっている。向こうが倒れると、こちらも払えなくなる`);
  }
  if (kind === 'insurance' && cp!.on === 'loss' || kind === 'relief' && y.basis === 'loss') {
    if (y.mult > 1) f('user', `補償が損失の ${Math.round(y.mult * 100)}%。負けたほうが儲かる`);
    if (y.cap === null) f('user', '支払いに上限がない');
    else if (y.cap > cash) f('user', `上限 ${y.cap} CR が店の金庫（${cash} CR）より大きい。払い切れず破綻しうる`);
    if (cp && !cp.excludeOwn) f('user', '自分の店でわざと負けた分まで補償される');
    if (y.mult <= 0.6) f('owner', `補償は損失の ${Math.round(y.mult * 100)}%。大きな負けは埋まらない`);
  }
  if (cp?.on === 'broke') f('user', `破綻が起きれば掛金の ${y.mult} 倍。自分で誰かを潰しても支払われる`);
  if (c.debt) {
    if (!c.collateral) f('user', '担保がない。返さなくても何も取られない');
    else if (c.collateral.take === 'plot') {
      if (c.debt.principal > BAL.valueOuter) f('user', `借りられる ${c.debt.principal} CR は、路地裏1区画の値打ち（${BAL.valueOuter} CR）より多い`);
      if (!c.collateral.firstLien) f('user', '同じ区画を何重にも担保に入れられる');
      f('owner', '期日に1 CR でも足りないと、区画の権利ごと奪われる');
    } else f('owner', '返せないと、完済まで売上の半分を天引きされる');
    if (c.debt.interest >= 0.4) f('owner', `${c.debt.term}日で利息 ${Math.round(c.debt.interest * 100)}%`);
  }
  if (kind === 'fund') f('owner', `落札した区画の名義は主催者のもの。組合員は売上の ${Math.round(y.memberShare * 100)}% だけ受け取る`);
  if (kind === 'pact') f('user', `保証金 ${c.entry.max} CR より大きく抜けるなら、破ったほうが得`);
  return out;
}

// ── 穴を探す ───────────────────────────────────
export interface Chance { steps: Step[]; ev: number; worst: number; pBreak: number }
function stakes(c: Contract, cash: number): number[] {
  const hi = Math.min(c.entry.max, cash), lo = c.entry.min;
  if (hi < lo) return [];
  return [...new Set([lo, Math.round((lo + hi) / 2), hi])];
}
/** 街じゅうの契約から、単体と2件連結の両方で得になる手を探す。AI 住民も情報屋もこれを使う */
export function opportunities(s: GameState, who: ActorId, opt: { pairs: boolean; only?: number; depth?: number } = { pairs: true }): Chance[] {
  const cash = actor(s, who).cash, out: Chance[] = [];
  const open = s.plots.filter((p) => p.contract && p.owner && !s.used.includes(`${who}:${p.id}`));
  const test = (steps: Step[]) => {
    const a = audit(s, who, steps);
    if (typeof a !== 'string') out.push({ steps, ev: a.ev, worst: a.worst, pBreak: a.pBreak });
  };
  const bets = open.filter((p) => kindOf(p.contract!) === 'casino');
  const nets = open.filter((p) => p.contract!.payout.basis === 'loss' && p.owner !== who);
  for (const p of open) {
    if (p.owner === who || p.contract!.debt || (opt.only !== undefined && p.id !== opt.only)) continue;
    for (const stake of stakes(p.contract!, cash)) test([{ plot: p.id, stake }]);
  }
  if (opt.pairs) for (const a of nets) for (const b of bets) {
    if (opt.only !== undefined && a.id !== opt.only && b.id !== opt.only) continue;
    const first = a.contract!.crossPlot !== null; // 保険は先に入り、見舞金は負けた後にもらう
    const fee = a.contract!.entry.max;
    for (const stake of stakes(b.contract!, cash - fee)) {
      const x = { plot: a.id, stake: fee }, y = { plot: b.id, stake };
      test(first ? [x, y] : [y, x]);
    }
  }
  out.sort((a, b) => b.ev - a.ev);
  // 3軒目からは、良い手に1軒ずつ挟み込んで伸ばす。総当たりにはしない
  const spice = open.filter((p) => p.owner !== who && ['insurance', 'relief', 'casino'].includes(kindOf(p.contract!)));
  let from = out.length;
  for (let n = 3, beam = out.filter((o) => o.steps.length === 2).slice(0, 3); n <= (opt.depth ?? 2) && beam.length; n++) {
    for (const o of beam) for (const p of spice) {
      if (o.steps.some((t) => t.plot === p.id)) continue;
      const c = p.contract!, late = !c.crossPlot; // 待つ契約は先頭、見舞金と賭けは後ろ
      for (const stake of new Set([c.entry.min, Math.min(c.entry.max, Math.max(c.entry.min, cash))])) test(late ? [...o.steps, { plot: p.id, stake }] : [{ plot: p.id, stake }, ...o.steps]);
    }
    beam = out.slice(from).sort((a, b) => b.ev - a.ev).slice(0, 2); from = out.length;
  }
  return out.sort((a, b) => b.ev - a.ev);
}

/** 穴チェッカー。自分の店にこの条件を出したとき、金のある客に1回で最大いくら抜かれるか */
export function exposure(s: GameState, plot: number, c: Contract): { steps: Step[]; loss: number; ev: number; breaks: number } | null {
  const t = fork(s), home = t.plots[plot]!, owner = home.owner;
  if (!owner) return null;
  home.contract = c; home.share = null; t.used = [];
  // 街でいちばん手ごわい客を想定する。金があり、信用もあり、担保もある
  const probe = t.actors[owner === 'r10' ? 'r11' : 'r10'];
  Object.assign(probe, { cash: 1500, notoriety: 0, dues: 0, repaid: 0 });
  const best = opportunities(t, probe.id, { pairs: true, only: plot })[0];
  if (!best) return null;
  const a = audit(t, probe.id, best.steps) as Audit;
  return { steps: best.steps, ev: best.ev, loss: Math.max(0, ...a.outcomes.map((o) => o.hits.find((h) => h.id === owner)?.amount ?? 0)), breaks: a.outcomes.reduce((n, o) => n + (o.broke.includes(owner) ? o.p : 0), 0) };
}

/** 家賃を払えなくなる近さ。0＝余裕、3＝今夜危ない */
export function danger(s: GameState, id: ActorId): 0 | 1 | 2 | 3 {
  const rent = rentTotal(s, id) + s.loans.reduce((n, l) => n + (l.borrower === id && l.dueTurn <= s.turn && !l.garnish ? l.due : 0), 0);
  if (rent === 0) return 0;
  const days = actor(s, id).cash / rent;
  return days < 1 ? 3 : days < 2.5 ? 2 : days < 5 ? 1 : 0;
}
