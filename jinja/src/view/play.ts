/** 三つの芯に共通の進み方。昼に手を置き、夕を見て、わけを読む */
import { left, type Hand, type Put, type Trial } from '../core/land';
import { Board, OVER, type Reach } from './board';
import { sfx } from './kit/sound';
import { Tween, type Act, type Stage } from './kit/stage';
import type { THREE } from './three';

export type Phase = 'day' | 'guess' | 'show' | 'result' | 'end';
export abstract class Play<K extends string, S extends { land: Board['land']; puts: readonly Put<K>[]; round: number }> implements Act {
  changed = () => {}; phase: Phase = 'day'; readonly board: Board; readonly tw = new Tween(); /** 朝の姿。昼の見通しは、いつもここから出す */ dawn: S; now: S; hold: K | null = null; /** いま選んでいる升 */ over: number | null = null; note = ''; protected t = 0; readonly log: number[] = [];
  constructor(readonly stage: Stage, readonly seed: number, readonly rule: Trial<S, K>, opts: (s: S) => ConstructorParameters<typeof Board>[2] = () => ({})) { this.dawn = this.now = rule.begin(seed); this.board = new Board(stage, this.dawn.land, opts(this.dawn)); }
  get laid() { return this.now.puts.length - this.dawn.puts.length; } get spare() { return this.rule.hands - this.laid; } rest(k: K) { return left(this.rule, this.now.puts, k); }
  abstract model(k: K, i: number): () => THREE.Group; abstract paint(): void; abstract why(at: number): string;
  protected key(p: Put<K>, i: number) { return `${p.kind}${i}@${p.at}`; } protected face(_p: Put<K>): number { return 0; }
  draw() { this.board.show(this.now.puts.map((p, i) => ({ key: this.key(p, i), at: p.at, make: this.model(p.kind, i), face: this.face(p) }))); this.paint(); this.changed(); }
  take(k: K) { if (this.phase !== 'day') return; this.hold = this.hold === k ? null : k; this.note = ''; sfx.tap(); this.paint(); this.changed(); }
  /** 手を一つ。置けない所なら、わけを言う */
  lay(at: number) {
    const mine = this.now.puts.findIndex((p, i) => p.at === at && i >= this.dawn.puts.length); if (mine >= 0) { this.undo(mine); return; } if (this.now.puts.some((p) => p.at === at)) { this.note = '前の日に据えた物は、もう動かせへん。'; sfx.drop(); this.changed(); return; }
    if (!this.hold) { this.note = '先に、下から置く物を選んでください。'; this.changed(); return; } if (this.spare < 1) { this.note = '今日の手は使い切りました。置き直すなら、今日置いた物に触れてください。'; sfx.drop(); this.changed(); return; } const h: Hand<K> = { kind: this.hold, at }; if (this.rest(h.kind) < 1) { this.note = 'それは、もう残っていません。'; this.changed(); return; } if (!this.rule.can(this.now, h)) { this.note = this.why(at); sfx.drop(); this.changed(); return; }
    this.now = this.rule.put(this.now, h); this.note = ''; if (this.spare < 1 || this.rest(h.kind) < 1) this.hold = null; sfx.hit(); this.stage.bump(0.16); this.draw();
  }
  undo(i = this.now.puts.length - 1) { if (this.phase !== 'day' || i < this.dawn.puts.length) return; const keep = this.now.puts.slice(this.dawn.puts.length).filter((_, k) => k + this.dawn.puts.length !== i); this.now = keep.reduce((s, p) => this.rule.put(s, p), this.dawn); this.note = '取り上げました。'; sfx.tap(); this.draw(); }
  /* 指では升が小さいので、触れたまま滑らせて選び、離した所に決める。輪がその升を示す */
  private held = false; down(x: number, y: number) { this.held = true; this.trace(x, y); } move(x: number, y: number) { if (this.held || this.hold) this.trace(x, y); else if (this.phase === 'day' && this.over !== null) { this.over = null; this.board.mark(this.pinned); } } up() { const i = this.over; if (!this.held) return; this.held = false; this.over = null; if (i !== null && (this.phase === 'day' || this.phase === 'guess')) { this.board.mark(null); this.tap(i); } }
  /** 何もしていない時も残す輪 */ protected get pinned(): number | null { return null; }
  private trace(x: number, y: number) { if (this.phase !== 'day' && this.phase !== 'guess') return; this.over = this.board.pick(x, y); this.board.mark(this.over, this.over === null || !this.hold || this.rule.can(this.now, { kind: this.hold, at: this.over }) ? '#ffe2a0' : '#e0604a', this.hold ? this.reach(this.hold) : undefined); } /** 持っている物の効く広さ */ protected reach(_k: K): Reach | undefined { return undefined; }
  tap(i: number) { if (this.phase === 'day') this.lay(i); }
  /** 夕の結果を受け取り、次の朝へ */
  morning() { this.dawn = this.now = this.rule.pass(this.now); this.hold = null; this.note = ''; if (this.dawn.round >= this.rule.rounds) { this.phase = 'end'; sfx.win(); } else this.phase = 'day'; this.stage.shot = OVER; this.tw.add(1.2, (u) => this.board.dusk(1 - u)); this.draw(); }
  get score() { return this.rule.score(this.dawn); }
  step(dt: number) { this.t += dt; this.tw.step(dt); }
}
