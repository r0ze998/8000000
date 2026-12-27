// 境内の来客を決める規則。画面にも保存にも触れない
// 乱数を使わず、日付と時間帯と境内の姿だけから決めるので、開き直しても同じ顔ぶれになる

import { FAMILIAR_DAYS, getGuestShrines, Guest, GUESTS, LONG_PRAYER } from '../constants/guests';
import { toYashiroId } from '../constants/greatShrines';
import { parseGoenPart } from '../constants/goen';
import { ISLANDS } from '../constants/islands';
import { getPartKind } from '../constants/trees';
import { GameState, GuestId, GuestRecord, IslandId, PartId, PlacedPart } from '../types';
import { hash } from './hash';
import { getOwnMatsuri } from './matsuri';
import { getSeason, getSky } from './skyUtils';
import { dayKey } from './shrineGame';

/** 来客と、そばに立つ部品のマス */
export interface PresentGuest {
  id: GuestId;
  x: number;
  y: number;
}

/** その部品のそばに来るか。社なら、ゆかりがあるか */
const isHomeOf = ({ id, at, feature }: Guest, partId: PartId): boolean => {
  const homes: PartId[] = feature ? getGuestShrines(id).map(toYashiroId) : at;
  if (homes.includes(getPartKind(partId))) return true;
  // ご縁の社にも、祠から社へ育つと使いが来る
  const goen = feature ? parseGoenPart(partId) : null;
  return goen !== null && goen.level > 1 && goen.goen.features.includes(feature as string);
};

/** その来客が立てる場所。置き方が合わなければ空 */
const findSpots = (guest: Guest, placed: PlacedPart[]): PlacedPart[] => {
  const { beside } = guest;
  return placed.filter(
    item =>
      isHomeOf(guest, item.partId) &&
      (!beside ||
        placed.some(
          other =>
            other !== item &&
            beside.includes(getPartKind(other.partId)) &&
            Math.abs(other.x - item.x) <= 1 &&
            Math.abs(other.y - item.y) <= 1
        ))
  );
};

/** 自分の神社の例祭に、多く集まる数 */
const FESTIVAL_GUESTS = 3;

/** 同時に来る数。祈った日と、長く祈った日に増える */
export const getGuestCapacity = (state: GameState, now: number): number => {
  const prayed = state.prayers
    .filter(prayer => dayKey(prayer.timestamp) === dayKey(now))
    .reduce((sum, prayer) => sum + prayer.duration, 0);
  return 1 + (prayed > 0 ? 1 : 0) + (prayed >= LONG_PRAYER ? 1 : 0) + (getOwnMatsuri(state, now) ? FESTIVAL_GUESTS : 0);
};

/** はじめの来客 */
const FIRST_GUEST: GuestId = 'guest-cat';

/** 何も置いていない境内にも、祈りか参拝をした次の日からは、猫が社殿の前へ様子を見にくる。ほかの誰かに会うまで */
const findCurious = (state: GameState, now: number): PresentGuest[] => {
  const isUnknown = Object.keys(state.guests).every(id => id === FIRST_GUEST);
  const hasBegun = [...state.prayers, ...state.visits].some(({ timestamp }) => timestamp < now && dayKey(timestamp) !== dayKey(now));
  return isUnknown && hasBegun ? [{ id: FIRST_GUEST, x: 0, y: 1 }] : [];
};

/** いま境内にいる来客。朝・昼・夕・夜と、日付が変わるごとに入れ替わる */
export const getPresentGuests = (state: GameState, now: number): PresentGuest[] => {
  const date = new Date(now);
  const season = getSeason(date);
  const hour = getSky('auto', date);
  const turn = `${dayKey(now)}/${hour}`;
  const taken = new Set<string>();

  const present = GUESTS.filter(guest => (guest.seasons?.includes(season) ?? true) && (guest.hours?.includes(hour) ?? true))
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
  return present.length ? present : findCurious(state, now);
};

/** 小島に来ている来客。x と z は、島の中心から見た場所 */
export interface IslandGuest {
  id: GuestId;
  islandId: IslandId;
  x: number;
  z: number;
}

/** 社を祀った小島には、それぞれ1組が来る。境内の来客の数には入れない */
export const getIslandGuests = (state: GameState, now: number): IslandGuest[] => {
  const date = new Date(now);
  const [season, hour] = [getSeason(date), getSky('auto', date)];
  const turn = `${dayKey(now)}/${hour}`;
  const present = GUESTS.filter(
    guest => !guest.beside && (guest.seasons?.includes(season) ?? true) && (guest.hours?.includes(hour) ?? true)
  );
  const taken = new Set<GuestId>();
  return ISLANDS.flatMap(({ id: islandId, tree, root, slots }): IslandGuest[] => {
    const shrines = state.islands.shrines.filter(item => item.islandId === islandId);
    if (!shrines.length) return [];
    const [found] = present
      .filter(({ id }) => !taken.has(id))
      .map(guest => {
        const at = shrines.find(({ partId }) => isHomeOf(guest, partId));
        const slot = at && slots[at.slot];
        const spot = slot ? { x: slot.x, z: slot.z } : isHomeOf(guest, tree) ? root : null;
        return { id: guest.id, spot, order: hash(`${turn}/${islandId}/${guest.id}`) };
      })
      .filter(({ spot }) => spot !== null)
      .sort((a, b) => a.order - b.order);
    if (!found?.spot) return [];
    taken.add(found.id);
    return [{ id: found.id, islandId, ...found.spot }];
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
