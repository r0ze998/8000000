import { describe, expect, it } from 'vitest';
import { BOWL, prepareTale } from '../src/craft/tale';
import { RATE, poseAt, turnBy, type Q4 } from '../src/craft/tumble';
import { DRAW, DUST, HIT, SHINE, SNAP, VERSES, poseOf, shotOf, tubeAt, brushAt, verseAt } from '../src/ui/scene/film';

const kit = prepareTale(), ALL = ['intro', 'urushi', 'keshiki', 'yobi'] as const, far = (a: readonly number[], b: readonly number[]) => Math.hypot(...a.map((v, i) => v - b[i]!));
/** 向きの隔たり。q と -q は同じ向き */
const turned = (a: Q4, b: Q4) => 2 * Math.acos(Math.min(1, Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3])));

describe('落ちて割れる茶碗', () => {
  it('何度割っても、同じに割れて同じに転がる', () => { const again = prepareTale(); expect(again.tumble.track).toEqual(kit.tumble.track); expect(again.order).toEqual(kit.order); });
  it('終わりには、どの破片も止まっている', () => { const T = kit.tumble, a: number[] = [], b: number[] = []; for (let k = 0; k <= BOWL.shards; k++) { poseAt(T, k, T.frames / RATE - 1, a); poseAt(T, k, T.frames / RATE, b); expect(far(a.slice(0, 3), b.slice(0, 3))).toBeLessThan(0.01); } });
  it('床を突き抜けない', () => {
    const T = kit.tumble, o: number[] = [], parts = [kit.raw.broken.body, ...kit.raw.broken.pieces.map((p) => p.mesh!)]; let low = 1;
    for (let sec = 0; sec <= T.frames / RATE; sec += 0.05) parts.forEach((m, k) => { poseAt(T, k, sec, o); const c = T.com[k]!, q = o.slice(3, 7) as Q4; for (let i = 0; i < m.position.length; i += 33) low = Math.min(low, o[1]! + turnBy(q, [m.position[i]! - c[0], m.position[i + 1]! - c[1], m.position[i + 2]! - c[2]])[1]); });
    expect(low).toBeGreaterThan(-0.05);
  });
});

describe('話の流れ', () => {
  it('言葉は時刻の順に並び、止め絵はその言葉のうちにある', () => { for (const id of ALL) VERSES[id].forEach((v, i, l) => { expect(v.still).toBeGreaterThan(v.at); expect(verseAt(id, v.at)).toBe(i); expect(verseAt(id, v.still)).toBe(i); if (i) expect(v.at).toBeGreaterThan(l[i - 1]!.at); }); });
  // 速く落ちるのは良い。刻みを細かくしても残る飛びだけを咎める
  it('破片は、どの話でも途切れずに動く', () => { for (const id of ALL) for (let k = 0; k <= BOWL.shards; k++) { let was = poseOf(id, kit, k, 0); for (let t = 0.002; t < 14; t += 0.002) { const now = poseOf(id, kit, k, t); expect(far(now.p, was.p), `${id} ${k} ${t.toFixed(3)}`).toBeLessThan(0.05); expect(turned(now.q, was.q), `${id} ${k} ${t.toFixed(3)}`).toBeLessThan(0.12); was = now; } } });
  it('継ぎ終えた破片は、胴とぴたり合う', () => { for (let k = 1; k <= BOWL.shards; k++) { const t = Math.max(...SNAP) + 0.6, b = poseOf('intro', kit, 0, t), p = poseOf('intro', kit, k, t); expect(far(b.p, p.p)).toBeLessThan(1e-3); expect(turned(b.q, p.q)).toBeLessThan(1e-2); } });
  it('目は飛ばない', () => { for (const id of ALL) { let was = shotOf(id, 0); for (let t = 0.02; t < 42; t += 0.02) { const s = shotOf(id, t); expect(far(s.eye, was.eye)).toBeLessThan(0.2); expect(far(s.at, was.at)).toBeLessThan(0.2); expect(Math.abs(s.fov - was.fov)).toBeLessThan(0.6); was = s; } } });
  it('漆を引いてから金を蒔き、道具は使う間だけ出る', () => {
    expect(shotOf('intro', HIT).ink).toBe(0); expect(shotOf('intro', DRAW[1] + 0.1).ink).toBeGreaterThanOrEqual(1); expect(shotOf('intro', DRAW[1]).gold).toBe(0); expect(shotOf('intro', DUST[1] + 0.2).gold).toBeGreaterThan(1);
    // 割れ口に麦漆を塗ってから合わせ、金は磨いて初めて光る
    expect(shotOf('intro', HIT + 1).fill).toBe(0); expect(shotOf('intro', Math.min(...SNAP)).fill).toBe(1); expect(shotOf('intro', DUST[1] + 0.2).shine).toBe(0); expect(shotOf('intro', SHINE[1]).shine).toBe(1); expect(shotOf('urushi', 3).ink).toBe(0);
    expect(brushAt('intro', HIT)).toBeNull(); expect(brushAt('intro', (DRAW[0] + DRAW[1]) / 2)!.in).toBeCloseTo(1); expect(brushAt('intro', 30)).toBeNull(); expect(tubeAt(HIT)).toBeNull(); expect(tubeAt((DUST[0] + DUST[1]) / 2)).not.toBeNull(); expect(tubeAt(30)).toBeNull();
  });
});

describe('漆と金の線', () => {
  it('線のある所にだけ順があり、器の面のごく一部にとどまる', () => { const { mask } = kit.raw, o = kit.order; let on = 0; for (let i = 0; i < o.length / 2; i++) if (mask[i * 4 + 1]) { on++; if (o[i * 2] === 255 && o[i * 2 + 1] === 255) throw new Error('順のない線'); } expect(on / (o.length / 2)).toBeGreaterThan(0.005); expect(on / (o.length / 2)).toBeLessThan(0.3); });
  it('筆は、進むほど先へ行く', () => { for (let i = 1; i < kit.pen.length; i++) expect(kit.pen[i]!.at).toBeGreaterThanOrEqual(kit.pen[i - 1]!.at); expect(kit.pen.length).toBeGreaterThan(100); });
});
