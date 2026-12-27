import React from 'react';
import { toAvatarPicture } from '../../../constants/avatar';
import { getGuest, GUESTS } from '../../../constants/guests';
import { ISLANDS, toIslandPicture } from '../../../constants/islands';
import { toRoomPicture } from '../../../constants/room';
import { PictureId } from '../../../hooks/usePartThumbnails';
import { Avatar, GameState, GuestId } from '../../../types';
import { listOpenIslands } from '../../../utils/islands';
import { countRewardedShrines } from '../../../utils/shrineGame';
import Modal from '../../common/Modal';
import { PartThumb } from '../../common/PartList';
import './PrecinctGuide.css';

interface PrecinctGuideProps {
  state: GameState;
  avatar: Avatar | null;
  guests: Array<{ id: GuestId; isNew: boolean }>;
  /** 社の中に届いた、まだ見ていない品の数 */
  newItems: number;
  onAvatar: () => void;
  onGuest: (id: GuestId) => void;
  onRoom: () => void;
  onIslands: () => void;
  onVows: () => void;
  onGuestBook: () => void;
  onClose: () => void;
}

/** 境内の案内図。島に触れても行ける所を、1か所にまとめる */
const PrecinctGuide: React.FC<PrecinctGuideProps> = ({
  state, avatar, guests, newItems, onAvatar, onGuest, onRoom, onIslands, onVows, onGuestBook, onClose
}) => {
  const places: Array<{ picture: PictureId; name: string; note: string; isNew?: boolean; onOpen: () => void }> = [
    { picture: toRoomPicture('candle'), name: '社の中', note: newItems ? `${newItems}つ届いています` : 'しつらえを整える', isNew: newItems > 0, onOpen: onRoom },
    ...(countRewardedShrines(state) > 0
      ? [{ picture: toIslandPicture('hana'), name: '小島', note: `渡れる島 ${listOpenIslands(state).length} / ${ISLANDS.length}`, onOpen: onIslands }]
      : []),
    { picture: 'ema-1', name: '絵馬', note: state.vows.length ? `掛けた願い ${state.vows.length}` : '願いを書いて掛ける', onOpen: onVows },
    { picture: 'guest-cat', name: '来客帳', note: `会った相手 ${Object.keys(state.guests).length} / ${GUESTS.length}`, onOpen: onGuestBook }
  ];
  const go = (open: () => void) => () => {
    onClose();
    open();
  };

  return (
    <Modal title="境内案内" onClose={onClose}>
      <div className="precinct">
        <h2>境内案内</h2>
        <ul className="precinct-places">
          {places.map(({ picture, name, note, isNew, onOpen }) => (
            <li key={name}>
              <button type="button" className={isNew ? 'new' : ''} onClick={go(onOpen)}>
                <PartThumb id={picture} size={64} />
                <b>{name}</b>
                <small>{note}</small>
              </button>
            </li>
          ))}
        </ul>
        {(avatar || guests.length > 0) && (
          <>
            <h3>いま境内にいます</h3>
            <ul className="precinct-guests">
              {avatar && (
                <li>
                  <button type="button" aria-label="分身に近づく" onClick={go(onAvatar)}>
                    <PartThumb id={toAvatarPicture(avatar)} size={48} />
                    分身
                  </button>
                </li>
              )}
              {guests.map(({ id, isNew }) => (
                <li key={id}>
                  <button type="button" className={isNew ? 'new' : ''} aria-label={`${getGuest(id).name}に近づく`} onClick={go(() => onGuest(id))}>
                    <PartThumb id={id} size={48} />
                    {getGuest(id).name}
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </Modal>
  );
};

export default PrecinctGuide;
