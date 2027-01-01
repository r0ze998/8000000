/** 十秒の動画。人が遊ぶときと同じ規則で飴を作り、同じ体で歩かせる。始まり方だけを変えた三本 */
import * as THREE from 'three';
import { KNOTS, bodyOf, newCandy, type Candy } from '../core/candy';
import { draw, eyes } from '../core/samples';
import { Walker } from '../core/walk';
import { dice } from '../core/rng';
import { clamp, ease, mix, mul, unit, type V3 } from '../core/vec';
import { Alive, candyMaterial } from './body';
import { HOME, type Cam, type Game } from './game';
import { STREET_Z, TOP } from './props';

/** 一手。t0〜t1 の間に、dir から引いて to（棒の中心から見た所）へ */
interface Pull { k: 'pull'; t0: number; t1: number; dir: V3; to: V3; bend?: V3 }
type Act = Pull | { k: 'pinch' | 'snip'; t0: number; limb: number; at?: number } | { k: 'dye'; t0: number; limb: number; tint: Candy['tint'] } | { k: 'eye'; t0: number; s: number } | { k: 'yaw'; t0: number; t1: number; to: number };
/** 足の生えた金魚。尾・胸びれ・頭のこぶ・長さの違う足 */
const MAKE: Act[] = [
  { k: 'pull', t0: 0.1, t1: 0.95, dir: [0.75, 0.65, -0.25], to: [2.35, 2.05, -0.5], bend: [0.3, 0.5, 0] }, { k: 'pinch', t0: 1.02, limb: 0 }, { k: 'pinch', t0: 1.14, limb: 0 }, { k: 'snip', t0: 1.38, limb: 0, at: 0.9 },
  { k: 'pull', t0: 1.62, t1: 1.98, dir: [0.45, -0.9, 0.2], to: [0.95, -2.35, 0.35] }, { k: 'pull', t0: 2.04, t1: 2.4, dir: [-0.45, -0.9, 0.2], to: [-0.95, -2.75, 0.35] },
  { k: 'pull', t0: 2.48, t1: 2.74, dir: [-0.97, 0.05, 0.25], to: [-1.75, 0.3, 0.35] }, { k: 'pinch', t0: 2.8, limb: 3 }, { k: 'pinch', t0: 2.88, limb: 3 }, { k: 'pull', t0: 2.98, t1: 3.24, dir: [0.97, -0.1, 0.25], to: [1.7, -0.25, 0.4] }, { k: 'pinch', t0: 3.3, limb: 4 }, { k: 'pinch', t0: 3.38, limb: 4 },
  { k: 'dye', t0: 3.5, limb: 0, tint: 'red' }, { k: 'dye', t0: 3.6, limb: 3, tint: 'red' }, { k: 'dye', t0: 3.7, limb: 4, tint: 'red' }, { k: 'dye', t0: 3.8, limb: -1, tint: 'red' },
  { k: 'eye', t0: 4.3, s: 1 }, { k: 'eye', t0: 4.8, s: -1 },
];
/** 切り替え。at は動画の秒、from は上の手順や場面の秒 */
type Cut = { at: number; scene: 'make' | 'street' | 'parade'; from: number };
export const FILMS: Record<'a' | 'b' | 'c', { sec: number; cuts: Cut[] }> = {
  // 引く所から
  a: { sec: 11, cuts: [{ at: 0, scene: 'make', from: 0 }, { at: 7.1, scene: 'street', from: 0 }, { at: 9, scene: 'parade', from: 0 }] },
  // 目を入れる所から。作り方は後で見せる
  b: { sec: 10.5, cuts: [{ at: 0, scene: 'make', from: 4.2 }, { at: 2.9, scene: 'street', from: 0 }, { at: 4.6, scene: 'make', from: 0 }, { at: 8.6, scene: 'parade', from: 0 }] },
  // 変な飴の行列から
  c: { sec: 10.5, cuts: [{ at: 0, scene: 'parade', from: 1 }, { at: 1.8, scene: 'make', from: 0 }, { at: 8.8, scene: 'street', from: 0 }] },
};
const spot = (p: V3): V3 => [p[0], p[1] + HOME, p[2]];
/** 動画の主役。手順どおりに作ったものと同じ形を、通りの場面のために先に作る */
export function star(): Candy {
  const c = newCandy(), put = (d: V3, l: number, tint: Candy['tint'], flat = 0, b: V3 = [0, 0, 0]) => { const k = c.limbs[draw(c, d, l, b)]!; k.tint = tint; k.flat = flat; return k; };
  put([0.75, 0.65, -0.25], 2.1, 'red', 1).slit = 0.55; put([0.45, -0.9, 0.2], 1.5, 'none'); put([-0.45, -0.9, 0.2], 1.9, 'none'); put([-0.97, 0.05, 0.25], 0.85, 'red', 1); put([0.97, -0.1, 0.25], 0.8, 'red', 1); c.tint = 'red'; eyes(c, 0, 0.3, 0.4); return c;
}

export class Film {
  readonly sec: number; private t = 0; private cut = -1; private s = 0; private done = new Set<number>(); private cast: Alive | null = null;
  constructor(readonly g: Game, name: keyof typeof FILMS) { this.sec = FILMS[name].sec; this.plan = FILMS[name].cuts; g.people(40); g.busy = true; this.next(); }
  private plan: Cut[];
  private next() { const c = this.plan[++this.cut]!; this.s = 0; const g = this.g; this.cast?.dispose(); this.cast = null; g.guests = []; if (c.scene === 'make') { if (g.hero) { g.hero.dispose(); g.hero = null; } g.again(); g.busy = true; g.candy.heat = 1; this.done.clear(); while (this.s < c.from) this.make(1 / 60); } else { if (g.hero) g.hero.root.visible = false; if (c.scene === 'street') { const k = star(); this.cast = new Alive(k, new Walker(k, 3, [-9, 0, STREET_Z + 7], Math.PI / 2), candyMaterial(), 0.055); this.cast.walk.go = 1.7; /* 主役の奥にだけ、仲間を並べる */ g.crowd.forEach((a, i) => { const r = dice(i * 29 + 11); a.walk.pos = [-9 + (r() - 0.6) * 52, 0, STREET_Z + 3.2 - r() * 19]; a.walk.heading = i % 4 ? Math.PI / 2 : -Math.PI / 2; a.step(0.3); }); g.scene.add(this.cast.root); } this.s = c.from; } if (c.scene === 'parade') this.herd(); if (this.cast) g.guests = [this.cast]; g.holder.visible = c.scene === 'make' && !g.hero; }
  /** 一こま進める */
  step(dt: number) { this.t += dt; const up = this.plan[this.cut + 1]; if (up && this.t >= up.at) this.next(); const c = this.plan[this.cut]!; if (c.scene === 'make') this.make(dt); else { this.s += dt; this.g.cam = c.scene === 'street' ? this.chase() : this.parade(); this.cast?.step(dt); this.g.step(dt); } }
  private chase(): Cam { const p = this.cast!.walk.pos, s = this.s; return { eye: [p[0] + 9.5 - s * 1.2, 2.5, p[2] + 7.5], at: [p[0] - 0.2, 2.5, p[2]], fov: 34, blur: 1 }; }
  /** 通りいっぱいの飴が、こちらへ走ってくる */
  private herd() { const k = star(); this.cast = new Alive(k, new Walker(k, 3, [7, 0, STREET_Z + 1.5], Math.PI / 2), candyMaterial(), 0.055); this.cast.walk.go = 1.5; this.g.scene.add(this.cast.root); this.g.crowd.forEach((a, i) => { const r = dice(i * 17 + 1), w = a.walk; w.pos = [4 - i * 0.95 - r() * 1.5, 0, STREET_Z + 1 + (r() - 0.5) * 21]; w.heading = Math.PI / 2; w.go = (5.4 + r() * 1.6) / w.trait.speed / (w.trait.manner === 'hop' ? 1.1 : 1); if (Math.abs(w.pos[2] - STREET_Z - 1.5) < 4) w.pos[0] -= 5; a.step(0.3); }); for (const f of this.g.set.folk) f.g.position.z = STREET_Z + (f.t % 2 < 1 ? 15.5 : -17.5); }
  private parade(): Cam { const u = this.s / 2.6; return { eye: [22 + u * 15, 2.5 + 7 * ease(u), STREET_Z + 2.5], at: [6 + u * 14, 2.6 + 0.6 * u, STREET_Z + 1], fov: 42, blur: 0.25 }; }
  private make(dt: number) {
    const g = this.g, s = (this.s += dt); MAKE.forEach((a, i) => {
      if (s < a.t0) return; const first = !this.done.has(i); this.done.add(i); const R = bodyOf(g.candy);
      if (a.k === 'pull') { if (first) { const d = unit(a.dir); g.take(mul(d, R * 1.002), d); } if (s <= a.t1 + 0.03) { const u = ease((s - a.t0) / (a.t1 - a.t0)), from = mul(unit(a.dir), R), b = a.bend ?? [0, 0, 0], k = Math.sin(u * Math.PI) * -0.6; const m = mix(from, a.to, u); g.lead(spot([m[0] + b[0] * k, m[1] + b[1] * k, m[2] + b[2] * k])); } else if (!this.done.has(1000 + i)) { this.done.add(1000 + i); g.up(); } }
      else if (!first) return; else if (a.k === 'pinch') g.press(a.limb); else if (a.k === 'snip') { const l = g.candy.limbs[a.limb]; if (l) { const p = l.pts[Math.round((a.at ?? 0.9) * (KNOTS - 1))]!; g.chop(a.limb, a.at ?? 0.9, new THREE.Vector3(...spot(p))); } } else if (a.k === 'dye') { if (a.limb < 0) g.candy.tint = a.tint; else if (g.candy.limbs[a.limb]) g.candy.limbs[a.limb]!.tint = a.tint; g.redraw(); } else if (a.k === 'eye') { const n = unit([Math.sin(a.s * 0.4), 0.3, Math.cos(a.s * 0.4)]); g.mark(mul(n, R), n); }
    });
    // 目を入れる所で寄り、命が宿ると少し引く
    const near = ease((s - 3.9) / 0.5) * (1 - ease((s - 5.9) / 0.5)), h = g.hero, tall = g.camera.aspect < 1, z = tall ? 1.3 : 1; let eye: V3 = mix([0.5, HOME + 1.4, 13.5 * z], [0.1, HOME + 0.5, 7.2 * z], near), at: V3 = mix([0, HOME - 0.05, 0], [0, HOME + 0.05, 0], near); if (h) { const p = h.walk.pos; const u = clamp((s - 6.1) / 0.7); eye = mix(eye, [1.5, TOP + 6.2, 15 * z], u); at = mix(at, [p[0], h.lift + 1.8, p[2] * 0.9], u); } g.cam = { eye, at, fov: 32, blur: 1 }; g.step(dt);
  }
}
