/** 先代の掛け。材料屋への払いを三度に分けて済ませる。足りなければ、質に入れるか、待ってもらう。店がつぶれることはない */
import { UPGRADES } from './data';
import type { Debt, GameState, L, Level, Stored, UpgradeId } from './types';

const l = (ja: string, en: string): L => ({ ja, en });
/** 夏越の祓・鉾建て・宵々山の夜 */
export const DEBTS: readonly Debt[] = [{ day: 3, yen: 3500 }, { day: 7, yen: 12000 }, { day: 10, yen: 18000 }];
export const LENDER = l('材料屋の伊勢仙', 'Isesen, the materials merchant');
/** 帳場の厳しさ。払いの率・待ってもらうときの上乗せ・請け出しの率 */
export const TILL: Record<Level, { rate: number; late: number; redeem: number }> = { easy: { rate: 0.6, late: 1, redeem: 1.1 }, usual: { rate: 1, late: 1.15, redeem: 1.1 }, hard: { rate: 1.25, late: 1.15, redeem: 1.2 } };
export const LATE_REP = 6;
/** 期日より早く払えば、少し引いてくれる */
export const EARLY = 0.94;
export const PAWN_RATE = 0.6;
/** 払い終えた店には、粉を安く回してくれる */
export const CLEARED = 0.8;
const to50 = (n: number) => Math.round(n / 50) * 50;
export const nextDebt = (s: Pick<GameState, 'debt'>): Debt | undefined => s.debt[0];
/** いま払うなら、いくらか */
export const owedOf = (s: Pick<GameState, 'temper' | 'day'>, d: Debt) => to50(d.yen * TILL[s.temper.till].rate * (s.day < d.day ? EARLY : 1));
/** 今夜が期日か */
export const dueTonight = (s: Pick<GameState, 'debt' | 'day' | 'phase'>) => s.phase === 'night' && !!s.debt[0] && s.debt[0].day <= s.day;
export const loanOn = (x: UpgradeId | Stored) => to50((typeof x === 'string' ? UPGRADES[x].price : x.value) * PAWN_RATE);
export const redeemOf = (s: Pick<GameState, 'temper'>, loan: number) => to50(loan * TILL[s.temper.till].redeem);
