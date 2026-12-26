import { describe, expect, it } from 'vitest';
import { Governor, Pace, dprOf, type Mode } from '../src/ui/scene/pace';

/** hz の画面で s 秒ぶん刻みを送り、描いた枚数を一秒あたりで返す。初めの二秒は、刻みを測る間として数えない */
const run = (hz: number, mode: Mode, s = 4, jitter = 0) => { const p = new Pace(); let n = 0; const all = hz * (s + 2); for (let i = 0; i < all; i++) { const t = (i * 1000) / hz + jitter * Math.sin(i * 1.7); if (p.due(t, mode) && t >= 2000) n++; } return n / s; };
/** cost ミリ秒かかる機械で描かせる。画素に比例する分と、仕上げの分を分けて持つ */
const play = (g: Governor, s: number, mode: Mode, pixels: number, finish: number) => { let t = 0; while (t < s * 1000) { const cost = pixels * g.k * g.k + finish * g.k * g.k * [1, 0.4, 0.15][g.trim]!; t += Math.max(mode === 'full' ? 1000 / 60 : 1000 / 30, cost); g.drew(t, mode); } return g; };

describe('描く間合い', () => {
  it('動く間は60枚前後、静かな間は30枚前後に、画面の刻みへ割り切って合わせる', () => {
    for (const hz of [60, 75, 90, 120, 144, 165, 240]) { const f = run(hz, 'full'), c = run(hz, 'calm'); expect(f).toBeGreaterThanOrEqual(54); expect(f).toBeLessThanOrEqual(91); expect(c).toBeGreaterThanOrEqual(27); expect(c).toBeLessThanOrEqual(38); }
    expect(run(60, 'full')).toBeCloseTo(60, 0); expect(run(120, 'full')).toBeCloseTo(60, 0); expect(run(60, 'calm')).toBeCloseTo(30, 0);
  });
  it('刻みが少し揺れても、枚数は変わらない', () => { expect(run(60, 'full', 4, 2)).toBeGreaterThan(58); expect(Math.abs(run(60, 'calm', 4, 2) - 30)).toBeLessThan(2); expect(Math.abs(run(120, 'full', 4, 1.2) - 60)).toBeLessThan(3); });
  it('絵が隠れている間は、一秒に二三枚', () => { expect(run(60, 'rest')).toBeLessThanOrEqual(3); expect(run(60, 'rest')).toBeGreaterThan(1.5); });
  it('触れれば滑らかに、離れてしばらくすれば静かに戻る', () => { const p = new Pace(); expect(p.mode(0, false)).toBe('calm'); p.stir(100, 500); p.stir(200, 100); expect(p.mode(550, false)).toBe('full'); expect(p.mode(601, false)).toBe('calm'); expect(p.mode(300, true)).toBe('rest'); });
});
describe('遅い機械での加減', () => {
  it('間に合っていれば、何も減らさない', () => { const g = play(new Governor(), 20, 'full', 8, 4); expect([g.k, g.trim]).toEqual([1, 0]); expect(play(new Governor(), 20, 'calm', 20, 10).k).toBe(1); });
  it('少し遅ければ画素だけ、とても遅ければ仕上げも外す', () => { const a = play(new Governor(), 20, 'full', 20, 6); expect(a.k).toBeLessThan(1); expect(a.trim).toBe(0); const b = play(new Governor(), 20, 'full', 90, 40); expect(b.trim).toBe(2); expect(b.k).toBeCloseTo(0.6, 2); });
  it('ひとつの引っかかりや、場所を替えた直後の遅れでは動かない', () => { const g = new Governor(); let t = 0; for (let i = 0; i < 300; i++) { t += i % 25 === 9 ? 300 : 16.7; expect(g.drew(t, 'full')).toBe(false); } g.hush(t, 3000); for (let i = 0; i < 9; i++) { t += 300; expect(g.drew(t, 'full')).toBe(false); } });
  it('間合いが切り替わった間の時間は、遅れに数えない', () => { const g = new Governor(); let t = 0; for (let i = 0; i < 400; i++) { const m: Mode = (i >> 3) % 2 ? 'full' : 'calm'; t += m === 'full' ? 16.7 : 33.4; g.drew(t, m); } expect(g.k).toBe(1); });
});
describe('画素の上限', () => {
  it('並の画面はそのまま、大きな画面だけ抑える', () => { expect(dprOf('high', 1, 1920, 1080, 1)).toBe(1); expect(dprOf('high', 2, 1280, 720, 1)).toBe(1.75); const d = dprOf('high', 2, 2560, 1440, 1); expect(d * d * 2560 * 1440).toBeCloseTo(3.2e6, -2); expect(dprOf('low', 3, 390, 844, 1)).toBe(1); expect(dprOf('low', 1, 3840, 2160, 0.6)).toBe(0.5); });
});
