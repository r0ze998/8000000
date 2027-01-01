/** 芯A「人の足を読む」の場面 */
import * as THREE from 'three';
import { APART, SEE, ashi, bonds, evening, guessed, lit, LAMP, type Ashi, type Bond, type Meeting, type Night, type Thing, type Trace, type Who } from '../core/ashi';
import { xOf } from '../core/land';
import { clamp } from '../core/vec';
import { Board, OVER, PX, spot, trail } from './board';
import { person, type Look, type Person } from './kit/people';
import { sfx } from './kit/sound';
import type { Stage } from './kit/stage';
import { Play } from './play';
import { basin, bench, sapling, tag, toro } from './things';

export const INK = ['#d9482f', '#2f67c9', '#d99a1c', '#3d8f58'] as const;
const LOOKS: Record<Who, Look> = { haru: { seed: 30, wear: 'yukata', base: '#f3dfe3', ink: '#d5486a', belt: '#d84a3a', hair: 'bob', tall: 2.1 }, gen: { seed: 31, wear: 'yukata', base: '#39455c', ink: '#cfd6e0', belt: '#8a6a3a', hair: 'grey', tall: 2.75 }, mio: { seed: 32, wear: 'work', base: '#c98a4a', ink: '#fff', belt: '#333', hair: 'bob', tall: 2.75 }, tatsu: { seed: 33, wear: 'work', base: '#f0ece2', ink: '#fff', belt: '#333', hair: 'short', tall: 2.9, cap: ['#f3efe4', '豆'] }, shizu: { seed: 34, wear: 'work', base: '#8fb7c4', ink: '#fff', belt: '#333', hair: 'bun', tall: 2.75 }, shu: { seed: 35, wear: 'work', base: '#4a5a86', ink: '#fff', belt: '#333', hair: 'short', tall: 2.95 } };
export const INITIAL: Record<Who, string> = { haru: 'は', gen: '源', mio: '美', tatsu: '辰', shizu: '静', shu: '修' };
export const clock = (t: number) => `${18 + Math.floor(t / 60)}:${String(Math.floor(t) % 60).padStart(2, '0')}`;
export interface Outcome { night: Night; bond: Bond[]; meets: Meeting[]; traces: Trace[]; hits: number; marks: (number | null)[] }
interface Walker { p: Person; tag: THREE.Sprite; ring: THREE.Mesh }
export class AshiPlay extends Play<Thing, Ashi> {
  /** いまの絵の元。昼は「何も足さなければ」、夕は本番 */ view!: { traces: Trace[]; meets: Meeting[] }; clock = 0; playing = false; fast = false; only: number | null = null; /** 会う所の見立て。二組ぶん */ marks: (number | null)[] = [null, null]; hits = 0; done: Outcome | null = null; readonly past: Outcome[] = []; private folk: Walker[] = []; private flags = new THREE.Group(); private bubble = tag('話す', '#b8402c', '#fff', 1.5); private bow = tag('会釈', '#6b5a48', '#fff', 1.3); private said = -1; /** 昼の足どりを見せるか */ hint = true;
  constructor(s: Stage, seed: number) { super(s, seed, ashi); s.scene.add(this.flags, this.bubble, this.bow); this.open(); }
  get night() { return this.now.nights[Math.min(2, this.dawn.round)]!; } get last() { return Math.max(...this.view.traces.map((t) => t.spots.length)) - 1; } get first() { return Math.min(...this.night.guests.map((g) => g.at)); }
  model(k: Thing) { return { lamp: toro, bench, basin, sapling }[k]; } protected face(p: { kind: Thing; at: number }) { return p.kind === 'bench' ? (xOf(p.at) < 4 ? 0.5 : xOf(p.at) > 4 ? -0.5 : 0) : 0; }
  why(at: number) { const g = this.now.land.ground[at]; return g === 'tree' ? 'そこには、もう木が立っています。' : g !== 'grass' ? '土手・石段・坂には置けません。' : at === this.now.land.front || at === this.now.land.shrine || this.now.land.doors.includes(at) ? '祠の前と、三つの口は空けておきます。' : 'そこを塞ぐと、祠へ行けへん人が出ます。'; }
  /** 朝。今夜の四人を呼び、何も足さない時の足どりを用意する */
  private open() {
    for (const w of this.folk) this.stage.scene.remove(w.p.root, w.tag, w.ring); this.folk = this.night.guests.map((g, k) => { const p = person(LOOKS[g.who]), t = tag(INITIAL[g.who], INK[k]!, '#fff', 1), ring = new THREE.Mesh(new THREE.CircleGeometry(0.62, 28), new THREE.MeshBasicMaterial({ color: INK[k]!, transparent: true, opacity: 0.55, depthWrite: false })); ring.rotation.x = -Math.PI / 2; this.stage.scene.add(p.root, t, ring); return { p, tag: t, ring }; });
    this.view = evening(this.dawn); this.marks = [null, null]; this.done = null; this.playing = false; this.only = null; this.clock = this.first; this.flag(); this.draw(); this.place();
  }
  paint() {
    const s = this.now, day = this.phase !== 'show' && this.phase !== 'result', light = lit(s.land, s.puts); this.board.redraw((c) => {
      this.dawn.worn.forEach((v, i) => { if (!v) return; const [x, y] = Board.at(i), g = c.createRadialGradient(x, y, 4, x, y, PX * 0.66); const a = Math.min(0.9, 0.32 + v * 0.22); g.addColorStop(0, `rgba(190,168,122,${a})`); g.addColorStop(0.55, `rgba(178,156,110,${a * 0.8})`); g.addColorStop(1, 'rgba(178,156,110,0)'); c.fillStyle = g; c.fillRect(x - PX, y - PX, PX * 2, PX * 2); });
      light.forEach((on, i) => { const [x, y] = Board.at(i); if (on && (!day || this.hold === 'lamp')) { c.fillStyle = day ? 'rgba(255,214,130,.24)' : 'rgba(255,190,96,.5)'; c.beginPath(); c.roundRect(x - PX / 2 + 3, y - PX / 2 + 3, PX - 6, PX - 6, 14); c.fill(); } });
      if (day && !this.hint) return; this.view.traces.forEach((t, k) => { if (this.only !== null && this.only !== k) return; const sh = (k - 1.5) * 9; trail(c, t.path, '#fffbe8', day ? 11 : 15, sh); trail(c, t.path, INK[k]!, day ? 7 : 11, sh, day ? [13, 15] : []); for (const q of t.stops) if (q.kind !== 'pray') { const [x, y] = Board.at(q.at); c.strokeStyle = INK[k]!; c.lineWidth = 7; c.beginPath(); c.arc(x, y, PX * 0.46 + k * 3, 0, 7); c.stroke(); } });
    }, this.phase === 'day' || this.phase === 'guess');
  }
  private flag() { this.flags.clear(); this.marks.forEach((m, k) => { if (m === null) return; const f = tag(k ? '二' : '一', '#f6e7c1', '#7a2a1a', 1.35); f.position.copy(spot(m, 1.1)); this.flags.add(f); }); }
  /* ---- 昼から夕へ ---- */
  show(k: number | null) { this.only = this.only === k ? null : k; this.paint(); this.changed(); }
  peek() { this.hint = !this.hint; this.paint(); this.changed(); }
  /** 刻を動かす。昼は「何も足さなければ」、夕のあとは起きたことを見返す */
  seek(t: number) { this.playing = false; this.clock = clamp(t, this.first, this.last); this.place(); this.changed(); }
  roll() { if (!this.playing && this.clock >= this.last) this.clock = this.first; this.playing = !this.playing; this.changed(); }
  aim() { if (this.phase !== 'day') return; this.phase = 'guess'; this.hold = null; this.note = ''; this.playing = false; sfx.tap(); this.paint(); this.changed(); }
  back() { if (this.phase !== 'guess') return; this.phase = 'day'; this.marks = [null, null]; this.flag(); this.paint(); this.changed(); }
  get aiming() { return this.marks.findIndex((m) => m === null); }
  tap(i: number) { if (this.phase !== 'guess') { super.tap(i); return; } const was = this.marks.indexOf(i); if (was >= 0) this.marks[was] = null; else { const k = this.aiming; if (k < 0) return; this.marks[k] = i; } sfx.tap(); this.flag(); this.changed(); }
  light() {
    if (this.phase !== 'guess' && this.phase !== 'day') return; this.phase = 'show'; this.only = null; this.view = evening(this.now); this.clock = this.first - 6; this.playing = false; this.said = -1; this.stage.shot = { ...OVER, eye: [0, 25.5, 26.5], at: [0, 0.5, -0.2] }; this.stage.pad = this.stage.tall ? { left: 0, bottom: 0.14, top: 0.06 } : { left: 0, bottom: 0.1, top: 0 }; this.changed(); this.paint(); this.tw.add(2.6, (u) => this.board.dusk(u), () => { this.playing = true; this.changed(); }); this.tw.add(0.1, () => {}, () => sfx.lamp(), 1.3); this.tw.add(0.1, () => {}, () => sfx.suzu(), 2.2);
  }
  private finish() { this.stage.pad = this.stage.home; const n = this.night, hits = this.marks.filter((m, k) => m !== null && guessed(this.view.meets, k, m)).length; this.hits += hits; this.done = { night: n, bond: bonds(n, this.view.meets), meets: this.view.meets, traces: this.view.traces, hits, marks: [...this.marks] }; this.past.push(this.done); this.log.push(this.done.bond.reduce<number>((a, b) => a + b, 0)); this.phase = 'result'; this.playing = false; const m = this.view.meets.find((q) => q.pair !== APART && q.bond === 2); this.clock = m ? Math.min(m.to - 1, m.from + 3) : this.last; if (this.done.bond.some((b, i) => b === 2 && i !== APART)) sfx.win(); this.place(); this.paint(); this.changed(); }
  skip() { if (this.phase === 'show' && !this.tw.busy) this.finish(); }
  next() { if (this.phase !== 'result') return; this.morning(); if (this.dawn.round < ashi.rounds) this.open(); else { this.folk.forEach((w) => (w.p.root.visible = w.tag.visible = w.ring.visible = false)); this.bubble.visible = this.bow.visible = false; this.flags.clear(); this.view = { traces: [], meets: [] }; this.paint(); } }
  /* ---- 人を動かす ---- */
  private where(k: number, t: number): THREE.Vector3 | null { const s = this.view.traces[k]!.spots, v = new THREE.Vector3(); if (t < this.night.guests[k]!.at || t >= s.length || (s[Math.floor(t)] ?? -1) < 0) return null; let n = 0; for (let q = -1; q <= 1; q += 0.5) { const a = clamp(t + q, this.night.guests[k]!.at, s.length - 1), i = s[Math.floor(a)]!, j = s[Math.min(s.length - 1, Math.floor(a) + 1)]!; v.add(spot(i).lerp(spot(j), a % 1)); n++; } v.multiplyScalar(1 / n); v.x += (k - 1.5) * 0.42; v.z += ((k % 2) - 0.5) * 0.4; return v; }
  private place() {
    const t = this.clock, day = this.phase === 'day' || this.phase === 'guess', hide = day && !this.hint; this.folk.forEach((w, k) => { const p = hide ? null : this.where(k, t); w.p.root.visible = w.tag.visible = w.ring.visible = !!p; if (!p) return; const q = this.where(k, t + 0.6) ?? p, sit = this.view.traces[k]!.stops.find((s) => t >= s.from && t < s.to), go = q.distanceTo(p) > 0.06; w.p.root.position.copy(p); if (go) w.p.root.rotation.y = Math.atan2(q.x - p.x, q.z - p.z); else if (sit) { const a = spot(sit.at); w.p.root.rotation.y = sit.kind === 'bench' ? Math.atan2(p.x - a.x, p.z - a.z) * 0.5 : Math.atan2(a.x - p.x, a.z - p.z); } w.p.walk(t * 0.55, go ? 1 : 0); w.tag.position.copy(p).add(new THREE.Vector3(0, 3.6, 0)); w.ring.position.copy(p).add(new THREE.Vector3(0, 0.1, 0)); w.p.root.traverse((o) => { if (o instanceof THREE.Mesh) o.castShadow = !day; }); });
    const m = hide ? undefined : this.view.meets.find((q) => t >= q.from && t < q.to); this.bubble.visible = this.bow.visible = false; if (m) { const [a, b] = this.night.pairs[m.pair]!, A = this.where(a, t), B = this.where(b, t); if (A && B) { const s = m.bond === 2 && t - m.from >= 1 ? this.bubble : this.bow; if (m.pair !== APART) { s.visible = true; s.position.copy(A).lerp(B, 0.5).add(new THREE.Vector3(0, 5.1, 0)); } if (this.phase === 'show' && this.said !== m.pair * 1000 + m.from) { this.said = m.pair * 1000 + m.from; if (m.pair !== APART) { sfx.lamp(); for (const k of [a, b]) this.folk[k]!.p.mood('glad'); } else { sfx.drop(); for (const k of [a, b]) this.folk[k]!.p.mood('sad'); } } } }
  }
  step(dt: number) { super.step(dt); if (!this.playing) return; this.clock += dt * (this.phase === 'show' ? (this.fast ? 20 : 7) : 14); if (this.clock >= this.last) { this.clock = this.last; this.playing = false; if (this.phase === 'show') { this.finish(); return; } } this.place(); this.changed(); }
  /** 確かめに使う：升の画面の位置 */
  screen(i: number) { return this.stage.screen(spot(i)); } protected reach(k: Thing) { return k === 'lamp' ? { r: LAMP } : k === 'sapling' ? undefined : { r: SEE, square: true }; }
}
