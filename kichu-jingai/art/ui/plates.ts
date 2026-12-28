/** 画面部品の素材を画素から描く。?k=washi のように一枚ずつ開き、scripts/bake-ui.sh で画像にする */
type V3 = [number, number, number];
const q = new URLSearchParams(location.search).get('k') ?? 'washi';
const rng = (s: number) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const hash = (x: number, y: number, s: number) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const mod = (a: number, n: number) => ((a % n) + n) % n;
/** 端がつながる値ノイズ。per は一周の格子数 */
const noise = (x: number, y: number, per: number, s: number) => {
  const X = Math.floor(x), Y = Math.floor(y), u = x - X, v = y - Y, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  const h = (i: number, j: number) => hash(mod(X + i, per), mod(Y + j, per), s);
  return (h(0, 0) * (1 - a) + h(1, 0) * a) * (1 - b) + (h(0, 1) * (1 - a) + h(1, 1) * a) * b;
};
const fbm = (x: number, y: number, per: number, s: number, o = 5) => { let v = 0, a = 0.5, n = 0; for (let i = 0; i < o; i++) { v += a * noise(x, y, per, s + i); n += a; x *= 2; y *= 2; per *= 2; a *= 0.5; } return v / n; };
const mix = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const sat = (x: number) => Math.max(0, Math.min(1, x));
const st = (a: number, b: number, x: number) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const hex = (h: string): V3 => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as V3;
const css = (c: V3, a = 1) => `rgba(${c.map(Math.round).join(',')},${a})`;

const sheet = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; document.body.append(c); return c.getContext('2d')!; };
const shade = (g: CanvasRenderingContext2D, f: (x: number, y: number) => [V3, number]) => {
  const { width: w, height: h } = g.canvas, im = g.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const [c, a] = f(x, y), i = (y * w + x) * 4; im.data[i] = c[0]; im.data[i + 1] = c[1]; im.data[i + 2] = c[2]; im.data[i + 3] = a * 255; }
  g.putImageData(im, 0, 0);
};
const paper = (x: number, y: number, S = 640): V3 => {
  const f = (a: number, b: number) => fbm(a / S * 6, b / S * 6, 6, 3, 6) * 1.2 + noise(a / S * 200, b / S * 200, 200, 9) * 0.04;
  const d = (f(x + 1.5, y + 1.5) - f(x - 1.5, y - 1.5)) * 3;
  return mix(mix(hex('#e6dbc9'), hex('#fdf8ee'), st(0.2, 0.75, fbm(x / S * 3, y / S * 3, 3, 21))), d > 0 ? [255, 252, 244] : [150, 126, 116], Math.min(0.42, Math.abs(d)));
};
const fibres = (g: CanvasRenderingContext2D, n: number, S: number, seed: number) => {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const x = r() * S, y = r() * S, a = r() * 6.28, l = 14 + r() * 60, b = (r() - 0.5) * 40, dark = r() < 0.28;
    g.strokeStyle = dark ? `rgba(120,92,80,${0.10 + r() * 0.16})` : `rgba(255,253,246,${0.35 + r() * 0.4})`; g.lineWidth = 0.6 + r() * 1.1;
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) { g.beginPath(); g.moveTo(x + ox, y + oy); g.quadraticCurveTo(x + ox + Math.cos(a) * l / 2 - Math.sin(a) * b, y + oy + Math.sin(a) * l / 2 + Math.cos(a) * b, x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l); g.stroke(); }
  }
};
const GOLD: [number, string][] = [[0, '#3a1f08'], [0.28, '#8a5a1c'], [0.5, '#c8953c'], [0.7, '#f0cf7e'], [0.86, '#fff3c4'], [1, '#fffbe8']];
const ramp = (t: number): V3 => { t = sat(t); for (let i = 1; i < GOLD.length; i++) if (t <= GOLD[i]![0]) return mix(hex(GOLD[i - 1]![1]), hex(GOLD[i]![1]), (t - GOLD[i - 1]![0]) / (GOLD[i]![0] - GOLD[i - 1]![0])); return hex('#fffbe8'); };

const K: Record<string, () => void> = {
  washi() { const g = sheet(640, 640); shade(g, (x, y) => [paper(x, y), 1]); fibres(g, 520, 640, 5); },
  lacquer() {
    const g = sheet(640, 640), S = 640;
    shade(g, (x, y) => [mix(hex('#0b070d'), hex('#241522'), st(0.35, 0.85, fbm(x / S * 3, y / S * 3, 3, 4)) * 0.85), 1]);
    const r = rng(8);
    for (let i = 0; i < 5200; i++) { const x = r() * S, y = r() * S, d = fbm(x / S * 4, y / S * 4, 4, 31, 3); if (r() > st(0.42, 0.72, d)) continue; g.fillStyle = css(ramp(0.4 + r() * 0.5), 0.12 + r() * 0.55); const z = 0.5 + r() * 1.1; g.fillRect(x, y, z, z); }
  },
  gold() {
    const g = sheet(640, 640), S = 640, C = 160;
    shade(g, (x, y) => {
      const cx = Math.floor(x / C), cy = Math.floor(y / C), ex = Math.min(mod(x, C), C - mod(x, C)), ey = Math.min(mod(y, C), C - mod(y, C));
      const f = (a: number, b: number) => fbm(a / S * 12, b / S * 5, 60, 12, 3), d = (f(x + 1.5, y + 1.5) - f(x - 1.5, y - 1.5)) * 2.4;
      const e = Math.min(ex, ey) + (noise(x / 6, y / 6, 999, 3) - 0.5) * 7;
      return [ramp(0.52 + (hash(cx, cy, 5) - 0.5) * 0.12 + d + (fbm(x / S * 3, y / S * 3, 3, 7) - 0.5) * 0.5 + (e < 2 ? 0.16 : 0)), 1];
    });
  },
  /** 水引。五本の紐を束のまま三つの輪に結ぶ */
  cord() {
    const W = 1200, H = 200, g = sheet(W, H), N = 5, gap = 8.4;
    const T = 2 * Math.PI * 4, pts: [number, number][] = [];
    for (let i = 0; i <= 900; i++) { const t = -3 + (i / 900) * (T + 6), w = st(1.4, 5, t) * st(1.4, 5, T - t), b = (62 - 12 * Math.abs(t / T - 0.5) * 2) * w; pts.push([W / 2 + (t - T / 2) * (w > 0.5 ? 1 : 1) * 27 - Math.sin(t) * b * 1.25, H / 2 + 6 - Math.cos(t) * b + b * 0.16]); }
    const L: [number, number][] = [[-60, pts[0]![1]], ...pts, [W + 60, pts.at(-1)![1]]], col = ['#c80f28', '#f7f0e2', '#d6a648', '#f7f0e2', '#c80f28'];
    const nrm = L.map((_, i) => { const a = L[Math.max(0, i - 1)]!, b = L[Math.min(L.length - 1, i + 1)]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l] as const; });
    const seg = (a: number, b: number, o: number, w: number, c: string) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); for (let i = a; i <= b; i++) { const x = L[i]![0] + nrm[i]![0] * o, y = L[i]![1] + nrm[i]![1] * o; if (i === a) g.moveTo(x, y); else g.lineTo(x, y); } g.stroke(); };
    g.lineJoin = 'round';
    for (let s = 0; s < L.length - 1; s += 12) {
      const a = Math.max(0, s - 1), b = Math.min(L.length - 1, s + 13);
      g.save(); g.shadowColor = 'rgba(20,4,8,.75)'; g.shadowBlur = 7; g.shadowOffsetY = 4; seg(a, b, 0, N * gap + 1.5, '#2a060c'); g.restore();
      for (let k = 0; k < N; k++) { const o = (k - 2) * gap, c = hex(col[k]!); seg(a, b, o, gap - 0.8, css(mix(c, [40, 4, 14], 0.45))); seg(a, b, o - 0.7, gap - 3, css(c)); seg(a, b, o - 1.6, 1.6, css(mix(c, [255, 255, 255], 0.7), 0.9)); }
    }
    // 紐の撚り
    g.globalCompositeOperation = 'source-atop'; g.strokeStyle = 'rgba(50,6,14,.16)'; g.lineWidth = 1; for (let x = -200; x < W + 200; x += 5) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 90, H); g.stroke(); }
  },
  /** 裂けた和紙。端に繊維の白が毛羽立つ */
  torn() {
    const W = 1800, H = 860, g = sheet(W, H);
    const top = (x: number) => 190 - x * 0.088 + (fbm(x / 90, 0.5, 999, 1, 6) - 0.5) * 100, bot = (x: number) => 800 - x * 0.07 + (fbm(x / 80, 7.5, 999, 2, 6) - 0.5) * 90;
    shade(g, (x, y) => {
      const j = (noise(x / 2.2, y / 5, 9999, 5) - 0.5) * 12, a = y - top(x) + j, b = bot(x) - y + j, e = Math.min(a, b);
      if (e < 0) return [[0, 0, 0], 0];
      let c = paper(x * 0.8, y * 0.8);
      c = mix(c, [86, 40, 52], st(0, 1, (y - 380) / 900) * 0.4); const rim = 1 - st(12, 30, e + noise(x / 9, y / 9, 9999, 8) * 16);
      return [mix(mix(c, [120, 88, 84], (1 - st(20, 70, e)) * 0.35), [255, 253, 248], rim), st(0, 5, e)];
    });
    g.globalCompositeOperation = 'source-atop'; fibres(g, 700, 1800, 14);
  },
  /** 集中線。筆の刷毛目で描く */
  rays() { burst([14, 2, 6], [176, 6, 26], [255, 74, 60]); },
  raysai() { burst([3, 6, 12], [4, 62, 78], [25, 240, 255]); },
  /** 朱の一刷毛 */
  stroke() {
    const W = 1800, H = 440, g = sheet(W, H);
    shade(g, (x, y) => {
      const v = (y - H / 2) / (H / 2), k = noise(0.5, y / 3.2, 9999, 3), k2 = noise(3.5, y / 11, 9999, 4), sx = x / W;
      const wob = (fbm(x / 340, 2.5, 999, 8) - 0.5) * 0.16, e = Math.abs(v + wob); if (e > 0.93) return [[0, 0, 0], 0];
      const s0 = 0.012 + k2 * 0.05 + e * e * 0.05, s1 = 0.99 - k * 0.09 - k2 * 0.10 - e * 0.04;
      const dry = st(0.45, 1, sx) * 0.75 + st(0.6, 0.93, e) * 0.6, br = noise(x / 130, y / 2.6, 9999, 6) * 0.65 + k * 0.35;
      const a = st(s0, s0 + 0.006, sx) * (1 - st(s1 - 0.02, s1, sx)) * st(dry - 0.42, dry - 0.22, br + 0.12) * (1 - st(0.86, 0.93, e));
      return [mix(mix(hex('#7e0416'), hex('#f0203a'), st(0.15, 0.8, br * 0.6 + (0.5 - v * 0.3) * 0.6)), [255, 150, 130], st(0.75, 1, k) * 0.3), a];
    });
  },
  /** 鯨幕。襞と布目に光が回る */
  maku() {
    const W = 1800, H = 1000, g = sheet(W, H);
    shade(g, (x, y) => {
      const sway = Math.sin(x / 260 + 1) * 14 + (fbm(x / 300, y / 700, 999, 4, 3) - 0.5) * 60 * (y / H), u = x + sway, i = Math.floor(u / 150), w = mod(i, 2) === 0;
      const fold = Math.sin(u / 23 + Math.sin(u / 71) * 1.6) * 0.5 + Math.sin(u / 51 + 2) * 0.5, l = 0.55 + fold * 0.32 + (noise(x / 1.6, y / 1.6, 9999, 2) - 0.5) * 0.06;
      const c = w ? mix(hex('#5a4652'), hex('#fbf3e6'), sat(l + 0.08)) : mix(hex('#050307'), hex('#4a3448'), st(0.45, 1, l));
      return [mix(mix(c, [255, 120, 80], (1 - st(0, 0.8, Math.hypot(x / W - 0.5, y / H - 0.5))) * 0.12), [8, 3, 10], st(0.25, 0.75, Math.hypot(x / W - 0.5, (y / H - 0.5) * 0.8)) * 0.85), 1];
    });
  },
  /** 金具。椿と唐草を彫った角飾り */
  corner() {
    const g = sheet(240, 240), lit = (w: number, draw: () => void) => { for (const [dw, c, dx] of [[4, '#2a1404', 1.6], [1.6, '#8c5a1a', 0.6], [0, '#e2b456', 0], [-w * 0.55, '#fff0b8', -0.8]] as const) { g.save(); g.translate(dx, dx); g.strokeStyle = c; g.lineWidth = Math.max(0.8, w + dw); g.lineCap = 'round'; g.lineJoin = 'round'; draw(); g.restore(); } };
    lit(5, () => { g.beginPath(); g.moveTo(8, 232); g.lineTo(8, 8); g.lineTo(232, 8); g.stroke(); }); lit(1.6, () => { g.beginPath(); g.moveTo(18, 190); g.lineTo(18, 18); g.lineTo(190, 18); g.stroke(); });
    const curl = (m: boolean) => { g.save(); if (m) { g.transform(0, 1, 1, 0, 0, 0); } for (const [x, y, r, d] of [[104, 38, 17, 1], [142, 34, 12, -1], [172, 30, 8, 1]] as const) { g.beginPath(); for (let i = 0; i <= 40; i++) { const t = i / 40 * 5.2, q2 = r * (1 - i / 48), a = d * t + (d > 0 ? 3.1 : 0); g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q2, y + Math.sin(a) * q2); } g.stroke(); } g.beginPath(); g.moveTo(66, 48); g.bezierCurveTo(90, 60, 120, 14, 150, 30); g.bezierCurveTo(170, 40, 190, 22, 214, 24); g.stroke(); g.restore(); };
    lit(3, () => { curl(false); curl(true); });
    for (let k = 0; k < 5; k++) { const a = k / 5 * 6.283 - 0.9, x = 48 + Math.cos(a) * 17, y = 48 + Math.sin(a) * 17, gr = g.createRadialGradient(x - 4, y - 5, 1, x, y, 17); gr.addColorStop(0, '#fff2bc'); gr.addColorStop(0.45, '#dba943'); gr.addColorStop(1, '#5a3209'); g.fillStyle = gr; g.strokeStyle = '#2a1404'; g.lineWidth = 1.6; g.beginPath(); g.ellipse(x, y, 15, 13.5, a, 0, 7); g.fill(); g.stroke(); }
    const gr = g.createRadialGradient(46, 46, 0, 48, 48, 9); gr.addColorStop(0, '#ff8a80'); gr.addColorStop(1, '#9c0a1e'); g.fillStyle = gr; g.beginPath(); g.arc(48, 48, 8, 0, 7); g.fill(); g.stroke();
  },
};
function burst(k: V3, m: V3, hi: V3) {
  const W = 1600, H = 900, cx = 1080, cy = 430, g = sheet(W, H);
  shade(g, (x, y) => {
    const dx = x - cx, dy = y - cy, r = Math.hypot(dx, dy), a = (Math.atan2(dy, dx) / 6.28318 + 0.5);
    const n = noise(a * 90, 0.5, 90, 1) * 0.55 + noise(a * 340, 0.5, 340, 2) * 0.3 + noise(a * 900, r / 160, 900, 3) * 0.15;
    const edge = 150 + noise(a * 220, 3.5, 220, 5) * 420, ink = st(edge, edge + 90, r) * st(0.44, 0.52, n), glow = 1 - st(0, 760, r);
    let c = mix(mix(m, mix(m, k, 0.62), st(200, 1100, r)), hi, glow * glow * 0.9 + st(0.62, 0.8, n) * 0.22 * (1 - ink)); c = mix(c, [255, 246, 226], st(0.72, 1, glow) * 0.9);
    c = mix(c, k, ink * 0.93); const s = (noise(x / 2, y / 2, 9999, 7) - 0.5) * 16;
    return [[c[0] + s, c[1] + s * 0.6, c[2] + s * 0.7], 1];
  });
}
K[q]!();
