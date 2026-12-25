export type PersonId = 'soichi' | 'hisako' | 'renji' | 'chiyo' | 'hina' | 'makabe' | 'haitani';

export type RoomId =
  | 'study' | 'butsuma' | 'kitchen' | 'kura' | 'garden' | 'hanare' | 'kyakuma'
  | 'garage' | 'bath' | 'attic' | 'chashitsu' | 'cellar' | 'own';

/** 影の証言で語られる二値の特徴 */
export interface Traits {
  height: 'tall' | 'short';
  glasses: 'yes' | 'no';
  hand: 'left' | 'right';
  dress: 'western' | 'japanese';
}
export type TraitKey = keyof Traits;

/** 体験していない者には語れない「昨夜の事実」 */
export type WorldKey =
  | 'taste' | 'incense' | 'clock' | 'bath' | 'cold' | 'voice' | 'koto' | 'tea'
  | 'seconds' | 'heat' | 'tears' | 'fever';

export type Fact =
  | { t: 'at'; person: PersonId; slot: number; room: RoomId }
  | { t: 'empty'; room: RoomId; slot: number }
  | { t: 'world'; key: WorldKey }
  /** 誰かが口にした言葉。何と食い違うかは、発言の側（breakers）で決める */
  | { t: 'word'; person: PersonId };

export type Claim =
  | { t: 'at'; person: PersonId; slot: number; room: RoomId }
  | { t: 'experienced'; key: WorldKey }
  /** 居場所でも体験でもない言い分 */
  | { t: 'say' };

export type CardKind = 'sighting' | 'empty' | 'slip' | 'body' | 'word';

export interface Card {
  id: string;
  kind: CardKind;
  name: string;
  text: string;
  /** 札が見つかる部屋 */
  room: RoomId;
  /** 物証の絵の名前 */
  art: string;
  fact: Fact;
  /** 持ち主の疑いが晴れたあとに読めるようになる、残りの文 */
  full?: string;
}

/** 影の証言。目撃者が AI でなければ真実 */
export interface Testimony {
  witness: PersonId;
  trait: TraitKey;
  value: string;
  text: string;
}

/** dodge は罪まで届かない小さな嘘、error は嘘ではなく、間違った推理 */
export type LieStage = 'secret' | 'aiAlibi' | 'aiCover' | 'aiSlip' | 'aiBody' | 'dodge' | 'error';

export interface Statement {
  id: string;
  speaker: PersonId;
  /** [[ ]] で囲んだ部分が急所 */
  text: string;
  claim: Claim;
  lie: LieStage | null;
  /** 崩した後、同じ話者が言い直す発言 */
  next?: Statement;
  /** 崩せる札。書けば、型による判定（contradicts）の代わりになる。二枚以上あってよい */
  breakers?: string[];
  /** 筋は通るが、まだ足りない札と、その返事。数珠は減らない */
  near?: Record<string, string>;
  /** 問い詰めたときに付け足す言葉。gives は、そこから取れる言質 */
  more?: { text: string; gives?: string };
  /** これを崩すと、別の者の疑いが晴れ、その者が罪を明かす */
  frees?: PersonId;
}

export interface Round {
  title: string;
  lead: string;
  statements: Statement[];
  hand: string[];
  /** 幕の後半。ここで、前半に組み上がった間違いを崩す */
  second?: Round;
  /** 論戦のあとに並べる告白。このなかから、裏のないものを探す */
  sift?: PersonId[];
}

export type Spot =
  | { id: string; room: RoomId; kind: 'key'; cardId: string }
  | { id: string; room: RoomId; kind: 'money' | 'bead' | 'rumor' };

export interface Act {
  rooms: RoomId[];
  spots: Spot[];
  ap: number;
  /** 誰がどの部屋にいるか（雑談用） */
  present: Partial<Record<RoomId, PersonId[]>>;
}

export interface PersonCase {
  isAI: boolean;
  secretId: string;
  share: number;
  /** 5 刻ぶんの真の居場所 */
  log: RoomId[];
  testimony: Testimony;
}

export interface CaseFile {
  seed: number;
  ai: PersonId;
  /** 人間 6 人。論戦で嘘が崩れる順 */
  humans: PersonId[];
  slots: string[];
  deathSlot: number;
  people: Record<PersonId, PersonCase>;
  cards: Record<string, Card>;
  startCards: string[];
  acts: Act[];
  rounds: Round[];
  /** 最終告発で AI が罪をなすりつける相手 */
  scapegoat: PersonId;
  /** 自白と同時に本人が差し出す札 */
  confessionCard: Partial<Record<PersonId, string>>;
  /** 一幕を試作の版に組み替えた事件 */
  recast?: boolean;
  /** 論戦の場には出さないが、本人が口にした発言。告発の証明には使える */
  loose?: Statement[];
}
