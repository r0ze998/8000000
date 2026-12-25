/** 出来ばえの採点。工程ごとの数字と見立てを、鑑定書の五つの軸にまとめる */
import { FORMS, GRADE_AT, GRADE_VALUE, MARK_BONUS, STEPS, kindOf } from './data';
import { ORIGIN_RATE, insightOf } from './clues';
import type { Craft, FinishId, FormId, Grade, Item, Result, StepId } from './types';

/** 工程が、どの軸にどれだけ効くか */
const WEIGHT: Record<StepId, Craft> = {
  dust: { clean: 1, precise: 0, patina: 0.4 }, fit: { clean: 0, precise: 0.8, patina: 0 }, urushi: { clean: 0, precise: 1.2, patina: 0 }, togi: { clean: 0.2, precise: 0.6, patina: 0.6 }, maki: { clean: 0.2, precise: 0.6, patina: 0 },
  stain: { clean: 1, precise: 0, patina: 1 }, lining: { clean: 0, precise: 1.2, patina: 0.2 }, press: { clean: 0.4, precise: 0.4, patina: 0.2 }, jiku: { clean: 0, precise: 0.5, patina: 0 },
  polish: { clean: 1, precise: 0.2, patina: 1 }, coat: { clean: 0.7, precise: 0.5, patina: 0 }, makie: { clean: 0, precise: 1.2, patina: 0.2 },
  rust: { clean: 1, precise: 0.5, patina: 1.6 }, tea: { clean: 0.4, precise: 0.6, patina: 0.4 },
  haku: { clean: 0.4, precise: 1.4, patina: 0.6 },
};
export const gradeOf = (total: number): Grade => GRADE_AT.find(([, at]) => total >= at)![0];

export function gather(form: FormId, marks: Item['marks']): Craft {
  const sum = { clean: 0, precise: 0, patina: 0 }, w = { clean: 0, precise: 0, patina: 0 };
  for (const st of STEPS[kindOf(form)]) {
    const m = marks[st];
    if (!m) continue;
    for (const k of ['clean', 'precise', 'patina'] as const) { sum[k] += m[k] * WEIGHT[st][k]; w[k] += WEIGHT[st][k]; }
  }
  const of = (k: keyof Craft) => (w[k] ? Math.round(sum[k] / w[k]) : 100);
  return { clean: of('clean'), precise: of('precise'), patina: of('patina') };
}

export interface Judge { /** 物語の依頼では、直し方ごとの近さを直に渡す */ taste?: number; /** 見立てを点に入れるか。稽古では入れない */ read?: boolean; want: FinishId | null; weigh: keyof Craft | null; richGold: boolean }
/** 客の好みとの一致。依頼品は望みの仕上げ、店の品は器に合う仕上げで見る */
export function tasteOf(form: FormId, finish: FinishId, c: Craft, j: Judge): number {
  const fit = j.taste !== undefined ? j.taste : j.want ? (finish === j.want ? 100 : finish === FORMS[form].suits ? 62 : 38) : finish === FORMS[form].suits ? 100 : 80;
  return Math.round(j.weigh ? fit * 0.6 + c[j.weigh] * 0.4 : fit);
}
export function appraise(it: Pick<Item, 'form' | 'marks' | 'found'> & Partial<Pick<Item, 'truth' | 'read' | 'seen'>>, finish: FinishId, j: Judge): Result {
  const c = gather(it.form, it.marks);
  const taste = tasteOf(it.form, finish, c, j);
  const insight = j.read && it.truth && it.read && it.seen ? insightOf({ truth: it.truth, read: it.read, seen: it.seen }) : null, hand = c.clean * 0.27 + c.precise * 0.28 + c.patina * 0.25 + taste * 0.2;
  const total = Math.round(insight === null ? hand : hand * 0.88 + insight * 0.12);
  const grade = gradeOf(total);
  const value = FORMS[it.form].value * GRADE_VALUE[grade] * (it.truth ? ORIGIN_RATE[it.truth.origin] : 1) * (it.found && (it.truth?.origin ?? 'true') === 'true' ? MARK_BONUS : 1) * (j.richGold && finish === 'gold' ? 1.15 : 1);
  return { ...c, insight, taste, total, grade, finish, value: Math.round(value / 50) * 50 };
}
