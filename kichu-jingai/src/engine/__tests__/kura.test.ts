import { beforeAll, describe, expect, it, vi } from 'vitest';
import {
  accuse, away, breaks, kuraPair, canReveal, castVote, closeSift, endDebate, isShut, keepSilent, liesLeft, liveStatements, lost, newGame, pack, PERSON_IDS, rank, resolveSecret, retry, reveal, search, settle, sitByDoor,
  startDebate, strike, submitProof, tally, totalShare, unpack, writeGuess, proofIsValid, type CaseFile, type GameState, type PersonId,
} from '..';

let recast: (c: CaseFile) => CaseFile;
beforeAll(async () => {
  vi.stubGlobal('location', { search: '?lang=ja', href: 'http://x/?lang=ja' });
  vi.stubGlobal('document', { documentElement: { lang: '' } });
  ({ recast } = await import('../../ui/main/act1'));
});
type Policy = (p: PersonId) => 'expose' | 'deal';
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
/** 二幕を終え、蔵の前に立った所 */
const eve = (how: Policy): GameState => {
  let g = solve(collect(newGame(10126, recast)), how);
  g = solve(writeGuess(g, { who: null, why: 'none', card: null }), how);
  return closeSift(solve(collect(writeGuess(g, { who: null, why: 'none', card: null })), how), null);
};
const act3 = (g: GameState, how: Policy) => solve(collect(g), how);
const only = (...ps: PersonId[]): Policy => (p) => (ps.includes(p) ? 'deal' : 'expose');
const prove = (g0: GameState, n = 3): GameState => {
  let g = accuse(g0, 'hina').state;
  for (let i = 0; i < 3; i++) g = submitProof(g, g.found.find((id) => proofIsValid(g.case, i, id) === i < n)!).state;
  return g;
};

describe('蔵の一票', () => {
  it('候補は、真壁と、黙ってやった者。順は 蓮司、緋沙子、灰谷。いなければ千代', () => {
    expect(kuraPair(eve(only()))).toEqual(['makabe', 'chiyo']);
    expect(kuraPair(eve(only('soichi')))).toEqual(['makabe', 'chiyo']);
    expect(kuraPair(eve(only('haitani')))).toEqual(['makabe', 'haitani']);
    expect(kuraPair(eve(only('hisako', 'haitani')))).toEqual(['makabe', 'hisako']);
    expect(kuraPair(eve(only('renji', 'hisako', 'haitani')))).toEqual(['makabe', 'renji']);
  });
  it('一人だけ入る。ひなは入らない。二度は選べない', () => {
    const g = eve(only('renji'));
    expect(castVote(g, 'hina')).toBe(g);
    const s = castVote(g, 'makabe');
    expect([away(s), lost(s), isShut(s, 'makabe')]).toEqual(['makabe', null, true]);
    expect(castVote(s, 'renji')).toBe(s);
  });
  it('入る前に約束を破ると、口止め料を返し、半分が没収され、恨まれる', () => {
    const g = eve(only('renji')), before = totalShare(g), x = reveal(g, 'renji');
    expect(totalShare(x)).toBe(before);
    expect(g.self - x.self).toBe(g.paid.renji);
    expect([x.deals, x.stance.renji, x.kura, x.paid]).toEqual([[], 'hostile', null, {}]);
    expect(x.testimonies.length).toBe(g.testimonies.length + 1);
    expect(x.shares.renji).toBe(resolveSecret({ ...g, pending: 'renji', shares: { ...g.shares, renji: g.shares.renji + g.paid.renji! } }, 'expose').shares.renji);
    expect(reveal(x, 'renji')).toBe(x);
  });
  it('蔵の中の者の証しを見せると、戸が開き、恨みは残らない。知らない者の戸は開けられない', () => {
    const g = castVote(eve(only('renji')), 'renji'), x = reveal(g, 'renji');
    expect([away(x), x.kura!.state, x.stance.renji]).toEqual([null, 'open', 'neutral']);
    expect(canReveal(castVote(eve(only('renji')), 'makabe'), 'makabe')).toBe(false);
  });
  it('真壁と千代は、三幕で罪を暴けば出られ、取引すれば閉じたまま', () => {
    for (const p of ['makabe', 'chiyo'] as const) {
      const g = castVote(eve(only()), p);
      expect(act3(g, only()).kura!.state, p).toBe('open');
      const shut = act3(g, only(p));
      expect([shut.phase, shut.kura!.state, canReveal(shut, p)], p).toEqual(['accuse', 'shut', true]);
      expect(reveal(shut, p).kura!.state, p).toBe('open');
    }
  });
  it('黙り通すと、票が一つ減り、取引が知れる。取り分は残った者で分け、総額は変わらない', () => {
    const g = act3(castVote(eve(only('renji')), 'renji'), only()), before = totalShare(g), x = keepSilent(g);
    expect([away(x), lost(x), x.shares.renji, totalShare(x)]).toEqual(['renji', 'renji', 0, before]);
    const t = tally(prove(x));
    expect(t.votes.map((v) => v.person)).toEqual(PERSON_IDS.filter((p) => p !== 'hina' && p !== 'renji'));
    expect(t.leaked).toBe(true);
    const won = settle(prove(x));
    expect([won.phase, won.shares.renji, totalShare(won), rank(won).title]).toEqual(["won", 0, before, "黙り通した者"]);
  });
  it('蔵で決めたことは、告発をやり直しても戻らない', () => {
    const g = act3(castVote(eve(only('renji')), 'renji'), only());
    expect(retry(keepSilent(g)).kura!.state).toBe('lost');
    expect(retry(reveal(g, 'renji')).kura!.state).toBe('open');
    expect(retry(reveal(g, 'renji')).deals).toEqual([]);
  });
  it('どの道でも、証明を三つ通せば勝てる', () => {
    for (const how of [only(), only('renji'), only('hisako'), only('haitani'), only('renji', 'hisako', 'soichi', 'haitani', 'makabe', 'chiyo')]) {
      const e = eve(how);
      for (const who of kuraPair(e)) for (const end of ['open', 'lost'] as const) {
        let g = act3(castVote(e, who), how);
        if (isShut(g)) g = end === 'open' ? reveal(g, who) : keepSilent(g);
        expect(tally(prove(g)).pass, `${who} ${end}`).toBe(true);
      }
    }
  });
  it('戸の前には一度だけ座れて、数珠がひとつ増える', () => {
    const g = castVote(eve(only('renji')), 'renji'), x = sitByDoor(g);
    expect([x.beads - g.beads, x.kura!.sat]).toEqual([1, true]);
    expect(sitByDoor(x)).toBe(x);
  });
  it('記録しても、蔵と口止め料が残る。古い記録も読める', () => {
    const g = castVote(eve(only('renji')), 'renji'), back = unpack(JSON.parse(JSON.stringify(pack(g))), recast)!;
    expect([back.kura, back.paid]).toEqual([g.kura, g.paid]);
    const old = pack(g); delete (old.now as Partial<GameState>).kura; delete (old.now as Partial<GameState>).paid;
    expect([unpack(old, recast)!.kura, unpack(old, recast)!.paid]).toEqual([null, {}]);
  });
});
