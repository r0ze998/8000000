// 大きな神社の境内にある、小さな社。選び方は scripts/build-inner-shrines.mjs と docs/DESIGN.md

import rows from '../data/innerShrines.json';
import { Shrine } from '../types';

const toIds = (text = '') => text.split(' ').filter(Boolean);

const listed = new Map((rows as string[][]).map(([host, ids]) => [host as string, toIds(ids)] as const));
const hosts = new Map((rows as string[][]).flatMap(([host, ids, rest]) => [...toIds(ids), ...toIds(rest)].map(id => [id, host as string] as const)));

/** 境内めぐりに並べる社。本社に近い順 */
export const listInnerIds = (hostId: string): string[] => listed.get(hostId) ?? [];

/** その社がある、大きな神社の番号。境内の社でなければ undefined */
export const findHostId = ({ id }: Pick<Shrine, 'id'>): string | undefined => hosts.get(id);
