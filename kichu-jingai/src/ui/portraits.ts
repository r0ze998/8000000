import type { PersonId } from '../engine';

export type Expr = 'normal' | 'smirk' | 'shaken' | 'glitch' | 'blank';
const ART = import.meta.glob<string>('../assets/cast/*.webp', { eager: true, query: '?url', import: 'default' });

/** 立ち絵の画像。原画は art/cast にあり、scripts/bake-cast.sh で焼く */
export const portraitUrl = (id: PersonId | 'genzo', x: Expr = 'normal'): string => ART[`../assets/cast/${id}_${x}.webp`]!;

const kept: HTMLImageElement[] = [];
/** 表情の切り替えで一瞬消えないよう、先に展開して持っておく */
export async function preload(urls: string[]): Promise<void> {
  await Promise.all(urls.map((u) => { const i = new Image(); i.src = u; kept.push(i); return i.decode().catch(() => undefined); }));
}
export const allPortraits = (): string[] => Object.values(ART);
