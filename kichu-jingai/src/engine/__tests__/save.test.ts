import { beforeAll, describe, expect, it, vi } from 'vitest';
import {
  breaks, closeSift, doubt, endDebate, handOf, liesLeft, liveStatements, newGame, pack, question, resolveSecret, restful, roundOf, search, startDebate, strike, unpack, writeGuess,
  type CaseFile, type GameState,
} from '..';

let recast: (c: CaseFile) => CaseFile;
beforeAll(async () => {
  vi.stubGlobal('location', { search: '?lang=ja', href: 'http://x/?lang=ja' });
  vi.stubGlobal('document', { documentElement: { lang: '' } });
  ({ recast } = await import('../../ui/main/act1'));
});
/** 告発の手前まで一手ずつ遊び、通った状態をすべて返す */
function walk(g0: GameState): GameState[] {
  const out = [g0]; let g = g0;
  const to = (x: GameState) => { g = x; out.push(x); };
  for (let n = 0; g.phase !== 'accuse' && n < 400; n++) {
    if (g.pending) to(resolveSecret(g, n % 2 ? 'expose' : 'deal'));
    else if (g.phase === 'theory' && roundOf(g)?.sift) to(g.asked.length ? closeSift(g, 'hina') : doubt(g, 'renji'));
    else if (g.phase === 'theory') to(writeGuess(g, { who: 'renji', why: 'money', card: 'sight-renji' }));
    else if (g.phase === 'investigate') {
      const s = g.case.acts[g.act]!.spots.find((x) => x.kind === 'key' && !g.opened.includes(x.id));
      to(s ? search(g, s.id).state : startDebate(g).state);
    } else if (liesLeft(g) === 0) to(endDebate(g));
    else {
      const hit = liveStatements(g).filter((x) => x.lie).flatMap((x) => handOf(g).filter((id) => breaks(g.case.cards[id]!, x)).map((id) => [x.id, id] as const))[0];
      if (hit) to(strike(g, hit[0], hit[1], false).state);
      else for (const x of liveStatements(g)) { const q = question(g, x.id); if (q?.word) { to(q.state); break; } }
    }
  }
  return out;
}

describe('途中の記録', () => {
  for (const [name, seed, made] of [['本編', 10126, false], ['試作の一幕', 10126, true], ['別の夜', 3, false]] as const) {
    it(`${name}：どこで閉じても、同じ所から始まる`, () => {
      const all = walk(newGame(seed, made ? recast : undefined));
      expect(all.at(-1)!.phase).toBe('accuse');
      for (const g of all) {
        const p = JSON.parse(JSON.stringify(pack(g))) as ReturnType<typeof pack>;
        expect(unpack(p, recast)).toEqual({ ...g, checkpoint: g.checkpoint && { ...g.checkpoint, checkpoint: null } });
        expect(JSON.stringify(p)).not.toMatch(/[぀-ヿ一-鿿]/); // 文章は残さない。言語を変えても続きから遊べる
      }
      expect(all.filter(restful).length).toBeGreaterThan(10);
      expect(all.filter((g) => g.pending).some(restful)).toBe(false);
    });
  }
  it('告白を疑った相手の欄がない、古い記録も読める', () => {
    const p = JSON.parse(JSON.stringify(pack(newGame(10126))));
    delete p.now.asked; delete p.now.picked;
    expect([unpack(p, recast)!.asked, unpack(p, recast)!.picked]).toEqual([[], null]);
  });
  it('中身が合わない記録は、捨てる', () => {
    const p = pack(newGame(10126));
    expect(unpack({ ...p, now: { ...p.now, found: ['nai-fuda'] } }, recast)).toBeNull();
    expect(unpack({ ...p, now: { ...p.now, broken: ['nai'] } }, recast)).toBeNull();
    expect(unpack({} as typeof p, recast)).toBeNull();
  });
});
