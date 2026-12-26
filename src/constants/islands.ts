import { IslandId, PartId } from '../types';
import { getGreatShrine } from './greatShrines';
import { parseGoenPart } from './goen';

/** 境内のまわりに浮かぶ小島。参拝した神社の数がふえると、近づいて渡れるようになる */
export interface Island {
  id: IslandId;
  name: string;
  note: string;
  /** 渡れるようになる、参拝した神社の数。慰霊の神社は数えない */
  shrines: number;
  /** 島に立つ木 */
  tree: PartId;
  /** その木の根元。来客が来る所 */
  root: { x: number; z: number };
  /** 土台の大きさ。祈りの小島の何倍か */
  size: number;
  /** 社を置ける場所。島の中心から見た、右と手前 */
  slots: Array<{ x: number; z: number; turn: number }>;
}

export const ISLANDS: Island[] = [
  {
    id: 'hana',
    name: '花の小島',
    note: '一年じゅう桜が咲く。はじめのご縁を祀る島',
    shrines: 3,
    tree: 'sakura-2',
    root: { x: 0.75, z: -0.95 },
    size: 1.75,
    slots: [
      { x: -1.3, z: 0.2, turn: 0.35 },
      { x: 0, z: -0.3, turn: 0 },
      { x: 1.3, z: 0.2, turn: -0.35 }
    ]
  },
  {
    id: 'momiji',
    name: '紅葉の小島',
    note: '散ることのない紅葉と、苔の庭の島',
    shrines: 10,
    tree: 'maple-2',
    root: { x: 1.15, z: -1.15 },
    size: 1.9,
    slots: [
      { x: -1.6, z: 0.5, turn: 0.45 },
      { x: -0.6, z: -0.35, turn: 0.15 },
      { x: 0.6, z: -0.35, turn: -0.15 },
      { x: 1.6, z: 0.5, turn: -0.45 }
    ]
  },
  {
    id: 'matsu',
    name: '松の小島',
    note: '白い砂に、松と岩。潮風の似合う島',
    shrines: 25,
    tree: 'pine-2',
    root: { x: 0.35, z: -1.3 },
    size: 1.9,
    slots: [
      { x: -1.6, z: 0.5, turn: 0.45 },
      { x: -0.6, z: -0.35, turn: 0.15 },
      { x: 0.6, z: -0.35, turn: -0.15 },
      { x: 1.6, z: 0.5, turn: -0.45 }
    ]
  },
  {
    id: 'taki',
    name: '滝の小島',
    note: '杉の森の水が、雲へ落ちていく島',
    shrines: 50,
    tree: 'cedar-2',
    root: { x: -1.5, z: 0.95 },
    size: 2.2,
    slots: [
      { x: -2.05, z: 0.55, turn: 0.55 },
      { x: -1.15, z: -0.35, turn: 0.28 },
      { x: 0, z: -0.65, turn: 0 },
      { x: 1.15, z: -0.35, turn: -0.28 },
      { x: 2.05, z: 0.55, turn: -0.55 }
    ]
  }
];

const byId = new Map(ISLANDS.map(island => [island.id, island]));

export const getIsland = (id: IslandId): Island => byId.get(id) as Island;
export const isIslandId = (id: unknown): id is IslandId => byId.has(id as IslandId);

/** 島の絵の番号 */
export type IslandPictureId = `island-${IslandId}`;
export const toIslandPicture = (id: IslandId): IslandPictureId => `island-${id}`;

export const ISLAND_NAME_LENGTH = 8;

/** 島に置けるのは、ご縁の社と、大きな神社の写しだけ */
export const canEnshrine = (id: PartId): boolean => parseGoenPart(id) !== null || getGreatShrine(id) !== undefined;
