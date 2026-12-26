/**
 * 作業台の上の1品。道具の一筆ごとに表面の状態を書き換え、工程の進みと出来を測る。
 * mask の4つの色は、R=汚れ・錆・傷 / G=線（錆漆・漆・裏打ち・蒔絵） / B=面の仕上がり（研ぎ・粉・艶・皺伸ばし） / A=削りすぎ。
 * 陶磁の漆の線では、G が厚みも表す。90 で線になり、SUNK を越えると厚すぎて、粉が沈む。磨きの間の B は、半分までが粉、その先が光。
 */
import type { Craft, FormId, Kind, StepId, ToolId } from '../engine';
import { STEPS, kindOf } from '../engine/data';
import { EXTRAS, lacks, nowIn, vain, type Trace } from '../engine/route';
import { N, atlasOf, stamp, texelAt, type Atlas } from './atlas';
import { isOld, pack, unpack } from './codec';
import { breakUp, cluesOf, type Broken, type Line } from './fracture';
import { clamp01, fbm, noise, smooth } from './noise';
import { locate, shapeOf, type V3 } from './surface';

/** 割れ線からの距離を記録する幅（10cm 単位） */
export const REACH = 0.12;
/** 線の工程ごとに、はみ出しとみなさない幅 */
const TOL: Partial<Record<StepId, number>> = { sabi: 0.045, togi: 0.045, urushi: 0.03, lining: 0.1, makie: 0.028, tome: 0.034 };
/** 陶磁の漆の線。一度なでた厚み、これを越えると粉の沈む厚み、名人の厚み */
const THIN = 128, SUNK = 188, IDEAL = 158;
/** 粉が載っただけで、まだ光らない値 */
export const DULL = 128;
/** 麦漆の箆が届く幅と、塗れたとみなす割合 */
export const PASTE = 0.17;
const PASTED = 0.86;
export const TOOLS: Record<StepId, readonly ToolId[]> = {
  dust: ['brush', 'cloth'], fit: ['hera'], sabi: ['hera'], togi: ['stone'], urushi: ['fude', 'cloth'], maki: ['powder'], migaki: ['stone'],
  stain: ['cloth', 'brush'], lining: ['fude'], press: ['brush'], jiku: [],
  polish: ['stone', 'cloth'], coat: ['fude'], makie: ['fude'], rust: ['brush', 'stone'], tea: ['cloth'], haku: ['fude', 'powder'],
  toku: ['cloth', 'blade'], hagi: ['blade'], katame: ['fude'], tome: ['fude'], koku: ['hera'], care: ['fude'],
};
/** 手入れの道具は、使われて変わった所で違う */
export const toolsOf = (step: StepId, kind: Kind, t: Trace | null): readonly ToolId[] => (step === 'care' ? (t?.worn === 'open' ? (kind === 'metal' ? ['brush'] : ['fude']) : ['cloth']) : step === 'toku' && kind === 'lacquer' ? ['cloth'] : TOOLS[step]);
export interface Gear { brush: boolean; fude: boolean }
/** 道具が触れる半径 */
export function radiusOf(step: StepId, tool: ToolId, g: Gear): number {
  const wide = g.brush ? 1.35 : 1;
  if (step === 'urushi' && tool === 'cloth') return 0.055;
  if (step === 'fit') return 0.09;
  if (step === 'sabi') return 0.05;
  if (step === 'migaki') return 0.11;
  if (step === 'urushi' || step === 'makie') return g.fude ? 0.024 : 0.032;
  if (step === 'lining') return 0.085;
  if (step === 'tome') return g.fude ? 0.026 : 0.034;
  if (step === 'katame') return 0.075;
  if (step === 'koku') return 0.045;
  if (step === 'care') return tool === 'fude' ? 0.034 : 0.13;
  if (tool === 'blade') return step === 'hagi' ? 0.034 : 0.06;
  if (step === 'press') return 0.36;
  if (step === 'coat') return 0.17;
  if (step === 'togi') return 0.085;
  if (step === 'maki') return 0.14;
  if (step === 'stain') return tool === 'brush' ? 0.24 * wide : 0.21;
  if (step === 'tea') return 0.22;
  if (step === 'haku') return tool === 'powder' ? 0.15 : 0.075;
  return tool === 'brush' ? 0.18 * wide : tool === 'cloth' ? 0.16 : 0.12;
}
/** 焦げの散り方（0〜1）。右上から火の粉が降った。百年前の晩の跡なので、種によらない */
const SPARKS: readonly (readonly [number, number, number])[] = [[2.28, 1.98, 0.27], [2.03, 2.2, 0.15], [1.8, 1.83, 0.19], [2.42, 1.5, 0.17], [1.5, 2.12, 0.12], [2.1, 1.4, 0.12], [1.32, 1.72, 0.09], [1.74, 1.42, 0.08], [2.5, 2.3, 0.14], [1.1, 2.2, 0.07]];
export function scorch(x: number, y: number): number { let v = 0; for (const [cx, cy, r] of SPARKS) { const d = Math.hypot(x - cx, y - cy) / (r * (1 + 0.4 * fbm(x * 7, y * 7, cx, 3))); v = Math.max(v, smooth(1.12, 0.72, d)); } return v; }
/** 初めから平らな度合い（0〜1）。皺の地図の値から */
const flatAt = (v: number) => smooth(0.2, 0.07, Math.abs(v / 255 - 0.5));
export interface Raw { broken: Omit<Broken, 'shape'>; atlas: Atlas; mask: Uint8Array; map: Uint8Array; near: Float32Array; samples: number[]; r0: number; hairAt: number; zone: Uint8Array | null; chip: number[]; r1: number }
export interface Shard { home: V3; placed: boolean; /** 割れ口に麦漆を塗れた割合（0〜1）。陶磁だけ */ glue: number; /** はめたときのずれ（0〜1） */ off: number; /** ずれた向き */ lean: V3 }
export interface Touch { removed: number; laid: number; worn: number; /** 道具の下にある汚れの濃さ（0〜1）。0 なら、きれいな所をこすっている */ soil: number; /** その汚れのうち、この道具では落ちない割合。前の手を解く間は、まだ冷たい割合 */ stuck: number; /** 汚れの色。0=土埃、1=煤。前の手を解く間は、道具の下に残っている割合 */ tone: number; /** 道具の下のうち、触れるべき所から外れている割合 */ off: number; /** 筆や布の含み（1〜0） */ ink: number; /** 運びの速さ */ speed: number }
/** 一度含ませて引ける長さ。持ち上げると含み直す。無い工程の道具は減らない */
export const CARRY: Partial<Record<StepId, number>> = { sabi: 3.4, urushi: 2.3, makie: 2.3, lining: 4, coat: 5.5, tea: 7.5, katame: 3.2, tome: 2.3, koku: 0.9 };
/** 粉や箔の粒を散らす、点ごとに決まった乱数（0〜1） */
const grit = (a: number, b: number) => { let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x3c6ef372, 0xc2b2ae35); h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };
/** 汚れを落とす工程 */
export const WASH: ReadonlySet<StepId> = new Set(['dust', 'stain', 'polish', 'rust']);
/** これより薄い汚れは目に見えない */
const FAINT = 0.05;
/** その道具で落ちる限り。刷毛は、固着した汚れの上を滑る */
const floorOf = (step: StepId, tool: ToolId, crust: number) => (tool !== 'brush' ? 0 : step === 'dust' ? 0.03 + 0.55 * smooth(0.22, 0.62, crust) : step === 'stain' ? 0.5 : 0);

export class Session {
  readonly broken: Broken;
  readonly atlas: Atlas;
  readonly mask: Uint8Array;
  /** 動かない地図。R=割れ線への近さ / G=固着した汚れ・緑青 / B=汚れの種類 / A=皺 */
  readonly map: Uint8Array;
  readonly near: Float32Array;
  readonly shards: Shard[];
  step: number;
  /** 来歴と、ここまでに施した手。稽古の外では必ず持つ */
  trace: Trace | null;
  /** 来歴の跡の地図。R=前の人の手 / G=壊れたわけ */
  zone: Uint8Array | null = null;
  version = 0;
  /** 動かない地図が変わった回数。入が伸びたときに増える */
  remap = 0;
  /** 応えのない所に手を当てた */
  idle = false;
  /** samples のうち、入が始まる番号 */
  private hairAt = 0;
  private chip: number[] = [];
  private r1 = 0;
  private samples: number[] = [];
  private r0 = 1;
  private last: { p: V3; at: number } | null = null;
  /** 筆の運びの向きと、毛筋の並び。毛筋は持ち直すたびに変わる */
  private side: V3 = [0, 0, 0];
  private stroke = 0;
  /** 一度の当たりが受け持つ道のり。細かく刻んで動かしても、溜まる量が変わらないようにする */
  private span = 1;
  private feel = { soil: 1, stuck: 0, tone: 0, off: 0, ink: 1, speed: 0 };

  constructor(readonly form: FormId, readonly seed: number, step = 0, mask: string | null = null, raw?: Raw, trace: Trace | null = null, /** 破片の数。ふつうは種から決まる */ shards?: number) {
    this.step = step; this.trace = trace;
    if (raw) {
      const shape = shapeOf(form);
      this.broken = { ...raw.broken, shape }; this.atlas = raw.atlas; this.mask = raw.mask; this.map = raw.map; this.near = raw.near; this.samples = raw.samples; this.r0 = raw.r0; this.hairAt = raw.hairAt; this.zone = raw.zone; this.chip = raw.chip; this.r1 = raw.r1;
    } else {
      this.broken = breakUp(form, seed, shards); this.atlas = atlasOf(this.broken.shape);
      this.mask = new Uint8Array(N * N * 4); this.map = new Uint8Array(N * N * 4); this.near = new Float32Array(N * N).fill(1);
      this.layMap(); this.layDirt(); this.r0 = this.sum(0); if (trace) this.layZone();
      if (mask) { this.mask.set(unpack(mask)); /* 厚みを持たなかった頃の線は、薄い線として読む */ if (this.kind === 'ceramic' && isOld(mask)) for (let i = 1; i < this.mask.length; i += 4) this.mask[i] = Math.min(this.mask[i]!, IDEAL); } else if (step >= STEPS[this.kind].length) this.perfect(); else if (step > 0) this.laid();
      if (trace && this.kind === 'ceramic') { if (step > 1 && lacks(form, trace, 'tome')) this.run(); if (trace.did.includes('koku')) this.fold(); }
      if (trace?.worn && !trace.did.includes('care')) this.use();
    }
    const fitAt = STEPS[this.kind].findIndex((s) => s === 'fit' || s === 'jiku');
    this.shards = this.broken.pieces.map((p) => ({ home: p.home, placed: fitAt >= 0 && step > fitAt, glue: this.kind !== 'ceramic' || step > fitAt ? 1 : 0, off: 0, lean: [0, 0, 0] }));
    if (trace && !this.r1) this.r1 = this.left(); if (trace?.worn === 'open' && this.now === 'care') this.held = this.along((k) => this.mask[k + 1]! > 90);
  }
  /** 別のスレッドから渡せる、式を含まない中身 */
  raw(): Raw { const { shape: _s, ...broken } = this.broken; return { broken, atlas: this.atlas, mask: this.mask, map: this.map, near: this.near, samples: this.samples, r0: this.r0, hairAt: this.hairAt, zone: this.zone, chip: this.chip, r1: this.r1 }; }
  get kind() { return kindOf(this.form); }
  get now(): StepId | null { return nowIn(this.form, this.step, this.trace); }
  /** 帳面の読みが変わった。割れを組みかけていて、組む前の手が増えたら、破片はいったん外す */
  retrace(t: Trace) { this.trace = t; this.idle = false; const now = this.now; if (now && EXTRAS.has(now) && now !== 'koku' && now !== 'care') for (const s of this.shards) { s.placed = false; s.off = 0; } if (now === 'toku' || now === 'hagi') this.r1 = this.left(); this.version++; }
  get shape() { return this.broken.shape; }

  private layMap() {
    const { px, py, pz, patch } = this.atlas, k = (this.seed % 97) * 1.7, m = this.map, sh = this.shape;
    const p: V3 = [0, 0, 0];
    for (const path of this.broken.paths) {
      if (path === this.broken.paths[this.broken.paths.length - 1]) this.hairAt = this.samples.length;
      const pa = sh.patches[path.patch]!;
      for (let i = 0; i < path.line.length - 1; i++) {
        const [s0, t0] = path.line[i]!, [s1, t1] = path.line[i + 1]!;
        const a: V3 = [0, 0, 0], b: V3 = [0, 0, 0]; pa.pos(s0, t0, a); pa.pos(s1, t1, b);
        const n = Math.max(1, Math.ceil(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) / 0.012));
        for (let j = 0; j < n; j++) {
          const s = s0 + ((s1 - s0) * j) / n, t = t0 + ((t1 - t0) * j) / n;
          this.samples.push(texelAt(sh, path.patch, s, t));
          for (const side of sh.twin ? [0, 1] : [path.patch]) {
            sh.patches[side]!.pos(s, t, p);
            stamp(this.atlas, p[0], p[1], p[2], NaN, 0, 0, REACH, (i2, w) => { if (sh.twin && patch[i2] !== side) return; const d = Math.sqrt(1 - Math.sqrt(w)) * REACH; if (d < this.near[i2]!) this.near[i2] = d; });
          }
        }
      }
    }
    const q = this.kind === 'scroll' || this.kind === 'screen' ? 0.55 : 1;
    for (let i = 0; i < N * N; i++) {
      if (patch[i] === 255) continue;
      const x = px[i]! * q, y = py[i]! * q, z = pz[i]! * q;
      m[i * 4] = 255 * clamp01(1 - this.near[i]! / REACH);
      m[i * 4 + 1] = 255 * (this.kind === 'metal'
        ? smooth(-0.16, 0.24, fbm(x * 2.6 + k, y * 2.6, z * 2.6, 4) + 0.12 * noise(x * 14, y * 14, z * 14 + k))
        : smooth(-0.05, 0.3, fbm(x * 2.2 + k, y * 2.2 + 4, z * 2.2, 3)));
      m[i * 4 + 2] = 255 * smooth(-0.25, 0.3, fbm(x * 1.7 + 30, y * 1.7 + k, z * 1.7, 3));
      if (this.kind === 'screen') m[i * 4 + 2] = 255 * scorch(px[i]!, py[i]!);
      if (this.kind === 'scroll' || this.kind === 'screen') {
        // 巻き癖の横皺と、ゆるい波打ち
        const crease = Math.max(0, 1 - Math.abs(noise(0, y * 7 + k, 0) + 0.12 * noise(x * 2, y * 5, k)) * 5);
        m[i * 4 + 3] = 255 * clamp01(0.5 + 0.42 * fbm(x * 1.6, y * 2.4 + k, 3, 3) + crease * 0.4);
      }
    }
  }
  /** 線に沿った近さ。跡の地図だけに使う */
  private band(lines: readonly { patch: number; line: Line }[], reach: number): Float32Array {
    const sh = this.shape, d0 = new Float32Array(N * N).fill(1), p: V3 = [0, 0, 0], { patch } = this.atlas;
    for (const l of lines) for (let i = 0; i < l.line.length - 1; i++) for (let j = 0; j < 3; j++) {
      const f = j / 3, s = l.line[i]![0] * (1 - f) + l.line[i + 1]![0] * f, t = l.line[i]![1] * (1 - f) + l.line[i + 1]![1] * f;
      for (const side of sh.twin ? [0, 1] : [l.patch]) { sh.patches[side]!.pos(s, t, p); stamp(this.atlas, p[0], p[1], p[2], NaN, 0, 0, reach, (k, w) => { if (sh.twin && patch[k] !== side) return; const d = Math.sqrt(1 - Math.sqrt(w)) * reach; if (d < d0[k]!) d0[k] = d; }); }
    }
    return d0;
  }
  /** 来歴の残る所。前の人の膠や漆は割れ口に、欠けは当たった所に、脆さは火の来たほうに */
  private layZone() {
    const t = this.trace!, z = (this.zone = new Uint8Array(N * N * 2)), { px, py, pz, patch } = this.atlas, all = this.broken.paths, k = (this.seed % 83) * 1.9, kind = this.kind, c = cluesOf(this.broken), o: V3 = [0, 0, 0], sh = this.shape;
    const at = (q: readonly [number, number, number, number]): V3 => { const p: V3 = [0, 0, 0]; sh.patches[q[0]]!.pos(q[1], q[2], p); return p; }, past = (i: number, v: number) => { z[i * 2] = Math.max(z[i * 2]!, 255 * clamp01(v)); }, cause = (i: number, v: number) => { z[i * 2 + 1] = Math.max(z[i * 2 + 1]!, 255 * clamp01(v)); };
    const each = (f: (i: number, x: number, y: number, w: number) => void) => { for (let i = 0; i < N * N; i++) if (patch[i] !== 255) f(i, px[i]!, py[i]!, pz[i]!); };
    if (kind === 'ceramic') {
      const edge = this.band(all.slice(0, -1), 0.09), hair = this.band([all[all.length - 1]!], 0.06);
      if (t.past === 'glue') each((i, x, y, w) => past(i, smooth(0.058, 0.03, edge[i]! + 0.022 * noise(x * 13 + k, y * 13, w * 13)) * smooth(-0.32, -0.12, fbm(x * 4 + k, y * 4, w * 4, 2))));
      if (t.past === 'urushi') each((i, x, y, w) => past(i, smooth(0.024, 0.013, hair[i]! + 0.006 * noise(x * 20, y * 20 + k, w * 20))));
      if (t.cause === 'fire') each((i, x, y, w) => cause(i, smooth(0.07, 0.01, edge[i]! + 0.02 * noise(x * 24 + k, y * 24, w * 24))));
      if (t.cause === 'time') each((i) => cause(i, smooth(0.036, 0.008, hair[i]!)));
      if (t.cause === 'blow') { const q = at(c.cause), r = Math.min(0.085, c.cause[3] * 0.85); each((i, x, y, w) => { if (patch[i] !== 0) return; const d = Math.hypot(x - q[0], y - q[1], w - q[2]) / r; if (d > 1.4) return; const v = smooth(1.05, 0.86, d + 0.2 * noise(x * 22 + k, y * 22, w * 22)); cause(i, v); if (v > 0.5) this.chip.push(i); }); }
      return;
    }
    if (kind === 'scroll') {
      const l = all[1]!.line, a = l[Math.floor(l.length * 0.16)]!, b = l[Math.floor(l.length * 0.84)]!; sh.patches[0]!.pos(a[0], a[1], o); const x0 = o[0], y0 = o[1]; sh.patches[0]!.pos(b[0], b[1], o); const dx = o[0] - x0, dy = o[1] - y0, len = Math.hypot(dx, dy), near = this.band([all[0]!], 0.16);
      if (t.past === 'glue') each((i, x, y) => { if (patch[i] !== 0) return; const u = ((x - x0) * dx + (y - y0) * dy) / len, v = Math.abs((x - x0) * dy - (y - y0) * dx) / len; past(i, u > -0.02 + 0.012 * noise(y * 60, k, 1) && u < len + 0.02 + 0.012 * noise(y * 60, k, 5) && v < 0.075 ? 1 : 0); });
      if (t.cause === 'fire') each((i, x, y) => cause(i, smooth(0.14, 0.03, near[i]! + 0.03 * noise(x * 9, y * 9 + k, 2))));
      return;
    }
    const spot = (row: 'cause' | 'past', r: number, f: (i: number, v: number) => void, g = 0.4) => { const q = at(c[row]); each((i, x, y, w) => { if (sh.patches[patch[i]!]!.scored === false) return; const d = Math.hypot(x - q[0], y - q[1], w - q[2]) / r; if (d < 1.6) f(i, smooth(1, 0.8, d + g * fbm(x * 5 + k, y * 5, w * 5, 2))); }); };
    if (t.past === 'glue') spot('past', kind === 'metal' ? 0.3 : 0.34, past);
    if (kind === 'lacquer' && t.cause === 'time') spot('cause', 0.36, cause);
    if (kind === 'metal' && t.cause === 'fire') spot('cause', 0.34, cause);
  }
  /** 汚れを落としたあとに、前の人の手が現れる */
  private bare() { const z = this.zone, m = this.mask; if (z && this.trace && (this.trace.past === 'glue' || (this.kind === 'ceramic' && this.trace.past === 'urushi')) && !this.trace.did.includes(this.trace.past === 'glue' ? 'toku' : 'hagi')) for (let i = 0; i < N * N; i++) if (z[i * 2]! > 20) m[i * 4] = Math.max(m[i * 4]!, z[i * 2]!); this.r1 = this.left(); }
  /** 残っている前の人の手 */
  private left() { const z = this.zone, a = this.atlas.area; if (!z) return 0; let s = 0; for (let i = 0; i < N * N; i++) if (z[i * 2]! > 20) s += this.mask[i * 4]! * a[i]!; return s / 255; }
  /** 入が、止めずにいた先へ伸びる */
  private run() {
    const l = this.broken.run; if (!l) return; const sh = this.shape, d = this.band([{ patch: 0, line: l }], REACH);
    for (let i = 0; i < N * N; i++) if (d[i]! < this.near[i]!) { this.near[i] = d[i]!; this.map[i * 4] = Math.max(this.map[i * 4]!, 255 * clamp01(1 - d[i]! / REACH)); }
    for (let i = 0; i < l.length - 1; i++) for (let j = 0; j < 4; j++) this.samples.push(texelAt(sh, 0, l[i]![0] + ((l[i + 1]![0] - l[i]![0]) * j) / 4, l[i]![1] + ((l[i + 1]![1] - l[i]![1]) * j) / 4));
    this.remap++;
  }
  /** 埋めた欠けは、ここから先は線の一部として研ぎ、漆を引き、粉を蒔く */
  private fold() { this.chip.forEach((i, k) => { this.near[i] = Math.min(this.near[i]!, 0.028); if (k % 23 === 0) this.samples.push(i); }); }
  /** 途中まで進んだ見本。錆漆を埋めたところ、漆の線を引いたところ、粉を蒔いて乾いたところ */
  private laid() { const m = this.mask, now = STEPS[this.kind][this.step], pot = this.kind === 'ceramic', on = pot ? now === 'togi' || now === 'maki' || now === 'migaki' : this.step > 2, top = !pot || now === 'togi' ? 255 : IDEAL; for (let i = 0; i < N * N; i++) { m[i * 4] = 0; m[i * 4 + 2] = 0; const d = this.near[i]!; if (d < 1 && on) m[i * 4 + 1] = top * smooth(0.045, 0.012, d + 0.006 * noise(this.atlas.px[i]! * 16, this.atlas.py[i]! * 16, this.atlas.pz[i]! * 16)); if (now === 'migaki' && m[i * 4 + 1]! > 70) m[i * 4 + 2] = DULL; } }
  /** 使われて変わった姿にする。継ぎが口を開け、銀が燻み、鉄は錆を呼ぶ */
  private use() {
    const m = this.mask, { px, py, pz } = this.atlas, w = this.trace!.worn, k = (this.seed % 71) * 1.3;
    for (let i = 0; i < N * N; i++) { const q = i * 4, n = noise(px[i]! * 3.4 + k, py[i]! * 3.4, pz[i]! * 3.4); if (w === 'tarnish') { if (m[q + 1]! > 70) m[q] = 255 * clamp01(0.75 + 0.3 * n); } else if (w === 'use') { /* 手の当たる所から金が減り、下の漆の赤が覗く */ if (m[q + 1]! > 70) m[q + 2] = Math.min(m[q + 2]!, 255 * (1 - 0.8 * smooth(0.12, 0.42, n + 0.25 * noise(px[i]! * 30, py[i]! * 30, pz[i]! * 30)))); } else if (w === 'open') { if (this.kind === 'metal') m[q] = Math.max(m[q]!, 255 * smooth(0.18, 0.42, n)); else if (m[q + 1]! > 40 && n > -0.1) m[q + 1] = m[q + 2] = 0; } }
    this.r1 = this.sum(0);
  }
  /** 帰ってきたとき、まだ持ちこたえていた継ぎの割合 */
  private held = 0;
  private layDirt() {
    const { px, py, pz, ny, patch } = this.atlas, k = (this.seed % 89) * 2.3, m = this.mask, kind = this.kind;
    for (let i = 0; i < N * N; i++) {
      if (patch[i] === 255) continue;
      const x = px[i]!, y = py[i]!, z = pz[i]!;
      let d: number;
      if (kind === 'ceramic') {
        // 埃は上を向いた所と裾に積もり、割れ目に溜まる。それ以外は釉が見えている。きれいな所には、泥の跳ねだけが散る
        const f = fbm(x * 2.3 + k, y * 2.6, z * 2.3, 4) + 0.16 * Math.max(0, ny[i]!) + 0.2 * smooth(0.22, 0, y) + 0.22 * smooth(0.1, 0.01, this.near[i]!) + 0.16 * (this.map[i * 4 + 1]! / 255), fine = 0.5 + 0.5 * noise(x * 34, y * 34 + k, z * 34);
        d = smooth(-0.06, 0.2, f + 0.1 * (fine - 0.5)) * (0.52 + 0.5 * smooth(0, 0.42, f) + 0.16 * (fine - 0.5)) + smooth(0.56, 0.68, noise(x * 11 + k, y * 11, z * 11)) * 0.7;
      }
      else if (kind === 'scroll') { const f = fbm(x * 1.5 + k, y * 1.5, 2, 4), dot = smooth(0.42, 0.62, noise(x * 9 + k, y * 9, 1) * 0.6 + f * 0.9); d = clamp01(smooth(0.02, 0.4, f) * 0.6 + dot * 0.7 + 0.35 * smooth(0.8, 1.15, Math.abs(x)) * (0.5 + f)); }
      else if (kind === 'screen') { const f = fbm(x * 1.2 + k, y * 1.4, 2, 4); d = clamp01(smooth(-0.02, 0.4, f) * 0.55 + smooth(0.55, 0.05, y) * 0.35 + smooth(0.42, 0.62, noise(x * 6 + k, y * 6, 1) * 0.6 + f * 0.9) * 0.6); }
      else if (kind === 'lacquer') { const f = fbm(x * 2 + k, y * 2.2, z * 2, 4) + 0.12 * Math.max(0, ny[i]!); d = smooth(-0.12, 0.08, f) * (0.6 + 0.45 * smooth(-0.05, 0.35, f)); }
      else d = smooth(0.0, 0.22, fbm(x * 2.1 + k, y * 2.3 + 7, z * 2.1, 4) + 0.1 * noise(x * 11, y * 11, z * 11)) * (0.75 + 0.25 * noise(x * 20, y * 20, z * 20));
      m[i * 4] = 255 * clamp01(d);
      // 初めから平らな所には、伸ばす皺が無い
      if (kind === 'scroll' || kind === 'screen') m[i * 4 + 2] = 255 * flatAt(this.map[i * 4 + 3]!);
    }
    if (kind !== 'metal') return;
    // 緑青と黒錆は、赤錆に食われていない所ほど厚く残る
    for (let i = 0; i < N * N; i++) this.map[i * 4 + 1] = this.map[i * 4 + 1]! * (1 - 0.55 * (m[i * 4]! / 255));
  }
  /** 見本用に、名人が仕上げた状態を直接作る。線の太さは筆の抑揚で揺れる */
  private perfect() {
    const m = this.mask, { px, py, pz } = this.atlas, pot = this.kind === 'ceramic', w = this.kind === 'scroll' || this.kind === 'screen' ? 0.09 : pot ? 0.036 : 0.03, top = pot ? IDEAL : 255, burnt = this.kind === 'screen';
    for (let i = 0; i < N * N; i++) { const k = i * 4; m[k] = burnt && this.map[k + 2]! > 60 ? 255 : 0; m[k + 2] = 255; m[k + 3] = 0; const d = this.near[i]!; if (d < 1) m[k + 1] = top * smooth(w * (1.5 + 0.35 * fbm(px[i]! * 5, py[i]! * 5, pz[i]! * 5, 2)), w * 0.15, d); }
  }
  private sum(c: number): number { const { area } = this.atlas, m = this.mask; let s = 0; for (let i = 0; i < N * N; i++) s += m[i * 4 + c]! * area[i]!; return s / 255; }

  lift() { this.last = null; this.stroke++; this.side = [0, 0, 0]; this.feel = { ...this.feel, soil: 1, off: 0, ink: 1, speed: 0 }; }
  /** 筆の含みの残り */
  get ink() { return this.feel.ink; }
  /** 道具を p に当てる。前の点から離れていれば、間を埋めて一筆につなぐ */
  touch(tool: ToolId, p: V3, n: V3, uv: readonly [number, number], g: Gear, at: number, back = false, /** 外れた破片は手の中で裏返しながら拭く。表に触れれば裏も同じだけ進む */ both = false): Touch {
    const step = this.now, out: Touch = { removed: 0, laid: 0, worn: 0, ...this.feel };
    if (!step) return out;
    if (this.vain) { this.idle = true; this.version++; return { ...out, soil: 0, off: 0 }; }
    const r0 = radiusOf(step, tool, g), prev = this.last; let r = r0;
    let hops = 1, speed = 0;
    if (prev) { const d = Math.hypot(p[0] - prev.p[0], p[1] - prev.p[1], p[2] - prev.p[2]); speed = d / Math.max(0.004, at - prev.at); if (d < 0.7) hops = Math.max(1, Math.min(40, Math.ceil(d / (r * 0.38)))); if (d < r * 0.12 && step !== 'maki') return out; /* 動いた分は次へ持ち越す。ごくゆっくり引いても、途切れない */ const far = tool === 'cloth' && step !== 'tea' ? 0 : CARRY[step]; if (far) this.feel.ink = clamp01(this.feel.ink - d / far); }
    this.last = { p: [...p], at };
    this.feel.speed += (speed - this.feel.speed) * 0.5;
    // 筆は、ゆっくり引けば漆が溜まって太り、速く引けば細る。含みが減っても細る
    if (tool === 'fude' && (step === 'urushi' || step === 'makie')) r = r0 * (0.74 + 0.4 * smooth(2.2, 0.3, this.feel.speed)) * (0.72 + 0.28 * smooth(0, 0.4, this.feel.ink));
    if (prev) { const [a, b, c] = [p[0] - prev.p[0], p[1] - prev.p[1], p[2] - prev.p[2]], s: V3 = [n[1] * c - n[2] * b, n[2] * a - n[0] * c, n[0] * b - n[1] * a], l = Math.hypot(...s); if (l > 1e-6) this.side = [s[0] / l, s[1] / l, s[2] / l]; }
    this.span = prev ? Math.min(1, Math.hypot(p[0] - prev.p[0], p[1] - prev.p[1], p[2] - prev.p[2]) / hops / (r * 0.38)) : 1;
    const q: V3 = [0, 0, 0];
    for (let h = 1; h <= hops; h++) {
      const f = h / hops;
      for (let j = 0; j < 3; j++) q[j] = prev && hops > 1 ? prev.p[j]! + (p[j]! - prev.p[j]!) * f : p[j]!;
      this.dab(step, tool, q, back ? [NaN, 0, 0] : n, r, speed, out);
    }
    // 漆は割れ目に滲みて裏へ抜ける。器の内と外は同じ筆で仕上がる
    if (this.shape.twin && (both || (this.kind === 'ceramic' && step !== 'dust' && step !== 'koku'))) {
      const [side, s, t] = locate(this.shape, uv[0], uv[1]), o: V3 = [0, 0, 0];
      this.shape.patches[side ? 0 : 1]!.pos(s, t, o);
      this.dab(step, tool, o, [NaN, 0, 0], both ? r * 1.25 : r, speed, { removed: 0, laid: 0, worn: 0, soil: 0, stuck: 0, tone: 0, off: 0, ink: 1, speed: 0 }, true);
    }
    this.version++;
    return out;
  }
  private dab(step: StepId, tool: ToolId, p: V3, n: V3, r: number, speed: number, out: Touch, /** 裏へ抜けた分。手応えには数えない */ under = false) {
    const { px, py, pz } = this.atlas, wash = WASH.has(step), side = this.side, combed = (tool === 'brush' || tool === 'fude') && (side[0] !== 0 || side[1] !== 0 || side[2] !== 0);
    // 汚れに乗っている間、道具は地に届かない。地が傷むのは、きれいな所をこすったとき
    const bare = wash ? smooth(0.3, 0.06, this.feel.soil) : 1, ink = CARRY[step] ? smooth(0, 0.22, this.feel.ink) : 1, rush = this.feel.speed;
    let all = 0, aim = 0, soil = 0, dirty = 0, held = 0, tone = 0;
    const m = this.mask, map = this.map, near = this.near, area = this.atlas.area, soak = this.soak, over = !!this.zone && !!this.trace && this.trace.past === 'urushi' && this.kind === 'ceramic' && lacks(this.form, this.trace, 'hagi'), over2 = this.trace?.cause === 'blow' && lacks(this.form, this.trace, 'koku');
    const cut = (i: number, c: number, by: number, floor = 0) => { const k = i * 4 + c, was = m[k]!, to = Math.max(Math.min(was, floor * 255), was - by * 255); m[k] = to; return (was - m[k]!) * area[i]!; };
    const add = (i: number, c: number, by: number) => { const k = i * 4 + c, was = m[k]!; m[k] = Math.min(255, was + by * 255); return (m[k]! - was) * area[i]!; };
    const wear = (i: number, by: number) => { out.worn += add(i, 3, by * bare); };
    stamp(this.atlas, p[0], p[1], p[2], n[0], n[1], n[2], r, (i, w) => {
      const R = m[i * 4]! / 255, crust = map[i * 4 + 1]! / 255, floor = wash ? floorOf(step, tool, crust) : 0; let e = Math.min(1, w * 1.8);
      if (wash) {
        all += w; soil += R * w;
        if (R > FAINT) { dirty += w; tone += w * (map[i * 4 + 2]! / 255); if (R <= floor + 0.03) held += w; }
        // 刷毛は毛筋に沿って、布は織り目の山から、砥石は出た所から落ちる
        const grip = combed ? noise(((px[i]! - p[0]) * side[0] + (py[i]! - p[1]) * side[1] + (pz[i]! - p[2]) * side[2]) * 62 + 40, this.stroke * 3.7, 5) : noise(px[i]! * 48 + this.stroke * 0.37, py[i]! * 48, pz[i]! * 48);
        e *= 0.3 + 1.4 * smooth(-0.5, 0.5, grip);
      }
      else { all += w; if (step === 'toku' && R > FAINT && (this.zone?.[i * 2] ?? 0) > 20) { dirty += w; if (m[i * 4 + soak]! < 76) held += w; } const need = this.need(step, i, tool); if (need >= 0) { aim += w; soil += need * w; } }
      switch (step) {
        // 刷毛は乾いた埃だけ、布巾は固着した汚れまで。厚い埃に濡れ布巾を当てると泥になって落ちにくい。固着した汚れは、湿ると緩む
        case 'dust': if (tool === 'brush') out.removed += cut(i, 0, 0.27 * e, floor); else { const wet = m[i * 4 + 2]! / 255, stiff = smooth(0.25, 0.65, crust); out.removed += cut(i, 0, (stiff < 0.4 && R > 0.55 ? 0.085 : 0.22 - stiff * (0.17 - 0.13 * wet)) * e); add(i, 2, 0.4 * Math.min(1, w * 1.8)); } break;
        // 湯を含ませて緩め、緩んだ所だけを箆で起こす。冷めたまま起こすと、滑って地を傷める
        case 'toku': case 'hagi': { const z = this.zone?.[i * 2] ?? 0, k = i * 4 + soak, warm = m[k]! / 255;
          if (step === 'toku' && tool === 'cloth') { if (this.kind === 'lacquer') { if (z > 20) out.removed += cut(i, 0, 0.1 * e); break; } if (z > 20) { out.laid += add(i, soak, 0.3 * e); } else add(i, soak, 0.12 * e); break; }
          if (R > FAINT && z > 20) { const go = step === 'hagi' ? 0.24 * smooth(5, 1.6, rush) : warm > 0.3 ? 0.34 * smooth(0.3, 0.7, warm) : 0.012; out.removed += cut(i, 0, go * e); if (step === 'hagi' ? rush > 3.4 : warm < 0.2) wear(i, 0.012 * e); } else wear(i, (step === 'hagi' ? 0.012 : 0.008) * e * smooth(0.5, 0.9, w)); break; }
        // 脆い所へ、薄い漆を吸わせる。急ぐと、縁が崩れる
        case 'katame': if ((this.zone?.[i * 2 + 1] ?? 0) > 30) { out.laid += add(i, soak, 0.3 * e * ink); if (rush > 2.6 && grit(i, this.version) > 0.8) wear(i, 0.2 * e); } break;
        // 欠けに錆漆を盛る。箆の下だけに付く
        case 'koku': { const v = 255 * Math.min(1, w * 2.2) * (ink > 0.3 ? 1 : 0.15); if (v > m[i * 4 + 1]!) { out.laid += (v - m[i * 4 + 1]!) * area[i]!; m[i * 4 + 1] = v; } break; }
        // 帰ってきた品。浮いた継ぎは引き直し、燻みは布で起こす
        case 'care': if (tool === 'fude') { const v = 255 * Math.min(1, w * 1.7); const g = this.kind === 'ceramic' ? v * 0.68 : v; if (g > m[i * 4 + 1]!) { out.laid += (g - m[i * 4 + 1]!) * area[i]!; m[i * 4 + 1] = g; if (this.kind !== 'scroll') m[i * 4 + 2] = Math.max(m[i * 4 + 2]!, v); } } else out.removed += cut(i, 0, (tool === 'brush' ? 0.12 : 0.1) * e); break;
        case 'stain': if (tool === 'brush') out.removed += cut(i, 0, 0.08 * e, floor); else { out.removed += cut(i, 0, 0.095 * e); if (R < 0.05) wear(i, 0.008 * e); } break;
        case 'polish': if (tool === 'cloth') out.removed += cut(i, 0, 0.035 * e); else { out.removed += cut(i, 0, 0.13 * e); if (R < 0.05) wear(i, 0.01 * e); } break;
        case 'rust': if (tool === 'brush') { out.removed += cut(i, 0, 0.062 * e); if (R < 0.05) wear(i, 0.0012 * e); } else { out.removed += cut(i, 0, 0.15 * e); if (R < 0.06) wear(i, 0.06 * e); } break;
        // 錆漆は箆で押し込む。溝に溜まり、まわりには薄くしか残らない
        case 'sabi': { const k = i * 4 + 1, v = 255 * Math.min(1, w * (near[i]! < 0.03 ? 2.6 : 1.5)) * (0.9 + 0.1 * grit(i, 7)) * (ink > 0.3 ? 1 : 0.3); if (v > m[k]!) { out.laid += (v - m[k]!) * area[i]!; m[k] = v; } break; }
        case 'urushi': case 'makie': case 'lining': case 'tome': { const k = i * 4 + 1; if (tool === 'cloth') { out.removed += cut(i, 1, 0.5 * e); break; } let v = 255 * Math.min(1, w * 1.7);
          // 古い漆の上では、新しい漆がはじかれて玉になる
          if (over && this.zone![i * 2]! > 20) v *= smooth(-0.35, 0.35, noise(px[i]! * 40, py[i]! * 40, pz[i]! * 40));
          // 含みが切れるか、速すぎると、毛の筋だけが残って掠れる
          const dry = Math.max(1 - ink, step === 'lining' ? 0 : smooth(2.4, 5, rush)); if (dry > 0) v *= 1 - dry * smooth(0.25 - dry * 0.7, 0.55 - dry * 0.5, combed ? noise(((px[i]! - p[0]) * side[0] + (py[i]! - p[1]) * side[1] + (pz[i]! - p[2]) * side[2]) * 210 + 40, (px[i]! + py[i]! + pz[i]!) * 9, this.stroke) : 0.3);
          if (step === 'urushi') { /* 一度なでれば薄い線になる。止まりかけるか、濡れた上を重ねてなでると、溜まって厚くなる */ v *= THIN / 255; const pile = w * this.span * (0.034 + 0.06 * smooth(0.22, 0.06, rush)) * (0.75 + 0.5 * ink) * (1 - dry); if (m[k]! > 60 || v > 60) v = Math.min(255, Math.max(v, m[k]!) + 255 * pile); }
          if (step === 'lining') v *= 0.86 + 0.14 * noise(px[i]! * 40, py[i]! * 40, 3); if (v > m[k]!) { out.laid += (v - m[k]!) * area[i]!; m[k] = v; } break; }
        // 研ぎは線の上を均し、はみ出した漆を削る。釉に当て続けると肌が曇る
        case 'togi': { const lac = m[i * 4 + 1]!, rub = e * (0.45 + 1.1 * grit(i, this.stroke)); if (near[i]! < 0.045) { if (lac < 60) break; if (this.trace && over2 && this.zone![i * 2 + 1]! > 120) break; if (m[i * 4 + 2]! > 250) cut(i, 1, 0.006 * e, 0.5); else out.laid += add(i, 2, 0.2 * rub); } else if (lac > 20) out.removed += cut(i, 1, 0.22 * rub); else wear(i, 0.007 * e); break; }
        case 'maki': if (m[i * 4 + 1]! > 70 && grit(i, this.version) < 0.12 + 0.5 * e) out.laid += add(i, 2, 0.34); break;
        // 粉は、磨いて初めて光る。粉の無い所は、いくら磨いても変わらない
        case 'migaki': if (m[i * 4 + 1]! > 70 && m[i * 4 + 2]! > 90) out.laid += add(i, 2, 0.13 * e * (0.5 + grit(i, this.stroke))); break;
        // 焦げの手当て。筆で細かく、粉筒で広く。焦げのない所に置いた箔は、はみ出しになる
        case 'haku': { if (tool === 'powder') { if (grit(i, this.version) < 0.1 + 0.4 * e) out.laid += add(i, 0, 0.3); break; }
          // 箔は小さな四角に切れて載る。縁は破れ、面で一度に付く
          const cell = grit(Math.floor(px[i]! / 0.034) * 911 + Math.floor(py[i]! / 0.034), this.stroke); if (w > 0.12 + 0.5 * cell) out.laid += add(i, 0, 0.42); break; }
        // 皺は、深いほど戻ろうとする。速い刷毛では寝ない
        case 'press': out.laid += add(i, 2, 0.15 * e * (1.15 - 0.6 * Math.abs(map[i * 4 + 3]! / 127.5 - 1)) * (1 - 0.6 * smooth(3, 7, rush))); break;
        // 茶は布目に沿って染み、肌の窪みは遅れる
        case 'tea': out.laid += add(i, 2, 0.19 * e * ink * (0.45 + 1.1 * smooth(-0.5, 0.5, noise(px[i]! * 44 + this.stroke * 0.4, py[i]! * 44, pz[i]! * 44)))); break;
        // 漆は粘る。速く引くほど掠れる
        case 'coat': { const hair = combed ? noise(((px[i]! - p[0]) * side[0] + (py[i]! - p[1]) * side[1] + (pz[i]! - p[2]) * side[2]) * 70 + 40, this.stroke * 3.7, 9) : 0; out.laid += add(i, 2, 0.27 * e * ink * Math.max(0.2, 1.25 - speed * 0.28) * (0.35 + 1.3 * smooth(-0.55, 0.45, hair))); break; }
        default: break;
      }
    });
    if (under || !all) return;
    if (!wash) { this.feel = { ...this.feel, soil: aim ? soil / aim : 0, stuck: held / all, tone: dirty / all, off: 1 - aim / all }; Object.assign(out, this.feel); return; }
    this.feel = { ...this.feel, soil: soil / all, stuck: dirty > all * 0.04 ? held / dirty : 0, tone: dirty ? tone / dirty : 0 };
    Object.assign(out, this.feel);
  }
  /** 湿りを置く色。軸は B に皺の伸びを持つので、G を借りる */
  private get soak() { return this.kind === 'scroll' || this.kind === 'screen' ? 1 : 2; }
  /** 濡れた肌が乾いていく。湯で緩めた所は、ゆっくり冷める */
  dry(by = 0.1) { const now = this.now; if (now !== 'dust' && now !== 'toku') return; const m = this.mask, d = Math.ceil(by * (now === 'dust' ? 60 : 14)); let any = false; for (let i = now === 'dust' ? 2 : this.soak; i < m.length; i += 4) if (m[i]) { m[i] = Math.max(0, m[i]! - d); any = true; } if (any) this.version++; }

  /** その点に、いまの工程の仕事がどれだけ残っているか（0〜1）。触れるべきでない所は負 */
  need(step: StepId, i: number, tool?: ToolId): number {
    const m = this.mask, k = i * 4, near = this.near[i]!, z = this.zone;
    switch (step) {
      case 'toku': case 'hagi': { if (!z || z[i * 2]! < 20 || m[k]! < 12) return -1; const warm = m[k + this.soak]! / 255; return step === 'hagi' || this.kind === 'lacquer' ? 1 : tool === 'cloth' ? clamp01(1.1 - warm) : tool === 'blade' ? smooth(0.15, 0.6, warm) : 1; }
      case 'katame': return z && z[i * 2 + 1]! > 30 ? 1 - m[k + this.soak]! / 255 : -1;
      case 'tome': return z && z[i * 2 + 1]! > 30 ? (m[k + 1]! > 90 ? 0 : 1) : -1;
      case 'koku': return z && z[i * 2 + 1]! > 110 ? (m[k + 1]! > 90 ? 0 : 1) : -1;
      case 'care': return this.trace?.worn === 'open' && this.kind !== 'metal' ? (near < 0.03 ? (m[k + 1]! > 90 ? 0 : 1) : -1) : m[k]! / 255;
      case 'sabi': case 'urushi': case 'makie': case 'lining': if (tool === 'cloth') return m[k + 1]! > SUNK || (near > TOL[step]! && m[k + 1]! > 90) ? 1 : -1; return near < TOL[step]! ? (m[k + 1]! > 90 || (this.kept && z![i * 2]! > 60) ? 0 : 1) : -1;
      case 'togi': return near < 0.045 ? (m[k + 1]! < 60 ? -1 : 1 - m[k + 2]! / 255) : m[k + 1]! > 90 ? 1 : -1;
      case 'maki': return m[k + 1]! > 70 ? 1 - m[k + 2]! / 255 : -1;
      case 'migaki': return m[k + 1]! > 70 && m[k + 2]! > 90 ? clamp01((255 - m[k + 2]!) / (255 - DULL)) : -1;
      case 'press': case 'coat': case 'tea': return 1 - m[k + 2]! / 255;
      case 'haku': { const b = this.map[k + 2]!; return b < 8 ? -1 : b < 60 ? 0 : 1 - m[k]! / 255; }
      default: return m[k]! / 255;
    }
  }
  /** 指した所に仕事が残っているか。まわりも少し見る */
  soilAt(uv: readonly [number, number]): number {
    const step = this.now; if (step && !WASH.has(step)) { const x = Math.floor(uv[0] * N), y = Math.floor(uv[1] * N); let v = 0; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) v = Math.max(v, this.need(step, Math.min(N - 1, Math.max(0, y + j * 2)) * N + ((x + i * 2 + N) % N))); return v; }
    const x = Math.floor(uv[0] * N), y = Math.floor(uv[1] * N); let s = 0;
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) s += this.mask[(Math.min(N - 1, Math.max(0, y + j * 3)) * N + ((x + i * 3 + N) % N)) * 4]!;
    return s / 25 / 255;
  }
  /** 線の上で条件を満たす割合 */
  private along(ok: (k: number) => boolean): number { let n = 0, all = 0; this.samples.forEach((i, j) => { if (this.kept && j >= this.hairAt && this.zone![i * 2]! > 60) return; all++; if (ok(i * 4)) n++; }); return all ? n / all : 1; }
  /** 前の漆の継ぎを、残すと決めたか */
  private get kept() { return this.kind === 'ceramic' && !!this.zone && this.trace?.past === 'urushi' && this.trace.old === 'keep'; }
  /** 応える所のない工程か */
  get vain() { return !!this.now && !!this.trace && EXTRAS.has(this.now) && vain(this.form, this.trace, this.now); }
  /** 工程の進み（0〜1） */
  progress(): number {
    const m = this.mask, a = this.atlas, z = this.zone;
    if (this.vain) return this.idle ? 1 : 0;
    switch (this.now) {
      case 'toku': case 'hagi': return clamp01((1 - this.left() / (this.r1 || 1)) / 0.95);
      case 'katame': { let on = 0, all = 0; for (let i = 0; i < N * N; i++) if (z![i * 2 + 1]! > 90) { all += a.area[i]!; if (m[i * 4 + this.soak]! > 110) on += a.area[i]!; } return clamp01(on / (all || 1) / 0.93); }
      case 'tome': { let on = 0, all = 0; for (let j = this.hairAt; j < this.samples.length; j++) { all++; if (m[this.samples[j]! * 4 + 1]! > 90) on++; } return clamp01(on / (all || 1) / 0.97); }
      case 'koku': { let on = 0; for (const i of this.chip) if (m[i * 4 + 1]! > 90) on++; return clamp01(on / (this.chip.length || 1) / 0.95); }
      case 'care': return this.trace?.worn === 'open' && this.kind !== 'metal' ? clamp01((this.along((k) => m[k + 1]! > 90) - this.held) / Math.max(0.01, 0.985 - this.held)) : clamp01((1 - this.sum(0) / (this.r1 || 1)) / 0.96);
      case 'dust': case 'stain': case 'polish': case 'rust': return clamp01((1 - this.sum(0) / this.r0) / 0.985);
      case 'fit': case 'jiku': return this.shards.reduce((n, s) => n + (s.placed ? 1 : this.kind === 'ceramic' ? 0.4 * s.glue : 0), 0) / this.shards.length;
      case 'sabi': case 'urushi': case 'lining': case 'makie': return clamp01(this.along((k) => m[k + 1]! > 90) / 0.985);
      case 'togi': return clamp01(this.along((k) => m[k + 2]! > 120 || m[k + 1]! < 60) / 0.97);
      case 'maki': return clamp01(this.along((k) => m[k + 2]! > 120 || m[k + 1]! < 70) / 0.97);
      case 'migaki': return clamp01(this.along((k) => m[k + 2]! > 214 || m[k + 2]! < 90 || m[k + 1]! < 70) / 0.97);
      // 皺のある所だけを数える
      case 'press': { let left = 0, all = 0; for (let i = 0; i < N * N; i++) { const w = (1 - flatAt(this.map[i * 4 + 3]!)) * a.area[i]!; if (w <= 0) continue; all += w; left += Math.min(w, Math.max(0, 1 - m[i * 4 + 2]! / 215) * a.area[i]!); } return clamp01((1 - left / (all || 1)) / 0.97); }
      case 'coat': case 'tea': { let s = 0; for (let i = 0; i < N * N; i++) s += Math.min(1, m[i * 4 + 2]! / 200) * a.area[i]!; return clamp01(s / a.total / 0.97); }
      case 'haku': { let on = 0, all = 0; for (let i = 0; i < N * N; i++) { const b = this.map[i * 4 + 2]!; if (b < 60) continue; all += a.area[i]!; if (m[i * 4]! > 120) on += a.area[i]!; } return clamp01(on / (all || 1) / 0.97); }
      case null: return 1;
    }
  }
  /** はみ出した線の面積と、線そのものの面積の比 */
  spill(): number {
    // 埋めた漆や、止めの漆は、跡の地図からのはみ出しで測る
    if (this.now === 'koku' || this.now === 'tome') { const { area } = this.atlas, z = this.zone; if (!z) return 0; let off = 0, on = 0; for (let i = 0; i < N * N; i++) { if (this.mask[i * 4 + 1]! < 90) continue; if (z[i * 2 + 1]! > 12) on += area[i]!; else if (this.near[i]! > 0.045) off += area[i]!; } return on ? off / on : 0; }
    if (this.now === 'haku') { let off = 0, on = 0; const { area } = this.atlas; for (let i = 0; i < N * N; i++) { if (this.mask[i * 4]! < 110) continue; if (this.map[i * 4 + 2]! < 8) off += area[i]!; else on += area[i]!; } return on ? off / on : 0; }
    const tol = TOL[this.now ?? 'urushi'] ?? 0.03, m = this.mask, a = this.atlas.area;
    let off = 0, on = 0;
    for (let i = 0; i < N * N; i++) { if (m[i * 4 + 1]! < 90) continue; if (this.near[i]! > tol) off += a[i]!; else on += a[i]!; }
    return on ? off / on : off ? 1 : 0;
  }
  /** 漆の線のうち、厚すぎる割合（0〜1）。ここには粉が沈む */
  thick(): number { const m = this.mask; let on = 0, over = 0; for (const i of this.samples) { const g = m[i * 4 + 1]!; if (g < 90) continue; on++; if (g > SUNK) over++; } return on ? over / on : 0; }
  /** 指した所の漆が、厚く溜まっているか */
  heavy(uv: readonly [number, number]): boolean { if (this.kind !== 'ceramic') return false; const x = Math.floor(uv[0] * N), y = Math.floor(uv[1] * N); let v = 0; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) v = Math.max(v, this.mask[(Math.min(N - 1, Math.max(0, y + j * 2)) * N + ((x + i * 2 + N) % N)) * 4 + 1]!); return v > SUNK + 6; }
  private worn(): number { return this.sum(3) / this.atlas.total; }
  /** いまの工程の出来 */
  judge(): Craft {
    const p = this.progress(), pct = (x: number) => Math.round(100 * clamp01(x)), step = this.now;
    const clean = pct((p - 0.3) / 0.69);
    switch (step) {
      case 'dust': return { clean, precise: clean, patina: 100 };
      case 'stain': case 'polish': return { clean, precise: clean, patina: pct(1 - this.worn() * 3.4) };
      case 'rust': return { clean, precise: clean, patina: pct(1 - this.worn() * 3) };
      case 'fit': case 'jiku': { const e = this.shards.reduce((s, x) => s + x.off, 0) / this.shards.length; return { clean: 100, precise: pct(1 - e * 0.55), patina: 100 }; }
      case 'toku': case 'hagi': return { clean: this.vain ? 100 : clean, precise: this.vain ? 100 : clean, patina: pct(1 - this.worn() * 9) };
      case 'katame': return { clean: 100, precise: this.vain ? 100 : clean, patina: pct(1 - this.worn() * 6) };
      case 'tome': case 'koku': return { clean: pct(1 - this.spill() * 0.3), precise: this.vain ? 100 : pct(p ** 1.4 * (1 - Math.min(0.5, this.spill() * 0.35))), patina: 100 };
      case 'care': return { clean, precise: pct(p ** 1.4 * (1 - Math.min(0.6, this.trace?.worn === 'open' && (this.kind === 'ceramic' || this.kind === 'lacquer') ? this.spill() * 0.6 : 0))), patina: 100 };
      case 'sabi': return { clean: pct(1 - this.spill() * 0.25), precise: pct(p ** 1.4), patina: 100 };
      // 薄く引けたかで決まる。厚い所には、金が沈む
      case 'urushi': { const over = this.thick(); return { clean: pct(1 - over * 0.8), precise: pct(p ** 1.6 * (1 - Math.min(0.7, this.spill() * 0.7)) * (1 - 0.6 * over)), patina: 100 }; }
      case 'makie': case 'lining': return { clean: 100, precise: pct(p ** 1.6 * (1 - Math.min(0.7, this.spill() * (step === 'lining' ? 0.8 : 0.7)))), patina: pct(1 - this.spill() * 0.4) };
      case 'haku': return { clean, precise: pct(p ** 1.4 * (1 - Math.min(0.7, this.spill() * 0.42))), patina: pct(1 - this.spill() * 0.35) };
      case 'togi': return { clean: pct(1 - this.spill() * 1.1), precise: clean, patina: pct(1 - this.worn() * 9) };
      // はみ出した漆には、金もはみ出して付く
      case 'maki': return { clean, precise: Math.min(clean, pct(1 - this.spill() * 0.9)), patina: 100 };
      default: return { clean, precise: clean, patina: 100 };
    }
  }
  /** 工程を締めて次へ。塗りや研ぎの仕上がりかけは均す。汚れは、目に見えないほど薄いものだけ払い、見えている残りは残す */
  close(/** 粉を蒔かない仕上げ。漆の線を引いたら、粉蒔きを飛ばす */ bare = false): string {
    const m = this.mask, p = this.progress(), step = this.now;
    if (step && WASH.has(step)) for (let i = 0; i < m.length; i += 4) if (p >= 0.985 || m[i]! < 40) m[i] = 0;
    // ほぼ仕上がっていれば均す。むらが見えるうちは、そのまま残る
    for (let i = 0; i < N * N; i++) {
      if (step === 'press' || step === 'coat' || step === 'tea' || step === 'maki' || step === 'togi' || step === 'migaki') if (p >= 0.985 || m[i * 4 + 2]! > 205) m[i * 4 + 2] = 255;
    }
    // 埋めた錆漆は、研げば溝と同じ高さになる。漆の線は、その上に新しく引く
    if (this.kind === 'ceramic' && step === 'togi') for (let i = 1; i < m.length; i += 4) m[i] = 0;
    // 蒔いたままの粉は、まだ光らない
    if (step === 'maki' || (step === 'urushi' && bare)) for (let i = 0; i < N * N; i++) { const k = i * 4 + 2; m[k] = bare ? (m[k - 1]! > 70 ? DULL : 0) : m[k]! > 120 ? DULL : m[k]! * 0.4; }
    // 屏風は、この先 R を箔の置き場に使う
    if (this.kind === 'screen' && step === 'press') for (let i = 0; i < m.length; i += 4) m[i] = 0;
    if (step === 'dust' || step === 'togi') for (let i = 2; i < m.length; i += 4) m[i] = 0;
    // 差し込んだ工程は、本来の番号を進めない
    if (step && EXTRAS.has(step)) {
      if (step === 'toku' || step === 'hagi' || step === 'katame') { const c = this.soak; for (let i = c; i < m.length; i += 4) m[i] = 0; }
      if ((step === 'toku' || step === 'hagi') && p >= 0.95 && this.zone) for (let i = 0; i < N * N; i++) if (this.zone[i * 2]! > 20) m[i * 4] = 0;
      if (step === 'care' && p >= 0.95) for (let i = 0; i < m.length; i += 4) m[i] = 0;
      if (step === 'koku' && !this.vain) this.fold();
      this.trace = { ...this.trace!, did: [...this.trace!.did, step] }; this.idle = false; this.version++; this.last = null; return pack(m);
    }
    if (this.step === 0) this.bare();
    if (step === 'fit' && this.trace) { if (lacks(this.form, this.trace, 'tome')) this.run(); if (lacks(this.form, this.trace, 'katame')) this.crumble(1); }
    this.step += bare && step === 'urushi' ? 2 : 1; this.version++; this.last = null;
    return pack(m);
  }
  /** 固めていない縁が、触れ合って崩れる */
  private crumble(k: number) { const z = this.zone; if (!z) return; for (let i = 0; i < N * N; i++) if (z[i * 2 + 1]! > 110 && this.near[i]! < 0.05 && noise(this.atlas.px[i]! * 21, this.atlas.py[i]! * 21, this.atlas.pz[i]! * 21) > 0.12 / k) this.mask[i * 4 + 3] = Math.max(this.mask[i * 4 + 3]!, 235); this.version++; }
  /** 破片の割れ口に麦漆を塗る。向かいの胴の割れ口にも付く。塗り進んだ分を返す */
  paste(k: number, p: V3): number {
    const s = this.shards[k], g = this.broken.pieces[k]?.mesh; if (!s || !g || s.placed || s.glue >= 1 || this.now !== 'fit') return 0;
    const coat = (q: { position: Float32Array; wall: Float32Array }, all = false) => { let on = 0, n = 0; for (let i = 0; i < q.wall.length; i++) { if (q.wall[i]! < 0.5) continue; n++; if (q.wall[i]! < 1.5 && (all || Math.hypot(q.position[i * 3]! - p[0], q.position[i * 3 + 1]! - p[1], q.position[i * 3 + 2]! - p[2]) < PASTE)) q.wall[i] = 2; if (q.wall[i]! > 1.5) on++; } return n ? on / n : 1; };
    const was = s.glue, v = coat(g) / PASTED; coat(this.broken.body); s.glue = Math.min(1, v); if (v >= 1) { coat(g, true); s.glue = 1; } this.version++; return s.glue - was;
  }
  /** ずれて嵌まった破片を、もう一度外す */
  pull(k: number): boolean { const s = this.shards[k]; if (!s?.placed || s.off < 0.12 || (this.now !== 'fit' && this.now !== 'jiku')) return false; s.placed = false; s.off = 0; this.version++; return true; }
  /** 破片を離した。d は嵌まる場所との隔たり（1 で届く限界） */
  drop(k: number, d: number, lean: V3 = [0, 0, 0]): boolean { const s = this.shards[k]; if (!s || s.placed || d > 1 || s.glue < 1) return false; s.placed = true; s.lean = lean; s.off = clamp01((d - 0.12) / 0.88);
    // 古い膠が残っていると、どう置いても合わない。脆い縁は、置くたびに崩れる
    if (this.trace && this.now === 'fit') { if (lacks(this.form, this.trace, 'toku')) { s.off = Math.max(s.off, 0.38); const l = Math.hypot(...lean) || 1; if (l < 0.02) { const h = s.home, n = Math.hypot(h[0], h[2]) || 1; s.lean = [(h[0] / n) * 0.03, 0.012, (h[2] / n) * 0.03]; } } if (lacks(this.form, this.trace, 'katame')) this.crumble(0.6); }
    this.version++; return true; }
  /** 埋めていない欠けに、砥石が当たっているか */
  grieved(uv: readonly [number, number]): boolean { if (!this.trace || this.trace.cause !== 'blow' || !this.zone || !lacks(this.form, this.trace, 'koku')) return false; return this.zone[(Math.min(N - 1, Math.floor(uv[1] * N)) * N + Math.min(N - 1, Math.floor(uv[0] * N))) * 2 + 1]! > 120; }
  /** 嵌めたときに、割れ口が伝えること */
  get grievance(): 'jam' | 'crumble' | null { return !this.trace || this.now !== 'fit' ? null : lacks(this.form, this.trace, 'toku') ? 'jam' : lacks(this.form, this.trace, 'katame') ? 'crumble' : null; }
}
