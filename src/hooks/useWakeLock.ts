import { useEffect } from 'react';
import { KeepAwake } from '@capacitor-community/keep-awake';
import { isNative, quietly } from '../utils/native';

interface WakeLock {
  release: () => Promise<void>;
}

/** 祈っているあいだ、画面が暗くならないようにする。対応していない端末では何もしない */
export function useWakeLock() {
  useEffect(() => {
    if (isNative()) {
      quietly(KeepAwake.keepAwake());
      return () => quietly(KeepAwake.allowSleep());
    }

    let lock: WakeLock | null = null;
    let ended = false;

    const acquire = async () => {
      const { wakeLock } = navigator as Navigator & {
        wakeLock?: { request: (type: 'screen') => Promise<WakeLock> };
      };
      if (!wakeLock || document.hidden) return;
      try {
        const next = await wakeLock.request('screen');
        if (ended) next.release();
        else lock = next;
      } catch {
        // 電池の残りが少ないときなどは断られる。時計はそのまま進む
      }
    };

    // 画面を離れると解除されるので、戻ったら取り直す
    acquire();
    document.addEventListener('visibilitychange', acquire);
    return () => {
      ended = true;
      document.removeEventListener('visibilitychange', acquire);
      lock?.release().catch(() => undefined);
    };
  }, []);
}

export default useWakeLock;
