/** 金継ぎの話の絵。一つの茶碗が割れ、漆で継がれ、金を蒔かれるまでを、一枚の画布に描く */
type P = readonly [number, number];
export type Beat = 'fall' | 'join' | 'cure' | 'gold' | 'view' | 'yobi';
/** 一場面の長さ（秒） */
export const SPAN: Record<Beat, number> = { fall: 5.4, join: 6.4, cure: 6.2, gold: 6.6, view: 6.4, yobi: 6.8 };

const W = 640, H = 520, CX = 320, RIM = 128, RX = 214, RY = 50;
const roll = (seed: number) => { let a = seed; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const cut = (a: number, b: number, t: number) => Math.min(1, Math.max(0, (t - a) / (b - a))), ease = (t: number) => t * t * (3 - 2 * t), out = (t: number) => 1 - (1 - t) ** 3;
const page = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

/** 茶碗の胴。少し手で歪めた筒形 */
function body(): Path2D { const p = new Path2D(); p.moveTo(CX - RX, RIM); p.bezierCurveTo(CX - RX - 4, 250, CX - 196, 372, CX - 96, 424); p.lineTo(CX - 90, 452); p.bezierCurveTo(CX - 50, 464, CX + 50, 464, CX + 90, 452); p.lineTo(CX + 96, 424); p.bezierCurveTo(CX + 200, 368, CX + RX + 6, 246, CX + RX, RIM); p.ellipse(CX, RIM, RX, RY, 0, 0, Math.PI, true); p.closePath(); return p; }
function paint(kind: 'raku' | 'some'): HTMLCanvasElement {
  const c = page(W, H), g = c.getContext('2d')!, r = roll(kind === 'raku' ? 5 : 8); g.save(); g.clip(body());
  const base = g.createLinearGradient(CX - RX, 0, CX + RX, 0); (kind === 'raku' ? [[0, '#0d0b0b'], [0.2, '#4a4440'], [0.36, '#2b2625'], [0.72, '#171313'], [1, '#080707']] : [[0, '#77828c'], [0.22, '#f2f3ee'], [0.5, '#d9dedd'], [0.8, '#98a4ab'], [1, '#525d68']] as const).forEach(([q, s]) => base.addColorStop(q as number, s as string)); g.fillStyle = base; g.fillRect(0, 0, W, H);
  if (kind === 'raku') { for (let i = 0; i < 2600; i++) { const x = r() * W, y = RIM + r() * 330, s = r(); g.fillStyle = s > 0.5 ? `rgba(160,120,96,${0.1 * r()})` : `rgba(0,0,0,${0.3 * r()})`; g.beginPath(); g.ellipse(x, y, 0.6 + r() * 2, 0.5 + r() * 1.4, 0, 0, 7); g.fill(); } for (let i = 0; i < 5; i++) { const x = 130 + i * 92 + r() * 30, y = 220 + r() * 120, q = g.createRadialGradient(x, y, 0, x, y, 70); q.addColorStop(0, 'rgba(120,56,34,.3)'); q.addColorStop(1, 'rgba(120,56,34,0)'); g.fillStyle = q; g.fillRect(0, 0, W, H); } }
  else { g.strokeStyle = '#27467f'; g.lineCap = 'round'; for (let q = 0; q < 6; q++) { g.lineWidth = 4 + (q % 2) * 5; g.globalAlpha = 0.85; g.beginPath(); for (let x = 80; x <= 560; x += 8) { const y = 190 + q * 44 + 13 * Math.sin(x * 0.045 + q) + 30 * Math.sin(((x - 100) / 440) * Math.PI); if (x === 80) g.moveTo(x, y); else g.lineTo(x, y); } g.stroke(); } g.globalAlpha = 1; }
  // 高台と、釉の垂れ
  if (kind === 'raku') { g.fillStyle = '#6e4a34'; g.fillRect(CX - 100, 440, 200, 40); }
  const low = g.createLinearGradient(0, 330, 0, 470); low.addColorStop(0, 'rgba(0,0,0,0)'); low.addColorStop(1, 'rgba(0,0,0,.62)'); g.fillStyle = low; g.fillRect(0, 300, W, 220);
  // 見込み
  g.beginPath(); g.ellipse(CX, RIM, RX, RY, 0, 0, 7); const inn = g.createLinearGradient(0, RIM - RY, 0, RIM + RY); if (kind === 'raku') { inn.addColorStop(0, '#0b0908'); inn.addColorStop(1, '#38302c'); } else { inn.addColorStop(0, '#5c6a74'); inn.addColorStop(1, '#d6dcda'); } g.fillStyle = inn; g.fill(); g.strokeStyle = kind === 'raku' ? 'rgba(196,164,142,.55)' : 'rgba(255,255,255,.8)'; g.lineWidth = 5; g.stroke();
  // 月の照り
  const shine = g.createRadialGradient(206, 220, 0, 206, 220, 90); shine.addColorStop(0, 'rgba(214,226,240,.34)'); shine.addColorStop(1, 'rgba(214,226,240,0)'); g.fillStyle = shine; g.save(); g.scale(1, 1.25); g.translate(0, -34); g.fillRect(90, 100, 240, 240); g.restore(); g.restore(); return c;
}

interface Shard { path: Path2D; at: P; from: { x: number; y: number; r: number }; lag: number; /** 呼継ぎで、よその器に替わる欠片 */ guest?: boolean }
interface Set { none: HTMLCanvasElement; raku: HTMLCanvasElement; some: HTMLCanvasElement; shards: Shard[]; seams: P[][] }
let made: Set | null = null;
/** 当たった所から放射に走るひびと、それを横に渡るひび。隣どうしの欠片は、同じ線を分け合う */
function make(): Set {
  if (made) return made; const r = roll(23), hub: P = [372, 262], N = 7, mid: P[] = [], rim: P[] = [], dir: number[] = [];
  for (let i = 0; i < N; i++) { const a = (i / N) * 6.283 + 0.35 + (r() - 0.5) * 0.45, q = 78 + r() * 56; dir.push(a); mid.push([hub[0] + Math.cos(a) * q, hub[1] + Math.sin(a) * q * 0.85]); rim.push([hub[0] + Math.cos(a) * 620, hub[1] + Math.sin(a) * 620]); }
  const crack = (a: P, b: P, amp: number): P[] => { let l: P[] = [a, b]; for (let k = 0, m = amp; k < 4; k++, m *= 0.5) { const n: P[] = [l[0]!]; for (let i = 1; i < l.length; i++) { const p = l[i - 1]!, q = l[i]!, dx = q[0] - p[0], dy = q[1] - p[1], o = (r() - 0.5) * m; n.push([(p[0] + q[0]) / 2 - dy * o, (p[1] + q[1]) / 2 + dx * o], q); } l = n; } return l; };
  const spoke = mid.map((m) => crack(hub, m, 0.34)), ring = mid.map((m, i) => crack(m, mid[(i + 1) % N]!, 0.4)), arm = mid.map((m, i) => crack(m, rim[i]!, 0.2));
  const shard = (l: P[], a: number, far: number): Shard => { const path = new Path2D(); l.forEach((p, i) => (i ? path.lineTo(p[0], p[1]) : path.moveTo(p[0], p[1]))); path.closePath(); const at: P = [hub[0] + Math.cos(a) * far, hub[1] + Math.sin(a) * far * 0.8]; return { path, at, from: { x: Math.cos(a) * (120 + r() * 170) + (r() - 0.5) * 60, y: 236 - (at[1] - 130) * 0.72 + r() * 30, r: (r() - 0.5) * 2.6 }, lag: 0 }; };
  // 中の欠片は、二つを一つにまとめて大きさに差を付ける
  const shards: Shard[] = [], skip = 2, seams: P[][] = [...spoke.filter((_, i) => i !== skip), ...ring, ...arm];
  for (let i = 0; i < N; i++) { const j = (i + 1) % N, a = dir[i]! + 0.45; if (i === skip - 1) shards.push({ ...shard([...spoke[i]!, ...ring[i]!, ...ring[j]!, ...[...spoke[(j + 1) % N]!].reverse()], a + 0.45, 60), guest: true }); else if (i !== skip) shards.push(shard([...spoke[i]!, ...ring[i]!, ...[...spoke[j]!].reverse()], a, 70)); shards.push(shard([...[...ring[i]!].reverse(), ...arm[i]!, ...[...arm[j]!].reverse()], a, 190)); }
  shards.sort((a, b) => b.at[1] - a.at[1]).forEach((s, i, l) => { s.lag = i / l.length; }); made = { none: page(1, 1), raku: paint('raku'), some: paint('some'), shards, seams }; return made;
}

/** 線を、当たった所から外へ伸ばす */
function trace(g: CanvasRenderingContext2D, seams: P[][], k: number) { seams.forEach((l, i) => { const lag = i < 6 ? 0 : i < 13 ? 0.28 : 0.45, n = ease(cut(lag, lag + 0.5, k)) * (l.length - 1); if (n <= 0) return; g.beginPath(); g.moveTo(l[0]![0], l[0]![1]); for (let q = 1; q <= n; q++) g.lineTo(l[q]![0], l[q]![1]); const f = n % 1, e = Math.floor(n); if (e < l.length - 1) g.lineTo(l[e]![0] + (l[e + 1]![0] - l[e]![0]) * f, l[e]![1] + (l[e + 1]![1] - l[e]![1]) * f); g.stroke(); }); }
function lacquer(g: CanvasRenderingContext2D, k: number, wet: number) { g.save(); g.clip(body()); g.lineJoin = g.lineCap = 'round'; g.strokeStyle = '#3a0f0a'; g.lineWidth = 9; trace(g, make().seams, k); g.strokeStyle = '#7d2015'; g.lineWidth = 5.6; trace(g, make().seams, k); g.strokeStyle = `rgba(255,190,160,${0.12 + 0.5 * wet})`; g.lineWidth = 1.4; g.translate(-1.2, -1.4); trace(g, make().seams, k); g.restore(); }
function gold(g: CanvasRenderingContext2D, k: number, t: number) {
  const x = -200 + ((t * 0.22) % 1) * 1100, m = g.createLinearGradient(x - 170, 0, x + 170, 160); m.addColorStop(0, '#b27c26'); m.addColorStop(0.42, '#e2b04c'); m.addColorStop(0.5, '#fff3c4'); m.addColorStop(0.58, '#e2b04c'); m.addColorStop(1, '#b27c26');
  g.save(); g.clip(body()); g.lineJoin = g.lineCap = 'round'; g.strokeStyle = '#4d2d0b'; g.lineWidth = 9.4; trace(g, make().seams, k); g.strokeStyle = m; g.lineWidth = 7; trace(g, make().seams, k); g.strokeStyle = 'rgba(255,248,214,.55)'; g.lineWidth = 1.3; g.translate(-1.4, -1.8); trace(g, make().seams, k); g.restore();
}
/** 欠片を、k=0 の散った姿から k=1 の元の姿まで */
function pieces(g: CanvasRenderingContext2D, of: (s: Shard, i: number) => { k: number; img?: HTMLCanvasElement; lift?: number }) {
  const s = make(), whole = body(); s.shards.forEach((h, i) => { const { k, img = s.raku, lift = 0 } = of(h, i), e = 1 - k; g.save(); g.translate(h.at[0] + h.from.x * e, h.at[1] + h.from.y * e - lift); g.rotate(h.from.r * e); g.translate(-h.at[0], -h.at[1]); if (e > 0.001) { g.save(); g.translate(3 * e + 1, 5 * e + 1); g.clip(h.path); g.fillStyle = '#8f6a4e'; g.fill(whole); g.restore(); } g.clip(h.path); g.drawImage(img, 0, 0); if (e > 0.001) { g.strokeStyle = `rgba(206,164,130,${Math.min(1, e * 4) * 0.8})`; g.lineWidth = 3; g.clip(whole); g.stroke(h.path); } g.restore(); });
}
/** 床の影と、映り */
const ground = (g: CanvasRenderingContext2D, a: number, y = 458) => { g.save(); g.translate(CX, y); g.scale(1, 0.14); const q = g.createRadialGradient(0, 0, 20, 0, 0, 300); q.addColorStop(0, `rgba(0,0,0,${0.85 * a})`); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(-320, -320, 640, 640); g.restore(); };
const whole = (g: CanvasRenderingContext2D) => g.drawImage(make().raku, 0, 0);

/** 一場面を描く。t は始まってからの秒。still なら、動かさずに見せたい一瞬だけを描く */
export function draw(g: CanvasRenderingContext2D, w: number, h: number, beat: Beat, time: number, still: boolean) {
  const t = still ? { fall: 4.6, join: 6, cure: 3.6, gold: 4.2, view: 4, yobi: 5.6 }[beat] : time, tall = h > w, s = Math.min(w / (tall ? 700 : 1050), h / (tall ? 1050 : 720)), r = roll(3), dawn = beat === 'view' || beat === 'yobi' ? ease(cut(0, 2, t)) : 0;
  const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#0e1118'); sky.addColorStop(0.62, '#171513'); sky.addColorStop(0.63, '#1c1511'); sky.addColorStop(1, '#0b0807'); g.fillStyle = sky; g.fillRect(0, 0, w, h);
  g.save(); g.translate(w * (tall ? 0.5 : 0.42), h * (tall ? 0.4 : 0.5)); g.scale(s, s);
  // 月。場面が進むごとに満ちる
  const full = { fall: 0.2, join: 0.42, cure: 0.42 + 0.4 * ease(cut(0.8, 5, t)), gold: 0.84, view: 1, yobi: 1 }[beat], mx = 40, my = -110, R = 246; { const q = g.createRadialGradient(mx, my, R * 0.6, mx, my, R * 2.3); q.addColorStop(0, `rgba(226,206,160,${0.1 + 0.2 * full})`); q.addColorStop(1, 'rgba(226,206,160,0)'); g.fillStyle = q; g.fillRect(-900, -900, 1800, 1800); g.save(); g.beginPath(); g.arc(mx, my, R, 0, 7); g.clip(); g.fillStyle = '#1b1d24'; g.fillRect(-900, -900, 1800, 1800); g.globalAlpha = 0.42 + 0.34 * dawn; g.fillStyle = '#e6d3a4'; g.beginPath(); g.arc(mx, my, R, -Math.PI / 2, Math.PI / 2); g.ellipse(mx, my, Math.abs(1 - 2 * full) * R, R, 0, Math.PI / 2, -Math.PI / 2, full < 0.5); g.fill(); g.restore(); }
  // 棚板
  g.fillStyle = '#241811'; g.fillRect(-1600, 206, 3200, 900); for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(${i % 2 ? '0,0,0' : '150,96,60'},${0.05 + r() * 0.07})`; g.fillRect(-1600, 210 + i * 14 + r() * 8, 3200, 2 + r() * 5); } g.fillStyle = 'rgba(230,190,140,.2)'; g.fillRect(-1600, 206, 3200, 2);
  g.translate(-CX, -H / 2 + 6);
  if (beat === 'fall') {
    const f = cut(1.1, 1.72, t), hit = t - 1.72; ground(g, hit > 0 ? 1 : 0.4 + 0.6 * f); if (hit <= 0) { const y = -210 * (1 - f * f), a = -0.1 + 0.34 * Math.sin(cut(0.3, 1.72, t) * 1.7); g.save(); g.translate(CX, 300 + y + 3 * Math.sin(t * 2) * (1 - f)); g.rotate(a * 0.9 + f * 0.16); g.translate(-CX, -300); whole(g); g.restore(); }
    else { pieces(g, (h) => { const q = out(cut(0, 0.75, hit)); return { k: 1 - q, lift: Math.sin(Math.PI * cut(0, 0.75, hit)) * (110 - h.at[1] * 0.12) }; }); if (!still) for (let i = 0; i < 60; i++) { const a = r() * 6.283, v = 160 + r() * 460, q = hit * (0.7 + r()); if (q > 1.1) continue; g.fillStyle = `rgba(214,178,146,${0.8 * (1 - q / 1.1)})`; g.beginPath(); g.arc(CX + Math.cos(a) * v * q, 400 - Math.abs(Math.sin(a)) * v * q + 560 * q * q, 1 + r() * 2.6, 0, 7); g.fill(); } }
  } else if (beat === 'join') { ground(g, 1); pieces(g, (h) => { const q = ease(cut(0.5 + h.lag * 2.3, 1.7 + h.lag * 2.3, t)); return { k: q, lift: Math.sin(q * Math.PI) * 50 }; }); lacquer(g, cut(3.9, 5.7, t), 1); }
  else if (beat === 'cure') {
    ground(g, 1); g.fillStyle = `rgba(20,13,9,${0.94 * ease(cut(0.2, 1.2, t))})`; g.fillRect(20, -20, 600, 480); whole(g); lacquer(g, 1, 1 - ease(cut(1.6, 5.2, t)));
    // 漆風呂。板の箱が閉じ、中に湿り気がこもる
    const c = ease(cut(0.2, 1.2, t)), o = ease(cut(5, 6, t)), shut = c * (1 - o * 0.35); g.fillStyle = '#3c281b'; g.strokeStyle = '#12090599'; g.lineWidth = 3; const plank = (x: number, y: number, pw: number, ph: number, n: number, up: boolean) => { for (let i = 0; i < n; i++) { const q: [number, number, number, number] = up ? [x + (i * pw) / n, y, pw / n, ph] : [x, y + (i * ph) / n, pw, ph / n]; g.fillStyle = ['#4a3222', '#432c1d', '#503725'][i % 3]!; g.fillRect(...q); g.strokeRect(...q); } };
    g.save(); g.globalAlpha = c; plank(6, -34 - 60 * (1 - c), 628, 52, 2, false); plank(6, 18, 40, 456, 1, true); plank(594, 18, 40, 456, 1, true); plank(6, 456, 628, 26, 1, false); g.globalAlpha = c; const slide = 274 * shut; plank(46, 18, Math.max(1, slide), 438, 3, true); g.restore();
    for (let i = 0; i < 16; i++) { const q = (t * 0.16 + r()) % 1, x = 330 + r() * 250, y = 440 - q * 390, e = Math.sin(q * Math.PI) * 0.1 * c, z = g.createRadialGradient(x + 14 * Math.sin(t + i), y, 0, x, y, 62); z.addColorStop(0, `rgba(198,214,222,${e})`); z.addColorStop(1, 'rgba(198,214,222,0)'); g.fillStyle = z; g.fillRect(x - 70, y - 70, 140, 140); }
    if (!still) { g.strokeStyle = 'rgba(180,200,220,.2)'; g.lineWidth = 1.4; g.beginPath(); for (let i = 0; i < 70; i++) { const x = -700 + r() * 2000, y = -500 + ((r() + t * (1.3 + r() * 0.5)) % 1) * 760; if (x > -10 && x < 640 && y > -60) continue; g.moveTo(x, y); g.lineTo(x - 5, y + 34); } g.stroke(); }
  } else if (beat === 'gold') {
    ground(g, 1); whole(g); lacquer(g, 1, 0.5); gold(g, cut(1.1, 5, t), t);
    // 粉筒。軽く弾いて、粉を落とす
    const x = 320 + 170 * Math.sin(t * 1.15 - 0.9), y = 40 + 24 * Math.sin(t * 2.3), tap = Math.max(0, Math.sin(t * 13)) ** 6, on = cut(0.3, 0.9, t) * (1 - cut(5, 5.7, t)); g.save(); g.globalAlpha = on; g.translate(x + 40, y - 40 + tap * 4); g.rotate(-0.72); const tube = g.createLinearGradient(0, -13, 0, 13); tube.addColorStop(0, '#6b4a24'); tube.addColorStop(0.4, '#d9b06a'); tube.addColorStop(1, '#5b3d1c'); g.fillStyle = tube; g.fillRect(-60, -13, 150, 26); g.fillStyle = '#8a6430'; g.fillRect(-60, -15, 8, 30); g.fillRect(12, -14, 5, 28); g.fillRect(84, -15, 6, 30); g.restore();
    if (on > 0) for (let i = 0; i < 190; i++) { const a = r(), q = (t * (0.7 + a * 0.5) + r()) % 1, gx = x - 6 + (r() - 0.5) * (22 + 120 * q), gy = y + 8 + q * q * 330; g.fillStyle = `rgba(255,${200 + Math.floor(r() * 50)},${110 + Math.floor(r() * 80)},${on * (1 - q) * (0.35 + 0.65 * Math.abs(Math.sin(t * 9 + i)))})`; const z = 0.7 + r() * 1.7; g.fillRect(gx, gy, z, z); }
  } else if (beat === 'view') { const b = 4 * Math.sin(t * 0.8); ground(g, 1); g.save(); g.translate(CX, 460); g.rotate(b * 0.0012); g.translate(-CX, -460); whole(g); gold(g, 1, t + 0.8); g.restore(); if (!still) for (let i = 0; i < 40; i++) { const q = (r() + t * 0.05 * (0.5 + r())) % 1; g.fillStyle = `rgba(255,220,150,${0.5 * Math.sin(q * Math.PI) * Math.abs(Math.sin(t * 1.4 + i * 2))})`; g.beginPath(); g.arc(-160 + r() * 960, 480 - q * 620, 0.8 + r() * 1.6, 0, 7); g.fill(); } }
  else {
    // 足りない一片の所へ、染付の皿のかけらが降りてくる
    const q = ease(cut(0.9, 3, t)), h = make().shards.find((x) => x.guest)!, blank = make().none; ground(g, 1); whole(g); if (q < 1) { g.save(); g.clip(h.path); g.fillStyle = '#0a0706'; g.fill(body()); g.strokeStyle = '#8f6a4e'; g.lineWidth = 8; g.stroke(h.path); g.restore(); } if (q < 1) lacquer(g, 1, 0.5);
    pieces(g, (x) => (x.guest ? { k: 0.004 + 0.996 * q, img: make().some, lift: (1 - q) * 520 } : { k: 1, img: blank })); if (q >= 1) { lacquer(g, 1, 0.3); gold(g, cut(3.1, 5, t), t); }
  }
  g.restore(); const v = g.createRadialGradient(w / 2, h * 0.45, Math.min(w, h) * 0.3, w / 2, h * 0.5, Math.max(w, h) * 0.75); v.addColorStop(0, 'rgba(8,6,5,0)'); v.addColorStop(1, 'rgba(8,6,5,.78)'); g.fillStyle = v; g.fillRect(0, 0, w, h);
}
