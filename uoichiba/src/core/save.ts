/** 保存。一手ごとに書き、閉じても同じ続きから始まる。中身を知ったあとで競りの前へ戻ることはできない */
import { VERSION, type Week } from './week';

export const SAVE = 'uoichiba.save';
export interface Box { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }
/** 読めない物や、知らない版の物は、無かったことにする。版が上がったら、ここで読み替える */
export function revive(raw: unknown): Week | null { const w = raw as Week | null; if (!w || typeof w !== 'object' || w.v !== VERSION || !Array.isArray(w.fish) || !Array.isArray(w.past) || typeof w.day !== 'number') return null; return w; }
export function load(b: Box | null): Week | null { try { return revive(JSON.parse(b?.getItem(SAVE) ?? 'null')); } catch { return null; } }
/** 書けたかどうかを返す */
export function store(b: Box | null, w: Week): boolean { try { if (!b) return false; b.setItem(SAVE, JSON.stringify(w)); return true; } catch { return false; } }
/** ブラウザの置き場。使えない所では無し */
export function shelf(): Box | null { try { const s = window.localStorage; s.setItem('uoichiba.try', '1'); s.removeItem('uoichiba.try'); return s; } catch { return null; } }
