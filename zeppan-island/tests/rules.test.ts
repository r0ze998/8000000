import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { NPCS, apply, buyPrice, createGame, distinct, remaining, type Command, type GameEvent, type GameState } from '../src/engine';
import { playRun } from '../src/engine/bot';
import { fading, targetPrice, type Ctx } from '../src/engine/core';
import { launch, resolve } from '../src/engine/combat';
import { act } from '../src/engine/ai';

const run = (s: GameState, ...cmds: Command[]) => {
  const events: GameEvent[] = [];
  for (const c of cmds) { const r = apply(s, c); expect(r.error, JSON.stringify(c)).toBeUndefined(); s = r.state; events.push(...r.events); }
  return { s, events };
};
/** 夜に何も起きない島。個別の規則だけを確かめる */
const quiet = (seed = 7) => {
  const s = createGame(seed);
  for (const a of Object.values(s.actors)) { a.cards = a.cards.map(() => 0); if (a.id !== 'you') a.sleep = 99; }
  s.auction = null;
  return s;
};
const ctx = (s: GameState): Ctx => ({ s, ev: [] });

describe('再現性と分離', () => {
  it('同じ種と同じ操作列なら、状態が完全に一致する', () => {
    const { state, commands } = playRun(42);
    let s = createGame(42);
    for (const c of commands) s = apply(s, c).state;
    expect(s).toEqual(state);
  });
  it('途中で JSON に保存して読み直しても、続きが変わらない', () => {
    const { state, commands } = playRun(5);
    let s = createGame(5);
    commands.forEach((c, i) => { if (i % 20 === 0) s = JSON.parse(JSON.stringify(s)); s = apply(s, c).state; });
    expect(s).toEqual(JSON.parse(JSON.stringify(state)));
  });
  it('apply は渡された状態を書き換えない', () => {
    const s = createGame(3);
    const before = JSON.stringify(s);
    apply(s, { c: 'visit', loc: 'ruins' });
    apply(s, { c: 'endDay' });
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

describe('札の経済', () => {
  it('発行上限は C5 B3 A2 SS1 で、全員が1枚ずつ持って始まる', () => {
    const s = createGame(1);
    expect(Object.values(s.actors).every((a) => distinct(a) === 1)).toBe(true);
    expect([0, 4, 7, 9].map((i) => remaining(quiet(), i))).toEqual([5, 3, 2, 1]);
  });
  it('絶版の札は遺跡から出ない', () => {
    let s = quiet();
    s.actors.bomber.cards = [0, 0, 0, 0, 0, 0, 0, 2, 2, 1];
    s.day = 5;
    for (let i = 0; i < 60; i++) {
      s.visit = { loc: 'ruins', activity: 1, contact: 0 };
      s.actors.you.hp = 100;
      s = run(s, { c: 'explore', depth: 2 }).s;
      s.actors.you.spells = { ...s.actors.you.spells, WARD: 0, PEEK: 0, LIST: 0 };
      s.actors.you.cards = s.actors.you.cards.map((n) => Math.min(n, 1));
    }
    expect(s.actors.you.cards.slice(7)).toEqual([0, 0, 0]);
  });
  it('残部が減るほど相場が上がり、市に出回ると下がる', () => {
    const s = quiet();
    const p0 = targetPrice(s, 7);
    s.actors.bomber.cards[7] = 2;
    const p1 = targetPrice(s, 7);
    expect(p1).toBeGreaterThan(p0 * 1.4);
    s.actors.bomber.cards[7] = 1;
    s.listings.push({ id: 900, seller: 'bomber', card: 7, price: 1000, fake: false });
    expect(targetPrice(s, 7)).toBeLessThan(p1);
  });
  it('使った札は版に1枚還り、絶版なら再版の知らせが出る', () => {
    const s = quiet();
    s.actors.you.cards[8] = 1; s.actors.hunter.cards[8] = 1; s.lastRemaining[8] = 0;
    const { s: t, events } = run(s, { c: 'useCard', card: 8 });
    expect(remaining(t, 8)).toBe(1);
    expect(t.ap).toBe(4);
    expect(events.some((e) => e.t === 'reissued' && e.card === 8)).toBe(true);
  });
  it('8日目から市が値崩れする', () => {
    const s = quiet();
    const l = { id: 1, seller: 'house' as const, card: 0, price: 1000, fake: false };
    s.day = 7; expect(buyPrice(s, l)).toBe(1000);
    s.day = 10; expect(buyPrice(s, l)).toBe(700);
  });
  it('転売屋は持ち札を相場の2.5倍以上で並べる', () => {
    const s = quiet();
    const z = s.actors.reseller;
    z.sleep = 0; z.gold = 0; z.cards[7] = 1;
    s.day = 3;
    const x = ctx(s);
    for (let i = 0; i < 12 && !s.listings.length; i++) act(x, z, 0);
    expect(s.listings[0]!.seller).toBe('reseller');
    expect(s.listings[0]!.price / s.prices[7]!).toBeGreaterThanOrEqual(2.4);
  });
  it('出遅れた者は終盤に見切り売りへ回る', () => {
    const s = quiet();
    s.actors.collector.cards = [1, 1, 1, 1, 1, 1, 0, 0, 0, 0];
    s.actors.gambler.cards[0] = 1;
    s.day = 3; expect(fading(s, s.actors.gambler)).toBe(false);
    s.day = 8; expect(fading(s, s.actors.gambler)).toBe(true);
  });
});

describe('呪符の三すくみ', () => {
  const duel = (kind: 'STEAL' | 'DUMP' | 'BOMB', use: 'WARD' | 'COUNTER' | null) => {
    const s = quiet();
    s.phase = 'night';
    const you = s.actors.you, h = s.actors.hunter;
    you.cards[7] = 2; h.cards[9] = 1; h.gold = 1000;
    you.spells.WARD = 1; you.spells.COUNTER = 1;
    expect(launch(ctx(s), h, you, kind, 7)).toBe(true);
    return run(s, ...(use ? [{ c: 'ward', use } as const] : []), ...(use && !(use === 'COUNTER' && kind !== 'STEAL') ? [] : [{ c: 'yield' } as const])).s;
  };
  it('聖域は強奪を防ぎ、罰金を取る', () => {
    const s = duel('STEAL', 'WARD');
    expect(s.actors.you.cards[7]).toBe(2);
    // 罰金400を払い、夜明けの日銭が入る
    expect(s.actors.hunter.gold).toBe(1000 - 400 + NPCS.hunter.income);
    expect(s.actors.you.spells.WARD).toBe(0);
  });
  it('反射は強奪者から逆に奪う', () => {
    const s = duel('STEAL', 'COUNTER');
    expect(s.actors.you.cards[9]).toBe(1);
    expect(s.actors.you.cards[7]).toBe(2);
  });
  it('反射は強制放出には効かず、呪符も失う', () => {
    const s = duel('DUMP', 'COUNTER');
    expect(s.actors.you.cards[7]).toBe(1);
    expect(s.actors.you.spells.COUNTER).toBe(0);
    expect(s.listings.some((l) => l.card === 7)).toBe(true);
  });
  it('受ければ奪われる', () => expect(duel('STEAL', null).actors.hunter.cards[7]).toBe(1));
  it('持っていない札を名指すと空振りする', () => {
    const s = quiet();
    s.actors.you.spells.STEAL = 1; s.actors.you.loc = s.actors.tycoon.loc;
    s.visit = { loc: s.actors.tycoon.loc, activity: 0, contact: 0 };
    const t = run(s, { c: 'cast', spell: 'STEAL', target: 'tycoon', card: 9 }).s;
    expect(t.actors.you.spells.STEAL).toBe(0);
    expect(distinct(t.actors.you)).toBe(0);
  });
});

describe('導火', () => {
  const bombed = () => {
    const s = quiet();
    s.actors.you.cards[7] = 1; s.actors.you.spells.WARD = 0; s.phase = 'night';
    resolve(ctx(s), s.actors.bomber, s.actors.you, 'BOMB', 7, null);
    s.phase = 'day';
    return s;
  };
  it('3回の夜明けで爆ぜる', () => {
    let s = bombed();
    s = run(s, { c: 'endDay' }).s; expect(s.actors.you.bomb!.fuse).toBe(2);
    s = run(s, { c: 'endDay' }).s; expect(s.actors.you.bomb!.fuse).toBe(1);
    const r = run(s, { c: 'endDay' });
    expect(r.events.some((e) => e.t === 'explode')).toBe(true);
    expect(r.s.actors.you.hp).toBeLessThanOrEqual(32);
  });
  it('HPが足りなければ脱落する', () => {
    let s = bombed();
    s.actors.you.hp = 50; s.actors.you.bomb!.fuse = 1;
    s = run(s, { c: 'endDay' }).s;
    expect(s.ending?.kind).toBe('dead');
  });
  it('札を渡す／濡れた導火線を使うと消える', () => {
    const a = run(bombed(), { c: 'comply' }).s;
    expect(a.actors.you.bomb).toBeNull();
    expect(a.actors.bomber.cards[7]).toBe(1);
    const b = bombed(); b.actors.you.cards[3] = 1;
    expect(run(b, { c: 'useCard', card: 3 }).s.actors.you.bomb).toBeNull();
  });
});

describe('終盤', () => {
  const full = () => { const s = quiet(); s.actors.you.cards = [1, 1, 1, 1, 1, 1, 1, 1, 0, 1]; s.actors.you.spells = { ...s.actors.you.spells, WARD: 0 }; s.actors.hunter.cards[8] = 1; s.alarmed = ['you']; return s; };
  const steal9 = (s: GameState) => {
    s.actors.you.spells.STEAL = 1; s.visit = { loc: s.actors.hunter.loc, activity: 0, contact: 0 }; s.actors.you.loc = s.actors.hunter.loc;
    return run(s, { c: 'cast', spell: 'STEAL', target: 'hunter', card: 8 });
  };
  it('8種で鐘が鳴り、全員の敵意が上がる', () => {
    const s = quiet();
    s.actors.you.cards = [1, 1, 1, 1, 1, 1, 1, 0, 0, 0]; s.actors.hunter.cards[8] = 1;
    const r = steal9(s);
    expect(r.events.some((e) => e.t === 'alarm' && e.actor === 'you')).toBe(true);
    expect(r.s.actors.collector.att.you).toBeLessThanOrEqual(-45);
  });
  it('揃えて一夜を守り切ると脱出する', () => {
    const r = steal9(full());
    expect(r.s.binding).toEqual({ actor: 'you', night: r.s.day });
    expect(run(r.s, { c: 'endDay' }).s.ending?.kind).toBe('escape');
  });
  it('製本の夜に奪われると脱出できない', () => {
    const r = steal9(full()).s;
    r.phase = 'night';
    resolve(ctx(r), r.actors.gambler, r.actors.you, 'STEAL', 9, null);
    expect(r.binding).toBeNull();
  });
  it('製本の夜には潮止めの鐘が効かない', () => {
    const r = steal9(full()).s;
    r.phase = 'night'; r.actors.you.hushed = true;
    launch(ctx(r), r.actors.gambler, r.actors.you, 'STEAL', 9);
    expect(r.battle?.raid?.attacker).toBe('gambler');
  });
  it('相手が揃えた場合、止めるための1日がある', () => {
    let s = quiet();
    s.actors.collector.cards = [1, 1, 1, 1, 1, 1, 1, 1, 1, 0]; s.actors.collector.sleep = 0; s.actors.collector.spells.WARD = 0;
    s.phase = 'night';
    s.actors.tycoon.cards[9] = 1;
    launch(ctx(s), s.actors.collector, s.actors.tycoon, 'STEAL', 9);
    expect(s.binding).toEqual({ actor: 'collector', night: s.day + 1 });
  });
  it('12日目の夜が明けると時間切れになる', () => {
    const s = quiet(); s.day = 12;
    expect(run(s, { c: 'endDay' }).s.ending?.kind).toBe('timeout');
  });
});

describe('対人', () => {
  const meet = (id: 'collector' | 'allier' | 'tycoon') => {
    const s = quiet(); const a = s.actors[id];
    a.sleep = 0; s.actors.you.loc = a.loc; s.actors.you.gold = 9000; s.visit = { loc: a.loc, activity: 1, contact: 1 };
    return run(s, { c: 'contact', ai: id }).s;
  };
  it('不足額を示され、その額を足せば成立する', () => {
    let s = meet('collector'); s.actors.collector.cards[4] = 2;
    s = run(s, { c: 'propose', offer: { give: null, giveFake: false, gold: 10, want: 4 } }).s;
    expect(s.contact!.last!.accepted).toBe(false);
    s = run(s, { c: 'propose', offer: { give: null, giveFake: false, gold: 10 + s.contact!.last!.gap + 30, want: 4 } }).s;
    expect(s.contact!.last!.accepted).toBe(true);
    expect(s.actors.you.cards[4]).toBe(1);
  });
  it('調停人は盟約に応じ、バインダーを見せる', () => {
    const s = run(meet('allier'), { c: 'pact' }).s;
    expect(s.pacts).toHaveLength(1);
    expect(s.intel.allier).toBeDefined();
  });
  it('噂を流すと、敵意の矛先が変わる', () => {
    const s = meet('tycoon');
    expect(run(s, { c: 'tip', about: 'hunter' }).s.actors.tycoon.att.hunter).toBeLessThan(-20);
  });
  it('8種の調停人は盟友を狙いうる', () => {
    const s = run(meet('allier'), { c: 'pact' }).s;
    s.phase = 'night';
    s.actors.you.spells.WARD = 0;
    s.actors.you.cards = [1, 1, 1, 1, 1, 1, 1, 0, 0, 1];
    s.actors.allier.cards = [1, 1, 1, 1, 1, 1, 0, 1, 1, 0];
    const x = ctx(s);
    for (let i = 0; i < 40 && !x.ev.some((e) => e.t === 'betray'); i++) { s.actors.allier.spells.STEAL = 1; s.actors.allier.spells.MAGNET = 1; act(x, s.actors.allier, 0); }
    expect(x.ev.some((e) => e.t === 'betray')).toBe(true);
  });
  it('偽札は夜明けに露見し、恨みを買う', () => {
    let s = meet('tycoon');
    s.actors.you.spells.FAKE = 1; s.rng = 2;
    const r = apply(s, { c: 'propose', offer: { give: 8, giveFake: true, gold: 0, want: null } });
    expect(r.error).toBeUndefined();
    const taken = r.state.actors.tycoon.fakes[8] === 1;
    s = run(r.state, { c: 'endDay' }).s;
    expect(s.actors.tycoon.fakes[8]).toBe(0);
    expect(s.actors.tycoon.att.you).toBeLessThan(taken ? -10 : -25);
  });
  it('無効な操作は状態を変えず、理由を返す', () => {
    const s = createGame(1);
    const r = apply(s, { c: 'explore', depth: 0 });
    expect(r.state).toBe(s);
    expect(r.error).toBeTruthy();
  });
});
