// 境内を訪れる生きもの。来る条件はすべてここに書く

import { GreatShrine, GuestId, PartId, Season, Sky } from '../types';
import { GREAT_SHRINES } from './greatShrines';

export interface Guest {
  id: GuestId;
  name: string;
  /** まだ会っていないときに見せる手がかり */
  hint: string;
  /** 会ったあとに見せるひとこと */
  note: string;
  /** このどれかのそばに来る。神使では使わない */
  at: PartId[];
  /** at の周り8マスに、このどれかがあること */
  beside?: PartId[];
  /** at と beside の呼び名。無ければ、部品の名をつなげて作る */
  label?: string;
  seasons?: Season[];
  hours?: Sky[];
  /** 神使。この名前を features に持つ、社の写しかご縁の社のそばに来る */
  feature?: string;
}

/** 高く育って、むささびが飛び移れる木。竹は細くて登れない */
const TALL_TREES: PartId[] = ['sakura-1', 'sakura-2', 'maple-1', 'maple-2', 'pine-1', 'pine-2', 'cedar-1', 'cedar-2', 'goshinboku-1'];

const DAYTIME: Sky[] = ['dawn', 'day', 'dusk'];

export const GUESTS: Guest[] = [
  { id: 'guest-sparrow', name: '雀', hint: '竹のそばに。朝から夕方', note: '竹やぶは、雀の寄り合い所', at: ['bamboo-1', 'bamboo-2'], hours: DAYTIME },
  { id: 'guest-cat', name: '猫', hint: '敷石を置くと。いつでも', note: 'いちばん乗りの、気ままな常連', at: ['path-1'] },
  { id: 'guest-tanuki', name: '狸', hint: '提灯か石灯籠を杉の隣に置くと。夕方と夜', note: '灯りに誘われて、森から出てきた', at: ['cedar-1', 'cedar-2'], beside: ['lantern-1', 'lantern-stone'], hours: ['dusk', 'night'] },
  { id: 'guest-owl', name: '梟', hint: '杉の大木か御神木に。夜', note: '大きな木にだけ宿る、夜の番人', at: ['cedar-2', 'goshinboku-1'], hours: ['night'] },
  { id: 'guest-mejiro', name: '目白', hint: '桜のそばに。春の朝から夕方', note: '花の蜜を吸いにきた', at: ['sakura-1', 'sakura-2'], seasons: ['spring'], hours: DAYTIME },
  { id: 'guest-butterfly', name: '揚羽蝶', hint: '紫陽花のそばに。春と夏の朝と昼', note: '花から花へ、ひとめぐり', at: ['flower-1'], seasons: ['spring', 'summer'], hours: ['dawn', 'day'] },
  { id: 'guest-frog', name: '蛙', hint: '紫陽花を水辺の隣に置くと。夏', note: '「無事かえる」の縁起もの', at: ['flower-1'], beside: ['water-1'], seasons: ['summer'] },
  { id: 'guest-firefly', name: '蛍', hint: '竹を水辺の隣に置くと。夏の夜', note: '水のきれいな境内にだけ灯る', at: ['water-1'], beside: ['bamboo-1', 'bamboo-2'], seasons: ['summer'], hours: ['night'] },
  { id: 'guest-dragonfly', name: '赤とんぼ', hint: '幟のそばに。秋の昼と夕方', note: '前にしか進まない、勝ち虫', at: ['flag-1'], seasons: ['autumn'], hours: ['day', 'dusk'] },
  { id: 'guest-squirrel', name: '栗鼠', hint: '松のそばに。秋と冬の朝と昼', note: '松ぼっくりを集めている', at: ['pine-1', 'pine-2'], seasons: ['autumn', 'winter'], hours: ['dawn', 'day'] },
  { id: 'guest-duck', name: '鴨', hint: '水辺に。冬の朝から夕方', note: '北の国から渡ってきた', at: ['water-1'], seasons: ['winter'], hours: DAYTIME },
  { id: 'guest-turtle', name: '亀', hint: '庭石を水辺の隣に置くと。春から秋の昼', note: '石の上で甲羅を干す', at: ['rock-1'], beside: ['water-1'], seasons: ['spring', 'summer', 'autumn'], hours: ['day'] },
  { id: 'guest-crane', name: '鶴', hint: '松の大木を水辺の隣に置くと。冬の朝と昼', note: '松に鶴。めでたい景色がそろった', at: ['pine-2'], beside: ['water-1'], seasons: ['winter'], hours: ['dawn', 'day'] },
  { id: 'guest-fox', name: '白狐', hint: '稲荷狐を鳥居の隣に置くと。夕方と夜', note: '朱の鳥居をくぐって、そっと現れた', at: ['fox-1'], beside: ['torii-1', 'senbon-1'], hours: ['dusk', 'night'] },
  { id: 'guest-redstart', name: 'じょうびたき', hint: '鳥居のそばに。冬の朝から夕方', note: 'おじぎをして、尾をふるわせる', at: ['torii-1'], seasons: ['winter'], hours: DAYTIME },
  { id: 'guest-musasabi', name: 'むささび', hint: '竹のほかの木を2本、隣り合わせに植えると。夜', note: '木から木へ、音もなく飛び移る', at: TALL_TREES, beside: TALL_TREES, label: '木', hours: ['night'] },

  { id: 'guest-deer', name: '鹿', feature: 'deer', hint: '鹿にゆかりの社に。朝から夕方', note: '神さまを背に乗せてきたと伝わる', at: [], hours: DAYTIME },
  { id: 'guest-crow', name: '八咫烏', feature: 'crow', hint: '烏にゆかりの社に。朝と昼', note: '道をひらく、三本足の案内役', at: [], hours: ['dawn', 'day'] },
  { id: 'guest-rabbit', name: '白兎', feature: 'rabbit', hint: '兎にゆかりの社に', note: '跳ねる姿は、飛躍のしるし', at: [] },
  { id: 'guest-monkey', name: '神猿', feature: 'monkey', hint: '猿にゆかりの社に。朝から夕方', note: '魔が去る、の「まさる」', at: [], hours: DAYTIME },
  { id: 'guest-cock', name: '神鶏', feature: 'cock', hint: '鶏にゆかりの社に。朝と昼', note: '声をあげて、夜明けを告げる', at: [], hours: ['dawn', 'day'] },
  { id: 'guest-dove', name: '白鳩', feature: 'dove', hint: '鳩にゆかりの社に。朝から夕方', note: '八幡さまの使い', at: [], hours: DAYTIME },
  { id: 'guest-boar', name: '猪', feature: 'boar', hint: '猪にゆかりの社に。夕方と夜', note: '足腰の守りとして慕われる', at: [], hours: ['dusk', 'night'] },
  { id: 'guest-snake', name: '白蛇', feature: 'snake', hint: '蛇にゆかりの社に', note: '水と実りをつかさどる使い', at: [] },
  { id: 'guest-horse', name: '神馬', feature: 'horse', hint: '馬にゆかりの社に。朝から夕方', note: '絵馬は、もとは本物の馬だった', at: [], hours: DAYTIME }
];

const byId = new Map(GUESTS.map(guest => [guest.id, guest]));
const byFeature = new Map(
  GUESTS.filter(guest => guest.feature).map(guest => [
    guest.id,
    GREAT_SHRINES.filter(shrine => shrine.features.includes(guest.feature as string))
  ])
);

export const getGuest = (id: GuestId): Guest => byId.get(id) as Guest;
export const isGuestId = (id: string): id is GuestId => byId.has(id as GuestId);

/** その神使にゆかりの社。よく知られた順。神使でなければ空 */
export const getGuestShrines = (id: GuestId): GreatShrine[] => byFeature.get(id) ?? [];

/** 会った日がこの数になると、なじみになる */
export const FAMILIAR_DAYS = 5;

/** その日に合わせてこの秒数だけ祈ると、来客がもう1組増える */
export const LONG_PRAYER = 600;
