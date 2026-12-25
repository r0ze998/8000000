import { FESTIVALS } from '../constants/festivals';
import { KOU } from '../constants/koyomi';
import { findSlip, OMIKUJI, OMIKUJI_SLIPS } from '../constants/omikuji';
import { QUESTIONS } from '../constants/questions';
import { GameState } from '../types';
import { formatSpan, toKanjiNumber } from './formatUtils';
import { findSunTime, getComingFestivals, getFestival, getKou, getKouDate, getKouIndex, getMoonPhase } from './koyomi';
import { splitPhrase } from './phrase';
import { createInitialState } from './shrineGame';
import { getTodaysQuestion } from './todaysQuestion';

const DAY = 86400000;
const jst = (text: string) => {
  const [date = '', time] = text.split(' ');
  const [month, day] = date.split('/').map(Number) as [number, number];
  const [hour, minute] = (time as string).split(':').map(Number) as [number, number];
  return Date.UTC(2027, month - 1, day, hour - 9, minute);
};
const on = (year: number, month: number, day: number, hour = 12) => new Date(year, month - 1, day, hour).getTime();

/** 国立天文台「令和9年暦要項」。黄経と、日本時間の時刻 */
const SEKKI: Array<[number, string]> = [
  [285, '1/5 23:10'], [300, '1/20 16:30'], [315, '2/4 10:46'], [330, '2/19 6:33'], [345, '3/6 4:40'], [0, '3/21 5:25'],
  [15, '4/5 9:17'], [30, '4/20 16:18'], [45, '5/6 2:25'], [60, '5/21 15:18'], [75, '6/6 6:26'], [90, '6/21 23:11'],
  [105, '7/7 16:37'], [120, '7/23 10:05'], [135, '8/8 2:27'], [150, '8/23 17:14'], [165, '9/8 5:28'], [180, '9/23 15:02'],
  [195, '10/8 21:17'], [210, '10/24 0:33'], [225, '11/8 0:39'], [240, '11/22 22:16'], [255, '12/7 17:38'], [270, '12/22 11:42']
];
const NEW_MOONS = ['1/8 5:24', '2/7 0:56', '3/8 18:29', '4/7 8:51', '5/6 19:59', '6/5 4:40', '7/4 12:02', '8/2 19:05', '9/1 2:41', '9/30 11:36', '10/29 22:37', '11/28 12:24', '12/28 5:12'];
const FULL_MOONS = ['1/22 21:17', '2/21 8:24', '3/22 19:44', '4/21 7:27', '5/20 19:59', '6/19 9:44', '7/19 0:45', '8/17 16:29', '9/16 8:04', '10/15 22:47', '11/14 12:26', '12/14 1:09'];

describe('暦の計算', () => {
  test('二十四節気の時刻が、国立天文台の発表と5分以内で合う', () => {
    SEKKI.forEach(([longitude, time]) => {
      expect(Math.abs(findSunTime(longitude, jst(time) + 3 * DAY) - jst(time))).toBeLessThan(5 * 60000);
    });
  });

  test('新月と満月が、発表どおりの時刻に来る', () => {
    NEW_MOONS.forEach(time => {
      expect(getMoonPhase(jst(time) + 5 * 60000)).toBeLessThan(0.001);
      expect(getMoonPhase(jst(time) - 5 * 60000)).toBeGreaterThan(0.999);
    });
    // 満ち欠けは速さが一定でないので、満月は半ばから最大で15時間ほどずれる
    FULL_MOONS.forEach(time => expect(Math.abs(getMoonPhase(jst(time)) - 0.5)).toBeLessThan(0.03));
  });

  test('候は途切れず続き、一年で72をひと巡りする', () => {
    const seen: number[] = [];
    for (let day = 0; day < 366; day += 1) {
      const now = on(2027, 2, 4 + day);
      const kou = getKou(now);
      expect(kou.from).toBeLessThanOrEqual(now);
      expect(kou.until).toBeGreaterThan(now);
      expect(getKouIndex(now)).toBe(kou.index);
      if (seen[seen.length - 1] !== kou.index) seen.push(kou.index);
    }
    expect(seen.slice(0, 72)).toEqual(KOU.map(({ index }) => index));
  });

  test('候の始まる日を、年をまたいで求める', () => {
    expect(getKou(on(2027, 2, 4)).name).toBe('東風解凍');
    expect(new Date(getKouDate(0, on(2026, 12, 25)))).toEqual(new Date(2027, 1, 4));
    expect(formatSpan(on(2027, 2, 4), on(2027, 2, 8))).toBe('2月4日〜8日');
    expect(formatSpan(on(2026, 12, 27), on(2027, 1, 1))).toBe('12月27日〜1月1日');
  });

  test('節分と十五夜は、年ごとの日に来る', () => {
    const days = [on(2025, 2, 2), on(2026, 2, 3), on(2027, 2, 3), on(2028, 2, 3), on(2029, 2, 2)];
    days.forEach(day => expect(getFestival(day)?.id).toBe('setsubun'));
    const moons = [on(2024, 9, 17), on(2025, 10, 6), on(2026, 9, 25), on(2027, 9, 15), on(2028, 10, 3), on(2029, 9, 22), on(2030, 9, 12)];
    moons.forEach(day => expect(getFestival(day)?.id).toBe('jugoya'));
    expect(getFestival(on(2027, 2, 4))).toBeNull();
  });

  test('これからの行事を、近い順に6つ並べる', () => {
    const coming = getComingFestivals(on(2026, 12, 25));
    expect(coming.map(({ festival }) => festival.id)).toEqual(['omisoka', 'newyear', 'setsubun', 'nagoshi', 'tanabata', 'jugoya']);
  });
});

describe('暦の問い', () => {
  const answer = (state: GameState, question: string, timestamp: number): GameState => ({
    ...state,
    prayers: [...state.prayers, { id: String(timestamp), prayerType: 'gratitude', duration: 60, timestamp, question }]
  });

  test('候に入ってはじめての祈りだけ、その候の問いになる', () => {
    const now = on(2027, 2, 5);
    const first = getTodaysQuestion(createInitialState(), 'gratitude', 'winter', now);
    expect(first).toEqual({ question: KOU[0]?.question, source: '東風解凍' });
    const answered = answer(createInitialState(), first.question.text, now);
    expect(QUESTIONS.gratitude).toContain(getTodaysQuestion(answered, 'gratitude', 'winter', now).question);
    expect(getTodaysQuestion(answered, 'gratitude', 'winter', on(2027, 2, 9)).source).toBe('黄鶯睍睆');
    expect(getTodaysQuestion(answered, 'gratitude', 'winter', on(2028, 2, 5)).source).toBe('東風解凍');
  });

  test('行事の日は、行事の問いが先に来る', () => {
    const now = on(2027, 7, 7);
    const first = getTodaysQuestion(createInitialState(), 'wishes', 'summer', now);
    expect(first.source).toBe('七夕');
    expect(getTodaysQuestion(answer(createInitialState(), first.question.text, now), 'wishes', 'summer', now).source).not.toBe('七夕');
  });

  test('見出しは、読む切れ目で分ける。どの問いも字が欠けず、長すぎる塊を作らない', () => {
    expect(splitPhrase('今日、だれに助けられましたか')).toEqual(['今日、', 'だれに', '助けられましたか']);
    expect(splitPhrase('返しそびれているお礼は、ありますか')).toEqual(['返しそびれている', 'お礼は、', 'ありますか']);
    [...Object.values(QUESTIONS).flat(), ...KOU.map(({ question }) => question), ...FESTIVALS.map(({ question }) => question)].forEach(({ text }) => {
      const parts = splitPhrase(text);
      expect(parts.join('')).toBe(text);
      // 幅320の画面で、1行に収まる長さ
      parts.forEach(part => expect(part.length).toBeLessThanOrEqual(12));
    });
  });
});

describe('おみくじ百番', () => {
  test('1から100まで、同じ番号も同じ詩も無い', () => {
    expect(OMIKUJI_SLIPS.map(({ number }) => number).sort((a, b) => a - b)).toEqual(Array.from({ length: 100 }, (_, i) => i + 1));
    expect(new Set(OMIKUJI_SLIPS.map(({ message }) => message)).size).toBe(100);
    expect(OMIKUJI.map(({ weight }) => weight)).toEqual([16, 22, 24, 18, 14, 6]);
    OMIKUJI_SLIPS.forEach(({ omens }) => expect(omens.every(({ text }) => text)).toBe(true));
    expect(findSlip(1)?.rank).toBe('大吉');
    expect(findSlip(undefined)).toBeUndefined();
  });

  test('番号を漢数字で書く', () => {
    expect([1, 10, 11, 20, 47, 100].map(toKanjiNumber)).toEqual(['一', '十', '十一', '二十', '四十七', '百']);
  });
});
