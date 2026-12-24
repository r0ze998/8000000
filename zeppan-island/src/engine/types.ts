export type NpcId = 'bomber' | 'reseller' | 'collector' | 'allier' | 'tycoon' | 'gambler' | 'hunter';
export type ActorId = 'you' | NpcId;
export type Rank = 'C' | 'B' | 'A' | 'SS';
export type LocId = 'ruins' | 'market' | 'arena' | 'casino' | 'spellshop' | 'inn';
export type SpellId = 'LIST' | 'PEEK' | 'MAGNET' | 'STEAL' | 'FAKE' | 'DUMP' | 'WARD' | 'COUNTER';
export type OriginId = 'drifter' | 'merchant' | 'thief';
export type Depth = 0 | 1 | 2;
export type Move = 'strike' | 'guard' | 'grab';
export type AttackKind = 'STEAL' | 'DUMP' | 'BOMB';
export type IslandEventId = 'calm' | 'fog' | 'fair' | 'truce' | 'tide' | 'raid';

export interface Bomb { by: ActorId; fuse: number; demand: number }

export interface Actor {
  id: ActorId;
  hp: number;
  gold: number;
  /** 本物の札。添字0〜9が No.001〜010 */
  cards: number[];
  /** 本人が本物だと思っている偽札。夜明けに発覚する */
  fakes: number[];
  spells: Record<SpellId, number>;
  loc: LocId;
  alive: boolean;
  /** 眠りの残り日数 */
  sleep: number;
  bomb: Bomb | null;
  /** 潮止めの鐘：今夜は攻撃を受けない */
  hushed: boolean;
  /** 他者への感情 -100〜100 */
  att: Record<ActorId, number>;
}

export interface Listing { id: number; seller: ActorId | 'house'; card: number; price: number; fake: boolean }

export interface Auction {
  card: number;
  seller: ActorId | 'house';
  bid: number;
  leader: ActorId | null;
  /** 各AIの上限額。UIには出さない */
  limits: Partial<Record<NpcId, number>>;
}

export interface Pact { a: ActorId; b: ActorId; until: number }
export interface Intel { day: number; cards: number[]; spells: Record<SpellId, number>; gold: number }
export interface ListIntel { day: number; holders: number[]; distinct: Partial<Record<ActorId, number>>; copies: number[] }

export interface Visit { loc: LocId; activity: number; contact: number }
export interface Contact { ai: NpcId; offers: number; tipped: boolean; pactAsked: boolean; last: OfferReply | null }
export interface OfferReply { accepted: boolean; gap: number; line: string }
/** 勝負に出す札。0〜9は集めた札、10〜12は誰もが持つ型（剛・受・崩） */
export type Fuda = number;
export type Art = 'still' | 'mend' | 'purse' | 'mute' | 'twin' | 'lull' | 'debt' | 'sight' | 'reverse' | 'peerless';
export interface Fight { type: Move; power: number; art?: Art; text: string }
/** next は次の札だけにかかる強さの増減 */
export interface Side { body: number; max: number; hand: Fuda[]; deck: Fuda[]; next: number }
export interface Raid { attacker: NpcId; kind: AttackKind; card: number; hint: string }
export interface Clash {
  you: Fuda; foe: Fuda; edge: 1 | 0 | -1; youPower: number; foePower: number;
  hit: 'you' | 'foe' | null; damage: number; muteYou: boolean; muteFoe: boolean; notes: string[];
}
export interface Battle {
  /** 夜襲なら raid、闘技場なら tier のどちらか一方だけが入る */
  raid: Raid | null; tier: Depth | null;
  round: number; you: Side; foe: Side;
  /** 相手が出すと決めた札と、見せている構え。plan は画面に出さない */
  plan: Fuda; tell: Move | null;
  honest: number; likes: Move | null;
  /** 殺気。相手の札すべてに足される強さ */
  menace: number;
  /** 盲いた地図の効果。clear は構えが必ず本当、veiled は構えが見えない */
  clear: boolean; veiled: boolean;
  /** false なら同じ型を続けない */
  steady?: boolean;
  /** 反射が空振りし、強奪ではないとわかった */
  exposed?: boolean;
  last: Clash | null;
}
export interface Hilo { stake: number; pot: number; card: number; streak: number }

export interface QueueItem { ai: NpcId; step: 0 | 1 | 2 }

export interface Ending { kind: 'escape' | 'rival' | 'timeout' | 'dead'; day: number; by?: ActorId; cause?: string }

export interface GameState {
  version: number;
  seed: number;
  rng: number;
  origin: OriginId;
  day: number;
  phase: 'day' | 'night' | 'over';
  ap: number;
  actors: Record<ActorId, Actor>;
  prices: number[];
  priceHistory: number[][];
  listings: Listing[];
  nextId: number;
  shop: { spell: SpellId; price: number; stock: number }[];
  auction: Auction | null;
  event: IslandEventId;
  rumors: string[];
  /** 確かな目撃情報（宿の噂・取引で知ったこと） */
  sightings: { actor: ActorId; card: number; day: number }[];
  /** 今夜それぞれが受けた攻撃の数。上限は全員に等しくかかる */
  raids: Partial<Record<ActorId, number>>;
  pacts: Pact[];
  /** 製本の夜。night の夜明けまで10種を守れば脱出 */
  binding: { actor: ActorId; night: number } | null;
  alarmed: ActorId[];
  intel: Partial<Record<ActorId, Intel>>;
  listIntel: ListIntel | null;
  visit: Visit | null;
  contact: Contact | null;
  battle: Battle | null;
  hilo: Hilo | null;
  queue: QueueItem[];
  /** 偽札の出どころ。夜明けの発覚時に恨みを向ける先 */
  fakeFrom?: { victim: ActorId; by: ActorId; card: number }[];
  /** 直前の残部。絶版・再版の検知に使う */
  lastRemaining: number[];
  log: LogEntry[];
  ending: Ending | null;
  stats: { stolen: number; robbed: number; traded: number; used: number; explored: number; won: number; lost: number };
}

export interface LogEntry { day: number; text: string; tone: Tone; secret: boolean }
export type Tone = 'plain' | 'good' | 'bad' | 'gold' | 'alarm';

export type GameEvent =
  | { t: 'log'; text: string; tone: Tone }
  | { t: 'obtain'; card: number; how: string }
  | { t: 'lose'; card: number; how: string }
  | { t: 'spell'; spell: SpellId; by: ActorId; target?: ActorId; text: string; ok: boolean }
  | { t: 'useCard'; card: number; text: string }
  | { t: 'depleted'; card: number }
  | { t: 'reissued'; card: number }
  | { t: 'alarm'; actor: ActorId }
  | { t: 'binding'; actor: ActorId }
  | { t: 'bindingBroken'; actor: ActorId }
  | { t: 'bomb'; by: ActorId; fuse: number; demand: number }
  | { t: 'explode'; actor: ActorId }
  | { t: 'death'; actor: ActorId }
  | { t: 'damage'; amount: number; why: string }
  | { t: 'betray'; by: ActorId }
  | { t: 'battle'; raid: Raid | null; tier: Depth | null }
  | { t: 'clash'; battle: Battle; over: 'win' | 'lose' | null }
  | { t: 'night' }
  | { t: 'dawn'; day: number }
  | { t: 'end'; ending: Ending };

export interface Offer {
  give: number | null; giveFake: boolean;
  /** 正なら自分が払う。負なら受け取る */
  gold: number;
  want: number | null;
}

export type Command =
  | { c: 'visit'; loc: LocId }
  | { c: 'explore'; depth: Depth }
  | { c: 'rest' }
  | { c: 'hearsay' }
  | { c: 'buy'; id: number }
  | { c: 'sell'; card: number }
  | { c: 'list'; card: number; price: number; fake: boolean }
  | { c: 'bid' }
  | { c: 'buySpell'; spell: SpellId }
  | { c: 'defuse' }
  | { c: 'duelStart'; tier: Depth }
  | { c: 'play'; card: Fuda }
  | { c: 'ward'; use: 'WARD' | 'COUNTER' }
  | { c: 'yield' }
  | { c: 'hiloStart'; stake: number }
  | { c: 'hiloGuess'; high: boolean }
  | { c: 'hiloCash' }
  | { c: 'wager'; card: number }
  | { c: 'contact'; ai: NpcId }
  | { c: 'leave' }
  | { c: 'propose'; offer: Offer }
  | { c: 'pact' }
  | { c: 'tip'; about: NpcId }
  | { c: 'comply' }
  | { c: 'hunt' }
  | { c: 'cast'; spell: SpellId; target?: NpcId; card?: number }
  | { c: 'useCard'; card: number; target?: NpcId; pick?: number }
  | { c: 'endDay' };

export interface Result { state: GameState; events: GameEvent[]; error?: string }
