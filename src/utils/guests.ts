// 境内の来客を決める規則。画面にも保存にも触れない
// 乱数を使わず、日付と時間帯と境内の姿だけから決めるので、開き直しても同じ顔ぶれになる

import { FAMILIAR_DAYS, getGuestShrines, Guest, GUESTS, LONG_PRAYER } from '../constants/guests';
import { toYashiroId } from '../constants/greatShrines';
import { parseGoenPart } from '../constants/goen';
import { ISLANDS } from '../constants/islands';
import { getPart } from '../constants/shrineParts';
import { getPartKind } from '../constants/trees';
import { GameState, GuestId, GuestRecord, IslandId, PartId, PlacedPart, Season, Sky } from '../types';
import { hash } from './hash';
import { getOwnMatsuri } from './matsuri';
import { getSeason, getSky, turnStart } from './skyUtils';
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

/** となりに要る部品。要らなければ undefined、足りなければ null */
const findMate = ({ beside }: Guest, item: PlacedPart, placed: PlacedPart[]): PlacedPart | null | undefined =>
  beside &&
  (placed.find(
    other =>
      other !== item &&
      beside.includes(getPartKind(other.partId)) &&
      Math.abs(other.x - item.x) <= 1 &&
      Math.abs(other.y - item.y) <= 1
  ) ??
    null);

/** その来客が立てる場所。置き方が合わなければ空 */
const findSpots = (guest: Guest, placed: PlacedPart[]): PlacedPart[] =>
  placed.filter(item => isHomeOf(guest, item.partId) && findMate(guest, item, placed) !== null);

/** 季節と時刻が、いま合うか */
const isInTime = ({ seasons, hours }: Guest, season: Season, hour: Sky): boolean =>
  (seasons?.includes(season) ?? true) && (hours?.includes(hour) ?? true);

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
  // この時間帯にはじめて会った相手は、まだ会っていないものとして数える。会ったとたんに顔ぶれが変わらないように
  const start = turnStart(now);
  const isUnmet = ({ id }: Guest) => (state.guests[id]?.first ?? Infinity) >= start;

  const fitting = GUESTS.filter(guest => isInTime(guest, season, hour))
    .map(guest => ({ guest, order: hash(`${turn}/${guest.id}`), spots: findSpots(guest, state.placed) }))
    .filter(({ spots }) => spots.length > 0)
    .sort((a, b) => a.order - b.order);
  // 祈って増えた枠には、まだ会っていない相手を先に入れる。整えたのに会えない日が続かないように。
  // 先に来ていた1組は帰さず、祈っていない日と留守の間は、なじみの相手も同じように来る
  const [first, ...others] = fitting;
  const present = [...(first ? [first] : []), ...others.filter(({ guest }) => isUnmet(guest)), ...others.filter(({ guest }) => !isUnmet(guest))]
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
    guest => !guest.beside && isInTime(guest, season, hour)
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

/** 来る条件がそろった相手と、そのもとになった部品のマス */
export interface ReadyGuest {
  id: GuestId;
  cells: Array<{ x: number; y: number }>;
}

/** 部品を置いて、はじめて置き方がそろった相手。季節と時刻は問わない */
export const findReady = (before: PlacedPart[], after: PlacedPart[]): ReadyGuest[] =>
  GUESTS.flatMap(guest => {
    const [spot] = findSpots(guest, after);
    if (!spot || findSpots(guest, before).length) return [];
    const mate = findMate(guest, spot, after);
    return [{ id: guest.id, cells: [spot, ...(mate ? [mate] : [])].map(({ x, y }) => ({ x, y })) }];
  });

const SEASON_NAMES: Array<[Season, string]> = [['spring', '春'], ['summer', '夏'], ['autumn', '秋'], ['winter', '冬']];
const HOUR_NAMES: Array<[Sky, string]> = [['dawn', '朝'], ['day', '昼'], ['dusk', '夕方'], ['night', '夜']];
/** 1つなら「夜」、2つなら「夕方と夜」、続けて3つなら「朝から夕方」 */
const join = <T,>(names: Array<[T, string]>, chosen: T[] | undefined): string => {
  const words = names.filter(([id]) => chosen?.includes(id)).map(([, name]) => name);
  return words.length > 2 ? `${words[0]}から${words[words.length - 1]}` : words.join('と');
};

/** その相手が来る季節と時刻。どちらも問わなければ「いつでも」 */
export const describeTime = ({ seasons, hours }: Pick<Guest, 'seasons' | 'hours'>): string =>
  [join(SEASON_NAMES, seasons), join(HOUR_NAMES, hours)].filter(Boolean).join('の') || 'いつでも';

/** 手がかりの絵の1つ */
export interface RecipePart {
  /** 絵に出す部品。持っているか置いてある物があれば、それ */
  partId: PartId;
  /** 当てはまる部品の呼び名 */
  name: string;
  isPlaced: boolean;
  /** 手もとにあって、置ける部品 */
  owned: PartId | null;
}

export interface Recipe {
  parts: RecipePart[];
  /** 置き方がそろっている */
  isReady: boolean;
  /** 季節と時刻も、いま合っている */
  isNow: boolean;
}

/** 若木も大木も当てはまるなら、木の名だけにする */
const nameParts = (kinds: PartId[]): string =>
  kinds.filter(id => !(id.endsWith('-2') && kinds.includes(id.replace(/-2$/, '-1') as PartId))).map(id => getPart(id).name).join('か');

/** 置き方の手がかり。社にゆかりのある神使には無い */
export const getRecipe = (state: GameState, guest: Guest, now: number): Recipe | null => {
  if (guest.feature) return null;
  const left = (Object.entries(state.inventory) as Array<[PartId, number]>).flatMap(([id, count]) => Array<PartId>(Math.min(2, count)).fill(id));
  const used: PlacedPart[] = [];
  const parts = [guest.at, ...(guest.beside ? [guest.beside] : [])].map((kinds): RecipePart => {
    const placed = state.placed.find(item => !used.includes(item) && kinds.includes(getPartKind(item.partId)));
    if (placed) used.push(placed);
    const at = placed ? -1 : left.findIndex(id => kinds.includes(getPartKind(id)));
    const owned = at < 0 ? null : (left.splice(at, 1)[0] as PartId);
    return { partId: placed?.partId ?? owned ?? (kinds[0] as PartId), name: guest.label ?? nameParts(kinds), isPlaced: Boolean(placed), owned };
  });
  const date = new Date(now);
  return { parts, isReady: findSpots(guest, state.placed).length > 0, isNow: isInTime(guest, getSeason(date), getSky('auto', date)) };
};
