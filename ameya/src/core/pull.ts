/** 指の動きを、飴を引く速さと回す速さに直す。画面の比ではなく、画面の上の長さ（CSS の px）で測るので、縦でも横でも同じ手応えになる */
import { clamp } from './vec';
import { work, type Rod } from './kumi';

/** この長さを一と数える */
const UNIT = 360;
/** 急ぎすぎになる、指の速さ */
export const HASTE = 1.75;
export interface Fingers { /** まだ飴に伝わっていない動き */ x: number; y: number; /** ならした横と縦の速さ */ h: number; v: number }
export const fingers = (): Fingers => ({ x: 0, y: 0, h: 0, v: 0 });
export const slide = (f: Fingers, dx: number, dy: number) => { f.x += Math.abs(dx) / UNIT; f.y += Math.abs(dy) / UNIT; };
/** 引くほど飴は重くなり、伸びる速さは頭打ちになる。遅い指でも、冷める前に仕上がる */
export const grip = (h: number) => (h < 0.05 ? 0 : 1.12 * (1 - Math.exp(-2.1 * h)));
export const rushOf = (h: number) => clamp((h - HASTE) * 0.55, 0, 1.4);
export const spinOf = (v: number, helped: boolean) => Math.max(helped ? 5 : 0, v * 4.2);
/** 一こま進める。画面が遅れて動きがまとまって届いても、かかった時間へ均して入れる。helped は、回す手を添えてもらう設定 */
export function stroke(f: Fingers, c: Rod, sec: number, helped = false): void {
  const n = Math.max(1, Math.ceil(sec / 0.02)), dt = sec / n, h = f.x / sec / 1.1, v = f.y / sec; f.x = f.y = 0;
  for (let i = 0; i < n; i++) { const k = 1 - Math.exp(-dt * 1.7); f.h += (h - f.h) * k; f.v += (v - f.v) * k; work(c, grip(f.h), spinOf(f.v, helped && f.h > 0.05), dt, rushOf(f.h)); }
}
