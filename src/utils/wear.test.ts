import { STORAGE_KEYS } from '../constants';
import { DEFAULT_AVATAR } from '../constants/avatar';
import { GOEN } from '../constants/goen';
import { findGoenWear, getWear, isInPeriod, isTailorable, listPack, PACKS, WEAR } from '../constants/wear';
import { PRODUCTS } from '../constants/products';
import { VisitRecord } from '../types';
import { EntitlementSnapshot } from '../types/billing';
import { createInitialState, recordVisit } from './shrineGame';
import { parseGameState } from './gameStorage';
import { countThreads, getShownAvatar, keepOwned, listGrantedWear, listOwnedWear, listTailorable, tailorWear, toggleWear } from './wear';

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
  expect(listOwnedWear(createInitialState(), null).size).toBe(0);
  expect(Array.from(listOwnedWear(createInitialState(), bought('pack:machi')))).toEqual(listPack('machi').map(({ id }) => id));
  // 買っても、参拝で授かるものは手に入らない
  expect(listOwnedWear(createInitialState(), bought('pack:matsuri', 'pack:machi', 'pack:shiki', 'sanctuary_plus')).has('fox-mask')).toBe(false);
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

const prayed = (days: number) => ({
  ...createInitialState(),
  prayers: Array.from({ length: days }, (_, i) => ({ id: `p${i}`, prayerType: 'gratitude', duration: 90, timestamp: new Date(2026, 0, 1 + i, 12).getTime() }))
});

test('糸は手を合わせた日に1本。同じ日に重ねても増えない', () => {
  const state = prayed(3);
  expect(countThreads(state)).toBe(3);
  expect(countThreads({ ...state, visits: [{ ...visit('日枝神社'), timestamp: new Date(2026, 0, 1, 18).getTime() }] })).toBe(3);
  expect(countThreads({ ...state, visits: [{ ...visit('日枝神社'), timestamp: new Date(2026, 5, 1).getTime() }] })).toBe(4);
});

test('慰霊の神社への参拝では、糸は届かない', () => {
  const at = new Date(2026, 5, 1).getTime();
  expect(countThreads({ ...prayed(3), visits: [{ ...visit('靖國神社'), timestamp: at }] })).toBe(3);
});

test('糸10本で、組の装いを1つ仕立てる', () => {
  expect(tailorWear(prayed(9), 'beret', null).tailored).toEqual([]);
  const state = tailorWear(prayed(12), 'beret', null);
  expect(state.tailored).toEqual(['beret']);
  expect(countThreads(state)).toBe(2);
  expect(listOwnedWear(state, null).has('beret')).toBe(true);
  expect(getShownAvatar({ ...state, avatar: { ...DEFAULT_AVATAR, wear: { head: 'beret' } } })?.wear).toEqual({ head: 'beret' });
  // 残りが足りなければ、続けては仕立てられない
  expect(tailorWear(state, 'glasses', null)).toBe(state);
});

test('参拝で授かる装いと、もう手もとにある装いには、糸を使えない', () => {
  const state = prayed(30);
  expect(tailorWear(state, 'fox-mask', null)).toBe(state);
  expect(tailorWear(state, 'beret', bought('pack:machi'))).toBe(state);
  const once = tailorWear(state, 'beret', null);
  expect(tailorWear(once, 'beret', null)).toBe(once);
  expect(listTailorable(once, bought('pack:matsuri', 'pack:shiki'))).toEqual(['glasses', 'hoodie', 'satchel']);
});

test('前の版の記録でも、これまでの日の分の糸が届いている。壊れた分は落とす', () => {
  const { tailored, ...old } = prayed(11);
  expect(tailored).toEqual([]);
  const restored = parseGameState(JSON.parse(JSON.stringify(old)));
  expect(restored && countThreads(restored)).toBe(11);
  expect(parseGameState(JSON.parse(JSON.stringify({ ...old, tailored: ['beret', 'beret', 'fox-mask', 'crown', 1] })))?.tailored).toEqual(['beret']);
});

test('課金だけの品と、毎年めぐる期間を、品ごとに決められる', () => {
  expect(isTailorable(getWear('beret'))).toBe(true);
  expect(isTailorable({ ...getWear('beret'), isPaidOnly: true })).toBe(false);
  const at = (month: number, date: number) => new Date(2026, month - 1, date, 12).getTime();
  expect([at(12, 24), at(12, 25), at(1, 7), at(1, 8)].map(now => isInPeriod({ period: { from: [12, 25], to: [1, 7] } }, now))).toEqual([false, true, true, false]);
  expect(isInPeriod({}, at(6, 1))).toBe(true);
});
