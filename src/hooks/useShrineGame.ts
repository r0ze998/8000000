import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { STORAGE_KEYS } from '../constants';
import { GameSettings, GameState, GuestId, PartId, Ritual, Shrine, TreeId, TreeSpecies } from '../types';
import { saveToLocalStorage } from '../utils';
import { loadGame, parseGameState } from '../utils/gameStorage';
import { meetGuests } from '../utils/guests';
import * as rules from '../utils/shrineGame';

/** 境内と記録の状態。変わるたびに端末へ保存する。App で1度だけ使い、props で配る */
export function useShrineGame() {
  const [loaded] = useState(loadGame);
  const [state, setState] = useState<GameState>(loaded.state);
  const [saveFailed, setSaveFailed] = useState(false);
  const stateRef = useRef(state);

  const commit = useCallback((next: GameState) => {
    if (next === stateRef.current) return;
    stateRef.current = next;
    setState(next);
    setSaveFailed(!saveToLocalStorage(STORAGE_KEYS.GAME, next));
  }, []);

  // 別のタブでの変更を取り込み、古い状態で上書きしないようにする
  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEYS.GAME || !event.newValue) return;
      try {
        const next = parseGameState(JSON.parse(event.newValue));
        if (!next) return;
        stateRef.current = next;
        setState(next);
      } catch {
        // 読めない変更は無視する
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const actions = useMemo(() => {
    const current = () => stateRef.current;
    const commitResult = <T extends { state: GameState }>(result: T | null): T | null => {
      if (result) commit(result.state);
      return result;
    };
    return {
      placePart: (id: PartId, x: number, y: number) => {
        const before = current();
        commit(rules.placePart(before, id, x, y));
        return current() !== before;
      },
      rotatePart: (x: number, y: number) => commit(rules.rotatePart(current(), x, y)),
      storePart: (x: number, y: number) => commit(rules.storePart(current(), x, y)),
      /** できあがった大木の番号。足りなければ null */
      joinTrees: (species: TreeSpecies) => commitResult(rules.joinTrees(current(), species))?.treeId ?? null,
      nameTree: (id: TreeId, name: string) => commit(rules.nameTree(current(), id, name)),
      writeWord: (prayerId: string, word: string) => commit(rules.writeWord(current(), prayerId, word)),
      meetGuests: (ids: GuestId[]) => commit(meetGuests(current(), ids, Date.now())),
      startPrayer: (prayerType: string, duration: number) =>
        commit(rules.startPrayer(current(), prayerType, duration, Date.now())),
      completeRitual: (ritual: Ritual) => commitResult(rules.completeRitual(current(), ritual)),
      cancelPrayer: () => commit(rules.cancelPrayer(current())),
      completePrayer: () => commitResult(rules.completePrayer(current(), Date.now())),
      recordVisit: (shrine: Shrine) => commitResult(rules.recordVisit(current(), shrine, Date.now())),
      toggleBookmark: (shrine: Shrine) => commit(rules.toggleBookmark(current(), shrine, Date.now())),
      drawOmikuji: () => commitResult(rules.drawOmikuji(current(), Date.now())),
      addShrine: (shrine: Shrine) =>
        commit({ ...current(), customShrines: [...current().customShrines, shrine] }),
      updateSettings: (settings: Partial<GameSettings>) =>
        commit({ ...current(), settings: { ...current().settings, ...settings } }),
      /** 書き出したファイルの中身で置き換える。読めなければ null */
      restore: (value: unknown) => {
        const next = parseGameState(value);
        if (next) commit(next);
        return next;
      },
      reset: () => commit(rules.createInitialState())
    };
  }, [commit]);

  return { state, saveFailed, wasBroken: loaded.wasBroken, ...actions };
}

export type ShrineGame = ReturnType<typeof useShrineGame>;

export default useShrineGame;
