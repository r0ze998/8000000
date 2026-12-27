import React, { useState } from 'react';
import { PRAYER_DURATIONS } from '../../../constants';
import { PRAYER_TYPES, PrayerType, REMEMBRANCE } from '../../../constants/prayerTypes';
import { Question } from '../../../constants/questions';
import { getPart, STOCK_LIMITS } from '../../../constants/shrineParts';
import { getNextTreeStage, getStageLabel, getVarietyFor, parseTree, toTreeId, VARIETY_HOURS } from '../../../constants/trees';
import { usePrayerScene } from '../../../hooks/usePrayerScene';
import { ShrineGame } from '../../../hooks/useShrineGame';
import { DayGiftId, PrayerAim, Season, Sky, TreeId, TreeSpecies } from '../../../types';
import { getOwnFestival } from '../../../utils/birth';
import { hash } from '../../../utils/hash';
import { isMourning } from '../../../utils/mourning';
import { countOwned, dayKey, getTreeLabel, getUsualAim, hasPrayedOn, listTodaysGifts, listTrees } from '../../../utils/shrineGame';
import { getSky } from '../../../utils/skyUtils';
import { playBell, unlockSound } from '../../../utils/soundUtils';
import { getTodaysQuestion } from '../../../utils/todaysQuestion';
import { PartThumb } from '../../common/PartList';
import Phrase from '../../common/Phrase';
import TreePicker from './TreePicker';
import './Worship.css';

interface WorshipProps {
  game: ShrineGame;
  sky: Sky;
  season: Season;
  now: Date;
  /** 来歴などで選んできた木 */
  initialTree: TreeId | null;
  onOpenVows: () => void;
  onRitual: (prayerType: string, question: Question, aim: PrayerAim) => void;
}

const DEFAULT_PRAYER = PRAYER_TYPES[0] as PrayerType;
const NO_INSET = { top: 0, bottom: 0, left: 0, right: 0 };

const Worship: React.FC<WorshipProps> = ({ game, sky, season, now, initialTree, onOpenVows, onRitual }) => {
  const isResting = isMourning(game.state, now.getTime());
  const [chosen, setPrayer] = useState(DEFAULT_PRAYER);
  // 忌中のあいだは、偲ぶ祈りだけにする
  const prayer = isResting ? REMEMBRANCE : chosen;
  const [isQuiet, setIsQuiet] = useState(false);
  const [duration, setDuration] = useState(DEFAULT_PRAYER.duration);
  const [isPicking, setIsPicking] = useState(false);
  const isTended = hasPrayedOn(game.state, now.getTime());
  // 何も選ばなければ、前と同じものにする
  const [usual] = useState(() => (initialTree ? {} : getUsualAim(game.state, now.getTime())));
  const [treeId, setTreeId] = useState(() => initialTree ?? usual.treeId ?? listTrees(game.state)[0] ?? null);
  const [giftId, setGiftId] = useState<DayGiftId | null>(usual.giftId ?? null);
  const aim: PrayerAim = giftId ? { giftId } : treeId ? { treeId } : {};
  const gifts = listTodaysGifts(game.state, now.getTime());
  const { question, source } = getTodaysQuestion(game.state, prayer.id, season, now.getTime());
  const festival = getOwnFestival(game.state, now.getTime());

  // いま植えると育つ品種を、若木の姿で見せる。枝ぶりは日ごとの見本で、授かる木とは違う
  const getSample = (type: PrayerType) =>
    toTreeId({
      species: type.partId.split('-')[0] as TreeSpecies,
      variety: getVarietyFor(getSky('auto', now)),
      height: 3,
      seed: hash(`${type.id}/${dayKey(now.getTime())}`),
      growth: 1
    });
  const sample = getSample(prayer);
  const { containerRef, status } = usePrayerScene({
    partId: giftId ?? treeId ?? sample,
    isStanding: !giftId && treeId !== null,
    progress: !giftId && treeId ? 0 : 1,
    breath: 0.6, sky, season,
    inset: NO_INSET
  });

  const handleSelect = (next: PrayerType) => {
    setPrayer(next);
    setDuration(next.duration);
  };

  const handleStart = () => {
    if (game.state.settings.sound) {
      unlockSound();
      playBell();
    }
    if (isQuiet) game.startPrayer(prayer.id, duration, aim);
    else onRitual(prayer.id, question, aim);
  };

  const describeTree = (id: TreeId) => {
    if (isTended) return '今日の品はもう授かりました。祈りは年輪に残ります';
    const look = parseTree(id);
    const next = look && getNextTreeStage(look.growth);
    return next ? `あと${next.growth - look.growth}日祈ると、${getStageLabel(next, look.species)}に` : '祈った日ごとに、年輪が増えます';
  };

  const describeGift = (id: DayGiftId) => {
    if (isTended) return '今日の品はもう授かりました';
    const limit = STOCK_LIMITS[id];
    const owned = countOwned(game.state, id);
    return owned ? `いま${owned}つ${limit ? `。${limit}まで持てます` : ''}` : '祈り終えると、手もとに1つ';
  };

  return (
    <div className="worship page">
      <header className="worship-question">
        <p>{!isQuiet && source ? `${source}の問い` : prayer.title}</p>
        <h1><Phrase>{isQuiet ? prayer.message : question.text}</Phrase></h1>
      </header>

      <div className="worship-tree">
        <div ref={containerRef} className="worship-tree-scene">
          {status === 'error' && <PartThumb id={giftId ?? treeId ?? sample} size={220} />}
        </div>
        <div className="worship-tree-name">
          <p>
            <b>{giftId ? getPart(giftId).name : treeId ? getTreeLabel(game.state, treeId) : `${getPart(sample).name}を植える`}</b>
            <small>
              {giftId ? describeGift(giftId) : treeId ? describeTree(treeId) : `${VARIETY_HOURS[getVarietyFor(getSky('auto', now))]}に植えると、この品種に`}
            </small>
          </p>
          {!giftId && listTrees(game.state).length > 0 && (
            <button type="button" className="button button-small" onClick={() => setIsPicking(true)}>
              木を選ぶ
            </button>
          )}
        </div>
      </div>

      {!isTended && (
        <div className="worship-gifts" role="radiogroup" aria-label="今日授かるもの">
          {[null, ...gifts].map(id => (
            <label key={id ?? 'tree'}>
              <input
                type="radio"
                name="gift"
                className="visually-hidden"
                checked={id === giftId}
                onChange={() => setGiftId(id)}
              />
              <PartThumb id={id ?? treeId ?? sample} size={56} />
              <span>{id ? getPart(id).name : treeId ? '木を育てる' : '木を植える'}</span>
            </label>
          ))}
        </div>
      )}

      {!isResting && <div className="worship-types" role="radiogroup" aria-label="祈りの種類">
        {PRAYER_TYPES.map(type => (
          <label key={type.id} className="worship-type">
            <input
              type="radio"
              name="prayer"
              className="visually-hidden"
              checked={type.id === prayer.id}
              onChange={() => handleSelect(type)}
            />
            {!giftId && !treeId && <PartThumb id={getSample(type)} size={52} />}
            <span aria-label={giftId || treeId ? type.title : `${type.title}。${getPart(type.partId).name}を植える`}>{type.label}</span>
          </label>
        ))}
      </div>}

      {prayer.id === 'wishes' && game.state.vows.length > 0 && (
        <button type="button" className="worship-vows" onClick={onOpenVows}>
          掛けた絵馬を見る
        </button>
      )}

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
          <p className="worship-about">{festival ? `${festival.lead}。1〜2分` : isResting ? '水で清め、音を立てずに納めます。1〜2分' : '水で清め、息を届けて納めます。1〜2分'}</p>
        )}
        <button type="button" className="button button-primary" onClick={handleStart}>
          祈りを捧げる
        </button>
      </div>

      {isPicking && (
        <TreePicker
          state={game.state}
          now={now.getTime()}
          selected={treeId}
          sample={isTended ? null : sample}
          onSelect={id => {
            setTreeId(id);
            setIsPicking(false);
          }}
          onClose={() => setIsPicking(false)}
        />
      )}
    </div>
  );
};

export default Worship;
