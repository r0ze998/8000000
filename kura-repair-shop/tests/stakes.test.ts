/** 賭けの規則。朝の目・見積もり・仕上げ・夕の客・先代の掛け・三つの軸 */
import { describe, expect, it } from 'vitest';
import { DEBTS, FINISHES, LAST_DAY, STATE_VERSION, UPGRADES, VOWS, apply, canRush, canTag, costOf, createGame, dealPrice, dueTonight, eyesOf, feeOf, finishValue, gradeOf, itemOf, kindOf, loanOn, natureOf, onShelf, owedOf, pardon, payOf, redeemOf, revive, roomOf, signLine, soFar, stakesOf, stirOf, willOf, type Command, type GameState, type Manner, type Mood } from '../src/engine';
import { playRun } from '../src/engine/bot';

const run = (s: GameState, ...cs: Command[]) => cs.reduce((a, c) => { const o = apply(a, c); if (o.error) throw new Error(`${c.c}: ${o.error.ja}`); return o.state; }, s);
const fails = (s: GameState, c: Command) => expect(apply(s, c).error, c.c).toBeDefined();
/** 直し終えた店の品を、棚に一つ置いた昼 */
function shopWith(grade: 'S' | 'A' | 'B' = 'A', seed = 5) {
  let s = createGame(seed); s.yen = 50000; s = run(s, { c: 'buy', offer: s.offers[0]!.id }, { c: 'next' });
  const it = s.items.find((i) => i.cost > 0)!; it.step = 7; it.result = { clean: 85, precise: 85, patina: 85, insight: 80, taste: 90, total: grade === 'S' ? 92 : grade === 'A' ? 84 : 70, grade, finish: 'silver', value: 5000, flaws: [] }; it.finish = 'silver';
  s = run(s, { c: 'shelve', item: it.id, tier: 'fair' }); return { s, id: it.id };
}

describe('朝の目', () => {
  it('市の日は多く、ルーペと試しに一つずつ使い、尽きたら見極められない', () => {
    let s = createGame(2); expect(s.eyes).toBe(5); const [a, b, c] = s.offers;
    s = run(s, { c: 'find', offer: a!.id, what: 'origin' }, { c: 'test', offer: a!.id, row: 'origin' }); expect(s.eyes).toBe(3);
    s = run(s, { c: 'find', offer: a!.id, what: 'origin' }, { c: 'test', offer: a!.id, row: 'origin' }); expect(s.eyes, '見た所は、もう減らない').toBe(3);
    s = run(s, { c: 'find', offer: b!.id, what: 'mark' }, { c: 'test', offer: b!.id, row: 'origin' }, { c: 'find', offer: c!.id, what: 'origin' }); expect(s.eyes).toBe(0);
    expect(s.offers[1]!.seen, '銘に当てれば、素性の跡も見える').toContain('origin'); fails(s, { c: 'test', offer: c!.id, row: 'origin' });
    s.upgrades.push('loupe'); expect(eyesOf(s)).toBe(7); s.day = 4; expect(eyesOf(s)).toBe(5);
  });
  it('少し負けてもらうのは必ず通るが、そのあとは言い当てられない', () => {
    let s = createGame(2); const o = s.offers[3]!; s = run(s, { c: 'plead', offer: o.id }); expect(s.offers[3]!.price).toBeLessThan(o.price); expect(s.offers[3]!.price).toBeGreaterThan(o.price * 0.85);
    s = run(s, { c: 'find', offer: o.id, what: 'origin' }); fails(s, { c: 'haggle', offer: o.id, claim: 'fake' }); fails(s, { c: 'plead', offer: o.id });
  });
});

describe('見積もり', () => {
  const o = (vow: 'safe' | 'usual' | 'vow') => ({ fee: 2000, vow });
  it('請け合うほど、最上では多く、届かなければ少ない', () => {
    expect(feeOf(o('vow'), 'S')).toBeGreaterThan(feeOf(o('usual'), 'S')); expect(feeOf(o('usual'), 'S')).toBeGreaterThan(feeOf(o('safe'), 'S'));
    for (const g of ['A', 'B', 'C'] as const) { expect(feeOf(o('vow'), g)).toBeLessThan(feeOf(o('usual'), g)); expect(VOWS.vow.rep[g]).toBeLessThan(0); } expect(feeOf(o('safe'), 'B')).toBeGreaterThan(feeOf(o('usual'), 'B'));
  });
  it('急ぎは期日が一日早まり、二割増し。甘い継ぎで納めると、上乗せは消える', () => {
    let s = run(createGame(2), { c: 'next' }); const o0 = s.orders[0]!, i = itemOf(s, o0.item)!; expect(canRush(o0, i.form, s.day)).toBe(true);
    s = run(s, { c: 'answer', order: o0.id, yes: true, vow: 'usual', rush: true }); const q = s.orders[0]!; expect(q.due).toBe(o0.due - 1); expect(q.fee).toBeGreaterThan(o0.fee * 1.15);
    const it = itemOf(s, q.item)!, r = { clean: 84, precise: 84, patina: 84, insight: 80, taste: 84, total: 84, grade: 'A' as const, finish: 'gold' as const, value: 1, flaws: [] };
    it.result = r; const good = payOf(s, q, it); it.result = { ...r, flaws: ['soft'] }; expect(payOf(s, q, it)).toBeLessThan(o0.fee); expect(good).toBeGreaterThan(o0.fee);
    expect(canRush({ due: s.day + 1, back: null }, i.form, s.day)).toBe(false);
  });
});

describe('仕上げの賭け', () => {
  it('金は振れ幅が大きく、朱と共直しは小さい。選ぶ前に見える', () => {
    const swing = (f: 'gold' | 'silver' | 'red' | 'tomo') => finishValue(f, 'S') / finishValue(f, 'B'); expect(swing('gold')).toBeGreaterThan(swing('silver')); expect(swing('silver')).toBeGreaterThan(swing('red')); expect(swing('silver')).toBeGreaterThan(swing('tomo'));
    const { s, id } = shopWith(), i = itemOf(s, id)!, best = (g: number) => FINISHES[kindOf(i.form)].filter((f) => f !== 'yobi').reduce((a, f) => (stakesOf(s, i, f)[g]!.yen > stakesOf(s, i, a)[g]!.yen ? f : a)); expect(best(0)).toBe('gold'); expect(best(2)).not.toBe('gold');
  });
  it('ここまでの手は、済んだ工程から読める', () => { expect(soFar({ form: 'raku', marks: {} })).toBeNull(); expect(soFar({ form: 'raku', marks: { dust: { clean: 80, precise: 80, patina: 80 } } })).toBeGreaterThan(75); });
});

describe('夕の客', () => {
  it('粘れる幅は、人柄・懐・しぐさだけで決まり、値の話を嫌う二人は、値札どおりまでは呑まない', () => {
    const moods: Mood[] = ['flush', 'gift', 'idle', 'lean'], ways: Manner[] = ['hold', 'count', 'door'];
    for (const c of ['osumi', 'soan', 'okami', 'whitlock', 'jakuen', 'kuramochi', 'mio', 'laurent'] as const) { const all = new Set(moods.flatMap((m) => ways.map((w) => roomOf(c, m, w)))); expect(all.size, c).toBe(c === 'soan' || c === 'jakuen' ? 2 : 3); expect(all.has(0) && all.has(1), c).toBe(true); expect(natureOf(c).en).toBeTruthy(); }
    for (const w of ways) for (let k = 0; k < 3; k++) expect(signLine(w, k).ja).toBeTruthy();
  });
  it('昼のうちに来る人が分かり、終いの一人だけは伏せてある', () => {
    for (let seed = 1; seed < 30; seed++) { const s = run(createGame(seed), { c: 'next' }); expect(s.coming.length).toBeGreaterThan(0); if (s.coming.length > 1) { expect(s.coming.at(-1)!.known).toBe(false); expect(s.coming[0]!.known).toBe(true); } }
  });
  /** 言い値の出た夕方を探す */
  const torn = (want: 0 | 1 | 2) => { for (let seed = 1; seed < 400; seed++) { const { s, id } = shopWith('A', seed); let q = run(s, { c: 'shelve', item: id, tier: 'bold' }, { c: 'next' }); for (let n = 0; n < 6; n++) { const v = q.visits.at(-1); if (v?.bid && !v.bought && roomOf(v.client, v.mood, v.manner!) === want) return { q, id, n: q.visits.length - 1, v }; const m = q.visits.length; q = run(q, { c: 'guest' }); if (q.visits.length === m) break; } } throw new Error('見つからない'); };
  it('余地があれば間の値でも通り、無いのに粘ると、その人は品を見なくなり、札も一段下がる', () => {
    const yes = torn(1), a = run(yes.q, { c: 'bargain', visit: yes.n, how: 'push' }); expect(a.visits[yes.n]!.bought).toBe(true); expect(a.yen).toBe(yes.q.yen + dealPrice(yes.v)); expect(run(yes.q, { c: 'bargain', visit: yes.n, how: 'hold' }).visits[yes.n]!.left).toBe(true);
    const no = torn(0), b = run(no.q, { c: 'bargain', visit: no.n, how: 'push' }); expect(b.visits[no.n]!.left).toBe(true); expect(b.yen).toBe(no.q.yen); expect(b.spurned).toContainEqual({ client: no.v.client, item: no.id });
    const i = itemOf(b, no.id)!; expect(i.cap).toBe('fair'); expect(i.shelf!.tier).toBe('fair'); expect(canTag(i, 'bold')).toBe(false); fails({ ...b, phase: 'noon' }, { c: 'shelve', item: no.id, tier: 'bold' });
    expect(run(no.q, { c: 'bargain', visit: no.n, how: 'take' }).yen).toBe(no.q.yen + no.v.bid!);
    const two = torn(2); expect(run(two.q, { c: 'bargain', visit: two.n, how: 'hold' }).yen).toBe(two.q.yen + two.v.ask);
  });
  it('昼に見えた「買いそう」は、夕方に裏切らない', () => {
    let seen = 0; for (let seed = 1; seed < 60; seed++) { const { s } = shopWith('A', seed), g = s.coming[0]!, i = onShelf(s)[0]!, st = stirOf(willOf(s.rep, g, i), 'fair'); const v = run(s, { c: 'next' }).visits[0]!; expect(v.client).toBe(g.client); expect(v.bought).toBe(st === 'buy'); seen++; } expect(seen).toBeGreaterThan(50);
  });
});

describe('先代の掛け', () => {
  const night = (yen: number, day = DEBTS[0]!.day) => { const s = createGame(3); s.day = day; s.phase = 'night'; s.yen = yen; s.rep = 20; return s; };
  it('期日の前に払えば少し安く、当夜は額面。払い切れば、粉が安くなる', () => {
    const s = night(50000), d = s.debt[0]!; expect(dueTonight(s)).toBe(true); expect(owedOf(s, d)).toBe(d.yen); expect(owedOf({ ...s, day: 1 }, d)).toBeLessThan(d.yen);
    const was = costOf(s, 'gold'), t = run(s, { c: 'pay' }, { c: 'pay' }, { c: 'pay' }); expect(t.debt).toHaveLength(0); expect(costOf(t, 'gold')).toBeLessThan(was); fails(t, { c: 'pay' });
  });
  it('足りなければ質に入れられ、あとで一割増しで請け出せる', () => {
    let s = night(1500); s.upgrades = ['andon']; s = run(s, { c: 'pawn', upgrade: 'andon' }); expect(s.yen).toBe(1500 + loanOn('andon')); expect(s.upgrades).toEqual([]); fails(s, { c: 'upgrade', id: 'andon' });
    s = run(s, { c: 'pay' }); s.yen = 20000; const p = s.pawned[0]!; expect(redeemOf(s, p.loan)).toBeGreaterThan(p.loan); s = run(s, { c: 'redeem', id: p.id }); expect(s.upgrades).toEqual(['andon']); expect(s.pawned).toEqual([]); expect(loanOn('andon')).toBeLessThan(UPGRADES.andon.price);
  });
  it('待ってもらえば、評判が落ちて次に乗る。黙って灯りを消しても、店はつぶれない', () => {
    const s = night(100), t = run(s, { c: 'wait' }); expect(t.rep).toBe(14); expect(t.debt[0]!.yen).toBe(DEBTS[1]!.yen + Math.round(DEBTS[0]!.yen * 1.15));
    const u = run(s, { c: 'next' }); expect(u.day).toBe(s.day + 1); expect(u.debt).toEqual(t.debt); const v = run(night(9000), { c: 'next' }); expect(v.debt).toHaveLength(2); expect(v.yen).toBe(9000 - DEBTS[0]!.yen);
    const w = playRun(3, 'idle').state; expect(w.day).toBe(LAST_DAY); expect(w.yen).toBeGreaterThanOrEqual(0);
  });
});

describe('三つの軸', () => {
  it('別々に効き、途中で変えられる', () => {
    const s = createGame(4, { hand: 'easy', eye: 'easy', till: 'easy' }); expect(s.eyes).toBe(7); expect(owedOf({ ...s, day: 3 }, s.debt[0]!)).toBe(2100); const t = run(s, { c: 'temper', set: { eye: 'hard' } }); expect(t.eyes).toBe(4); expect(t.temper).toEqual({ hand: 'easy', eye: 'hard', till: 'easy' });
    expect(pardon({ clean: 50, precise: 100, patina: 80 }, 'easy')).toEqual({ clean: 65, precise: 100, patina: 86 }); expect(gradeOf(92)).toBe('S'); expect(gradeOf(92, 'hard')).toBe('A'); expect(gradeOf(80, 'hard')).toBe('B');
  });
  it('古い保存も、途中から掛けを背負って続けられる', () => {
    for (const version of [3, 4, 5]) { const s = structuredClone(createGame(7)) as unknown as Record<string, unknown>; for (const k of ['eyes', 'temper', 'debt', 'pawned', 'coming', 'spurned']) delete s[k]; const r = revive({ ...s, version, day: 5 }, STATE_VERSION)!; expect(r.version).toBe(STATE_VERSION); expect(r.debt.map((d) => d.day)).toEqual([7, 10]); expect(run(r, { c: 'next' }).phase).toBe('noon'); }
  });
});
