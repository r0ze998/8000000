import { beforeAll, describe, expect, it, vi } from 'vitest';
import {
  accuse, breaks, closeSift, doubt, endDebate, flatStatements, generateCase, liesLeft, liveStatements, newGame, proofIsValid, resolveSecret, search, startDebate, strike, submitProof,
  totalShare, writeGuess, type CaseFile, type GameState,
} from '..';
import type { Said } from '../../ui/acts';
import type { Beat } from '../../ui/story';

let recast: (c: CaseFile) => CaseFile;
let A: typeof import('../../ui/main/act2'), S: typeof import('../../ui/main/script');
beforeAll(async () => {
  vi.stubGlobal('location', { search: '?lang=ja', href: 'http://x/?lang=ja' });
  vi.stubGlobal('document', { documentElement: { lang: '' } });
  ({ recast } = await import('../../ui/main/act1'));
  A = await import('../../ui/main/act2'); S = await import('../../ui/main/script');
});
const solve = (g0: GameState): GameState => {
  let g = g0;
  for (let n = 0; liesLeft(g) > 0 && n < 40; n++) {
    const s = liveStatements(g).find((x) => x.lie)!, id = Object.keys(g.case.cards).find((k) => breaks(g.case.cards[k]!, s))!;
    g = strike(g.found.includes(id) ? g : { ...g, found: [...g.found, id] }, s.id, id, false).state;
    if (g.pending) g = resolveSecret(g, 'expose');
  }
  return endDebate(g);
};
const collect = (g0: GameState) => { let g = g0; for (const s of g.case.acts[g.act]!.spots.filter((x) => x.kind === 'key')) g = search(g, s.id).state; return startDebate(g).state; };
/** 二幕の論戦を終え、三つの告白の頁を開いた所 */
const opened = () => {
  let g = solve(collect(newGame(10126, recast)));
  g = solve(writeGuess(g, { who: null, why: 'none', card: null }));
  return solve(collect(writeGuess(g, { who: null, why: 'none', card: null })));
};
const lines = (beats: Beat[]): string[] => beats.flatMap((b) => [...('text' in b ? [b.text].flat() : []), ...(b.k === 'choose' ? b.options.flatMap((o) => [o.label, ...lines(o.then)]) : [])]);
const REPLIES = ['you', 'hid', 'unsure', 'blame', 'guess'] as const;

describe('試作の二幕の終わり', () => {
  it('論戦が終わると告白の頁になり、並ぶのは、罪を口にした三人', () => {
    const g = opened();
    expect([g.phase, g.act, g.asked, g.picked]).toEqual(['theory', 1, [], null]);
    expect(A.confessions(g.case).map((x) => x.who)).toEqual(g.case.rounds[1]!.sift);
  });
  it('人間の告白には、拾った札の裏がある。ひなの告白にはなく、否む札だけがある', () => {
    const g = opened();
    for (const x of A.confessions(g.case)) {
      const own = g.found.map((id) => g.case.cards[id]!).filter((k) => k.fact.t === 'at' && k.fact.person === x.who && k.fact.slot === g.case.deathSlot);
      expect(own.map((k) => k.id), x.who).toEqual(x.who === 'hina' ? [] : [x.proof]);
    }
    expect(g.found.some((id) => breaks(g.case.cards[id]!, g.case.loose![0]!))).toBe(true);
  });
  it('疑っても数珠と取り分は動かず、疑った相手だけが残る。決めないまま閉じてもよい', () => {
    const g = opened(), d = doubt(doubt(g, 'renji'), 'renji');
    expect([d.asked, d.beads, d.self]).toEqual([['renji'], g.beads, g.self]);
    expect(doubt(g, 'soichi')).toBe(g);
    for (const p of ['hina', null] as const) {
      const n = closeSift(d, p);
      expect([n.phase, n.act, n.picked, n.asked, totalShare(n)]).toEqual(['investigate', 2, p, ['renji'], 1000]);
    }
    expect([A.grudge(closeSift(d, null), 'renji'), A.grudge(closeSift(d, null), 'hisako'), A.grudge(d, 'renji')]).toEqual([expect.stringContaining('さっきは'), undefined, undefined]);
  });
  it('論戦から抜いたひなの嘘も、告発の証明では、いままでどおり使える', () => {
    const c = opened().case;
    for (const id of Object.keys(c.cards).filter((k) => c.cards[k]!.kind !== 'word')) for (const n of [0, 1, 2]) expect(proofIsValid(c, n, id), `${id} ${n}`).toBe(proofIsValid(generateCase(10126), n, id));
    let g = solve(collect(closeSift(opened(), 'hina')));
    g = accuse(g, 'hina').state;
    expect(submitProof(g, 'empty-kitchen').ok).toBe(true);
  });
  it('二幕の論戦で、ひなの話は本当。死亡時刻か昨夜の話なら嘘、とは読めない', () => {
    const sts = flatStatements(opened().case.rounds[1]!.statements), h = sts.find((s) => s.speaker === 'hina')!;
    expect([h.lie, h.text.includes('昨夜')]).toEqual([null, true]);
    expect(sts.filter((s) => s.lie).length).toBe(2);
  });
  it('返事は、口にした言葉と、頁に書いたことで決まる', () => {
    expect((['you', 'unsure', 'other'] as const).map((s) => [A.reply('hina', s), A.reply(null, s)])).toEqual([['you', 'you'], ['hid', 'unsure'], ['blame', 'guess']]);
  });
  it('ひなに訊く場面と頁の言葉は、AIだとも、正しいとも言わない', () => {
    const c = opened().case;
    const all = [...A.ending2.map((x) => x.text), ...A.confessions(c).map((x) => x.text), ...(['renji', 'hisako', 'hina'] as const).flatMap((p) => lines(A.aside(c, p))), ...lines(A.question2('hina')), ...lines(A.question2(null)), ...REPLIES.flatMap((r) => lines(A.answered(r, 'renji')))];
    for (const t of all) expect(t).not.toMatch(/AI|機械|人工|正解|お父さん|undefined/);
    for (const b of [...A.aside(c, 'hina'), ...A.question2('hina')]) expect([b.tint === 'cyan', !!b.face?.glitch]).toEqual([false, false]);
  });
  it('返事は、告発と最後の問いの前で返ってくる。訊かれていない本編は、一行も変わらない', () => {
    const g = opened();
    const seen = new Set<string>();
    for (const hina of REPLIES) {
      const said: Said = { hina, ...(hina === 'blame' || hina === 'guess' ? { named: 'chiyo' } : {}) };
      const p = S.pointed(g, said).map((x) => x.text).join(''), l = lines(S.lastQuestion(said)).join('');
      expect([S.pointed(g, said).length, S.lastQuestion(said).length]).toEqual([S.pointed(g, {}).length + 1, S.lastQuestion({}).length + 2]);
      expect(p + l).not.toContain('undefined');
      if (said.named) expect(p).toContain('千代ばあ');
      seen.add(p); seen.add(l);
    }
    expect(seen.size).toBe(10);
  });
});
