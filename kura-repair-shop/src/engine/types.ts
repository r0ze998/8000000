/** 店の状態。JSON にできる値だけを置く */
export interface L { ja: string; en: string }

export type Kind = 'ceramic' | 'scroll' | 'lacquer' | 'metal';
export type FormId =
  | 'raku' | 'shino' | 'seiji' | 'imari' | 'bizen'
  | 'sansui' | 'sho'
  | 'natsume' | 'kinrinji' | 'wan'
  | 'tetsubin' | 'kodo';
/** 仕上げの選択肢。種類ごとに選べるものが違う */
export type FinishId = 'gold' | 'silver' | 'red' | 'bone' | 'ebony' | 'vermilion' | 'tannin' | 'oil';
export type StepId =
  | 'dust' | 'fit' | 'urushi' | 'togi' | 'maki'
  | 'stain' | 'lining' | 'press' | 'jiku'
  | 'polish' | 'coat' | 'makie'
  | 'rust' | 'tea';
export type ToolId = 'brush' | 'cloth' | 'fude' | 'stone' | 'powder' | 'loupe';
export type Grade = 'S' | 'A' | 'B' | 'C';
/** 清潔度・継ぎ目の正確さ・風合いの維持（0〜100） */
export interface Craft { clean: number; precise: number; patina: number }
export interface Result extends Craft { taste: number; total: number; grade: Grade; finish: FinishId; value: number }

export type Tier = 'fair' | 'bold' | 'collector';
export type UpgradeId = 'brush' | 'fude' | 'gold' | 'loupe' | 'shelf' | 'andon' | 'furin';
export type ClientId = 'osumi' | 'soan' | 'okami' | 'whitlock' | 'jakuen' | 'kuramochi' | 'mio' | 'laurent';

export interface Item {
  id: number;
  form: FormId;
  /** 形・割れ方・汚れ方はすべてこの種から決まる */
  seed: number;
  /** 銘の番号。data.ts の NAMES を引く */
  name: number;
  mark: boolean;
  found: boolean;
  /** 依頼品なら依頼番号。仕入れ品は null */
  order: number | null;
  cost: number;
  /** 終えた工程の数 */
  step: number;
  /** 各工程の出来。score.ts が最後にまとめる */
  marks: Partial<Record<StepId, Craft>>;
  finish: FinishId | null;
  /** 表面の状態を縮めた文字列。craft/codec.ts が読み書きする */
  mask: string | null;
  result: Result | null;
  shelf: { tier: Tier; since: number } | null;
}
export interface Offer { id: number; form: FormId; seed: number; name: number; mark: boolean; found: boolean; price: number; sold: boolean }
export interface Order { id: number; client: ClientId; item: number; want: FinishId; fee: number; due: number; state: 'waiting' | 'open' | 'done' | 'failed' | 'declined' }
export interface Visit { client: ClientId; item: number; ask: number; bought: boolean; line: L }
export type Entry = { kind: 'buy' | 'sale' | 'fee' | 'upgrade' | 'rent' | 'penalty'; label: L; yen: number };

export type Phase = 'morning' | 'noon' | 'evening' | 'night';
export interface GameState {
  version: number;
  seed: number;
  rng: number;
  day: number;
  phase: Phase;
  yen: number;
  rep: number;
  /** 今日あと何回、修理の仕上げまでできるか */
  hands: number;
  items: Item[];
  offers: Offer[];
  orders: Order[];
  visits: Visit[];
  upgrades: UpgradeId[];
  ledger: Entry[];
  history: { day: number; yen: number; rep: number }[];
  nextId: number;
  stats: { repaired: number; sold: number; delivered: number; best: number; marks: number; s: number };
  /** 蔵開きの評価を見終えたか */
  opened: boolean;
}

export type Command =
  | { c: 'find'; offer: number }
  | { c: 'buy'; offer: number }
  | { c: 'discover'; item: number }
  | { c: 'answer'; order: number; yes: boolean }
  | { c: 'work'; item: number; step: StepId; marks: Craft; finish?: FinishId; mask: string }
  | { c: 'stash'; item: number; mask: string }
  | { c: 'deliver'; order: number }
  | { c: 'shelve'; item: number; tier: Tier }
  | { c: 'unshelve'; item: number }
  | { c: 'upgrade'; id: UpgradeId }
  | { c: 'next' }
  | { c: 'openKura' };

export type GameEvent =
  | { t: 'found'; form: FormId }
  | { t: 'bought'; item: number }
  | { t: 'finished'; item: number }
  | { t: 'delivered'; order: number; fee: number; rep: number }
  | { t: 'sold'; item: number; yen: number }
  | { t: 'upgraded'; id: UpgradeId }
  | { t: 'phase'; phase: Phase }
  | { t: 'note'; text: L; tone: 'plain' | 'good' | 'bad' };
export interface Outcome { state: GameState; events: GameEvent[]; error?: L }
