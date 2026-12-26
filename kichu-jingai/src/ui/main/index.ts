import type { GameState } from '../../engine';

/** 本編の事件。犯人はひな、罪を着せられるのは総一。脚本はこの組み合わせのためだけに書いてある */
export const MAIN_SEED = 10126;
export const isMain = (g: GameState) => g.case.seed === MAIN_SEED;

const KEY = 'kichu-jingai/cleared';
/** 本編を最後まで見ると、題字に「別の夜」が現れる */
export const cleared = (): boolean => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };
export const markCleared = (): void => { try { localStorage.setItem(KEY, '1'); } catch { /* 保存できない環境 */ } };
