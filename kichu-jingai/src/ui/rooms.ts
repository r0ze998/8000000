import type { RoomId } from '../engine';

const ART = import.meta.glob<string>('../assets/stage/*.webp', { eager: true, query: '?url', import: 'default' });
/** 背景の画像。Blender の原本は art/blender にあり、scripts/bake-stage.sh で焼く */
export const stageUrl = (name: string): string | undefined => ART[`../assets/stage/${name}.webp`];
export const roomUrl = (id: RoomId): string => `url("${stageUrl(id) ?? stageUrl('butsuma')}")`;
export const allStages = (): string[] => Object.values(ART);
