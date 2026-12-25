// =============================================================================
// 境内を育てる規則。画面にも保存にも触れない純粋な関数だけを置く
// =============================================================================

import {
  GREAT_TREE_COST,
  LAND_STAGES,
  OMIKUJI,
  ORNAMENT_POOL,
  STARTER_PARTS,
  VISIT_CAPITAL,
  VISIT_MILESTONES
} from '../constants/shrineParts';
import { findGoen, getGoenLevel, parseGoenPart, toGoenPart } from '../constants/goen';
import { findGreatShrine, toYashiroId } from '../constants/greatShrines';
import { isMemorialShrine } from '../constants/memorialShrines';
import { PRAYER_TYPES } from '../constants/prayerTypes';
import { TREE_NAME_LENGTH, WORD_LENGTH } from '../constants/questions';
import { getVarietyFor, parseTree, toTreeId, TREE_SPECIES, TreeLook } from '../constants/trees';
import {
  ActivePrayer,
  GameState,
  GoenId,
  GoenProgress,
  GreatShrine,
  LandStage,
  OmikujiResult,
  PartId,
  PlacedPart,
  PrayerRecord,
  Reward,
  Ritual,
  Shrine,
  TreeId,
  TreeSpecies,
  VisitRecord
} from '../types';
import { calculateBaseReward, getCurrentSeasonalEvent, getTimeOfDay } from './index';
import { hash } from './hash';
import { getSky } from './skyUtils';

type Random = () => number;

const pick = <T,>(items: T[], random: Random): T =>
  items[Math.min(items.length - 1, Math.floor(random() * items.length))] as T;

const addParts = (inventory: GameState['inventory'], parts: PartId[]) => {
  const next = { ...inventory };
  parts.forEach(id => {
    next[id] = (next[id] ?? 0) + 1;
  });
  return next;
};

/** 無くなった部品の行は残さない。木は1本ごとに番号が違い、0の行が増えていくため */
const takeParts = (inventory: GameState['inventory'], parts: PartId[]) => {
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
  visits: [],
  prayers: [],
  treeNames: {},
  bookmarks: [],
  guests: {},
  omikuji: null,
  customShrines: [],
  activePrayer: null,
  settings: { sound: true, sky: 'auto' }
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

/** 本殿か、すでに置いた物の隣にだけ置ける */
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

const hasPart = (state: GameState, id: PartId): boolean =>
  (state.inventory[id] ?? 0) > 0 || state.placed.some(item => item.partId === id);

/** 種がたまたま重なっても、同じ番号の木は作らない */
const growTree = (state: GameState, look: TreeLook): TreeId => {
  const id = toTreeId(look);
  return hasPart(state, id) ? growTree(state, { ...look, seed: look.seed + 1 }) : id;
};

/** その木を育てた祈り。古い順 */
export const findTreePrayers = (state: GameState, id: PartId): PrayerRecord[] =>
  state.prayers.filter(prayer => prayer.treeId === id).sort((a, b) => a.timestamp - b.timestamp);

/** 寄せられる木。古い順。名前を付けた木は、大切にしているものとして外す */
export const getJoinableTrees = (state: GameState, species: TreeSpecies): TreeId[] => {
  const grownAt = new Map(state.prayers.map(prayer => [prayer.treeId, prayer.timestamp]));
  return (Object.keys(state.inventory) as TreeId[])
    .filter(id => {
      const look = parseTree(id);
      return look?.species === species && look.grade === 1 && !state.treeNames[id];
    })
    .sort((a, b) => (grownAt.get(a) ?? 0) - (grownAt.get(b) ?? 0));
};

/** 手もとの同じ種類の木を5本寄せて、大木を1本にする。5つの祈りは大木に受け継がれる */
export const joinTrees = (state: GameState, species: TreeSpecies): { state: GameState; treeId: TreeId } | null => {
  const joined = getJoinableTrees(state, species).slice(0, GREAT_TREE_COST);
  if (joined.length < GREAT_TREE_COST) return null;
  const last = parseTree(joined[joined.length - 1] as TreeId) as TreeLook;
  const treeId = growTree(state, { ...last, grade: 2, seed: hash(joined.join()) });
  return {
    treeId,
    state: {
      ...state,
      inventory: addParts(takeParts(state.inventory, joined), [treeId]),
      prayers: state.prayers.map(prayer =>
        prayer.treeId && joined.includes(prayer.treeId) ? { ...prayer, treeId } : prayer
      )
    }
  };
};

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

/**
 * 木がまだ1本ずつ分かれていなかった頃の記録を、1本ごとの木に置き換える。
 * 古い祈りから順に、大木へ5つずつ、ふつうの木へ1つずつ結びつける
 */
export const separateTrees = (state: GameState): GameState =>
  TREE_SPECIES.reduce((current, species) => {
    const partId = PRAYER_TYPES.map(type => type.partId).find(id => id.startsWith(species));
    const types = PRAYER_TYPES.filter(type => type.partId === partId).map(type => type.id);
    const unknown = current.prayers
      .filter(prayer => !prayer.treeId && types.includes(prayer.prayerType))
      .sort((a, b) => a.timestamp - b.timestamp);
    let next = current;
    let count = 0;
    const grow = (grade: TreeLook['grade']): TreeId => {
      count += 1;
      const treeId = growTree(next, { species, grade, variety: 0, height: 4, seed: hash(`${species}/${grade}/${count}`) });
      const taken = new Set(unknown.splice(0, grade === 2 ? GREAT_TREE_COST : 1).map(prayer => prayer.id));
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

/** 節目の数え方。慰霊の神社は、報酬に関わる数には入れない */
export const countRewardedShrines = (state: GameState): number =>
  new Set(state.visits.filter(visit => !isMemorialShrine(visit.shrineName)).map(visit => visit.shrineId)).size;

export const hasVisitedToday = (state: GameState, shrineId: string, now: number): boolean =>
  state.visits.some(
    visit => visit.shrineId === shrineId && dayKey(visit.timestamp) === dayKey(now)
  );

/** 祈りか参拝をした日が、今日または昨日まで何日続いているか */
export const calculateStreak = (state: GameState, now: number): number => {
  const days = new Set([...state.visits, ...state.prayers].map(item => dayKey(item.timestamp)));
  const cursor = new Date(now);
  if (!days.has(dayKey(cursor.getTime()))) cursor.setDate(cursor.getDate() - 1);

  let streak = 0;
  while (days.has(dayKey(cursor.getTime()))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
};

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

export const startPrayer = (state: GameState, prayerType: string, duration: number, now: number): GameState => ({
  ...state,
  activePrayer: { prayerType, duration, endsAt: now + duration * 1000 }
});

export const cancelPrayer = (state: GameState): GameState => ({ ...state, activePrayer: null });

/** 所作の祈りは短くても、その日の1回目はこの秒数の静かな祈りと同じに数える */
const RITUAL_SECONDS = 180;
/** 静かな祈りの長さ（分）ごとの、木の高さ */
const QUIET_HEIGHTS = [[30, 9], [15, 8], [10, 7], [5, 5], [3, 4]] as const;
/** 所作の祈りで、納められるようになる息の数、木が育ちきる数、最後の数 */
export const BREATHS = { least: 3, usual: 6, most: 12 } as const;

type Seedling = Pick<PrayerRecord, 'prayerType' | 'timestamp' | 'word'>;

/** その祈りで育つ木。祈っている間に見せる木と、受け取る木が同じになるよう、始めに決まることだけから求める */
const sprout = (state: GameState, { prayerType, timestamp, word = '' }: Seedling, height: number): TreeId | null => {
  const type = PRAYER_TYPES.find(item => item.id === prayerType);
  if (!type) return null;
  return growTree(state, {
    species: type.partId.split('-')[0] as TreeSpecies,
    grade: 1,
    variety: getVarietyFor(getSky('auto', new Date(timestamp))),
    height: Math.max(0, Math.min(9, height)),
    seed: hash(`${timestamp}/${word}`)
  });
};

const cleanWord = (word: string) => word.trim().slice(0, WORD_LENGTH);

/** 所作の祈りで育つ木 */
export const getRitualTree = (state: GameState, { prayerType, startedAt, word, breaths }: Omit<Ritual, 'duration' | 'question'>) =>
  sprout(state, { prayerType, timestamp: startedAt, word: cleanWord(word) }, breaths - BREATHS.least);

/** 静かな祈りで育つ木 */
export const getQuietTree = (state: GameState, { prayerType, duration, endsAt }: ActivePrayer) =>
  sprout(state, { prayerType, timestamp: endsAt }, QUIET_HEIGHTS.find(([minutes]) => duration >= minutes * 60)?.[1] ?? 3);

const finishPrayer = (
  state: GameState,
  record: Omit<PrayerRecord, 'id' | 'treeId'>,
  treeId: TreeId | null,
  rewardSeconds: number
): { state: GameState; reward: Reward } | null => {
  if (!treeId) return null;
  const { timestamp } = record;
  const at = new Date(timestamp);
  let culturalCapital = calculateBaseReward(rewardSeconds).culturalCapital;
  if (!hasPrayedOn(state, timestamp)) {
    if (getCurrentSeasonalEvent(at)) culturalCapital += 20;
    if (getTimeOfDay(at) === 'morning') culturalCapital += 15;
  }

  const paths = Math.min(5, Math.floor(rewardSeconds / 180));
  return applyReward(
    {
      ...state,
      activePrayer: null,
      prayers: [...state.prayers, { ...record, id: `prayer_${timestamp}`, treeId }]
    },
    culturalCapital,
    [treeId, ...Array<PartId>(paths).fill('path-1')]
  );
};

const hasPrayedOn = (state: GameState, timestamp: number): boolean =>
  state.prayers.some(item => dayKey(item.timestamp) === dayKey(timestamp));

/** 所作の祈りを納める */
export const completeRitual = (state: GameState, ritual: Ritual) => {
  const { prayerType, question, startedAt } = ritual;
  const duration = Math.max(1, Math.round(ritual.duration));
  const word = cleanWord(ritual.word);
  return finishPrayer(
    state,
    { prayerType, duration, timestamp: startedAt, question, ...(word && { word }) },
    getRitualTree(state, ritual),
    hasPrayedOn(state, startedAt) ? duration : Math.max(RITUAL_SECONDS, duration)
  );
};

/** 静かな祈りを終える。閉じている間に終わった祈りは、終わった時刻の記録にする */
export const completePrayer = (state: GameState, now: number) => {
  const active = state.activePrayer;
  if (!active || now < active.endsAt) return null;
  const { prayerType, duration, endsAt } = active;
  return finishPrayer(state, { prayerType, duration, timestamp: endsAt }, getQuietTree(state, active), duration);
};

/** 言葉を思い出させる日数。1年より先は、毎年の同じ日 */
const MEMORY_DAYS = [100, 30, 7];

/** ちょうど1年前、100日前などに残した言葉 */
export const findMemory = (state: GameState, now: number): { prayer: PrayerRecord; label: string } | null => {
  const written = state.prayers.filter(prayer => prayer.word);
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

// =============================================================================
// 参拝とご縁
// =============================================================================

/** その縁で参拝した社の、はじめての参拝。古い順 */
export const listGoenVisits = (visits: VisitRecord[], id: GoenId): VisitRecord[] =>
  visits.filter(
    (visit, i) =>
      findGoen(visit.shrineName)?.id === id && visits.findIndex(item => item.shrineId === visit.shrineId) === i
  );

/** ご縁ごとの、参拝した社の数 */
export const countGoen = (visits: VisitRecord[]): Map<GoenId, number> => {
  const counted = new Set<string>();
  const counts = new Map<GoenId, number>();
  visits.forEach(({ shrineId, shrineName }) => {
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
    if (current.placed.some(item => isOld(item.partId))) {
      return { ...current, placed: current.placed.map(item => (isOld(item.partId) ? { ...item, partId: part } : item)) };
    }
    const inventory = Object.fromEntries(Object.entries(current.inventory).filter(([partId]) => !isOld(partId)));
    return { ...current, inventory: addParts(inventory, [part]) };
  }, state);

/** 心に留めるか、やめる */
export const toggleBookmark = (state: GameState, shrine: Shrine, now: number): GameState => {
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

const getProgress = (before: GameState, after: GameState, shrine: Shrine): GoenProgress | undefined => {
  const goen = findGoen(shrine.name);
  if (!goen) return undefined;
  const shrines = countGoen(after.visits).get(goen.id) ?? 1;
  const level = getGoenLevel(shrines) || 1;
  return { id: goen.id, shrines, level, isGrown: level !== getGoenLevel(countGoen(before.visits).get(goen.id) ?? 0) };
};

export const recordVisit = (
  state: GameState,
  shrine: Shrine,
  now: number,
  random: Random = Math.random
): { state: GameState; reward: Reward; isFirstVisit: boolean } | null => {
  if (hasVisitedToday(state, shrine.id, now)) return null;

  const isFirstVisit = !state.visits.some(visit => visit.shrineId === shrine.id);
  const wish = state.bookmarks.find(item => item.shrineId === shrine.id);
  const visited: GameState = {
    ...state,
    visits: [
      ...state.visits,
      {
        id: `visit_${now}`,
        shrineId: shrine.id,
        shrineName: shrine.name,
        address: shrine.location.address,
        timestamp: now,
        ...(wish && { wishedAt: wish.timestamp })
      }
    ],
    bookmarks: state.bookmarks.filter(item => item !== wish)
  };

  if (isMemorialShrine(shrine.name)) return { ...applyReward(visited, 0, []), isFirstVisit };

  const parts: PartId[] = [pick(ORNAMENT_POOL, random)];
  if (isFirstVisit) {
    const count = countRewardedShrines(visited);
    const milestone = VISIT_MILESTONES.find(item => item.shrines === count);
    // 節目でないときも、参拝の証として鳥居を授かる
    parts.unshift(...(milestone?.parts ?? (['torii-1'] as PartId[])));
  } else {
    parts.push('path-1', 'path-1');
  }
  const goen = isFirstVisit ? getProgress(state, visited, shrine) : undefined;
  if (goen?.isGrown && goen.level === 1) parts.unshift(toGoenPart(goen.id, 1));
  const yashiro = findNewYashiro(state, shrine.id);
  if (yashiro) parts.unshift(yashiro);

  const { state: next, reward } = applyReward(visited, isFirstVisit ? VISIT_CAPITAL.first : VISIT_CAPITAL.again, parts);
  return { state: syncGoen(next), reward: goen ? { ...reward, goen } : reward, isFirstVisit };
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
): { state: GameState; result: OmikujiResult; parts: PartId[] } | null => {
  if (!canDrawOmikuji(state, now)) return null;

  const total = OMIKUJI.reduce((sum, item) => sum + item.weight, 0);
  let rest = random() * total;
  const drawn =
    OMIKUJI.find(item => {
      rest -= item.weight;
      return rest < 0;
    }) ?? pick(OMIKUJI, () => 0);

  let parts: PartId[] = [pick(ORNAMENT_POOL, random)];
  if (drawn.rank === '大吉') parts = [...parts, pick(ORNAMENT_POOL, random)];
  if (drawn.rank === '凶') parts = ['musubi-1'];

  const result: OmikujiResult = {
    rank: drawn.rank,
    message: pick(drawn.messages, random),
    timestamp: now
  };
  return {
    state: { ...state, omikuji: result, inventory: addParts(state.inventory, parts) },
    result,
    parts
  };
};
