import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { getGreatShrine, GREAT_SHRINES, toYashiroId } from '../../../constants/greatShrines';
import { getGuest, GUESTS } from '../../../constants/guests';
import { getPart, GREAT_TREE_COST, GREAT_TREES, PARTS } from '../../../constants/shrineParts';
import { useMediaQuery } from '../../../hooks/useMediaQuery';
import { ShrineGame } from '../../../hooks/useShrineGame';
import { Cell, useShrineScene } from '../../../hooks/useShrineScene';
import { GuestId, PartId, Season, Sky } from '../../../types';
import { formatDate } from '../../../utils/formatUtils';
import { getPresentGuests, isFamiliar, isFirstMeeting } from '../../../utils/guests';
import { tapLightly } from '../../../utils/native';
import { playPlace, unlockSound } from '../../../utils/soundUtils';
import {
  canPlaceAt,
  countInventory,
  countRewardedShrines,
  findYashiroVisit,
  getLandStage,
  getNextLandStage,
  getNextMilestone,
  getPlacedAt
} from '../../../utils/shrineGame';
import Icon from '../../common/Icon';
import { PartThumb } from '../../common/PartList';
import GuestBook from './GuestBook';
import './MyShrine.css';

interface MyShrineProps {
  game: ShrineGame;
  shrineName: string;
  sky: Sky;
  season: Season;
  now: Date;
  selectedPart: PartId | null;
  onSelectPart: (id: PartId | null) => void;
  onRename: () => void;
  onPray: () => void;
  onExplore: () => void;
  /** 地図でその神社を開く */
  onOpenShrine: (id: string) => void;
}

const ARROWS: Record<string, [number, number]> = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0]
};

const MyShrine: React.FC<MyShrineProps> = ({
  game,
  shrineName,
  sky,
  season,
  now,
  selectedPart,
  onSelectPart,
  onRename,
  onPray,
  onExplore,
  onOpenShrine
}) => {
  const { state } = game;
  const [focusCell, setFocusCell] = useState<Cell | null>(null);
  const [focusGuest, setFocusGuest] = useState<GuestId | null>(null);
  const [isBookOpen, setIsBookOpen] = useState(false);
  const isWide = useMediaQuery('(min-width: 900px)');

  const stage = getLandStage(state.culturalCapital);
  const nextStage = getNextLandStage(state.culturalCapital);
  const milestone = getNextMilestone(state);
  const owned = [...GREAT_SHRINES.map(toYashiroId).filter(id => state.inventory[id]).map(getPart), ...PARTS].filter(part => (state.inventory[part.id] ?? 0) > 0);
  const focused = focusCell ? getPlacedAt(state, focusCell.x, focusCell.y) : undefined;

  // 使い切った部品は選択から外す
  const activePart = selectedPart && (state.inventory[selectedPart] ?? 0) > 0 ? selectedPart : null;
  useEffect(() => {
    if (selectedPart && !activePart) onSelectPart(null);
  }, [selectedPart, activePart, onSelectPart]);

  // 来客。境内を開いて姿を見たら、会ったことになる
  const time = now.getTime();
  const { placed, prayers } = state;
  // 会った記録で state が変わっても、顔ぶれは数え直さない
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const guests = useMemo(() => getPresentGuests(state, time), [placed, prayers, time]);
  const { meetGuests } = game;
  useEffect(() => {
    if (!document.hidden) meetGuests(guests.map(guest => guest.id));
  }, [guests, meetGuests]);
  const isNew = (id: GuestId) => isFirstMeeting(state.guests[id], time);
  const shownGuest = focusGuest && guests.some(guest => guest.id === focusGuest) ? getGuest(focusGuest) : null;

  const openCells = useMemo(() => {
    if (!activePart) return [];
    const cells: Cell[] = [];
    for (let x = -stage.radius; x <= stage.radius; x += 1) {
      for (let y = -stage.radius; y <= stage.radius; y += 1) {
        if (canPlaceAt(state, x, y)) cells.push({ x, y });
      }
    }
    return cells;
  }, [activePart, stage.radius, state]);

  const placeAt = useCallback(
    (cell: Cell) => {
      if (!activePart || !game.placePart(activePart, cell.x, cell.y)) return;
      if (game.state.settings.sound) {
        unlockSound();
        playPlace();
      }
      tapLightly();
    },
    [activePart, game]
  );

  const handleCellTap = (cell: Cell, partCell: Cell | null, guest: GuestId | null) => {
    if (activePart) {
      placeAt(cell);
      return;
    }
    setFocusGuest(guest);
    if (guest) {
      setFocusCell(null);
      return;
    }
    const target = partCell ?? (getPlacedAt(state, cell.x, cell.y) ? cell : null);
    setFocusCell(target);
  };

  const { containerRef, status } = useShrineScene({
    radius: stage.radius,
    placed: state.placed,
    sky,
    season,
    inset: isWide ? { top: 0, bottom: 0, left: 88, right: 400 } : { top: 96, bottom: 262, left: 0, right: 0 },
    openCells,
    focusCell,
    onCellTap: handleCellTap,
    guests,
    focusGuest: shownGuest?.id ?? null
  });

  const handleKeyDown = (event: React.KeyboardEvent) => {
    const arrow = ARROWS[event.key];
    if (arrow) {
      event.preventDefault();
      setFocusGuest(null);
      const limit = (n: number) => Math.max(-stage.radius, Math.min(stage.radius, n));
      setFocusCell(cell => ({
        x: limit((cell?.x ?? 0) + arrow[0]),
        y: limit((cell?.y ?? 0) + arrow[1])
      }));
    } else if ((event.key === 'Enter' || event.key === ' ') && focusCell) {
      event.preventDefault();
      placeAt(focusCell);
    } else if (event.key === 'Escape') {
      onSelectPart(null);
      setFocusCell(null);
      setFocusGuest(null);
    }
  };

  const selectPart = (id: PartId) => {
    setFocusCell(null);
    setFocusGuest(null);
    onSelectPart(id === activePart ? null : id);
  };

  const describePart = (id: PartId) => {
    const { description } = getPart(id);
    const shrine = getGreatShrine(id);
    const visit = shrine && findYashiroVisit(state, shrine);
    return visit ? `${description}。${formatDate(visit.timestamp)}に参拝` : description;
  };

  const describeCell = () => {
    if (!focusCell) return '';
    if (focusCell.x === 0 && focusCell.y === 0) return '本殿';
    if (focused) return getPart(focused.partId).name;
    if (activePart) return canPlaceAt(state, focusCell.x, focusCell.y) ? '置けます' : 'ここには置けません';
    return '空いています';
  };

  const greatTree = activePart ? GREAT_TREES[activePart] : undefined;
  const canJoin = activePart && greatTree && (state.inventory[activePart] ?? 0) >= GREAT_TREE_COST;
  const handleJoin = () => {
    const joined = activePart && game.joinTrees(activePart);
    if (!joined) return;
    tapLightly();
    onSelectPart(joined);
  };

  const progress = nextStage
    ? (state.culturalCapital - stage.requiredCapital) / (nextStage.requiredCapital - stage.requiredCapital)
    : 1;

  return (
    <div className="my-shrine">
      <div
        ref={containerRef}
        className="my-shrine-scene"
        role="application"
        aria-label="境内。矢印キーでマスを選び、Enterで部品を置く"
        tabIndex={0}
        onKeyDown={handleKeyDown}
      />
      <p className="visually-hidden" role="status">{describeCell()}</p>
      {status === 'error' && (
        <p className="my-shrine-error">
          この端末では立体の境内を表示できません。祈りと参拝の記録は使えます。
        </p>
      )}

      <button
        type="button"
        className={`my-shrine-name ${shrineName.length > 6 ? 'long' : ''}`}
        onClick={onRename}
        aria-label={`${shrineName}。名前を変える`}
      >
        {shrineName}
      </button>

      <div className="my-shrine-growth">
        <p className="my-shrine-stage">{stage.name}</p>
        <div className="progress" aria-hidden="true">
          <span style={{ transform: `scaleX(${progress})` }} />
        </div>
        <p>
          {nextStage
            ? `文化資本 あと${nextStage.requiredCapital - state.culturalCapital}で広がる`
            : `文化資本 ${state.culturalCapital}`}
        </p>
      </div>

      <div className="my-shrine-guests" role="group" aria-label="来客">
        {guests.map(({ id }) => (
          <button
            key={id}
            type="button"
            className={isNew(id) ? 'new' : ''}
            aria-label={`${getGuest(id).name}に近づく`}
            aria-pressed={shownGuest?.id === id}
            onClick={() => {
              onSelectPart(null);
              setFocusCell(null);
              setFocusGuest(shownGuest?.id === id ? null : id);
            }}
          >
            <PartThumb id={id} size={38} />
          </button>
        ))}
        <button type="button" className="my-shrine-book" onClick={() => setIsBookOpen(true)}>
          来客帳
          <small>{Object.keys(state.guests).length} / {GUESTS.length}</small>
        </button>
      </div>

      <section className="my-shrine-panel">
        {activePart ? (
          <div className="my-shrine-guide">
            <p>
              <b>{getPart(activePart).name}</b>
              {canJoin ? '光るマスに置けます' : '光っているマスを押すと置けます'}
            </p>
            {canJoin && (
              <button type="button" className="button button-small" onClick={handleJoin}>
                {GREAT_TREE_COST}つで{getPart(greatTree).name}に
              </button>
            )}
            <button type="button" className="button button-small" onClick={() => onSelectPart(null)}>
              やめる
            </button>
          </div>
        ) : shownGuest ? (
          <div className="my-shrine-guide">
            <PartThumb id={shownGuest.id} size={52} />
            <p>
              <b>
                {shownGuest.name}
                {isNew(shownGuest.id) && <em>はじめて</em>}
                {isFamiliar(state.guests[shownGuest.id]) && <em>なじみ</em>}
              </b>
              {shownGuest.note}
            </p>
            <button type="button" className="button button-small" onClick={() => setIsBookOpen(true)}>
              来客帳
            </button>
          </div>
        ) : focused && focusCell ? (
          <div className="my-shrine-guide">
            <p>
              <b>{getPart(focused.partId).name}</b>
              {describePart(focused.partId)}
            </p>
            <button
              type="button"
              className="button button-small"
              onClick={() => game.rotatePart(focusCell.x, focusCell.y)}
            >
              <Icon name="rotate" size={18} />
              回す
            </button>
            <button
              type="button"
              className="button button-small"
              onClick={() => {
                game.storePart(focusCell.x, focusCell.y);
                setFocusCell(null);
              }}
            >
              <Icon name="store" size={18} />
              しまう
            </button>
          </div>
        ) : (
          <div className="my-shrine-actions">
            <button type="button" className="button button-primary" onClick={onPray}>
              祈って木を育てる
            </button>
            <button type="button" className="button" onClick={onExplore}>
              参拝に行く
            </button>
          </div>
        )}

        <h2 className="my-shrine-tray-title">
          手もとの部品 <span>{countInventory(state)}</span>
        </h2>
        {owned.length > 0 ? (
          <div className="my-shrine-tray">
            {owned.map(part => (
              <button
                key={part.id}
                type="button"
                className={`my-shrine-part ${activePart === part.id ? 'active' : ''}`}
                aria-pressed={activePart === part.id}
                onClick={() => selectPart(part.id)}
              >
                <PartThumb id={part.id} size={60} />
                <span>{part.name}</span>
                <b>{state.inventory[part.id]}</b>
              </button>
            ))}
          </div>
        ) : (
          <p className="my-shrine-empty">すべて置きました。祈ると木が、参拝すると建物が増えます。</p>
        )}

        {milestone && (
          <button type="button" className="my-shrine-goal" onClick={onExplore}>
            <PartThumb id={milestone.parts[0] as PartId} size={52} />
            <span>
              あと{milestone.shrines - countRewardedShrines(state)}社の参拝で
              <b>{getPart(milestone.parts[0] as PartId).name}</b>
            </span>
            <Icon name="chevron" size={20} />
          </button>
        )}
      </section>

      {isBookOpen && (
        <GuestBook
          game={game}
          present={guests.map(({ id }) => id)}
          onOpenShrine={onOpenShrine}
          onClose={() => setIsBookOpen(false)}
        />
      )}
    </div>
  );
};

export default MyShrine;
