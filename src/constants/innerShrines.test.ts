import { readFileSync } from 'fs';
import rows from '../data/innerShrines.json';
import { Shrine } from '../types';
import { parseGameState } from '../utils/gameStorage';
import { checkArrival } from '../utils/geoUtils';
import { isIslandOpen } from '../utils/islands';
import { getChronicle } from '../utils/chronicle';
import { countGoen, countRewardedShrines, createInitialState, recordVisit } from '../utils/shrineGame';
import { GREAT_SHRINES } from './greatShrines';
import { findHostAt, findHostId, listInnerIds } from './innerShrines';
import { ISLANDS } from './islands';

const NOW = new Date('2026-12-27T10:00:00').getTime();
const DAY = 86400000;
const directory = (JSON.parse(readFileSync('public/data/shrines.json', 'utf8')) as { shrines: Array<[string, string, number, number]> }).shrines;
const byId = new Map(directory.map(row => [row[0], row]));
const find = (name: string): Shrine => {
  const [id, , lat, lng] = directory.find(row => row[1] === name) as [string, string, number, number];
  return { id, name, location: { lat, lng, address: '' } };
};
const NAIKU = find('皇大神宮');
const ARAMATSURI = find('荒祭宮');
const SUMIYOSHI = 'Q0-sumiyoshi';

test('一覧の番号は、すべて神社の一覧にあり、二重に数えない', () => {
  const inner = (rows as string[][]).flatMap(([, ids = '', rest = '']) => [...ids.split(' '), ...rest.split(' ')]).filter(Boolean);
  const hosts = (rows as string[][]).map(([host]) => host as string);
  [...inner, ...hosts].forEach(id => expect(byId.has(id)).toBe(true));
  expect(new Set(inner).size).toBe(inner.length);
  // 本社が、ほかの社の境内の社になることはない。大社とその分社も、境内の社にしない
  hosts.forEach(id => expect(findHostId({ id })).toBeUndefined());
  GREAT_SHRINES.flatMap(({ id, branches }) => [id, ...branches]).forEach(id => expect(findHostId({ id })).toBeUndefined());
});

test('境内の社は、本社の画面に並ぶ。元データの注記は並べない', () => {
  expect(findHostId(ARAMATSURI)).toBe(NAIKU.id);
  expect(listInnerIds(NAIKU.id)).toContain(ARAMATSURI.id);
  (rows as string[][]).forEach(([host]) =>
    listInnerIds(host as string).forEach(id => expect(byId.get(id)?.[1]).not.toMatch(/合祀|旧社地|神社庁/))
  );
});

test('境内の社は、すぐそばでだけ着いたとみなす', () => {
  const at = (meters: number, accuracy: number) => ({ lat: 35 + meters / 111195, lng: 135, accuracy });
  const shrine = { lat: 35, lng: 135 };
  expect(checkArrival(at(95, 5), shrine, true)).toBe('arrived');
  expect(checkArrival(at(140, 50), shrine, true)).toBe('arrived');
  expect(checkArrival(at(160, 190), shrine, true)).toBe('far');
  expect(checkArrival(at(0, 201), shrine, true)).toBe('unclear');
  expect(checkArrival(at(160, 5), shrine)).toBe('arrived');
});

test('境内の社では小物を1つだけ授かり、境内も節目の数も進まない', () => {
  const state = createInitialState();
  const first = recordVisit(state, ARAMATSURI, NOW, () => 0);
  // ご縁の祠のほかは、小物が1つ
  expect(first?.reward.parts.filter(id => !id.startsWith('goen-'))).toEqual(['lantern-stone']);
  expect(first?.reward.culturalCapital).toBe(0);
  expect(first?.reward.island).toBeUndefined();
  expect(first?.state.visits[0]?.isInner).toBe(true);
  expect(countRewardedShrines(first?.state ?? state)).toBe(0);
  const again = recordVisit(first?.state ?? state, ARAMATSURI, NOW + DAY, () => 0);
  expect(again?.reward.parts).toEqual([]);
  expect(again?.state.visits).toHaveLength(2);
  // 本社は、いままでどおり
  const main = recordVisit(first?.state ?? state, NAIKU, NOW, () => 0);
  expect(main?.reward.culturalCapital).toBe(100);
  expect(countRewardedShrines(main?.state ?? state)).toBe(1);
});

test('ご縁には数える。小島の節目を、もう一度知らせない', () => {
  const inner = { id: 'custom_1', name: '住吉神社', location: { lat: 35, lng: 135, address: '' }, isCustom: true, check: 'found' as const, hostId: SUMIYOSHI };
  const goal = ISLANDS.find(({ shrines }) => shrines > 0)?.shrines ?? 0;
  let state = { ...createInitialState(), customShrines: [inner] };
  for (let i = 0; i < goal; i++) state = recordVisit(state, { id: `Q-${i}`, name: `森${i}神社`, location: { address: '' } }, NOW + i, () => 0)?.state as typeof state;
  const goen = countGoen(state.visits).size;
  const result = recordVisit(state, inner, NOW + DAY, () => 0);
  expect(result?.reward.island).toBeUndefined();
  expect(countGoen(result?.state.visits ?? []).size).toBe(goen + 1);
  expect(getChronicle(result?.state ?? state).filter(({ kind }) => kind === 'island')).toHaveLength(ISLANDS.filter(({ id, shrines }) => shrines > 0 && isIslandOpen(state, id)).length);
  const restored = parseGameState(JSON.parse(JSON.stringify(result?.state)));
  expect(restored?.visits[goal]?.isInner).toBe(true);
  expect(restored?.customShrines[0]?.hostId).toBe(SUMIYOSHI);
});

test('区別ができる前に記録した分は、そのまま数える', () => {
  const old = { id: 'v', shrineId: ARAMATSURI.id, shrineName: ARAMATSURI.name, address: '', timestamp: NOW };
  expect(countRewardedShrines({ ...createInitialState(), visits: [old] })).toBe(1);
});

test('自分で加えた神社も、大社の境内なら境内の社になる', () => {
  const shrines = [NAIKU, ARAMATSURI];
  const north = (from: Shrine, meters: number) => ({ lat: from.location.lat + meters / 111195, lng: from.location.lng });
  expect(findHostAt(north(NAIKU, 150), shrines)).toBe(NAIKU.id);
  expect(findHostAt(north(NAIKU, 250), shrines)).toBeUndefined();
  const small = { id: 'Q-small', name: '森神社', location: { lat: 36, lng: 136, address: '' } };
  expect(findHostAt(north(small, 50), [small])).toBe(small.id);
  expect(findHostAt(north(small, 100), [small])).toBeUndefined();
});
