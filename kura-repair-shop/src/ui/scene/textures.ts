/** 質感の置き場。計算は worker、描き込みは Canvas。外の画像ファイルは一つも使わない */
import * as THREE from 'three';
import type { ClientId, FormId, Kind } from '../../engine';
import type { Maps, TileId } from '../../craft/paint';
import { Session, type Raw } from '../../craft/session';
import { fbm } from '../../craft/noise';
import type { Job, Reply } from '../../craft/worker';
import { clueSheet, gionScreen } from './art';

const MINCHO = "'Shippori Mincho', 'Hiragino Mincho ProN', serif";

/* ---- 計算の割り振り ---- */
interface Wait { job: Job; ok: (r: Reply) => void; urgent: boolean }
const queue: Wait[] = [], idle: Worker[] = [], live = new Map<number, (r: Reply) => void>();
let made = 0, serial = 0;
const most = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 4) - 1));
function pump() {
  while (queue.length) {
    let w = idle.pop();
    if (!w && made < most) {
      const nw = new Worker(new URL('../../craft/worker.ts', import.meta.url), { type: 'module' }); made++;
      nw.onmessage = (e: MessageEvent<{ id: number; reply: Reply }>) => { live.get(e.data.id)?.(e.data.reply); live.delete(e.data.id); idle.push(nw); pump(); };
      w = nw;
    }
    if (!w) return;
    const at = Math.max(0, queue.findIndex((q) => q.urgent)), q = queue.splice(at, 1)[0]!, id = ++serial;
    live.set(id, q.ok); w.postMessage({ id, job: q.job });
  }
}
const ask = (job: Job, urgent = false) => new Promise<Reply>((ok) => { queue.push({ job, ok, urgent }); pump(); });
export const prepare = async (form: FormId, seed: number, step: number, mask: string | null, urgent = false): Promise<Raw> => ((await ask({ t: 'item', form, seed, step, mask }, urgent)) as { raw: Raw }).raw;
export const openSession = async (form: FormId, seed: number, step: number, mask: string | null) => new Session(form, seed, step, null, await prepare(form, seed, step, mask, true));

/* ---- Canvas へ ---- */
export interface Skin { map: THREE.Texture; normal: THREE.Texture; orm: THREE.Texture }
let aniso = 8;
export const setAniso = (n: number) => { aniso = Math.min(8, n); };
export function board(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): HTMLCanvasElement { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d', { willReadFrequently: false })!); return c; }
export function canvasTex(c: HTMLCanvasElement, srgb = true, wrap: THREE.Wrapping = THREE.ClampToEdgeWrapping): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = wrap; t.anisotropy = aniso; return t;
}
const lay = (m: Maps, d: Uint8ClampedArray) => board(m.w, m.h, (g) => {
  // 画像は上から、面の座標は下から数えるので、行を入れ替えて置く
  const im = g.createImageData(m.w, m.h), row = m.w * 4; for (let y = 0; y < m.h; y++) im.data.set(d.subarray(y * row, (y + 1) * row), (m.h - 1 - y) * row); g.putImageData(im, 0, 0);
});
function skin(m: Maps, wrap: THREE.Wrapping, over?: (g: CanvasRenderingContext2D, w: number, h: number) => void): Skin {
  const c = lay(m, m.color); if (over) over(c.getContext('2d')!, m.w, m.h);
  return { map: canvasTex(c, true, wrap), normal: canvasTex(lay(m, m.normal), false, wrap), orm: canvasTex(lay(m, m.orm), false, wrap) };
}
/** 屏風は横に長いので、下地を引き伸ばしてから絵を置く。絵の具の下では、箔が光らない */
function screenSkin(m: Maps): Skin {
  const W = 2048, H = 1024, art = board(W, H, (g) => gionScreen(g, W, H)), matte = board(W, H, (g) => { g.drawImage(art, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = 'rgb(255,205,0)'; g.fillRect(0, 0, W, H); });
  // 縁と裂を隠さないよう、絵は本紙の内だけに置く
  const inner = (g: CanvasRenderingContext2D, c: HTMLCanvasElement, a: number) => { g.save(); g.beginPath(); g.rect(W * 0.025, H * 0.052, W * 0.95, H * 0.896); g.clip(); g.globalAlpha = a; g.drawImage(c, 0, 0); g.restore(); };
  const lay2 = (d: Uint8ClampedArray, c: HTMLCanvasElement | null, a = 1) => board(W, H, (g) => { g.imageSmoothingQuality = 'high'; g.drawImage(lay(m, d), 0, 0, W, H); if (c) inner(g, c, a); });
  return { map: canvasTex(lay2(m.color, art, 0.96)), normal: canvasTex(lay2(m.normal, null), false), orm: canvasTex(lay2(m.orm, matte), false) };
}
const clues = new Map<Kind, THREE.Texture>();
export function clueTex(k: Kind): THREE.Texture { let t = clues.get(k); if (!t) { t = canvasTex(board(768, 768, (g) => clueSheet(g, k, 768))); clues.set(k, t); } return t; }
const skins = new Map<string, Skin>();
export const glaze = (f: FormId) => skins.get(f);
export const tile = (t: TileId) => skins.get(`t:${t}`)!;
const TILES: TileId[] = ['floor', 'beam', 'tatami', 'plaster', 'washi', 'earth', 'felt', 'bench', 'detail', 'silk', 'kiri'];
const FORMS: FormId[] = ['raku', 'shino', 'tetsubin', 'natsume', 'seiji', 'imari', 'bizen', 'sansui', 'sho', 'kinrinji', 'wan', 'kodo', 'ninsei', 'kenzan', 'byobu'];
/** 店を開ける前に、すべての質感を用意する */
export async function loadAll(progress: (p: number) => void) {
  await Promise.all([document.fonts.load(`700 40px ${MINCHO}`, '蔵日是好修理屋'), document.fonts.load(`500 40px ${MINCHO}`, '楽大銘')]).catch(() => undefined);
  let n = 0; const all = TILES.length + FORMS.length, tick = () => progress(++n / all);
  await Promise.all([
    ...TILES.map(async (t) => { const r = (await ask({ t: 'tile', tile: t })) as { maps: Maps }; skins.set(`t:${t}`, skin(r.maps, THREE.RepeatWrapping)); tick(); }),
    ...FORMS.map(async (f) => { const r = (await ask({ t: 'glaze', form: f })) as { maps: Maps }; const over = f === 'sansui' ? drawSansui : f === 'sho' ? drawSho : undefined; const s = f === 'byobu' ? screenSkin(r.maps) : skin(r.maps, THREE.ClampToEdgeWrapping, over); for (const x of [s.map, s.normal, s.orm]) x.wrapS = THREE.RepeatWrapping; skins.set(f, s); tick(); }),
  ]);
}

/* ---- 掛け軸の絵 ---- */
/** 種を固定した乱数。絵は毎回同じに描く */
const dice = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
/** 本紙の範囲。[左, 上, 右, 下]。残りは表装の裂 */
const PAPER = [0.13, 0.17, 0.87, 0.8] as const;
function mount(g: CanvasRenderingContext2D, w: number, h: number, cloth: string, edge: string, paint: (w: number, h: number) => void) {
  const [l, t, r, b] = PAPER, mask = new Path2D(); mask.rect(0, 0, w, h); mask.rect(l * w, t * h, (r - l) * w, (b - t) * h);
  g.save(); g.clip(mask, 'evenodd'); g.fillStyle = cloth; g.fillRect(0, 0, w, h);
  // 裂の文様：七宝繋ぎ
  g.strokeStyle = edge; g.globalAlpha = 0.34; g.lineWidth = 1.6; const R = w / 22;
  for (let y = 0; y < h + R; y += R) for (let x = 0; x < w + R; x += R) { g.beginPath(); g.ellipse(x, y, R, R * (h / w) * (2.3 / 3.9), 0, 0, 7); g.stroke(); }
  g.globalAlpha = 0.16; for (let i = 0; i < h; i += 3) { g.fillStyle = i % 2 ? '#fff' : '#000'; g.fillRect(0, i, w, 1); }
  g.restore();
  g.fillStyle = edge; g.fillRect(l * w - 5, t * h - 26, (r - l) * w + 10, 26); g.fillRect(l * w - 5, b * h, (r - l) * w + 10, 17);
  g.fillStyle = cloth; for (const x of [0.32, 0.62]) { g.fillStyle = edge; g.fillRect(x * w, 0, 0.055 * w, t * h - 26); }
  g.save(); g.beginPath(); g.rect(l * w, t * h, (r - l) * w, (b - t) * h); g.clip(); g.translate(l * w, t * h); paint((r - l) * w, (b - t) * h); g.restore();
}
function seal(g: CanvasRenderingContext2D, x: number, y: number, s: number, text: string) { g.save(); g.fillStyle = '#a3271c'; g.globalAlpha = 0.9; g.fillRect(x, y, s, s); g.fillStyle = '#ead9b8'; g.font = `700 ${s * 0.44}px ${MINCHO}`; g.textAlign = 'center'; g.textBaseline = 'middle'; [...text].forEach((c, i) => g.fillText(c, x + s * (0.73 - 0.46 * Math.floor(i / 2)), y + s * (0.29 + 0.44 * (i % 2)))); g.restore(); }
function drawSansui(g: CanvasRenderingContext2D, W: number, H: number) {
  mount(g, W, H, '#38443d', '#8f7a4c', (w, h) => {
    const r = dice(7);
    // 遠い山ほど淡く、裾は霧に溶ける
    const ridge = (y0: number, amp: number, f: number, k: number, ink: number, fog: number) => {
      const top = (x: number) => y0 - amp * Math.max(0, fbm((x / w) * f + k, k, 1, 5) + 0.32) - amp * 0.9 * Math.exp(-(((x / w - 0.3 - k * 0.05) * 5) ** 2));
      const gr = g.createLinearGradient(0, y0 - amp * 1.5, 0, y0 + fog); gr.addColorStop(0, `rgba(24,24,28,${ink})`); gr.addColorStop(0.55, `rgba(30,30,33,${ink * 0.5})`); gr.addColorStop(1, 'rgba(40,38,36,0)');
      g.fillStyle = gr; g.beginPath(); g.moveTo(0, y0 + fog); for (let x = 0; x <= w; x += 3) g.lineTo(x, top(x)); g.lineTo(w, y0 + fog); g.fill();
      g.strokeStyle = `rgba(16,15,18,${ink * 0.85})`; for (let x = 0; x < w; x += 3) { g.lineWidth = 0.6 + 2.6 * Math.max(0, fbm(x / 30, k, 5, 2) + 0.3); g.beginPath(); g.moveTo(x, top(x)); g.lineTo(x + 3, top(x + 3)); g.stroke(); }
      // 皴：岩肌の筆
      for (let i = 0; i < 150 * ink; i++) { const x = r() * w, y = top(x) + r() * amp * 0.75, l = 10 + r() * 34; g.strokeStyle = `rgba(20,19,22,${ink * 0.3 * r()})`; g.lineWidth = 1 + r() * 3; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.4) * 14, y + l * 0.5, x + (r() - 0.3) * 24, y + l); g.stroke(); }
    };
    ridge(h * 0.34, h * 0.15, 3, 2, 0.24, h * 0.12); ridge(h * 0.47, h * 0.24, 3.4, 5, 0.42, h * 0.13); ridge(h * 0.66, h * 0.2, 4.2, 9, 0.74, h * 0.1); ridge(h * 0.9, h * 0.13, 3.6, 13, 0.95, h * 0.1);
    // 松
    const pine = (x: number, y: number, s: number) => { g.strokeStyle = 'rgba(14,13,15,.92)'; g.lineCap = 'round'; for (let i = 0; i < 12; i++) { g.lineWidth = s * (0.12 - i * 0.008); g.beginPath(); g.moveTo(x + Math.sin(i * 0.8) * s * 0.12, y - i * s * 0.14); g.lineTo(x + Math.sin((i + 1) * 0.8) * s * 0.12, y - (i + 1) * s * 0.14); g.stroke(); }
      for (let c = 0; c < 9; c++) { const cx = x + (r() - 0.5) * s * 1.5, cy = y - s * (0.55 + r() * 1.2); for (let i = 0; i < 46; i++) { const a = Math.PI * (1 + r()), l = s * (0.12 + r() * 0.15); g.lineWidth = 0.9; g.strokeStyle = `rgba(12,14,14,${0.35 + r() * 0.5})`; const px = cx + (r() - 0.5) * s * 0.42; g.beginPath(); g.moveTo(px, cy); g.lineTo(px + Math.cos(a) * l, cy + Math.sin(a) * l * 0.75); g.stroke(); } } };
    pine(w * 0.2, h * 0.8, 74); pine(w * 0.33, h * 0.835, 50); pine(w * 0.86, h * 0.6, 34);
    // 帆掛け舟と水の線、渡る雁
    g.strokeStyle = 'rgba(20,20,24,.75)'; g.lineWidth = 2; g.beginPath(); g.moveTo(w * 0.6, h * 0.735); g.quadraticCurveTo(w * 0.655, h * 0.748, w * 0.72, h * 0.733); g.stroke(); g.beginPath(); g.moveTo(w * 0.655, h * 0.74); g.lineTo(w * 0.655, h * 0.69); g.stroke(); g.fillStyle = 'rgba(30,30,34,.25)'; g.fillRect(w * 0.658, h * 0.694, w * 0.032, h * 0.036);
    for (let i = 0; i < 16; i++) { g.lineWidth = 1; g.strokeStyle = `rgba(30,30,36,${0.12 + r() * 0.16})`; const x = w * (0.44 + r() * 0.4), y = h * (0.745 + r() * 0.045); g.beginPath(); g.moveTo(x, y); g.lineTo(x + 24 + r() * 60, y); g.stroke(); }
    for (let i = 0; i < 6; i++) { const x = w * (0.6 + i * 0.035), y = h * (0.12 + Math.abs(i - 2) * 0.011); g.lineWidth = 1.7; g.strokeStyle = 'rgba(20,20,22,.7)'; g.beginPath(); g.moveTo(x - 7, y - 3); g.quadraticCurveTo(x - 2, y - 5, x, y); g.quadraticCurveTo(x + 2, y - 5, x + 7, y - 3); g.stroke(); }
    g.fillStyle = 'rgba(18,16,18,.9)'; g.font = `500 ${w * 0.05}px ${MINCHO}`; [...'煙雨有声'].forEach((c, i) => g.fillText(c, w * 0.86, h * (0.075 + i * 0.036))); seal(g, w * 0.862, h * 0.205, w * 0.055, '煙雨山人');
  });
}
function drawSho(g: CanvasRenderingContext2D, W: number, H: number) {
  mount(g, W, H, '#6a6152', '#33405a', (w, h) => {
    const r = dice(21), text = [...'日日是好日'];
    text.forEach((c, i) => {
      const s = h * 0.178 * [1.02, 0.86, 0.98, 1.1, 1][i]!, x = w * 0.52 + (r() - 0.5) * 22, y = h * (0.115 + i * 0.178);
      const cv = board(s * 1.5, s * 1.5, (q) => { q.translate(s * 0.75, s * 0.75); q.rotate((r() - 0.5) * 0.12); q.transform(1, -0.06, 0.05, 1, 0, 0); q.font = `800 ${s}px ${MINCHO}`; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillStyle = '#100e10'; q.strokeStyle = '#100e10'; q.lineJoin = 'round'; q.lineWidth = s * 0.045; q.strokeText(c, 0, 0); q.fillText(c, 0, 0);
        // 掠れ：筆の走る向きに墨を抜く
        q.globalCompositeOperation = 'destination-out'; const dry = 0.15 + i * 0.13; for (let k = 0; k < 200 * dry; k++) { q.fillStyle = `rgba(0,0,0,${0.25 + r() * 0.55})`; const yy = (r() - 0.5) * s, xx = (r() - 0.35) * s; q.fillRect(xx, yy, s * (0.08 + r() * 0.3), 0.7 + r() * 1.7); } });
      g.drawImage(cv, x - s * 0.75, y - s * 0.75);
    });
    g.fillStyle = '#17140f'; g.font = `600 ${w * 0.052}px ${MINCHO}`; [...'寂円書'].forEach((c, i) => g.fillText(c, w * 0.11, h * (0.7 + i * 0.045))); seal(g, w * 0.1, h * 0.845, w * 0.085, '寂円之印');
  });
}

/* ---- 隠れた銘 ---- */
const MARK: Record<FormId, string> = { raku: '楽', shino: '大', seiji: '大明', imari: '福', bizen: '〇', sansui: '雪村', sho: '花押', natsume: '宗哲', kinrinji: '花押', wan: '寺', tetsubin: '浄清', kodo: '南', ninsei: '仁清', kenzan: '乾山', byobu: '壺' };
const marks = new Map<FormId, THREE.Texture>();
export function markTex(f: FormId): THREE.Texture {
  let t = marks.get(f);
  if (!t) marks.set(f, (t = canvasTex(board(256, 256, (g) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256); g.strokeStyle = g.fillStyle = '#fff'; g.lineWidth = 9; const round = f === 'raku' || f === 'imari' || f === 'bizen';
    if (round) { g.beginPath(); g.arc(128, 128, 102, 0, 7); g.stroke(); } else g.strokeRect(30, 30, 196, 196);
    const s = MARK[f]; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 ${s.length > 1 ? 92 : 138}px ${MINCHO}`; [...s].forEach((c, i) => g.fillText(c, 128, s.length > 1 ? 84 + i * 92 : 134));
  }), false)));
  return t;
}

/* ---- 店の布や紙 ---- */
export const norenTex = () => canvasTex(board(1024, 512, (g) => {
  g.fillStyle = '#1b2742'; g.fillRect(0, 0, 1024, 512); const r = dice(3);
  for (let i = 0; i < 9000; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,.022)' : 'rgba(0,0,0,.05)'; if (i & 1) g.fillRect(r() * 1024, r() * 512, 1.4, 14 + r() * 40); else g.fillRect(r() * 1024, r() * 512, 14 + r() * 40, 1.4); }
  g.fillStyle = '#e6dcc6'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 215px ${MINCHO}`; ['蔵', '修', '理', '屋'].forEach((c, i) => g.fillText(c, 128 + i * 256, 262));
}));
export const paperTag = (lines: readonly string[], opt: { w?: number; h?: number; size?: number; bg?: string; ink?: string } = {}) => canvasTex(board(opt.w ?? 256, opt.h ?? 128, (g) => {
  const w = opt.w ?? 256, h = opt.h ?? 128, r = dice(5); g.fillStyle = opt.bg ?? '#efe5cc'; g.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { g.strokeStyle = `rgba(${r() > 0.5 ? '255,252,240' : '150,120,80'},.2)`; g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 34, y + (r() - 0.5) * 12); g.stroke(); }
  g.fillStyle = opt.ink ?? '#1d1a17'; g.textAlign = 'center'; g.textBaseline = 'middle'; const s = opt.size ?? 46; lines.forEach((l, i) => { g.font = `700 ${s}px ${MINCHO}`; g.fillText(l, w / 2, h / 2 + (i - (lines.length - 1) / 2) * s * 1.2, w * 0.92); });
}));
/** 障子に映る竹の影 */
export const bambooTex = () => canvasTex(board(1024, 1024, (g) => {
  g.fillStyle = '#fff'; g.fillRect(0, 0, 1024, 1024); const r = dice(17); g.filter = 'blur(5px)';
  for (let i = 0; i < 5; i++) { const x = 90 + i * 210 + r() * 60, w = 13 + r() * 10; g.strokeStyle = `rgba(0,0,0,${0.3 + r() * 0.2})`; g.lineWidth = w; for (let y = 1040; y > -100; y -= 150) { g.beginPath(); g.moveTo(x + (1040 - y) * 0.05, y); g.lineTo(x + (1040 - y + 143) * 0.05, y - 143); g.stroke(); }
    for (let k = 0; k < 26; k++) { const y = r() * 900, a = 0.5 + r() * 2.1, l = 70 + r() * 90; g.save(); g.translate(x + (1040 - y) * 0.05 + (r() - 0.5) * 80, y); g.rotate(a); g.fillStyle = `rgba(0,0,0,${0.22 + r() * 0.3})`; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * 0.4, -13, l, 0); g.quadraticCurveTo(l * 0.4, 13, 0, 0); g.fill(); g.restore(); } }
}), false, THREE.RepeatWrapping);
/** 光の筋・粒の柔らかい丸 */
export const softDot = () => canvasTex(board(64, 64, (g) => { const k = g.createRadialGradient(32, 32, 0, 32, 32, 32); k.addColorStop(0, '#fff'); k.addColorStop(0.35, 'rgba(255,255,255,.5)'); k.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = k; g.fillRect(0, 0, 64, 64); }));

/* ---- 客の着物と顔 ---- */
export interface Look { base: string; accent: string; obi: string; pattern: 'kasuri' | 'plain' | 'flower' | 'stripe' | 'suit' | 'robe' | 'paint'; hair: 'bun' | 'bald' | 'short' | 'updo' | 'hat' | 'long' | 'grey' | 'bob'; hairColor: string; skin: string; face: 'smile' | 'calm' | 'round' | 'moustache' | 'old' }
export const LOOKS: Record<ClientId, Look> = {
  osumi: { base: '#8a3b46', accent: '#f0d9c8', obi: '#d9b65c', pattern: 'kasuri', hair: 'bun', hairColor: '#17110f', skin: '#efcfb0', face: 'smile' },
  soan: { base: '#4d5548', accent: '#6b7464', obi: '#22241f', pattern: 'plain', hair: 'hat', hairColor: '#2a2926', skin: '#e2bd98', face: 'old' },
  okami: { base: '#4a3a66', accent: '#e9c9d6', obi: '#c8a24a', pattern: 'flower', hair: 'updo', hairColor: '#120d0d', skin: '#f3d8bf', face: 'calm' },
  whitlock: { base: '#3b4250', accent: '#737b8c', obi: '#8a2f2a', pattern: 'suit', hair: 'short', hairColor: '#a7793f', skin: '#f0c9ae', face: 'moustache' },
  jakuen: { base: '#2b2622', accent: '#b8863a', obi: '#b8863a', pattern: 'robe', hair: 'bald', hairColor: '#d8b48e', skin: '#ddb78f', face: 'round' },
  kuramochi: { base: '#5c4a33', accent: '#3b2e1e', obi: '#1d2a3a', pattern: 'stripe', hair: 'grey', hairColor: '#8f8b84', skin: '#dbb48d', face: 'moustache' },
  matsui: { base: '#3a3f52', accent: '#c9c2b0', obi: '#7a6a48', pattern: 'plain', hair: 'updo', hairColor: '#b9b4ac', skin: '#f3e3cf', face: 'old' },
  mio: { base: '#d9d2c2', accent: '#d5482f', obi: '#2f5f6d', pattern: 'paint', hair: 'bob', hairColor: '#3a2320', skin: '#f2d2b3', face: 'smile' },
  laurent: { base: '#1f2126', accent: '#b9b4a8', obi: '#6d2230', pattern: 'suit', hair: 'short', hairColor: '#4a3a30', skin: '#e9c3a4', face: 'calm' },
};
export const kimonoTex = (l: Look) => canvasTex(board(1024, 512, (g) => {
  const r = dice(l.base.charCodeAt(2) * 31 + l.base.charCodeAt(4)); g.fillStyle = l.base; g.fillRect(0, 0, 1024, 512); g.fillStyle = l.accent; g.strokeStyle = l.accent;
  if (l.pattern === 'kasuri') for (let y = 0; y < 9; y++) for (let x = 0; x < 20; x++) { const X = x * 52 + (y % 2) * 26, Y = y * 58 + 20; g.globalAlpha = 0.75; g.fillRect(X - 9, Y - 2, 18, 4); g.fillRect(X - 2, Y - 9, 4, 18); }
  if (l.pattern === 'stripe') for (let x = 0; x < 1024; x += 22) { g.globalAlpha = 0.6; g.fillRect(x, 0, x % 44 ? 3 : 7, 512); }
  if (l.pattern === 'flower') for (let i = 0; i < 60; i++) { const x = r() * 1024, y = 512 - r() ** 1.8 * 470, s = 12 + r() * 20; g.globalAlpha = 0.6 + r() * 0.4; g.fillStyle = r() > 0.35 ? l.accent : l.obi; for (let k = 0; k < 5; k++) { const a = k * 1.257 + i; g.beginPath(); g.ellipse(x + Math.cos(a) * s * 0.55, y + Math.sin(a) * s * 0.55, s * 0.5, s * 0.36, a, 0, 7); g.fill(); } g.fillStyle = l.obi; g.beginPath(); g.arc(x, y, s * 0.18, 0, 7); g.fill(); }
  if (l.pattern === 'paint') for (let i = 0; i < 34; i++) { g.globalAlpha = 0.85; g.fillStyle = [l.accent, l.obi, '#d9a93a', '#33507d'][i % 4]!; g.beginPath(); g.ellipse(r() * 1024, r() * 512, 4 + r() * 22, 3 + r() * 9, r() * 3, 0, 7); g.fill(); }
  g.globalAlpha = 1; const front = 768; // 正面の打ち合わせ
  if (l.pattern === 'suit') { g.fillStyle = '#ece7dc'; g.beginPath(); g.moveTo(front - 46, 0); g.lineTo(front + 46, 0); g.lineTo(front, 190); g.fill(); g.fillStyle = l.obi; g.beginPath(); g.moveTo(front - 11, 0); g.lineTo(front + 11, 0); g.lineTo(front + 15, 130); g.lineTo(front, 165); g.lineTo(front - 15, 130); g.fill(); g.lineWidth = 5; g.globalAlpha = 0.6; g.beginPath(); g.moveTo(front, 190); g.lineTo(front, 512); g.stroke(); }
  else { g.lineWidth = 26; g.strokeStyle = l.pattern === 'robe' ? l.accent : '#f3ead9'; g.beginPath(); g.moveTo(front + 62, 0); g.lineTo(front - 26, 205); g.stroke(); g.beginPath(); g.moveTo(front - 62, 0); g.lineTo(front + 26, 205); g.stroke(); g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.moveTo(front + 26, 205); g.lineTo(front + 60, 512); g.stroke(); }
  g.globalAlpha = 1; if (l.pattern !== 'suit') { g.fillStyle = l.obi; g.fillRect(0, 205, 1024, 78); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(0, 238, 1024, 8); g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(0, 205, 1024, 4); g.fillRect(0, 279, 1024, 5); }
}), true, THREE.RepeatWrapping);
export const faceTex = (l: Look) => canvasTex(board(1024, 512, (g) => {
  // 胡粉の白に、その人の肌をほんの少し
  g.fillStyle = '#fbf3e8'; g.fillRect(0, 0, 1024, 512); g.globalAlpha = 0.24; g.fillStyle = l.skin; g.fillRect(0, 0, 1024, 512); g.globalAlpha = 1; const x = 768, y = 282; g.strokeStyle = g.fillStyle = '#241512'; g.lineCap = 'round';
  for (const s of [-1, 1]) { // こけしの一筆目
    g.lineWidth = 6.5; g.beginPath(); if (l.face === 'smile' || l.face === 'round') { g.arc(x + s * 48, y + 8, 21, Math.PI * 1.16, Math.PI * 1.84); } else { g.moveTo(x + s * 28, y); g.quadraticCurveTo(x + s * 50, y - 9, x + s * 72, y + 1); } g.stroke(); if (l.face === 'calm') { g.beginPath(); g.arc(x + s * 49, y + 2, 6, 0, 7); g.fill(); }
    g.lineWidth = 5; g.globalAlpha = 0.7; g.beginPath(); g.moveTo(x + s * 29, y - 36); g.quadraticCurveTo(x + s * 50, y - (l.face === 'old' ? 40 : 49), x + s * 74, y - 34); g.stroke(); g.globalAlpha = 1;
    const c = g.createRadialGradient(x + s * 74, y + 44, 0, x + s * 74, y + 44, 38); c.addColorStop(0, 'rgba(214,82,62,.42)'); c.addColorStop(1, 'rgba(214,82,62,0)'); g.fillStyle = c; g.fillRect(x + s * 74 - 40, y + 4, 80, 80); g.fillStyle = '#241512';
  }
  g.lineWidth = 3.6; g.globalAlpha = 0.5; g.beginPath(); g.moveTo(x - 4, y + 8); g.quadraticCurveTo(x + 7, y + 32, x - 5, y + 34); g.stroke(); g.globalAlpha = 1;
  g.fillStyle = '#b5352a'; g.beginPath(); g.ellipse(x, y + 64, 12, 6.5, 0, 0, 7); g.fill(); if (l.face === 'smile') { g.strokeStyle = '#b5352a'; g.lineWidth = 5; g.beginPath(); g.arc(x, y + 50, 20, 0.5, Math.PI - 0.5); g.stroke(); }
  if (l.face === 'moustache') { g.strokeStyle = l.hairColor; g.lineWidth = 9; g.beginPath(); g.moveTo(x, y + 47); g.quadraticCurveTo(x - 20, y + 43, x - 38, y + 57); g.moveTo(x, y + 47); g.quadraticCurveTo(x + 20, y + 43, x + 38, y + 57); g.stroke(); }
  if (l.face === 'old') { g.globalAlpha = 0.25; g.strokeStyle = '#6a3a24'; g.lineWidth = 3; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x + s * 84, y + 2); g.lineTo(x + s * 102, y - 4); g.moveTo(x + s * 84, y + 9); g.lineTo(x + s * 102, y + 13); g.moveTo(x + s * 26, y + 42); g.quadraticCurveTo(x + s * 36, y + 58, x + s * 32, y + 72); g.stroke(); } }
}), true, THREE.RepeatWrapping);
