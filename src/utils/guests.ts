// 境内の来客を決める規則。画面にも保存にも触れない
// 乱数を使わず、日付と時間帯と境内の姿だけから決めるので、開き直しても同じ顔ぶれになる

import { FAMILIAR_DAYS, getGuestShrines, Guest, GUESTS, LONG_PRAYER } from '../constants/guests';
import { toYashiroId } from '../constants/greatShrines';
import { GameState, GuestId, GuestRecord, PartId, PlacedPart } from '../types';
import { getSeason, getSky } from './skyUtils';
import { dayKey } from './shrineGame';

/** 来客と、そばに立つ部品のマス */
export interface PresentGuest {
  id: GuestId;
  x: number;
  y: number;
}

const hash = (text: string): number => {
  let value = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    value = Math.imul(value ^ text.charCodeAt(i), 16777619);
  }
  // 1文字違いでも並びが大きく変わるようにかき混ぜる
  value ^= value >>> 15;
  value = Math.imul(value, 2246822507);
  value ^= value >>> 13;
  return value >>> 0;
};

/** その来客が立てる場所。置き方が合わなければ空 */
const findSpots = (guest: Guest, placed: PlacedPart[]): PlacedPart[] => {
  const homes: PartId[] = guest.feature ? getGuestShrines(guest.id).map(toYashiroId) : guest.at;
  const { beside } = guest;
  return placed.filter(
    item =>
      homes.includes(item.partId) &&
      (!beside ||
        placed.some(
          other =>
            other !== item &&
            beside.includes(other.partId) &&
            Math.abs(other.x - item.x) <= 1 &&
            Math.abs(other.y - item.y) <= 1
        ))
  );
};

/** 同時に来る数。祈った日と、長く祈った日に増える */
export const getGuestCapacity = (state: GameState, now: number): number => {
  const prayed = state.prayers
    .filter(prayer => dayKey(prayer.timestamp) === dayKey(now))
    .reduce((sum, prayer) => sum + prayer.duration, 0);
  return 1 + (prayed > 0 ? 1 : 0) + (prayed >= LONG_PRAYER ? 1 : 0);
};

/** いま境内にいる来客。朝・昼・夕・夜と、日付が変わるごとに入れ替わる */
export const getPresentGuests = (state: GameState, now: number): PresentGuest[] => {
  const date = new Date(now);
  const season = getSeason(date);
  const hour = getSky('auto', date);
  const turn = `${dayKey(now)}/${hour}`;
  const taken = new Set<string>();

  return GUESTS.filter(guest => (guest.seasons?.includes(season) ?? true) && (guest.hours?.includes(hour) ?? true))
    .map(guest => ({ guest, order: hash(`${turn}/${guest.id}`), spots: findSpots(guest, state.placed) }))
    .filter(({ spots }) => spots.length > 0)
    .sort((a, b) => a.order - b.order)
    .slice(0, getGuestCapacity(state, now))
    .map(({ guest, order, spots }) => {
      // 同じマスに重ならないよう、空いている場所を先に選ぶ
      const free = spots.filter(({ x, y }) => !taken.has(`${x},${y}`));
      const from = free.length ? free : spots;
      const { x, y } = from[order % from.length] as PlacedPart;
      taken.add(`${x},${y}`);
      return { id: guest.id, x, y };
    });
};

/** 会ったことを帳面に書く。同じ日に何度見ても1回と数える */
export const meetGuests = (state: GameState, ids: GuestId[], now: number): GameState => {
  const today = dayKey(now);
  const fresh = ids.filter(id => {
    const record = state.guests[id];
    return !record || dayKey(record.last) !== today;
  });
  if (!fresh.length) return state;
  const guests = { ...state.guests };
  fresh.forEach(id => {
    const record = guests[id];
    guests[id] = { first: record?.first ?? now, last: now, days: (record?.days ?? 0) + 1 };
  });
  return { ...state, guests };
};

export const isFamiliar = (record: GuestRecord | undefined): boolean => (record?.days ?? 0) >= FAMILIAR_DAYS;

export const isFirstMeeting = (record: GuestRecord | undefined, now: number): boolean =>
  !record || dayKey(record.first) === dayKey(now);
