import type { PersonId } from '../engine';
import CELS from '../assets/cast/cels.json';

export type Expr = 'normal' | 'smirk' | 'shaken' | 'glitch' | 'blank' | 'angry' | 'sad' | 'laugh' | 'panic';
/** guest は、結末に現れる本物のひな */
export type Who = PersonId | 'genzo' | 'guest';
const ART = import.meta.glob<string>('../assets/cast/*.webp', { eager: true, query: '?url', import: 'default' });

/** 立ち絵の画像。原画は art/cast にあり、scripts/bake-cast.sh で焼く */
export const portraitUrl = (id: Who, x: Expr = 'normal'): string => ART[`../assets/cast/${id}_${x}.webp`]!;

/** 口パクとまばたき。変わる所だけの小さな絵と、その位置（百分率） */
export interface Cel { url: string; box: number[] }
export function cel(id: Who, x: Expr, kind: 'talk' | 'blink'): Cel | null {
  const box = (CELS as Record<string, Partial<Record<'talk' | 'blink', number[]>>>)[`${id}_${x}`]?.[kind], url = ART[`../assets/cast/${id}_${x}_${kind}.webp`];
  return box && url ? { url, box } : null;
}

const kept: HTMLImageElement[] = [];
/** 表情の切り替えで一瞬消えないよう、先に展開して持っておく */
export async function preload(urls: string[], priority: 'high' | 'low' = 'high'): Promise<void> {
  await Promise.all(urls.map((u) => { const i = new Image(); i.fetchPriority = priority; i.src = u; kept.push(i); return i.decode().catch(() => undefined); }));
}
/** 遊んでいる裏で少しずつ読む。一度に頼むと、遅い回線でいま要る絵まで詰まる */
export async function trickle(urls: string[], lanes = 4): Promise<void> {
  const rest = [...urls];
  await Promise.all(Array.from({ length: lanes }, async () => { for (let u; (u = rest.shift());) await preload([u], 'low'); }));
}
export const allPortraits = (): string[] => Object.values(ART);
