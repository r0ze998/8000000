import { describe, expect, it } from 'vitest';
import { QUESTS, QUEST_POINTS, Round, wow, type Photo, type PhotoChange, type View } from '../src/engine';
import { field, open } from './helpers';

const change = (id: string, from: number, to: number, held = false): PhotoChange => ({ id, name: id, from, to, on: null, held });
const photo = (who: Photo['who'], ...changes: PhotoChange[]): Photo => ({ id: 1, who, changes });
const view = async (): Promise<View> => (await open(field())).view();

describe('お題', () => {
  it('友達を手に乗せると1つ目がかない、次のお題が入る', async () => {
    const r = new Round(180, 1), got = r.judge(photo('ki', change('aka', 1.75, 0.1, true)), await view());
    expect(got.done.map((q) => q.id)).toEqual(['palm']);
    expect(got.points).toBeGreaterThan(QUEST_POINTS);
    expect(r.open).toHaveLength(3);
    expect(r.open.some((q) => q.id === 'palm')).toBe(false);
  });
  it('何も変わらない写真は0点で、お題もかなわない', async () => {
    const r = new Round(180, 1);
    expect(r.judge(photo('ki'), await view())).toEqual({ points: 0, done: [] });
  });
  it('自分が小人になるお題は、友達が撮ったときだけかなう', async () => {
    const q = QUESTS.find((x) => x.id === 'me')!, c = change('ki', 1.75, 0.2);
    expect(q.done(photo('aka', c), await view())).toBe(true);
    expect(q.done(photo('ki', c), await view())).toBe(false);
  });
  it('全部かなえると、札は空になる。同じお題は二度出ない', async () => {
    const r = new Round(180, 3), v = await view(), seen = new Set<string>();
    v.people.ki.scale = 0.1;
    const all = [photo('ki', change('aka', 1.75, 0.05, true), change('boulder0', 1.8, 0.1), change('rubberduck2', 0.3, 4), change('cow1', 1.5, 0.1, true)), photo('ki', change('aka', 1, 3)), photo('aka', change('ki', 1.75, 0.2))];
    for (let i = 0; i < 12; i++) for (const p of all) for (const q of r.judge(p, v).done) { expect(seen.has(q.id)).toBe(false); seen.add(q.id); }
    expect(seen.size).toBe(QUESTS.length);
    expect(r.open).toEqual([]);
  });
});

describe('時間と点数', () => {
  it('終わりは1度だけ知らせ、そのあとは点が入らない', async () => {
    const r = new Round(1, 1);
    expect(r.tick(0.6)).toBe(false); expect(r.tick(0.6)).toBe(true); expect(r.tick(0.6)).toBe(false);
    expect(r.judge(photo('ki', change('aka', 1.75, 0.1, true)), await view()).points).toBe(0);
  });
  it('大きく変わるほど、いくつも変わるほど、びっくり度が高い', () => {
    const a = photo('ki', change('aka', 1.75, 0.8)), b = photo('ki', change('aka', 1.75, 0.1)), c = photo('ki', change('aka', 1.75, 0.1), change('cow1', 1.5, 0.1));
    expect(wow(b)).toBeGreaterThan(wow(a)); expect(wow(c)).toBeGreaterThan(wow(b));
  });
});
