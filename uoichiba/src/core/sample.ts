/** 外れた朝の見本。言い方が腑に落ちるかを、十四日を遊ばずに確かめるためのもの */
import { PLANS, playDay, type Plan } from './bot';
import { from, type Week } from './week';
import type { Verdict } from './why';

const BOLD: Plan = { ...PLANS.odds, dare: 0.72 }, EVEN: Plan = { ...PLANS.sense, dare: 0.38 };
export interface Sample { seed: number; day: number; bold: boolean; verdict: Verdict }
export const SAMPLES: readonly Sample[] = [{ seed: 195, day: 4, bold: false, verdict: 'tricked' }, { seed: 170, day: 4, bold: false, verdict: 'bet' }, { seed: 6, day: 5, bold: true, verdict: 'chase' }];
/** その朝を、競りから売り切るまで進めた所。手元の金は、見本のために多めに置く */
export const play = (s: Omit<Sample, 'verdict'>): Week => playDay(from(s.seed, s.day, { cash: 1500000 }), s.bold ? BOLD : EVEN, 0.1);
