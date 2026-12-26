/** 街の景色。建物・車・人・雨を1枚の canvas に描く。ルールは知らず、渡された見た目だけを描く */
import type { Kind } from '../engine';

export interface LotLook { x: number; y: number; w: number; h: number; plot: number; kind: Kind | null; vip: boolean; you: boolean; taped: boolean; busy: number }
type G = CanvasRenderingContext2D;
interface Win { x: number; y: number; h: number; c: number }
interface Mass { x: number; w: number; h: number }
interface Live { look: LotLook; masses: Mass[]; wins: Win[]; grow: number; power: number; roof: { x: number; y: number }; base: number }
interface Car { row: boolean; line: number; at: number; v: number; dir: 1 | -1; hue: string }

export const NEON: Record<Kind, string> = { casino: '#ff5e50', loan: '#ffc53d', insurance: '#3ddcb0', fund: '#b48cff', pact: '#6cc2ff', relief: '#ff8fc6' };
const YOU = '#d9ff43';
/** 壁の色 [明るい面, 暗い面, 屋上]。1色に揃えず、隣と違う街並みにする */
const WALLS = [['#46558a', '#242e50', '#7284ba'], ['#33636b', '#1b363f', '#5b939b'], ['#6b4475', '#38264a', '#9b6ba6'], ['#7c4e50', '#412b32', '#ac7878'], ['#51617b', '#2b3547', '#7c90ad'], ['#5a5290', '#302c52', '#857cc0']];
const FOOT = 25, D = 9, UP = 5;
const hash = (n: number) => { let x = (n * 2654435761) >>> 0; x ^= x >>> 15; return (Math.imul(x, 2246822519) >>> 0) / 4294967296; };
const outBack = (t: number) => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2;
const TAU = Math.PI * 2;

const glows = new Map<string, HTMLCanvasElement>();
/** ぼけた光の玉。影やフィルターを毎回計算しないよう、色ごとに1枚だけ作る */
export function glow(color: string): HTMLCanvasElement {
  let c = glows.get(color);
  if (!c) {
    c = document.createElement('canvas'); c.width = c.height = 96;
    const g = c.getContext('2d')!, r = g.createRadialGradient(48, 48, 0, 48, 48, 48);
    r.addColorStop(0, color); r.addColorStop(0.25, `${color}88`); r.addColorStop(0.6, `${color}22`); r.addColorStop(1, `${color}00`);
    g.fillStyle = r; g.fillRect(0, 0, 96, 96); glows.set(color, c);
  }
  return c;
}
const shine = (g: G, color: string, x: number, y: number, rx: number, ry: number, a: number) => { g.globalAlpha = a; g.drawImage(glow(color), x - rx, y - ry, rx * 2, ry * 2); g.globalAlpha = 1; };

/** 3枚を重ねる。宵と夜は焼き込んだ背景で、切り替えは不透明度だけ。毎コマ描くのは live の飾り・車・雨だけにして負荷を抑える */
export class Scene {
  private dusk = document.createElement('canvas'); private late = document.createElement('canvas'); private live = document.createElement('canvas');
  private lots: Live[] = []; private w = 0; private h = 0; private dpr = 1;
  private cars: Car[] = []; private rows: number[] = []; private cols: number[] = []; private gap = 0;
  private raf = 0; private last = 0; private t = 0; private dark = 0; private night = false; private wink = 0;
  private still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /** open は地面を塗らず、背後の空を見せる（表紙用） */
  constructor(host: HTMLElement, private open = false) { for (const c of [this.dusk, this.late, this.live]) host.append(c); this.late.className = 'late'; }
  start() { this.last = performance.now(); const f = (now: number) => { this.raf = requestAnimationFrame(f); if (now - this.last < 30) return; const dt = Math.min(0.08, (now - this.last) / 1000); this.last = now; this.step(dt); }; if (!this.still) this.raf = requestAnimationFrame(f); }
  stop() { cancelAnimationFrame(this.raf); for (const c of [this.dusk, this.late, this.live]) c.remove(); }
  setNight(v: boolean) { this.night = v; this.late.style.opacity = v ? '1' : '0'; }

  /** 見た目を更新する。新しく建った店はせり上がり、差し押さえられた店は停電する */
  set(looks: LotLook[], w: number, h: number, zoom = 1) {
    const dpr = Math.min(1.5, devicePixelRatio || 1) * zoom, fresh = w !== this.w || h !== this.h || dpr !== this.dpr;
    if (fresh) { this.w = w; this.h = h; this.dpr = dpr; for (const c of [this.dusk, this.late, this.live]) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); } }
    const old = this.lots, stale: Live[] = [];
    this.lots = looks.map((look, i) => {
      const was = old[i], built = look.kind !== null || look.taped, had = was ? was.look.kind !== null || was.look.taped : built;
      const same = was && was.look.x === look.x && was.look.y === look.y && was.look.w === look.w && was.look.h === look.h;
      const l: Live = { ...(same ? was : plan(look)), look, grow: built ? (had ? was?.grow ?? 1 : 0) : 0, power: was ? was.power : look.taped ? 0 : 1 };
      if (this.still) { l.grow = built ? 1 : 0; l.power = look.taped ? 0 : 1; }
      if (!same || was.look.kind !== look.kind || was.look.taped !== look.taped || was.look.you !== look.you || Math.abs(was.look.busy - look.busy) > 0.12) stale.push(l); else l.look = { ...look, busy: look.busy };
      return l;
    });
    const a = this.lots[0]?.look, b = this.lots[1]?.look;
    this.gap = a && b && looks.length === 16 ? b.x - a.x - a.w : 0;
    if (this.gap > 0) {
      this.cols = [0, 1, 2].map((i) => looks[i]!.x + looks[i]!.w + this.gap / 2);
      this.rows = [0, 4, 8].map((i) => looks[i]!.y + looks[i]!.h + this.gap / 2);
      if (!this.cars.length && this.gap >= 14) this.cars = Array.from({ length: 11 }, (_, i) => ({ row: i % 2 === 0, line: i % 3, at: hash(i + 5) * 900, v: 34 + hash(i + 40) * 26, dir: hash(i + 70) > 0.5 ? 1 : -1, hue: ['#ffe9c4', '#dfe9ff', '#ffd98a'][i % 3]! }));
    }
    if (fresh || stale.length > 8) this.bake(); else for (const l of stale) this.cell(l);
    if (this.still) this.step(0);
  }

  private step(dt: number) {
    this.t += dt; this.dark += ((this.night ? 1 : 0) - this.dark) * Math.min(1, dt * 3);
    for (const l of this.lots) {
      const goal = l.look.taped ? 0 : 1, up = l.look.kind !== null || l.look.taped; let moved = false;
      if (up && l.grow < 1) { l.grow = Math.min(1, l.grow + dt / 0.65); moved = true; }
      if (Math.abs(goal - l.power) > 0.004) { l.power += (goal - l.power) * Math.min(1, dt * (goal ? 5 : 2.6)); if (Math.abs(goal - l.power) <= 0.004) l.power = goal; moved = true; }
      if (moved) this.cell(l, this.night ? 1 : 0, l.grow === 1 && l.power === goal);
    }
    // 窓の明かりは、一度に1軒ずつ静かに入れ替わる
    if (this.lots.length && (this.wink += dt) > 0.5) { this.wink = 0; const l = this.lots[Math.floor(hash(Math.floor(this.t * 2)) * this.lots.length)]!; if (l.power === 1 && l.grow === 1) this.cell(l, this.night ? 1 : 0); }
    this.draw(dt);
  }

  private bake() {
    for (const [c, k] of [[this.dusk, 0], [this.late, 1]] as const) {
      const g = c.getContext('2d')!; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      this.ground(g, k);
    }
    for (const l of this.lots) this.cell(l);
  }
  /** 1区画だけを塗り直す */
  private cell(l: Live, only?: number, both?: boolean) {
    for (const [c, k] of [[this.dusk, 0], [this.late, 1]] as const) {
      if (only !== undefined && !both && only !== k) continue;
      const g = c.getContext('2d')!, { x, y, w, h } = l.look, side = this.gap / 2, low = Math.max(4, this.gap);
      g.save(); g.beginPath(); g.rect(x - side, y - 1, w + side * 2 + (this.gap ? 0 : 0), h + low); g.clip();
      if (this.open) g.clearRect(x - side, y - 1, w + side * 2, h + low);
      this.ground(g, k); lotBase(g, l, this.open);
      if (k && !this.open) { g.fillStyle = 'rgba(4,5,14,.4)'; g.fillRect(x - side, y - 1, w + side * 2, h + low); }
      this.windows(g, l, k); g.globalCompositeOperation = 'lighter'; this.lights(g, l, k); g.restore();
    }
  }
  private ground(g: G, k: number) {
    if (this.open) return;
    const gp = this.gap;
    g.fillStyle = k ? '#090c15' : '#111522'; g.beginPath(); g.roundRect(0, 0, this.w, this.h, 8); g.fill();
    if (!k) { const s = g.createLinearGradient(0, 0, this.w * 0.7, this.h); s.addColorStop(0, 'rgba(255,140,96,.16)'); s.addColorStop(0.55, 'rgba(120,80,200,.02)'); g.fillStyle = s; g.beginPath(); g.roundRect(0, 0, this.w, this.h, 8); g.fill(); }
    if (gp < 10) return;
    g.fillStyle = '#3c4660';
    for (const y of this.rows) for (let x = 6; x < this.w; x += 20) if (!this.cols.some((c) => Math.abs(c - x - 5) < gp)) g.fillRect(x, y - 0.75, 10, 1.5);
    for (const x of this.cols) for (let y = 6; y < this.h; y += 20) if (!this.rows.some((c) => Math.abs(c - y - 5) < gp)) g.fillRect(x - 0.75, y, 1.5, 10);
    g.fillStyle = '#4a5674';
    for (const y of this.rows) for (const x of this.cols) for (let i = -2; i <= 2; i++) { g.fillRect(x - gp / 2 - 6, y + i * 3.6 - 1, 5, 2); g.fillRect(x + gp / 2 + 1, y + i * 3.6 - 1, 5, 2); }
  }

  private windows(g: G, l: Live, k: number) {
    if (l.grow < 0.98 || l.power < 0.03) return;
    const paths = [new Path2D(), new Path2D(), new Path2D()], more = 0.38 + 0.2 * k, seed = l.look.plot * 991;
    l.wins.forEach((w, i) => {
      const r = hash(seed + i * 13), flip = Math.floor(this.t / (9 + r * 16) + r * 9), on = hash(seed + i * 7 + flip * 101) < more + l.look.busy * 0.25;
      // 停電は、上の階から順に落ちていく
      if (on && (l.power > 0.97 || w.h <= l.power * 1.15)) paths[w.c]!.rect(w.x, w.y, 4.5, 5.5);
    });
    ['#ffd489', '#a9d2ff', '#ffb070'].forEach((c, i) => { g.fillStyle = c; g.globalAlpha = 0.76 + 0.24 * k; g.fill(paths[i]!); }); g.globalAlpha = 1;
  }
  /** 看板の光が、壁と濡れた路面ににじむ */
  private lights(g: G, l: Live, k: number) {
    const { look } = l, color = look.taped ? null : look.kind && NEON[look.kind], cx = look.x + look.w / 2, ground = look.y + look.h - FOOT;
    if (look.you) shine(g, YOU, cx, ground + 8, look.w * 0.5, 26, 0.24);
    if (!color || l.grow < 0.6) return;
    shine(g, color, cx, look.y + look.h * 0.47, look.w * 0.5, look.h * 0.48, (0.24 + 0.2 * k + look.busy * 0.2) * l.power);
    shine(g, color, cx, ground - 2, look.w * 0.3, 15, (0.5 + 0.2 * k) * l.power);
    if (this.gap >= 14) for (let i = 0; i < 5; i++) shine(g, color, cx + (i - 2) * look.w * 0.13 + hash(look.plot * 5 + i) * 6, look.y + look.h + this.gap * 0.42, 5 + (i % 2) * 4, this.gap * 0.55, (0.24 + 0.34 * k) * l.power);
  }

  private draw(dt: number) {
    const g = this.live.getContext('2d')!, k = this.dark;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.live.width, this.live.height); g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    if (this.gap >= 14) this.traffic(g, dt, k);
    if (k > 0.05) { this.beams(g, k); this.rain(g, this.t, k); }
    for (const l of this.lots) if (l.look.kind && l.grow > 0.6) { g.save(); g.translate(l.roof.x, l.look.y + l.look.h - FOOT - l.base * outBack(l.grow)); const z = Math.min(1.25, l.look.h / 118); g.scale(z, z); ornament(g, l.look.kind, this.t + l.look.plot, l.power, l.look.busy); g.restore(); }
  }
  /** 中心街の夜は、屋上から探照灯が振れる */
  private beams(g: G, k: number) {
    for (const l of this.lots) if (l.look.vip && !l.look.taped) for (const s of [-1, 1]) {
      const a = -Math.PI / 2 + s * (0.3 + 0.25 * Math.sin(this.t * 0.5 + l.look.plot)), y = l.look.y + l.look.h - FOOT - l.base, len = l.look.h * 1.4;
      const b = g.createLinearGradient(l.roof.x, y, l.roof.x + Math.cos(a) * len, y + Math.sin(a) * len); b.addColorStop(0, `rgba(255,226,160,${0.22 * k})`); b.addColorStop(1, 'rgba(255,226,160,0)');
      g.fillStyle = b; g.beginPath(); g.moveTo(l.roof.x, y); g.lineTo(l.roof.x + Math.cos(a - 0.07) * len, y + Math.sin(a - 0.07) * len); g.lineTo(l.roof.x + Math.cos(a + 0.07) * len, y + Math.sin(a + 0.07) * len); g.fill();
    }
  }
  /** 車は交差点の信号と前の車を守る */
  private traffic(g: G, dt: number, k: number) {
    const green = Math.floor(this.t / 4) % 2 === 0;
    for (const c of this.cars) {
      const len = c.row ? this.w : this.h, stops = c.row ? this.cols : this.rows, lane = (c.row ? this.rows : this.cols)[c.line]! + c.dir * this.gap * 0.22 * (c.row ? 1 : -1);
      const ahead = (p: number) => (p - c.at) * c.dir;
      const red = c.row !== green && stops.some((s) => { const d = ahead(s) - this.gap * 0.5 - 8; return d > 0 && d < 12; });
      const jam = this.cars.some((o) => o !== c && o.row === c.row && o.line === c.line && o.dir === c.dir && ahead(o.at) > 0 && ahead(o.at) < 18);
      if (!red && !jam) c.at += c.dir * c.v * dt * (1 + k * 0.35);
      if (c.at < -20) c.at = len + 15; if (c.at > len + 20) c.at = -15;
      const x = c.row ? c.at : lane, y = c.row ? lane : c.at;
      g.save(); g.translate(x, y); g.rotate(c.row ? (c.dir > 0 ? 0 : Math.PI) : c.dir * Math.PI / 2);
      const beam = g.createLinearGradient(5, 0, 34, 0); beam.addColorStop(0, `${c.hue}66`); beam.addColorStop(1, `${c.hue}00`);
      g.fillStyle = beam; g.beginPath(); g.moveTo(5, -2); g.lineTo(34, -8); g.lineTo(34, 8); g.lineTo(5, 2); g.fill();
      g.fillStyle = '#56627f'; g.beginPath(); g.roundRect(-6, -3, 12, 6, 2); g.fill(); g.fillStyle = '#232b3f'; g.fillRect(-3, -2.2, 5.5, 4.4);
      g.fillStyle = c.hue; g.fillRect(4.6, -2.6, 1.8, 1.8); g.fillRect(4.6, 0.8, 1.8, 1.8); g.fillStyle = red || jam ? '#ff3b30' : '#a3221c'; g.fillRect(-6.6, -2.6, 1.6, 1.8); g.fillRect(-6.6, 0.8, 1.6, 1.8);
      g.restore();
    }
  }
  private rain(g: G, t: number, k: number) {
    g.strokeStyle = `rgba(170,200,255,${0.2 * k})`; g.lineWidth = 1; g.beginPath();
    for (let i = 0; i < 80; i++) { const v = 380 + hash(i) * 240, y = (hash(i + 200) * this.h + t * v) % (this.h + 30) - 15, x = (hash(i + 400) * (this.w + 60) - (y * 0.12) + 30); g.moveTo(x, y); g.lineTo(x - 1.7, y + 13); }
    g.stroke();
  }
}

/** 区画の番号から、いつも同じ形の建物を決める */
function plan(l: LotLook): Omit<Live, 'look' | 'grow' | 'power'> {
  const ground = l.y + l.h - FOOT, room = l.h - FOOT, w = l.w - 18, s = l.plot * 7, z = Math.min(1.25, l.h / 118), mid = Math.max(26, room - 27 * z) * (l.vip ? 1 : 0.94);
  const a = 0.26 + hash(s + 1) * 0.08, b = 0.4, wide = [a, b, 1 - a - b], tall = [0.52 + hash(s + 2) * 0.42, 1, 0.5 + hash(s + 3) * 0.44];
  const masses: Mass[] = []; let x = l.x + 6;
  wide.forEach((v, i) => { masses.push({ x, w: v * w, h: mid * tall[i]! }); x += v * w; });
  const wins: Win[] = [];
  masses.forEach((m, i) => { const cols = Math.floor((m.w - 5) / 9), rows = Math.floor((m.h - 13) / 10), pad = (m.w - cols * 9 + 4.5) / 2; for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const n = wins.length + i; wins.push({ x: m.x + pad + c * 9, y: ground - m.h + 5 + r * 10, h: 1 - r / Math.max(1, rows), c: hash(n + s) > 0.8 ? 1 : hash(n * 3 + s) > 0.75 ? 2 : 0 }); } });
  const m = masses[1]!;
  return { masses, wins, roof: { x: m.x + m.w / 2 + D / 2, y: ground - mid }, base: mid + UP / 2 };
}

function lotBase(g: G, l: Live, open: boolean) {
  const { look } = l, ground = look.y + look.h - FOOT, color = look.kind ? NEON[look.kind] : '#7d8aa3';
  g.fillStyle = look.vip ? '#241f36' : '#161c2a'; g.beginPath(); if (open) g.rect(look.x, ground, look.w, FOOT); else g.roundRect(look.x, look.y, look.w, look.h, 5); g.fill();
  g.fillStyle = look.vip ? '#6b5a35' : '#313b52'; g.fillRect(look.x + 2, ground, look.w - 4, 2);
  if (look.kind === null && !look.taped) { // 更地：杭と縄だけ
    g.strokeStyle = look.you ? YOU : '#6a7690'; g.lineWidth = 1.5; const x0 = look.x + 14, x1 = look.x + look.w - 14;
    for (let i = 0; i < 6; i++) { const x = x0 + ((x1 - x0) * i) / 5; g.beginPath(); g.moveTo(x, ground); g.lineTo(x, ground - 13); g.stroke(); }
    g.globalAlpha = 0.6; g.beginPath(); for (let i = 0; i < 5; i++) { const a = x0 + ((x1 - x0) * i) / 5, b = x0 + ((x1 - x0) * (i + 1)) / 5; g.moveTo(a, ground - 11); g.quadraticCurveTo((a + b) / 2, ground - 5, b, ground - 11); } g.stroke(); g.globalAlpha = 1;
    return;
  }
  const up = outBack(Math.max(0, l.grow));
  g.save(); g.beginPath(); g.rect(look.x - 2, look.y - 30, look.w + 16, look.h - FOOT + 30); g.clip();
  l.masses.forEach((m, i) => {
    const [face, side, roof] = WALLS[(look.plot * 5 + i * 2) % WALLS.length] as [string, string, string], h = m.h * up, y = ground - h;
    g.fillStyle = side; g.beginPath(); g.moveTo(m.x + m.w, y); g.lineTo(m.x + m.w + D, y - UP); g.lineTo(m.x + m.w + D, ground); g.lineTo(m.x + m.w, ground); g.fill();
    g.fillStyle = roof; g.beginPath(); g.moveTo(m.x, y); g.lineTo(m.x + D, y - UP); g.lineTo(m.x + m.w + D, y - UP); g.lineTo(m.x + m.w, y); g.fill();
    const f = g.createLinearGradient(0, y, 0, ground); f.addColorStop(0, face); f.addColorStop(1, side); g.fillStyle = f; g.fillRect(m.x, y, m.w, h);
    g.fillStyle = 'rgba(255,255,255,.13)'; g.fillRect(m.x, y, m.w, 1.2);
    if (look.vip) { g.fillStyle = '#d9b45e'; g.fillRect(m.x, y, m.w, 2); }
  });
  if (l.grow >= 0.98) { g.fillStyle = 'rgba(8,10,20,.55)'; for (const w of l.wins) g.fillRect(w.x, w.y, 4.5, 5.5); }
  // 1階：日よけと入口
  const m = l.masses[1]!, ax = m.x - 5, aw = m.w + 10, n = Math.max(5, Math.round(aw / 9));
  if (l.grow > 0.5) {
    g.fillStyle = look.taped ? '#0c0e14' : '#fff1cf'; g.fillRect(m.x + 3, ground - 9, m.w - 6, 9);
    g.fillStyle = '#141826'; for (let x = m.x + 9; x < m.x + m.w - 6; x += 11) g.fillRect(x, ground - 9, 1.5, 9);
    for (let i = 0; i < n; i++) { g.fillStyle = look.taped ? (i % 2 ? '#39404f' : '#262c39') : i % 2 ? '#f1ece2' : color; g.beginPath(); g.moveTo(ax + (aw * i) / n + 1.5, ground - 15); g.lineTo(ax + (aw * (i + 1)) / n - 0.5, ground - 15); g.lineTo(ax + (aw * (i + 1)) / n, ground - 9); g.lineTo(ax + (aw * i) / n, ground - 9); g.fill(); }
  }
  g.restore();
}

/** 屋上の飾り。看板を読む前に、何の店か動きで分かる */
function ornament(g: G, kind: Kind, t: number, on: number, busy: number) {
  const c = on > 0.4 ? NEON[kind] : '#444c5d', dim = on > 0.4 ? '#fff6df' : '#6a7285', sp = 1 + busy * 2.4;
  g.lineWidth = 2; g.strokeStyle = '#59657f'; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -6); g.stroke();
  if (on < 0.4) t = 0;
  switch (kind) {
    case 'casino': { g.translate(0, -15); for (let i = 0; i < 8; i++) { const a = t * 1.1 * sp + (i * TAU) / 8; g.fillStyle = i % 2 ? '#1b1620' : c; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 10.5, a, a + TAU / 8); g.fill(); } g.strokeStyle = on > 0.4 ? '#ffd36b' : '#59657f'; g.lineWidth = 2.2; g.beginPath(); g.arc(0, 0, 11, 0, TAU); g.stroke(); g.fillStyle = dim; g.beginPath(); g.arc(0, 0, 2.6, 0, TAU); g.fill(); for (let i = 0; i < 10; i++) { g.globalAlpha = (i + Math.floor(t * 6 * sp)) % 3 === 0 ? 1 : 0.25; g.beginPath(); g.arc(Math.cos((i * TAU) / 10) * 14, Math.sin((i * TAU) / 10) * 14, 1.1, 0, TAU); g.fill(); } g.globalAlpha = 1; break; }
    case 'loan': { g.translate(0, -15); const q = Math.cos(t * 1.5 * sp), w = Math.max(0.12, Math.abs(q)); g.fillStyle = '#8a6112'; g.beginPath(); g.ellipse(1.5, 0, 11 * w, 11, 0, 0, TAU); g.fill(); g.fillStyle = c; g.beginPath(); g.ellipse(0, 0, 11 * w, 11, 0, 0, TAU); g.fill(); g.save(); g.scale(w, 1); g.strokeStyle = '#6b4a08'; g.lineWidth = 2; g.beginPath(); g.moveTo(-4.5, -6); g.lineTo(0, 0); g.lineTo(4.5, -6); g.moveTo(0, 0); g.lineTo(0, 7); g.moveTo(-4, 1); g.lineTo(4, 1); g.moveTo(-4, 4); g.lineTo(4, 4); g.stroke(); g.restore(); break; }
    case 'insurance': { g.rotate(Math.sin(t * 1.4 * sp) * 0.09); g.strokeStyle = dim; g.lineWidth = 1.8; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -24); g.stroke(); const w = 15 + Math.sin(t * 1.8) * 0.8; for (let i = 0; i < 4; i++) { const a = -w + (i * w) / 2, b = a + w / 2; g.fillStyle = i % 2 ? '#eafff8' : c; if (on < 0.4) g.fillStyle = i % 2 ? '#6a7285' : '#444c5d'; g.beginPath(); g.moveTo(0, -25); g.quadraticCurveTo(a * 0.95, -22, a, -10); g.quadraticCurveTo((a + b) / 2, -13.5, b, -10); g.quadraticCurveTo(b * 0.95, -22, 0, -25); g.fill(); } break; }
    case 'fund': { const a = Math.sin(t * 0.6 * sp) * 0.9, r = Math.cos(a) * 17; g.strokeStyle = c; g.lineWidth = 1.8; g.beginPath(); g.moveTo(-3, 0); g.lineTo(-3, -22); g.moveTo(2, 0); g.lineTo(2, -22); for (let y = 0; y > -20; y -= 5) { g.moveTo(-3, y); g.lineTo(2, y - 5); } g.stroke(); g.beginPath(); g.moveTo(-9 * Math.cos(a), -22); g.lineTo(r, -22); g.moveTo(0, -27); g.lineTo(r, -22); g.moveTo(0, -27); g.lineTo(-9 * Math.cos(a), -22); g.stroke(); g.fillStyle = '#59657f'; g.fillRect(-9 * Math.cos(a) - 3, -22, 6, 4); const y = -12 + Math.sin(t * 0.9) * 3; g.strokeStyle = dim; g.lineWidth = 1; g.beginPath(); g.moveTo(r * 0.85, -22); g.lineTo(r * 0.85, y); g.stroke(); g.fillStyle = dim; g.fillRect(r * 0.85 - 3.5, y, 7, 5); break; }
    case 'pact': { g.translate(0, -14); const o = 5.5 + Math.sin(t * 1.6) * 1.2; g.lineWidth = 3; g.strokeStyle = c; g.beginPath(); g.arc(-o, 0, 8, 0, TAU); g.stroke(); g.strokeStyle = dim; g.beginPath(); g.arc(o, 0, 8, 0, TAU); g.stroke(); g.strokeStyle = c; g.beginPath(); g.arc(-o, 0, 8, -0.9, 0.2); g.stroke(); break; }
    case 'relief': { const b = 1 + 0.16 * Math.max(0, Math.sin(t * 4 * sp)) ** 4; g.translate(0, -14); g.scale(b, b); g.fillStyle = c; g.beginPath(); g.moveTo(0, 10); g.bezierCurveTo(-16, -1, -11, -12, -4.5, -10); g.quadraticCurveTo(-1, -9, 0, -5); g.quadraticCurveTo(1, -9, 4.5, -10); g.bezierCurveTo(11, -12, 16, -1, 0, 10); g.fill(); g.fillStyle = dim; g.fillRect(-1.4, -5, 2.8, 8.4); g.fillRect(-4.2, -2.2, 8.4, 2.8); break; }
  }
}
