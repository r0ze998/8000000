import { describe, expect, it } from 'vitest';
import { workTrue } from '../src/craft/robot';
import type { Cause, FormId, Past, StepId } from '../src/engine';

/** 見立てで加わる工程まで、実際の手で通す。飛ばせば、はっきり低くなる */
describe('採点：見立ての工程（軸・塗・鉄）', () => {
  it.each([['sansui', 'fire', 'glue', ['toku'], 'keep'], ['natsume', 'time', 'glue', ['katame'], 'keep'], ['tetsubin', 'fire', 'glue', ['toku', 'katame'], 'keep']] as [FormId, Cause, Past, StepId[], 'keep' | 'redo'][])('%s %s %s：%s を飛ばすと低い', (f, cause, past, skip, old) => {
    const truth = { origin: 'true', cause, past } as const, all = workTrue(f, 42, truth, 'careful', [], old).result, cut = workTrue(f, 42, truth, 'careful', skip, old).result;
    expect(all.total, JSON.stringify(all)).toBeGreaterThanOrEqual(88); expect(all.flaws).toEqual([]); expect(cut.flaws.length).toBe(skip.length); expect(cut.total).toBeLessThanOrEqual(all.total - 5);
  }, 60000);
});
