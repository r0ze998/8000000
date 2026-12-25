import React, { useState } from 'react';
import { PRAYER_DURATIONS } from '../../../constants';
import { PRAYER_TYPES, PrayerType } from '../../../constants/prayerTypes';
import { getQuestion, Question } from '../../../constants/questions';
import { getPart } from '../../../constants/shrineParts';
import { getVarietyFor, toTreeId, VARIETY_HOURS } from '../../../constants/trees';
import { usePrayerScene } from '../../../hooks/usePrayerScene';
import { ShrineGame } from '../../../hooks/useShrineGame';
import { Season, Sky, TreeSpecies } from '../../../types';
import { hash } from '../../../utils/hash';
import { dayKey } from '../../../utils/shrineGame';
import { getSky } from '../../../utils/skyUtils';
import { playBell, unlockSound } from '../../../utils/soundUtils';
import { PartThumb } from '../../common/PartList';
import './Worship.css';

interface WorshipProps {
  game: ShrineGame;
  sky: Sky;
  season: Season;
  now: Date;
  onRitual: (prayerType: string, question: Question) => void;
}

const DEFAULT_PRAYER = PRAYER_TYPES[0] as PrayerType;
const NO_INSET = { top: 0, bottom: 0, left: 0, right: 0 };

const Worship: React.FC<WorshipProps> = ({ game, sky, season, now, onRitual }) => {
  const [prayer, setPrayer] = useState(DEFAULT_PRAYER);
  const [isQuiet, setIsQuiet] = useState(false);
  const [duration, setDuration] = useState(DEFAULT_PRAYER.duration);
  const question = getQuestion(prayer.id, season, now.getTime());

  // いま祈ると育つ品種を、育ちきった姿で見せる。枝ぶりは日ごとの見本で、授かる木とは違う
  const getSample = (type: PrayerType) =>
    toTreeId({
      species: type.partId.split('-')[0] as TreeSpecies,
      grade: 1,
      variety: getVarietyFor(getSky('auto', now)),
      height: 3,
      seed: hash(`${type.id}/${dayKey(now.getTime())}`)
    });
  const sample = getSample(prayer);
  const { containerRef, status } = usePrayerScene({ partId: sample, progress: 1, breath: 0.6, sky, season, inset: NO_INSET });

  const handleSelect = (next: PrayerType) => {
    setPrayer(next);
    setDuration(next.duration);
  };

  const handleStart = () => {
    if (game.state.settings.sound) {
      unlockSound();
      playBell();
    }
    if (isQuiet) game.startPrayer(prayer.id, duration);
    else onRitual(prayer.id, question);
  };

  return (
    <div className="worship page">
      <header className="worship-question">
        <p>{prayer.title}</p>
        <h1>{isQuiet ? prayer.message : question.text}</h1>
      </header>

      <div className="worship-tree">
        <div ref={containerRef} className="worship-tree-scene">
          {status === 'error' && <PartThumb id={sample} size={220} />}
        </div>
        <p>
          {VARIETY_HOURS[getVarietyFor(getSky('auto', now))]}に祈ると、<b>{getPart(sample).name}</b>が育ちます
        </p>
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
            <PartThumb id={getSample(type)} size={52} />
            <span aria-label={`${type.title}。${getPart(type.partId).name}が育つ`}>{type.label}</span>
          </label>
        ))}
      </div>

      <div className="worship-start">
        <div className="worship-choices" role="radiogroup" aria-label="祈り方">
          {[false, true].map(value => (
            <label key={String(value)}>
              <input
                type="radio"
                name="style"
                className="visually-hidden"
                checked={value === isQuiet}
                onChange={() => setIsQuiet(value)}
              />
              <span>{value ? '静かに祈る' : '所作で祈る'}</span>
            </label>
          ))}
        </div>
        {isQuiet ? (
          <div className="worship-choices worship-durations" role="radiogroup" aria-label="祈りの長さ">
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
        ) : (
          <p className="worship-about">水で清め、息で木を育てて納めます。1〜2分</p>
        )}
        <button type="button" className="button button-primary" onClick={handleStart}>
          祈りを捧げる
        </button>
      </div>
    </div>
  );
};

export default Worship;
