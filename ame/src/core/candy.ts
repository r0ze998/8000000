/**
 * 飴の形。引いた跡の線を、そのまま骨として持つ。見た目の肉も、歩く足も、同じ骨から決まる。
 * 胴は一つの玉。引くほど胴から飴が移り、胴は痩せる。冷めるほど伸びにくく、冷え切ると折れる。
 */
import { add, clamp, cross, dist, dot, len, mix, mul, sub, unit, type V3 } from './vec';

/** 一本の骨の節の数 */
export const KNOTS = 8;
export const TINTS = ['none', 'red', 'black', 'gold', 'blue', 'green'] as const;
export type Tint = (typeof TINTS)[number];
export interface Limb {
  /** 付け根の骨。-1 は胴 */ on: number; /** 付け根の骨のどこか（0 付け根〜1 先） */ at: number;
  pts: V3[]; /** 平たさ 0〜1 と、平たい面の向き */ flat: number; face: V3; /** 先の切れ込み 0〜1 */ slit: number; /** 鋏で断った先か */ blunt: boolean; tint: Tint;
}
export interface Eye { /** 付いている骨。-1 は胴 */ on: number; p: V3; n: V3 }
export interface Candy { /** 飴の量。胴に残る分は引くたびに減る */ mass: number; heat: number; /** 温め直すたびに曇る */ gloss: number; tint: Tint; limbs: Limb[]; eyes: Eye[] }

export const LIMB_MAX = 9;
export const PULL = { /** 一本の長さの上限 */ long: 3.4, /** これより冷めると、引けば折れる */ snap: 0.16, /** 胴の半径の下限 */ thin: 0.56, /** 熱いときに一秒で伸びる長さ */ speed: 9 } as const;
/** 冷め切るまでの秒 */
export const COOL = 60;
export const REHEAT = { heat: 0.55, gloss: 0.16, sag: 0.16 } as const;
export const newCandy = (): Candy => ({ mass: 1, heat: 1, gloss: 1, tint: 'none', limbs: [], eyes: [] });

export const lengthOf = (l: Pick<Limb, 'pts'>) => l.pts.reduce((a, p, i) => (i ? a + dist(p, l.pts[i - 1]!) : 0), 0);
/** 骨のその場所の太さ。長く引くほど細い。平たくすると先が広がる */
export function girth(l: Limb, s: number, L = lengthOf(l)): number {
  const base = 0.37 / (1 + 0.24 * L) + (l.on < 0 ? 0.06 : -0.02), tip = base * (l.blunt ? 0.8 : 0.42), r = base + (tip - base) * s ** 0.8;
  return r * (1 - l.flat) + l.flat * (base * 0.85 + (0.24 + 0.17 * Math.min(2, L)) * Math.sin(Math.min(1, s * 1.08) * Math.PI * 0.5) ** 1.4);
}
const volume = (l: Limb) => { const L = lengthOf(l); let v = 0; for (let i = 0; i < 6; i++) { const r = girth({ ...l, flat: 0 }, (i + 0.5) / 6, L); v += (Math.PI * r * r * L) / 6; } return v; };
/** いまの胴の半径 */
export const bodyOf = (c: Candy) => Math.cbrt(Math.max(PULL.thin ** 3, c.mass - (c.limbs.reduce((a, l) => a + volume(l), 0) * 3) / (4 * Math.PI) * 0.62));

/** 折れ線を、節の数に等間隔で並べ直す。少しなだらかにする */
export function resample(raw: readonly V3[], n = KNOTS): V3[] {
  let p: V3[] = raw.map((x) => [...x]); for (let k = 0; k < 2; k++) p = p.map((x, i) => (i && i < p.length - 1 ? mix(x, mix(p[i - 1]!, p[i + 1]!, 0.5), 0.5) : x));
  const cum = [0]; for (let i = 1; i < p.length; i++) cum.push(cum[i - 1]! + dist(p[i]!, p[i - 1]!)); const L = cum[cum.length - 1]!, out: V3[] = []; let k = 0;
  for (let i = 0; i < n; i++) { const want = (L * i) / (n - 1); while (k < p.length - 2 && cum[k + 1]! < want) k++; const a = cum[k]!, b = cum[k + 1]!; out.push(mix(p[k]!, p[k + 1]!, b > a ? clamp((want - a) / (b - a)) : 0)); }
  return out;
}
export const pointAt = (l: Limb, s: number): V3 => { const x = clamp(s) * (l.pts.length - 1), i = Math.min(l.pts.length - 2, Math.floor(x)); return mix(l.pts[i]!, l.pts[i + 1]!, x - i); };

/** 触れた所にいちばん近い骨と、その場所 */
export function nearest(c: Candy, p: V3): { on: number; at: number; gap: number } {
  let best = { on: -1, at: 0, gap: Math.abs(len(p)) - bodyOf(c) };
  c.limbs.forEach((l, k) => { const L = lengthOf(l); for (let i = 0; i < l.pts.length - 1; i++) {
    const a = l.pts[i]!, ab = sub(l.pts[i + 1]!, a), t = clamp(dot(sub(p, a), ab) / Math.max(1e-9, dot(ab, ab))), s = (i + t) / (l.pts.length - 1), gap = dist(p, add(a, mul(ab, t))) - girth(l, s, L); if (gap < best.gap) best = { on: k, at: s, gap }; } });
  return best;
}

/** 引いている途中。trail は指の通った跡 */
export interface Grip { limb: number; trail: V3[]; /** 折れた */ snapped: boolean }
/** つまんで引き始める。先をつまめば続きを、途中や胴なら新しい枝を引く。もう引けなければ null */
export function grab(c: Candy, hit: V3, normal: V3): Grip | null {
  const n = nearest(c, hit);
  if (n.on >= 0 && n.at > 0.72) { const l = c.limbs[n.on]!; l.slit = 0; l.blunt = false; return { limb: n.on, trail: l.pts.map((x) => [...x]), snapped: false }; }
  if (c.limbs.length >= LIMB_MAX) return null;
  const from: V3 = n.on < 0 ? mul(unit(hit), bodyOf(c) * 0.5) : pointAt(c.limbs[n.on]!, n.at), tip = add(hit, mul(normal, -0.04));
  c.limbs.push({ on: n.on, at: n.at, pts: resample([from, mix(from, tip, 0.5), tip]), flat: 0, face: [0, 0, 1], slit: 0, blunt: false, tint: n.on < 0 ? c.tint : c.limbs[n.on]!.tint });
  return { limb: c.limbs.length - 1, trail: [from, mix(from, tip, 0.5), tip], snapped: false };
}
/** 指の行く先へ、飴が付いてくる。冷めるほど遅い */
export function drag(c: Candy, g: Grip, to: V3, dt: number): void {
  if (g.snapped) return; const l = c.limbs[g.limb]!, tip = g.trail[g.trail.length - 1]!, d = sub(to, tip), far = len(d); if (far < 1e-4) return;
  if (c.heat < PULL.snap) { if (far > 0.35) { g.snapped = true; cut(c, g.limb, 0.55); } return; }
  const step = Math.min(far, PULL.speed * (0.12 + 0.88 * c.heat) * dt), next = add(tip, mul(d, step / far));
  // 戻した分の跡は、消して詰める
  const keep = g.trail.slice(0, -1); while (keep.length > 2 && dist(keep[keep.length - 1]!, next) < 0.16) keep.pop(); const trail = [...keep, ...(dist(keep[keep.length - 1]!, tip) > 0.16 && dist(tip, next) > 0.01 ? [tip] : []), next];
  const pts = resample(trail); if (lengthOf({ pts }) > PULL.long) return; const was = l.pts; l.pts = pts;
  // 胴がもう痩せられないなら、伸びない
  if (bodyOf(c) <= PULL.thin + 1e-6 && lengthOf({ pts }) > lengthOf({ pts: was })) { l.pts = was; return; }
  follow(c, g.limb); g.trail = trail;
}
/** 枝の付け根を、親の骨の動きに合わせる */
function follow(c: Candy, k: number) { const p = c.limbs[k]!; c.limbs.forEach((l, i) => { if (l.on !== k) return; const d = sub(pointAt(p, l.at), l.pts[0]!); l.pts = l.pts.map((x) => add(x, d)); follow(c, i); }); }

/** つまんで平たくする。面は見ている側へ向く */
export function pinch(c: Candy, on: number, view: V3): boolean { const l = c.limbs[on]; if (!l || c.heat < PULL.snap || l.flat >= 1) return false; const t = unit(sub(l.pts[KNOTS - 1]!, l.pts[0]!)); const f = sub(view, mul(t, dot(view, t))); l.face = unit(len(f) > 0.05 ? f : cross(t, [0, 1, 0]), [0, 0, 1]); l.flat = Math.min(1, l.flat + 0.5); return true; }
/** 鋏。平たい先なら切れ込みを、ほかは断つ。落ちた先を返す */
export function snip(c: Candy, on: number, at: number): { slit: boolean; piece: V3[] } | null { const l = c.limbs[on]; if (!l) return null; if (l.flat >= 0.5 && at > 0.5 && !l.slit) { l.slit = 0.55; return { slit: true, piece: [] }; } return { slit: false, piece: cut(c, on, at) }; }
export function cut(c: Candy, on: number, at: number): V3[] {
  const l = c.limbs[on]!, s = clamp(at, 0, 0.97), from = pointAt(l, s), rest = [from, ...l.pts.slice(Math.ceil(s * (KNOTS - 1) + 1e-6))], spare = (lengthOf({ pts: rest }) * 0.16 * 3) / (4 * Math.PI);
  c.mass = Math.max(0.4, c.mass - spare * 0.62); if (s < 0.22) { drop(c, on); return rest; }
  drop(c, on, s); l.pts = resample([...l.pts.slice(0, Math.floor(s * (KNOTS - 1)) + 1), from]); l.blunt = true; l.slit = 0; return rest;
}
/** 骨を外す。above を渡すと、その先に付いた枝だけを外す */
function drop(c: Candy, on: number, above?: number) {
  const gone = new Set<number>(above === undefined ? [on] : []); c.limbs.forEach((l, i) => { if (l.on === on && (above === undefined || l.at > above)) gone.add(i); }); for (let n = -1; n !== gone.size;) { n = gone.size; c.limbs.forEach((l, i) => { if (gone.has(l.on)) gone.add(i); }); }
  if (above !== undefined) c.limbs.forEach((l) => { if (l.on === on) l.at = clamp(l.at / above); }); if (!gone.size) return;
  const to = new Map<number, number>(); let k = 0; c.limbs.forEach((_, i) => { if (!gone.has(i)) to.set(i, k++); }); const keep = c.limbs.filter((_, i) => !gone.has(i)); for (const l of keep) if (l.on >= 0) l.on = to.get(l.on)!; c.limbs.splice(0, c.limbs.length, ...keep); c.eyes = c.eyes.filter((e) => !gone.has(e.on)).map((e) => ({ ...e, on: e.on < 0 ? -1 : to.get(e.on)! }));
}
export const cool = (c: Candy, dt: number) => { c.heat = Math.max(0, c.heat - dt / COOL); };
/** 温め直す。柔らかさは戻るが、曇って、先ほど垂れる */
export function reheat(c: Candy): void { c.heat = Math.min(1, c.heat + REHEAT.heat); c.gloss = Math.max(0.2, c.gloss - REHEAT.gloss); for (const l of c.limbs) { const L = lengthOf(l); l.pts = l.pts.map((p, i) => { const s = i / (KNOTS - 1); return [p[0] * (1 - 0.03 * s), p[1] - REHEAT.sag * L * s * s, p[2]]; }); } c.limbs.forEach((l, i) => { if (l.on < 0) follow(c, i); }); }
export const dye = (c: Candy, on: number, t: Tint) => { if (on < 0) c.tint = t; else c.limbs[on]!.tint = t; };
/** 目を入れる。二つ入ると、命が宿る */
export function dot2(c: Candy, hit: V3, normal: V3): boolean { if (c.eyes.length >= 2) return false; const n = nearest(c, hit); c.eyes.push({ on: n.on, p: [...hit], n: unit(normal) }); return c.eyes.length === 2; }
