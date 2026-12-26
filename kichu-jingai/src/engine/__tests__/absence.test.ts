import { describe, expect, it, vi } from 'vitest';
import { newGame, PERSON_IDS, type GameState, type PersonId } from '..';
import { recast } from '../../ui/main/act1';
import { ending3, enter, breakPromise, opened, opening3, stayed, type Occupant } from '../../ui/main/kura';
import { fortyNinth } from '../../ui/main/nights';
import { beforeDawn, epilogue, fathersLie, herOwnSin, lastQuestion, pointed } from '../../ui/main/script';
import type { Said } from '../../ui/acts';
import type { Beat } from '../../ui/story';

vi.hoisted(() => { Object.assign(globalThis, { location: { search: '?lang=ja' }, matchMedia: () => ({ matches: false }), document: globalThis.document ?? { documentElement: {} } }); });

const ALL: Occupant[] = ['makabe', 'chiyo', 'renji', 'hisako', 'haitani'];
const base = newGame(10126, recast);
const lostGame = (who: PersonId): GameState => ({ ...base, kura: { who, state: 'lost', sat: false } });
/** 選択肢の先まで含めて、一列にする */
const flat = (b: Beat[]): Beat[] => b.flatMap((x) => (x.k === 'choose' ? [x, ...x.options.flatMap((o) => flat(o.then))] : [x]));
/** いない者が、喋る・映る・灯りを当てられる場面 */
const seen = (b: Beat[], p: PersonId) => flat(b).filter((x) => (x.k === 'say' && x.who === p) || (x.k === 'line' && x.who === p) || x.ring?.who === p || x.face?.who === p || x.actor?.who === p);
const bonds = Object.fromEntries(PERSON_IDS.filter((p) => p !== 'hina').map((p) => [p, 2]));
const saids: Said[] = [{}, { fate: 'let', name: '灯', rice: 'good', welcome: undefined }, { fate: 'sent', rice: 'good', promise: 'yes' }] as Said[];

describe('蔵から帰らなかった者は、そのあと一度も出てこない', () => {
  it.each(ALL)('%s', (p) => {
    const g = lostGame(p), bad: string[] = [];
    const check = (name: string, b: Beat[]) => { for (const x of seen(b, p)) bad.push(`${name}: ${'text' in x ? String(x.text) : x.k}`); };
    check('夜明け前', beforeDawn(p)); check('父の嘘', fathersLie(p));
    for (const [i, s] of saids.entries()) {
      check(`打ち明け${i}`, herOwnSin(true, s)); check(`最後の問い${i}`, lastQuestion(s, g));
      check(`結末${i}`, epilogue(s, 6, p)); check(`四十九日${i}`, fortyNinth(s, bonds, g.kura));
    }
    for (const l of pointed(g, {})) if ((l.who as PersonId) === p) bad.push(`指差し: ${l.text}`);
    expect(bad).toEqual([]);
  });
});

describe('蔵の中の者は、顔を見せずに話す', () => {
  it.each(ALL)('%s', (p) => {
    // 開いた朝の場面では、本人は出てこない
    expect(seen(stayed(p), p)).toEqual([]);
    expect(seen(opened(p), p).length).toBeGreaterThan(0);
    expect(opening3(p).filter((l) => l.who === p)).toHaveLength(1);
    expect(ending3().every((l) => !l.who)).toBe(true);
  });
  it('入る場面の前に、本人の別れがある', () => { for (const p of ALL) expect(seen(enter(p), p).length).toBeGreaterThan(1); });
  it('約束を破ると、真壁が残る', () => { for (const p of ['renji', 'hisako', 'haitani'] as const) expect(flat(breakPromise(base, p)).some((x) => x.k === 'say' && x.who === 'makabe')).toBe(true); });
});
