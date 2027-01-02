/** 夏。七月十日から二十三日までの十四日間。初めの七日で一つずつ覚え、あとの七日は、同じ形の朝が続かないようにする */
export interface Day { fish: number; /** 暑さ 0〜1 */ heat: number; /** 旋網の魚の割合 */ purse: number; /** 下見の刻 */ time: number; /** 開いている手 */ watch: boolean; orders: number; /** 魚が足りず、皆が欲しがる */ storm: boolean; /** 魚が余り、皆の手が鈍い */ lull: boolean; /** 一本だけの大物 */ giant: boolean; /** 市場が休み。競りも売りもなく、店を回る */ shut: boolean; /** ハモの仕入れ値と売り値の、並の日との比。0 なら扱わない */ hamo: readonly [buy: number, sell: number]; /** 夕方に払う額 */ due: number }
const d = (o: Partial<Day>): Day => ({ fish: 3, heat: 0.5, purse: 0.25, time: 4, watch: true, orders: 2, storm: false, lull: false, giant: false, shut: false, hamo: [0, 0], due: 0, ...o });
export const DAYS: readonly Day[] = [
  d({ fish: 2, heat: 0.2, purse: 0, time: 2, watch: false, orders: 0 }),
  d({ heat: 0.3, purse: 0.15, time: 3, orders: 0 }),
  d({ heat: 0.4 }),
  d({ heat: 1, purse: 0.7 }),
  d({ heat: 0.5, purse: 0.3 }),
  d({ fish: 2, heat: 0.5, storm: true }),
  d({ fish: 4, heat: 0.7, purse: 0.35, time: 5, orders: 3, due: 250000 }),
  d({ hamo: [1, 1.15] }),
  d({ fish: 0, time: 0, orders: 0, watch: false, shut: true }),
  d({ heat: 1, purse: 0.7, hamo: [0.85, 0.9] }),
  d({ fish: 4, heat: 0.4, lull: true, hamo: [0.9, 0.95] }),
  d({ fish: 1, heat: 0.4, purse: 0, time: 4, orders: 2, giant: true, hamo: [1, 1] }),
  d({ heat: 0.6, hamo: [1.15, 1.2] }),
  d({ fish: 4, heat: 0.7, purse: 0.4, time: 5, orders: 3, hamo: [1.45, 1.9], due: 500000 }),
];
export const LAST = DAYS.length, WEEK = 7;
export const dayOf = (day: number): Day => DAYS[Math.min(DAYS.length, Math.max(1, day)) - 1]!;
/** 次の払いの日と額 */
export const dueAfter = (day: number) => { for (let d2 = day; d2 <= LAST; d2++) if (dayOf(d2).due) return { day: d2, yen: dayOf(d2).due }; return null; };
/** 相手が恨みを覚え、夕方に店を開ける日 */
export const GRUDGE_FROM = 10, EVENING_FROM = 7;
