/** 一年の暦。scripts/koyomi.ts が機械に選ばせた結果を、そのまま書き込んである。遊ぶたびに変わることはない */
import type { Book, Day } from '../toshi';
import haru from './haru.json';
import natsu from './natsu.json';
import aki from './aki.json';
import fuyu from './fuyu.json';
import { RULES } from './hito';
import { LANDS } from './tochi';
export const LEN = 18;
/** 一つの季節は十八日 */
export const SEASONS: readonly (readonly Day[])[] = [haru, natsu, aki, fuyu] as unknown as Day[][];
export const BOOK: Book = { ...RULES, lands: LANDS, days: SEASONS.flat() };
export const seasonOf = (day: number) => Math.min(3, Math.floor(Math.min(day, BOOK.days.length - 1) / LEN)) as 0 | 1 | 2 | 3;
