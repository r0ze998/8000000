// =============================================================================
// Format Utilities
// =============================================================================

import { getSky } from './skyUtils';

// Format date
export const formatDate = (date: Date | number): string =>
  new Date(date).toLocaleDateString('ja-JP');

// Format time in MM:SS format
export const formatTime = (seconds: number): string => {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  return `${minutes.toString().padStart(2, '0')}:${remainingSeconds.toString().padStart(2, '0')}`;
};

// Format distance in meters
export const formatDistance = (meters: number): string => {
  if (meters < 1000) return `${Math.round(meters / 10) * 10}m`;
  return `${(meters / 1000).toFixed(meters < 10000 ? 1 : 0)}km`;
};

/** 「12月25日の夜」。日付が変わってから夜明けまでは、前の晩と紛れないよう未明と呼ぶ */
export const formatTurn = (timestamp: number): string => {
  const date = new Date(timestamp);
  return `${date.getMonth() + 1}月${date.getDate()}日の${date.getHours() < 5 ? '未明' : HOURS[getSky('auto', date)]}`;
};

const HOURS = { dawn: '朝', day: '昼', dusk: '夕方', night: '夜' } as const;

/** 「2026年12月25日の夜」。来歴に使う */
export const formatMoment = (timestamp: number): string => {
  const date = new Date(timestamp);
  return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日の${HOURS[getSky('auto', date)]}`;
};
