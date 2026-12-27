// 保存データの読み込みと検証。壊れていても遊べる状態に戻す

import { STORAGE_KEYS } from '../constants';
import { cleanAvatar } from '../constants/avatar';
import { findPrayerType } from '../constants/prayerTypes';
import { CHARM_PACKS, isCharmId, parseCharm } from '../constants/charms';
import { parseGoenPart } from '../constants/goen';
import { getGreatShrine } from '../constants/greatShrines';
import { canEnshrine, getIsland, ISLAND_NAME_LENGTH, isIslandId } from '../constants/islands';
import { DEFAULT_OWN, MANNER_OPTIONS, OWN_LIMITS } from '../constants/manner';
import { isKamiId } from '../constants/kami';
import { isGuestId } from '../constants/guests';
import { TREE_NAME_LENGTH, WORD_LENGTH } from '../constants/questions';
import { getRoomItem, isRoomItemId, isRoomPlace } from '../constants/room';
import { findSlip, OMIKUJI } from '../constants/omikuji';
import { isDayGiftId, LAND_STAGES, ORNAMENT_POOL, PARTS } from '../constants/shrineParts';
import { isTreeId } from '../constants/trees';
import { getWear, isTailorable, isWearId } from '../constants/wear';
import {
  ActivePrayer,
  Arrival,
  AwayPhoto,
  Birth,
  Bookmark,
  CharmRecord,
  GameState,
  GuestRecord,
  IslandShrine,
  Mourning,
  OmikujiResult,
  PartId,
  PlacedPart,
  PrayerRecord,
  Shrine,
  PhotoPose,
  ShownMemory,
  SkySetting,
  Trace,
  Ujigami,
  VisitRecord,
  Vow
} from '../types';
import { isBirthDate } from './birth';
import { MOURNING_MAX } from './mourning';
import { isMonthDay } from './matsuri';
import { canBeUjigami } from './ujigami';
import { createInitialState, grantMissingYashiro, separateTrees, syncGoen } from './shrineGame';

const SKIES: SkySetting[] = ['auto', 'dawn', 'day', 'dusk', 'night'];
const POSES: PhotoPose[] = ['near', 'back', 'jump', 'family', 'meet'];
const MAX_RADIUS = Math.max(...LAND_STAGES.map(stage => stage.radius));

const isObject = (value: unknown): value is Record<string, any> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isTime = (value: unknown): value is number =>
  typeof value === 'number' && value > 0 && value < 8.64e15;
const isText = (value: unknown): value is string => typeof value === 'string';
const isPartId = (value: unknown): value is PartId =>
  isText(value) &&
  (PARTS.some(part => part.id === value) || isTreeId(value) || getGreatShrine(value) !== undefined || parseGoenPart(value) !== null || parseCharm(value) !== null);
const isPrayerType = (value: unknown) => findPrayerType(value) !== undefined;
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

const isPlaced = (value: unknown): value is PlacedPart =>
  isObject(value) &&
  isPartId(value.partId) &&
  [value.x, value.y].every(n => Number.isInteger(n) && Math.abs(n) <= MAX_RADIUS) &&
  !(value.x === 0 && value.y === 0) &&
  [0, 1, 2, 3].includes(value.rotation);

const isVisit = (value: unknown): value is VisitRecord =>
  isObject(value) &&
  [value.id, value.shrineId, value.shrineName, value.address].every(isText) &&
  isTime(value.timestamp) &&
  (value.wishedAt === undefined || isTime(value.wishedAt));

const cleanCount = (value: unknown, key: keyof typeof OWN_LIMITS): number =>
  typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.min(OWN_LIMITS[key], Math.round(value))) : DEFAULT_OWN[key];

const cleanVisit = ({ question, word, isRecordOnly, isInner, ...visit }: VisitRecord): VisitRecord => ({
  ...visit,
  ...(isRecordOnly === true && { isRecordOnly }),
  ...(isInner === true && { isInner }),
  ...(isText(word) && word.length > 0 && { ...(isText(question) && { question }), word: word.slice(0, WORD_LENGTH) })
});

const isUjigami = (value: unknown): value is Ujigami =>
  isObject(value) &&
  [value.shrineId, value.shrineName, value.kamiName].every(isText) &&
  canBeUjigami(value.shrineName) &&
  isKamiId(value.kamiId) &&
  isTime(value.since);

const isPrayer = (value: unknown): value is PrayerRecord =>
  isObject(value) &&
  isText(value.id) &&
  isPrayerType(value.prayerType) &&
  value.duration > 0 &&
  isTime(value.timestamp);

/** 書き足した欄だけが壊れていたら、祈りの記録は残してその欄を落とす */
const cleanPrayer = ({ question, word, treeId, giftId, shrineName, isExtra, ...prayer }: PrayerRecord): PrayerRecord => ({
  ...prayer,
  ...(isText(question) && { question }),
  ...(isText(word) && word.length > 0 && { word: word.slice(0, WORD_LENGTH) }),
  ...(isText(treeId) && isTreeId(treeId) && { treeId }),
  ...(isDayGiftId(giftId) && { giftId }),
  ...(isText(shrineName) && { shrineName }),
  ...(isExtra === true && { isExtra })
});

const isBookmark = (value: unknown): value is Bookmark =>
  isObject(value) && isText(value.shrineId) && isText(value.shrineName) && isTime(value.timestamp);

const isActivePrayer = (value: unknown): value is ActivePrayer =>
  isObject(value) &&
  isPrayerType(value.prayerType) &&
  value.duration > 0 &&
  isTime(value.endsAt);

const cleanActivePrayer = ({ treeId, giftId, ...prayer }: ActivePrayer): ActivePrayer => ({
  ...prayer,
  ...(isText(treeId) && isTreeId(treeId) && { treeId }),
  ...(isDayGiftId(giftId) && { giftId })
});

const isMemory = (value: unknown): value is ShownMemory =>
  isObject(value) && isTime(value.at) && typeof value.isOpened === 'boolean';

const isGuestRecord = (value: unknown): value is GuestRecord =>
  isObject(value) && isTime(value.first) && isTime(value.last) && Number.isInteger(value.days) && value.days > 0;

const isSpot = (value: Record<string, any>) => [value.x, value.y].every(n => Number.isInteger(n) && Math.abs(n) <= MAX_RADIUS);

const isTrace = (value: unknown): value is Trace =>
  isObject(value) && isText(value.guestId) && isGuestId(value.guestId) && isTime(value.at) && isSpot(value) && (value.partId === undefined || isPartId(value.partId));

const isPhoto = (value: unknown): value is AwayPhoto =>
  isObject(value) &&
  isText(value.id) &&
  isText(value.guestId) &&
  isGuestId(value.guestId) &&
  (value.mateId === undefined || (isText(value.mateId) && isGuestId(value.mateId))) &&
  POSES.includes(value.pose) &&
  isTime(value.at) &&
  LAND_STAGES.some(stage => stage.radius === value.radius) &&
  isSpot(value) &&
  Array.isArray(value.parts) &&
  value.parts.every(isPlaced) &&
  typeof value.isOpened === 'boolean';

/** 1か所に1つ。置けない物や、無い場所の分は落とす */
const cleanIslands = (value: unknown): GameState['islands'] => {
  const taken = new Set<string>();
  const { shrines, names } = isObject(value) ? value : { shrines: [], names: {} };
  return {
    shrines: list(shrines).flatMap((item: unknown): IslandShrine[] => {
      if (!isObject(item) || !isIslandId(item.islandId) || !isPartId(item.partId) || !canEnshrine(item.partId)) return [];
      const { islandId, slot, partId } = item;
      const key = `${islandId}/${slot}`;
      if (!Number.isInteger(slot) || !getIsland(islandId).slots[slot] || taken.has(key)) return [];
      taken.add(key);
      return [{ islandId, slot, partId }];
    }),
    names: Object.fromEntries(
      Object.entries(isObject(names) ? names : {}).filter(
        ([id, name]) => isIslandId(id) && isText(name) && name.length > 0 && name.length <= ISLAND_NAME_LENGTH
      )
    )
  };
};

/** 所に合わない品は落とし、はじめの品に戻す */
const cleanRoom = (value: unknown): GameState['room'] => {
  const { items, seen } = isObject(value) ? value : { items: {}, seen: [] };
  return {
    items: Object.fromEntries(
      Object.entries(isObject(items) ? items : {}).filter(
        ([place, id]) => isRoomPlace(place) && (id === 'none' ? place !== 'wall' : isRoomItemId(id) && getRoomItem(id).place === place)
      )
    ),
    seen: list(seen).filter(isRoomItemId).filter((id, i, all) => all.indexOf(id) === i)
  };
};

const cleanSlip = (value: unknown): OmikujiResult | null =>
  isObject(value) && OMIKUJI.some(item => item.rank === value.rank) && isText(value.message) && isTime(value.timestamp)
    ? {
        rank: value.rank,
        message: value.message,
        timestamp: value.timestamp,
        ...(findSlip(value.number)?.rank === value.rank && { number: value.number }),
        ...((value.fate === 'tied' || value.fate === 'kept') && { fate: value.fate }),
        ...(isCharmId(value.charm) && { charm: value.charm })
      }
    : null;

const cleanCharm = (value: unknown): CharmRecord | null => {
  if (!isObject(value) || !isCharmId(value.id) || !isTime(value.at) || !['omikuji', 'choice', 'pack'].includes(value.from)) return null;
  return {
    id: value.id,
    at: value.at,
    from: value.from,
    ...(OMIKUJI.some(({ rank }) => rank === value.rank) && { rank: value.rank }),
    ...(findSlip(value.number) && { number: value.number }),
    ...(CHARM_PACKS.some(({ id }) => id === value.pack) && { pack: value.pack })
  };
};

const isDistance = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0;

/** 決めた項目だけを写し、緯度と経度が混ざっていても持ち込まない */
const cleanArrival = (value: unknown): Arrival | null =>
  isObject(value) &&
  [value.shrineId, value.shrineName, value.address].every(isText) &&
  isTime(value.at) &&
  isDistance(value.distanceM) &&
  isDistance(value.accuracyM)
    ? {
        shrineId: value.shrineId,
        shrineName: value.shrineName,
        address: value.address,
        at: value.at,
        distanceM: value.distanceM,
        accuracyM: value.accuracyM
      }
    : null;

const isVow = (value: unknown): value is Vow =>
  isObject(value) && isText(value.id) && isText(value.word) && value.word.trim().length > 0 && isTime(value.madeAt);

const cleanVow = ({ id, word, madeAt, shrineId, shrineName, outcome, closedAt, thankedAt, returnedAt }: Vow): Vow => ({
  id,
  word: word.slice(0, WORD_LENGTH),
  madeAt,
  ...(isText(shrineId) && isText(shrineName) && { shrineId, shrineName }),
  ...((outcome === 'granted' || outcome === 'changed') &&
    isTime(closedAt) && {
      outcome,
      closedAt,
      ...(isTime(thankedAt) && { thankedAt }),
      ...(isTime(returnedAt) && { returnedAt })
    })
});

const cleanMourning = (value: unknown): Mourning | null =>
  isObject(value) && isTime(value.since) && Number.isInteger(value.days) && value.days > 0 && value.days <= MOURNING_MAX
    ? { since: value.since, days: value.days }
    : null;

const isShrine = (value: unknown): value is Shrine =>
  isObject(value) &&
  isText(value.id) &&
  isText(value.name) &&
  isObject(value.location) &&
  Math.abs(value.location.lat) <= 90 &&
  Math.abs(value.location.lng) <= 180 &&
  isText(value.location.address);

/** 形の合わない項目だけを落とす。全体の形が違えば null */
export const parseGameState = (value: unknown): GameState | null => {
  if (!isObject(value) || value.version !== 1) return null;
  const { culturalCapital, inventory, omikuji, settings } = value;
  if (!Number.isFinite(culturalCapital) || culturalCapital < 0 || !isObject(inventory)) return null;

  const taken = new Set<string>();
  const state: GameState = {
    version: 1,
    culturalCapital,
    inventory: Object.fromEntries(
      Object.entries(inventory).filter(([id, n]) => isPartId(id) && Number.isInteger(n) && n > 0)
    ),
    placed: list(value.placed)
      .filter(isPlaced)
      .filter(({ x, y }) => {
        const key = `${x},${y}`;
        if (taken.has(key)) return false;
        taken.add(key);
        return true;
      }),
    islands: cleanIslands(value.islands),
    room: cleanRoom(value.room),
    tailored: list(value.tailored)
      .filter(isWearId)
      .filter((id, i, all) => isTailorable(getWear(id)) && all.indexOf(id) === i),
    visits: list(value.visits).filter(isVisit).map(cleanVisit),
    prayers: list(value.prayers).filter(isPrayer).map(cleanPrayer),
    treeNames: Object.fromEntries(
      Object.entries(isObject(value.treeNames) ? value.treeNames : {}).filter(
        ([id, name]) => isTreeId(id) && isText(name) && name.length > 0 && name.length <= TREE_NAME_LENGTH
      )
    ),
    bookmarks: list(value.bookmarks).filter(isBookmark),
    guests: Object.fromEntries(
      Object.entries(isObject(value.guests) ? value.guests : {}).filter(([id, record]) => isGuestId(id) && isGuestRecord(record))
    ),
    away: {
      seenAt: isTime(value.away?.seenAt) ? value.away.seenAt : null,
      traces: list(value.away?.traces)
        .filter(isTrace)
        .filter((trace, i, all) => all.findIndex(({ guestId }) => guestId === trace.guestId) === i)
    },
    finds: Object.fromEntries(
      Object.entries(isObject(value.finds) ? value.finds : {}).filter(([id, at]) => isGuestId(id) && isTime(at))
    ),
    photos: list(value.photos).filter(isPhoto),
    omikuji: cleanSlip(omikuji),
    slips: list(value.slips).flatMap(item => cleanSlip(item) ?? []),
    tiedSlips: Number.isInteger(value.tiedSlips) && value.tiedSlips > 0 ? value.tiedSlips : 0,
    charms: list(value.charms).flatMap(item => cleanCharm(item) ?? []),
    charmChoices: Number.isInteger(value.charmChoices) && value.charmChoices > 0 ? value.charmChoices : 0,
    arrival: cleanArrival(value.arrival),
    vows: list(value.vows).filter(isVow).map(cleanVow),
    mourning: cleanMourning(value.mourning),
    festivalDay: isMonthDay(value.festivalDay) ? { month: value.festivalDay.month, date: value.festivalDay.date } : null,
    renewedAt: typeof value.renewedAt === 'number' && Number.isFinite(value.renewedAt) ? value.renewedAt : null,
    customShrines: list(value.customShrines).filter(isShrine),
    memory: isMemory(value.memory) ? { at: value.memory.at, isOpened: value.memory.isOpened } : null,
    ujigami: isUjigami(value.ujigami)
      ? {
          shrineId: value.ujigami.shrineId,
          shrineName: value.ujigami.shrineName,
          kamiId: value.ujigami.kamiId,
          kamiName: value.ujigami.kamiName,
          since: value.ujigami.since,
          ...(isMonthDay(value.ujigami.festival) && { festival: { month: value.ujigami.festival.month, date: value.ujigami.festival.date } })
        }
      : null,
    birth:
      isObject(value.birth) && isBirthDate(value.birth as Birth, Date.now())
        ? {
            year: value.birth.year,
            month: value.birth.month,
            date: value.birth.date,
            seenYear: Number.isInteger(value.birth.seenYear) ? value.birth.seenYear : 0
          }
        : null,
    avatar: cleanAvatar(value.avatar),
    activePrayer: isActivePrayer(value.activePrayer) ? cleanActivePrayer(value.activePrayer) : null,
    settings: {
      sound: settings?.sound !== false,
      haptics: settings?.haptics !== false,
      sky: SKIES.includes(settings?.sky) ? settings.sky : 'auto',
      manner: MANNER_OPTIONS.find(option => option.value === settings?.manner)?.value ?? 'auto',
      ownManner: {
        bows: cleanCount(settings?.ownManner?.bows, 'bows'),
        claps: cleanCount(settings?.ownManner?.claps, 'claps'),
        lastBows: cleanCount(settings?.ownManner?.lastBows, 'lastBows'),
        isHushed: settings?.ownManner?.isHushed === true
      },
      showAvatar: settings?.showAvatar !== false
    }
  };
  // 前の版の記録に、あとから加わったものを補う
  return syncGoen(grantMissingYashiro(separateTrees(state)));
};

/** v2 で受け取った「Fortune」の数だけ、小物を引き継ぐ */
const importLegacyDrops = (state: GameState): GameState => {
  try {
    const drops = list(JSON.parse(localStorage.getItem(STORAGE_KEYS.LEGACY_DROPS) || '[]'));
    const inventory = { ...state.inventory };
    drops.forEach((_, index) => {
      const id = ORNAMENT_POOL[index % ORNAMENT_POOL.length] as PartId;
      inventory[id] = (inventory[id] ?? 0) + 1;
    });
    return { ...state, inventory };
  } catch {
    return state;
  }
};

export const loadGame = (): { state: GameState; wasBroken: boolean } => {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(STORAGE_KEYS.GAME);
    if (!raw) return { state: importLegacyDrops(createInitialState()), wasBroken: false };
    const state = parseGameState(JSON.parse(raw));
    if (state) return { state, wasBroken: false };
  } catch (error) {
    console.error('保存データを読めませんでした:', error);
  }

  try {
    if (raw) localStorage.setItem(STORAGE_KEYS.GAME_BROKEN, raw);
  } catch {
    // 退避できなくても、新しい状態では遊べる
  }
  return { state: createInitialState(), wasBroken: raw !== null };
};
