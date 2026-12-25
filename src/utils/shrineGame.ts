// =============================================================================
// 境内を育てる規則。画面にも保存にも触れない純粋な関数だけを置く
// =============================================================================

import {
  GREAT_TREE_COST,
  GREAT_TREES,
  LAND_STAGES,
  OMIKUJI,
  ORNAMENT_POOL,
  STARTER_PARTS,
  VISIT_CAPITAL,
  VISIT_MILESTONES
} from '../constants/shrineParts';
import { findGreatShrine, toYashiroId } from '../constants/greatShrines';
import { isMemorialShrine } from '../constants/memorialShrines';
import { PRAYER_TYPES } from '../constants/prayerTypes';
import {
  GameState,
  GreatShrine,
  LandStage,
  OmikujiResult,
  PartId,
  PlacedPart,
  Reward,
  Shrine,
  VisitRecord
} from '../types';
import { calculateBaseReward, getCurrentSeasonalEvent, getTimeOfDay } from './index';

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

export const createInitialState = (): GameState => ({
  version: 1,
  culturalCapital: 0,
  inventory: addParts({}, STARTER_PARTS),
  placed: [],
  visits: [],
  prayers: [],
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
    inventory: { ...state.inventory, [partId]: owned - 1 },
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

/** 手もとの同じ木を寄せて、大木を1本にする。足りなければ何もしない */
export const joinTrees = (state: GameState, id: PartId): GameState => {
  const great = GREAT_TREES[id];
  const owned = state.inventory[id] ?? 0;
  if (!great || owned < GREAT_TREE_COST) return state;
  return {
    ...state,
    inventory: addParts({ ...state.inventory, [id]: owned - GREAT_TREE_COST }, [great])
  };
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

export const startPrayer = (
  state: GameState,
  prayerType: string,
  duration: number,
  now: number,
  shrineName?: string
): GameState => ({
  ...state,
  activePrayer: { prayerType, duration, endsAt: now + duration * 1000, shrineName }
});

export const cancelPrayer = (state: GameState): GameState => ({ ...state, activePrayer: null });

export const completePrayer = (
  state: GameState,
  now: number
): { state: GameState; reward: Reward } | null => {
  const active = state.activePrayer;
  const type = PRAYER_TYPES.find(item => item.id === active?.prayerType);
  if (!active || !type || now < active.endsAt) return null;

  // 閉じている間に終わった祈りは、終わった時刻の記録にする
  const { endsAt, duration, prayerType, shrineName } = active;
  const isFirstToday = !state.prayers.some(item => dayKey(item.timestamp) === dayKey(endsAt));
  const finishedAt = new Date(endsAt);

  let culturalCapital = calculateBaseReward(duration).culturalCapital;
  if (isFirstToday) {
    if (getCurrentSeasonalEvent(finishedAt)) culturalCapital += 20;
    if (getTimeOfDay(finishedAt) === 'morning') culturalCapital += 15;
  }

  const paths = Math.min(5, Math.floor(duration / 180));
  return applyReward(
    {
      ...state,
      activePrayer: null,
      prayers: [
        ...state.prayers,
        { id: `prayer_${endsAt}`, prayerType, duration, timestamp: endsAt, shrineName }
      ]
    },
    culturalCapital,
    [type.partId, ...Array<PartId>(paths).fill('path-1')]
  );
};

const hasPart = (state: GameState, id: PartId): boolean =>
  (state.inventory[id] ?? 0) > 0 || state.placed.some(item => item.partId === id);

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

export const recordVisit = (
  state: GameState,
  shrine: Shrine,
  now: number,
  random: Random = Math.random
): { state: GameState; reward: Reward; isFirstVisit: boolean } | null => {
  if (hasVisitedToday(state, shrine.id, now)) return null;

  const isFirstVisit = !state.visits.some(visit => visit.shrineId === shrine.id);
  const visited: GameState = {
    ...state,
    visits: [
      ...state.visits,
      {
        id: `visit_${now}`,
        shrineId: shrine.id,
        shrineName: shrine.name,
        address: shrine.location.address,
        timestamp: now
      }
    ]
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
  const yashiro = findNewYashiro(state, shrine.id);
  if (yashiro) parts.unshift(yashiro);

  return {
    ...applyReward(visited, isFirstVisit ? VISIT_CAPITAL.first : VISIT_CAPITAL.again, parts),
    isFirstVisit
  };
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
