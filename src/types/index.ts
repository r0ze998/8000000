// Core type definitions

// =============================================================================
// 部品と境内
// =============================================================================

export type PartId =
  | 'path-1'
  | 'water-1'
  | 'sakura-1'
  | 'maple-1'
  | 'pine-1'
  | 'cedar-1'
  | 'bamboo-1'
  | 'lantern-stone'
  | 'lantern-1'
  | 'flag-1'
  | 'rock-1'
  | 'flower-1'
  | 'ema-1'
  | 'musubi-1'
  | 'torii-1'
  | 'temizu-1'
  | 'komainu-1'
  | 'bridge-1'
  | 'fox-1'
  | 'kagura-1'
  | 'senbon-1'
  | 'goshinboku-1';

export type PartGroup = 'ground' | 'tree' | 'ornament' | 'building';

export interface Part {
  id: PartId;
  name: string;
  group: PartGroup;
  description: string;
}

/** 本殿を (0, 0) とした位置。境内が広がっても置いた物は動かない */
export interface PlacedPart {
  x: number;
  y: number;
  partId: PartId;
  /** 90度単位の向き */
  rotation: 0 | 1 | 2 | 3;
}

// =============================================================================
// 神社
// =============================================================================

export interface Shrine {
  id: string;
  name: string;
  kana?: string;
  location: {
    lat: number;
    lng: number;
    address: string;
  };
  /** 自分で地図に加えた神社 */
  isCustom?: boolean;
}

// =============================================================================
// 記録
// =============================================================================

export interface VisitRecord {
  id: string;
  shrineId: string;
  shrineName: string;
  address: string;
  timestamp: number;
}

export interface PrayerRecord {
  id: string;
  prayerType: string;
  /** 秒 */
  duration: number;
  timestamp: number;
  /** 遥拝した神社の名前 */
  shrineName?: string;
}

/** 終わりの時刻で持つ。画面が裏に回っても、閉じられても時間がずれない */
export interface ActivePrayer {
  prayerType: string;
  duration: number;
  endsAt: number;
  shrineName?: string;
}

export type OmikujiRank = '大吉' | '中吉' | '吉' | '小吉' | '末吉' | '凶';

export interface OmikujiResult {
  rank: OmikujiRank;
  message: string;
  timestamp: number;
}

export type SkySetting = 'auto' | 'dawn' | 'day' | 'dusk' | 'night';
export type Sky = Exclude<SkySetting, 'auto'>;
export type Season = 'spring' | 'summer' | 'autumn' | 'winter';

export interface GameSettings {
  sound: boolean;
  sky: SkySetting;
}

export interface GameState {
  version: 1;
  culturalCapital: number;
  inventory: Partial<Record<PartId, number>>;
  placed: PlacedPart[];
  visits: VisitRecord[];
  prayers: PrayerRecord[];
  omikuji: OmikujiResult | null;
  customShrines: Shrine[];
  activePrayer: ActivePrayer | null;
  settings: GameSettings;
}

/** 祈りや参拝で受け取ったもの */
export interface Reward {
  culturalCapital: number;
  parts: PartId[];
  /** 境内が広がったとき、新しい段階 */
  grownTo: LandStage | null;
}

export interface LandStage {
  name: string;
  /** 本殿から端までのマス数 */
  radius: number;
  requiredCapital: number;
}
