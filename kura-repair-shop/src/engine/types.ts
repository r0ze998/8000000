/** 店の状態。JSON にできる値だけを置く */
import type { WalkId } from './kitano';
export interface L { ja: string; en: string }

export type Kind = 'ceramic' | 'scroll' | 'lacquer' | 'metal' | 'screen';
export type FormId =
  | 'raku' | 'shino' | 'seiji' | 'imari' | 'bizen'
  | 'sansui' | 'sho'
  | 'natsume' | 'kinrinji' | 'wan'
  | 'tetsubin' | 'kodo'
  | 'ninsei' | 'kenzan' | 'byobu';
/** 仕上げの選択肢。種類ごとに選べるものが違う */
export type FinishId = 'gold' | 'silver' | 'red' | 'bone' | 'ebony' | 'vermilion' | 'tannin' | 'oil' | 'tomo' | 'yobi' | 'leaf' | 'toned' | 'scar';
/** 直し方。仕上げのほかに「直さずに返す」がある */
export type Way = FinishId | 'leave';
/** 見立て。素性・壊れたわけ・前の人の手 */
export type Origin = 'true' | 'copy' | 'fake';
export type Cause = 'blow' | 'fire' | 'time';
export type Past = 'none' | 'urushi' | 'glue';
export interface Truth { origin: Origin; cause: Cause; past: Past }
export type Row = keyof Truth;
/** ルーペで見つかるもの。mark は隠れた銘 */
export type Spot = Row | 'mark';
export type StepId =
  | 'dust' | 'fit' | 'sabi' | 'togi' | 'urushi' | 'maki' | 'migaki'
  | 'stain' | 'lining' | 'press' | 'jiku'
  | 'polish' | 'coat' | 'makie'
  | 'rust' | 'tea' | 'haku'
  /** 見立てが差し込む工程：解く・外す・固める・止める・埋める。care は、帰ってきた品の手入れ */
  | 'toku' | 'hagi' | 'katame' | 'tome' | 'koku' | 'care';
/** 見落としが残す傷 */
export type Flaw = 'film' | 'over' | 'crumb' | 'run' | 'dent' | 'soft' | 'extra';
export type ToolId = 'brush' | 'cloth' | 'fude' | 'stone' | 'powder' | 'blade' | 'hera' | 'loupe';
export type Grade = 'S' | 'A' | 'B' | 'C';
/** 清潔度・継ぎ目の正確さ・風合いの維持（0〜100） */
export interface Craft { clean: number; precise: number; patina: number }
export interface Result extends Craft { /** 見立ての当たり。稽古では測らない */ insight: number | null; taste: number; total: number; grade: Grade; finish: FinishId; value: number; /** 見落としの傷 */ flaws: Flaw[] }

export type Tier = 'fair' | 'bold' | 'collector';
export type UpgradeId = 'brush' | 'fude' | 'gold' | 'loupe' | 'shelf' | 'andon' | 'furin' | 'furo';
export type ClientId = 'osumi' | 'soan' | 'okami' | 'whitlock' | 'jakuen' | 'kuramochi' | 'mio' | 'laurent' | 'matsui';
export type CaseId = 'osumi1' | 'soan1' | 'mio1' | 'okami1' | 'byobu' | 'osumi2' | 'soan2' | 'kura1' | 'mio2' | 'okami2';

/** 手がかりを持つ品 */
export interface Relic { truth: Truth; /** ルーペで確かめた所 */ seen: Row[]; /** 手や耳や水で試した所 */ tried: Row[]; /** 名のある品。値が張り、偽物も多い */ rare: boolean }
export interface Item extends Relic {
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
  /** 帳面に書いた見立て */
  read: Partial<Truth>;
  /** 差し込んだ工程のうち、済んだもの */
  did: StepId[];
  /** 前の漆の継ぎを、残すか外すか */
  old: 'keep' | 'redo' | null;
  /** 乾きの進み。待っていなければ null */
  dry: number | null;
  /** 乾く前に手を付けた */
  soft: boolean;
  /** 要らない手を加えた */
  vain: boolean;
  /** 直したあとに帰ってきた品 */
  home: boolean;
  /** 使われて変わった所。口が開いた・銀が燻んだ・手擦れ */
  worn: 'open' | 'tarnish' | 'use' | null;
  result: Result | null;
  shelf: { tier: Tier; since: number } | null;
}
export interface Offer extends Relic { /** 値の交渉。済んだら、結果を残す */ talk: 'won' | 'lost' | null; id: number; form: FormId; seed: number; name: number; mark: boolean; found: boolean; price: number; sold: boolean }
export interface Order { /** 帰ってきた品なら、控えの番号 */ back: number | null; /** 物語の依頼なら、その名 */ story: CaseId | null; /** 尋ねたこと */ asked: number[]; id: number; client: ClientId; item: number; want: FinishId; fee: number; due: number; state: 'waiting' | 'open' | 'done' | 'failed' | 'declined' }
export interface Visit { client: ClientId; item: number; ask: number; bought: boolean; line: L; /** 高すぎると言う客の、言い値 */ bid: number | null }
/** 納めた品の控え。のちの便りと、宵山に使う */
export interface Keep { story: CaseId; way: Way; grade: Grade | null; day: number; told: boolean; form: FormId; seed: number; step: number; mask: string | null; finish: FinishId | null; trace: string }
/** 納めた品と、蔵に残した品の写し */
export interface Copy { id: number; form: FormId; seed: number; name: number; step: number; mask: string | null; finish: FinishId; trace: string; grade: Grade; day: number }
export interface Sent extends Copy { story: CaseId | null; client: ClientId; flaws: Flaw[]; truth: Truth; did: StepId[]; old: Item['old']; result: Result; back: boolean }
export interface Stored extends Copy { found: boolean; rare: boolean; origin: Origin; value: number }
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
  /** 客ごとの縁の深さ */
  bond: Partial<Record<ClientId, number>>;
  keeps: Keep[];
  /** 北野でたどった、先代の足あと */
  walked: WalkId[];
  upgrades: UpgradeId[];
  ledger: Entry[];
  history: { day: number; yen: number; rep: number }[];
  nextId: number;
  stats: { repaired: number; sold: number; delivered: number; best: number; marks: number; s: number; /** 帰ってきた品を見送った数 */ back: number };
  /** 納めた品の控え。のちに帰ってくる */
  sent: Sent[];
  /** 売らずに蔵へ残した品。形ごとに一点 */
  vault: Stored[];
  /** 屏風の下張りを見つけたか */
  under: boolean;
  /** 宵山を見終えたか */
  opened: boolean;
}

export type Command =
  | { c: 'find'; offer: number; what: Spot }
  | { c: 'haggle'; offer: number; claim: 'copy' | 'fake' }
  | { c: 'buy'; offer: number }
  | { c: 'discover'; item: number; what: Spot }
  | { c: 'read'; item: number; row: Row; as: Origin | Cause | Past }
  | { c: 'test'; offer?: number; item?: number; row: Row }
  | { c: 'old'; item: number; as: 'keep' | 'redo' }
  | { c: 'store'; item: number }
  | { c: 'ask'; order: number; q: number }
  | { c: 'leave'; order: number }
  | { c: 'told'; story: CaseId }
  | { c: 'walk'; id: WalkId }
  | { c: 'bargain'; visit: number }
  | { c: 'answer'; order: number; yes: boolean }
  | { c: 'touch'; item: number; step: StepId }
  | { c: 'work'; item: number; step: StepId; marks: Craft; finish?: FinishId; mask: string }
  | { c: 'stash'; item: number; mask: string }
  | { c: 'deliver'; order: number }
  | { c: 'greet'; order: number; as: 'care' | 'leave' }
  | { c: 'shelve'; item: number; tier: Tier }
  | { c: 'unshelve'; item: number }
  | { c: 'upgrade'; id: UpgradeId }
  | { c: 'next' }
  | { c: 'openKura' };

export type GameEvent =
  | { t: 'found'; form: FormId; what: Spot }
  | { t: 'haggled'; won: boolean; price: number }
  | { t: 'bought'; item: number }
  | { t: 'finished'; item: number }
  | { t: 'delivered'; order: number; fee: number; rep: number; bond: number; line: L; way: Way }
  | { t: 'sold'; item: number; yen: number }
  | { t: 'upgraded'; id: UpgradeId }
  | { t: 'phase'; phase: Phase }
  | { t: 'tested'; form: FormId; row: Row }
  | { t: 'stored'; form: FormId; count: number }
  | { t: 'rest'; item: number }
  | { t: 'note'; text: L; tone: 'plain' | 'good' | 'bad' };
export interface Outcome { state: GameState; events: GameEvent[]; error?: L }
