// =============================================================================
// 境内を育てる規則。画面にも保存にも触れない純粋な関数だけを置く
// =============================================================================

import {
  LAND_STAGES,
  listDayGifts,
  ORNAMENT_POOL,
  PRAYER_MILESTONES,
  STARTER_PARTS,
  STOCK_LIMITS,
  VISIT_CAPITAL,
  VISIT_MILESTONES
} from '../constants/shrineParts';
import { BIRTHDAY } from '../constants/birth';
import { OMIKUJI } from '../constants/omikuji';
import { findGoen, getGoenLevel, parseGoenPart, toGoenPart } from '../constants/goen';
import { findGreatShrine, toYashiroId } from '../constants/greatShrines';
import { findHostId } from '../constants/innerShrines';
import { ISLANDS } from '../constants/islands';
import { isMemorialShrine } from '../constants/memorialShrines';
import { findPrayerType, PRAYER_TYPES } from '../constants/prayerTypes';
import { findGoenWear } from '../constants/wear';
import { TREE_NAME_LENGTH, WORD_LENGTH } from '../constants/questions';
import { getTreeName, getTreeStage, getVarietyFor, growLook, isTreeId, parseTree, toTreeId, TREE_SPECIES, TREE_STAGES, TreeLook } from '../constants/trees';
import {
  ActivePrayer,
  DayGiftId,
  GameState,
  GoenId,
  GoenProgress,
  GreatShrine,
  LandStage,
  OmikujiResult,
  PartId,
  PlacedPart,
  PrayerAim,
  PrayerRecord,
  Reward,
  Ritual,
  Shrine,
  TreeId,
  TreeReward,
  TreeSpecies,
  VisitRecord
} from '../types';
import { calculateBaseReward, getCurrentSeasonalEvent, getTimeOfDay } from './index';
import { pickCharm, receiveCharm } from './charms';
import { hash } from './hash';
import { getSeason, getSky } from './skyUtils';
import { returnVows } from './vows';

type Random = () => number;

const pick = <T,>(items: T[], random: Random): T =>
  items[Math.min(items.length - 1, Math.floor(random() * items.length))] as T;

export const addParts = (inventory: GameState['inventory'], parts: PartId[]) => {
  const next = { ...inventory };
  parts.forEach(id => {
    next[id] = (next[id] ?? 0) + 1;
  });
  return next;
};

/** 無くなった部品の行は残さない。木は1本ごとに番号が違い、0の行が増えていくため */
export const takeParts = (inventory: GameState['inventory'], parts: PartId[]) => {
  const next = { ...inventory };
  parts.forEach(id => {
    const rest = (next[id] ?? 0) - 1;
    if (rest > 0) next[id] = rest;
    else delete next[id];
  });
  return next;
};

export const createInitialState = (): GameState => ({
  version: 1,
  culturalCapital: 0,
  inventory: addParts({}, STARTER_PARTS),
  placed: [],
  islands: { shrines: [], names: {} },
  room: { items: {}, seen: [] },
  tailored: [],
  visits: [],
  prayers: [],
  treeNames: {},
  bookmarks: [],
  guests: {},
  away: { seenAt: null, traces: [] },
  finds: {},
  photos: [],
  omikuji: null,
  slips: [],
  tiedSlips: 0,
  charms: [],
  charmChoices: 0,
  arrival: null,
  vows: [],
  mourning: null,
  festivalDay: null,
  renewedAt: null,
  memory: null,
  ujigami: null,
  birth: null,
  avatar: null,
  customShrines: [],
  activePrayer: null,
  settings: { sound: true, haptics: true, sky: 'auto', manner: 'auto', ownManner: { bows: 2, claps: 2, lastBows: 1, isHushed: false }, showAvatar: true }
});

// =============================================================================
// 境内
// =============================================================================

export const getLandStage = (culturalCapital: number): LandStage =>
  LAND_STAGES.reduce(
    (current, stage) => (culturalCapital >= stage.requiredCapital ? stage : current),
    LAND_STAGES[0]
  );

export const getNextLandStage = (culturalCapital: number): LandStage | null =>
  LAND_STAGES.find(stage => stage.requiredCapital > culturalCapital) ?? null;

export const getPlacedAt = (state: GameState, x: number, y: number): PlacedPart | undefined =>
  state.placed.find(item => item.x === x && item.y === y);

/** 社殿か、すでに置いた物の隣にだけ置ける */
export const canPlaceAt = (state: GameState, x: number, y: number): boolean => {
  const { radius } = getLandStage(state.culturalCapital);
  if (Math.abs(x) > radius || Math.abs(y) > radius) return false;
  if (x === 0 && y === 0) return false;
  if (getPlacedAt(state, x, y)) return false;

  return [{ x: 0, y: 0 }, ...state.placed].some(
    item => Math.abs(item.x - x) + Math.abs(item.y - y) === 1
  );
};

export const placePart = (state: GameState, partId: PartId, x: number, y: number): GameState => {
  const owned = state.inventory[partId] ?? 0;
  if (owned < 1 || !canPlaceAt(state, x, y)) return state;
  return {
    ...state,
    inventory: takeParts(state.inventory, [partId]),
    placed: [...state.placed, { x, y, partId, rotation: 0 }]
  };
};

export const rotatePart = (state: GameState, x: number, y: number): GameState => ({
  ...state,
  placed: state.placed.map(item =>
    item.x === x && item.y === y
      ? { ...item, rotation: ((item.rotation + 1) % 4) as PlacedPart['rotation'] }
      : item
  )
});

export const storePart = (state: GameState, x: number, y: number): GameState => {
  const target = getPlacedAt(state, x, y);
  if (!target) return state;
  return {
    ...state,
    inventory: addParts(state.inventory, [target.partId]),
    placed: state.placed.filter(item => item !== target)
  };
};

// =============================================================================
// 木
// =============================================================================

/** 境内か小島に置いてある物 */
const listEnshrined = (state: GameState): Array<{ partId: PartId }> => [...state.placed, ...state.islands.shrines];

const hasPart = (state: GameState, id: PartId): boolean =>
  (state.inventory[id] ?? 0) > 0 || listEnshrined(state).some(item => item.partId === id);

const listOwnedTrees = (state: GameState): TreeId[] =>
  [...state.placed.map(item => item.partId), ...(Object.keys(state.inventory) as PartId[])].filter(isTreeId);

/** 種は木の一生を通して変わらない。重なると、育ったときに別の木と見分けられなくなる */
const plantTree = (state: GameState, look: TreeLook): TreeId => {
  const isTaken = listOwnedTrees(state).some(id => {
    const other = parseTree(id);
    return other?.species === look.species && other.seed === look.seed;
  });
  return isTaken ? plantTree(state, { ...look, seed: (look.seed + 1) >>> 0 }) : toTreeId(look);
};

/** 育った木に置き換える。置いた場所も名前も祈りも、そのまま受け継ぐ */
const replaceTree = (state: GameState, from: TreeId, to: TreeId): GameState => {
  if (from === to) return state;
  const { [from]: owned, ...inventory } = state.inventory;
  const { [from]: name, ...treeNames } = state.treeNames;
  return {
    ...state,
    inventory: owned ? { ...inventory, [to]: owned } : state.inventory,
    placed: state.placed.map(item => (item.partId === from ? { ...item, partId: to } : item)),
    treeNames: name ? { ...treeNames, [to]: name } : state.treeNames,
    prayers: state.prayers.map(prayer => (prayer.treeId === from ? { ...prayer, treeId: to } : prayer))
  };
};

/** 木の呼び名。名前を付けていなければ品種 */
export const getTreeLabel = (state: GameState, id: TreeId): string => state.treeNames[id] ?? getTreeName(parseTree(id) as TreeLook);

/** その木への祈り。古い順 */
export const findTreePrayers = (state: GameState, id: PartId): PrayerRecord[] =>
  state.prayers.filter(prayer => prayer.treeId === id).sort((a, b) => a.timestamp - b.timestamp);

/** 持っている木。最後に祈ったものから順に */
export const listTrees = (state: GameState): TreeId[] => {
  const prayedAt = new Map<TreeId | undefined, number>();
  state.prayers.forEach(({ treeId, timestamp }) => prayedAt.set(treeId, Math.max(timestamp, prayedAt.get(treeId) ?? 0)));
  return listOwnedTrees(state).sort((a, b) => (prayedAt.get(b) ?? 0) - (prayedAt.get(a) ?? 0));
};

/** その日に育てた木。植えた木も数える。前の版の記録では、何本もあることがある */
export const hasGrownOn = (state: GameState, id: TreeId, timestamp: number): boolean =>
  state.prayers.some(prayer => prayer.treeId === id && !prayer.isExtra && dayKey(prayer.timestamp) === dayKey(timestamp));

export const hasPrayedOn = (state: GameState, timestamp: number): boolean =>
  state.prayers.some(item => dayKey(item.timestamp) === dayKey(timestamp));

/** 祈りを向ける木。その日の1本がもう決まっていれば、新しくは植えず、その木に祈る。無ければ undefined で、植える */
const findPrayedTree = (state: GameState, treeId: TreeId | undefined, timestamp: number): TreeId | undefined =>
  treeId && hasPart(state, treeId) ? treeId : listTrees(state).find(id => hasGrownOn(state, id, timestamp));

/** 空にすると、名前を外す */
export const nameTree = (state: GameState, id: TreeId, name: string): GameState => {
  const treeNames = { ...state.treeNames };
  const next = name.trim().slice(0, TREE_NAME_LENGTH);
  if (next) treeNames[id] = next;
  else delete treeNames[id];
  return { ...state, treeNames };
};

/** 祈りに残した言葉を書き直す。空にすると消す */
export const writeWord = (state: GameState, prayerId: string, word: string): GameState => ({
  ...state,
  prayers: state.prayers.map(prayer => {
    if (prayer.id !== prayerId) return prayer;
    const { word: _, ...rest } = prayer;
    const next = word.trim().slice(0, WORD_LENGTH);
    return next ? { ...rest, word: next } : rest;
  })
});

/** 前の版で、大木1本に使った木の数 */
const OLD_GREAT_COST = 5;

/**
 * 木がまだ1本ずつ分かれていなかった頃の記録を、1本ごとの木に置き換える。
 * 古い祈りから順に、大木へ5つずつ、ふつうの木へ1つずつ結びつける
 */
export const separateTrees = (state: GameState): GameState =>
  TREE_SPECIES.reduce((current, species) => {
    const partId = PRAYER_TYPES.map(type => type.partId).find(id => id.startsWith(species));
    const types = PRAYER_TYPES.filter(type => type.partId === partId).map(type => type.id);
    const unknown = current.prayers
      .filter(prayer => !prayer.treeId && !prayer.giftId && types.includes(prayer.prayerType))
      .sort((a, b) => a.timestamp - b.timestamp);
    let next = current;
    let count = 0;
    const grow = (grade: 1 | 2): TreeId => {
      count += 1;
      const treeId = plantTree(next, {
        species,
        variety: 0,
        height: 4,
        seed: hash(`${species}/${grade}/${count}`),
        growth: TREE_STAGES[grade].growth
      });
      const taken = new Set(unknown.splice(0, grade === 2 ? OLD_GREAT_COST : 1).map(prayer => prayer.id));
      if (taken.size) next = { ...next, prayers: next.prayers.map(item => (taken.has(item.id) ? { ...item, treeId } : item)) };
      return treeId;
    };
    ([2, 1] as const).forEach(grade => {
      const id = `${species}-${grade}` as PartId;
      next.placed.forEach((item, i) => {
        if (item.partId !== id) return;
        const treeId = grow(grade);
        next = { ...next, placed: next.placed.map((other, k) => (k === i ? { ...other, partId: treeId } : other)) };
      });
      const { [id]: owned = 0, ...rest } = next.inventory;
      if (!owned) return;
      next = { ...next, inventory: rest };
      for (let i = 0; i < owned; i += 1) {
        const treeId = grow(grade);
        next = { ...next, inventory: addParts(next.inventory, [treeId]) };
      }
    });
    return next;
  }, state);

export const countOwned = (state: GameState, id: PartId): number =>
  (state.inventory[id] ?? 0) + listEnshrined(state).filter(item => item.partId === id).length;

/** 持ちすぎている部品を除く */
const limitParts = (state: GameState, parts: PartId[]): PartId[] =>
  parts.filter((id, i) => countOwned(state, id) + parts.slice(0, i).filter(other => other === id).length < (STOCK_LIMITS[id] ?? Infinity));

const pickOrnament = (state: GameState, random: Random): PartId[] => {
  const wanted = limitParts(state, ORNAMENT_POOL);
  return wanted.length ? [pick(wanted, random)] : [];
};

export const countInventory = (state: GameState): number =>
  Object.values(state.inventory).reduce<number>((sum, count) => sum + (count ?? 0), 0);

// =============================================================================
// 記録の集計
// =============================================================================

/** 端末の時刻での日付。同じ日かどうかの比較に使う */
export const dayKey = (timestamp: number): string => {
  const date = new Date(timestamp);
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
};

export const countVisitedShrines = (state: GameState): number =>
  new Set(state.visits.map(visit => visit.shrineId)).size;

/** 授かりものや、ご縁の数に入れる参拝。慰霊の神社と、前に自分で加えて記録だけにした神社は入れない */
export const isRewarded = ({ shrineName, isRecordOnly }: Pick<VisitRecord, 'shrineName' | 'isRecordOnly'>): boolean =>
  !isRecordOnly && !isMemorialShrine(shrineName);

/** 節目と小島の数え方。大きな神社の境内にある社は入れない */
export const countRewardedShrines = (state: GameState): number =>
  new Set(state.visits.filter(visit => isRewarded(visit) && !visit.isInner).map(visit => visit.shrineId)).size;

export const hasVisitedToday = (state: GameState, shrineId: string, now: number): boolean =>
  state.visits.some(
    visit => visit.shrineId === shrineId && dayKey(visit.timestamp) === dayKey(now)
  );

/** 祈りか参拝をした日の、通算の数。続いたかどうかは見ないので、休んでも減らない */
export const countPrayedDays = (state: GameState): number =>
  new Set([...state.visits, ...state.prayers].map(item => dayKey(item.timestamp))).size;

export const getNextMilestone = (state: GameState) => {
  const visited = countRewardedShrines(state);
  return VISIT_MILESTONES.find(milestone => milestone.shrines > visited) ?? null;
};

// =============================================================================
// 祈りと参拝
// =============================================================================

const applyReward = (
  state: GameState,
  culturalCapital: number,
  parts: PartId[]
): { state: GameState; reward: Reward } => {
  const total = state.culturalCapital + culturalCapital;
  const before = getLandStage(state.culturalCapital);
  const after = getLandStage(total);
  return {
    state: { ...state, culturalCapital: total, inventory: addParts(state.inventory, parts) },
    reward: { culturalCapital, parts, grownTo: after === before ? null : after }
  };
};

export const startPrayer = (state: GameState, prayerType: string, duration: number, now: number, { treeId, giftId }: PrayerAim = {}): GameState => ({
  ...state,
  activePrayer: { prayerType, duration, endsAt: now + duration * 1000, ...(treeId && { treeId }), ...(giftId && { giftId }) }
});

export const cancelPrayer = (state: GameState): GameState => ({ ...state, activePrayer: null });

/** 所作の祈りは短くても、その日の1回目はこの秒数の静かな祈りと同じに数える */
const RITUAL_SECONDS = 180;
/** 静かな祈りの長さ（分）ごとの、植える木の高さ */
const QUIET_HEIGHTS = [[30, 9], [15, 8], [10, 7], [5, 5], [3, 4]] as const;
/** 所作の祈りで、納められるようになる息の数、木が育ちきる数、最後の数 */
export const BREATHS = { least: 3, usual: 6, most: 12 } as const;

/** 所作の祈りで息を長く続けたとき、育てる木の背が余分に伸びる */
export const getBreathLift = (breaths: number): number => (breaths >= BREATHS.most ? 2 : breaths > BREATHS.usual ? 1 : 0);
/** 静かな祈りの長さ（分）ごとの、余分に伸びる背 */
const QUIET_LIFTS = [[15, 2], [10, 1]] as const;

type Seedling = Pick<PrayerRecord, 'prayerType' | 'timestamp' | 'word' | 'treeId'>;

/**
 * その祈りのあとの木。祈っている間に見せる木と、受け取る木が同じになるよう、始めに決まることだけから求める。
 * height は植える木の背、lift は育てる木の伸び
 */
const getGrownTree = (
  state: GameState,
  { prayerType, timestamp, word = '', treeId }: Seedling,
  { height, lift }: { height: number; lift: number }
): TreeId | null => {
  const known = findPrayedTree(state, treeId, timestamp);
  const look = known ? parseTree(known) : null;
  // 授かるのも育てるのも、1日に1つだけ。急いでも早くは育たない
  const isDone = hasPrayedOn(state, timestamp);
  if (known && look) return isDone ? known : toTreeId(growLook(look, lift));
  if (isDone) return null;

  const type = findPrayerType(prayerType);
  if (!type) return null;
  return plantTree(state, {
    species: type.partId.split('-')[0] as TreeSpecies,
    variety: getVarietyFor(getSky('auto', new Date(timestamp))),
    height: Math.max(0, Math.min(9, height)),
    seed: hash(`${timestamp}/${word}`),
    growth: 1
  });
};

const cleanWord = (word: string) => word.trim().slice(0, WORD_LENGTH);

/** 所作の祈りのあとの木 */
export const getRitualTree = (state: GameState, { prayerType, treeId, startedAt, word, breaths }: Omit<Ritual, 'duration' | 'question'>) =>
  getGrownTree(state, { prayerType, treeId, timestamp: startedAt, word: cleanWord(word) }, { height: breaths - BREATHS.least, lift: getBreathLift(breaths) });

/** 静かな祈りのあとの木 */
export const getQuietTree = (state: GameState, { prayerType, treeId, duration, endsAt }: ActivePrayer) => {
  const read = (table: ReadonlyArray<readonly [number, number]>) => table.find(([minutes]) => duration >= minutes * 60)?.[1];
  return getGrownTree(state, { prayerType, treeId, timestamp: endsAt }, { height: read(QUIET_HEIGHTS) ?? 3, lift: read(QUIET_LIFTS) ?? 0 });
};

export const getNextPrayerGift = (days: number) => PRAYER_MILESTONES.find(item => item.days > days) ?? null;

/** 通算の日数で届いた特別な品。前の版で過ぎていた分も、次の祈りでまとめて授かる */
const listPrayerGifts = (state: GameState, days: number): PartId[] =>
  PRAYER_MILESTONES.filter(item => item.days <= days && !countOwned(state, item.part)).map(({ part }) => part);

/** もう十分に持っていて、これ以上は授からない品 */
export const isFull = (state: GameState, id: PartId): boolean => !limitParts(state, [id]).length;

/** その日に選んだ品。木を育てた日には無い */
export const getDayGift = (state: GameState, timestamp: number): DayGiftId | undefined =>
  state.prayers.find(prayer => prayer.giftId && !prayer.isExtra && dayKey(prayer.timestamp) === dayKey(timestamp))?.giftId;

/**
 * 祈りを何に込めるか。その日の1回目は選んだとおり。2回目からは何も増えないので、木があれば木の年輪に残し、
 * 木が無ければ、その日の品に込める
 */
export const getPrayerAim = (state: GameState, { treeId, giftId }: PrayerAim, timestamp: number): PrayerAim => {
  if (!hasPrayedOn(state, timestamp)) return giftId && !isFull(state, giftId) ? { giftId } : { treeId };
  const known = findPrayedTree(state, treeId, timestamp) ?? listTrees(state)[0];
  return known ? { treeId: known } : { giftId: getDayGift(state, timestamp) ?? giftId ?? 'path-1' };
};

/** 木のほかに、その日に選べる品の数 */
const GIFTS_A_DAY = 2;

/**
 * その日に選べる品。日付だけで決まり、開き直しても変わらない。
 * 順をまぜて2つずつ出すので、3日でどの品も一度ずつ巡る。十分に持っている品は、ほかの品に替える
 */
export const listTodaysGifts = (state: GameState, now: number): DayGiftId[] => {
  const at = new Date(now);
  const all = listDayGifts(getSeason(at));
  const day = Math.floor(Date.UTC(at.getFullYear(), at.getMonth(), at.getDate()) / 86400000);
  const turns = all.length / GIFTS_A_DAY;
  const round = Math.floor(day / turns);
  const order = all.map((id, i) => ({ id, rank: hash(`${round}/${i}`) })).sort((a, b) => a.rank - b.rank);
  const from = (day % turns) * GIFTS_A_DAY;
  return [...order.slice(from), ...order.slice(0, from)].map(({ id }) => id).filter(id => !isFull(state, id)).slice(0, GIFTS_A_DAY);
};

/** はじめに選んでおくもの。前の日と同じ品が今日もあればその品、無ければ続けて育てている木 */
export const getUsualAim = (state: GameState, now: number): PrayerAim => {
  const [treeId] = listTrees(state);
  const last = [...state.prayers].reverse().find(prayer => !prayer.isExtra)?.giftId;
  const giftId = last && listTodaysGifts(state, now).includes(last) ? last : undefined;
  return getPrayerAim(state, { treeId, giftId }, now);
};

/** 品を授かる祈り。木は育たず、枯れもしない */
const finishGift = (state: GameState, record: Omit<PrayerRecord, 'id' | 'treeId' | 'giftId'>, giftId: DayGiftId, rewardSeconds: number) => {
  const isFirst = !hasPrayedOn(state, record.timestamp);
  return settlePrayer(state, { ...record, giftId, ...(!isFirst && { isExtra: true as const }) }, isFirst ? [giftId] : [], rewardSeconds, {
    gift: { id: giftId, ...(isFirst && { isNew: true as const }) }
  });
};

/** from は祈る前からあった木。無ければ、grown を新しく植える */
const finishPrayer = (
  state: GameState,
  record: Omit<PrayerRecord, 'id' | 'treeId'>,
  from: TreeId | undefined,
  grown: TreeId | null,
  rewardSeconds: number
): { state: GameState; reward: Reward } | null => {
  if (!grown) return null;
  const { timestamp } = record;
  const known = findPrayedTree(state, from, timestamp) ?? null;
  const stageOf = (id: TreeId) => getTreeStage((parseTree(id) as TreeLook).growth);
  const tree: TreeReward = {
    id: grown,
    isNew: !known,
    isGrown: grown !== known,
    isPromoted: known !== null && stageOf(known) !== stageOf(grown)
  };
  const tended = known ? replaceTree(state, known, grown) : state;
  return settlePrayer(tended, { ...record, treeId: grown, ...(grown === known && { isExtra: true as const }) }, known ? [] : [grown], rewardSeconds, { tree });
};

/** 祈りを記録し、授かったものを渡す。state は、この祈りを数える前 */
const settlePrayer = (
  state: GameState,
  record: Omit<PrayerRecord, 'id'>,
  parts: PartId[],
  rewardSeconds: number,
  aim: Pick<Reward, 'tree' | 'gift'>
): { state: GameState; reward: Reward } => {
  const { timestamp } = record;
  const isFirst = !hasPrayedOn(state, timestamp);
  const at = new Date(timestamp);
  let culturalCapital = calculateBaseReward(rewardSeconds).culturalCapital;
  if (isFirst) {
    if (getCurrentSeasonalEvent(at)) culturalCapital += 20;
    if (getTimeOfDay(at) === 'morning') culturalCapital += 15;
  }
  const prayed: GameState = { ...state, activePrayer: null, prayers: [...state.prayers, { ...record, id: `prayer_${timestamp}` }] };
  const count = countPrayedDays(prayed);
  const gifts = isFirst ? listPrayerGifts(state, count) : [];
  const { state: next, reward } = applyReward(prayed, culturalCapital, [...parts, ...gifts]);
  return { state: next, reward: { ...reward, ...aim, ...(isFirst && { prayedDays: { count, gifts } }) } };
};

/** 所作の祈りを納める */
export const completeRitual = (state: GameState, ritual: Ritual) => {
  const { prayerType, question, startedAt } = ritual;
  const duration = Math.max(1, Math.round(ritual.duration));
  const word = cleanWord(ritual.word);
  const record = { prayerType, duration, timestamp: startedAt, question, ...(word && { word }) };
  const rewardSeconds = hasPrayedOn(state, startedAt) ? duration : Math.max(RITUAL_SECONDS, duration);
  const { treeId, giftId } = getPrayerAim(state, ritual, startedAt);
  return giftId ? finishGift(state, record, giftId, rewardSeconds) : finishPrayer(state, record, treeId, getRitualTree(state, { ...ritual, treeId }), rewardSeconds);
};

/** はじめのひと呼吸で、祠のまわりに現れるもの。物は社から続くマスにしか置けないので、敷石の先に鳥居が立つ */
const FOUNDING_PARTS = [['path-1', 0, 1], ['torii-1', 0, 2]] as const;
const FOUNDING_TREE = { x: 1, y: 0 } as const;

/** 神社をひらく。はじめのひと呼吸を最初の祈りとして記録し、鳥居と1本目の木を境内に置く。placed は現れる順 */
export const foundShrine = (state: GameState, startedAt: number, duration: number): { state: GameState; treeId: TreeId } | null => {
  const prayed = completeRitual(state, { prayerType: PRAYER_TYPES[0]?.id ?? '', question: '', word: '', startedAt, duration, breaths: BREATHS.usual });
  const treeId = prayed?.reward.tree?.id;
  if (!prayed || !treeId) return null;
  const withTorii = FOUNDING_PARTS.reduce((next, [partId, x, y]) => placePart(next, partId, x, y), prayed.state);
  return { state: placePart(withTorii, treeId, FOUNDING_TREE.x, FOUNDING_TREE.y), treeId };
};

/** 静かな祈りを終える。閉じている間に終わった祈りは、終わった時刻の記録にする */
export const completePrayer = (state: GameState, now: number) => {
  const active = state.activePrayer;
  if (!active || now < active.endsAt) return null;
  const { prayerType, duration, endsAt } = active;
  const record = { prayerType, duration, timestamp: endsAt };
  const { treeId, giftId } = getPrayerAim(state, active, endsAt);
  return giftId ? finishGift(state, record, giftId, duration) : finishPrayer(state, record, treeId, getQuietTree(state, { ...active, treeId }), duration);
};

/** 言葉を思い出させる日数。1年より先は、毎年の同じ日 */
const MEMORY_DAYS = [100, 30, 7];
/** 言葉を見せたあと、次まで空ける日数。毎日だと、特別でなくなる */
const MEMORY_REST = 7;

export const countDays = (from: number, to: number) =>
  Math.round((new Date(to).setHours(0, 0, 0, 0) - new Date(from).setHours(0, 0, 0, 0)) / 86400000);

/** ちょうど1年前、100日前などに残した言葉。見せた日のうちは、読むまで同じものを返す */
export const findMemory = (state: GameState, now: number): { prayer: PrayerRecord; label: string } | null => {
  if (state.memory) {
    const rested = countDays(state.memory.at, now);
    if (rested === 0 ? state.memory.isOpened : rested > 0 && rested < MEMORY_REST) return null;
  }
  // 誕生日に自分へ宛てた言葉は、次の誕生日まで見せない
  const written = state.prayers.filter(prayer => prayer.word && prayer.question !== BIRTHDAY.question.text);
  const today = new Date(now);
  const sameDay = (date: Date) => {
    const found = written.filter(prayer => dayKey(prayer.timestamp) === dayKey(date.getTime()));
    return found[found.length - 1];
  };
  const first = Math.min(...written.map(prayer => new Date(prayer.timestamp).getFullYear()));
  for (let years = 1; today.getFullYear() - years >= first; years += 1) {
    const prayer = sameDay(new Date(today.getFullYear() - years, today.getMonth(), today.getDate(), 12));
    if (prayer) return { prayer, label: `${years}年前の今日` };
  }
  for (const days of MEMORY_DAYS) {
    const prayer = sameDay(new Date(today.getFullYear(), today.getMonth(), today.getDate() - days, 12));
    if (prayer) return { prayer, label: `${days}日前の今日` };
  }
  return null;
};

/** 言葉を見せたことか、読んだことを覚える */
export const noteMemory = (state: GameState, now: number, isOpened: boolean): GameState => {
  const { memory } = state;
  if (memory && countDays(memory.at, now) === 0 && (memory.isOpened || !isOpened)) return state;
  return { ...state, memory: { at: now, isOpened } };
};

// =============================================================================
// 参拝とご縁
// =============================================================================

/** その縁で参拝した社の、はじめての参拝。古い順 */
export const listGoenVisits = (visits: VisitRecord[], id: GoenId): VisitRecord[] =>
  visits
    .filter(isRewarded)
    .filter(
      (visit, i, counted) =>
        findGoen(visit.shrineName)?.id === id && counted.findIndex(item => item.shrineId === visit.shrineId) === i
    );

/** ご縁ごとの、参拝した社の数 */
export const countGoen = (visits: VisitRecord[]): Map<GoenId, number> => {
  const counted = new Set<string>();
  const counts = new Map<GoenId, number>();
  visits.filter(isRewarded).forEach(({ shrineId, shrineName }) => {
    const goen = findGoen(shrineName);
    if (!goen || counted.has(shrineId)) return;
    counted.add(shrineId);
    counts.set(goen.id, (counts.get(goen.id) ?? 0) + 1);
  });
  return counts;
};

/** 参拝した数に合わせて、ご縁の社を建てるか育てる。置いてある社は、その場で育つ */
export const syncGoen = (state: GameState): GameState =>
  Array.from(countGoen(state.visits)).reduce((current, [id, shrines]) => {
    const part = toGoenPart(id, getGoenLevel(shrines) || 1);
    if (hasPart(current, part)) return current;
    const isOld = (partId: string) => parseGoenPart(partId)?.goen.id === id;
    if (listEnshrined(current).some(item => isOld(item.partId))) {
      const grow = <T extends { partId: PartId }>(items: T[]) => items.map(item => (isOld(item.partId) ? { ...item, partId: part } : item));
      return { ...current, placed: grow(current.placed), islands: { ...current.islands, shrines: grow(current.islands.shrines) } };
    }
    const inventory = Object.fromEntries(Object.entries(current.inventory).filter(([partId]) => !isOld(partId)));
    return { ...current, inventory: addParts(inventory, [part]) };
  }, state);

/** 心に留めるか、やめる */
export const toggleBookmark = (state: GameState, shrine: Pick<Shrine, 'id' | 'name'>, now: number): GameState => {
  const rest = state.bookmarks.filter(item => item.shrineId !== shrine.id);
  if (rest.length < state.bookmarks.length) return { ...state, bookmarks: rest };
  return { ...state, bookmarks: [...rest, { shrineId: shrine.id, shrineName: shrine.name, timestamp: now }] };
};

/** 大きな神社の写し。1社につき1つだけ授かる */
const findNewYashiro = (state: GameState, shrineId: string): PartId | null => {
  const shrine = findGreatShrine(shrineId);
  if (!shrine) return null;
  const id = toYashiroId(shrine);
  return hasPart(state, id) ? null : id;
};

/** 写しができる前に参拝した神社の分を、あとから授ける */
export const grantMissingYashiro = (state: GameState): GameState =>
  state.visits.reduce((current, visit) => {
    const id = findNewYashiro(current, visit.shrineId);
    return id ? { ...current, inventory: addParts(current.inventory, [id]) } : current;
  }, state);

/** その写しを授かった参拝 */
export const findYashiroVisit = (state: GameState, shrine: GreatShrine): VisitRecord | undefined =>
  state.visits.find(visit => findGreatShrine(visit.shrineId) === shrine);

const getProgress = (before: GameState, after: GameState, shrine: Pick<Shrine, 'name'>): GoenProgress | undefined => {
  const goen = findGoen(shrine.name);
  if (!goen) return undefined;
  const shrines = countGoen(after.visits).get(goen.id) ?? 1;
  const level = getGoenLevel(shrines) || 1;
  return { id: goen.id, shrines, level, isGrown: level !== getGoenLevel(countGoen(before.visits).get(goen.id) ?? 0) };
};

type VisitResult = { state: GameState; reward: Reward; isFirstVisit: boolean };
type VisitedShrine = Pick<Shrine, 'id' | 'name'>;

/** before は、この参拝を数える前の状態。visited は、数えたあとの状態 */
const rewardVisit = (
  before: GameState,
  visited: GameState,
  shrine: VisitedShrine,
  isFirstVisit: boolean,
  isInner: boolean,
  random: Random
): VisitResult => {
  // 境内の社では、はじめての参拝に小物を1つだけ。くり返しは、記録に残す
  const parts = isInner && !isFirstVisit ? [] : pickOrnament(before, random);
  if (isInner) {
    // 節目も、証の鳥居も、本社の参拝で授かる
  } else if (isFirstVisit) {
    const count = countRewardedShrines(visited);
    // 前の版で過ぎていた節目の品も、次の参拝でまとめて授かる
    const reached = VISIT_MILESTONES.filter(({ shrines, parts: [part] }) => shrines === count || (shrines < count && part && !countOwned(before, part)));
    // 節目でないときも、参拝の証として鳥居を授かる
    parts.unshift(...(reached.length ? reached.flatMap(item => item.parts) : (['torii-1'] as PartId[])));
  } else {
    parts.push('path-1', 'path-1', 'fence-1');
  }
  // 天神さまの使いの牛
  if (findGoen(shrine.name)?.id === 'tenjin' && !countOwned(before, 'ox-1')) parts.unshift('ox-1');
  const kept = limitParts(before, parts);
  const goen = isFirstVisit ? getProgress(before, visited, shrine) : undefined;
  if (goen?.isGrown && goen.level === 1) kept.unshift(toGoenPart(goen.id, 1));
  const yashiro = findNewYashiro(before, shrine.id);
  if (yashiro) kept.unshift(yashiro);

  const { state: next, reward } = applyReward(visited, isInner ? 0 : isFirstVisit ? VISIT_CAPITAL.first : VISIT_CAPITAL.again, kept);
  // はじめて結んだご縁なら、分身の装いも授かる
  const wear = goen?.isGrown && goen.level === 1 ? findGoenWear(goen.id)?.id : undefined;
  const island = isFirstVisit && !isInner ? ISLANDS.find(item => item.shrines === countRewardedShrines(visited))?.id : undefined;
  return { state: syncGoen(next), reward: { ...reward, ...(goen && { goen }), ...(wear && { wear }), ...(island && { island }) }, isFirstVisit };
};

/** now には、着いたことを確かめた時刻を渡す。日付をまたぐ二年参りも、着いた日の参拝になる */
export const recordVisit = (
  state: GameState,
  shrine: VisitedShrine & { location: Pick<Shrine['location'], 'address'> },
  now: number,
  random: Random = Math.random
): VisitResult | null => {
  if (hasVisitedToday(state, shrine.id, now)) return null;

  const isInner = findHostId(shrine) !== undefined;
  const isFirstVisit = !state.visits.some(visit => visit.shrineId === shrine.id);
  const wish = state.bookmarks.find(item => item.shrineId === shrine.id);
  const visit: VisitRecord = {
    id: `visit_${now}`,
    shrineId: shrine.id,
    shrineName: shrine.name,
    address: shrine.location.address,
    timestamp: now,
    ...(wish && { wishedAt: wish.timestamp }),
    ...(isInner && { isInner: true as const })
  };
  const visited: GameState = {
    ...state,
    visits: [...state.visits, visit],
    bookmarks: state.bookmarks.filter(item => item !== wish),
    vows: returnVows(state.vows, shrine.id, now)
  };
  return isRewarded(visit) ? rewardVisit(state, visited, shrine, isFirstVisit, isInner, random) : { ...applyReward(visited, 0, []), isFirstVisit };
};

// =============================================================================
// おみくじ
// =============================================================================

/** その日に祈るか参拝すると、一度だけ引ける。慰霊の神社への参拝だけでは引けない */
export const canDrawOmikuji = (state: GameState, now: number): boolean => {
  const today = dayKey(now);
  if (state.omikuji && dayKey(state.omikuji.timestamp) === today) return false;
  const visits = state.visits.filter(visit => !isMemorialShrine(visit.shrineName));
  return [...visits, ...state.prayers].some(item => dayKey(item.timestamp) === today);
};

export const drawOmikuji = (
  state: GameState,
  now: number,
  random: Random = Math.random
): { state: GameState; result: OmikujiResult } | null => {
  if (!canDrawOmikuji(state, now)) return null;

  const total = OMIKUJI.reduce((sum, item) => sum + item.weight, 0);
  let rest = random() * total;
  const drawn =
    OMIKUJI.find(item => {
      rest -= item.weight;
      return rest < 0;
    }) ?? pick(OMIKUJI, () => 0);

  const slip = pick(drawn.slips, random);
  // 縁起物は引いた時点で手もとに入る。包みを開く前に閉じても失わない
  const charm = pickCharm(state, now, random);
  const result: OmikujiResult = {
    rank: drawn.rank,
    message: slip.message,
    number: slip.number,
    timestamp: now,
    ...(charm && { charm })
  };
  const next: GameState = { ...state, omikuji: result, slips: listSlips(state) };
  return {
    state: charm
      ? receiveCharm(next, { id: charm, at: now, from: 'omikuji', rank: result.rank, number: slip.number })
      : { ...next, charmChoices: state.charmChoices + 1 },
    result
  };
};

/** 手もとにあるおみくじ。結ぶか決めずに閉じた紙も、失わずに残す */
export const listSlips = ({ slips, omikuji }: Pick<GameState, 'slips' | 'omikuji'>): OmikujiResult[] =>
  omikuji && !omikuji.fate ? [...slips, omikuji] : slips;

/** 引いたおみくじを、境内に結ぶ。はじめて結ぶときは、運勢によらず結び所を授かる */
export const tieOmikuji = (state: GameState): { state: GameState; parts: PartId[] } | null => {
  const { omikuji } = state;
  if (!omikuji || omikuji.fate) return null;
  const parts: PartId[] = hasPart(state, 'musubi-1') ? [] : ['musubi-1'];
  return {
    state: { ...state, omikuji: { ...omikuji, fate: 'tied' }, tiedSlips: state.tiedSlips + 1, inventory: addParts(state.inventory, parts) },
    parts
  };
};

/** 持ち帰る。参拝帳で読み返せる */
export const keepOmikuji = (state: GameState): GameState => {
  const { omikuji } = state;
  if (!omikuji || omikuji.fate) return state;
  const kept: OmikujiResult = { ...omikuji, fate: 'kept' };
  return { ...state, omikuji: kept, slips: [...state.slips, kept] };
};
