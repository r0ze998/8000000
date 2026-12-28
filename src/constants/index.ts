// =============================================================================
// Application Constants
// =============================================================================

export const APP_VERSION = '3.30.1';

// Prayer durations (in seconds)
export const PRAYER_DURATIONS = [
  { label: '1分', value: 60 },
  { label: '3分', value: 180 },
  { label: '5分', value: 300 },
  { label: '10分', value: 600 },
  { label: '15分', value: 900 },
  { label: '30分', value: 1800 }
];

// 静かな祈りの呼吸の目安 (in seconds)。1分に6回で、息は止めない
export const BREATH_SECONDS = { inhale: 4, exhale: 6 } as const;

// Local storage keys
export const STORAGE_KEYS = {
  GAME: 'shrineGame',
  /** 読めなくなった保存データの退避先 */
  GAME_BROKEN: 'shrineGame.broken',
  SHRINE_NAME: 'shrineName',
  /** できごとの台帳。無くしても、GAME から作り直せる */
  LEDGER: 'shrineLedger',
  /** 買ったもののうち、いま使えるもの */
  ENTITLEMENTS: 'entitlements',
  /** 最後に預けた控えと、木の種の置きかえの覚え */
  CLOUD: 'cloudMark',
  /** ログインの誘いを、もう見た */
  LOGIN_ASKED: 'loginAsked',
  /** v2 までに受け取った部品 */
  LEGACY_DROPS: 'shrineNFTs',
  /** おみくじの入口を、最後に開いた日 */
  OMIKUJI_SEEN: 'omikujiSeen',
  /** ホーム画面に置く案内を、もう見た */
  WIDGET_ASKED: 'widgetAsked',
  /** 境内を、ボタンのない島だけの画面で開く */
  VIEWING: 'islandViewing',
  /** 最後に控えを書き出した時点 */
  BACKUP: 'shrineBackup',
  /** iPhone で記録を残す案内を閉じた */
  KEEP_NOTICE_CLOSED: 'keepNoticeClosed',
  /** お知らせの出し方。毎日の時刻か、変わったときだけ（スマホアプリだけ） */
  REMINDER: 'reminderHour',
  /** 便りを出すかを、もう聞いた */
  LETTERS_ASKED: 'lettersAsked',
  ONBOARDING_COMPLETED: 'hasCompletedOnboarding'
} as const;
