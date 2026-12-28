import { Season, Sky, SkySetting } from '../types';

/** 端末の時刻に合わせた空。設定で固定もできる */
export const getSky = (setting: SkySetting, now: Date = new Date()): Sky => {
  if (setting !== 'auto') return setting;
  const hour = now.getHours();
  if (hour >= 5 && hour < 8) return 'dawn';
  if (hour >= 8 && hour < 16) return 'day';
  if (hour >= 16 && hour < 18) return 'dusk';
  return 'night';
};

export const getSeason = (now: Date = new Date()): Season => {
  const month = now.getMonth() + 1;
  if (month >= 3 && month <= 5) return 'spring';
  if (month >= 6 && month <= 8) return 'summer';
  if (month >= 9 && month <= 11) return 'autumn';
  return 'winter';
};

/** 空が変わる時刻。この間は、来客の顔ぶれが変わらない */
export const TURNS = [0, 5, 8, 16, 18];

/** いまの顔ぶれが揃った時刻 */
export const turnStart = (time: number): number => {
  const date = new Date(time);
  const hour = [...TURNS].reverse().find(turn => date.getHours() >= turn) ?? 0;
  return date.setHours(hour, 0, 0, 0);
};

/** 次に顔ぶれが変わる時刻 */
export const nextTurn = (start: number): number => {
  const date = new Date(start);
  const hour = TURNS.find(turn => turn > date.getHours());
  if (hour !== undefined) return date.setHours(hour, 0, 0, 0);
  date.setDate(date.getDate() + 1);
  return date.setHours(0, 0, 0, 0);
};
