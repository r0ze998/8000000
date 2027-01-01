/** 種から飴を一つ作る。縁日を歩くよその飴と、試験に使う */
import { TINTS, cut, drag, grab, newCandy, pinch, snip, bodyOf, type Candy, type Tint } from './candy';
import { dice } from './rng';
import { add, cross, mul, unit, type V3 } from './vec';

/** 胴のその向きから引く。bend で曲がる */
export function draw(c: Candy, dir: V3, long: number, bend: V3 = [0, 0, 0]): number { const d = unit(dir), n = c.limbs.length, g = grab(c, mul(d, bodyOf(c) * 1.001), d); if (!g || c.limbs.length === n) return -1; for (let i = 1; i <= 24; i++) { const t = i / 24; drag(c, g, add(mul(d, 0.95 + long * t), mul(bend, t * t)), 0.1); } return g.limb; }
export const eyes = (c: Candy, yaw: number, up = 0.35, gap = 0.42) => { c.eyes = [-1, 1].map((s) => { const n = unit([Math.sin(yaw + s * gap), up, Math.cos(yaw + s * gap)]); return { on: -1, p: mul(n, bodyOf(c)), n }; }); };
export function sample(seed: number, legs?: number): Candy {
  const r = dice(seed * 7919 + 13), c = newCandy(), n = legs ?? Math.floor(r() * 7), one = (): Tint => TINTS[Math.floor(r() * TINTS.length)]!, main = one(), sub = one(); c.tint = r() < 0.55 ? 'none' : main;
  for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n) * Math.PI * 2 + (r() - 0.5) * 0.9, k = draw(c, [Math.sin(a) * (0.5 + r() * 0.5), -0.55 - r() * 0.6, Math.cos(a) * (0.5 + r() * 0.5)], 0.45 + r() * 1.1, [(r() - 0.5) * 0.7, -r() * 0.3, (r() - 0.5) * 0.7]); if (k >= 0) { c.limbs[k]!.tint = sub; if (r() < 0.15) cut(c, k, 0.6); } }
  for (let i = 0, m = Math.floor(r() * 4); i < m; i++) { const a = r() * Math.PI * 2, d: V3 = [Math.sin(a), r() * 1.3, Math.cos(a)], k = draw(c, d, 0.4 + r() * 1.3, mul(unit(cross(d, [0, 1, 0])), (r() - 0.5) * 1.2)); if (k >= 0) { c.limbs[k]!.tint = r() < 0.5 ? main : sub; if (r() < 0.45) { pinch(c, k, [0, 0, 1]); pinch(c, k, [0, 0, 1]); if (r() < 0.5) snip(c, k, 0.9); } } }
  eyes(c, (r() - 0.5) * 0.8, 0.1 + r() * 0.5, 0.3 + r() * 0.25); c.heat = 0; return c;
}
