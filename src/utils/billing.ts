// 課金。画面は hasEntitlement で「使えるか」だけを尋ね、店のことは BillingProvider の中に閉じこめる。
// 店につながらない所（ウェブ、鍵の無い組み立て）では何も買えず、いまの遊びはすべてそのまま使える

import { STORAGE_KEYS } from '../constants';
import { PRODUCTS } from '../constants/products';
import { BillingProvider, Entitlement, EntitlementKey, EntitlementSnapshot, Product, PurchaseResult } from '../types/billing';
import { loadFromLocalStorage, saveToLocalStorage } from './index';
import { isNative } from './native';

const DAY = 86400000;
/** 圏外のあいだに期限が来ても、更新を確かめられるまで待つ長さ */
const OFFLINE_GRACE = 3 * DAY;

export const EMPTY_SNAPSHOT: EntitlementSnapshot = { version: 1, checkedAt: 0, items: [] };

export const isEntitlementKey = (value: unknown): value is EntitlementKey =>
  value === 'cloud_sync' || value === 'sanctuary_plus' || (typeof value === 'string' && /^pack:[a-z0-9_-]+$/.test(value));

const isActive = ({ expiresAt, graceUntil, willRenew }: Entitlement, checkedAt: number, now: number): boolean => {
  if (expiresAt === null || now < expiresAt || (graceUntil !== null && now < graceUntil)) return true;
  // 期限が来る前に確かめたきりなら、続いている見込みで少し待つ
  return willRenew && checkedAt < expiresAt && now < expiresAt + OFFLINE_GRACE;
};

export const hasEntitlement = (snapshot: EntitlementSnapshot | null, key: EntitlementKey, now: number = Date.now()): boolean =>
  snapshot !== null && snapshot.items.some(item => item.key === key && isActive(item, snapshot.checkedAt, now));

// =============================================================================
// 保存
// =============================================================================

const isTimeOrNull = (value: unknown): value is number | null => value === null || (typeof value === 'number' && Number.isFinite(value));

const isEntitlement = (value: any): value is Entitlement =>
  isEntitlementKey(value?.key) &&
  (value.productKey === null || typeof value.productKey === 'string') &&
  isTimeOrNull(value.expiresAt) &&
  isTimeOrNull(value.graceUntil) &&
  typeof value.willRenew === 'boolean';

/** 圏外で開いても使えるよう、最後に確かめた結果を端末に置く */
export const loadSnapshot = (): EntitlementSnapshot => {
  const value = loadFromLocalStorage<any>(STORAGE_KEYS.ENTITLEMENTS, null);
  if (value?.version !== 1 || !Number.isFinite(value.checkedAt) || !Array.isArray(value.items)) return EMPTY_SNAPSHOT;
  return { version: 1, checkedAt: value.checkedAt, items: value.items.filter(isEntitlement) };
};

export const saveSnapshot = (snapshot: EntitlementSnapshot): boolean => saveToLocalStorage(STORAGE_KEYS.ENTITLEMENTS, snapshot);

// =============================================================================
// 店につながらない所
// =============================================================================

export const NoopBillingProvider: BillingProvider = {
  isAvailable: false,
  load: async () => EMPTY_SNAPSHOT,
  listOffers: async () => [],
  purchase: async () => ({ status: 'unavailable' }),
  restore: async () => ({ status: 'unavailable' })
};

// =============================================================================
// RevenueCat
// =============================================================================

interface StoreProductLike {
  identifier: string;
  title: string;
  priceString: string;
}

interface EntitlementLike {
  identifier: string;
  productIdentifier: string;
  expirationDateMillis: number | null;
  willRenew: boolean;
}

interface CustomerInfoLike {
  entitlements: { active: Record<string, EntitlementLike> };
}

/** @revenuecat/purchases-capacitor の Purchases のうち、使うところだけ */
export interface PurchasesLike<P extends StoreProductLike = StoreProductLike> {
  configure: (options: { apiKey: string }) => Promise<void>;
  getCustomerInfo: () => Promise<{ customerInfo: CustomerInfoLike }>;
  restorePurchases: () => Promise<{ customerInfo: CustomerInfoLike }>;
  getProducts: (options: { productIdentifiers: string[]; type?: any }) => Promise<{ products: P[] }>;
  purchaseStoreProduct: (options: { product: P }) => Promise<{ customerInfo: CustomerInfoLike }>;
}

/** RevenueCat の失敗の番号 */
const CANCELLED = '1';
const PENDING = '20';

const getStoreId = ({ appleProductId, googleProductId }: Product, store: 'apple' | 'google') =>
  store === 'apple' ? appleProductId : googleProductId;

/** Google の定期購入は「商品:プラン」の形で返る */
const isSameProduct = (storeId: string | null, identifier: string) =>
  storeId !== null && (storeId === identifier || storeId.split(':')[0] === identifier || storeId === identifier.split(':')[0]);

export const createRevenueCatProvider = <P extends StoreProductLike>(
  purchases: PurchasesLike<P>,
  { apiKey, store, products = PRODUCTS }: { apiKey: string; store: 'apple' | 'google'; products?: Product[] }
): BillingProvider => {
  let setup: Promise<void> | null = null;
  const connect = (): Promise<void> => {
    setup ??= purchases.configure({ apiKey }).catch(error => {
      // 次に呼ばれたときに、もう一度つなぐ
      setup = null;
      throw error;
    });
    return setup;
  };

  const toSnapshot = ({ entitlements }: CustomerInfoLike): EntitlementSnapshot => ({
    version: 1,
    checkedAt: Date.now(),
    items: Object.values(entitlements.active)
      .filter(item => isEntitlementKey(item.identifier))
      .map(item => ({
        key: item.identifier as EntitlementKey,
        productKey: products.find(product => isSameProduct(getStoreId(product, store), item.productIdentifier))?.productKey ?? null,
        expiresAt: item.expirationDateMillis,
        // 支払いの猶予は RevenueCat が期限に含め、使える間は active に残す
        graceUntil: null,
        willRenew: item.willRenew
      }))
  });

  const find = async (targets: Product[]): Promise<Array<{ product: Product; item: P }>> => {
    const read = async (kind: Product['kind'], type: string) => {
      const wanted = targets.filter(product => product.kind === kind && getStoreId(product, store));
      if (!wanted.length) return [];
      const ids = wanted.map(product => getStoreId(product, store) as string);
      const { products: items } = await purchases.getProducts({ productIdentifiers: ids, type });
      return wanted.flatMap(product => {
        const item = items.find(({ identifier }) => isSameProduct(getStoreId(product, store), identifier));
        return item ? [{ product, item }] : [];
      });
    };
    await connect();
    return [...(await read('subscription', 'SUBSCRIPTION')), ...(await read('one_time', 'NON_SUBSCRIPTION'))];
  };

  const settle = async (task: () => Promise<{ customerInfo: CustomerInfoLike }>): Promise<PurchaseResult> => {
    try {
      const { customerInfo } = await task();
      return { status: 'done', snapshot: toSnapshot(customerInfo) };
    } catch (error) {
      const code = String((error as { code?: unknown } | null)?.code);
      if (code === CANCELLED) return { status: 'cancelled' };
      if (code === PENDING) return { status: 'pending' };
      console.warn('店とのやりとりに失敗しました:', error);
      return { status: 'failed' };
    }
  };

  return {
    isAvailable: true,
    load: async () => {
      await connect();
      return toSnapshot((await purchases.getCustomerInfo()).customerInfo);
    },
    listOffers: async () =>
      (await find(products)).map(({ product, item }) => ({
        productKey: product.productKey,
        title: item.title,
        priceText: item.priceString
      })),
    purchase: async productKey => {
      const target = products.find(product => product.productKey === productKey && getStoreId(product, store));
      if (!target) return { status: 'unavailable' };
      return settle(async () => {
        const [found] = await find([target]);
        if (!found) throw new Error('店に商品がありません');
        return purchases.purchaseStoreProduct({ product: found.item });
      });
    },
    restore: () =>
      settle(async () => {
        await connect();
        return purchases.restorePurchases();
      })
  };
};

/** アプリで、鍵と部品がそろっているときだけ店につなぐ */
export const createBillingProvider = (
  options?: { purchases: PurchasesLike<any>; apiKey: string; store: 'apple' | 'google' } | null
): BillingProvider => (isNative() && options?.apiKey ? createRevenueCatProvider(options.purchases, options) : NoopBillingProvider);

/** いま使えるものを確かめて、端末に覚える。店につながらなければ、前に確かめた結果のまま */
export const refreshEntitlements = async (provider: BillingProvider): Promise<EntitlementSnapshot> => {
  if (!provider.isAvailable) return loadSnapshot();
  try {
    const snapshot = await provider.load();
    saveSnapshot(snapshot);
    return snapshot;
  } catch (error) {
    console.warn('買ったものを確かめられませんでした:', error);
    return loadSnapshot();
  }
};
