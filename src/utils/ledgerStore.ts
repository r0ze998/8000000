// 台帳の保存。遊びの記録とは別の場所に置き、書けなくても遊びは止めない

import { STORAGE_KEYS } from '../constants';
import { GameState } from '../types';
import { Ledger } from '../types/ledger';
import { loadFromLocalStorage, saveToLocalStorage } from './index';
import { createLedger, isIntact, RecordOptions, recordState } from './ledger';

/** 遊びの記録の置き場所を奪わないための上限（文字数）。毎日祈っても、約3年分が入る */
const LIMIT = 1200000;

const isLedger = (value: any): value is Ledger =>
  value?.version === 1 &&
  typeof value.secret === 'string' &&
  value.secret.length > 0 &&
  [value.events, value.evidences, value.assets].every(items => Array.isArray(items) && items.every(item => typeof item?.id === 'string')) &&
  [value.refs, value.growths].every(item => typeof item === 'object' && item !== null);

export const loadLedger = (): Ledger | null => {
  const value = loadFromLocalStorage<unknown>(STORAGE_KEYS.LEDGER, null);
  return isLedger(value) ? value : null;
};

/** 書き足しは1つずつ。重なると、あとの分が前の分を消してしまう */
let queue: Promise<void> = Promise.resolve();
const enqueue = (task: () => Promise<void> | void): Promise<void> => {
  queue = queue.then(task).catch(error => console.warn('台帳に書けませんでした:', error));
  return queue;
};

export const noteInLedger = (state: GameState, options: Omit<RecordOptions, 'now'> = {}): Promise<void> =>
  enqueue(async () => {
    const ledger = loadLedger() ?? createLedger();
    const next = await recordState(ledger, state, { now: Date.now(), ...options });
    if (next === ledger) return;
    if (JSON.stringify(next).length > LIMIT) {
      console.warn('台帳がいっぱいです。記録そのものは残っています');
      return;
    }
    saveToLocalStorage(STORAGE_KEYS.LEDGER, next);
  });

/**
 * 控えに入っていた台帳に替える。記録もまるごと替わるので、台帳だけを混ぜない。
 * 台帳の無い控えや、壊れた台帳では何もしない。足りない分は、あとの noteInLedger が記録から補う
 */
export const restoreLedger = (value: unknown): Promise<void> =>
  enqueue(async () => {
    if (!isLedger(value) || !(await isIntact(value))) return;
    // 同じ台帳の古い控えなら、いまのほうが長い。書き足したものを失わないよう、そのまま使う
    const known = new Set(loadLedger()?.events.map(event => event.id));
    if (value.events.every(event => known.has(event.id))) return;
    saveToLocalStorage(STORAGE_KEYS.LEDGER, value);
  });

/** 「記録を消す」と一緒に消す。端末の控えからも戻らないよう、空の値で上書きする */
export const clearLedger = (): Promise<void> =>
  enqueue(() => {
    saveToLocalStorage(STORAGE_KEYS.LEDGER, null);
  });
