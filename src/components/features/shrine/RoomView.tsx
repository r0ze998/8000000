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
import { playAfterglow, playBow, playClap, playPlace, unlockSound } from '../../../utils/soundUtils';
import Icon from '../../common/Icon';
import { PartThumb } from '../../common/PartList';
import '../../common/Sheet.css';
import './RoomView.css';

interface RoomViewProps {
  game: ShrineGame;
  avatar: Avatar | null;
  isTraveling: boolean;
  gestures: Gesture[];
  /** 境内が大きく育ったあとの、朱と金の造り */
  isGrand: boolean;
  /** 忌中のあいだ。御扉の前に白い紙を貼る */
  isResting: boolean;
  sky: Sky;
  season: Season;
  onClose: () => void;
}

/** 社の中。御扉の前を、届いた品でしつらえる */
const RoomView: React.FC<RoomViewProps> = ({ game, avatar, isTraveling, gestures, isGrand, isResting, sky, season, onClose }) => {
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
    inset: isWide ? { top: 40, bottom: 40, left: 0, right: 400 } : { top: isShort ? 56 : 84, bottom: place ? (isShort ? 228 : 270) : isShort ? 72 : 96, left: 0, right: 0 },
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

  /** まだ見ていない品のある所から開く */
  const openTray = () => choosePlace(unseen[0]?.place ?? 'offering');
  const order = ROOM_PLACES.findIndex(({ id }) => id === place);
  const turn = (step: number) => choosePlace((ROOM_PLACES[(order + step + ROOM_PLACES.length) % ROOM_PLACES.length] as (typeof ROOM_PLACES)[number]).id);
  // 手もとの品と、次に届く1つだけを並べる
  const owned = place ? listPlaceItems(place).filter(item => hasRoomItem(state, item)) : [];
  const [coming] = place ? listPlaceItems(place).filter(item => !hasRoomItem(state, item)).sort((a, b) => getRoomProgress(state, b) - getRoomProgress(state, a)) : [];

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
      </header>
      {afterglow > 0 && (
        <div key={afterglow} className={`room-afterglow ${isResting ? 'quiet' : ''}`} style={{ animationDuration: `${GLOW_SECONDS}s` }} role="status">
          <p>{isResting ? '静かに、手を合わせました' : '祈りが、届きました'}</p>
        </div>
      )}

      {place ? (
        <section className="room-panel sheet" aria-label="しつらえ">
          <div className="sheet-head">
            <button type="button" className="sheet-turn" aria-label="前の所" onClick={() => turn(-1)}>
              <Icon name="chevron" size={20} />
            </button>
            <h2 role="status">{ROOM_PLACES[order]?.name}</h2>
            <button type="button" className={`sheet-turn next ${unseen.length ? 'new' : ''}`} aria-label={unseen.length ? '次の所。新しい品があります' : '次の所'} onClick={() => turn(1)}>
              <Icon name="chevron" size={20} />
            </button>
            <button type="button" className="sheet-close" onClick={() => choosePlace(null)}>
              おわる
            </button>
          </div>
          <div key={place} ref={trayRef} className="room-tray">
            {owned.map(item => (
              <button
                key={item.id}
                type="button"
                className={fresh.includes(item.id) ? 'new' : ''}
                aria-pressed={chosen === item.id}
                onClick={() => arrange(item.id)}
              >
                <PartThumb id={toRoomPicture(item.id)} size={isShort ? 48 : 64} />
                <b>{item.name}</b>
              </button>
            ))}
            {place !== 'wall' && (
              <button type="button" aria-pressed={!chosen} onClick={() => arrange(null)}>
                <span className="room-none" style={{ height: isShort ? 48 : 64 }}>
                  <Icon name="minus" size={24} />
                </span>
                <b>置かない</b>
              </button>
            )}
            {coming && (
              <div className="room-coming">
                <PartThumb id={toRoomPicture(coming.id)} size={isShort ? 48 : 64} />
                <p>
                  <b>{coming.name}</b>
                  {describeRoomNeed(state, coming)}
                </p>
              </div>
            )}
          </div>
          <p className="room-note" role="status">{chosen ? getRoomItem(chosen).note : '何も置いていません'}</p>
        </section>
      ) : (
        <div className="room-doors">
          <button type="button" className={unseen.length ? 'new' : ''} onClick={openTray}>
            <Icon name="decorate" size={22} />
            しつらえる
          </button>
          {avatar && status === 'ready' && (
            <button type="button" onClick={pray} aria-busy={isPraying}>
              <Icon name="pray" size={22} />
              分身が拝む
            </button>
          )}
        </div>
      )}
    </dialog>
  );
};

export default RoomView;
