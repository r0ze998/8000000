import { GUEST_LINES, GUEST_PAIRS } from '../constants/guestLines';
import { FAMILIAR_DAYS, getGuest, getGuestShrines, Guest, GUESTS } from '../constants/guests';
import { PARTS } from '../constants/shrineParts';
import { toYashiroId } from '../constants/greatShrines';
import { isKnownFeature } from '../scene/shrineFeatures';
import { GameState, GuestId, PartId, PlacedPart } from '../types';
import { parseGameState } from './gameStorage';
import { describeGuest, describeTime, findReady, getFavorite, getGuestCapacity, getGuestMood, getPresentGuests, getRecipe, isFamiliar, isFirstMeeting, meetGuests, PresentGuest } from './guests';
import { createInitialState } from './shrineGame';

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

test('来客帳のない前の記録も読め、壊れた行だけを落とす', () => {
  const { guests, ...old } = createInitialState();
  expect(guests).toEqual({});
  expect(parseGameState(old)?.guests).toEqual({});
  const record = { first: 1, last: 2, days: 2 };
  expect(
    parseGameState({ ...old, guests: { 'guest-cat': record, 'guest-x': record, 'guest-owl': { days: 1 }, 'guest-duck': { ...record, days: 0 } } })?.guests
  ).toEqual({ 'guest-cat': record });
});

describe('来る置き方', () => {
  const crane: Array<[number, number, PartId]> = [[1, 0, 'pine-2'], [1, 1, 'water-1']];

  test('そろえた一手でだけ知らせ、離して置いたときと、もうそろっているときは知らせない', () => {
    const lone = put([1, 0, 'cedar-1']);
    const near = put([1, 0, 'cedar-1'], [2, 1, 'lantern-stone']);
    expect(findReady([], lone)).toEqual([]);
    expect(findReady(lone, near)).toEqual([{ id: 'guest-tanuki', cells: [{ x: 1, y: 0 }, { x: 2, y: 1 }] }]);
    expect(findReady(lone, put([1, 0, 'cedar-1'], [3, 0, 'lantern-stone']))).toEqual([]);
    expect(findReady(near, [...near, ...put([0, 1, 'lantern-stone'])])).toEqual([]);
    // 季節と時刻が合わなくても、場所が整えば知らせる
    expect(findReady([], put([1, 0, 'bamboo-1'])).map(({ id }) => id)).toEqual(['guest-sparrow']);
  });

  test('祈って増えた枠には、まだ会っていない相手が先に来て、会っても帰らない', () => {
    const known: GuestId[] = ['guest-cat', 'guest-sparrow', 'guest-squirrel', 'guest-duck', 'guest-redstart'];
    for (let day = 2; day <= 28; day += 1) {
      let state = withParts(...crane, [0, 1, 'path-1'], [-1, 0, 'bamboo-1'], [0, 2, 'torii-1']);
      state = pray(meetGuests(state, known, at(1, 1)), 180, at(1, day, 9));
      const seen = ids(state, at(1, day, 9));
      expect(seen).toHaveLength(2);
      expect(seen).toContain('guest-crane');
      state = meetGuests(state, seen, at(1, day, 9));
      expect(ids(state, at(1, day, 15))).toEqual(seen);
    }
  });

  test('はじめに持つ物だけで、冬の朝と昼に2種、木を2本並べれば夜にも2種来る', () => {
    const met = (hour: number, ...items: Array<[number, number, PartId]>) =>
      new Set(Array.from({ length: 28 }, (_, i) => ids(withParts([0, 1, 'path-1'], [0, 2, 'torii-1'], ...items), at(1, i + 1, hour))).flat());
    expect(met(7)).toEqual(new Set(['guest-cat', 'guest-redstart']));
    expect(met(22, [1, 1, 'sakura-1'], [1, 2, 'maple-1'])).toEqual(new Set(['guest-cat', 'guest-musasabi']));
    // 1本だけや、竹のそばでは飛び移れない
    expect(met(22, [1, 1, 'sakura-1'], [1, 2, 'bamboo-1'])).toEqual(new Set(['guest-cat']));
  });

  test('季節と時刻を、手がかりの言葉と同じ言い方にする', () => {
    expect(describeTime({})).toBe('いつでも');
    GUESTS.filter(guest => !guest.feature && (guest.seasons || guest.hours)).forEach(guest => expect(guest.hint).toContain(describeTime(guest)));
  });

  test('手がかりに、置いてある物と手もとの物を見せる', () => {
    const now = at(1, 10, 9);
    const recipe = (items: Array<[number, number, PartId]>, inventory: GameState['inventory'], id: GuestId = 'guest-crane') =>
      getRecipe({ ...withParts(...items), inventory }, getGuest(id), now);
    expect(recipe([], {})?.parts).toEqual([
      { partId: 'pine-2', name: '松の大木', isPlaced: false, owned: null },
      { partId: 'water-1', name: '水辺', isPlaced: false, owned: null }
    ]);
    expect(recipe([[1, 0, 'pine-2']], { 'water-1': 1 })).toMatchObject({ isReady: false, isNow: true, parts: [{ isPlaced: true }, { owned: 'water-1' }] });
    expect(recipe([[1, 0, 'pine-2'], [4, 0, 'water-1']], {})).toMatchObject({ isReady: false, parts: [{ isPlaced: true }, { isPlaced: true }] });
    expect(recipe(crane, {})).toMatchObject({ isReady: true });
    // 同じ木を2本使う相手では、1本を2度数えない
    expect(recipe([[1, 0, 'pine-1']], { 'sakura-1': 1 }, 'guest-musasabi')?.parts).toEqual([
      { partId: 'pine-1', name: '木', isPlaced: true, owned: null },
      { partId: 'sakura-1', name: '木', isPlaced: false, owned: 'sakura-1' }
    ]);
    expect(recipe([], {}, 'guest-tanuki')?.parts.map(({ name }) => name)).toEqual(['杉', '提灯か石灯籠']);
    expect(recipe([], {}, 'guest-deer')).toBeNull();
  });
});

describe('来客の様子', () => {
  const cat = [{ id: 'guest-cat' as GuestId, x: 1, y: 0 }];
  const met = (state: ReturnType<typeof put>, id: GuestId, days: number) => ({ guests: { [id]: { first: at(1, 1), last: at(1, 9), days } }, placed: state });
  const withRecord = (placed: PlacedPart[], id: GuestId, days: number): GameState => ({ ...createInitialState(), ...met(placed, id, days) });

  test('どの来客にも、ひとことと好きなものがあり、好きなものは来る条件と重ならない', () => {
    GUESTS.forEach(({ id, at: homes, beside = [] }) => {
      const { usual, when, close, fond } = GUEST_LINES[id];
      [usual, when.text, close, fond.text].forEach(text => expect(text.length).toBeLessThanOrEqual(24));
      expect(PARTS.some(part => part.id === fond.part)).toBe(true);
      expect([...homes, ...beside]).not.toContain(fond.part);
    });
  });

  test('その季節や時刻のひとことは、来る季節と時刻の中にある', () => {
    const overlaps = (own?: string[], line?: string[]) => !own || !line || line.some(item => own.includes(item));
    const wrong = GUESTS.filter(({ id, seasons, hours }) => !overlaps(seasons, GUEST_LINES[id].when.seasons) || !overlaps(hours, GUEST_LINES[id].when.hours));
    expect(wrong).toEqual([]);
  });

  test('はじめて会った日は紹介を、好きなもののそばではその様子を見せる', () => {
    const now = at(1, 10);
    const path = put([1, 0, 'path-1']);
    expect(describeGuest({ ...createInitialState(), placed: path }, 'guest-cat', cat, now)).toBe(getGuest('guest-cat').note);
    const beside = [...path, ...put([2, 1, 'rock-1'])];
    expect(describeGuest(withRecord(beside, 'guest-cat', 2), 'guest-cat', cat, now)).toBe(GUEST_LINES['guest-cat'].fond.text);
    const apart = [...path, ...put([3, 0, 'rock-1'])];
    expect(describeGuest(withRecord(apart, 'guest-cat', 2), 'guest-cat', cat, now)).not.toBe(GUEST_LINES['guest-cat'].fond.text);
  });

  test('なじみになるまで、なじみのひとことは出ない。その間も、日によって替わる', () => {
    const lines = (days: number) => new Set(Array.from({ length: 40 }, (_, i) => describeGuest(withRecord([], 'guest-cat', days), 'guest-cat', cat, at(2, 1 + i))));
    expect(lines(2).has(GUEST_LINES['guest-cat'].close)).toBe(false);
    expect(lines(2).size).toBe(2);
    expect(lines(8).has(GUEST_LINES['guest-cat'].close)).toBe(true);
  });

  test('縁のある組がそろうと、どちらも同じ様子を見せる', () => {
    const both: PresentGuest[] = [...cat, { id: 'guest-sparrow', x: 2, y: 0 }];
    const record = { first: at(1, 1), last: at(1, 9), days: 2 };
    const state = { ...createInitialState(), guests: { 'guest-cat': record, 'guest-sparrow': record } };
    const [a, b] = both.map(({ id }) => describeGuest(state, id, both, at(1, 10)));
    expect(a).toBe(b);
    GUEST_PAIRS.forEach(({ ids }) => {
      const [one, other] = ids.map(getGuest) as [Guest, Guest];
      const shares = (x?: string[], y?: string[]) => !x || !y || x.some(item => y.includes(item));
      expect(shares(one.seasons, other.seasons) && shares(one.hours, other.hours)).toBe(true);
    });
  });

  test('好きなものは、なじみになってから分かる', () => {
    expect(getFavorite(withRecord([], 'guest-cat', FAMILIAR_DAYS - 1), 'guest-cat')).toBeNull();
    expect(getFavorite(withRecord(put([0, 2, 'rock-1']), 'guest-cat', FAMILIAR_DAYS), 'guest-cat')).toMatchObject({ name: '庭石', isPlaced: true });
  });

  test('隣の木を、飛び移る先として返す', () => {
    const placed = put([2, 1, 'cedar-1'], [2, 2, 'maple-1']);
    expect(getGuestMood({ ...createInitialState(), placed }, { id: 'guest-musasabi', x: 2, y: 1 }).mate).toEqual({ x: 2, y: 2 });
  });
});
