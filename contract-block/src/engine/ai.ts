/** 住民15人の頭。公開情報だけを読み、プレイヤーと同じ契約・同じ実行器を使う */
import { AI_IDS, BAL, RESIDENTS, address, casino, crash, fund, hypeOf, insurance, isAi, isVip, loan, nameOf, relief } from './data';
import { actor, clamp, kindOf, news, plotsOf, rentTotal, type Ctx } from './core';
import { opportunities } from './audit';
import { callable, refusal, transact } from './vm';
import { chance, int, pick, rnd, shuffle, weighted } from './rng';
import type { ActorId, AiId, Archetype, Call, Contract, Hurt, Plot, Step } from './types';

const r2 = (n: number) => Math.round(n * 100) / 100;
const ten = (n: number) => Math.max(10, Math.round(n / 10) * 10);

// ── 店を建てる ──────────────────────────────────
/** 性格に合わせた店。勢いで決めるので、ときどき穴がある */
function design(x: Ctx, id: AiId, plot: Plot): Contract {
  const s = x.s, cash = actor(s, id).cash, k = RESIDENTS[id].kind, big = isVip(plot.id) ? 1.5 : 1;
  const bank = (share: number) => ten(clamp(cash * share, 60, 700));
  switch (k) {
    case 'shark': return chance(s, 0.55)
      ? loan(pick(s, ['即日！担保は区画だけ', '困ったときのトイチ', '笑う門には借金']), bank(0.45), r2(0.25 + rnd(s) * 0.25), int(s, 2, 3), { take: 'plot', firstLien: chance(s, 0.6) })
      : casino(pick(s, ['利息より早い 2倍', '返済資金はここで作れ']), r2(0.36 + rnd(s) * 0.06), 2, 20, bank(0.25));
    case 'roller': {
      const p = pick(s, [0.1, 0.2, 0.3, 0.42]), rtp = 0.8 + rnd(s) * 0.12 + (chance(s, 0.12) ? 0.25 : 0);
      return casino(pick(s, ['夢の一発 倍々御殿', '勝つまで帰さない', '激アツ！今夜だけ', '超高配当ホール']), p, Math.round((rtp / p) * 10) / 10, 20, ten(bank(0.5) * big));
    }
    case 'insurer': return chance(s, 0.75)
      ? insurance(pick(s, ['転んでも大丈夫', 'まるごと安心保険', '負けても笑って帰ろう', '全額お守りします']), ten(20 + rnd(s) * 40), pick(s, [0.8, 1, 1.2, 1.3]), pick(s, [200, 400, 600, null]), chance(s, 0.4))
      : relief(pick(s, ['涙の数だけお見舞い', '負けた夜の駆け込み寺']), 15, 40, pick(s, [0.5, 0.8, 1.1]), bank(0.4));
    case 'arb': return chance(s, 0.5)
      ? casino(pick(s, ['低確率 高倍率', '期待値は自分で計算せよ']), 0.05, 14, 20, bank(0.3))
      : crash(pick(s, ['破綻予報 的中で3倍', '誰かの不幸に賭けろ']), 20, ten(clamp(cash * 0.12, 30, 150)), 3, 2);
    case 'cartel': return chance(s, 0.5)
      ? fund(pick(s, ['束になって落とそう', '小口でオーナー気分']), 20, 200, r2(rnd(s) * 0.1), 0.4)
      : casino(pick(s, ['町内会ルーレット', 'みんなの福引き']), 0.4, 2, 10, bank(0.3));
  }
}

/** 組み込む相手を選ぶ。冷徹なボットは店を守り、勢いで商売する者は客へのおまけにする */
function lean(x: Ctx, id: AiId, home: Plot): Call | null {
  const near = x.s.plots.filter((p) => callable(p) && p.owner !== id && p.id !== home.id && !p.contract.call && p.contract.entry.min > 0 && p.contract.entry.min <= home.contract!.entry.max * 0.4);
  if (!near.length) return null;
  const to = pick(x.s, near), safe = to.contract!.crossPlot?.on === 'loss' && !to.contract!.crossPlot.excludeOwn;
  return { plot: to.id, holder: safe && RESIDENTS[id].kind !== 'cartel' ? 'owner' : 'guest' };
}

function attach(x: Ctx, id: AiId, home: Plot): Call | null {
  const c = home.contract!, to = lean(x, id, home);
  c.call = to;
  if (to?.holder === 'owner') c.entry.max = Math.min(BAL.maxStake, ten(c.entry.max * BAL.bold));
  return to;
}

// ── 条件を直す ──────────────────────────────────
/** 痛い目を見た原因だけを1つ塞ぐ。別の穴は残るので、いたちごっこになる */
export function patch(c: Contract, h: Hurt): { contract: Contract; what: string } {
  const n = structuredClone(c), y = n.payout;
  const done = (what: string) => ({ contract: { ...n, version: c.version + 1 }, what });
  if (h.how === 'default') {
    if (!n.collateral) { n.collateral = { take: 'sales', firstLien: false }; return done('返せない人の売上を半分天引き'); }
    if (n.collateral.take === 'sales') { n.collateral = { take: 'plot', firstLien: false }; return done('担保を区画権に変更'); }
    if (!n.collateral.firstLien) { n.collateral.firstLien = true; return done('二重担保をお断り'); }
    if (n.condition.t === 'always') { n.condition = { t: 'creditMin', min: 0.6 }; return done('返済率60%未満をお断り'); }
    n.debt!.principal = ten(n.debt!.principal * 0.7); return done(`貸出額を ${n.debt!.principal} CR に減額`);
  }
  if (h.how === 'win') {
    if (n.condition.t === 'chance' && n.condition.p * y.mult > 0.97) { y.mult = Math.max(1, Math.floor((0.88 / n.condition.p) * 10) / 10); return done(`倍率を ${y.mult} 倍に引き下げ`); }
    n.entry.max = Math.max(n.entry.min, ten(n.entry.max * 0.6)); return done(`賭け金の上限を ${n.entry.max} CR に縮小`);
  }
  if (h.how === 'selfDeal' && n.crossPlot && !n.crossPlot.excludeOwn) { n.crossPlot.excludeOwn = true; return done('自分の店での負けは対象外'); }
  if (n.crossPlot?.on === 'broke') {
    if (y.mult > 1.6) { y.mult = r2(y.mult - 0.6); return done(`配当を ${y.mult} 倍に引き下げ`); }
    n.entry.max = Math.max(n.entry.min, ten(n.entry.max * 0.6)); return done(`掛金の上限を ${n.entry.max} CR に縮小`);
  }
  if (y.cap === null || y.cap > 400) { y.cap = ten(Math.max(150, Math.min(y.cap ?? 600, h.amount) * 0.7)); return done(`支払い上限を ${y.cap} CR に`); }
  if (y.mult > 0.95) { y.mult = r2(Math.max(0.7, y.mult - 0.3)); return done(`補償を ${Math.round(y.mult * 100)}% に削減`); }
  if (n.condition.t === 'always') { n.condition = { t: 'notorietyMax', max: 25 }; return done('悪名度25超はお断り'); }
  n.entry.min = n.entry.max = n.entry.max + 20; return done(`掛金を ${n.entry.max} CR に値上げ`);
}
/** 客が来ないと条件を甘くする。塞いだ穴が、欲でまた開く */
export function sweeten(c: Contract): { contract: Contract; what: string } {
  const n = structuredClone(c), y = n.payout;
  const done = (what: string) => ({ contract: { ...n, version: c.version + 1 }, what });
  switch (kindOf(c)) {
    case 'casino': y.mult = Math.round(y.mult * 1.12 * 10) / 10; return done(`客寄せで倍率を ${y.mult} 倍に`);
    case 'loan': n.debt!.interest = r2(Math.max(0.1, n.debt!.interest - 0.1)); return done(`利息を ${Math.round(n.debt!.interest * 100)}% に値下げ`);
    case 'insurance':
      if (n.crossPlot!.on === 'broke') { y.mult = r2(y.mult + 0.5); return done(`配当を ${y.mult} 倍に`); }
      y.mult = r2(Math.min(1.5, y.mult + 0.25)); return done(`補償を ${Math.round(y.mult * 100)}% に拡大`);
    case 'relief': y.mult = r2(Math.min(1.3, y.mult + 0.2)); return done(`見舞金を損失の ${Math.round(y.mult * 100)}% に`);
    case 'fund': y.memberShare = r2(Math.min(0.8, y.memberShare + 0.1)); return done(`組合員の取り分を ${Math.round(y.memberShare * 100)}% に`);
    case 'pact': y.mult = r2(y.mult + 0.05); return done(`満期の上乗せを ${Math.round((y.mult - 1) * 100)}% に`);
  }
}
function revise(x: Ctx, plot: Plot, r: { contract: Contract; what: string }, why: string) {
  plot.contract = r.contract; plot.hurt = null; plot.deployedOn = x.s.turn; plot.slow = 0;
  if (plot.share) plot.share.rate = r.contract.payout.memberShare;
  x.ev.push({ t: 'patched', plot: plot.id, version: r.contract.version, what: r.what });
  news(x, `${nameOf(plot.owner!)}が${why}「${r.contract.sign}」を v${r.contract.version} に改定。${r.what}。`, 'plain', plot.id);
}
/** 取引が終わるたびに、痛手を負った AI オーナーがその場で条件を塞ぐ（1日1回まで） */
export function react(x: Ctx) {
  for (const p of x.s.plots) {
    const h = p.hurt;
    p.hurt = null;
    if (!h || !p.owner || !isAi(p.owner) || !p.contract || h.amount < 100 || p.deployedOn === x.s.turn) continue;
    revise(x, p, patch(p.contract, h), '慌てて');
  }
}

// ── 街を歩く ───────────────────────────────────
const TASTE: Record<Archetype, Record<string, number>> = {
  shark: { casino: 0.8, insurance: 0.5, relief: 0.3, fund: 0.1, pact: 0.2, loan: 0 },
  roller: { casino: 1.6, insurance: 0.6, relief: 0.5, fund: 0.1, pact: 0.05, loan: 0 },
  insurer: { casino: 0.8, insurance: 0.9, relief: 0.4, fund: 0.3, pact: 0.3, loan: 0 },
  arb: { casino: 0.5, insurance: 0.2, relief: 0.2, fund: 0.05, pact: 0.2, loan: 0 },
  cartel: { casino: 0.9, insurance: 0.8, relief: 0.4, fund: 1.3, pact: 0.4, loan: 0 },
};
/** ふらりと入る店の選ばれやすさ。VIP は3倍、煽り文句で最大1.45倍、悪名で下がる */
export function appeal(x: { s: Ctx['s'] }, plot: Plot, who: AiId): number {
  const c = plot.contract!, k = kindOf(c), q = c.condition;
  let w = TASTE[RESIDENTS[who].kind][k]! * (isVip(plot.id) ? BAL.vipTraffic : 1) * (1 + hypeOf(c.sign) * 0.15) * (1 - actor(x.s, plot.owner!).notoriety / 160);
  if (k === 'casino' && q.t === 'chance') w *= clamp((q.p * c.payout.mult * (1 - c.payout.ownerCut) - 0.35) * 1.8, 0.05, 1.5);
  if (c.call?.holder === 'guest' && callable(x.s.plots[c.call.plot])) w *= 1.35;
  if (k === 'insurance' || k === 'relief') w *= clamp(c.payout.mult, 0.2, 1.4) * clamp(60 / Math.max(20, c.entry.max), 0.2, 1.5);
  return w;
}
function stroll(x: Ctx, id: AiId) {
  const s = x.s, me = actor(s, id);
  const spare = me.cash - rentTotal(s, id) * 1.2;
  if (spare < 20) return;
  const open = s.plots.filter((p) => p.contract && p.owner && p.owner !== id);
  const plot = weighted(s, open, (p) => (refusal(s, id, { plot: p.id, stake: p.contract!.entry.min }) ? 0 : appeal(x, p, id)));
  if (!plot) return;
  const c = plot.contract!;
  const want = ten(clamp(spare * (0.12 + rnd(s) * 0.25), 20, 220));
  const stake = clamp(want, c.entry.min, Math.min(c.entry.max, Math.max(c.entry.min, spare)));
  if (stake > spare) return;
  go(x, id, [{ plot: plot.id, stake: Math.round(stake) }]);
}

const GREED: Record<Archetype, { tries: number; pairs: boolean; depth?: number; p: number; fear: number; least: number }> = {
  arb: { tries: 3, pairs: true, depth: 4, p: 1, fear: 0.25, least: 20 },
  roller: { tries: 1, pairs: false, p: 0.9, fear: 0.02, least: 0 },
  shark: { tries: 1, pairs: true, depth: 3, p: 0.4, fear: 0.3, least: 30 },
  insurer: { tries: 1, pairs: false, p: 0.15, fear: 0.5, least: 20 },
  cartel: { tries: 1, pairs: true, p: 0.25, fear: 0.4, least: 25 },
};
function attack(x: Ctx, id: AiId) {
  const s = x.s, g = GREED[RESIDENTS[id].kind];
  if (!chance(s, g.p)) return;
  for (let i = 0; i < g.tries; i++) {
    const best = opportunities(s, id, { pairs: g.pairs, depth: g.depth })
      .map((o) => ({ o, v: o.ev - g.fear * Math.max(0, -o.worst) - promise(x, id, o.steps) }))
      .sort((a, b) => b.v - a.v)[0];
    if (!best || best.v < g.least) return;
    go(x, id, best.o.steps);
  }
}
/** 不戦条約の相手を攻撃すると失う額 */
function promise(x: Ctx, id: ActorId, steps: Step[]): number {
  let n = 0;
  for (const p of x.s.positions) {
    if (p.contract.crossPlot?.on !== 'breach') continue;
    const other = p.holder === id ? x.s.plots[p.plot]!.owner : x.s.plots[p.plot]!.owner === id ? p.holder : null;
    if (other && steps.some((st) => x.s.plots[st.plot]!.owner === other)) n += p.stake;
  }
  return n;
}
function borrow(x: Ctx, id: AiId) {
  const s = x.s, me = actor(s, id);
  if (s.turn > BAL.lastTurn - 2) return;
  const need = rentTotal(s, id) * 2 + s.loans.reduce((n, l) => n + (l.borrower === id && l.dueTurn <= s.turn + 1 ? l.due : 0), 0);
  // 賭博王とカルテルは、困っていなくても勝負の元手を借りに行く
  const itch = (RESIDENTS[id].kind === 'roller' || RESIDENTS[id].kind === 'cartel') && me.cash < 700 && !s.loans.some((l) => l.borrower === id) && chance(s, 0.35);
  if ((me.cash >= need && !itch) || !plotsOf(s, id).length) return;
  const shop = s.plots.filter((p) => p.contract?.debt && refusal(s, id, { plot: p.id, stake: p.contract.entry.min }) === null)
    .sort((a, b) => a.contract!.debt!.interest - b.contract!.debt!.interest)[0];
  if (!shop) return;
  const d = shop.contract!.debt!;
  go(x, id, [{ plot: shop.id, stake: shop.contract!.entry.min }]);
  news(x, `${itch ? '勝負に出たい' : '金に困った'}${nameOf(id)}、${nameOf(shop.owner!)}から ${d.principal} CR を借りる。${d.term}日で利息 ${Math.round(d.interest * 100)}%。`, 'plain', shop.id);
}

/**
 * 朝の支度。開店も改定も朝にまとめて起きるので、新しい穴はまずプレイヤーの目に触れ、
 * 夜になると AI 同士の奪い合いになる
 */
export function openShops(x: Ctx) {
  const s = x.s;
  for (const p of s.plots) {
    if (!p.owner || !isAi(p.owner)) continue;
    if (!p.contract) {
      p.contract = design(x, p.owner, p); p.deployedOn = 0; p.slow = 0;
      if (kindOf(p.contract) === 'casino' && chance(s, BAL.lean)) attach(x, p.owner, p);
      if (p.share && p.contract.entry.to === 'pool') p.share.rate = p.contract.payout.memberShare;
      news(x, `${nameOf(p.owner)}が${address(p.id)}に「${p.contract.sign}」を開店。${p.contract.call ? `${address(p.contract.call.plot)}の契約を組み込んでいる。` : ''}`, 'plain', p.id);
    } else if (p.contract.call && !callable(s.plots[p.contract.call.plot])) {
      const n = structuredClone(p.contract), to = lean(x, p.owner, p);
      n.call = to; n.version++;
      revise(x, p, { contract: n, what: to ? `組み込み先を${address(to.plot)}に付け替え` : '消えた組み込みを外した' }, '寄りかかる先を失い、');
    } else if (p.slow >= 2 && chance(s, 0.6)) {
      const tie = kindOf(p.contract) === 'casino' && !p.contract.call && chance(s, BAL.lean) ? lean(x, p.owner, p) : null;
      if (tie) revise(x, p, { contract: { ...structuredClone(p.contract), call: tie, version: p.contract.version + 1 }, what: `${address(tie.plot)}の契約を${tie.holder === 'guest' ? '客へのおまけに' : '後ろ盾に'}組み込み` }, '客を呼ぼうと');
      else revise(x, p, sweeten(p.contract), '客を呼ぼうと');
    }
  }
  // 街に保険があるほど連結の余地が生まれる。毎朝、欲を出した店が目玉を打つ
  const able = shuffle(s, s.plots.filter((p) => p.owner && isAi(p.owner) && p.contract && p.pool === 0 && actor(s, p.owner).cash >= 200));
  const covers = (p: Plot) => p.contract!.payout.basis === 'loss';
  const first = chance(s, BAL.promoCover) ? able.find(covers) ?? able.find((p) => RESIDENTS[p.owner as AiId].kind === 'insurer') ?? able[0] : undefined;
  if (first) promote(x, first, true);
  const part = first && chance(s, BAL.promoPart) ? able.find((p) => p !== first && p.contract!.crossPlot?.on === 'broke') ?? able.find((p) => p !== first && !covers(p) && kindOf(p.contract!) !== 'casino') : undefined;
  if (part) promote(x, part, false, true);
  const second = able.find((p) => p !== first && p !== part && !covers(p));
  if (second && chance(s, BAL.promoOther)) promote(x, second, false);
}
/** 本日の目玉。客寄せのために、採算を忘れた条件を出す */
function promote(x: Ctx, p: Plot, cover: boolean, part = false) {
  const s = x.s, cash = actor(s, p.owner!).cash, c = structuredClone(p.contract!), y = c.payout, k = kindOf(c);
  const cap = ten(chance(s, BAL.rash) ? clamp(cash * 1.4, 200, 900) : clamp(cash * 0.7, 150, 250 + s.turn * 25));
  let n: Contract, what: string;
  if (part) {
    n = c.crossPlot?.on === 'broke' ? c : crash(pick(s, ['緊急予報 次はどこが潰れる', '他人の破滅で一杯どうぞ']), 20, ten(clamp(cash * 0.2, 40, 140)), 3, 1);
    n.payout.mult = Math.max(n.payout.mult, pick(s, [2.5, 3, 3.5])); n.entry.max = Math.max(n.entry.max, ten(clamp(cash * 0.2, 40, 140))); n.condition = { t: 'always' };
    what = `今日どこかが破綻すれば掛金の ${n.payout.mult} 倍`;
  } else if (cover && y.basis !== 'loss') {
    n = insurance(pick(s, ['本日限り！負けたら全額返金', '転ばぬ先の杖 特別版']), ten(25 + rnd(s) * 25), pick(s, [0.9, 1, 1.1]), cap, chance(s, 0.5), chance(s, 0.4) ? { t: 'notorietyMax', max: 30 } : { t: 'always' }); what = `保険屋に業態転換。損失の ${Math.round(n.payout.mult * 100)}% を補償`;
  } else if (y.basis === 'loss') {
    y.mult = pick(s, [0.9, 1, 1.1, 1.25]); y.cap = cap; c.condition = c.condition.t === 'lossToday' ? c.condition : chance(s, 0.5) ? { t: 'notorietyMax', max: 30 } : { t: 'always' };
    c.entry.min = c.entry.max = Math.min(c.entry.max, 40);
    if (c.crossPlot) c.crossPlot.excludeOwn = chance(s, 0.5);
    n = c; what = `補償を ${Math.round(y.mult * 100)}%、上限 ${cap} CR に拡大`;
  } else if (k === 'casino' && c.condition.t === 'chance') {
    const p0 = c.condition.p < 0.08 ? 0.12 : c.condition.p;
    c.condition.p = p0; y.mult = Math.round(((1.01 + rnd(s) * 0.12) / p0) * 10) / 10; c.entry.max = Math.max(c.entry.min, ten(clamp((cash * 0.8) / y.mult, 60, 150 + s.turn * 20)));
    n = c; what = `倍率を ${y.mult} 倍に引き上げ`;
  } else if (k === 'loan') {
    c.debt!.principal = ten(clamp(cash * 0.35, 100, 350)); c.collateral = null; c.condition = { t: 'always' };
    n = c; what = `担保なしで ${c.debt!.principal} CR を貸し出し`;
  } else if (c.crossPlot?.on === 'broke') { y.mult = 4; c.crossPlot.term = 3; n = c; what = '破綻が出れば 4 倍、3日間有効'; }
  else return;
  p.contract = { ...n, version: p.contract!.version + 1 }; p.slow = 0;
  x.ev.push({ t: 'patched', plot: p.id, version: p.contract.version, what });
  news(x, `【本日の目玉】${address(p.id)}「${p.contract.sign}」が大盤振る舞い。${what}。`, 'good', p.id);
}

/** 1日ぶんの行動 */
export function live(x: Ctx, id: AiId) {
  const s = x.s, me = actor(s, id), homes = plotsOf(s, id);
  if (homes.length || me.cash >= 30) me.cash += homes.length ? BAL.wage : Math.round(BAL.wage / 2);
  borrow(x, id);
  attack(x, id);
  for (let i = 0; i < BAL.visits; i++) stroll(x, id);
}
export const order = (x: Ctx) => shuffle(x.s, AI_IDS);

// ── 取引と、その報道 ───────────────────────────────
/** 取引を1件通し、目立つ結果だけを記事にして、痛手を負った店に条件を直させる */
export function go(x: Ctx, who: ActorId, steps: Step[]) {
  const s = x.s, from = x.ev.length, before = actor(s, who).cash;
  const names = steps.map((st) => ({ sign: s.plots[st.plot]!.contract?.sign ?? '', owner: s.plots[st.plot]!.owner, plot: st.plot }));
  const lent = steps.some((st) => s.plots[st.plot]!.contract?.debt);
  transact(x, who, steps);
  const ev = x.ev.slice(from), net = actor(s, who).cash - before;
  const claims = ev.filter((e) => e.t === 'claim' && e.who === who), roll = ev.find((e) => e.t === 'roll'), seized = ev.filter((e) => e.t === 'seized');
  if (net >= 120 && !lent) actor(s, who).notoriety = clamp(actor(s, who).notoriety + 5, 0, 100);
  const me = nameOf(who), a = names[0]!, b = names[1], all = names.map((n) => `「${n.sign}」`).join(names.length > 2 ? '→' : 'と');
  if (b && names.some((n) => n.owner === who) && claims.length) news(x, `【自作自演】${me}が自分の「${names.find((n) => n.owner === who)!.sign}」でわざと負け、${nameOf(names.find((n) => n.owner !== who)?.owner ?? who)}から ${Math.max(0, net)} CR を抜いた。`, 'hot', a.plot);
  else if (b && claims.length && net > 0) news(x, `【裁定】${me}、${all}を連結。負けたのに ${net} CR の儲け。`, 'hot', a.plot);
  else if (roll?.t === 'roll' && roll.win && net >= 150) news(x, `【大勝】${me}が「${s.plots[roll.plot]!.contract?.sign ?? names.find((n) => n.plot === roll.plot)?.sign}」で ${net} CR の勝ち。`, 'hot', roll.plot);
  else if (claims.length && net >= 120) news(x, `${me}、「${a.sign}」から ${net} CR を引き出す。`, 'hot', a.plot);
  else if (who === 'you' && !lent) news(x, `あなたの取引：${net >= 0 ? '+' : ''}${net} CR。`, net >= 0 ? 'good' : 'plain', a.plot);
  if (who === 'you') x.ev.push({ t: 'net', amount: net });
  // 組み込んだ保険が倒れ、寄りかかっていた店まで落ちたとき
  for (const e of ev) if (e.t === 'call' && !e.why && [e.from, e.plot].every((p) => seized.some((z) => z.t === 'seized' && z.plot === p))) news(x, `【共倒れ】${address(e.plot)}に寄りかかっていた${address(e.from)}も、同じ取引で落ちた。`, 'hot', e.from);
  if (seized.length > 1) news(x, `【連鎖】1件の取引で ${seized.length} 区画が同時に破綻した。`, 'hot');
  react(x);
}
