/** 描画済みの絵。生成元は art/ にある */
import type { ActorId, Depth, LocId, Rank, SpellId } from '../engine';

const urls = import.meta.glob<string>('../assets/**/*.webp', { eager: true, query: '?url', import: 'default' });
const get = (path: string) => urls[`../assets/${path}.webp`] ?? '';

export type PlateName = 'title' | 'title_p' | 'night' | 'escape' | 'rival' | 'timeout' | 'dead' | 'ring' | `map${0 | 3 | 6 | 9 | 12}_${'day' | 'dusk'}` | `spot_${LocId}`;
export const plateUrl = (n: PlateName) => get(`plates/${n}`);
/** 大きく見せる物と、小さな札に使う縮小版 */
export const cardUrl = (i: number, small = false) => get(`cards/${small ? 's' : 'l'}${i}`);
export const frameUrl = (r: Rank, small = false) => get(`cards/${small ? 'fs' : 'fl'}_${r === 'SS' ? 'S' : r}`);
export const backUrl = get('cards/back');
export const bustUrl = (id: ActorId, night = false) => get(`people/${id}${night ? '_n' : ''}`);
/** 闘技場の相手。段の順に並ぶ */
export const foeUrl = (tier: Depth) => get(`people/${(['yohei', 'ocho', 'nushi'] as const)[tier]}`);
export const faceUrl = (id: ActorId) => get(`people/${id}_s`);
export type ItemId = SpellId | 'shield' | 'bell' | 'binder' | 'bomb' | 'dagger' | 'scissors' | 'candle' | 'hammer' | 'hook';
export const itemUrl = (id: ItemId) => get(`items/${id}`);
export const logoUrl = get('ui/logo');
