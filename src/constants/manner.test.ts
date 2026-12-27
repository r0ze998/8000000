import { GameSettings } from '../types';
import { parseGameState } from '../utils/gameStorage';
import { createInitialState } from '../utils/shrineGame';
import { DEFAULT_OWN, getGestures, MANNER_OPTIONS, nameGestures } from './manner';

const settings = (extra: Partial<GameSettings> = {}): GameSettings => ({ ...createInitialState().settings, ...extra });
const nameOf = (extra?: Partial<GameSettings>, shrineName?: string) =>
  nameGestures(getGestures(settings(extra), shrineName ? { shrineName } : null));

test('はじめは二拝二拍手一拝で、四拍手の社を氏神さまにすると合わせる', () => {
  expect(nameOf()).toBe('二拝二拍手一拝');
  expect(nameOf({}, '花園稲荷神社')).toBe('二拝二拍手一拝');
  ['出雲大社', '出雲大社相模分祠', '宇佐神宮', '彌彦神社', '弥彦神社'].forEach(name => expect(nameOf({}, name)).toBe('二拝四拍手一拝'));
  expect(nameOf({ manner: 'two' }, '出雲大社')).toBe('二拝二拍手一拝');
});

test('どの選び方にも、手を合わせる所作がある', () => {
  MANNER_OPTIONS.forEach(({ value }) => {
    expect(getGestures(settings({ manner: value }), null).some(gesture => gesture !== 'bow')).toBe(true);
  });
  expect(getGestures(settings({ manner: 'hush' }), null)).toEqual(['bow', 'bow', 'hush', 'hush', 'bow']);
  expect(getGestures(settings({ manner: 'palms' }), null)).toEqual(['palms', 'bow']);
});

test('自分で決めた回数になる。拍手を0にすると合掌になる', () => {
  expect(nameOf({ manner: 'own', ownManner: { bows: 3, claps: 8, lastBows: 2, isHushed: false } })).toBe('三拝八拍手二拝');
  expect(nameOf({ manner: 'own', ownManner: { bows: 0, claps: 0, lastBows: 0, isHushed: false } })).toBe('合掌');
});

test('前の版の記録は自動になり、壊れた値は範囲に収まる', () => {
  const load = (value: unknown) => parseGameState({ ...createInitialState(), settings: value })?.settings;
  expect(load({ sound: false, sky: 'day' })).toEqual({ sound: false, sky: 'day', manner: 'auto', ownManner: DEFAULT_OWN, showAvatar: true, haptics: true });
  expect(load({ manner: 'x', ownManner: { bows: -4, claps: 99, lastBows: 'a', isHushed: 1 } })).toMatchObject({
    manner: 'auto',
    ownManner: { bows: 0, claps: 8, lastBows: 1, isHushed: false }
  });
});
