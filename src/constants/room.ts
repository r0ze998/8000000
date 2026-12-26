import { RoomItemId, RoomPlace } from '../types';

/** 社の中で、品を1つずつ置ける所 */
export const ROOM_PLACES: Array<{ id: RoomPlace; name: string }> = [
  { id: 'offering', name: 'お供え' },
  { id: 'light', name: '灯り' },
  { id: 'flower', name: '榊と花' },
  { id: 'seat', name: '敷物' },
  { id: 'veil', name: '御扉の前' },
  { id: 'left', name: '左の脇' },
  { id: 'right', name: '右の脇' },
  { id: 'wall', name: '壁' }
];

/** 届く条件。days は手を合わせた日、shrines は参拝した神社、guests は来客帳の数。どれも通算で、減らない */
export type RoomNeed = { days: number } | { shrines: number } | { guests: number };

export interface RoomItem {
  id: RoomItemId;
  place: RoomPlace;
  name: string;
  note: string;
  /** 無ければ、はじめから手もとにある */
  need?: RoomNeed;
}

export const ROOM_ITEMS: RoomItem[] = [
  { id: 'rice', place: 'offering', name: '米と塩と水', note: '毎日のお供えの、いちばんの基本' },
  { id: 'mochi', place: 'offering', name: '鏡餅', note: '重ねた丸い餅に、橙をのせて', need: { days: 10 } },
  { id: 'sake', place: 'offering', name: '御神酒', note: '瓶子一対と、奉納の樽', need: { shrines: 4 } },
  { id: 'fruit', place: 'offering', name: '旬の実り', note: '季節ごとに、盛る物が替わる', need: { days: 45 } },
  { id: 'fish', place: 'offering', name: '海の幸', note: '尾を上げた、めでたい鯛', need: { days: 150 } },

  { id: 'dish', place: 'light', name: '灯明皿', note: '油に芯をひたした、昔からの灯り' },
  { id: 'candle', place: 'light', name: '燭台', note: '和ろうそくの、よくゆれる火', need: { days: 3 } },
  { id: 'bonbori', place: 'light', name: '雪洞', note: '紙ごしの、やわらかな灯り', need: { days: 40 } },
  { id: 'hanging', place: 'light', name: '釣灯籠', note: '透かし彫りから、光がこぼれる', need: { days: 120 } },

  { id: 'sakaki', place: 'flower', name: '榊', note: '一年じゅう青い、神さまの木' },
  { id: 'vase', place: 'flower', name: '季節の花', note: '春の桜から、冬の椿まで', need: { days: 20 } },
  { id: 'masakaki', place: 'flower', name: '真榊', note: '五色の布に、鏡と勾玉をかけて', need: { shrines: 12 } },

  { id: 'round', place: 'seat', name: '円座', note: '藁を渦に編んだ敷物' },
  { id: 'tatami', place: 'seat', name: '厚畳', note: '繧繝縁で飾った、高い畳', need: { days: 14 } },
  { id: 'felt', place: 'seat', name: '緋毛氈', note: '野遊びのような、明るい赤', need: { guests: 5 } },

  { id: 'rope', place: 'veil', name: '注連縄', note: 'ここから先は、神さまの所' },
  { id: 'blind', place: 'veil', name: '御簾', note: '細い竹を編み、緑の縁をつけた', need: { days: 25 } },
  { id: 'curtain', place: 'veil', name: '五色の幕', note: '青、黄、赤、白、紫。めぐるすべてのしるし', need: { shrines: 20 } },

  { id: 'screen', place: 'left', name: '几帳', note: '布を垂らした、むかしの間仕切り', need: { days: 5 } },
  { id: 'koto', place: 'left', name: '和琴', note: '六本の弦。神楽に合わせる', need: { guests: 10 } },
  { id: 'gakudaiko', place: 'left', name: '楽太鼓', note: '火焔をまとう、雅楽の太鼓', need: { days: 75 } },

  { id: 'komainu', place: 'right', name: '木彫りの狛犬', note: '社の中を守る、古い形', need: { shrines: 6 } },
  { id: 'byobu', place: 'right', name: '金屏風', note: '日の出と松を描いた四曲', need: { days: 90 } },
  { id: 'ema', place: 'right', name: '大絵馬', note: '白い馬の、大きな奉納絵', need: { shrines: 30 } },

  { id: 'plain', place: 'wall', name: '白木', note: '木目だけの、すがすがしい壁' },
  { id: 'pine', place: 'wall', name: '老松の絵', note: '神さまの降りる松を、壁いっぱいに', need: { days: 50 } },
  { id: 'crane', place: 'wall', name: '雲と鶴の絵', note: '金の雲を、鶴がわたる', need: { days: 180 } }
];

const byId = new Map(ROOM_ITEMS.map(item => [item.id, item]));

export const getRoomItem = (id: RoomItemId): RoomItem => byId.get(id) as RoomItem;
export const isRoomItemId = (id: unknown): id is RoomItemId => byId.has(id as RoomItemId);
export const listPlaceItems = (place: RoomPlace): RoomItem[] => ROOM_ITEMS.filter(item => item.place === place);
export const isRoomPlace = (id: unknown): id is RoomPlace => ROOM_PLACES.some(place => place.id === id);

/** 品の絵の番号 */
export type RoomPictureId = `room-${RoomItemId}`;
export const toRoomPicture = (id: RoomItemId): RoomPictureId => `room-${id}`;
