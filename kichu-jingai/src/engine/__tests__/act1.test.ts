import { beforeAll, describe, expect, it, vi } from 'vitest';
import {
  breaks, endDebate, flatStatements, generateCase, handOf, liesLeft, liveStatements, newGame, question, resolveSecret, ROOMS, search, startDebate, strike, totalShare,
  validateCase, writeGuess, type CaseFile, type GameState, type Statement,
} from '..';

/** 試作の一幕。脚本は画面側にあるので、言語の設定だけ用意して読み込む */
let recast: (c: CaseFile) => CaseFile;
let c: CaseFile;
beforeAll(async () => {
  vi.stubGlobal('location', { search: '?lang=ja', href: 'http://x/?lang=ja' });
  vi.stubGlobal('document', { documentElement: { lang: '' } });
  ({ recast } = await import('../../ui/main/act1'));
  c = recast(generateCase(10126));
});
const rounds = () => [c.rounds[0]!, c.rounds[0]!.second!];
const all = () => rounds().flatMap((r) => flatStatements(r.statements));
const NO = { who: null, why: 'none', card: null };

/** 言質を取りながら、手札だけで論戦を解く */
function solve(g: GameState): GameState {
  let s = g;
  for (let n = 0; liesLeft(s) > 0; n++) {
    if (n > 40) throw new Error('解けない');
    const hit = liveStatements(s).filter((x) => x.lie).flatMap((x) => handOf(s).filter((id) => breaks(s.case.cards[id]!, x)).map((id) => [x.id, id] as const))[0];
    if (hit) { s = strike(s, hit[0], hit[1], false).state; if (s.pending) s = resolveSecret(s, 'expose'); continue; }
    for (const x of liveStatements(s)) s = question(s, x.id)?.state ?? s;
  }
  return s;
}
const ready = () => { let g = newGame(10126, recast); for (const s of g.case.acts[0]!.spots.filter((x) => x.kind === 'key')) g = search(g, s.id).state; return startDebate(g).state; };

describe('試作の一幕', () => {
  it('事件全体の不変条件を満たし、二幕からは元のまま', () => {
    expect(validateCase(c)).toEqual([]);
    const old = generateCase(10126);
    expect([c.rounds.slice(1), c.acts.slice(1), c.ai, c.scapegoat]).toEqual([old.rounds.slice(1), old.acts.slice(1), old.ai, old.scapegoat]);
  });
  it('「死亡時刻か昨夜の話なら嘘」という読みは、三回に二回も当たらない', () => {
    const T = c.slots[c.deathSlot]!;
    const rule = (s: Statement) => s.text.includes(T) || s.text.includes('昨夜');
    const hit = all().filter((s) => rule(s) === !!s.lie).length / all().length;
    expect(hit).toBeLessThanOrEqual(0.65);
  });
  it('嘘は手に入る札で崩れ、本当の発言はどの札でも崩れない。言質でしか崩せない嘘が、二つ以上ある', () => {
    const cards = Object.values(c.cards), onlyWords = [];
    for (const s of all()) {
      const b = cards.filter((k) => breaks(k, s));
      expect(b.length > 0, s.id).toBe(!!s.lie);
      if (s.lie && b.every((k) => k.kind === 'word')) onlyWords.push(s.id);
    }
    expect(onlyWords.length).toBeGreaterThanOrEqual(2);
  });
  it('嘘と、それを崩す札に、同じ部屋の名が出てこない', () => {
    for (const s of all().filter((x) => x.lie)) for (const id of s.breakers!) for (const r of Object.values(ROOMS)) {
      expect(s.text.includes(r.name) && c.cards[id]!.text.includes(r.name), `${s.id} ${id} ${r.name}`).toBe(false);
    }
  });
  it('札の名は、二枚とも同じにならない', () => {
    const names = Object.values(c.cards).filter((k) => k.kind === 'word').map((k) => k.name);
    expect(new Set(names).size).toBe(names.length);
  });
  it('白檀が緋沙子の香だと、緋沙子自身が論戦の中で口にする', () => {
    expect(c.rounds[0]!.statements.find((s) => s.id === 'r1b')!.more!.text).toContain('白檀');
  });
  it('足りない札は数珠を減らさず、違う札は減らす', () => {
    let g = ready();
    const near = strike(g, 'n1a', 'sight-renji', false);
    expect([near.result.type, near.state.beads]).toEqual(['near', g.beads]);
    expect(strike(g, 'n1a', 'slip-bath', false).state.beads).toBe(g.beads - 1);
    g = question(g, 'n1t2')!.state;
    expect(handOf(g).at(-1)).toBe('word-haitani');
    expect(question(g, 'n1t2')!.word).toBeNull();
    expect(strike(g, 'n1a', 'word-haitani', false).result.type).toBe('break');
  });
  it('前半、見立て、後半、見立てと進み、蓮司の札が読めるようになって二幕へ続く', () => {
    let g = endDebate(solve(ready()));
    expect([g.phase, g.half, g.act]).toEqual(['theory', 0, 0]);
    g = writeGuess(g, { who: 'renji', why: 'money', card: 'sight-renji' });
    expect([g.phase, g.half, g.words]).toEqual(['debate', 1, []]);
    expect(liveStatements(g).some((s) => s.id === 'n2b')).toBe(false);
    g = solve(g);
    expect(g.case.cards['sight-renji']!.text).toBe(generateCase(10126).cards['sight-renji']!.text);
    expect(g.testimonies.map((t) => t.witness)).toContain('renji');
    g = writeGuess(endDebate(g), NO);
    expect([g.phase, g.half, g.act, g.guesses.length]).toEqual(['investigate', 0, 1, 2]);
    expect(g.found.some((id) => g.case.cards[id]!.kind === 'word')).toBe(false);
    expect(totalShare(g)).toBe(1000);
  });
  it('見立てを書いたあとの一文は、前に何を書いたかと食い違わない', async () => {
    const { wrote } = await import('../../ui/main/act1');
    const after = (first: null | 'renji', now: null | 'renji' | 'makabe') => wrote({ ...newGame(10126, recast), half: 1, guesses: [{ ...NO, who: first }] }, now)[0]!.text;
    expect(after('renji', 'makabe')).toContain('消した');
    expect(after('renji', 'renji')).toContain('同じ名前');
    for (const t of [after(null, 'makabe'), after(null, null)]) expect(t).not.toContain('消した');
  });
  it('手つかずの一幕は、いままでどおり', () => {
    const g = newGame(10126);
    expect([g.case.recast, g.case.rounds[0]!.second]).toEqual([undefined, undefined]);
  });
});
