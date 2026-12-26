// 着いてから、お参りを終えるまで。神前では画面を閉じてもらい、記録はお参りのあとにする

import { Arrival, GameState, Shrine } from '../types';
import { ArrivalReading } from '../types/ledger';
import { dayKey, hasVisitedToday } from './shrineGame';

/** 日付が変わっても、この時間までは待つ。二年参りの途中で消えないようにする */
const WAIT_MS = 6 * 3600000;

export const arrive = (state: GameState, { id, name, location }: Shrine, { distanceM, accuracyM }: ArrivalReading, now: number): GameState => ({
  ...state,
  arrival: { shrineId: id, shrineName: name, address: location.address, at: now, distanceM, accuracyM }
});

export const leaveArrival = (state: GameState): GameState => (state.arrival ? { ...state, arrival: null } : state);

/** まだ記録していない到着。その日のうちだけ有効 */
export const getArrival = (state: GameState, now: number): Arrival | null => {
  const { arrival } = state;
  if (!arrival || arrival.at > now) return null;
  if (dayKey(arrival.at) !== dayKey(now) && now - arrival.at > WAIT_MS) return null;
  return hasVisitedToday(state, arrival.shrineId, arrival.at) ? null : arrival;
};
