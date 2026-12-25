import { describe, expect, it } from 'vitest';
import { workAll } from '../src/craft/robot';

/** 1品を最後まで直すので遅い。並列に走るよう、種類ごとにファイルを分けている */
describe('採点：metal', () => {
  it.each(['tetsubin', 'kodo'] as const)('%s：丁寧な手なら S に届き、雑な手なら明らかに低い', (f) => {
    const good = workAll(f, 42, 'careful'), bad = workAll(f, 42, 'rough');
    expect(good.total, JSON.stringify(good)).toBeGreaterThanOrEqual(88);
    expect(bad.total, JSON.stringify(bad)).toBeLessThan(good.total - 12);
    // 赤錆を砥石で削り続けると、風合いの点が落ちる
    expect(bad.patina).toBeLessThan(70);
    expect(good.patina).toBeGreaterThan(80);
  }, 120000);
});
