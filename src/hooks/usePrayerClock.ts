import { useEffect, useState } from 'react';
import { BREATH_SECONDS } from '../constants';
import { ActivePrayer } from '../types';

export type BreathPhase = 'inhale' | 'exhale';

const CYCLE = BREATH_SECONDS.inhale + BREATH_SECONDS.exhale;

/** 祈りの残り時間と息の段階。回数を数えず、終わりの時刻との差から毎回求める */
export function usePrayerClock(prayer: ActivePrayer) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(timer);
  }, []);

  const left = Math.max(0, prayer.endsAt - now) / 1000;
  const elapsed = Math.max(0, prayer.duration - left);
  const within = elapsed % CYCLE;
  const phase: BreathPhase = within < BREATH_SECONDS.inhale ? 'inhale' : 'exhale';

  return {
    remaining: Math.ceil(left),
    progress: Math.min(1, elapsed / prayer.duration),
    phase,
    /** 息の深さ (0〜1) */
    breath: phase === 'inhale' ? within / BREATH_SECONDS.inhale : 1 - (within - BREATH_SECONDS.inhale) / BREATH_SECONDS.exhale
  };
}

export default usePrayerClock;
