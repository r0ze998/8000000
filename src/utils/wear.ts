// 使える装い。授かった分は参拝の記録から、買った分は店で確かめた結果から数える。保存するのは、糸で仕立てた分だけ

import { DEFAULT_AVATAR } from '../constants/avatar';
import { findGoen } from '../constants/goen';
import { isMemorialShrine } from '../constants/memorialShrines';
import { findGoenWear, getWear, isInPeriod, isTailorable, SLOTS, THREADS_PER_WEAR, WEAR } from '../constants/wear';
import { Avatar, GameState, VisitRecord, Wear, WearId } from '../types';
import { EntitlementSnapshot } from '../types/billing';
import { hasEntitlement, loadSnapshot } from './billing';
import { countPrayedDays } from './shrineGame';

/** ご縁をはじめて結んだ社。装いごとに1つ */
export const listGrantedWear = (visits: VisitRecord[]): Map<WearId, VisitRecord> => {
  const granted = new Map<WearId, VisitRecord>();
  visits.forEach(visit => {
    const goen = findGoen(visit.shrineName);
    const item = goen && findGoenWear(goen.id);
    if (item && !granted.has(item.id)) granted.set(item.id, visit);
  });
  return granted;
};

export const listOwnedWear = (
  { visits, tailored }: Pick<GameState, 'visits' | 'tailored'>,
  snapshot: EntitlementSnapshot | null,
  now: number = Date.now()
): Set<WearId> => {
  const granted = listGrantedWear(visits);
  return new Set(WEAR.filter(({ id, from }) => ('pack' in from ? tailored.includes(id) || hasEntitlement(snapshot, `pack:${from.pack}`, now) : granted.has(id))).map(({ id }) => id));
};

/** いま手もとにある糸。手を合わせた日の通算から、使った分を引く。期限はなく、休んでも減らない。慰霊の参拝では届かない */
export const countThreads = (state: GameState): number => Math.max(0, countPrayedDays({ ...state, visits: state.visits.filter(({ shrineName }) => !isMemorialShrine(shrineName)) }) - state.tailored.length * THREADS_PER_WEAR);

/** まだ手もとに無く、糸で仕立てられる装い */
export const listTailorable = (state: GameState, snapshot: EntitlementSnapshot | null, now: number = Date.now()): WearId[] => {
  const owned = listOwnedWear(state, snapshot, now);
  return WEAR.filter(item => isTailorable(item) && isInPeriod(item, now) && !owned.has(item.id)).map(({ id }) => id);
};

/** 糸で装いを1つ仕立てる。足りないか、もう手もとにあれば、何も変えない */
export const tailorWear = (state: GameState, id: WearId, snapshot: EntitlementSnapshot | null): GameState =>
  countThreads(state) >= THREADS_PER_WEAR && listTailorable(state, snapshot).includes(id) ? { ...state, tailored: [...state.tailored, id] } : state;

/** 手もとにあるものだけを着せる。別の端末の控えを読み込んだときも、買っていないものは出さない */
export const keepOwned = (avatar: Avatar, owned: Set<WearId>): Avatar => {
  const wear: Wear = {};
  SLOTS.forEach(({ id: slot }) => {
    const id = avatar.wear[slot];
    if (id && owned.has(id)) wear[slot] = id;
  });
  return { ...avatar, wear };
};

/** 着けていれば外し、そうでなければ着ける */
export const toggleWear = (avatar: Avatar, id: WearId): Avatar => {
  const { slot } = getWear(id);
  const wear = { ...avatar.wear };
  if (wear[slot] === id) delete wear[slot];
  else wear[slot] = id;
  return { ...avatar, wear };
};

/** 境内と祈りの場に立つ分身。設定で隠していれば null */
export const getShownAvatar = ({ avatar, visits, tailored, settings }: Pick<GameState, 'avatar' | 'visits' | 'tailored' | 'settings'>): Avatar | null =>
  settings.showAvatar ? keepOwned(avatar ?? DEFAULT_AVATAR, listOwnedWear({ visits, tailored }, loadSnapshot())) : null;
