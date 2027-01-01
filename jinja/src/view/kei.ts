/** 芯B「景を組む」の場面。三人の目の高さで歩く */
import * as THREE from 'three';
import { kei, likes, stroll, type Kei, type Prop, type Sight, type Wish } from '../core/kei';
import { gap, xOf } from '../core/land';
import { clamp } from '../core/vec';
import { Board, OVER, PX, spot, trail } from './board';
import { INK } from './ashi';
import { person, type Person } from './kit/people';
import { sfx } from './kit/sound';
import type { Stage } from './kit/stage';
import { Play } from './play';
import { gate, hedge, sapling, toro } from './things';

export class KeiPlay extends Play<Prop, Kei> {
  views!: Sight[][]; /** 歩いている人。null なら見下ろし */ who: number | null = null; u = 0; private real = false; private queue: number[] = []; only: number | null = null; readonly last: boolean[][][] = []; seen: boolean[][] = []; private eye = new THREE.Vector3(); private look = new THREE.Vector3(); private folk: Person[];
  constructor(s: Stage, seed: number) { super(s, seed, kei, (k) => ({ under: true, hill: k.hill })); this.folk = [0, 1, 2].map((k) => { const p = person({ seed: 40 + k, wear: k === 1 ? 'work' : 'yukata', base: INK[k]!, ink: '#f4ead6', belt: '#3a3030', hair: (['bun', 'short', 'grey'] as const)[k]!, tall: 2.7 }); s.scene.add(p.root); return p; }); this.open(); }
  model(k: Prop) { return { sapling, hedge, gate, lamp: toro }[k]; }
  protected face(p: { kind: Prop; at: number }) { if (p.kind !== 'gate') return 0; for (const d of this.now.land.doors) { const v = stroll(this.now, d), i = v.findIndex((q) => q.at === p.at); if (i >= 0) return -v[i]!.face; } return -Math.atan2(xOf(this.now.land.front) - xOf(p.at), 4); }
  why(at: number) { const g = this.now.land.ground[at]; return g === 'tree' ? 'そこには、もう木が立っています。' : g !== 'grass' ? '土手・石段・坂には置けません。' : at === this.now.land.front || at === this.now.land.shrine || this.now.land.doors.includes(at) ? '祠の前と、三つの口は空けておきます。' : 'そこを塞ぐと、祠へ行けへん人が出ます。'; }
  private open() { this.views = this.now.folk.map((f) => stroll(this.dawn, f.come)); this.seen = this.now.folk.map((f, k) => f.wishes.map((w) => likes(this.views[k]!, w, this.now.land.shrine))); this.who = null; this.stand(); this.draw(); }
  private stand() { this.folk.forEach((p, k) => { const d = this.now.land.doors[k]!; p.root.visible = true; p.root.position.copy(spot(d)); p.root.rotation.y = k === 0 ? Math.PI : k === 1 ? Math.PI / 2 : -Math.PI / 2; p.walk(0, 0); }); }
  paint() { const edit = this.phase === 'day' && this.who === null; this.board.redraw((c) => { if (this.who !== null) return; this.views.forEach((v, k) => { if (this.only !== null && this.only !== k) return; const sh = (k - 1) * 12, path = v.map((q) => q.at); trail(c, path, '#fffbe8', 10, sh); trail(c, path, INK[k]!, 6, sh, edit ? [13, 15] : []); for (const q of v) { const [x, y] = Board.at(q.at); c.fillStyle = q.shrine ? INK[k]! : '#fffbe8'; c.strokeStyle = q.shrine ? '#fffbe8' : INK[k]!; c.lineWidth = 5; c.beginPath(); c.arc(x + sh, y + sh, PX * 0.13, 0, 7); c.fill(); c.stroke(); } }); }, edit); }
  show(k: number | null) { this.only = this.only === k ? null : k; this.paint(); this.changed(); }
  /** 朝の姿のまま、その人の目で歩く */
  preview(k: number) { if (this.phase !== 'day') return; this.real = false; this.queue = []; this.start(k); }
  private start(k: number) { this.who = k; this.u = 0; this.hold = null; this.board.mark(null); this.folk.forEach((p) => (p.root.visible = false)); this.aim(0, true); this.stage.pad = { left: 0, bottom: this.stage.tall ? 0.1 : 0, top: 0 }; this.paint(); this.stage.cut({ eye: this.eye.toArray(), at: this.look.toArray(), fov: 62 }); sfx.tap(); this.changed(); }
  private aim(u: number, jump = false) { const v = this.views[this.who!]!, n = v.length - 1, pos = (t: number) => { const a = clamp(t, 0, n), i = Math.floor(a); return spot(v[i]!.at).lerp(spot(v[Math.min(n, i + 1)]!.at), a - i); }, p = pos(u - 0.4).add(pos(u)).add(pos(u + 0.4)).multiplyScalar(1 / 3).add(new THREE.Vector3(0, 2.3, 0)), now = v[Math.min(n, Math.floor(u))]!, to = pos(u + 1.7).add(new THREE.Vector3(0, 2.3, 0)); if (u > n - 1.2) to.copy(spot(this.now.land.shrine, 2.1)); else if (now.shrine) to.lerp(spot(this.now.land.shrine, 2.4).sub(p).normalize().multiplyScalar(4).add(p), 0.55); const d = to.sub(p).normalize().multiplyScalar(6).add(p); this.eye.copy(p); if (jump) this.look.copy(d); else this.look.lerp(d, 0.06); }
  light() { if (this.phase !== 'day') return; this.phase = 'show'; this.hold = null; this.real = true; this.views = this.now.folk.map((f) => stroll(this.now, f.come)); this.queue = [1, 2]; sfx.lamp(); this.tw.add(1.4, (u) => this.board.dusk(u * 0.45), () => this.start(0)); this.changed(); }
  get sight(): Sight | null { return this.who === null ? null : this.views[this.who]![Math.min(this.views[this.who]!.length - 1, Math.floor(this.u))]!; }
  /** 歩きを終える、または飛ばす */
  leave() { const k = this.queue.shift(); if (this.real && k !== undefined) { this.start(k); return; } this.who = null; this.stage.pad = this.stage.home; this.stage.cut(OVER); if (this.real) { this.phase = 'result'; this.seen = this.now.folk.map((f, i) => f.wishes.map((w) => likes(this.views[i]!, w, this.now.land.shrine))); this.last.push(this.seen); this.log.push(this.seen.flat().filter(Boolean).length); sfx.win(); } this.stand(); this.paint(); this.changed(); }
  next() { if (this.phase !== 'result') return; this.real = false; this.morning(); if (this.dawn.round < kei.rounds) this.open(); }
  down(x: number, y: number) { if (this.who === null) super.down(x, y); } move(x: number, y: number) { if (this.who === null) super.move(x, y); }
  step(dt: number) { super.step(dt); if (this.who === null) return; const was = Math.floor(this.u), n = this.views[this.who]!.length - 1; this.u += dt * 1.7; this.aim(Math.min(n, this.u)); this.stage.cut({ eye: this.eye.toArray(), at: this.look.toArray(), fov: 62 }); if (Math.floor(this.u) !== was) { const v = this.views[this.who]!, a = v[was], b = v[Math.floor(this.u)]; if (b?.shrine && !a?.shrine) sfx.suzu(); this.changed(); } if (this.u > n + 1.3) this.leave(); }
  /** その人の頼みの、いまのわけ */
  because(k: number, w: Wish): string { const v = this.views[k]!, sh = this.now.land.shrine, first = v.find((q) => q.shrine), seen = v.filter((q) => q.shrine).length; switch (w) { case 'hush': return likes(v, w, sh) ? '角を曲がって、ふっと現れた。' : first ? `${Math.round(gap(first.at, sh))}間も手前から見えていた。` : ''; case 'clear': return likes(v, w, sh) ? `${seen}足のあいだ、社が見えていた。` : `見えていたのは${seen}足だけ。`; case 'gate': return likes(v, w, sh) ? '鳥居の中に、社がおさまった。' : '鳥居と社が、重ならなかった。'; case 'hill': return likes(v, w, sh) ? '社のうしろに、山が重なった。' : '山と社が、同じ向きに来なかった。'; case 'turn': { const t = v.slice(1).filter((q, i) => Math.abs(Math.atan2(Math.sin(q.face - v[i]!.face), Math.cos(q.face - v[i]!.face))) > 0.7).length; return `折れたのは${t}度。`; } case 'lamps': { const d = v.slice(0, -2).filter((q) => !q.lamp).length; return d ? `灯りの見えない所が${d}足。` : 'いつも、次の灯りが見えた。'; } } }
  screen(i: number) { return this.stage.screen(spot(i)); } protected reach(k: Prop) { return k === 'lamp' ? { r: 4.2 } : undefined; }
}
