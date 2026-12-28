import { useEffect } from 'react';
import { SoundLayer } from '../utils/soundscape';
import { Ambient, playChirps, playCicada, playCricket, playFarBell, playFrogs, playOwl, playRustle, playSho, playWarbler, startAmbient, unlockSound } from '../utils/soundUtils';

/** 間をおいて鳴らす音と、次までの秒数の幅。はじめは wait だけ待つ */
const VOICES: Partial<Record<SoundLayer, { play: () => void; every: [number, number]; wait: number }>> = {
  leaves: { play: playRustle, every: [4, 9], wait: 1.5 },
  chirps: { play: playChirps, every: [5, 13], wait: 3 },
  warbler: { play: playWarbler, every: [11, 22], wait: 3 },
  cicada: { play: playCicada, every: [9, 18], wait: 3 },
  cricket: { play: playCricket, every: [6, 11], wait: 2.5 },
  frogs: { play: playFrogs, every: [4, 10], wait: 2.5 },
  owl: { play: playOwl, every: [14, 28], wait: 4 },
  bell: { play: playFarBell, every: [8, 20], wait: 6 },
  sho: { play: playSho, every: [16, 30], wait: 8 }
};

const LEVEL: Partial<Record<SoundLayer, number>> = { wind: 0.65, stream: 1.4 };

/** 島を眺めている間だけ、土地の育ちに合わせた音を流す。画面を離れたら止める */
export function useSoundscape(isOn: boolean, layers: SoundLayer[]) {
  const key = layers.join();

  useEffect(() => {
    if (!isOn) return undefined;
    let flows: Ambient[] = [];
    let timers: number[] = [];
    let isPlaying = false;

    const repeat = (layer: SoundLayer, seconds: number) => {
      const voice = VOICES[layer];
      if (!voice) return;
      const slot = timers.length;
      const next = (wait: number) => {
        timers[slot] = window.setTimeout(() => {
          voice.play();
          const [least, most] = voice.every;
          next(least + Math.random() * (most - least));
        }, wait * 1000);
      };
      next(seconds);
    };
    const stop = () => {
      flows.forEach(flow => flow.stop());
      timers.forEach(timer => window.clearTimeout(timer));
      [flows, timers, isPlaying] = [[], [], false];
    };
    const start = () => {
      if (isPlaying || document.hidden) return;
      const wind = startAmbient('air');
      // まだ音を出せないときは、次に触れたときに始める
      if (!wind) return;
      isPlaying = true;
      wind.setLevel(LEVEL.wind as number);
      flows.push(wind);
      (key.split(',') as SoundLayer[]).forEach(layer => {
        if (layer === 'stream') {
          const stream = startAmbient('water');
          stream?.setLevel(LEVEL.stream as number);
          if (stream) flows.push(stream);
        }
        repeat(layer, VOICES[layer]?.wait ?? 0);
      });
    };
    let waiting = 0;
    const wake = () => {
      unlockSound();
      window.clearTimeout(waiting);
      // 音の入り口が開くまで、ひと呼吸おく
      waiting = window.setTimeout(start, 200);
    };
    const handleVisibility = () => (document.hidden ? stop() : wake());

    wake();
    window.addEventListener('pointerup', wake);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.clearTimeout(waiting);
      window.removeEventListener('pointerup', wake);
      document.removeEventListener('visibilitychange', handleVisibility);
      stop();
    };
  }, [isOn, key]);
}

export default useSoundscape;
