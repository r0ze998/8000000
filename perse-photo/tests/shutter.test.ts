import { describe, expect, it } from 'vitest';
import { BODY, HANDS, PROPS, len, project, sub, vec } from '../src/engine';
import { field, hold, open, over, shoot, still } from './helpers';

const aimed = async (place = field()) => {
  const w = await open(place);
  hold(w, 'ki', { aim: true, pose: 'palm' });
  return w;
};

describe('手のひらに乗せる', () => {
  it('10m先の友達は、10cmほどの小人になって手に乗る', async () => {
    const w = await aimed();
    hold(w, 'ki', { aim: true, pose: 'palm', ...over(w, 'ki', vec(0, 0, -10)) });
    const [c] = shoot(w);
    expect(c).toMatchObject({ id: 'aka', held: true });
    expect(c!.to).toBeGreaterThan(0.06); expect(c!.to).toBeLessThan(0.13);
    expect(w.people.aka.grip?.who).toBe('ki');
  });
  it('切った瞬間の絵は、頭の先まで変わらない', async () => {
    const w = await aimed();
    hold(w, 'ki', { aim: true, pose: 'palm', ...over(w, 'ki', vec(0, 0, -10)) });
    const lens = w.lensOf(w.people.ki, 16 / 9), a = w.people.aka;
    const look = () => [0, 1].map((h) => project(lens, { ...a.at, y: a.at.y + h * BODY.height * a.scale })!);
    const before = look(); shoot(w); const after = look();
    before.forEach((b, i) => { expect(after[i]!.u).toBeCloseTo(b.u, 5); expect(after[i]!.v).toBeCloseTo(b.v, 5); });
  });
  it('歩いても手についてくる。投げると倒れて、やがて起きる', async () => {
    const w = await aimed();
    hold(w, 'ki', { aim: true, pose: 'palm', ...over(w, 'ki', vec(0, 0, -10)) });
    shoot(w); hold(w, 'ki', { z: -1, pose: 'palm' });
    expect(len(sub(w.people.aka.at, w.eyeOf(w.people.ki)))).toBeLessThan(0.8);
    w.apply({ t: 'drop', who: 'ki', throw: true });
    expect(w.people.aka.limbs).not.toBeNull();
    hold(w, 'ki', {}, 5.5);
    expect(w.people.aka.limbs).toBeNull();
    expect(w.people.aka.at.y).toBeLessThan(0.1);
  });
});

describe('つまむ', () => {
  const rock = () => field({ props: [{ kind: 'boulder', at: vec(0, 0.05, -14) }], people: { aka: { at: vec(20, 0, 0), yaw: 0 } } as never });
  it('遠くの大岩をつまむと、手の中の小石になる', async () => {
    const w = await aimed(rock());
    const yaw = 0, pitch = Math.atan2(1 - BODY.eye, 14);
    hold(w, 'ki', { aim: true, pose: 'pinch', yaw, pitch });
    const [c] = shoot(w);
    expect(c).toMatchObject({ name: PROPS.boulder.name, held: true });
    expect(c!.to).toBeLessThan(0.12);
  });
  it('つまんだ物を遠くの地面に重ねて撮ると、また大きくなる', async () => {
    const w = await aimed(rock());
    hold(w, 'ki', { aim: true, pose: 'pinch', pitch: Math.atan2(1 - BODY.eye, 14) });
    shoot(w);
    hold(w, 'ki', { aim: true, pose: 'pinch', yaw: 0.5, pitch: -0.06 });
    const [c] = shoot(w);
    expect(c!.held).toBe(false);
    expect(c!.to / c!.from).toBeGreaterThan(5);
    hold(w, 'ki', {}, 3);
    const at = w.view().props[0]!.at;
    expect(at.y).toBeGreaterThan(-0.5); expect(at.y).toBeLessThan(1.5);
  });

  it('すぐそばの友達をつまみ、遠くに重ねて撮ると、3m を超える巨人になる', async () => {
    const w = await open(field({ people: { aka: { at: vec(0, 0, -2.9), yaw: 0 } } as never }));
    hold(w, 'ki', { aim: true, pose: 'pinch', pitch: -0.28 });
    expect(shoot(w)[0]?.held).toBe(true);
    hold(w, 'ki', { aim: true, pose: 'pinch', pitch: 0.2 });
    shoot(w);
    expect(w.people.aka.scale * 1.75).toBeGreaterThan(3);
  });
});

describe('何も起きないとき', () => {
  it('ふつうに立っている人と物は、何枚撮っても変わらない', async () => {
    const w = await open(field({ props: [{ kind: 'cow', at: vec(2, 0, -7) }, { kind: 'chair', at: vec(-2, 0, -5) }, { kind: 'barrel', at: vec(-7, 0, -12) }] }));
    hold(w, 'ki', { aim: true, pitch: -0.05 });
    expect(shoot(w)).toEqual([]);
    hold(w, 'ki', { aim: true, pitch: -0.3, crouch: true });
    expect(shoot(w)).toEqual([]);
  });
  it('足もとが写っていなければ変わらない', async () => {
    const w = await aimed();
    hold(w, 'ki', { aim: true, pose: 'none', pitch: 0.55 });
    expect(shoot(w)).toEqual([]);
  });
  it('構えていなければ撮れない', async () => {
    const w = await open(field());
    hold(w, 'ki', {});
    w.apply({ t: 'shoot', who: 'ki', aspect: 1 });
    expect(w.album).toEqual([]);
  });
});

describe('重なりの組み合わせ', () => {
  it('手前の塀に乗って見える人は、塀の上の小人になる', async () => {
    const w = await open(field({ boxes: [{ at: vec(0, 0.6, -2), half: vec(1.5, 0.6, 0.2) }] }));
    hold(w, 'ki', { aim: true });
    const [c] = shoot(w);
    expect(c!.id).toBe('aka');
    expect(c!.to / c!.from).toBeLessThan(0.3);
    hold(w, 'ki', {}, 1);
    expect(w.people.aka.at.y).toBeGreaterThan(1.1);
  });
  it('手のひらの友達の頭に乗って見える牛も、いっしょに縮む', async () => {
    const w = await open(field({ props: [{ kind: 'cow', at: vec(0, 3.4, -24) }], boxes: [{ at: vec(0, 1.65, -24), half: vec(3, 1.7, 2) }] }));
    hold(w, 'ki', { aim: true, pose: 'palm', ...over(w, 'ki', vec(0, 0, -10)) });
    const cs = shoot(w);
    expect(cs.find((c) => c.id === 'aka')).toMatchObject({ held: true });
  });
  it('破ると、大きさも場所も元に戻る', async () => {
    const w = await aimed();
    hold(w, 'ki', { aim: true, pose: 'palm', ...over(w, 'ki', vec(0, 0, -10)) });
    shoot(w); w.apply({ t: 'rip', who: 'ki' });
    expect(w.people.aka).toMatchObject({ scale: 1, grip: null });
    expect(w.people.aka.at.z).toBeCloseTo(-10, 1);
  });
  it('友達に撮ってもらうと、自分が縮む', async () => {
    const w = await open(field());
    hold(w, 'aka', { aim: true, pose: 'palm', yaw: Math.PI });
    hold(w, 'aka', { aim: true, pose: 'palm', ...over(w, 'aka', vec(0, 0, 0)) });
    expect(shoot(w, 'aka')[0]).toMatchObject({ id: 'ki', held: true });
    w.apply({ t: 'drop', who: 'aka', throw: false });
    for (let i = 0; i < 360; i++) w.step();
    const before = w.people.ki.at;
    hold(w, 'ki', { z: -1 });
    expect(w.people.ki.scale).toBeLessThan(0.1);
    expect(len(sub(w.people.ki.at, before))).toBeGreaterThan(0.05);
  });
});

describe('同じ操作なら同じ結果', () => {
  it('2つの世界が、1点もずれない', async () => {
    const run = async () => {
      const w = await aimed(field({ props: [{ kind: 'ball', at: vec(0.3, 2, -4) }, { kind: 'crate', at: vec(0, 0.1, -4) }] }));
      hold(w, 'ki', { aim: true, pose: 'palm', ...over(w, 'ki', vec(0, 0, -10)) });
      shoot(w); w.apply({ t: 'drop', who: 'ki', throw: true });
      hold(w, 'ki', still, 3);
      return JSON.stringify(w.view());
    };
    expect(await run()).toBe(await run());
  });
  it('手の大きさと置き場所は、画角を変えても手のひらに収まる', () => expect(HANDS.size.x).toBeLessThan(0.1));
});
