// 祈りの種類定数

import { PartId } from '../types';

export interface PrayerType {
  id: string;
  title: string;
  /** 並べて選ぶときの短い名 */
  label: string;
  /** 静かに祈るときの手引き */
  message: string;
  duration: number;
  /** この祈りで育つ木 */
  partId: PartId;
}

export const PRAYER_TYPES: PrayerType[] = [
  {
    id: 'gratitude',
    title: '感謝の祈り',
    label: '感謝',
    message: '感謝していることを三つ、心の中で唱えましょう',
    duration: 180, // 3分
    partId: 'sakura-1'
  },
  {
    id: 'wishes',
    title: '願いの祈り',
    label: '願い',
    message: '願いをひとつ、言葉にして思い浮かべましょう',
    duration: 180, // 3分
    partId: 'maple-1'
  },
  {
    id: 'mindfulness',
    title: '今に集中する祈り',
    label: '集中',
    message: '今の気持ちを、そのまま受け入れましょう',
    duration: 300, // 5分
    partId: 'pine-1'
  },
  {
    id: 'peace',
    title: '平和の祈り',
    label: '平和',
    message: '大切な人の穏やかな一日を願いましょう',
    duration: 300, // 5分
    partId: 'cedar-1'
  },
  {
    id: 'healing',
    title: '癒しの祈り',
    label: '癒し',
    message: '肩の力を抜いて、息の通り道を感じましょう',
    duration: 180, // 3分
    partId: 'bamboo-1'
  }
];

/** 身内に不幸があったあとのあいだだけ、ほかの祈りに代わる */
export const REMEMBRANCE: PrayerType = {
  id: 'remembrance',
  title: '偲ぶ祈り',
  label: '偲ぶ',
  message: '言葉がなくても構いません。静かに、息をしましょう',
  duration: 180, // 3分
  partId: 'cedar-1'
};

export const findPrayerType = (id: unknown): PrayerType | undefined => [...PRAYER_TYPES, REMEMBRANCE].find(type => type.id === id);

/** 端末の外へ出してよい呼び名。不幸があったことが伝わらないよう、同じ木の祈りにする */
export const toPublicPrayerType = (id: string): string => (id === REMEMBRANCE.id ? 'peace' : id);
