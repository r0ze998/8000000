// 参拝すると写しを授かる、大きな神社。選び方と資料は docs/DESIGN.md

import rows from '../data/greatShrines.json';
import { GreatShrine, PartId, ShrinePaint, ShrineRoofing, ShrineTorii, YashiroId } from '../types';

const PREFIX = 'yashiro-';

/** よく知られた順 */
export const GREAT_SHRINES: GreatShrine[] = (rows as string[][]).map(row => {
  const [id, name, form, roof, paint, torii, features, style, rank, deity, branches, prefecture, festival] = row as [
    string, string, string, string, string, string, string, string, string, string, string, string, string
  ];
  return {
    id,
    name,
    form,
    roof: roof as ShrineRoofing,
    paint: paint as ShrinePaint,
    torii: torii as ShrineTorii,
    features: features.split(' ').filter(Boolean),
    style,
    rank,
    deity,
    branches: branches.split(' ').filter(Boolean),
    prefecture,
    festival
  };
});

const byShrineId = new Map(GREAT_SHRINES.flatMap(shrine => [shrine.id, ...shrine.branches].map(id => [id, shrine] as const)));

export const toYashiroId = (shrine: GreatShrine): YashiroId => `${PREFIX}${shrine.id}`;

/** 地図の神社の番号から探す。境外の社でも、もとの神社が見つかる */
export const findGreatShrine = (shrineId: string): GreatShrine | undefined => byShrineId.get(shrineId);

/** 部品の番号から探す */
export const getGreatShrine = (id: PartId | string): GreatShrine | undefined => {
  if (!id.startsWith(PREFIX)) return undefined;
  const shrine = byShrineId.get(id.slice(PREFIX.length));
  return shrine && toYashiroId(shrine) === id ? shrine : undefined;
};

export const describeShrine = ({ style, rank }: GreatShrine): string =>
  [style && (style.startsWith('本殿') ? style : `本殿は${style}`), rank].filter(Boolean).join('。') || 'お参りした社の写し';

/** 参拝帳で並べる地方 */
export const REGIONS: Array<{ name: string; prefectures: string[] }> = [
  { name: '北海道・東北', prefectures: ['北海道', '青森県', '岩手県', '宮城県', '秋田県', '山形県', '福島県'] },
  { name: '関東', prefectures: ['茨城県', '栃木県', '群馬県', '埼玉県', '千葉県', '東京都', '神奈川県'] },
  { name: '中部', prefectures: ['新潟県', '富山県', '石川県', '福井県', '山梨県', '長野県', '岐阜県', '静岡県', '愛知県'] },
  { name: '近畿', prefectures: ['三重県', '滋賀県', '京都府', '大阪府', '兵庫県', '奈良県', '和歌山県'] },
  { name: '中国', prefectures: ['鳥取県', '島根県', '岡山県', '広島県', '山口県'] },
  { name: '四国', prefectures: ['徳島県', '香川県', '愛媛県', '高知県'] },
  { name: '九州・沖縄', prefectures: ['福岡県', '佐賀県', '長崎県', '熊本県', '大分県', '宮崎県', '鹿児島県', '沖縄県'] },
];
