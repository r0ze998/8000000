// 端末とブラウザの見分け

import { isNative } from './native';

/** iPhone と iPad。iPad は Mac を名乗るので、触れる画面かどうかも見る */
export const isIos = (): boolean =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

/** ホーム画面から開いているか */
export const isInstalled = (): boolean =>
  (navigator as Navigator & { standalone?: boolean }).standalone === true ||
  (window.matchMedia?.('(display-mode: standalone)').matches ?? false);

/** しばらく開かないと、ブラウザが記録を消すことがある環境か */
export const mayLoseRecords = (): boolean => isIos() && !isInstalled() && !isNative();

/** 空き容量が減ったときに消されにくくするよう、ブラウザに頼む。断られても遊べる */
export const askToKeepRecords = (): void => {
  navigator.storage?.persist?.().catch(() => undefined);
};
