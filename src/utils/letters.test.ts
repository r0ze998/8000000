import { GameState } from '../types';
import { returnHome } from './away';
import { getPresentGuests } from './guests';
import { getFestival } from './koyomi';
import { listLetters, MAX_LETTERS } from './letters';
import { createInitialState } from './shrineGame';

const DAY = 86400000;
const at = (month: number, day: number, hour = 9) => new Date(2027, month - 1, day, hour).getTime();
const base = (now: number): GameState => ({
  ...createInitialState(),
  prayers: [{ id: 'p', prayerType: 'gratitude', duration: 60, timestamp: now - 3 * DAY }],
  guests: { 'guest-cat': { firstMet: now - DAY, lastMet: now - DAY, days: 1 } as never },
  away: { seenAt: now, traces: [] }
});

test('3通までは暦の替わり目に届き、そのあとは行事の日だけになる', () => {
  const now = at(4, 10);
  const letters = listLetters(base(now), now);
  const gaps = letters.slice(0, 3).map((letter, i) => (letter.at - (letters[i - 1]?.at ?? now)) / DAY);
  gaps.forEach(gap => expect(gap).toBeLessThan(7));
  expect(gaps.slice(1).every(gap => gap > 3)).toBe(true);
  const rest = letters.slice(3);
  expect(rest.map(({ title }) => title)).toEqual(['今日は夏越の祓', '今日は七夕', '今日は十五夜', '今日は大晦日', '今日は元日', '今日は節分', '今日は、あなたの神社の例祭']);
  expect(letters.every(letter => new Date(letter.at).getHours() === 8)).toBe(true);
  expect(letters.length).toBeLessThanOrEqual(MAX_LETTERS);
});

test('行事と替わり目が隣り合う日は、行事だけにする', () => {
  const now = at(1, 28);
  const letters = listLetters(base(now), now);
  const festival = letters.findIndex(({ title }) => title === '今日は節分');
  expect(festival).toBeGreaterThanOrEqual(0);
  // 大晦日と元日のように、行事どうしが続くことはある
  const plain = letters.filter(letter => !letter.title.startsWith('今日は'));
  expect(plain.length).toBeGreaterThan(0);
  plain.forEach(({ at: time }) => expect([-1, 1].some(gap => getFestival(time + gap * DAY))).toBe(false));
});

test('写真と来客の便りは、その時刻に開けば本当にある', () => {
  const placed = (['sakura-1', 'pine-1', 'water-1', 'lantern-stone', 'flower-1', 'rock-1'] as const).map((partId, i) => ({ x: i - 3, y: 1, partId, rotation: 0 as const }));
  const weeks = Array.from({ length: 26 }, (_, week) => {
    const now = at(1, 5) + week * 7 * DAY;
    const state = { ...base(now), placed };
    return { state, letters: listLetters(state, now) };
  });
  const pick = (isWanted: (title: string) => boolean) =>
    weeks.flatMap(({ state, letters }) => letters.filter(({ title }) => isWanted(title)).map(letter => ({ state, letter })));
  const photos = pick(title => title.includes('写真'));
  const guests = pick(title => title === 'はじめての来客');
  expect(photos.length).toBeGreaterThan(5);
  expect(guests.length).toBeGreaterThan(5);
  photos.forEach(({ state, letter }) => expect(returnHome(state, letter.at).photos).toHaveLength(1));
  guests.forEach(({ state, letter }) => expect(getPresentGuests(state, letter.at).some(({ id }) => !state.guests[id])).toBe(true));
});

test('忌中の日には届かず、責める言葉や、待っていたとは書かない', () => {
  const now = at(6, 1);
  const letters = listLetters({ ...base(now), mourning: { since: at(6, 1), days: 50 } as never }, now);
  expect(letters.every(letter => letter.at >= at(7, 21, 0))).toBe(true);
  for (let month = 1; month <= 12; month += 1) {
    expect(JSON.stringify(listLetters(base(at(month, 3)), at(month, 3)))).not.toMatch(/さびし|寂し|待って|まだ祈|連続|忘れ/);
  }
});
