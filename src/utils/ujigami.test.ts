import { findEnshrined, getKami, KAMI, KAMI_CHOICES } from '../constants/kami';
import { WORD_LENGTH } from '../constants/questions';
import { getVisitQuestion, TIE_STAGES } from '../constants/ujigami';
import { GameState, VisitRecord } from '../types';
import { parseGameState } from './gameStorage';
import { createInitialState } from './shrineGame';
import { chooseUjigami, countVisitDays, describeReading, getTale, getTie, listVisitWords, writeVisitWord } from './ujigami';

const DAY = 86400000;
const NOW = new Date(2026, 11, 20, 12).getTime();
const INARI = { shrineId: 'a', shrineName: '花園稲荷神社' };
const visit = (id: string, shrineId: string, days: number): VisitRecord => ({
  id,
  shrineId,
  shrineName: '花園稲荷神社',
  address: '東京都',
  timestamp: NOW - days * DAY
});
const withVisits = (...visits: VisitRecord[]): GameState => ({ ...createInitialState(), visits });

test('名前から、おもな神さまをお迎えする。見当であることを伝える', () => {
  const state = chooseUjigami(createInitialState(), INARI, NOW);
  expect(state.ujigami).toMatchObject({ ...INARI, kamiId: 'ukanomitama', since: NOW });
  expect(findEnshrined('a', '花園稲荷神社')[0]?.isKnown).toBe(false);
});

test('神さまだけを選び直しても、決めた日は変わらない。社を替えると変わる', () => {
  const first = chooseUjigami(createInitialState(), INARI, NOW);
  const other = chooseUjigami(first, INARI, NOW + DAY, { kamiId: 'amaterasu', kamiName: getKami('amaterasu').name });
  expect(other.ujigami).toMatchObject({ kamiId: 'amaterasu', kamiName: getKami('amaterasu').name, since: NOW });
  const moved = chooseUjigami(other, { shrineId: 'b', shrineName: '北野天満宮' }, NOW + DAY);
  expect(moved.ujigami).toMatchObject({ shrineId: 'b', kamiId: 'michizane', since: NOW + DAY });
});

test('慰霊の神社は選べず、保存データにあっても読まない', () => {
  const memorial = { shrineId: 'm', shrineName: '東京都護国神社' };
  expect(chooseUjigami(createInitialState(), memorial, NOW).ujigami).toBeNull();
  const saved = { ...createInitialState(), ujigami: { ...memorial, kamiId: 'ubusuna', kamiName: '土地の神さま', since: NOW } };
  expect(parseGameState(JSON.parse(JSON.stringify(saved)))?.ujigami).toBeNull();
});

test('参拝した日を数える。日が空いた参拝も数え、同じ日は1日', () => {
  const again = { ...visit('3', 'a', 3), timestamp: NOW - 3 * DAY + 1000 };
  expect(countVisitDays([visit('1', 'a', 400), visit('2', 'a', 3), again, visit('4', 'b', 1)], 'a')).toBe(2);
});

test('段階は、日数の境で進み、最後には次がない', () => {
  TIE_STAGES.forEach((stage, i) => {
    expect(getTie(stage.days).index).toBe(i);
    expect(getTie(Math.max(0, stage.days - 1)).index).toBe(Math.max(0, i - 1));
  });
  expect(getTie(0).next?.days).toBe(1);
  expect(getTie(999)).toMatchObject({ index: TIE_STAGES.length - 1, next: null });
});

test('社での呼び名が違うときは、だれの読みかを添える', () => {
  const { name, reading } = getKami('munakata');
  expect(describeReading(name, 'munakata')).toBe(reading);
  expect(describeReading('市杵島姫命', 'munakata')).toBe(`${name}（${reading}）`);
  expect(describeReading('明治天皇', 'hikari')).toBe('');
});

test('祈るたびに、違う話になる', () => {
  const kami = getKami('ukanomitama');
  expect(new Set([0, 1, 2].map(order => getTale(kami, order))).size).toBe(3);
  expect(getTale(kami, 3)).toBe(getTale(kami, 0));
});

test('神さまは重ならず、それぞれ名前と3つの話を持つ', () => {
  expect(new Set(KAMI.map(({ id }) => id)).size).toBe(KAMI.length);
  KAMI.forEach(({ name, title, tales }) => {
    expect(name && title).toBeTruthy();
    expect(new Set(tales.filter(Boolean)).size).toBe(3);
  });
  expect(KAMI_CHOICES.some(({ id }) => id === 'hikari')).toBe(false);
});

test('参拝の問いは、はじめてと2度目で変わり、続けて同じにならない', () => {
  const texts = Array.from({ length: 12 }, (_, i) => getVisitQuestion(i + 1, 'spring').text);
  texts.slice(1).forEach((text, i) => expect(text).not.toBe(texts[i]));
  expect(texts[0]).not.toMatch('前に');
});

test('参拝に残した言葉は、その参拝だけに付き、消せて、読み直しても残る', () => {
  const state = writeVisitWord(withVisits(visit('1', 'a', 9), visit('2', 'a', 1)), '2', ' ' + 'あ'.repeat(99), '問い');
  expect(state.visits[1]).toMatchObject({ question: '問い', word: 'あ'.repeat(WORD_LENGTH) });
  expect(listVisitWords(state.visits, 'a').map(({ id }) => id)).toEqual(['2']);
  expect(parseGameState(JSON.parse(JSON.stringify(state)))?.visits).toEqual(state.visits);
  expect(writeVisitWord(state, '2', '', '問い').visits[1]).toEqual(visit('2', 'a', 1));
});

test('前の版の保存データと、壊れた氏神さまでも開く', () => {
  const { ujigami: _, ...old } = withVisits(visit('1', 'a', 9));
  expect(parseGameState(old)?.ujigami).toBeNull();
  const broken = { ...old, ujigami: { ...INARI, kamiId: 'nobody', kamiName: 'x', since: NOW } };
  expect(parseGameState(broken)?.ujigami).toBeNull();
  expect(parseGameState(broken)?.visits).toHaveLength(1);
});
