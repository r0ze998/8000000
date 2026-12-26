import type { RoomId } from '../types';

export interface RoomData {
  id: RoomId;
  name: string;
  /** 文中で使う形（英語の「in the kitchen」など）。なければ name */
  within?: string;
  /** 「〜いた」に続く形 */
  activity: string;
  /** その刻に誰もいなかったことを示す物証 */
  empty: { name: string; text: string };
}

const NONE = { name: '', text: '' };

export const ROOMS: Record<RoomId, RoomData> = {
  study: { id: 'study', name: '書斎', activity: '書斎で本を探して', empty: NONE },
  own: { id: 'own', name: '自室', activity: '自室で横になって', empty: NONE },
  butsuma: {
    id: 'butsuma', name: '仏間', activity: '仏間で手を合わせて',
    empty: { name: '定点写真', text: '仏間に据えた記録用カメラ。{T}の一枚には、誰も写っていない。' },
  },
  kitchen: {
    id: 'kitchen', name: '台所', activity: '台所で水を飲んで',
    empty: { name: '濡れた床', text: '{T}の直前、台所の床に蝋が塗られた。乾くまで、足跡はひとつもない。' },
  },
  kura: {
    id: 'kura', name: '蔵', activity: '蔵で骨董を眺めて',
    empty: { name: '錠前の記録', text: '蔵の電子錠の記録。{T}の前後、扉は一度も開いていない。' },
  },
  garden: {
    id: 'garden', name: '庭', activity: '庭の軒下で頭を冷やして',
    empty: { name: '乱れのない泥', text: '雨でぬかるんだ庭。軒下まで泥が続くが、{T}の見回りで足跡は皆無だった。' },
  },
  hanare: {
    id: 'hanare', name: '離れ', activity: '離れで古い本を読んで',
    empty: { name: '渡り廊下の埃', text: '離れへの渡り廊下に厚い埃。{T}の前後に、踏んだ者はいない。' },
  },
  kyakuma: {
    id: 'kyakuma', name: '客間', activity: '客間で酒を飲んで',
    empty: { name: '外の閂', text: '客間は{T}、外から閂が掛かっていた。中には誰も入れない。' },
  },
  garage: {
    id: 'garage', name: '車庫', activity: '車庫で車を見て',
    empty: { name: '落ちた鎧戸', text: '車庫の鎧戸は故障で落ちたまま。{T}に出入りできた者はいない。' },
  },
  bath: {
    id: 'bath', name: '風呂場', activity: '風呂場で顔を洗って',
    empty: { name: '封の貼り紙', text: '風呂場の戸に修繕の封。{T}の時点で、破られていなかった。' },
  },
  attic: {
    id: 'attic', name: '屋根裏', activity: '屋根裏で古い写真を探して',
    empty: { name: '外された梯子', text: '屋根裏への梯子は{T}、納屋に片づけられていた。誰も上がれない。' },
  },
  chashitsu: {
    id: 'chashitsu', name: '茶室', activity: '茶室で気を静めて',
    empty: { name: '切れていない蜘蛛の巣', text: '茶室の入口に張った蜘蛛の巣。{T}を過ぎても、破れていない。' },
  },
  cellar: {
    id: 'cellar', name: '地下酒庫', activity: '地下酒庫で酒を選んで',
    empty: { name: '酸欠の警報札', text: '地下酒庫は酸欠で封鎖中。{T}に扉を開けた記録はない。' },
  },
};

/** 居場所として使う部屋（書斎と自室を除く） */
export const PLACE_IDS = (Object.keys(ROOMS) as RoomId[]).filter((r) => r !== 'study' && r !== 'own');

export const SLOT_NAMES = [
  '二十一時', '二十一時半', '二十二時', '二十二時半', '二十三時', '二十三時半', '零時', '零時半', '一時',
];
