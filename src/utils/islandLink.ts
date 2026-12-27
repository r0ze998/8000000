// 島へ招くリンク。島の姿だけを短い文字にして、アドレスの「#」のうしろに入れる。ここはサーバーに送られない

import { deflateSync, inflateSync, strFromU8, strToU8 } from 'fflate';
import { parseAvatarPicture, toAvatarPicture } from '../constants/avatar';
import { getGreatShrine } from '../constants/greatShrines';
import { LAND_STAGES } from '../constants/shrineParts';
import { Avatar, GameState, PlacedPart } from '../types';
import { getShownAvatar } from './wear';
import { isPlaced } from './placed';
import { getLandStage } from './shrineGame';

const ISLAND_URL = 'https://8000000.vercel.app/shima/';
/** 形を変えるときは上げる。古い形も読めるように残す */
const VERSION = '1';
const MAX_LINK = 8000;
const MAX_TEXT = 40000;
export const MAX_NAME = 20;

/** 相手に見せるもの。参拝や祈りの記録、言葉、氏神さま、木の名前は、はじめから持たない */
export interface SharedIsland {
  radius: number;
  placed: PlacedPart[];
  avatar: Avatar | null;
  name: string | null;
}

export interface ShareChoice {
  /** 実在の神社の写しも見せる。行った神社が分かる */
  withCopies: boolean;
  withName: boolean;
}

const isCopy = ({ partId }: PlacedPart) => getGreatShrine(partId) !== undefined;
export const hasCopies = ({ placed }: Pick<GameState, 'placed'>): boolean => placed.some(isCopy);

export const pickIsland = (state: GameState, shrineName: string, { withCopies, withName }: ShareChoice): SharedIsland => ({
  radius: getLandStage(state.culturalCapital).radius,
  placed: state.placed.filter(item => withCopies || !isCopy(item)).map(({ x, y, partId, rotation }) => ({ x, y, partId, rotation })),
  avatar: getShownAvatar(state),
  name: withName ? shrineName.slice(0, MAX_NAME) : null
});

const toBase64Url = (bytes: Uint8Array) =>
  btoa(Array.from(bytes, byte => String.fromCharCode(byte)).join('')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromBase64Url = (text: string) => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), char => char.charCodeAt(0));

/** 同じ部品をまとめ、マスと向きを3文字ずつ並べる */
export const encodeIsland = ({ radius, placed, avatar, name }: SharedIsland): string => {
  const parts: Record<string, string> = {};
  placed.forEach(({ x, y, partId, rotation }) => {
    parts[partId] = `${parts[partId] ?? ''}${(x + radius).toString(36)}${(y + radius).toString(36)}${rotation}`;
  });
  const text = JSON.stringify([radius, parts, avatar && toAvatarPicture(avatar, 'body'), name]);
  return `${VERSION}.${toBase64Url(deflateSync(strToU8(text), { level: 9 }))}`;
};

export const toIslandUrl = (island: SharedIsland): string => `${ISLAND_URL}#${encodeIsland(island)}`;

/** 人から届いた文字なので、長さ、形、部品、範囲を確かめる。1つでも合わなければ開かない */
export const decodeIsland = (text: string): SharedIsland | null => {
  const [version, body] = text.replace(/^#/, '').split('.');
  if (version !== VERSION || !body || body.length > MAX_LINK) return null;
  try {
    // 広がった先の大きさを先に決めておく。はみ出した分は捨てられ、下の形の確かめで落ちる
    const [radius, parts, look, name] = JSON.parse(strFromU8(inflateSync(fromBase64Url(body), { out: new Uint8Array(MAX_TEXT) })));
    if (!LAND_STAGES.some(stage => stage.radius === radius) || typeof parts !== 'object' || parts === null) return null;
    const placed = Object.entries(parts).flatMap(([partId, cells]) =>
      (String(cells).match(/.{1,3}/g) ?? []).map(cell => ({
        x: parseInt(cell[0] as string, 36) - radius,
        y: parseInt(cell[1] as string, 36) - radius,
        partId,
        rotation: Number(cell[2])
      }))
    );
    const isInside = ({ x, y }: { x: number; y: number }) => Math.max(Math.abs(x), Math.abs(y)) <= radius;
    if (!placed.every(isPlaced) || !placed.every(isInside) || new Set(placed.map(({ x, y }) => `${x},${y}`)).size !== placed.length) return null;
    const avatar = look === null ? null : parseAvatarPicture(String(look))?.avatar;
    if (avatar === undefined || (name !== null && (typeof name !== 'string' || !name.length || name.length > MAX_NAME))) return null;
    return { radius, placed: placed as PlacedPart[], avatar, name };
  } catch {
    return null;
  }
};
