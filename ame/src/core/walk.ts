/**
 * 形から歩き方を決める。地面へ届く枝が足になり、左右ばらばらの長さが、そのままよろけになる。
 * 足の先は地面に置いて動かさず、体はバネで付いていく。足が無ければ、跳ねて進む。種と形が同じなら、いつも同じ動き。
 */
import { KNOTS, bodyOf, girth, lengthOf, type Candy } from './candy';
import { dice } from './rng';
import { add, axis, between, clamp, dist, dot, ease, len, mix, mul, qmul, sub, turn, unit, type Q4, type V3 } from './vec';

export interface Bone { p: V3; q: Q4 }
interface Chain { /** 付け根の骨（-1 は胴）と場所 */ on: number; at: number; rest: V3[]; rad: number[]; seg: number; long: number; flat: number; now: V3[]; vel: V3[]; leg: Leg | null; /** 尾か */ tail: boolean; side: number }
interface Leg { /** 胴の中心から見た、足を置く所 */ home: V3; /** この足が支える胴の高さ */ high: number; phase: number; foot: V3; from: V3; down: boolean }
export type Manner = 'hop' | 'walk';
/** 歩き出す前に分かる、体の性質 */
export interface Trait { legs: number; manner: Manner; speed: number; /** よろけやすさ 0〜1 */ shaky: number; high: number }

const G = 14, DUTY = 0.6;
export class Walker {
  readonly chains: Chain[]; readonly trait: Trait; readonly R: number; /** 顔の向きを前へ直す回し */ readonly face: Q4; readonly bones: Bone[];
  pos: V3; heading: number; /** 進む速さの倍率。0 なら足踏み */ go = 1; t = 0; private ph = 0; private y: number; private vy = 0; private pitch = 0; private roll = 0; private vp = 0; private vr = 0; private trip = 0; private next: number; private r: () => number; private air = false; private squash = 1; private vs = 0; flips = 0;
  constructor(c: Candy, seed = 1, at: V3 = [0, 0, 0], heading = 0) {
    this.r = dice(seed * 31 + 7); this.R = bodyOf(c); this.pos = [at[0], 0, at[2]]; this.heading = heading;
    const n = c.eyes.reduce((a, e) => add(a, e.n), [0, 0, 0] as V3), flat = unit([n[0], 0, n[2]], [0, 0, 1]); this.face = axis([0, 1, 0], -Math.atan2(flat[0], flat[2]));
    this.chains = c.limbs.map((l) => { const L = lengthOf(l), rest = l.pts.map((p) => turn(this.face, p)); return { on: l.on, at: l.at, rest, rad: rest.map((_, i) => girth({ ...l, flat: 0 }, i / (KNOTS - 1), L)), seg: L / (KNOTS - 1), long: L, flat: l.flat, now: rest.map((p): V3 => [...p]), vel: rest.map((): V3 => [0, 0, 0]), leg: null, tail: false, side: 0 }; });
    // 地面へ届く枝を、足にする。下を向く枝が無ければ、横へ張った枝で這う
    const legs: Chain[] = []; for (const wide of [false, true]) { if (legs.length) break; for (const k of this.chains) { if (k.on >= 0) continue; const root = k.rest[0]!, tip = k.rest[KNOTS - 1]!, d = unit(sub(tip, root)), low = tip[1] - k.rad[KNOTS - 1]!; if (wide ? d[1] < 0.3 && k.long > 0.75 && k.flat < 0.5 && !(d[2] < -0.75) : d[1] < -0.3 && low < -this.R * 0.82) legs.push(k); } }
    let high = this.R; for (const k of legs) { const root = k.rest[0]!, tip = k.rest[KNOTS - 1]!; let out: V3 = [tip[0] - root[0], 0, tip[2] - root[2]]; const o = len(out), most = k.long * (k.rest[KNOTS - 1]![1] < -this.R * 0.8 ? 0.55 : 0.8); if (o > most) out = mul(out, most / o); const h = Math.sqrt(Math.max(0.01, (k.long * 0.94) ** 2 - dot(out, out))) - root[1] + k.rad[KNOTS - 1]! * 0.6; k.leg = { home: [root[0] + out[0], 0, root[2] + out[2]], high: h, phase: 0, foot: [0, 0, 0], from: [0, 0, 0], down: true }; }
    const hs = legs.map((k) => k.leg!.high).sort((a, b) => a - b); if (hs.length) high = Math.max(this.R * 1.02, hs[Math.floor((hs.length - 1) / 2)]! * 0.97);
    // 左右で互い違いに、前から順に踏む
    for (const s of [-1, 1]) legs.filter((k) => (k.leg!.home[0] >= 0 ? 1 : -1) === s).sort((a, b) => b.leg!.home[2] - a.leg!.home[2]).forEach((k, i) => { k.leg!.phase = ((i + (s > 0 ? 1 : 0)) * 0.5 + i * 0.06) % 1; k.side = s; });
    for (const k of this.chains) if (!k.leg) { const d = unit(sub(k.rest[KNOTS - 1]!, k.rest[0]!)); k.tail = k.on < 0 && d[2] < -0.45; k.side = d[0] >= 0 ? 1 : -1; }
    const mean = legs.reduce((a, k) => a + k.long, 0) / Math.max(1, legs.length), spread = legs.length ? Math.sqrt(hs.reduce((a, h) => a + (h - high) ** 2, 0) / hs.length) / high : 0, cen = legs.length ? len(mul(legs.reduce((a, k) => add(a, k.leg!.home), [0, 0, 0] as V3), 1 / legs.length)) : 0;
    const manner: Manner = legs.length >= 2 ? 'walk' : 'hop'; this.trait = { legs: legs.length, manner, speed: manner === 'walk' ? 0.9 + 0.95 * mean : 1.5 + 0.35 * mean, shaky: clamp(spread * 1.1 + cen * 0.55 + (legs.length === 2 ? 0.2 : 0)), high };
    this.y = high; this.next = 1.6 + this.r() * 2.5; for (const k of legs) { const f = this.out(k.leg!.home); k.leg!.foot = [f[0], 0, f[2]]; k.leg!.from = [...k.leg!.foot]; }
    this.bones = Array.from({ length: 1 + c.limbs.length * KNOTS }, () => ({ p: [0, 0, 0] as V3, q: [0, 0, 0, 1] as Q4 })); this.place(0, true);
  }
  private out(p: V3): V3 { const s = Math.sin(this.heading), c = Math.cos(this.heading); return [this.pos[0] + p[0] * c + p[2] * s, p[1], this.pos[2] - p[0] * s + p[2] * c]; }
  get height() { return this.y; }
  get fallen() { return this.trip > 0; }
  step(dt: number): void { const n = Math.max(1, Math.ceil(dt / 0.0125)); for (let i = 0; i < n; i++) this.tick(dt / n); this.place(dt, false); }
  private tick(dt: number): void {
    this.t += dt; const T = this.trait, legs = this.chains.filter((k) => k.leg), stride = 0.55 + 0.42 * T.high, rate = (T.speed * Math.max(0.35, this.go)) / (stride * 1.5); let want = T.high, wp = 0, wr = 0, v = 0;
    // つまずく
    if (T.manner === 'walk' && this.go > 0) { this.next -= dt; if (this.next < 0 && !this.trip) { this.next = 2.2 + this.r() * 4; if (this.r() < T.shaky * 0.9) { this.trip = 1.15; this.vp += 5; } } } if (this.trip) { this.trip = Math.max(0, this.trip - dt); }
    if (T.manner === 'walk') {
      const down = this.trip > 0.35; this.ph += dt * rate; v = down ? 0 : T.speed * this.go; let sum = 0, hi = 0, lr = 0, fb = 0;
      for (const k of legs) { const g = k.leg!, x = (this.ph + g.phase) % 1, still = x < DUTY || this.go <= 0 || down;
        if (still) { if (!g.down) { g.down = true; g.foot[1] = 0; } const w = Math.sin(clamp(x / DUTY) * Math.PI) + 0.25; sum += w; hi += g.high * w; lr += (g.high - T.high) * Math.sign(g.home[0] || 1) * w; fb += (g.high - T.high) * Math.sign(g.home[2] || 1) * w; }
        else { if (g.down) { g.down = false; g.from = [...g.foot]; } const u = (x - DUTY) / (1 - DUTY), ahead = (v * DUTY) / rate / 2, to = this.out([g.home[0], 0, g.home[2] + ahead]), e = ease(u), m = mix(g.from, to, e); g.foot = [m[0], Math.sin(u * Math.PI) * (0.16 + 0.2 * k.long), m[2]]; }
        // 置いた足が遠くへ離れすぎたら、踏み替える
        const h = this.out(g.home); if (Math.hypot(g.foot[0] - h[0], g.foot[2] - h[2]) > k.long * 0.9 + 0.3) { const d = sub([g.foot[0], 0, g.foot[2]], [h[0], 0, h[2]]), q = unit(d); g.foot[0] = h[0] + q[0] * (k.long * 0.9 + 0.3); g.foot[2] = h[2] + q[2] * (k.long * 0.9 + 0.3); } }
      const wide = Math.max(0.5, legs.reduce((a, k) => a + Math.abs(k.leg!.home[0]), 0) / legs.length); if (sum) { want = Math.max(this.R * 0.9, hi / sum); wr = clamp(lr / sum / wide, -0.5, 0.5); wp = clamp(-fb / sum / 1.4, -0.35, 0.35); }
      want += 0.05 * Math.sin(this.ph * Math.PI * 4); wr += 0.1 * Math.sin(this.ph * Math.PI * 2) * (legs.length <= 3 ? 1.7 : 1); if (down) { wp = 1.15; want = this.R * 0.95; }
      this.vy += ((want - this.y) * 190 - this.vy * 17) * dt; this.y += this.vy * dt;
    } else {
      // 跳ねる。足が一本ならその高さから、無ければ胴で
      const floor = T.high; if (!this.air) { this.ph += dt * 1.7; if (this.ph >= 1 && this.go > 0) { this.ph = 0; this.air = true; this.vy = 3.6 + this.r() * 1.2 + 0.4 * T.speed; this.vs = 6; this.flips += 1; if (!legs.length) this.vr += (this.r() - 0.5) * 16; } else this.vs += ((this.ph > 0.55 && this.go > 0 ? 0.76 : 1) - this.squash) * 120 * dt; }
      if (this.air) { v = T.speed * 1.5 * this.go; this.vy -= G * dt; this.y += this.vy * dt; if (this.y <= floor) { this.y = floor; this.air = false; this.vs -= 5; this.vy = 0; } } else this.y = floor;
      for (const k of legs) { const g = k.leg!, h = this.out(g.home); g.foot = [h[0], Math.max(0, this.y - floor), h[2]]; } wp = this.air ? clamp(-this.vy * 0.06, -0.3, 0.3) : 0;
    }
    this.vs += ((1 - this.squash) * 160 - this.vs * 11) * dt; this.squash = clamp(this.squash + this.vs * dt, 0.68, 1.3);
    this.vp += ((wp - this.pitch) * 95 - this.vp * 10) * dt; this.pitch += this.vp * dt; this.vr += ((wr - this.roll) * 95 - this.vr * 9) * dt; this.roll += this.vr * dt; this.pos[0] += Math.sin(this.heading) * v * dt; this.pos[2] += Math.cos(this.heading) * v * dt;
  }
  get stretch() { return this.squash; }
  /** 体の向き */
  get tilt(): Q4 { return qmul(axis([0, 1, 0], this.heading), qmul(axis([1, 0, 0], this.pitch), axis([0, 0, 1], this.roll))); }
  private place(dt: number, first: boolean): void {
    const q = this.tilt, mid: V3 = [this.pos[0], Math.max(this.y, this.R * 0.9 * this.squash), this.pos[2]], B = this.bones; B[0] = { p: mid, q: qmul(q, this.face) }; const wag = Math.sin(this.t * 11);
    this.chains.forEach((k, ki) => {
      let base = q, root = add(mid, turn(q, k.rest[0]!)); if (k.on >= 0) { const p = this.chains[k.on]!, s = k.at * (KNOTS - 1), i = Math.min(KNOTS - 2, Math.floor(s)); root = mix(p.now[i]!, p.now[i + 1]!, s - i); base = qmul(B[1 + k.on * KNOTS + i]!.q, [-this.face[0], -this.face[1], -this.face[2], this.face[3]]); }
      if (k.leg && !first) reach(k, root, k.leg.foot, base, this.R);
      else k.rest.forEach((p, i) => { const s = i / (KNOTS - 1); let d = sub(p, k.rest[0]!); if (!first) { if (k.tail) d = turn(axis([0, 1, 0], wag * 0.42 * s), d); else if (k.flat > 0.5) d = turn(axis([0, 0, 1], k.side * 0.5 * Math.sin(this.t * 14) * s), d); else d = turn(axis([1, 0, 0], 0.16 * Math.sin(this.t * 7 + ki) * s), d); }
        const to = add(root, turn(base, d)); if (first || !i) { k.now[i] = to; return; } const stiff = 260 - 190 * s, w = k.vel[i]!, n = Math.max(1, Math.ceil(dt / 0.0125)), h = dt / n; for (let m = 0; m < n; m++) for (let a = 0; a < 3; a++) { w[a] = w[a]! + ((to[a]! - k.now[i]![a]!) * stiff - w[a]! * 13) * h; k.now[i]![a] = k.now[i]![a]! + w[a]! * h; } });
      if (!k.leg || first) for (let i = 1; i < KNOTS; i++) { const a = k.now[i - 1]!, d = unit(sub(k.now[i]!, a)); k.now[i] = add(a, mul(d, k.seg)); if (!first && k.now[i]![1] < k.rad[i]!) { k.now[i]![1] = k.rad[i]!; k.vel[i]![1] = Math.max(0, k.vel[i]![1]); } }
      for (let i = 0; i < KNOTS; i++) { const i0 = Math.max(0, i - 1), i1 = Math.min(KNOTS - 1, i + 1), was = turn(base, unit(sub(k.rest[i1]!, k.rest[i0]!))), is = unit(sub(k.now[i1]!, k.now[i0]!)); B[1 + ki * KNOTS + i] = { p: k.now[i]!, q: qmul(between(was, is), qmul(base, this.face)) }; }
    });
  }
}
/** 付け根を体に、先を地面に留めて、あいだを曲げる（FABRIK）。届かなければ、飴らしく少し伸びる */
function reach(k: Chain, root: V3, foot: V3, base: Q4, R: number): void {
  const tip: V3 = [foot[0], foot[1] + k.rad[KNOTS - 1]! * 0.85, foot[2]], far = dist(root, tip), seg = Math.max(k.seg, (far / (KNOTS - 1)) * 1.001), p = k.now, out = turn(base, unit([k.leg!.home[0], 0.35 * R, k.leg!.home[2] + 0.001])), slack = Math.sqrt(Math.max(0, (seg * (KNOTS - 1)) ** 2 - far * far)) * 0.42;
  for (let i = 0; i < KNOTS; i++) { const s = i / (KNOTS - 1); p[i] = add(mix(root, tip, s), mul(out, slack * Math.sin(Math.PI * s ** 0.85))); }
  for (let n = 0; n < 6; n++) { p[KNOTS - 1] = [...tip]; for (let i = KNOTS - 2; i >= 0; i--) p[i] = add(p[i + 1]!, mul(unit(sub(p[i]!, p[i + 1]!)), seg)); p[0] = [...root]; for (let i = 1; i < KNOTS; i++) { p[i] = add(p[i - 1]!, mul(unit(sub(p[i]!, p[i - 1]!)), seg)); if (p[i]![1] < k.rad[i]! * 0.85) p[i]![1] = k.rad[i]! * 0.85; } }
}
