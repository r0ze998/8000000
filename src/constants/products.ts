// 売るもの。中身を見て選ぶ買い切りだけで、お金を払って引くくじ、祈りや参拝の近道は置かない。
// 値段は店の設定が正で、ここには書かない。店の番号は、登録したときにここと products の表へ入れる

import { EntitlementKey, Product } from '../types/billing';
import { CHARM_PACKS, getCharmName, parseCharm } from './charms';
import { listPack, PACKS } from './wear';

const PACK_KEYS = PACKS.map(({ id }): EntitlementKey => `pack:${id}`);

export const PRODUCTS: Product[] = [
  {
    productKey: 'sanctuary_plus_monthly',
    kind: 'subscription',
    period: 'month',
    name: '杜の会 月ごと',
    description: 'すべての組の装い',
    entitlementKeys: ['sanctuary_plus', ...PACK_KEYS],
    appleProductId: null,
    googleProductId: null,
    stripePriceId: null
  },
  {
    productKey: 'sanctuary_plus_yearly',
    kind: 'subscription',
    period: 'year',
    name: '杜の会 年ごと',
    description: 'すべての組の装い',
    entitlementKeys: ['sanctuary_plus', ...PACK_KEYS],
    appleProductId: null,
    googleProductId: null,
    stripePriceId: null
  },
  // 中身は、買う前にすべて見せて、試着もできる
  ...PACKS.map(
    ({ id, name }): Product => ({
      productKey: `pack_${id}`,
      kind: 'one_time',
      period: null,
      name: `装いの組 ${name}`,
      description: listPack(id).map(item => item.name).join('、'),
      entitlementKeys: [`pack:${id}`],
      appleProductId: null,
      googleProductId: null,
      stripePriceId: null
    })
  ),
  // どの品も、おみくじでも授かる。定期購入には含めない
  ...CHARM_PACKS.map(
    ({ id, name, items }): Product => ({
      productKey: `charm_${id}`,
      kind: 'one_time',
      period: null,
      name: `縁起物の組 ${name}`,
      description: items.map(item => parseCharm(item)).map(item => item && getCharmName(item.charm, item.look)).join('、'),
      entitlementKeys: [`pack:engi-${id}`],
      appleProductId: null,
      googleProductId: null,
      stripePriceId: null
    })
  )
];
