import type { PersonId } from '../../src/engine';
import { animeHead, now, POSE, type Cel, axis, f, headDefs, INK, isMachine, ln, lock, locks, rng, warpX, type Expr, type HairTone, type HeadSpec, type Lock, type Skin } from './head';

/**
 * 立ち絵の原画。喪服の黒を土台に、赤は一点、AI だけがシアンを持つ。
 * 人物ごとに「動物モチーフ＋罪がにじむ小道具」を持ち、動揺すると小道具も壊れる。
 * bake.ts がこの SVG を画像へ焼き、ゲームは焼いた画像だけを読む。
 */
const K = 'url(#cloth)';
const W = '#f6eff2';
const S = '#b9abcb';
const R = '#dc1a34';
const D = '#2e2540';
const M = '#3a2f50';
const SEAM = '#6d6088';
const GOLD = '#d9ab5c';

/** 布と小道具。黒い布の縁は明るい縫い目色、白い布の縁は墨色の細線にする */
const SKINS = new Set<string>();
/** 塗りの種類ごとに、布目・落ち影・逆光のフィルタを掛ける */
const fx = (fill: string) => (fill === K || fill === D || fill === M ? 'cloth' : fill === W || fill === S || fill === '#fff' ? 'linen' : fill === 'url(#hair)' ? 'hairfx' : fill === R ? 'gloss' : SKINS.has(fill) ? 'skinfx' : '');
const p = (d: string, fill: string, stroke = '', w = 0) => {
  const x = fx(fill), body = `<path d="${d}" fill="${fill}"${stroke ? ` stroke="${stroke === W ? SEAM : stroke === K ? INK : stroke}" stroke-width="${Math.max(1.9, w * 0.78)}" stroke-linejoin="round"` : ''}/>`;
  return x ? `<g filter="url(#${x})">${body}${x === 'cloth' ? `<path d="${d}" fill="url(#fabric)"/>` : ''}</g>` : body;
};
const line = (d: string, c = INK, w = 2.4, extra = '') => ln(d, c === K ? INK : c, w > 6 ? w : Math.max(1.6, w * 0.8), extra);
const at = (x: number, y: number, r: number, s: number, body: string, flip = false) =>
  `<g transform="translate(${x} ${y}) rotate(${r}) scale(${flip ? -s : s} ${s})">${body}</g>`;
/** セル影 */
const dim = (d: string, o = 0.38) => `<path d="${d}" fill="#0b0716" opacity="${o}"/>`;
const lit = (d: string, o = 0.5) => ln(d, '#e9b8d0', 1.6, `opacity="${o * 0.7}"`);

const FAIR: Skin = { hi: '#fff6ee', b: '#ffe6d9', s: '#eeb0a6', d: '#b9697a', l: '#7c3a44', blush: '#ff6d80' };
const PALE: Skin = { hi: '#fffafa', b: '#fbe6ea', s: '#dba6bb', d: '#94587f', l: '#66304a', blush: '#f0557c' };
const TAN: Skin = { hi: '#ffe8d2', b: '#f6cfb2', s: '#d5937a', d: '#965050', l: '#682f2c', blush: '#ea7560' };
const AGED: Skin = { hi: '#fff0e2', b: '#f4d8c5', s: '#d09f8d', d: '#8f5c62', l: '#6c3f3d', blush: '#e07f78' };
for (const s of [FAIR, PALE, TAN, AGED]) { SKINS.add(s.b); SKINS.add(s.s); }
SKINS.add('#fbfaff');

/** 顔だけは構えと別に、今描いている表情で描く */
const animeHead2 = (s: HeadSpec, _pose: Expr) => animeHead(s, now.x);

/** 黒椿の家紋 */
const crest = (x: number, y: number, r: number, c = GOLD, core = R) =>
  `<g transform="translate(${x} ${y})">${[0, 72, 144, 216, 288].map((a) => `<path d="M0 0C${-r * 0.75} ${-r * 0.45} ${-r * 0.5} ${-r * 1.15} 0 ${-r}C${r * 0.5} ${-r * 1.15} ${r * 0.75} ${-r * 0.45} 0 0Z" fill="${c}" stroke="${K}" stroke-width="1.6" transform="rotate(${a})"/>`).join('')}<circle r="${r * 0.28}" fill="${core}"/></g>`;

// ---------------------------------------------------------------- 手

type HandKind = 'grip' | 'pinch' | 'open';
function hand(x: number, y: number, r: number, s: number, kind: HandKind, o: { flip?: boolean; skin?: Skin; glove?: boolean; nail?: string } = {}): string {
  const sk = o.skin ?? FAIR;
  const base = o.glove ? '#fbfaff' : sk.b;
  const e = o.glove ? '#6d6685' : sk.l;
  const dark = o.glove ? S : sk.s;
  const shapes: Record<HandKind, string> = {
    grip: p('M-34 62 L-36 4 Q-36 -28 -10 -34 L28 -36 Q46 -34 43 -17 Q53 -9 44 4 Q51 14 41 22 Q43 36 28 38 L24 62Z', base, e, 3.6)
      + `<path d="M-34 62L-36 4Q-36 -12 -28 -22Q-24 20 24 62Z" fill="${dark}"/>` + line('M43 -17Q24 -21 8 -15M44 4Q24 0 7 4M41 22Q24 19 9 22', e, 2.6) + p('M-22 -28 Q2 -54 24 -38 Q32 -26 14 -22 Q-2 -20 -8 -4', base, e, 3.2),
    pinch: p('M-28 66 L-33 14 Q-34 -6 -22 -12 L-25 -54 Q-23 -68 -12 -66 Q-2 -64 -2 -51 L1 -14 L10 -60 Q14 -73 25 -69 Q34 -64 31 -52 L23 -8 Q41 -13 44 4 Q51 14 42 23 Q46 36 33 40 L27 66Z', base, e, 3.6)
      + `<path d="M-28 66L-33 14Q-32 0 -26 -8Q-24 40 27 66Z" fill="${dark}"/>` + line('M23 -8Q12 -4 9 6M44 4Q28 2 18 9M42 23Q28 21 18 26M-22 -12Q-18 -4 -10 -2', e, 2.6) + p('M-31 20 Q-10 -2 12 10 Q18 20 4 24 Q-10 26 -14 38', base, e, 3.2),
    open: p('M-24 66 L-33 16 L-64 -8 Q-75 -19 -65 -26 Q-56 -30 -45 -19 L-27 -6 L-36 -58 Q-36 -72 -26 -72 Q-16 -72 -14 -59 L-8 -16 L-4 -74 Q-2 -87 8 -85 Q17 -83 16 -72 L12 -14 L27 -64 Q32 -75 42 -71 Q49 -66 45 -55 L31 -8 L50 -38 Q57 -46 65 -40 Q70 -34 64 -25 L41 18 L28 66Z', base, e, 3.6)
      + `<path d="M-24 66L-33 16L-40 10Q-14 34 28 66Z" fill="${dark}"/>` + line('M-8 -16Q-10 -6 -16 0M12 -14Q10 -4 4 0M31 -8Q28 0 22 4M-20 26Q0 34 18 24', e, 2.6),
  };
  const n = o.nail ?? '';
  const nails = n ? {
    grip: `<ellipse cx="40" cy="-24" rx="6" ry="5" fill="${n}"/><ellipse cx="42" cy="-6" rx="6" ry="5" fill="${n}"/><ellipse cx="38" cy="14" rx="6" ry="5" fill="${n}"/>`,
    pinch: p('M-21 -56l3 -18l9 0l3 16Z M17 -62l11 -14l7 5l-4 16Z', n), open: p('M-32 -62l5 -18l7 18Z M0 -76l8 -18l6 19Z M32 -66l11 -15l3 19Z M56 -38l14 -11l-4 18Z M-68 -16l-12 -12l17 2Z', n),
  }[kind] : '';
  return at(x, y, r, s, shapes[kind] + nails, o.flip);
}
/** 袖から出る腕。白い極細の縁で黒い胴から浮かせる */
const arm = (d: string, w: number, c = K) => `<g filter="url(#${c === W ? 'linen' : 'cloth'})">${ln(d, c === W ? INK : SEAM, w + 2.4)}${ln(d, c === K ? 'url(#cloth)' : c, w)}</g>`;

/** 頭部だけを顎を基準に拡大して首に沈める。H〜E で囲んだ部分が頭部 */
const H = '<!--h-->';
const E = '<!--/h-->';
const head = (x: Expr, k: number, dy: number, tilt: number, body: string) => body
  .replaceAll(H, `<g transform="translate(${now.x === 'angry' ? 293 : 301} ${414 + dy + ({ angry: 8, sad: 12, laugh: -4, panic: -6 } as Partial<Record<Expr, number>>)[now.x]! || 414 + dy}) rotate(${({ angry: tilt + 3, sad: tilt - 7, laugh: tilt - 9, panic: -tilt - 10 } as Partial<Record<Expr, number>>)[now.x] ?? (x === 'shaken' ? -tilt - 6 : x === 'smirk' ? tilt + 5 : isMachine(x) ? tilt + 6 : tilt)}) translate(6 0) scale(${k}) translate(-301 -414)">`)
  .replaceAll(E, '</g>');

type Draw = (x: Expr) => string;

// ---------------------------------------------------------------- 顔と髪の設計値

const RIM = '#ff6f8f';
const RED: HairTone = { hi: '#ffd0c4', top: '#ff4055', mid: '#c8142f', low: '#7c0a20', deep: '#4d0416', line: '#2c020d', rim: '#ff9aa8' };
const ring = (x0: number, x1: number, n: number, y: (t: number) => number): [number, number][] => Array.from({ length: n }, (_, i) => { const t = i / (n - 1); return [x0 + (x1 - x0) * t, y(t)]; });
/** 中央を後に描き、分け目の流れを手前に出す */
const outside = (a: [number, number][]) => [...a].sort((p, q) => Math.abs(q[0] - 300) - Math.abs(p[0] - 300));

export const SPEC: Record<PersonId, HeadSpec> = {
  soichi: {
    seed: 11, skin: TAN, hair: { hi: '#f0c9a8', top: '#6d4a42', mid: '#38231f', low: '#1c1013', deep: '#0d0608', line: '#0a0406', rim: RIM },
    W: 95, cheek: 356, jaw: 76, chin: 432, tip: 32, hollow: 0.02,
    eye: { y: 293, dx: 43, w: 25, h: 19, tilt: 4, r: 12.5, lash: 5.5, iris: ['#2a0608', '#8f2018', '#ff9a63'], bags: true, brow: { y: -27, len: 30, t: 12, tilt: 9, c: '#24161a' } },
    nose: 349, bridge: 40, mouth: 396, mw: 20,
    cap: 'M197 268C186 220 186 172 214 138C222 118 240 110 252 104C274 88 300 92 316 92C346 88 368 104 378 120C408 144 416 212 403 268L395 238C393 206 378 188 350 181C332 178 320 188 308 202C288 180 244 184 224 210C212 226 209 246 205 268Z',
    part: [322, 84], ends: outside(ring(186, 416, 13, (t) => 262 - Math.sin(t * Math.PI) * 74)), shineY: [0.34, 0.6],
    locks: [[318, 178, 356, 262, 18, -18, 0.4], [308, 184, 332, 238, 11, -8, 0.5]],
    detail: '',
  },
  hisako: {
    seed: 23, skin: PALE, hair: { hi: '#e6ccff', top: '#6a4c92', mid: '#2f1d47', low: '#170c26', deep: '#0a0414', line: '#07020e', rim: RIM },
    W: 86, cheek: 352, jaw: 46, chin: 423, tip: 9,
    eye: { y: 299, dx: 39, w: 28, h: 31, tilt: 8, r: 17.5, lash: 7, iris: ['#3d020c', '#d0142e', '#ffb08c'], pupil: 'slit', female: true, shadow: '#e0284e', brow: { y: -38, len: 24, t: 4, tilt: 6, c: '#2c1836' } },
    nose: 353, bridge: 20, mouth: 384, mw: 15, lip: '#c8102c', blush: 0.3,
    cap: 'M204 292C184 172 216 92 302 90C390 92 420 172 398 292L389 252C384 208 362 178 336 152C302 188 250 202 226 230C216 246 212 268 204 292Z',
    part: [334, 100], ends: outside(ring(188, 414, 14, (t) => 268 - Math.sin(t * Math.PI) * 70)),
    locks: [[212, 226, 200, 446, 30, 9], [394, 232, 402, 470, 30, -8], [386, 238, 384, 400, 14, -8], [320, 134, 206, 296, 54, 32], [328, 140, 236, 256, 44, 20], [344, 138, 402, 300, 50, -28]],
    detail: `<circle cx="311" cy="370" r="2.6" fill="${INK}"/>`,
  },
  renji: {
    seed: 37, skin: TAN, hair: { hi: '#fffbe0', top: '#ffe2a0', mid: '#d9a65c', low: '#9a6234', deep: '#5e331d', line: '#3b1c10', rim: '#ff9f86' },
    W: 89, cheek: 352, jaw: 54, chin: 427, tip: 13, hollow: 0.03,
    eye: { y: 298, dx: 40, w: 28, h: 23, tilt: 5, r: 14.5, lash: 6, iris: ['#3d0e06', '#c04c16', '#ffd36a'], bags: true, brow: { y: -28, len: 28, t: 7, tilt: 8, c: '#7a4d28' } },
    nose: 352, bridge: 32, mouth: 388, mw: 18, fang: true,
    cap: 'M200 276C180 160 220 84 304 82C390 84 424 160 402 276L390 232C368 190 238 190 212 234Z',
    part: [312, 92], ends: outside(ring(186, 416, 12, (t) => 254 - Math.sin(t * Math.PI) * 50)),
    locks: [[254, 116, 190, 296, 54, 30, 0.6], [362, 118, 418, 296, 54, -30, 0.6], [276, 108, 222, 268, 48, 28, 0.6], [342, 108, 386, 276, 48, -28, 0.6], [304, 102, 250, 300, 46, 30, 0.6], [330, 104, 356, 262, 40, -20, 0.6], [318, 100, 300, 286, 34, 16, 0.6]],
    tint: { 6: RED },
    detail: `${ln('M258 404l3 7M268 409l2 7M279 412l1 6M291 413l-1 6M302 411l-3 7M314 407l-4 7M326 400l-5 7', TAN.l, 1.3, 'opacity=".55"')}${f('M246 329L306 323L307 339L247 345Z', '#fff6e6', '#a07868', 1.3)}${ln('M266 328l1 14M287 326l1 14', '#d5b9a4', 1.2)}`,
  },
  chiyo: {
    seed: 41, skin: AGED, hair: { hi: '#ffffff', top: '#f6efff', mid: '#cfc1e6', low: '#9684b6', deep: '#5d4a80', line: '#3b2c57', rim: '#ffb3c6' },
    W: 95, cheek: 372, jaw: 64, chin: 438, tip: 18,
    eye: { y: 316, dx: 45, w: 24, h: 30, tilt: -3, r: 15, lash: 5, iris: ['#4a2602', '#d09018', '#fff0a0'], bags: true, female: false, brow: { y: -46, len: 19, t: 5, tilt: -4, c: '#a294bd' } },
    nose: 372, bridge: 24, mouth: 405, mw: 15, blush: 0.34,
    cap: 'M196 318C172 196 214 110 302 106C392 110 432 196 408 318C406 254 376 208 302 232C228 208 198 254 196 318Z',
    part: [300, 104], ends: outside(ring(182, 420, 14, (t) => 314 - Math.sin(t * Math.PI) * 84)),
    locks: [[270, 122, 198, 326, 50, 36], [334, 122, 408, 326, 50, -36], [286, 118, 222, 268, 36, 24], [318, 118, 384, 268, 36, -24], [296, 116, 254, 240, 18, 13], [308, 116, 350, 240, 18, -13]],
    detail: `${ln('M232 388q-8 13 -1 26M322 384q9 14 1 28M254 266q26 -7 50 0M262 256q18 -5 36 0M196 350q8 6 14 2M372 346q-10 7 -18 2M368 354q-8 5 -14 1', AGED.l, 1.3, 'opacity=".6"')}`,
  },
  hina: {
    seed: 59, skin: FAIR, hair: { hi: '#d9ccff', top: '#574a86', mid: '#251a40', low: '#120a24', deep: '#080312', line: '#05020c', rim: RIM },
    W: 92, cheek: 366, jaw: 44, chin: 422, tip: 7, ears: false,
    eye: { y: 322, dx: 43, w: 31, h: 54, tilt: 3, r: 26, lash: 8, iris: ['#46020f', '#ea1a40', '#ffc09c'], pupil: 'ring', female: true, brow: { y: -46, len: 18, t: 4, tilt: -3, c: '#2a1c3e' } },
    nose: 370, bridge: 10, mouth: 392, mw: 12, fang: true, blush: 0.6,
    cap: 'M194 330C166 182 210 92 302 90C394 92 438 182 410 330L398 262Q302 190 206 262Z',
    part: [300, 92], ends: outside(ring(178, 424, 14, (t) => 300 - Math.sin(t * Math.PI) * 60)),
    locks: [[222, 200, 196, 410, 32, 10], [384, 200, 410, 410, 32, -10], [240, 124, 206, 296, 46, 24], [364, 124, 398, 296, 46, -24], [260, 112, 234, 296, 46, 14], [344, 112, 372, 296, 46, -14], [282, 106, 266, 290, 44, 8], [322, 106, 338, 290, 44, -8], [302, 104, 302, 298, 40, 2]],
    tint: { 0: RED, 1: RED },
    detail: `<g transform="translate(346 376) rotate(-22) scale(.72)"><rect x="-22" y="-9" width="44" height="18" rx="8" fill="#fff4e8" stroke="#a5786c" stroke-width="1.8"/><rect x="-8" y="-9" width="16" height="18" fill="#f0cdbc"/></g>`,
  },
  makabe: {
    seed: 67, skin: FAIR, hair: { hi: '#cfe0ff', top: '#5470b4', mid: '#26345f', low: '#121a38', deep: '#070b1e', line: '#040716', rim: RIM },
    W: 85, cheek: 352, jaw: 46, chin: 428, tip: 10, hollow: 0.02,
    eye: { y: 295, dx: 38, w: 26, h: 21, tilt: 5, r: 13.5, lash: 6, iris: ['#1a1238', '#6d5cb8', '#e6dcff'], brow: { y: -28, len: 25, t: 4.5, tilt: 6, c: '#1f2846' } },
    nose: 352, bridge: 34, mouth: 389, mw: 14,
    cap: 'M205 292C192 240 188 178 214 142C224 118 246 112 262 104C288 92 326 94 346 104C376 112 392 132 400 160C414 200 410 250 404 292L393 246C384 208 352 178 318 142C290 182 240 198 222 234C214 252 212 272 206 292Z',
    part: [314, 96], ends: outside(ring(188, 416, 14, (t) => 276 - Math.sin(t * Math.PI) * 78)),
    locks: [[380, 170, 396, 440, 48, -14], [390, 176, 416, 402, 34, -18], [302, 120, 206, 316, 50, 36], [304, 116, 240, 286, 44, 24], [314, 114, 398, 268, 52, -30], [308, 116, 282, 262, 26, 12], [290, 116, 196, 222, 46, 30]],
    detail: `<circle cx="246" cy="378" r="2.2" fill="${INK}"/>`,
  },
  haitani: {
    seed: 73, skin: AGED, hair: { hi: '#ffffff', top: '#fbfbff', mid: '#c9cbe2', low: '#8587a8', deep: '#4c4d70', line: '#2d2d48', rim: '#ffb3c6' },
    W: 88, cheek: 354, jaw: 50, chin: 431, tip: 14, hollow: 0.06,
    eye: { y: 296, dx: 41, w: 25, h: 18, tilt: 5, r: 12, lash: 5, iris: ['#14233e', '#5f80b4', '#f0f8ff'], bags: true, brow: { y: -28, len: 27, t: 7.5, tilt: 7, c: '#8f8fac' } },
    nose: 352, bridge: 40, mouth: 398, mw: 14,
    cap: 'M200 290C186 236 184 180 212 142C226 116 246 110 264 104C286 94 318 94 340 104C362 110 380 120 392 142C418 180 414 240 402 290L394 234C388 198 346 184 302 216C258 184 220 198 210 234Z',
    part: [306, 92], ends: outside(ring(186, 416, 14, (t) => 276 - Math.sin(t * Math.PI) * 74)), shineY: [0.32, 0.6],
    locks: [[300, 202, 258, 292, 16, 14, 0.4], [306, 200, 334, 262, 13, -10, 0.4], [392, 240, 398, 330, 16, -5], [206, 240, 202, 316, 12, 4]],
    detail: '',
  },
};
// 皺・髭・傷は斜めの顔に直接描く
{
  const a = axis(SPEC.soichi), h = axis(SPEC.haitani), m = SPEC.soichi.mouth, n = SPEC.haitani.mouth;
  SPEC.soichi.detail = `${ln(`M${a - 6} 258l2 -15M${a + 10} 258l-1 -16M${a - 40} 226q40 -10 82 0M${a - 32} 214q34 -7 66 0`, TAN.l, 1.3, 'opacity=".55"')}${ln(`M${a - 42} 358q-9 16 -2 30M${a + 40} 354q11 17 1 34`, TAN.l, 1.6, 'opacity=".8"')}`
    + `${f(`M${a - 44} ${m - 4}C${a - 38} ${m - 24} ${a - 18} ${m - 30} ${a - 5} ${m - 21}C${a + 12} ${m - 31} ${a + 40} ${m - 26} ${a + 50} ${m - 3}C${a + 34} ${m - 12} ${a + 16} ${m - 9} ${a - 4} ${m - 8}C${a - 20} ${m - 9} ${a - 32} ${m - 12} ${a - 44} ${m - 4}Z`, 'url(#hair)', '#0a0406', 1.4)}${ln(Array.from({ length: 22 }, (_, i) => { const t = i / 21 - 0.5; return `M${a - 2 + t * 26} ${m - 23}Q${a + t * 62} ${m - 20 + Math.abs(t) * 6} ${a + 2 + t * 86} ${m - 9 + Math.abs(t) * 10}`; }).join(''), '#a06f52', 0.9, 'opacity=".55"')}`;
  SPEC.haitani.detail = `${ln(`M${h - 46} 246l8 26M${h - 31} 316l10 38`, '#b0504f', 2.2)}${ln(`M${h - 50} 256l12 -4M${h - 47} 266l12 -4M${h - 33} 332l12 -4M${h - 28} 344l12 -4`, '#b0504f', 1.3)}${ln(`M${h - 40} 358q-7 14 1 28M${h + 40} 354q9 16 0 32M${h - 24} 240q26 -6 52 0`, AGED.l, 1.4, 'opacity=".65"')}`
    + (() => { const r = rng(88), H = SPEC.haitani.hair, g = (k: Lock) => lock(k, H, r, [0.2, 0.5], false);
      return g([h - 4, n - 14, h - 70, n - 8, 20, 24]) + g([h - 2, n - 16, h - 62, n + 2, 22, 14]) + g([h, n - 14, h + 86, n - 12, 20, -28]) + g([h - 2, n - 16, h + 74, n + 2, 23, -17]) + g([h - 6, n - 15, h - 34, n + 6, 15, 7]) + g([h + 2, n - 15, h + 38, n + 7, 16, -8]) + g([h - 4, n + 15, h - 2, n + 52, 20, 1]) + g([h - 9, n + 16, h - 8, n + 42, 10, 3]) + g([h + 2, n + 16, h + 4, n + 42, 10, -3]); })();
}

/** 斜めの眼鏡。目の位置に合わせ、遠い側を縮める */
const specs = (s: HeadSpec, w: number, h: number, round: boolean, c: string, mode: 'clear' | 'flash' | 'crack', tilt = 0) => {
  const a = axis(s), y = s.eye.y + 1, nx = a + s.eye.dx * 1.04 + 4, fx0 = a - s.eye.dx * 0.9, near = 300 + s.W * 0.9;
  const lens = (x: number, k: number) => (round ? `<ellipse cx="${x}" cy="${y}" rx="${w * k}" ry="${h}"` : `<rect x="${x - w * k}" y="${y - h}" width="${w * 2 * k}" height="${h * 2}" rx="${h * 0.32}"`);
  const g = (x: number, k: number, i: string) => `${lens(x, k)} fill="${mode === 'flash' ? 'url(#flash)' : 'url(#lens)'}"/><clipPath id="g${i}">${lens(x, k)}/></clipPath><g clip-path="url(#g${i})">${mode === 'flash' ? f(`M${x - w * 0.7} ${y + h}L${x + w * 0.1} ${y - h}h${w * 0.36}L${x - w * 0.3} ${y + h}Z`, '#fff', '', 0, 'opacity=".9"') : f(`M${x - w * 0.8} ${y + h}L${x - w * 0.05} ${y - h}h${w * 0.24}L${x - w * 0.5} ${y + h}Z M${x - w * 0.36} ${y + h}L${x + w * 0.36} ${y - h}h${w * 0.09}L${x - w * 0.26} ${y + h}Z`, '#fff', '', 0, 'opacity=".34"')}${mode === 'crack' ? ln(`M${x - w} ${y - h * 0.8}L${x - w * 0.1} ${y - h * 0.1}L${x - w * 0.4} ${y + h}M${x - w * 0.1} ${y - h * 0.1}L${x + w} ${y - h * 0.5}M${x - w * 0.1} ${y - h * 0.1}L${x + w * 0.5} ${y + h}`, '#fff', 1.4) : ''}</g>${lens(x, k)} fill="none" stroke="${INK}" stroke-width="4.6"/>${lens(x, k)} fill="none" stroke="${c}" stroke-width="2.6"/>`;
  return `<g transform="rotate(${tilt} ${a} ${y})">${ln(`M${nx + w} ${y - h * 0.3}L${near + 6} ${y - h * 0.2 - 4}`, INK, 4.4)}${ln(`M${nx + w} ${y - h * 0.3}L${near + 6} ${y - h * 0.2 - 4}`, c, 2)}${g(fx0, 0.8, 'f')}${g(nx, 1, 'n')}${ln(`M${fx0 + w * 0.8} ${y - h * 0.2}q${(nx - w - fx0 - w * 0.8) / 2} -8 ${nx - w - fx0 - w * 0.8} 0`, INK, 4.4)}${ln(`M${fx0 + w * 0.8} ${y - h * 0.2}q${(nx - w - fx0 - w * 0.8) / 2} -8 ${nx - w - fx0 - w * 0.8} 0`, c, 2.4)}</g>`;
};
const chiyoGlasses = (x: Expr) => specs(SPEC.chiyo, 39, 39, true, '#c9a25a', x === 'shaken' ? 'crack' : 'clear', x === 'shaken' ? -7 : 0);
const makabeGlasses = (x: Expr) => specs(SPEC.makabe, 33, 18, false, '#7f8cc0', x === 'smirk' ? 'flash' : x === 'shaken' ? 'crack' : 'clear', x === 'shaken' ? 10 : 0);
const soichiGlasses = specs(SPEC.soichi, 33, 19, false, '#8a6a48', 'clear');
const monocle = (x: Expr) => {
  const mx = axis(SPEC.haitani) + SPEC.haitani.eye.dx * 1.04 + 3;
  return x === 'shaken'
    ? `${ln('M378 312Q404 390 392 450', '#d9ab5c', 1.8)}${at(392, 474, 18, 1, `<circle r="28" fill="url(#lens)" stroke="#d9ab5c" stroke-width="4"/>${ln('M-10 -26L2 -2L-14 10L6 28M2 -2L28 -8', '#fff', 1.4)}`)}`
    : `<circle cx="${mx}" cy="296" r="32" fill="url(#lens)" stroke="${INK}" stroke-width="6"/><circle cx="${mx}" cy="296" r="32" fill="none" stroke="#e8bf72" stroke-width="3.4"/>${f(`M${mx - 20} 314l20 -38h9l-21 41Z`, '#fff', '', 0, 'opacity=".5"')}${ln(`M${mx + 31} 306Q398 370 386 446`, INK, 3)}${ln(`M${mx + 31} 306Q398 370 386 446`, '#e8bf72', 1.7)}`;
};
const back = (id: PersonId, ks: Lock[], seed = 5) => locks(ks, SPEC[id].hair, rng(seed));
const bun = (cx: number, cy: number, R0: number, tilt: number, n: number, seed: number, h: HairTone) => {
  const r = rng(seed);
  return `<g transform="translate(${cx} ${cy}) rotate(${tilt})"><g filter="url(#hairfx)"><ellipse rx="${R0}" ry="${R0 * 0.9}" fill="url(#hair)" stroke="${h.line}" stroke-width="1.6"/></g><clipPath id="b${seed}"><ellipse rx="${R0}" ry="${R0 * 0.9}"/></clipPath><g clip-path="url(#b${seed})">${Array.from({ length: n }, (_, i) => { const t = -1 + 2 * (i + 0.5) / n; return lock([t * R0 * 0.35, -R0 * 1.02, t * R0 * 1.25, R0 * 0.96, R0 * 0.36, -t * R0 * 0.3], h, r, [0.2, 0.42], false); }).join('')}</g><ellipse rx="${R0}" ry="${R0 * 0.9}" fill="none" stroke="${h.line}" stroke-width="1.6"/></g>`;
};
const RENJI_BACK: Lock[] = [[246, 270, 178, 398, 70, 14, 1], [358, 270, 418, 388, 70, -14, 1], [240, 220, 134, 322, 96, 18, 1], [368, 222, 466, 312, 96, -20, 1], [244, 176, 126, 222, 104, 16, 1], [362, 176, 474, 206, 104, -18, 1], [254, 146, 158, 118, 104, 18, 1], [350, 146, 446, 98, 104, -20, 1], [278, 134, 226, 44, 104, 14, 1], [330, 134, 376, 28, 104, -16, 1], [304, 130, 298, 30, 90, 8, 1]];
const BUN = () => `<g filter="url(#hairfx)">${f('M200 240C146 128 204 58 292 60C388 56 440 130 398 240Z', 'url(#hair)', '#07020e', 1.6)}</g>${back('hisako', [[250, 90, 180, 250, 60, 26], [350, 90, 412, 250, 60, -26], [214, 230, 176, 520, 50, 16], [388, 230, 430, 540, 52, -18]], 9)}${bun(222, 74, 42, -24, 7, 91, SPEC.hisako.hair)}${bun(388, 78, 66, 22, 9, 92, SPEC.hisako.hair)}`;

// ---------------------------------------------------------------- 総一：熊。肩に掛けた毛皮の外套と葉巻

const FURTONE: HairTone = { hi: '#c9a6d8', top: '#54406c', mid: '#2a1d3c', low: '#150c22', deep: '#07030e', line: '#05020a', rim: RIM };
/** 肩に掛けた毛皮。外へ流れる毛束を奥から重ねる */
const FUR = (() => {
  const r = rng(101), out: string[] = [];
  const base = 'M238 470Q130 486 70 556Q14 640 4 800H132Q140 690 176 620Q200 556 246 520Z';
  for (const m of [1, -1]) {
    const X = (x: number) => (m > 0 ? x : 600 - x);
    out.push(f(base.replace(/-?\d+ -?\d+/g, (q) => { const [a, b] = q.split(' ').map(Number); return `${X(a!)} ${b}`; }).replace('H132', `H${X(132)}`), '#150c22'));
    const ks: Lock[] = [];
    for (let row = 0; row < 7; row++) for (let i = 0; i < 13; i++) {
      const u = i / 12, k = row / 6; // u: 襟元→裾、k: 外→内
      const ox = 226 - Math.sin(u * 1.45) * 206 * (1 - k * 0.52) - (1 - k) * 6, oy = 486 + u * u * 300 + k * 26 * (1 - u) + (row % 2) * 12;
      const a = 2.5 - u * 0.95 + (r() - 0.5) * 0.5, L = 74 + r() * 40;
      ks.push([X(ox), oy, X(ox + Math.cos(a) * L), oy + Math.sin(a) * L * 0.95, 17 + r() * 7, m * (r() - 0.2) * 16, 0.7]);
    }
    ks.sort((a, b) => b[1] - a[1]);
    out.push(ks.map((k) => lock(k, FURTONE, r, [0.3, 0.6])).join(''));
  }
  return out.join('');
})();

const soichi: Draw = (x) => head(x, 1.06, 58, -2, `
  ${p('M-2 800 L10 640 Q30 560 110 524 L236 486 L300 560 L364 486 L490 524 Q570 560 590 640 L602 800Z', K)}
  ${p('M238 482 L300 660 L362 482Z', W)}${p('M238 482 L300 566 L258 600Z', S)}
  ${p('M196 610 L300 700 L404 610 L420 800 H180Z', M, W, 2.5)}${line('M300 700V800', K, 3)}<circle cx="300" cy="730" r="6.5" fill="${GOLD}" stroke="${INK}"/><circle cx="300" cy="768" r="6.5" fill="${GOLD}" stroke="${INK}"/>
  ${ln('M300 748 Q250 792 206 752', '#3a2408', 5)}${ln('M300 748 Q250 792 206 752', GOLD, 3.4, 'stroke-dasharray="5 3"')}
  ${p('M282 552 L318 552 L325 578 L313 590 L322 690 L300 712 L278 690 L287 590 L275 578Z', K, W, 2)}${line('M290 604l20 14M287 632l25 17M285 660l28 18', W, 2)}
  ${p('M236 482 L186 512 L226 620 L262 800 L172 800 L120 540Z M364 482 L414 512 L374 620 L338 800 L428 800 L480 540Z', D, W, 2.5)}
  ${crest(408, 560, 17)}
  ${dim('M196 610L300 700L290 800H180Z M120 540L150 580L190 700L204 800H172Z', 0.3)}${lit('M364 482L374 620L352 740M236 482L226 620L250 740')}
  ${FUR}
  ${p('M246 396 L240 486 L300 552 L360 486 L354 396Z', TAN.s, TAN.l, 3)}
  ${H}${animeHead2({ ...SPEC.soichi, wear: soichiGlasses }, x)}${E}
  ${x === 'shaken'
    ? `${hand(486, 690, 18, 1.15, 'open', { skin: TAN })}<g transform="rotate(-20 459 790)"><rect x="447" y="764" width="24" height="52" rx="5" fill="url(#cigar)" stroke="#1c0a06" stroke-width="1.8"/></g>${at(414, 640, 50, 1, `<rect x="-26" y="-11" width="54" height="22" rx="5" fill="url(#cigar)" stroke="#1c0a06" stroke-width="1.8"/><rect x="-14" y="-11.5" width="14" height="23" fill="#c8142f" stroke="${GOLD}" stroke-width="2"/><ellipse cx="28" rx="5" ry="10" fill="#ff5a2a"/><ellipse cx="30" rx="14" ry="18" fill="#ff4a1a" opacity=".6" filter="url(#bl5)"/>`)}${p('M392 600l5 10l-10 -2Z M440 610l4 11l-11 -3Z M380 660l8 6l-10 4Z', W)}`
    : `${[[16, 0.3, 'M548 596q-30 -40 2 -84q34 -40 0 -88q-34 -40 14 -110'], [7, 0.5, 'M548 596q-30 -40 2 -84q34 -40 0 -88q-34 -40 14 -110'], [5, 0.4, 'M550 590q26 -44 8 -84q-16 -34 16 -76q18 -30 -10 -70']].map(([w, o, d]) => ln(d as string, '#d9cdf2', w as number, `opacity="${o}" filter="url(#bl5)"`)).join('')}${ln('M548 596q-30 -40 2 -84q34 -40 0 -88q-34 -40 14 -110', '#fff', 2.4, 'opacity=".5" filter="url(#bl2)"')}
       ${hand(468, 676, 6, 1.15, 'pinch', { skin: TAN })}${at(478, 612, -24, 1.1, `<rect x="-62" y="-12" width="106" height="24" rx="7" fill="url(#cigar)" stroke="#1c0a06" stroke-width="1.8"/>${ln('M-56 -6Q-10 -2 40 -7M-56 5Q0 9 40 3', '#3c1a0c', 1, 'opacity=".6"')}<rect x="-38" y="-12.5" width="17" height="25" fill="#c8142f" stroke="${GOLD}" stroke-width="2.4"/><circle cx="-29.5" r="4" fill="${GOLD}"/>${f('M42 -11h12l6 6l-4 6l5 5l-7 6h-12Z', '#cfc4d6', '#5a4a62', 1.2)}<ellipse cx="44" rx="6" ry="11" fill="#ff5a2a"/><ellipse cx="44" rx="16" ry="20" fill="#ff4a1a" opacity=".6" filter="url(#bl5)"/>`)}`}
  ${p('M424 744 L520 736 L530 800 H420Z', W, K, 4)}<circle cx="444" cy="766" r="7" fill="${R}"/>`);

// ---------------------------------------------------------------- 緋沙子：蜘蛛。彼岸花の喪服、喪のヴェール、赤い扇

const higan = (x: number, y: number, s: number, stem = '') => `${stem ? line(stem, R, 3) : ''}<g transform="translate(${x} ${y}) scale(${s})">${
  line('M0 0C-10 -30 -40 -40 -50 -16 M0 0C-20 -34 -10 -60 -34 -62 M0 0C-4 -40 4 -60 0 -74 M0 0C20 -34 10 -60 34 -62 M0 0C10 -30 40 -40 50 -16 M0 0C-20 -10 -40 0 -44 16 M0 0C20 -10 40 0 44 16', R, 5)}${
  line('M0 0C-16 -50 -50 -70 -68 -60 M0 0C-8 -60 -16 -84 -22 -96 M0 0C8 -60 16 -84 22 -96 M0 0C16 -50 50 -70 68 -60 M0 0C-30 -20 -66 -20 -74 -8 M0 0C30 -20 66 -20 74 -8', R, 1.8)}</g>`;

const fan = (rot: number, broken: boolean) => at(0, 0, rot, 1, broken
  ? `${p('M0 0 L-150 -96 A178 178 0 0 1 -84 -157Z', K, W, 4)}${p('M8 4 L-20 -178 A178 178 0 0 1 62 -167Z', K, W, 4)}${p('M14 10 L112 -140 A178 178 0 0 1 160 -78Z', K, W, 4)}${line('M4 0L-116 -128M14 -10L20 -178M18 6L138 -112', W, 2.4)}${p('M-58 -128 l20 -26 l10 30Z M52 -120l24 -20l-4 34Z', R)}`
  : `${p('M0 0 L-158 -122 A200 200 0 0 1 142 -141Z', K, W, 4)}${p('M-104 -80 A131 131 0 0 1 93 -92 L142 -141 A200 200 0 0 0 -158 -122Z', D)}${line('M0 0 L-124 -157 M0 0 L-84 -181 M0 0 L-40 -196 M0 0 L6 -200 M0 0 L52 -193 M0 0 L98 -174', W, 2.4)}<circle cx="-8" cy="-138" r="36" fill="${R}"/>${line('M-104 -80 A131 131 0 0 1 93 -92', W, 2.4)}`);

const hisako: Draw = (x) => {
  const high = x === 'smirk';
  return head(x, 1.06, 62, 4, `
  ${H}${BUN()}${E}
  ${p('M40 800 Q44 660 120 600 L190 556 L262 524 L300 640 L342 524 L424 550 L500 604 Q566 660 572 800Z', K)}
  ${p('M262 396 L258 500 Q212 520 176 556 L300 690 L440 552 Q386 522 344 500 L338 396Z', PALE.b, PALE.l, 3)}
  ${p('M262 396 L258 500 Q212 520 176 556 L188 566 Q216 528 264 512 Q300 520 340 452 L338 396Z', PALE.s)}
  ${line('M262 548 q24 16 34 34 M340 548 q-22 14 -34 34', K, 2.6)}
  ${p('M176 548 Q160 556 150 572 L300 800 L330 760Z M440 544 Q458 552 470 568 L330 800 L286 740Z', W, K, 3)}
  ${p('M150 566 Q86 600 58 690 L44 800 H306Z', K, W, 2.5)}${p('M470 562 Q540 600 560 690 L572 800 H262 L330 790Z', K, W, 2.5)}
  ${higan(136, 714, 0.92, 'M136 714Q150 770 130 800')}${higan(218, 776, 0.6)}${higan(494, 690, 0.52, 'M494 690Q490 750 500 800')}
  ${dim('M58 690L44 800H120Q80 760 92 700Q100 640 150 590Q86 610 58 690Z M560 690L572 800H500Q540 760 524 690Q510 630 480 580Q540 604 560 690Z', 0.42)}${lit('M150 566Q86 600 60 684M470 562Q540 600 558 684')}
  ${H}${animeHead2(SPEC.hisako, x)}
  ${isMachine(x) ? '' : `<path d="M296 116 C378 120 404 190 386 322 Q340 344 288 326 Q306 214 296 116Z" fill="url(#net)"/>${ln('M386 322Q340 344 288 326', '#1c0c1e', 1.8)}`}
  ${p('M286 108 q20 -26 44 -8 q14 20 -8 34 q-30 4 -36 -26Z', K, W, 2.4)}${higan(306, 112, 0.42)}
  ${ln('M380 76L470 34M388 90L482 64', INK, 6)}${ln('M380 76L470 34M388 90L482 64', '#e9d7b0', 3)}
  ${at(474, 42, 12, 0.94, `<circle r="37" fill="#241c30" stroke="#e9d7b0" stroke-width="2.4"/>${ln('M0 -34V34M-34 0H34M-24 -24L24 24M24 -24L-24 24M0 -14L10 -10L14 0L10 10L0 14L-10 10L-14 0L-10 -10ZM0 -28L20 -20L28 0L20 20L0 28L-20 20L-28 0L-20 -20Z', '#e9d7b0', 1.5)}<circle r="7" fill="${R}"/>`)}
  ${ln('M488 74q6 26 0 50M476 78q2 22 -4 40', '#e9d7b0', 1.6)}<circle cx="488" cy="130" r="7" fill="${R}"/><circle cx="472" cy="122" r="6" fill="${R}"/>${E}
  ${high
    ? `${arm('M500 800 Q520 690 420 600', 70)}${at(392, 572, 0, 1, fan(-26, false))}${hand(398, 588, -20, 0.95, 'grip', { skin: PALE, nail: R })}`
    : `${arm('M560 800 Q540 740 470 724', 74)}${at(434, 716, 0, 1, fan(x === 'shaken' ? 14 : 4, x === 'shaken'))}${hand(440, 734, x === 'shaken' ? 10 : -14, 0.95, 'grip', { skin: PALE, nail: R })}`}`);
};

// ---------------------------------------------------------------- 蓮司：野良犬。絆創膏、賽子の耳飾り、外れ馬券

const ticket = (x: number, y: number, r: number, s = 1) => at(x, y, r, s, `${p('M-24 -46H24V46H-24Z', W, K, 3)}${line('M-15 -32h30M-15 -20h20', K, 4)}<circle cx="0" cy="8" r="14" fill="none" stroke="${R}" stroke-width="4"/>${line('M-15 32h30', K, 3)}`);

const renji: Draw = (x) => head(x, 1.06, 62, 5, `
  ${H}${back('renji', RENJI_BACK)}${E}
  ${p('M52 800 L74 640 Q88 584 150 560 L246 510 L300 620 L356 510 L462 552 Q516 580 536 650 L556 800Z', W)}
  ${p('M246 510 L150 560 Q88 584 74 640 L52 800 H200 L230 640Z', S)}
  ${p('M250 392 L238 520 L304 690 L368 520 L352 392Z', TAN.b, TAN.l, 3)}${p('M250 392 L238 520 L262 580 L262 500 Q306 506 354 440 L352 392Z', TAN.s)}
  ${line('M262 536 q26 14 38 38 M344 536 q-22 12 -32 36 M304 600v44', K, 2.6)}
  ${line('M262 470 Q300 640 350 470', K, 2.4)}${at(303, 582, 14, 1, `<rect x="-14" y="-14" width="28" height="28" rx="4" fill="${W}" stroke="${K}" stroke-width="3"/><circle r="5" fill="${R}"/>`)}
  ${p('M240 502 L190 534 L236 640 L296 800 H326 L304 690Z', W, K, 4)}${p('M364 502 L414 530 L380 640 L330 800 L304 690Z', W, K, 4)}
  ${p('M260 640 Q300 668 346 634 L352 660 L322 676 L372 800 H300 L306 680 L268 668Z', K, W, 2)}${line('M314 700l26 8M316 726l36 12M318 752l44 14', W, 2)}
  ${p('M190 530 Q110 556 76 600 Q36 660 24 800 H214 L236 700 L204 600Z', K, W, 3)}${p('M190 530 L150 572 L172 640 L146 660 L214 800 H246 L236 640Z', D, W, 2.5)}
  ${p('M150 700l46 -8l3 16l-46 8Z', W)}${line('M60 700q18 20 10 60M100 660q14 30 4 80', M, 4)}${dim('M76 600Q36 660 24 800H80Q66 720 110 640L146 660L172 640Q140 560 190 530Q110 556 76 600Z', 0.34)}${lit('M182 536Q112 558 80 602')}${f('M470 612Q440 700 470 800H440Q420 700 440 640Z M520 640Q530 720 516 800H536Q556 700 536 650Z', S)}
  ${line('M468 612 q-20 60 -4 110M436 640q-10 40 0 70', K, 2.6)}
  ${H}${ln('M392 338v12', '#9a93ad', 1.8)}${at(393, 362, 18, 0.6, `<rect x="-15" y="-15" width="30" height="30" rx="4" fill="#fff" stroke="${INK}" stroke-width="3"/><circle cx="-6" cy="-6" r="3.6" fill="${R}"/><circle cx="6" cy="6" r="3.6" fill="${INK}"/>`)}
  ${animeHead2(SPEC.renji, x)}
  ${x === 'shaken' || isMachine(x) ? '' : `${ln('M322 384L388 402', INK, 8.5)}${ln('M322 384L388 402', '#fff', 5)}<circle cx="391" cy="403" r="8" fill="${R}"/><circle cx="391" cy="403" r="3.5" fill="#ff9a7a"/>`}${E}
  ${arm('M536 800 Q560 690 480 640', 84, W)}${line('M536 800 Q560 690 480 640', S, 30)}
  ${x === 'shaken'
    ? `${ticket(420, 540, 34, 0.86)}${ticket(556, 520, -26, 0.8)}${ticket(496, 470, 74, 0.72)}${ticket(384, 700, 62, 0.86)}${hand(478, 640, -16, 1.12, 'open', { skin: TAN })}`
    : `${ticket(424, 586, -34)}${ticket(456, 566, -14)}${ticket(494, 566, 8)}${ticket(526, 586, 28)}${hand(478, 648, -8, 1.12, 'grip', { skin: TAN })}`}
  ${p('M462 696l62 -14l8 26l-62 16Z', W, K, 3)}${line('M476 700l10 20M496 694l10 20', K, 2)}`);

// ---------------------------------------------------------------- 千代：梟。羽の肩掛け、丸眼鏡、梟の杖、大玉の数珠

const feathers = (rows: [number, number, number, number][], c = W) => rows.map(([x0, y, n, w]) =>
  Array.from({ length: n }, (_, i) => `<path d="M${x0 + i * w} ${y}q${w / 2} ${w * 1.25} ${w} 0" fill="url(#feather)" stroke="#160c24" stroke-width="1.6"/>${ln(`M${x0 + (i + 0.5) * w} ${y + 2}v${w * 0.62}`, '#cdb6e6', 1, 'opacity=".55"')}${ln([-3, -2, -1, 1, 2, 3].map((q) => `M${x0 + (i + 0.5) * w} ${y + w * (0.5 - Math.abs(q) * 0.13)}l${q * w * 0.12} ${w * 0.1}`).join(''), '#cdb6e6', 0.8, 'opacity=".4"')}`).join('')).join('');

const chiyo: Draw = (x) => head(x, 1.06, 54, -3, `<g transform="translate(30 146) scale(.9)">
  ${H}${back('chiyo', [[250, 126, 178, 70, 40, 10, 0.6], [236, 140, 160, 104, 34, 8, 0.6], [352, 126, 428, 70, 40, -10, 0.6], [366, 140, 444, 104, 34, -8, 0.6]], 43)}${bun(302, 72, 66, 4, 9, 44, SPEC.chiyo.hair)}
  ${line('M206 74 L402 40', K, 10)}<circle cx="406" cy="39" r="14" fill="${R}"/><circle cx="406" cy="39" r="6" fill="${K}"/>${line('M202 76q-8 20 -2 42', K, 3)}<circle cx="200" cy="124" r="8" fill="${R}"/>${E}
  ${p('M14 800 Q0 640 96 556 Q160 510 250 496 L302 590 L356 496 Q450 510 510 556 Q604 640 590 800Z', K)}
  ${p('M256 420 L248 510 L302 612 L358 510 L348 420Z', AGED.s, AGED.l, 3)}
  ${p('M244 490 L302 640 L360 490 L382 504 L306 720 L222 504Z', W, K, 3)}${p('M222 504 L302 720 L292 800 H232 L196 560Z M382 504 L302 720 L316 800 H376 L410 560Z', D, W, 2)}
  <clipPath id="sh"><path d="M216 500 Q90 520 34 640 L8 800 H232 Q250 640 216 500Z M390 500 Q514 520 570 640 L596 800 H372 Q354 640 390 500Z"/></clipPath>
  ${p('M216 500 Q90 520 34 640 L8 800 H232 Q250 640 216 500Z M390 500 Q514 520 570 640 L596 800 H372 Q354 640 390 500Z', K, W, 3.4)}
  <g clip-path="url(#sh)">${feathers([[100, 520, 14, 30], [60, 560, 14, 34], [20, 606, 15, 38], [-10, 656, 15, 42], [-20, 712, 14, 46], [-30, 770, 14, 48]])}</g>
  ${crest(214, 640, 20)}
  ${H}${animeHead2({ ...SPEC.chiyo, wear: chiyoGlasses(x) }, x)}${E}
  ${x === 'shaken' ? at(470, 690, 16, 1, owlCane()) : at(440, 640, 3, 1, owlCane())}
  ${hand(x === 'shaken' ? 474 : 440, x === 'shaken' ? 720 : 668, -8, 0.9, 'grip', { skin: AGED })}
  ${x === 'shaken' ? `${[[250, 690], [292, 744], [334, 704], [210, 756], [366, 766], [276, 786], [318, 660]].map(([a, b], i) => `<circle cx="${a}" cy="${b}" r="12.5" fill="${i === 2 ? 'url(#beadr)' : 'url(#bead)'}" stroke="#0c0514" stroke-width="1.6"/><ellipse cx="${a! - 4}" cy="${b! - 5}" rx="3.6" ry="2.6" fill="#fff" opacity=".9"/>`).join('')}`
    : `${Array.from({ length: 12 }, (_, i) => { const t = (i / 11) * Math.PI; return `<circle cx="${302 - Math.cos(t) * 78}" cy="${668 + Math.sin(t) * 86}" r="12.5" fill="${i === 6 ? 'url(#beadr)' : 'url(#bead)'}" stroke="#0c0514" stroke-width="1.6"/><ellipse cx="${298 - Math.cos(t) * 78}" cy="${663 + Math.sin(t) * 86}" rx="3.6" ry="2.6" fill="#fff" opacity=".9"/>`; }).join('')}`}
  </g>`);

function owlCane(): string {
  return `${ln('M0 0L-8 190', '#0c0514', 22)}${ln('M0 0L-8 190', '#5a2230', 17)}${ln('M-4 0L-12 190', '#c06a6a', 2.4, 'opacity=".7"')}<g filter="url(#gloss)">${f('M-34 -20 L-40 -78 L-18 -62 Q0 -70 18 -62 L40 -78 L34 -20 Q0 10 -34 -20Z', 'url(#goldg)', '#3a2208', 2)}</g>${ln([-2, -1, 0, 1, 2].map((i) => `M${i * 11 - 6} -14q6 8 12 0M${i * 9 - 5} -4q5 7 10 0`).join(''), '#5b3710', 1.3)}
    ${[-14, 14].map((c) => `<circle cx="${c}" cy="-40" r="13" fill="#3a2208"/><circle cx="${c}" cy="-40" r="10.5" fill="url(#beadr)"/><circle cx="${c}" cy="-40" r="4" fill="#14040a"/><circle cx="${c - 4}" cy="-44" r="2.6" fill="#fff"/>`).join('')}${f('M-6 -30H6L0 -14Z', '#fff0c8', '#3a2208', 1.4)}`;
}

// ---------------------------------------------------------------- ひな：黒兎。耳付きリボン、赤い内側髪、リングライトの瞳

const hina: Draw = (x) => {
  const droop = x === 'shaken';
  const tail = (m: 1 | -1) => {
    const X = (x: number) => 302 + m * (x - 302), k = (a: number, b: number, c: number, d: number, w: number, e: number): Lock => [X(a), b, X(c), d, w, -m * e];
    const all = [k(392, 204, 566, 616, 62, 78), k(392, 214, 448, 640, 60, 92), k(396, 206, 520, 668, 74, 104), k(394, 220, 470, 606, 52, 84), k(394, 200, 548, 520, 54, 88), k(396, 216, 496, 560, 40, 96)];
    return locks(all, SPEC.hina.hair, rng(m > 0 ? 7 : 8), { 1: RED, 3: RED }, [0.16, 0.34]);
  };
  const ear = (sx: number) => at(302 + sx * 34, 106, droop ? sx * 88 : sx * 20, 1,
    `${p('M-6 6 C-46 -40 -44 -118 -8 -150 C30 -118 30 -40 14 6Z', K, W, 3.4)}${p('M-2 -14 C-24 -50 -22 -100 -8 -122 C10 -100 12 -50 6 -14Z', R)}${line('M-2 -14L-8 -122', K, 2)}`);
  return head(x, 1.06, 46, -5, `<g transform="translate(30 146) scale(.9)">
  ${H}${tail(1)}${tail(-1)}${ear(-1)}${ear(1)}${E}
  ${p('M84 800 Q72 650 150 584 L256 530 L302 590 L350 530 L456 584 Q532 650 520 800Z', K)}
  ${p('M150 584 Q90 600 74 676 Q66 720 92 744 Q130 760 168 734 Q196 690 188 620Z M456 584 Q514 600 530 676 Q538 720 512 744 Q474 760 436 734 Q408 690 416 620Z', K, W, 3)}
  ${line('M104 640q10 40 -4 78M134 620q14 50 2 104M500 640q-10 40 4 78M470 620q-14 50 -2 104', M, 4)}${dim('M150 584Q90 600 74 676Q66 720 92 744Q92 660 150 610Z M456 584Q514 600 530 676Q538 720 512 744Q512 660 456 610Z M188 620L200 800H232Q206 700 214 616Z M416 620L404 800H372Q400 700 390 616Z')}${lit('M150 584Q92 600 76 672M456 584Q512 600 528 672')}
  ${p('M264 408 L258 540 Q302 580 348 540 L340 408Z', FAIR.b, FAIR.l, 3)}${p('M264 408 L258 540 L270 548 L270 474 Q304 478 342 446 L340 408Z', FAIR.s)}
  ${p('M256 466 H348 V488 H256Z', K)}${line('M262 488l5 9l6 -9l5 9l6 -9l5 9l6 -9l5 9l6 -9l5 9l6 -9l5 9l6 -9l5 9l6 -9', K, 2.6)}
  ${at(302, 508, 0, 1, `${line('M0 -14V0', K, 2.4)}${p('M0 0C10 12 13 18 13 25A13 13 0 0 1 -13 25C-13 18 -10 12 0 0Z', R, K, 2)}`)}
  ${p('M256 524 Q196 536 176 590 L200 604 L214 590 L228 616 L246 600 L262 630 L302 580 L342 630 L358 600 L376 616 L390 590 L404 604 L428 590 Q408 536 350 524 L302 580Z', W, K, 3.4)}
  ${line('M196 586q8 -26 34 -36M224 598q4 -24 26 -36M408 586q-8 -26 -34 -36M380 598q-4 -24 -26 -36', K, 2)}
  ${p('M302 598 Q240 556 228 590 Q222 640 236 660 Q262 650 302 606 Q342 650 368 660 Q382 640 376 590 Q364 556 302 598Z', K, W, 3.4)}${p('M294 612 L262 742 L286 722 L300 748 L304 620Z M310 612 L342 742 L318 722 L304 748Z', K, W, 3)}${crest(302, 604, 19)}
  ${line('M250 690h104M246 724h112M242 758h120', M, 4)}
  ${H}${animeHead2(SPEC.hina, x)}
  ${droop ? ln('M236 356q-5 22 2 46M362 358q5 18 0 38', '#8fb4d8', 3, 'opacity=".8"') : ''}
  ${p('M214 176 Q302 120 390 176 L386 196 Q302 142 218 196Z', '#fdfbff', K, 3)}${ln('M222 184l8 -5l8 1l8 -7l9 0l9 -6l9 1l10 -5l9 2l10 -3l10 3l9 -2l10 5l9 -1l9 6l9 0l8 7l8 -1l8 5', '#b9afcb', 1.5)}
  ${p('M206 200 Q150 158 146 192 Q146 224 172 250 Q196 240 206 212Z M398 200 Q454 158 458 192 Q458 224 432 250 Q408 240 398 212Z', K, W, 3.4)}<circle cx="204" cy="206" r="12" fill="${R}" stroke="${INK}" stroke-width="1.8"/><circle cx="400" cy="206" r="12" fill="${R}" stroke="${INK}" stroke-width="1.8"/>${E}
  ${arm('M500 800 Q520 730 440 708', 62)}${p('M436 676l34 -4l8 66l-36 4Z', W, K, 3)}
  ${at(droop ? 424 : 408, droop ? 676 : 660, droop ? 24 : -9, 1, `<rect x="-48" y="-92" width="96" height="176" rx="14" fill="${K}" stroke="${W}" stroke-width="5"/><rect x="-36" y="-80" width="46" height="46" rx="10" fill="${D}" stroke="${W}" stroke-width="2.4"/><circle cx="-22" cy="-66" r="8" fill="${W}"/><circle cx="-4" cy="-48" r="8" fill="${W}"/><circle cx="26" cy="-68" r="5" fill="${R}"/>${p('M-24 34 C-46 20 -44 -14 -26 -26 C-14 -14 -14 6 -12 14 H12 C14 6 14 -14 26 -26 C44 -14 46 20 24 34 Q0 52 -24 34Z', W)}<circle cx="-10" cy="26" r="4" fill="${K}"/><circle cx="10" cy="26" r="4" fill="${K}"/>
    ${droop ? line('M48 -40L10 -10L24 8L-20 30L-6 50L-48 70M10 -10L-30 -30', W, 3) : ''}`)}
  ${hand(droop ? 442 : 424, droop ? 730 : 712, droop ? 16 : -14, 0.86, 'grip', { skin: FAIR, nail: K, flip: true })}
  </g>`);
};

// ---------------------------------------------------------------- 真壁：定規。片側だけ長い直線の髪、光る眼鏡、付箋だらけの書類

const makabe: Draw = (x) => {
  const push = x === 'smirk';
  const sheet = (a: number, b: number, r: number, s = 1) => at(a, b, r, s, `${p('M-46 -62H46V62H-46Z', W, K, 3.4)}${line('M-32 -44h64M-32 -28h64M-32 -12h44', S, 5)}${p('M14 24h22v22h-22Z', 'none', R, 4)}`);
  return head(x, 1.06, 60, 2, `
  ${p('M76 800 L92 624 L142 566 L254 512 L300 590 L348 512 L460 566 L510 624 L526 800Z', K)}
  ${p('M248 486 L300 668 L354 486Z', W)}${p('M248 486 L300 576 L266 620Z', S)}
  ${p('M214 640 L300 706 L388 640 L404 800 H198Z', M, W, 2.5)}${line('M300 706V800M234 680h40M330 690h40', K, 3)}
  ${p('M285 558 H317 L322 580 L312 592 L320 690 L301 708 L282 690 L291 592 L280 580Z', K, W, 2)}${line('M288 640h28', W, 5)}${dim('M92 624L76 800H128Q112 700 142 566Z M510 624L526 800H474Q490 700 460 566Z M214 640L300 706V800H198Z', 0.34)}${lit('M142 566L94 624L80 780M460 566L508 624L522 780')}
  ${p('M250 492 L202 528 L222 566 L208 584 L262 706 L282 800 H168 L142 566Z M352 492 L400 528 L380 566 L394 584 L340 706 L320 800 H434 L460 566Z', D, W, 2.5)}
  ${at(198, 590, 0, 1, `${p('M0 -18 L15 -9 V9 L0 18 L-15 9 V-9Z', R, W, 2.5)}${line('M0 -9V8M-7 -4H7M-7 -4l-3 7h6ZM7 -4l-3 7h6Z', W, 2)}`)}
  ${line('M424 604v46M434 604v46', W, 4)}${p('M416 652h40v-10h-40Z', W)}
  ${p('M256 396 V474 L300 548 L346 474 V396Z', FAIR.s, FAIR.l, 3)}${p('M250 440 L300 542 L262 566 L240 494Z M352 440 L300 542 L340 566 L362 494Z', W, K, 3.4)}
  ${H}${animeHead2({ ...SPEC.makabe, wear: makabeGlasses(x) }, x)}${E}
  ${x === 'shaken'
    ? `${sheet(118, 520, -24, 0.84)}${sheet(514, 470, 30, 0.8)}${sheet(488, 690, -14)}${sheet(80, 690, 16, 0.9)}${arm('M560 800 Q540 770 470 780', 60)}${hand(420, 760, -22, 1, 'open', { skin: FAIR })}`
    : `${at(434, 722, -8, 1, `${p('M-94 -100 H92 V110 H-94Z', K, W, 4)}${p('M-82 -112 H82 V100 H-82Z', W, K, 4)}${line('M-62 -84H20M-62 -62H40M-62 -40H10M-62 -18H36', S, 6)}${p('M82 -92h22v16h-22Z M82 -66h30v16h-30Z M82 -30h18v16h-18Z M82 -4h26v16h-26Z', R)}<circle cx="46" cy="-68" r="20" fill="none" stroke="${R}" stroke-width="4"/>${line('M36 -74h20M46 -80v24', R, 4)}`)}
       ${hand(364, 752, 72, 1, 'grip', { skin: FAIR })}`}
  ${push ? `${arm('M120 800 Q90 640 214 520', 66)}${p('M190 540l34 -34l24 26l-36 34Z', W, K, 3.4)}${hand(262, 474, 38, 0.95, 'pinch', { skin: FAIR })}` : ''}`);
};

// ---------------------------------------------------------------- 灰谷：燕。片眼鏡と古傷、束ねた白髪、屋敷じゅうの鍵

const key = (x: number, y: number, r: number, c: string = GOLD) => at(x, y, r, 1, `<circle cy="10" r="13" fill="none" stroke="${K}" stroke-width="10"/><circle cy="10" r="13" fill="none" stroke="${c}" stroke-width="5"/>${line('M0 23V72M0 58H13M0 70H16', K, 11)}${line('M0 23V72M0 58H13M0 70H16', c, 6)}`);

const haitani: Draw = (x) => {
  const broken = x === 'shaken';
  return head(x, 1.05, 56, 2, `<g transform="translate(30 116) scale(.93)">
  ${p('M64 800 L84 616 Q100 566 160 544 L248 502 L302 590 L356 502 L444 544 Q504 566 520 616 L540 800Z', K)}
  ${p('M244 486 L302 700 L360 486Z', W)}${p('M244 486 L302 590 L262 624Z', S)}${line('M282 610l-4 60M292 612l0 70M322 610l4 60M312 612l0 70', S, 3)}
  ${p('M232 636 L302 752 L372 636 L394 800 H210Z', W, K, 4)}${line('M302 752v48M240 690l30 40M364 690l-30 40', K, 3)}<circle cx="302" cy="776" r="6" fill="${K}"/>
  ${p('M246 492 L160 536 L118 596 L188 594 L170 640 L224 800 H284 L240 640 L300 700Z M358 492 L444 536 L486 596 L416 594 L434 640 L380 800 H320 L364 640 L304 700Z', D, W, 2.6)}
  ${p('M302 552 L240 520 Q232 552 244 588Z M302 552 L364 520 Q372 552 360 588Z', K, W, 3)}<rect x="289" y="536" width="26" height="32" rx="4" fill="${K}" stroke="${W}" stroke-width="3"/>${dim('M84 616L64 800H120Q108 700 160 544Q100 566 84 616Z M520 616L540 800H484Q496 700 444 544Q504 566 520 616Z', 0.36)}${lit('M160 544Q102 566 86 616M444 544Q502 566 518 616')}
  ${p('M256 392 V494 L302 548 L348 494 V392Z', AGED.s, AGED.l, 3)}${p('M238 474 L258 440 L298 536 L256 540Z M366 474 L346 440 L306 536 L348 540Z', W, K, 3.4)}
  ${H}${back('haitani', [[392, 352, 452, 616, 40, -26], [388, 356, 420, 580, 34, -22], [396, 350, 474, 570, 26, -30]], 74)}${p('M384 384l42 -16l10 20l-42 18Z', K)}${p('M394 398l-20 32l24 -8Z', K)}
  ${animeHead2({ ...SPEC.haitani, wear: monocle(x) }, x)}${E}
  ${broken
    ? `${key(404, 640, 30)}${key(470, 690, -40, R)}${key(372, 720, 70)}${key(446, 592, 160)}${arm('M80 800 Q70 700 160 668', 66)}${hand(200, 640, 24, 1.1, 'open', { glove: true })}`
    : `<circle cx="428" cy="668" r="34" fill="none" stroke="${K}" stroke-width="13"/><circle cx="428" cy="668" r="34" fill="none" stroke="${GOLD}" stroke-width="6"/><circle cx="428" cy="668" r="35" fill="none" stroke="#fff0c0" stroke-width="1.6" stroke-dasharray="40 60"/>${key(394, 684, 28)}${key(412, 696, 10)}${key(432, 700, -4, R)}${key(454, 690, -22)}
       ${arm('M70 800 Q56 700 150 676', 68)}${p('M142 640l30 -4l10 70l-32 6Z', W, K, 3.4)}${at(214, 678, 0, 1.05, `${p('M-44 34 L-42 -14 Q-28 -34 4 -36 L74 -46 Q90 -44 84 -30 L50 -20 L104 -22 Q118 -16 108 -4 L54 0 L104 6 Q114 14 100 24 L48 22 L84 34 Q88 46 72 48 L10 46 Q-20 48 -44 34Z', '#fff', K, 4)}${p('M-6 -34 Q10 -62 32 -58 Q42 -50 30 -42 L18 -32', '#fff', K, 3.4)}${line('M-34 -6v32M-24 -10v36M-14 -12v36', S, 3)}`)}`}
  </g>`);
};

const DRAW: Record<PersonId, Draw> = { soichi, hisako, renji, chiyo, hina, makabe, haitani };

/** 焼くときに左右を返す人物。和装は襟の合わせが逆になるので返さない */
export const FLIP = new Set<CastId>(['renji', 'makabe']);
const FABRIC: Record<PersonId, string> = {
  soichi: '<pattern id="fabric" width="13" height="13" patternUnits="userSpaceOnUse" patternTransform="rotate(3)"><path d="M6 0V13" stroke="#a58fb8" stroke-width="1" opacity=".34"/></pattern>',
  hisako: '<pattern id="fabric" width="44" height="44" patternUnits="userSpaceOnUse"><path d="M22 0L44 22L22 44L0 22ZM22 0V44M0 22H44M11 11L33 33M33 11L11 33" fill="none" stroke="#c0609a" stroke-width=".8" opacity=".3"/></pattern>',
  renji: '<pattern id="fabric" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(38)"><path d="M0 4H9" stroke="#8d7ba8" stroke-width="1.4" opacity=".22"/></pattern>',
  chiyo: '<pattern id="fabric" width="40" height="20" patternUnits="userSpaceOnUse"><path d="M0 20a20 20 0 0 1 40 0M7 20a13 13 0 0 1 26 0M14 20a6 6 0 0 1 12 0M-20 10a20 20 0 0 1 40 0M20 10a20 20 0 0 1 40 0" fill="none" stroke="#b79ad8" stroke-width=".9" opacity=".34"/></pattern>',
  hina: '<pattern id="fabric" width="34" height="34" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="34" height="34" fill="none" stroke="#a06cc0" stroke-width=".9" opacity=".3"/><circle r="3.4" fill="#e0405c" opacity=".5"/></pattern>',
  makabe: '<pattern id="fabric" width="26" height="26" patternUnits="userSpaceOnUse"><path d="M0 13H26M13 0V26" stroke="#7f92d8" stroke-width=".9" opacity=".3"/><path d="M0 0H26M0 0V26" stroke="#7f92d8" stroke-width=".5" opacity=".3"/></pattern>',
  haitani: '<pattern id="fabric" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M0 8L4 0L8 8" fill="none" stroke="#a7a7cf" stroke-width=".8" opacity=".24"/></pattern>',
};
/** 縁の光・面の陰・皺・落ち影をまとめて掛ける */
const surface = (id: string, o: { rim: string; rimA: number; key: string; keyA: number; dark: string; darkA: number; fold: number; drop: number; r: number }) => `
  <filter id="${id}" x="-15%" y="-15%" width="130%" height="130%" color-interpolation-filters="sRGB">
    <feGaussianBlur in="SourceAlpha" stdDeviation="${o.r * 0.8}" result="b"/>
    <feOffset in="b" dx="${o.r * 1.5}" dy="${-o.r * 0.9}" result="bo"/><feComposite in="SourceAlpha" in2="bo" operator="arithmetic" k2="1" k3="-1"/><feComponentTransfer result="dm"><feFuncA type="linear" slope="14" intercept="-6"/></feComponentTransfer><feFlood flood-color="${o.dark}" flood-opacity="${o.darkA}"/><feComposite in2="dm" operator="in" result="dk"/>
    <feOffset in="b" dx="${o.r * 0.7}" dy="${o.r * 1.1}" result="bk"/><feComposite in="SourceAlpha" in2="bk" operator="arithmetic" k2="1" k3="-1"/><feComponentTransfer result="km"><feFuncA type="linear" slope="14" intercept="-7"/></feComponentTransfer><feFlood flood-color="${o.key}" flood-opacity="${o.keyA * 0.8}"/><feComposite in2="km" operator="in" result="ky"/>
    <feOffset in="SourceAlpha" dx="-4" dy="1.5" result="ro"/><feComposite in="SourceAlpha" in2="ro" operator="arithmetic" k2="1" k3="-1" result="rm"/><feFlood flood-color="${o.rim}" flood-opacity="${o.rimA}"/><feComposite in2="rm" operator="in" result="ri"/>
    <feTurbulence type="fractalNoise" baseFrequency=".013 .0045" numOctaves="2" seed="4" result="n"/><feColorMatrix in="n" type="matrix" values="${`${o.fold / 11} 0 0 0 ${(1 - o.fold / 20).toFixed(3)} `.repeat(3)}0 0 0 0 1" /><feComponentTransfer result="lc"><feFuncR type="discrete" tableValues=".25 .55 .8 1"/><feFuncG type="discrete" tableValues=".25 .55 .8 1"/><feFuncB type="discrete" tableValues=".3 .6 .85 1"/></feComponentTransfer><feBlend in="SourceGraphic" in2="${o.fold > 10 ? 'lc' : 'SourceGraphic'}" mode="${o.fold > 10 ? 'multiply' : 'normal'}" result="fold"/><feComposite in="fold" in2="SourceAlpha" operator="in" result="body"/>
    <feOffset in="SourceAlpha" dx="-4" dy="${o.drop}" result="dso"/><feFlood flood-color="#0b0414" flood-opacity=".5"/><feComposite in2="dso" operator="in" result="shadow"/>
    <feMerge><feMergeNode in="shadow"/><feMergeNode in="body"/><feMergeNode in="dk"/><feMergeNode in="ky"/><feMergeNode in="ri"/></feMerge></filter>`;

/** 故人・黒椿玄蔵。遺影と遺言ビデオに使う */
const GENZO: HeadSpec = {
  ...SPEC.haitani, seed: 97, W: 96, cheek: 358, jaw: 70, chin: 434, tip: 24, hollow: 0.05,
  hair: { hi: '#ffffff', top: '#d9d6e4', mid: '#8f8aa4', low: '#4e4966', deep: '#231d36', line: '#120c20', rim: '#ffb3c6' },
  eye: { ...SPEC.haitani.eye, y: 298, w: 26, h: 18, r: 11, iris: ['#1a0406', '#7a1418', '#e8a060'], brow: { y: -26, len: 34, t: 15, tilt: 12, c: '#dcd8e8' } },
  mouth: 398, mw: 18, locks: [[206, 240, 198, 330, 16, 5], [394, 240, 402, 336, 18, -6]], part: [300, 84],
};
{
  const a = axis(GENZO), m = GENZO.mouth, r = rng(98), g = (k: Lock) => lock(k, GENZO.hair, r, [0.2, 0.45], false);
  GENZO.detail = ln(`M${a - 44} 356q-10 16 -2 32M${a + 42} 352q12 18 1 36M${a - 36} 240q36 -10 74 0M${a - 32} 226q32 -8 66 0M${a - 28} 212q30 -6 56 0M${a - 8} 266l2 -14M${a + 10} 266l-1 -15`, '#5d3236', 1.5, 'opacity=".75"')
    + [[-16, 22, -40, 130, 30, 8], [18, 22, 44, 128, 30, -8], [-8, 20, -18, 158, 32, 5], [10, 20, 20, 154, 32, -5], [0, 18, 0, 176, 34, 0]].map(([x0, y0, x1, y1, w, b]) => g([a + x0!, m + y0!, a + x1!, m + y1!, w!, b!])).join('')
    + [[-4, -16, -60, 20, 24, 14], [0, -16, 70, 22, 25, -16], [-6, -16, -38, 24, 18, 7], [4, -16, 44, 25, 18, -8]].map(([x0, y0, x1, y1, w, b]) => g([a + x0!, m + y0!, a + x1!, m + y1!, w!, b!])).join('');
}
const genzo: Draw = (x) => head(x, 1.12, 58, -1, `
  ${p('M20 800 Q24 640 110 570 L246 500 L300 600 L354 500 L490 570 Q576 640 580 800Z', K)}
  ${p('M252 400 L246 500 L300 620 L354 500 L348 400Z', AGED.s, AGED.l, 2)}
  ${p('M240 488 L300 640 L360 488 L386 504 L308 760 L216 504Z', W, K, 3)}${p('M216 504 L300 740 L290 800 H210 L176 552Z M386 504 L302 740 L314 800 H392 L426 552Z', D, W, 2)}
  ${p('M190 534 Q96 580 60 660 L30 800 H240Z M412 534 Q506 580 540 660 L570 800 H362Z', K, W, 3)}${crest(150, 650, 24, W)}${crest(452, 650, 24, W)}
  ${H}${animeHead2(GENZO, x)}${E}`);

/** 本物のひな。同じ骨格のまま、髪を切り、耳も飾りもない。本編の結末にだけ現れる */
const GUEST: HeadSpec = {
  ...SPEC.hina, seed: 71, hair: { hi: '#b9a29a', top: '#5a4038', mid: '#2c1c1a', low: '#170d0e', deep: '#0b0506', line: '#070304', rim: '#ffb98a' },
  eye: { ...SPEC.hina.eye, h: 44, lash: 6, r: 23, tilt: 0, iris: ['#2a0f0c', '#8a4030', '#e8b48c'], pupil: 'round', bags: true, brow: { y: -42, len: 18, t: 4.5, tilt: -8, c: '#2c1c1a' } },
  fang: false, blush: 0.3, tint: {}, detail: '',
  locks: [[214, 190, 206, 432, 40, 14], [392, 190, 404, 438, 40, -14], [226, 140, 212, 380, 50, 22], [378, 140, 398, 384, 50, -22], [320, 104, 222, 318, 46, 30], [322, 104, 252, 312, 42, 20], [324, 104, 286, 306, 38, 10], [328, 104, 398, 300, 48, -26], [326, 104, 356, 286, 34, -12]],
  part: [324, 92],
};
const guest: Draw = (x) => head(x, 1.06, 46, -3, `<g transform="translate(30 146) scale(.9)">
  ${H}${locks([[232, 200, 190, 470, 54, 20], [372, 200, 418, 474, 54, -20], [254, 190, 226, 482, 52, 12], [350, 190, 380, 486, 52, -12], [300, 190, 300, 476, 60, 2]], GUEST.hair, rng(12), {}, [0.2, 0.4])}${E}
  ${p('M62 800 Q70 652 150 584 Q196 552 256 534 L302 590 L350 534 Q410 552 456 584 Q534 652 542 800Z', D, SEAM, 2.6)}${line('M150 640Q132 712 140 800M454 640Q472 712 464 800', SEAM, 3)}${line('M112 700q10 40 4 84M490 700q-10 40 -4 84', M, 4)}
  ${p('M264 408 L258 540 Q302 580 348 540 L340 408Z', FAIR.b, FAIR.l, 3)}${p('M264 408 L258 540 L270 548 L270 474 Q304 478 342 446 L340 408Z', FAIR.s)}
  ${p('M248 520 L302 614 L356 520 L366 540 L304 700 L238 540Z', W, INK, 2.6)}
  ${p('M244 512 Q190 530 172 580 Q206 640 262 676 L296 800 H226 Q196 690 150 640 Q152 560 244 512Z M362 512 Q414 530 432 580 Q398 640 342 676 L310 800 H380 Q408 690 456 640 Q452 560 362 512Z', M, SEAM, 3)}
  ${line('M262 676L300 712L342 676M302 712V800', SEAM, 3)}${line('M282 700q-8 44 -4 74M322 700q8 44 4 74', W, 4.5)}<circle cx="278" cy="776" r="5" fill="${W}"/><circle cx="326" cy="776" r="5" fill="${W}"/>
  ${dim('M172 580Q206 640 262 676L282 800H226Q196 690 150 640Z M432 580Q398 640 342 676L322 800H380Q408 690 456 640Z', 0.24)}
  ${H}${animeHead2(GUEST, x)}${E}
  ${line('M176 566 Q216 690 190 800', INK, 19)}${line('M176 566 Q216 690 190 800', R, 14)}
  </g>`);

export type CastId = PersonId | 'genzo' | 'guest';
export function castSvg(id: CastId, face: Expr, cel: Cel = ''): string {
  now.x = face; now.cel = cel;
  const x = POSE[face];
  const s = id === 'genzo' ? GENZO : id === 'guest' ? GUEST : SPEC[id];
  const defs = `${headDefs(s)}${FABRIC[id === 'genzo' ? 'chiyo' : id === 'guest' ? 'haitani' : id]}
    <linearGradient id="cloth" gradientUnits="userSpaceOnUse" x1="150" y1="460" x2="380" y2="820"><stop offset="0" stop-color="#4b3a68"/><stop offset=".45" stop-color="#2a1f3e"/><stop offset="1" stop-color="#140c20"/></linearGradient>
    <linearGradient id="goldg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff0b8"/><stop offset=".4" stop-color="#d9a24a"/><stop offset="1" stop-color="#6d3f12"/></linearGradient><linearGradient id="cigar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b5713c"/><stop offset=".5" stop-color="#74401f"/><stop offset="1" stop-color="#38190c"/></linearGradient><linearGradient id="feather" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1a1028"/><stop offset="1" stop-color="#5a4579"/></linearGradient><radialGradient id="bead" cx=".35" cy=".3"><stop offset="0" stop-color="#6c5890"/><stop offset=".6" stop-color="#1c1129"/><stop offset="1" stop-color="#4b2340"/></radialGradient><radialGradient id="beadr" cx=".35" cy=".3"><stop offset="0" stop-color="#ff8a8a"/><stop offset=".5" stop-color="#d81733"/><stop offset="1" stop-color="#5d0415"/></radialGradient>
    <linearGradient id="lens" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#cfe4ff" stop-opacity=".34"/><stop offset="1" stop-color="#ff9ab8" stop-opacity=".12"/></linearGradient>
    <linearGradient id="flash" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f6faff"/><stop offset="1" stop-color="#9fb6ee"/></linearGradient>
    ${surface('cloth', { rim: '#ff6a90', rimA: 0.95, key: '#c9a0ff', keyA: 0.3, dark: '#05010c', darkA: 0.62, fold: 26, drop: 7, r: 15 })}
    ${surface('linen', { rim: '#ff8aa4', rimA: 0.9, key: '#fff3d8', keyA: 0.6, dark: '#5f4590', darkA: 0.6, fold: 7, drop: 6, r: 11 })}
    ${surface('skinfx', { rim: '#ff6a86', rimA: 0.85, key: '#fff6e4', keyA: 0.6, dark: '#a14a66', darkA: 0.55, fold: 3, drop: 6, r: 9 })}
    ${surface('hairfx', { rim: '#ff6f8f', rimA: 0.8, key: '#fff', keyA: 0.12, dark: '#05010c', darkA: 0.5, fold: 8, drop: 7, r: 12 })}
    ${surface('gloss', { rim: '#ffc2b0', rimA: 0.9, key: '#ff9a88', keyA: 0.55, dark: '#4a0014', darkA: 0.6, fold: 5, drop: 4, r: 6 })}
    <pattern id="net" width="15" height="15" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0H15M0 0V15" stroke="#1c0c1e" stroke-width=".9" opacity=".85"/><circle r="2" fill="#1c0c1e"/><circle cx="15" cy="15" r="2" fill="#1c0c1e"/><circle cx="15" r="2" fill="#1c0c1e"/><circle cy="15" r="2" fill="#1c0c1e"/></pattern>
    <filter id="whole" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB">
      <feMorphology in="SourceAlpha" operator="dilate" radius="4.2" result="d0"/><feGaussianBlur in="d0" stdDeviation=".7"/><feComponentTransfer result="d"><feFuncA type="linear" slope="3" intercept="-1"/></feComponentTransfer><feFlood flood-color="#0a0410"/><feComposite in2="d" operator="in" result="edge"/>
      <feOffset in="SourceAlpha" dx="-6" dy="3" result="o1"/><feComposite in="SourceAlpha" in2="o1" operator="arithmetic" k2="1" k3="-1" result="m1"/><feFlood flood-color="#ff4f74"/><feComposite in2="m1" operator="in" result="r1"/>
      <feOffset in="SourceAlpha" dx="4" dy="4" result="o2"/><feComposite in="SourceAlpha" in2="o2" operator="arithmetic" k2="1" k3="-1" result="m2"/><feFlood flood-color="#ffdca8" flood-opacity=".75"/><feComposite in2="m2" operator="in" result="r2"/>
      <feMerge><feMergeNode in="edge"/><feMergeNode in="SourceGraphic"/><feMergeNode in="r2"/><feMergeNode in="r1"/></feMerge></filter>
    <linearGradient id="fade" gradientUnits="userSpaceOnUse" x1="0" y1="380" x2="0" y2="800"><stop offset="0" stop-color="#12061f" stop-opacity="0"/><stop offset="1" stop-color="#0a0314" stop-opacity=".62"/></linearGradient>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-45 -40 690 840" width="1380" height="1680"><defs>${defs}</defs><g filter="url(#whole)">${id === 'genzo' ? genzo(x) : id === 'guest' ? guest(x) : DRAW[id](x)}</g></svg>`;
}
