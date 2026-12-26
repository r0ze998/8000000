import React, { useState } from 'react';
import { getFind, toFindId } from '../../../constants/finds';
import { findGreatShrine } from '../../../constants/greatShrines';
import { FAMILIAR_DAYS, getGuestShrines, Guest, GUESTS } from '../../../constants/guests';
import { ShrineGame } from '../../../hooks/useShrineGame';
import { GuestId } from '../../../types';
import { formatDate } from '../../../utils/formatUtils';
import { isFamiliar } from '../../../utils/guests';
import Modal from '../../common/Modal';
import { PartThumb } from '../../common/PartList';
import PhotoAlbum from './PhotoAlbum';
import './GuestBook.css';

export type GuestBookView = 'guests' | 'photos';

interface GuestBookProps {
  game: ShrineGame;
  /** いま境内にいる来客 */
  present: GuestId[];
  initialView?: GuestBookView;
  onOpenShrine: (id: string) => void;
  onClose: () => void;
}

const SECTIONS = [
  { title: '里の生きもの', guests: GUESTS.filter(guest => !guest.feature) },
  { title: '神使', guests: GUESTS.filter(guest => guest.feature) }
];

/** 来客の一覧。会っていないものは影絵と手がかりを見せる */
const GuestBook: React.FC<GuestBookProps> = ({ game, present, initialView = 'guests', onOpenShrine, onClose }) => {
  const [view, setView] = useState(initialView);
  const { guests: records, visits, finds, photos } = game.state;
  const visited = new Set(visits.map(visit => findGreatShrine(visit.shrineId)?.id));

  const describe = ({ id, note, hint }: Guest) => {
    const record = records[id];
    if (!record) return hint;
    return note;
  };

  return (
    <Modal title="来客帳" onClose={onClose}>
      <div className="guest-book">
        <h2>来客帳</h2>
        <div className="guest-book-tabs" role="group" aria-label="来客帳の中身">
          <button type="button" aria-pressed={view === 'guests'} onClick={() => setView('guests')}>来客</button>
          <button type="button" aria-pressed={view === 'photos'} onClick={() => setView('photos')}>写真 {photos.length || ''}</button>
        </div>
        {view === 'photos' && <PhotoAlbum game={game} />}
        {view === 'guests' && <>
        <p>
          置いた物や季節、時刻に合わせて、境内に生きものが訪れます。祈った日は、来客が増えます。
          {FAMILIAR_DAYS}日会うと、なじみになります。留守の間に来た相手は、跡を残していくことがあります。
        </p>
        {SECTIONS.map(section => (
          <section key={section.title}>
            <h3>
              {section.title}
              <span>{section.guests.filter(guest => records[guest.id]).length} / {section.guests.length}</span>
            </h3>
            <ul>
              {section.guests.map(guest => {
                const record = records[guest.id];
                // 日枝神社のように、同じ名前の社は1つだけ出す
                const shrines = getGuestShrines(guest.id).filter((shrine, i, all) => all.findIndex(({ name }) => name === shrine.name) === i);
                const isWaiting = shrines.length > 0 && !shrines.some(shrine => visited.has(shrine.id));
                return (
                  <li key={guest.id} className={record ? 'met' : ''}>
                    <PartThumb id={guest.id} size={64} />
                    <div>
                      <b>
                        {record ? guest.name : 'まだ会っていません'}
                        {present.includes(guest.id) && <em>来ています</em>}
                        {isFamiliar(record) && <em>なじみ</em>}
                      </b>
                      <p>{describe(guest)}</p>
                      {record && <small>{formatDate(record.first)}に出会う・これまで{record.days}日</small>}
                      {finds[guest.id] && (
                        <div className="guest-book-find">
                          <PartThumb id={toFindId(guest.id)} size={28} />
                          <span>拾ったもの: {getFind(guest.id).name}</span>
                        </div>
                      )}
                      {isWaiting && (
                        <div className="guest-book-shrines">
                          {shrines.slice(0, 3).map(shrine => (
                            <button key={shrine.id} type="button" onClick={() => onOpenShrine(shrine.id)}>
                              {shrine.name}
                            </button>
                          ))}
                          {shrines.length > 3 && <span>など{getGuestShrines(guest.id).length}社</span>}
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
        </>}
      </div>
    </Modal>
  );
};

export default GuestBook;
