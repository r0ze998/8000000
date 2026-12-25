// 祈りの種類定数

import { PartId } from '../types';

export interface PrayerType {
  id: string;
  title: string;
  description: string;
  message: string;
  duration: number;
  /** この祈りで育つ木 */
  partId: PartId;
}

export const PRAYER_TYPES: PrayerType[] = [
  {
    id: 'gratitude',
    title: '感謝の祈り',
    description: '今日あなたが感謝していることに心を向けましょう',
    message: '感謝していることを三つ、心の中で唱えましょう',
    duration: 180, // 3分
    partId: 'sakura-1'
  },
  {
    id: 'wishes',
    title: '願いの祈り',
    description: 'あなたの目標や願いが叶うよう祈りましょう',
    message: '願いをひとつ、言葉にして思い浮かべましょう',
    duration: 180, // 3分
    partId: 'maple-1'
  },
  {
    id: 'mindfulness',
    title: '今に集中する祈り',
    description: '今この瞬間に意識を向け、心を落ち着かせましょう',
    message: '今の気持ちを、そのまま受け入れましょう',
    duration: 300, // 5分
    partId: 'pine-1'
  },
  {
    id: 'peace',
    title: '平和の祈り',
    description: '心の平安と世界の平和を祈りましょう',
    message: '大切な人の穏やかな一日を願いましょう',
    duration: 300, // 5分
    partId: 'cedar-1'
  },
  {
    id: 'healing',
    title: '癒しの祈り',
    description: '心身の癒しと健康を祈りましょう',
    message: '肩の力を抜いて、息の通り道を感じましょう',
    duration: 180, // 3分
    partId: 'bamboo-1'
  }
];
