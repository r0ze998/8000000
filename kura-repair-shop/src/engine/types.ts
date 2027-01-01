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
  /** 品の丈夫さ。脆い品ほど、手のしくじりが響く */
  frail: Frail;
  /** 高い札で見送られた品が、もう越えられない札 */
  cap: Tier | null;
}
export interface Offer extends Relic { /** 値の交渉。済んだら、結果を残す。lost なら店主が品を引っ込めた。soft は、少し負けてもらった */ talk: 'won' | 'lost' | 'soft' | null; id: number; form: FormId; seed: number; name: number; mark: boolean; found: boolean; price: number; sold: boolean }
/** 丈夫・並・脆い */
export type Frail = 'stout' | 'plain' | 'frail';
/** 見積もりの言い方。堅く言う・きれいに直すと言う・最上に直すと言う。usual は、言い方を選ばない初日と、前の版の依頼 */
export type Vow = 'safe' | 'usual' | 'neat' | 'vow';
export interface Order { vow: Vow; /** 急ぎで引き受けた */ rush: boolean; /** 帰ってきた品なら、控えの番号 */ back: number | null; /** 物語の依頼なら、その名 */ story: CaseId | null; /** 尋ねたこと */ asked: number[]; id: number; client: ClientId; item: number; want: FinishId; fee: number; due: number; state: 'waiting' | 'open' | 'done' | 'failed' | 'declined' }
/** 客の懐の具合と、言い値を出したときのしぐさ */
export type Mood = 'flush' | 'gift' | 'idle' | 'lean';
export type Manner = 'hold' | 'count' | 'door';
/** 今夕来る人。known でない人は、来るまで分からない */
export interface Caller { client: ClientId; mood: Mood; known: boolean }
/** その値で譲る・もう一段上げる */
export type Deal = 'take' | 'push';
export interface Visit { client: ClientId; mood: Mood; item: number; ask: number; bought: boolean; line: L; /** 高すぎると言う客の、言い値 */ bid: number | null; /** しぐさ。言い値を出した客だけ */ manner: Manner | null; /** しぐさの言い回し */ say: number; /** いま何段目か */ step: number; /** この段まで呑む。画面には出さない */ top: number; /** 段ごとのしぐさ。画面には、いまの段のものだけを出す */ signs: Manner[]; /** 粘って帰られた */ left: boolean }
export interface Debt { day: number; yen: number }
/** 質に入れた物。設備か、蔵の品 */
export interface Pawn { id: number; upgrade: UpgradeId | null; piece: Stored | null; loan: number }
/** 難易度。手の許し・目の余裕・帳場の厳しさ */
export type Level = 'easy' | 'usual' | 'hard';
export interface Temper { hand: Level; eye: Level; till: Level }
/** お代をいつもどおり頂く・半分に負ける・頂かない */
export type Grace = 'full' | 'half' | 'free';
/** 先代が手放した茶碗の成り行き */
export interface Heir { state: 'none' | 'offered' | 'passed' | 'bought' | 'sold' | 'kept' | 'shown'; grade: Grade | null; old: Item['old']; /** 手放したあと、飾ったあとにも見せる姿 */ look?: Pick<Copy, 'form' | 'seed' | 'step' | 'mask' | 'finish' | 'trace'> }
/** 納めた品の控え。のちの便りと、宵山に使う */
export interface Keep { story: CaseId; way: Way; grade: Grade | null; day: number; told: boolean; /** お代をどうしたか。選べる話だけ */ grace?: Grace; form: FormId; seed: number; step: number; mask: string | null; finish: FinishId | null; trace: string }
/** 納めた品と、蔵に残した品の写し */
export interface Copy { id: number; form: FormId; seed: number; name: number; step: number; mask: string | null; finish: FinishId; trace: string; grade: Grade; day: number }
export interface Sent extends Copy { story: CaseId | null; client: ClientId; flaws: Flaw[]; truth: Truth; did: StepId[]; old: Item['old']; result: Result; back: boolean }
export interface Stored extends Copy { found: boolean; rare: boolean; origin: Origin; value: number }
export type Entry = { kind: 'buy' | 'sale' | 'fee' | 'upgrade' | 'rent' | 'penalty' | 'debt' | 'pawn'; label: L; yen: number };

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
  /** 今朝あと何回、品を見極められるか */
  eyes: number;
  temper: Temper;
  /** 先代の掛け。早い順 */
  debt: Debt[];
  pawned: Pawn[];
  /** 今夕来る人 */
  coming: Caller[];
  /** 粘って帰した客と品。もう一度は見てくれない */
  spurned: { client: ClientId; item: number }[];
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
  heir: Heir;
  /** 店の構えを、一度勧めたか */
  advised: boolean;
  /** 宵山を見終えたか */
  opened: boolean;
}

export type Command =
  | { c: 'find'; offer: number; what: Spot }
  | { c: 'haggle'; offer: number; claim: 'copy' | 'fake' }
  | { c: 'plead'; offer: number }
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
  | { c: 'bargain'; visit: number; how?: Deal }
  /** 次の客を迎える */
  | { c: 'guest' }
  | { c: 'pay' }
  | { c: 'wait' }
  | { c: 'pawn'; upgrade?: UpgradeId; piece?: number }
  | { c: 'redeem'; id: number }
  | { c: 'temper'; set: Partial<Temper> }
  | { c: 'answer'; order: number; yes: boolean; vow?: Vow; rush?: boolean }
  | { c: 'touch'; item: number; step: StepId }
  | { c: 'work'; item: number; step: StepId; marks: Craft; finish?: FinishId; mask: string }
  | { c: 'stash'; item: number; mask: string }
  | { c: 'deliver'; order: number; grace?: Grace }
  | { c: 'heir'; as: 'buy' | 'pass' | 'sell' | 'keep' | 'show' }
  | { c: 'advised'; take: boolean }
  | { c: 'greet'; order: number; as: 'care' | 'leave' }
  | { c: 'shelve'; item: number; tier: Tier }
  | { c: 'unshelve'; item: number }
  | { c: 'upgrade'; id: UpgradeId }
  | { c: 'next' }
  | { c: 'openKura' };

export type GameEvent =
  | { t: 'found'; form: FormId; what: Spot }
  | { t: 'haggled'; won: boolean; price: number }
  | { t: 'dealt'; visit: number; won: boolean; /** 止めた段 */ step: number }
  | { t: 'raised'; visit: number; yen: number }
  | { t: 'paid'; yen: number; clear: boolean }
  | { t: 'pawned'; yen: number }
  | { t: 'bought'; item: number }
  | { t: 'finished'; item: number }
  | { t: 'delivered'; order: number; fee: number; rep: number; bond: number; line: L; way: Way; /** お代を負けたときの返事 */ grace?: L }
  | { t: 'heired'; as: 'buy' | 'pass' | 'sell' | 'keep' | 'show'; yen: number }
  | { t: 'gift'; item: number }
  | { t: 'sold'; item: number; yen: number }
  | { t: 'upgraded'; id: UpgradeId }
  | { t: 'phase'; phase: Phase }
  | { t: 'tested'; form: FormId; row: Row }
  | { t: 'stored'; form: FormId; count: number }
  | { t: 'rest'; item: number }
  | { t: 'note'; text: L; tone: 'plain' | 'good' | 'bad' };
export interface Outcome { state: GameState; events: GameEvent[]; error?: L }
