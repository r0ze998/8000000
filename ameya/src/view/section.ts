/** 断面。棒のどこで切っても、同じ規則から一枚を描く */
import { CELLS, INKS, NEAR, RINGS, cellAt, from, wide, type Design, type Ink, type Rod } from '../core/kumi';
import { paint } from './kit/stage';
import { HUE } from './room';

const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), RGB = Object.fromEntries(Object.entries(HUE).map(([k, v]) => [k, rgb(v)])) as Record<Ink, number[]>;
const IDX = Object.fromEntries(INKS.map((k, i) => [k, i])) as Record<Ink, number>, PAL = INKS.map((k) => RGB[k]), S2 = ((RINGS + 0.62) / 0.6) ** 2;
/** まわりが同じ色だけの棒は、境を調べなくてよい */
const plainly = (cells: readonly Ink[]) => cells.map((k, i) => NEAR[i]!.every((j) => cells[j] === k)), calm = new WeakMap<readonly Ink[], boolean[]>();
/** 隣の棒と溶け合った色。六角の角が取れ、本物の飴のように丸い境になる */
function melt(cells: readonly Ink[], x: number, y: number): Ink { const m = cellAt(x, y); if (m < 0) return 'white'; let q = calm.get(cells); if (!q) { q = plainly(cells); calm.set(cells, q); } const mine = cells[m]!; if (q[m]) return mine; const w = [0, 0, 0, 0, 0, 0, 0], put = (j: number) => { const c = CELLS[j]!, d = ((c.x - x) ** 2 + (c.y - y) ** 2) * S2; w[IDX[cells[j]!]]! += Math.exp(-d); }; put(m); for (const j of NEAR[m]!) put(j); let b = 0; for (let k = 1; k < 7; k++) if (w[k]! > w[b]!) b = k; return INKS[b]!; }
const soft = (d: Design, x: number, y: number): Ink => { if (d.inlays) for (const g of d.inlays) { const c = CELLS[g.at]!, R = wide(g.r), u = (x - c.x) / R, v = (y - c.y) / R, l = Math.hypot(u, v); if (l <= 1) return l > 0.84 ? g.d.rim : melt(g.d.cells, u / 0.86, v / 0.86); } return melt(d.cells, x, y); };
export function draw(g: CanvasRenderingContext2D, n: number, d: Design, c: Rod | null, p: number) {
  const im = g.createImageData(n, n), D = im.data, at = (i: number, j: number): number => { const x = (i / n) * 2 - 1, y = 1 - (j / n) * 2, l = Math.hypot(x, y); if (l > 1) return 7; if (l >= 0.885) return IDX[d.rim]; let u = x / 0.9, v = y / 0.9; if (c) [u, v] = from(c, p, u, v); u += Math.sin(v * 21 + 1) * 0.008 + Math.sin(v * 9) * 0.006; v += Math.sin(u * 19) * 0.008; return IDX[soft(d, u, v)]; };
  /* 一度ざっと描き、色の変わる所だけを細かく描き直す */
  const ks = new Uint8Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) ks[j * n + i] = at(i + 0.5, j + 0.5);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const o = j * n + i, k = ks[o]!, edge = i && j && i < n - 1 && j < n - 1 && (ks[o - 1] !== k || ks[o + 1] !== k || ks[o - n] !== k || ks[o + n] !== k), l = Math.hypot(((i + 0.5) / n) * 2 - 1, ((j + 0.5) / n) * 2 - 1), sh = 1 - 0.1 * l * l; let R = 0, G = 0, B = 0, A = 0; if (!edge) { if (k < 7) { [R, G, B] = PAL[k] as [number, number, number]; A = 1; } } else for (let s = 0; s < 4; s++) { const q = at(i + (s & 1 ? 0.75 : 0.25), j + (s & 2 ? 0.75 : 0.25)); if (q < 7) { const e = PAL[q]!; R += e[0]!; G += e[1]!; B += e[2]!; A++; } } if (A) { D[o * 4] = (R / A) * sh; D[o * 4 + 1] = (G / A) * sh; D[o * 4 + 2] = (B / A) * sh; D[o * 4 + 3] = edge ? A * 63.75 : 255; } } g.putImageData(im, 0, 0);
  if (c) crack(g, n, p, c.cracks);
}
/** 冷めてから引いた時の、白いひび */
export function crack(g: CanvasRenderingContext2D, n: number, p: number, cracks: number) { if (cracks <= 0.2) return; g.globalCompositeOperation = 'source-atop'; g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = n / 90; for (let k = 0; k < Math.min(7, cracks * 2); k++) { const a = p * 31 + k * 2.1; let x = n / 2 + Math.cos(a) * n / 2, y = n / 2 + Math.sin(a) * n / 2; g.beginPath(); g.moveTo(x, y); for (let m = 0; m < 5; m++) { x += -Math.cos(a + Math.sin(m * 9 + k) * 1.2) * n * 0.09; y += -Math.sin(a + Math.sin(m * 9 + k) * 1.2) * n * 0.09; g.lineTo(x, y); } g.stroke(); } g.globalCompositeOperation = 'source-over'; }
export const sectionTex = (d: Design, c: Rod | null, p: number, n = 256) => paint(n, n, (g) => { g.fillStyle = HUE[d.rim]; g.fillRect(0, 0, n, n); const t = document.createElement('canvas'); t.width = t.height = n; draw(t.getContext('2d')!, n, d, c, p); g.drawImage(t, 0, 0); });
