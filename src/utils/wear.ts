// 使える装い。授かった分は参拝の記録から、買った分は店で確かめた結果から数え、別には保存しない

import { DEFAULT_AVATAR } from '../constants/avatar';
import { findGoen } from '../constants/goen';
import { findGoenWear, getWear, SLOTS, WEAR } from '../constants/wear';
import { Avatar, GameState, VisitRecord, Wear, WearId } from '../types';
import { EntitlementSnapshot } from '../types/billing';
import { hasEntitlement, loadSnapshot } from './billing';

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

export const listOwnedWear = (visits: VisitRecord[], snapshot: EntitlementSnapshot | null, now: number = Date.now()): Set<WearId> => {
  const granted = listGrantedWear(visits);
  return new Set(WEAR.filter(({ id, from }) => ('pack' in from ? hasEntitlement(snapshot, `pack:${from.pack}`, now) : granted.has(id))).map(({ id }) => id));
};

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
export const getShownAvatar = ({ avatar, visits, settings }: Pick<GameState, 'avatar' | 'visits' | 'settings'>): Avatar | null =>
  settings.showAvatar ? keepOwned(avatar ?? DEFAULT_AVATAR, listOwnedWear(visits, loadSnapshot())) : null;
