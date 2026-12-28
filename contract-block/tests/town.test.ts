import { describe, expect, it } from 'vitest';
import { apply, casino, createGame, fund, insurance, loan, nextBid, plotsOf, rentOf, worth, type GameState } from '../src/engine';
import { hammer, openAuction, settle } from '../src/engine/town';
import { openShops } from '../src/engine/ai';
import { money, rig, run, town } from './helpers';

const night = (s: GameState) => { const x = rig(s); settle(x); return x; };
const quietAuction = (s: GameState, plot: number) => {
  s.plots[plot]!.owner = null; s.plots[plot]!.contract = null;
  openAuction(rig(s), { plot, former: 'r1', reason: 'rent', claims: [], unsold: 0, seen: 0 });
};

describe('借金と区画の自動没収', () => {
  const pawn = (cash: number, take: 'plot' | 'sales' | null) => {
    const s = town({ 1: loan('金融', 400, 0.25, 1, take && { take, firstLien: false }) });
    run(s, 'you', { plot: 1, stake: 0 });
    s.actors.you.cash = cash; s.turn = 2;
    return s;
  };
  it('期日に足りていれば自動で返済され、信用が上がる', () => {
    const s = pawn(600, 'plot'); night(s);
    expect(s.actors.you).toMatchObject({ cash: 100 - rentOf(0, 2), repaid: 1, dues: 1 });
    expect(s.plots[0]!.owner).toBe('you'); expect(s.loans).toHaveLength(0);
  });
  it('1 CR でも足りなければ、区画の権利がそのまま貸し手に移る', () => {
    const s = pawn(499, 'plot'), x = night(s);
    expect(s.plots[0]!.owner).toBe('r1');
    expect(x.ev).toContainEqual({ t: 'taken', plot: 0, from: 'you', to: 'r1' });
    expect(s.actors.you).toMatchObject({ cash: 0, dues: 1, repaid: 0, broken: 1 });
    expect(s.loans).toHaveLength(0);
    // 競売は通らない。契約だけで所有権が動く
    expect(s.lots).toHaveLength(0);
  });
  it('売上担保なら、完済まで売上の半分が天引きされる', () => {
    const s = pawn(300, 'sales'); s.actors.you.cash = 300; night(s);
    expect(s.loans[0]).toMatchObject({ garnish: true, due: 200 });
    s.plots[0]!.owner = 'you'; s.lots = []; s.plots[0]!.contract = casino('賭場', 0, 2, 10, 500); s.actors.you.cash = 0;
    const lender = s.actors.r1.cash;
    run(s, 'r5', { plot: 0, stake: 100 }, false);
    expect([s.actors.you.cash, s.actors.r1.cash - lender, s.loans[0]!.due]).toEqual([50, 50, 150]);
  });
  it('担保のない貸付は、踏み倒されても何も取り返せない', () => {
    const s = pawn(499, null); night(s);
    expect(s.actors.you.cash).toBe(499 - rentOf(0, 2)); expect(s.plots[0]!.owner).toBe('you');
    expect(s.actors.you.notoriety).toBeGreaterThan(0);
  });
});

describe('家賃と差し押さえ', () => {
  it('家賃は日を追って段階的に上がり、VIP は高い', () => {
    const outer = [1, 4, 7, 10, 13].map((t) => rentOf(0, t));
    expect([...outer].sort((a, b) => a - b)).toEqual(outer); expect(new Set(outer).size).toBe(5);
    expect(rentOf(5, 1)).toBeGreaterThan(rentOf(0, 1) * 2);
  });
  it('払えない区画は即座に差し押さえられ、翌朝の競売に回る', () => {
    const s = town({ 3: casino('賭場', 0.5, 2, 10, 100) }, { r3: rentOf(3, 1) - 1 }); night(s);
    expect(s.plots[3]).toMatchObject({ owner: null, contract: null });
    expect(s.lots).toMatchObject([{ plot: 3, former: 'r3', reason: 'rent' }]);
    expect(s.actors.r3).toMatchObject({ cash: 0, broken: 1 });
  });
  it('複数の区画を持つ人は、払えた分だけを守れる', () => {
    const s = town({}, { r5: rentOf(5, 1) }); s.plots[0]!.owner = 'r5'; night(s);
    expect(plotsOf(s, 'r5').map((p) => p.id)).toEqual([5]);
  });
});

describe('強制競売', () => {
  it('前夜に差し押さえられた区画が、翌日の開始時に競売にかかる', () => {
    let s = town({}, { r5: 0, you: 1000 }); for (const p of s.plots) p.contract = null;
    s.actors.r5.cash = 0;
    // 住民の行動で偶然持ち直さないよう、給料で払えない額まで区画を持たせる
    for (const i of [5, 6, 9, 10]) s.plots[i]!.owner = 'r5';
    s = apply(s, { c: 'endTurn' }).state;
    expect(s.turn).toBe(2); expect(s.phase).toBe('auction'); expect(s.auction).not.toBeNull();
    expect(apply(s, { c: 'endTurn' }).error).toBeTruthy();
  });
  it('最高額を入れた人が、契約のない更地として区画を得る', () => {
    const s = town({}, { you: 5000 }); quietAuction(s, 6); s.lots = [];
    const r = apply(s, { c: 'bid', amount: 3000 });
    expect(r.error).toBeUndefined();
    expect(r.state.plots[6]).toMatchObject({ owner: 'you', contract: null });
    expect(r.state.actors.you.cash).toBe(2000);
    expect(r.state.phase).toBe('day');
  });
  it('AI は自分の上限まで競り返し、降りれば残った者に落ちる', () => {
    const s = town({}, { you: 5000 }); quietAuction(s, 6);
    const ask = nextBid(s.auction!), top = Math.max(...s.auction!.limits.map((l) => l.max));
    const r = apply(s, { c: 'bid', amount: ask });
    expect(r.state.auction!.leader!.id).not.toBe('you');
    expect(r.state.auction!.price).toBeGreaterThan(ask);
    const out = apply(r.state, { c: 'pass' }).state;
    expect(out.plots[6]!.owner).toMatch(/^r/);
    const sold = r.state.actors[out.plots[6]!.owner!].cash - out.actors[out.plots[6]!.owner!].cash;
    expect(sold).toBeLessThanOrEqual(top);
  });
  it('最低額に届かない入札と、所持金を超える入札は断る', () => {
    const s = town({}, { you: 400 }); quietAuction(s, 6);
    expect(apply(s, { c: 'bid', amount: nextBid(s.auction!) - 1 }).error).toContain('以上');
    expect(apply(s, { c: 'bid', amount: 401 }).error).toContain('所持金');
  });
  it('代金は未払いの相手に先に回り、残りは元の持ち主に戻る', () => {
    const s = town(); s.plots[6]!.owner = null;
    openAuction(rig(s), { plot: 6, former: 'r6', reason: 'insolvent', claims: [{ to: 'r7', amount: 100 }], unsold: 0, seen: 0 });
    Object.assign(s.auction!, { leader: { id: 'you', fund: null }, price: 400 });
    const before = money(s), a = s.actors.r7.cash, b = s.actors.r6.cash;
    hammer(rig(s));
    expect([s.actors.r7.cash - a, s.actors.r6.cash - b, s.actors.you.cash]).toEqual([100, 300, 600]);
    expect(money(s)).toBe(before);
  });
  it('共同買収ファンドが資金を束ねて落札し、組合員に売上が分配される', () => {
    const s = town({ 1: fund('束になる', 10, 500, 0, 0.5) }, { r2: 1000, r3: 1000 });
    run(s, 'r2', { plot: 1, stake: 300 }); run(s, 'r3', { plot: 1, stake: 100 });
    expect(s.plots[1]!.pool).toBe(400);
    for (const id of Object.keys(s.actors)) s.actors[id as 'r1'].cash = 0;
    quietAuction(s, 7);
    const r = apply(s, { c: 'pass' }).state;
    expect(r.plots[7]!.owner).toBe('r1'); expect(r.plots[1]!.pool).toBeLessThan(400);
    r.plots[7]!.contract = casino('組合の店', 0, 2, 10, 100); r.actors.you.cash = 100;
    const [m2, m3] = [r.actors.r2.cash, r.actors.r3.cash];
    run(r, 'you', { plot: 7, stake: 80 }, false);
    expect([r.actors.r2.cash - m2, r.actors.r3.cash - m3]).toEqual([30, 10]);
  });
  it('買い手がつかない区画は、翌朝に値を下げて出直す', () => {
    const s = town(); for (const id of Object.keys(s.actors)) s.actors[id as 'r1'].cash = 0;
    quietAuction(s, 6); const price = s.auction!.price;
    const x = rig(s); hammer(x);
    expect(s.lots).toMatchObject([{ plot: 6, unsold: 1 }]);
    openAuction(x, s.lots.shift()!);
    expect(s.auction!.price).toBeLessThan(price);
  });
});

describe('勝敗', () => {
  it('9区画を押さえた瞬間に勝つ', () => {
    const s = town({}, { you: 5000 }); for (let i = 0; i < 8; i++) s.plots[i]!.owner = 'you';
    quietAuction(s, 9);
    expect(apply(s, { c: 'bid', amount: 4000 }).state.ending).toMatchObject({ kind: 'monopoly' });
  });
  it('区画も金も失うと破産で終わる', () => {
    let s = town({}, { you: 0 });
    for (const id of Object.keys(s.actors)) if (id !== 'you') s.actors[id as 'r1'].cash = 0;
    s.plots[0]!.owner = 'r1';
    for (let i = 0; i < 40 && s.phase !== 'over'; i++) s = apply(s, { c: s.phase === 'auction' ? 'pass' : 'endTurn' }).state;
    expect(s.ending!.kind).toBe('bankrupt');
  });
  it('最終日は借金を清算してから、総資産で順位を決める', () => {
    let s = createGame(4); s.turn = 15; s.actors.you.cash = 50000;
    s = apply(s, { c: 'endTurn' }).state;
    expect(s.ending).toMatchObject({ kind: 'top', turn: 15 });
    expect(s.loans).toHaveLength(0);
    expect(s.ending!.ranking[0]).toEqual({ id: 'you', worth: worth(s, 'you') });
  });
});

describe('朝の街', () => {
  it('更地を得た住民は店を開き、全区画に契約が並ぶ', () => {
    const s = town({ 1: insurance('保険', 30, 0.5, 100) }); s.plots[0]!.contract = casino('店', 0.4, 2, 10, 50);
    openShops(rig(s, ...Array(100).fill(true)));
    expect(s.plots.every((p) => p.contract)).toBe(true);
  });
});
