// 社記。境内に起きたことを、残してある記録だけから組み立てる

import { findGoen, getGoenLevel, toGoenPart } from '../constants/goen';
import { GameState, GoenPartId, GuestId, PrayerRecord, VisitRecord } from '../types';

export type ChronicleEntry = { id: string; timestamp: number } & (
  | { kind: 'prayer'; prayer: PrayerRecord }
  | { kind: 'visit'; visit: VisitRecord; count: number }
  | { kind: 'goen'; partId: GoenPartId }
  | { kind: 'guest'; guestId: GuestId }
);

/** 新しい順。同じ時刻に起きたことは、あとから起きたものを上にする */
export const getChronicle = (state: GameState): ChronicleEntry[] => {
  const entries: ChronicleEntry[] = state.prayers.map(prayer => ({
    id: prayer.id,
    timestamp: prayer.timestamp,
    kind: 'prayer',
    prayer
  }));

  const seen = new Set<string>();
  const goen = new Map<string, number>();
  [...state.visits]
    .sort((a, b) => a.timestamp - b.timestamp)
    .forEach(visit => {
      const { id, timestamp, shrineId, shrineName } = visit;
      const isFirst = !seen.has(shrineId);
      seen.add(shrineId);
      entries.push({ id, timestamp, kind: 'visit', visit, count: isFirst ? seen.size : 0 });
      const kin = isFirst ? findGoen(shrineName) : null;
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
