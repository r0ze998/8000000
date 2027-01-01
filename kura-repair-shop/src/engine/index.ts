/** エンジンの入口。UI も自動プレイもここだけを使う */
import { LAST_DAY, dayOf } from './calendar';
import { ROWS } from './clues';
import { CLIENTS, CLIENT_IDS, FINISHES, FURO_BASE, FURO_MORE, FINE, FRAIL, RICH, FINISH_COST, FINISH_NAME, FINISH_STEP, FORMS, GOODS, MARK_BONUS, finishValue, RUSH_RATE, VOWS, bareLine, RENT, SHELF_BASE, SHELF_MORE, START_YEN, STEPS, TIERS, UPGRADES, kindOf, wantOf } from './data';
import { CLEARED, DEBTS, LATE_REP, LENDER, TILL, dueTonight, loanOn, owedOf, redeemOf } from './debt';
import { GRACE_NAME, GRACE_RATE, backOf, plightOf } from './grace';
import { HEIR, HEIR_PAST, heirAsks, heirNet, heirMorning, heirWorth, isHeir } from './heirloom';
import { canEnd } from './kitano';
import { BACK_AFTER, HOME, UNMENDED, vaultRank, wantsBright, wornOf } from './home';
import { chance, int, pick, shuffle, weighted } from './rng';
import { dryFrom, DRY_GAIN, DRY_NEED, EXTRAS, needOf, nowOf, restAfter, restKind, traceOf, vain } from './route';
import { RARE_RATE, appraise, gather, gradeOf, originRate, pardon, worthOf } from './score';
import { CASES, CASE_IDS } from './story';
import { RUNGS, bidRate, drawOf, mindOf, moodFor, signSeed, stirOf, willOf } from './temper';
import { endOf } from './turns';
import type { CaseId, Caller, ClientId, Command, Craft, Deal, Entry, FinishId, FormId, GameEvent, GameState, Grace, Grade, Item, L, Offer, Order, Outcome, Temper, Tier, Truth, Visit, Way } from './types';

export const STATE_VERSION = 8;
class UserError extends Error { constructor(readonly text: L) { super(text.ja); } }
const fail = (ja: string, en: string): never => { throw new UserError({ ja, en }); };
interface Ctx { s: GameState; ev: GameEvent[] }

export const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
const round = (n: number, to = 50) => Math.round(n / to) * to;
export const handsOf = (s: GameState) => 2 + (s.upgrades.includes('andon') ? 1 : 0);
/** 朝のうちに見極められる回数。市の日は多い */
export const eyesOf = (s: Pick<GameState, 'day' | 'upgrades' | 'temper'>) => (dayOf(s.day).fair ? 5 : 3) + (s.upgrades.includes('loupe') ? 2 : 0) + (s.temper.eye === 'easy' ? 2 : s.temper.eye === 'hard' ? -1 : 0);
/** 仕上げの材料代。掛けを払い終えた店には、粉が安く回る */
export const costOf = (s: Pick<GameState, 'debt'>, f: FinishId) => round(FINISH_COST[f] * (s.debt.length ? 1 : CLEARED), 10);
export const shelfSize = (s: GameState) => (s.upgrades.includes('shelf') ? SHELF_MORE : SHELF_BASE);
/** 漆風呂の枠と、いま入っている品 */
export const furoSize = (s: Pick<GameState, 'upgrades'>) => (s.upgrades.includes('furo') ? FURO_MORE : FURO_BASE);
export const inFuro = (s: Pick<GameState, 'items'>) => s.items.filter((i) => i.dry !== null && restKind(i.form) === 'urushi');
/** 今日の空で、乾くまであと何日か */
export function daysToDry(i: Pick<Item, 'form' | 'dry'>, day: number): number { let d = i.dry; if (d === null) return 0; let n = 0; while (d < DRY_NEED) { d += DRY_GAIN[restKind(i.form)][dayOf(day + n).weather]; n++; } return n; }
export const onShelf = (s: GameState) => s.items.filter((i) => i.shelf);
export const itemOf = (s: GameState, id: number) => s.items.find((i) => i.id === id);
export const orderOf = (s: GameState, id: number | null) => s.orders.find((o) => o.id === id);
/** 作業台に載せられる品。引き受けていない依頼品は含まない */
export const workable = (s: GameState) => s.items.filter((i) => !i.result && !i.shelf && (i.order === null || orderOf(s, i.order)?.state === 'open'));
export const titleOf = (i: { form: FormId; name: number }): L => {
  const f = FORMS[i.form], n = isHeir(i) ? HEIR.title : f.names[i.name % f.names.length]!;
  return { ja: `${f.label.ja} 銘「${n.ja}」`, en: `${f.label.en} "${n.en}"` };
};
/** 名札に書く値段 */
export const priceOf = (i: Item, tier: Tier) => round((i.result?.value ?? 0) * TIERS[tier].rate);
/** 出来ばえで増減した修理代 */
export const feeOf = (o: Pick<Order, 'fee' | 'vow'>, g: Grade, vault = 0, total = 90) => round(o.fee * (VOWS[o.vow].fee[g] + (g === 'S' && o.vow !== 'safe' ? Math.max(0, total - 90) * FINE : 0)) * (vaultRank(vault) >= 3 ? 1.1 : 1));
/** 納めたときに受け取る額。急ぎで請けて継ぎが甘ければ、上乗せは無しになる */
export const payOf = (s: Pick<GameState, 'vault'>, o: Order, i: Item) => (i.result ? round(feeOf(o, i.result.grade, s.vault.length, i.result.total) / (o.rush && i.result.flaws.includes('soft') ? RUSH_RATE * 1.15 : 1)) : o.vow === 'vow' ? 0 : round(o.fee * 0.3));
/** ここまでの手の出来。まだ何もしていなければ null */
export const soFar = (i: Pick<Item, 'form' | 'marks'>): number | null => { if (!Object.keys(i.marks).length) return null; const c = gather(i.form, i.marks); return Math.round((c.clean * 0.27 + c.precise * 0.28 + c.patina * 0.25) / 0.8); };
/** その仕上げを選んだとき、出来ごとにいくらになるか。素性は、店主の見立てに従う */
export const stakesOf = (s: Pick<GameState, 'vault' | 'upgrades'>, i: Item, f: FinishId, o?: Order): { grade: Grade; yen: number }[] => (['S', 'A', 'B'] as const).map((grade) => ({ grade, yen: o ? feeOf(o, grade, s.vault.length, 92) : isHeir(i) ? heirWorth(grade, 92) : round(FORMS[i.form].value * (i.rare ? RARE_RATE : 1) * worthOf(grade, 92) * originRate(i.read.origin ?? 'true', f) * finishValue(f, grade) * (i.found && (i.read.origin ?? 'true') === 'true' ? MARK_BONUS : 1) * (f === 'gold' && s.upgrades.includes('gold') ? RICH : 1)) }));
export const repOf = (o: Pick<Order, 'vow'>, g: Grade) => VOWS[o.vow].rep[g];
/** 急ぎを持ちかけられるか。乾きを待たない鉄には、急ぐ意味がない */
export const canRush = (o: Pick<Order, 'due' | 'back'>, form: FormId, day: number) => o.back === null && kindOf(form) !== 'metal' && o.due - 1 > day;
/** その値札に、品が見合っているか。強気は良以上の出来、コレクターは銘か名のある品の最上だけ */
export const merits = (i: Item, tier: Tier) => tier === 'fair' || (tier === 'bold' ? i.result?.grade === 'S' || i.result?.grade === 'A' : i.result?.grade === 'S' && (i.found || i.rare));
const RANK: Record<Tier, number> = { fair: 0, bold: 1, collector: 2 };
/** その札を付けられるか。見合う出来があり、前に見飽きられていないこと */
export const canTag = (i: Item, tier: Tier) => merits(i, tier) && (!i.cap || RANK[tier] <= RANK[i.cap]);

/** 素性は、市ごとに混ざり方が違う */
const truthOf = (s: GameState, fakes = 0.2): Truth => { const r = int(s, 0, 99) / 100; return { origin: r < fakes ? 'fake' : r < fakes + 0.24 ? 'copy' : 'true', cause: pick(s, ['blow', 'fire', 'time'] as const), past: pick(s, ['none', 'urushi', 'glue'] as const) }; };
const freshItem = (s: GameState, form: FormId, p: Partial<Item>): Item => ({
  id: s.nextId++, form, seed: int(s, 1, 1e6), name: int(s, 0, FORMS[form].names.length - 1), mark: chance(s, 0.35), found: false, truth: truthOf(s, 0), seen: [], tried: [], rare: false, read: {}, order: null, cost: 0,
  did: [], old: null, dry: null, soft: false, vain: false, home: false, worn: null, cap: null, frail: 'plain',
  step: 0, marks: {}, finish: null, mask: null, result: null, shelf: null, ...p,
});
const pay = (s: GameState, kind: Entry['kind'], label: L, yen: number) => { s.yen += yen; s.ledger.push({ kind, label, yen }); };

function morning(x: Ctx) {
  const { s } = x;
  s.phase = 'morning'; s.hands = handsOf(s); s.eyes = eyesOf(s); s.coming = []; s.visits = []; s.ledger = []; heirMorning(s);
  const fair = dayOf(s.day).fair, n = fair ? 5 : s.rep >= 25 ? 3 : 2;
  const forms = shuffle(s, GOODS).slice(0, n);
  // 初日は、種類の違う品が並ぶようにする
  if (s.day === 1) forms.splice(0, 5, 'shino', 'tetsubin', 'natsume', 'kenzan', 'sho');
  // 評判が届くと、名のある品が一つ混じる。値が張り、偽物も多い
  const star = s.rep >= 25 && chance(s, (fair ? 0.7 : 0.35) + (vaultRank(s.vault.length) >= 4 ? 0.3 : 0)) ? int(s, 0, n - 1) : -1;
  s.offers = forms.map((form, i): Offer => {
    const mark = chance(s, s.day === 1 && form === 'tetsubin' ? 1 : 0.38), rare = i === star, truth = truthOf(s, rare ? 0.42 : fair ? 0.24 : 0.12);
    if (s.day === 1) truth.origin = (['true', 'true', 'copy', 'fake', 'true'] as const)[i]!;
    return { id: s.nextId++, form, seed: int(s, 1, 1e6), name: int(s, 0, FORMS[form].names.length - 1), mark: mark || (truth.origin === 'fake' && chance(s, 0.6)), found: false, truth, seen: [], tried: [], rare, talk: null, price: round(FORMS[form].value * (rare ? RARE_RATE : 1) * (0.44 + int(s, 0, 20) / 100)), sold: false };
  });
}
const place = (s: GameState, it: Item, o: Omit<Order, 'id' | 'item' | 'asked' | 'state' | 'back' | 'vow' | 'rush'> & { back?: number }) => { const id = s.nextId++; it.order = id; s.items.push(it); s.orders.push({ back: null, vow: 'usual', rush: false, ...o, id, item: it.id, asked: [], state: 'waiting' }); };
/** 今日、戸を叩く物語の客 */
function caseToday(s: GameState, /** 今日を逃すと来られない客だけ */ last = false): CaseId | null {
  return CASE_IDS.find((id) => { const c = CASES[id], n = c.needs; return (!last || s.day === c.until) && s.day >= c.from && s.day <= c.until && !s.orders.some((o) => o.story === id) && (n?.rep === undefined || s.rep >= n.rep) && (!n?.done || s.keeps.some((k) => k.story === n.done)); }) ?? null;
}
function callCase(s: GameState, last = false): boolean {
  const id = caseToday(s, last); if (!id) return false;
  const c = CASES[id];
  place(s, freshItem(s, c.form, { seed: c.seed, name: c.name, mark: false, truth: { ...c.truth }, frail: c.frail ?? 'plain' }), { story: id, client: c.client, want: FORMS[c.form].suits, fee: c.fee, due: Math.min(s.day + c.days, s.day >= LAST_DAY ? 99 : LAST_DAY) });
  return true;
}
function callClient(s: GameState) {
  const busy = new Set(s.orders.filter((o) => o.state === 'open' || o.state === 'waiting').map((o) => o.client));
  const free = CLIENT_IDS.filter((c) => CLIENTS[c].from <= s.day && !busy.has(c));
  const client = weighted(s, free, (c) => (s.orders.some((o) => o.client === c) ? 0.4 : 1) * Math.max(0.2, 1 + (CLIENTS[c].purse - 0.75) * s.rep / 40));
  if (!client) return;
  const forms = GOODS.filter((f) => CLIENTS[client].ask[kindOf(f)]), form = pick(s, forms);
  // 同じ頼みでも、品の強さは違う。脆い品は、手間のぶん高い
  const frail = pick(s, ['stout', 'plain', 'frail'] as const);
  place(s, freshItem(s, form, { mark: false, truth: truthOf(s, 0.06), frail }), { story: null, client, want: wantOf(client, form), fee: round(FORMS[form].value * (0.18 + int(s, 0, 7) / 100) * CLIENTS[client].purse * FRAIL[frail].fee), due: s.day + (kindOf(form) === 'ceramic' ? 4 : 2) });
}
/** 納めた品が、使われた姿で帰ってくる。一日に一つ。浮いた継ぎと燻んだ銀は必ず来て、ただ見せに来るのは一人一度だけ */
function callBack(s: GameState) {
  const busy = new Set(s.orders.filter((o) => o.state === 'open' || o.state === 'waiting').map((o) => o.client));
  // もう顔を見せた人の、変わりのない品は、控えを閉じる
  for (const k of s.sent) if (!k.back && wornOf(k) === 'use' && s.orders.some((o) => o.client === k.client && o.back !== null)) { k.back = true; k.mask = null; }
  const c = s.sent.find((k) => !k.back && s.day >= k.day + BACK_AFTER && !busy.has(k.client)); if (!c) return;
  const worn = wornOf(c); c.back = true;
  place(s, freshItem(s, c.form, { seed: c.seed, name: c.name, mark: false, truth: { ...c.truth }, read: { ...c.truth }, seen: [...ROWS], tried: [...ROWS], did: [...c.did], old: c.old, step: c.step, mask: c.mask, finish: c.finish, home: true, worn }), { back: c.id, story: null, client: c.client, want: c.finish, fee: worn === 'tarnish' ? 300 : 0, due: s.day + 2 });
  // 控えの絵は、品に渡したら要らない
  c.mask = null;
}
function noon(x: Ctx) {
  const { s } = x;
  s.phase = 'noon';
  callBack(s);
  const told = callCase(s); callCase(s, true);
  if (!told) callClient(s);
  else if (s.day > 1 && s.rep >= 14 && chance(s, 0.4)) callClient(s);
  invite(s);
}
/** 今夕来る人を決める。昼のうちに噂が届くが、終いの一人だけは、来るまで分からない */
function invite(s: GameState) {
  const n = s.day === LAST_DAY ? 0 : clamp(1 + Math.floor((s.rep + 8) / 20) + int(s, 0, 1) + (s.upgrades.includes('furin') ? 1 : 0) + (vaultRank(s.vault.length) >= 2 ? 1 : 0), 1, 6);
  s.coming = shuffle(s, CLIENT_IDS.filter((c) => CLIENTS[c].from <= s.day + 1)).slice(0, n).map((client, i, all): Caller => ({ client, mood: moodFor(s, s.day), known: all.length < 2 || i < all.length - 1 }));
}
/** その人が、まず目を留める品 */
export const eyedBy = (s: GameState, g: Pick<Caller, 'client' | 'mood'>): Item | undefined => onShelf(s).filter((i) => !s.spurned.some((q) => q.client === g.client && q.item === i.id)).sort((a, b) => drawOf(s.rep, g, b) - drawOf(s.rep, g, a) || a.id - b.id)[0];
/** 次の客を迎える。目を留める品がなければ、そのまま通り過ぎる */
function meet(x: Ctx) {
  const { s } = x;
  for (let g = s.coming.shift(); g; g = s.coming.shift()) {
    const it = eyedBy(s, g); if (!it) continue;
    const tier = it.shelf!.tier, ask = priceOf(it, tier), will = willOf(s.rep, g, it), stir = stirOf(will, tier), c = CLIENTS[g.client], say = signSeed(s);
    const bid = stir === 'torn' ? round((it.result!.value) * bidRate(will, tier)) : null;
    const mind = bid === null ? null : mindOf(s, g.client, g.mood, s.bond[g.client] ?? 0);
    const v: Visit = { client: g.client, mood: g.mood, item: it.id, ask, bought: stir === 'buy', bid, manner: mind?.signs[0] ?? null, say, step: 0, top: mind?.top ?? 0, signs: mind?.signs ?? [], left: false, line: stir === 'buy' ? (will >= TIERS[tier].rate + 0.3 ? CHEAP_LINE : c.buy) : bid ? BID_LINE : tier === 'fair' ? c.pass : pick(s, DEAR_LINES) };
    s.visits.push(v);
    if (v.bought) sell(x, it, ask); else if (bid === null) tire(it);
    return;
  }
}
/** 高い札で見送られた品は、次から一段下の札でしか見てもらえない */
function tire(i: Item) { const t = i.shelf?.tier; if (!t || t === 'fair') return; i.cap = t === 'collector' ? 'bold' : 'fair'; i.shelf = { ...i.shelf!, tier: i.cap }; }
/** 言い値のまま話が流れた */
function letGo(s: GameState) { const v = s.visits.at(-1); if (!v || v.bought || v.left || v.bid === null) return; v.left = true; const i = itemOf(s, v.item); if (i) tire(i); }
function evening(x: Ctx) {
  const { s } = x;
  s.phase = 'evening';
  // 返事をしないまま夕方になった依頼は、客が持ち帰る
  for (const o of s.orders) if (o.state === 'waiting') { const i = itemOf(s, o.item); if (o.back !== null && i) seeOff(x, o, i, 'leave'); else decline(s, o); }
  // 宵山の夜は、店を開け放って町を見に行く
  if (s.day === LAST_DAY) { s.coming = []; return; }
  meet(x);
}
/** 言い値への返事。その値で譲るか、もう一段上げるか。どこまで呑むかは、来たときに決まっている */
function deal(x: Ctx, v: Visit, i: Item, how: Deal) {
  const { s } = x, close = () => { v.bought = true; v.ask = rungPrice(v, v.step); v.line = CLIENTS[v.client].buy; sell(x, i, v.ask); };
  if (how === 'take') close();
  else if (v.step < v.top) { v.step++; v.manner = v.signs[v.step]!; if (v.step === RUNGS) close(); else { v.line = UP_LINES[(v.say + v.step) % UP_LINES.length]!; x.ev.push({ t: 'raised', visit: s.visits.indexOf(v), yen: rungPrice(v, v.step) }); return; } }
  else { v.left = true; v.line = pick(s, GONE_LINES); s.spurned.push({ client: v.client, item: i.id }); tire(i); }
  x.ev.push({ t: 'dealt', visit: s.visits.indexOf(v), won: v.bought, step: v.step });
}
/** その段の値。零段が言い値、終いの段が値札 */
export const rungPrice = (v: Pick<Visit, 'bid' | 'ask'>, k: number) => (k >= RUNGS ? v.ask : round((v.bid ?? v.ask) + ((v.ask - (v.bid ?? v.ask)) * k) / RUNGS, 10));
function sell(x: Ctx, it: Item, yen: number) {
  const { s } = x;
  it.shelf = null;
  s.stats.sold++; s.stats.best = Math.max(s.stats.best, yen);
  s.rep = clamp(s.rep + (it.result!.grade === 'S' ? 1 : 0), 0, 100);
  pay(s, 'sale', titleOf(it), yen);
  x.ev.push({ t: 'sold', item: it.id, yen });
}
const BID_LINE: L = { ja: 'ええ品やけど、もう少し、勉強してもらえませんやろか。', en: 'It is a fine piece. Could you come down just a little?' };
const CHEAP_LINE: L = { ja: 'えっ、このお値段でよろしいの。気の変わらんうちに、いただきます。', en: 'Oh! Only this much? I will take it before you change your mind.' };
const GONE_LINES: L[] = [{ ja: 'そうですか。……ほな、ご縁がなかったということで。', en: 'I see. ...Then it was not meant to be.' }, { ja: 'すんません、それやったら、また今度にします。', en: 'I am sorry. In that case, another time.' }];
const UP_LINES: L[] = [{ ja: '……よろし。それくらいやったら。', en: '...Very well. I can go that far.' }, { ja: 'かなんなあ。ほな、そこまでは出しましょ。', en: 'You drive a hard bargain. That much, then.' }, { ja: 'うーん……。まあ、ええ品やし。', en: 'Hmm... Well, it is a fine piece.' }];
const DEAR_LINES: L[] = [{ ja: 'うーん、ちょっとお高いなあ。', en: 'Hmm, a little dear for me.' }, { ja: 'この値ぇやったら、もう一段の仕上げが見たいな。', en: 'At that price, I would expect a finer finish.' }];

/** 縁を深める。離れることもある */
const tie = (s: GameState, c: ClientId, n: number) => { s.bond[c] = clamp((s.bond[c] ?? 0) + n, -3, 9); };
function decline(s: GameState, o: Order) { o.state = 'declined'; s.items = s.items.filter((i) => i.id !== o.item); }
function night(x: Ctx) {
  const { s } = x;
  s.phase = 'night';
  for (const o of s.orders) {
    if (o.state !== 'open' || o.due > s.day) continue;
    o.state = 'failed'; s.items = s.items.filter((i) => i.id !== o.item);
    s.rep = clamp(s.rep - 8, 0, 100); tie(s, o.client, -2);
    x.ev.push({ t: 'note', tone: 'bad', text: { ja: `${CLIENTS[o.client].name.ja}の依頼は、期日に間に合わなかった。`, en: `${CLIENTS[o.client].name.en}'s order missed its date.` } });
  }
  // 漆は湿り気で固まり、紙は晴れて乾く
  for (const i of s.items) if (i.dry !== null) { i.dry += DRY_GAIN[restKind(i.form)][dayOf(s.day).weather]; if (i.dry >= DRY_NEED) { i.dry = null; x.ev.push({ t: 'rest', item: i.id }); } }
  pay(s, 'rent', { ja: '店の掛かり', en: 'Shop upkeep' }, -Math.min(s.yen, RENT));
  s.items = s.items.filter((i) => !i.result || i.shelf || i.order === null || orderOf(s, i.order)?.state === 'open');
  // 売れた品は、帳面に残して片付ける
  const gone = new Set(s.visits.filter((v) => v.bought).map((v) => v.item));
  s.items = s.items.filter((i) => !gone.has(i.id));
  s.history.push({ day: s.day, yen: s.yen, rep: s.rep });
}

/** 店を継いだとき、漆風呂に残っていた皿。金まで蒔いてあり、あとは磨くだけ */
const LEFT: Craft = { clean: 90, precise: 90, patina: 94 };
function legacy(s: GameState): Item {
  const truth: Truth = { origin: 'true', cause: 'time', past: 'none' };
  return freshItem(s, 'imari', { seed: 1201, name: 0, mark: false, truth, read: { ...truth }, seen: [...ROWS], tried: [...ROWS], did: ['tome'], step: STEPS.ceramic.indexOf('migaki'), finish: 'gold', marks: { dust: LEFT, tome: LEFT, fit: LEFT, sabi: LEFT, togi: LEFT, urushi: LEFT, maki: LEFT } });
}
/** 値の話が通ったときの率。少し負けてもらう・写しと言い当てる・偽物と言い当てる */
export const HAGGLE = { soft: 0.9, copy: 0.55, fake: 0.2 } as const;
export const haggled = (price: number, how: keyof typeof HAGGLE) => round(price * HAGGLE[how]);
export const USUAL: Temper = { hand: 'usual', eye: 'usual', till: 'usual' };
export function createGame(seed: number, temper: Temper = USUAL): GameState {
  const s: GameState = {
    version: STATE_VERSION, seed: seed | 0, rng: seed | 0, day: 1, phase: 'morning', yen: START_YEN, rep: 0, hands: 2, eyes: 0, temper: { ...temper }, debt: DEBTS.map((d) => ({ ...d })), pawned: [], coming: [], spurned: [], items: [], offers: [], orders: [], visits: [], bond: {}, keeps: [], walked: [], upgrades: [],
    ledger: [], history: [], nextId: 1, stats: { repaired: 0, sold: 0, delivered: 0, best: 0, marks: 0, s: 0, back: 0 }, sent: [], vault: [], under: false, heir: { state: 'none', grade: null, old: null }, advised: false, opened: false,
  };
  s.items.push(legacy(s));
  morning({ s, ev: [] });
  return s;
}

/** ルーペで見つけた所を書き留める。初めてなら true */
function reveal(s: GameState, r: { mark: boolean; found: boolean; seen: Item['seen'] }, what: 'mark' | Item['seen'][number]): boolean {
  if (what === 'mark') { if (!r.mark || r.found) return false; r.found = true; s.stats.marks++; return true; }
  if (r.seen.includes(what)) return false;
  r.seen.push(what); return true;
}
/** ひと通り試したか、見たか。どちらかがあれば、帳面に書ける */
const looked = (r: Pick<Item, 'seen' | 'tried'>, row: Item['seen'][number]) => r.seen.includes(row) || r.tried.includes(row);
const allRead = (i: Item) => ROWS.every((k) => i.read[k] === i.truth[k]);
/** 品を客に渡す。代金・評判・縁が動き、物語の品は控えに残る */
function handOver(x: Ctx, o: Order, i: Item, way: Way, grace: Grace = 'full') {
  const { s } = x, g: Grade | null = i.result?.grade ?? null, back = i.result ? backOf(o.story, grace) : undefined, fee = round(payOf(s, o, i) * (back ? GRACE_RATE[grace] : 1)), rep = (g ? repOf(o, g) : o.vow === 'vow' ? -2 : 1) + (back?.rep ?? 0), end = o.story ? endOf(s.keeps, o.story, way) : null, c = CLIENTS[o.client];
  o.state = 'done'; s.items = s.items.filter((k) => k.id !== i.id);
  s.rep = clamp(s.rep + rep, 0, 100); s.stats.delivered++;
  const bond = (end?.bond ?? 0) + (g === 'S' ? 1 : g === 'C' ? -1 : 0) + (o.story && allRead(i) ? 1 : 0) + (back?.bond ?? 0); tie(s, o.client, bond);
  if (o.story) s.keeps.push({ story: o.story, way, grade: g, day: s.day, told: false, ...(i.result && plightOf(o.story) ? { grace } : {}), form: i.form, seed: i.seed, step: i.step, mask: i.mask, finish: i.finish, trace: traceOf(i) });
  if (i.result && o.story !== 'byobu') s.sent.push({ id: s.nextId++, story: o.story, client: o.client, form: i.form, seed: i.seed, name: i.name, step: i.step, mask: i.mask, finish: i.finish!, trace: traceOf(i), grade: i.result.grade, day: s.day, flaws: [...i.result.flaws], truth: { ...i.truth }, did: [...i.did], old: i.old, result: { ...i.result }, back: false });
  if (o.story === 'byobu' && i.seen.includes('past')) s.under = true;
  const d = s.debt.at(-1); if (back?.ease && d) d.yen = Math.max(0, d.yen - back.ease);
  pay(s, 'fee', { ja: `${c.name.ja} 修理代${back ? `（${GRACE_NAME[grace].ja}）` : ''}`, en: `Repair for ${c.name.en}${back ? ` (${GRACE_NAME[grace].en.toLowerCase()})` : ''}` }, fee);
  x.ev.push({ t: 'delivered', order: o.id, fee, rep, bond, way, ...(back ? { grace: back.line } : {}), line: g === 'C' ? c.meh : end ? end.line : g === null ? { ja: '……そうですか。では、このままで。', en: '...I see. As it is, then.' } : g === 'B' ? c.meh : c.thanks });
}
/** 帰ってきた品を、手入れして、あるいはそのまま渡す */
function seeOff(x: Ctx, o: Order, i: Item, as: 'care' | 'leave') {
  const { s } = x, h = HOME[o.client], cared = as === 'care', m = i.marks.care, neat = !!m && (m.clean + m.precise + m.patina) / 3 >= 72;
  const right = i.worn === 'open' ? cared && neat : i.worn === 'tarnish' ? cared === wantsBright(o.client) : true;
  const rep = i.worn === 'open' ? (right ? 3 : cared ? 1 : -3) : right ? 2 : 0, bond = right ? 1 : i.worn === 'open' && !cared ? -1 : 0, fee = cared && right ? o.fee : 0;
  o.state = 'done'; s.items = s.items.filter((k) => k.id !== i.id); s.rep = clamp(s.rep + rep, 0, 100); tie(s, o.client, bond); s.stats.back++;
  if (fee) pay(s, 'fee', { ja: `${CLIENTS[o.client].name.ja} 手入れ`, en: `Care for ${CLIENTS[o.client].name.en}` }, fee);
  x.ev.push({ t: 'delivered', order: o.id, fee, rep, bond, way: cared ? i.finish! : 'leave', line: right ? h.glad : i.worn === 'open' && !cared ? UNMENDED : h.sorry });
}
/** 品を見極めるたびに、朝の目が一つ減る */
function spend(s: GameState) { if (s.eyes <= 0) fail('今朝はもう、目が利かない。あとは勘で決める。', 'Your eye is spent for the morning. The rest is instinct.'); s.eyes--; }
/** 払いを待ってもらう。次の払いに上乗せされ、評判が落ちる */
function putOff(x: Ctx) {
  const { s } = x, d = s.debt.shift()!, yen = Math.round(d.yen * TILL[s.temper.till].late); if (s.debt[0]) s.debt[0].yen += yen; else s.debt.push({ day: s.day + 3, yen });
  s.rep = clamp(s.rep - LATE_REP, 0, 100); x.ev.push({ t: 'note', tone: 'bad', text: { ja: '払いを待ってもらった。先代の顔に、傷がついた。', en: "The payment was put off. The old master's name has taken a mark." } });
}
/** 直した店の品を、蔵へ納める。同じ形は、良いほうだけが残る */
function store(x: Ctx, i: Item) {
  const { s } = x;
  const was = s.vault.find((v) => v.form === i.form);
  if (was) { const [a, b] = [was, i].map((v) => (v === was ? was.value : i.result!.value)); if (b! <= a! || isHeir(was)) return fail('同じ形の、もっと良い品が蔵にある。', 'The storehouse already holds a better one of this form.'); s.vault = s.vault.filter((v) => v !== was); pay(s, 'sale', titleOf(was), round(was.value * 0.8)); }
  s.vault.push({ id: s.nextId++, form: i.form, seed: i.seed, name: i.name, step: i.step, mask: i.mask, finish: i.finish!, trace: traceOf(i), grade: i.result!.grade, day: s.day, found: i.found, rare: i.rare, origin: i.truth.origin, value: i.result!.value });
  s.items = s.items.filter((k) => k !== i); x.ev.push({ t: 'stored', form: i.form, count: s.vault.length });
}
const okCraft = (c: Craft) => [c.clean, c.precise, c.patina].every((n) => Number.isFinite(n) && n >= 0 && n <= 100);
function dispatch(x: Ctx, cmd: Command) {
  const { s } = x;
  const need = <T>(v: T | undefined | null): T => v ?? fail('その品は見当たらない。', 'That piece is not here.');
  switch (cmd.c) {
    case 'find': {
      const o = need(s.offers.find((f) => f.id === cmd.offer && !f.sold));
      if (cmd.what === 'mark' ? !o.mark || o.found : o.seen.includes(cmd.what)) return;
      spend(s);
      // 一度ルーペを当てれば、素性の跡も、隠れた銘も、まとめて目に入る
      for (const what of ['origin', 'mark'] as const) if (reveal(s, o, what)) x.ev.push({ t: 'found', form: o.form, what });
      return;
    }
    // 素性には触れず、少しだけ負けてもらう。必ず通るが、もう言い当てることはできない
    case 'plead': {
      const o = need(s.offers.find((f) => f.id === cmd.offer && !f.sold));
      if (o.talk) fail('値の話は、もう済んだ。', 'The price is settled.');
      o.talk = 'soft'; o.price = round(o.price * HAGGLE.soft); x.ev.push({ t: 'haggled', won: true, price: o.price });
      return;
    }
    // 値の交渉は一度きり。外せば、店主は品を引っ込める
    case 'haggle': {
      const o = need(s.offers.find((f) => f.id === cmd.offer && !f.sold));
      if (o.talk) fail('値の話は、もう済んだ。', 'The price is settled.');
      if (!looked(o, 'origin')) fail('見て確かめた根拠がない。', 'You have nothing to point to.');
      const won = o.truth.origin === cmd.claim; o.talk = won ? 'won' : 'lost'; if (won) o.price = round(o.price * HAGGLE[cmd.claim]);
      x.ev.push({ t: 'haggled', won, price: o.price });
      return;
    }
    case 'buy': {
      if (s.phase !== 'morning') fail('市は朝のうちだけ。', 'The market is only open in the morning.');
      const o = need(s.offers.find((f) => f.id === cmd.offer && !f.sold));
      if (o.talk === 'lost') fail('店主が、品を引っ込めてしまった。', 'The dealer has put it away.');
      if (s.yen < o.price) fail('持ち合わせが足りない。', 'Not enough yen.');
      o.sold = true;
      const it: Item = { ...freshItem(s, o.form, {}), seed: o.seed, name: o.name, mark: o.mark, found: o.found, truth: { ...o.truth }, seen: [...o.seen], tried: [...o.tried], rare: o.rare, cost: o.price };
      s.items.push(it);
      pay(s, 'buy', titleOf(it), -o.price);
      x.ev.push({ t: 'bought', item: it.id });
      return;
    }
    case 'discover': {
      const i = need(itemOf(s, cmd.item));
      if (i.result || !reveal(s, i, cmd.what)) return;
      x.ev.push({ t: 'found', form: i.form, what: cmd.what });
      return;
    }
    case 'read': {
      const i = need(itemOf(s, cmd.item));
      if (i.result) return;
      if (!looked(i, cmd.row)) fail('まだ、手がかりを見つけていない。', 'You have not found the sign yet.');
      Object.assign(i.read, { [cmd.row]: cmd.as });
      if (cmd.row === 'past' && cmd.as !== 'urushi') i.old = null;
      return;
    }
    // 手に取る・弾く・水を落とす。市の荷に水は使えない
    case 'test': {
      const r = need(cmd.offer !== undefined ? s.offers.find((f) => f.id === cmd.offer && !f.sold) : s.items.find((i) => i.id === cmd.item && !i.result));
      if (cmd.offer !== undefined && cmd.row !== 'origin') fail('買う前の品に、そこまではできない。', 'Not on a piece you have not bought.');
      if (r.tried.includes(cmd.row)) return;
      if (cmd.offer !== undefined) spend(s);
      r.tried.push(cmd.row); x.ev.push({ t: 'tested', form: r.form, row: cmd.row });
      return;
    }
    // 前の漆を残すか、外してやり直すか。割れを組む前なら、決め直せる
    case 'old': {
      const i = need(itemOf(s, cmd.item));
      if (i.result || i.did.includes('hagi') || !needOf(kindOf(i.form), 'urushi')) return;
      if (i.read.past !== 'urushi') fail('古い漆の継ぎだと、まだ読めていない。', 'You have not read it as an urushi mend.');
      if (i.step > STEPS[kindOf(i.form)].indexOf('fit')) fail('もう組んでしまった。', 'It is already joined.');
      i.old = cmd.as; return;
    }
    // 効くはずのない手を当てた。一度触れれば、跡が残る
    case 'touch': { const i = need(workable(s).find((w) => w.id === cmd.item)); if (EXTRAS.has(cmd.step) && nowOf(i) === cmd.step && vain(i.form, i.truth, cmd.step)) i.vain = true; return; }
    // 尋ねられるのは二つまで。残りは、品に訊く
    case 'ask': {
      const o = need(s.orders.find((r) => r.id === cmd.order && r.state === 'waiting'));
      if (o.asked.length >= 2) fail('これ以上は、野暮になる。', 'Any more would be prying.');
      if (!o.asked.includes(cmd.q)) o.asked.push(cmd.q);
      return;
    }
    case 'answer': {
      const o = need(s.orders.find((r) => r.id === cmd.order && r.state === 'waiting'));
      if (o.back !== null) dispatch(x, { c: 'greet', order: o.id, as: cmd.yes ? 'care' : 'leave' }); else if (!cmd.yes) decline(s, o);
      else { const i = need(itemOf(s, o.item)); o.state = 'open'; o.vow = cmd.vow ?? 'usual'; if (cmd.rush) { if (!canRush(o, i.form, s.day)) fail('急ぐには、日が足りない。', 'There are not enough days to hurry.'); o.rush = true; o.due--; o.fee = round(o.fee * RUSH_RATE); } }
      return;
    }
    case 'work': {
      if (s.phase !== 'noon') fail('修理は店を開けている昼のうちに。', 'Repairs are done while the shop is open.');
      const i = need(workable(s).find((w) => w.id === cmd.item));
      const steps = STEPS[kindOf(i.form)];
      if (nowOf(i) !== cmd.step) fail('その工程の番ではない。', 'It is not time for that step.');
      if (!okCraft(cmd.marks)) throw new Error('採点が範囲の外');
      if (cmd.step === 'fit' && i.read.past === 'urushi' && !i.old) fail('古い漆の継ぎを、残すか外すか決めてから。', 'First decide whether the old urushi stays.');
      const rest = restAfter(cmd.step, cmd.finish ?? i.finish);
      if (rest === 'urushi' && inFuro(s).filter((q) => q.id !== i.id).length >= furoSize(s)) fail('漆風呂がいっぱい。先の品が乾くのを待つ。', 'The curing cupboard is full. Wait for a piece to set.');
      // 乾く前に続ければ、仕上がりが縮む
      if (i.dry !== null) { i.dry = null; i.soft = true; }
      if (i.home) {
        const m = pardon(cmd.marks, s.temper.hand); i.marks.care = m; i.mask = cmd.mask; i.did.push('care'); const c = s.sent.find((k) => k.id === orderOf(s, i.order)?.back), avg = Math.round((m.clean + m.precise + m.patina) / 3);
        i.result = { ...need(c).result, ...m, total: avg, grade: gradeOf(avg), flaws: [] }; x.ev.push({ t: 'finished', item: i.id }); return;
      }
      // 手が尽きた日は、新しい品に手を付けられない
      if (i.step === 0) { if (s.hands <= 0) fail('今日はもう手が回らない。続きは明日に。', 'No strength left today. Tomorrow, then.'); if (isHeir(i)) { if (s.hands < handsOf(s)) fail('この茶碗には、一日の手をまるごと空けてから向かう。', 'This bowl wants a whole day. Come to it before any other work.'); s.hands = 0; } else s.hands--; }
      if (cmd.step === FINISH_STEP[kindOf(i.form)]) {
        const f = cmd.finish;
        if (!f || !FINISHES[kindOf(i.form)].includes(f)) return fail('仕上げを選ぶ。', 'Choose a finish.');
        const cost = costOf(s, f);
        if (s.yen < cost) return fail('材料を買う銭が足りない。', 'Not enough yen for the materials.');
        if (cost) pay(s, 'buy', { ja: `材料　${FINISH_NAME[f].ja}`, en: `Materials: ${FINISH_NAME[f].en}` }, -cost);
        i.finish = f;
      }
      i.marks[cmd.step] = pardon(cmd.marks, s.temper.hand, i.frail); i.mask = cmd.mask;
      if (EXTRAS.has(cmd.step)) { i.did.push(cmd.step); return; }
      i.step += cmd.step === 'urushi' && bareLine(i.finish) ? 2 : 1; if (rest) i.dry = dryFrom(cmd.step);
      if (i.step < steps.length) return;
      const o = orderOf(s, i.order);
      i.result = appraise(i, i.finish!, { taste: o?.story ? endOf(s.keeps, o.story, i.finish!).taste : undefined, read: true, want: o?.want ?? null, weigh: o ? CLIENTS[o.client].weigh : null, richGold: s.upgrades.includes('gold'), hand: s.temper.hand });
      if (isHeir(i)) { i.result.value = heirWorth(i.result.grade, i.result.total); s.heir.grade = i.result.grade; s.heir.old = i.old; }
      s.stats.repaired++; if (i.result.grade === 'S') s.stats.s++;
      x.ev.push({ t: 'finished', item: i.id });
      return;
    }
    // 途中の手を、工程を進めずに取っておく
    case 'stash': { const i = need(workable(s).find((w) => w.id === cmd.item)); i.mask = cmd.mask; return; }
    case 'deliver': {
      const o = need(s.orders.find((r) => r.id === cmd.order && r.state === 'open'));
      const i = need(itemOf(s, o.item));
      if (!i.result) return fail('まだ直っていない。', 'It is not finished yet.');
      if (o.back !== null) { seeOff(x, o, i, 'care'); return; }
      handOver(x, o, i, i.finish!, cmd.grace);
      return;
    }
    // 帰ってきた品。手入れを引き受けるか、このまま返すか
    case 'greet': {
      const o = need(s.orders.find((r) => r.id === cmd.order && r.back !== null && (r.state === 'waiting' || r.state === 'open'))), i = need(itemOf(s, o.item));
      if (cmd.as === 'care' && i.worn !== 'use') o.state = 'open'; else seeOff(x, o, i, 'leave');
      return;
    }
    // 売らずに、蔵へ残す。形ごとに一点。良いものが来れば、前の品は譲る
    case 'store': {
      const i = need(itemOf(s, cmd.item));
      if (!i.result || i.order !== null) return fail('蔵に納めるのは、直した店の品だけ。', 'Only your own finished pieces go in the storehouse.');
      if (isHeir(i)) { dispatch(x, { c: 'heir', as: 'keep' }); return; }
      store(x, i);
      return;
    }
    // 直さずに返すのも、直し方のうち
    case 'leave': {
      const o = need(s.orders.find((r) => r.id === cmd.order && r.state === 'open'));
      const i = need(itemOf(s, o.item));
      if (i.result) return fail('もう直してしまった。', 'It is already mended.');
      if (o.back !== null) { seeOff(x, o, i, 'leave'); return; }
      if (!i.seen.length && !i.tried.length) fail('まだ、ろくに見てもいない。', 'You have hardly looked at it.');
      handOver(x, o, i, 'leave');
      return;
    }
    case 'told': { const k = s.keeps.find((q) => q.story === cmd.story); if (!k || k.told) return; k.told = true; if (backOf(k.story, k.grace)?.gift) { const i = freshItem(s, 'imari', { truth: { origin: 'true', cause: 'time', past: 'none' } }); s.items.push(i); x.ev.push({ t: 'gift', item: i.id }); } return; }
    case 'walk': if (s.phase !== 'morning' || dayOf(s.day).fair !== 'tenjin') return; if (!s.walked.includes(cmd.id) && (cmd.id !== 'hoshi' || canEnd(s.walked))) s.walked.push(cmd.id); return;
    case 'bargain': {
      const v = need(s.visits[cmd.visit]), i = need(itemOf(s, v.item));
      if (v.bought || v.left || !v.bid || !i.shelf) return;
      deal(x, v, i, cmd.how ?? 'take');
      return;
    }
    case 'guest': if (s.phase !== 'evening') return; letGo(s); meet(x); return;
    // 先代の掛け。期日より早く払えば、少し引いてもらえる
    case 'pay': {
      const d = s.debt[0]; if (!d) return fail('払いは、もう済んでいる。', 'There is nothing left to pay.');
      const yen = owedOf(s, d); if (s.yen < yen) return fail('持ち合わせが足りない。', 'Not enough yen.');
      s.debt.shift(); pay(s, 'debt', LENDER, -yen); x.ev.push({ t: 'paid', yen, clear: !s.debt.length });
      return;
    }
    case 'wait': if (!dueTonight(s)) fail('まだ、その日ではない。', 'It is not due yet.'); putOff(x); return;
    // 質に入れられるのは、払いの夜に足りないときだけ
    case 'pawn': {
      if (!dueTonight(s) || s.yen >= owedOf(s, s.debt[0]!)) return fail('いまは、質に入れるまでもない。', 'There is no need to pawn anything now.');
      const u = cmd.upgrade, v = s.vault.find((q) => q.id === cmd.piece); if (u ? !s.upgrades.includes(u) : !v) return fail('その品は見当たらない。', 'That piece is not here.');
      const loan = loanOn(u ?? v!); if (u) s.upgrades = s.upgrades.filter((q) => q !== u); else s.vault = s.vault.filter((q) => q !== v);
      s.pawned.push({ id: s.nextId++, upgrade: u ?? null, piece: u ? null : v!, loan }); pay(s, 'pawn', { ja: `質入れ　${u ? UPGRADES[u].name.ja : titleOf(v!).ja}`, en: `Pawned: ${u ? UPGRADES[u].name.en : titleOf(v!).en}` }, loan); x.ev.push({ t: 'pawned', yen: loan });
      return;
    }
    case 'redeem': {
      const p = need(s.pawned.find((q) => q.id === cmd.id)), yen = redeemOf(s, p.loan); if (s.yen < yen) fail('持ち合わせが足りない。', 'Not enough yen.');
      if (p.piece && s.vault.some((v) => v.form === p.piece!.form)) fail('同じ形の品が、もう蔵にある。', 'The storehouse already holds one of this form.');
      s.pawned = s.pawned.filter((q) => q !== p); if (p.upgrade) { if (!s.upgrades.includes(p.upgrade)) s.upgrades.push(p.upgrade); } else s.vault.push(p.piece!);
      pay(s, 'pawn', { ja: `請け出し　${p.upgrade ? UPGRADES[p.upgrade].name.ja : titleOf(p.piece!).ja}`, en: `Redeemed: ${p.upgrade ? UPGRADES[p.upgrade].name.en : titleOf(p.piece!).en}` }, -yen);
      return;
    }
    case 'temper': { const was = eyesOf(s); Object.assign(s.temper, cmd.set); if (s.phase === 'morning') s.eyes = Math.max(0, s.eyes + eyesOf(s) - was); return; }
    case 'shelve': {
      const i = need(itemOf(s, cmd.item));
      if (!i.result || i.order !== null) return fail('棚に並べられるのは、直した仕入れ品だけ。', 'Only your own finished pieces go on the shelf.');
      if (isHeir(i)) return fail('これは、棚に並べる品ではない。', 'This is not a piece for the shelf.');
      if (!i.shelf && onShelf(s).length >= shelfSize(s)) fail('棚がいっぱい。', 'The shelf is full.');
      if (!canTag(i, cmd.tier)) fail(merits(i, cmd.tier) ? 'その札では、もう見飽きられている。' : 'その札に見合う出来ではない。', merits(i, cmd.tier) ? 'People have tired of it at that price.' : 'The work does not merit that price.');
      i.shelf = { tier: cmd.tier, since: i.shelf?.since ?? s.day };
      return;
    }
    case 'unshelve': need(itemOf(s, cmd.item)).shelf = null; return;
    case 'upgrade': {
      if (s.upgrades.includes(cmd.id) || s.pawned.some((p) => p.upgrade === cmd.id)) fail('もう揃っている。', 'Already in the shop.');
      if (s.yen < UPGRADES[cmd.id].price) fail('持ち合わせが足りない。', 'Not enough yen.');
      s.upgrades.push(cmd.id);
      if (cmd.id === 'andon') s.hands++;
      pay(s, 'upgrade', UPGRADES[cmd.id].name, -UPGRADES[cmd.id].price);
      x.ev.push({ t: 'upgraded', id: cmd.id });
      return;
    }
    // 先代が手放した茶碗。買い戻すか、見送るか。直したら、売るか、納めるか、飾るか
    case 'heir': {
      const h = s.heir, done = (as: typeof cmd.as, yen = 0) => x.ev.push({ t: 'heired', as, yen });
      if (cmd.as === 'buy' || cmd.as === 'pass') {
        if (!heirAsks(s)) return fail('その話は、もう流れた。', 'That offer has passed.');
        if (cmd.as === 'pass') { h.state = 'passed'; done('pass'); return; }
        if (s.yen < HEIR.down) return fail('持ち合わせが足りない。', 'Not enough yen.');
        const i = freshItem(s, HEIR.form, { seed: HEIR.seed, name: HEIR.name, mark: false, truth: { ...HEIR_PAST }, frail: 'frail', cost: HEIR.down });
        s.items.push(i); h.state = 'bought'; pay(s, 'buy', { ja: `手付　${titleOf(i).ja}`, en: `Deposit: ${titleOf(i).en}` }, -HEIR.down); done('buy', -HEIR.down); return;
      }
      const i = need(h.state === 'bought' ? s.items.find((q) => isHeir(q) && q.result) : undefined), r = i.result!;
      // 手元に残すなら、残りの払いを自分で出す。売るなら、売値から引かれる
      if (cmd.as !== 'sell' && s.yen < HEIR.rest) return fail('残りの払いに、手持ちが足りない。', 'Not enough yen for the balance.');
      const rest = () => pay(s, 'buy', { ja: `残金　${titleOf(i).ja}`, en: `Balance: ${titleOf(i).en}` }, -HEIR.rest);
      if (cmd.as === 'keep') { rest(); store(x, i); h.state = 'kept'; done('keep'); return; }
      if (cmd.as === 'show' && (s.day > LAST_DAY || (s.day === LAST_DAY && s.phase !== 'morning' && s.phase !== 'noon'))) return fail('宵山の夜は、もう過ぎた。', 'Yoiyama night has passed.');
      h.look = { form: i.form, seed: i.seed, step: i.step, mask: i.mask, finish: i.finish!, trace: traceOf(i) }; s.items = s.items.filter((q) => q !== i);
      if (cmd.as === 'sell') { h.state = 'sold'; s.stats.sold++; s.stats.best = Math.max(s.stats.best, r.value); pay(s, 'sale', titleOf(i), r.value); rest(); if (s.yen < 0) s.yen = 0; done('sell', heirNet(r.value)); } else { rest(); h.state = 'shown'; s.rep = clamp(s.rep + HEIR.rep[r.grade], 0, 100); done('show'); }
      return;
    }
    case 'advised': { const to = adviceOf(s); s.advised = true; if (cmd.take && to) dispatch(x, { c: 'temper', set: { hand: to, eye: to, till: to } }); return; }
    case 'openKura': s.opened = true; return;
    case 'next': {
      if (s.phase === 'morning') noon(x); else if (s.phase === 'noon') evening(x); else if (s.phase === 'evening') { letGo(s); while (s.coming.length) { meet(x); letGo(s); } night(x); }
      else { if (dueTonight(s)) { if (s.yen >= owedOf(s, s.debt[0]!)) dispatch(x, { c: 'pay' }); else putOff(x); } s.day++; morning(x); }
      x.ev.push({ t: 'phase', phase: s.phase });
      return;
    }
  }
}

/** 店の状態は素の値だけでできているので、手で写すほうが速い */
const copy = <T>(x: T): T => { if (Array.isArray(x)) return x.map(copy) as T; if (!x || typeof x !== 'object') return x; const o: Record<string, unknown> = {}; for (const k in x) o[k] = copy(x[k]); return o as T; };
/** 元の state は変更しない。操作が無効なら error を付けて元の state をそのまま返す */
export function apply(state: GameState, cmd: Command): Outcome {
  const x: Ctx = { s: copy(state), ev: [] };
  try { dispatch(x, cmd); } catch (e) {
    if (e instanceof UserError) return { state, events: [], error: e.text };
    throw e;
  }
  return { state: x.s, events: x.ev };
}
/** 宵山の夕方。町へ出て、七月を締めくくる */
export const kuraReady = (s: GameState) => s.day === LAST_DAY && s.phase === 'evening' && !s.opened;
/** 今朝届く便り。納めて二日あとから、一日に一通 */
export const letterOf = (s: GameState) => (s.phase === 'morning' ? s.keeps.find((k) => !k.told && k.story !== 'byobu' && s.day >= k.day + 2) : undefined);
/** ここまでの手から、店の構えを勧めるか。三日目から五日目の夜に一度だけ。軸を自分で替えた人には言わない */
export function adviceOf(s: GameState): 'easy' | 'hard' | null {
  if (s.advised || s.phase !== 'night' || s.day < 3 || s.day > 5 || s.temper.hand !== 'usual' || s.temper.eye !== 'usual' || s.temper.till !== 'usual') return null;
  const t = [...s.sent.map((k) => k.result.total), ...s.items.flatMap((i) => (i.result && !i.home ? [i.result.total] : [])), ...s.vault.map((v) => (v.grade === 'S' ? 92 : v.grade === 'A' ? 84 : 70))]; if (t.length < ADVICE.least) return null;
  const avg = t.reduce((a, n) => a + n, 0) / t.length; return avg < ADVICE.easy ? 'easy' : avg >= ADVICE.hard ? 'hard' : null;
}
export const ADVICE = { least: 3, easy: 72, hard: 88 } as const;
/** 見立てが三つとも当たっていたか */
export const fullyRead = (i: Item) => allRead(i);

export * from './types';
export * from './data';
export * from './calendar';
export * from './clues';
export * from './story';
export * from './turns';
export * from './night';
export * from './route';
export * from './home';
export * from './revive';
export * from './kitano';
export * from './temper';
export * from './debt';
export * from './grace';
export * from './heirloom';
export { RARE_RATE, appraise, gather, gradeOf, pardon, worthOf } from './score';
