/** 荒れた社を直す。直した物は、願いを「叶える」のではなく、人と人が会うきっかけになる */
export type Chore = 'leaves' | 'moss' | 'water';
export const CHORES: readonly Chore[] = ['leaves', 'moss', 'water'];
export type Fix = 'lamps' | 'bench' | 'stage' | 'bridge' | 'bell';
export const FIXES: readonly Fix[] = ['lamps', 'bench', 'stage', 'bridge', 'bell'];
export type Ema = 'girl' | 'fuekichi' | 'newcomer';
export const EMAS: readonly Ema[] = ['girl', 'fuekichi', 'newcomer'];
/** 手元の材。二つまでしか直せない */
export const TIMBER = 2;
/** 直した物が、その人の助けになる度合い。1 は来られる、2 は誰かと会える */
export const HELPS: Record<Ema, Partial<Record<Fix, 1 | 2>>> = { girl: { lamps: 2, bridge: 1, bell: 1 }, fuekichi: { stage: 2, bench: 1, lamps: 1 }, newcomer: { bench: 2, stage: 1, bell: 1 } };
export const helped = (e: Ema, fixes: readonly Fix[]): 0 | 1 | 2 => Math.max(0, ...fixes.map((f) => HELPS[e][f] ?? 0)) as 0 | 1 | 2;
/** 二つの物が揃って初めて起きること */
export type Meet = 'fue' | 'tea' | 'walk';
export function meets(fixes: readonly Fix[]): Meet | null { const h = (f: Fix) => fixes.includes(f); return h('stage') && h('lamps') ? 'fue' : h('bench') && h('bell') ? 'tea' : h('bridge') && (h('lamps') || h('bench')) ? 'walk' : null; }
/** その夕に来る人の数。掃除の行き届き（0〜1 が三つ）と、直した物で決まる */
export function folk(care: Record<Chore, number>, fixes: readonly Fix[]): number { const c = CHORES.reduce((a, k) => a + care[k], 0) / 3, h = EMAS.reduce((a, e) => a + helped(e, fixes), 0); return 2 + Math.round(c * 4) + h * 2 + (meets(fixes) ? 3 : 0); }
/** 賽銭。次に直せる物が増える */
export const gift = (n: number) => n * 120;
