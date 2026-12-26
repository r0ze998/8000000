// 忌中のあいだ。身内に不幸があったとき、祝いごとと誘いを休む。
// 神社本庁の案内では50日。日数や過ごし方は土地と家で違うので、選べるようにする

import { Gesture, getGestures } from '../constants/manner';
import { GameState } from '../types';
import { countDays } from './shrineGame';

export const MOURNING_DAYS = [10, 20, 30, 49, 50, 100] as const;
export const MOURNING_USUAL = 50;
export const MOURNING_MAX = 366;

/** その日を1日目として数える */
export const isMourning = ({ mourning }: Pick<GameState, 'mourning'>, now: number): boolean => {
  if (!mourning) return false;
  const day = countDays(mourning.since, now);
  return day >= 0 && day < mourning.days;
};

/** いつもの過ごし方に戻る日 */
export const getMourningEnd = ({ since, days }: NonNullable<GameState['mourning']>): number => {
  const date = new Date(since);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days).getTime();
};

/** 納めるときの作法。忌中のあいだは、合掌を選んでいる人のほかは音を立てない */
export const getOwnGestures = (
  { settings, mourning }: Pick<GameState, 'settings' | 'mourning'>,
  shrine: { shrineName: string } | null,
  now: number
): Gesture[] => getGestures(isMourning({ mourning }, now) && settings.manner !== 'palms' ? { ...settings, manner: 'hush' } : settings, shrine);
