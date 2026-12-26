import { BIRTH_STAGES, BIRTHDAY, BRANCHES, STARS } from '../constants/birth';
import { KOU } from '../constants/koyomi';
import { Birth, PrayerRecord } from '../types';
import {
  describeBirth, findLetter, getBirthdayWait, getBirthStar, getBirthTurn, getEto, getMonthStar, getNextBirthday, getOwnFestival, getStarYear, getYearStar,
  hasNewTurn, isBirthDate
} from './birth';
import { parseGameState } from './gameStorage';
import { createInitialState, findMemory } from './shrineGame';

const at = (year: number, month: number, date: number, hour = 12) => new Date(year, month - 1, date, hour).getTime();
const born = (year: number, month: number, date: number): Birth => ({ year, month, date, seenYear: 0 });
const letter = (timestamp: number, word?: string): PrayerRecord => ({
  id: `p${timestamp}`, prayerType: 'gratitude', duration: 90, timestamp, question: BIRTHDAY.question.text, ...(word && { word })
});

describe('干支と九星', () => {
  test('年の干支', () => {
    expect(getEto(2026)).toEqual({ name: '丙午', reading: 'ひのえうま', animal: 'うま' });
    expect(getEto(2027).name).toBe('丁未');
    expect(getEto(1984).name).toBe('甲子');
    expect(getEto(1900).name).toBe('庚子');
  });

  test('年の真ん中の星は、毎年ひとつ戻る', () => {
    expect([2024, 2025, 2026, 2027].map(getYearStar)).toEqual([3, 2, 1, 9]);
    expect(getYearStar(1990)).toBe(1);
  });

  test('本命星は、立春で替わる', () => {
    expect(getBirthStar(born(1990, 2, 15))).toBe(1);
    expect(getBirthStar(born(1990, 1, 15))).toBe(2);
    expect(getBirthStar(born(1990, 12, 31))).toBe(1);
    // 立春は、1985年が2月4日、1980年が2月5日、2021年が2月3日
    expect([born(1985, 2, 3), born(1985, 2, 4)].map(getBirthStar)).toEqual([7, 6]);
    expect([born(1980, 2, 4), born(1980, 2, 5)].map(getBirthStar)).toEqual([3, 2]);
    expect([born(2021, 2, 2), born(2021, 2, 3)].map(getBirthStar)).toEqual([7, 6]);
  });

  test('1950年から2010年の立春の日が、公開されている早見表と合う', () => {
    const fifth = [1951, 1952, 1956, 1960, 1964, 1968, 1972, 1976, 1980, 1984];
    for (let year = 1950; year <= 2010; year += 1) {
      const first = [3, 4, 5].find(date => getStarYear(at(year, 2, date)) === year);
      expect([year, first]).toEqual([year, fifth.includes(year) ? 5 : 4]);
    }
  });

  test('月の星は、節で替わる', () => {
    // 2024年（辰）の寅の月は五黄、2026年（午）は八白。次の月はひとつ戻る
    expect(getMonthStar(at(2024, 2, 10))).toBe(5);
    expect(getMonthStar(at(2026, 2, 10))).toBe(8);
    expect(getMonthStar(at(2026, 3, 10))).toBe(7);
    expect(getMonthStar(at(2027, 1, 20))).toBe(6);
  });

  test('九年でひと回りし、立春に次へ進む', () => {
    const birth = born(1990, 2, 15);
    const marks = Array.from({ length: 10 }, (_, i) => getBirthTurn(birth, at(2026 + i, 6, 1)).index);
    expect(marks).toEqual([4, 5, 6, 7, 8, 0, 1, 2, 3, 4]);
    expect(getBirthTurn(birth, at(2027, 2, 3)).year.mark).toBe('幹');
    expect(getBirthTurn(birth, at(2027, 2, 4)).year.mark).toBe('実');
    expect(getStarYear(at(2027, 2, 3))).toBe(2026);
    const seen = { ...birth, seenYear: 2026 };
    expect([at(2027, 2, 3), at(2027, 2, 4)].map(now => hasNewTurn(seen, now))).toEqual([false, true]);
  });

  test('ひとことは、同じ日には変わらず、今年か今月の中から選ばれる', () => {
    const birth = born(1990, 2, 15);
    const morning = getBirthTurn(birth, at(2026, 6, 1, 7));
    expect(getBirthTurn(birth, at(2026, 6, 1, 22)).line).toBe(morning.line);
    expect([...morning.year.lines, ...morning.month.lines]).toContain(morning.line);
    expect(new Set(Array.from({ length: 28 }, (_, i) => getBirthTurn(birth, at(2026, 6, 6 + i)).line)).size).toBeGreaterThan(5);
  });

  test('言葉がそろっている', () => {
    expect([STARS.length, BIRTH_STAGES.length, BRANCHES.length]).toEqual([9, 9, 12]);
    const lines = BIRTH_STAGES.flatMap(stage => stage.lines);
    expect(new Set(lines).size).toBe(45);
  });
});

describe('生まれた日', () => {
  test('ない日と、これから来る日は受け取らない', () => {
    const now = at(2026, 12, 26);
    expect([born(2023, 2, 29), born(2024, 2, 29), born(2026, 12, 26), born(2026, 12, 27), born(1899, 5, 1), born(2000, 13, 1)].map(birth => isBirthDate(birth, now))).toEqual([
      false, true, true, false, false, false
    ]);
  });

  test('札の中身', () => {
    const card = describeBirth(born(1990, 2, 15), at(2026, 12, 26));
    expect(card.kou.name).toBe('魚上氷');
    expect([card.age, card.counted, card.isNearTurn]).toEqual([36, 37, false]);
    expect(card.days).toBe(13464);
    // 1990年2月10日が満月、18日の未明が下弦
    expect(card.moon.name).toBe('寝待の月');
    expect(describeBirth(born(1990, 2, 10), at(2026, 12, 26)).moon.name).toBe('満月');
    expect(describeBirth(born(1990, 2, 17), at(2026, 12, 26)).moon.name).toBe('下弦の月');
    expect(describeBirth(born(2000, 2, 4), at(2026, 1, 1)).isNearTurn).toBe(true);
  });

  test('どの候の説明も「頃に、生まれました」へつながる', () => {
    KOU.forEach(({ meaning }) => expect(meaning).toMatch(/[うくぐすつぬぶむる]$/));
  });

  test('保存した記録から読み戻し、壊れていれば落とす', () => {
    const state = { ...createInitialState(), birth: { year: 1990, month: 2, date: 15, seenYear: 2026 } };
    expect(parseGameState(JSON.parse(JSON.stringify(state)))?.birth).toEqual(state.birth);
    expect(parseGameState({ ...state, birth: { year: 1990, month: 2, date: 31 } })?.birth).toBeNull();
    const { birth, ...old } = state;
    expect(birth && parseGameState(old)?.birth).toBeNull();
  });
});

describe('誕生日', () => {
  const birth = born(1990, 7, 7);
  const none: PrayerRecord[] = [];

  test('当日は暦の行事より先に来て、祝うと行事に戻る', () => {
    const now = at(2026, 7, 7);
    expect(getOwnFestival({ mourning: null, birth, prayers: none }, now)?.id).toBe('birthday');
    expect(getOwnFestival({ mourning: null, birth, prayers: [letter(now)] }, now)?.id).toBe('tanabata');
    expect(getOwnFestival({ mourning: null, birth: null, prayers: none }, now)?.id).toBe('tanabata');
  });

  test('過ぎても30日のうちは祝え、その間の行事は行事が先', () => {
    expect(getBirthdayWait({ birth, prayers: none }, at(2026, 8, 6))).toEqual({ isToday: false });
    expect(getBirthdayWait({ birth, prayers: none }, at(2026, 8, 7))).toBeNull();
    expect(getOwnFestival({ mourning: null, birth: born(1990, 12, 20), prayers: none }, at(2027, 1, 1))?.id).toBe('newyear');
    expect(getOwnFestival({ mourning: null, birth: born(1990, 12, 20), prayers: none }, at(2027, 1, 2))?.id).toBe('birthday');
    expect(getBirthdayWait({ birth, prayers: [letter(at(2025, 7, 7))] }, at(2026, 7, 8))).toEqual({ isToday: false });
  });

  test('生まれた日そのものは祝わない。2月29日は、うるう年でなければ28日', () => {
    expect(getBirthdayWait({ birth: born(2026, 7, 7), prayers: none }, at(2026, 7, 7))).toBeNull();
    const leap = born(2004, 2, 29);
    expect(getBirthdayWait({ birth: leap, prayers: none }, at(2027, 2, 28))).toEqual({ isToday: true });
    expect(getBirthdayWait({ birth: leap, prayers: none }, at(2028, 2, 28))).toBeNull();
    expect(getNextBirthday(leap, at(2027, 3, 1))).toBe(at(2028, 2, 29, 0));
    expect(getNextBirthday(birth, at(2026, 7, 7, 20))).toBe(at(2026, 7, 7, 0));
  });

  test('前の誕生日の言葉が届き、それまでは思い出に出ない', () => {
    const prayers = [letter(at(2025, 7, 7), '元気ですか'), letter(at(2026, 7, 7), 'よくやったね')];
    expect(findLetter({ birth, prayers }, at(2026, 7, 7))).toEqual({ word: '元気ですか', label: '去年のあなたから' });
    expect(findLetter({ birth, prayers: prayers.slice(0, 1) }, at(2027, 7, 9))).toEqual({ word: '元気ですか', label: '2年前のあなたから' });
    expect(findLetter({ birth, prayers: [letter(at(2025, 8, 1), '遅れてごめん')] }, at(2026, 7, 7))?.label).toBe('去年のあなたから');
    expect(findLetter({ birth, prayers: none }, at(2026, 7, 7))).toBeNull();
    expect(findMemory({ ...createInitialState(), prayers }, at(2026, 8, 6))).toBeNull();
  });
});
