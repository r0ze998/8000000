/** 器の絵柄。どれも一度だけ描いて、塗りの計算から何度も読む */
import { clamp01 } from './noise';
import { Ink, LEAF, curl, flow, oval, put, ring, type Dot } from './ink';

const TAU = Math.PI * 2;
/** 種を固定した乱数 */
export const dice = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const once = <T,>(f: () => T) => { let v: T | undefined; return () => (v ??= f()); };

/** 志野の鉄絵。籬（まがき）と、風になびく草。紙は 一周 3.9 × 高さ 1.33 */
export const shinoArt = once(() => {
  const g = new Ink(3.9, 1.33, 262, true), r = dice(5);
  for (const [x0, n, big] of [[2.55, 9, 1], [0.55, 7, 0.85], [1.45, 5, 0.6]] as const) for (let i = 0; i < n; i++) { // 草むら
    const x = x0 + (i - n / 2) * 0.045 + r() * 0.03, y = 0.56 + r() * 0.03, h = (0.42 + r() * 0.36) * big, lean = ((i - n / 2) / n) * 0.5 + 0.1 + r() * 0.08; g.stroke(flow([[x, y], [x + lean * h * 0.25, y + h * 0.55], [x + lean * h * 1.25, y + h]], 9), (t) => 0.02 * (1 - t) ** 0.7 + 0.0025, 1, 0.35, i * 3 + x0);
    if (i % 3 === 1) for (let k = 0; k < 5; k++) g.stroke(put([[0, 0], [0.05, 0.012]], x + lean * h * (1.0 + k * 0.06), y + h * (0.86 + k * 0.045), big, 0.9 - k * 0.1), (t) => 0.008 * (1 - t) + 0.002, 0.9); // 穂
  }
  for (const x0 of [3.25, 1.95]) { // 籬
    for (let i = 0; i < 5; i++) { const x = x0 + i * 0.1; g.stroke(flow([[x, 0.58], [x + 0.012 * (r() - 0.5), 0.78], [x + 0.03 * (r() - 0.5), 0.99 + 0.05 * r()]], 6), (t) => 0.013 - 0.005 * t, 0.9, 0.45, i + x0 * 7); }
    for (const y of [0.7, 0.86]) g.stroke(flow([[x0 - 0.07, y], [x0 + 0.2, y + 0.02], [x0 + 0.48, y - 0.012]], 6), 0.011, 0.9, 0.5, y * 40);
  }
  return g;
});
/** 染付。線は濃く、だみは淡く。紙は見込みを真上から見た 2 × 2 */
export const imariArt = once(() => {
  const line = new Ink(2, 2, 430), wash = new Ink(2, 2, 256), r = dice(12);
  // 重なる波。背に濃みを差し、波頭は爪のように巻く
  for (let j = 0; j < 5; j++) {
    const y0 = 1.14 + j * 0.125, top = (x: number) => { const u = x * 1.55 + j * 0.37, f = u - Math.floor(u); return y0 - 0.085 * Math.max(0, Math.sin(Math.PI * f ** 1.7)) ** 1.4; }, xs = Array.from({ length: 101 }, (_, i) => 0.3 + i * 0.014);
    wash.fill([...xs.map((x) => [x, top(x)] as const), ...[...xs].reverse().map((x) => [x, top(x) + 0.1] as const)], (x, y) => 0.95 * clamp01(1 - (y - top(x)) / 0.1) * (0.55 + 0.45 * Math.sin(x * 23 + j) ** 2)); line.stroke(xs.map((x) => [x, top(x)] as const), (t) => 0.0062 + 0.0034 * Math.sin(t * 40 + j) ** 2, 1);
    for (const [d, w] of [[0.024, 0.003], [0.044, 0.0026], [0.066, 0.0022]] as const) for (let k = 0; k < 4; k++) { const q = xs.slice(4 + k * 25 + j * 2, 22 + k * 25 + j * 2 - Math.round(d * 90)); if (q.length > 2) line.stroke(q.map((x) => [x, top(x) + d] as const), (t) => w * Math.sin(Math.PI * t) + 0.0012, 0.9); }
    for (let i = 0; i < 4; i++) { // 波頭。爪を立てて巻き、飛沫を飛ばす
      const x = (i + 0.665 - j * 0.37 + 1) / 1.55 - 0.1, y = top(x); if (x < 0.36 || x > 1.62) continue; const c = curl(x + 0.05, y - 0.006, 0.05, Math.PI, 1.15); wash.fill(c.slice(0, 18), 0.25); line.stroke(c, (t) => 0.0058 * (1 - 0.5 * t), 1); for (let k = 0; k < 4; k++) { const a = -1.9 + k * 0.62; line.stroke(curl(x + 0.05 + Math.cos(a) * 0.063, y - 0.006 + Math.sin(a) * 0.063, 0.017, a + Math.PI, 0.8, 9), 0.0032, 1); } for (let k = 0; k < 6; k++) line.dot(x + 0.03 + r() * 0.15, y - 0.075 - r() * 0.06, 0.0035 + r() * 0.003, 1);
    }
  }
  // 千鳥
  const body = ring([[-0.55, 0.1], [-0.28, 0.38], [0.22, 0.4], [0.62, 0.14], [0.88, -0.2], [0.76, -0.48], [0.5, -0.48], [0.24, -0.24], [-0.2, -0.12]]), far = ring([[0.02, -0.12], [0.02, -0.62], [0.2, -1.12], [0.34, -0.66], [0.32, -0.16]]), near = ring([[-0.3, -0.04], [-0.52, -0.46], [-0.98, -0.94], [-0.4, -0.78], [0.0, -0.44], [0.14, -0.06]]), tail = ring([[-0.45, 0.06], [-0.78, 0.0], [-1.12, 0.02], [-1.08, 0.18], [-0.8, 0.22], [-0.46, 0.2]]);
  for (const [px, pz, k, turn] of [[-0.36, -0.17, 1, 0.1], [-0.1, -0.4, 0.85, -0.15], [0.17, -0.22, 1.12, 0.05], [0.4, -0.36, 0.72, -0.25], [-0.42, -0.42, 0.62, 0], [0.47, -0.08, 0.56, 0.2]] as const) {
    const q = 0.112 * k, x = 1 + px, y = 1 + pz, at = (p: readonly Dot[]) => put(p, x, y, q, turn), w = 0.0042 * (0.7 + 0.4 * k); for (const [p, tone] of [[far, 0.42], [tail, 0.72], [near, 0.85], [body, 0.3]] as const) { wash.fill(at(p), (_u, v) => tone * (0.75 + 0.5 * Math.max(0, (y - v) / q))); line.stroke([...at(p), at(p)[0]!], w, 1); }
    for (let i = 0; i < 4; i++) line.stroke(at(flow([[-0.22 + i * 0.07, -0.14], [-0.4 + i * 0.12, -0.46], [-0.72 + i * 0.17, -0.76 + i * 0.03]], 4)), w * 0.5, 0.95); for (let i = 0; i < 3; i++) line.stroke(at([[-0.56, 0.06 + i * 0.05], [-1.02, 0.05 + i * 0.045]]), w * 0.5, 0.9);
    line.stroke(at([[0.84, -0.29], [1.08, -0.22], [0.84, -0.2]]), w * 0.9, 1); line.dot(...at([[0.68, -0.31]])[0]!, q * 0.055, 1); line.stroke(at([[0.05, 0.28], [-0.05, 0.44], [-0.16, 0.45]]), w * 0.6, 0.9); line.stroke(at([[0.16, 0.28], [0.08, 0.46], [-0.03, 0.48]]), w * 0.6, 0.9);
  }
  // 空の霞
  for (const [x, y, l] of [[0.62, 0.5, 0.3], [1.12, 0.4, 0.34], [1.3, 0.62, 0.2]] as const) for (let i = 0; i < 3; i++) line.stroke(flow([[x + i * 0.03, y + i * 0.016], [x + l / 2, y + i * 0.016 - 0.006], [x + l - i * 0.05, y + i * 0.016]], 5), (t) => 0.002 * Math.sin(Math.PI * t) + 0.0012, 0.55);
  return { line, wash };
});
/** 裏の唐草。紙は 一周 5 × 高さ 1.1 */
export const vineArt = once(() => {
  const g = new Ink(5, 1.1, 205, true), n = 10, mid = 0.85;
  for (let i = 0; i < n; i++) { const x = (i / n) * 5, l = 5 / n, s = i & 1 ? 1 : -1; g.stroke(flow([[x, mid], [x + l * 0.5, mid + s * 0.07], [x + l, mid]], 10), 0.0065, 1); const c = curl(x + l * 0.52, mid - s * 0.012, 0.062, s * 1.5, -s * 1.3); g.stroke(c, (t) => 0.0065 * (1 - 0.4 * t), 1); g.dot(...c[c.length - 1]!, 0.011, 1); for (const [dx, a] of [[0.2, 0.9], [0.8, 0.5], [0.95, 1.2]] as const) g.fill(put(LEAF, x + l * dx, mid + s * 0.05 * Math.sin(Math.PI * dx), 0.07, s * a), 0.85); }
  return g;
});
/** 備前の窯変。灰の玉だれ・緋襷・石はぜ。紙は 一周 2.6 × 高さ 2 */
export const bizenArt = once(() => {
  const drip = new Ink(2.6, 2, 200, true), straw = new Ink(2.6, 2, 160, true), burst = new Ink(2.6, 2, 300, true), stone = new Ink(2.6, 2, 200, true), r = dice(31);
  for (let i = 0; i < 34; i++) { const x = r() * 2.6, y = 1.44 + r() * 0.12, l = 0.04 + r() ** 3 * 0.75, w = 0.4 + r() * 0.8, k = 0.45 + 0.55 * r(), b = 0.05 * (r() - 0.5); drip.stroke(flow([[x, y + 0.1], [x + b, y - l * 0.35], [x + b * 0.4 + 0.02 * (r() - 0.5), y - l * 0.7], [x + b * 1.3, y - l]], 7), (t) => w * (0.012 * (1 - t) + 0.006 + 0.011 * Math.max(0, t - 0.86) * 7), k); }
  for (const [x, y, a, l, w] of [[1.55, 0.3, 1.2, 1.1, 0.02], [1.9, 0.28, 1.9, 1.0, 0.028], [2.2, 0.35, 1.35, 0.95, 0.016], [1.75, 0.9, 0.12, 0.9, 0.018], [0.5, 0.3, 1.45, 1.1, 0.026], [0.8, 0.4, 1.75, 0.9, 0.016], [0.2, 0.75, -0.1, 0.8, 0.02]] as const) straw.stroke(flow([[x, y], [x + Math.cos(a) * l * 0.5 + 0.05, y + Math.sin(a) * l * 0.5], [x + Math.cos(a) * l, y + Math.sin(a) * l]], 9), (t) => w * (0.7 + 0.5 * Math.sin(t * 9 + x)), 1, 0.7, x * 5);
  for (let i = 0; i < 12; i++) { const x = r() * 2.6, y = 0.45 + r() * 0.9, q = 0.005 + r() ** 2 * 0.014, n = 2 + Math.floor(r() * 2); stone.fill(oval(x, y, q * 1.2, q * 0.8, r() * 3, 7), 1); for (let k = 0; k < n; k++) { const a = (k / n) * TAU + r() * 0.9, l = q * (1.6 + r() * 1.6); burst.stroke([[x + Math.cos(a) * q, y + Math.sin(a) * q], [x + Math.cos(a + 0.2) * l * 0.6, y + Math.sin(a + 0.2) * l * 0.6], [x + Math.cos(a) * l, y + Math.sin(a) * l]], (t) => 0.003 * (1 - t) + 0.0008, 0.9); } }
  return { drip, straw, burst, stone };
});
/** 仁清風の藤。紙は 一周 3.75 × 高さ 1.25 */
export const fujiArt = once(() => {
  const mk = () => new Ink(3.75, 1.25, 300, true), stem = mk(), leaf = mk(), petal = mk(), pale = mk(), gold = mk(), mist = mk(), r = dice(77);
  const N = 8;
  for (let i = 0; i < N; i++) { // 口縁のすぐ下を、蔓がよじれて這う
    const x = (i / N) * 3.75, l = 3.75 / N; stem.stroke(flow([[x, 1.09], [x + l * 0.3, 1.125], [x + l * 0.65, 1.075], [x + l, 1.09]], 8), (t) => 0.012 + 0.005 * Math.sin(t * 9 + i), 1, 0.3, i); stem.stroke(flow([[x, 1.11], [x + l * 0.4, 1.07], [x + l * 0.75, 1.115], [x + l, 1.11]], 8), 0.006, 1); stem.stroke(curl(x + l * 0.82, 1.045, 0.026, 1.2, 1.4), 0.003, 1);
    for (const [dx, a, k] of [[0.12, -2.25, 1], [0.3, -0.8, 0.9], [0.62, -2.6, 0.8]] as const) { // 羽のように並ぶ葉
      const bx = x + l * dx, by = 1.1, L = 0.21 * k, ax = flow([[bx, by], [bx + Math.cos(a) * L * 0.5, by + Math.sin(a) * L * 0.5 + 0.018], [bx + Math.cos(a + 0.2) * L, by + Math.sin(a + 0.2) * L]], 6); stem.stroke(ax, 0.0025, 1);
      for (let j = 0; j < 7; j++) { const at = ax[Math.min(ax.length - 1, 2 + (j >> 1) * 3)]!, side = j === 6 ? 0 : j & 1 ? 1 : -1, e = j === 6 ? ax[ax.length - 1]! : at, p = put(LEAF, e[0], e[1], 0.075 * k, a + side * 0.95), tip = p[4]!; leaf.fill(p, 0.7 + 0.3 * r()); gold.stroke([e, tip], 0.0016, 0.9); gold.stroke([...p, p[0]!], 0.0016, 0.9); }
    }
    const cx = x + l * 0.5, len = 0.34 + 0.17 * Math.abs(Math.sin(i * 2.7)), y0 = 1.06; stem.stroke([[cx, y0 + 0.02], [cx + 0.01, y0 - len]], 0.0028, 0.9);
    for (let j = 0; j < 11; j++) { // 房。下ほど小さく、つぼみになる
      const v = j / 11, w = 0.092 * (1 - v) ** 0.75, m = v > 0.8 ? 1 : v > 0.55 ? 2 : 3; for (let k = 0; k < m; k++) {
        const x2 = cx + (m === 1 ? 0 : (k / (m - 1) - 0.5) * 2 * w) + 0.012 * (r() - 0.5) + 0.01 * v, y2 = y0 - 0.02 - v * len - (k & 1) * 0.012, q = 0.03 * (1 - 0.5 * v), t = 0.3 * (r() - 0.5);
        if (v > 0.8) { petal.fill(oval(x2, y2, q * 0.6, q, t, 10), 0.9); gold.stroke([...oval(x2, y2, q * 0.6, q, t, 10), oval(x2, y2, q * 0.6, q, t, 10)[0]!], 0.0014, 0.8); continue; }
        const up = oval(x2, y2 + q * 0.42, q * 1.02, q * 0.6, t), dn = oval(x2, y2 - q * 0.45, q * 0.62, q * 0.66, t); pale.fill(up, 0.65 + 0.35 * r()); petal.fill(dn, 0.7 + 0.3 * r()); for (const o of [up, dn]) gold.stroke([...o, o[0]!], 0.0014, 0.85); gold.dot(x2, y2 + q * 0.2, q * 0.13, 1);
      }
    }
  }
  // 金の霞と、散らした砂子
  for (const [x, y, l] of [[0.1, 0.54, 0.75], [1.3, 0.6, 0.9], [2.5, 0.52, 0.8], [2.0, 0.49, 0.45], [3.35, 0.61, 0.35]] as const) { mist.stroke([[x, y], [x + l, y]], 0.021, 1); mist.stroke([[x + l * 0.25, y - 0.032], [x + l * 0.8, y - 0.032]], 0.015, 1); } for (let i = 0; i < 240; i++) mist.dot(r() * 3.75, 0.47 + (r() + r()) * 0.12, 0.002 + r() * 0.004, 0.9);
  return { stem, leaf, petal, pale, gold, mist };
});
/** 銹絵の梅。紙は真上から見た 2 × 2 */
export const umeArt = once(() => {
  const ink = new Ink(2, 2, 400), white = new Ink(2, 2, 256), r = dice(9), at = (x: number, z: number): Dot => [x + 1, z + 1];
  const twig = (p: readonly Dot[], a: number, b: number, dry: number, seed: number) => ink.stroke(flow(p.map(([x, z]) => at(x, z)), 9), (t) => (a + (b - a) * t) * (0.8 + 0.35 * Math.sin(t * 17 + seed) ** 2), 0.95, dry, seed);
  twig([[-0.76, 0.5], [-0.5, 0.34], [-0.38, 0.17], [-0.2, 0.13], [0.0, 0.1], [0.2, 0.0]], 0.05, 0.026, 0.75, 3); twig([[0.2, 0.0], [0.36, -0.08], [0.48, -0.24], [0.64, -0.36]], 0.024, 0.006, 0.6, 5); twig([[-0.24, 0.13], [-0.3, -0.06], [-0.25, -0.24], [-0.32, -0.5]], 0.02, 0.005, 0.5, 8); twig([[0.1, 0.05], [0.1, -0.14], [0.17, -0.3], [0.16, -0.54]], 0.014, 0.004, 0.4, 11); twig([[-0.5, 0.34], [-0.6, 0.16], [-0.58, 0.0], [-0.66, -0.16]], 0.015, 0.004, 0.4, 14); twig([[-0.02, 0.1], [0.16, 0.24], [0.36, 0.26], [0.5, 0.36]], 0.015, 0.004, 0.5, 17); twig([[0.42, -0.14], [0.56, -0.1], [0.68, -0.14]], 0.008, 0.003, 0.3, 19);
  for (let i = 0; i < 26; i++) { const t = r(); ink.dot(1 - 0.72 + t * 0.9 + (r() - 0.5) * 0.07, 1 + 0.46 - t * 0.44 + (r() - 0.5) * 0.09, 0.005 + r() * 0.007, 0.9); } // 苔点
  for (const [x, z, q, turn] of [[-0.31, -0.3, 0.085, 0.3], [0.16, -0.3, 0.1, 1], [0.44, -0.2, 0.082, 2], [-0.02, 0, 0.092, 0.6], [-0.58, 0.06, 0.075, 1.5], [0.34, 0.27, 0.07, 0.1]] as const) {
    for (let k = 0; k < 5; k++) { const a = turn + (k / 5) * TAU, [cx, cz] = at(x + Math.cos(a) * q * 0.56, z + Math.sin(a) * q * 0.56), p = oval(cx, cz, q * 0.44, q * 0.4, a, 14); white.fill(p, 0.95); ink.stroke(p.slice(9).concat(p.slice(0, 6)), (t) => 0.0035 + 0.007 * Math.sin(Math.PI * t), 1, 0.25, k + x * 9); }
    for (let k = 0; k < 9; k++) { const a = turn + 0.3 + (k / 9) * TAU, l = q * (0.4 + 0.18 * r()); ink.stroke([at(x + Math.cos(a) * q * 0.1, z + Math.sin(a) * q * 0.1), at(x + Math.cos(a) * l, z + Math.sin(a) * l)], 0.0022, 0.85); ink.dot(...at(x + Math.cos(a) * l, z + Math.sin(a) * l), 0.0055, 0.95); } ink.dot(...at(x, z), q * 0.09, 0.95);
  }
  for (const [x, z, big] of [[0.66, -0.38, 0.046], [-0.32, -0.52, 0.04], [0.16, -0.56, 0.038], [-0.66, -0.18, 0.04], [0.69, -0.14, 0.032], [0.52, 0.38, 0.04], [-0.21, -0.17, 0.034], [-0.36, -0.44, 0.03], [0.57, -0.3, 0.034]] as const) { const q = big * 0.66, p = oval(...at(x, z), q, q * 0.92, 0, 12); white.fill(p, 0.95); ink.stroke([...p, p[0]!], (t) => 0.004 + 0.005 * t, 1); ink.fill(oval(...at(x, z + q * 0.5), q * 0.95, q * 0.6, 0, 12), 0.95); ink.stroke([at(x, z - q * 0.9), at(x + q * 0.2, z)], 0.002, 0.8); }
  return { ink, white };
});
/** 古銅の帯。饕餮（とうてつ）の顔と、地を埋める雷文、首の蕉葉。紙は 一周 2.76 × 高さ 2.29 */
export const bronzeArt = once(() => {
  const face = new Ink(2.76, 2.29, 300, true), fret = new Ink(2.76, 2.29, 380, true), Y = 1.045, F = 3, L = 2.76 / F;
  const square = (x: number, y: number, k: number, flip: number) => fret.stroke(put([[-1, -1], [1, -1], [1, 1], [-0.62, 1], [-0.62, -0.42], [0.5, -0.42], [0.5, 0.5], [-0.12, 0.5], [-0.12, 0.08]], x, y, k, 0, flip), 0.0052, 1);
  for (let i = 0; i < 46; i++) for (let j = 0; j < 6; j++) square((i + 0.5) * 0.06, Y - 0.165 + j * 0.066, 0.026, (i + j) & 1 ? 1 : -1);
  for (let f = 0; f < F; f++) { const c = (f + 0.25) * L; for (const m of [1, -1]) { const p = (q: readonly Dot[]) => q.map(([x, y]) => [c + m * x, Y + y] as const), s = (q: readonly Dot[], w: number, n = 7) => face.stroke(p(flow(q, n)), w, 1);
    face.fill(p(oval(0.115, 0.03, 0.05, 0.036, 0.2)), 1); s([[0.05, 0.02], [0.115, 0.082], [0.2, 0.05], [0.18, 0.0], [0.09, -0.018], [0.05, 0.02]], 0.009); // 目
    s([[0.03, 0.09], [0.08, 0.155], [0.18, 0.165], [0.235, 0.12], [0.2, 0.09], [0.165, 0.115]], 0.016); // 角
    s([[0.02, -0.075], [0.07, -0.05], [0.13, -0.075], [0.16, -0.13], [0.115, -0.155], [0.09, -0.125]], 0.013); s([[0.02, -0.12], [0.05, -0.15]], 0.01, 3); // 口と牙
    s([[0.23, 0.03], [0.3, 0.07], [0.385, 0.06], [0.41, 0.0], [0.36, -0.03], [0.33, 0.005]], 0.015); s([[0.2, -0.06], [0.27, -0.05], [0.33, -0.09], [0.31, -0.145], [0.265, -0.135]], 0.013); s([[0.29, 0.155], [0.36, 0.165], [0.42, 0.14]], 0.011); s([[0.38, -0.1], [0.42, -0.13], [0.43, -0.165]], 0.01); }
    face.stroke([[c, Y + 0.16], [c, Y - 0.17]], (t) => 0.012 + 0.012 * Math.max(0, t - 0.4), 1); face.stroke([[c + L / 2, Y + 0.17], [c + L / 2, Y - 0.17]], 0.008, 1); }
  const n = 10; for (let i = 0; i < n; i++) { const x = ((i + 0.5) / n) * 2.76, h = 0.34, y = 1.42, w = 0.118; for (const [k, lw] of [[1, 0.009], [0.66, 0.006]] as const) for (const m of [1, -1]) face.stroke(flow([[x + m * w * k, y], [x + m * w * k * 0.86, y + h * 0.42 * k], [x + m * w * k * 0.3, y + h * 0.8 * k], [x, y + h * k]], 6), lw, 1); square(x, y + 0.055, 0.03, 1); face.stroke([[x, y + 0.1], [x, y + 0.2]], 0.005, 1); }
  for (let i = 0; i < 30; i++) { const x = ((i + 0.5) / 30) * 2.76; face.stroke([...oval(x, 0.72, 0.026, 0.017), [x + 0.026, 0.72]], 0.006, 1); face.dot(x, 0.72, 0.007, 1); } // 裾の円文
  return { face, fret };
});
