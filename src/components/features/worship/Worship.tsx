import React, { useState } from 'react';
import { PRAYER_DURATIONS } from '../../../constants';
import { PRAYER_TYPES } from '../../../constants/prayerTypes';
import { getPart } from '../../../constants/shrineParts';
import { usePrayerScene } from '../../../hooks/usePrayerScene';
import { ShrineGame } from '../../../hooks/useShrineGame';
import { Season, Sky } from '../../../types';
import { playBell, unlockSound } from '../../../utils/soundUtils';
import Icon from '../../common/Icon';
import { PartThumb } from '../../common/PartList';
import './Worship.css';

interface WorshipProps {
  game: ShrineGame;
  sky: Sky;
  season: Season;
  /** 遥拝する神社の名前 */
  distantShrine: string | null;
  onClearDistantShrine: () => void;
}

const DEFAULT_PRAYER = PRAYER_TYPES[0] as typeof PRAYER_TYPES[number];
const NO_INSET = { top: 0, bottom: 0, left: 0, right: 0 };

const Worship: React.FC<WorshipProps> = ({ game, sky, season, distantShrine, onClearDistantShrine }) => {
  const [prayer, setPrayer] = useState(DEFAULT_PRAYER);
  const [duration, setDuration] = useState(DEFAULT_PRAYER.duration);

  // 祈ると育つ木を、育ちきった姿で見せる
  const { containerRef, status } = usePrayerScene({
    partId: prayer.partId,
    progress: 1,
    breath: 0.6,
    sky,
    season,
    inset: NO_INSET
  });

  const handleSelect = (next: typeof DEFAULT_PRAYER) => {
    setPrayer(next);
    setDuration(next.duration);
  };

  const handleStart = () => {
    if (game.state.settings.sound) {
      unlockSound();
      playBell();
    }
    game.startPrayer(prayer.id, duration, distantShrine ?? undefined);
    onClearDistantShrine();
  };

  return (
    <div className="worship page">
      <h1 className="page-title">祈る</h1>
      <p className="page-lead">選んだ木が育ち、境内に来客が増えます。1日に合わせて10分祈ると、もう1組。</p>

      {distantShrine && (
        <p className="worship-distant">
          <span>
            <b>{distantShrine}</b>
            へ遥拝します
          </span>
          <button type="button" aria-label="遥拝をやめる" onClick={onClearDistantShrine}>
            <Icon name="close" size={20} />
          </button>
        </p>
      )}

      <div className="worship-tree">
        <div ref={containerRef} className="worship-tree-scene">
          {status === 'error' && <PartThumb id={prayer.partId} size={220} />}
        </div>
        <div>
          <h2>{prayer.title}</h2>
          <p>{prayer.description}</p>
        </div>
      </div>

      <div className="worship-types" role="radiogroup" aria-label="祈りの種類">
        {PRAYER_TYPES.map(type => (
          <label key={type.id} className="worship-type">
            <input
              type="radio"
              name="prayer"
              className="visually-hidden"
              checked={type.id === prayer.id}
              onChange={() => handleSelect(type)}
            />
            <PartThumb id={type.partId} size={52} />
            <span aria-label={`${type.title}。${getPart(type.partId).name}が育つ`}>{getPart(type.partId).name}</span>
          </label>
        ))}
      </div>

      <div className="worship-start">
        <div className="worship-durations" role="radiogroup" aria-label="祈りの長さ">
          {PRAYER_DURATIONS.map(option => (
            <label key={option.value}>
              <input
                type="radio"
                name="duration"
                className="visually-hidden"
                checked={option.value === duration}
                onChange={() => setDuration(option.value)}
              />
              <span>{option.label}</span>
            </label>
          ))}
        </div>
        <button type="button" className="button button-primary" onClick={handleStart}>
          祈りを捧げる
        </button>
      </div>
    </div>
  );
};

export default Worship;
