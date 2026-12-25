import React, { useState } from 'react';
import { getPart } from '../../../constants/shrineParts';
import { TREE_NAME_LENGTH, WORD_LENGTH } from '../../../constants/questions';
import { PRAYER_TYPES } from '../../../constants/prayerTypes';
import { ShrineGame } from '../../../hooks/useShrineGame';
import { PrayerRecord, TreeId } from '../../../types';
import { formatMoment } from '../../../utils/formatUtils';
import { findTreePrayers } from '../../../utils/shrineGame';
import Icon from '../../common/Icon';
import Modal from '../../common/Modal';
import { PartThumb } from '../../common/PartList';
import TextForm from '../../common/TextForm';
import './Card.css';

interface TreeCardProps {
  id: TreeId;
  game: ShrineGame;
  /** 手もとにあるときだけ出す */
  onPlace?: (id: TreeId) => void;
  /** 境内にあるときだけ出す */
  onFind?: (id: TreeId) => void;
  onClose: () => void;
}

/** 1本の木の来歴。いつ、何を祈って育ったか */
const TreeCard: React.FC<TreeCardProps> = ({ id, game, onPlace, onFind, onClose }) => {
  const { state } = game;
  const { name: variety, description } = getPart(id);
  const name = state.treeNames[id];
  const prayers = findTreePrayers(state, id);
  const isPlaced = state.placed.some(item => item.partId === id);
  const isOwned = isPlaced || (state.inventory[id] ?? 0) > 0;
  const [isNaming, setIsNaming] = useState(false);

  return (
    <Modal title="木の来歴" onClose={onClose}>
      <div className="card">
        <PartThumb id={id} size={210} />
        {isNaming ? (
          <TextForm
            label="木の名前"
            initial={name ?? ''}
            maxLength={TREE_NAME_LENGTH}
            onSave={value => {
              game.nameTree(id, value);
              setIsNaming(false);
            }}
          />
        ) : (
          <>
            <h2>{name ?? variety}</h2>
            <p className="card-note">{name ? variety : description}</p>
            {isOwned && (
              <button type="button" className="card-link" onClick={() => setIsNaming(true)}>
                <Icon name="edit" size={16} />
                {name ? '名前を変える' : '名前をつける'}
              </button>
            )}
          </>
        )}

        {prayers.length > 1 && <p className="card-note">{prayers.length}つの祈りが、1本に寄り合った木</p>}
        <ul className="card-prayers">
          {prayers.map(prayer => (
            <PrayerNote key={prayer.id} prayer={prayer} onWrite={word => game.writeWord(prayer.id, word)} />
          ))}
        </ul>
        {!prayers.length && <p className="card-note">いつの祈りで育ったかは、記録が残っていません</p>}

        {isPlaced
          ? onFind && (
              <button type="button" className="button button-primary" onClick={() => onFind(id)}>境内で見る</button>
            )
          : isOwned && onPlace && (
              <button type="button" className="button button-primary" onClick={() => onPlace(id)}>境内に置く</button>
            )}
      </div>
    </Modal>
  );
};

const PrayerNote: React.FC<{ prayer: PrayerRecord; onWrite: (word: string) => void }> = ({ prayer, onWrite }) => {
  const [isWriting, setIsWriting] = useState(false);
  const { word, question, prayerType, shrineName, timestamp, duration } = prayer;
  const title = PRAYER_TYPES.find(type => type.id === prayerType)?.title;

  return (
    <li>
      <p>
        {formatMoment(timestamp)}、{shrineName ? `${shrineName}へ` : ''}
        {title}
        {!question && duration >= 60 && `を${Math.round(duration / 60)}分`}
      </p>
      {question && <p className="card-question">{question}</p>}
      {isWriting ? (
        <TextForm
          label="ひとこと"
          initial={word ?? ''}
          maxLength={WORD_LENGTH}
          onSave={value => {
            onWrite(value);
            setIsWriting(false);
          }}
        />
      ) : (
        <>
          {word && <p className="card-word">{word}</p>}
          <button type="button" className="card-link" onClick={() => setIsWriting(true)}>
            {word ? '書き直す' : 'ひとこと残す'}
          </button>
        </>
      )}
    </li>
  );
};

export default TreeCard;
