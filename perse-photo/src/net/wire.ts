// 行き来する形。速い道（落ちてもよい、毎刻み）は詰めた数、確かな道（必ず届く、順番どおり）は JSON。
// 相手から届いたものは信用しない。ここで範囲に収めてから使う。

import { HANDS, PEOPLE, WHO, clamp, type Command, type GameEvent, type Input, type Mood, type PersonView, type Pose, type PropKind, type Quat, type Vec, type View, type Who } from '../engine';

/** 形を変えたら上げる。違う版どうしはつながない */
export const VERSION = 2;

export interface Seat { who: Who; name: string; human: boolean; mic: boolean }
export type Act = Extract<Command, { t: 'shoot' | 'rip' | 'drop' }>;
/** 客から主へ */
export type Up = { t: 'hi'; v: number; name: string } | { t: 'act'; seq: number; c: Act } | { t: 'mic'; on: boolean } | { t: 'rtc'; to: Who; data: unknown };
/** 主から客へ */
export type Down =
  | { t: 'seat'; who: Who } | { t: 'no'; why: 'full' | 'version' } | { t: 'seats'; list: Seat[] }
  | { t: 'begin'; seconds: number; score: Record<Who, number>; lost: Record<Who, number>; late: boolean } | { t: 'lobby' }
  | { t: 'events'; tick: number; list: GameEvent[] } | { t: 'rtc'; from: Who; data: unknown };

const POSES: Pose[] = ['none', 'palm', 'pinch'], MOODS: Mood[] = ['calm', 'pose', 'joy', 'shock'];
const num = (v: unknown, low: number, high: number, or = 0) => (typeof v === 'number' && Number.isFinite(v) ? clamp(v, low, high) : or);
export const cleanName = (v: unknown, or: string) => (typeof v === 'string' ? [...v.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim()].slice(0, 8).join('') : '') || or;
export const isWho = (v: unknown): v is Who => typeof v === 'string' && Object.hasOwn(PEOPLE, v);

/** 客の1回きりの操作。だれの操作かは、届いた席で決める */
export const cleanAct = (c: unknown, who: Who): Act | null => {
  const o = (c ?? {}) as Record<string, unknown>;
  if (o.t === 'shoot') return { t: 'shoot', who, aspect: num(o.aspect, 0.4, 4, 16 / 9), seen: num(o.seen, 0, 1e9) };
  if (o.t === 'rip') return { t: 'rip', who };
  if (o.t === 'drop') return { t: 'drop', who, throw: o.throw === true };
  return null;
};

class Pen {
  private readonly d: DataView; at = 0;
  constructor(private readonly buffer: ArrayBuffer) { this.d = new DataView(buffer); }
  u8(v: number) { this.d.setUint8(this.at, v); this.at += 1; }
  i8(v: number) { this.d.setInt8(this.at, Math.round(clamp(v, -1, 1) * 127)); this.at += 1; }
  i16(v: number) { this.d.setInt16(this.at, Math.round(clamp(v, -1, 1) * 32767)); this.at += 2; }
  u32(v: number) { this.d.setUint32(this.at, v >>> 0); this.at += 4; }
  f(v: number) { this.d.setFloat32(this.at, v); this.at += 4; }
  v(p: Vec) { this.f(p.x); this.f(p.y); this.f(p.z); }
  q(p: Quat) { this.i16(p.x); this.i16(p.y); this.i16(p.z); this.i16(p.w); }
  done() { return this.buffer.slice(0, this.at); }
}
class Eye {
  private readonly d: DataView; at = 0;
  constructor(b: ArrayBuffer) { this.d = new DataView(b); }
  u8() { return this.d.getUint8(this.at++); }
  i8() { return this.d.getInt8(this.at++) / 127; }
  i16() { this.at += 2; return this.d.getInt16(this.at - 2) / 32767; }
  u32() { this.at += 4; return this.d.getUint32(this.at - 4); }
  f() { this.at += 4; return this.d.getFloat32(this.at - 4); }
  v(): Vec { return { x: this.f(), y: this.f(), z: this.f() }; }
  q(): Quat { const q = { x: this.i16(), y: this.i16(), z: this.i16(), w: this.i16() }, n = Math.hypot(q.x, q.y, q.z, q.w) || 1; return { x: q.x / n, y: q.y / n, z: q.z / n, w: q.w / n }; }
}
const holder = (w: Who | null) => (w ? WHO.indexOf(w) + 1 : 0);

/** 直近の操作を3つまで重ねて送る。1つ落ちても、次で埋まる */
export function packInputs(list: { seq: number; input: Input }[]): ArrayBuffer {
  const p = new Pen(new ArrayBuffer(1 + list.length * 19));
  p.u8(list.length);
  for (const { seq, input: i } of list) { p.u32(seq); p.i8(i.x); p.i8(i.z); p.f(i.yaw); p.f(i.pitch); p.f(i.fov); p.u8((i.run ? 1 : 0) | (i.jump ? 2 : 0) | (i.crouch ? 4 : 0) | (i.aim ? 8 : 0) | (POSES.indexOf(i.pose) << 4)); }
  return p.done();
}
export function readInputs(b: ArrayBuffer): { seq: number; input: Input }[] {
  if (b.byteLength < 1 || (b.byteLength - 1) % 19) return [];
  const e = new Eye(b), n = Math.min(4, e.u8(), (b.byteLength - 1) / 19);
  return Array.from({ length: n }, () => {
    const seq = e.u32(), x = e.i8(), z = e.i8(), yaw = num(e.f(), -1e4, 1e4), pitch = num(e.f(), -1.5, 1.5), fov = num(e.f(), 0.2, 1.6, HANDS.base), k = e.u8();
    return { seq, input: { x: clamp(x, -1, 1), z: clamp(z, -1, 1), yaw, pitch, fov, run: !!(k & 1), jump: !!(k & 2), crouch: !!(k & 4), aim: !!(k & 8), pose: POSES[(k >> 4) & 3] ?? 'none' } };
  });
}

/** 世界の様子。ack は、その客の操作をどこまで済ませたか */
export function packView(v: View, ack: number): ArrayBuffer {
  const p = new Pen(new ArrayBuffer(4096));
  p.u32(v.tick); p.u32(ack);
  for (const w of WHO) {
    const q = v.people[w];
    p.v(q.at); p.v(q.eye); p.v(q.hand); p.f(q.yaw); p.f(q.pitch); p.f(q.scale); p.f(q.speed); p.f(q.fov); p.f(q.back);
    p.u8((q.grounded ? 1 : 0) | (q.crouch ? 2 : 0) | (q.aim ? 4 : 0) | (POSES.indexOf(q.pose) << 3) | (MOODS.indexOf(q.mood) << 5)); p.u8(holder(q.heldBy)); p.u8(q.parts?.length ?? 0);
    for (const b of q.parts ?? []) { p.v(b.at); p.q(b.rot); }
  }
  p.u8(v.props.length);
  for (const b of v.props) { p.v(b.at); p.q(b.rot); p.f(b.scale); p.u8(holder(b.heldBy)); }
  return p.done();
}
/** 物の名前と種類は、場所の並びから決まるので送らない */
export function readView(b: ArrayBuffer, props: { id: string; kind: PropKind }[]): { view: View; ack: number } | null {
  try {
    const e = new Eye(b), tick = e.u32(), ack = e.u32(), people = {} as Record<Who, PersonView>;
    for (const id of WHO) {
      const at = e.v(), eye = e.v(), hand = e.v(), yaw = e.f(), pitch = e.f(), scale = e.f(), speed = e.f(), fov = e.f(), back = e.f(), k = e.u8(), held = e.u8(), n = e.u8();
      people[id] = { id, at, eye, hand, yaw, pitch, scale, speed, fov, back, grounded: !!(k & 1), crouch: !!(k & 2), aim: !!(k & 4), pose: POSES[(k >> 3) & 3]!, mood: MOODS[(k >> 5) & 3]!, heldBy: held ? WHO[held - 1]! : null, parts: n ? Array.from({ length: n }, () => ({ at: e.v(), rot: e.q() })) : null };
    }
    const n = e.u8();
    if (n !== props.length) return null;
    return { ack, view: { tick, people, props: props.map((p) => ({ ...p, at: e.v(), rot: e.q(), scale: e.f(), heldBy: (() => { const h = e.u8(); return h ? WHO[h - 1]! : null; })() })) } };
  } catch { return null; }
}
