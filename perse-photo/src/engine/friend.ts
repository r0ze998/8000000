// 友達の役。人の代わりに Command を作るだけで、世界を直に動かさない。
// オンラインにするときは、これを消して、届いた Command を渡せばよい。

import { HANDS, WHO, type Who } from './data';
import { SMALL } from './round';
import { add, clamp, len, mix, sub, vec, type Vec } from './math';
import { next, pick, range } from './rng';
import type { Input } from './types';
import type { World } from './world';

type Plan =
  | { do: 'rest'; left: number }
  | { do: 'go'; to: number; stuck: number; last: Vec }
  | { do: 'pose'; left: number; hop: boolean }
  | { do: 'shoot'; target: Who; left: number; cut: boolean };

const NEAR = 0.6;
/** 友達が自分から撮るまでの間（秒）。はじめの1回だけは長く待ち、先に撮る楽しさを知ってもらう */
const WHIM = { first: 32, low: 20, high: 46 };
/** 撮り合いのとき。どんどん狙う。LAG は相手の動きに気づくまでの遅れ（秒）。走っていれば外せる */
const DUEL = { first: 6, low: 4, high: 9, lag: 0.55 };
/** 手に乗せたものを、どれだけ持っているか（秒） */
const CARRY = 6;

export class Friend {
  private plan: Plan;
  private way = 0;
  private yaw: number;
  private seen = 0;
  private whim: number;
  private carried = 0;
  private mark: Vec | null = null;
  private flee = 0;

  constructor(private readonly id: Who, private readonly world: World) {
    this.yaw = world.place.people[id].yaw;
    this.plan = { do: 'rest', left: 1 + WHO.indexOf(id) * 1.3 };
    this.way = this.nearest();
    this.whim = world.duel ? DUEL.first + WHO.indexOf(id) * 2.5 : WHIM.first + WHO.indexOf(id) * 9;
  }

  private get me() { return this.world.people[this.id]; }

  private nearest() {
    const at = this.me.at;
    return this.world.place.ways.reduce((best, w, i, all) => (len(sub(w.at, at)) < len(sub(all[best]!.at, at)) ? i : best), 0);
  }

  canShoot() { return this.plan.do !== 'shoot' && !this.me.grip && !this.me.limbs; }
  aimAt(target: Who) { this.mark = null; this.plan = { do: 'shoot', target, left: 2.4, cut: false }; }

  think(dt: number) {
    const { me, world } = this, { rng } = world;
    const input: Input = { ...me.input, x: 0, z: 0, yaw: this.yaw, pitch: 0, run: false, jump: false, crouch: false, aim: false, pose: 'none', fov: HANDS.base };
    me.mood = 'calm';
    if (me.grip) {
      // 手の上では、持ち主の顔を見上げてはしゃぐ
      me.mood = 'joy';
      this.way = this.nearest();
      world.apply({ t: 'input', who: this.id, ...input });
      return;
    }
    this.whim -= dt;
    this.carried = world.heldBy(this.id).length ? this.carried + dt : 0;
    if (this.carried > CARRY) { this.carried = 0; world.apply({ t: 'drop', who: this.id, throw: next(rng) < 0.35 }); }
    if (this.whim <= 0 && this.canShoot() && world.place.ways.length) {
      const pace = world.duel ? DUEL : WHIM;
      this.whim = range(rng, pace.low, pace.high);
      const target = this.someone();
      if (target) this.aimAt(target);
    }
    const watcher = this.watcher();
    this.seen = watcher ? this.seen + dt : 0;
    this.flee = Math.max(0, this.flee - dt);
    if (world.duel) {
      // 狙われたと気づいたら、逃げる
      if (watcher && this.seen > 0.5 && this.flee <= 0 && this.plan.do !== 'shoot') { this.flee = range(rng, 1.5, 3); this.leave(); }
    } else if (watcher && this.seen > 0.35 && this.plan.do !== 'pose' && this.plan.do !== 'shoot') this.plan = { do: 'pose', left: range(rng, 2, 4.5), hop: next(rng) < 0.25 };
    const p = this.plan;
    if (p.do === 'rest') {
      p.left -= dt;
      if (p.left <= 0) this.leave();
    } else if (p.do === 'go') {
      const to = sub(world.place.ways[p.to]!.at, me.at), far = Math.hypot(to.x, to.z);
      this.face(Math.atan2(-to.x, -to.z), dt);
      input.z = -1; input.run = me.scale < 0.4 || this.flee > 0;
      p.stuck = len(sub(me.at, p.last)) < 0.25 * dt * Math.max(0.3, me.scale) ? p.stuck + dt : 0;
      p.last = me.at;
      input.jump = p.stuck > 0.3 && p.stuck < 0.35;
      if (far < NEAR * Math.max(0.5, me.scale)) { this.way = p.to; this.plan = next(rng) < 0.45 ? { do: 'rest', left: range(rng, 1, 4) } : this.leave(); } else if (p.stuck > 1.6) { this.way = this.nearest(); this.plan = { do: 'rest', left: range(rng, 0.5, 2) }; }
    } else if (p.do === 'pose') {
      p.left -= dt;
      me.mood = 'pose';
      if (watcher) { const d = sub(watcher, me.at); this.face(Math.atan2(-d.x, -d.z), dt * 2); p.left = Math.max(p.left, 0.4); }
      input.jump = p.hop && me.grounded && next(rng) < 0.02;
      if (p.left <= 0) this.leave();
    } else {
      const t = world.people[p.target], eye = world.eyeOf(me);
      this.mark = world.duel && this.mark ? mix(this.mark, t.at, dt / DUEL.lag) : t.at;
      const spot = this.mark;
      const d = sub(add(spot, vec(0, 0.8 * t.scale, 0)), eye), flat = Math.hypot(d.x, d.z);
      this.face(Math.atan2(-d.x, -d.z), dt * 3);
      input.aim = true;
      input.pose = 'palm';
      // 相手の足もとが、自分の手のひらに乗って見えるように、少し上を向く
      const foot = Math.atan2(spot.y - eye.y, flat);
      input.pitch = clamp(foot + Math.atan2(-HANDS.palm.y - 0.012, -HANDS.palm.z), -1.3, 1.3);
      if (p.left === 2.4) world.say({ t: 'ready', who: this.id, target: p.target });
      p.left -= dt;
      if (p.left < 0.7 && !p.cut) { p.cut = true; input.yaw = this.yaw; world.apply({ t: 'input', who: this.id, ...input }); world.apply({ t: 'shoot', who: this.id, aspect: 16 / 9 }); }
      if (p.left <= 0) this.plan = { do: 'rest', left: 3 };
    }
    input.yaw = this.yaw;
    world.apply({ t: 'input', who: this.id, ...input });
  }

  private leave(): Plan {
    const ways = this.world.place.ways[this.way]!.to;
    return (this.plan = { do: 'go', to: ways.length ? pick(this.world.rng, ways) : this.way, stuck: 0, last: this.me.at });
  }

  private face(yaw: number, dt: number) {
    const d = Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw));
    this.yaw += clamp(d, -5 * dt, 5 * dt);
  }

  /** 撮ってみたくなる相手。ほどよく離れて、見えている人 */
  private someone(): Who | null {
    const eye = this.world.eyeOf(this.me);
    const near = WHO.filter((w) => {
      const o = this.world.people[w], d = len(sub(o.at, this.me.at)), { scale } = this.me;
      return w !== this.id && !(this.world.duel && o.scale < SMALL) && !o.grip && !o.limbs && d > 2.5 * scale && d < 16 * (this.world.duel ? 1 : scale) && // 撮り合いでは、小人のままでも撮り返せる
         this.world.clear(eye, this.world.eyeOf(o));
    });
    if (this.world.duel && near.includes('ki') && next(this.world.rng) < 0.3) return 'ki';
    return near.length ? pick(this.world.rng, near) : null;
  }

  /** カメラをこちらへ向けている人の目の位置 */
  private watcher(): Vec | null {
    for (const w of WHO) {
      const o = this.world.people[w];
      if (w === this.id || !o.input.aim) continue;
      const eye = this.world.eyeOf(o), d = sub(add(this.me.at, vec(0, this.me.scale * 0.9, 0)), eye), far = len(d);
      const yaw = Math.atan2(-d.x, -d.z), off = Math.abs(Math.atan2(Math.sin(yaw - o.input.yaw), Math.cos(yaw - o.input.yaw)));
      if (off < o.input.fov * 0.7 && far < 40 && this.world.clear(eye, add(this.me.at, vec(0, this.me.scale * 1.2, 0)))) return eye;
    }
    return null;
  }
}
