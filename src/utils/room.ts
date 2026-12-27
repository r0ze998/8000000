// 社の中のしつらえ。品は、祈りと参拝と来客の通算で届く。使っても減らない

import { getRoomItem, listPlaceItems, ROOM_ITEMS, ROOM_PLACES, RoomItem, RoomNeed } from '../constants/room';
import { GameState, RoomItemId, RoomPlace } from '../types';
import { countPrayedDays, countRewardedShrines } from './shrineGame';

const COUNTERS: Record<string, (state: GameState) => number> = {
  days: countPrayedDays,
  shrines: countRewardedShrines,
  guests: state => Object.keys(state.guests).length
};

const count = (state: GameState, need: RoomNeed): { rest: number; kind: keyof typeof COUNTERS } => {
  const [kind, goal] = Object.entries(need)[0] as [string, number];
  return { kind, rest: Math.max(0, goal - (COUNTERS[kind] as (state: GameState) => number)(state)) };
};

export const hasRoomItem = (state: GameState, item: RoomItem): boolean => !item.need || count(state, item.need).rest === 0;

export const listRoomItems = (state: GameState): RoomItem[] => ROOM_ITEMS.filter(item => hasRoomItem(state, item));

/** 届いたのに、まだ社の中で見ていない品 */
export const listNewRoomItems = (state: GameState): RoomItem[] =>
  listRoomItems(state).filter(({ id, need }) => need && !state.room.seen.includes(id));

/** あと days 日のうちに、手を合わせると届く品。近い順 */
export const listUpcomingRoomItems = (state: GameState, days: number): Array<{ item: RoomItem; rest: number }> =>
  ROOM_ITEMS.flatMap(item => {
    const next = item.need && count(state, item.need);
    return next && next.kind === 'days' && next.rest > 0 && next.rest <= days ? [{ item, rest: next.rest }] : [];
  }).sort((a, b) => a.rest - b.rest);

/** 前の状態から後の状態の間に届いた品 */
export const findArrivedItems = (before: GameState, after: GameState): RoomItemId[] =>
  ROOM_ITEMS.filter(item => !hasRoomItem(before, item) && hasRoomItem(after, item)).map(({ id }) => id);

/** 届くまでの道のりを、0〜1で */
export const getRoomProgress = (state: GameState, item: RoomItem): number => {
  if (!item.need) return 1;
  const [, goal] = Object.entries(item.need)[0] as [string, number];
  return (goal - count(state, item.need).rest) / goal;
};

/** 届くまでの道のり。もう届いていれば空 */
export const describeRoomNeed = (state: GameState, item: RoomItem): string => {
  if (!item.need || hasRoomItem(state, item)) return '';
  const { kind, rest } = count(state, item.need);
  if (kind === 'days') return `あと${rest}日、手を合わせると届きます`;
  if (kind === 'shrines') return `あと${rest}社の参拝で届きます`;
  return `来客帳にあと${rest}組で届きます`;
};

/** その所に、いま置いてある品。まだ届いていない品は置けない */
export const getRoomChoice = (state: GameState, place: RoomPlace): RoomItemId | null => {
  const chosen = state.room.items[place];
  if (chosen === 'none') return null;
  if (chosen && hasRoomItem(state, getRoomItem(chosen))) return chosen;
  return listPlaceItems(place).find(item => !item.need)?.id ?? null;
};

export const listRoomChoices = (state: GameState): Array<{ place: RoomPlace; id: RoomItemId }> =>
  ROOM_PLACES.flatMap(({ id: place }) => {
    const id = getRoomChoice(state, place);
    return id ? [{ place, id }] : [];
  });

/** 品を置く。null なら片付ける */
export const arrangeRoom = (state: GameState, place: RoomPlace, id: RoomItemId | null): GameState => {
  if (getRoomChoice(state, place) === id) return state;
  if (id) {
    const item = getRoomItem(id);
    if (item.place !== place || !hasRoomItem(state, item)) return state;
  } else if (place === 'wall') {
    return state;
  }
  return { ...state, room: { ...state.room, items: { ...state.room.items, [place]: id ?? 'none' } } };
};

/** 届いた品を見た */
export const seeRoomItems = (state: GameState, place: RoomPlace): GameState => {
  const fresh = listNewRoomItems(state).filter(item => item.place === place);
  return fresh.length ? { ...state, room: { ...state.room, seen: [...state.room.seen, ...fresh.map(({ id }) => id)] } } : state;
};
