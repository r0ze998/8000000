// Core type definitions

// =============================================================================
// 部品と境内
// =============================================================================

/** 神社の写しでない、ふつうの部品 */
export type BasicPartId =
  | 'path-1'
  | 'water-1'
  | 'sakura-1'
  | 'maple-1'
  | 'pine-1'
  | 'cedar-1'
  | 'bamboo-1'
  | 'sakura-2'
  | 'maple-2'
  | 'pine-2'
  | 'cedar-2'
  | 'bamboo-2'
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

/** 実在の神社の写し。yashiro- のあとに、その神社の番号がつづく */
export type YashiroId = `yashiro-${string}`;
export type PartId = BasicPartId | YashiroId;

/** 境内を訪れる生きもの */
export type GuestId =
  | 'guest-sparrow'
  | 'guest-cat'
  | 'guest-tanuki'
  | 'guest-owl'
  | 'guest-mejiro'
  | 'guest-butterfly'
  | 'guest-frog'
  | 'guest-firefly'
  | 'guest-dragonfly'
  | 'guest-squirrel'
  | 'guest-duck'
  | 'guest-turtle'
  | 'guest-crane'
  | 'guest-fox'
  | 'guest-deer'
  | 'guest-crow'
  | 'guest-rabbit'
  | 'guest-monkey'
  | 'guest-cock'
  | 'guest-dove'
  | 'guest-boar'
  | 'guest-snake'
  | 'guest-horse';

export type PartGroup = 'ground' | 'tree' | 'ornament' | 'building' | 'yashiro';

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

/** 屋根。H 檜皮や柿、K 茅、M 緑青の銅板、C 若い銅板、T 瓦、B 青緑の瓦、R 赤い屋根、P 赤銅 */
export type ShrineRoofing = 'H' | 'K' | 'M' | 'C' | 'T' | 'B' | 'R' | 'P';
/** 塗り。S 素木、A 古色、V 朱塗り、R 総朱漆、K 黒漆と金、G 金、W 白いコンクリート */
export type ShrinePaint = 'S' | 'A' | 'V' | 'R' | 'K' | 'G' | 'W';
/** 鳥居。m 朱の明神、s 石の明神、i 石の神明、w 木の神明、j 木の明神、k 銅、r 朱の両部、b 木の両部、3 三ツ鳥居 */
export type ShrineTorii =
  | 'm' | 's' | 'i' | 'w' | 'j' | 'k' | 'r' | 'b' | '3'
  | 'white' | 'goldtorii' | 'hizen' | 'usa' | 'sanno' | 'kaku' | 'onelegged';

/** 参拝すると、その社の写しを授かる大きな神社 */
export interface GreatShrine {
  id: string;
  name: string;
  /** 本殿の種類と間口。scene/honden.ts の記号 */
  form: string;
  roof: ShrineRoofing;
  paint: ShrinePaint;
  torii: ShrineTorii;
  /** 神使や景色。scene/shrineFeatures.ts の名前 */
  features: string[];
  /** 記録で確かめられた本殿の様式。分からなければ空 */
  style: string;
  /** 一宮、旧官幣大社など */
  rank: string;
  deity: string;
  /** 同じ神社の、別の社の番号 */
  branches: string[];
  prefecture: string;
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

export interface GuestRecord {
  first: number;
  last: number;
  /** 会った日の数 */
  days: number;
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
  guests: Partial<Record<GuestId, GuestRecord>>;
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
