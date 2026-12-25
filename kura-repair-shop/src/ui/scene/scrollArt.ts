/** 掛け軸の絵と書、それを囲む表装の裂。長さはすべて紙の幅 w から決める */
import { fbm } from '../../craft/noise';
import { MINCHO, board } from './textures';

type G = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
/** 種を固定した乱数。絵は毎回同じに描く */
const dice = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
/** 本紙の範囲。[左, 上, 右, 下]。残りは表装の裂 */
const PAPER = [0.13, 0.17, 0.87, 0.8] as const;
/** 織り。経糸と緯糸の目を、文様の上から通す */
function weave(q: G, S: number, dark: string) { q.fillStyle = dark; for (let y = 0; y < S; y += 3) q.fillRect(0, y, S, 1); q.fillStyle = 'rgba(255,255,255,.07)'; for (let x = 0; x < S; x += 2) q.fillRect(x, 0, 1, S); }
const plain = (g: G, base: string) => g.createPattern(board(48, 48, (q) => { q.fillStyle = base; q.fillRect(0, 0, 48, 48); q.fillStyle = 'rgba(255,255,255,.08)'; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { q.beginPath(); q.ellipse(i * 12 + (j & 1 ? 6 : 0), j * 12 + 6, 3.4, 1.6, 0, 0, TAU); q.fill(); } weave(q, 48, 'rgba(0,0,0,.15)'); }), 'repeat')!;
/** 中廻し：七宝繋ぎの中に花菱 */
const shippo = (g: G, base: string, thread: string) => g.createPattern(board(60, 60, (q) => {
  q.fillStyle = base; q.fillRect(0, 0, 60, 60); q.strokeStyle = thread; q.globalAlpha = 0.85; q.lineWidth = 2; for (let i = -1; i < 3; i++) for (let j = -1; j < 3; j++) { q.beginPath(); q.arc(i * 30, j * 30, 21.2, 0, TAU); q.stroke(); }
  q.fillStyle = thread; for (const [x, y] of [[0, 0], [60, 0], [0, 60], [60, 60], [30, 30], [30, 0], [0, 30], [60, 30], [30, 60]] as const) for (let k = 0; k < 4; k++) { const a = (k / 4) * TAU + TAU / 8; q.beginPath(); q.ellipse(x + Math.cos(a) * 4.2, y + Math.sin(a) * 4.2, 3.6, 2, a, 0, TAU); q.fill(); } q.globalAlpha = 1; weave(q, 60, 'rgba(0,0,0,.2)');
}), 'repeat')!;
/** 一文字と風帯：金糸の牡丹唐草 */
const kinran = (g: G, base: string) => g.createPattern(board(72, 36, (q) => {
  q.fillStyle = base; q.fillRect(0, 0, 72, 36); q.strokeStyle = q.fillStyle = '#d8b15a'; q.lineWidth = 1.8; for (const [x, y, m] of [[18, 18, 1], [54, 18, -1]] as const) { for (let k = 0; k < 7; k++) { const a = (k / 7) * TAU; q.beginPath(); q.ellipse(x + Math.cos(a) * 5.4, y + Math.sin(a) * 5.4, 3.7, 2.6, a, 0, TAU); q.fill(); } q.fillStyle = base; q.beginPath(); q.arc(x, y, 2.6, 0, TAU); q.fill(); q.fillStyle = '#d8b15a'; q.beginPath(); q.arc(x, y, 1.2, 0, TAU); q.fill(); q.beginPath(); q.moveTo(x - 18, 18 + m * 10); q.bezierCurveTo(x - 8, 18 + m * 18, x + 8, 18 + m * 18, x + 18, 18 - m * 10); q.stroke(); for (const s of [-1, 1]) { q.beginPath(); q.ellipse(x + s * 13, 18 + s * m * -4 + m * 7, 4.4, 1.9, s * m * 0.8, 0, TAU); q.fill(); } }
  q.fillStyle = 'rgba(40,20,0,.2)'; for (let y = 0; y < 36; y += 3) q.fillRect(0, y, 72, 1);
}), 'repeat')!;
interface Cloth { ends: string; mid: string; thread: string; gold: string }
function mount(g: G, w: number, h: number, c: Cloth, paint: (w: number, h: number) => void) {
  const [l, t, r, b] = PAPER, px = l * w, py = t * h, pw = (r - l) * w, ph = (b - t) * h, up = 0.098 * h, down = 0.868 * h, one = 0.034 * w, two = 0.02 * w, mask = new Path2D(); mask.rect(0, 0, w, h); mask.rect(px, py, pw, ph);
  g.save(); g.clip(mask, 'evenodd'); g.fillStyle = plain(g, c.ends); g.fillRect(0, 0, w, h); g.fillStyle = shippo(g, c.mid, c.thread); g.fillRect(0, up, w, down - up);
  // 裂の継ぎ目に細い筋。上は影、下は光
  for (const y of [up, down]) { g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(0, y - 1, w, 2.4); g.fillStyle = 'rgba(255,240,200,.3)'; g.fillRect(0, y + 1.4, w, 1.4); }
  const gold = kinran(g, c.gold), edge = (x: number, y: number, W: number, H: number) => { g.fillStyle = 'rgba(0,0,0,.34)'; g.fillRect(x + 2, y + 3, W, H); g.fillStyle = gold; g.save(); g.translate(x, y); g.fillRect(0, 0, W, H); g.restore(); g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = 1.2; g.strokeRect(x, y, W, H); g.strokeStyle = 'rgba(255,236,180,.3)'; g.beginPath(); g.moveTo(x + 1.5, y + H); g.lineTo(x + 1.5, y + 1.5); g.lineTo(x + W, y + 1.5); g.stroke(); };
  edge(px - 2, py - one, pw + 4, one); edge(px - 2, py + ph, pw + 4, two);
  // 風帯。先の両角に、露と呼ぶ糸の房
  for (const x of [0.315, 0.627]) { const W = 0.058 * w, y = up + 0.004 * h; edge(x * w, -4, W, y + 4); for (const s of [0, 1]) for (let k = -4; k < 5; k++) { g.strokeStyle = k & 1 ? '#efe3c4' : '#c8b78e'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x * w + s * W, y - 1); g.quadraticCurveTo(x * w + s * W + (s ? 5 : -5) + k * 0.7, y + 3, x * w + s * W + (s ? 9 : -9) + k * 1.5, y + 13 + (k & 1) * 2); g.stroke(); } }
  // 掛けた時の、ゆるい陰影と耳の折り返し
  const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, 'rgba(0,0,0,.4)'); gr.addColorStop(0.012, 'rgba(255,255,255,.12)'); gr.addColorStop(0.03, 'rgba(0,0,0,0)'); gr.addColorStop(0.97, 'rgba(0,0,0,0)'); gr.addColorStop(0.988, 'rgba(255,255,255,.12)'); gr.addColorStop(1, 'rgba(0,0,0,.4)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.restore();
  g.save(); g.beginPath(); g.rect(px, py, pw, ph); g.clip(); g.translate(px, py); paint(pw, ph);
  // 巻いた癖の横筋と、紙の縁の焼け
  const q = dice(41); for (let i = 0; i < 26; i++) { const y = q() * ph; g.fillStyle = q() > 0.5 ? 'rgba(70,45,20,.07)' : 'rgba(255,250,230,.09)'; g.fillRect(q() * pw * 0.3, y, pw * (0.4 + q() * 0.6), 1 + q()); } for (const [x0, y0, x1, y1] of [[0, 0, 0.05 * pw, 0], [pw, 0, pw * 0.95, 0], [0, 0, 0, 0.03 * ph], [0, ph, 0, ph * 0.97]] as const) { const e = g.createLinearGradient(x0, y0, x1, y1); e.addColorStop(0, 'rgba(92,58,24,.24)'); e.addColorStop(1, 'rgba(92,58,24,0)'); g.fillStyle = e; g.fillRect(0, 0, pw, ph); } g.restore();
}
/** 落款。印泥の掠れまで押す */
function seal(g: G, x: number, y: number, s: number, text: string, white = true) {
  const n = 2, c = board(Math.ceil(s * n), Math.ceil(s * n), (q) => { q.scale(n, n); const r = dice(text.length * 71 + Math.round(s)); q.fillStyle = q.strokeStyle = '#a3271c'; if (white) { q.beginPath(); q.roundRect(0.5, 0.5, s - 1, s - 1, s * 0.07); q.fill(); q.globalCompositeOperation = 'destination-out'; } else { q.lineWidth = s * 0.05; q.strokeRect(s * 0.04, s * 0.04, s * 0.92, s * 0.92); }
    q.font = `700 ${s * 0.44}px ${MINCHO}`; q.textAlign = 'center'; q.textBaseline = 'middle'; [...text].forEach((k, i) => q.fillText(k, s * (0.73 - 0.46 * Math.floor(i / 2)), s * (0.29 + 0.44 * (i % 2)))); q.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 70; i++) { q.globalAlpha = 0.25 + r() * 0.6; q.beginPath(); q.arc(r() * s, r() * s, s * (0.004 + r() * 0.014), 0, TAU); q.fill(); } }); g.save(); g.globalAlpha = 0.92; g.drawImage(c, x, y, s, s); g.restore();
}
export function drawSansui(g: G, W: number, H: number) {
  mount(g, W, H, { ends: '#4a4f3f', mid: '#2f3d37', thread: '#8d8050', gold: '#5b2f22' }, (w, h) => {
    const r = dice(7), line = (a: number, lw: number, p: readonly (readonly [number, number])[]) => { g.strokeStyle = `rgba(18,17,20,${a})`; g.lineWidth = lw; g.lineCap = 'round'; g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
    // 遠い山ほど淡く、裾は霧に溶ける
    const ridge = (y0: number, amp: number, f: number, k: number, ink: number, fog: number, peak: number) => {
      const top = (x: number) => y0 - amp * Math.max(0, fbm((x / w) * f + k, k, 1, 6) + 0.32) - amp * 1.25 * Math.exp(-(((x / w - peak) * 5.4) ** 2)), gr = g.createLinearGradient(0, y0 - amp * 1.7, 0, y0 + fog); gr.addColorStop(0, `rgba(24,24,28,${ink})`); gr.addColorStop(0.5, `rgba(30,30,33,${ink * 0.46})`); gr.addColorStop(1, 'rgba(40,38,36,0)');
      g.fillStyle = gr; g.beginPath(); g.moveTo(0, y0 + fog); for (let x = 0; x <= w; x += 2) g.lineTo(x, top(x)); g.lineTo(w, y0 + fog); g.fill();
      for (let x = 0; x < w; x += 2) line(ink * 0.9, 0.5 + 2.6 * Math.max(0, fbm(x / 26, k, 5, 2) + 0.3), [[x, top(x)], [x + 2, top(x + 2)]]);
      // 皴：稜線から谷へ、斧で割ったような筆を落とす
      for (let i = 0; i < 420 * ink; i++) { const x = r() * w, d = r() ** 1.4, y = top(x) + d * amp * 1.05 + 2, l = 7 + r() * 26, slope = (top(x + 6) - top(x - 6)) / 12; g.strokeStyle = `rgba(20,19,22,${ink * (0.4 - 0.3 * d) * (0.4 + r())})`; g.lineWidth = 0.7 + r() * 2.2; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + slope * l * 0.5 + (r() - 0.5) * 6, y + l * 0.45, x + slope * l * 0.7 + (r() - 0.4) * 14, y + l); g.stroke(); }
      for (let i = 0; i < 130 * ink; i++) { const x = r() * w, y = top(x) + (r() - 0.25) * 7; g.fillStyle = `rgba(14,14,16,${ink * (0.35 + r() * 0.5)})`; g.beginPath(); g.ellipse(x, y, 1 + r() * 2.2, 0.8 + r() * 1.3, r(), 0, TAU); g.fill(); } // 点苔
      return top;
    };
    const mist = (y: number, a: number, s: number) => { const q = g.createLinearGradient(0, y - s, 0, y + s); q.addColorStop(0, 'rgba(214,194,152,0)'); q.addColorStop(0.5, `rgba(220,201,160,${a})`); q.addColorStop(1, 'rgba(214,194,152,0)'); g.fillStyle = q; g.fillRect(0, y - s, w, 2 * s); };
    ridge(h * 0.34, h * 0.13, 3, 2, 0.2, h * 0.12, 0.72); mist(h * 0.4, 0.4, h * 0.05); const far = ridge(h * 0.5, h * 0.2, 3.4, 5, 0.42, h * 0.13, 0.4);
    // 滝：岩の間を二段に落ちる
    { const x = w * 0.545, y0 = far(x) + h * 0.03; g.fillStyle = 'rgba(226,209,172,.92)'; g.beginPath(); g.moveTo(x - 4, y0); g.quadraticCurveTo(x - 9, y0 + h * 0.06, x - 6, y0 + h * 0.075); g.lineTo(x - 15, y0 + h * 0.16); g.lineTo(x + 9, y0 + h * 0.16); g.lineTo(x + 8, y0 + h * 0.07); g.quadraticCurveTo(x + 8, y0 + h * 0.03, x + 6, y0); g.fill(); for (let i = 0; i < 7; i++) line(0.3, 0.8, [[x - 3 + i * 1.4, y0 + 4], [x - 5 + i * 1.8, y0 + h * 0.07], [x - 12 + i * 3, y0 + h * 0.15]]); for (const s of [-1, 1]) for (let k = 0; k < 4; k++) line(0.7, 2 + r() * 2, [[x + s * (9 + k * 2), y0 + k * h * 0.035], [x + s * (15 + r() * 7), y0 + (k + 0.7) * h * 0.038], [x + s * (11 + k * 2), y0 + (k + 1) * h * 0.038]]); mist(y0 + h * 0.175, 0.62, h * 0.032); }
    // 霧の上に浮く寺の屋根と塔
    { const x = w * 0.24, y = h * 0.478, roof = (cx: number, cy: number, s: number) => { g.fillStyle = 'rgba(26,25,28,.66)'; g.beginPath(); g.moveTo(cx - s, cy); g.quadraticCurveTo(cx - s * 0.45, cy - s * 0.12, cx - s * 0.3, cy - s * 0.42); g.lineTo(cx + s * 0.3, cy - s * 0.42); g.quadraticCurveTo(cx + s * 0.45, cy - s * 0.12, cx + s, cy); g.fill(); line(0.5, 1, [[cx - s * 0.6, cy], [cx - s * 0.6, cy + s * 0.34]]); line(0.5, 1, [[cx + s * 0.6, cy], [cx + s * 0.6, cy + s * 0.34]]); }; for (let i = 0; i < 3; i++) roof(x, y - i * 13, 15 - i * 2.6); line(0.7, 1.4, [[x, y - 32], [x, y - 48]]); roof(x + 40, y + 5, 21); mist(y + 14, 0.5, 13); }
    ridge(h * 0.69, h * 0.17, 4.2, 9, 0.72, h * 0.1, 0.86);
    // 松
    const pine = (x: number, y: number, s: number) => { g.lineCap = 'round'; const at = (i: number) => [x + Math.sin(i * 0.8) * s * 0.12, y - i * s * 0.14] as const; for (let i = 0; i < 12; i++) line(0.92, s * (0.115 - i * 0.0078), [at(i), at(i + 1)]); for (let i = 0; i < 20; i++) { const [bx, by] = at(r() * 9); g.strokeStyle = 'rgba(222,204,164,.4)'; g.lineWidth = 0.8; g.beginPath(); g.arc(bx, by, s * 0.03, 0.4, 2.6); g.stroke(); }
      for (let c = 0; c < 9; c++) { const side = c & 1 ? 1 : -1, cy = y - s * (0.6 + c * 0.13), cx = x + side * s * (0.78 - c * 0.055) * (0.7 + r() * 0.5); g.strokeStyle = 'rgba(14,13,15,.9)'; g.lineWidth = s * 0.03; g.beginPath(); g.moveTo(...at((c + 3) * 0.95)); g.quadraticCurveTo((x + cx) / 2, cy - s * 0.07, cx, cy + 2); g.stroke(); for (let k = 0; k < 4; k++) { const fx = cx + (k - 1.5) * s * 0.13, fy = cy + (k % 2) * s * 0.03; for (let i = 0; i < 26; i++) { const a = Math.PI * (1.02 + 0.96 * (i / 25)), l = s * (0.11 + r() * 0.05); line(0.4 + r() * 0.45, 0.8, [[fx, fy], [fx + Math.cos(a) * l, fy + Math.sin(a) * l * 0.85]]); } } } };
    // 帆掛け舟と水の線、渡る雁
    for (const [x, y, k] of [[0.63, 0.752, 1], [0.8, 0.735, 0.6]] as const) { const X = w * x, Y = h * y, s = w * 0.05 * k; g.strokeStyle = 'rgba(20,20,24,.8)'; g.lineWidth = 2.2 * k; g.beginPath(); g.moveTo(X - s, Y - s * 0.16); g.quadraticCurveTo(X, Y + s * 0.26, X + s * 1.1, Y - s * 0.22); g.stroke(); line(0.7, 1.4 * k, [[X, Y], [X, Y - s * 1.7]]); g.fillStyle = 'rgba(60,54,46,.22)'; g.fillRect(X + 1, Y - s * 1.62, s * 0.72, s * 1.2); for (let i = 1; i < 5; i++) line(0.35, 0.8, [[X + 1, Y - s * 1.62 + i * s * 0.24], [X + s * 0.72, Y - s * 1.62 + i * s * 0.24]]); line(0.85, 2 * k, [[X - s * 0.5, Y - s * 0.02], [X - s * 0.46, Y - s * 0.36]]); line(0.55, 0.9, [[X - s * 0.45, Y - s * 0.3], [X - s * 0.95, Y + s * 0.3]]); }
    for (let i = 0; i < 54; i++) { const x = w * (0.36 + r() * 0.6), y = h * (0.738 + r() * 0.07); line(0.1 + r() * 0.16, 0.9, [[x, y], [x + 14 + r() * 50, y + (r() - 0.5) * 1.5]]); }
    for (let i = 0; i < 9; i++) { const x = w * (0.54 + i * 0.027), y = h * (0.105 + Math.abs(i - 3) * 0.0085); g.lineWidth = 1.5; g.strokeStyle = 'rgba(20,20,22,.72)'; g.beginPath(); g.moveTo(x - 7, y - 2.5); g.quadraticCurveTo(x - 2, y - 5, x, y); g.quadraticCurveTo(x + 2, y - 5, x + 7, y - 2.5); g.stroke(); }
    ridge(h * 0.9, h * 0.09, 3.6, 13, 0.95, h * 0.1, 0.16);
    // 岸の庵と、橋を渡る人
    { const x = w * 0.42, y = h * 0.852, s = w * 0.075; g.fillStyle = 'rgba(222,203,163,.95)'; g.fillRect(x - s * 0.66, y - s * 0.5, s * 1.3, s * 0.5); for (const d of [-0.66, -0.2, 0.22, 0.64]) line(0.85, 1.6, [[x + d * s, y - s * 0.5], [x + d * s, y]]); line(0.7, 1.2, [[x - s * 0.8, y], [x + s * 0.8, y]]); g.fillStyle = 'rgba(30,27,26,.8)'; g.beginPath(); g.moveTo(x - s, y - s * 0.42); g.quadraticCurveTo(x - s * 0.5, y - s * 0.68, x - s * 0.22, y - s * 1.08); g.lineTo(x + s * 0.26, y - s * 1.08); g.quadraticCurveTo(x + s * 0.5, y - s * 0.66, x + s, y - s * 0.42); g.fill(); g.strokeStyle = 'rgba(216,196,156,.4)'; g.lineWidth = 0.9; for (let i = -6; i < 7; i++) { g.beginPath(); g.moveTo(x + i * s * 0.03, y - s * 1.05); g.lineTo(x + i * s * 0.14, y - s * 0.45); g.stroke(); } g.fillStyle = 'rgba(18,16,18,.8)'; g.beginPath(); g.arc(x, y - s * 0.3, s * 0.07, 0, TAU); g.fill(); g.beginPath(); g.moveTo(x - s * 0.14, y); g.lineTo(x, y - s * 0.24); g.lineTo(x + s * 0.14, y); g.fill();
      const bx = x + s * 1.2, by = y + s * 0.12, bl = s * 1.9; for (const d of [0, 4]) { g.strokeStyle = 'rgba(20,18,20,.85)'; g.lineWidth = 1.7; g.beginPath(); g.moveTo(bx, by + d); g.quadraticCurveTo(bx + bl / 2, by - s * 0.32 + d, bx + bl, by + d); g.stroke(); } for (let i = 1; i < 6; i++) { const t = i / 6, yy = by - s * 0.64 * t * (1 - t); line(0.7, 1.3, [[bx + bl * t, yy], [bx + bl * t, yy + s * 0.34]]); } const mx = bx + bl * 0.44, my = by - s * 0.16; g.fillStyle = 'rgba(16,15,17,.9)'; g.beginPath(); g.moveTo(mx - 4.5, my); g.lineTo(mx, my - 15); g.lineTo(mx + 5, my); g.fill(); g.beginPath(); g.ellipse(mx + 0.5, my - 16, 6, 2.2, 0, 0, TAU); g.fill(); line(0.9, 1.1, [[mx + 7, my], [mx + 6, my - 17]]); }
    pine(w * 0.17, h * 0.873, 82); pine(w * 0.29, h * 0.885, 54); pine(w * 0.9, h * 0.7, 36);
    for (let i = 0; i < 60; i++) { const x = r() * w, y = h * (0.93 + r() * 0.06), a = -0.4 - r() * 0.6; line(0.45 + r() * 0.4, 1.1, [[x, y], [x + Math.cos(a) * 9 - 6, y - 8 - r() * 13]]); } // 岸の草
    g.fillStyle = 'rgba(18,16,18,.9)'; g.textAlign = 'center'; g.font = `500 ${w * 0.05}px ${MINCHO}`; [...'煙雨有声'].forEach((c, i) => g.fillText(c, w * 0.89 + (r() - 0.5) * 3, h * (0.066 + i * 0.037))); seal(g, w * 0.862, h * 0.196, w * 0.056, '煙雨山人'); seal(g, w * 0.864, h * 0.241, w * 0.05, '山水清音', false);
  });
}
export function drawSho(g: G, W: number, H: number) {
  mount(g, W, H, { ends: '#8b8069', mid: '#5d5444', thread: '#a08d5e', gold: '#2b3a58' }, (w, h) => {
    const r = dice(21), text = [...'日日是好日'];
    // 料紙に、淡い雲と切箔
    for (let i = 0; i < 9; i++) { const x = r() * w, y = r() * h, q = g.createRadialGradient(x, y, 0, x, y, w * 0.24); q.addColorStop(0, 'rgba(176,140,80,.1)'); q.addColorStop(1, 'rgba(176,140,80,0)'); g.fillStyle = q; g.fillRect(0, 0, w, h); } for (let i = 0; i < 150; i++) { const s = 1.5 + r() * 4.5; g.save(); g.translate(r() * w, h * (r() > 0.5 ? r() * 0.14 : 0.88 + r() * 0.12)); g.rotate(r() * 3); g.fillStyle = `rgba(190,144,58,${0.25 + r() * 0.45})`; g.fillRect(0, 0, s, s * (0.5 + r() * 0.6)); g.restore(); }
    text.forEach((c, i) => {
      const s = h * 0.183 * [1.04, 0.84, 1, 1.08, 1.02][i]!, x = w * [0.53, 0.5, 0.52, 0.5, 0.52][i]!, y = h * [0.115, 0.285, 0.455, 0.65, 0.85][i]!, dry = [0.1, 0.4, 0.2, 0.62, 0.95][i]!;
      const cv = board(s * 1.5, s * 1.5, (q) => { q.save(); q.translate(s * 0.75, s * 0.75); q.rotate([-0.03, 0.035, -0.02, 0.03, -0.04][i]!); q.transform(1, -0.085, 0.05, 1, 0, 0); q.font = `800 ${s}px ${MINCHO}`; q.textAlign = 'center'; q.textBaseline = 'middle'; q.lineJoin = 'round'; q.fillStyle = q.strokeStyle = '#1a1715'; q.lineWidth = s * 0.052; q.strokeText(c, 0, 0); q.fillText(c, 0, 0); q.fillStyle = q.strokeStyle = '#0b0a0c'; q.lineWidth = s * 0.02; q.filter = `blur(${s * 0.007}px)`; q.strokeText(c, 0, 0); q.fillText(c, 0, 0); q.filter = 'none';
        // 掠れ：筆の毛の一本ずつが、払いの向きに墨を切らす
        q.globalCompositeOperation = 'destination-out'; for (let k = 0; k < 90 * dry + 8; k++) { const xx = (r() - 0.42) * s * 0.9, yy = (r() - 0.5) * s, down = r() > 0.45, n = 3 + r() * 6, l = s * (0.1 + r() * 0.26); for (let j = 0; j < n; j++) { q.fillStyle = `rgba(0,0,0,${0.2 + r() * 0.65 * (0.4 + dry)})`; const o = j * (1.6 + r()), e = l * (0.6 + r() * 0.5); if (down) q.fillRect(xx + o, yy + r() * 6, 0.5 + r() * 0.9, e); else q.fillRect(xx + r() * 6, yy + o, e, 0.5 + r() * 0.9); } } q.restore(); });
      g.save(); g.globalAlpha = 0.22; g.filter = 'blur(3px)'; g.drawImage(cv, x - s * 0.75, y - s * 0.75); g.restore(); g.drawImage(cv, x - s * 0.75, y - s * 0.75);
      if (dry < 0.3) for (let k = 0; k < 9; k++) { const a = r() * TAU, d = s * (0.42 + r() * 0.2); g.fillStyle = 'rgba(12,11,13,.85)'; g.beginPath(); g.ellipse(x + Math.cos(a) * d, y + Math.sin(a) * d, 0.8 + r() * 2.4, 0.7 + r() * 1.5, a, 0, TAU); g.fill(); } // 飛んだ墨
    });
    g.fillStyle = '#17140f'; g.textAlign = 'center'; g.font = `600 ${w * 0.062}px ${MINCHO}`; [...'寂円書'].forEach((c, i) => { g.save(); g.translate(w * 0.135 + (r() - 0.5) * 3, h * (0.68 + i * 0.047)); g.rotate((r() - 0.5) * 0.1); g.fillText(c, 0, 0); g.restore(); }); seal(g, w * 0.092, h * 0.812, w * 0.086, '寂円之印'); seal(g, w * 0.095, h * 0.88, w * 0.078, '一味清浄', false); seal(g, w * 0.88, h * 0.03, w * 0.05, '平常心是');
  });
}
