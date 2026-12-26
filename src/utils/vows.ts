// 絵馬に掛けた願いと、そのお礼。叶っていない数は数えず、催促もしない

import { WORD_LENGTH } from '../constants/questions';
import { GameState, PartId, Vow } from '../types';

export type VowOutcome = NonNullable<Vow['outcome']>;

/** 絵馬掛けを持っていなければ、はじめの1枚と一緒に授かる */
export const makeVow = (
  state: GameState,
  word: string,
  now: number,
  shrine?: { shrineId: string; shrineName: string }
): { state: GameState; parts: PartId[] } | null => {
  const written = word.trim().slice(0, WORD_LENGTH);
  if (!written) return null;
  const hasBoard = Boolean(state.inventory['ema-1']) || state.placed.some(({ partId }) => partId === 'ema-1');
  const vow: Vow = {
    id: `vow_${now}`,
    word: written,
    madeAt: now,
    ...(shrine && { shrineId: shrine.shrineId, shrineName: shrine.shrineName })
  };
  return {
    state: { ...state, vows: [...state.vows, vow], ...(!hasBoard && { inventory: { ...state.inventory, 'ema-1': 1 } }) },
    parts: hasBoard ? [] : ['ema-1']
  };
};

const change = (state: GameState, id: string, edit: (vow: Vow) => Vow): GameState => ({
  ...state,
  vows: state.vows.map(vow => (vow.id === id ? edit(vow) : vow))
});

export const closeVow = (state: GameState, id: string, outcome: VowOutcome, now: number): GameState =>
  change(state, id, vow => (vow.outcome ? vow : { ...vow, outcome, closedAt: now }));

/** まだ叶っていないことに戻す。押し間違えたとき */
export const reopenVow = (state: GameState, id: string): GameState =>
  change(state, id, ({ outcome: _, closedAt: __, thankedAt: ___, returnedAt: ____, ...vow }) => vow);

/** 手放す。絵馬を下ろし、言葉も残さない */
export const releaseVow = (state: GameState, id: string): GameState => ({ ...state, vows: state.vows.filter(vow => vow.id !== id) });

export const thankVow = (state: GameState, id: string, now: number): GameState => change(state, id, vow => (vow.outcome ? { ...vow, thankedAt: now } : vow));

/** その社で願い、もう実った願いは、次の参拝がお礼参りになる */
export const returnVows = (vows: Vow[], shrineId: string, now: number): Vow[] =>
  vows.some(vow => isWaitingReturn(vow, shrineId)) ? vows.map(vow => (isWaitingReturn(vow, shrineId) ? { ...vow, returnedAt: now } : vow)) : vows;

const isWaitingReturn = (vow: Vow, shrineId: string) => vow.shrineId === shrineId && vow.outcome !== undefined && vow.returnedAt === undefined;
