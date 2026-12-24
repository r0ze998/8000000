/**
 * 斜めを向いた頭部の作画部品。光は左上の提灯（琥珀）、右奥から臙脂の逆光。
 * 正面で設計した髪と眼鏡を warp で斜めへ回し、顔の輪郭と目鼻は斜め専用に描く。
 */
export type Expr = 'normal' | 'smirk' | 'shaken' | 'glitch' | 'blank' | 'angry' | 'sad' | 'laugh' | 'panic';
/** 体と小道具の構え。表情だけの違いは、近い構えを借りる */
export const POSE: Record<Expr, Expr> = { normal: 'normal', smirk: 'smirk', shaken: 'shaken', glitch: 'glitch', blank: 'blank', angry: 'normal', sad: 'normal', laugh: 'smirk', panic: 'shaken' };
/** 差し替え用の一コマ。blink は目を閉じ、talk は口の形を変える */
export type Cel = '' | 'blink' | 'talk';
export const now: { x: Expr; cel: Cel } = { x: 'normal', cel: '' };
export const CY = '#19f0ff';
export const INK = '#1a0f1c';
export const isMachine = (x: Expr) => x === 'glitch' || x === 'blank';

export const f = (d: string, fill: string, stroke = '', w = 2, extra = '') =>
  `<path d="${d}" fill="${fill}"${stroke ? ` stroke="${stroke}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"` : ''} ${extra}/>`;
export const ln = (d: string, c = INK, w = 2, extra = '') => f(d, 'none', c, w, extra);

/** 種つき乱数。同じ人物は何度焼いても同じ髪になる */
export function rng(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export interface Skin { b: string; s: string; d: string; l: string; blush: string; hi: string }
export interface HairTone { hi: string; top: string; mid: string; low: string; deep: string; line: string; rim: string }
/** 根元 x,y → 毛先 x,y、根元の幅、膨らみ（正で画面左へ）、鋭さ（1 で棘） */
export type Lock = [number, number, number, number, number, number, number?];

export interface HeadSpec {
  skin: Skin; hair: HairTone; seed: number;
  W: number; cheek: number; jaw: number; chin: number; tip: number;
  eye: {
    y: number; dx: number; w: number; h: number; tilt: number; r: number; lash: number;
    iris: [string, string, string]; pupil?: 'round' | 'slit' | 'ring'; female?: boolean; bags?: boolean; shadow?: string; look?: number;
    brow: { y: number; len: number; t: number; tilt: number; c: string };
  };
  nose: number; bridge: number; mouth: number; mw: number; lip?: string; fang?: boolean; blush?: number; ears?: boolean;
  cap: string; part: [number, number]; ends: [number, number][];
  locks: Lock[]; tint?: Record<number, HairTone>; shineY?: [number, number];
  detail?: string; wear?: string; hollow?: number;
}

// ---------------------------------------------------------------- 斜めへ回す

export const axis = (s: HeadSpec) => 300 - s.W * 0.2;
export function warpX(s: { W: number }, x: number): number {
  const u = (x - 300) / (s.W * 1.2);
  return 300 + (x - 300) * 0.98 - s.W * 0.2 * Math.sqrt(Math.max(0, 1 - u * u));
}
/** 絶対座標（大文字命令）の x だけを回す */
export function warp(s: { W: number }, d: string): string {
  return d.replace(/([A-Za-z])([^A-Za-z]*)/g, (_, c: string, a: string) => {
    if (!'MCQLT'.includes(c)) return c + a;
    let i = 0;
    return c + a.replace(/-?\d*\.?\d+/g, (n) => (i++ % 2 ? n : warpX(s, +n).toFixed(1)));
  });
}
const warpLock = (s: { W: number }, [a, b, c, d, w, e, q]: Lock): Lock => [warpX(s, a), b, warpX(s, c), d, w, e - 3, q];

// ---------------------------------------------------------------- 髪

/** 根元のすぼまり。1 で束幅いっぱい */
const ROOT = 0.2;
function frame([x0, y0, x1, y1]: Lock) {
  const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
  return (t: number, n: number): [number, number] => [x0 + dx * t + nx * n, y0 + dy * t + ny * n];
}
const P = ([x, y]: [number, number]) => `${x.toFixed(1)} ${y.toFixed(1)}`;
export function lockPath(k: Lock): string {
  const [, , , , w, b, sharp = 0] = k, pt = frame(k), m = 0.56 - sharp * 0.2, q = 0.4 - sharp * 0.25;
  const g = w * ROOT;
  return `M${P(pt(0, -g))}C${P(pt(0.3, b * 0.7 - w * (m + 0.1)))} ${P(pt(0.74, b - w * q))} ${P(pt(1, 0))}C${P(pt(0.74, b + w * q))} ${P(pt(0.3, b * 0.7 + w * (m + 0.1)))} ${P(pt(0, g))}Q${P(pt(-0.03, 0))} ${P(pt(0, -g))}Z`;
}
/** 束の中の一筋。v は幅方向 -1〜1、t0〜t1 の区間を先細りで描く */
function hairline(k: Lock, v: number, t0: number, t1: number, th: number): string {
  const [, , , , w, b, sharp = 0] = k, pt = frame(k), m = 0.56 - sharp * 0.2, q = 0.4 - sharp * 0.25;
  const n = (t: number) => { // 束の輪郭と同じ三次曲線を幅方向に内分する
    const a = 1 - t, p1 = b * 0.7 + v * w * (m + 0.1), p2 = b + v * w * q;
    return a * a * a * (v * w * ROOT) + 3 * a * a * t * p1 + 3 * a * t * t * p2;
  };
  const N = 9, L: string[] = [], R: string[] = [];
  for (let i = 0; i <= N; i++) {
    const t = t0 + (t1 - t0) * i / N, e = th * Math.sin(Math.PI * (0.06 + 0.88 * i / N)) / 2;
    L.push(P(pt(t, n(t) - e))); R.unshift(P(pt(t, n(t) + e)));
  }
  return `M${L.join('L')}L${R.join('L')}Z`;
}

let uid = 0;
/** 一束を描く。落ち影 → 階調 → 筋 → 照り → 逆光 → 線 */
export function lock(k: Lock, h: HairTone, r: () => number, shine: [number, number] = [0.24, 0.5], shadow = true): string {
  const [x0, y0, x1, y1, w] = k, id = `k${uid++}`, d = lockPath(k), L = Math.hypot(x1 - x0, y1 - y0);
  const n = Math.max(3, Math.round(w / 6.5));
  let out = shadow ? `<path d="${d}" fill="${h.deep}" opacity=".5" filter="url(#sh4)" transform="translate(-4 7)"/>` : '';
  out += `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${x0}" y1="${y0}" x2="${x1}" y2="${y1}"><stop offset="0" stop-color="${h.mid}"/><stop offset=".56" stop-color="${h.mid}"/><stop offset=".6" stop-color="${h.low}"/><stop offset="1" stop-color="${h.low}"/></linearGradient><clipPath id="c${id}"><path d="${d}"/></clipPath>`;
  out += f(d, `url(#${id})`) + `<g clip-path="url(#c${id})">`;
  // 右側（光の反対）を一段沈める
  const right = frame(k)(0.5, 1)[0] > frame(k)(0.5, -1)[0] ? 1 : -1;
  for (let i = 0; i < 4; i++) out += f(hairline(k, right * (0.55 + i * 0.14), 0.02, 1, w * 0.16), h.deep, '', 0, 'opacity=".42"');
  for (let i = 0; i < n; i++) {
    const v = -0.92 + 1.84 * (i + r() * 0.8) / n, t0 = r() * 0.35, t1 = Math.min(1, t0 + 0.4 + r() * 0.5);
    out += f(hairline(k, v, t0, t1, 1.4 + r() * 2.8), r() < 0.72 ? h.deep : h.top, '', 0, `opacity="${(0.62 + r() * 0.3).toFixed(2)}"`);
  }
  // 照り：束ごとに長さの違う光を並べ、全体で輪になる
  const m = Math.max(2, Math.round(w / 9));
  for (let i = 0; i < m; i++) {
    const v = -0.8 + 1.4 * (i + 0.2 + r() * 0.6) / m, c = (shine[0] + shine[1]) / 2 + (r() - 0.5) * 0.06, len = (shine[1] - shine[0]) * (0.35 + r() * 0.75) / 2;
    if (v * right > 0.55) continue;
    out += f(hairline(k, v, Math.max(0.02, c - len), Math.min(0.97, c + len), 2.6 + r() * w * 0.13), h.hi, '', 0, 'opacity=".95"');
  }
  out += f(hairline(k, right * 0.93, 0.08, 0.94, Math.min(5, w * 0.12)), h.rim, '', 0, 'opacity=".75"');
  return out + `</g>${ln(d, h.line, L > 90 ? 2.6 : 1.8)}`;
}
/** 主束に細い連れ毛を足す */
export function locks(ks: Lock[], h: HairTone, r: () => number, tint: Record<number, HairTone> = {}, shine?: [number, number]): string {
  return ks.map((k, i) => {
    const [a, b, c, d, w, e, q] = k, t = tint[i] ?? h, len = Math.hypot(c - a, d - b);
    const slim = (s: number): Lock => [a + s * w * 0.3, b + 4, c + s * (w * 0.2 + r() * 9), d - len * (0.06 + r() * 0.16), w * (0.26 + r() * 0.14), e + (r() - 0.5) * 7, q];
    return lock(slim(-1), t, r, shine, false) + lock(slim(1), t, r, shine, false) + lock(k, t, r, shine);
  }).join('');
}
/** 頭頂の丸みに沿って、分け目から生え際へ髪を流す */
function crown(s: HeadSpec, r: () => number): string {
  const [px, py] = s.part, h = s.hair, n = s.ends.length;
  return s.ends.map(([x, y], i) => {
    const side = x < px ? 1 : -1, far = Math.abs(x - px) / 110;
    const k: Lock = [px + (x - px) * 0.05, py + 2, x, y, 30 + far * 14, side * (16 + far * 26)];
    return lock(warpLock(s, k), h, r, s.shineY ?? [0.3, 0.52], i > 0 && i < n);
  }).join('');
}

// ---------------------------------------------------------------- 顔

function facePath(s: HeadSpec): string {
  const c = 300, W = s.W, ey = s.eye.y, cx = c - W * 0.27, near = c + W * 0.9, hol = s.hollow ?? 0;
  return `M${c - W * 0.93} 226C${c - W * 0.95} ${ey - 34} ${c - W * 0.94} ${ey - 16} ${c - W * 0.915} ${ey - 2}C${c - W * 0.9} ${ey + 10} ${c - W * 0.965} ${ey + 20} ${c - W * 0.955} ${ey + 34}`
    + `C${c - W * 0.94} ${s.cheek - 4} ${c - W * (0.84 - hol)} ${s.mouth - 12} ${c - W * 0.70} ${s.mouth + 8}C${c - W * 0.60} ${s.chin - 14} ${cx - s.tip - 9} ${s.chin - 3} ${cx - s.tip * 0.5} ${s.chin}`
    + `Q${cx} ${s.chin + 4} ${cx + s.tip * 0.8} ${s.chin - 1}C${cx + s.tip + s.jaw * 0.5} ${s.chin - 7} ${c + s.jaw * 0.72} ${s.cheek + 34} ${c + s.jaw * 0.72 + W * 0.2} ${s.cheek + 6}`
    + `C${near - 8} ${s.cheek - 20} ${near - 1} ${ey + 36} ${near} ${ey + 4}C${near + 3} ${ey - 30} ${near} 250 ${near - 2} 226C${c + W * 0.8} 110 ${c - W * 0.86} 110 ${c - W * 0.93} 226Z`;
}

const eyeX = (s: HeadSpec, o: 1 | -1) => axis(s) + (o > 0 ? s.eye.dx * 1.04 + 3 : -s.eye.dx * 0.9);

function brow(s: HeadSpec, x: Expr, o: 1 | -1): string {
  const b = s.eye.brow, k = o < 0 ? 0.8 : 1;
  const lift = { shaken: 12, angry: -9, sad: 5, laugh: 13, panic: 19 }[x as string] ?? (x === 'smirk' ? (o > 0 ? 9 : -2) : 0);
  const tilt = { shaken: -10, angry: 20, sad: -15, laugh: 1, panic: -17, blank: 0 }[x as string] ?? (x === 'smirk' ? b.tilt + (o > 0 ? -4 : 3) : b.tilt);
  const y = s.eye.y + b.y - lift, cx = eyeX(s, o), L = b.len * k, a = cx - o * L * 0.92, z = cx + o * L * 1.12;
  const d = `M${a} ${y + tilt * 0.7 + b.t * 0.42}L${a + o * 2} ${y + tilt * 0.7 - b.t * 0.5}Q${cx + o * L * 0.3} ${y - tilt * 0.8 - b.t * 0.95 - 4} ${z} ${y - tilt * 0.3 + 3}Q${cx + o * L * 0.25} ${y - tilt * 0.55 + b.t * 0.3 - 3} ${a} ${y + tilt * 0.7 + b.t * 0.42}Z`;
  const hairs = Array.from({ length: Math.round(L / 3.4) }, (_, i) => { const t = i / (L / 3.4), hx = a + (z - a) * t, hy = y + tilt * 0.7 * (1 - t) - Math.sin(t * 2.6) * (tilt * 0.55 + b.t * 0.3 + 2); return `M${hx} ${hy + b.t * 0.35}l${o * 5} ${-b.t * 0.75}`; }).join('');
  const furrow = x === 'angry' && o > 0 ? ln(`M${axis(s) - 5} ${s.eye.y - 30}l3 17M${axis(s) + 5} ${s.eye.y - 31}l-1 16`, s.skin.l, 2.2) : '';
  return f(d, b.c, INK, 1.4) + ln(hairs, INK, 0.8, 'opacity=".35"') + furrow;
}

/** 目を設計値より少し大きく描く。表情が遠目に届くように */
const EYE = 1.13;
function eye(s: HeadSpec, x: Expr, o: 1 | -1): string {
  const e = s.eye, mech = x === 'glitch' && o > 0, dead = isMachine(x), panic = x === 'panic', shaken = x === 'shaken' || panic;
  const w = e.w * (o < 0 ? 0.82 : 1.05), h = e.h * EYE * ({ shaken: 1.22, panic: 1.42, smirk: 0.76, blank: 0.9, angry: 0.92, sad: 0.8 }[x as string] ?? 1), t = e.lash * 1.2;
  if (now.cel === 'blink' && !mech || x === 'laugh') {
    const up = x === 'laugh', q = up ? -h * 0.5 : h * 0.34, yy = up ? h * 0.2 : h * 0.12;
    const arc = `M${-o * w} ${yy}Q${o * w * 0.1} ${yy + q * 2} ${o * w * 1.04} ${yy - (up ? 0 : 3)}`;
    const lashes = [0.55, 0.8, 1].map((k) => `M${o * w * k} ${yy + q * (1 - (k - 0.05) ** 2) * (up ? 0.9 : 0.95)}l${o * 7} ${up ? -3 : 6}`).join('');
    return `<g transform="translate(${eyeX(s, o)} ${s.eye.y})"><ellipse cx="0" cy="${-h * 0.3}" rx="${w}" ry="${h * 0.3 + 3}" fill="${e.shadow ?? s.skin.s}" opacity=".4"/>${ln(arc, INK, e.female ? 6.5 : 5)}${e.female || up ? ln(lashes, INK, 2.4) : ''}${ln(`M${-o * w * 0.7} ${yy + (up ? q * 1.25 - 5 : -h * 0.5)}Q0 ${yy + (up ? q * 2.2 : -h * 0.72)} ${o * w * 0.8} ${yy + (up ? q * 1.1 - 4 : -h * 0.46)}`, s.skin.l, 1.5, 'opacity=".7"')}</g>`;
  }
  const oy = -e.tilt - (x === 'angry' ? 7 : x === 'sad' ? -6 : 0), iy = h * (x === 'angry' ? 0.3 : 0.2), id = `e${o > 0 ? 'n' : 'f'}`;
  // 目の形。内角は低く、山は中央よりやや内側
  const up = (d: number) => `C${-o * w * 0.8} ${-h * 0.42 - d} ${-o * w * 0.1} ${-h * 0.72 - d} ${o * w * 0.36} ${-h * 0.56 - d * 0.9}C${o * w * 0.72} ${-h * 0.42 - d * 0.7} ${o * w * 0.94} ${oy - h * 0.12 - d * 0.3} ${o * w} ${oy}`;
  const shape = `M${-o * w} ${iy}${up(0)}C${o * w * 0.86} ${h * 0.3} ${o * w * 0.4} ${h * 0.5} ${-o * w * 0.12} ${h * 0.5}C${-o * w * 0.6} ${h * 0.5} ${-o * w * 0.86} ${h * 0.38} ${-o * w} ${iy}Z`;
  const ry = e.r * EYE * (panic ? 0.44 : shaken ? 0.68 : x === 'angry' ? 0.86 : 1), rx = ry * (o < 0 ? 0.8 : 0.92), ix = (e.look ?? -2) * (o < 0 ? 0.8 : 1), icy = shaken ? 0 : x === 'sad' ? h * 0.12 : -h * 0.035;
  const [c0, c1, c2] = dead ? ['#03202a', '#0a96ab', CY] : e.iris;
  let ball: string;
  if (mech) {
    ball = `<rect x="-70" y="-70" width="140" height="140" fill="#050d14"/><circle r="${ry * 1.12}" fill="url(#mech)"/><circle r="${ry * 1.1}" fill="none" stroke="${CY}" stroke-width="2"/><circle r="${ry * 0.82}" fill="none" stroke="${CY}" stroke-width="1" stroke-dasharray="2 3"/><circle r="${ry * 0.6}" fill="none" stroke="${CY}" stroke-width="4.5" stroke-dasharray="7 4"/><circle r="${ry * 0.26}" fill="#fff" filter="url(#bl2)"/><circle r="${ry * 0.2}" fill="#fff"/>${ln(`M-70 0H${-ry * 1.1}M${ry * 1.1} 0H70M0 ${-ry * 1.1}V-70M0 ${ry * 1.1}V70`, CY, 1.2)}`;
  } else {
    const rays = Array.from({ length: 34 }, (_, i) => { const a = (i / 34) * Math.PI * 2 + (i % 3) * 0.05, q = 0.5 + (i * 7 % 5) * 0.035, z = 0.84 + (i * 3 % 4) * 0.035; return `M${(Math.cos(a) * rx * q).toFixed(1)} ${(Math.sin(a) * ry * q).toFixed(1)}L${(Math.cos(a) * rx * z).toFixed(1)} ${(Math.sin(a) * ry * z).toFixed(1)}`; });
    const pupil = e.pupil === 'slit' && !shaken ? `<path d="M0 ${-ry * 0.66}Q${rx * 0.36} 0 0 ${ry * 0.66}Q${-rx * 0.36} 0 0 ${-ry * 0.66}Z" fill="#0d0308"/>` : `<ellipse rx="${rx * 0.4}" ry="${ry * 0.42}" fill="#0d0308"/>`;
    ball = `<g transform="translate(${ix} ${icy})"><ellipse rx="${rx}" ry="${ry}" fill="url(#ir${dead ? 'a' : ''})"/>
      <ellipse cy="${ry * 0.52}" rx="${rx * 0.72}" ry="${ry * 0.42}" fill="${c2}" opacity=".75" filter="url(#bl3)"/>
      ${ln(rays.filter((_, i) => i % 2 === 0).join(''), c2, 1, 'opacity=".55"')}${ln(rays.filter((_, i) => i % 2).join(''), c0, 1.2, 'opacity=".5"')}
      <ellipse rx="${rx - 1}" ry="${ry - 1}" fill="none" stroke="${c0}" stroke-width="2.8"/><ellipse rx="${rx * 0.52}" ry="${ry * 0.54}" fill="${c0}" opacity=".55" filter="url(#bl2)"/>${pupil}
      <path d="M${-rx * 0.6} ${ry * 0.5}Q0 ${ry * 1.12} ${rx * 0.62} ${ry * 0.46}Q0 ${ry * 0.86} ${-rx * 0.6} ${ry * 0.5}Z" fill="#fff" opacity="${dead ? 0.2 : 0.5}"/>
      <path d="M${rx * 0.72} ${-ry * 0.3}Q${rx * 0.98} ${ry * 0.1} ${rx * 0.6} ${ry * 0.62}Q${rx * 0.78} ${ry * 0.1} ${rx * 0.72} ${-ry * 0.3}Z" fill="#ff7fa8" opacity="${dead ? 0 : 0.6}"/></g>
      <path d="M${-o * w * 1.3} ${iy - h * 0.62}V-90H${o * w * 1.3}V${oy + h * 0.2}C${o * w * 0.9} ${-h * 0.02} ${o * w * 0.5} ${-h * 0.32} ${-o * w * 0.05} ${-h * 0.36}C${-o * w * 0.6} ${-h * 0.36} ${-o * w * 0.9} ${h * 0.02} ${-o * w * 1.2} ${iy + h * 0.1}Z" fill="#2c1238" opacity=".42" filter="url(#bl2)"/>
      <g transform="translate(${ix} ${icy})">${dead ? `<rect x="${-rx * 0.7}" y="${-ry * 0.1}" width="${rx * 1.4}" height="1.6" fill="#fff" opacity=".8"/>` : e.pupil === 'ring'
        ? `<ellipse cx="${-rx * 0.16}" cy="${-ry * 0.3}" rx="${rx * 0.42}" ry="${ry * 0.38}" fill="none" stroke="#fff" stroke-width="${ry * 0.14}"/><circle cx="${rx * 0.46}" cy="${ry * 0.46}" r="${ry * 0.13}" fill="#fff"/><circle cx="${-rx * 0.5}" cy="${ry * 0.42}" r="${ry * 0.07}" fill="#fff"/>`
        : `<path d="M${-rx * 0.74} ${-ry * 0.42}Q${-rx * 0.5} ${-ry * 0.82} ${-rx * 0.06} ${-ry * 0.62}Q${-rx * 0.02} ${-ry * 0.24} ${-rx * 0.38} ${-ry * 0.12}Q${-rx * 0.72} ${-ry * 0.12} ${-rx * 0.74} ${-ry * 0.42}Z" fill="#fff"/><circle cx="${rx * 0.4}" cy="${ry * 0.44}" r="${ry * 0.13}" fill="#fff"/><circle cx="${rx * 0.16}" cy="${ry * 0.64}" r="${ry * 0.06}" fill="#fff" opacity=".9"/>`}</g>`;
  }
  const lash = `M${-o * w * 1.03} ${iy + 3}${up(t * 0.95)}L${o * w * (e.female ? 1.26 : 1.1)} ${oy - t * (e.female ? 0.9 : 0.1)}Q${o * w * 1.12} ${oy + t * 0.2} ${o * w * 0.98} ${oy + t * 0.55}C${o * w * 0.86} ${oy - h * 0.06} ${o * w * 0.66} ${-h * 0.34} ${o * w * 0.34} ${-h * 0.47}C${-o * w * 0.1} ${-h * 0.62} ${-o * w * 0.7} ${-h * 0.34} ${-o * w * 1.03} ${iy + 3}Z`;
  const hairs = e.female ? [[0.98, -0.02, 1.36, -0.34], [0.9, -0.2, 1.26, -0.56], [0.76, -0.38, 1.04, -0.74], [0.56, -0.5, 0.72, -0.86], [1, 0.06, 1.34, 0.02]].map(([a, b, c, d]) => f(`M${o * w * a! - 3} ${h * b! - t * 0.3}Q${o * w * (a! + c!) / 2 + 2} ${h * (b! + d!) / 2 - 2} ${o * w * c!} ${h * d! - t * 0.2}Q${o * w * (a! + c!) / 2 + 3} ${h * (b! + d!) / 2 + 4} ${o * w * a! + 3} ${h * b! + t * 0.3}Z`, INK)).join('')
    + ln(`M${o * w * 0.84} ${h * 0.26}l${o * 4} 3.5M${o * w * 0.66} ${h * 0.39}l${o * 3} 4.5`, INK, 1.2) : '';
  const crease = ln(`M${-o * w * 0.76} ${-h * 0.42 - t * 1.1}C${-o * w * 0.3} ${-h * 0.72 - t * 1.6} ${o * w * 0.4} ${-h * 0.72 - t * 1.7} ${o * w * 1.06} ${oy - t * 1.9 - 1}`, s.skin.l, 1.5, 'opacity=".85"');
  const lower = ln(`M${o * w * 1.0} ${oy + 2}C${o * w * 0.86} ${h * 0.32} ${o * w * 0.4} ${h * 0.52} ${-o * w * 0.3} ${h * 0.51}`, e.female ? INK : s.skin.l, e.female ? 1.7 : 1.6) + ln(`M${o * w * 0.8} ${h * 0.36}Q${o * w * 0.3} ${h * 0.6} ${-o * w * 0.4} ${h * 0.58}`, '#fff', 1.2, 'opacity=".5"');
  const bags = e.bags || shaken ? ln(`M${-o * w * 0.8} ${h * 0.5}Q${-o * w * 0.1} ${h * 0.98} ${o * w * 0.8} ${h * 0.62}`, s.skin.l, 1.3, 'opacity=".6"') + f(`M${-o * w * 0.9} ${h * 0.44}Q0 ${h * 1.1} ${o * w * 0.9} ${h * 0.5}Q0 ${h * 0.8} ${-o * w * 0.9} ${h * 0.44}Z`, s.skin.s, '', 0, 'opacity=".7" filter="url(#bl2)"') : '';
  const socket = `<ellipse cx="${o * w * 0.1}" cy="${-h * 0.42 - t}" rx="${w * 1.15}" ry="${h * 0.42 + 5}" fill="${e.shadow ?? s.skin.s}" opacity="${e.shadow ? 0.62 : 0.55}" filter="url(#bl5)"/>`;
  return `<g transform="translate(${eyeX(s, o)} ${s.eye.y})"><clipPath id="${id}"><path d="${shape}"/></clipPath>${socket}${bags}${f(shape, 'url(#sclera)')}<g clip-path="url(#${id})">${ball}<circle cx="${-o * w * 0.96}" cy="${iy}" r="4" fill="#e88a90" opacity=".8"/></g>${lower}${f(lash, 'url(#lash)')}${hairs}${crease}</g>`;
}

function mouth(s: HeadSpec, x: Expr): string {
  const c = axis(s) - 4, y = s.mouth, w = s.mw, l = s.skin.l, a = c - w * 0.86, z = c + w * 1.06;
  const under = `<ellipse cx="${c + 2}" cy="${y + 15}" rx="${w * 0.6}" ry="4" fill="${s.skin.s}" filter="url(#bl2)"/>`;
  if (x === 'glitch') {
    const hs = [5, 12, 7, 20, 11, 24, 8, 15, 6, 10, 4];
    return f(`M${c - w * 1.7} ${y - 13}H${c + w * 1.8}V${y + 13}H${c - w * 1.7}Z`, '#050d14', CY, 1) + hs.map((h, i) => `<rect x="${c - w * 1.5 + (i * w * 3.1) / hs.length}" y="${y - h / 2}" width="${w * 0.14}" height="${h}" fill="${CY}"/>`).join('');
  }
  const talk = now.cel === 'talk', lipC = s.lip ?? INK, lw = s.lip ? 3.6 : 2.4;
  const cavity = (top: number, bot: number, k: number, teeth: boolean, tongue: boolean) => {
    const l0 = c - w * k, r0 = c + w * k * 1.12, d = `M${l0} ${y + top}Q${c} ${y + top - 6} ${r0} ${y + top - 1}Q${r0 + 2} ${y + bot * 0.72} ${c + 2} ${y + bot}Q${l0 - 2} ${y + bot * 0.72} ${l0} ${y + top}Z`;
    return `${f(d, '#4d0a1c', lipC, lw)}<clipPath id="mo"><path d="${d}"/></clipPath><g clip-path="url(#mo)">${teeth ? f(`M${l0 - 4} ${y + top - 9}H${r0 + 4}V${y + top + (bot - top) * 0.24}Q${c} ${y + top + (bot - top) * 0.34} ${l0 - 4} ${y + top + (bot - top) * 0.24}Z`, '#fff') : ''}${tongue ? `<ellipse cx="${c + 2}" cy="${y + bot}" rx="${w * k * 0.72}" ry="${(bot - top) * 0.34}" fill="#e2556f"/>` : ''}</g>${s.fang && teeth ? f(`M${r0 - 9} ${y + top + 1}l3 ${(bot - top) * 0.42}l5 ${-(bot - top) * 0.44}Z`, '#fff', INK, 0.8) : ''}`;
  };
  if (x === 'angry') return talk ? cavity(-6, 22, 1.05, true, true) + under.replace(`${y + 15}`, `${y + 28}`)
    : f(`M${a - 2} ${y + 7}Q${c} ${y - 13} ${z + 3} ${y + 3}Q${z + 1} ${y + 13} ${z - 4} ${y + 13}Q${c} ${y + 3} ${a + 3} ${y + 16}Q${a - 3} ${y + 14} ${a - 2} ${y + 7}Z`, '#fff', lipC, lw) + ln(`M${a + 2} ${y + 11}Q${c} ${y - 4} ${z + 1} ${y + 8}` + [0.2, 0.4, 0.6, 0.8].map((k) => `M${a + (z - a) * k} ${y - 2 + Math.abs(k - 0.5) * 7}v11`).join(''), INK, 1.4) + under;
  if (x === 'sad') return talk ? cavity(-1, 12, 0.6, false, true) + under : ln(`M${a + 2} ${y + 6}Q${c - w * 0.5} ${y - 5} ${c - w * 0.1} ${y + 1}T${c + w * 0.5} ${y}T${z - 1} ${y + 7}`, lipC, s.lip ? 4.4 : 2.8) + under;
  if (x === 'laugh') return talk ? cavity(-6, 15, 1.1, true, true) + under.replace(`${y + 15}`, `${y + 24}`) : cavity(-9, 27, 1.28, true, true) + ln(`M${z + 9} ${y - 17}q6 6 1 12M${a - 7} ${y - 15}q-5 5 -1 10`, l, 2) + under.replace(`${y + 15}`, `${y + 34}`);
  if (x === 'panic') return talk ? cavity(-6, 26, 1, true, true) : f(`M${a - 8} ${y - 12}Q${c - w * 0.5} ${y - 21} ${c} ${y - 14}T${z + 8} ${y - 15}Q${z + 12} ${y + 14} ${z - 1} ${y + 31}Q${c + w * 0.4} ${y + 23} ${c} ${y + 34}Q${c - w * 0.5} ${y + 25} ${a - 1} ${y + 31}Q${a - 12} ${y + 12} ${a - 8} ${y - 12}Z`, '#30040f', lipC, lw) + f(`M${a - 6} ${y - 11}Q${c - w * 0.5} ${y - 19} ${c} ${y - 13}T${z + 6} ${y - 13}L${z + 6} ${y - 5}Q${c} ${y - 3} ${a - 7} ${y - 2}Z`, '#fff') + ln([0.12, 0.28, 0.44, 0.6, 0.76, 0.9].map((k) => `M${a - 6 + (z - a + 12) * k} ${y - 14}v10`).join(''), INK, 1.2) + f(`M${c - w * 0.7} ${y + 25}Q${c} ${y + 4} ${c + w * 0.8} ${y + 25}Q${c} ${y + 32} ${c - w * 0.7} ${y + 25}Z`, '#d94a66');
  if (talk && x !== 'shaken') return cavity(-3, x === 'smirk' ? 15 : 13, x === 'smirk' ? 0.95 : 0.66, true, true) + under.replace(`${y + 15}`, `${y + 20}`);
  if (talk) return cavity(-4, 12, 0.7, true, true) + under;
  if (x === 'shaken') {
    return f(`M${a} ${y - 8}Q${c} ${y - 17} ${z} ${y - 9}Q${z + 3} ${y + 14} ${c + w * 0.44} ${y + 22}Q${c - 2} ${y + 25} ${c - w * 0.4} ${y + 21}Q${a - 3} ${y + 12} ${a} ${y - 8}Z`, '#4d0a1c', s.lip ?? INK, s.lip ? 4 : 2)
      + f(`M${a + 2} ${y - 8}Q${c} ${y - 15} ${z - 2} ${y - 9}L${z - 4} ${y - 2}Q${c} ${y - 7} ${a + 4} ${y - 1}Z`, '#fff')
      + f(`M${c - w * 0.5} ${y + 18}Q${c} ${y + 3} ${c + w * 0.6} ${y + 17}Q${c} ${y + 24} ${c - w * 0.5} ${y + 18}Z`, '#dd5a72') + f(`M${c - w * 0.3} ${y + 14}Q${c} ${y + 8} ${c + w * 0.3} ${y + 14}Z`, '#f59aa6') + under.replace(`${y + 15}`, `${y + 30}`);
  }
  if (x === 'smirk') {
    return f(`M${a} ${y + 2}Q${c + w * 0.2} ${y + 5} ${z + 4} ${y - 10}Q${c + w * 0.8} ${y + 12} ${c + w * 0.05} ${y + 12}Q${c - w * 0.5} ${y + 10} ${a} ${y + 2}Z`, '#4d0a1c', s.lip ?? INK, s.lip ? 3.2 : 1.9)
      + f(`M${a + 4} ${y + 3}Q${c + w * 0.2} ${y + 6} ${z} ${y - 6}L${z - 5} ${y + 1}Q${c + w * 0.1} ${y + 9} ${a + 4} ${y + 3}Z`, '#fff') + (s.fang ? f(`M${c + w * 0.52} ${y + 1}l3 10l5 -13Z`, '#fff', '#b9a', 0.6) : '') + ln(`M${z + 5} ${y - 16}q5 5 1 10`, l, 1.6) + under;
  }
  if (s.lip) {
    return under + f(`M${a} ${y}Q${c - w * 0.42} ${y - 8.5} ${c - 1} ${y - 4.5}Q${c + w * 0.36} ${y - 9} ${z} ${y - 0.5}Q${c + w * 0.2} ${y + 3} ${a} ${y}Z`, s.lip) + f(`M${a} ${y}Q${c + w * 0.2} ${y + 3} ${z} ${y - 0.5}Q${c + w * 0.3} ${y + 12} ${c - 1} ${y + 11.5}Q${c - w * 0.5} ${y + 10} ${a} ${y}Z`, 'url(#lip)')
      + ln(`M${a - 1} ${y}Q${c - w * 0.3} ${y + 2} ${c} ${y + 1}T${z + 1} ${y - 1}`, '#4a0616', 1.6) + `<ellipse cx="${c - 3}" cy="${y + 6}" rx="${w * 0.34}" ry="1.9" fill="#fff" opacity=".85"/>`;
  }
  const up = x === 'blank' ? 4 : 0;
  return under + ln(`M${a} ${y - up}Q${c - w * 0.3} ${y + 3} ${c} ${y + 1}T${z} ${y - up - 1}`, INK, 2) + f(`M${a} ${y - up - 1}l-3 -1l3 3Z M${z} ${y - up - 2}l4 -1l-4 3Z`, INK);
}

export function animeHead(s: HeadSpec, x: Expr): string {
  const r = rng(s.seed), face = facePath(s), sk = s.skin, W = s.W, ax = axis(s), c = 300, ey = s.eye.y, near = c + W * 0.9;
  const ks = s.locks.map((k) => warpLock(s, k)), cap = warp(s, s.cap);
  const ear = s.ears === false ? '' : `<g filter="url(#skinfx)">${f(`M${near - 6} ${ey - 26}C${near + 10} ${ey - 40} ${near + 26} ${ey - 22} ${near + 20} ${ey + 2}C${near + 17} ${ey + 16} ${near + 12} ${ey + 34} ${near + 2} ${ey + 38}Q${near - 8} ${ey + 38} ${near - 8} ${ey + 20}Z`, sk.b, sk.l, 1.6)}</g>${f(`M${near + 2} ${ey - 20}q14 -6 12 14q-2 16 -8 26q-2 -10 -6 -14q4 -6 2 -26Z`, sk.d, '', 0, 'opacity=".75"')}${ln(`M${near + 1} ${ey - 18}q14 -10 14 10q-1 14 -7 26`, sk.l, 1.3)}`;
  // 陰：近い側の頬から顎、鼻脇、髪の落ち影
  const side = `M${c + W * 0.66} 150C${c + W * 0.7} ${ey - 40} ${c + W * 0.8} ${ey - 8} ${c + W * 0.66} ${ey + 30}C${c + W * 0.52} ${s.cheek - 6} ${c + W * 0.42} ${s.mouth - 4} ${c + W * 0.2} ${s.chin - 22}C${ax + 18} ${s.chin - 8} ${ax - 6} ${s.chin - 5} ${ax - 26} ${s.chin - 4}V520H480V150Z`;
  const side2 = `M${c + W * 0.84} 150C${c + W * 0.86} ${ey} ${c + W * 0.84} ${ey + 30} ${c + W * 0.74} ${s.cheek - 6}C${c + W * 0.6} ${s.mouth} ${c + W * 0.4} ${s.chin - 10} ${ax} ${s.chin}V520H480V150Z`;
  const hs = `${cap}${ks.map(lockPath).join('')}`;
  const n = s.nose, br = s.bridge, nx = ax - 13;
  const blushA = s.blush ?? 0.22;
  const glow = (o: 1 | -1) => `<ellipse cx="${eyeX(s, o) + (o > 0 ? 4 : -2)}" cy="${ey + s.eye.h * 0.5 + 18}" rx="${o > 0 ? 25 : 17}" ry="13" fill="${sk.blush}" opacity="${blushA}" filter="url(#bl5)"/>`;
  const cr = ax + 12;
  const edge = `M${cr + 30} 100L${cr + 4} 176L${cr + 26} 214L${cr - 6} 262L${cr + 12} 304L${cr - 4} 340L${cr + 22} 368L${cr + 8} 440`;
  const crack = x === 'glitch'
    ? `${f(`${edge}H480V100Z`, 'url(#void)')}<path d="${edge}H480V100Z" fill="url(#gr)"/>${ln(edge, CY, 9, 'opacity=".5" filter="url(#bl3)"')}${ln(edge, '#d8fdff', 2.6)}`
    : x === 'blank' ? ln(`M${cr + 48} 214L${cr + 32} 246L${cr + 46} 262L${cr + 36} 300M${cr + 46} 262L${cr + 60} 276M${cr + 36} 300L${cr + 48} 330`, CY, 5, 'opacity=".5" filter="url(#bl2)"') + ln(`M${cr + 48} 214L${cr + 32} 246L${cr + 46} 262L${cr + 36} 300M${cr + 46} 262L${cr + 60} 276M${cr + 36} 300L${cr + 48} 330`, CY, 1.8) : '';
  const nose = x === 'glitch' ? f(`M${nx} ${n - 6}l-4 6l8 2Z`, sk.d) : `${f(`M${ax + 1} ${n - br - 6}Q${ax - 1} ${n - br * 0.5} ${nx - 1} ${n - 2}Q${nx + 3} ${n + 5} ${nx + 13} ${n + 4}Q${ax + 12} ${n - 6} ${ax + 9} ${n - br}Z`, sk.s, '', 0, 'opacity=".85" filter="url(#bl1)"')}${ln(`M${nx + 1} ${n - 5}Q${nx - 3} ${n + 1} ${nx + 3} ${n + 4}M${nx + 10} ${n + 5}q4 0 5 -3`, sk.l, 1.8)}${br > 20 ? ln(`M${ax - 2} ${n - br - 4}Q${ax - 3} ${n - br * 0.5} ${nx} ${n - 8}`, sk.l, 1.3, 'opacity=".55"') : ''}<ellipse cx="${nx + 3}" cy="${n - 5}" rx="2.6" ry="2" fill="#fff" opacity=".85"/>`;
  const brows = brow(s, x, -1) + brow(s, x, 1);
  const drop = (a: number, b: number, k: number) => `<g transform="translate(${a} ${b}) scale(${k})"><path d="M0 -16Q-11 4 0 12Q11 4 0 -16Z" fill="url(#sweat)" stroke="#5d86b5" stroke-width="1.3"/><ellipse cx="-3" cy="3" rx="1.8" ry="3.6" fill="#fff"/></g>`;
  const tears = x === 'sad' ? ([-1, 1] as const).map((o) => { const X = eyeX(s, o) + o * 4, Y = ey + s.eye.h * 0.46; return `${f(`M${X - 6} ${Y}Q${X - 10} ${Y + 26} ${X - 7 + o * 2} ${Y + 62}Q${X} ${Y + 74} ${X + 6 + o * 2} ${Y + 60}Q${X + 5} ${Y + 26} ${X + 7} ${Y}Z`, 'url(#sweat)', '#5d86b5', 1.4, 'opacity=".9"')}${ln(`M${X - 3} ${Y + 12}q-2 20 0 38`, '#fff', 2.4)}`; }).join('') : '';
  const vein = x === 'angry' ? `<g transform="translate(${near - 30} ${ey - 62}) rotate(12)">${ln('M-13 -4Q-4 -4 -4 -13M4 -13Q4 -4 13 -4M13 4Q4 4 4 13M-4 13Q-4 4 -13 4', INK, 6.5)}${ln('M-13 -4Q-4 -4 -4 -13M4 -13Q4 -4 13 -4M13 4Q4 4 4 13M-4 13Q-4 4 -13 4', '#ff2f45', 3.6)}</g>` : '';
  const sweat = x === 'shaken' || x === 'panic' ? drop(near - 14, ey - 56, 1.15) + drop(c - W * 0.8, ey + 48, 0.8) + drop(near - 20, ey + 52, 0.8) + drop(ax + 30, ey - 84, 0.7) : '';
  return `${ear}<clipPath id="fc"><path d="${face}"/></clipPath>${f(face, 'url(#skin)')}
    <g clip-path="url(#fc)">${glow(-1)}${glow(1)}
      <path d="${side}" fill="none" stroke="#ff8f78" stroke-width="4.5" opacity=".55"/>${f(side, sk.s)}${f(side2, sk.d, '', 0, 'opacity=".5"')}${f(side2, 'url(#hatch)')}
      <ellipse cx="${c - W * 0.5}" cy="${ey + s.eye.h * 0.5 + 10}" rx="22" ry="7" fill="${sk.hi}" opacity=".75" filter="url(#bl3)"/>
      <path d="M${near - 1} ${ey - 40}C${near} ${ey + 30} ${near - 8} ${s.cheek - 14} ${c + s.jaw * 0.72 + W * 0.2} ${s.cheek + 6}C${c + s.jaw * 0.72} ${s.cheek + 34} ${ax + s.jaw * 0.6} ${s.chin - 7} ${ax} ${s.chin}" fill="none" stroke="#ff5b7d" stroke-width="5" opacity=".6" filter="url(#bl1)"/>
      ${x === 'panic' ? '<rect x="150" y="110" width="300" height="330" fill="url(#dread)"/><rect x="150" y="110" width="300" height="190" fill="url(#hatch)" opacity=".9"/>' : ''}${x === 'angry' ? `<rect x="150" y="110" width="300" height="${ey - 116}" fill="${sk.d}" opacity=".5"/>` : ''}${x === 'shaken' || x === 'panic' ? '<rect x="150" y="110" width="300" height="330" fill="url(#gloom)"/>' + ln([0, 1, 2, 3, 4, 5, 6].map((i) => `M${ax - 44 + i * 13} ${ey - 62 + Math.abs(i - 3) * 2}v${30 - Math.abs(i - 3) * 5}`).join(''), '#4a4480', 1.4, 'opacity=".55"') : ''}${isMachine(x) ? '<rect x="150" y="110" width="300" height="330" fill="#8fd4ea" opacity=".3"/>' : ''}
      <path d="${hs}" fill="none" stroke="#ff8f78" stroke-width="4" opacity=".45" transform="translate(-7 19)"/><path d="${hs}" fill="${sk.d}" transform="translate(-7 18)" opacity=".86"/><path d="${hs}" fill="url(#hatch)" transform="translate(-7 18)"/>${crack}</g>
    ${ln(face, INK, 3.4)}${s.detail ?? ''}${nose}${mouth(s, x)}${eye(s, x, -1)}${eye(s, x, 1)}${brows}${tears}${s.wear ?? ''}${sweat}
    ${f(cap, 'url(#hair)', s.hair.line, 1.6)}<clipPath id="cc"><path d="${cap}"/></clipPath><g clip-path="url(#cc)">${crown(s, r)}</g>${ln(cap, s.hair.line, 1.6)}
    ${locks(ks, s.hair, r, s.tint)}<g opacity=".42">${brows}</g>${vein}`;
}

export const headDefs = (s: HeadSpec) => `
  <linearGradient id="hair" gradientUnits="userSpaceOnUse" x1="240" y1="80" x2="330" y2="430"><stop offset="0" stop-color="${s.hair.top}"/><stop offset=".45" stop-color="${s.hair.mid}"/><stop offset="1" stop-color="${s.hair.low}"/></linearGradient>
  <linearGradient id="skin" gradientUnits="userSpaceOnUse" x1="210" y1="220" x2="390" y2="420"><stop offset="0" stop-color="${s.skin.hi}"/><stop offset=".4" stop-color="${s.skin.b}"/><stop offset="1" stop-color="${s.skin.b}"/></linearGradient>
  <linearGradient id="ir" x1="0" y1="0" x2="0" y2="1"><stop offset=".05" stop-color="${s.eye.iris[0]}"/><stop offset=".55" stop-color="${s.eye.iris[1]}"/><stop offset="1" stop-color="${s.eye.iris[2]}"/></linearGradient>
  <linearGradient id="ira" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#03202a"/><stop offset=".55" stop-color="#0a96ab"/><stop offset="1" stop-color="${CY}"/></linearGradient>
  <radialGradient id="mech"><stop offset="0" stop-color="#0b8fa3"/><stop offset="1" stop-color="#042029"/></radialGradient>
  <linearGradient id="sclera" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b7a5c8"/><stop offset=".5" stop-color="#f8f3f7"/><stop offset="1" stop-color="#fff"/></linearGradient>
  <linearGradient id="lash" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#120813"/><stop offset="1" stop-color="#4b1a2a"/></linearGradient>
  <linearGradient id="lip" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${s.lip ?? '#c44'}"/><stop offset="1" stop-color="#ff5f78"/></linearGradient>
  <linearGradient id="sweat" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#8fc4f2"/></linearGradient>
  <linearGradient id="dread" x1="0" y1="0" x2="0" y2="1"><stop offset=".1" stop-color="#0c0420" stop-opacity=".95"/><stop offset=".55" stop-color="#1c0c3c" stop-opacity=".62"/><stop offset="1" stop-color="#2c1450" stop-opacity=".3"/></linearGradient>
  <pattern id="hatch" width="7.5" height="7.5" patternUnits="userSpaceOnUse" patternTransform="rotate(-52)"><path d="M0 2.2H7.5" stroke="#2a0a22" stroke-width="1.7" opacity=".62"/></pattern>
  <linearGradient id="gloom" x1="0" y1="0" x2="0" y2="1"><stop offset=".15" stop-color="#3b3480" stop-opacity=".8"/><stop offset=".6" stop-color="#6d62b0" stop-opacity=".2"/><stop offset="1" stop-color="#6d62b0" stop-opacity=".12"/></linearGradient>
  <linearGradient id="void" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0a2c3a"/><stop offset="1" stop-color="#03080d"/></linearGradient>
  <pattern id="gr" width="22" height="22" patternUnits="userSpaceOnUse"><path d="M0 9H9L13 13V22M9 0V4M13 13H22" fill="none" stroke="${CY}" stroke-width="1.1" opacity=".75"/><circle cx="9" cy="9" r="2" fill="#fff"/><rect x="15" y="2" width="5" height="4" fill="${CY}" opacity=".35"/></pattern>
  ${[1, 2, 3, 5].map((n) => `<filter id="bl${n}" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="${n === 1 ? 0.9 : n === 5 ? 6 : n}"/></filter>`).join('')}
  <filter id="sh4" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="4"/></filter>`;
