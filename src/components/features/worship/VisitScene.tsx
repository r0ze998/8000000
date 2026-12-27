import React, { useCallback, useEffect, useRef, useState } from 'react';
import { findGoen, toGoenPart } from '../../../constants/goen';
import { findGreatShrine, toYashiroId } from '../../../constants/greatShrines';
import { Gesture, nameGestures } from '../../../constants/manner';
import { isMemorialShrine } from '../../../constants/memorialShrines';
import { useVisitScene } from '../../../hooks/useVisitScene';
import { Avatar, GameState, Season, Sky, VisitRecord } from '../../../types';
import { getOwnGestures } from '../../../utils/mourning';
import { tapFirmly, touchSoftly } from '../../../utils/native';
import { playBow, playClap } from '../../../utils/soundUtils';
import Backdrop from '../../common/Backdrop';
import './VisitScene.css';

interface VisitSceneProps {
  visit: VisitRecord;
  avatar: Avatar;
  state: GameState;
  sky: Sky;
  season: Season;
  moon: React.ComponentProps<typeof Backdrop>['moon'];
  onEnd: () => void;
}

const FADE_MS = 350;

/** 参拝した社の前で、分身が手を合わせる短い場面。画面にふれると先へ進む */
const VisitScene: React.FC<VisitSceneProps> = ({ visit, avatar, state, sky, season, moon, onEnd }) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [isLeaving, setIsLeaving] = useState(false);
  const [isDone, setIsDone] = useState(false);
  const { sound } = state.settings;
  const isMemorial = isMemorialShrine(visit.shrineName);
  const great = isMemorial ? null : findGreatShrine(visit.shrineId);
  const goen = isMemorial ? null : findGoen(visit.shrineName);
  // 出雲大社の四拍手のように、その社の作法に合わせる
  const [gestures] = useState(() => getOwnGestures(state, visit, Date.now()));

  const leave = useCallback(() => setIsLeaving(true), []);
  const handleStep = (step: Gesture | 'done') => {
    if (step === 'done') setIsDone(true);
    if (step === 'clap') setTimeout(tapFirmly, 270);
    else touchSoftly();
    if (!sound) return;
    if (step === 'clap') setTimeout(playClap, 270);
    if (step === 'bow') playBow();
  };
  const { containerRef, isReady } = useVisitScene({
    avatar,
    partId: great ? toYashiroId(great) : goen ? toGoenPart(goen.id, 3) : null,
    gestures,
    isFestive: !isMemorial,
    sky,
    season,
    onStep: handleStep,
    onEnd: leave
  });

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  useEffect(() => {
    if (!isLeaving) return undefined;
    const timer = setTimeout(onEnd, FADE_MS);
    return () => clearTimeout(timer);
  }, [isLeaving, onEnd]);

  return (
    <dialog
      ref={dialogRef}
      className={`visit-scene ${isReady ? 'ready' : ''} ${isLeaving ? 'leaving' : ''}`}
      aria-label={`${visit.shrineName}に参拝`}
      onCancel={event => {
        event.preventDefault();
        leave();
      }}
      onClick={leave}
    >
      <Backdrop moon={moon} />
      <div ref={containerRef} className="visit-scene-stage" />
      <header>
        <p>{isDone ? '納めました' : nameGestures(gestures)}</p>
        <h1>{visit.shrineName}</h1>
      </header>
      <button type="button" className="button button-small">先へ進む</button>
    </dialog>
  );
};

export default VisitScene;
