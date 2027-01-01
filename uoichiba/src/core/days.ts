/** 七月の七日間。日ごとに、新しく分かることが一つずつ増える */
export interface Day { fish: number; /** 暑さ 0〜1 */ heat: number; /** 旋網の魚の割合 */ purse: number; /** 下見の刻 */ time: number; /** 開いている手 */ watch: boolean; talk: boolean; orders: number; /** 魚が足りず、皆が欲しがる */ storm: boolean }
const d = (o: Partial<Day>): Day => ({ fish: 3, heat: 0.5, purse: 0.25, time: 4, watch: true, talk: true, orders: 2, storm: false, ...o });
export const DAYS: readonly Day[] = [
  d({ fish: 2, heat: 0.2, purse: 0, time: 2, watch: false, talk: false, orders: 0 }),
  d({ heat: 0.3, purse: 0.15, time: 3, orders: 0 }),
  d({ heat: 0.4 }),
  d({ heat: 1, purse: 0.7 }),
  d({ heat: 0.5, purse: 0.3 }),
  d({ fish: 2, heat: 0.5, storm: true }),
  d({ fish: 4, heat: 0.7, purse: 0.35, time: 5, orders: 3 }),
];
export const LAST = DAYS.length;
export const dayOf = (day: number): Day => DAYS[Math.min(DAYS.length, Math.max(1, day)) - 1]!;
