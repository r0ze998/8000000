/** エンジンの入口。UI も自動プレイもここだけを使う */
import { LAST_DAY, dayOf } from './calendar';
import { ROWS } from './clues';
import { CLIENTS, CLIENT_IDS, FINISHES, FINISH_STEP, FORMS, GOODS, GRADE_FEE, GRADE_REP, RENT, SHELF_BASE, SHELF_MORE, START_YEN, STEPS, TIERS, UPGRADES, kindOf, wantOf } from './data';
import { chance, int, pick, shuffle, weighted } from './rng';
import { appraise } from './score';
import { CASES, CASE_IDS, endOf } from './story';
import type { CaseId, ClientId, Command, Craft, Entry, FormId, GameEvent, GameState, Grade, Item, L, Offer, Order, Outcome, Tier, Truth, Way } from './types';

export const STATE_VERSION = 2;
class UserError extends Error { constructor(readonly text: L) { super(text.ja); } }
const fail = (ja: string, en: string): never => { throw new UserError({ ja, en }); };
interface Ctx { s: GameState; ev: GameEvent[] }

export const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
const round = (n: number, to = 50) => Math.round(n / to) * to;
export const handsOf = (s: GameState) => 2 + (s.upgrades.includes('andon') ? 1 : 0);
export const shelfSize = (s: GameState) => (s.upgrades.includes('shelf') ? SHELF_MORE : SHELF_BASE);
export const onShelf = (s: GameState) => s.items.filter((i) => i.shelf);
export const itemOf = (s: GameState, id: number) => s.items.find((i) => i.id === id);
export const orderOf = (s: GameState, id: number | null) => s.orders.find((o) => o.id === id);
/** 作業台に載せられる品。引き受けていない依頼品は含まない */
export const workable = (s: GameState) => s.items.filter((i) => !i.result && !i.shelf && (i.order === null || orderOf(s, i.order)?.state === 'open'));
export const titleOf = (i: { form: FormId; name: number }): L => {
  const f = FORMS[i.form], n = f.names[i.name % f.names.length]!;
  return { ja: `${f.label.ja} 銘「${n.ja}」`, en: `${f.label.en} "${n.en}"` };
};
/** 名札に書く値段 */
export const priceOf = (i: Item, tier: Tier) => round((i.result?.value ?? 0) * TIERS[tier].rate);
/** 出来ばえで増減した修理代 */
export const feeOf = (o: Order, g: Grade) => round(o.fee * GRADE_FEE[g]);
/** その値札で、立ち寄った客1人が買う見込み */
export function saleOdds(s: GameState, i: Item, tier: Tier): number {
  if (!i.result) return 0;
  const g = i.result.grade;
  let p = TIERS[tier].draw + s.rep * (tier === 'fair' ? 0.001 : 0.0016);
  if (tier !== 'fair') p += (g === 'S' ? 0.2 : g === 'A' ? 0.06 : g === 'B' ? -0.12 : -0.3) + (i.found ? 0.16 : 0);
  return clamp(p, 0.02, 0.95);
}

/** 素性は、市ごとに混ざり方が違う */
const truthOf = (s: GameState, fakes = 0.2): Truth => { const r = int(s, 0, 99) / 100; return { origin: r < fakes ? 'fake' : r < fakes + 0.24 ? 'copy' : 'true', cause: pick(s, ['blow', 'fire', 'time'] as const), past: pick(s, ['none', 'urushi', 'glue'] as const) }; };
const freshItem = (s: GameState, form: FormId, p: Partial<Item>): Item => ({
  id: s.nextId++, form, seed: int(s, 1, 1e6), name: int(s, 0, FORMS[form].names.length - 1), mark: chance(s, 0.35), found: false, truth: truthOf(s, 0), seen: [], read: {}, order: null, cost: 0,
  step: 0, marks: {}, finish: null, mask: null, result: null, shelf: null, ...p,
});
const pay = (s: GameState, kind: Entry['kind'], label: L, yen: number) => { s.yen += yen; s.ledger.push({ kind, label, yen }); };

function morning(x: Ctx) {
  const { s } = x;
  s.phase = 'morning'; s.hands = handsOf(s); s.visits = []; s.ledger = [];
  const fair = dayOf(s.day).fair, n = fair ? 5 : s.rep >= 25 ? 3 : 2;
  const forms = shuffle(s, GOODS).slice(0, n);
  // 初日は、種類の違う品が並ぶようにする
  if (s.day === 1) forms.splice(0, 5, 'shino', 'tetsubin', 'natsume', 'kenzan', 'sho');
  s.offers = forms.map((form, i): Offer => {
    const mark = chance(s, s.day === 1 && form === 'tetsubin' ? 1 : 0.38), truth = truthOf(s, fair ? 0.24 : 0.12);
    if (s.day === 1) truth.origin = (['true', 'true', 'copy', 'fake', 'true'] as const)[i]!;
    return { id: s.nextId++, form, seed: int(s, 1, 1e6), name: int(s, 0, FORMS[form].names.length - 1), mark: mark || (truth.origin === 'fake' && chance(s, 0.6)), found: false, truth, seen: [], talk: null, price: round(FORMS[form].value * (0.44 + int(s, 0, 20) / 100)), sold: false };
  });
}
const place = (s: GameState, it: Item, o: Omit<Order, 'id' | 'item' | 'asked' | 'state'>) => { const id = s.nextId++; it.order = id; s.items.push(it); s.orders.push({ ...o, id, item: it.id, asked: [], state: 'waiting' }); };
/** 今日、戸を叩く物語の客 */
function caseToday(s: GameState): CaseId | null {
  return CASE_IDS.find((id) => { const c = CASES[id], n = c.needs; return s.day >= c.from && s.day <= c.until && !s.orders.some((o) => o.story === id) && (n?.rep === undefined || s.rep >= n.rep) && (!n?.done || s.keeps.some((k) => k.story === n.done)); }) ?? null;
}
function callCase(s: GameState): boolean {
  const id = caseToday(s); if (!id) return false;
  const c = CASES[id];
  place(s, freshItem(s, c.form, { seed: c.seed, name: c.name, mark: false, truth: { ...c.truth } }), { story: id, client: c.client, want: FORMS[c.form].suits, fee: c.fee, due: Math.min(s.day + c.days, s.day >= LAST_DAY ? 99 : LAST_DAY) });
  return true;
}
function callClient(s: GameState) {
  const busy = new Set(s.orders.filter((o) => o.state === 'open' || o.state === 'waiting').map((o) => o.client));
  const free = CLIENT_IDS.filter((c) => CLIENTS[c].from <= s.day && !busy.has(c));
  const client = weighted(s, free, (c) => (s.orders.some((o) => o.client === c) ? 0.4 : 1) * Math.max(0.2, 1 + (CLIENTS[c].purse - 0.75) * s.rep / 40));
  if (!client) return;
  const forms = GOODS.filter((f) => CLIENTS[client].ask[kindOf(f)]), form = pick(s, forms);
  place(s, freshItem(s, form, { mark: false, truth: truthOf(s, 0.06) }), { story: null, client, want: wantOf(client, form), fee: round(FORMS[form].value * (0.18 + int(s, 0, 7) / 100) * CLIENTS[client].purse), due: s.day + 2 });
}
function noon(x: Ctx) {
  const { s } = x;
  s.phase = 'noon';
  const told = callCase(s);
  if (!told) callClient(s);
  else if (s.day > 1 && s.rep >= 14 && chance(s, 0.4)) callClient(s);
}
function evening(x: Ctx) {
  const { s } = x;
  s.phase = 'evening';
  // 返事をしないまま夕方になった依頼は、客が持ち帰る
  for (const o of s.orders) if (o.state === 'waiting') decline(s, o);
  // 宵山の夜は、店を開け放って町を見に行く
  if (s.day === LAST_DAY) return;
  const goods = onShelf(s);
  const n = goods.length ? clamp(1 + Math.floor(s.rep / 22) + int(s, 0, 1) + (s.upgrades.includes('furin') ? 1 : 0), 1, 5) : 0;
  const crowd = shuffle(s, CLIENT_IDS.filter((c) => CLIENTS[c].from <= s.day + 1)).slice(0, n);
  for (const client of crowd) {
    const left = goods.filter((i) => i.shelf);
    if (!left.length) break;
    const likes = (i: Item) => (CLIENTS[client].likes.includes(kindOf(i.form)) ? 2.2 : 1) * (i.result!.finish === CLIENTS[client].want ? 1.4 : 1);
    const it = weighted(s, left, likes)!;
    const tier = it.shelf!.tier, ask = priceOf(it, tier);
    const bought = chance(s, clamp(saleOdds(s, it, tier) * (CLIENTS[client].likes.includes(kindOf(it.form)) ? 1.08 : 0.9), 0, 0.97));
    const bid = !bought && tier !== 'fair' && chance(s, 0.6) ? round(Math.max(priceOf(it, 'fair'), ask * 0.72)) : null;
    s.visits.push({ client, item: it.id, ask, bought, bid, line: bought ? CLIENTS[client].buy : bid ? BID_LINE : tier === 'fair' ? CLIENTS[client].pass : pick(s, DEAR_LINES) });
    if (!bought) continue;
    sell(x, it, ask);
  }
}
function sell(x: Ctx, it: Item, yen: number) {
  const { s } = x;
  it.shelf = null;
  s.stats.sold++; s.stats.best = Math.max(s.stats.best, yen);
  s.rep = clamp(s.rep + (it.result!.grade === 'S' ? 1 : 0), 0, 100);
  pay(s, 'sale', titleOf(it), yen);
  x.ev.push({ t: 'sold', item: it.id, yen });
}
const BID_LINE: L = { ja: 'ええ品やけど、もう少し、勉強してもらえませんやろか。', en: 'It is a fine piece. Could you come down just a little?' };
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
  pay(s, 'rent', { ja: '店の掛かり', en: 'Shop upkeep' }, -Math.min(s.yen, RENT));
  s.items = s.items.filter((i) => !i.result || i.shelf || i.order === null || orderOf(s, i.order)?.state === 'open');
  // 売れた品は、帳面に残して片付ける
  const gone = new Set(s.visits.filter((v) => v.bought).map((v) => v.item));
  s.items = s.items.filter((i) => !gone.has(i.id));
  s.history.push({ day: s.day, yen: s.yen, rep: s.rep });
}

export function createGame(seed: number): GameState {
  const s: GameState = {
    version: STATE_VERSION, seed: seed | 0, rng: seed | 0, day: 1, phase: 'morning', yen: START_YEN, rep: 0, hands: 2, items: [], offers: [], orders: [], visits: [], bond: {}, keeps: [], upgrades: [],
    ledger: [], history: [], nextId: 1, stats: { repaired: 0, sold: 0, delivered: 0, best: 0, marks: 0, s: 0 }, under: false, opened: false,
  };
  morning({ s, ev: [] });
  return s;
}

/** ルーペで見つけた所を書き留める。初めてなら true */
function reveal(s: GameState, r: { mark: boolean; found: boolean; seen: Item['seen'] }, what: 'mark' | Item['seen'][number]): boolean {
  if (what === 'mark') { if (!r.mark || r.found) return false; r.found = true; s.stats.marks++; return true; }
  if (r.seen.includes(what)) return false;
  r.seen.push(what); return true;
}
const allRead = (i: Item) => ROWS.every((k) => i.read[k] === i.truth[k]);
/** 品を客に渡す。代金・評判・縁が動き、物語の品は控えに残る */
function handOver(x: Ctx, o: Order, i: Item, way: Way) {
  const { s } = x, g: Grade | null = i.result?.grade ?? null, fee = g ? feeOf(o, g) : round(o.fee * 0.3), rep = g ? GRADE_REP[g] : 1, end = o.story ? endOf(o.story, way) : null, c = CLIENTS[o.client];
  o.state = 'done'; s.items = s.items.filter((k) => k.id !== i.id);
  s.rep = clamp(s.rep + rep, 0, 100); s.stats.delivered++;
  const bond = (end?.bond ?? 0) + (g === 'S' ? 1 : g === 'C' ? -1 : 0) + (o.story && allRead(i) ? 1 : 0); tie(s, o.client, bond);
  if (o.story) s.keeps.push({ story: o.story, way, grade: g, day: s.day, told: false, form: i.form, seed: i.seed, step: i.step, mask: i.mask, finish: i.finish });
  if (o.story === 'byobu' && i.seen.includes('past')) s.under = true;
  pay(s, 'fee', { ja: `${c.name.ja} 修理代`, en: `Repair for ${c.name.en}` }, fee);
  x.ev.push({ t: 'delivered', order: o.id, fee, rep, bond, way, line: g === 'C' ? c.meh : end ? end.line : g === null ? { ja: '……そうですか。では、このままで。', en: '...I see. As it is, then.' } : g === 'B' ? c.meh : c.thanks });
}
const okCraft = (c: Craft) => [c.clean, c.precise, c.patina].every((n) => Number.isFinite(n) && n >= 0 && n <= 100);
function dispatch(x: Ctx, cmd: Command) {
  const { s } = x;
  const need = <T>(v: T | undefined | null): T => v ?? fail('その品は見当たらない。', 'That piece is not here.');
  switch (cmd.c) {
    case 'find': {
      const o = need(s.offers.find((f) => f.id === cmd.offer && !f.sold));
      if (!reveal(s, o, cmd.what)) return;
      x.ev.push({ t: 'found', form: o.form, what: cmd.what });
      return;
    }
    // 値の交渉は一度きり。素性の手がかりを見つけていないと、言い出せない
    case 'haggle': {
      const o = need(s.offers.find((f) => f.id === cmd.offer && !f.sold));
      if (o.talk) fail('値の話は、もう済んだ。', 'The price is settled.');
      if (!o.seen.includes('origin')) fail('見て確かめた根拠がない。', 'You have nothing to point to.');
      const won = o.truth.origin === cmd.claim; o.talk = won ? 'won' : 'lost'; o.price = round(o.price * (won ? (cmd.claim === 'fake' ? 0.2 : 0.55) : 1.12));
      x.ev.push({ t: 'haggled', won, price: o.price });
      return;
    }
    case 'buy': {
      if (s.phase !== 'morning') fail('市は朝のうちだけ。', 'The market is only open in the morning.');
      const o = need(s.offers.find((f) => f.id === cmd.offer && !f.sold));
      if (s.yen < o.price) fail('持ち合わせが足りない。', 'Not enough yen.');
      o.sold = true;
      const it: Item = { ...freshItem(s, o.form, {}), seed: o.seed, name: o.name, mark: o.mark, found: o.found, truth: { ...o.truth }, seen: [...o.seen], cost: o.price };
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
      if (!i.seen.includes(cmd.row)) fail('まだ、手がかりを見つけていない。', 'You have not found the sign yet.');
      Object.assign(i.read, { [cmd.row]: cmd.as });
      return;
    }
    // 尋ねられるのは二つまで。残りは、品に訊く
    case 'ask': {
      const o = need(s.orders.find((r) => r.id === cmd.order && r.state === 'waiting'));
      if (o.asked.length >= 2) fail('これ以上は、野暮になる。', 'Any more would be prying.');
      if (!o.asked.includes(cmd.q)) o.asked.push(cmd.q);
      return;
    }
    case 'answer': {
      const o = need(s.orders.find((r) => r.id === cmd.order && r.state === 'waiting'));
      if (cmd.yes) o.state = 'open'; else decline(s, o);
      return;
    }
    case 'work': {
      if (s.phase !== 'noon') fail('修理は店を開けている昼のうちに。', 'Repairs are done while the shop is open.');
      const i = need(workable(s).find((w) => w.id === cmd.item));
      const steps = STEPS[kindOf(i.form)];
      if (steps[i.step] !== cmd.step) fail('その工程の番ではない。', 'It is not time for that step.');
      if (!okCraft(cmd.marks)) throw new Error('採点が範囲の外');
      // 手が尽きた日は、新しい品に手を付けられない
      if (i.step === 0) { if (s.hands <= 0) fail('今日はもう手が回らない。続きは明日に。', 'No strength left today. Tomorrow, then.'); s.hands--; }
      if (cmd.step === FINISH_STEP[kindOf(i.form)]) {
        const f = cmd.finish;
        if (!f || !FINISHES[kindOf(i.form)].includes(f)) return fail('仕上げを選ぶ。', 'Choose a finish.');
        i.finish = f;
      }
      i.marks[cmd.step] = cmd.marks; i.mask = cmd.mask; i.step++;
      if (i.step < steps.length) return;
      const o = orderOf(s, i.order);
      i.result = appraise(i, i.finish!, { taste: o?.story ? endOf(o.story, i.finish!).taste : undefined, read: true, want: o?.want ?? null, weigh: o ? CLIENTS[o.client].weigh : null, richGold: s.upgrades.includes('gold') });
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
      handOver(x, o, i, i.finish!);
      return;
    }
    // 直さずに返すのも、直し方のうち
    case 'leave': {
      const o = need(s.orders.find((r) => r.id === cmd.order && r.state === 'open'));
      const i = need(itemOf(s, o.item));
      if (i.result) return fail('もう直してしまった。', 'It is already mended.');
      if (!i.seen.length) fail('まだ、ろくに見てもいない。', 'You have hardly looked at it.');
      handOver(x, o, i, 'leave');
      return;
    }
    case 'told': { const k = s.keeps.find((q) => q.story === cmd.story); if (k) k.told = true; return; }
    case 'bargain': {
      const v = need(s.visits[cmd.visit]), i = need(itemOf(s, v.item));
      if (v.bought || !v.bid || !i.shelf) return;
      v.bought = true; v.ask = v.bid; v.line = CLIENTS[v.client].buy; sell(x, i, v.bid);
      return;
    }
    case 'shelve': {
      const i = need(itemOf(s, cmd.item));
      if (!i.result || i.order !== null) return fail('棚に並べられるのは、直した仕入れ品だけ。', 'Only your own finished pieces go on the shelf.');
      if (!i.shelf && onShelf(s).length >= shelfSize(s)) fail('棚がいっぱい。', 'The shelf is full.');
      i.shelf = { tier: cmd.tier, since: i.shelf?.since ?? s.day };
      return;
    }
    case 'unshelve': need(itemOf(s, cmd.item)).shelf = null; return;
    case 'upgrade': {
      if (s.upgrades.includes(cmd.id)) fail('もう揃っている。', 'Already in the shop.');
      if (s.yen < UPGRADES[cmd.id].price) fail('持ち合わせが足りない。', 'Not enough yen.');
      s.upgrades.push(cmd.id);
      if (cmd.id === 'andon') s.hands++;
      pay(s, 'upgrade', UPGRADES[cmd.id].name, -UPGRADES[cmd.id].price);
      x.ev.push({ t: 'upgraded', id: cmd.id });
      return;
    }
    case 'openKura': s.opened = true; return;
    case 'next': {
      if (s.phase === 'morning') noon(x); else if (s.phase === 'noon') evening(x); else if (s.phase === 'evening') night(x);
      else { s.day++; morning(x); }
      x.ev.push({ t: 'phase', phase: s.phase });
      return;
    }
  }
}

/** 元の state は変更しない。操作が無効なら error を付けて元の state をそのまま返す */
export function apply(state: GameState, cmd: Command): Outcome {
  const x: Ctx = { s: structuredClone(state), ev: [] };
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
/** 見立てが三つとも当たっていたか */
export const fullyRead = (i: Item) => allRead(i);

export * from './types';
export * from './data';
export * from './calendar';
export * from './clues';
export * from './story';
export { appraise, gather, gradeOf } from './score';
