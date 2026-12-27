import { getFind, parseFind, toFindId } from '../constants/finds';
import { GUESTS } from '../constants/guests';
import { GameState, GuestId, PartId } from '../types';
import { getPhotoTitle, listMissedTurns, MAX_TRACES, openPhoto, pickTrace, returnHome } from './away';
import { parseGameState } from './gameStorage';
import { getPresentGuests, meetGuests } from './guests';
import { createInitialState, foundShrine } from './shrineGame';

const at = (month: number, day: number, hour = 12) => new Date(2026, month - 1, day, hour).getTime();
const PARTS: Array<[number, number, PartId]> = [
  [1, 0, 'bamboo-1'], [0, 1, 'path-1'], [1, 1, 'lantern-stone'], [-1, 0, 'pine-1'], [-1, 1, 'water-1'], [0, -1, 'cedar-1'], [1, -1, 'lantern-1']
];
const home = (seenAt: number, met: GuestId[] = []): GameState => {
  const state = { ...createInitialState(), placed: PARTS.map(([x, y, partId]) => ({ x, y, partId, rotation: 0 as const })) };
  return returnHome(meetGuests(state, met, seenAt), seenAt);
};
const reload = (state: GameState) => parseGameState(JSON.parse(JSON.stringify(state)));

describe('留守の間', () => {
  test('まるごと過ぎた時間帯だけを数え、14日より前にはさかのぼらない', () => {
    expect(listMissedTurns(at(1, 10, 21), at(1, 10, 23))).toEqual([]);
    expect(listMissedTurns(at(1, 10, 7), at(1, 10, 12))).toEqual([]);
    expect(listMissedTurns(at(1, 10, 21), at(1, 11, 21)).map(time => new Date(time).getHours())).toEqual([0, 5, 8, 16]);
    expect(listMissedTurns(at(1, 1), at(6, 1)).length).toBeLessThanOrEqual(5 * 15);
  });

  test('はじめて開いたときと、同じ時間帯に開き直したときは、何も起きない', () => {
    const state = home(at(1, 10, 21));
    expect(state.away).toEqual({ seenAt: at(1, 10, 21), traces: [] });
    expect(returnHome(state, at(1, 10, 23))).toBe(state);
  });

  test('跡を残すのは、そのとき本当に来ていた相手だけ', () => {
    for (let day = 11; day < 25; day += 1) {
      const state = returnHome(home(at(1, 10, 21)), at(1, day, 12));
      expect(state.away.traces.length).toBeLessThanOrEqual(MAX_TRACES);
      state.away.traces.forEach(({ guestId, at: time, x, y }) => {
        expect(getPresentGuests(state, time)).toContainEqual({ id: guestId, x, y });
      });
    }
  });

  test('会っていない相手の跡を先に残し、写真には撮らない', () => {
    const state = returnHome(home(at(1, 10, 21), ['guest-cat', 'guest-sparrow']), at(1, 20));
    expect(state.away.traces).toHaveLength(MAX_TRACES);
    expect(state.away.traces.every(({ guestId }) => !state.guests[guestId])).toBe(true);
    expect(['guest-cat', 'guest-sparrow']).toContain(state.photos[0]?.guestId);
    expect(returnHome(home(at(1, 10, 21)), at(1, 20)).photos).toEqual([]);
  });

  test('1週間空けて帰ると、写真が必ず1枚ある。1度に2枚はない', () => {
    let state = home(at(1, 1, 21), GUESTS.map(({ id }) => id));
    for (let week = 1; week <= 12; week += 1) {
      state = returnHome(state, new Date(2026, 0, 1 + week * 8, 12).getTime());
      expect(state.photos).toHaveLength(week);
    }
    // 同じ相手でも、写り方が偏らない
    expect(new Set(state.photos.map(({ guestId, pose }) => `${guestId}/${pose}`)).size).toBeGreaterThan(9);
    state.photos.forEach(photo => expect(getPhotoTitle(photo)).toBeTruthy());
    expect(reload(state)?.photos).toEqual(state.photos);
  });

  test('拾うと来客帳に残り、置ける部品は増えない', () => {
    const state = returnHome(home(at(1, 10, 21)), at(1, 12));
    const { guestId } = state.away.traces[0]!;
    const picked = pickTrace(state, guestId, at(1, 12, 13));
    expect(picked.finds).toEqual({ [guestId]: at(1, 12, 13) });
    expect(picked.away.traces).toHaveLength(state.away.traces.length - 1);
    expect(picked.inventory).toBe(state.inventory);
    expect(pickTrace(picked, guestId, at(1, 13))).toBe(picked);
  });

  test('写真を開くと、開いた印がつく', () => {
    const state = returnHome(home(at(1, 1, 21), ['guest-cat']), at(1, 20));
    const opened = openPhoto(state, state.photos[0]!.id);
    expect(opened.photos[0]?.isOpened).toBe(true);
    expect(openPhoto(opened, state.photos[0]!.id)).toBe(opened);
  });

  test('時計が戻されても、記録は壊れない', () => {
    const state = returnHome(home(at(3, 1)), at(1, 1));
    expect(state.away).toEqual({ seenAt: at(1, 1), traces: [] });
  });

  test('どの生きものにも、残すものがある', () => {
    GUESTS.forEach(({ id }) => {
      expect(getFind(id).name).toBeTruthy();
      expect(parseFind(toFindId(id))).toBe(id);
    });
    expect(parseFind('guest-cat')).toBeNull();
  });

  test('前の版の記録と、壊れた項目を読める', () => {
    const { away, finds, photos, ...old } = home(at(1, 1));
    expect(reload(old as GameState)).toMatchObject({ away: { seenAt: null, traces: [] }, finds: {}, photos: [] });
    const broken = { ...old, away: { seenAt: 'x', traces: [{ guestId: 'guest-x' }] }, finds: { 'guest-cat': 5, 'guest-x': 5 }, photos: [{ id: 'a' }] };
    expect(reload(broken as never)).toMatchObject({ away: { seenAt: null, traces: [] }, finds: { 'guest-cat': 5 }, photos: [] });
  });
});

describe('はじめの数日', () => {
  const START = [6, 9, 12, 17, 22];

  test.each(START)('%i時にひらいた神社では、3日目までに来客の跡か写真が残る', hour => {
    for (let day = 1; day <= 28; day += 3) {
      const opened = at(5, day, hour);
      const founded = foundShrine(createInitialState(), opened, 8);
      if (!founded) throw new Error('ひらけませんでした');
      let state = returnHome(founded.state, opened);
      state = returnHome(state, at(5, day + 1, 12));
      state = returnHome(state, at(5, day + 2, 12));
      expect(state.away.traces.length + state.photos.length).toBeGreaterThan(0);
    }
  });

  test('何も置いていなくても、次の日には猫が様子を見にくる。ほかの来客を知ったあとは来ない', () => {
    const prayed = { ...createInitialState(), prayers: [{ id: 'p', prayerType: 'gratitude', duration: 60, timestamp: at(5, 1) }] };
    expect(getPresentGuests(prayed, at(5, 1, 13))).toEqual([]);
    expect(getPresentGuests(prayed, at(5, 2))).toEqual([{ id: 'guest-cat', x: 0, y: 1 }]);
    expect(getPresentGuests(meetGuests(prayed, ['guest-sparrow'], at(5, 1)), at(5, 2))).toEqual([]);
    expect(getPresentGuests(createInitialState(), at(5, 2))).toEqual([]);
  });

  test('置いた物の無い所に残された跡も、読み直しても消えない', () => {
    const prayed = { ...createInitialState(), prayers: [{ id: 'p', prayerType: 'gratitude', duration: 60, timestamp: at(5, 1) }] };
    let state = returnHome(prayed, at(5, 1, 13));
    for (let day = 2; day < 12 && !state.away.traces.length; day += 1) state = returnHome(state, at(5, day));
    expect(state.away.traces[0]).toMatchObject({ guestId: 'guest-cat' });
    expect(reload(state)?.away).toEqual(state.away);
  });
});
