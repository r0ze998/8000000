import React, { useEffect } from 'react';
import { PRAYER_TYPES } from '../../../constants/prayerTypes';
import { getPart } from '../../../constants/shrineParts';
import { useMediaQuery } from '../../../hooks/useMediaQuery';
import { BreathPhase, usePrayerClock } from '../../../hooks/usePrayerClock';
import { usePrayerScene } from '../../../hooks/usePrayerScene';
import { useWakeLock } from '../../../hooks/useWakeLock';
import { ActivePrayer, Season, Sky } from '../../../types';
import { formatTime } from '../../../utils/formatUtils';
import './PrayerSession.css';

const BREATH_TEXT: Record<BreathPhase, string> = {
  inhale: '息を吸って',
  hold: '息を止めて',
  exhale: '息を吐いて'
};

interface PrayerSessionProps {
  prayer: ActivePrayer;
  sky: Sky;
  season: Season;
  onFinish: () => void;
  onCancel: () => void;
}

const PrayerSession: React.FC<PrayerSessionProps> = ({ prayer, sky, season, onFinish, onCancel }) => {
  const type = PRAYER_TYPES.find(item => item.id === prayer.prayerType) as typeof PRAYER_TYPES[number];
  const { remaining, progress, phase, breath } = usePrayerClock(prayer);
  const isWide = useMediaQuery('(min-width: 900px)');
  useWakeLock();

  useEffect(() => {
    if (remaining === 0) onFinish();
  }, [remaining, onFinish]);

  const { containerRef } = usePrayerScene({
    partId: type.partId,
    progress,
    breath,
    sky,
    season,
    inset: { top: isWide ? 150 : 190, bottom: isWide ? 190 : 210, left: 0, right: 0 }
  });

  return (
    <div className="prayer-session">
      <div ref={containerRef} className="prayer-session-scene" />
      <div className="prayer-session-head">
        <h1>{prayer.shrineName ? `${prayer.shrineName}へ遥拝` : type.title}</h1>
        <p>{type.message}</p>
      </div>
      <div className="prayer-session-foot">
        <p className="prayer-session-breath">{BREATH_TEXT[phase]}</p>
        <p className="prayer-session-time" role="timer" aria-label="残り時間">
          {formatTime(remaining)}
        </p>
        <button type="button" className="button button-small" onClick={onCancel}>
          {getPart(type.partId).name}を育てずにやめる
        </button>
      </div>
    </div>
  );
};

export default PrayerSession;
