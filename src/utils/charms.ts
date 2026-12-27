// =============================================================================
// おみくじに付いてくる縁起物。何が出るか、選べるようになる時、買った組の受け取り。
// 引く回数は1日1回だけで、お金でも糸でも増えない。運勢とも関わらない
// =============================================================================

import {
  CHARM_CHOICE_AT,
  CHARM_LIMIT,
  CHARM_ODDS,
  CHARM_PACKS,
  CHARM_PITY,
  CHARM_REST,
  CharmGrade,
  CharmPackId,
  getGrade,
  LOOKS,
  parseCharm,
  toCharmId,
  USUAL_CHARM_IDS
} from '../constants/charms';
import { CalendarFestivalId } from '../constants/festivals';
import { CharmId, CharmKind, CharmRecord, DayCharmKind, GameState } from '../types';
import { EntitlementKey, EntitlementSnapshot } from '../types/billing';
import { hasEntitlement } from './billing';
import { getFestival, isRoosterDay } from './koyomi';

type Random = () => number;

const GRADES: CharmGrade[] = ['finest', 'rare', 'usual'];

const FESTIVAL_CHARMS: Record<CalendarFestivalId, DayCharmKind> = {
  newyear: 'hagoita',
  setsubun: 'oni',
  nagoshi: 'chinowa',
  tanabata: 'sasa',
  jugoya: 'usagi',
  omisoka: 'kane'
};

/** その日のおみくじでだけ授かる縁起物 */
export const getDayCharmKind = (now: number): DayCharmKind | null => {
  const festival = getFestival(now);
  if (festival && festival.id !== 'birthday') return FESTIVAL_CHARMS[festival.id];
  const day = new Date(now);
  const [month, date] = [day.getMonth() + 1, day.getDate()];
  if (month === 1 && date >= 9 && date <= 11) return 'fukuzasa';
  if (month === 3 && date === 3) return 'hina';
  if (month === 5 && date === 5) return 'koi';
  return month === 11 && isRoosterDay(now) ? 'kumade' : null;
};

const kindOf = (id: CharmId): CharmKind => (parseCharm(id) as NonNullable<ReturnType<typeof parseCharm>>).charm.kind;
const gradeOf = (id: CharmId): CharmGrade | null => {
  const found = parseCharm(id);
  return found && getGrade(found.charm.kind, found.look);
};

/** 手もとと境内にある数 */
export const countCharm = (state: Pick<GameState, 'inventory' | 'placed'>, id: CharmId): number =>
  (state.inventory[id] ?? 0) + state.placed.filter(item => item.partId === id).length;

/** おみくじで引いた、ふだんの縁起物。古い順 */
const listDraws = (charms: CharmRecord[]): CharmId[] =>
  charms.filter(({ from, id }) => from === 'omikuji' && gradeOf(id) !== null).map(({ id }) => id);

/** 授かるたびに1つずつ進み、80に届くと次からは選べる。買った品では進まない */
export const countCharmDraws = (state: Pick<GameState, 'charms'>): number => listDraws(state.charms).length;

const pick = <T,>(items: T[], random: Random): T => items[Math.min(items.length - 1, Math.floor(random() * items.length))] as T;

/** 段を選ぶ。品の尽きた段は除き、残りの段で割合を分け合う */
const pickGrade = (draws: CharmId[], stocked: Set<CharmGrade>, random: Random): CharmGrade => {
  const since = (grades: CharmGrade[]) => {
    const last = draws.map(gradeOf).reduce((found, grade, i) => (grade && grades.includes(grade) ? i : found), -1);
    return draws.length - 1 - last;
  };
  if (stocked.has('finest') && since(['finest']) >= CHARM_PITY.finest - 1) return 'finest';
  const isDue = since(['rare', 'finest']) >= CHARM_PITY.rare - 1;
  const due = GRADES.filter(grade => stocked.has(grade) && (!isDue || grade !== 'usual'));
  const open = due.length ? due : GRADES.filter(grade => stocked.has(grade));
  let rest = random() * open.reduce((sum, grade) => sum + CHARM_ODDS[grade], 0);
  return open.find(grade => (rest -= CHARM_ODDS[grade]) < 0) ?? (open[0] as CharmGrade);
};

/** そのおみくじに付いてくる縁起物。好きなものを選べる回なら null */
export const pickCharm = (state: GameState, now: number, random: Random): CharmId | null => {
  const known = new Set(state.charms.map(({ id }) => id));
  const isNew = (id: CharmId) => !known.has(id) && !countCharm(state, id);

  const dayKind = getDayCharmKind(now);
  const dayIds = dayKind ? LOOKS.map(look => toCharmId(dayKind, look)).filter(isNew) : [];
  if (dayIds.length) return pick(dayIds, random);

  const draws = listDraws(state.charms);
  if (draws.length >= CHARM_CHOICE_AT) return null;
  // 買った品で先に尽きたら、選べるようになるまでは、持っている品がもう1つ届く
  const fresh = USUAL_CHARM_IDS.filter(isNew);
  const wanted = fresh.length ? fresh : USUAL_CHARM_IDS.filter(id => countCharm(state, id) < CHARM_LIMIT);
  const grade = pickGrade(draws, new Set(wanted.map(id => gradeOf(id) as CharmGrade)), random);
  const items = wanted.filter(id => gradeOf(id) === grade);
  const recent = new Set(draws.slice(-CHARM_REST).map(kindOf));
  const rested = items.filter(id => !recent.has(kindOf(id)));
  return pick(rested.length ? rested : items, random);
};

/** 手もとに加え、いつどこから来たかを残す */
export const receiveCharm = (state: GameState, record: CharmRecord): GameState => ({
  ...state,
  inventory: { ...state.inventory, [record.id]: (state.inventory[record.id] ?? 0) + 1 },
  charms: [...state.charms, record]
});

export const canChooseCharm = (state: GameState, id: CharmId): boolean =>
  state.charmChoices > 0 && gradeOf(id) !== null && countCharm(state, id) < CHARM_LIMIT;

/** 好きな縁起物を選ぶ。その場で決めずに閉じても、選ぶ権利は残る */
export const chooseCharm = (state: GameState, id: CharmId, now: number): GameState =>
  canChooseCharm(state, id) ? { ...receiveCharm(state, { id, at: now, from: 'choice' }), charmChoices: state.charmChoices - 1 } : state;

// =============================================================================
// 買い切りの組
// =============================================================================

export const toCharmPackKey = (id: CharmPackId): EntitlementKey => `pack:engi-${id}`;

export const hasCharmPack = (state: Pick<GameState, 'charms'>, id: CharmPackId): boolean => state.charms.some(({ pack }) => pack === id);

/** 買った組の品を手もとに入れる。1つの組は一度だけ */
export const receiveCharmPacks = (state: GameState, snapshot: EntitlementSnapshot | null, now: number): GameState =>
  CHARM_PACKS.filter(({ id }) => hasEntitlement(snapshot, toCharmPackKey(id), now) && !hasCharmPack(state, id)).reduce(
    (current, { id: pack, items }) => items.reduce((next, id) => receiveCharm(next, { id, at: now, from: 'pack', pack }), current),
    state
  );
