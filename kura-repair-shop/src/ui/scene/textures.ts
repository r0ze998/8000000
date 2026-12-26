/** 質感の置き場。計算は worker、描き込みは Canvas。外の画像ファイルは一つも使わない */
import * as THREE from 'three';
import { readTrace, type FormId, type Kind } from '../../engine';
import type { Maps, TileId } from '../../craft/paint';
import { Session, type Raw } from '../../craft/session';
import { SHEET } from '../../craft/surface';
import type { TaleKit } from '../../craft/tale';
import type { Job, Reply } from '../../craft/worker';
import { clueSheet, gionScreen, screenTrim } from './art';
import { drawSansui, drawSho } from './scrollArt';

export const MINCHO = "'Shippori Mincho', 'Hiragino Mincho ProN', serif";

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
export const prepare = async (form: FormId, seed: number, step: number, mask: string | null, trace: string | null = null, urgent = false): Promise<Raw> => ((await ask({ t: 'item', form, seed, step, mask, trace }, urgent)) as { raw: Raw }).raw;
/** 金継ぎの話の茶碗。一度だけ用意して、覚えておく */
let bowl: Promise<TaleKit> | null = null;
export const taleKit = () => (bowl ??= ask({ t: 'tale' }, true).then((r) => (r as { tale: TaleKit }).tale));
export const openSession = async (form: FormId, seed: number, step: number, mask: string | null, trace: string | null) => new Session(form, seed, step, null, await prepare(form, seed, step, mask, trace, true), trace ? readTrace(trace) : null);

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
  // 絵のある軸は、画素が縦横同じ長さになる紙に描く。字も山も歪まない
  const under = lay(m, m.color), H = Math.round((m.w * SHEET.h) / SHEET.w), c = over ? board(m.w, H, (g) => { g.imageSmoothingQuality = 'high'; g.drawImage(under, 0, 0, m.w, H); over(g, m.w, H); }) : under;
  return { map: canvasTex(c, true, wrap), normal: canvasTex(lay(m, m.normal), false, wrap), orm: canvasTex(lay(m, m.orm), false, wrap) };
}
/** 屏風は横に長いので、下地を引き伸ばしてから絵を置く。絵の具の下では、箔が光らない */
function screenSkin(m: Maps): Skin {
  const W = 2048, H = 1024, art = board(W, H, (g) => gionScreen(g, W, H)), matte = board(W, H, (g) => { g.drawImage(art, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = 'rgb(255,205,0)'; g.fillRect(0, 0, W, H); });
  // 縁と裂を隠さないよう、絵は本紙の内だけに置く
  const inner = (g: CanvasRenderingContext2D, c: HTMLCanvasElement, a: number) => { g.save(); g.beginPath(); g.rect(W * 0.025, H * 0.052, W * 0.95, H * 0.896); g.clip(); g.globalAlpha = a; g.drawImage(c, 0, 0); g.restore(); };
  const lay2 = (d: Uint8ClampedArray, c: HTMLCanvasElement | null, a = 1) => board(W, H, (g) => { g.imageSmoothingQuality = 'high'; g.drawImage(lay(m, d), 0, 0, W, H); if (c) inner(g, c, a); if (d !== m.normal) screenTrim(g, W, H, d === m.orm); });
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
  await Promise.all([document.fonts.load(`700 40px ${MINCHO}`, '蔵日是好修理屋'), document.fonts.load(`500 40px ${MINCHO}`, '楽大銘'), document.fonts.load(`700 40px ${MINCHO}`, '直す前した後 Before After'), document.fonts.load(`700 40px ${MINCHO}`, '豆'), document.fonts.load(`500 40px ${MINCHO}`, '煙雨有声'), document.fonts.load(`600 40px ${MINCHO}`, '寂円書'), document.fonts.load(`700 40px ${MINCHO}`, '煙雨山人水清音寂円之印一味浄平常心是'), document.fonts.load(`800 40px ${MINCHO}`, '日是好')]).catch(() => undefined);
  let n = 0; const all = TILES.length + FORMS.length, tick = () => progress(++n / all);
  await Promise.all([
    ...TILES.map(async (t) => { const r = (await ask({ t: 'tile', tile: t })) as { maps: Maps }; skins.set(`t:${t}`, skin(r.maps, THREE.RepeatWrapping)); tick(); }),
    ...FORMS.map(async (f) => { const r = (await ask({ t: 'glaze', form: f })) as { maps: Maps }; const over = f === 'sansui' ? drawSansui : f === 'sho' ? drawSho : undefined; const s = f === 'byobu' ? screenSkin(r.maps) : skin(r.maps, THREE.ClampToEdgeWrapping, over); for (const x of [s.map, s.normal, s.orm]) x.wrapS = THREE.RepeatWrapping; skins.set(f, s); tick(); }),
  ]);
}

/** 種を固定した乱数。絵は毎回同じに描く */
const dice = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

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

