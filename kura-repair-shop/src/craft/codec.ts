/** 表面の状態を、保存できる短い文字列に縮める。線の色だけ原寸、ほかは 1/4 の細かさで持つ */
import { N } from './atlas';

const Q = 4, S = N / Q;
function rle(src: (i: number) => number, n: number, out: number[]) {
  let v = src(0), run = 0;
  const put = () => { while (run > 0) { const k = Math.min(255, run); out.push(v, k); run -= k; } };
  for (let i = 0; i < n; i++) { const x = src(i); if (x === v) run++; else { put(); v = x; run = 1; } }
  put(); out.push(255, 0);
}
/** 線の厚みを持つ控えの印。印のない控えは、厚みを持たなかった頃のもの */
const NEW = '~';
export const isOld = (text: string) => !text.startsWith(NEW);
export function pack(m: Uint8Array): string {
  const out: number[] = [];
  for (const c of [0, 2, 3]) rle((i) => {
    const x = (i % S) * Q, y = Math.floor(i / S) * Q; let s = 0;
    for (let b = 0; b < Q; b++) for (let a = 0; a < Q; a++) s += m[((y + b) * N + x + a) * 4 + c]!;
    return Math.round(s / (Q * Q) / 17);
  }, S * S, out);
  rle((i) => Math.round(m[i * 4 + 1]! / 17), N * N, out);
  let s = '';
  for (let i = 0; i < out.length; i += 8192) s += String.fromCharCode(...out.slice(i, i + 8192));
  return NEW + btoa(s);
}
export function unpack(text: string): Uint8Array {
  const b = atob(isOld(text) ? text : text.slice(1)), m = new Uint8Array(N * N * 4);
  let p = 0;
  const read = (put: (i: number, v: number) => void) => { let i = 0; for (;;) { const v = b.charCodeAt(p++), n = b.charCodeAt(p++); if (v === 255 || Number.isNaN(v)) return; for (let k = 0; k < n; k++) put(i++, v * 17); } };
  for (const c of [0, 2, 3]) {
    const lo = new Uint8Array(S * S);
    read((i, v) => { lo[i] = v; });
    // 粗い格子の段が見えないよう、間を滑らかに補う
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const fx = Math.max(0, (x + 0.5) / Q - 0.5), fy = Math.max(0, (y + 0.5) / Q - 0.5), x0 = Math.floor(fx), y0 = Math.floor(fy), x1 = Math.min(S - 1, x0 + 1), y1 = Math.min(S - 1, y0 + 1), tx = fx - x0, ty = fy - y0;
      m[(y * N + x) * 4 + c] = (lo[y0 * S + x0]! * (1 - tx) + lo[y0 * S + x1]! * tx) * (1 - ty) + (lo[y1 * S + x0]! * (1 - tx) + lo[y1 * S + x1]! * tx) * ty;
    }
  }
  read((i, v) => { m[i * 4 + 1] = v; });
  return m;
}
