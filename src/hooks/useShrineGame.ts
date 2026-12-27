import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { STORAGE_KEYS } from '../constants';
import { Avatar, Birth, CharmId, GameSettings, GameState, GuestId, IslandId, MonthDay, Mourning, PartId, PrayerAim, Reward, Ritual, RoomItemId, RoomPlace, WearId, Shrine, TreeId, Ujigami } from '../types';
import { ArrivalReading } from '../types/ledger';
import { saveToLocalStorage } from '../utils';
import { loadGame, parseGameState } from '../utils/gameStorage';
import { arrive, getArrival, leaveArrival } from '../utils/arrival';
import * as away from '../utils/away';
import { getStarYear, hasNewTurn } from '../utils/birth';
import { chooseCharm, receiveCharmPacks } from '../utils/charms';
import { meetGuests } from '../utils/guests';
import * as islands from '../utils/islands';
import { clearLedger, noteInLedger, restoreLedger } from '../utils/ledgerStore';
import * as room from '../utils/room';
import * as rules from '../utils/shrineGame';
import { loadSnapshot } from '../utils/billing';
import { countThreads, tailorWear } from '../utils/wear';
import * as matsuri from '../utils/matsuri';
import * as ujigami from '../utils/ujigami';
import * as vows from '../utils/vows';

/** 境内と記録の状態。変わるたびに端末へ保存する。App で1度だけ使い、props で配る */
export function useShrineGame() {
  const [loaded] = useState(loadGame);
  const [state, setState] = useState<GameState>(loaded.state);
  const [saveFailed, setSaveFailed] = useState(false);
  const stateRef = useRef(state);

  const commit = useCallback((next: GameState, options?: Parameters<typeof noteInLedger>[1]) => {
    const before = stateRef.current;
    if (next === before) return;
    stateRef.current = next;
    setState(next);
    setSaveFailed(!saveToLocalStorage(STORAGE_KEYS.GAME, next));
    // 台帳に書くことは、どれも祈りか参拝か氏神さまから生まれる
    if (next.visits !== before.visits || next.prayers !== before.prayers || next.ujigami !== before.ujigami) {
      noteInLedger(next, options);
    }
  }, []);

  // 台帳ができる前の記録と、書きそびれた分を補う
  useEffect(() => {
    noteInLedger(stateRef.current, { isBackfill: true });
    commit(receiveCharmPacks(stateRef.current, loadSnapshot(), Date.now()));
  }, [commit]);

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
    /** この祈りか参拝で届いた、社の中の品と糸を添える */
    const withArrivals = <T extends { state: GameState; reward: Reward }>(result: T | null): T | null => {
      const roomItems = result ? room.findArrivedItems(current(), result.state) : [];
      if (!result) return null;
      const hasThread = countThreads(result.state) > countThreads(current());
      return { ...result, reward: { ...result.reward, ...(roomItems.length && { roomItems }), ...(hasThread && { thread: true as const }) } };
    };
    return {
      placePart: (id: PartId, x: number, y: number) => {
        const before = current();
        commit(rules.placePart(before, id, x, y));
        return current() !== before;
      },
      rotatePart: (x: number, y: number) => commit(rules.rotatePart(current(), x, y)),
      storePart: (x: number, y: number) => commit(rules.storePart(current(), x, y)),
      enshrine: (islandId: IslandId, slot: number, partId: PartId) => {
        const before = current();
        commit(islands.enshrine(before, islandId, slot, partId));
        return current() !== before;
      },
      removeShrine: (islandId: IslandId, slot: number) => commit(islands.removeShrine(current(), islandId, slot)),
      nameIsland: (id: IslandId, name: string) => commit(islands.nameIsland(current(), id, name)),
      arrangeRoom: (place: RoomPlace, id: RoomItemId | null) => commit(room.arrangeRoom(current(), place, id)),
      seeRoomItems: (place: RoomPlace) => commit(room.seeRoomItems(current(), place)),
      nameTree: (id: TreeId, name: string) => commit(rules.nameTree(current(), id, name)),
      writeWord: (prayerId: string, word: string) => commit(rules.writeWord(current(), prayerId, word)),
      writeVisitWord: (visitId: string, word: string, question: string) =>
        commit(ujigami.writeVisitWord(current(), visitId, word, question)),
      chooseUjigami: (shrine: { shrineId: string; shrineName: string }, kami?: Pick<Ujigami, 'kamiId' | 'kamiName'>) =>
        commit(ujigami.chooseUjigami(current(), shrine, Date.now(), kami)),
      /** 生まれた日を決める。null なら消す */
      setBirth: (date: Pick<Birth, 'year' | 'month' | 'date'> | null) =>
        commit({ ...current(), birth: date && { ...date, seenYear: getStarYear(Date.now()) } }),
      tailorWear: (id: WearId) => {
        const before = current();
        commit(tailorWear(before, id, loadSnapshot()));
        return current() !== before;
      },
      setAvatar: (avatar: Avatar) => commit({ ...current(), avatar }),
      /** 年の星が替わったことを見た */
      seeTurn: () => {
        const { birth } = current();
        if (birth && hasNewTurn(birth, Date.now())) commit({ ...current(), birth: { ...birth, seenYear: getStarYear(Date.now()) } });
      },
      meetGuests: (ids: GuestId[]) => commit(meetGuests(current(), ids, Date.now())),
      returnHome: () => commit(away.returnHome(current(), Date.now())),
      pickTrace: (id: GuestId) => commit(away.pickTrace(current(), id, Date.now())),
      openPhoto: (id: string) => commit(away.openPhoto(current(), id)),
      noteMemory: (isOpened: boolean) => commit(rules.noteMemory(current(), Date.now(), isOpened)),
      startPrayer: (prayerType: string, duration: number, aim: PrayerAim) =>
        commit(rules.startPrayer(current(), prayerType, duration, Date.now(), aim)),
      completeRitual: (ritual: Ritual) => commitResult(withArrivals(rules.completeRitual(current(), ritual))),
      /** 神社をひらく。分身も一緒に決める */
      found: (startedAt: number, duration: number, avatar: Avatar) => {
        const founded = rules.foundShrine(current(), startedAt, duration);
        commit({ ...(founded?.state ?? current()), avatar });
      },
      cancelPrayer: () => commit(rules.cancelPrayer(current())),
      completePrayer: () => commitResult(withArrivals(rules.completePrayer(current(), Date.now()))),
      /** 着いたことを確かめた。記録は、お参りを終えてから */
      arrive: (shrine: Shrine, reading: ArrivalReading) => commit(arrive(current(), shrine, reading, Date.now())),
      leaveArrival: () => commit(leaveArrival(current())),
      /** お参りを終えて、着いていた社への参拝を記録する */
      recordVisit: () => {
        const arrival = getArrival(current(), Date.now());
        if (!arrival) return null;
        const { shrineId, shrineName, address, at, distanceM, accuracyM } = arrival;
        const visited = rules.recordVisit(leaveArrival(current()), { id: shrineId, name: shrineName, location: { address } }, at);
        const visit = visited?.state.visits[visited.state.visits.length - 1];
        // 慰霊の神社と、記録だけの神社では、何も授からない
        const result = visit && rules.isRewarded(visit) ? withArrivals(visited) : visited;
        if (result && visit) commit(result.state, { arrival: { visitId: visit.id, reading: { distanceM, accuracyM } } });
        return result;
      },
      makeVow: (word: string, shrine?: { shrineId: string; shrineName: string }) => commitResult(vows.makeVow(current(), word, Date.now(), shrine)),
      closeVow: (id: string, outcome: vows.VowOutcome) => commit(vows.closeVow(current(), id, outcome, Date.now())),
      reopenVow: (id: string) => commit(vows.reopenVow(current(), id)),
      releaseVow: (id: string) => commit(vows.releaseVow(current(), id)),
      thankVow: (id: string) => commit(vows.thankVow(current(), id, Date.now())),
      setFestivalDay: (festivalDay: MonthDay | null) => commit({ ...current(), festivalDay }),
      setUjigamiFestival: (day: MonthDay | null) => commit(matsuri.setUjigamiFestival(current(), day)),
      renewOfferings: () => commit(matsuri.renewOfferings(current(), Date.now())),
      setMourning: (mourning: Mourning | null) => commit({ ...current(), mourning }),
      toggleBookmark: (shrine: Pick<Shrine, 'id' | 'name'>) => commit(rules.toggleBookmark(current(), shrine, Date.now())),
      drawOmikuji: () => commitResult(rules.drawOmikuji(current(), Date.now())),
      tieOmikuji: () => commitResult(rules.tieOmikuji(current())),
      keepOmikuji: () => commit(rules.keepOmikuji(current())),
      chooseCharm: (id: CharmId) => commit(chooseCharm(current(), id, Date.now())),
      /** 買った組の品を受け取る */
      receiveCharmPacks: () => commit(receiveCharmPacks(current(), loadSnapshot(), Date.now())),
      updateSettings: (settings: Partial<GameSettings>) =>
        commit({ ...current(), settings: { ...current().settings, ...settings } }),
      /** 書き出したファイルの中身で置き換える。読めなければ null */
      restore: (value: unknown, ledger?: unknown) => {
        const next = parseGameState(value);
        if (next) {
          restoreLedger(ledger);
          commit(next, { isBackfill: true });
        }
        return next;
      },
      reset: () => {
        commit(rules.createInitialState());
        clearLedger();
      }
    };
  }, [commit]);

  return { state, saveFailed, wasBroken: loaded.wasBroken, ...actions };
}

export type ShrineGame = ReturnType<typeof useShrineGame>;

export default useShrineGame;
