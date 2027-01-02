/** 夏は七月十日から二十三日、秋は十月十二日から二十五日、冬は十二月十八日から三十日と、一月五日の初競り。それぞれ十四日間。初めに一つずつ覚え、あとは同じ形の朝が続かないようにする */
export interface Day { fish: number; /** 暑さ 0〜1 */ heat: number; /** 旋網の魚の割合 */ purse: number; /** 下見の刻 */ time: number; /** 開いている手 */ watch: boolean; orders: number; /** 魚が足りず、皆が欲しがる */ storm: boolean; /** 魚が余り、皆の手が鈍い */ lull: boolean; /** 一本だけの大物 */ giant: boolean; /** 市場が休み。競りも売りもなく、店を回る */ shut: boolean; /** ハモの仕入れ値と売り値の、並の日との比。0 なら扱わない */ hamo: readonly [buy: number, sell: number]; /** 夕方に払う額 */ due: number; /** 新米が独り立ちして、老舗のあとを追わない */ solo: boolean; /** 大店の買い付け係が、今朝使える金のめやす。0 なら来ない */ big: number; /** 人と、譲る・組む・貸しを使う取り決めができる */ deals: boolean; /** グジの入札と、売り値の、並の日との比。0 なら無い */ guji: number; /** 冬の海。揚がる数は減り、脂がのる */ rich: number; /** 歳末で気が緩み、皆が少し顔に出す */ soft: boolean; /** 初競り */ hatsu: boolean }
const d = (o: Partial<Day>): Day => ({ fish: 3, heat: 0.5, purse: 0.25, time: 4, watch: true, orders: 2, storm: false, lull: false, giant: false, shut: false, hamo: [0, 0], due: 0, solo: false, big: 0, deals: false, guji: 0, rich: 0, soft: false, hatsu: false, ...o }), a = (o: Partial<Day>): Day => d({ heat: 0.15, time: 5, solo: true, big: 1100000, deals: true, guji: 1, ...o }), /* 冬は夜明けが遅く、手元が暗い。下見の刻が減る */ c = (o: Partial<Day>): Day => a({ time: 3, heat: 0, rich: 0.1, soft: true, big: 1300000, ...o });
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
  a({ solo: false, deals: false, guji: 0 }),
  a({ deals: false, guji: 0 }),
  a({ deals: false }),
  a({ orders: 1 }),
  a({ purse: 0.5 }),
  a({ fish: 2, storm: true, big: 700000, guji: 1.15 }),
  a({ fish: 4, time: 6, orders: 3, due: 400000 }),
  a({ fish: 0, time: 0, orders: 0, watch: false, shut: true, big: 0, deals: false, guji: 0 }),
  a({ fish: 4, time: 6, orders: 3, big: 1900000, guji: 1.3 }),
  a({ fish: 4, lull: true, big: 800000, guji: 0.9 }),
  a({ orders: 3, big: 1300000, guji: 1.35 }),
  a({ heat: 0.5, purse: 0.6 }),
  a({ orders: 2, guji: 1.1 }),
  a({ fish: 1, orders: 3, giant: true, purse: 0, big: 2600000, guji: 1.2, due: 600000 }),
  c({}),
  c({ orders: 1 }),
  c({ orders: 3, guji: 0.9 }),
  c({ fish: 4, time: 4, orders: 3, guji: 1.2 }),
  c({ fish: 0, time: 0, orders: 0, watch: false, shut: true, big: 0, deals: false, guji: 0 }),
  c({ purse: 0.55, heat: 0.2 }),
  c({ fish: 4, time: 4, orders: 3, guji: 1.3, due: 700000 }),
  c({ lull: true, big: 800000 }),
  c({ fish: 2, storm: true, guji: 1.2 }),
  c({ big: 1900000 }),
  c({ orders: 3, guji: 1.3, big: 1900000 }),
  c({ fish: 2, orders: 2, guji: 1.4 }),
  c({ fish: 4, time: 4, orders: 3, guji: 1.6, big: 2300000, due: 1200000 }),
  c({ fish: 1, time: 6, orders: 0, giant: true, purse: 0, big: 9000000, deals: false, guji: 0, hatsu: true }),
];
export const LAST = DAYS.length, WEEK = 7, /** 夏の終わりの日 */ SUMMER = 14, /** 秋の終わりの日 */ AUTUMN = 28;
export const autumn = (day: number) => day > SUMMER && day <= AUTUMN, winter = (day: number) => day > AUTUMN;
/** その季節の終わりの日 */
export const endOf = (day: number) => (day > AUTUMN ? LAST : day > SUMMER ? AUTUMN : SUMMER);
export const dayOf = (day: number): Day => DAYS[Math.min(DAYS.length, Math.max(1, day)) - 1]!;
/** 次の払いの日と額 */
export const dueAfter = (day: number) => { for (let d2 = day; d2 <= endOf(day); d2++) if (dayOf(d2).due) return { day: d2, yen: dayOf(d2).due }; return null; };
/** 相手が恨みを覚え、夕方に店を開ける日 */
export const GRUDGE_FROM = 10, EVENING_FROM = 7;
