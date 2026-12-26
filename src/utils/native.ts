// スマホアプリとして動いているときだけの、端末とのやりとり。ブラウザでは何もしない

import { App } from '@capacitor/app';
import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { Preferences } from '@capacitor/preferences';
import { SplashScreen } from '@capacitor/splash-screen';
import { STORAGE_KEYS } from '../constants';
import { Sky } from '../types';

export const isNative = (): boolean => Capacitor.isNativePlatform();

/** 端末側の失敗で遊べなくなることはないので、記録だけして続ける */
export const quietly = (task: Promise<unknown>): void => {
  task.catch(error => console.warn('端末の機能を使えませんでした:', error));
};

// localStorage は端末の空きが減ると消されることがあるので、消されない場所にも同じものを置く

export const mirrorToDevice = (key: string, value: string): void => {
  if (isNative()) quietly(Preferences.set({ key, value }));
};

/** 画面を出す前に呼ぶ。消えていた記録だけを戻し、残っている記録は上書きしない */
export const restoreFromDevice = async (): Promise<void> => {
  if (!isNative()) return;
  for (const key of Object.values(STORAGE_KEYS)) {
    try {
      const current = localStorage.getItem(key);
      if (current !== null) {
        await Preferences.set({ key, value: current });
        continue;
      }
      const { value } = await Preferences.get({ key });
      if (value !== null) localStorage.setItem(key, value);
    } catch (error) {
      console.warn('端末の控えを確かめられませんでした:', error);
    }
  }
};

export const hideSplash = (): void => {
  if (isNative()) quietly(SplashScreen.hide());
};

/** 古い WebView では画面が上下の帯の下まで広がらず、帯はいつも明るい空の色になる */
const hasPaleBars = (): boolean => {
  const version = /Android.*Chrome\/(\d+)/.exec(navigator.userAgent)?.[1];
  return version !== undefined && Number(version) < 140;
};

/** 画面上部の時計などを、空の色の上でも読めるようにする */
export const setBarsForSky = (sky: Sky): void => {
  if (!isNative()) return;
  const isDark = (sky === 'dusk' || sky === 'night') && !hasPaleBars();
  const style = isDark ? SystemBarsStyle.Dark : SystemBarsStyle.Light;
  quietly(SystemBars.setStyle({ style }));
};

/** 規約などのページへ移るときは、端末の明暗の設定に合わせる */
export const resetBars = (): void => {
  if (isNative()) quietly(SystemBars.setStyle({ style: hasPaleBars() ? SystemBarsStyle.Light : SystemBarsStyle.Default }));
};

export const tapLightly = (): void => {
  if (isNative()) quietly(Haptics.impact({ style: ImpactStyle.Light }));
};

export const tapForReward = (): void => {
  if (isNative()) quietly(Haptics.notification({ type: NotificationType.Success }));
};

/** Android の戻る操作。小窓、神社の詳細の順に閉じ、残りは onBack に任せる。false なら画面を離れる */
export const listenBack = (onBack: () => boolean): (() => void) => {
  if (!isNative()) return () => undefined;
  const listener = App.addListener('backButton', () => {
    const dialogs = document.querySelectorAll('dialog[open]');
    const dialog = dialogs[dialogs.length - 1];
    if (dialog) {
      dialog.dispatchEvent(new Event('cancel', { cancelable: true }));
      return;
    }
    const detail = document.querySelector<HTMLButtonElement>('.shrine-detail-close');
    if (detail) {
      detail.click();
      return;
    }
    if (!onBack()) quietly(App.minimizeApp());
  });
  return () => quietly(listener.then(handle => handle.remove()));
};
