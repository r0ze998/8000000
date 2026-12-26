// 記録の控え。書き出し、読み込みと、最後に書き出した時点の覚え

import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { STORAGE_KEYS } from '../constants';
import { GameState } from '../types';
import { loadFromLocalStorage, saveToLocalStorage } from './index';
import { isIos, mayLoseRecords } from './deviceUtils';
import { formatDate } from './formatUtils';
import { loadLedger } from './ledgerStore';
import { isNative } from './native';

export interface Backup {
  game: unknown;
  shrineName?: unknown;
  /** 台帳。3.10.0 より前の控えには無い */
  ledger?: unknown;
}

interface BackupMark {
  timestamp: number;
  visits: number;
}

/** Android のアプリでは JSON と見なされず選べないことがあるので、種類で絞らない */
export const BACKUP_ACCEPT = isNative() ? undefined : 'application/json,.json';

export const READ_ERROR = 'このファイルは読めませんでした。書き出したファイルを選んでください';

export const loadBackupMark = (): BackupMark | null => {
  const mark = loadFromLocalStorage<BackupMark | null>(STORAGE_KEYS.BACKUP, null);
  return mark && Number.isFinite(mark.timestamp) && Number.isFinite(mark.visits) ? mark : null;
};

export const markBackedUp = (state: GameState): void => {
  saveToLocalStorage(STORAGE_KEYS.BACKUP, { timestamp: Date.now(), visits: state.visits.length });
};

/** 控えのない参拝がたまったか。記録が消えやすい環境では、1回の参拝でも勧める */
export const needsBackup = (state: GameState): boolean => {
  const pending = state.visits.length - (loadBackupMark()?.visits ?? 0);
  return pending >= (mayLoseRecords() ? 1 : 3);
};

/** 書き出せたら true。共有の画面を閉じただけなら false */
export const exportBackup = async (state: GameState, shrineName: string): Promise<boolean> => {
  const ledger = loadLedger();
  const data = JSON.stringify({ shrineName, game: state, ...(ledger && { ledger }) });
  const name = `8000000-${formatDate(Date.now()).replace(/\//g, '-')}.json`;

  // アプリの中ではダウンロードができないので、端末の共有の画面から保存や送信をしてもらう
  if (isNative()) {
    try {
      const { uri } = await Filesystem.writeFile({
        path: name,
        data,
        directory: Directory.Cache,
        encoding: Encoding.UTF8
      });
      await Share.share({ files: [uri] });
      markBackedUp(state);
      return true;
    } catch (error) {
      console.warn('控えを書き出しませんでした:', error);
      return false;
    }
  }

  const file = new File([data], name, { type: 'application/json' });

  // ホーム画面から開いた iPhone ではダウンロードが働かないことがあるので、共有の画面から保存する
  if (isIos() && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      markBackedUp(state);
      return true;
    } catch (error) {
      if ((error as Error).name === 'AbortError') return false;
    }
  }

  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  markBackedUp(state);
  return true;
};

/** 記録の入っていないファイルなら投げる */
export const readBackup = async (file: File): Promise<Backup> => {
  const data = JSON.parse(await file.text());
  if (!data?.game) throw new Error('記録が入っていません');
  return data;
};
