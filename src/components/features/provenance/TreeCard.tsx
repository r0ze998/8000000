import React, { useMemo, useState } from 'react';
import { getPart } from '../../../constants/shrineParts';
import { TREE_NAME_LENGTH, WORD_LENGTH } from '../../../constants/questions';
import { findPrayerType } from '../../../constants/prayerTypes';
import { getNextTreeStage, getStageLabel, getTreeStage, parseTree, TreeLook } from '../../../constants/trees';
import { ShrineGame } from '../../../hooks/useShrineGame';
import { PrayerRecord, TreeId } from '../../../types';
import { formatMoment } from '../../../utils/formatUtils';
import { findTreePrayers } from '../../../utils/shrineGame';
import Icon from '../../common/Icon';
import Modal from '../../common/Modal';
import { PartThumb } from '../../common/PartList';
import TextForm from '../../common/TextForm';
import ShareModal from '../share/ShareModal';
import TreeRings from './TreeRings';
import './Card.css';

interface TreeCardProps {
  id: TreeId;
  game: ShrineGame;
  /** 開いたときに見せる祈り。無ければ、いちばん新しいもの */
  prayerId?: string;
  /** この木に祈る */
  onPray: (id: TreeId) => void;
  /** 手もとにあるときだけ出す */
  onPlace?: (id: TreeId) => void;
  /** 境内にあるときだけ出す */
  onFind?: (id: TreeId) => void;
  onClose: () => void;
}

const DAY_MS = 86400000;

/** 1本の木の来歴。いつ、何を祈って育ったか */
const TreeCard: React.FC<TreeCardProps> = ({ id, game, prayerId, onPray, onPlace, onFind, onClose }) => {
  const { state } = game;
  const { name: variety, description } = getPart(id);
  const name = state.treeNames[id];
  const look = parseTree(id) as TreeLook;
  const next = getNextTreeStage(look.growth);
  const prayers = useMemo(() => findTreePrayers(state, id), [state, id]);
  const isPlaced = state.placed.some(item => item.partId === id);
  const isOwned = isPlaced || (state.inventory[id] ?? 0) > 0;
  const [isNaming, setIsNaming] = useState(false);
  const [isSharing, setIsSharing] = useState(false);
  const [selected, setSelected] = useState(() => {
    const index = prayers.findIndex(prayer => prayer.id === prayerId);
    return index < 0 ? prayers.length - 1 : index;
  });
  const prayer = prayers[selected];
  const days = prayers[0] ? Math.floor((Date.now() - prayers[0].timestamp) / DAY_MS) : 0;

  return (
    <Modal title="木の来歴" onClose={onClose}>
      <div className="card">
        <PartThumb id={id} size={170} />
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

        <p className="card-stage">
          <b>{getStageLabel(getTreeStage(look.growth), look.species)}</b>
          {next && isOwned && `あと${next.growth - look.growth}日祈ると、${getStageLabel(next, look.species)}に`}
        </p>

        {prayer ? (
          <>
            <TreeRings id={id} prayers={prayers} selected={selected} onSelect={setSelected} />
            <div className="card-turn">
              <button type="button" aria-label="前の祈り" disabled={selected === 0} onClick={() => setSelected(selected - 1)}>
                <Icon name="chevron" size={20} />
              </button>
              <p>
                {prayers.length}回の祈り{days > 0 && `、${days}日`}
                <small>{selected + 1}回目</small>
              </p>
              <button type="button" aria-label="次の祈り" disabled={selected === prayers.length - 1} onClick={() => setSelected(selected + 1)}>
                <Icon name="chevron" size={20} />
              </button>
            </div>
            <button type="button" className="card-link" onClick={() => setIsSharing(true)}>
              <Icon name="share" size={16} />
              年輪を、1枚の絵にする
            </button>
            <PrayerNote key={prayer.id} prayer={prayer} onWrite={word => game.writeWord(prayer.id, word)} />
          </>
        ) : (
          <p className="card-note">いつの祈りで育ったかは、記録が残っていません</p>
        )}

        {isOwned && (
          <button type="button" className="button button-primary" onClick={() => onPray(id)}>この木に祈る</button>
        )}
        {isPlaced
          ? onFind && (
              <button type="button" className="button button-plain" onClick={() => onFind(id)}>境内で見る</button>
            )
          : isOwned && onPlace && (
              <button type="button" className="button button-plain" onClick={() => onPlace(id)}>境内に置く</button>
            )}
      </div>
      {isSharing && <ShareModal subject={{ kind: 'ring', id, prayers }} onClose={() => setIsSharing(false)} />}
    </Modal>
  );
};

const PrayerNote: React.FC<{ prayer: PrayerRecord; onWrite: (word: string) => void }> = ({ prayer, onWrite }) => {
  const [isWriting, setIsWriting] = useState(false);
  const { word, question, prayerType, shrineName, timestamp, duration } = prayer;
  const title = findPrayerType(prayerType)?.title;

  return (
    <div className="card-prayer">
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
    </div>
  );
};

export default TreeCard;
