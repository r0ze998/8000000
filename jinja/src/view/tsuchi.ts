/** 芯C「土地を読む」の場面 */
import * as THREE from 'three';
import { N, near } from '../core/land';
import { lack, streams, sun, thrive, tsuchi, water, type Lack, type Plant, type Tsuchi, type Wet } from '../core/tsuchi';
import { Board, PX, spot } from './board';
import { sfx } from './kit/sound';
import type { Stage } from './kit/stage';
import { Play } from './play';
import { plant, rock, tag } from './things';

export const SEASONS = ['春', '梅雨', '夏', '秋'] as const;
export const NAME: Record<Plant, string> = { moss: '苔', maple: '楓', iris: 'あやめ', stone: '石' };
export interface Row { kind: Plant; well: boolean; lack: Lack | null; size: number; ask: boolean }
export class TsuchiPlay extends Play<Plant, Tsuchi> {
  lens: 'none' | 'sun' | 'wet' = 'wet'; /** 調べている升 */ look: number | null = null; rows: Row[] = []; private signs = new THREE.Group(); private wet!: Wet[]; private day!: number[]; private run!: number[][];
  constructor(s: Stage, seed: number) { super(s, seed, tsuchi); for (const [k, a] of this.now.asks.entries()) { const t = tag(`${'一二三'[k]}・${NAME[a.kind]}`, ['#5d7a2e', '#b3502c', '#5b48a0', ''][['moss', 'maple', 'iris'].indexOf(a.kind)]!, '#fff', 1.15); t.position.copy(spot(a.at, 1.4)); this.signs.add(t); } s.scene.add(this.signs); this.survey(); }
  private survey() { this.wet = water(this.dawn); this.day = sun(this.dawn); this.run = streams(this.dawn); this.draw(); }
  model(k: Plant, i: number) { const size = this.now.size[i] ?? 0, well = this.now.round === 0 || i >= this.dawn.puts.length || (this.rows[i]?.well ?? true); return k === 'stone' ? () => rock(i + 1) : () => plant(k, size, well); }
  protected key(p: { kind: Plant; at: number }, i: number) { return `${p.kind}${i}@${p.at}/${this.now.size[i]}${this.rows[i]?.well ?? ''}`; }
  why(at: number) { const g = this.now.land.ground[at]; return g === 'tree' ? 'そこには、もう木が立っています。' : g !== 'grass' ? '土手・石段・坂には置けません。' : this.now.springs.includes(at) ? '湧き水の口は塞げません。' : '祠の前と、三つの口は空けておきます。'; }
  paint() { this.board.redraw((c) => {
    this.now.trod.forEach((v, i) => { if (!v) return; const [x, y] = Board.at(i), g = c.createRadialGradient(x, y, 4, x, y, PX * 0.6); g.addColorStop(0, '#bda97ecc'); g.addColorStop(1, '#bda97e00'); c.fillStyle = g; c.fillRect(x - PX, y - PX, PX * 2, PX * 2); });
    for (let i = 0; i < N; i++) { const [x, y] = Board.at(i), box = (f: string) => { c.fillStyle = f; c.beginPath(); c.roundRect(x - PX / 2 + 3, y - PX / 2 + 3, PX - 6, PX - 6, 12); c.fill(); }; if (this.lens === 'wet' && this.wet[i] === 1) box('rgba(46,92,96,.42)'); if (this.lens === 'sun') box(['rgba(28,30,70,.62)', 'rgba(48,52,96,.46)', 'rgba(90,90,120,.24)', 'rgba(255,214,110,.36)'][this.day[i]!]!); }
    for (const q of this.run) { for (const [w, col] of [[40, '#35606a'], [30, '#5f9fae'], [8, '#cfeaf0']] as const) { c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); q.forEach((i, k) => { const [x, y] = Board.at(i); if (!k) { c.moveTo(x, y); return; } const [px, py] = Board.at(q[k - 1]!); c.quadraticCurveTo(px, py, (x + px) / 2, (y + py) / 2); }); const [ex, ey] = Board.at(q.at(-1)!); c.lineTo(ex, ey + (q.at(-1)! >= N - 9 ? PX / 2 : 0)); c.stroke(); } }
    for (const [k, a] of this.now.asks.entries()) { const [x, y] = Board.at(a.at); c.strokeStyle = ['#d5ec8c', '#ffb27a', '#d2c2ff'][k]!; c.lineWidth = 7; c.setLineDash([18, 14]); c.beginPath(); c.roundRect(x - PX * 1.5 + 6, y - PX * 1.5 + 6, PX * 3 - 12, PX * 3 - 12, 26); c.stroke(); c.setLineDash([]); }
  }, this.phase === 'day'); }
  see(l: 'sun' | 'wet') { this.lens = this.lens === l ? 'none' : l; sfx.tap(); this.paint(); this.changed(); }
  info(i: number) { return { sun: this.day[i]!, wet: this.wet[i]!, trod: this.now.trod[i]! }; }
  tap(i: number) { if (this.phase !== 'day') return; if (!this.hold && !this.now.puts.some((p, k) => p.at === i && k >= this.dawn.puts.length)) { this.look = this.look === i ? null : i; this.note = ''; this.board.mark(this.look); this.changed(); return; } this.look = null; super.tap(i); }
  protected get pinned() { return this.look; }
  light() { if (this.phase !== 'day') return; this.phase = 'show'; this.hold = null; this.look = null; this.board.mark(null); const ok = thrive(this.now); this.rows = this.now.puts.map((p, i) => ({ kind: p.kind, well: ok[i]!, lack: lack(this.now, i), size: this.now.size[i]!, ask: this.now.asks.some((a) => a.kind === p.kind && near(a.at, p.at)) })); this.wet = water(this.now); this.day = sun(this.now); this.run = streams(this.now); this.paint(); sfx.water(); this.changed(); this.tw.add(1.3, (u) => this.board.dusk(Math.sin(u * Math.PI) * 0.8), () => { const n = tsuchi.pass(this.now); this.rows = this.rows.map((r, i) => ({ ...r, size: n.size[i]! })); this.dawn = this.now = n; this.phase = 'result'; this.log.push(tsuchi.score(n) - this.log.reduce((a, b) => a + b, 0)); this.survey(); sfx.reveal(); this.changed(); }); }
  /** 頼みごとの、いちばん育った段 */
  get asks() { return this.now.asks.map((a) => ({ ...a, size: Math.max(0, ...this.now.puts.map((p, i) => (p.kind === a.kind && near(p.at, a.at) ? this.now.size[i]! : 0))) })); }
  next() { if (this.phase !== 'result') return; if (this.dawn.round >= tsuchi.rounds) { this.phase = 'end'; sfx.win(); } else this.phase = 'day'; this.note = ''; this.survey(); }
  screen(i: number) { return this.stage.screen(spot(i)); }
}
