/** エンジンの入口。UI も自動プレイもここだけを使う */
import { CLIENTS, CLIENT_IDS, FINISHES, FINISH_STEP, FORMS, FORM_IDS, GOAL_DAY, GRADE_FEE, GRADE_REP, RENT, SHELF_BASE, SHELF_MORE, START_YEN, STEPS, TIERS, UPGRADES, kindOf, wantOf } from './data';
import { chance, int, pick, shuffle, weighted } from './rng';
import { appraise } from './score';
import type { ClientId, Command, Craft, Entry, FormId, GameEvent, GameState, Grade, Item, L, Offer, Order, Outcome, Tier } from './types';

export const STATE_VERSION = 1;
class UserError extends Error { constructor(readonly text: L) { super(text.ja); } }
const fail = (ja: string, en: string): never => { throw new UserError({ ja, en }); };
interface Ctx { s: GameState; ev: GameEvent[] }

export const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
const round = (n: number, to = 500) => Math.round(n / to) * to;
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

const freshItem = (s: GameState, form: FormId, p: Partial<Item>): Item => ({
  id: s.nextId++, form, seed: int(s, 1, 1e6), name: int(s, 0, FORMS[form].names.length - 1), mark: chance(s, 0.35), found: false, order: null, cost: 0,
  step: 0, marks: {}, finish: null, mask: null, result: null, shelf: null, ...p,
});
const pay = (s: GameState, kind: Entry['kind'], label: L, yen: number) => { s.yen += yen; s.ledger.push({ kind, label, yen }); };

function morning(x: Ctx) {
  const { s } = x;
  s.phase = 'morning'; s.hands = handsOf(s); s.visits = []; s.ledger = [];
  const n = s.rep >= 25 ? 4 : 3;
  const forms = shuffle(s, FORM_IDS).slice(0, n);
  // 初日は、種類の違う品が並ぶようにする
  if (s.day === 1) forms.splice(0, 3, 'shino', 'tetsubin', 'natsume');
  s.offers = forms.map((form): Offer => {
    const mark = chance(s, s.day === 1 && form === 'tetsubin' ? 1 : 0.38);
    return { id: s.nextId++, form, seed: int(s, 1, 1e6), name: int(s, 0, FORMS[form].names.length - 1), mark, found: false, price: round(FORMS[form].value * (0.28 + int(s, 0, 18) / 100)), sold: false };
  });
}
function callClient(x: Ctx) {
  const { s } = x;
  const busy = new Set(s.orders.filter((o) => o.state === 'open' || o.state === 'waiting').map((o) => o.client));
  const free = CLIENT_IDS.filter((c) => CLIENTS[c].from <= s.day && !busy.has(c));
  const client: ClientId | null = s.day === 1 ? 'osumi' : weighted(s, free, (c) => (s.orders.some((o) => o.client === c) ? 0.4 : 1) * (1 + (CLIENTS[c].purse - 0.75) * s.rep / 40));
  if (!client) return;
  const forms = FORM_IDS.filter((f) => CLIENTS[client].likes.includes(kindOf(f)));
  const form: FormId = s.day === 1 ? 'raku' : pick(s, forms);
  const it = freshItem(s, form, { mark: false });
  const o: Order = { id: s.nextId++, client, item: it.id, want: wantOf(client, form), fee: round(FORMS[form].value * (0.3 + int(s, 0, 8) / 100) * CLIENTS[client].purse), due: s.day + (s.day === 1 ? 1 : 2), state: 'waiting' };
  it.order = o.id;
  s.items.push(it); s.orders.push(o);
}
function noon(x: Ctx) {
  const { s } = x;
  s.phase = 'noon';
  callClient(x);
  if (s.day > 1 && s.rep >= 14 && chance(s, 0.45)) callClient(x);
}
function evening(x: Ctx) {
  const { s } = x;
  s.phase = 'evening';
  // 返事をしないまま夕方になった依頼は、客が持ち帰る
  for (const o of s.orders) if (o.state === 'waiting') decline(s, o);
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
    s.visits.push({ client, item: it.id, ask, bought, line: bought ? pick(s, BUY_LINES) : tier === 'fair' ? pick(s, PASS_LINES) : pick(s, DEAR_LINES) });
    if (!bought) continue;
    it.shelf = null;
    s.stats.sold++; s.stats.best = Math.max(s.stats.best, ask);
    s.rep = clamp(s.rep + (it.result!.grade === 'S' ? 2 : it.result!.grade === 'A' ? 1 : 0), 0, 100);
    pay(s, 'sale', titleOf(it), ask);
    x.ev.push({ t: 'sold', item: it.id, yen: ask });
  }
}
const BUY_LINES: L[] = [{ ja: '目が合ってしまった。連れて帰ります。', en: 'Our eyes met. It is coming home with me.' }, { ja: 'この景色、いただきましょう。', en: 'I will take this little landscape.' }, { ja: '直した跡が、いちばんいい。', en: 'The mend is the best part.' }];
const PASS_LINES: L[] = [{ ja: '少し、考えさせてください。', en: 'Let me think on it a while.' }, { ja: 'いいお店ですね。また来ます。', en: 'A lovely shop. I will be back.' }];
const DEAR_LINES: L[] = [{ ja: 'うーん、少しお高いですね。', en: 'Hmm, a little dear for me.' }, { ja: 'この値なら、もう一段の仕上げが見たい。', en: 'At that price, I would expect a finer finish.' }];

function decline(s: GameState, o: Order) { o.state = 'declined'; s.items = s.items.filter((i) => i.id !== o.item); }
function night(x: Ctx) {
  const { s } = x;
  s.phase = 'night';
  for (const o of s.orders) {
    if (o.state !== 'open' || o.due > s.day) continue;
    o.state = 'failed'; s.items = s.items.filter((i) => i.id !== o.item);
    s.rep = clamp(s.rep - 8, 0, 100);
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
    version: STATE_VERSION, seed: seed | 0, rng: seed | 0, day: 1, phase: 'morning', yen: START_YEN, rep: 0, hands: 2, items: [], offers: [], orders: [], visits: [], upgrades: [],
    ledger: [], history: [], nextId: 1, stats: { repaired: 0, sold: 0, delivered: 0, best: 0, marks: 0, s: 0 }, opened: false,
  };
  morning({ s, ev: [] });
  return s;
}

const okCraft = (c: Craft) => [c.clean, c.precise, c.patina].every((n) => Number.isFinite(n) && n >= 0 && n <= 100);
function dispatch(x: Ctx, cmd: Command) {
  const { s } = x;
  const need = <T>(v: T | undefined | null): T => v ?? fail('その品は見当たらない。', 'That piece is not here.');
  switch (cmd.c) {
    case 'find': {
      const o = need(s.offers.find((f) => f.id === cmd.offer && !f.sold));
      if (!o.mark || o.found) return;
      o.found = true; s.stats.marks++;
      x.ev.push({ t: 'found', form: o.form });
      return;
    }
    case 'buy': {
      if (s.phase !== 'morning') fail('市は朝のうちだけ。', 'The market is only open in the morning.');
      const o = need(s.offers.find((f) => f.id === cmd.offer && !f.sold));
      if (s.yen < o.price) fail('持ち合わせが足りない。', 'Not enough yen.');
      o.sold = true;
      const it: Item = { ...freshItem(s, o.form, {}), seed: o.seed, name: o.name, mark: o.mark, found: o.found, cost: o.price };
      s.items.push(it);
      pay(s, 'buy', titleOf(it), -o.price);
      x.ev.push({ t: 'bought', item: it.id });
      return;
    }
    case 'discover': {
      const i = need(itemOf(s, cmd.item));
      if (!i.mark || i.found || i.result) return;
      i.found = true; s.stats.marks++;
      x.ev.push({ t: 'found', form: i.form });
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
      i.result = appraise(i, i.finish!, { want: o?.want ?? null, weigh: o ? CLIENTS[o.client].weigh : null, richGold: s.upgrades.includes('gold') });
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
      const g = i.result.grade;
      const fee = feeOf(o, g);
      o.state = 'done'; s.items = s.items.filter((k) => k.id !== i.id);
      const rep = GRADE_REP[g];
      s.rep = clamp(s.rep + rep, 0, 100); s.stats.delivered++;
      pay(s, 'fee', { ja: `${CLIENTS[o.client].name.ja} 修理代`, en: `Repair for ${CLIENTS[o.client].name.en}` }, fee);
      x.ev.push({ t: 'delivered', order: o.id, fee, rep });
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
/** 七日目の夜に、蔵開きの評価を見せる */
export const kuraReady = (s: GameState) => s.day >= GOAL_DAY && s.phase === 'night' && !s.opened;

export * from './types';
export * from './data';
export { appraise, gather, gradeOf } from './score';
