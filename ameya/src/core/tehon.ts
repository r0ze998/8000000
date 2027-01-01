/** 手本と部品。絵が苦手でも、置いて、写して、色を替えれば自分の柄になる */
import { CELLS, INKS, blank, nearest, six, twin, type Design, type Ink } from './kumi';
import { dice } from './rng';

const fill = (f: (x: number, y: number, l: number, a: number) => Ink | null, rim: Ink): Design => { const d = blank(); d.rim = rim; CELLS.forEach((c, i) => { const k = f(c.x, c.y, Math.hypot(c.x, c.y), Math.atan2(c.y, Math.abs(c.x))); if (k) d.cells[i] = k; }); return d; };
export const TEHON_IDS = ['sun', 'hana', 'face', 'sea', 'mari', 'ume'] as const;
export type Tehon = (typeof TEHON_IDS)[number];
export const TEHON_NAME: Record<Tehon, string> = { sun: 'お日さま', hana: '花', face: '顔', sea: '海', mari: '手まり', ume: '梅' };
const petals = [0, 1, 2, 3, 4].map((k) => { const a = Math.PI / 2 + k * 1.2566; return [Math.cos(a) * 0.46, Math.sin(a) * 0.46] as const; });
export const TEHON: Record<Tehon, Design> = {
  sun: fill((_x, _y, l, a) => (l < 0.38 ? 'yellow' : Math.cos(a * 6 + Math.PI) > -0.2 && l < 0.95 ? 'red' : null), 'red'),
  hana: fill((_x, _y, l, a) => (l < 0.2 ? 'yellow' : l < 0.78 && Math.cos((a - Math.PI / 2) * 5) > -0.35 ? 'pink' : l > 0.8 ? 'green' : null), 'green'),
  face: fill((x, y) => (Math.hypot(Math.abs(x) - 0.36, y - 0.16) < 0.13 ? 'black' : Math.abs(x) < 0.5 && Math.abs(y + 0.53 - x * x * 1.25) < 0.1 ? 'red' : Math.hypot(Math.abs(x) - 0.62, y + 0.18) < 0.13 ? 'pink' : null), 'pink'),
  sea: fill((x, y) => (y < -0.28 + Math.sin(x * 7) * 0.12 ? 'blue' : y > -0.1 + Math.sin(x * 7) * 0.12 && y < 0.1 + Math.sin(x * 7) * 0.12 ? 'blue' : Math.hypot(x - 0.3, y - 0.52) < 0.2 ? 'red' : null), 'blue'),
  mari: (() => { const d = blank(); d.rim = 'red'; CELLS.forEach((c, i) => { const s = -c.q - c.r, m = Math.max(Math.abs(c.q), Math.abs(c.r), Math.abs(s)); d.cells[i] = m === 0 ? 'yellow' : c.q === 0 || c.r === 0 || s === 0 ? 'red' : m === 3 ? 'green' : m === 5 ? 'yellow' : 'white'; }); return d; })(),
  ume: fill((x, y) => (Math.hypot(x, y) < 0.15 ? 'yellow' : petals.some(([a, b]) => Math.hypot(x - a, y - b) < 0.27) ? 'red' : null), 'white'),
};

/* ---- 部品。押した所を真ん中に、いまの色で置く ---- */
export const PART_IDS = ['dot', 'petal', 'eyes', 'wave', 'leaf', 'ring', 'band', 'star', 'kabuto', 'koi'] as const;
export type Part = (typeof PART_IDS)[number];
export const PART_NAME: Record<Part, string> = { dot: '丸', petal: '花びら', eyes: '目', wave: '波', leaf: '葉', ring: '輪', band: '帯', star: '星', kabuto: '兜', koi: '鯉' };
const IN: Record<Part, (x: number, y: number, cx: number, cy: number) => boolean> = {
  dot: (x, y) => Math.hypot(x, y) < 0.2,
  petal: (x, y, cx, cy) => { const l = Math.hypot(cx, cy), u = l < 0.1 ? 0 : cx / l, v = l < 0.1 ? 1 : cy / l; return ((x * u + y * v) / 0.34) ** 2 + ((x * v - y * u) / 0.19) ** 2 < 1; },
  eyes: (x, y, cx) => Math.hypot(Math.abs(x + cx) - 0.36, y) < 0.12,
  wave: (x, y, cx) => Math.abs(y - Math.sin((x + cx) * 7) * 0.12) < 0.11,
  leaf: (x, y) => Math.abs(x - y) / 0.17 + Math.abs(x + y) / 0.62 < 1,
  ring: (x, y, cx, cy) => Math.abs(Math.hypot(x + cx, y + cy) - Math.max(0.18, Math.hypot(cx, cy))) < 0.095,
  band: (_x, y) => Math.abs(y) < 0.09,
  star: (x, y) => { const l = Math.hypot(x, y), a = Math.atan2(y, x) - Math.PI / 2; return l < 0.19 + 0.17 * Math.max(0, Math.cos(a * 5)); },
  kabuto: (x, y) => (Math.abs(x) < 0.34 && y > -0.2 && y < 0.02) || (Math.abs(Math.hypot(x, y - 0.14) - 0.36) < 0.085 && y > 0.08) || Math.hypot(x, y - 0.14) < 0.1,
  koi: (x, y) => ((x - 0.08) / 0.4) ** 2 + (y / 0.2) ** 2 < 1 || (x < -0.26 && x > -0.56 && Math.abs(y) < -x - 0.22),
};
/** 部品が入る棒 */
export function cover(p: Part, at: number): number[] { const o = CELLS[at]!, s = CELLS.flatMap((c, i) => (IN[p](c.x - o.x, c.y - o.y, o.x, o.y) ? [i] : [])); return s.length ? s : [at]; }
export type Mirror = 'none' | 'pair' | 'six';
export const mirror = (m: Mirror, is: readonly number[]) => [...new Set(is.flatMap((i) => (m === 'six' ? six(i) : m === 'pair' ? [i, twin(i)] : [i])))];

/** 色を一つずらして配り直す。白と黒はそのまま残す */
const WHEEL: readonly Ink[] = ['red', 'yellow', 'green', 'blue', 'pink'];
export function dye(d: Design, step: number): Design { const f = (k: Ink): Ink => { const i = WHEEL.indexOf(k); return i < 0 ? k : WHEEL[(i + step) % WHEEL.length]!; }; return { ...d, cells: d.cells.map(f), rim: f(d.rim) }; }
/** おまかせ。六方か左右にそろえて、部品を二つ三つ置く */
export function chance(seed: number): Design {
  const r = dice(seed * 7 + 1), d = blank(), pick = <T>(a: readonly T[]) => a[Math.floor(r() * a.length)]!, inks = [...WHEEL].sort(() => r() - 0.5), round = r() < 0.65, m: Mirror = round ? 'six' : 'pair'; if (r() < 0.25) d.cells.fill(inks[3]!); d.rim = inks[0]!;
  const put = (p: Part, x: number, y: number, k: Ink) => mirror(m, cover(p, nearest(x, y))).forEach((i) => (d.cells[i] = k)); const a = Math.PI / 2 + Math.floor(r() * 2) * 0.5236; put(pick(round ? ['petal', 'dot', 'petal', 'leaf'] : ['wave', 'petal', 'dot', 'star']), Math.cos(a) * 0.5, Math.sin(a) * 0.5, inks[0]!); if (r() < 0.7) put(round ? 'dot' : pick(['band', 'dot', 'leaf']), Math.cos(a + 0.5236) * 0.78, Math.sin(a + 0.5236) * 0.78, inks[1]!); put('dot', 0, 0, inks[2]!); return d;
}
/** 手本からどれだけ離れたか。0 手本のまま、1 色だけ替えた、2 自分の柄 */
const owned = new WeakMap<Design, 0 | 1 | 2>();
export function own(d: Design): 0 | 1 | 2 { let o = owned.get(d); if (o === undefined) { o = apart(d); owned.set(d, o); } return o; }
function apart(d: Design): 0 | 1 | 2 {
  if (d.inlays?.length) return 2;
  let best: 0 | 1 | 2 = 2; for (const id of TEHON_IDS) { const t = TEHON[id]; const seen = new Map<Ink, Map<Ink, number>>(); t.cells.forEach((k, i) => { const m = seen.get(k) ?? new Map<Ink, number>(); m.set(d.cells[i]!, (m.get(d.cells[i]!) ?? 0) + 1); seen.set(k, m); }); let off = 0, same = 0; seen.forEach((m, k) => { const n = [...m.values()].reduce((a, b) => a + b, 0), top = Math.max(...m.values()); off += n - top; same += m.get(k) ?? 0; }); const kinds = new Set(d.cells).size; if (kinds < 2) return 0; if (t.cells.length - same < 4) return 0; if (off < 6) best = 1; } return best;
}
export const inksOf = (d: Design) => INKS.filter((k) => d.cells.includes(k));
