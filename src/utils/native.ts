// スマホアプリとして動いているときの、端末とのやりとり。ブラウザでは、振動のほかは何もしない

import { App } from '@capacitor/app';
import { Capacitor, registerPlugin, SystemBars, SystemBarsStyle } from '@capacitor/core';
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

const urlHandlers = new Set<(url: string) => void>();
let isUrlListening = false;

/**
 * アプリを開いたアドレスを受け取る。端末は、起動したときのアドレスを最初に待ちはじめた1つにしか渡さない。
 * 別々に待つと片方に届かないので、ここで1度だけ待って、みなに配る
 */
export const listenUrl = (handler: (url: string) => void): (() => void) => {
  if (!isNative()) return () => undefined;
  urlHandlers.add(handler);
  if (!isUrlListening) {
    isUrlListening = true;
    quietly(App.addListener('appUrlOpen', ({ url }) => [...urlHandlers].forEach(handle => handle(url))));
  }
  return () => {
    urlHandlers.delete(handler);
  };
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

const Bars = registerPlugin<{ setColor(options: { color: string }): Promise<void> }>('ShrineBars');

/** 規約などのページの上下に出す色。android の styles.xml の sky と同じ */
const PALE = '#c6e8ee';

/** 古い WebView では画面が上下の帯の下まで広がらず、帯に窓の地の色が見える */
const showsWindow = (): boolean => {
  const version = /Android.*Chrome\/(\d+)/.exec(navigator.userAgent)?.[1];
  return version !== undefined && Number(version) < 140;
};

/** Android では、字の色を替えるたびに SystemBars が帯を元の色に塗り直すので、字、帯の順に替える */
const paintBars = async (color: string, style: SystemBarsStyle): Promise<void> => {
  await SystemBars.setStyle({ style });
  if (!showsWindow()) return;
  try {
    await Bars.setColor({ color });
  } catch {
    // 帯は明るいままなので、字を濃くしておく
    await SystemBars.setStyle({ style: SystemBarsStyle.Light });
  }
};

/** 画面の上下の帯を空の色に合わせ、時計などを読めるようにする */
export const setBarsForSky = (sky: Sky, color: string): void => {
  if (!isNative()) return;
  quietly(paintBars(color, sky === 'dusk' || sky === 'night' ? SystemBarsStyle.Dark : SystemBarsStyle.Light));
};

/** 規約などのページへ移るときは、端末の明暗の設定に合わせる */
export const resetBars = (): void => {
  if (isNative()) quietly(paintBars(PALE, showsWindow() ? SystemBarsStyle.Light : SystemBarsStyle.Default));
};

/** 振動できる端末か。指で使わない端末では、設定も出さない */
export const canVibrate = (): boolean => isNative() || ('vibrate' in navigator && window.matchMedia('(pointer: coarse)').matches);

let hasHaptics = true;
/** 設定の「振動」に合わせる */
export const setHaptics = (isOn: boolean): void => {
  hasHaptics = isOn;
};

/** ブラウザでは、振動に対応する端末でだけ短く震わせる。iPhone のブラウザにはその機能が無い */
const feel = (task: () => Promise<unknown>, pattern: VibratePattern): void => {
  if (!hasHaptics) return;
  if (isNative()) quietly(task());
  // 一度も触れていないうちに震わせると、ブラウザに止められる
  else if ((navigator as { userActivation?: { hasBeenActive: boolean } }).userActivation?.hasBeenActive) navigator.vibrate?.(pattern);
};

export const tapLightly = (): void => feel(() => Haptics.impact({ style: ImpactStyle.Light }), 12);

/** 柏手のように、手ごたえのある所作 */
export const tapFirmly = (): void => feel(() => Haptics.impact({ style: ImpactStyle.Medium }), 24);

/** 水面や息のように、触れたことだけが伝わる、いちばん小さな振動 */
export const touchSoftly = (): void =>
  feel(async () => {
    await Haptics.selectionStart();
    await Haptics.selectionChanged();
    await Haptics.selectionEnd();
  }, 6);

export const tapForReward = (): void => feel(() => Haptics.notification({ type: NotificationType.Success }), [20, 60, 14]);

/** Android の戻る操作。小窓、神社の詳細や開いた台の順に閉じ、残りは onBack に任せる。false なら画面を離れる */
export const listenBack = (onBack: () => boolean): (() => void) => {
  if (!isNative()) return () => undefined;
  const listener = App.addListener('backButton', () => {
    const dialogs = document.querySelectorAll('dialog[open]');
    const dialog = dialogs[dialogs.length - 1];
    if (dialog) {
      dialog.dispatchEvent(new Event('cancel', { cancelable: true }));
      return;
    }
    const detail = document.querySelector<HTMLButtonElement>('.shrine-detail-close, .sheet-close, .island-leave');
    if (detail) {
      detail.click();
      return;
    }
    if (!onBack()) quietly(App.minimizeApp());
  });
  return () => quietly(listener.then(handle => handle.remove()));
};
