import { getRoomItem, listPlaceItems, ROOM_ITEMS, ROOM_PLACES } from '../constants/room';
import { GameState, PrayerRecord, VisitRecord } from '../types';
import { parseGameState } from './gameStorage';
import { arrangeRoom, describeRoomNeed, findArrivedItems, getRoomChoice, getRoomProgress, hasRoomItem, listNewRoomItems, listRoomChoices, listUpcomingRoomItems, seeRoomItems } from './room';
import { createInitialState } from './shrineGame';

const DAY = 86400000;
const START = new Date(2026, 0, 1, 12).getTime();
const pray = (days: number): PrayerRecord[] =>
  Array.from({ length: days }, (_, i) => ({ id: `p${i}`, prayerType: 'gratitude', duration: 90, timestamp: START + i * DAY }));
const visit = (count: number, shrineName = '日枝神社'): VisitRecord[] =>
  Array.from({ length: count }, (_, i) => ({ id: `v${i}`, shrineId: `s${i}`, shrineName, address: '', timestamp: START }));
const create = (days = 0, visits: VisitRecord[] = []): GameState => ({ ...createInitialState(), prayers: pray(days), visits });

describe('社の中', () => {
  test('品の番号は重ならず、どの所にも品がある', () => {
    expect(new Set(ROOM_ITEMS.map(({ id }) => id)).size).toBe(ROOM_ITEMS.length);
    ROOM_PLACES.forEach(({ id }) => expect(listPlaceItems(id).length).toBeGreaterThan(1));
  });

  test('はじめから、6つの所が整っている', () => {
    expect(listRoomChoices(create()).map(({ id }) => id)).toEqual(['rice', 'dish', 'sakaki', 'round', 'rope', 'plain']);
    expect(listNewRoomItems(create())).toEqual([]);
  });

  test('手を合わせた日の通算で届き、同じ日の分は重ねて数えない', () => {
    const candle = getRoomItem('candle');
    expect(hasRoomItem(create(2), candle)).toBe(false);
    expect(describeRoomNeed(create(2), candle)).toBe('あと1日、手を合わせると届きます');
    expect(hasRoomItem(create(3), candle)).toBe(true);
    expect(hasRoomItem({ ...create(2), visits: visit(5) }, candle)).toBe(false);
    expect(findArrivedItems(create(2), create(3))).toEqual(['candle']);
    expect(listUpcomingRoomItems(create(2), 3).map(({ item, rest }) => [item.id, rest])).toEqual([['candle', 1], ['screen', 3]]);
  });

  test('慰霊の神社は、社の数に入れない', () => {
    const sake = getRoomItem('sake');
    expect(hasRoomItem(create(0, visit(4)), sake)).toBe(true);
    expect(hasRoomItem(create(0, visit(4, '東京都護国神社')), sake)).toBe(false);
  });

  test('届いた品だけを、合う所に置ける。片付けても無くならない', () => {
    const state = create(3);
    expect(arrangeRoom(state, 'light', 'bonbori')).toBe(state);
    expect(arrangeRoom(state, 'offering', 'candle')).toBe(state);
    expect(arrangeRoom(state, 'wall', null)).toBe(state);
    const lit = arrangeRoom(state, 'light', 'candle');
    expect(getRoomChoice(lit, 'light')).toBe('candle');
    const empty = arrangeRoom(lit, 'light', null);
    expect(getRoomChoice(empty, 'light')).toBeNull();
    expect(getRoomChoice(arrangeRoom(empty, 'light', 'candle'), 'light')).toBe('candle');
  });

  test('届いた印は、その所を見ると消える', () => {
    const state = create(5);
    expect(listNewRoomItems(state).map(({ id }) => id)).toEqual(['candle', 'screen']);
    const seen = seeRoomItems(state, 'light');
    expect(listNewRoomItems(seen).map(({ id }) => id)).toEqual(['screen']);
    expect(seeRoomItems(seen, 'light')).toBe(seen);
  });

  test('前の版の記録には、はじめのしつらえを補う。壊れた分だけを落とす', () => {
    const { room, ...old } = create(3);
    expect(room.seen).toEqual([]);
    expect(parseGameState(JSON.parse(JSON.stringify(old)))?.room).toEqual({ items: {}, seen: [] });
    const broken = { ...old, room: { items: { light: 'candle', offering: 'candle', wall: 'none', seat: 'none', roof: 'rice', left: 3 }, seen: ['candle', 'candle', 'nothing'] } };
    expect(parseGameState(JSON.parse(JSON.stringify(broken)))?.room).toEqual({ items: { light: 'candle', seat: 'none' }, seen: ['candle'] });
  });
});

test('届くまでの道のりは、0から1の間で増え、届くと1になる', () => {
  const gold = getRoomItem('candle');
  expect([0, 1, 2, 3, 9].map(days => Number(getRoomProgress(create(days), gold).toFixed(2)))).toEqual([0, 0.33, 0.67, 1, 1]);
  expect(getRoomProgress(create(), getRoomItem('plain'))).toBe(1);
});
