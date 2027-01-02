// 種から決まる乱数。同じ種と同じ操作なら、いつも同じことが起きる

export interface Rng { seed: number }

export const next = (r: Rng): number => {
  r.seed = (r.seed + 0x6d2b79f5) | 0;
  let t = Math.imul(r.seed ^ (r.seed >>> 15), 1 | r.seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
export const range = (r: Rng, low: number, high: number) => low + next(r) * (high - low);
export const pick = <T>(r: Rng, list: readonly T[]): T => list[Math.floor(next(r) * list.length)]!;
