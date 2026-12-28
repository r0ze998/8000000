export type AiId = 'r1' | 'r2' | 'r3' | 'r4' | 'r5' | 'r6' | 'r7' | 'r8' | 'r9' | 'r10' | 'r11' | 'r12' | 'r13' | 'r14' | 'r15';
export type ActorId = 'you' | AiId;
export type Archetype = 'shark' | 'roller' | 'insurer' | 'arb' | 'cartel';
/** 施設の呼び名。契約には書かれず、7ブロックの組み合わせから導く（kindOf） */
export type Kind = 'casino' | 'loan' | 'insurance' | 'fund' | 'pact' | 'relief';
export type Tone = 'plain' | 'good' | 'bad' | 'hot' | 'gavel';

// ── 6つの契約ブロック ──────────────────────────────
/** 1. 参加費・預入額。行き先は、店の売上／共同資金／保証金のどれか */
export interface Entry { min: number; max: number; to: 'owner' | 'pool' | 'escrow' }
/** 2. 確率判定、または状態条件。状態条件は利用した瞬間に確かめる */
export type Condition =
  | { t: 'always' }
  | { t: 'chance'; p: number }
  | { t: 'lossToday'; min: number }
  | { t: 'cashMax'; max: number }
  | { t: 'creditMin'; min: number }
  | { t: 'notorietyMax'; max: number };
/** 3. 配当。basis が loss なら、損失額に対する倍率になる */
export interface Payout { mult: number; basis: 'stake' | 'loss'; cap: number | null; ownerCut: number; memberShare: number }
/** 4. 貸出 */
export interface Debt { principal: number; interest: number; term: number }
/** 5. 担保。sales は売上の半分を天引き、plot は区画権の自動奪取 */
export interface Collateral { take: 'sales' | 'plot'; firstLien: boolean }
/** 6. 他区画参照トリガー。term は有効な日数（1＝今日だけ） */
export interface CrossPlot { on: 'loss' | 'broke' | 'breach' | 'auction'; plot: number | 'any'; excludeOwn: boolean; term: number }

/**
 * 7. 組み込み。客が賭けるたび、賭け金の中から plot の店を自動で使う。
 * holder は受け取る側。owner なら当てられた損を埋め、guest なら客へのおまけになる
 */
export interface Call { plot: number; holder: 'owner' | 'guest' }

export interface Contract {
  sign: string;
  version: number;
  entry: Entry;
  condition: Condition;
  payout: Payout;
  debt: Debt | null;
  collateral: Collateral | null;
  crossPlot: CrossPlot | null;
  call: Call | null;
}
export type BlockId = 'entry' | 'condition' | 'payout' | 'debt' | 'collateral' | 'crossPlot' | 'call';

// ── 街 ───────────────────────────────────────
export interface Actor {
  id: ActorId;
  cash: number;
  repaid: number; dues: number;
  broken: number; honored: number; notoriety: number;
  lossToday: number;
}
/** 店が受けた痛手。AI オーナーはこれを見て条件を塞ぐ */
export interface Hurt { by: ActorId; amount: number; how: 'claim' | 'selfDeal' | 'win' | 'default' | 'relief' }
export interface Share { rate: number; members: Partial<Record<ActorId, number>> }
export interface Plot {
  id: number;
  owner: ActorId | null;
  contract: Contract | null;
  pool: number;
  share: Share | null;
  in: number; out: number;
  lastIn: number; lastOut: number;
  history: number[];
  visits: number;
  /** 客が来なかった日数。続くと AI は条件を甘くする */
  slow: number;
  hurt: Hurt | null;
  deployedOn: number;
}
export interface Loan {
  id: number; plot: number; lender: ActorId; borrower: ActorId;
  due: number; dueTurn: number; take: Collateral['take'] | null; pledge: number | null;
  /** 返せなかった後、売上を天引きしている最中 */
  garnish: boolean;
}
/** 結ばれた契約。contract は署名した時点の写しで、あとから v2 にされても変わらない */
export interface Position { id: number; plot: number; holder: ActorId; stake: number; contract: Contract; until: number; /** 組み込みで結ばれた1回かぎりの契約なら、その賭場の区画 */ via: number | null }
export interface Claim { to: ActorId; amount: number }
export interface Lot { plot: number; former: ActorId; reason: 'rent' | 'insolvent'; claims: Claim[]; unsold: number; /** 最後に競売にかけた日 */ seen: number }
export interface Bidder { id: ActorId; fund: number | null }
export interface Auction {
  lot: Lot; price: number; leader: Bidder | null;
  bids: { who: Bidder; price: number }[];
  /** AI が出してよい上限。画面には出さない */
  limits: { who: Bidder; max: number }[];
}
export interface News { id: number; turn: number; text: string; tone: Tone; plot: number | null }
export type EndKind = 'top' | 'monopoly' | 'beaten' | 'monopolized' | 'bankrupt';
export interface Ending { kind: EndKind; turn: number; ranking: { id: ActorId; worth: number }[] }

export interface GameState {
  version: number; seed: number; rng: number;
  turn: number; phase: 'auction' | 'day' | 'over'; ap: number;
  actors: Record<ActorId, Actor>;
  plots: Plot[];
  loans: Loan[];
  positions: Position[];
  /** 差し押さえ済みで、次の朝に競売にかかる区画 */
  lots: Lot[];
  auction: Auction | null;
  nextId: number;
  /** 今日すでに使った店（"誰:区画"） */
  used: string[];
  tip: number[] | null;
  news: News[];
  ending: Ending | null;
  stats: { earned: number; broke: number; combos: number; won: number; best: number };
}

export interface Step { plot: number; stake: number }
export type Command =
  | { c: 'use'; steps: Step[] }
  | { c: 'deploy'; plot: number; contract: Contract }
  | { c: 'repay'; loan: number }
  | { c: 'tip' }
  | { c: 'bid'; amount: number }
  | { c: 'pass' }
  | { c: 'endTurn' };

export type GameEvent =
  | { t: 'news'; news: News }
  | { t: 'flow'; from: ActorId | null; to: ActorId | null; plot: number; amount: number; dir: 'in' | 'out' }
  | { t: 'roll'; plot: number; who: ActorId; win: boolean; amount: number }
  | { t: 'claim'; plot: number; who: ActorId; amount: number }
  /** 組み込み先を呼び出した。why があれば、断られて素通りした */
  | { t: 'call'; from: number; plot: number; who: ActorId; stake: number; why: string | null }
  | { t: 'gas'; who: ActorId; amount: number }
  | { t: 'seized'; plot: number; former: ActorId; reason: Lot['reason'] }
  | { t: 'taken'; plot: number; from: ActorId; to: ActorId }
  | { t: 'patched'; plot: number; version: number; what: string }
  | { t: 'bid'; who: Bidder; price: number }
  | { t: 'sold'; plot: number; to: ActorId | null; price: number }
  | { t: 'net'; amount: number }
  | { t: 'dawn'; turn: number }
  | { t: 'ending'; ending: Ending };

export interface Result { state: GameState; events: GameEvent[]; error?: string }
