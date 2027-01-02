import { describe, expect, it } from 'vitest';
import { Duel, World, vec, type Photo, type PhotoChange } from '../src/engine';
import { field, hold, over } from './helpers';

const change = (id: string, from: number, to: number): PhotoChange => ({ id, name: id, from, to, on: null, held: false });
const photo = (who: Photo['who'], ...changes: PhotoChange[]): Photo => ({ id: 1, who, changes });

describe('撮り合いの点', () => {
  it('ふつうの大きさの友達を小人にしたときだけ、撮った人に入る', () => {
    const d = new Duel(60);
    expect(d.judge(photo('aka', change('ki', 1.75, 0.2), change('ao', 1.75, 0.3), change('cow1', 1.5, 0.1)))).toEqual(['ki', 'ao']);
    expect(d.judge(photo('aka', change('ki', 0.2, 0.05)))).toEqual([]);
    expect(d.judge(photo('ki', change('aka', 1.75, 3)))).toEqual([]);
    expect(d.score.aka).toBe(2); expect(d.lost.ki).toBe(1); expect(d.ranks[0]).toBe('aka');
  });
  it('時間が切れたら入らない', () => {
    const d = new Duel(0.5); expect(d.tick(1)).toBe(true); expect(d.tick(1)).toBe(false);
    expect(d.judge(photo('aka', change('ki', 1.75, 0.2)))).toEqual([]);
  });
});

describe('撮り合いの世界', () => {
  const all = ['ki', 'aka', 'midori', 'ao'] as const;
  it('小人は7秒で元に戻り、手からも降りる。破っても取り消せない', async () => {
    const w = await World.create(field(), 7, [...all], true);
    hold(w, 'ki', { aim: true, pose: 'palm' });
    hold(w, 'ki', { aim: true, pose: 'palm', ...over(w, 'ki', vec(0, 0, -10)) });
    w.apply({ t: 'shoot', who: 'ki', aspect: 16 / 9 });
    w.apply({ t: 'rip', who: 'ki' });
    expect(w.people.aka.scale).toBeLessThan(0.2); expect(w.people.aka.grip).not.toBeNull();
    hold(w, 'ki', {}, 6);
    expect(w.people.aka.scale).toBeLessThan(0.2);
    hold(w, 'ki', {}, 2);
    expect(w.people.aka).toMatchObject({ scale: 1, grip: null });
    expect(w.people.aka.at.y).toBeLessThan(0.3);
  });
  it('狙われて立ち止まると小人にされ、横へ走り続けると外れる', async () => {
    const got = async (run: boolean) => {
      const w = await World.create(field({ people: { aka: { at: vec(0, 0, -7), yaw: Math.PI } } as never }), 7, ['ki', 'midori', 'ao'], true);
      w.apply({ t: 'call', who: 'ki' });
      let shrunk = false;
      for (let i = 0; i < 150; i++) {
        w.apply({ t: 'input', who: 'ki', x: run ? 1 : 0, z: 0, yaw: 0, pitch: 0, run, jump: false, crouch: false, aim: false, pose: 'none', fov: 1 });
        shrunk ||= w.step().some((e) => e.t === 'photo' && e.photo.changes.some((c) => c.id === 'ki'));
      }
      return shrunk;
    };
    expect(await got(false)).toBe(true); expect(await got(true)).toBe(false);
  });
});

describe('撮り返し', () => {
  it('小人のままでも撮れ、相手はもっと小さくなって手に乗る', async () => {
    const w = await World.create(field(), 7, ['ki', 'aka', 'midori', 'ao'], true), d = new Duel(60);
    hold(w, 'ki', { aim: true, pose: 'palm' });
    hold(w, 'ki', { aim: true, pose: 'palm', ...over(w, 'ki', vec(0, 0, -10)) });
    w.apply({ t: 'shoot', who: 'ki', aspect: 16 / 9 });
    w.apply({ t: 'drop', who: 'ki', throw: false });
    hold(w, 'ki', {}, 2);
    expect(w.people.aka.scale).toBeLessThan(0.2);
    const aim = () => over(w, 'aka', w.people.ki.at);
    hold(w, 'aka', { aim: true, pose: 'palm', ...aim() }); hold(w, 'aka', { aim: true, pose: 'palm', ...aim() }, 0.3);
    w.apply({ t: 'shoot', who: 'aka', aspect: 16 / 9 });
    expect(d.judge(w.album.at(-1)!.photo)).toEqual(['ki']);
    expect(w.people.ki.scale).toBeLessThan(w.people.aka.scale);
  });
});
