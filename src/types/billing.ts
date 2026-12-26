// 課金の型。画面は EntitlementSnapshot だけを見て、どの店で買ったかを知らずに済ませる

/** 使えるもの。買い切りは、パックごとに1つ */
export type EntitlementKey = 'cloud_sync' | 'sanctuary_plus' | `pack:${string}`;

export type BillingStore = 'apple' | 'google' | 'stripe';
/** 取引の知らせの送り手 */
export type BillingSource = BillingStore | 'revenuecat';

export interface Product {
  productKey: string;
  kind: 'subscription' | 'one_time';
  /** 買い切りには無い */
  period: 'month' | 'year' | null;
  name: string;
  /** 受け取るもの。買う前にすべて見せる */
  description: string;
  entitlementKeys: EntitlementKey[];
  appleProductId: string | null;
  googleProductId: string | null;
  stripePriceId: string | null;
}

export interface Entitlement {
  key: EntitlementKey;
  productKey: string | null;
  /** 期限のないものは null */
  expiresAt: number | null;
  /** 支払いの失敗などで、期限を過ぎても使える時刻 */
  graceUntil: number | null;
  willRenew: boolean;
}

export interface EntitlementSnapshot {
  version: 1;
  /** 確かめた時刻。確かめていなければ 0 */
  checkedAt: number;
  items: Entitlement[];
}

export interface StoreOffer {
  productKey: string;
  title: string;
  /** 店が決めた、その国での値段の書き方 */
  priceText: string;
}

export type PurchaseResult =
  | { status: 'done'; snapshot: EntitlementSnapshot }
  /** やめた、保護者の承認待ち、店が使えない、失敗した */
  | { status: 'cancelled' | 'pending' | 'unavailable' | 'failed' };

export interface BillingProvider {
  /** 店につながるか。false なら、買う画面を出さない */
  isAvailable: boolean;
  load: () => Promise<EntitlementSnapshot>;
  listOffers: () => Promise<StoreOffer[]>;
  purchase: (productKey: string) => Promise<PurchaseResult>;
  restore: () => Promise<PurchaseResult>;
}
