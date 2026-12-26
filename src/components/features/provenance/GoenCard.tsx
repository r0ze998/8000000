import React from 'react';
import { getGoen, getGoenLevel, getGoenPartName, getNextGoenLevel, GOEN_LEVELS, toGoenPart } from '../../../constants/goen';
import { findGoenWear } from '../../../constants/wear';
import { ShrineGame } from '../../../hooks/useShrineGame';
import { GoenId, GoenPartId } from '../../../types';
import { formatDate } from '../../../utils/formatUtils';
import { listGoenVisits } from '../../../utils/shrineGame';
import Modal from '../../common/Modal';
import { PartThumb } from '../../common/PartList';
import './Card.css';

interface GoenCardProps {
  id: GoenId;
  game: ShrineGame;
  onPlace?: (id: GoenPartId) => void;
  onFind?: (id: GoenPartId) => void;
  /** 地図でその神社を開く */
  onOpenShrine: (id: string) => void;
  onClose: () => void;
}

/** ひとつの縁。結んだ社と、社の育ち方 */
const GoenCard: React.FC<GoenCardProps> = ({ id, game, onPlace, onFind, onOpenShrine, onClose }) => {
  const goen = getGoen(id);
  const visits = listGoenVisits(game.state.visits, id);
  const level = getGoenLevel(visits.length);
  const wear = findGoenWear(id);
  const next = getNextGoenLevel(visits.length);
  const partId = level ? toGoenPart(id, level) : null;
  const isEnshrined = game.state.islands.shrines.some(item => item.partId === partId);
  const isPlaced = isEnshrined || game.state.placed.some(item => item.partId === partId);

  return (
    <Modal title="ご縁" onClose={onClose}>
      <div className="card">
        <PartThumb id={partId ?? toGoenPart(id, 1)} size={210} />
        <h2>{level ? getGoenPartName(goen, level) : goen.name}</h2>
        <p className="card-note">{goen.note}</p>
        <ol className="card-levels">
          {GOEN_LEVELS.map(item => (
            <li key={item.level} className={level >= item.level ? 'done' : ''}>
              <b>{item.suffix}</b>
              {item.shrines}社
            </li>
          ))}
        </ol>
        <p>
          {next
            ? `あと${next.shrines - visits.length}社の参拝で「${next.suffix}」${level ? 'に育ちます' : 'を授かります'}`
            : `${visits.length}社とご縁を結びました`}
        </p>
        {wear && (
          <p className={`card-wear ${visits.length ? '' : 'away'}`}>
            <PartThumb id={`wear-${wear.id}`} size={52} />
            <span>
              <b>{wear.name}</b>
              {visits.length ? '分身の装いとして授かりました' : 'はじめての参拝で、分身の装いとして授かります'}
            </span>
          </p>
        )}
        {visits.length > 0 && (
          <ul className="card-visits">
            {visits.map(visit => (
              <li key={visit.id}>
                <button type="button" onClick={() => onOpenShrine(visit.shrineId)}>
                  <b>{visit.shrineName}</b>
                  <span>{formatDate(visit.timestamp)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {goen.origin && (
          <button type="button" className="card-link" onClick={() => onOpenShrine(goen.origin?.id as string)}>
            {goen.origin.name}を地図で見る
          </button>
        )}
        {partId &&
          (isPlaced
            ? onFind && (
                <button type="button" className="button button-primary" onClick={() => onFind(partId)}>{isEnshrined ? '小島' : '境内'}で見る</button>
              )
            : onPlace && (
                <button type="button" className="button button-primary" onClick={() => onPlace(partId)}>境内に置く</button>
              ))}
        <p className="card-small">ご縁は神社の名前から見分けています。社の姿は、{goen.origin ? `${goen.origin.name}などの造りにならった` : '村の鎮守をかたどった'}アプリの中の絵です。</p>
      </div>
    </Modal>
  );
};

export default GoenCard;
