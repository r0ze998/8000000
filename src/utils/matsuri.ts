// 祭り。実在の社の例祭、自分の神社の例祭、毎月一日のお供え、年の瀬の注連縄

import { findGreatShrine } from '../constants/greatShrines';
import { GameState, MonthDay, PrayerRecord } from '../types';
import { hash } from './hash';
import { getLunarDate } from './koyomi';
import { isMourning } from './mourning';
import { countDays, dayKey } from './shrineGame';

const WEEKDAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const WEEKDAY_NAMES = '日月火水木金土';

// =============================================================================
// 日の決まり
// =============================================================================
// 5/3 毎年その日、5/14-16 続く日、L6/17 旧暦、10/mon2 第2月曜。いくつもあれば , で区切る

interface Span {
  from: number;
  days: number;
  label: string;
}

const RULE = /^(?:(L?)(\d+)\/(\d+)(?:-(\d+))?|(\d+)\/([a-z]{3})([1-5]))$/;

export const isFestivalRule = (rule: string): boolean =>
  rule === '' || rule.split(',').every(part => {
    const [, lunar, month, date, end, nthMonth, weekday] = RULE.exec(part) ?? [];
    if (weekday) return WEEKDAYS.includes(weekday) && Number(nthMonth) >= 1 && Number(nthMonth) <= 12;
    return isMonthDay({ month: Number(month), date: Number(date) }) &&
      (!end || (Number(end) > Number(date) && isMonthDay({ month: Number(month), date: Number(end) }))) &&
      (!lunar || (Number(month) <= 10 && Number(date) <= 30));
  });

const toSpan = (part: string, year: number): Span | null => {
  const match = RULE.exec(part);
  if (!match) return null;
  const [, lunar, m, d, end, nthMonth, weekday, nth] = match;
  if (weekday) {
    const month = Number(nthMonth);
    const day = WEEKDAYS.indexOf(weekday);
    const first = new Date(year, month - 1, 1).getDay();
    const date = 1 + ((day - first + 7) % 7) + (Number(nth) - 1) * 7;
    return { from: new Date(year, month - 1, date).getTime(), days: 1, label: `${month}月第${nth}${WEEKDAY_NAMES[day]}曜` };
  }
  const [month, date] = [Number(m), Number(d)];
  const days = end ? Number(end) - date + 1 : 1;
  return {
    from: lunar ? getLunarDate(year, month, date) : toYearly({ month, date }, year),
    days,
    label: `${lunar ? '旧暦' : ''}${month}月${date}日${end ? `から${end}日` : ''}`
  };
};

export const describeRule = (rule: string): string =>
  rule.split(',').map(part => toSpan(part, 2027)?.label ?? '').filter(Boolean).join('、');

export const isRuleDay = (rule: string, now: number): boolean =>
  rule.split(',').some(part => {
    const span = toSpan(part, new Date(now).getFullYear());
    if (!span) return false;
    const passed = countDays(span.from, now);
    return passed >= 0 && passed < span.days;
  });

/** 今日を含めて、次に始まる日 */
export const getNextRuleDay = (rule: string, now: number): number | null => {
  const year = new Date(now).getFullYear();
  const days = [year, year + 1]
    .flatMap(y => rule.split(',').map(part => toSpan(part, y)?.from))
    .filter((from): from is number => from !== undefined && countDays(now, from) >= 0);
  return days.length ? Math.min(...days) : null;
};

export const isMonthDay = (value: unknown): value is MonthDay => {
  if (typeof value !== 'object' || value === null) return false;
  const { month, date } = value as MonthDay;
  return Number.isInteger(month) && Number.isInteger(date) && month >= 1 && month <= 12 && date >= 1 && date <= new Date(2028, month, 0).getDate();
};

/** その年の日付。2月29日は、うるう年でなければ28日 */
const toYearly = ({ month, date }: MonthDay, year: number): number =>
  new Date(year, month - 1, Math.min(date, new Date(year, month, 0).getDate())).getTime();

// =============================================================================
// 氏神さまの例祭
// =============================================================================

/** 本人が入れた日を先に使う。分からなければ空 */
export const getUjigamiRule = ({ ujigami }: Pick<GameState, 'ujigami'>): string => {
  if (!ujigami) return '';
  const { festival, shrineId } = ujigami;
  return festival ? `${festival.month}/${festival.date}` : findGreatShrine(shrineId)?.festival ?? '';
};

export const isUjigamiFestival = (state: Pick<GameState, 'ujigami' | 'mourning'>, now: number): boolean =>
  !isMourning(state, now) && isRuleDay(getUjigamiRule(state), now);

export const setUjigamiFestival = (state: GameState, day: MonthDay | null): GameState => {
  if (!state.ujigami) return state;
  const { festival: _, ...rest } = state.ujigami;
  return { ...state, ujigami: day ? { ...rest, festival: day } : rest };
};

// =============================================================================
// 自分の神社の例祭
// =============================================================================

type Own = Pick<GameState, 'prayers' | 'visits' | 'festivalDay' | 'mourning'>;

/** 神社をひらいた時刻。はじめて祈ったか、参拝した日 */
export const getOpenedAt = ({ prayers, visits }: Pick<GameState, 'prayers' | 'visits'>): number | null => {
  const times = [...prayers, ...visits].map(({ timestamp }) => timestamp);
  return times.length ? times.reduce((a, b) => Math.min(a, b)) : null;
};

export const getFestivalDay = (state: Pick<GameState, 'prayers' | 'visits' | 'festivalDay'>): MonthDay | null => {
  if (state.festivalDay) return state.festivalDay;
  const opened = getOpenedAt(state);
  if (opened === null) return null;
  const day = new Date(opened);
  return { month: day.getMonth() + 1, date: day.getDate() };
};

/** 今日が例祭なら、何度目か。ひらいた年は、まだ数えない */
export const getOwnMatsuri = (state: Own, now: number): { count: number } | null => {
  const day = getFestivalDay(state);
  const opened = getOpenedAt(state);
  if (!day || opened === null || isMourning(state, now)) return null;
  const year = new Date(now).getFullYear();
  const count = year - new Date(opened).getFullYear();
  return count > 0 && dayKey(toYearly(day, year)) === dayKey(now) ? { count } : null;
};

/** 期間のうちに残した言葉を1つ。同じ日に開き直しても変わらない */
const pickWord = (prayers: PrayerRecord[], from: number, until: number): PrayerRecord | null => {
  const written = prayers.filter(({ word, timestamp, prayerType }) => word && prayerType !== 'remembrance' && timestamp >= from && timestamp < until);
  return written[hash(dayKey(until)) % (written.length || 1)] ?? null;
};

/** この一年に残した言葉 */
export const findYearWord = ({ prayers }: Pick<GameState, 'prayers'>, now: number): PrayerRecord | null => {
  const day = new Date(now);
  return pickWord(prayers, new Date(day.getFullYear() - 1, day.getMonth(), day.getDate()).getTime(), day.setHours(0, 0, 0, 0));
};

// =============================================================================
// 毎月一日
// =============================================================================

export interface MonthLook {
  month: number;
  prayedDays: number;
  visits: number;
  word: PrayerRecord | null;
}

/** 毎月一日の、先月の振り返り。元日は若水で迎えるので出さない。何も無かった月も出さない */
export const getMonthLook = (state: Pick<GameState, 'prayers' | 'visits' | 'mourning'>, now: number): MonthLook | null => {
  const today = new Date(now);
  if (today.getDate() !== 1 || today.getMonth() === 0 || isMourning(state, now)) return null;
  const until = new Date(today.getFullYear(), today.getMonth(), 1).getTime();
  const from = new Date(today.getFullYear(), today.getMonth() - 1, 1).getTime();
  const isIn = ({ timestamp }: { timestamp: number }) => timestamp >= from && timestamp < until;
  const prayers = state.prayers.filter(isIn);
  const visits = state.visits.filter(isIn);
  if (!prayers.length && !visits.length) return null;
  return {
    month: new Date(from).getMonth() + 1,
    prayedDays: new Set(prayers.map(({ timestamp }) => dayKey(timestamp))).size,
    visits: visits.length,
    word: pickWord(prayers, from, until)
  };
};

export const renewOfferings = (state: GameState, now: number): GameState => ({ ...state, renewedAt: now });

/** 今日、お供えを新しくした */
export const hasRenewed = ({ renewedAt }: Pick<GameState, 'renewedAt'>, now: number): boolean =>
  renewedAt !== null && dayKey(renewedAt) === dayKey(now);

// =============================================================================
// 年の瀬
// =============================================================================

export const isYearEnd = (now: number): boolean => new Date(now).getMonth() === 11 && new Date(now).getDate() === 31;

/** 大晦日か元日に手を合わせると、松の内（7日まで）は新しい注連縄が張られている */
export const hasNewRope = (state: Pick<GameState, 'prayers' | 'mourning'>, now: number): boolean => {
  const day = new Date(now);
  const isSeason = isYearEnd(now) || (day.getMonth() === 0 && day.getDate() <= 7);
  if (!isSeason || isMourning(state, now)) return false;
  const year = day.getMonth() === 11 ? day.getFullYear() : day.getFullYear() - 1;
  const [from, until] = [new Date(year, 11, 31).getTime(), new Date(year + 1, 0, 2).getTime()];
  return state.prayers.some(({ timestamp }) => timestamp >= from && timestamp < until);
};
