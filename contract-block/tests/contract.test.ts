import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { apply, audit, gasOf, opportunities, casino, crash, createGame, exposure, findings, fund, insurance, loan, make, owed, pact, relief, type Audit } from '../src/engine';
import { explore } from '../src/engine/audit';
import { patch, sweeten } from '../src/engine/ai';
import { combo, money, run, town } from './helpers';

const plotLien = { take: 'plot', firstLien: true } as const;

describe('7ブロックの自動執行', () => {
  it('entry と payout：外れれば参加費が店へ、当たれば倍率ぶんが客へ動く', () => {
    const lose = town({ 1: casino('賭場', 0.5, 3, 10, 100) });
    run(lose, 'you', { plot: 1, stake: 100 }, false);
    expect([lose.actors.you.cash, lose.actors.r1.cash, lose.actors.you.lossToday]).toEqual([900, 1100, 100]);
    const win = town({ 1: casino('賭場', 0.5, 3, 10, 100) });
    run(win, 'you', { plot: 1, stake: 100 }, true);
    expect([win.actors.you.cash, win.actors.r1.cash, win.actors.you.lossToday]).toEqual([1200, 800, 0]);
  });
  it('entry：範囲の外の金額と、足りない所持金を断る', () => {
    const s = town({ 1: casino('賭場', 0.5, 2, 10, 100) }, { you: 50 });
    for (const stake of [9, 101, 60, 10.5]) expect(() => run(s, 'you', { plot: 1, stake })).toThrow();
    expect(s.actors.you.cash).toBe(50);
  });
  it('condition：状態条件は利用した瞬間に確かめる', () => {
    const gate = (condition: Parameters<typeof make>[1]['condition']) => town({ 1: make('配る', { condition, payout: { mult: 0, basis: 'stake', cap: null, ownerCut: 0, memberShare: 0 } }) });
    const poor = gate({ t: 'cashMax', max: 500 });
    expect(() => run(poor, 'you', { plot: 1, stake: 0 })).toThrow('500 CR 以下');
    const good = gate({ t: 'creditMin', min: 0.5 }); good.actors.you.dues = 4; good.actors.you.repaid = 1;
    expect(() => run(good, 'you', { plot: 1, stake: 0 })).toThrow('返済率');
    const bad = gate({ t: 'notorietyMax', max: 20 }); bad.actors.you.notoriety = 21;
    expect(() => run(bad, 'you', { plot: 1, stake: 0 })).toThrow('悪名度');
    const lost = town({ 1: relief('見舞金', 10, 50, 0.5, 200) });
    expect(() => run(lost, 'you', { plot: 1, stake: 10 })).toThrow('負けた人');
    lost.actors.you.lossToday = 300;
    run(lost, 'you', { plot: 1, stake: 10 });
    expect(lost.actors.you.cash).toBe(1000 - 10 + 150);
  });
  it('payout：オーナーの取り分と、組合員への自動分配', () => {
    const cut = town({ 1: casino('賭場', 0.5, 2, 10, 100, 0.1) });
    run(cut, 'you', { plot: 1, stake: 100 }, true);
    expect(cut.actors.you.cash).toBe(1000 - 100 + 180);
    const s = town({ 1: casino('組合の賭場', 0.5, 2, 10, 100) });
    s.plots[1]!.share = { rate: 0.4, members: { r2: 300, r3: 100 } };
    run(s, 'you', { plot: 1, stake: 100 }, false);
    expect([s.actors.r2.cash, s.actors.r3.cash, s.actors.r1.cash]).toEqual([1030, 1010, 1060]);
  });
  it('payout：払い切れない店は、あるだけ払って即座に差し押さえになる', () => {
    const s = town({ 1: casino('無謀', 0.5, 10, 10, 100) }, { r1: 200 });
    const before = money(s), x = run(s, 'you', { plot: 1, stake: 100 }, true);
    expect(s.actors.you.cash).toBe(900 + 300);
    expect(s.actors.r1).toMatchObject({ cash: 0, broken: 1 });
    expect(s.plots[1]).toMatchObject({ owner: null, contract: null });
    expect(s.lots[0]).toMatchObject({ plot: 1, former: 'r1', reason: 'insolvent', claims: [{ to: 'you', amount: 700 }] });
    expect(x.ev.some((e) => e.t === 'seized')).toBe(true);
    expect(money(s)).toBe(before);
  });
  it('debt：元金が渡り、利息つきの返済と担保が記録される', () => {
    const s = town({ 1: loan('金融', 400, 0.25, 2, plotLien) });
    run(s, 'you', { plot: 1, stake: 0 });
    expect(s.actors.you.cash).toBe(1400);
    expect(s.loans[0]).toMatchObject({ lender: 'r1', borrower: 'you', due: 500, dueTurn: 3, pledge: 0 });
    s.used = [];
    expect(() => run(s, 'you', { plot: 1, stake: 0 })).toThrow('まだ残っている');
  });
  it('collateral：二重担保を断る契約だけが断る', () => {
    const s = town({ 1: loan('甲', 200, 0.1, 2, plotLien), 2: loan('乙', 200, 0.1, 2, { take: 'plot', firstLien: false }), 3: loan('丙', 200, 0.1, 2, plotLien) });
    run(s, 'you', { plot: 1, stake: 0 });
    run(s, 'you', { plot: 2, stake: 0 });
    expect(() => run(s, 'you', { plot: 3, stake: 0 })).toThrow('二重担保');
    expect(owed(s, 'you')).toBe(440);
  });
  it('crossPlot：他の区画の破綻を参照した契約が、連鎖して発動する', () => {
    const s = town({ 1: casino('無謀', 0.5, 10, 10, 100), 2: crash('破綻くじ', 10, 100, 5, 2) }, { r1: 100, r2: 150 });
    run(s, 'you', { plot: 2, stake: 100 });
    run(s, 'you', { plot: 1, stake: 100 }, true);
    // 賭場が破綻 → くじの 500 が発動 → くじ屋も払い切れず破綻
    expect(s.lots.map((l) => l.plot)).toEqual([1, 2]);
    expect(s.actors.you.cash).toBe(1000 - 200 + 200 + 250);
  });
  it('crossPlot：不戦条約を破ると保証金を失う', () => {
    const s = town({ 1: pact('条約', 100, 1.1, 3), 2: casino('賭場', 0.5, 2, 10, 100) });
    s.plots[2]!.owner = 'r1';
    run(s, 'you', { plot: 1, stake: 100 });
    expect(s.actors.you.cash).toBe(900);
    run(s, 'you', { plot: 2, stake: 50 }, true);
    expect(s.positions).toHaveLength(0);
    expect(s.actors.you.cash).toBe(900 + 50);
    expect(s.actors.r1.cash).toBe(1000 - 50 + 100);
  });
  it('署名した契約は、あとで店が v2 に書き換えても変わらない', () => {
    const s = town({ 1: insurance('保険', 20, 1, 500), 2: casino('賭場', 0.5, 2, 10, 200) });
    run(s, 'you', { plot: 1, stake: 20 });
    s.plots[1]!.contract = insurance('改悪保険', 20, 0.1, 10);
    run(s, 'you', { plot: 2, stake: 200 }, false);
    expect(s.actors.you.cash).toBe(1000 - 20 - 200 + 200);
  });
});

describe('2区画コンボ', () => {
  const A = { plot: 1, stake: 40 }, B = { plot: 2, stake: 300 };
  const pair = (rate = 1.3, own = false) => town({ 1: insurance('全額+3割', 40, rate, 800, own), 2: casino('天国か地獄', 0.35, 2.6, 50, 500) });
  it('損失補填保険 → ハイリスク賭博：負けても勝っても増える', () => {
    const lose = pair(); combo(lose, 'you', [A, B], false);
    expect(lose.actors.you.cash - 1000).toBe(-40 - 300 + 390);
    expect(lose.actors.r1.cash - 1000).toBe(40 - 390);
    const win = pair(); combo(win, 'you', [A, B], true);
    expect(win.actors.you.cash - 1000).toBe(-40 - 300 + 780);
    expect(lose.positions).toHaveLength(0);
  });
  it('保険屋の金庫を超える額で負けると、保険屋ごと破産させる', () => {
    const s = pair(); s.actors.r1.cash = 100;
    combo(s, 'you', [A, B], false);
    expect(s.actors.r1).toMatchObject({ cash: 0, broken: 1 });
    expect(s.lots[0]!.claims).toEqual([{ to: 'you', amount: 390 - 140 }]);
    expect(s.actors.you.notoriety).toBeGreaterThanOrEqual(12);
  });
  it('自分の店でわざと負けて保険金を抜ける。除外条項があれば抜けない', () => {
    for (const [own, gain] of [[false, 390 - 40], [true, -40]] as const) {
      const s = pair(1.3, own); s.plots[0]!.contract = casino('自作自演', 0.01, 5, 10, 400);
      combo(s, 'you', [A, { plot: 0, stake: 300 }], false);
      expect(s.actors.you.cash - 1000).toBe(gain);
    }
  });
  it('1件目が使えなければ全体が不成立、2件目が条件に合わなければ1件目だけ確定する', () => {
    const s = pair();
    expect(apply(s, { c: 'use', steps: [{ plot: 1, stake: 41 }, B] })).toMatchObject({ state: s, error: expect.any(String) });
    expect(apply(s, { c: 'use', steps: [A, A] }).error).toContain('別々');
    const t = town({ 1: casino('賭場', 0.5, 2, 10, 200), 2: relief('見舞金', 10, 50, 0.5, 200) });
    combo(t, 'you', [{ plot: 1, stake: 100 }, { plot: 2, stake: 10 }], true);
    expect(t.actors.you.cash).toBe(1100);
  });
  it('コンボは行動を1つしか使わず、同じ店は1日1回しか使えない', () => {
    const r = apply(pair(), { c: 'use', steps: [A, B] });
    expect(r.state.ap).toBe(2);
    expect(apply(r.state, { c: 'use', steps: [B] }).error).toContain('1日1回');
  });
});

describe('4軒までの連鎖', () => {
  const crashy = () => town({ 1: insurance('全額+3割', 40, 1.3, 800), 2: casino('天国か地獄', 0.35, 2.6, 50, 500), 3: crash('破綻予報', 20, 120, 3, 2), 4: relief('見舞金', 15, 50, 0.5, 200) }, { r1: 420 });
  const full = [{ plot: 3, stake: 120 }, { plot: 1, stake: 40 }, { plot: 2, stake: 360 }, { plot: 4, stake: 15 }];
  it('予報 → 保険 → 賭博 → 見舞金：1回の負けが、破綻と支払いを次々に呼ぶ', () => {
    const s = crashy(), before = money(s), x = combo(s, 'you', full, false);
    // 保険 460（全額 468 に届かず破綻）、予報 360、見舞金 180、ガス代 40
    expect(s.actors.you.cash - 1000).toBe(-120 - 40 - 360 - 15 - 40 + 460 + 360 + 180);
    expect(s.lots.map((l) => l.plot)).toEqual([1]);
    expect(x.ev.filter((e) => e.t === 'claim').map((e) => e.plot)).toEqual([1, 3, 4]);
    expect(money(s)).toBe(before - 40);
  });
  it('途中の1軒が条件に合わなければ、そこだけ飛ばす', () => {
    const s = crashy(); combo(s, 'you', full, true);
    expect(s.actors.you.cash - 1000).toBe(-120 - 40 - 40 - 360 + 936);
  });
  it('2軒まではガス代がかからず、5軒と重複は断る', () => {
    expect([1, 2, 3, 4].map(gasOf)).toEqual([0, 0, 15, 40]);
    expect(apply(crashy(), { c: 'use', steps: [...full, { plot: 5, stake: 0 }] }).error).toContain('4軒');
    expect(apply(crashy(), { c: 'use', steps: [full[0]!, full[1]!, full[0]!] }).error).toContain('別々');
  });
  it('長い連鎖でも、監査の分岐のどれかが本番と一致する', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const s = createGame(seed), best = opportunities(s, 'you', { pairs: true, depth: 4 }).find((o) => o.steps.length > 2)!;
      const a = audit(s, 'you', best.steps) as Audit, r = apply(s, { c: 'use', steps: best.steps });
      expect(r.error).toBeUndefined();
      expect(a.outcomes.map((o) => o.net)).toContain(r.state.actors.you.cash - s.actors.you.cash);
    }
  });
});

describe('組み込み', () => {
  const shop = (holder: 'owner' | 'guest', to = 2) => ({ ...casino('組み込み賭場', 0.5, 3, 10, 200), call: { plot: to, holder } });
  const kids = (holder: 'owner' | 'guest', own = false) => town({ 1: shop(holder), 2: insurance('保険', 20, 1, 800, own) });
  it('店を守る：当てられた損を、組み込んだ保険から受け取ってから客に払う', () => {
    const s = kids('owner'); run(s, 'you', { plot: 1, stake: 100 }, true);
    expect([s.actors.you.cash, s.actors.r1.cash, s.actors.r2.cash]).toEqual([1200, 1000 - 200 - 20 + 200, 1000 + 20 - 200]);
    const t = kids('owner'); run(t, 'you', { plot: 1, stake: 100 }, false);
    expect([t.actors.you.cash, t.actors.r1.cash, t.actors.r2.cash]).toEqual([900, 1080, 1020]);
    expect(t.positions).toHaveLength(0);
  });
  it('客に付ける：掛金は店が払い、客の負けを保険屋が埋める', () => {
    const s = kids('guest'); run(s, 'you', { plot: 1, stake: 100 }, false);
    expect([s.actors.you.cash, s.actors.r1.cash, s.actors.r2.cash]).toEqual([1000, 1080, 920]);
  });
  it('寄りかかった保険屋が倒れると、店も払えずに共倒れになる', () => {
    const s = kids('owner'); s.actors.r1.cash = 0; s.actors.r2.cash = 30;
    run(s, 'you', { plot: 1, stake: 100 }, true);
    expect(s.lots.map((l) => l.plot)).toEqual([2, 1]);
  });
  it('「自分の店での負けは対象外」の保険では、店を守れない', () => {
    const s = kids('owner', true); run(s, 'you', { plot: 1, stake: 100 }, true);
    expect([s.actors.r1.cash, s.actors.r2.cash]).toEqual([1000 - 200 - 20, 1020]);
  });
  it('賭け金が足りない、先が消えている、輪になっているときは素通りする', () => {
    const why = (s: ReturnType<typeof town>, stake: number) => run(s, 'you', { plot: 1, stake }, false, false, false).ev.flatMap((e) => (e.t === 'call' && e.why ? [e.why] : []));
    expect(why(kids('owner'), 10)).toEqual(['賭け金が参加費に足りない']);
    const gone = kids('owner'); gone.plots[2]!.contract = null;
    expect(why(gone, 100)).toEqual(['組み込み先の店が消えている']);
    const loop = town({ 1: shop('guest', 2), 2: shop('guest', 1) });
    expect(why(loop, 100)).toEqual(['呼び出しが一周した']);
  });
  it('賭博場だけが組み込め、自分の区画は組み込めない', () => {
    const s = town();
    expect(apply(s, { c: 'deploy', plot: 0, contract: { ...insurance('保険', 20, 1, 100), call: { plot: 1, holder: 'owner' } } }).error).toContain('賭博場だけ');
    expect(apply(s, { c: 'deploy', plot: 0, contract: shop('owner', 0) }).error).toContain('自分の区画');
  });
});

describe('監査', () => {
  it('確率の全分岐を数え上げ、確率の合計が1になる', () => {
    const out = explore((odds) => [odds(0.3), odds(0.5)].join());
    expect(out).toHaveLength(4);
    expect(out.reduce((n, o) => n + o.p, 0)).toBeCloseTo(1);
    expect(out.find((o) => o.value === 'true,false')!.p).toBeCloseTo(0.15);
  });
  it('期待値・最悪・相手の損害・破綻率が手計算と一致し、元の状態に触れない', () => {
    const s = town({ 1: insurance('全額+3割', 40, 1.3, 800), 2: casino('天国か地獄', 0.35, 2.6, 50, 500) }, { r1: 300 });
    const before = JSON.stringify(s), a = audit(s, 'you', [{ plot: 1, stake: 40 }, { plot: 2, stake: 300 }]) as Audit;
    expect(JSON.stringify(s)).toBe(before);
    // 負けると 390 のところ金庫の 340 しか出ない
    expect(a.worst).toBe(0); expect(a.best).toBe(440);
    expect(a.ev).toBeCloseTo(0.35 * 440);
    expect(a.pBreak).toBeCloseTo(0.65);
    expect(a.damage.find((d) => d.id === 'r1')!.amount).toBeCloseTo(0.65 * 300);
  });
  it('監査で出た結果は、本番の執行と必ず一致する', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const s = createGame(seed), find = (sign: string) => s.plots.find((p) => p.contract?.sign.includes(sign))!.id;
      const steps = [{ plot: find('全額+3割'), stake: 40 }, { plot: find('天国か地獄'), stake: 50 + seed * 10 }];
      const a = audit(s, 'you', steps) as Audit, r = apply(s, { c: 'use', steps });
      expect(a.outcomes.map((o) => o.net)).toContain(r.state.actors.you.cash - s.actors.you.cash);
    }
  });
  it('借金は返す額まで引いて見せる', () => {
    const a = audit(town({ 1: loan('金融', 400, 0.25, 2, plotLien) }), 'you', [{ plot: 1, stake: 0 }]) as Audit;
    expect(a.ev).toBe(-100);
    expect(a.outcomes[0]!.cash).toBe(1400);
  });
  it('条文から穴を指摘し、穴チェッカーが自分の店の最大損失を出す', () => {
    const s = town({ 2: casino('賭場', 0.35, 2.6, 50, 500) }), leaky = insurance('全額+3割', 40, 1.3, null), tight = insurance('堅い', 60, 0.5, 60, true);
    expect(findings(s, 0, leaky).filter((f) => f.side === 'user').length).toBeGreaterThanOrEqual(3);
    expect(exposure(s, 0, leaky)!.ev).toBeGreaterThan(100);
    expect(exposure(s, 0, tight)!.ev).toBeLessThanOrEqual(0);
  });
});

describe('住民による条件の修正', () => {
  it('痛手の原因だけを1つ塞ぎ、版を上げる', () => {
    const c = insurance('保険', 40, 1.3, 800);
    const a = patch(c, { by: 'you', amount: 390, how: 'selfDeal' });
    expect(a.contract).toMatchObject({ version: 2, crossPlot: { excludeOwn: true }, payout: { mult: 1.3, cap: 800 } });
    const b = patch(c, { by: 'you', amount: 390, how: 'claim' });
    expect(b.contract.payout.cap).toBeLessThan(300);
    expect(b.contract.crossPlot!.excludeOwn).toBe(false);
    expect(patch(loan('甲', 300, 0.2, 2, null), { by: 'you', amount: 360, how: 'default' }).contract.collateral).not.toBeNull();
    expect(c.version).toBe(1);
  });
  it('穴を突かれた AI の店は、その取引の直後に改定される', () => {
    const s = town({ 1: insurance('保険', 40, 1.3, 800), 2: casino('賭場', 0, 2.6, 50, 500) });
    const r = apply(s, { c: 'use', steps: [{ plot: 1, stake: 40 }, { plot: 2, stake: 300 }] });
    expect(r.state.plots[1]!.contract!.version).toBe(2);
    expect(r.events.some((e) => e.t === 'patched' && e.plot === 1)).toBe(true);
  });
  it('客が来ない店は条件を甘くする', () => {
    expect(sweeten(casino('賭場', 0.4, 2, 10, 100)).contract.payout.mult).toBeGreaterThan(2);
    expect(sweeten(insurance('保険', 40, 0.8, 100)).contract.payout.mult).toBeGreaterThan(1);
    expect(sweeten(fund('組合', 10, 100, 0.1, 0.3)).contract.payout.memberShare).toBeGreaterThan(0.3);
  });
});

describe('決定論と分離', () => {
  it('apply は渡された状態を書き換えない', () => {
    const s = createGame(3), before = JSON.stringify(s);
    apply(s, { c: 'endTurn' });
    expect(JSON.stringify(s)).toBe(before);
  });
  it('engine は React・DOM・時刻・Math.random に触れない', () => {
    for (const f of readdirSync('src/engine')) {
      const src = readFileSync(`src/engine/${f}`, 'utf8');
      expect(src, f).not.toMatch(/Math\.random|Date\.|new Date|from 'react|window\.|document\.|localStorage|fetch\(/);
      expect(src, f).not.toMatch(/from '\.\.\/ui/);
    }
  });
});
