/** 触った跡。この端末の中だけに残し、どこへも送らない */
export type Core = 'ashi' | 'kei' | 'tsuchi';
export interface Diary { v: 1; /** いまの土地の種 */ seed: Record<Core, number>; /** 種ごとの、回ごとの点 */ runs: Record<Core, { seed: number; score: number; hits?: number }[]>; told: Core[] }
const KEY = 'jinja.kokoro', fresh = (): Diary => ({ v: 1, seed: { ...START }, runs: { ashi: [], kei: [], tsuchi: [] }, told: [] });
/** 初めて触る土地。機械で確かめ、解ける手がある物から選んだ */
export const START: Record<Core, number> = { ashi: 1, kei: 3, tsuchi: 3 };
export function open(): Diary { try { const d = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Diary | null; if (d?.v === 1 && (['ashi', 'kei', 'tsuchi'] as const).every((k) => Number.isInteger(d.seed?.[k]) && Array.isArray(d.runs?.[k])) && Array.isArray(d.told)) return d; } catch { /* 読めなければ、白紙から */ } return fresh(); }
export const keep = (d: Diary): Diary => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* 残せなくても遊べる */ } return d; };
