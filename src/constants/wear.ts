// 分身の装い。ご縁をはじめて結ぶと授かるものと、買い切りの組に入っているものがある。
// どちらも見た目だけで、強さや珍しさの差はない。授かるものは売らず、くじにもしない。
// 絵は scene/wear.ts

import { GoenId, Wear, WearId, WearSlot } from '../types';

export type PackId = 'matsuri' | 'machi' | 'shiki';

/** 毎年めぐってくる期間。[月, 日] で、両端を含む。年をまたいでもよい */
export interface YearlyPeriod {
  from: [number, number];
  to: [number, number];
}

export interface WearItem {
  id: WearId;
  slot: WearSlot;
  name: string;
  note: string;
  /** 授かるご縁か、入っている組 */
  from: { goen: GoenId } | { pack: PackId };
  /** 組を求めたときだけ手に入り、糸では仕立てられない */
  isPaidOnly?: true;
  /** 新しく手に入れられる期間。無ければいつでも。手に入れたものは、期間の外でも着られる */
  period?: YearlyPeriod;
}

export const SLOTS: Array<{ id: WearSlot; name: string }> = [
  { id: 'head', name: 'かぶりもの' },
  { id: 'mask', name: 'お面' },
  { id: 'outer', name: '羽織りもの' },
  { id: 'hand', name: '手に持つ' },
  { id: 'back', name: '背に負う' }
];

export const WEAR: WearItem[] = [
  // ご縁から授かる
  { id: 'sugegasa', slot: 'head', name: '菅笠', note: '土地の社をめぐる、歩き旅の笠', from: { goen: 'local' } },
  { id: 'bow', slot: 'back', name: '弓と矢', note: '武家が敬った八幡さまにちなむ', from: { goen: 'hachiman' } },
  { id: 'fox-mask', slot: 'mask', name: '狐の面', note: 'お稲荷さんの使いの狐', from: { goen: 'inari' } },
  { id: 'cock-mask', slot: 'mask', name: '鶏の面', note: '夜明けを告げる、神明さまの鶏', from: { goen: 'shinmei' } },
  { id: 'plum', slot: 'hand', name: '梅の枝', note: '道真公が愛した梅', from: { goen: 'tenjin' } },
  { id: 'wood-sword', slot: 'back', name: '木の太刀', note: '武の神さまにちなむ、けいこの太刀', from: { goen: 'kashima' } },
  { id: 'fan', slot: 'hand', name: '祭りのうちわ', note: '疫病よけの夏祭りから', from: { goen: 'gion' } },
  { id: 'happi', slot: 'outer', name: '御柱の法被', note: '山から柱を曳く、お諏訪さまの祭り', from: { goen: 'suwa' } },
  { id: 'crow-mask', slot: 'mask', name: '烏の面', note: '道を案内した、熊野の烏', from: { goen: 'kumano' } },
  { id: 'monkey-mask', slot: 'mask', name: '猿の面', note: '山王さまの使いの猿', from: { goen: 'hie' } },
  { id: 'staff', slot: 'hand', name: '登山の杖', note: '鈴を付けて、富士をめざす', from: { goen: 'sengen' } },
  { id: 'tengu-mask', slot: 'mask', name: '天狗の面', note: '愛宕と秋葉の山に伝わる天狗', from: { goen: 'hibuse' } },
  { id: 'cloud-haori', slot: 'outer', name: '八雲の羽織', note: '須佐之男命が詠んだ、幾重もの雲', from: { goen: 'hikawa' } },
  { id: 'mino', slot: 'outer', name: '雪国の蓑', note: '白山のふもとの、わらの雨具', from: { goen: 'hakusan' } },
  { id: 'antlers', slot: 'head', name: '鹿の角かざり', note: '春日の森の鹿', from: { goen: 'kasuga' } },
  { id: 'leaf-umbrella', slot: 'hand', name: '大きな葉の傘', note: '島の森を思わせる、一枚の葉', from: { goen: 'mishima' } },
  { id: 'biwa', slot: 'back', name: '琵琶', note: '弁天さまが奏でる楽器', from: { goen: 'itsukushima' } },
  { id: 'rabbit-hood', slot: 'head', name: '兎の頭巾', note: '住吉さまの使いの兎', from: { goen: 'sumiyoshi' } },
  { id: 'furoshiki', slot: 'back', name: '黄色い包み', note: 'こんぴら参りの旅の荷', from: { goen: 'konpira' } },
  { id: 'fishing-rod', slot: 'hand', name: '釣りざおと鯛', note: 'えびすさまの、めでたい一匹', from: { goen: 'ebisu' } },
  { id: 'big-sack', slot: 'back', name: '大きな袋', note: '大国主神が負った袋', from: { goen: 'izumo' } },
  // 買い切りの組
  { id: 'hachimaki', slot: 'head', name: '豆絞りの鉢巻き', note: 'きゅっと結んで、祭りへ', from: { pack: 'matsuri' } },
  { id: 'hyottoko-mask', slot: 'mask', name: 'ひょっとこの面', note: '火を吹く、おどけた顔', from: { pack: 'matsuri' } },
  { id: 'okame-mask', slot: 'mask', name: 'おかめの面', note: 'ふっくら笑う、福の顔', from: { pack: 'matsuri' } },
  { id: 'candy-apple', slot: 'hand', name: 'りんごあめ', note: '屋台の灯りで、つやつや', from: { pack: 'matsuri' } },
  { id: 'beret', slot: 'head', name: 'ベレー帽', note: '写真を撮りに出かける日に', from: { pack: 'machi' } },
  { id: 'glasses', slot: 'mask', name: '丸めがね', note: '細い金の縁', from: { pack: 'machi' } },
  { id: 'hoodie', slot: 'outer', name: '重ね着のパーカー', note: '着物の上から、さっと', from: { pack: 'machi' } },
  { id: 'satchel', slot: 'back', name: '肩かけ鞄', note: '御朱印帳がちょうど入る', from: { pack: 'machi' } },
  { id: 'flower-crown', slot: 'head', name: '花かんむり', note: '春の野で編んだ', from: { pack: 'shiki' } },
  { id: 'paper-umbrella', slot: 'hand', name: '蛇の目傘', note: '梅雨の参道に、ぱっと開く', from: { pack: 'shiki' } },
  { id: 'maple-haori', slot: 'outer', name: '紅葉の羽織', note: '裾に散る、秋の葉', from: { pack: 'shiki' } },
  { id: 'scarf', slot: 'outer', name: '毛糸の襟巻き', note: '雪の朝の、初もうでに', from: { pack: 'shiki' } }
];

const byId = new Map(WEAR.map(item => [item.id, item]));

export const getWear = (id: WearId): WearItem => byId.get(id) as WearItem;
export const isWearId = (value: unknown): value is WearId => byId.has(value as WearId);

export const PACKS: Array<{ id: PackId; name: string; note: string }> = [
  { id: 'matsuri', name: '祭りの日', note: '屋台の灯りと、太鼓の音' },
  { id: 'machi', name: '街歩き', note: 'いつもの服で、近所の社へ' },
  { id: 'shiki', name: '四季の装い', note: '春夏秋冬を、ひとつずつ' }
];

export const listPack = (id: PackId): WearItem[] => WEAR.filter(({ from }) => 'pack' in from && from.pack === id);
/** 装いを1つ仕立てるのに使う糸。手を合わせた日に1本ずつ届く */
export const THREADS_PER_WEAR = 10;
/** 糸で仕立てられるのは、組に入っているものだけ。参拝で授かるものは、行った人だけのもの */
export const isTailorable = ({ from, isPaidOnly }: WearItem): boolean => 'pack' in from && !isPaidOnly;
/** いま、新しく手に入れられるか */
export const isInPeriod = ({ period }: Pick<WearItem, 'period'>, now: number): boolean => {
  if (!period) return true;
  const at = new Date(now);
  const day = (at.getMonth() + 1) * 100 + at.getDate();
  const [from, to] = [period.from, period.to].map(([month, date]) => month * 100 + date) as [number, number];
  return from <= to ? from <= day && day <= to : day >= from || day <= to;
};
export const findGoenWear = (goen: GoenId): WearItem | undefined => WEAR.find(({ from }) => 'goen' in from && from.goen === goen);

/** 今日参拝した分身の旅姿。面と持ち物は、そのまま */
export const TRAVEL_WEAR: Wear = { head: 'sugegasa', outer: 'mino', back: 'furoshiki' };

/** 知らない装いと、着ける所の違うものを落とす */
export const cleanWear = (value: unknown): Wear => {
  if (typeof value !== 'object' || value === null) return {};
  const wear: Wear = {};
  SLOTS.forEach(({ id: slot }) => {
    const id = (value as Record<string, unknown>)[slot];
    if (isWearId(id) && getWear(id).slot === slot) wear[slot] = id;
  });
  return wear;
};
