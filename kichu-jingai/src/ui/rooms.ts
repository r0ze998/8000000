import type { RoomId } from '../engine';

const ART = import.meta.glob<string>('../assets/stage/*.webp', { eager: true, query: '?url', import: 'default' });
/** 背景の画像（keep- で始まるものは、思い出の品の大写し）。Blender の原本は art/blender にあり、scripts/bake-stage.sh で焼く */
export const stageUrl = (name: string): string | undefined => ART[`../assets/stage/${name}.webp`];
export const roomUrl = (id: RoomId): string => `url("${stageUrl(id) ?? stageUrl('butsuma')}")`;
export const allStages = (): string[] => Object.values(ART);

/** 灯りを当てられる絵。色・下地・面の向きと奥行き、の3枚で一組 */
export interface Layers { c: string; a: string; g: string }
const ROOM = import.meta.glob<string>('../assets/rooms/*.webp', { eager: true, query: '?url', import: 'default' });
const ITEM = import.meta.glob<string>('../assets/items/*.webp', { eager: true, query: '?url', import: 'default' });
const pick = (m: Record<string, string>, dir: string, n: string): Layers => ({ c: m[`../assets/${dir}/${n}_c.webp`]!, a: m[`../assets/${dir}/${n}_a.webp`]!, g: m[`../assets/${dir}/${n}_g.webp`]! });
export const roomLayers = (id: RoomId): Layers => pick(ROOM, 'rooms', id);
export const itemLayers = (art: string): Layers => pick(ITEM, 'items', art);
export const itemUrl = (art: string): string => `url("${itemLayers(art).c}")`;
