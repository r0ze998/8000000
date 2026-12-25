// =============================================================================
// Application Constants
// =============================================================================

export const APP_VERSION = '3.4.1';

// Prayer durations (in seconds)
export const PRAYER_DURATIONS = [
  { label: '1分', value: 60 },
  { label: '3分', value: 180 },
  { label: '5分', value: 300 },
  { label: '10分', value: 600 },
  { label: '15分', value: 900 },
  { label: '30分', value: 1800 }
];

// 呼吸ガイドの1区切り (in seconds)
export const BREATH_SECONDS = 4;

// Local storage keys
export const STORAGE_KEYS = {
  GAME: 'shrineGame',
  /** 読めなくなった保存データの退避先 */
  GAME_BROKEN: 'shrineGame.broken',
  SHRINE_NAME: 'shrineName',
  /** v2 までに受け取った部品 */
  LEGACY_DROPS: 'shrineNFTs',
  /** 最後に控えを書き出した時点 */
  BACKUP: 'shrineBackup',
  /** iPhone で記録を残す案内を閉じた */
  KEEP_NOTICE_CLOSED: 'keepNoticeClosed',
  /** 毎日のお知らせの時刻（スマホアプリだけ） */
  REMINDER: 'reminderHour',
  ONBOARDING_COMPLETED: 'hasCompletedOnboarding'
} as const;
