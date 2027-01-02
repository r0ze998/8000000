// 客の手もとの世界。物理は動かさず、主から届いた様子をなめらかにつないで見せる。
// 自分の歩きだけは、返事を待たずに先へ進めて見せる。

import { BODY, World, add, clamp, len, mix, mul, sub, turn, heading, unit, vec, type Command, type GameEvent, type Input, type Place, type PersonView, type Quat, type Vec, type View, type Who } from '../engine';
import type { Act } from './wire';

/** 主の世界と同じ顔。画面はどちらが来ても気にしない */
export type Live = Pick<World, 'place' | 'duel' | 'apply' | 'step' | 'view' | 'clear'>;

const HZ = 60;
/** 届いた様子を、少し遅らせて見せる（刻み）。ばらついて届いても途切れないように */
const DELAY = 5;
const KEEP = 40;

const slerp = (a: Quat, b: Quat, t: number): Quat => {
  const s = a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w < 0 ? -1 : 1, q = { x: a.x + (b.x * s - a.x) * t, y: a.y + (b.y * s - a.y) * t, z: a.z + (b.z * s - a.z) * t, w: a.w + (b.w * s - a.w) * t };
  const n = Math.hypot(q.x, q.y, q.z, q.w) || 1;
  return { x: q.x / n, y: q.y / n, z: q.z / n, w: q.w / n };
};
const angle = (a: number, b: number, t: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;
const same = (a: number, b: number) => Math.abs(a / b - 1) < 0.01;

export function between(a: View, b: View, t: number): View {
  const people = {} as View['people'];
  for (const w of Object.keys(b.people) as Who[]) {
    const p = a.people[w], q = b.people[w];
    // 大きさが変わる瞬間は、あいだを作らない。写真のとおりに、ぱっと変わる
    if (!same(p.scale, q.scale) || p.heldBy !== q.heldBy || len(sub(p.at, q.at)) > 3) { people[w] = t < 1 ? p : q; continue; }
    people[w] = { ...q, at: mix(p.at, q.at, t), eye: mix(p.eye, q.eye, t), hand: mix(p.hand, q.hand, t), yaw: angle(p.yaw, q.yaw, t), pitch: p.pitch + (q.pitch - p.pitch) * t, fov: p.fov + (q.fov - p.fov) * t, parts: p.parts && q.parts ? q.parts.map((x, i) => ({ at: mix(p.parts![i]!.at, x.at, t), rot: slerp(p.parts![i]!.rot, x.rot, t) })) : q.parts };
  }
  const props = b.props.map((q, i) => { const p = a.props[i]!; return !same(p.scale, q.scale) || p.heldBy !== q.heldBy || len(sub(p.at, q.at)) > 6 ? (t < 1 ? p : q) : { ...q, at: mix(p.at, q.at, t), rot: slerp(p.rot, q.rot, t) }; });
  return { tick: a.tick + (b.tick - a.tick) * t, people, props };
}

export class Mirror implements Live {
  readonly duel = true;
  private readonly got: View[] = [];
  private clock = -1;
  private readonly later: { tick: number; list: GameEvent[] }[] = [];
  private seq = 0; private ack = 0;
  private readonly sent: { seq: number; input: Input }[] = [];
  private slip = vec();
  private guess: Vec | null = null;
  private first: View;

  private constructor(readonly place: Place, private readonly still: World, private readonly me: Who, private readonly out: { inputs(list: { seq: number; input: Input }[]): void; act(seq: number, c: Act): void }) { this.first = still.view(); }
  static async create(place: Place, me: Who, out: Mirror['out']) { return new Mirror(place, await World.create(place, 7, ['ki', 'aka', 'midori', 'ao'], true), me, out); }

  /** 物の名前と種類。届いた様子を読むのに使う */
  get names() { return this.first.props; }

  receive(view: View, ack: number) {
    const last = this.got.at(-1);
    if (last && view.tick <= last.tick) return; // 追い越されて古くなったもの
    const before = last && this.ahead();
    this.got.push(view); this.ack = Math.max(this.ack, ack);
    if (this.got.length > KEEP) this.got.shift();
    while (this.sent.length && this.sent[0]!.seq <= this.ack) this.sent.shift();
    if (this.clock < 0) this.clock = view.tick - DELAY;
    // 先読みが外れた分は、急に飛ばさず、少しずつ寄せる
    const now = this.ahead();
    if (before && now) { const d = add(this.slip, sub(before, now)); this.slip = len(d) > 1.2 * view.people[this.me].scale ? vec() : d; } else this.slip = vec();
  }
  events(tick: number, list: GameEvent[]) { this.later.push({ tick, list }); }

  apply(c: Command) {
    if (c.t === 'input') {
      const { t: _, who: __, ...input } = c;
      this.sent.push({ seq: ++this.seq, input });
      if (this.sent.length > 90) this.sent.shift();
      this.out.inputs(this.sent.slice(-3));
    } else if (c.t !== 'call') this.out.act(this.seq, c.t === 'shoot' ? { ...c, seen: Math.round(this.clock) } : c);
  }

  step(): GameEvent[] {
    const last = this.got.at(-1);
    if (last) this.clock = Math.min(last.tick, this.clock + 1 + clamp((last.tick - DELAY - this.clock) * 0.05, -0.4, 0.6));
    if (last && last.tick - this.clock > 45) this.clock = last.tick - DELAY; // 裏に回っていた間に溜まった分は飛ばす
    this.slip = mul(this.slip, 0.86);
    const out: GameEvent[] = [];
    while (this.later[0] && this.later[0].tick <= this.clock + 0.5) out.push(...this.later.shift()!.list);
    return out;
  }

  /** まだ主に届いていない自分の歩きを、いちばん新しい位置に足す */
  private ahead(): Vec | null {
    const p = this.got.at(-1)?.people[this.me];
    if (!p || p.heldBy || p.parts) return null;
    let to = p.at;
    const pace = (i: Input) => (Math.hypot(i.x, i.z) < 0.01 ? 0 : (i.run && !i.aim ? BODY.run : BODY.walk) * (i.crouch ? 0.5 : 1) * p.scale ** 0.62);
    for (const { input: i } of this.sent) { const s = pace(i); if (s) to = add(to, mul(turn(heading(i.yaw), unit(vec(i.x, 0, i.z))), s / HZ)); }
    const d = sub(to, p.at), far = len(d);
    if (far < 1e-4) return p.at;
    // 壁の向こうへは先回りしない
    const from = add(p.at, vec(0, BODY.height * 0.4 * p.scale, 0)), room = add(from, mul(unit(d), far + BODY.radius * p.scale + 0.1));
    return this.still.clear(from, room) ? to : p.at;
  }

  view(): View {
    const { got, clock } = this;
    if (!got.length) return this.first;
    let i = got.length - 1;
    while (i > 0 && got[i]!.tick > clock) i--;
    const a = got[i]!, b = got[i + 1] ?? a;
    const v = a === b ? a : between(a, b, clamp((clock - a.tick) / (b.tick - a.tick), 0, 1));
    const me = v.people[this.me], last = got.at(-1)!.people[this.me], to = same(me.scale, last.scale) && !me.heldBy && !me.parts ? this.ahead() : null;
    this.guess = to && add(to, this.slip);
    if (!this.guess) return v;
    const d = sub(this.guess, me.at);
    if (len(d) > 4) return v;
    const shift = (p: Vec) => add(p, d), mine: PersonView = { ...me, at: shift(me.at), eye: shift(me.eye), hand: shift(me.hand) };
    // 手に持っているものも、一緒に動かす
    const people = { ...v.people, [this.me]: mine };
    for (const w of Object.keys(people) as Who[]) if (people[w].heldBy === this.me) people[w] = { ...people[w], at: shift(people[w].at), eye: shift(people[w].eye), hand: shift(people[w].hand) };
    return { ...v, people, props: v.props.map((p) => (p.heldBy === this.me ? { ...p, at: shift(p.at) } : p)) };
  }

  clear(from: Vec, to: Vec) { return this.still.clear(from, to); }
}
