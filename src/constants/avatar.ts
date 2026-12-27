// 分身の姿。選べるものと色。絵は scene/avatarBody.ts、装いは constants/wear.ts
// どれも、はじめから誰でも選べる。強さや珍しさの差はない

import { Avatar, AvatarCoat, AvatarHair, AvatarHairColor, AvatarKind, AvatarRobe, AvatarSkin } from '../types';
import { cleanWear, SLOTS } from './wear';

interface Choice<T extends string> {
  id: T;
  name: string;
}

interface Swatch<T extends string> extends Choice<T> {
  color: string;
}

/** 着物の柄 */
export type RobePattern = 'dots' | 'stripes' | 'checks' | 'scales' | 'plain';

export interface RobeColors extends Swatch<AvatarRobe> {
  /** 裾と袖口と柄の色 */
  trim: string;
  obi: string;
  pattern: RobePattern;
}

/** 人のほかの姿の、体の色 */
export interface Coat extends Swatch<AvatarCoat> {
  /** 腹や耳の内側の色 */
  pale: string;
}

/** 狐も兎も、神さまの使いではなく、境内で遊ぶただの子 */
export const KINDS: Array<Choice<AvatarKind> & { coats: Coat[] }> = [
  { id: 'person', name: '人', coats: [] },
  {
    id: 'fox',
    name: '狐',
    coats: [
      { id: 'a', name: '狐色', color: '#ec9b48', pale: '#fff3df' },
      { id: 'b', name: '白', color: '#f3ece0', pale: '#fffaf2' },
      { id: 'c', name: '黒', color: '#575060', pale: '#d9d2d4' }
    ]
  },
  {
    id: 'tanuki',
    name: '狸',
    coats: [
      { id: 'a', name: '枯れ葉色', color: '#a57c55', pale: '#efdfc2' },
      { id: 'b', name: '夜の色', color: '#77747f', pale: '#e2dfe0' },
      { id: 'c', name: '砂色', color: '#dcc7a0', pale: '#fdf5e2' }
    ]
  },
  {
    id: 'cat',
    name: '猫',
    coats: [
      { id: 'a', name: '三毛', color: '#fbf4e8', pale: '#fffdf8' },
      { id: 'b', name: '黒', color: '#4c4652', pale: '#a89ea6' },
      { id: 'c', name: '茶とら', color: '#e8a862', pale: '#fff1da' }
    ]
  },
  {
    id: 'rabbit',
    name: '兎',
    coats: [
      { id: 'a', name: '白', color: '#fbf5ee', pale: '#f4b9b4' },
      { id: 'b', name: '茶', color: '#c09368', pale: '#f3d9bd' },
      { id: 'c', name: '灰', color: '#a5a3ae', pale: '#e6dbe0' }
    ]
  },
  {
    id: 'kodama',
    name: '木霊',
    coats: [
      { id: 'a', name: '若葉', color: '#7fae4e', pale: '#ecdcb8' },
      { id: 'b', name: '紅葉', color: '#d9703c', pale: '#e8cfa4' },
      { id: 'c', name: '花', color: '#f2adc0', pale: '#f3e4cc' }
    ]
  }
];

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

export const SKINS: Array<Swatch<AvatarSkin>> = [
  { id: 'snow', name: '明るい肌', color: '#fff0e4' },
  { id: 'peach', name: '桃色の肌', color: '#ffe0cb' },
  { id: 'wheat', name: '小麦色の肌', color: '#f0c39d' },
  { id: 'amber', name: '琥珀色の肌', color: '#c98f64' },
  { id: 'cocoa', name: '深い色の肌', color: '#8a5a40' }
];

export const ROBES: RobeColors[] = [
  { id: 'indigo', name: '藍の小紋', color: '#466a96', trim: '#dfe8ee', obi: '#e3b04b', pattern: 'dots' },
  { id: 'madder', name: '茜のうろこ', color: '#d5573f', trim: '#f6d9a0', obi: '#2f6f62', pattern: 'scales' },
  { id: 'leaf', name: '若草の縞', color: '#7fa352', trim: '#f3edc4', obi: '#a8482f', pattern: 'stripes' },
  { id: 'wisteria', name: '藤の小紋', color: '#8f7dbf', trim: '#f3e6f4', obi: '#e6c766', pattern: 'dots' },
  { id: 'gold', name: '山吹の市松', color: '#e2a93e', trim: '#fff1cc', obi: '#3f6a8a', pattern: 'checks' },
  { id: 'sakura', name: '桜の縞', color: '#ee9fb3', trim: '#fff3ee', obi: '#6f9a5e', pattern: 'stripes' },
  { id: 'ink', name: '墨の無地', color: '#55525f', trim: '#c9c2b4', obi: '#b0483c', pattern: 'plain' },
  { id: 'linen', name: '生成りの市松', color: '#eadfc6', trim: '#6d8fa8', obi: '#33507a', pattern: 'checks' }
];

/** 選ぶ前の姿 */
export const DEFAULT_AVATAR: Avatar = { kind: 'person', coat: 'a', hair: 'short', hairColor: 'black', skin: 'peach', robe: 'indigo', wear: {}, isMasked: false };

const COATS: Array<Choice<AvatarCoat>> = (['a', 'b', 'c'] as const).map(id => ({ id, name: id }));
const LISTS = { kind: KINDS, coat: COATS, hair: HAIRS, hairColor: HAIR_COLORS, skin: SKINS, robe: ROBES };
type LookKey = keyof typeof LISTS;
const KEYS = Object.keys(LISTS) as LookKey[];

const isChoice = (key: LookKey, value: unknown) => (LISTS[key] as Array<Choice<string>>).some(({ id }) => id === value);

/** 読めない欄だけを、はじめの姿で補う。姿そのものが無ければ null */
export const cleanAvatar = (value: unknown): Avatar | null => {
  if (typeof value !== 'object' || value === null) return null;
  const given = value as Record<string, unknown>;
  const look = Object.fromEntries(KEYS.map(key => [key, isChoice(key, given[key]) ? given[key] : DEFAULT_AVATAR[key]]));
  return { ...look, wear: cleanWear(given.wear), isMasked: given.isMasked === true } as Avatar;
};

/** 小さな絵の番号。head は、顔の寄り */
export type AvatarPictureId = `avatar-${'body' | 'head'}-${string}`;

export const toAvatarPicture = (avatar: Avatar, part: 'body' | 'head' = 'head'): AvatarPictureId =>
  `avatar-${part}-${[...KEYS.map(key => avatar[key]), ...SLOTS.map(({ id }) => avatar.wear[id] ?? ''), avatar.isMasked ? 'on' : ''].join('_')}`;

export const parseAvatarPicture = (id: string): { avatar: Avatar; part: 'body' | 'head' } | null => {
  const [, part, rest] = /^avatar-(body|head)-(.+)$/.exec(id) ?? [];
  if (!rest) return null;
  const values = rest.split('_');
  if (values.length !== KEYS.length + SLOTS.length + 1 || !KEYS.every((key, i) => isChoice(key, values[i]))) return null;
  const avatar = cleanAvatar({
    ...Object.fromEntries(KEYS.map((key, i) => [key, values[i]])),
    wear: Object.fromEntries(SLOTS.map((slot, i) => [slot.id, values[KEYS.length + i]])),
    isMasked: values[values.length - 1] === 'on'
  });
  return avatar && { avatar, part: part as 'body' | 'head' };
};

/** 並んだときに見分けやすい、それぞれの着物。あとで選び直せる */
const ROBE_OF: Record<AvatarKind, AvatarRobe> = {
  person: 'indigo',
  fox: 'madder',
  tanuki: 'leaf',
  cat: 'wisteria',
  rabbit: 'sakura',
  kodama: 'linen'
};

export const toStarter = (kind: AvatarKind): Avatar => ({ ...DEFAULT_AVATAR, kind, robe: ROBE_OF[kind] });
