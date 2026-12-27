// 大きな神社の境内にある、小さな社。選び方は scripts/build-inner-shrines.mjs と docs/DESIGN.md

import rows from '../data/innerShrines.json';
import { Shrine } from '../types';
import { getDistance } from '../utils/geoUtils';
import { findGreatShrine } from './greatShrines';
import { isMemorialShrine } from './memorialShrines';

const toIds = (text = '') => text.split(' ').filter(Boolean);

const listed = new Map((rows as string[][]).map(([host, ids]) => [host as string, toIds(ids)] as const));
const hosts = new Map((rows as string[][]).flatMap(([host, ids, rest]) => [...toIds(ids), ...toIds(rest)].map(id => [id, host as string] as const)));

/** 境内めぐりに並べる社。本社に近い順 */
export const listInnerIds = (hostId: string): string[] => listed.get(hostId) ?? [];

/** その社がある、大きな神社の番号。境内の社でなければ undefined */
export const findHostId = ({ id, hostId }: Pick<Shrine, 'id' | 'hostId'>): string | undefined => hostId ?? hosts.get(id);

/** 自分で加えた神社を、境内の社とみなす近さ (m) */
const HOST_REACH = { great: 200, other: 60 };

/** 自分で加える神社が、どの神社の境内にあるか */
export const findHostAt = (place: { lat: number; lng: number }, shrines: Shrine[]): string | undefined => {
  let nearest: { id: string; distance: number } | undefined;
  shrines.forEach(shrine => {
    if (shrine.isCustom || findHostId(shrine) || isMemorialShrine(shrine.name)) return;
    if (Math.abs(shrine.location.lat - place.lat) > 0.003 || Math.abs(shrine.location.lng - place.lng) > 0.004) return;
    const distance = getDistance(place, shrine.location);
    if (distance > HOST_REACH[findGreatShrine(shrine.id)?.id === shrine.id ? 'great' : 'other']) return;
    if (!nearest || distance < nearest.distance) nearest = { id: shrine.id, distance };
  });
  return nearest?.id;
};
