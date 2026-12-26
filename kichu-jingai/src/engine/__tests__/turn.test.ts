import { beforeAll, describe, expect, it, vi } from 'vitest';
import {
  accuse, breaks, castVote, closeSift, endDebate, entrust, isShut, keepSilent, kuraPair, liesLeft, liveStatements, newGame, pack, PERSON_IDS, proofIsValid, reasonFor, release, resolveSecret, retry, reveal, search, settle, sitWith,
  startDebate, strike, submitProof, tally, totalShare, unpack, writeGuess, type CaseFile, type GameState, type PersonId,
} from '..';

let recast: (c: CaseFile) => CaseFile;
beforeAll(async () => {
  vi.stubGlobal('location', { search: '?lang=ja', href: 'http://x/?lang=ja' });
  vi.stubGlobal('document', { documentElement: { lang: '' } });
  ({ recast } = await import('../../ui/main/act1'));
});
type Policy = (p: PersonId) => 'expose' | 'deal';
const only = (...ps: PersonId[]): Policy => (p) => (ps.includes(p) ? 'deal' : 'expose');
const solve = (g0: GameState, how: Policy): GameState => {
  let g = g0;
  for (let n = 0; liesLeft(g) > 0 && n < 40; n++) {
    const s = liveStatements(g).find((x) => x.lie)!, id = Object.keys(g.case.cards).find((k) => breaks(g.case.cards[k]!, s))!;
    g = strike(g.found.includes(id) ? g : { ...g, found: [...g.found, id] }, s.id, id, false).state;
    if (g.pending) g = resolveSecret(g, how(g.pending));
  }
  return endDebate(g);
};
const collect = (g0: GameState) => { let g = g0; for (const s of g.case.acts[g.act]!.spots.filter((x) => x.kind === 'key')) g = search(g, s.id).state; return startDebate(g).state; };
const none = { who: null, why: 'none', card: null };
const eve = (how: Policy, swap = true): GameState => {
  let g = solve(collect({ ...newGame(10126, recast), swap }), how);
  g = solve(writeGuess(g, none), how);
  return closeSift(solve(collect(writeGuess(g, none)), how), null);
};
/** 三幕の論戦を閉じ、蔵の者を出して、自分の番を待っている所 */
const due = (how: Policy, who: 0 | 1 = 1): GameState => {
  const g = eve(how), p = kuraPair(g)[who], x = solve(collect(castVote(g, p)), how);
  return isShut(x) ? reveal(x, p) : x;
};
const win = (g0: GameState, n = 3): GameState => {
  let g = accuse(g0, 'hina').state;
  for (let i = 0; i < 3; i++) g = submitProof(g, g.found.find((id) => proofIsValid(g.case, i, id) === i < n)!).state;
  return g;
};

describe('代わりに、入れ', () => {
  it('いつもの規則では、番は来ない', () => {
    const g = eve(only('renji'), false), x = reveal(castVote(g, 'renji'), 'renji');
    expect([x.kura?.state, x.turn]).toEqual(['open', null]);
    expect(entrust(x, 'renji')).toBe(x);
  });
  it('蔵から出すと、番が来る。入る前に約束を破っただけなら、来ない', () => {
    const g = eve(only('renji'));
    expect(reveal(g, 'renji').turn).toBeNull();
    expect(reveal(castVote(g, 'renji'), 'renji').turn).toEqual({ state: 'due', holder: null, by: null });
    // 論戦で罪を暴いて出しても同じ
    expect(due(only(), 0).turn?.state).toBe('due');
  });
  it('黙り通せば、番は来ない', () => { expect(keepSilent(castVote(eve(only('renji')), 'renji')).turn).toBeNull(); });
  it('来る訳は、救われた、借りがある、話を聞いてくれた、の順', () => {
    const g = due(only('renji', 'soichi'));
    expect(PERSON_IDS.map((p) => [p, reasonFor(g, p)])).toEqual(PERSON_IDS.map((p) => [p, p === 'renji' ? 'freed' : p === 'soichi' ? 'owed' : null]));
    const b = sitWith(sitWith(sitWith(g, 'renji'), 'soichi'), 'hisako');
    expect((['renji', 'soichi', 'hisako', 'hina'] as const).map((p) => reasonFor(b, p))).toEqual(['freed', 'owed', 'bond', null]);
  });
  it('どの立ち回りで、誰に預けても、必ず出られる。取り分の合計は変わらず、勝てる', () => {
    const all: Policy[] = [only(), only(...PERSON_IDS), only('renji'), only('hisako', 'soichi'), only('haitani', 'makabe', 'chiyo')];
    for (const how of all) for (const who of [0, 1] as const) {
      const g = due(how, who);
      expect(g.phase).toBe('accuse');
      for (const h of PERSON_IDS) {
        const why = reasonFor(g, h), x = release(entrust(g, h));
        expect(x.turn).toEqual({ state: 'out', holder: h, by: why ? h : 'hina' });
        expect(totalShare(x)).toBe(totalShare(g));
        expect(x.self).toBeGreaterThanOrEqual(0);
        if (why) expect(x.stance[h]).toBe('ally');
        expect(x.deals.includes(h) && h !== 'hina').toBe(false);
        expect(new Set(x.testimonies.map((t) => t.witness)).size).toBe(x.testimonies.length);
        const w = win(x); expect(tally(w).pass).toBe(true); expect(totalShare(settle(w))).toBe(totalShare(g));
        expect(retry(x).turn).toEqual(x.turn); // 告発をやり直しても、もう一度入ることはない
      }
    }
  });
  it('番は一度だけ', () => { const x = release(entrust(due(only('renji')), 'renji')); expect(entrust(x, 'soichi')).toBe(x); expect(release(x)).toBe(x); });
  it('途中から始めても、番まで進める。蔵の中は三分ほどで、どの罪・どの相手でも言葉がある', async () => {
    const { shortcut } = await import('../../ui/main/shortcut'), T = await import('../../ui/main/turn'), { SINS } = await import('../../ui/story');
    expect([shortcut('dusk', []).phase, shortcut('dusk', []).act, shortcut('dusk', ['renji']).deals]).toEqual(['investigate', 2, ['renji']]);
    const read = (b: import('../../ui/story').Beat[]) => b.reduce((t, x) => t + (x.k === 'hold' ? x.ms / 1000 : 'text' in x && typeof x.text === 'string' ? x.text.length / 8.3 + 0.6 : 0), 0); // 一分に五百字
    for (const hush of [[], ['haitani', 'soichi']] as PersonId[][]) {
      const d = shortcut('dawn', ['renji', ...hush]); expect([d.phase, d.kura?.state]).toEqual(['accuse', 'shut']);
      const g0 = PERSON_IDS.filter((p) => hush.length && p !== 'hina').reduce((x, p) => sitWith(x, p), reveal(d, 'renji'));
      for (const h of PERSON_IDS) for (const sin of SINS) for (const told of [true, false]) {
        const g = entrust(g0, h), why = reasonFor(g, h), b = [...T.goIn(h), ...T.askSin(sin, 0), ...(told ? [] : T.askSin(sin, 1)), ...T.heard(g, sin, told, why), ...T.freedYou(g, why)];
        for (const x of b) if (x.k === 'say' || x.k === 'cap') expect(x.text).not.toMatch(/undefined|null/);
        expect(T.between(g, h).length).toBeGreaterThan(0);
        const from = T.goIn(h).findIndex((x) => x.place === 'inside');
        expect(read(b.slice(from, b.length - T.freedYou(g, why).length))).toBeLessThan(180);
      }
    }
  });
  it('記録しても、番の途中から戻れる', () => {
    for (const g of [due(only('renji')), entrust(due(only('renji')), 'soichi')]) { const b = unpack(pack(g), recast)!; expect([b.swap, b.turn]).toEqual([true, g.turn]); }
    const old = pack(due(only('renji'))) as { now: Partial<GameState> }; delete old.now.swap; delete old.now.turn;
    expect([unpack(old as never, recast)!.swap, unpack(old as never, recast)!.turn]).toEqual([false, null]);
  });
});
