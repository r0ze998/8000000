// 売るもの。くじ引きの品、珍しさの差、祈りや参拝の近道は置かない。
// 値段は店の設定が正で、ここには書かない。店の番号は、登録したときにここと products の表へ入れる

import { Product } from '../types/billing';

export const PRODUCTS: Product[] = [
  {
    productKey: 'sanctuary_plus_monthly',
    kind: 'subscription',
    period: 'month',
    name: '杜の会 月ごと',
    description: '記録の自動の控えと、これから加わる設え',
    entitlementKeys: ['cloud_sync', 'sanctuary_plus'],
    appleProductId: null,
    googleProductId: null,
    stripePriceId: null
  },
  {
    productKey: 'sanctuary_plus_yearly',
    kind: 'subscription',
    period: 'year',
    name: '杜の会 年ごと',
    description: '記録の自動の控えと、これから加わる設え',
    entitlementKeys: ['cloud_sync', 'sanctuary_plus'],
    appleProductId: null,
    googleProductId: null,
    stripePriceId: null
  }
];
