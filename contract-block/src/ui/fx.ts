/** 手前の演出。硬貨・火花・ルーレット・紙吹雪。画面全体を覆う1枚の canvas に描き、動く物がないときは止まる */
import { glow } from './scene';

export interface Pt { x: number; y: number }
interface Bit { kind: 'coin' | 'spark' | 'dust' | 'paper' | 'text' | 'ring'; x: number; y: number; vx: number; vy: number; age: number; life: number; color: string; size: number; spin: number; path?: Pt[]; text?: string; hit?: () => void }
interface Wheel { at: Pt; r: number; p: number; win: boolean; age: number; ms: number; color: string; rest: number; tick: number }
const TAU = Math.PI * 2, rand = (a: number, b: number) => a + Math.random() * (b - a);

class Fx {
  private c: HTMLCanvasElement | null = null; private bits: Bit[] = []; private wheels: Wheel[] = []; private raf = 0; private last = 0; private hold = 0;
  private wires: { a: number; b: number; ca: string; cb: string; hot: boolean }[] = [];
  readonly calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  onTick: () => void = () => undefined;

  mount(c: HTMLCanvasElement | null) { this.c = c; this.kick(); }
  clear() { this.bits = this.bits.filter((b) => b.kind === 'paper'); this.wheels = []; this.hold = 0; }
  rect(plot: number): DOMRect | null { return document.querySelector(`[data-plot="${plot}"]`)?.getBoundingClientRect() ?? null; }
  center(plot: number): Pt | null { const r = this.rect(plot); return r && { x: r.x + r.width / 2, y: r.y + r.height * 0.5 }; }
  private purse(): Pt { const r = document.querySelector('.cash')?.getBoundingClientRect(); return r ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : { x: 160, y: 30 }; }

  setWires(w: Fx['wires']) { this.wires = w; this.kick(); }
  /** 当たる瞬間の「止め」。ミリ秒だけ全部を凍らせる */
  freeze(ms: number) { if (!this.calm) this.hold = ms / 1000; }

  /** 財布と店のあいだを硬貨が飛ぶ */
  pay(plot: number, amount: number, toYou: boolean) {
    const a = this.center(plot), b = this.purse(); if (!a) return;
    const n = Math.min(18, 5 + Math.round(amount / 45)), [from, to] = toYou ? [a, b] : [b, a];
    for (let i = 0; i < n; i++) {
      const m = { x: (from.x + to.x) / 2 + rand(-70, 70), y: Math.min(from.y, to.y) + (toYou ? rand(10, 90) : rand(30, 130)) };
      this.coin(curve(from, m, to), i * 0.026, 0.46, i === n - 1 ? () => { this.burst(to, '#ffd36b', 8); if (toYou) this.bump(); } : undefined);
    }
  }
  /** 住民の金は、道路づたいに店へ流れる */
  flow(from: number | null, to: number, color: string, amount: number) {
    const a = from === null ? null : this.rect(from), b = this.rect(to); if (!a || !b || from === to || this.bits.length > 150) return;
    const cell = a.width, gap = Math.max(8, Math.abs(b.x - a.x) > cell ? 20 : 18), below = a.bottom + gap / 2 < innerHeight - 190, y = below ? a.bottom + gap / 2 - 1 : a.y - gap / 2 + 1, x = b.x >= a.x ? b.x - gap / 2 : b.right + gap / 2;
    const path = [{ x: a.x + cell / 2, y: below ? a.bottom - 14 : a.y + 20 }, { x: a.x + cell / 2, y }, { x, y }, { x, y: b.bottom - 30 }, { x: b.x + b.width / 2, y: b.bottom - 34 }];
    const n = Math.min(5, 2 + Math.floor(amount / 120));
    for (let i = 0; i < n; i++) this.coin(path, i * 0.05, 0.62, undefined, color);
  }
  private coin(path: Pt[], delay: number, life: number, hit?: () => void, color = '#ffd36b') { if (this.calm) { hit?.(); return; } this.add({ kind: 'coin', x: path[0]!.x, y: path[0]!.y, vx: 0, vy: 0, age: -delay, life, color, size: color === '#ffd36b' ? rand(5, 6.6) : 3.6, spin: rand(0, 6), path, hit }); }
  private bump() { document.querySelector('.cash')?.animate([{ transform: 'scale(1.16)' }, { transform: 'scale(1)' }], { duration: 260, easing: 'cubic-bezier(.2,1.6,.4,1)' }); }

  burst(p: Pt, color: string, n = 16) { if (this.calm) return; this.add({ kind: 'ring', ...p, vx: 0, vy: 0, age: 0, life: 0.32, color, size: 14 + n, spin: 0 }); for (let i = 0; i < n; i++) { const a = rand(0, TAU), v = rand(60, 240); this.add({ kind: 'spark', ...p, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, age: 0, life: rand(0.25, 0.6), color, size: rand(1.4, 2.6), spin: 0 }); } }
  /** 店がつぶれる：火花、瓦礫、土煙 */
  collapse(plot: number) {
    this.wires = []; const r = this.rect(plot); if (!r || this.calm) return;
    for (let i = 0; i < 26; i++) this.add({ kind: 'spark', x: r.x + rand(0.12, 0.88) * r.width, y: r.y + r.height * rand(0.3, 0.5), vx: rand(-150, 150), vy: rand(-230, 10), age: -rand(0, 0.14), life: rand(0.4, 0.9), color: i % 3 ? '#ffd36b' : '#fff3d0', size: rand(1.4, 2.8), spin: 0 });
    for (let i = 0; i < 14; i++) this.add({ kind: 'dust', x: r.x + rand(0, 1) * r.width, y: r.bottom - 22, vx: rand(-40, 40), vy: rand(-46, -10), age: -0.3, life: rand(0.7, 1.3), color: '#8b93a8', size: rand(9, 20), spin: 0 });
  }
  rise(plot: number, color: string) {
    const r = this.rect(plot); if (!r || this.calm) return;
    for (let i = 0; i < 16; i++) this.add({ kind: 'dust', x: r.x + rand(0, 1) * r.width, y: r.bottom - 22, vx: rand(-70, 70), vy: rand(-30, -4), age: -rand(0, 0.25), life: rand(0.5, 1), color: '#9aa4bd', size: rand(7, 15), spin: 0 });
    setTimeout(() => this.burst({ x: r.x + r.width / 2, y: r.y + r.height * 0.45 }, color, 22), 430);
  }
  text(p: Pt, text: string, color: string, size = 26) { this.add({ kind: 'text', ...p, vx: 0, vy: -34, age: 0, life: 1.25, color, size, spin: 0, text }); }
  over(plot: number, text: string, color: string, size?: number) { const r = this.rect(plot); if (r) this.text({ x: r.x + r.width / 2, y: r.y + r.height * 0.3 }, text, color, size); }
  confetti() { if (this.calm) return; const cs = ['#d9ff43', '#ff5e50', '#ffc53d', '#3ddcb0', '#b48cff', '#6cc2ff']; for (let i = 0; i < 170; i++) { const left = i % 2 === 0; this.add({ kind: 'paper', x: left ? -10 : innerWidth + 10, y: innerHeight * rand(0.55, 0.85), vx: (left ? 1 : -1) * rand(180, 820), vy: rand(-900, -320), age: -rand(0, 0.5), life: rand(2.6, 4.4), color: cs[i % cs.length]!, size: rand(5, 9), spin: rand(-9, 9) }); } }

  /** 勝率をそのまま面積にしたルーレット。針が止まった所が結果になる */
  wheel(plot: number, p: number, win: boolean, ms: number, color: string) {
    const r = this.rect(plot); if (!r) return;
    const inside = win ? rand(0.15, 0.85) * p : p + rand(0.12, 0.88) * (1 - p);
    this.wheels.push({ at: { x: r.x + r.width / 2, y: r.y + r.height / 2 }, r: Math.min(62, r.height * 0.52), p, win, age: 0, ms: ms / 1000, color, rest: inside * TAU, tick: 0 }); this.kick();
  }

  private add(b: Bit) { this.bits.push(b); this.kick(); }
  private kick() { if (!this.raf && this.c) { this.last = performance.now(); this.raf = requestAnimationFrame(this.frame); } }
  private frame = (now: number) => {
    this.raf = 0;
    const c = this.c; if (!c) return;
    let dt = Math.min(0.05, (now - this.last) / 1000); this.last = now;
    if (this.hold > 0) { this.hold -= dt; dt = 0; }
    const d = Math.min(1.5, devicePixelRatio || 1), w = innerWidth, h = innerHeight;
    if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); }
    const g = c.getContext('2d')!; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h);
    if (this.wires.length) {
      // 狭い画面では、上に貼りついた柱の下に電線を潜らせる
      const top = w <= 960 ? document.querySelector('.rail')?.getBoundingClientRect().bottom ?? 0 : 0;
      g.save(); g.beginPath(); g.rect(0, top, w, h - top); g.clip();
      for (const q of this.wires) this.drawWire(g, q, now / 1000);
      g.restore();
    }
    this.bits = this.bits.filter((b) => { b.age += dt; if (b.age >= b.life) { b.hit?.(); return false; } if (b.age > 0) this.bit(g, b, dt); return true; });
    this.wheels = this.wheels.filter((q) => { q.age += dt; this.drawWheel(g, q); return q.age < q.ms + 0.62; });
    if (this.bits.length || this.wheels.length || (this.wires.length && !this.calm)) this.raf = requestAnimationFrame(this.frame);
  };

  private bit(g: CanvasRenderingContext2D, b: Bit, dt: number) {
    const k = b.age / b.life;
    if (b.kind === 'coin' && b.path) {
      const e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2, p = along(b.path, e), q = along(b.path, Math.max(0, e - 0.025));
      g.globalCompositeOperation = 'lighter'; g.strokeStyle = b.color; g.globalAlpha = 0.5; g.lineWidth = b.size * 0.8; g.lineCap = 'round'; g.beginPath(); g.moveTo(q.x, q.y); g.lineTo(p.x, p.y); g.stroke(); g.globalAlpha = 0.55; g.drawImage(glow(b.color), p.x - 11, p.y - 11, 22, 22); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
      g.fillStyle = b.color; g.beginPath(); g.ellipse(p.x, p.y, b.size * Math.max(0.25, Math.abs(Math.cos(b.spin + b.age * 15))), b.size, 0, 0, TAU); g.fill(); g.strokeStyle = '#0b0e1599'; g.lineWidth = 1; g.stroke(); return;
    }
    if (b.kind === 'ring') { g.globalAlpha = 1 - k; g.strokeStyle = b.color; g.lineWidth = 3 * (1 - k) + 0.5; g.beginPath(); g.arc(b.x, b.y, b.size * (0.3 + 1.2 * (1 - (1 - k) ** 3)), 0, TAU); g.stroke(); g.globalAlpha = 1; return; }
    if (b.kind === 'text') { const pop = k < 0.1 ? 0.6 + 5.5 * k : 1.15 - Math.min(0.15, (k - 0.1) * 1.5); g.save(); g.translate(b.x, b.y - 34 * (1 - (1 - k) ** 3)); g.scale(pop, pop); g.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1; g.font = `400 ${b.size}px 'Dela Gothic One','IBM Plex Sans JP',sans-serif`; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = 6; g.strokeStyle = '#0b0e15'; g.strokeText(b.text!, 0, 0); g.fillStyle = b.color; g.fillText(b.text!, 0, 0); g.restore(); return; }
    b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.kind === 'dust') { b.vx *= 0.96; const s = b.size * (1.6 + 2 * k); g.globalAlpha = 0.6 * (1 - k); g.drawImage(glow(b.color), b.x - s, b.y - s, s * 2, s * 2); }
    if (b.kind === 'spark') { b.vy += 620 * dt; g.globalCompositeOperation = 'lighter'; g.globalAlpha = 1 - k * k; g.strokeStyle = b.color; g.lineWidth = b.size; g.lineCap = 'round'; g.beginPath(); g.moveTo(b.x, b.y); g.lineTo(b.x - b.vx * 0.03, b.y - b.vy * 0.03); g.stroke(); g.globalCompositeOperation = 'source-over'; }
    if (b.kind === 'paper') { b.vx *= 0.975; b.vy = Math.min(170, b.vy + 900 * dt); g.save(); g.translate(b.x + Math.sin(b.age * 4 + b.spin) * 8, b.y); g.rotate(b.age * b.spin); g.scale(1, Math.cos(b.age * b.spin * 1.7)); g.globalAlpha = k > 0.8 ? (1 - k) * 5 : 1; g.fillStyle = b.color; g.fillRect(-b.size / 2, -b.size / 3, b.size, b.size * 0.66); g.restore(); }
    g.globalAlpha = 1;
  }

  private drawWheel(g: CanvasRenderingContext2D, q: Wheel) {
    const k = Math.min(1, q.age / q.ms), e = 1 - (1 - k) ** 3.2, done = k >= 1, grow = Math.min(1, q.age / 0.14), out = Math.max(0, (q.age - q.ms - 0.4) / 0.22), a = -Math.PI / 2 + q.rest * 1 + (e - 1) * TAU * 3.5;
    const notch = Math.floor(a / (TAU / 18)); if (notch !== q.tick) { q.tick = notch; if (!done) this.onTick(); }
    g.save(); g.translate(q.at.x, q.at.y); g.scale(grow, grow); g.globalAlpha = 1 - out;
    g.fillStyle = '#090b11f2'; g.beginPath(); g.arc(0, 0, q.r + 7, 0, TAU); g.fill();
    g.lineWidth = q.r * 0.3; const r = q.r * 0.82, s = -Math.PI / 2;
    g.strokeStyle = done && q.win ? '#343d50' : '#4b566e'; g.beginPath(); g.arc(0, 0, r, s + q.p * TAU, s + TAU); g.stroke();
    g.strokeStyle = done && !q.win ? '#2d5c49' : '#55e39a'; g.beginPath(); g.arc(0, 0, r, s, s + q.p * TAU); g.stroke();
    g.strokeStyle = '#090b11'; g.lineWidth = 1.5; for (let i = 0; i < 18; i++) { const t = (i * TAU) / 18; g.beginPath(); g.moveTo(Math.cos(t) * r * 0.8, Math.sin(t) * r * 0.8); g.lineTo(Math.cos(t) * r * 1.2, Math.sin(t) * r * 1.2); g.stroke(); }
    g.strokeStyle = '#fff'; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(Math.cos(a) * q.r * 0.42, Math.sin(a) * q.r * 0.42); g.lineTo(Math.cos(a) * (q.r + 4), Math.sin(a) * (q.r + 4)); g.stroke();
    g.fillStyle = done ? (q.win ? '#55e39a' : '#ff7a70') : '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `400 ${q.r * (done ? 0.34 : 0.3)}px 'Dela Gothic One','IBM Plex Sans JP',sans-serif`; g.fillText(done ? (q.win ? '当たり' : 'はずれ') : `${Math.round(q.p * 1000) / 10}%`, 0, 1);
    g.restore();
  }

  /** 台に置いた店を、置いた順に結ぶ電線。先の店から次の店へ光が走る */
  private drawWire(g: CanvasRenderingContext2D, w: Fx['wires'][number], t: number) {
    const a = this.rect(w.a), b = this.rect(w.b); if (!a || !b) return;
    const p = { x: a.x + a.width / 2, y: a.y + 24 }, q = { x: b.x + b.width / 2, y: b.y + 24 }, d = Math.hypot(q.x - p.x, q.y - p.y), m = { x: (p.x + q.x) / 2, y: Math.max(p.y, q.y) + Math.min(60, 18 + d * 0.1) };
    const grad = g.createLinearGradient(p.x, p.y, q.x + 0.1, q.y); grad.addColorStop(0, w.ca); grad.addColorStop(1, w.cb);
    const line = () => { g.beginPath(); g.moveTo(p.x, p.y); g.quadraticCurveTo(m.x, m.y, q.x, q.y); g.stroke(); };
    g.lineCap = 'round'; g.strokeStyle = '#07090f'; g.lineWidth = 7; line(); g.strokeStyle = grad; g.lineWidth = 2.5; line();
    g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.22; g.lineWidth = 10; line(); g.globalAlpha = 1;
    const path = curve(p, m, q); for (let i = 0; i < 3; i++) { const z = along(path, ((t * (w.hot ? 1.5 : 0.55) + i / 3) % 1)); g.drawImage(glow('#ffffff'), z.x - 12, z.y - 12, 24, 24); }
    g.globalCompositeOperation = 'source-over';
    for (const [z, c] of [[p, w.ca], [q, w.cb]] as const) { g.fillStyle = '#07090f'; g.beginPath(); g.arc(z.x, z.y, 6.5, 0, TAU); g.fill(); g.fillStyle = c; g.beginPath(); g.arc(z.x, z.y, 4, 0, TAU); g.fill(); }
  }
}
function curve(a: Pt, m: Pt, b: Pt): Pt[] { return Array.from({ length: 17 }, (_, i) => { const t = i / 16, u = 1 - t; return { x: u * u * a.x + 2 * u * t * m.x + t * t * b.x, y: u * u * a.y + 2 * u * t * m.y + t * t * b.y }; }); }
/** 折れ線を長さの割合で進んだ点 */
function along(path: Pt[], k: number): Pt {
  let sum = 0; const len = path.slice(1).map((p, i) => { const d = Math.hypot(p.x - path[i]!.x, p.y - path[i]!.y); sum += d; return d; });
  let at = k * sum; for (let i = 0; i < len.length; i++) { if (at <= len[i]! || i === len.length - 1) { const f = len[i] ? at / len[i]! : 0, a = path[i]!, b = path[i + 1]!; return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f }; } at -= len[i]!; }
  return path[0]!;
}
export const fx = new Fx();
