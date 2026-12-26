import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Gesture } from '../../../constants/manner';
import { getRoomItem, listPlaceItems, ROOM_PLACES, toRoomPicture } from '../../../constants/room';
import { useMediaQuery } from '../../../hooks/useMediaQuery';
import { useRoomScene } from '../../../hooks/useRoomScene';
import { ShrineGame } from '../../../hooks/useShrineGame';
import { Avatar, RoomItemId, RoomPlace, Season, Sky } from '../../../types';
import { hasRenewed } from '../../../utils/matsuri';
import { tapLightly } from '../../../utils/native';
import { describeRoomNeed, getRoomChoice, hasRoomItem, listNewRoomItems, listRoomChoices } from '../../../utils/room';
import { playBow, playClap, playPlace, unlockSound } from '../../../utils/soundUtils';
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
    inset: isWide ? { top: 40, bottom: 40, left: 0, right: 400 } : { top: isShort ? 56 : 116, bottom: place ? (isShort ? 236 : 262) : isShort ? 128 : 150, left: 0, right: 0 },
    onTap: choosePlace,
    onStep: step => {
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
        {!place && <h1>{shrineName}</h1>}
      </header>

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
                  </button>
                );
              })}
            </div>
          </>
        ) : (
          <div className="room-actions">
            <button type="button" className="button button-primary" onClick={onPray}>
              {isResting ? '偲んで手を合わせる' : '祈って木を育てる'}
            </button>
            {avatar && status === 'ready' && (
              <button type="button" className="button" onClick={startPrayer} aria-busy={isPraying}>
                手を合わせる
              </button>
            )}
          </div>
        )}
      </section>
    </dialog>
  );
};

export default RoomView;
