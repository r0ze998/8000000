import { STORAGE_KEYS } from '../constants';
import { DEFAULT_AVATAR } from '../constants/avatar';
import { GOEN } from '../constants/goen';
import { findGoenWear, listPack, PACKS, WEAR } from '../constants/wear';
import { PRODUCTS } from '../constants/products';
import { VisitRecord } from '../types';
import { EntitlementSnapshot } from '../types/billing';
import { createInitialState, recordVisit } from './shrineGame';
import { getShownAvatar, keepOwned, listGrantedWear, listOwnedWear, toggleWear } from './wear';

const visit = (shrineName: string, id = shrineName): VisitRecord => ({ id: `visit_${id}`, shrineId: id, shrineName, address: '', timestamp: 1 });
const shrine = (name: string) => ({ id: name, name, location: { lat: 35, lng: 139, address: '' } });
const bought = (...keys: Array<`pack:${string}` | 'sanctuary_plus'>): EntitlementSnapshot => ({
  version: 1,
  checkedAt: 1,
  items: keys.map(key => ({ key, productKey: null, expiresAt: null, graceUntil: null, willRenew: false }))
});

beforeEach(() => localStorage.clear());

test('装いは、どのご縁にも1つずつあり、売る組とは重ならない', () => {
  GOEN.forEach(({ id }) => expect(WEAR.filter(({ from }) => 'goen' in from && from.goen === id)).toHaveLength(1));
  expect(WEAR).toHaveLength(GOEN.length + PACKS.reduce((sum, { id }) => sum + listPack(id).length, 0));
  // 組の中身は、買う前に見せる説明にすべて書く
  PACKS.forEach(({ id }) => {
    const product = PRODUCTS.find(({ productKey }) => productKey === `pack_${id}`);
    listPack(id).forEach(({ name }) => expect(product?.description).toContain(name));
    expect(product?.entitlementKeys).toEqual([`pack:${id}`]);
  });
});

test('参拝の記録から、授かった装いを数える', () => {
  const granted = listGrantedWear([visit('花園稲荷神社'), visit('王子稲荷神社'), visit('靖國神社')]);
  expect(Array.from(granted.keys())).toEqual(['fox-mask']);
  expect(granted.get('fox-mask')?.shrineName).toBe('花園稲荷神社');
});

test('買った組だけが、手もとに加わる', () => {
  expect(listOwnedWear([], null).size).toBe(0);
  expect(Array.from(listOwnedWear([], bought('pack:machi')))).toEqual(listPack('machi').map(({ id }) => id));
  // 買っても、参拝で授かるものは手に入らない
  expect(listOwnedWear([], bought('pack:matsuri', 'pack:machi', 'pack:shiki', 'sanctuary_plus')).has('fox-mask')).toBe(false);
});

test('はじめて結んだご縁のときだけ、装いを授かる', () => {
  const first = recordVisit(createInitialState(), shrine('花園稲荷神社'), 1000);
  expect(first?.reward.wear).toBe('fox-mask');
  const second = first && recordVisit(first.state, shrine('王子稲荷神社'), 2000);
  expect(second?.reward.goen).toBeDefined();
  expect(second?.reward.wear).toBeUndefined();
  expect(recordVisit(createInitialState(), shrine('靖國神社'), 1000)?.reward.wear).toBeUndefined();
  expect(findGoenWear('inari')?.id).toBe('fox-mask');
});

test('同じ所には1つだけ着け、もう一度選ぶと外す', () => {
  const masked = toggleWear(toggleWear(DEFAULT_AVATAR, 'fox-mask'), 'tengu-mask');
  expect(masked.wear).toEqual({ mask: 'tengu-mask' });
  expect(toggleWear(masked, 'tengu-mask').wear).toEqual({});
});

test('手もとに無い装いは、境内に出さない', () => {
  const avatar = { ...DEFAULT_AVATAR, wear: { mask: 'fox-mask', head: 'beret' } as const };
  expect(keepOwned(avatar, new Set(['beret'])).wear).toEqual({ head: 'beret' });
  const state = { ...createInitialState(), avatar, visits: [visit('花園稲荷神社')] };
  expect(getShownAvatar(state)?.wear).toEqual({ mask: 'fox-mask' });
  localStorage.setItem(STORAGE_KEYS.ENTITLEMENTS, JSON.stringify(bought('pack:machi')));
  expect(getShownAvatar(state)?.wear).toEqual(avatar.wear);
  expect(getShownAvatar({ ...state, settings: { ...state.settings, showAvatar: false } })).toBeNull();
});
