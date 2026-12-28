/** mulberry32。状態は GameState.rng（整数1つ）に置く */
export interface HasRng { rng: number }

export function rnd(s: HasRng): number {
  s.rng = (s.rng + 0x6d2b79f5) | 0;
  let t = s.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const chance = (s: HasRng, p: number) => rnd(s) < p;
export const int = (s: HasRng, lo: number, hi: number) => lo + Math.floor(rnd(s) * (hi - lo + 1));
export const pick = <T>(s: HasRng, xs: readonly T[]): T => xs[Math.floor(rnd(s) * xs.length)]!;

export function weighted<T>(s: HasRng, xs: readonly T[], w: (x: T) => number): T | null {
  const total = xs.reduce((a, x) => a + Math.max(0, w(x)), 0);
  if (total <= 0) return null;
  let r = rnd(s) * total;
  let last: T | null = null;
  for (const x of xs) {
    const v = Math.max(0, w(x));
    if (v === 0) continue;
    last = x;
    r -= v;
    if (r < 0) return x;
  }
  return last;
}

export function shuffle<T>(s: HasRng, xs: readonly T[]): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd(s) * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}
