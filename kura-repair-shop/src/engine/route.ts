/**
 * 手順。本来の工程（STEPS）に、見立てが差し込む工程を足す。
 * 差し込むのは「帳面に書いた読み」で、品の本当の来歴ではない。読み違えれば、要らない手を加え、要る手を抜く。
 */
import { STEPS, bareLine, kindOf } from './data';
import type { Cause, Craft, FinishId, Flaw, FormId, Item, Kind, L, Past, StepId, Truth } from './types';

const l = (ja: string, en: string): L => ({ ja, en });
/** 差し込む工程と、その前に置く本来の工程 */
const BEFORE: Record<Kind, Partial<Record<StepId, StepId>>> = {
  ceramic: { toku: 'fit', hagi: 'fit', katame: 'fit', tome: 'fit', koku: 'togi' }, scroll: { toku: 'lining', katame: 'lining' }, lacquer: { toku: 'coat', katame: 'coat' }, metal: { toku: 'tea', katame: 'tea' }, screen: {},
};
/** 来歴ごとに要る手。ここにないものは、本来の工程だけで足りる */
const NEEDS: Record<Kind, Partial<Record<Cause | Past, StepId>>> = {
  ceramic: { blow: 'koku', fire: 'katame', time: 'tome', glue: 'toku', urushi: 'hagi' }, scroll: { fire: 'katame', glue: 'toku' }, lacquer: { time: 'katame', glue: 'toku' }, metal: { fire: 'katame', glue: 'toku' }, screen: {},
};
export const EXTRAS: ReadonlySet<StepId> = new Set(['toku', 'hagi', 'katame', 'tome', 'koku', 'care']);
/** 種類で呼び名の変わる工程 */
const CALL: Partial<Record<StepId, Partial<Record<Kind, L>>>> = {
  toku: { ceramic: l('古い接着を解く', 'Loosen the Old Glue'), scroll: l('テープを剥がす', 'Lift the Tape'), lacquer: l('ニスを拭い取る', 'Take Off the Varnish'), metal: l('ペンキを剥がす', 'Strip the Paint') },
  katame: { ceramic: l('割れ口を固める', 'Firm the Broken Edge'), scroll: l('脆い紙を固める', 'Strengthen the Paper'), lacquer: l('痩せた塗りを固める', 'Bind the Dry Lacquer'), metal: l('底に漆を焼き付ける', 'Seal the Base with Urushi') },
};
export const callOf = (s: StepId, k: Kind): L | undefined => CALL[s]?.[k];
export const needOf = (k: Kind, v: Cause | Past): StepId | undefined => NEEDS[k][v];

export type Path = Pick<Item, 'form' | 'step' | 'did' | 'read' | 'old'> & { home?: boolean; finish?: FinishId | null };
/** 帳面の読みから決まる、差し込みの工程。前の漆を残すと決めたら、外す工程は要らない */
export function planned(i: Path): StepId[] {
  if (i.home) return ['care'];
  const n = NEEDS[kindOf(i.form)], order: StepId[] = ['toku', 'hagi', 'katame', 'tome', 'koku'], want = new Set<StepId>();
  if (i.read.cause && n[i.read.cause]) want.add(n[i.read.cause]!);
  if (i.read.past && n[i.read.past] && !(i.read.past === 'urushi' && i.old !== 'redo')) want.add(n[i.read.past]!);
  return order.filter((s) => want.has(s));
}
/** いま取りかかる工程。すべて済めば null */
export function nowOf(i: Path): StepId | null {
  const k = kindOf(i.form), at = STEPS[k][i.step] ?? null;
  if (i.home) return i.did.includes('care') ? null : 'care';
  return planned(i).find((s) => BEFORE[k][s] === at && !i.did.includes(s)) ?? at;
}
/** 札に並べる手順。済んだ手と、これから差し込む手を、本来の工程の間に置く */
export function stepsOf(i: Path): { step: StepId; done: boolean }[] {
  const k = kindOf(i.form), plan = planned(i), out: { step: StepId; done: boolean }[] = []; if (i.home) return [{ step: 'care', done: i.did.includes('care') }];
  STEPS[k].forEach((s, n) => {
    if (s === 'maki' && bareLine(i.finish)) return;
    for (const e of ['toku', 'hagi', 'katame', 'tome', 'koku'] as const) if (BEFORE[k][e] === s && (i.did.includes(e) || (plan.includes(e) && n >= i.step))) out.push({ step: e, done: i.did.includes(e) });
    out.push({ step: s, done: n < i.step });
  });
  return out;
}
/** その読みを、まだ手順に入れられるか */
export const inTime = (i: Path, s: StepId) => { const k = kindOf(i.form), at = STEPS[k].indexOf(BEFORE[k][s]!); return at >= i.step; };

/** 見落とした所に残る傷 */
const LACK: Partial<Record<StepId, Flaw>> = { toku: 'film', hagi: 'over', katame: 'crumb', tome: 'run', koku: 'dent' };
export const FLAW_NAME: Record<Flaw, L> = {
  film: l('前の人の膠や塗りが、残ったまま', 'Earlier glue or paint remains'), over: l('古い漆の上から継いでいる', 'Joined over old urushi'), crumb: l('脆くなった所を固めていない', 'The weakened part was never firmed'),
  run: l('入を止めずに組み、割れが伸びた', 'The crack was not stopped, and it ran on'), dent: l('欠けを埋めずに進んでいる', 'A chip was left unfilled'), soft: l('漆が乾く前に手を付けている', 'Worked before the lacquer had set'), extra: l('要らない手を加えている', 'Treated for something that was not there'),
};
/** 来歴と、施した手を突き合わせる */
export function flawsOf(i: Pick<Item, 'form' | 'did' | 'old' | 'soft'> & { truth: Truth; vain?: boolean }): Flaw[] {
  const n = NEEDS[kindOf(i.form)], out: Flaw[] = [], due = [n[i.truth.cause], n[i.truth.past]].filter((s): s is StepId => !!s);
  for (const s of due) if (!i.did.includes(s) && !(s === 'hagi' && i.old === 'keep')) out.push(LACK[s]!);
  if (i.vain || i.did.some((s) => s !== 'care' && !due.includes(s))) out.push('extra');
  if (i.soft) out.push('soft');
  return out;
}
/** 傷が、三つの軸から引く分 */
export const FLAW_COST: Record<Flaw, Craft> = {
  film: { clean: 14, precise: 24, patina: 0 }, over: { clean: 0, precise: 22, patina: 8 }, crumb: { clean: 0, precise: 12, patina: 26 }, run: { clean: 0, precise: 26, patina: 12 }, dent: { clean: 12, precise: 24, patina: 0 }, soft: { clean: 14, precise: 32, patina: 12 }, extra: { clean: 0, precise: 0, patina: 12 },
};
/** 後日、口を開ける傷 */
export const LIFTS: ReadonlySet<Flaw> = new Set(['film', 'over', 'crumb', 'run', 'soft', 'dent']);

/* ---- 乾き ---- */
/** この工程を終えると、次へ進む前に乾きを待つ。漆の線は、乾く前に粉を蒔く。粉を蒔かない仕上げだけが、線のまま乾きを待つ */
const REST: Partial<Record<StepId, 'urushi' | 'paper'>> = { fit: 'urushi', maki: 'urushi', coat: 'urushi', lining: 'paper' };
export const restAfter = (s: StepId, f?: FinishId | null) => (s === 'urushi' && bareLine(f) ? 'urushi' : REST[s]);
/** 漆は湿り気で固まり、紙は晴れて乾く。一日で進む分と、要る分 */
export const DRY_GAIN = { urushi: { rain: 2, cloud: 2, clear: 1 }, paper: { rain: 1, cloud: 2, clear: 2 } } as const;
export const DRY_NEED = 2;
/** 乾き始めの進み。割れ口に挟まった麦漆は遅く、薄く引いた線は一晩で足りる */
export const dryFrom = (s: StepId) => (s === 'maki' || s === 'urushi' ? 1 : 0);
export const restKind = (f: FormId): 'urushi' | 'paper' => (['scroll', 'screen'].includes(kindOf(f)) ? 'paper' : 'urushi');

/** 描く側に渡す来歴。文字列にしておくと、同じ品かどうかを比べやすい */
export const traceOf = (i: Pick<Item, 'form' | 'did' | 'read' | 'old' | 'step'> & { truth: Truth; home?: boolean; worn?: 'open' | 'tarnish' | 'use' | null }): string => [i.truth.cause, i.truth.past, i.did.join('+'), i.old ?? '', planned(i).join('+'), i.worn ?? ''].join('/');
export interface Trace { cause: Cause; past: Past; did: StepId[]; old: 'keep' | 'redo' | null; plan: StepId[]; worn: 'open' | 'tarnish' | 'use' | null }
export function readTrace(t: string): Trace { const [cause, past, did, old, plan, worn] = t.split('/'), list = (s?: string) => (s ? (s.split('+') as StepId[]) : []); return { cause: cause as Cause, past: past as Past, did: list(did), old: (old || null) as Trace['old'], plan: list(plan), worn: (worn || null) as Trace['worn'] }; }
/** 来歴の札だけから、いまの工程を決める */
export const nowIn = (form: FormId, step: number, t: Trace | null): StepId | null => {
  const k = kindOf(form), at = STEPS[k][step] ?? null; if (!t) return at; if (t.plan.includes('care')) return t.did.includes('care') ? null : 'care';
  return t.plan.find((s) => BEFORE[k][s] === at && !t.did.includes(s)) ?? at;
};
export const lacks = (form: FormId, t: Pick<Trace, 'cause' | 'past' | 'did' | 'old'>, s: StepId) => { const n = NEEDS[kindOf(form)]; return (n[t.cause] === s || n[t.past] === s) && !t.did.includes(s) && !(s === 'hagi' && t.old === 'keep'); };
/** 施しても、応える所のない工程か */
export const vain = (form: FormId, t: Pick<Trace, 'cause' | 'past'>, s: StepId) => { const n = NEEDS[kindOf(form)]; return s !== 'care' && n[t.cause] !== s && n[t.past] !== s; };
