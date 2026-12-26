// 境内のまわりの小島。参拝した神社の数で渡れるようになり、授かった社を祀れる。減ることも、閉じることもない

import { canEnshrine, getIsland, Island, ISLAND_NAME_LENGTH, ISLANDS } from '../constants/islands';
import { GameState, IslandId, IslandShrine, PartId } from '../types';
import { addParts, countRewardedShrines, takeParts } from './shrineGame';

export const isIslandOpen = (state: GameState, id: IslandId): boolean => countRewardedShrines(state) >= getIsland(id).shrines;

export const listOpenIslands = (state: GameState): Island[] => {
  const shrines = countRewardedShrines(state);
  return ISLANDS.filter(island => shrines >= island.shrines);
};

export const getNextIsland = (state: GameState): Island | null => {
  const shrines = countRewardedShrines(state);
  return ISLANDS.find(island => island.shrines > shrines) ?? null;
};

export const getIslandName = (state: GameState, id: IslandId): string => state.islands.names[id] ?? getIsland(id).name;

export const listIslandShrines = (state: GameState, id: IslandId): IslandShrine[] =>
  state.islands.shrines.filter(({ islandId }) => islandId === id);

export const getIslandShrine = (state: GameState, id: IslandId, slot: number): IslandShrine | undefined =>
  state.islands.shrines.find(item => item.islandId === id && item.slot === slot);

/** いちばん手前の、空いている場所。無ければ null */
export const findOpenSlot = (state: GameState, id: IslandId): number | null => {
  const slot = getIsland(id).slots.findIndex((_, i) => !getIslandShrine(state, id, i));
  return slot < 0 ? null : slot;
};

/** 手もとの社を祀る */
export const enshrine = (state: GameState, islandId: IslandId, slot: number, partId: PartId): GameState => {
  if (!canEnshrine(partId) || (state.inventory[partId] ?? 0) < 1) return state;
  if (!isIslandOpen(state, islandId) || !getIsland(islandId).slots[slot] || getIslandShrine(state, islandId, slot)) return state;
  return {
    ...state,
    inventory: takeParts(state.inventory, [partId]),
    islands: { ...state.islands, shrines: [...state.islands.shrines, { islandId, slot, partId }] }
  };
};

/** 手もとに戻す */
export const removeShrine = (state: GameState, islandId: IslandId, slot: number): GameState => {
  const target = getIslandShrine(state, islandId, slot);
  if (!target) return state;
  return {
    ...state,
    inventory: addParts(state.inventory, [target.partId]),
    islands: { ...state.islands, shrines: state.islands.shrines.filter(item => item !== target) }
  };
};

/** 空にすると、もとの名に戻る */
export const nameIsland = (state: GameState, id: IslandId, name: string): GameState => {
  const names = { ...state.islands.names };
  const next = name.trim().slice(0, ISLAND_NAME_LENGTH);
  if (next && next !== getIsland(id).name) names[id] = next;
  else delete names[id];
  return { ...state, islands: { ...state.islands, names } };
};
