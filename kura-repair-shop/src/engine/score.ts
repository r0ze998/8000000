/** 出来ばえの採点。工程ごとの数字と見立てを、鑑定書の五つの軸にまとめる */
import { FINE, FORMS, FRAIL, RICH, GRADE_AT, GRADE_VALUE, MARK_BONUS, STEPS, finishValue, kindOf } from './data';
import { ORIGIN_RATE, insightOf } from './clues';
import { EXTRAS, FLAW_COST, flawsOf } from './route';
import type { Craft, FinishId, FormId, Frail, Grade, Item, Level, Result, StepId } from './types';

/** 名のある品の値 */
export const RARE_RATE = 2.8;
/** 乾く前に継いだ品は、いずれ浮く。見る人が見れば、値を引かれる */
export const SOFT_VALUE = 0.7;
/** よその欠片を迎えた器は、もう何かのふりをしない。写しや偽物でも、直しの値が付く */
const YOBI_RATE = { true: 1, copy: 0.75, fake: 0.4 } as const;
export const originRate = (o: keyof typeof ORIGIN_RATE, f: FinishId) => (f === 'yobi' ? YOBI_RATE[o] : ORIGIN_RATE[o]);
/** 工程が、どの軸にどれだけ効くか */
const WEIGHT: Record<StepId, Craft> = {
  dust: { clean: 1, precise: 0, patina: 0.4 }, fit: { clean: 0, precise: 0.8, patina: 0 }, sabi: { clean: 0.1, precise: 0.2, patina: 0 }, togi: { clean: 0.1, precise: 0.2, patina: 0.6 }, urushi: { clean: 0.2, precise: 1.6, patina: 0 }, maki: { clean: 0.1, precise: 0.4, patina: 0 }, migaki: { clean: 0.2, precise: 0.2, patina: 0.2 },
  stain: { clean: 1, precise: 0, patina: 1 }, lining: { clean: 0, precise: 1.2, patina: 0.2 }, press: { clean: 0.4, precise: 0.4, patina: 0.2 }, jiku: { clean: 0, precise: 0.5, patina: 0 },
  polish: { clean: 1, precise: 0.2, patina: 1 }, coat: { clean: 0.7, precise: 0.5, patina: 0 }, makie: { clean: 0, precise: 1.2, patina: 0.2 },
  rust: { clean: 1, precise: 0.5, patina: 1.6 }, tea: { clean: 0.4, precise: 0.6, patina: 0.4 },
  haku: { clean: 0.4, precise: 1.4, patina: 0.6 },
  toku: { clean: 0.4, precise: 0.3, patina: 0.3 }, hagi: { clean: 0.2, precise: 0.4, patina: 0.6 }, katame: { clean: 0, precise: 0.3, patina: 0.5 }, tome: { clean: 0, precise: 0.5, patina: 0.2 }, koku: { clean: 0.2, precise: 0.5, patina: 0.2 }, care: { clean: 0.3, precise: 0.3, patina: 0.3 },
};
/** 名工の目は、S を94点から、A を82点からしか認めない */
export const STRICT: Record<Grade, number> = { S: 4, A: 5, B: 0, C: 0 };
export const gradeOf = (total: number, hand: Level = 'usual'): Grade => GRADE_AT.find(([g, at]) => total >= at + (hand === 'hard' ? STRICT[g] : 0))![0];
/** 出来の値打ち。S の中でも差が付く */
export const worthOf = (g: Grade, total: number) => GRADE_VALUE[g] + (g === 'S' ? Math.max(0, total - 90) * FINE : 0);
/** 手の許しと、品の丈夫さ。穏やかなら、しくじりの三割を見逃す。脆い品では、同じしくじりが大きく響く */
export const pardon = (c: Craft, hand: Level, frail: Frail = 'plain'): Craft => { const k = (hand === 'easy' ? 0.7 : 1) * FRAIL[frail].bite; if (k === 1) return c; const f = (v: number) => Math.max(0, 100 - (100 - v) * k); return { clean: f(c.clean), precise: f(c.precise), patina: f(c.patina) }; };

export function gather(form: FormId, marks: Item['marks']): Craft {
  const sum = { clean: 0, precise: 0, patina: 0 }, w = { clean: 0, precise: 0, patina: 0 };
  for (const st of [...STEPS[kindOf(form)], ...EXTRAS]) {
    const m = marks[st];
    if (!m) continue;
    for (const k of ['clean', 'precise', 'patina'] as const) { sum[k] += m[k] * WEIGHT[st][k]; w[k] += WEIGHT[st][k]; }
  }
  const of = (k: keyof Craft) => (w[k] ? Math.round(sum[k] / w[k]) : 100);
  return { clean: of('clean'), precise: of('precise'), patina: of('patina') };
}

export interface Judge { /** 物語の依頼では、直し方ごとの近さを直に渡す */ taste?: number; /** 見立てを点に入れるか。稽古では入れない */ read?: boolean; want: FinishId | null; weigh: keyof Craft | null; richGold: boolean; hand?: Level }
/** 客の好みとの一致。依頼品は望みの仕上げ、店の品は器に合う仕上げで見る */
export function tasteOf(form: FormId, finish: FinishId, c: Craft, j: Judge): number {
  const fit = j.taste !== undefined ? j.taste : j.want ? (finish === j.want ? 100 : finish === FORMS[form].suits ? 62 : 38) : finish === FORMS[form].suits ? 100 : 80;
  return Math.round(j.weigh ? fit * 0.6 + c[j.weigh] * 0.4 : fit);
}
/** 稽古のように来歴の要らない所では、truth から先を渡さない */
export function appraise(it: Pick<Item, 'form' | 'marks' | 'found'> & Partial<Pick<Item, 'truth' | 'read' | 'did' | 'old' | 'soft' | 'vain' | 'rare'>>, finish: FinishId, j: Judge): Result {
  const c = gather(it.form, it.marks), flaws = it.truth && it.did ? flawsOf({ form: it.form, truth: it.truth, did: it.did, old: it.old ?? null, soft: !!it.soft, vain: !!it.vain }) : [];
  for (const f of flaws) for (const k of ['clean', 'precise', 'patina'] as const) c[k] = Math.max(0, c[k] - FLAW_COST[f][k]);
  // 古い継ぎを残せば、前の手も風合いになる。そのぶん、少し煤けて見える
  if (it.old === 'keep' && it.truth?.past === 'urushi') { c.patina = Math.min(100, c.patina + 5); c.clean = Math.max(0, c.clean - 4); }
  const taste = tasteOf(it.form, finish, c, j);
  const insight = j.read && it.truth && it.read ? insightOf({ truth: it.truth, read: it.read }) : null, hand = c.clean * 0.27 + c.precise * 0.28 + c.patina * 0.25 + taste * 0.2;
  const total = Math.round(insight === null ? hand : hand * 0.88 + insight * 0.12);
  const grade = gradeOf(total, j.hand);
  const value = FORMS[it.form].value * (it.rare ? RARE_RATE : 1) * worthOf(grade, total) * (it.truth ? originRate(it.truth.origin, finish) : 1) * finishValue(finish, grade) * (flaws.includes('soft') ? SOFT_VALUE : 1) * (it.found && (it.truth?.origin ?? 'true') === 'true' ? MARK_BONUS : 1) * (j.richGold && finish === 'gold' ? RICH : 1);
  return { ...c, insight, taste, total, grade, finish, value: Math.round(value / 50) * 50, flaws };
}
