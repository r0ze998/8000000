// 保存データの読み込みと検証。壊れていても遊べる状態に戻す

import { STORAGE_KEYS } from '../constants';
import { PRAYER_TYPES } from '../constants/prayerTypes';
import { getGreatShrine } from '../constants/greatShrines';
import { isGuestId } from '../constants/guests';
import { LAND_STAGES, OMIKUJI, ORNAMENT_POOL, PARTS } from '../constants/shrineParts';
import {
  ActivePrayer,
  GameState,
  GuestRecord,
  PartId,
  PlacedPart,
  PrayerRecord,
  Shrine,
  SkySetting,
  VisitRecord
} from '../types';
import { createInitialState, grantMissingYashiro } from './shrineGame';

const SKIES: SkySetting[] = ['auto', 'dawn', 'day', 'dusk', 'night'];
const MAX_RADIUS = Math.max(...LAND_STAGES.map(stage => stage.radius));

const isObject = (value: unknown): value is Record<string, any> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isTime = (value: unknown): value is number =>
  typeof value === 'number' && value > 0 && value < 8.64e15;
const isText = (value: unknown): value is string => typeof value === 'string';
const isOptionalText = (value: unknown) => value === undefined || isText(value);
const isPartId = (value: unknown): value is PartId => 
  PARTS.some(part => part.id === value) || (isText(value) && getGreatShrine(value) !== undefined);
const isPrayerType = (value: unknown) => PRAYER_TYPES.some(type => type.id === value);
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
  isTime(value.timestamp);

const isPrayer = (value: unknown): value is PrayerRecord =>
  isObject(value) &&
  isText(value.id) &&
  isPrayerType(value.prayerType) &&
  value.duration > 0 &&
  isTime(value.timestamp) &&
  isOptionalText(value.shrineName);

const isActivePrayer = (value: unknown): value is ActivePrayer =>
  isObject(value) &&
  isPrayerType(value.prayerType) &&
  value.duration > 0 &&
  isTime(value.endsAt) &&
  isOptionalText(value.shrineName);

const isGuestRecord = (value: unknown): value is GuestRecord =>
  isObject(value) && isTime(value.first) && isTime(value.last) && Number.isInteger(value.days) && value.days > 0;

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
  return grantMissingYashiro({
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
    visits: list(value.visits).filter(isVisit),
    prayers: list(value.prayers).filter(isPrayer),
    guests: Object.fromEntries(
      Object.entries(isObject(value.guests) ? value.guests : {}).filter(([id, record]) => isGuestId(id) && isGuestRecord(record))
    ),
    omikuji:
      isObject(omikuji) &&
      OMIKUJI.some(item => item.rank === omikuji.rank) &&
      isText(omikuji.message) &&
      isTime(omikuji.timestamp)
        ? { rank: omikuji.rank, message: omikuji.message, timestamp: omikuji.timestamp }
        : null,
    customShrines: list(value.customShrines).filter(isShrine),
    activePrayer: isActivePrayer(value.activePrayer) ? value.activePrayer : null,
    settings: {
      sound: settings?.sound !== false,
      sky: SKIES.includes(settings?.sky) ? settings.sky : 'auto'
    }
  });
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
