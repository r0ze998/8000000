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
  | 'goshinboku-1'
  | 'gravel-1'
  | 'moss-1'
  | 'nanohana-1'
  | 'kikyo-1'
  | 'suisen-1'
  | 'tsukubai-1'
  | 'taiko-1'
  | 'fuji-1'
  | 'kagami-1'
  | 'mikoshi-1'
  | 'takara-1';

/** 祈りで、木の代わりに選べる品 */
export type DayGiftId = 'path-1' | 'gravel-1' | 'moss-1' | 'stepping-1' | 'rock-1' | 'nanohana-1' | 'flower-1' | 'kikyo-1' | 'suisen-1';

/** 実在の神社の写し。yashiro- のあとに、その神社の番号がつづく */
export type YashiroId = `yashiro-${string}`;

/** 祈りで育つ木の種類 */
export type TreeSpecies = 'sakura' | 'maple' | 'pine' | 'cedar' | 'bamboo';
/** 祈りから育った1本の木。姿はすべて番号の中にあり、同じものは2つとない。育つと番号が変わる。読み方は constants/trees.ts */
export type TreeId = `tree-${string}`;

/** 同じ神さまを祀る社どうしの縁 */
export type GoenId =
  | 'local'
  | 'hachiman'
  | 'inari'
  | 'itsukushima'
  | 'tenjin'
  | 'shinmei'
  | 'hakusan'
  | 'kumano'
  | 'suwa'
  | 'hikawa'
  | 'kasuga'
  | 'kashima'
  | 'gion'
  | 'hie'
  | 'sengen'
  | 'sumiyoshi'
  | 'konpira'
  | 'ebisu'
  | 'izumo'
  | 'hibuse'
  | 'mishima';
export type GoenLevel = 1 | 2 | 3;
/** ご縁の社。参拝した社の数で、祠、社、宮と育つ。読み方は constants/goen.ts */
export type GoenPartId = `goen-${string}`;

/** 祈りの場に現れる神さま。中身は constants/kami.ts */
export type KamiId =
  | 'amaterasu'
  | 'tsukuyomi'
  | 'susanoo'
  | 'kushinada'
  | 'izanagi'
  | 'izanami'
  | 'kagutsuchi'
  | 'sumiyoshi'
  | 'watatsumi'
  | 'munakata'
  | 'ukanomitama'
  | 'toyouke'
  | 'okuninushi'
  | 'sukunabikona'
  | 'kotoshironushi'
  | 'ebisu'
  | 'takeminakata'
  | 'omononushi'
  | 'takemikazuchi'
  | 'futsunushi'
  | 'kasuga'
  | 'ninigi'
  | 'sakuya'
  | 'oyamatsumi'
  | 'yamasachi'
  | 'toyotama'
  | 'tamayori'
  | 'sarutahiko'
  | 'uzume'
  | 'tajikarao'
  | 'omoikane'
  | 'kukurihime'
  | 'oyamakui'
  | 'takaokami'
  | 'mizuhanome'
  | 'wakeikazuchi'
  | 'itakeru'
  | 'yamatotakeru'
  | 'hachiman'
  | 'jingu'
  | 'kumano'
  | 'michizane'
  | 'kibitsuhiko'
  | 'minakanushi'
  | 'shiotsuchi'
  | 'kanayamahiko'
  | 'takeiwatatsu'
  | 'ubusuna'
  | 'hikari';

/** 本物の神社の境内にあるもの */
export type GroundsId = 'steps-1' | 'stepping-1' | 'iwakura-1' | 'well-1' | 'fence-1' | 'pillar-1' | 'gate-1' | 'barrels-1' | 'horse-1' | 'ox-1';

/** おみくじで、いつでも授かる縁起物 */
export type UsualCharmKind =
  | 'maneki' | 'daruma' | 'tanuki' | 'beko' | 'kazaguruma' | 'furin' | 'temari' | 'kozuchi' | 'bonsai' | 'inu'
  | 'tora' | 'hato' | 'kokeshi' | 'koboshi' | 'uso' | 'fukusuke' | 'kaeru' | 'hyotan' | 'shishi' | 'denden';
/** 行事の日にだけ授かる縁起物 */
export type DayCharmKind = 'hagoita' | 'fukuzasa' | 'oni' | 'hina' | 'koi' | 'chinowa' | 'sasa' | 'usagi' | 'kumade' | 'kane';
export type CharmKind = UsualCharmKind | DayCharmKind;
/** 縁起物の色柄の番号 */
export type CharmLook = 0 | 1 | 2 | 3;

/** charm-種類-色柄 */
export type CharmId = `charm-${CharmKind}-${CharmLook}`;

export type PartId = BasicPartId | GroundsId | YashiroId | TreeId | GoenPartId | CharmId;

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
  | 'guest-redstart'
  | 'guest-musasabi'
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

/** 社殿を (0, 0) とした位置。境内が広がっても置いた物は動かない */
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
  /** 3.22までの版で、自分で地図に加えた神社。いまは加えられず、地図にも出さない */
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
  /** 例祭の日の決まり。書き方は utils/matsuri.ts。分からなければ空 */
  festival: string;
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
  /** 心に留めた時刻。留めていた社に参拝したときだけ */
  wishedAt?: number;
  /** 3.22までの版で自分で加え、地図の印で確かめられなかった神社。帳面に残すだけで、授かりものの数には入れない */
  isRecordOnly?: true;
  /** 大きな神社の境内にある小さな社。ご縁には数え、節目や小島の数には入れない。この区別ができる前の参拝には無い */
  isInner?: true;
  /** 参拝したあとに尋ねた問いと、残した言葉 */
  question?: string;
  word?: string;
}

/** 氏神さまに決めた社と、そこからお迎えした神さま */
export interface Ujigami {
  shrineId: string;
  shrineName: string;
  kamiId: KamiId;
  /** その社での呼び名 */
  kamiName: string;
  /** 決めた時刻 */
  since: number;
  /** 本人が確かめて入れた、例祭の日 */
  festival?: MonthDay;
}

/** 毎年めぐってくる日 */
export interface MonthDay {
  month: number;
  date: number;
}

/** 次に行く社として、心に留めた神社 */
export interface Bookmark {
  shrineId: string;
  shrineName: string;
  timestamp: number;
}

export interface PrayerRecord {
  id: string;
  prayerType: string;
  /** 秒 */
  duration: number;
  timestamp: number;
  /** そのときの問い */
  question?: string;
  /** 問いに答えて書いた、ひとこと */
  word?: string;
  /** この祈りで植えたか、育てた木。いつも、いまの姿の番号を持つ */
  treeId?: TreeId;
  /** 前の版の「遠くから祈る」で選んだ神社。いまは書き込まない */
  shrineName?: string;
  /** この祈りで授かった品。木を育てた祈りには無い */
  giftId?: DayGiftId;
  /** その日の品がもう決まっていて、何も授からなかった祈り */
  isExtra?: true;
}

/** 祈りを何に込めるか。その日の1回目は、品か木のどちらか1つ。どちらも無ければ、木を新しく植える */
export interface PrayerAim {
  /** 育てる木 */
  treeId?: TreeId;
  /** 授かる品 */
  giftId?: DayGiftId;
}

/** 静かな祈り。終わりの時刻で持つ。画面が裏に回っても、閉じられても時間がずれない */
export interface ActivePrayer extends PrayerAim {
  prayerType: string;
  duration: number;
  endsAt: number;
}

/** 所作の祈りで決まったこと */
export interface Ritual extends PrayerAim {
  prayerType: string;
  /** 問いに答えた時刻。植える木の姿は、これと言葉で決まる */
  startedAt: number;
  /** 秒 */
  duration: number;
  breaths: number;
  question: string;
  word: string;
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
  /** 百番のうちの番号。3.8.0 より前に引いたものには無い */
  number?: number;
  timestamp: number;
  /** 引いたあと、境内に結んだか、持ち帰ったか */
  fate?: 'tied' | 'kept';
  /** 一緒に来た縁起物。3.25.0 より前に引いたものと、好きなものを選べる回には無い */
  charm?: CharmId;
}

/** 縁起物が手もとに来たときの記録。境内に置いても、しまっても残る */
export interface CharmRecord {
  id: CharmId;
  at: number;
  /** おみくじに付いてきた、好きなものを選んだ、買った組に入っていた */
  from: 'omikuji' | 'choice' | 'pack';
  rank?: OmikujiRank;
  number?: number;
  pack?: string;
}

/** 着いたことを確かめて、お参りが終わるのを待っている社。緯度と経度は持たない */
export interface Arrival {
  shrineId: string;
  shrineName: string;
  address: string;
  at: number;
  distanceM: number;
  accuracyM: number;
}

/** 絵馬に掛けた願い。言葉は端末の外へ出さない */
export interface Vow {
  id: string;
  word: string;
  madeAt: number;
  /** 実際の社で願ったとき */
  shrineId?: string;
  shrineName?: string;
  /** 叶ったか、形が変わって実ったか。まだなら無い */
  outcome?: 'granted' | 'changed';
  closedAt?: number;
  /** お礼の祈りをした時刻 */
  thankedAt?: number;
  /** 願った社へ、お礼参りをした時刻 */
  returnedAt?: number;
}

/** 身内に不幸があったとき。since の日から days 日のあいだ、祝いごとを休む */
export interface Mourning {
  since: number;
  days: number;
}

/** 留守の間に来た生きものが残したもの。読み方は constants/finds.ts */
export type FindId = `find-${GuestId}`;

export interface Trace {
  guestId: GuestId;
  /** 来ていた時間帯の始まり */
  at: number;
  /** そばにいた部品 */
  x: number;
  y: number;
  partId?: PartId;
}

/** 写り方。meet は、同じときに来ていた相手と一緒 */
export type PhotoPose = 'near' | 'back' | 'jump' | 'family' | 'meet';

/** 留守の間の写真。絵は持たず、その日の境内の姿から描き直す */
export interface AwayPhoto {
  id: string;
  guestId: GuestId;
  mateId?: GuestId;
  pose: PhotoPose;
  at: number;
  radius: number;
  x: number;
  y: number;
  /** その日、まわりに置いてあった部品 */
  parts: PlacedPart[];
  isOpened: boolean;
}

/** 生まれた日。入れた人だけにあり、いつでも消せる */
export interface Birth {
  year: number;
  /** 1 から 12 */
  month: number;
  date: number;
  /** 年の星が替わったことを、最後に見た年 */
  seenYear: number;
}

/** 残した言葉を見せた日。続けて何度も見せないために覚えておく */
export interface ShownMemory {
  at: number;
  /** 開いて読んだ */
  isOpened: boolean;
}

export type AvatarHair = 'short' | 'crop' | 'curl' | 'bob' | 'long' | 'tail' | 'bun' | 'none';
export type AvatarHairColor = 'black' | 'brown' | 'chestnut' | 'flax' | 'ash' | 'white';
export type AvatarSkin = 'snow' | 'peach' | 'wheat' | 'amber' | 'cocoa';
export type AvatarRobe = 'indigo' | 'madder' | 'leaf' | 'wisteria' | 'gold' | 'sakura' | 'ink' | 'linen';

/** 分身の姿。人のほかに、生きものと木霊がいる */
export type AvatarKind = 'person' | 'fox' | 'tanuki' | 'cat' | 'rabbit' | 'kodama';
/** 毛や体の色。KINDS の coats の番号 */
export type AvatarCoat = 'a' | 'b' | 'c';

/** 装いを着ける所。1か所に1つ */
export type WearSlot = 'head' | 'mask' | 'outer' | 'hand' | 'back';
/** 装い。中身は constants/wear.ts */
export type WearId =
  | 'sugegasa'
  | 'bow'
  | 'fox-mask'
  | 'cock-mask'
  | 'plum'
  | 'wood-sword'
  | 'fan'
  | 'happi'
  | 'crow-mask'
  | 'monkey-mask'
  | 'staff'
  | 'tengu-mask'
  | 'cloud-haori'
  | 'mino'
  | 'antlers'
  | 'leaf-umbrella'
  | 'biwa'
  | 'rabbit-hood'
  | 'furoshiki'
  | 'fishing-rod'
  | 'big-sack'
  | 'hachimaki'
  | 'hyottoko-mask'
  | 'okame-mask'
  | 'candy-apple'
  | 'beret'
  | 'glasses'
  | 'hoodie'
  | 'satchel'
  | 'flower-crown'
  | 'paper-umbrella'
  | 'maple-haori'
  | 'scarf';
export type Wear = Partial<Record<WearSlot, WearId>>;

/** 境内を歩く分身。選べるものは constants/avatar.ts */
export interface Avatar {
  kind: AvatarKind;
  /** 人のほかの姿で使う */
  coat: AvatarCoat;
  /** 髪と肌は、人の姿で使う */
  hair: AvatarHair;
  hairColor: AvatarHairColor;
  skin: AvatarSkin;
  robe: AvatarRobe;
  wear: Wear;
  /** お面を、頭の横に寄せずに顔へかぶる */
  isMasked: boolean;
}

export type SkySetting = 'auto' | 'dawn' | 'day' | 'dusk' | 'night';
export type Sky = Exclude<SkySetting, 'auto'>;
export type Season = 'spring' | 'summer' | 'autumn' | 'winter';

/** 納めるときの作法の選び方 */
export type MannerSetting = 'auto' | 'two' | 'four' | 'hush' | 'palms' | 'own';

/** 自分で決めた作法。拍手が0なら合掌する */
export interface OwnManner {
  bows: number;
  claps: number;
  lastBows: number;
  /** 拍手の音を立てない */
  isHushed: boolean;
}

export interface GameSettings {
  sound: boolean;
  /** 所作に合わせた、小さな振動 */
  haptics: boolean;
  sky: SkySetting;
  manner: MannerSetting;
  ownManner: OwnManner;
  /** 分身を、境内と祈りの場に出す */
  showAvatar: boolean;
}

export type IslandId = 'hana' | 'momiji' | 'matsu' | 'taki';

/** 小島に祀った社 */
export interface IslandShrine {
  islandId: IslandId;
  /** 島の何番目の場所か */
  slot: number;
  partId: PartId;
}

export type RoomPlace = 'offering' | 'light' | 'flower' | 'seat' | 'veil' | 'left' | 'right' | 'wall';

/** 社の中に並べる品 */
export type RoomItemId =
  | 'rice' | 'mochi' | 'sake' | 'fruit' | 'fish'
  | 'dish' | 'candle' | 'bonbori' | 'hanging'
  | 'sakaki' | 'vase' | 'masakaki'
  | 'round' | 'tatami' | 'felt'
  | 'rope' | 'blind' | 'curtain'
  | 'screen' | 'koto' | 'gakudaiko'
  | 'komainu' | 'byobu' | 'ema'
  | 'plain' | 'pine' | 'crane';

/** 社の中のしつらえ */
export interface Room {
  /** 置く品を選んだ所。none は、何も置かない。選んでいなければ、はじめの品 */
  items: Partial<Record<RoomPlace, RoomItemId | 'none'>>;
  /** 届いたことを、もう見た品 */
  seen: RoomItemId[];
}

export interface GameState {
  version: 1;
  culturalCapital: number;
  inventory: Partial<Record<PartId, number>>;
  placed: PlacedPart[];
  visits: VisitRecord[];
  prayers: PrayerRecord[];
  /** 小島に祀った社と、付け替えた島の名 */
  islands: { shrines: IslandShrine[]; names: Partial<Record<IslandId, string>> };
  room: Room;
  /** 糸で仕立てた装い。仕立てた順 */
  tailored: WearId[];
  /** 木に付けた名前 */
  treeNames: Record<TreeId, string>;
  bookmarks: Bookmark[];
  guests: Partial<Record<GuestId, GuestRecord>>;
  /** 境内を最後に見た時刻と、まだ拾っていない跡 */
  away: { seenAt: number | null; traces: Trace[] };
  /** 跡をはじめて拾った時刻 */
  finds: Partial<Record<GuestId, number>>;
  /** 古い順 */
  photos: AwayPhoto[];
  omikuji: OmikujiResult | null;
  /** 持ち帰ったおみくじ。古い順 */
  slips: OmikujiResult[];
  /** 境内の結び所に結んだ数 */
  tiedSlips: number;
  /** 縁起物の由来。古い順 */
  charms: CharmRecord[];
  /** 好きな縁起物を選べる、残りの回数 */
  charmChoices: number;
  arrival: Arrival | null;
  /** 古い順 */
  vows: Vow[];
  mourning: Mourning | null;
  /** 自分の神社の例祭。決めなければ、神社をひらいた日 */
  festivalDay: MonthDay | null;
  /** 毎月一日のお供えを、最後に新しくした時刻 */
  renewedAt: number | null;
  memory: ShownMemory | null;
  ujigami: Ujigami | null;
  birth: Birth | null;
  /** まだ選んでいなければ null。はじめの姿で歩く */
  avatar: Avatar | null;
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
  /** 手を合わせた日の通算と、節目で授かった特別な品 */
  prayedDays?: { count: number; gifts: PartId[] };
  /** 祈りで植えたか、育てた木 */
  tree?: TreeReward;
  /** 木の代わりに選んだ、その日の品。2度目からの祈りでは isNew が無い */
  gift?: { id: DayGiftId; isNew?: true };
  /** 参拝した社のご縁。祈りと慰霊の参拝、同じ社への2度目からは無い */
  goen?: GoenProgress;
  /** 社の中に、新しく届いた品 */
  roomItems?: RoomItemId[];
  /** 装いを仕立てる糸が1本届いた。その日の1度目だけ */
  thread?: true;
  /** この参拝で渡れるようになった小島 */
  island?: IslandId;
  /** はじめて結んだご縁から授かった、分身の装い */
  wear?: WearId;
}

export interface TreeReward {
  id: TreeId;
  /** 植えたばかりの木 */
  isNew: boolean;
  /** 同じ日の2度目からは、祈りは残るが木は育たない */
  isGrown: boolean;
  /** 若木から成木へ、成木から大木へなど、段階が進んだ */
  isPromoted: boolean;
}

export interface GoenProgress {
  id: GoenId;
  /** この縁で参拝した社の数 */
  shrines: number;
  level: GoenLevel;
  /** この参拝で、社ができたか育った */
  isGrown: boolean;
}

export interface LandStage {
  name: string;
  /** 社殿から端までのマス数 */
  radius: number;
  requiredCapital: number;
}
