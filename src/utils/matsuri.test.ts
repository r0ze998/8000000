import { GREAT_SHRINES } from '../constants/greatShrines';
import { GameState } from '../types';
import { parseGameState } from './gameStorage';
import { getGuestCapacity } from './guests';
import { getLunarDate } from './koyomi';
import {
  describeRule, findYearWord, getFestivalDay, getMonthLook, getNextRuleDay, getOwnMatsuri, getUjigamiRule, hasNewRope,
  hasRenewed, isFestivalRule, isMonthDay, isRuleDay, isUjigamiFestival, renewOfferings, setUjigamiFestival
} from './matsuri';
import { createInitialState } from './shrineGame';
import { sanitizeGameState } from './snapshot';
import { chooseUjigami } from './ujigami';

const at = (year: number, month: number, date: number, hour = 12) => new Date(year, month - 1, date, hour).getTime();
const day = (time: number | null) => time === null ? null : [new Date(time).getFullYear(), new Date(time).getMonth() + 1, new Date(time).getDate()].join('/');
const pray = (timestamp: number, word?: string) => ({ id: `p${timestamp}`, prayerType: 'gratitude', duration: 180, timestamp, ...(word && { word }) });
const withPrayers = (...prayers: Array<ReturnType<typeof pray>>): GameState => ({ ...createInitialState(), prayers });

describe('例祭の日の決まり', () => {
  test('大社の表に、読めない書き方がない', () => {
    expect(GREAT_SHRINES.filter(({ festival }) => !isFestivalRule(festival)).map(({ name, festival }) => `${name} ${festival}`)).toEqual([]);
    expect(GREAT_SHRINES.filter(({ festival }) => festival).length).toBeGreaterThan(300);
    const rules = Object.fromEntries(GREAT_SHRINES.map(({ name, festival }) => [name, festival]));
    expect(rules).toMatchObject({ 明治神宮: '11/3', 鶴岡八幡宮: '9/15', 出雲大社: '5/14-16', 厳島神社: 'L6/17' });
    ['13/1', '2/30', '5/9-3', '4/sun6', 'L11/1', '五月'].forEach(rule => expect(isFestivalRule(rule)).toBe(false));
  });

  test('その日、続く日、第何曜日、いくつもの日', () => {
    expect(isRuleDay('11/3', at(2026, 11, 3, 0))).toBe(true);
    expect(isRuleDay('11/3', at(2026, 11, 4, 0))).toBe(false);
    expect([13, 14, 16, 17].map(date => isRuleDay('5/14-16', at(2026, 5, date)))).toEqual([false, true, true, false]);
    expect(day(getNextRuleDay('10/mon2', at(2026, 1, 1)))).toBe('2026/10/12');
    expect(day(getNextRuleDay('4/25,10/25', at(2026, 5, 1)))).toBe('2026/10/25');
    expect(day(getNextRuleDay('4/25', at(2026, 4, 25, 20)))).toBe('2026/4/25');
    expect(day(getNextRuleDay('4/25', at(2026, 4, 26)))).toBe('2027/4/25');
    expect(isRuleDay('', at(2026, 1, 1))).toBe(false);
    expect(getNextRuleDay('', at(2026, 1, 1))).toBeNull();
    expect(describeRule('5/14-16,10/mon2,L6/17')).toBe('5月14日から16日、10月第2月曜、旧暦6月17日');
  });

  test('旧暦の日付は、暦のとおり', () => {
    // 旧正月（春節）と中秋の名月の、知られた日
    expect([2024, 2025, 2026, 2027].map(year => day(getLunarDate(year, 1, 1)))).toEqual(['2024/2/10', '2025/1/29', '2026/2/17', '2027/2/7']);
    expect([2024, 2025, 2026].map(year => day(getLunarDate(year, 8, 15)))).toEqual(['2024/9/17', '2025/10/6', '2026/9/25']);
    // 2025年は閏六月があるので、厳島の管絃祭は、はじめの六月十七日
    expect(day(getLunarDate(2024, 6, 17))).toBe('2024/7/22');
    expect(day(getLunarDate(2025, 6, 17))).toBe('2025/7/11');
  });
});

describe('氏神さまの例祭', () => {
  const meiji = chooseUjigami(createInitialState(), { shrineId: 'Q287165', shrineName: '明治神宮' }, at(2026, 1, 1));

  test('大社は表の日、入れた日があればそちら。社を替えると消える', () => {
    expect(getUjigamiRule(meiji)).toBe('11/3');
    expect(isUjigamiFestival(meiji, at(2026, 11, 3))).toBe(true);
    expect(isUjigamiFestival({ ...meiji, mourning: { since: at(2026, 11, 1), days: 50 } }, at(2026, 11, 3))).toBe(false);
    const own = setUjigamiFestival(meiji, { month: 10, date: 5 });
    expect(getUjigamiRule(own)).toBe('10/5');
    expect(getUjigamiRule(parseGameState(JSON.parse(JSON.stringify(own))) as GameState)).toBe('10/5');
    expect(getUjigamiRule(chooseUjigami(own, { shrineId: 'Q287165', shrineName: '明治神宮' }, at(2026, 2, 1)))).toBe('10/5');
    expect(getUjigamiRule(chooseUjigami(own, { shrineId: 'x', shrineName: '村の稲荷神社' }, at(2026, 2, 1)))).toBe('');
    expect(getUjigamiRule(setUjigamiFestival(own, null))).toBe('11/3');
  });
});

describe('自分の神社の例祭', () => {
  test('ひらいた日に、次の年から毎年。来客が増える', () => {
    const state = withPrayers(pray(at(2026, 6, 10)), pray(at(2026, 8, 1)));
    expect(getFestivalDay(state)).toEqual({ month: 6, date: 10 });
    expect(getOwnMatsuri(state, at(2026, 6, 10))).toBeNull();
    expect(getOwnMatsuri(state, at(2027, 6, 10))).toEqual({ count: 1 });
    expect(getOwnMatsuri(state, at(2027, 6, 11))).toBeNull();
    // 1年来なくても、数は神社の歳のまま
    expect(getOwnMatsuri(state, at(2029, 6, 10))).toEqual({ count: 3 });
    expect(getGuestCapacity(state, at(2027, 6, 10)) - getGuestCapacity(state, at(2027, 6, 11))).toBe(3);
    expect(getOwnMatsuri({ ...state, mourning: { since: at(2027, 6, 1), days: 50 } }, at(2027, 6, 10))).toBeNull();
    expect(getOwnMatsuri(createInitialState(), at(2027, 6, 10))).toBeNull();
  });

  test('2月29日は、うるう年でなければ28日', () => {
    const state = withPrayers(pray(at(2028, 2, 29)));
    expect(getOwnMatsuri(state, at(2029, 2, 28))).toEqual({ count: 1 });
    expect(getOwnMatsuri(state, at(2032, 2, 28))).toBeNull();
    expect(getOwnMatsuri(state, at(2032, 2, 29))).toEqual({ count: 4 });
  });

  test('日を変えられ、読み直しても残る。おかしな日は捨てる', () => {
    const state = { ...withPrayers(pray(at(2026, 6, 10))), festivalDay: { month: 10, date: 5 } };
    expect(getOwnMatsuri(state, at(2027, 10, 5))).toEqual({ count: 1 });
    expect(parseGameState(JSON.parse(JSON.stringify(state)))?.festivalDay).toEqual({ month: 10, date: 5 });
    expect(parseGameState({ ...state, festivalDay: { month: 2, date: 31 } })?.festivalDay).toBeNull();
    expect(isMonthDay({ month: 2, date: 29 })).toBe(true);
  });

  test('この一年の言葉から1つ。偲ぶ言葉は選ばない', () => {
    const state = withPrayers(pray(at(2026, 6, 10), '古い言葉'), pray(at(2027, 5, 1), '今年の言葉'), { ...pray(at(2027, 5, 2), '偲ぶ言葉'), prayerType: 'remembrance' });
    expect(findYearWord(state, at(2027, 6, 10))?.word).toMatch(/古い言葉|今年の言葉/);
    expect(findYearWord(state, at(2027, 6, 11))?.word).toBe('今年の言葉');
    expect(findYearWord(createInitialState(), at(2027, 6, 11))).toBeNull();
  });
});

describe('毎月一日と、年の瀬', () => {
  test('一日だけ、先月を振り返る。元日と、何も無かった月は出さない', () => {
    const state = withPrayers(pray(at(2026, 6, 10), 'ありがとう'), pray(at(2026, 6, 10, 18)), pray(at(2026, 6, 30, 23)), pray(at(2026, 12, 5)));
    expect(getMonthLook(state, at(2026, 7, 1, 0))).toMatchObject({ month: 6, prayedDays: 2, visits: 0, word: { word: 'ありがとう' } });
    expect(getMonthLook(state, at(2026, 7, 2))).toBeNull();
    expect(getMonthLook(state, at(2026, 8, 1))).toBeNull();
    expect(getMonthLook(state, at(2027, 1, 1))).toBeNull();
    const renewed = renewOfferings(state, at(2026, 7, 1));
    expect(hasRenewed(renewed, at(2026, 7, 1, 20))).toBe(true);
    expect(hasRenewed(renewed, at(2026, 8, 1))).toBe(false);
  });

  test('大晦日か元日に手を合わせると、7日まで新しい注連縄がある', () => {
    const eve = withPrayers(pray(at(2026, 12, 31, 23)));
    expect(hasNewRope(eve, at(2026, 12, 31, 23))).toBe(true);
    expect(hasNewRope(eve, at(2027, 1, 7, 23))).toBe(true);
    expect(hasNewRope(eve, at(2027, 1, 8))).toBe(false);
    expect(hasNewRope(eve, at(2027, 12, 31))).toBe(false);
    expect(hasNewRope(withPrayers(pray(at(2027, 1, 1))), at(2027, 1, 3))).toBe(true);
    expect(hasNewRope(withPrayers(pray(at(2026, 12, 30))), at(2027, 1, 3))).toBe(false);
  });
});

test('送れる控えに、例祭で読み返す言葉は入らない', async () => {
  const state = { ...withPrayers(pray(at(2026, 6, 10), '秘密の言葉')), festivalDay: { month: 10, date: 5 } };
  Object.defineProperty(globalThis, 'crypto', { value: jest.requireActual('crypto').webcrypto, configurable: true });
  expect(JSON.stringify(await sanitizeGameState(state, 'a'.repeat(64)))).not.toContain('秘密');
});
