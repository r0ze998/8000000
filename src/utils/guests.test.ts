import { FAMILIAR_DAYS, getGuestShrines, GUESTS } from '../constants/guests';
import { toYashiroId } from '../constants/greatShrines';
import { GREAT_TREE_COST } from '../constants/shrineParts';
import { isKnownFeature } from '../scene/shrineFeatures';
import { GameState, GuestId, PartId, PlacedPart } from '../types';
import { parseGameState } from './gameStorage';
import { getGuestCapacity, getPresentGuests, isFamiliar, isFirstMeeting, meetGuests } from './guests';
import { createInitialState, joinTrees } from './shrineGame';

const at = (month: number, day: number, hour = 12) => new Date(2026, month - 1, day, hour).getTime();
const put = (...items: Array<[number, number, PartId]>): PlacedPart[] =>
  items.map(([x, y, partId]) => ({ x, y, partId, rotation: 0 }));
const withParts = (...items: Array<[number, number, PartId]>): GameState => ({ ...createInitialState(), placed: put(...items) });
const pray = (state: GameState, duration: number, timestamp: number): GameState => ({
  ...state,
  prayers: [...state.prayers, { id: `p${timestamp}`, prayerType: 'gratitude', duration, timestamp }]
});
const ids = (state: GameState, now: number) => getPresentGuests(state, now).map(guest => guest.id);

describe('来客', () => {
  test('何も置いていなければ、誰も来ない', () => {
    expect(getPresentGuests(createInitialState(), at(4, 1))).toEqual([]);
  });

  test('はじめに持つ敷石だけで、時刻も季節も問わず猫が来る', () => {
    [1, 5, 8, 11].forEach(month => [6, 12, 17, 22].forEach(hour => expect(ids(withParts([0, 1, 'path-1']), at(month, 3, hour))).toEqual(['guest-cat'])));
  });

  test('時刻と季節が合うときだけ来る', () => {
    const bamboo = withParts([1, 0, 'bamboo-1']);
    expect(getPresentGuests(bamboo, at(1, 10))).toEqual([{ id: 'guest-sparrow', x: 1, y: 0 }]);
    expect(ids(bamboo, at(1, 10, 22))).toEqual([]);
    const sakura = withParts([1, 0, 'sakura-1']);
    expect(ids(sakura, at(4, 10))).toEqual(['guest-mejiro']);
    expect(ids(sakura, at(10, 10))).toEqual([]);
  });

  test('隣に置くと来るものは、離すと来ない', () => {
    expect(ids(withParts([1, 0, 'cedar-1'], [2, 1, 'lantern-stone']), at(1, 10, 22))).toEqual(['guest-tanuki']);
    expect(ids(withParts([1, 0, 'cedar-1'], [3, 0, 'lantern-stone']), at(1, 10, 22))).toEqual([]);
  });

  test('その日に祈ると1組、合わせて10分でもう1組増える', () => {
    const now = at(1, 10, 15);
    let state = withParts([1, 0, 'bamboo-1'], [0, 1, 'path-1'], [1, 1, 'lantern-stone'], [-1, 0, 'pine-1'], [-1, 1, 'water-1']);
    state = pray(state, 1800, at(1, 9));
    expect(getGuestCapacity(state, now)).toBe(1);
    const alone = ids(state, now);
    state = pray(state, 300, at(1, 10, 8));
    expect(ids(state, now)).toHaveLength(2);
    // 先に来ていた相手は帰らない
    expect(ids(state, now)).toEqual(expect.arrayContaining(alone));
    state = pray(state, 300, at(1, 10, 9));
    expect(ids(state, now)).toHaveLength(3);
  });

  test('開き直しても同じで、日が変わると入れ替わる', () => {
    const state = withParts([1, 0, 'bamboo-1'], [0, 1, 'path-1'], [1, 1, 'lantern-stone'], [-1, 0, 'pine-1'], [-1, 1, 'water-1']);
    expect(getPresentGuests(state, at(1, 10, 13))).toEqual(getPresentGuests(state, at(1, 10, 14)));
    const seen = new Set(Array.from({ length: 30 }, (_, i) => ids(state, at(1, i + 1))[0]));
    expect(seen.size).toBe(4);
  });

  test('会った日を数え、同じ日は1回にする', () => {
    let state = meetGuests(createInitialState(), ['guest-cat'], at(1, 1));
    expect(isFirstMeeting(state.guests['guest-cat'], at(1, 1, 20))).toBe(true);
    expect(meetGuests(state, ['guest-cat'], at(1, 1, 20))).toBe(state);
    for (let day = 2; day <= FAMILIAR_DAYS; day += 1) state = meetGuests(state, ['guest-cat'], at(1, day));
    expect(state.guests['guest-cat']).toEqual({ first: at(1, 1), last: at(1, FAMILIAR_DAYS), days: FAMILIAR_DAYS });
    expect(isFamiliar(state.guests['guest-cat'])).toBe(true);
    expect(isFirstMeeting(state.guests['guest-cat'], at(1, FAMILIAR_DAYS))).toBe(false);
  });

  test('すべての相手に、1年のどこかで会える', () => {
    const met = new Set<GuestId>();
    GUESTS.forEach(guest => {
      const home = guest.feature ? toYashiroId(getGuestShrines(guest.id)[0] as never) : (guest.at[0] as PartId);
      const state = withParts([1, 0, home], [1, 1, guest.beside?.[0] ?? 'torii-1']);
      for (let month = 1; month <= 12; month += 1) {
        for (let day = 1; day <= 28; day += 3) [6, 12, 17, 22].forEach(hour => ids(state, at(month, day, hour)).forEach(id => met.add(id)));
      }
    });
    expect(met.size).toBe(GUESTS.length);
  });

  test('神使には、姿とゆかりの社がある', () => {
    GUESTS.filter(guest => guest.feature).forEach(guest => {
      expect(isKnownFeature(guest.feature as string)).toBe(true);
      expect(getGuestShrines(guest.id).length).toBeGreaterThan(0);
    });
  });
});

test('同じ木を寄せると大木になり、足りなければ変わらない', () => {
  const state = { ...createInitialState(), inventory: { 'sakura-1': GREAT_TREE_COST + 1 } };
  const joined = joinTrees(state, 'sakura-1');
  expect(joined.inventory).toEqual({ 'sakura-1': 1, 'sakura-2': 1 });
  expect(joinTrees(joined, 'sakura-1')).toBe(joined);
  expect(joinTrees({ ...state, inventory: { 'path-1': 9 } }, 'path-1').inventory).toEqual({ 'path-1': 9 });
});

test('来客帳のない前の記録も読め、壊れた行だけを落とす', () => {
  const { guests, ...old } = createInitialState();
  expect(guests).toEqual({});
  expect(parseGameState(old)?.guests).toEqual({});
  const record = { first: 1, last: 2, days: 2 };
  expect(
    parseGameState({ ...old, guests: { 'guest-cat': record, 'guest-x': record, 'guest-owl': { days: 1 }, 'guest-duck': { ...record, days: 0 } } })?.guests
  ).toEqual({ 'guest-cat': record });
});
