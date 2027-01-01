/** 腕の控え。直した品の点と、賭けの結果を、この端末の中だけに残す。どこへも送らない */
import type { Deal, FinishId, FormId, Grade, Temper, Tier, Vow } from '../engine';

export type Jot =
  | { k: 'work'; day: number; form: FormId; finish: FinishId; clean: number; precise: number; patina: number; insight: number | null; total: number; grade: Grade; /** 依頼品なら見積もり、店の品なら null */ vow: Vow | null; rush: boolean }
  | { k: 'deal'; day: number; how: Deal; /** 止めた段。前の版の控えには無い */ step?: number; won: boolean }
  | { k: 'claim'; day: number; eyes: 1 | 2; won: boolean }
  | { k: 'sale'; day: number; tier: Tier; sold: boolean };
const KEY = 'kura.hand', MOST = 400;
let all: Jot[] = [];
try { const q = JSON.parse(localStorage.getItem(KEY) ?? '[]') as unknown; if (Array.isArray(q)) all = q as Jot[]; } catch { /* 白紙から書く */ }
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* 残せなくても遊べる */ } };
export const jots = (): readonly Jot[] => all;
export function jot(j: Jot) { all = [...all, j].slice(-MOST); store(); }
export function wipeJots() { all = []; store(); }
export const works = () => all.filter((j): j is Extract<Jot, { k: 'work' }> => j.k === 'work');
/** 書き出す中身。名前や日時は入れない */
export const sheetOf = (temper: Temper | null) => JSON.stringify({ kind: 'kura-hand', version: 2, temper, jots: all }, null, 1);
