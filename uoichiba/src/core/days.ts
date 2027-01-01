/** 七月十日から三十日までの二十一日間。初めの七日で一つずつ覚え、次の七日でハモと店の暮らしが加わり、終わりの七日で腕を試す */
export interface Day { fish: number; /** 暑さ 0〜1 */ heat: number; /** 旋網の魚の割合 */ purse: number; /** 下見の刻 */ time: number; /** 開いている手 */ watch: boolean; orders: number; /** 魚が足りず、皆が欲しがる */ storm: boolean; /** 魚が余り、皆の手が鈍い */ lull: boolean; /** ハモの仕入れ値と売り値の、並の日との比。0 なら扱わない */ hamo: readonly [buy: number, sell: number]; /** 夕方に払う額 */ due: number }
const d = (o: Partial<Day>): Day => ({ fish: 3, heat: 0.5, purse: 0.25, time: 4, watch: true, orders: 2, storm: false, lull: false, hamo: [0, 0], due: 0, ...o });
export const DAYS: readonly Day[] = [
  d({ fish: 2, heat: 0.2, purse: 0, time: 2, watch: false, orders: 0 }),
  d({ heat: 0.3, purse: 0.15, time: 3, orders: 0 }),
  d({ heat: 0.4 }),
  d({ heat: 1, purse: 0.7 }),
  d({ heat: 0.5, purse: 0.3 }),
  d({ fish: 2, heat: 0.5, storm: true }),
  d({ fish: 4, heat: 0.7, purse: 0.35, time: 5, orders: 3, due: 300000 }),
  d({ hamo: [1.2, 1.35] }),
  d({ heat: 0.6, hamo: [0.9, 0.95] }),
  d({ heat: 0.9, purse: 0.6, hamo: [0.85, 0.9] }),
  d({ fish: 4, heat: 0.4, lull: true, hamo: [0.9, 0.95] }),
  d({ heat: 0.3, purse: 0.1, hamo: [0.95, 1] }),
  d({ heat: 0.6, hamo: [1.15, 1.2] }),
  d({ fish: 4, heat: 0.7, time: 5, orders: 3, hamo: [1.45, 1.9], due: 600000 }),
  d({ heat: 0.7, purse: 0.35, hamo: [1.3, 1.75] }),
  d({ heat: 0.6, lull: true, orders: 1, hamo: [0.7, 0.7] }),
  d({ heat: 1, purse: 0.75, hamo: [0.8, 0.9] }),
  d({ fish: 2, storm: true, hamo: [1, 1.1] }),
  d({ heat: 0.6, orders: 3, hamo: [0.9, 1] }),
  d({ heat: 0.85, purse: 0.5, hamo: [0.9, 1] }),
  d({ fish: 4, heat: 0.7, purse: 0.4, time: 5, orders: 3, hamo: [1, 1.15], due: 900000 }),
];
export const LAST = DAYS.length, WEEK = 7;
export const dayOf = (day: number): Day => DAYS[Math.min(DAYS.length, Math.max(1, day)) - 1]!;
/** 次の払いの日と額 */
export const dueAfter = (day: number) => { for (let d2 = day; d2 <= LAST; d2++) if (dayOf(d2).due) return { day: d2, yen: dayOf(d2).due }; return null; };
/** 相手が恨みを覚え、夕方に店を開ける日 */
export const GRUDGE_FROM = 9, EVENING_FROM = 7;
