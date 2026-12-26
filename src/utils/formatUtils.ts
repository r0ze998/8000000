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

const DIGITS = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];

/** 1 から 100 までの漢数字 */
export const toKanjiNumber = (n: number): string => {
  if (n >= 100) return '百';
  const ten = Math.floor(n / 10);
  return `${ten > 1 ? DIGITS[ten] : ''}${ten > 0 ? '十' : ''}${DIGITS[n % 10]}`;
};

const toEra = (year: number, month: number, date: number) =>
  new Intl.DateTimeFormat('ja-JP-u-ca-japanese', { era: 'short', year: 'numeric' }).format(new Date(year, month - 1, date));

/** 「平成2年」。途中で元号が替わった年は、両方を並べる */
export const formatEra = (year: number): string => Array.from(new Set([toEra(year, 1, 1), toEra(year, 12, 31)])).join('・');

/** 「2月4日〜8日」。月をまたぐときは、両方に月をつける */
export const formatSpan = (from: number, to: number): string => {
  const [start, end] = [new Date(from), new Date(to)];
  const month = start.getMonth() === end.getMonth() ? '' : `${end.getMonth() + 1}月`;
  return `${start.getMonth() + 1}月${start.getDate()}日〜${month}${end.getDate()}日`;
};
