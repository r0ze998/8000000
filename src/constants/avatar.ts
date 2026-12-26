// 分身の姿。選べるものと色。絵は scene/avatar.ts
// どれも、はじめから誰でも選べる。強さや珍しさの差はない

import { Avatar, AvatarFace, AvatarHair, AvatarHairColor, AvatarRobe, AvatarSkin } from '../types';

interface Choice<T extends string> {
  id: T;
  name: string;
}

interface Swatch<T extends string> extends Choice<T> {
  color: string;
}

export interface RobeColors extends Swatch<AvatarRobe> {
  /** えりと袖口からのぞく色 */
  under: string;
  obi: string;
  pants: string;
}

export const HAIRS: Array<Choice<AvatarHair>> = [
  { id: 'short', name: '短い髪' },
  { id: 'crop', name: '刈り上げ' },
  { id: 'curl', name: '巻き毛' },
  { id: 'bob', name: 'おかっぱ' },
  { id: 'long', name: '長い髪' },
  { id: 'tail', name: 'ひとつ結び' },
  { id: 'bun', name: 'お団子' },
  { id: 'none', name: '髪なし' }
];

export const HAIR_COLORS: Array<Swatch<AvatarHairColor>> = [
  { id: 'black', name: '黒', color: '#38303c' },
  { id: 'brown', name: 'こげ茶', color: '#5b3a30' },
  { id: 'chestnut', name: '栗色', color: '#8c5636' },
  { id: 'flax', name: '亜麻色', color: '#cfa164' },
  { id: 'ash', name: '灰色', color: '#8d8c98' },
  { id: 'white', name: '白', color: '#e9e6e2' }
];

export const FACES: Array<Choice<AvatarFace>> = [
  { id: 'round', name: 'まる目' },
  { id: 'gentle', name: 'やさしい目' },
  { id: 'brave', name: 'りりしい目' },
  { id: 'smile', name: 'にっこり' }
];

export const SKINS: Array<Swatch<AvatarSkin>> = [
  { id: 'snow', name: '明るい肌', color: '#fff0e4' },
  { id: 'peach', name: '桃色の肌', color: '#ffe0cb' },
  { id: 'wheat', name: '小麦色の肌', color: '#f0c39d' },
  { id: 'amber', name: '琥珀色の肌', color: '#c98f64' },
  { id: 'cocoa', name: '深い色の肌', color: '#8a5a40' }
];

export const ROBES: RobeColors[] = [
  { id: 'indigo', name: '藍', color: '#54719b', under: '#f3efe4', obi: '#2f4166', pants: '#46608a' },
  { id: 'madder', name: '茜', color: '#cf5a4a', under: '#fff4e6', obi: '#7d2c2c', pants: '#a8453a' },
  { id: 'leaf', name: '若草', color: '#8fb35c', under: '#fbf6e2', obi: '#4f6b34', pants: '#71924a' },
  { id: 'wisteria', name: '藤', color: '#9d8cc8', under: '#fdf4fb', obi: '#5b4a8c', pants: '#7d6cab' },
  { id: 'gold', name: '山吹', color: '#eab54a', under: '#fff8e6', obi: '#9a5a26', pants: '#c98e34' },
  { id: 'sakura', name: '桜', color: '#f2b3c0', under: '#fffaf5', obi: '#c0506c', pants: '#d98ea0' },
  { id: 'ink', name: '墨', color: '#565461', under: '#efe9dd', obi: '#b0483c', pants: '#45434f' },
  { id: 'linen', name: '生成り', color: '#ece2cc', under: '#c9573f', obi: '#8a7350', pants: '#cbbb98' }
];

/** 選ぶ前の姿 */
export const DEFAULT_AVATAR: Avatar = { hair: 'short', hairColor: 'black', face: 'round', skin: 'peach', robe: 'indigo' };

const LISTS: Record<keyof Avatar, Array<Choice<string>>> = { hair: HAIRS, hairColor: HAIR_COLORS, face: FACES, skin: SKINS, robe: ROBES };
const KEYS = Object.keys(LISTS) as Array<keyof Avatar>;

const isChoice = (key: keyof Avatar, value: unknown) => LISTS[key].some(({ id }) => id === value);

/** 読めない欄だけを、はじめの姿で補う。姿そのものが無ければ null */
export const cleanAvatar = (value: unknown): Avatar | null => {
  if (typeof value !== 'object' || value === null) return null;
  const given = value as Record<string, unknown>;
  return Object.fromEntries(KEYS.map(key => [key, isChoice(key, given[key]) ? given[key] : DEFAULT_AVATAR[key]])) as unknown as Avatar;
};

/** 小さな絵の番号。head は、顔の寄り */
export type AvatarPictureId = `avatar-${'body' | 'head'}-${string}`;

export const toAvatarPicture = (avatar: Avatar, part: 'body' | 'head' = 'head'): AvatarPictureId =>
  `avatar-${part}-${KEYS.map(key => avatar[key]).join('-')}`;

export const parseAvatarPicture = (id: string): { avatar: Avatar; part: 'body' | 'head' } | null => {
  const [kind, part, ...values] = id.split('-');
  if (kind !== 'avatar' || (part !== 'body' && part !== 'head')) return null;
  if (!KEYS.every((key, i) => isChoice(key, values[i]))) return null;
  return { avatar: Object.fromEntries(KEYS.map((key, i) => [key, values[i]])) as unknown as Avatar, part };
};
