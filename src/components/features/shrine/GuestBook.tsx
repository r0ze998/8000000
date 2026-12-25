import React from 'react';
import { findGreatShrine } from '../../../constants/greatShrines';
import { FAMILIAR_DAYS, getGuestShrines, Guest, GUESTS } from '../../../constants/guests';
import { ShrineGame } from '../../../hooks/useShrineGame';
import { GuestId } from '../../../types';
import { formatDate } from '../../../utils/formatUtils';
import { isFamiliar } from '../../../utils/guests';
import Modal from '../../common/Modal';
import { PartThumb } from '../../common/PartList';
import './GuestBook.css';

interface GuestBookProps {
  game: ShrineGame;
  /** いま境内にいる来客 */
  present: GuestId[];
  onOpenShrine: (id: string) => void;
  onClose: () => void;
}

const SECTIONS = [
  { title: '里の生きもの', guests: GUESTS.filter(guest => !guest.feature) },
  { title: '神使', guests: GUESTS.filter(guest => guest.feature) }
];

/** 来客の一覧。会っていないものは影絵と手がかりを見せる */
const GuestBook: React.FC<GuestBookProps> = ({ game, present, onOpenShrine, onClose }) => {
  const { guests: records, visits } = game.state;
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
        <p>
          置いた物や季節、時刻に合わせて、境内に生きものが訪れます。祈った日は、来客が増えます。
          {FAMILIAR_DAYS}日会うと、なじみになります。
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
      </div>
    </Modal>
  );
};

export default GuestBook;
