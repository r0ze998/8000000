// 暦の計算。太陽の黄経から二十四節気と七十二候を、月の満ち欠けから十五夜を求める。
// 通信も表も使わないので、何年先でも同じ答えになる。日付の区切りは日本時間、照らし合わせるのは端末の日付。
// 太陽の式は略算式（海上保安庁水路部「天体の位置計算」にあるもの）、朔望の式は Meeus "Astronomical Algorithms" 49章による

import { getKouByIndex, Kou, KOU_COUNT } from '../constants/koyomi';
import { CalendarFestivalId, FESTIVALS, Festival } from '../constants/festivals';

const DAY = 86400000;
const JST = 9 * 3600000;
const J2000 = Date.UTC(2000, 0, 1, 12);
const YEAR = 365.25 * DAY;
/** 地球の自転の遅れ。2020年代はおよそ70秒 */
const DELTA_T = 70000;
const MONTH = 29.530588861;

const rad = (degrees: number) => (degrees * Math.PI) / 180;
const wrap = (degrees: number) => ((degrees % 360) + 360) % 360;

/** [振れ幅, はじめの角, 1年あたりに進む角] */
const SUN_TERMS: Array<[number, number, number]> = [
  [0.02, 355.05, 719.981], [0.0048, 234.95, 19.341], [0.002, 247.1, 329.64], [0.0018, 297.8, 4452.67],
  [0.0018, 251.3, 0.2], [0.0015, 343.2, 450.37], [0.0013, 81.4, 225.18], [0.0008, 132.5, 659.29],
  [0.0007, 153.3, 90.38], [0.0007, 206.8, 30.35], [0.0006, 29.8, 337.18], [0.0005, 207.4, 1.5],
  [0.0005, 291.2, 22.81], [0.0004, 234.9, 315.56], [0.0004, 157.3, 299.3], [0.0004, 21.1, 720.02],
  [0.0003, 352.5, 1079.97], [0.0003, 329.7, 44.43]
];

/** 太陽の視黄経（度）。春分が 0 */
export const getSunLongitude = (time: number): number => {
  const t = (time + DELTA_T - J2000) / YEAR;
  const main = 280.4603 + 360.00769 * t + (1.9146 - 0.00005 * t) * Math.sin(rad(357.538 + 359.991 * t));
  return wrap(SUN_TERMS.reduce((sum, [size, from, speed]) => sum + size * Math.sin(rad(from + speed * t)), main));
};

/** 太陽がその黄経に来る時刻のうち、near にいちばん近いもの */
export const findSunTime = (longitude: number, near: number): number => {
  let time = near;
  for (let i = 0; i < 8; i += 1) {
    const rest = ((longitude - getSunLongitude(time) + 540) % 360) - 180;
    time += (rest / 360) * YEAR;
  }
  return time;
};

/** 朔。k は2000年1月の朔から数えた番号 */
const getNewMoon = (k: number): number => {
  const t = k / 1236.85;
  const e = 1 - 0.002516 * t;
  const sun = rad(2.5534 + 29.1053567 * k);
  const moon = rad(201.5643 + 385.81693528 * k + 0.0107582 * t * t);
  const node = rad(160.7108 + 390.67050284 * k - 0.0016118 * t * t);
  const { sin } = Math;
  const days =
    MONTH * k + 0.00015437 * t * t -
    0.4072 * sin(moon) + 0.17241 * e * sin(sun) + 0.01608 * sin(2 * moon) + 0.01039 * sin(2 * node) +
    0.00739 * e * sin(moon - sun) - 0.00514 * e * sin(moon + sun) + 0.00208 * e * e * sin(2 * sun) -
    0.00111 * sin(moon - 2 * node) - 0.00057 * sin(moon + 2 * node) + 0.00056 * e * sin(2 * moon + sun) -
    0.00042 * sin(3 * moon) + 0.00042 * e * sin(sun + 2 * node) + 0.00038 * e * sin(sun - 2 * node) -
    0.00024 * e * sin(2 * moon - sun) - 0.00017 * sin(rad(124.7746 - 1.56375588 * k));
  // 2451550.09766 は、2000年1月6日の朔のユリウス日
  return J2000 + (2451550.09766 - 2451545 + days) * DAY - DELTA_T;
};

const findNewMoonBefore = (time: number): number => {
  let k = Math.floor((time - J2000) / DAY / MONTH) + 1;
  while (getNewMoon(k) > time) k -= 1;
  return k;
};

/** 月の満ち欠け。0 が新月、0.5 が満月、1 で次の新月 */
export const getMoonPhase = (time: number): number => {
  const k = findNewMoonBefore(time);
  const from = getNewMoon(k);
  return (time - from) / (getNewMoon(k + 1) - from);
};

// =============================================================================
// 日付
// =============================================================================

/** 時刻が日本時間で何日目にあたるか。1970年1月1日が 0 */
const toJapanDay = (time: number) => Math.floor((time + JST) / DAY);
/** 端末の日付を、同じ数え方の日数にする。海外でも、日本の暦のその日付として読む */
const toDay = (now: number) => {
  const date = new Date(now);
  return Math.round(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY);
};
/** 日数を、端末のその日の0時にする */
const toLocal = (day: number): number => {
  const date = new Date(day * DAY);
  return new Date(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()).getTime();
};
/** 日本時間で、その日が終わる直前 */
const endOfDay = (day: number) => (day + 1) * DAY - JST - 1;

export interface KouNow extends Kou {
  /** 始まる日と、次の候に移る日の0時 */
  from: number;
  until: number;
  /** その候の何日目か。1 から数える */
  day: number;
}

/** 立春が 315 度なので、そこを 0 番目にする */
const toLongitude = (index: number) => wrap(315 + index * 5);

const getKouStart = (index: number, near: number): number => toJapanDay(findSunTime(toLongitude(index), near));

/** 候に入る日のうちに、その候へ移る */
export const getKouIndex = (now: number): number => Math.floor(wrap(getSunLongitude(endOfDay(toDay(now))) - 315) / 5);

export const getKou = (now: number): KouNow => {
  const day = toDay(now);
  const time = endOfDay(day);
  const index = getKouIndex(now);
  const from = getKouStart(index, time);
  return { ...getKouByIndex(index), from: toLocal(from), until: toLocal(getKouStart(index + 1, time)), day: day - from + 1 };
};

/** いまから一年の間に、その候が来る日。いまの候なら始まった日 */
export const getKouDate = (index: number, now: number): number => {
  const current = getKou(now);
  const ahead = (index - current.index + KOU_COUNT) % KOU_COUNT;
  return ahead === 0 ? current.from : toLocal(getKouStart(index, now + (ahead * YEAR) / KOU_COUNT));
};

// =============================================================================
// その日だけの所作がある日
// =============================================================================

const toYearDay = (year: number, month: number, date: number) => Date.UTC(year, month - 1, date) / DAY;

/** 旧暦の日付。その月の中気（八月なら秋分）を含む月を数える。年をまたがない、一月から十月まで */
const toLunarDay = (year: number, month: number, date: number) => {
  const middle = toJapanDay(findSunTime(wrap(300 + month * 30), Date.UTC(year, month, 23)));
  return toJapanDay(getNewMoon(findNewMoonBefore(endOfDay(middle)))) + date - 1;
};

export const getLunarDate = (year: number, month: number, date: number): number => toLocal(toLunarDay(year, month, date));

const FINDERS: Record<CalendarFestivalId, (year: number) => number> = {
  newyear: year => toYearDay(year, 1, 1),
  // 立春の前の日
  setsubun: year => toJapanDay(findSunTime(315, Date.UTC(year, 1, 4))) - 1,
  nagoshi: year => toYearDay(year, 6, 30),
  tanabata: year => toYearDay(year, 7, 7),
  // 秋分のある月が旧暦八月。その十五日
  jugoya: year => toLunarDay(year, 8, 15),
  omisoka: year => toYearDay(year, 12, 31)
};

/** 酉の日。十二支は12日で一巡りし、1970年1月1日は巳の日 */
export const isRoosterDay = (now: number): boolean => (toDay(now) + 5) % 12 === 9;

export const getFestival = (now: number): Festival | null => {
  const day = toDay(now);
  const year = new Date(now).getFullYear();
  return FESTIVALS.find(({ id }) => FINDERS[id](year) === day) ?? null;
};

/** 今日を含めて、次に来る順 */
export const getComingFestivals = (now: number): Array<{ festival: Festival; at: number }> => {
  const day = toDay(now);
  const year = new Date(now).getFullYear();
  return FESTIVALS.map(festival => {
    const find = FINDERS[festival.id];
    const next = find(year) >= day ? find(year) : find(year + 1);
    return { festival, at: toLocal(next) };
  }).sort((a, b) => a.at - b.at);
};
