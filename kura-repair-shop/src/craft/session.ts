/**
 * 作業台の上の1品。道具の一筆ごとに表面の状態を書き換え、工程の進みと出来を測る。
 * mask の4つの色は、R=汚れ・錆・傷 / G=線（漆・裏打ち・蒔絵） / B=面の仕上がり（研ぎ・粉・艶・皺伸ばし） / A=削りすぎ。
 */
import type { Craft, FormId, StepId, ToolId } from '../engine';
import { STEPS, kindOf } from '../engine/data';
import { N, atlasOf, stamp, texelAt, type Atlas } from './atlas';
import { pack, unpack } from './codec';
import { breakUp, type Broken } from './fracture';
import { clamp01, fbm, noise, smooth } from './noise';
import { locate, shapeOf, type V3 } from './surface';

/** 割れ線からの距離を記録する幅（10cm 単位） */
export const REACH = 0.12;
/** 線の工程ごとに、はみ出しとみなさない幅 */
const TOL: Partial<Record<StepId, number>> = { urushi: 0.03, lining: 0.1, makie: 0.028 };
export const TOOLS: Record<StepId, readonly ToolId[]> = {
  dust: ['brush', 'cloth'], fit: [], urushi: ['fude'], togi: ['stone'], maki: ['powder'],
  stain: ['cloth', 'brush'], lining: ['fude'], press: ['brush'], jiku: [],
  polish: ['stone', 'cloth'], coat: ['fude'], makie: ['fude'], rust: ['brush', 'stone'], tea: ['cloth'], haku: ['fude', 'powder'],
};
export interface Gear { brush: boolean; fude: boolean }
/** 道具が触れる半径 */
export function radiusOf(step: StepId, tool: ToolId, g: Gear): number {
  const wide = g.brush ? 1.35 : 1;
  if (step === 'urushi' || step === 'makie') return g.fude ? 0.024 : 0.032;
  if (step === 'lining') return 0.085;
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
export interface Raw { broken: Omit<Broken, 'shape'>; atlas: Atlas; mask: Uint8Array; map: Uint8Array; near: Float32Array; samples: number[]; r0: number }
export interface Shard { home: V3; placed: boolean; /** はめたときのずれ（0〜1） */ off: number; /** ずれた向き */ lean: V3 }
export interface Touch { removed: number; laid: number; worn: number; /** 道具の下にある汚れの濃さ（0〜1）。0 なら、きれいな所をこすっている */ soil: number; /** その汚れのうち、この道具では落ちない割合 */ stuck: number; /** 汚れの色。0=土埃、1=煤 */ tone: number; /** 道具の下のうち、触れるべき所から外れている割合 */ off: number; /** 筆や布の含み（1〜0） */ ink: number; /** 運びの速さ */ speed: number }
/** 一度含ませて引ける長さ。持ち上げると含み直す。無い工程の道具は減らない */
export const CARRY: Partial<Record<StepId, number>> = { urushi: 2.3, makie: 2.3, lining: 4, coat: 5.5, tea: 7.5 };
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
  version = 0;
  private samples: number[] = [];
  private r0 = 1;
  private last: { p: V3; at: number } | null = null;
  /** 筆の運びの向きと、毛筋の並び。毛筋は持ち直すたびに変わる */
  private side: V3 = [0, 0, 0];
  private stroke = 0;
  private feel = { soil: 1, stuck: 0, tone: 0, off: 0, ink: 1, speed: 0 };

  constructor(readonly form: FormId, readonly seed: number, step = 0, mask: string | null = null, raw?: Raw) {
    this.step = step;
    if (raw) {
      const shape = shapeOf(form);
      this.broken = { ...raw.broken, shape }; this.atlas = raw.atlas; this.mask = raw.mask; this.map = raw.map; this.near = raw.near; this.samples = raw.samples; this.r0 = raw.r0;
    } else {
      this.broken = breakUp(form, seed); this.atlas = atlasOf(this.broken.shape);
      this.mask = new Uint8Array(N * N * 4); this.map = new Uint8Array(N * N * 4); this.near = new Float32Array(N * N).fill(1);
      this.layMap(); this.layDirt(); this.r0 = this.sum(0);
    }
    if (mask) this.mask.set(unpack(mask)); else if (!raw && step >= STEPS[this.kind].length) this.perfect();
    const fitAt = STEPS[this.kind].findIndex((s) => s === 'fit' || s === 'jiku');
    this.shards = this.broken.pieces.map((p) => ({ home: p.home, placed: fitAt >= 0 && step > fitAt, off: 0, lean: [0, 0, 0] }));
  }
  /** 別のスレッドから渡せる、式を含まない中身 */
  raw(): Raw { const { shape: _s, ...broken } = this.broken; return { broken, atlas: this.atlas, mask: this.mask, map: this.map, near: this.near, samples: this.samples, r0: this.r0 }; }
  get kind() { return kindOf(this.form); }
  get now(): StepId | null { return STEPS[this.kind][this.step] ?? null; }
  get shape() { return this.broken.shape; }

  private layMap() {
    const { px, py, pz, patch } = this.atlas, k = (this.seed % 97) * 1.7, m = this.map, sh = this.shape;
    const p: V3 = [0, 0, 0];
    for (const path of this.broken.paths) {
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
    const m = this.mask, { px, py, pz } = this.atlas, w = this.kind === 'scroll' || this.kind === 'screen' ? 0.09 : 0.03, burnt = this.kind === 'screen';
    for (let i = 0; i < N * N; i++) { const k = i * 4; m[k] = burnt && this.map[k + 2]! > 60 ? 255 : 0; m[k + 2] = 255; m[k + 3] = 0; const d = this.near[i]!; if (d < 1) m[k + 1] = 255 * smooth(w * (1.5 + 0.35 * fbm(px[i]! * 5, py[i]! * 5, pz[i]! * 5, 2)), w * 0.15, d); }
  }
  private sum(c: number): number { const { area } = this.atlas, m = this.mask; let s = 0; for (let i = 0; i < N * N; i++) s += m[i * 4 + c]! * area[i]!; return s / 255; }

  lift() { this.last = null; this.stroke++; this.side = [0, 0, 0]; this.feel = { ...this.feel, soil: 1, off: 0, ink: 1, speed: 0 }; }
  /** 筆の含みの残り */
  get ink() { return this.feel.ink; }
  /** 道具を p に当てる。前の点から離れていれば、間を埋めて一筆につなぐ */
  touch(tool: ToolId, p: V3, n: V3, uv: readonly [number, number], g: Gear, at: number, back = false, /** 外れた破片は手の中で裏返しながら拭く。表に触れれば裏も同じだけ進む */ both = false): Touch {
    const step = this.now, out: Touch = { removed: 0, laid: 0, worn: 0, ...this.feel };
    if (!step) return out;
    const r0 = radiusOf(step, tool, g), prev = this.last; let r = r0;
    let hops = 1, speed = 0;
    if (prev) { const d = Math.hypot(p[0] - prev.p[0], p[1] - prev.p[1], p[2] - prev.p[2]); speed = d / Math.max(0.004, at - prev.at); if (d < 0.7) hops = Math.max(1, Math.min(40, Math.ceil(d / (r * 0.38)))); if (d < r * 0.12 && step !== 'maki') return out; /* 動いた分は次へ持ち越す。ごくゆっくり引いても、途切れない */ const far = CARRY[step]; if (far) this.feel.ink = clamp01(this.feel.ink - d / far); }
    this.last = { p: [...p], at };
    this.feel.speed += (speed - this.feel.speed) * 0.5;
    // 筆は、ゆっくり引けば漆が溜まって太り、速く引けば細る。含みが減っても細る
    if (step === 'urushi' || step === 'makie') r = r0 * (0.74 + 0.4 * smooth(2.2, 0.3, this.feel.speed)) * (0.72 + 0.28 * smooth(0, 0.4, this.feel.ink));
    if (prev) { const [a, b, c] = [p[0] - prev.p[0], p[1] - prev.p[1], p[2] - prev.p[2]], s: V3 = [n[1] * c - n[2] * b, n[2] * a - n[0] * c, n[0] * b - n[1] * a], l = Math.hypot(...s); if (l > 1e-6) this.side = [s[0] / l, s[1] / l, s[2] / l]; }
    const q: V3 = [0, 0, 0];
    for (let h = 1; h <= hops; h++) {
      const f = h / hops;
      for (let j = 0; j < 3; j++) q[j] = prev && hops > 1 ? prev.p[j]! + (p[j]! - prev.p[j]!) * f : p[j]!;
      this.dab(step, tool, q, back ? [NaN, 0, 0] : n, r, speed, out);
    }
    // 漆は割れ目に滲みて裏へ抜ける。器の内と外は同じ筆で仕上がる
    if (this.shape.twin && (both || ['urushi', 'togi', 'maki'].includes(step))) {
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
    const m = this.mask, map = this.map, near = this.near, area = this.atlas.area;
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
      else { all += w; const need = this.need(step, i); if (need >= 0) { aim += w; soil += need * w; } }
      switch (step) {
        // 刷毛は乾いた埃だけ、布巾は固着した汚れまで。厚い埃に濡れ布巾を当てると泥になって落ちにくい。固着した汚れは、湿ると緩む
        case 'dust': if (tool === 'brush') out.removed += cut(i, 0, 0.27 * e, floor); else { const wet = m[i * 4 + 2]! / 255, stiff = smooth(0.25, 0.65, crust); out.removed += cut(i, 0, (stiff < 0.4 && R > 0.55 ? 0.085 : 0.22 - stiff * (0.17 - 0.13 * wet)) * e); add(i, 2, 0.4 * Math.min(1, w * 1.8)); } break;
        case 'stain': if (tool === 'brush') out.removed += cut(i, 0, 0.08 * e, floor); else { out.removed += cut(i, 0, 0.095 * e); if (R < 0.05) wear(i, 0.008 * e); } break;
        case 'polish': if (tool === 'cloth') out.removed += cut(i, 0, 0.035 * e); else { out.removed += cut(i, 0, 0.13 * e); if (R < 0.05) wear(i, 0.01 * e); } break;
        case 'rust': if (tool === 'brush') { out.removed += cut(i, 0, 0.062 * e); if (R < 0.05) wear(i, 0.0012 * e); } else { out.removed += cut(i, 0, 0.15 * e); if (R < 0.06) wear(i, 0.06 * e); } break;
        case 'urushi': case 'makie': case 'lining': { const k = i * 4 + 1; let v = 255 * Math.min(1, w * 1.7);
          // 含みが切れるか、速すぎると、毛の筋だけが残って掠れる
          const dry = Math.max(1 - ink, step === 'lining' ? 0 : smooth(2.4, 5, rush)); if (dry > 0) v *= 1 - dry * smooth(0.25 - dry * 0.7, 0.55 - dry * 0.5, combed ? noise(((px[i]! - p[0]) * side[0] + (py[i]! - p[1]) * side[1] + (pz[i]! - p[2]) * side[2]) * 210 + 40, (px[i]! + py[i]! + pz[i]!) * 9, this.stroke) : 0.3);
          if (step === 'lining') v *= 0.86 + 0.14 * noise(px[i]! * 40, py[i]! * 40, 3); if (v > m[k]!) { out.laid += (v - m[k]!) * area[i]!; m[k] = v; } break; }
        // 研ぎは線の上を均し、はみ出した漆を削る。釉に当て続けると肌が曇る
        case 'togi': { const lac = m[i * 4 + 1]!, rub = e * (0.45 + 1.1 * grit(i, this.stroke)); if (near[i]! < 0.045) { if (lac < 60) break; if (m[i * 4 + 2]! > 250) cut(i, 1, 0.006 * e, 0.5); else out.laid += add(i, 2, 0.2 * rub); } else if (lac > 20) out.removed += cut(i, 1, 0.22 * rub); else wear(i, 0.007 * e); break; }
        case 'maki': if (m[i * 4 + 1]! > 70 && grit(i, this.version) < 0.12 + 0.5 * e) out.laid += add(i, 2, 0.34); break;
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
    if (!wash) { this.feel = { ...this.feel, soil: aim ? soil / aim : 0, stuck: 0, off: 1 - aim / all }; Object.assign(out, this.feel); return; }
    this.feel = { ...this.feel, soil: soil / all, stuck: dirty > all * 0.04 ? held / dirty : 0, tone: dirty ? tone / dirty : 0 };
    Object.assign(out, this.feel);
  }
  /** 濡れた肌が乾いていく */
  dry(by = 0.1) { if (this.now !== 'dust') return; const m = this.mask, d = Math.ceil(by * 60); let any = false; for (let i = 2; i < m.length; i += 4) if (m[i]) { m[i] = Math.max(0, m[i]! - d); any = true; } if (any) this.version++; }

  /** その点に、いまの工程の仕事がどれだけ残っているか（0〜1）。触れるべきでない所は負 */
  need(step: StepId, i: number): number {
    const m = this.mask, k = i * 4, near = this.near[i]!;
    switch (step) {
      case 'urushi': case 'makie': case 'lining': return near < TOL[step]! ? (m[k + 1]! > 90 ? 0 : 1) : -1;
      case 'togi': return near < 0.045 ? (m[k + 1]! < 60 ? -1 : 1 - m[k + 2]! / 255) : m[k + 1]! > 90 ? 1 : -1;
      case 'maki': return m[k + 1]! > 70 ? 1 - m[k + 2]! / 255 : -1;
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
  private along(ok: (k: number) => boolean): number { let n = 0; for (const i of this.samples) if (ok(i * 4)) n++; return this.samples.length ? n / this.samples.length : 1; }
  /** 工程の進み（0〜1） */
  progress(): number {
    const m = this.mask, a = this.atlas;
    switch (this.now) {
      case 'dust': case 'stain': case 'polish': case 'rust': return clamp01((1 - this.sum(0) / this.r0) / 0.985);
      case 'fit': case 'jiku': return this.shards.filter((s) => s.placed).length / this.shards.length;
      case 'urushi': case 'lining': case 'makie': return clamp01(this.along((k) => m[k + 1]! > 90) / 0.985);
      case 'togi': return clamp01(this.along((k) => m[k + 2]! > 120 || m[k + 1]! < 60) / 0.97);
      case 'maki': return clamp01(this.along((k) => m[k + 2]! > 120 || m[k + 1]! < 70) / 0.97);
      // 皺のある所だけを数える
      case 'press': { let left = 0, all = 0; for (let i = 0; i < N * N; i++) { const w = (1 - flatAt(this.map[i * 4 + 3]!)) * a.area[i]!; if (w <= 0) continue; all += w; left += Math.min(w, Math.max(0, 1 - m[i * 4 + 2]! / 215) * a.area[i]!); } return clamp01((1 - left / (all || 1)) / 0.97); }
      case 'coat': case 'tea': { let s = 0; for (let i = 0; i < N * N; i++) s += Math.min(1, m[i * 4 + 2]! / 200) * a.area[i]!; return clamp01(s / a.total / 0.97); }
      case 'haku': { let on = 0, all = 0; for (let i = 0; i < N * N; i++) { const b = this.map[i * 4 + 2]!; if (b < 60) continue; all += a.area[i]!; if (m[i * 4]! > 120) on += a.area[i]!; } return clamp01(on / (all || 1) / 0.97); }
      case null: return 1;
    }
  }
  /** はみ出した線の面積と、線そのものの面積の比 */
  spill(): number {
    if (this.now === 'haku') { let off = 0, on = 0; const { area } = this.atlas; for (let i = 0; i < N * N; i++) { if (this.mask[i * 4]! < 110) continue; if (this.map[i * 4 + 2]! < 8) off += area[i]!; else on += area[i]!; } return on ? off / on : 0; }
    const tol = TOL[this.now ?? 'urushi'] ?? 0.03, m = this.mask, a = this.atlas.area;
    let off = 0, on = 0;
    for (let i = 0; i < N * N; i++) { if (m[i * 4 + 1]! < 90) continue; if (this.near[i]! > tol) off += a[i]!; else on += a[i]!; }
    return on ? off / on : off ? 1 : 0;
  }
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
      case 'urushi': case 'makie': case 'lining': return { clean: 100, precise: pct(p ** 1.6 * (1 - Math.min(0.7, this.spill() * (step === 'lining' ? 0.8 : 0.7)))), patina: pct(1 - this.spill() * 0.4) };
      case 'haku': return { clean, precise: pct(p ** 1.4 * (1 - Math.min(0.7, this.spill() * 0.42))), patina: pct(1 - this.spill() * 0.35) };
      case 'togi': return { clean: pct(1 - this.spill() * 1.1), precise: clean, patina: pct(1 - this.worn() * 9) };
      // 研ぎ残した漆には、金もはみ出して付く
      case 'maki': return { clean, precise: Math.min(clean, pct(1 - this.spill() * 0.9)), patina: 100 };
      default: return { clean, precise: clean, patina: 100 };
    }
  }
  /** 工程を締めて次へ。塗りや研ぎの仕上がりかけは均す。汚れは、目に見えないほど薄いものだけ払い、見えている残りは残す */
  close(): string {
    const m = this.mask, p = this.progress(), step = this.now;
    if (step && WASH.has(step)) for (let i = 0; i < m.length; i += 4) if (p >= 0.985 || m[i]! < 40) m[i] = 0;
    // ほぼ仕上がっていれば均す。むらが見えるうちは、そのまま残る
    for (let i = 0; i < N * N; i++) {
      if (step === 'press' || step === 'coat' || step === 'tea' || step === 'maki' || step === 'togi') if (p >= 0.985 || m[i * 4 + 2]! > 205) m[i * 4 + 2] = 255;
    }
    // 屏風は、この先 R を箔の置き場に使う
    if (this.kind === 'screen' && step === 'press') for (let i = 0; i < m.length; i += 4) m[i] = 0;
    if (step === 'dust' || step === 'togi') for (let i = 2; i < m.length; i += 4) m[i] = 0;
    this.step++; this.version++; this.last = null;
    return pack(m);
  }
  /** ずれて嵌まった破片を、もう一度外す */
  pull(k: number): boolean { const s = this.shards[k]; if (!s?.placed || s.off < 0.12 || (this.now !== 'fit' && this.now !== 'jiku')) return false; s.placed = false; s.off = 0; this.version++; return true; }
  /** 破片を離した。d は嵌まる場所との隔たり（1 で届く限界） */
  drop(k: number, d: number, lean: V3 = [0, 0, 0]): boolean { const s = this.shards[k]; if (!s || s.placed || d > 1) return false; s.placed = true; s.lean = lean; s.off = clamp01((d - 0.12) / 0.88); this.version++; return true; }
}
