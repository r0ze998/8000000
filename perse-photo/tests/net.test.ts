import { describe, expect, it } from 'vitest';
import { World, sub, len, vec, type Input, type View, type Who } from '../src/engine';
import { Mirror } from '../src/net/mirror';
import { cleanAct, cleanName, packInputs, packView, readInputs, readView, type Act } from '../src/net/wire';
import { claudeRoom, type ClaudeRoom } from '../src/net/signal';
import { pitchOf } from '../src/net/voice';
import { field, hold, over, still } from './helpers';

const all: Who[] = ['ki', 'aka', 'midori', 'ao'];
const props = [{ kind: 'boulder' as const, at: vec(4, 0, -6) }, { kind: 'rubberduck' as const, at: vec(1, 0.2, -2) }];

describe('送る形', () => {
  it('世界の様子は、詰めて戻しても同じ', async () => {
    const w = await World.create(field({ props }), 7, all, true);
    w.topple(w.people.ao, vec(1, 2, 0)); hold(w, 'ki', { aim: true, pose: 'palm', yaw: 0.4 }, 0.5);
    const v = w.view(), b = packView(v, 77), r = readView(b, v.props)!;
    expect(r.ack).toBe(77); expect(r.view.tick).toBe(v.tick);
    expect(len(sub(r.view.people.ki.hand, v.people.ki.hand))).toBeLessThan(1e-4);
    expect(r.view.people.ki).toMatchObject({ aim: true, pose: 'palm', heldBy: null });
    expect(r.view.people.ao.parts).toHaveLength(v.people.ao.parts!.length);
    expect(r.view.props[0]!.rot.w).toBeCloseTo(v.props[0]!.rot.w, 3);
    expect(b.byteLength).toBeLessThan(900); // 1秒30回でも、1人あたり 30KB に届かない
  });
  it('壊れたもの、範囲の外は受け取らない', () => {
    expect(readView(new ArrayBuffer(10), [])).toBeNull(); expect(readInputs(new ArrayBuffer(7))).toEqual([]);
    const [x] = readInputs(packInputs([{ seq: 5, input: { ...still, x: 1, yaw: NaN, pitch: 99, run: true, pose: 'pinch' } }]));
    expect(x).toMatchObject({ seq: 5, input: { x: 1, yaw: 0, pitch: 1.5, run: true, pose: 'pinch' } });
    expect(cleanAct({ t: 'shoot', who: 'ki', aspect: 1e9 }, 'ao')).toMatchObject({ who: 'ao', aspect: 4 }); expect(cleanAct({ t: 'call' }, 'ao')).toBeNull();
    expect(cleanName('  <b>ながいながいなまえ\u202e ', 'x')).toBe('<b>ながいなが'); expect(cleanName('', 'アオイ')).toBe('アオイ');
  });
  it('小人の声は高く、巨人の声は低い', () => { expect(pitchOf(0.1)).toBeGreaterThan(1.9); expect(pitchOf(1)).toBe(1); expect(pitchOf(3)).toBeLessThan(0.75); });
});

/** 片道 late 刻み遅れ、lose の割合で落ちる回線でつなぐ */
async function wire(late: number, lose = 0, people?: Partial<Record<Who, { at: ReturnType<typeof vec>; yaw: number }>>) {
  const place = field({ props, ...(people ? { people: people as never } : {}) }), w = await World.create(place, 7, all, true);
  const up: { at: number; f: () => void }[] = [], down: typeof up = [];
  let t = 0, top = 0, ack = 0, seed = 3;
  const lost = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) < lose;
  const queue: { seq: number; input: Input }[] = [], acts: { seq: number; c: Act }[] = [];
  const m = await Mirror.create(place, 'aka', {
    inputs: (l) => { const b = packInputs(l); if (!lost()) up.push({ at: t + late, f: () => { for (const x of readInputs(b)) if (x.seq > top) { top = x.seq; queue.push(x); } } }); },
    act: (seq, c) => up.push({ at: t + late, f: () => acts.push({ seq, c }) }),
  });
  const step = (input: Partial<Input>) => {
    t++;
    m.apply({ t: 'input', who: 'aka', ...still, ...input });
    for (const q of [up, down]) while (q[0] && q[0].at <= t) q.shift()!.f();
    const x = queue.shift(); if (x) { ack = x.seq; w.apply({ t: 'input', who: 'aka', ...x.input }); }
    while (acts[0] && acts[0].seq <= ack) w.apply(acts.shift()!.c);
    const ev = w.step(), v = w.view();
    if (ev.length) down.push({ at: t + late, f: () => m.events(v.tick, ev) });
    if (v.tick % 2 === 0 && !lost()) { const b = packView(v, ack); down.push({ at: t + late, f: () => { const r = readView(b, m.names)!; m.receive(r.view, r.ack); } }); }
    return { events: m.step(), view: m.view() as View };
  };
  return { w, m, step };
}

/** 画面に映っている目の高さから狙う */
const seen = (v: View) => ({ eyeOf: () => v.people.aka.eye, people: {} }) as unknown as World;

describe('離れた人の画面', () => {
  it('片道100ms・5%落ちても、自分はすぐ歩きだし、なめらかに進む', async () => {
    const { step } = await wire(6, 0.05);
    let v!: View; for (let i = 0; i < 60; i++) v = step({ yaw: Math.PI }).view;
    const from = v.people.aka.at; v = step({ yaw: Math.PI, z: -1 }).view; for (let i = 0; i < 5; i++) v = step({ yaw: Math.PI, z: -1 }).view;
    expect(len(sub(v.people.aka.at, from))).toBeGreaterThan(0.15); // 返事が来る前に、もう動いている
    let worst = 0, last = v.people.aka.at;
    for (let i = 0; i < 120; i++) { v = step({ yaw: Math.PI, z: -1 }).view; worst = Math.max(worst, len(sub(v.people.aka.at, last))); last = v.people.aka.at; }
    expect(worst).toBeLessThan(0.09); // 1刻みの歩幅は 0.038m
  });
  it('動いている相手でも、画面で手のひらに重ねたとおりに撮れる', async () => {
    const { w, m, step } = await wire(6, 0, { ki: { at: vec(0, 0, 0), yaw: 0 }, aka: { at: vec(0, 0, -9), yaw: Math.PI }, midori: { at: vec(30, 0, 20), yaw: 0 }, ao: { at: vec(-30, 0, 20), yaw: 0 } });
    w.apply({ t: 'input', who: 'ki', ...still, x: 1, run: true }); // 相手は横へ走り続ける
    let v!: View; for (let i = 0; i < 60; i++) v = step({ yaw: Math.PI, aim: true, pose: 'palm' }).view;
    for (let i = 0; i < 40; i++) v = step({ ...over(seen(v), 'aka', v.people.ki.at), aim: true, pose: 'palm' }).view;
    const truth = w.people.ki.at; expect(len(sub(truth, v.people.ki.at))).toBeGreaterThan(0.6); // 主の世界では、もっと先にいる
    const aim = over(seen(v), 'aka', v.people.ki.at), made: string[] = [];
    step({ ...aim, aim: true, pose: 'palm' });
    m.apply({ t: 'shoot', who: 'aka', aspect: 16 / 9 });
    for (let i = 0; i < 40; i++) for (const e of step({ ...aim, aim: true, pose: 'palm' }).events) if (e.t === 'photo') made.push(...e.photo.changes.map((c) => c.id));
    expect(made).toContain('ki'); expect(w.people.ki.grip?.who).toBe('aka');
  });
});

describe('claude.ai の上での待ち合わせ', () => {
  /** 同じページを開いている人の一覧のまね。1人の持ち分は 4KB */
  const world = () => {
    const rooms = new Map<string, Map<string, Record<string, unknown>>>(), ears = new Set<() => void>();
    const tell = () => setTimeout(() => ears.forEach((f) => f()));
    return (peer: string): ClaudeRoom => ({ join: async (name) => {
      const r = rooms.get(name) ?? new Map<string, Record<string, unknown>>(); rooms.set(name, r); r.set(peer, {});
      return {
        presence: async (p) => { const v = { ...r.get(peer), ...p }; if (JSON.stringify(v).length > 4096) throw new Error('大きすぎる'); r.set(peer, v); tell(); },
        peers: () => [...r].map(([id, presence]) => ({ peer: id, sameTab: id === peer, presence })),
        onPeers: (f) => { ears.add(f); tell(); return () => ears.delete(f); }, leave: async () => { r.delete(peer); tell(); },
      };
    } });
  };
  it('3人が同時に来ても、それぞれに自分あての返事が届く', async () => {
    const at = world(), long = 'x'.repeat(1400);
    const stop = await claudeRoom(at('主')).host('AB23', async (from, offer) => `${offer}への返事 ${from} ${long}`, () => undefined);
    const got = await Promise.all(['a', 'b', 'c'].map(async (n) => { const j = await claudeRoom(at(n)).join('ab23', `申し込み${n}`); j.close(); return j.answer; }));
    got.forEach((a, i) => expect(a.startsWith(`申し込み${'abc'[i]}への返事 ${'abc'[i]}`)).toBe(true));
    await expect(claudeRoom(at('別')).host('AB23', async () => '', () => undefined)).rejects.toMatchObject({ kind: 'taken' });
    stop();
  });
});
