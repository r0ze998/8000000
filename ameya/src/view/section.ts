/** 断面。棒のどこで切っても、同じ規則から一枚を描く */
import { CELLS, RINGS, bent, from, type Design, type Ink, type Rod } from '../../core/kumi';
import { paint } from '../kit/stage';
import { HUE } from './room';

const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), RGB = Object.fromEntries(Object.entries(HUE).map(([k, v]) => [k, rgb(v)])) as Record<Ink, number[]>, KEY = new Map(CELLS.map((c, i) => [c.q * 100 + c.r, i])), K = RINGS + 0.62;
/** 断面の一点がどの棒か。六角の升目へ丸める */
export function cellAt(x: number, y: number): number { const r = (-y * K) / 0.8660254, q = x * K - r / 2, s = -q - r; let a = Math.round(q), b = Math.round(r); const c = Math.round(s), da = Math.abs(a - q), db = Math.abs(b - r), dc = Math.abs(c - s); if (da > db && da > dc) a = -b - c; else if (db > dc) b = -a - c; return KEY.get(a * 100 + b) ?? -1; }
export function draw(g: CanvasRenderingContext2D, n: number, d: Design, c: Rod | null, p: number) {
  const im = g.createImageData(n, n), rim = RGB[d.rim], white = RGB.white; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let R = 0, G = 0, B = 0, A = 0; for (let k = 0; k < 4; k++) { const x = ((i + (k & 1 ? 0.75 : 0.25)) / n) * 2 - 1, y = 1 - ((j + (k & 2 ? 0.75 : 0.25)) / n) * 2, l = Math.hypot(x, y); if (l > 1) continue; let q = rim; if (l < 0.885) { let u = x / 0.9, v = y / 0.9; if (c) [u, v] = from(c, p, u, v); u += Math.sin(v * 21 + 1) * 0.008 + Math.sin(v * 9) * 0.006; v += Math.sin(u * 19) * 0.008; const m = cellAt(u, v); q = m < 0 ? white : RGB[d.cells[m]!]; } const sh = 1 - 0.1 * l * l; R += q[0]! * sh; G += q[1]! * sh; B += q[2]! * sh; A++; } const o = (j * n + i) * 4; if (A) { im.data[o] = R / A; im.data[o + 1] = G / A; im.data[o + 2] = B / A; im.data[o + 3] = A * 63.75; } } g.putImageData(im, 0, 0);
  if (c && c.cracks > 0.2) { g.globalCompositeOperation = 'source-atop'; g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = n / 90; for (let k = 0; k < Math.min(7, c.cracks * 2); k++) { const a = p * 31 + k * 2.1; let x = n / 2 + Math.cos(a) * n / 2, y = n / 2 + Math.sin(a) * n / 2; g.beginPath(); g.moveTo(x, y); for (let m = 0; m < 5; m++) { x += -Math.cos(a + Math.sin(m * 9 + k) * 1.2) * n * 0.09; y += -Math.sin(a + Math.sin(m * 9 + k) * 1.2) * n * 0.09; g.lineTo(x, y); } g.stroke(); } g.globalCompositeOperation = 'source-over'; }
}
export const sectionTex = (d: Design, c: Rod | null, p: number, n = 256) => paint(n, n, (g) => { g.fillStyle = HUE[d.rim]; g.fillRect(0, 0, n, n); const t = document.createElement('canvas'); t.width = t.height = n; draw(t.getContext('2d')!, n, d, c, p); g.drawImage(t, 0, 0); });
export { bent };
