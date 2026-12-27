import React, { useEffect, useMemo, useState } from 'react';
import { getShownAvatar } from '../../../utils/wear';
import { getKami } from '../../../constants/kami';
import { findPrayerType, PrayerType } from '../../../constants/prayerTypes';
import { getPart } from '../../../constants/shrineParts';
import { isTreeId } from '../../../constants/trees';
import { useMediaQuery } from '../../../hooks/useMediaQuery';
import { BreathPhase, usePrayerClock } from '../../../hooks/usePrayerClock';
import { usePrayerScene } from '../../../hooks/usePrayerScene';
import { useWakeLock } from '../../../hooks/useWakeLock';
import { ActivePrayer, GameState, Season, Sky } from '../../../types';
import { formatTime } from '../../../utils/formatUtils';
import { isMourning } from '../../../utils/mourning';
import { getQuietTree, getTreeLabel } from '../../../utils/shrineGame';
import { describeReading, getTale } from '../../../utils/ujigami';
import './PrayerSession.css';

const BREATH_TEXT: Record<BreathPhase, string> = { inhale: '息を吸って', exhale: '息を吐いて' };

interface PrayerSessionProps {
  prayer: ActivePrayer;
  state: GameState;
  sky: Sky;
  season: Season;
  onFinish: () => void;
  onCancel: () => void;
}

const PrayerSession: React.FC<PrayerSessionProps> = ({ prayer, state, sky, season, onFinish, onCancel }) => {
  const type = findPrayerType(prayer.prayerType) as PrayerType;
  const { remaining, progress, phase, breath } = usePrayerClock(prayer);
  // 祈りの間に境内は変わらないので、始めに一度だけ決める
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const partId = useMemo(() => prayer.giftId ?? getQuietTree(state, prayer), [prayer]);
  const known = prayer.treeId;
  const [isResting] = useState(() => isMourning(state, Date.now()));
  const ujigami = isResting ? null : state.ujigami;
  const kami = ujigami && getKami(ujigami.kamiId);
  const reading = ujigami && describeReading(ujigami.kamiName, ujigami.kamiId);
  // 息が落ちついた、なかばを過ぎたころに現れる
  const isKamiShown = kami !== null && progress >= 0.5;
  const isWide = useMediaQuery('(min-width: 900px)');
  useWakeLock();

  useEffect(() => {
    if (remaining === 0) onFinish();
  }, [remaining, onFinish]);

  const { containerRef } = usePrayerScene({
    // 育てる木は、祈りの終わりが近づくと、いまの姿から次の姿へ伸びる
    partId: known && progress < 0.9 ? known : partId,
    isStanding: known !== undefined,
    progress: known && progress >= 0.9 ? 0 : progress,
    breath,
    kamiId: ujigami?.kamiId,
    isKamiShown,
    avatar: getShownAvatar(state),
    avatarAct: 'seated',
    sky,
    season,
    inset: { top: isWide ? 150 : 190, bottom: isWide ? 190 : 210, left: 0, right: 0 }
  });

  return (
    <div className="prayer-session">
      <div ref={containerRef} className="prayer-session-scene" />
      <div className="prayer-session-head">
        {ujigami && kami && isKamiShown ? (
          <div key="kami" className="prayer-session-kami" role="status">
            <h1>
              {ujigami.kamiName}
              {reading && <small>{reading}</small>}
            </h1>
            <p>{getTale(kami, state.prayers.length)}</p>
          </div>
        ) : (
          <>
            <h1>{type.title}</h1>
            <p>{type.message}</p>
          </>
        )}
      </div>
      <div className="prayer-session-foot">
        <p className="prayer-session-breath">{BREATH_TEXT[phase]}</p>
        <p className="prayer-session-time" role="timer" aria-label="残り時間">
          {formatTime(remaining)}
        </p>
        <button type="button" className="button button-small" onClick={onCancel}>
          {known ? '祈りをやめる' : prayer.giftId ? `${getPart(prayer.giftId).name}を授からずにやめる` : `${partId && isTreeId(partId) ? getTreeLabel(state, partId) : '木'}を植えずにやめる`}
        </button>
      </div>
    </div>
  );
};

export default PrayerSession;
