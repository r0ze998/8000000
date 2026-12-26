import React, { useState } from 'react';
import { canEnshrine, getIsland, ISLAND_NAME_LENGTH, ISLANDS, toIslandPicture } from '../../../constants/islands';
import { getGuest } from '../../../constants/guests';
import { getPart } from '../../../constants/shrineParts';
import { ShrineGame } from '../../../hooks/useShrineGame';
import { GuestId, IslandId, PartId } from '../../../types';
import { findOpenSlot, getIslandName, getIslandShrine, isIslandOpen, listIslandShrines } from '../../../utils/islands';
import { countRewardedShrines } from '../../../utils/shrineGame';
import Icon from '../../common/Icon';
import { PartThumb } from '../../common/PartList';
import TextForm from '../../common/TextForm';
import './IslandPanel.css';

interface IslandPanelProps {
  game: ShrineGame;
  id: IslandId;
  /** 選んでいる場所 */
  slot: number | null;
  /** 近づいて見ている来客 */
  guest: GuestId | null;
  /** 手もとの社。並べる順 */
  shrines: PartId[];
  describePart: (id: PartId) => string;
  /** ご縁の札を開く。無い社では null */
  getCardOpener: (id: PartId) => (() => void) | null;
  onSelectSlot: (slot: number | null) => void;
  onMove: (id: IslandId) => void;
  onEnshrine: () => void;
  onExplore: () => void;
}

/** 渡った小島で、社を祀る */
const IslandPanel: React.FC<IslandPanelProps> = ({
  game, id, slot, guest, shrines, describePart, getCardOpener, onSelectSlot, onMove, onEnshrine, onExplore
}) => {
  const { state } = game;
  const [isNaming, setIsNaming] = useState(false);
  const island = getIsland(id);
  const isOpen = isIslandOpen(state, id);
  const enshrined = listIslandShrines(state, id);
  const chosen = slot === null ? undefined : getIslandShrine(state, id, slot);
  const target = slot !== null && !chosen ? slot : findOpenSlot(state, id);
  const order = ISLANDS.findIndex(item => item.id === id);
  const move = (step: number) => onMove((ISLANDS[(order + step + ISLANDS.length) % ISLANDS.length] as typeof island).id);
  const opener = chosen && getCardOpener(chosen.partId);

  return (
    <>
      <div className="island-head">
        <button type="button" className="island-turn" aria-label="前の小島" onClick={() => move(-1)}>
          <Icon name="chevron" size={22} />
        </button>
        <div>
          {isNaming ? (
            <TextForm
              label="島の名"
              initial={getIslandName(state, id)}
              maxLength={ISLAND_NAME_LENGTH}
              onSave={name => {
                game.nameIsland(id, name);
                setIsNaming(false);
              }}
            />
          ) : isOpen ? (
            <button type="button" className="island-name" aria-label={`${getIslandName(state, id)}。名前を変える`} onClick={() => setIsNaming(true)}>
              {getIslandName(state, id)}
            </button>
          ) : (
            <p className="island-name">{island.name}</p>
          )}
          <p>{isOpen ? `${enshrined.length} / ${island.slots.length}社` : `${island.shrines}社の参拝で渡れます`}</p>
        </div>
        <button type="button" className="island-turn next" aria-label="次の小島" onClick={() => move(1)}>
          <Icon name="chevron" size={22} />
        </button>
      </div>

      {!isOpen ? (
        <div className="my-shrine-guide">
          <PartThumb id={toIslandPicture(id)} size={64} />
          <p>
            <b>あと{island.shrines - countRewardedShrines(state)}社</b>
            {island.note}
          </p>
          <button type="button" className="button button-small" onClick={onExplore}>参拝に行く</button>
        </div>
      ) : guest ? (
        <div className="my-shrine-guide">
          <PartThumb id={guest} size={52} />
          <p>
            <b>{getGuest(guest).name}</b>
            {getGuest(guest).note}
          </p>
        </div>
      ) : chosen ? (
        <div className="my-shrine-guide">
          <p>
            <b>{getPart(chosen.partId).name}</b>
            <span className="my-shrine-note">{describePart(chosen.partId)}</span>
          </p>
          {opener && <button type="button" className="button button-small" onClick={opener}>ご縁</button>}
          <button type="button" className="button button-small" onClick={() => game.removeShrine(id, chosen.slot)}>
            <Icon name="store" size={18} />
            しまう
          </button>
        </div>
      ) : (
        <div className="my-shrine-guide">
          <p>
            {target === null ? (
              <>
                <b>すべての場所に、社が並びました</b>
                入口に石灯籠が立ちました。夜は灯がともります
              </>
            ) : shrines.length > 0 ? (
              <>
                <b>祀る社を選ぶ</b>
                光っている場所を押すと、置く所を変えられます
              </>
            ) : (
              <>
                <b>手もとに、社がありません</b>
                神社に参拝すると授かります。境内の社をしまって、移すこともできます
              </>
            )}
          </p>
        </div>
      )}

      {isOpen && (
        <ol className="island-slots" aria-label="島の社">
          {island.slots.map((_, i) => {
            const shrine = getIslandShrine(state, id, i);
            return (
              <li key={i}>
                <button
                  type="button"
                  className={shrine ? '' : 'empty'}
                  aria-pressed={slot === i || (slot === null && !shrine && target === i)}
                  aria-label={shrine ? getPart(shrine.partId).name : `${i + 1}番目の場所。空いています`}
                  onClick={() => onSelectSlot(slot === i ? null : i)}
                >
                  {shrine && <PartThumb id={shrine.partId} size={46} />}
                </button>
              </li>
            );
          })}
        </ol>
      )}

      {isOpen && target !== null && shrines.length > 0 && (
        <>
          <h2 className="my-shrine-tray-title">手もとの社 <span>{shrines.length}</span></h2>
          <div className="my-shrine-tray">
            {shrines.filter(canEnshrine).map(partId => (
              <button
                key={partId}
                type="button"
                className="my-shrine-part"
                onClick={() => {
                  if (!game.enshrine(id, target, partId)) return;
                  onSelectSlot(null);
                  onEnshrine();
                }}
              >
                <PartThumb id={partId} size={60} />
                <span>{getPart(partId).name}</span>
              </button>
            ))}
          </div>
        </>
      )}
    </>
  );
};

export default IslandPanel;
