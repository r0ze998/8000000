/** Web 版の World の計算（置き場所・視差・夕暮れ・揺れ）をそのまま使い、絵の読み込みと描画だけを Spawn 用に替える */
import { World as Base } from '../src/ui/scene/plates';
import { plateUrl, type PlateName } from '../src/ui/assets';
import RULES from './gen/styles';
// @ts-expect-error 作品フォルダにそのまま置く JS
import { SIDE, knobs, slots } from './scene.js';
export * from '../src/ui/scene/plates';

declare const __TRY__: boolean;
declare const files: { bytes(p: string): Promise<Uint8Array> };
declare const gpu: { writeBuffer(a: Float32Array): void };
interface Slot { name: string; used: number; ready: boolean; w: number; h: number }
interface Pic { c: OffscreenCanvas; g: OffscreenCanvasRenderingContext2D }
const held: Slot[] = [0, 1, 2].map(() => ({ name: '', used: -9, ready: false, w: 1, h: 1 }));
const none = { ready: false, w: 1, h: 1 };
interface Inner { t: number; w: number; h: number; red: number; flash: number; calm: boolean; quality: string }

export class World extends (Base as unknown as new (a: HTMLCanvasElement, b: HTMLElement) => object) {
  constructor(a: HTMLCanvasElement, b: HTMLElement) { super(a, b); const me = this as unknown as Inner; me.t = Math.max(me.t, 1); }
  load(name: PlateName) {
    const me = this as unknown as Inner, have = held.find((x) => x.name === name); if (have) { have.used = me.t; return have; }
    const s = held.reduce((a, b) => (b.used < a.used ? b : a)); if (s.name && (!s.ready || me.t - s.used < 0.12)) return none;   // まだ見せている絵は手放さない
    const k = held.indexOf(s), url = plateUrl(name), [w, h] = (RULES.art as Record<string, { wh: [number, number] }>)[url]!.wh; Object.assign(s, { name, used: me.t, ready: false, w, h });
    void (async () => {
      try {
        const T: number[] = [performance.now()], tick = () => T.push(performance.now());
        const raw = await files.bytes(url); tick(); const blob = new Blob([raw as BlobPart], { type: 'image/webp' }), pic = slots[k] as { big: Pic; mid: Pic; soft: Pic };
        const m = await createImageBitmap(blob, { resizeWidth: SIDE, resizeHeight: SIDE, resizeQuality: 'high' }); tick(); pic.big.g.drawImage(m, 0, 0, SIDE, SIDE); tick();
        // 少しずつ縮めた写しを、ぼけた景色に使う
        const n = await createImageBitmap(m, { resizeWidth: 512, resizeHeight: 512, resizeQuality: 'high' }); pic.mid.g.drawImage(n, 0, 0, 512, 512);
        const l = await createImageBitmap(n, { resizeWidth: 160, resizeHeight: 160, resizeQuality: 'high' }); pic.soft.g.drawImage(l, 0, 0, 160, 160); m.close(); n.close(); l.close(); tick(); if (__TRY__) (globalThis as { note?: (s: string) => void }).note?.(name + ' ' + T.slice(1).map((v, i) => Math.round(v - T[i]!)).join(' '));
        setTimeout(() => { s.ready = true; }, 60);
      } catch { setTimeout(() => { s.name = ''; s.used = -9; }, 1500); }
    })();
    return s;
  }
  sweep() { /* 枠は3つだけなので、手放す作業は load が兼ねる */ }
  private count = 0;
  draw(s: unknown, dt: number) {
    this.count = 0; (Base.prototype as unknown as { draw(s: unknown, dt: number): void }).draw.call(this, s, dt);
    if (held.some((x) => x.name.startsWith('title') && x.ready)) this.load('map0_day');   // 題字を見ているあいだに、最初の島を用意しておく
    const me = this as unknown as Inner; knobs.set([me.w, me.h, me.t % 3600, this.count, me.red, me.flash, me.calm || me.quality === 'low' ? 0 : 1, 0]); gpu.writeBuffer(knobs);
  }
  paint(x: Slot, b: { x: number; y: number; w: number; h: number }, alpha: number, name: PlateName, blur: number) {
    if (this.count >= 3) return; const sea = name.startsWith('map') ? 0 : name.startsWith('spot') || name === 'ring' ? 2 : name === 'title_p' ? 0.4 : 0.36;
    knobs.set([b.x, b.y, b.w, b.h, held.indexOf(x), alpha, sea, name.startsWith('spot') ? 0.16 : Math.min(1, blur / 4.2)], 8 + this.count++ * 8);
  }
}
