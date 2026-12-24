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
  | { t: 'world'; key: WorldKey };

export type Claim =
  | { t: 'at'; person: PersonId; slot: number; room: RoomId }
  | { t: 'experienced'; key: WorldKey };

export type CardKind = 'sighting' | 'empty' | 'slip' | 'body';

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
}

/** 影の証言。目撃者が AI でなければ真実 */
export interface Testimony {
  witness: PersonId;
  trait: TraitKey;
  value: string;
  text: string;
}

export type LieStage = 'secret' | 'aiAlibi' | 'aiCover' | 'aiSlip' | 'aiBody';

export interface Statement {
  id: string;
  speaker: PersonId;
  /** [[ ]] で囲んだ部分が急所 */
  text: string;
  claim: Claim;
  lie: LieStage | null;
  /** 崩した後、同じ話者が言い直す発言 */
  next?: Statement;
}

export interface Round {
  title: string;
  lead: string;
  statements: Statement[];
  hand: string[];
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
}
