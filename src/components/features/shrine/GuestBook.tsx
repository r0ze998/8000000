import React, { useState } from 'react';
import { getFind, toFindId } from '../../../constants/finds';
import { findGreatShrine } from '../../../constants/greatShrines';
import { FAMILIAR_DAYS, getGuestShrines, Guest, GUESTS } from '../../../constants/guests';
import { ShrineGame } from '../../../hooks/useShrineGame';
import { GameState, GuestId, PartId } from '../../../types';
import { formatDate } from '../../../utils/formatUtils';
import { GUEST_LINES } from '../../../constants/guestLines';
import { describeTime, getFavorite, getRecipe, isFamiliar } from '../../../utils/guests';
import Icon from '../../common/Icon';
import Modal from '../../common/Modal';
import { PartThumb } from '../../common/PartList';
import PhotoAlbum from './PhotoAlbum';
import './GuestBook.css';

export type GuestBookView = 'guests' | 'photos';

interface GuestBookProps {
  game: ShrineGame;
  /** いま境内にいる来客 */
  present: GuestId[];
  /** いまの時刻 */
  now: number;
  initialView?: GuestBookView;
  /** 手もとの部品を、境内に置きにいく */
  onPlace: (id: PartId) => void;
  onOpenShrine: (id: string) => void;
  onClose: () => void;
}

const SECTIONS = [
  { title: '里の生きもの', guests: GUESTS.filter(guest => !guest.feature) },
  { title: '神使', guests: GUESTS.filter(guest => guest.feature) }
];

interface RecipeViewProps {
  state: GameState;
  guest: Guest;
  now: number;
  isMet: boolean;
  onPlace: (id: PartId) => void;
}

/** 何をどう置くと来るか。まだ会っていない相手には、次にすることも添える */
const RecipeView: React.FC<RecipeViewProps> = ({ state, guest, now, isMet, onPlace }) => {
  const recipe = getRecipe(state, guest, now);
  if (!recipe) return null;
  const { parts, isReady, isNow } = recipe;
  const next = parts.find(({ isPlaced, owned }) => !isPlaced && owned);
  const isApart = !isReady && parts.every(({ isPlaced }) => isPlaced);
  const time = describeTime(guest);
  return (
    <div className="guest-recipe">
      <ul aria-label="来る置き方">
        {parts.map(({ partId, name, isPlaced, owned }, i) => (
          <li key={i}>
            {i > 0 && <i>隣に</i>}
            <span className={isPlaced ? 'placed' : ''}>
              <PartThumb id={partId} size={40} />
              {isPlaced && <Icon name="check" size={12} />}
            </span>
            <small>
              {name}
              <span className="visually-hidden">{isPlaced ? '。置いてあります' : owned ? '。手もとにあります' : ''}</span>
            </small>
          </li>
        ))}
        <li className="guest-recipe-time">{time}</li>
      </ul>
      {!isMet && (isReady || isApart || next) && (
        <div className="guest-recipe-next">
          <span>{isReady ? (isNow ? '場所は整っています。そのうち訪れます' : `場所は整っています。${time}、訪れます`) : isApart ? '隣どうしに置くと、訪れます' : '手もとにあります'}</span>
          {next && !isReady && (
            <button type="button" onClick={() => onPlace(next.owned as PartId)}>
              置く
            </button>
          )}
        </div>
      )}
    </div>
  );
};

/** なじみになると分かる、好きなもの。頼まれごとではないので、持っていないときは何もすすめない */
const FavoriteView: React.FC<Pick<RecipeViewProps, 'state' | 'onPlace'> & { id: GuestId }> = ({ state, id, onPlace }) => {
  const favorite = getFavorite(state, id);
  if (!favorite) return null;
  const { partId, name, isPlaced, owned } = favorite;
  return (
    <div className="guest-favorite">
      <PartThumb id={partId} size={40} />
      <p>
        <span>好きなもの: {name}</span>
        <small>隣にあると、とっておきのしぐさを見せます</small>
      </p>
      {owned && !isPlaced && (
        <button type="button" onClick={() => onPlace(owned)} aria-label={`${name}を置く`}>
          置く
        </button>
      )}
    </div>
  );
};

/** 来客の一覧。会っていないものは影絵と手がかりを見せる */
const GuestBook: React.FC<GuestBookProps> = ({ game, present, now, initialView = 'guests', onPlace, onOpenShrine, onClose }) => {
  const [view, setView] = useState(initialView);
  const { guests: records, visits, finds, photos } = game.state;
  const visited = new Set(visits.map(visit => findGreatShrine(visit.shrineId)?.id));

  const describe = ({ id, note, hint, feature }: Guest) => {
    const record = records[id];
    if (record) return note;
    // 置き方のある相手は、絵で見せる
    return feature ? hint : null;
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
          置いた物や季節、時刻に合わせて、境内に生きものが訪れます。祈った日は来客が増え、まだ会っていない相手が先に来ます。
          {FAMILIAR_DAYS}日会うとなじみになり、好きなものが分かります。留守の間に来た相手は、跡を残していくことがあります。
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
                      {describe(guest) && <p>{describe(guest)}</p>}
                      <RecipeView state={game.state} guest={guest} now={now} isMet={Boolean(record)} onPlace={onPlace} />
                      {isFamiliar(record) && <p>{GUEST_LINES[guest.id].close}</p>}
                      <FavoriteView state={game.state} id={guest.id} onPlace={onPlace} />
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
