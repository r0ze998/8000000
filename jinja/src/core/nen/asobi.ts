/** 一つの遊びの形。一年、課題、箱庭が、同じ規則と同じ場面を使う */
import { begin, type Book, type Toshi } from '../toshi';
import { BOOK, LEN, seasonOf } from './koyomi';
import { KAN, SEASON, UI } from './kotoba';
import { LETTERS, type Letter } from './tegami';
export type Season = 0 | 1 | 2 | 3;
export interface Game { id: 'nen' | 'kadai' | 'hako'; book: Book; /** 保存の鍵 */ store: string; season(day: number): Season; label(day: number): string; /** 規則の区画を、どの景色で見せるか。0 社の前、1 川べり、2 森の奥 */ look(area: number): number; letters: readonly Letter[]; begin(): Toshi; /** 課題の名 */ name?: string }
export const YEAR: Game = { id: 'nen', book: BOOK, store: 'jinja.toshi', season: seasonOf, label: (d) => UI.day(SEASON[seasonOf(d)], (d % LEN) + 1), look: (a) => a, letters: LETTERS, begin: () => begin(BOOK) };
export const nights = (n: number) => `${KAN(n)}晩め`;
