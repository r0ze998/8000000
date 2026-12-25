import { describe, expect, it } from 'vitest';
import { Ink } from '../src/craft/ink';
import { bizenArt, bronzeArt, fujiArt, imariArt, shinoArt, umeArt, vineArt } from '../src/craft/motif';
import { paintItem } from '../src/craft/paint';

describe('絵付け', () => {
  it('線は先が細っても、筆の通っていない所には出ない', () => { const g = new Ink(1, 1, 200); g.stroke([[0.5, 0.2], [0.5, 0.8]], (t) => 0.02 * (1 - t), 1); expect(g.at(0.5, 0.3)).toBeGreaterThan(0.9); expect(g.at(0.1, 0.78)).toBe(0); expect(g.at(0.9, 0.5)).toBe(0); });
  it('一周する紙は、継ぎ目で切れない', () => { const g = new Ink(2, 1, 100, true); g.stroke([[1.9, 0.5], [2.1, 0.5]], 0.04, 1); expect(g.at(0.05, 0.5)).toBeGreaterThan(0.9); expect(g.at(1.95, 0.5)).toBeGreaterThan(0.9); expect(g.at(2, 0.5)).toBeGreaterThan(0.9); expect(g.at(1, 0.5)).toBe(0); });
  it('絵柄はどれも、描かれていて、塗りつぶしてはいない', () => { const im = imariArt(), b = bizenArt(), f = fujiArt(), u = umeArt(), k = bronzeArt(); for (const g of [shinoArt(), im.line, im.wash, vineArt(), b.drip, b.straw, b.burst, b.stone, ...Object.values(f), u.ink, u.white, k.face, k.fret]) { let n = 0; for (const v of g.a) { if (!(v >= 0 && v <= 1.0001)) throw new Error('範囲外'); if (v > 0.3) n++; } expect(n).toBeGreaterThan(20); expect(n / g.a.length).toBeLessThan(0.55); } });
  it('志野の胴に、一周する帯が出ない', () => { const T = 256, m = paintItem('shino', T), row = (y: number) => { let s = 0; for (let x = 0; x < T; x++) s += m.color[(y * T + x) * 4 + 1]!; return s / T; }; for (let y = T * 0.72; y < T * 0.97; y++) expect(Math.abs(row(Math.floor(y)) - row(Math.floor(y) - 2))).toBeLessThan(22); });
});
