// 生まれた日から、暦の上の「自分の日」を求める。
// 干支は1月1日で、本命星は立春で年が替わるとして数える。日付は端末の日付

import { BIRTH_STAGES, BIRTHDAY, BIRTHDAY_GRACE, BirthStage, BRANCHES, MOONS, STARS, STEMS } from '../constants/birth';
import { Festival } from '../constants/festivals';
import { getKouByIndex, KOU_COUNT } from '../constants/koyomi';
import { Birth, GameState, PrayerRecord } from '../types';
import { hash } from './hash';
import { getFestival, getKouIndex, getMoonPhase } from './koyomi';

export const FIRST_YEAR = 1900;

const wrap = (n: number, size: number) => ((n % size) + size) % size;
const toTime = (year: number, month: number, date: number, hour = 12) => new Date(year, month - 1, date, hour).getTime();
const countDays = (from: number, to: number) =>
  Math.round((new Date(to).setHours(12, 0, 0, 0) - new Date(from).setHours(12, 0, 0, 0)) / 86400000);

export const countMonthDays = (year: number, month: number): number => new Date(year, month, 0).getDate();

/** 実在する、今日までの日か */
export const isBirthDate = ({ year, month, date }: Pick<Birth, 'year' | 'month' | 'date'>, now: number): boolean =>
  [year, month, date].every(Number.isInteger) &&
  year >= FIRST_YEAR &&
  month >= 1 && month <= 12 &&
  date >= 1 && date <= countMonthDays(year, month) &&
  countDays(toTime(year, month, date), now) >= 0;

// =============================================================================
// 干支と九星
// =============================================================================

/** 十二支の番号。子が 0 */
export const getBranch = (year: number): number => wrap(year - 4, 12);

export const getEto = (year: number): { name: string; reading: string; animal: string } => {
  const [stem, stemReading] = STEMS[wrap(year - 4, 10)] as [string, string];
  const [branch, branchReading, animal] = BRANCHES[getBranch(year)] as [string, string, string];
  return { name: stem + branch, reading: stemReading + branchReading, animal };
};

/** その年の真ん中に来る星。1 から 9。生まれた年のものが、その人の本命星になる */
export const getYearStar = (year: number): number => wrap(10 - year, 9) + 1;

/** 立春より前は、前の年に数える */
export const getStarYear = (time: number): number => {
  const date = new Date(time);
  const isBefore = date.getMonth() < 2 && getKouIndex(time) >= KOU_COUNT / 2;
  return date.getFullYear() - (isBefore ? 1 : 0);
};

/** 節から節までをひと月とする、その月の真ん中の星。寅の月（立春から）の星は、年の十二支で決まる */
export const getMonthStar = (time: number): number => {
  const first = [8, 5, 2][getBranch(getStarYear(time)) % 3] as number;
  return wrap(first - 1 - Math.floor(getKouIndex(time) / 6), 9) + 1;
};

/** 真ん中の星から見た、自分の星の居場所。1 から 9 へ、年ごとにひとつ進む */
const getPlace = (star: number, center: number) => wrap(star - center + 4, 9) + 1;

export const getBirthStar = ({ year, month, date }: Birth): number => getYearStar(getStarYear(toTime(year, month, date)));

export interface BirthTurn {
  /** BIRTH_STAGES の番号。0 から */
  index: number;
  year: BirthStage;
  month: BirthStage;
  /** 今日のひとこと */
  line: string;
}

/** 今年と今月の、巡りのどこにいるか。立春で次へ進む */
export const getBirthTurn = (birth: Birth, now: number): BirthTurn => {
  const star = getBirthStar(birth);
  const index = getPlace(star, getYearStar(getStarYear(now))) - 1;
  const year = BIRTH_STAGES[index] as BirthStage;
  const month = BIRTH_STAGES[getPlace(star, getMonthStar(now)) - 1] as BirthStage;
  const lines = [...year.lines, ...month.lines];
  const today = new Date(now);
  return { index, year, month, line: lines[hash(`${today.getFullYear()}/${today.getMonth()}/${today.getDate()}`) % lines.length] as string };
};

/** 立春を過ぎて、年の星が替わったことをまだ見ていないか */
export const hasNewTurn = (birth: Birth, now: number): boolean => birth.seenYear < getStarYear(now);

// =============================================================================
// 生まれた日
// =============================================================================

export const getBirthKou = ({ year, month, date }: Birth) => getKouByIndex(getKouIndex(toTime(year, month, date)));

export interface BirthCard {
  kou: ReturnType<typeof getKouByIndex>;
  eto: ReturnType<typeof getEto>;
  star: (typeof STARS)[number];
  /** 生まれた日の月。0 が新月、0.5 が満月 */
  moon: { phase: number; name: string; reading: string };
  /** 生まれた日を1日目とする */
  days: number;
  age: number;
  /** 数え年 */
  counted: number;
  /** 節分や立春に近く、数え方で星が変わりうる */
  isNearTurn: boolean;
}

export const getAge = ({ year, month, date }: Birth, now: number): number => {
  const today = new Date(now);
  const isBefore = countDays(toTime(today.getFullYear(), month, date), now) < 0;
  return today.getFullYear() - year - (isBefore ? 1 : 0);
};

export const describeBirth = (birth: Birth, now: number): BirthCard => {
  const { year, month, date } = birth;
  const phase = getMoonPhase(toTime(year, month, date, 21));
  const [name, reading] = MOONS[Math.round(phase * MOONS.length) % MOONS.length] as [string, string];
  return {
    kou: getBirthKou(birth),
    eto: getEto(year),
    star: STARS[getBirthStar(birth) - 1] as BirthCard['star'],
    moon: { phase, name, reading },
    days: countDays(toTime(year, month, date), now) + 1,
    age: getAge(birth, now),
    counted: new Date(now).getFullYear() - year + 1,
    isNearTurn: month === 2 && date >= 2 && date <= 5
  };
};

// =============================================================================
// 誕生日
// =============================================================================

/** その年の誕生日。2月29日生まれは、うるう年でなければ28日に祝う */
const getBirthdayIn = ({ month, date }: Birth, year: number): number => toTime(year, month, Math.min(date, countMonthDays(year, month)));

/** いちばん近い、過ぎたか今日の誕生日。生まれた日そのものは数えない */
const getLastBirthday = (birth: Birth, now: number): number | null => {
  const year = new Date(now).getFullYear();
  const at = [year, year - 1].map(item => getBirthdayIn(birth, item)).find(item => countDays(item, now) >= 0);
  return at !== undefined && new Date(at).getFullYear() > birth.year ? at : null;
};

/** 今日を含めて、次に来る誕生日の0時 */
export const getNextBirthday = (birth: Birth, now: number): number => {
  const year = new Date(now).getFullYear();
  const at = [year, year + 1].map(item => getBirthdayIn(birth, item)).find(item => countDays(now, item) >= 0) as number;
  return new Date(at).setHours(0, 0, 0, 0);
};

/** 今日が誕生日か、過ぎてまだ祝っていないか。祝い終えていれば null */
export const getBirthdayWait = ({ birth, prayers }: Pick<GameState, 'birth' | 'prayers'>, now: number): { isToday: boolean } | null => {
  const at = birth && getLastBirthday(birth, now);
  if (!at) return null;
  const late = countDays(at, now);
  if (late > BIRTHDAY_GRACE) return null;
  return prayers.some(prayer => isBirthdayPrayer(prayer) && countDays(at, prayer.timestamp) >= 0) ? null : { isToday: late === 0 };
};

/** 自分の日も含めた、今日の行事。誕生日の当日は誕生日が先、過ぎていれば暦の行事が先 */
export const getOwnFestival = (state: Pick<GameState, 'birth' | 'prayers'>, now: number): Festival | null => {
  const wait = getBirthdayWait(state, now);
  if (wait?.isToday) return BIRTHDAY;
  return getFestival(now) ?? (wait ? BIRTHDAY : null);
};

/** 今日が誕生日か。祝い終えても、その日のあいだは変わらない */
export const isBirthday = (birth: Birth | null, now: number): boolean => {
  const at = birth && getLastBirthday(birth, now);
  return Boolean(at) && countDays(at as number, now) === 0;
};

/** 誕生日に自分へ宛てた言葉か */
export const isBirthdayPrayer = (prayer: Pick<PrayerRecord, 'question'>): boolean => prayer.question === BIRTHDAY.question.text;

/** 前の誕生日に、自分へ宛てて残した言葉 */
export const findLetter = ({ birth, prayers }: Pick<GameState, 'birth' | 'prayers'>, now: number): { word: string; label: string } | null => {
  const at = birth && getLastBirthday(birth, now);
  if (!at) return null;
  const letters = prayers.filter(prayer => isBirthdayPrayer(prayer) && prayer.word && countDays(prayer.timestamp, at) > 0);
  const last = letters[letters.length - 1];
  if (!last) return null;
  // 遅れて祝った年もあるので、その年の誕生日から数える
  const years = Math.max(1, Math.round(countDays(last.timestamp, at) / 365.25));
  return { word: last.word as string, label: `${years === 1 ? '去年' : `${years}年前`}のあなたから` };
};
