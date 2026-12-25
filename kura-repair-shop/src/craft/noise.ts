/** 種つきの連続ノイズ。質感・汚れ・割れ目の揺らぎに使う */
const P = new Uint8Array(512);
{ let a = 0x2f6e2b1; const t = Array.from({ length: 256 }, (_, i) => i); for (let i = 255; i > 0; i--) { a = Math.imul(a ^ (a >>> 15), 0x2c1b3c6d) + 0x9e3779b9 | 0; const j = (a >>> 0) % (i + 1); [t[i], t[j]] = [t[j]!, t[i]!]; } for (let i = 0; i < 512; i++) P[i] = t[i & 255]!; }
const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
const G = new Float32Array(256); for (let i = 0; i < 256; i++) G[i] = P[i]! / 127.5 - 1;

/** 3次元の値ノイズ。およそ -1〜1 */
export function noise(x: number, y: number, z: number): number {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
  const u = fade(x - X), v = fade(y - Y), w = fade(z - Z), xi = X & 255, yi = Y & 255, zi = Z & 255;
  const a = P[xi]! + yi, b = P[(xi + 1) & 255]! + yi;
  const aa = P[a & 255]! + zi, ab = P[(a + 1) & 255]! + zi, ba = P[b & 255]! + zi, bb = P[(b + 1) & 255]! + zi;
  const g = (i: number) => G[P[i & 255]!]!;
  const x00 = g(aa) + (g(ba) - g(aa)) * u, x10 = g(ab) + (g(bb) - g(ab)) * u, x01 = g(aa + 1) + (g(ba + 1) - g(aa + 1)) * u, x11 = g(ab + 1) + (g(bb + 1) - g(ab + 1)) * u;
  const y0 = x00 + (x10 - x00) * v, y1 = x01 + (x11 - x01) * v;
  return y0 + (y1 - y0) * w;
}
export function fbm(x: number, y: number, z: number, oct = 4): number {
  let a = 0.5, s = 0, n = 0;
  for (let i = 0; i < oct; i++) { s += a * noise(x, y, z); n += a; a *= 0.5; x = x * 2.03 + 17.1; y = y * 2.03 + 5.7; z = z * 2.03 + 9.2; }
  return s / n;
}
const W = { f1: 0, f2: 0, id: 0 };
/** 細胞ノイズ。f2-f1 が貫入や石目の線になる。戻り値は使い回すので、すぐ読むこと */
export function cell(x: number, y: number, z: number): typeof W {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), fx = x - X, fy = y - Y, fz = z - Z;
  let f1 = 81, f2 = 81, id = 0;
  // 近い升から調べ、どう置いても届かない升は飛ばす
  for (let c = 0; c < 3; c++) {
    const k = c === 2 ? -1 : c, bz = k === 0 ? 0 : k < 0 ? fz * fz : (1 - fz) * (1 - fz); if (bz >= f2) continue;
    for (let b = 0; b < 3; b++) {
      const j = b === 2 ? -1 : b, by = bz + (j === 0 ? 0 : j < 0 ? fy * fy : (1 - fy) * (1 - fy)); if (by >= f2) continue;
      for (let a = 0; a < 3; a++) {
        const i = a === 2 ? -1 : a; if (by + (i === 0 ? 0 : i < 0 ? fx * fx : (1 - fx) * (1 - fx)) >= f2) continue;
        const h = P[(P[(P[(X + i) & 255]! + Y + j) & 255]! + Z + k) & 255]!, dx = i + h / 255 - fx, dy = j + P[h ^ 85]! / 255 - fy, dz = k + P[h ^ 170]! / 255 - fz, d = dx * dx + dy * dy + dz * dz;
        if (d < f1) { f2 = f1; f1 = d; id = h; } else if (d < f2) f2 = d;
      }
    }
  }
  W.f1 = Math.sqrt(f1); W.f2 = Math.sqrt(f2); W.id = id;
  return W;
}
export const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
