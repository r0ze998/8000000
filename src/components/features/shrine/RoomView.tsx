import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Gesture } from '../../../constants/manner';
import { getRoomItem, listPlaceItems, ROOM_PLACES, toRoomPicture } from '../../../constants/room';
import { useMediaQuery } from '../../../hooks/useMediaQuery';
import { GLOW_SECONDS, useRoomScene } from '../../../hooks/useRoomScene';
import { ShrineGame } from '../../../hooks/useShrineGame';
import { Avatar, RoomItemId, RoomPlace, Season, Sky } from '../../../types';
import { hasRenewed } from '../../../utils/matsuri';
import { tapFirmly, tapLightly, touchSoftly } from '../../../utils/native';
import { describeRoomNeed, getRoomChoice, getRoomProgress, hasRoomItem, listNewRoomItems, listRoomChoices } from '../../../utils/room';
import { hasPrayedOn } from '../../../utils/shrineGame';
import { playAfterglow, playBow, playClap, playPlace, unlockSound } from '../../../utils/soundUtils';
import Icon from '../../common/Icon';
import { PartThumb } from '../../common/PartList';
import './RoomView.css';

interface RoomViewProps {
  game: ShrineGame;
  shrineName: string;
  avatar: Avatar | null;
  isTraveling: boolean;
  gestures: Gesture[];
  /** 境内が大きく育ったあとの、朱と金の造り */
  isGrand: boolean;
  /** 忌中のあいだ。御扉の前に白い紙を貼る */
  isResting: boolean;
  sky: Sky;
  season: Season;
  /** 祈るの画面へ */
  onPray: () => void;
  onClose: () => void;
}

/** 社の中。御扉の前を、届いた品でしつらえる */
const RoomView: React.FC<RoomViewProps> = ({ game, shrineName, avatar, isTraveling, gestures, isGrand, isResting, sky, season, onPray, onClose }) => {
  const { state } = game;
  const { sound } = state.settings;
  const dialogRef = useRef<HTMLDialogElement>(null);
  const trayRef = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<RoomPlace | null>(null);
  /** 手を合わせ終えたあとの、光が残っている間。0 なら出さない */
  const [afterglow, setAfterglow] = useState(0);
  /** 開いてからも、届いたばかりの印を残す */
  const [fresh] = useState(() => listNewRoomItems(state).map(({ id }) => id));
  const isWide = useMediaQuery('(min-width: 900px)');
  const isShort = useMediaQuery('(max-height: 640px)');
  const items = useMemo(() => listRoomChoices(state), [state]);
  const itemsKey = items.map(({ id }) => id).join();
  // 品が替わったときだけ、立体を組み直す
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const shownItems = useMemo(() => items, [itemsKey]);
  const unseen = listNewRoomItems(state);

  const { seeRoomItems } = game;
  const choosePlace = useCallback(
    (next: RoomPlace | null) => {
      setPlace(next);
      if (next) seeRoomItems(next);
    },
    [seeRoomItems]
  );

  const { containerRef, status, isPraying, startPrayer } = useRoomScene({
    isGrand,
    isResting,
    isRenewed: hasRenewed(state, Date.now()),
    items: shownItems,
    place,
    avatar,
    isTraveling,
    gestures,
    sky,
    season,
    inset: isWide ? { top: 40, bottom: 40, left: 0, right: 400 } : { top: isShort ? 56 : 116, bottom: place ? (isShort ? 240 : 272) : isShort ? 128 : 150, left: 0, right: 0 },
    onTap: choosePlace,
    onGlow: () => {
      setAfterglow(value => value + 1);
      touchSoftly();
      if (sound && !isResting) playAfterglow();
    },
    onStep: step => {
      if (step === 'clap') setTimeout(tapFirmly, 270);
      else touchSoftly();
      if (!sound) return;
      unlockSound();
      if (step === 'clap') setTimeout(playClap, 270);
      if (step === 'bow') playBow();
    }
  });

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  useEffect(() => {
    trayRef.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [place]);

  useEffect(() => {
    if (!afterglow) return undefined;
    const timer = setTimeout(() => setAfterglow(0), GLOW_SECONDS * 1000);
    return () => clearTimeout(timer);
  }, [afterglow]);

  /** しつらえの途中でも、閉じてから手を合わせる */
  const pray = () => {
    choosePlace(null);
    setAfterglow(0);
    // 音は、押した操作の中で用意しておく
    if (sound) unlockSound();
    startPrayer();
  };

  const chosen = place && getRoomChoice(state, place);
  const arrange = (id: RoomItemId | null) => {
    if (!place) return;
    game.arrangeRoom(place, id);
    if (sound) {
      unlockSound();
      playPlace();
    }
    tapLightly();
  };

  return (
    <dialog
      ref={dialogRef}
      className={`room-view ${status}`}
      aria-label="社の中"
      onCancel={event => {
        event.preventDefault();
        if (place) choosePlace(null);
        else onClose();
      }}
    >
      <div ref={containerRef} className="room-stage" />
      {status === 'error' && <p className="room-error">この端末では、社の中を立体で表示できません</p>}
      <header className="room-head">
        <button type="button" onClick={onClose}>
          <Icon name="chevron" size={20} />
          境内へ戻る
        </button>
        {!place ? <h1>{shrineName}</h1> : avatar && status === 'ready' && (
          <button type="button" className="room-pray" onClick={pray}>
            <Icon name="pray" size={20} />
            分身が拝む
          </button>
        )}
      </header>
      {afterglow > 0 && (
        <div key={afterglow} className={`room-afterglow ${isResting ? 'quiet' : ''}`} style={{ animationDuration: `${GLOW_SECONDS}s` }} role="status">
          <p>{isResting ? '静かに、手を合わせました' : '祈りが、届きました'}</p>
        </div>
      )}

      <section className="room-panel" aria-label="しつらえ">
        <div className="room-places" role="group" aria-label="しつらえる所">
          {ROOM_PLACES.map(({ id, name }) => (
            <button
              key={id}
              type="button"
              className={unseen.some(item => item.place === id) ? 'new' : ''}
              aria-pressed={place === id}
              onClick={() => choosePlace(place === id ? null : id)}
            >
              {name}
            </button>
          ))}
        </div>
        {place ? (
          <>
            <div className="room-note" role="status">
              <p>
                <b>{chosen ? getRoomItem(chosen).name : '何も置いていません'}</b>
                {chosen ? getRoomItem(chosen).note : '下から選んで置けます'}
              </p>
              {chosen && place !== 'wall' && (
                <button type="button" className="button button-small" onClick={() => arrange(null)}>
                  片付ける
                </button>
              )}
              <button type="button" className="button button-small room-close" onClick={() => choosePlace(null)}>
                <Icon name="close" size={16} />
                閉じる
              </button>
            </div>
            <div key={place} ref={trayRef} className="room-tray">
              {listPlaceItems(place).map(item => {
                const isOwned = hasRoomItem(state, item);
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`${isOwned ? '' : 'locked'} ${fresh.includes(item.id) ? 'new' : ''}`}
                    aria-pressed={chosen === item.id}
                    disabled={!isOwned}
                    onClick={() => arrange(item.id)}
                  >
                    <PartThumb id={toRoomPicture(item.id)} size={isShort ? 52 : 68} />
                    <span>
                      <b>{item.name}</b>
                      {!isOwned && <small>{describeRoomNeed(state, item)}</small>}
                    </span>
                    {!isOwned && (
                      <span className="room-progress" aria-hidden="true">
                        <i style={{ transform: `scaleX(${getRoomProgress(state, item)})` }} />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </>
        ) : (
          <div className="room-actions">
            <button type="button" className="button button-primary" onClick={onPray}>
              {isResting ? '偲んで手を合わせる' : hasPrayedOn(state, Date.now()) ? 'もう一度、手を合わせる' : '今日、手を合わせる'}
            </button>
            {avatar && status === 'ready' && (
              <button type="button" className="button" onClick={pray} aria-busy={isPraying}>
                分身が拝む
              </button>
            )}
          </div>
        )}
      </section>
    </dialog>
  );
};

export default RoomView;
