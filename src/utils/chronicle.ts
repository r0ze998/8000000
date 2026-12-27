// 社記。境内に起きたことを、残してある記録だけから組み立てる

import { findGoen, getGoenLevel, toGoenPart } from '../constants/goen';
import { ISLANDS } from '../constants/islands';
import { getTreeStage, parseTree, TREE_STAGES } from '../constants/trees';
import { GameState, GoenPartId, GuestId, IslandId, PrayerRecord, TreeId, VisitRecord } from '../types';
import { dayKey, isRewarded } from './shrineGame';

export type ChronicleEntry = { id: string; timestamp: number } & (
  /** isNew は、その木を植えた祈り */
  | { kind: 'prayer'; prayer: PrayerRecord; isNew: boolean }
  | { kind: 'growth'; treeId: TreeId; stage: typeof TREE_STAGES[number] }
  | { kind: 'visit'; visit: VisitRecord; count: number }
  | { kind: 'goen'; partId: GoenPartId }
  | { kind: 'island'; islandId: IslandId }
  | { kind: 'guest'; guestId: GuestId }
);

/** 段階が進んだ日。いまの育ち具合から、祈った日を新しい順にさかのぼって求める */
const listPromotions = (prayers: PrayerRecord[], treeId: TreeId): ChronicleEntry[] => {
  const grown = prayers.filter(prayer => !prayer.isExtra);
  const days = grown.filter((prayer, i) => i === 0 || dayKey(prayer.timestamp) !== dayKey((grown[i - 1] as PrayerRecord).timestamp));
  const growth = parseTree(treeId)?.growth ?? 0;
  return days.flatMap(({ id, timestamp }, i): ChronicleEntry[] => {
    const reached = growth - (days.length - 1 - i);
    const stage = getTreeStage(reached);
    return i > 0 && stage.growth === reached ? [{ id: `${id}-growth`, timestamp, kind: 'growth', treeId, stage }] : [];
  });
};

/** 新しい順。同じ時刻に起きたことは、あとから起きたものを上にする */
export const getChronicle = (state: GameState): ChronicleEntry[] => {
  const entries: ChronicleEntry[] = [];
  const trees = new Map<TreeId, PrayerRecord[]>();
  [...state.prayers]
    .sort((a, b) => a.timestamp - b.timestamp)
    .forEach(prayer => {
      const { id, timestamp, treeId } = prayer;
      const earlier = treeId && trees.get(treeId);
      entries.push({ id, timestamp, kind: 'prayer', prayer, isNew: !earlier });
      if (earlier) earlier.push(prayer);
      else if (treeId) trees.set(treeId, [prayer]);
    });
  trees.forEach((prayers, treeId) => listPromotions(prayers, treeId).forEach(entry => entries.push(entry)));

  const seen = new Set<string>();
  const counted = new Set<string>();
  const main = new Set<string>();
  const goen = new Map<string, number>();
  [...state.visits]
    .sort((a, b) => a.timestamp - b.timestamp)
    .forEach(visit => {
      const { id, timestamp, shrineId, shrineName } = visit;
      const isFirst = !seen.has(shrineId);
      seen.add(shrineId);
      entries.push({ id, timestamp, kind: 'visit', visit, count: isFirst ? seen.size : 0 });
      if (!isRewarded(visit)) return;
      const island = !visit.isInner && !main.has(shrineId) && ISLANDS.find(item => item.shrines === main.size + 1);
      if (!visit.isInner) main.add(shrineId);
      if (island) entries.push({ id: `${id}-island`, timestamp, kind: 'island', islandId: island.id });
      if (counted.has(shrineId)) return;
      counted.add(shrineId);
      const kin = findGoen(shrineName);
      if (!kin) return;
      const count = (goen.get(kin.id) ?? 0) + 1;
      goen.set(kin.id, count);
      const level = getGoenLevel(count);
      if (!level || level === getGoenLevel(count - 1)) return;
      entries.push({ id: `${id}-goen`, timestamp, kind: 'goen', partId: toGoenPart(kin.id, level) });
    });

  Object.entries(state.guests).forEach(([id, record]) => {
    if (record) entries.push({ id, timestamp: record.first, kind: 'guest', guestId: id as GuestId });
  });
  return entries
    .map((entry, order) => ({ entry, order }))
    .sort((a, b) => b.entry.timestamp - a.entry.timestamp || b.order - a.order)
    .map(({ entry }) => entry);
};
