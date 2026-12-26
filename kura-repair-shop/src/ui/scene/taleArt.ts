/** 金継ぎの話の、丸窓の外に置く絵。東山と塔、竹藪、青もみじの枝。どれも、その場で描く */
import type * as THREE from 'three';
import { roll } from './kit';
import { board, canvasTex } from './textures';

/** 遠い山並みと、五重塔。白い影絵にして、色は時刻に合わせて後から差す */
export const hills = (): THREE.CanvasTexture => canvasTex(board(2048, 768, (g) => {
  const ridge = (y0: number, h: number, a: number, s: number) => { g.fillStyle = `rgba(${s},${s},${s},${a})`; g.beginPath(); g.moveTo(0, 768); for (let x = 0; x <= 2048; x += 6) g.lineTo(x, y0 - h * (0.5 * Math.sin(x * 0.0021 + s) + 0.3 * Math.sin(x * 0.0057 + s * 2) + 0.07 * Math.sin(x * 0.021)) + 3 * Math.sin(x * 0.19) * Math.sin(x * 0.047)); g.lineTo(2048, 768); g.fill(); };
  ridge(330, 90, 1, 176); ridge(430, 70, 1, 120);
  // 塔。下の層ほど広く、軒先が反る
  const x = 1080, foot = 500, w0 = 74, h = 62; g.fillStyle = '#4a4a4a'; for (let i = 0; i < 5; i++) { const w = w0 * (1 - i * 0.105), y = foot - i * h; g.fillRect(x - w * 0.5, y - h * 0.62, w, h * 0.7); g.beginPath(); g.moveTo(x - w * 1.18, y - h * 0.46); g.quadraticCurveTo(x - w * 0.7, y - h * 0.62, x - w * 0.46, y - h); g.lineTo(x + w * 0.46, y - h); g.quadraticCurveTo(x + w * 0.7, y - h * 0.62, x + w * 1.18, y - h * 0.46); g.quadraticCurveTo(x, y - h * 0.56, x - w * 1.18, y - h * 0.46); g.fill(); }
  g.fillRect(x - 2.4, foot - 5 * h - 104, 4.8, 110); for (let i = 0; i < 9; i++) { const r = 9 - i * 0.6; g.fillRect(x - r, foot - 5 * h - 24 - i * 7.4, r * 2, 2.6); } g.beginPath(); g.arc(x, foot - 5 * h - 104, 4, 0, 7); g.fill();
  ridge(560, 34, 1, 52); const r = roll(4); g.fillStyle = '#343434'; for (let i = 0; i < 150; i++) { const q = r() * 2048, s = 14 + r() * 26; g.beginPath(); g.ellipse(q, 580 - 10 * Math.sin(q * 0.004), s, s * 0.8, 0, 0, 7); g.fill(); }
}));
/** 竹藪。節のある幹と、先の垂れた葉の房 */
/** gap は、まん中に空ける幅の割合。山と塔を覗かせる */
export const bamboo = (seed: number, gap: number): THREE.CanvasTexture => canvasTex(board(1536, 1024, (g) => {
  const r = roll(seed), leaf = (x: number, y: number, a: number, l: number) => { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * 0.34, -l * 0.1, l, 0); g.quadraticCurveTo(l * 0.34, l * 0.1, 0, 0); g.fill(); g.restore(); };
  const n = 22, stems = Array.from({ length: n }, (_, i) => ({ x: ((i + 0.2 + r() * 0.6) / n) * 1536, w: 7 + r() * 12, lean: (r() - 0.5) * 190, tone: 0.45 + 0.55 * r() })).filter((s) => Math.abs((s.x + s.lean * 0.3) / 1536 - 0.55) > gap / 2).sort((a, b) => a.tone - b.tone);
  for (const s of stems) {
    const at = (t: number): [number, number] => [s.x + s.lean * t * t, 1024 - t * 1090], c = Math.round(255 * s.tone);
    for (let i = 0, t = 0; t < 1; i++) { const d = 0.055 + 0.05 * Math.sin(Math.PI * t), [x0, y0] = at(t), [x1, y1] = at(Math.min(1.02, t + d)), w = s.w * (1 - 0.55 * t); const k = g.createLinearGradient(x0 - w / 2, 0, x0 + w / 2, 0); k.addColorStop(0, `rgb(${c * 0.35},${c * 0.35},${c * 0.35})`); k.addColorStop(0.3, `rgb(${c},${c},${c})`); k.addColorStop(1, `rgb(${c * 0.28},${c * 0.28},${c * 0.28})`); g.fillStyle = k; g.beginPath(); g.moveTo(x0 - w / 2, y0); g.lineTo(x1 - w / 2, y1 + 1.5); g.lineTo(x1 + w / 2, y1 + 1.5); g.lineTo(x0 + w / 2, y0); g.fill(); g.fillStyle = `rgb(${c * 0.2},${c * 0.2},${c * 0.2})`; g.fillRect(x1 - w * 0.62, y1 - 1, w * 1.24, 2.4);
      if (t > 0.3) for (let b = 0; b < 2; b++) { if (r() < 0.35) continue; const dir = r() > 0.5 ? 1 : -1, len = 40 + r() * 170, bx = x1 + dir * len, dip = r() * 0.9 - 0.45, by = y1 - len * dip; g.strokeStyle = `rgb(${c * 0.5},${c * 0.5},${c * 0.5})`; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x1, y1); g.quadraticCurveTo(x1 + dir * len * 0.5, y1 - len * (0.2 + dip * 0.5), bx, by); g.stroke(); for (let q = 0; q < 9; q++) { const u = 0.35 + 0.65 * r(), e = c * (0.35 + 0.65 * r()); g.fillStyle = `rgb(${e},${e},${e})`; leaf(x1 + dir * len * u + (r() - 0.5) * 14, y1 - len * dip * u + (r() - 0.5) * 34, (dir > 0 ? 0 : Math.PI) + dir * (0.5 + r() * 0.9), 26 + r() * 34); } }
      t += d; }
  }
}));
/** 青もみじの枝。窓の右上から差しかける。床に影も落とす */
export const maple = (): THREE.CanvasTexture => canvasTex(board(1024, 768, (g) => {
  const r = roll(12), leaf = (x: number, y: number, s: number, a: number, squash: number, tone: number) => { g.save(); g.translate(x, y); g.rotate(a); g.scale(1, squash); const c = Math.round(tone * 255); g.fillStyle = `rgb(${c},${c},${c})`; g.beginPath(); g.moveTo(0, -s * 0.2); for (let i = 0; i < 7; i++) { const q = -2.25 + i * 0.75, l = s * (1 - 0.12 * Math.abs(i - 3) ** 1.5), p = (e: number, k: number): [number, number] => [Math.sin(q + e) * l * k, Math.cos(q + e) * l * k]; g.lineTo(...p(-0.13, 0.5)); g.lineTo(...p(0, 1)); g.lineTo(...p(0.13, 0.5)); if (i < 6) g.lineTo(Math.sin(q + 0.375) * s * 0.24, Math.cos(q + 0.375) * s * 0.24); } g.closePath(); g.fill(); g.strokeStyle = `rgba(${c * 0.5},${c * 0.5},${c * 0.5},.7)`; g.lineWidth = 1; g.beginPath(); for (let i = 1; i < 6; i++) { const q = -2.25 + i * 0.75; g.moveTo(0, 0); g.lineTo(Math.sin(q) * s * 0.75, Math.cos(q) * s * 0.75); } g.moveTo(0, -s * 0.2); g.lineTo(0, -s * 0.62); g.stroke(); g.restore(); };
  const grow = (x: number, y: number, a: number, l: number, w: number, n: number) => { const bx = x + Math.cos(a) * l, by = y + Math.sin(a) * l; g.strokeStyle = '#3c3c3c'; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a - 0.2) * l * 0.5, y + Math.sin(a - 0.2) * l * 0.5, bx, by); g.stroke(); if (n < 3) for (let i = 0; i < 9; i++) { const t = r(), s = 24 + r() * 20; leaf(x + (bx - x) * t + (r() - 0.5) * 70, y + (by - y) * t + 14 + r() * 40, s, (r() - 0.5) * 1.5, 0.55 + 0.45 * r(), 0.45 + 0.55 * r()); } if (n) for (const d of [-0.42, 0.3 + r() * 0.2]) grow(bx, by, a + d + (r() - 0.5) * 0.2, l * (0.68 + r() * 0.1), w * 0.62, n - 1); };
  grow(1030, 40, Math.PI * 0.93, 250, 15, 4); grow(1030, 250, Math.PI * 0.98, 150, 8, 2);
}));
/** 上下の薄れる霞 */
export const haze = (): THREE.CanvasTexture => canvasTex(board(256, 128, (g) => { const im = g.createImageData(256, 128); for (let y = 0; y < 128; y++) for (let x = 0; x < 256; x++) { const v = Math.sin((Math.PI * y) / 127) ** 2, u = Math.sin((Math.PI * x) / 255), n = 0.75 + 0.25 * Math.sin(x * 0.07 + Math.sin(y * 0.09) * 2), i = (y * 256 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = 255 * v * u * n; } g.putImageData(im, 0, 0); }));
/** 拭き込んだ板の間。長い板を並べ、一枚ごとに色と杢を変える。色のままで凹みにも使えるよう、継ぎ目をいちばん暗く引く */
export const boards = (): THREE.CanvasTexture => canvasTex(board(2048, 1024, (g) => {
  const r = roll(29), n = 6, h = 1024 / n;
  for (let i = 0; i < n; i++) {
    const y = i * h, tone = 0.86 + r() * 0.24, warm = r() * 10; g.fillStyle = `rgb(${(178 + warm) * tone},${142 * tone},${(112 - warm) * tone})`; g.fillRect(0, y, 2048, h + 1); g.save(); g.beginPath(); g.rect(0, y, 2048, h); g.clip();
    // 柾の筋。端でつながるよう、ひと巡りで元へ戻る波にする
    for (let q = 0; q < 46; q++) { const b = y + r() * h, a = 1 + r() * 5, p = r() * 7, k = 1 + Math.floor(r() * 3); g.strokeStyle = r() > 0.35 ? `rgba(62,34,18,${0.05 + r() * 0.16})` : `rgba(236,206,170,${0.04 + r() * 0.1})`; g.lineWidth = 0.7 + r() * 2.6; g.beginPath(); for (let x = 0; x <= 2048; x += 32) { const w = (x / 2048) * Math.PI * 2; g.lineTo(x, b + a * Math.sin(w * k + p) + a * 0.4 * Math.sin(w * (k + 3) + p * 2)); } g.stroke(); }
    // 板目の山形と、節
    if (r() > 0.35) { const cx = 300 + r() * 1400, cy = y + h * (0.35 + r() * 0.3); for (let q = 1; q < 9; q++) { g.strokeStyle = `rgba(70,38,20,${0.2 - q * 0.016})`; g.lineWidth = 1.6; g.beginPath(); g.ellipse(cx, cy, 28 * q + q * q * 5, 3 + q * 5.4, 0, 0, 7); g.stroke(); } if (r() > 0.4) { g.fillStyle = 'rgba(48,24,12,.75)'; g.beginPath(); g.ellipse(cx, cy, 13, 6, 0, 0, 7); g.fill(); } }
    g.restore(); const s = g.createLinearGradient(0, y - 7, 0, y + 7); s.addColorStop(0, 'rgba(20,10,5,0)'); s.addColorStop(0.36, 'rgba(20,10,5,.5)'); s.addColorStop(0.5, 'rgba(8,4,2,1)'); s.addColorStop(0.64, 'rgba(20,10,5,.5)'); s.addColorStop(1, 'rgba(20,10,5,0)'); g.fillStyle = s; g.fillRect(0, y - 7, 2048, 14); if (!i) { g.save(); g.translate(0, 1024); g.fillRect(0, -7, 2048, 14); g.restore(); }
  }
}), true, 1000);
