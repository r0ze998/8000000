/** 自動の店主。釣り合いの確認とテストに使う。出来の数字は、手の丁寧さに応じて直接決める。賭けどころごとに、方針を変えられる */
import { FINISHES, FRAIL, FORMS, HEIR, heirAsks, isHeir, ORIGIN_RATE, bidRate, READS, ROWS, TIERS, UPGRADES, VOWS, apply, canRush, canTag, caseOf, costOf, createGame, daysToDry, dueTonight, eyedBy, feeOf, finishValue, gather, handsOf, itemOf, kindOf, kuraReady, loanOn, nowOf, onShelf, owedOf, proofOf, redeemOf, nerveOf, rungPrice, SAYS, shelfSize, stirOf, wantsBright, willOf, workable, worthOf, type Command, type Visit, type Craft, type FinishId, type GameState, type Grace, type Item, type Kind, type Offer, type Order, type Origin, type Temper, type Tier, type UpgradeId, type Vow, type Way } from './index';
import { int, type HasRng } from './rng';
import { RARE_RATE, STRICT } from './score';

export type Hand = 'careful' | 'plain' | 'rough' | 'idle';
/** 賭けどころごとの方針。smart は、そのつど見えている手がかりから選ぶ */
export interface Plan {
  /** 手の出来（0〜100） */ skill: number; /** 手がかりを読み取る確かさ（0〜1） */ read: number;
  look: 'none' | 'one' | 'both' | 'smart'; vow: Vow | 'smart'; rush: boolean | 'smart'; finish: FinishId | 'suits' | 'smart'; tier: Tier | 'top' | 'smart'; deal: /** 言い値で・一段だけ・帰るまで・相手にしない・読む */ 'take' | 'once' | 'ask' | 'none' | 'smart'; debt: 'pay' | 'early' | 'wait'; up: boolean | readonly UpgradeId[]; keep: boolean; temper?: Temper; /** お代の負け方。four は、屏風のほかの四話だけ頂かない */ grace?: Grace | 'four'; /** 先代の茶碗 */ heir?: 'smart' | 'always' | 'never'; /** 直した茶碗の行き先 */ fate?: 'sell' | 'keep' | 'show';
}
const SMART: Plan = { skill: 92, read: 1, look: 'smart', vow: 'smart', rush: 'smart', finish: 'smart', tier: 'smart', deal: 'smart', debt: 'early', up: true, keep: true };
/** 丁寧・ふつう・雑。ふつうの店主は手がかりを三つに二つしか読まず、賭けには出ない */
export const PLANS: Record<Exclude<Hand, 'idle'>, Plan> = {
  careful: SMART,
  plain: { ...SMART, skill: 80, read: 0.67, look: 'one', vow: 'usual', rush: false, finish: 'suits', tier: 'fair', deal: 'take', debt: 'pay', keep: false },
  rough: { ...SMART, skill: 56, read: 0, look: 'none', vow: 'usual', rush: false, finish: 'suits', tier: 'fair', deal: 'take', debt: 'pay', keep: false },
};
/** 手触りだけを良くする筆と刷毛は、ここでは効き目を測れないので、買わない */
const WISH: UpgradeId[] = ['furin', 'andon', 'gold', 'loupe', 'furo', 'shelf'];
/** 帰られた品が、あとで取り戻せる割合と、次の段の先まで見込む欲 */
const LATER = 0.7, AHEAD = 2.2;
const STAKE: readonly Tier[] = ['fair', 'bold', 'collector'];

export function playRun(seed: number, how: Hand | Plan): { state: GameState; commands: Command[]; log: { grade: Record<string, number>; vows: Record<Vow, number>; kept: number; deals: number; won: number; late: number; pawn: number; heir: string; clear: number } } {
  const p: Plan = typeof how === 'object' ? how : how === 'idle' ? PLANS.rough : PLANS[how], idle = how === 'idle', wise = p.read >= 1;
  let s = createGame(seed, p.temper);
  /** S と A に届く線。名工の構えでは高くなる */
  const S_AT = 90 + (p.temper?.hand === 'hard' ? STRICT.S : 0), A_AT = 77 + (p.temper?.hand === 'hard' ? STRICT.A : 0);
  const commands: Command[] = [], r: HasRng = { rng: seed * 7 + 3 }, log = { grade: { S: 0, A: 0, B: 0, C: 0 } as Record<string, number>, vows: { safe: 0, usual: 0, neat: 0, vow: 0 }, kept: 0, deals: 0, won: 0, late: 0, pawn: 0, heir: 'none', clear: 0 };
  const send = (c: Command) => { const o = apply(s, c); if (!o.error) { s = o.state; commands.push(c); for (const e of o.events) { if (e.t === 'finished') { const i = itemOf(s, e.item); if (i && !i.home) log.grade[i.result!.grade]!++; } } } return !o.error; };
  const cap = (n: number) => Math.max(0, Math.min(100, n)), sees = () => int(r, 0, 99) < p.read * 100;
  /** 得手不得手。店主ごとに違い、本人は知っている */
  const knack = Object.fromEntries((['ceramic', 'scroll', 'lacquer', 'metal', 'screen'] as const).map((k) => [k, int(r, -5, 5)])) as Record<Kind, number>;
  /** 人の手は、品ごとにも、工程ごとにもぶれる */
  const mood = new Map<number, number>(), craft = (id: number): Craft => { if (!mood.has(id)) mood.set(id, int(r, -6, 5)); const b = p.skill + knack[kindOf(itemOf(s, id)!.form)] + mood.get(id)!; return { clean: cap(b + int(r, -8, 8)), precise: cap(b + int(r, -12, 8)), patina: cap(b + int(r, -8, 8)) }; };
  /** いまの手と見立てから、S に届く見込み */
  const hope = (i: Item, story: boolean) => { const done = Object.keys(i.marks).length, hand = done ? (() => { const c = gather(i.form, i.marks); return (c.clean + c.precise + c.patina) / 3; })() : 100 - (101 - p.skill - knack[kindOf(i.form)]) * FRAIL[i.frail].bite; const ins = 40 + 60 * p.read, t = (hand * 0.8 + (story ? 96 : 100) * 0.2) * 0.88 + ins * 0.12; return t; };
  const odds = (t: number, at: number, wide: number) => 1 / (1 + Math.exp(-(t - at) / wide));
  const belief = (o: Offer): Record<Origin, number> => {
    const f = o.rare ? 0.42 : s.day <= 2 ? 0.24 : 0.12, b: Record<Origin, number> = { true: 0.76 - f, copy: 0.24, fake: f }, q = proofOf('origin', o.truth, o.seed);
    if (o.seen.includes('origin')) b[READS.origin[q.eye]!] = 0; if (o.tried.includes('origin')) b[READS.origin[q.test]!] = 0;
    const n = b.true + b.copy + b.fake; for (const k of READS.origin) b[k] /= n; return b;
  };
  const worth = (o: Offer, b: Record<Origin, number>) => FORMS[o.form].value * (o.rare ? RARE_RATE : 1) * (b.true * (o.found ? 1.45 : 1) + b.copy * ORIGIN_RATE.copy + b.fake * ORIGIN_RATE.fake) * (p.skill >= 84 ? 1.12 : p.skill >= 70 ? 0.92 : 0.66);
  const spare = () => { const d = s.debt[0]; return d && d.day - s.day <= 2 ? owedOf(s, d) : 0; };
  const shop = () => {
    const room = () => workable(s).filter((i) => i.step === 0 && i.dry === null).length < handsOf(s) - 1, look = (o: Offer, full: boolean) => { send({ c: 'find', offer: o.id, what: 'origin' }); if (full) send({ c: 'test', offer: o.id, row: 'origin' }); };
    const order = p.look === 'smart' ? [...s.offers].sort((a, b) => FORMS[b.form].value * (b.rare ? 2 : 1) - FORMS[a.form].value * (a.rare ? 2 : 1)) : s.offers;
    for (const { id } of order) {
      if (!room()) break; const at = () => s.offers.find((q) => q.id === id)!;
      if (p.look === 'one' && int(r, 0, 1)) look(at(), false); if (p.look === 'both') look(at(), true); if (p.look === 'smart') { look(at(), false); const b = belief(at()); if (Math.max(b.true, b.copy, b.fake) < 0.85) send({ c: 'test', offer: id, row: 'origin' }); }
      const b = belief(at()), o = at(), sure = b.true > 0.99 ? null : b.copy >= b.fake ? 'copy' as const : 'fake' as const, seen = o.seen.includes('origin') || o.tried.includes('origin');
      // 言い当てるか、少し負けてもらうか、外すくらいなら黙って買うか
      if (sure && seen && b[sure] >= (p.look === 'smart' ? 0.6 : 0.5)) send({ c: 'haggle', offer: id, claim: sure }); else send({ c: 'plead', offer: id });
      const q = at(); if (q.talk === 'lost') continue; const w = worth(q, q.talk === 'won' ? { true: 0, copy: sure === 'copy' ? 1 : 0, fake: sure === 'fake' ? 1 : 0 } : belief(q));
      if (q.price < Math.min((s.yen - spare()) * 0.75, w * 0.68)) send({ c: 'buy', offer: id });
    }
  };
  /** 乾きに要る日数。二度目は、半ば乾いた所から始まる */
  const wait = (i: Item) => { const a = daysToDry({ form: i.form, dry: 0 }, s.day); return kindOf(i.form) === 'ceramic' ? a + daysToDry({ form: i.form, dry: 1 }, s.day + a) : a; };
  const vowOf = (o: Order, i: Item): Vow => { if (p.vow !== 'smart') return p.vow; const t = hope(i, !!o.story), pS = odds(t, S_AT, 1.6), pA = odds(t, A_AT, 1.6) - pS, pB = Math.max(0, 1 - pS - pA), ev = (v: Vow) => pS * feeOf({ fee: 1000, vow: v }, 'S', 0, Math.max(90, t)) + pA * feeOf({ fee: 1000, vow: v }, 'A') + pB * feeOf({ fee: 1000, vow: v }, t < 60 ? 'C' : 'B'); const fame = (v: Vow) => 12 * (pS * VOWS[v].rep.S + pA * VOWS[v].rep.A + pB * VOWS[v].rep[t < 60 ? 'C' : 'B']); return SAYS.reduce((a, v) => (ev(v) + fame(v) > ev(a) + fame(a) ? v : a)); };
  const pickFinish = (i: Item, o: Order | undefined, best: Way | null): FinishId => {
    const all = FINISHES[kindOf(i.form)], free = all.find((f) => !costOf(s, f))!; let w: FinishId = free;
    if (best && best !== 'leave' && sees()) w = best; else if (o) w = sees() ? o.want : all[int(r, 0, all.length - 1)]!; else if (p.finish === 'suits') w = FORMS[i.form].suits; else if (p.finish !== 'smart') w = all.includes(p.finish) ? p.finish : FORMS[i.form].suits;
    else { const gain = (f: FinishId) => { const t = hope(i, false) - (f === FORMS[i.form].suits ? 0 : 3.5), pS = odds(t, S_AT, 1.6), pA = odds(t, A_AT, 1.6) - pS; return FORMS[i.form].value * (f === 'tomo' ? 1.07 : 1) * (i.truth.origin === 'true' ? 1 : f === 'yobi' ? 0.7 : 0.45) * (pS * worthOf('S', t) * finishValue(f, 'S') + pA * worthOf('A', t) * finishValue(f, 'A') + (1 - pS - pA) * worthOf('B', t) * finishValue(f, 'B')) - costOf(s, f); }; w = all.reduce((a, f) => (gain(f) > gain(a) ? f : a)); }
    return costOf(s, w) <= s.yen ? w : free;
  };
  const retag = () => {
    for (const i of onShelf(s)) {
      let t: Tier = 'fair'; const can = STAKE.filter((k) => canTag(i, k));
      if (p.tier === 'top') t = can.at(-1)!; else if (p.tier !== 'smart') t = can.includes(p.tier) ? p.tier : 'fair';
      else { const who = s.coming.filter((g) => g.known && eyedBy(s, g)?.id === i.id), left = s.day >= 9 || s.yen < spare() ? 0.55 : 0.85;
        // 見えている客ごとに、買う・迷う・遠いを数えて、いちばん得になりそうな札を選ぶ。見送られれば、次は一段下からになる
        const gain = (k: Tier, n = 0): number => { if (n >= who.length) return who.length ? left * (k === 'fair' ? 0.9 : TIERS[STAKE[STAKE.indexOf(k) - 1]!].rate * 0.9) : left * (0.5 * TIERS[k].rate + (k === 'fair' ? 0.3 : 0.45)); const g = who[n]!, w = willOf(s.rep, g, i), st = stirOf(w, k); if (st === 'buy') return TIERS[k].rate; const low = k === 'fair' ? k : STAKE[STAKE.indexOf(k) - 1]!; if (st === 'far') return gain(low, n + 1);
          const ask = TIERS[k].rate, bid = bidRate(w, k); return bid + (ask - bid) * 0.22; }; // 粘って取れるのは、ならせば二割ほど
        t = can.reduce((a, k) => (gain(k) > gain(a) ? k : a), 'fair' as Tier); }
      send({ c: 'shelve', item: i.id, tier: t });
    }
  };
  /** もう一段上げるか。残る見込みと、帰られたときの痛手を比べる。次の段の先の得は、見込みの内で数える */
  const nerve = (v: Visit) => { const b = s.bond[v.client] ?? 0, seen = v.signs.slice(0, v.step + 1), it = itemOf(s, v.item)!, now = rungPrice(v, v.step), later = it.result!.value * (s.day >= 9 || s.yen < spare() ? 0.3 : LATER), q = nerveOf(v.client, v.mood, b, seen); return q * (rungPrice(v, v.step + 1) - now) * AHEAD > (1 - q) * Math.max(0, now - later); };
  const evening = () => {
    for (let n = 0; n < 9; n++) {
      const k = s.visits.length - 1, at = () => s.visits[k]!;
      if (k >= 0 && at().bid !== null && !at().bought && !at().left && p.deal !== 'none') {
        const push = () => (p.deal === 'smart' ? nerve(at()) : p.deal === 'ask' ? true : p.deal === 'once' && at().step === 0); let pushed = false;
        while (!at().bought && !at().left && push()) { pushed = true; if (!send({ c: 'bargain', visit: k, how: 'push' })) break; }
        if (pushed) { log.deals++; if (!at().left) log.won++; }
        if (!at().bought && !at().left) send({ c: 'bargain', visit: k, how: 'take' });
      }
      const was = s.visits.length; send({ c: 'guest' }); if (s.visits.length === was) break;
    }
  };
  const books = () => {
    const d = s.debt[0];
    if (d && dueTonight(s)) { if (p.debt !== 'wait') { for (let n = 0; n < 6 && s.yen < owedOf(s, d); n++) { const lack = owedOf(s, d) - s.yen, u = [...s.upgrades].sort((a, b) => loanOn(a) - loanOn(b)), x = u.find((k) => loanOn(k) >= lack) ?? u.at(-1); if (x) { log.pawn++; send({ c: 'pawn', upgrade: x }); } else if (s.vault[0]) { log.pawn++; send({ c: 'pawn', piece: s.vault[0].id }); } else break; } send({ c: 'pay' }); } if (s.debt[0] === d) { log.late++; send({ c: 'wait' }); } }
    else if (d && p.debt === 'early' && s.yen > owedOf(s, d) + 9000) send({ c: 'pay' });
    for (const x of [...s.pawned]) if (s.yen > redeemOf(s, x.loan) + 4000) send({ c: 'redeem', id: x.id });
    const u = (Array.isArray(p.up) ? p.up as UpgradeId[] : WISH).find((k) => !s.upgrades.includes(k) && !s.pawned.some((q) => q.upgrade === k)); // 次の払いの日までに入りそうな額を足しても、払いに届かなくなる買い物はしない
    const next = s.debt[0], ahead = !next || s.yen + (next.day - s.day) * (p.skill >= 86 ? 5000 : p.skill >= 78 ? 2600 : 1200) > owedOf(s, next) + (u ? UPGRADES[u].price : 0) + 3000;
    if (p.up && u && ahead && s.day < 8 && s.yen - spare() > UPGRADES[u].price + (WISH.indexOf(u) < 3 ? 7000 : 13000)) send({ c: 'upgrade', id: u });
  };
  for (let guard = 0; guard < 400 && !kuraReady(s); guard++) {
    if (!idle) {
      if (!log.clear && !s.debt.length) log.clear = s.day;
      if (s.phase === 'morning' && heirAsks(s) && p.heir !== 'never') { const t = (100 - (101 - p.skill - knack.ceramic) * FRAIL.frail.bite) * 0.704 + 17.6 + (40 + 60 * p.read) * 0.12, pS = odds(t, S_AT, 1.6), pA = odds(t, A_AT, 1.6) - pS; if ((p.heir === 'always' || pS * HEIR.worth.S + pA * HEIR.worth.A + (1 - pS - pA) * HEIR.worth.B > HEIR.down + HEIR.rest + (p.skill >= 86 ? 22000 : 12000)) && send({ c: 'heir', as: 'buy' })) log.heir = 'bought'; }
      if (s.phase === 'morning') shop();
      if (s.phase === 'noon') {
        for (const o of [...s.orders]) if (o.state === 'waiting') { const i = itemOf(s, o.item)!, w = i.worn; if (o.back !== null) send({ c: 'greet', order: o.id, as: p.read === 0 || w === 'use' || (w === 'tarnish' && !wantsBright(o.client)) ? 'leave' : 'care' }); else { const vow = vowOf(o, i), slack = o.due - 1 - s.day - wait(i); log.vows[vow]++; send({ c: 'answer', order: o.id, yes: true, vow, rush: (p.rush === 'smart' ? slack >= 0 && s.hands > 0 : p.rush) && canRush(o, i.form, s.day) }); } }
        for (const i0 of [...workable(s)].sort((a, b) => +isHeir(b) - +isHeir(a) || (b.order ?? 0) - (a.order ?? 0))) {
          const i = itemOf(s, i0.id)!; if (i.step === 0 && s.hands <= 0) continue;
          const o = s.orders.find((q) => q.id === i.order), best = o?.story ? (Object.entries(caseOf(s.keeps, o.story).ends) as [Way, { taste: number }][]).sort((a, b) => b[1].taste - a[1].taste)[0]![0] : null;
          if (!i.home && i.step === 0) for (const row of ROWS) if (sees()) { send({ c: 'discover', item: i.id, what: row }); send({ c: 'test', item: i.id, row }); send({ c: 'read', item: i.id, row, as: i.truth[row] }); if (row === 'past' && i.truth.past === 'urushi') send({ c: 'old', item: i.id, as: 'keep' }); }
          if (best === 'leave' && o && o.vow !== 'vow' && wise && send({ c: 'leave', order: o.id })) continue;
          let finish: FinishId | undefined;
          // 乾くまで待つ。雑な店主と、期日の迫った品だけは、待たずに続ける
          for (let step = nowOf(i); step; step = itemOf(s, i.id)?.result ? null : nowOf(itemOf(s, i.id)!)) { const now = itemOf(s, i.id)!; if (now.dry !== null && p.read > 0 && !(o && o.due <= s.day)) break; finish = now.finish ?? pickFinish(now, o, best); if (!send({ c: 'work', item: i.id, step, marks: craft(i.id), finish, mask: '' })) break; }
          if (!itemOf(s, i.id)?.result) continue;
          if (o) send({ c: 'deliver', order: o.id, grace: p.grace === 'four' ? (o.story === 'byobu' ? 'full' : 'free') : p.grace });
          else if (isHeir(itemOf(s, i.id)!)) { log.heir = itemOf(s, i.id)!.result!.grade; send({ c: 'heir', as: p.fate ?? 'sell' }); }
          else if (p.keep && s.vault.length < 3 && s.yen > 15000 && itemOf(s, i.id)!.result!.value < 6000 && send({ c: 'store', item: i.id })) { log.kept++; continue; }
          else if (onShelf(s).length < shelfSize(s)) send({ c: 'shelve', item: i.id, tier: 'fair' });
        }
        retag();
      }
      if (s.phase === 'evening') evening();
      if (s.phase === 'night') books();
    }
    send({ c: 'next' });
  }
  return { state: s, commands, log };
}
/** 手持ち・設備・売れ残りから、残りの払いを引いた額 */
export const netOf = (s: GameState) => s.yen + s.items.reduce((a, i) => a + (i.order === null ? (i.result ? i.result.value * 0.75 : i.cost) : 0), 0) + s.vault.reduce((a, v) => a + v.value * 0.75, 0) + s.upgrades.reduce((a, u) => a + UPGRADES[u].price, 0) + s.pawned.reduce((a, p) => a + (p.upgrade ? UPGRADES[p.upgrade].price - p.loan * 1.1 : 0), 0) - s.debt.reduce((a, d) => a + d.yen, 0);
