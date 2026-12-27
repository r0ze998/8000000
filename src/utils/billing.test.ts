import { Capacitor } from '@capacitor/core';
import { readFileSync } from 'fs';
import { STORAGE_KEYS } from '../constants';
import { PRODUCTS } from '../constants/products';
import { Entitlement, EntitlementSnapshot, Product } from '../types/billing';
import {
  createBillingProvider,
  createRevenueCatProvider,
  EMPTY_SNAPSHOT,
  hasEntitlement,
  loadSnapshot,
  NoopBillingProvider,
  refreshEntitlements,
  saveSnapshot
} from './billing';

const DAY = 86400000;
const NOW = Date.UTC(2027, 0, 1);
const plus = (over: Partial<Entitlement> = {}): Entitlement => ({
  key: 'sanctuary_plus', productKey: 'sanctuary_plus_yearly', expiresAt: NOW + DAY, graceUntil: null, willRenew: true, ...over
});
const snapshot = (items: Entitlement[], checkedAt = NOW): EntitlementSnapshot => ({ version: 1, checkedAt, items });

const products: Product[] = [
  { ...(PRODUCTS[1] as Product), appleProductId: 'app.yearly', googleProductId: 'plus:yearly' },
  {
    productKey: 'pack_moon', kind: 'one_time', period: null, name: '月の設え', description: '月見台', entitlementKeys: ['pack:moon'],
    appleProductId: 'app.moon', googleProductId: 'moon', stripePriceId: null
  }
];

const active = (identifier: string, productIdentifier: string, expirationDateMillis: number | null) => ({
  identifier, productIdentifier, expirationDateMillis, willRenew: expirationDateMillis !== null
});
const info = (...items: ReturnType<typeof active>[]) => ({
  customerInfo: { entitlements: { active: Object.fromEntries(items.map(item => [item.identifier, item])) } }
});
const createStore = () => ({
  configure: jest.fn(async (_: { apiKey: string }) => undefined),
  getCustomerInfo: jest.fn(async () => info(active('sanctuary_plus', 'app.yearly', Date.now() + DAY), active('unknown thing', 'x', null))),
  restorePurchases: jest.fn(async () => info(active('pack:moon', 'app.moon', null))),
  getProducts: jest.fn(async ({ productIdentifiers }: { productIdentifiers: string[] }) => ({
    products: productIdentifiers.map(identifier => ({ identifier, title: identifier, priceString: '¥4,800' }))
  })),
  purchaseStoreProduct: jest.fn(async (_: { product: { identifier: string } }) => info(active('sanctuary_plus', 'app.yearly', Date.now() + DAY)))
});

beforeEach(() => localStorage.clear());
afterEach(() => jest.restoreAllMocks());

test('期限、猶予、買い切り、圏外を見て、使えるかを答える', () => {
  const has = (item: Entitlement, now = NOW, checkedAt = NOW) => hasEntitlement(snapshot([item], checkedAt), 'sanctuary_plus', now);
  expect(hasEntitlement(null, 'cloud_sync')).toBe(false);
  expect(hasEntitlement(EMPTY_SNAPSHOT, 'cloud_sync', NOW)).toBe(false);
  expect(hasEntitlement(snapshot([plus()]), 'cloud_sync', NOW)).toBe(false);
  expect(has(plus())).toBe(true);
  expect(has(plus({ expiresAt: null }), NOW + 9999 * DAY)).toBe(true);
  // 更新を確かめられないまま期限が来ても、3日は待つ。やめた人と、過ぎてから確かめた人は待たない
  expect(has(plus(), NOW + 3 * DAY)).toBe(true);
  expect(has(plus(), NOW + 5 * DAY)).toBe(false);
  expect(has(plus({ willRenew: false }), NOW + 2 * DAY)).toBe(false);
  expect(has(plus(), NOW + 2 * DAY, NOW + 2 * DAY)).toBe(false);
  expect(has(plus({ willRenew: false, graceUntil: NOW + 6 * DAY }), NOW + 5 * DAY)).toBe(true);
});

test('ウェブや鍵の無い所では、店につながず、何も買えないまま動く', async () => {
  const store = createStore();
  const options = { purchases: store, apiKey: 'key', store: 'apple' as const };
  expect(createBillingProvider(options)).toBe(NoopBillingProvider);
  jest.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true);
  expect(createBillingProvider()).toBe(NoopBillingProvider);
  expect(createBillingProvider({ ...options, apiKey: '' })).toBe(NoopBillingProvider);
  expect(createBillingProvider(options).isAvailable).toBe(true);
  expect(store.configure).not.toHaveBeenCalled();

  expect(await NoopBillingProvider.load()).toBe(EMPTY_SNAPSHOT);
  expect(await NoopBillingProvider.listOffers()).toEqual([]);
  expect(await NoopBillingProvider.purchase('sanctuary_plus_yearly')).toEqual({ status: 'unavailable' });
  expect(await NoopBillingProvider.restore()).toEqual({ status: 'unavailable' });
});

test('RevenueCat の答えを、店を知らない形に直す', async () => {
  const store = createStore();
  const provider = createRevenueCatProvider(store, { apiKey: 'key', store: 'apple', products });
  const loaded = await provider.load();
  expect(loaded.items).toEqual([expect.objectContaining({ key: 'sanctuary_plus', productKey: 'sanctuary_plus_yearly', willRenew: true })]);
  expect(await provider.listOffers()).toEqual([
    { productKey: 'sanctuary_plus_yearly', title: 'app.yearly', priceText: '¥4,800' },
    { productKey: 'pack_moon', title: 'app.moon', priceText: '¥4,800' }
  ]);
  const bought = await provider.purchase('sanctuary_plus_yearly');
  expect(bought.status === 'done' && hasEntitlement(bought.snapshot, 'sanctuary_plus')).toBe(true);
  const restored = await provider.restore();
  expect(restored.status === 'done' && hasEntitlement(restored.snapshot, 'pack:moon')).toBe(true);
  expect(store.configure).toHaveBeenCalledTimes(1);
});

test('やめた、承認待ち、失敗、登録の無い商品を分ける', async () => {
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  const store = createStore();
  const provider = createRevenueCatProvider(store, { apiKey: 'key', store: 'google', products });
  const fail = async (code: string) => {
    store.purchaseStoreProduct.mockRejectedValueOnce({ code });
    return (await provider.purchase('pack_moon')).status;
  };
  expect(await fail('1')).toBe('cancelled');
  expect(await fail('20')).toBe('pending');
  expect(await fail('10')).toBe('failed');
  expect(warn).toHaveBeenCalledTimes(1);
  expect((await provider.purchase('ない商品')).status).toBe('unavailable');
  // 店の番号をまだ入れていない商品は、並ばず、買えない
  const draft = createRevenueCatProvider(store, { apiKey: 'key', store: 'apple' });
  expect(await draft.listOffers()).toEqual([]);
  expect((await draft.purchase('sanctuary_plus_yearly')).status).toBe('unavailable');
});

test('つなげなかったときは、前に確かめた結果で動き、次にもう一度つなぐ', async () => {
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  const saved = snapshot([plus({ expiresAt: null })]);
  saveSnapshot(saved);
  expect(await refreshEntitlements(NoopBillingProvider)).toEqual(saved);
  const store = createStore();
  store.configure.mockRejectedValueOnce(new Error('圏外'));
  const provider = createRevenueCatProvider(store, { apiKey: 'key', store: 'apple', products });
  expect(await refreshEntitlements(provider)).toEqual(saved);
  const fresh = await refreshEntitlements(provider);
  expect(fresh.items).toHaveLength(1);
  expect(loadSnapshot()).toEqual(fresh);
});

test('壊れた保存は、使えない権利として読む', () => {
  ['こわれた', 'null', '{"version":2}', '{"version":1,"checkedAt":1,"items":{}}'].forEach(raw => {
    localStorage.setItem(STORAGE_KEYS.ENTITLEMENTS, raw);
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(loadSnapshot()).toEqual(EMPTY_SNAPSHOT);
  });
  localStorage.setItem(STORAGE_KEYS.ENTITLEMENTS, JSON.stringify(snapshot([plus(), { key: 'gacha' } as unknown as Entitlement])));
  expect(loadSnapshot().items).toEqual([plus()]);
});

test('売りものは、表のはじめの行と同じ', () => {
  const sql = ['20261226000300_billing', '20261227000200_charm_packs'].map(name => readFileSync(`supabase/migrations/${name}.sql`, 'utf8')).join('\n');
  PRODUCTS.forEach(({ productKey, kind, period, name, description, entitlementKeys }) =>
    expect(sql).toContain(`('${productKey}', '${kind}', ${period ? `'${period}'` : 'null'}, '${name}', '${description}', array[${entitlementKeys.map(key => `'${key}'`).join(', ')}])`)
  );
});
