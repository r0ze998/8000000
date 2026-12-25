// 祈りで育つ木。1本ごとに違う姿を、部品の番号の中に書き込む。
// 絵を描く側は番号だけを見ればよく、記録が無くなっても木の姿は変わらない

import { BasicPartId, PartId, Sky, TreeId, TreeSpecies } from '../types';

export interface TreeLook {
  species: TreeSpecies;
  /** 1 はふつうの木、2 は5本を寄せた大木 */
  grade: 1 | 2;
  /** TREE_VARIETIES の順番 */
  variety: number;
  /** 0〜9。大きいほど背が高い */
  height: number;
  /** 枝ぶりを決める種 */
  seed: number;
}

interface Variety {
  name: string;
  note: string;
}

type Varieties = [Variety, Variety, Variety, Variety];

/** 祈った時刻で決まる、木の品種。昼・朝・夕・夜の順 */
export const TREE_VARIETIES: Record<TreeSpecies, Varieties> = {
  sakura: [
    { name: '染井吉野', note: '葉より先に、淡い花がいっせいに咲く' },
    { name: '山桜', note: '白い花と赤い若葉が、いっしょに開く' },
    { name: '八重桜', note: '花びらを幾重にもかさねた、遅咲きの桜' },
    { name: '枝垂桜', note: '夜のとばりのように、花が枝を伝って降りる' }
  ],
  maple: [
    { name: '伊呂波紅葉', note: '葉の切れ込みを、いろはにほへとと数えた' },
    { name: '青紅葉', note: '日に透ける若い緑。朝の境内によく似合う' },
    { name: '板屋楓', note: '夕日の色をうつしたように、黄金に染まる' },
    { name: '野村紅葉', note: '芽吹きから赤紫。夜の色をした楓' }
  ],
  pine: [
    { name: '黒松', note: '潮風に負けない、力強い枝' },
    { name: '五葉松', note: '短い葉が5本ずつ束になる、端正な松' },
    { name: '赤松', note: '夕日のように赤い幹で、すっと立つ' },
    { name: '臥龍の松', note: '地を這う龍のように、横へ枝を伸ばした松' }
  ],
  cedar: [
    { name: '杉', note: 'まっすぐ天を指す、森の柱' },
    { name: '北山杉', note: 'こずえだけに葉を残して、すらりと磨かれた杉' },
    { name: '黄金杉', note: '葉の先が、夕日を浴びたように色づく' },
    { name: '台杉', note: '1つの株から、何本もの幹が立ちあがる' }
  ],
  bamboo: [
    { name: '孟宗竹', note: '太く、まっすぐに伸びる竹' },
    { name: '金明竹', note: '金色の幹に、緑の筋が入る' },
    { name: '業平竹', note: '日に当たると、幹が赤紫に染まる' },
    { name: '黒竹', note: '夜のように黒くつややかな竹' }
  ]
};

const VARIETY_BY_SKY: Record<Sky, number> = { day: 0, dawn: 1, dusk: 2, night: 3 };
export const getVarietyFor = (sky: Sky): number => VARIETY_BY_SKY[sky];
export const VARIETY_HOURS = ['昼', '朝', '夕方', '夜'] as const;

export const TREE_SPECIES = Object.keys(TREE_VARIETIES) as TreeSpecies[];

const PATTERN = /^tree-(sakura|maple|pine|cedar|bamboo)([12])-([0-3])([0-9])-([0-9a-z]{1,7})$/;

export const toTreeId = ({ species, grade, variety, height, seed }: TreeLook): TreeId =>
  `tree-${species}${grade}-${variety}${height}-${(seed >>> 0).toString(36)}`;

export const parseTree = (id: string): TreeLook | null => {
  const [, species, grade, variety, height, seed] = PATTERN.exec(id) ?? [];
  if (!species) return null;
  return {
    species: species as TreeSpecies,
    grade: Number(grade) as TreeLook['grade'],
    variety: Number(variety),
    height: Number(height),
    seed: parseInt(seed as string, 36) >>> 0
  };
};

export const isTreeId = (id: string): id is TreeId => PATTERN.test(id);

export const getVariety = ({ species, variety }: TreeLook): Variety => TREE_VARIETIES[species][variety] as Variety;

export const getTreeName = (look: TreeLook): string => {
  const { name } = getVariety(look);
  if (look.grade === 1) return name;
  return look.species === 'bamboo' ? `${name}の竹林` : `${name}の大木`;
};

/** 部品としての種類。どの桜も 'sakura-1'、どの桜の大木も 'sakura-2' として扱う */
export const getPartKind = (id: PartId): PartId => {
  const look = parseTree(id);
  return look ? (`${look.species}-${look.grade}` as BasicPartId) : id;
};
