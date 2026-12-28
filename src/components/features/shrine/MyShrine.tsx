import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toAvatarPicture } from '../../../constants/avatar';
import { BIRTHDAY, STARS } from '../../../constants/birth';
import { getGreatShrine, GREAT_SHRINES, toYashiroId } from '../../../constants/greatShrines';
import { getFind, toFindId } from '../../../constants/finds';
import { getGuest } from '../../../constants/guests';
import { getNextGoenLevel, getGoen, GOEN, parseGoenPart, toGoenPart } from '../../../constants/goen';
import type { FestivalId } from '../../../constants/festivals';
import { canEnshrine, Island, ISLANDS, toIslandPicture } from '../../../constants/islands';
import { toRoomPicture } from '../../../constants/room';
import { THREADS_PER_WEAR } from '../../../constants/wear';
import { CHARM_IDS, isCharmId } from '../../../constants/charms';
import { LAND_STAGES, getPart, PARTS } from '../../../constants/shrineParts';
import { getNextTreeStage, getStageLabel, getTreeStage, getVariety, isGreatTree, isTreeId, parseTree, TreeLook } from '../../../constants/trees';
import { useMediaQuery } from '../../../hooks/useMediaQuery';
import { ShrineGame } from '../../../hooks/useShrineGame';
import { usePhotoImage } from '../../../hooks/usePhotoImage';
import type { PictureId } from '../../../hooks/usePartThumbnails';
import { Cell, useShrineScene } from '../../../hooks/useShrineScene';
import { useSoundscape } from '../../../hooks/useSoundscape';
import type { SignId } from '../../../scene/signs';
import { Arrival, AwayPhoto, GoenId, GuestId, IslandId, PartId, Season, Sky, Trace, TreeId } from '../../../types';
import { formatDate, formatMoment, formatTurn } from '../../../utils/formatUtils';
import { getBirthdayWait, getBirthKou, getBirthStar, getBirthTurn, getOwnFestival, hasNewTurn, isBirthday } from '../../../utils/birth';
import { getFestival, getKou } from '../../../utils/koyomi';
import { describeGuest, describeTime, findReady, getGuestMood, getIslandGuests, getPresentGuests, isFamiliar, isFirstMeeting, ReadyGuest } from '../../../utils/guests';
import { getMonthLook, getOwnMatsuri, hasNewRope, hasRenewed, isUjigamiFestival } from '../../../utils/matsuri';
import { getOwnGestures, isMourning } from '../../../utils/mourning';
import { isNative, tapLightly } from '../../../utils/native';
import { loadReminder } from '../../../utils/reminders';
import { pinWidget, WIDGET_GUIDE } from '../../../utils/widget';
import { STORAGE_KEYS } from '../../../constants';
import { loadFromLocalStorage, saveToLocalStorage } from '../../../utils';
import OmikujiModal from '../omikuji/OmikujiModal';
import Modal from '../../common/Modal';
import { getSoundLayers } from '../../../utils/soundscape';
import { playPlace, playReady, unlockSound } from '../../../utils/soundUtils';
import type { Act } from '../../../utils/stroll';
import { loadSnapshot } from '../../../utils/billing';
import { countThreads, getShownAvatar, listTailorable } from '../../../utils/wear';
import {
  canDrawOmikuji,
  canPlaceAt,
  countGoen,
  countInventory,
  dayKey,
  countRewardedShrines,
  findMemory,
  findTreePrayers,
  findYashiroVisit,
  countOwned,
  getLandStage,
  getNextLandStage,
  countPrayedDays,
  getNextMilestone,
  getNextPrayerGift,
  getPlacedAt,
  getTreeLabel,
  hasPrayedOn,
  hasVisitedToday,
  listTrees
} from '../../../utils/shrineGame';
import { findOpenSlot, getIslandName, getNextIsland, isIslandOpen, listIslandShrines, listOpenIslands } from '../../../utils/islands';
import { listNewRoomItems, listUpcomingRoomItems } from '../../../utils/room';
import { countVisitDays, getTie } from '../../../utils/ujigami';
import Icon from '../../common/Icon';
import { PartThumb } from '../../common/PartList';
import AvatarModal from '../avatar/AvatarModal';
import BirthModal from '../birth/BirthModal';
import GoenCard from '../provenance/GoenCard';
import TreeCard from '../provenance/TreeCard';
import IslandShare from '../share/IslandShare';
import GuestBook, { GuestBookView } from './GuestBook';
import OmikujiBook from '../omikuji/OmikujiBook';
import MatsuriModal from '../matsuri/MatsuriModal';
import UjigamiModal from '../ujigami/UjigamiModal';
import IslandPanel from './IslandPanel';
import KoyomiModal from './KoyomiModal';
import PrecinctGuide from './PrecinctGuide';
import LetterAsk from './LetterAsk';
import PhotoView from './PhotoView';
import RoomView from './RoomView';
import '../../common/Sheet.css';
import './MyShrine.css';

interface MyShrineProps {
  game: ShrineGame;
  shrineName: string;
  sky: Sky;
  season: Season;
  now: Date;
  selectedPart: PartId | null;
  /** 開いたときに寄る、置いてある部品 */
  foundPart: PartId | null;
  /** 開いたときに渡る小島 */
  initialIsland?: IslandId | null;
  /** 着替えの画面を開いている */
  isAvatarOpen: boolean;
  onOpenAvatar: (isOpen: boolean) => void;
  /** 社の中に入っている */
  isRoomOpen: boolean;
  onOpenRoom: (isOpen: boolean) => void;
  onSelectPart: (id: PartId | null) => void;
  onRename: () => void;
  /** 木を選んでいれば、その木に祈る */
  onPray: (id?: TreeId) => void;
  onExplore: () => void;
  /** 地図でその神社を開く */
  onOpenShrine: (id: string) => void;
  /** 参拝帳の社記を開く */
  onOpenChronicle: () => void;
  onOpenVows: () => void;
  /** 着いたまま、まだ記録していない社 */
  waiting: Arrival | null;
  /** お参りの案内に戻る */
  onReturn: () => void;
  /** ボタンを消して、島だけを眺めている */
  isViewing: boolean;
  onView: (isOn: boolean) => void;
}

/** アプリを開いて、はじめて境内を見せるまで false。画面を行き来するたびには寄らない */
let hasOpened = false;

type Tray = 'tree' | 'building' | 'other' | 'charm';

const TRAYS: Array<{ id: Tray; label: string }> = [
  { id: 'tree', label: '木' },
  { id: 'building', label: '社' },
  { id: 'other', label: '道と飾り' },
  { id: 'charm', label: '縁起物' }
];
/** この数を超えたら、手もとの部品を種類で分ける */
const SINGLE_TRAY = 8;
/** 一度に並べる木。それより前の木は社記から置く */
const TREES_SHOWN = 12;

const getTray = (id: PartId): Tray => (isTreeId(id) ? 'tree' : parseGoenPart(id) || getGreatShrine(id) ? 'building' : isCharmId(id) ? 'charm' : 'other');

const ARROWS: Record<string, [number, number]> = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0]
};

/** 暦の小島に載せる景色。門松は七草まで、笹と茅の輪は当日の1週間前から飾る */
const toSignId = (now: Date, kou: number, isResting: boolean, festival?: FestivalId): SignId => {
  if (isResting) return `sign-${kou}`;
  if (festival) return `sign-${festival}`;
  const [month, date] = [now.getMonth() + 1, now.getDate()];
  if (month === 1 && date <= 7) return 'sign-newyear';
  if (month === 6 && date >= 24) return 'sign-nagoshi';
  if (month === 7 && date <= 7) return 'sign-tanabata';
  return `sign-${kou}`;
};

const MyShrine: React.FC<MyShrineProps> = ({
  game,
  shrineName,
  sky,
  season,
  now,
  selectedPart,
  foundPart,
  initialIsland,
  isAvatarOpen,
  onOpenAvatar,
  isRoomOpen,
  onOpenRoom,
  onSelectPart,
  onRename,
  onPray,
  onExplore,
  onOpenShrine,
  onOpenChronicle,
  onOpenVows,
  waiting,
  onReturn,
  isViewing,
  onView
}) => {
  const { state } = game;
  /** 手もとの部品を開いて、境内に置いている */
  const [isTrayOpen, setIsTrayOpen] = useState(selectedPart !== null);
  const [isGuideOpen, setIsGuideOpen] = useState(false);
  const findCell = (id: PartId | null): Cell | null => {
    const item = id && state.placed.find(({ partId }) => partId === id);
    return item ? { x: item.x, y: item.y } : null;
  };
  const [focusCell, setFocusCell] = useState(() => findCell(foundPart));
  const [focusGuest, setFocusGuest] = useState<GuestId | null>(null);
  /** 近づいて見ている跡と、拾ったばかりの跡 */
  const [focusTrace, setFocusTrace] = useState<GuestId | null>(null);
  const [picked, setPicked] = useState<GuestId | null>(null);
  /** 置いたことで、来られるようになった相手。次に何かに触れるまで見せる */
  const [ready, setReady] = useState<ReadyGuest | null>(null);
  /** 並べ直すたびに繰り返さないよう、知らせた相手を覚えておく */
  const announced = useRef(new Set<GuestId>());
  const [photoId, setPhotoId] = useState<string | null>(null);
  const [book, setBook] = useState<GuestBookView | null>(null);
  const [isUjigamiOpen, setIsUjigamiOpen] = useState(false);
  const [isKoyomiOpen, setIsKoyomiOpen] = useState(false);
  const [isMatsuriOpen, setIsMatsuriOpen] = useState(false);
  const [isSlipsOpen, setIsSlipsOpen] = useState(false);
  const [isBirthOpen, setIsBirthOpen] = useState(false);
  const [isOmikujiOpen, setIsOmikujiOpen] = useState(false);
  /** おみくじの入口を、最後に開いた日 */
  const [omikujiSeenOn, setOmikujiSeenOn] = useState(() => loadFromLocalStorage(STORAGE_KEYS.OMIKUJI_SEEN, ''));
  /** ウィジェットの置き方を見せる。端末が直接置けたときは出さない */
  const [isWidgetOpen, setIsWidgetOpen] = useState(false);
  const [isWidgetAsked, setIsWidgetAsked] = useState(() => loadFromLocalStorage(STORAGE_KEYS.WIDGET_ASKED, false));
  const [isSharing, setIsSharing] = useState(false);
  const [isLetterAsked, setIsLetterAsked] = useState(false);
  /** 留守の写真を見て、知らせる中身が分かったところで、一度だけ聞く */
  const askLetters = () => {
    if (!isNative() || isResting || loadReminder() !== null || loadFromLocalStorage(STORAGE_KEYS.LETTERS_ASKED, false)) return;
    saveToLocalStorage(STORAGE_KEYS.LETTERS_ASKED, true);
    setIsLetterAsked(true);
  };
  const [treeCard, setTreeCard] = useState<TreeId | null>(null);
  const [goenCard, setGoenCard] = useState<GoenId | null>(null);
  const [isAvatarFocused, setIsAvatarFocused] = useState(false);
  const [act, setAct] = useState<Act>({ kind: 'stand' });
  const foundShrine = state.islands.shrines.find(({ partId }) => partId === foundPart);
  const [islandId, setIslandId] = useState<IslandId | null>(initialIsland ?? foundShrine?.islandId ?? null);
  const [islandSlot, setIslandSlot] = useState<number | null>(foundShrine?.slot ?? null);
  const [islandGuest, setIslandGuest] = useState<GuestId | null>(null);
  const [isOpening] = useState(() => !hasOpened && !selectedPart && !foundPart && !initialIsland && !isRoomOpen && !isAvatarOpen);
  useEffect(() => {
    hasOpened = true;
  }, []);
  const isWide = useMediaQuery('(min-width: 900px)');
  /** 横に倒した電話。台を下でなく右に出す */
  const isLow = useMediaQuery('(max-height: 480px)') && !isWide;

  const stage = getLandStage(state.culturalCapital);
  const nextStage = getNextLandStage(state.culturalCapital);
  // 木は、最後に祈った順。ほかは決まった順に並べる
  const ownTrees = useMemo(() => listTrees(state), [state]);
  const trees = ownTrees.filter(id => (state.inventory[id] ?? 0) > 0);
  const others = [
    ...GREAT_SHRINES.map(toYashiroId),
    ...GOEN.flatMap(({ id }) => ([3, 2, 1] as const).map(level => toGoenPart(id, level))),
    ...PARTS.map(part => part.id),
    ...CHARM_IDS
  ].filter(id => (state.inventory[id] ?? 0) > 0);
  const focused = focusCell ? getPlacedAt(state, focusCell.x, focusCell.y) : undefined;

  // 使い切った部品は選択から外す
  const activePart = selectedPart && (state.inventory[selectedPart] ?? 0) > 0 ? selectedPart : null;
  const isSplit = trees.length + others.length > SINGLE_TRAY;
  const [trayChoice, setTrayChoice] = useState<Tray>(() => (selectedPart ? getTray(selectedPart) : 'tree'));
  const countTray = (tray: Tray) =>
    tray === 'tree' ? trees.length : others.filter(id => getTray(id) === tray).reduce((sum, id) => sum + (state.inventory[id] ?? 0), 0);
  // 使い切った種類は開いたままにせず、残りのある種類へ移る
  const tray = countTray(trayChoice) > 0 ? trayChoice : TRAYS.find(({ id }) => countTray(id) > 0)?.id;
  const shownTrees = trees.filter((id, i) => i < TREES_SHOWN || id === activePart);
  const hiddenTrees = trees.length - shownTrees.length;
  const isTreesShown = !isSplit || tray === 'tree';
  const shownParts: PartId[] = isSplit
    ? tray === 'tree' ? shownTrees : others.filter(id => getTray(id) === tray)
    : [...shownTrees, ...others];

  useEffect(() => {
    if (selectedPart) setIsTrayOpen(true);
  }, [selectedPart]);
  useEffect(() => {
    if (selectedPart && !activePart) onSelectPart(null);
  }, [selectedPart, activePart, onSelectPart]);

  // 来客。境内を開いて姿を見たら、会ったことになる
  const time = now.getTime();
  const kou = getKou(time);
  const { placed, prayers, ujigami, birth } = state;
  const isResting = isMourning(state, time);
  const festival = isResting ? null : isBirthday(birth, time) ? BIRTHDAY : getFestival(time);
  // 会った記録で state が変わっても、顔ぶれは数え直さない
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const guests = useMemo(() => getPresentGuests(state, time), [placed, prayers, time]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const islandGuests = useMemo(() => getIslandGuests(state, time), [state.islands, time]);
  const { meetGuests, returnHome } = game;
  useEffect(() => {
    if (!document.hidden) returnHome();
  }, [time, returnHome]);
  useEffect(() => {
    if (!document.hidden) meetGuests(guests.map(guest => guest.id));
  }, [guests, meetGuests]);
  // 小島の来客とは、渡って姿を見たら、会ったことになる
  useEffect(() => {
    if (islandId && !document.hidden) meetGuests(islandGuests.filter(guest => guest.islandId === islandId).map(({ id }) => id));
  }, [islandId, islandGuests, meetGuests]);
  const moods = useMemo(() => guests.map(guest => getGuestMood(state, guest)), [guests, state]);
  const isNew = (id: GuestId) => isFirstMeeting(state.guests[id], time);
  const shownGuest = focusGuest && guests.some(guest => guest.id === focusGuest) ? getGuest(focusGuest) : null;
  const { traces } = state.away;
  const shownTrace = traces.find(({ guestId }) => guestId === focusTrace);
  const unopened = state.photos.filter(photo => !photo.isOpened);
  const openedPhoto = state.photos.find(({ id }) => id === photoId);
  /** 来られるようになった相手が、もう来ている */
  const isReadyHere = ready !== null && guests.some(({ id }) => id === ready.id);
  const isReadyKnown = ready !== null && (isReadyHere || Boolean(state.guests[ready.id]));
  const clearVisitors = () => {
    setFocusGuest(null);
    setFocusTrace(null);
    setPicked(null);
    setReady(null);
    setIsAvatarFocused(false);
  };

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

  const { sound } = state.settings;
  const respondToPlace = useCallback(() => {
    if (sound) {
      unlockSound();
      playPlace();
    }
    tapLightly();
  }, [sound]);
  const placeAt = useCallback(
    (cell: Cell) => {
      if (!activePart || !game.placePart(activePart, cell.x, cell.y)) return;
      respondToPlace();
      const found = findReady(state.placed, [...state.placed, { partId: activePart, ...cell, rotation: 0 }]).filter(({ id }) => !announced.current.has(id));
      found.forEach(({ id }) => announced.current.add(id));
      // いくつもそろったら、まだ会っていない相手を先に知らせる
      setReady(found.find(({ id }) => !state.guests[id]) ?? found[0] ?? null);
      if (found.length && sound) playReady();
    },
    [activePart, game, respondToPlace, sound, state.placed, state.guests]
  );

  const islands = useMemo(
    () =>
      ISLANDS.map(({ id }) => ({
        id,
        isOpen: isIslandOpen(state, id),
        shrines: listIslandShrines(state, id),
        guest: islandGuests.find(guest => guest.islandId === id)
      })),
    [state, islandGuests]
  );
  const isDecorating = (isTrayOpen || isWide) && !islandId;
  const closeTray = () => {
    setIsTrayOpen(false);
    setReady(null);
    onSelectPart(null);
    setFocusCell(null);
  };
  const visitIsland = (id: IslandId | null) => {
    setIsTrayOpen(false);
    onSelectPart(null);
    setFocusCell(null);
    clearVisitors();
    setIslandSlot(null);
    setIslandGuest(null);
    setIslandId(id);
  };

  const handleCellTap = (cell: Cell, partCell: Cell | null, guest: GuestId | null, trace: GuestId | null) => {
    if (activePart) {
      placeAt(cell);
      return;
    }
    clearVisitors();
    setFocusGuest(guest);
    if (!guest) setFocusTrace(trace);
    if (guest || trace) {
      setFocusCell(null);
      return;
    }
    const target = partCell ?? (getPlacedAt(state, cell.x, cell.y) ? cell : null);
    setFocusCell(target);
  };

  const { mourning, avatar: savedAvatar, visits, tailored, settings } = state;
  const avatar = useMemo(() => getShownAvatar({ avatar: savedAvatar, visits, tailored, settings }), [savedAvatar, visits, tailored, settings]);
  const matsuri = getOwnMatsuri(state, time);
  const isRoped = hasNewRope(state, time);
  // 参道の先が空いているか、敷石だけのときに、神輿を据える
  const front = placed.find(({ x, y }) => x === 0 && y === 1);
  const hasMikoshi = countOwned(state, 'mikoshi-1') > 0 && (!front || front.partId === 'path-1');
  const gestures = useMemo(
    () => getOwnGestures({ settings, mourning: isResting ? mourning : null }, ujigami, time),
    // 時刻が進むたびに、作法をやり直さない
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [settings, ujigami, mourning, isResting]
  );
  const today = dayKey(time);
  const isTraveling = useMemo(() => visits.some(visit => dayKey(visit.timestamp) === today), [visits, today]);
  const focusAvatar = (isFocused: boolean) => {
    setFocusCell(null);
    clearVisitors();
    setIsAvatarFocused(isFocused);
  };

  useSoundscape(isViewing && sound, getSoundLayers(LAND_STAGES.indexOf(stage), season, sky, isResting));

  const { containerRef, status } = useShrineScene({
    radius: stage.radius,
    placed: state.placed,
    hung: { 'ema-1': state.vows.length, 'musubi-1': state.tiedSlips },
    sky,
    season,
    isViewing,
    inset: isViewing ? { top: 24, bottom: 24, left: 0, right: 0 } : isWide ? { top: 0, bottom: 0, left: 88, right: 400 } : isLow ? { top: 12, bottom: 76, left: isDecorating || islandId ? 0 : 200, right: isDecorating || islandId ? 420 : 200 } : islandId ? { top: 64, bottom: 268, left: 0, right: 0 } : isDecorating ? { top: 24, bottom: isSplit ? 290 : 246, left: 0, right: 0 } : { top: 112, bottom: 168, left: 0, right: 0 },
    isArranging: isTrayOpen,
    openCells,
    focusCell,
    kou: kou.index,
    sign: toSignId(now, kou.index, isResting, festival?.id),
    birthLamps: !matsuri && !isRoped && birth && getBirthKou(birth).index === kou.index ? STARS[getBirthStar(birth) - 1]?.color : undefined,
    dressing: matsuri ? (hasMikoshi ? 'mikoshi' : 'matsuri') : isRoped ? 'rope' : undefined,
    onSignTap: () => setIsKoyomiOpen(true),
    ujigami: ujigami && {
      shrineId: ujigami.shrineId,
      shrineName: ujigami.shrineName,
      stage: getTie(countVisitDays(state.visits, ujigami.shrineId)).index,
      isLit: hasVisitedToday(state, ujigami.shrineId, time),
      isFestival: isUjigamiFestival(state, time)
    },
    onUjigamiTap: () => setIsUjigamiOpen(true),
    islands,
    islandId,
    islandSlot: islandId && islandSlot === null && isIslandOpen(state, islandId) ? findOpenSlot(state, islandId) : islandSlot,
    onIslandTap: hit => {
      if (!hit || hit.id !== islandId) {
        visitIsland(hit?.id ?? null);
        return;
      }
      setIslandSlot(hit.slot);
      setIslandGuest(hit.guest);
    },
    onHondenTap: () => {
      clearVisitors();
      setFocusCell(null);
      onOpenRoom(true);
    },
    isPaused: isRoomOpen,
    // 眺めている間は、触れても何も選ばない
    onCellTap: isViewing ? undefined : handleCellTap,
    guests,
    moods,
    focusGuest: shownGuest?.id ?? null,
    readyCells: ready?.cells,
    traces,
    focusTrace: shownTrace?.guestId ?? null,
    avatar,
    isTraveling,
    gestures,
    isAvatarFocused,
    isOpening,
    onAvatarTap: () => focusAvatar(true),
    onAvatarAct: setAct
  });

  const toggleView = () => {
    visitIsland(null);
    onView(!isViewing);
    // 押したボタンは消えるので、キーボードの居場所を境内へ移す
    containerRef.current?.focus({ preventScroll: true });
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (isViewing) {
      if (event.key === 'Escape') toggleView();
      return;
    }
    if (islandId) {
      if (event.key === 'Escape') visitIsland(null);
      return;
    }
    const arrow = ARROWS[event.key];
    if (arrow) {
      event.preventDefault();
      clearVisitors();
      const limit = (n: number) => Math.max(-stage.radius, Math.min(stage.radius, n));
      setFocusCell(cell => ({
        x: limit((cell?.x ?? 0) + arrow[0]),
        y: limit((cell?.y ?? 0) + arrow[1])
      }));
    } else if ((event.key === 'Enter' || event.key === ' ') && focusCell) {
      event.preventDefault();
      if (!activePart && focusCell.x === 0 && focusCell.y === 0) {
        onOpenRoom(true);
        return;
      }
      placeAt(focusCell);
    } else if (event.key === 'Escape') {
      closeTray();
      clearVisitors();
    }
  };

  const selectPart = (id: PartId) => {
    setFocusCell(null);
    clearVisitors();
    onSelectPart(id === activePart ? null : id);
  };

  const describePart = (id: PartId) => {
    const { name, description } = getPart(id);
    if (isTreeId(id)) {
      const grown = findTreePrayers(state, id);
      const last = grown[grown.length - 1];
      if (last) return last.word ? `「${last.word}」` : `${formatMoment(last.timestamp)}の祈りから`;
      return state.treeNames[id] ? name : description;
    }
    const shrine = getGreatShrine(id);
    const visit = shrine && findYashiroVisit(state, shrine);
    return visit ? `${description}。${formatDate(visit.timestamp)}に参拝` : description;
  };

  const nameOf = (id: PartId) => (isTreeId(id) && state.treeNames[id]) || getPart(id).name;
  /** 木の来歴や、ご縁、絵馬の願い、おみくじを開く。どれも無い部品では null */
  const getCardOpener = (id: PartId) => {
    if (isTreeId(id)) return () => setTreeCard(id);
    if (id === 'ema-1') return onOpenVows;
    if (id === 'musubi-1') return () => setIsSlipsOpen(true);
    const goen = parseGoenPart(id)?.goen;
    return goen ? () => setGoenCard(goen.id) : null;
  };
  const getCardLabel = (id: PartId) => (isTreeId(id) ? '来歴' : id === 'ema-1' ? '願い' : id === 'musubi-1' ? '読む' : 'ご縁');
  const placeFromCard = (id: PartId) => {
    setTreeCard(null);
    setGoenCard(null);
    setFocusCell(null);
    setTrayChoice(getTray(id));
    setIsTrayOpen(true);
    onSelectPart(id);
  };
  const placeFromOmikuji = (id: PartId) => {
    setIsOmikujiOpen(false);
    placeFromCard(id);
  };
  const findFromCard = (id: PartId) => {
    setTreeCard(null);
    setGoenCard(null);
    const shrine = state.islands.shrines.find(({ partId }) => partId === id);
    if (shrine) {
      visitIsland(shrine.islandId);
      setIslandSlot(shrine.slot);
      return;
    }
    onSelectPart(null);
    setFocusCell(findCell(id));
  };

  const describeAct = (): string => {
    switch (act.kind) {
      case 'walk':
        return '境内を歩いています';
      case 'rest':
        return `${nameOf(act.partId)}のそばで、休んでいます`;
      case 'guest':
        return `${getGuest(act.guestId).name}を見ています`;
      case 'look':
        return '空を見上げています';
      case 'greet':
        return 'こちらに気づいて、手を振りました';
      case 'pray':
        return '社殿の前で、手を合わせています';
      default:
        return 'ひと息ついています';
    }
  };

  const describeCell = () => {
    if (!focusCell) return '';
    if (focusCell.x === 0 && focusCell.y === 0) return '社殿';
    if (focused) return nameOf(focused.partId);
    if (activePart) return canPlaceAt(state, focusCell.x, focusCell.y) ? '置けます' : 'ここには置けません';
    return '空いています';
  };


  const activeOpener = activePart && getCardOpener(activePart);
  const focusedOpener = focused && getCardOpener(focused.partId);

  // 次にすること。ひとつだけ見せる
  const findGoal = (): { picture: PictureId; lead: string; title: string; isMemory?: boolean; onOpen: () => void } | null => {
    if (waiting) {
      return { picture: 'torii-1', lead: 'お参りを終えたら、記録できます', title: waiting.shrineName, onOpen: onReturn };
    }
    // 忌中のあいだは、何も誘わない
    if (isResting) return null;
    const birthday = getBirthdayWait(state, time);
    // 過ぎた誕生日と暦の行事が重なる日は、行事が先
    if (birthday && getOwnFestival(state, time) === BIRTHDAY) {
      return {
        picture: 'sign-birthday',
        lead: birthday.isToday ? '今日は、お誕生日です' : '過ぎたお誕生日を、お祝いします',
        title: '十二の灯をともす',
        onOpen: () => onPray()
      };
    }
    if (matsuri) {
      return {
        picture: 'feast-naorai',
        lead: `${shrineName}の例祭です`,
        title: `${matsuri.count}度目の祭り`,
        onOpen: () => setIsMatsuriOpen(true)
      };
    }
    if (ujigami && isUjigamiFestival(state, time)) {
      return {
        picture: 'flag-1',
        lead: `${ujigami.shrineName}`,
        title: '今日は例祭です',
        onOpen: () => setIsUjigamiOpen(true)
      };
    }
    if (getMonthLook(state, time) && !hasRenewed(state, time)) {
      return {
        picture: 'feast-offering',
        lead: '新しい月の、はじまりです',
        title: 'お供えを新しくする',
        onOpen: () => setIsMatsuriOpen(true)
      };
    }
    if (birth && hasNewTurn(birth, time)) {
      return {
        picture: 'sign-0',
        lead: '春が立ち、年の星が替わりました',
        title: `「${getBirthTurn(birth, time).year.mark}」の年へ`,
        onOpen: () => setIsBirthOpen(true)
      };
    }
    const memory = findMemory(state, time);
    const { treeId, giftId } = memory?.prayer ?? {};
    const keepsake = treeId ?? giftId;
    if (memory && keepsake) {
      return {
        picture: keepsake,
        lead: `${memory.label}、残した言葉`,
        title: memory.prayer.word ?? '',
        isMemory: true,
        onOpen: () => {
          game.noteMemory(true);
          if (treeId) setTreeCard(treeId);
          else onOpenChronicle();
        }
      };
    }
    // 手を合わせた日の、おみくじ。引かずに閉じても、その日はもう出さない
    if (canDrawOmikuji(state, time) && omikujiSeenOn !== dayKey(time)) {
      return {
        picture: 'musubi-1',
        lead: '手を合わせた日の',
        title: '今日のおみくじを引けます',
        onOpen: () => {
          saveToLocalStorage(STORAGE_KEYS.OMIKUJI_SEEN, dayKey(time));
          setOmikujiSeenOn(dayKey(time));
          setIsOmikujiOpen(true);
        }
      };
    }
    const days = countPrayedDays(state);
    // もうすぐ姿が変わる木
    const tending = ownTrees[0];
    const look = tending && parseTree(tending);
    const next = look && getNextTreeStage(look.growth);
    if (next && next.growth - look.growth <= 3 && !hasPrayedOn(state, time)) {
      return {
        picture: tending,
        lead: `あと${next.growth - look.growth}日祈ると、${getStageLabel(next, look.species)}に`,
        title: getTreeLabel(state, tending),
        onOpen: () => onPray(tending)
      };
    }
    // 通知の代わりの戻り口。はじめの数日だけ、一度だけ
    if (isNative() && !isWidgetAsked && days >= 2 && days <= 7) {
      return {
        picture: 'torii-1',
        lead: '季節の名と、この境内を',
        title: 'ホーム画面にも置く',
        onOpen: () => {
          saveToLocalStorage(STORAGE_KEYS.WIDGET_ASKED, true);
          setIsWidgetAsked(true);
          pinWidget().then(isSupported => setIsWidgetOpen(!isSupported), () => setIsWidgetOpen(true));
        }
      };
    }
    // 祈りか参拝をはじめた人に、一度だけ決めてもらう
    if (!ujigami && prayers.length + state.visits.length > 0) {
      return { picture: 'kami-ubusuna', lead: '祈りに、神さまをお迎えする', title: '氏神さまを決める', onOpen: () => setIsUjigamiOpen(true) };
    }
    // 渡れるようになった小島に、まだ何も祀っていない
    const [firstIsland] = listOpenIslands(state);
    if (firstIsland && !state.islands.shrines.length) {
      return {
        picture: toIslandPicture(firstIsland.id),
        lead: `${getIslandName(state, firstIsland.id)}へ渡れます`,
        title: '島に社を祀る',
        onOpen: () => visitIsland(firstIsland.id)
      };
    }
    // もうすぐ届く、手を合わせた日の贈り物
    const gift = getNextPrayerGift(days);
    if (gift && gift.days - days <= 3 && !hasPrayedOn(state, time)) {
      return { picture: gift.part, lead: `あと${gift.days - days}日手を合わせると`, title: getPart(gift.part).name, onOpen: () => onPray() };
    }
    if (newRoomItems.length) {
      const [item] = newRoomItems;
      return {
        picture: toRoomPicture((item as (typeof newRoomItems)[number]).id),
        lead: newRoomItems.length > 1 ? `社の中に、${newRoomItems.length}つ届いています` : '社の中に、届いています',
        title: newRoomItems.length > 1 ? 'しつらえを選ぶ' : (item as (typeof newRoomItems)[number]).name,
        onOpen: () => onOpenRoom(true)
      };
    }
    // 糸がはじめてそろったときだけ知らせる。貯めておく人を急かさない
    const [firstWear] = avatar && !tailored.length && countThreads(state) >= THREADS_PER_WEAR ? listTailorable(state, loadSnapshot()) : [];
    if (firstWear) {
      return { picture: `wear-${firstWear}`, lead: `糸が${THREADS_PER_WEAR}本そろいました`, title: '装いを仕立てる', onOpen: () => onOpenAvatar(true) };
    }
    const [coming] = listUpcomingRoomItems(state, 2);
    if (coming && !hasPrayedOn(state, time)) {
      return { picture: toRoomPicture(coming.item.id), lead: `あと${coming.rest}日手を合わせると、社の中に`, title: coming.item.name, onOpen: () => onPray() };
    }
    const wish = state.bookmarks[state.bookmarks.length - 1];
    if (wish) return { picture: 'torii-1', lead: '次に行く社', title: wish.shrineName, onOpen: () => onOpenShrine(wish.shrineId) };
    const milestone = getNextMilestone(state);
    const nextIsland = getNextIsland(state);
    if (nextIsland && (!milestone || nextIsland.shrines <= milestone.shrines)) {
      return {
        picture: toIslandPicture(nextIsland.id),
        lead: `あと${nextIsland.shrines - countRewardedShrines(state)}社の参拝で渡れる`,
        title: nextIsland.name,
        onOpen: () => visitIsland(nextIsland.id)
      };
    }
    if (milestone) {
      const part = milestone.parts[0] as PartId;
      return { picture: part, lead: `あと${milestone.shrines - countRewardedShrines(state)}社の参拝で`, title: getPart(part).name, onOpen: onExplore };
    }
    const nearest = Array.from(countGoen(state.visits))
      .flatMap(([id, shrines]) => {
        const next = getNextGoenLevel(shrines);
        return next ? [{ id, next, rest: next.shrines - shrines }] : [];
      })
      .sort((a, b) => a.rest - b.rest)[0];
    return nearest
      ? {
          picture: toGoenPart(nearest.id, nearest.next.level),
          lead: `あと${nearest.rest}社の参拝で「${nearest.next.suffix}」に`,
          title: getGoen(nearest.id).name,
          onOpen: () => setGoenCard(nearest.id)
        }
      : null;
  };
  const newRoomItems = listNewRoomItems(state);
  const goal = findGoal();
  const isAway = unopened.length > 0 || traces.length > 0;
  // 触れた物の札を出しているあいだと、部品を置いているあいだは、知らせを引っ込める
  const isTouching = ready || isAvatarFocused || shownGuest || shownTrace || picked || focused;
  const isNoticeShown = isWide ? !shownTrace && !picked : !isTouching && !isDecorating;
  const isGoalShown = !isAway && goal && isNoticeShown;
  /** 社の中に、まだ見ていない品がある。来客は島に見えているので、印を出さない */
  const hasNews = newRoomItems.length > 0;

  // 残した言葉は、見せた日を覚えておき、しばらく間を空ける
  const isMemoryShown = Boolean(isGoalShown && goal?.isMemory && !isViewing);
  const { noteMemory } = game;
  useEffect(() => {
    if (isMemoryShown) noteMemory(false);
  }, [isMemoryShown, noteMemory]);


  return (
    <div className="my-shrine">
      <div
        ref={containerRef}
        className="my-shrine-scene"
        role="application"
        aria-label={isViewing ? '境内を眺めています。Escで戻る' : '境内。矢印キーでマスを選び、Enterで部品を置く'}
        tabIndex={0}
        onKeyDown={handleKeyDown}
      />
      <p className="visually-hidden" role="status">{describeCell()}</p>
      {status === 'error' && (
        <p className="my-shrine-error">
          この端末では立体の境内を表示できません。祈りと参拝の記録は使えます。
        </p>
      )}

      {isViewing && status === 'ready' && (
        <button type="button" className="my-shrine-show" onClick={() => setIsSharing(true)}>
          <Icon name="share" size={18} />
          この島を見せる
        </button>
      )}
      {isSharing && <IslandShare state={state} shrineName={shrineName} sky={sky} season={season} onClose={() => setIsSharing(false)} />}
      {isViewing && (
        <button type="button" className="my-shrine-unview" onClick={toggleView} aria-label="ボタンのある画面に戻る">
          <Icon name="eyeOff" size={22} />
        </button>
      )}

      <div className={`my-shrine-tools ${isViewing ? 'hidden' : ''}`}>
      {!islandId && !(isDecorating && !isWide) && <div className="my-shrine-head">
        <button
          type="button"
          className={`my-shrine-name ${shrineName.length > 6 ? 'long' : ''}`}
          onClick={onRename}
          aria-label={`${shrineName}。名前を変える`}
        >
          {shrineName}
        </button>
        <button type="button" className="my-shrine-view" onClick={toggleView} aria-label="島だけを眺める">
          <Icon name="eye" size={22} />
        </button>
      </div>}

      {islandId ? (
        <button type="button" className="island-leave" onClick={() => visitIsland(null)}>
          <Icon name="chevron" size={20} />
          境内へ戻る
        </button>
      ) : (!isDecorating || isWide) && (
      <div className="my-shrine-top">
      <div className="my-shrine-growth">
        <p className="my-shrine-stage">{stage.name}</p>
        {nextStage && (
          <>
            <div className="progress" aria-hidden="true">
              <span
                style={{
                  transform: `scaleX(${(state.culturalCapital - stage.requiredCapital) / (nextStage.requiredCapital - stage.requiredCapital)})`
                }}
              />
            </div>
            <p>杜の育ち あと{nextStage.requiredCapital - state.culturalCapital}で広がる</p>
          </>
        )}
      </div>

        <button type="button" className="my-shrine-koyomi" onClick={() => setIsKoyomiOpen(true)} aria-label={`暦。いまは${kou.name}、${kou.reading}`}>
          <span>{festival?.name ?? kou.name}</span>
          <small>{festival?.reading ?? kou.reading}</small>
        </button>
      </div>
      )}

      <section className={`my-shrine-panel ${isDecorating || islandId ? 'sheet' : ''}`}>
        {islandId ? (
          <IslandPanel
            key={islandId}
            game={game}
            id={islandId}
            slot={islandSlot}
            guest={islandGuest}
            shrines={others.filter(canEnshrine)}
            describePart={describePart}
            getCardOpener={getCardOpener}
            onSelectSlot={slot => {
              setIslandSlot(slot);
              setIslandGuest(null);
            }}
            onMove={visitIsland}
            onEnshrine={respondToPlace}
            onExplore={onExplore}
          />
        ) : (
          <>
        {ready ? (
          <div className="my-shrine-guide ready" role="status">
            <span className={isReadyKnown ? '' : 'unknown'}>
              <PartThumb id={ready.id} size={44} />
            </span>
            <p>
              <b>
                {isReadyHere
                  ? `${getGuest(ready.id).name}が来ました`
                  : `${isReadyKnown ? getGuest(ready.id).name : '誰か'}が来られる場所になりました`}
              </b>
              <span className="my-shrine-note">{isReadyHere ? describeGuest(state, ready.id, guests, time) : `${describeTime(getGuest(ready.id))}、訪れます`}</span>
            </p>
            {isReadyHere && (
              <button
                type="button"
                className="button button-small"
                onClick={() => {
                  closeTray();
                  clearVisitors();
                  setFocusGuest(ready.id);
                }}
              >
                近づく
              </button>
            )}
          </div>
        ) : activePart ? (
          <div className="my-shrine-guide">
            <p>
              <b>{nameOf(activePart)}</b>
              <span className="my-shrine-note">
                光っているマスを押すと置けます
              </span>
            </p>
            {activeOpener && (
              <button type="button" className="button button-small" onClick={activeOpener}>
                {getCardLabel(activePart)}
              </button>
            )}
          </div>
        ) : isAvatarFocused && avatar ? (
          <div className="my-shrine-guide">
            <PartThumb id={toAvatarPicture(avatar)} size={52} />
            <p>
              <b>
                あなたの分身
                {isTraveling && <em>参拝の日</em>}
              </b>
              {describeAct()}
            </p>
            <button type="button" className="button button-small" onClick={() => onOpenAvatar(true)}>
              着替える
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
              {describeGuest(state, shownGuest.id, guests, time)}
            </p>
            <button type="button" className="button button-small" onClick={() => setBook('guests')}>
              来客帳
            </button>
          </div>
        ) : shownTrace ? (
          <div className="my-shrine-guide">
            <PartThumb id={toFindId(shownTrace.guestId)} size={52} />
            <p>
              <b>{getFind(shownTrace.guestId).name}</b>
              {formatTurn(shownTrace.at)}、{shownTrace.partId ? `${nameOf(shownTrace.partId)}のそば` : '社殿の前'}に残されていました
            </p>
            <button
              type="button"
              className="button button-small"
              onClick={() => {
                game.pickTrace(shownTrace.guestId);
                tapLightly();
                setFocusTrace(null);
                setPicked(shownTrace.guestId);
              }}
            >
              拾う
            </button>
          </div>
        ) : picked ? (
          <div className="my-shrine-guide" role="status">
            <PartThumb id={toFindId(picked)} size={52} />
            <p>
              <b>{state.guests[picked] ? `${getGuest(picked).name}が残したもの` : 'まだ会っていない誰かのもの'}</b>
              {state.guests[picked] ? getFind(picked).note : getGuest(picked).hint}
            </p>
            {traces.length > 0 ? (
              <button
                type="button"
                className="button button-small"
                onClick={() => {
                  setPicked(null);
                  setFocusTrace(traces[0]?.guestId ?? null);
                }}
              >
                次へ
              </button>
            ) : (
              <button type="button" className="button button-small" onClick={() => setPicked(null)}>
                閉じる
              </button>
            )}
          </div>
        ) : focused && focusCell ? (
          <div className="my-shrine-guide">
            <p>
              <b>{nameOf(focused.partId)}</b>
              <span className="my-shrine-note">{describePart(focused.partId)}</span>
            </p>
            {focusedOpener && (
              <button type="button" className="button button-small" onClick={focusedOpener}>
                {getCardLabel(focused.partId)}
              </button>
            )}
            <button
              type="button"
              className="button button-small"
              onClick={() => game.rotatePart(focusCell.x, focusCell.y)}
            >
              <Icon name="rotate" size={18} />
              <span className={focusedOpener ? 'visually-hidden' : ''}>回す</span>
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
              <span className={focusedOpener ? 'visually-hidden' : ''}>しまう</span>
            </button>
          </div>
        ) : isDecorating && shownParts.length > 0 ? (
          <div className="my-shrine-guide">
            <p>
              置いた物に触れると、回すかしまえます
            </p>
          </div>
        ) : null}

        {isDecorating && <>
        <div className="sheet-head">
          {isSplit ? (
            <div className="sheet-tabs" role="group" aria-label="手もとの部品の種類">
              {TRAYS.filter(({ id }) => countTray(id) > 0).map(({ id, label }) => (
                <button key={id} type="button" aria-pressed={tray === id} onClick={() => setTrayChoice(id)}>
                  {label} <small>{countTray(id)}</small>
                </button>
              ))}
            </div>
          ) : (
            <p>手もとの部品</p>
          )}
          {!isWide && (
            <button type="button" className="sheet-close" onClick={closeTray}>
              おわる
            </button>
          )}
        </div>
        {shownParts.length > 0 ? (
          <div key={isSplit ? tray : ''} className="my-shrine-tray">
            {shownParts.map(id => (
              <button
                key={id}
                type="button"
                className={`my-shrine-part ${activePart === id ? 'active' : ''}`}
                aria-pressed={activePart === id}
                onClick={() => selectPart(id)}
              >
                <PartThumb id={id} size={60} />
                <span>{isTreeId(id) ? state.treeNames[id] ?? getVariety(parseTree(id) as TreeLook).name : nameOf(id)}</span>
                <GreatMark id={id} />
                {!isTreeId(id) && !parseGoenPart(id) && !getGreatShrine(id) && <b>{state.inventory[id]}</b>}
              </button>
            ))}
            {isTreesShown && hiddenTrees > 0 && (
              <button type="button" className="my-shrine-part my-shrine-more" onClick={onOpenChronicle}>
                <Icon name="scroll" size={26} />
                <span>ほか{hiddenTrees}本</span>
              </button>
            )}
          </div>
        ) : (
          <p className="my-shrine-empty">すべて置きました。祈ると木が、参拝すると建物が増えます。</p>
        )}
        </>}

        {(!isDecorating || isWide) && (
          <div className="my-shrine-doors">
            {!isWide && (
              <button type="button" onClick={() => setIsTrayOpen(true)}>
                <Icon name="decorate" size={22} />
                飾る
                {countInventory(state) > 0 && <small>{countInventory(state)}</small>}
              </button>
            )}
            <button type="button" className={hasNews ? 'new' : ''} aria-label={hasNews ? '境内案内。新しいものがあります' : undefined} onClick={() => setIsGuideOpen(true)}>
              <Icon name="sign" size={22} />
              境内案内
            </button>
          </div>
        )}
        {isAway && !activePart && isNoticeShown && (
          <button
            type="button"
            className="my-shrine-goal away"
            onClick={() => {
              setFocusCell(null);
              clearVisitors();
              if (unopened.length) setPhotoId(unopened[unopened.length - 1]?.id ?? null);
              else setFocusTrace(traces[0]?.guestId ?? null);
            }}
          >
            {unopened.length > 0 ? <SmallPrint photo={unopened[unopened.length - 1] as AwayPhoto} /> : <PartThumb id={toFindId((traces[0] as Trace).guestId)} size={52} />}
            <span>
              留守の間に
              <b>{unopened.length > 0 ? '写真が残っていました' : traces.length > 1 ? `誰かの跡が${traces.length}つ` : '誰かが来たようです'}</b>
            </span>
            <Icon name="chevron" size={20} />
          </button>
        )}
        {isGoalShown && (
          <button type="button" className="my-shrine-goal" onClick={goal.onOpen}>
            <PartThumb id={goal.picture} size={52} />
            <span>
              {goal.lead}
              <b>{goal.title}</b>
            </span>
            <Icon name="chevron" size={20} />
          </button>
        )}
          </>
        )}
      </section>
      </div>

      {isGuideOpen && (
        <PrecinctGuide
          state={state}
          avatar={avatar}
          guests={guests.map(({ id }) => ({ id, isNew: isNew(id) }))}
          newItems={newRoomItems.length}
          onAvatar={() => focusAvatar(true)}
          onGuest={id => {
            focusAvatar(false);
            setFocusGuest(id);
          }}
          onRoom={() => onOpenRoom(true)}
          onIslands={() => visitIsland((listOpenIslands(state).pop() ?? (ISLANDS[0] as Island)).id)}
          onVows={onOpenVows}
          onGuestBook={() => setBook('guests')}
          onClose={() => setIsGuideOpen(false)}
        />
      )}

      {isRoomOpen && (
        <RoomView
          game={game}
          avatar={avatar}
          isTraveling={isTraveling}
          gestures={gestures}
          isResting={isResting}
          isGrand={stage.radius >= 5}
          sky={sky}
          season={season}
          onClose={() => onOpenRoom(false)}
        />
      )}

      {isMatsuriOpen && (
        <MatsuriModal
          game={game}
          shrineName={shrineName}
          now={time}
          onPray={() => {
            setIsMatsuriOpen(false);
            onPray();
          }}
          onRoom={() => {
            setIsMatsuriOpen(false);
            onOpenRoom(true);
          }}
          onClose={() => setIsMatsuriOpen(false)}
        />
      )}

      {isOmikujiOpen && <OmikujiModal game={game} onPlace={placeFromOmikuji} onClose={() => setIsOmikujiOpen(false)} />}
      {isWidgetOpen && (
        <Modal title="ホーム画面に置く" onClose={() => setIsWidgetOpen(false)}>
          <div className="modal-form">
            <h2>ホーム画面に置く</h2>
            <p>{WIDGET_GUIDE}。今の季節の名と、この境内の景色が出ます。</p>
            <p>参拝帳の「設定」からも、いつでも見られます。</p>
          </div>
        </Modal>
      )}
      {isSlipsOpen && <OmikujiBook state={state} onClose={() => setIsSlipsOpen(false)} />}

      {openedPhoto && (
        <PhotoView
          photo={openedPhoto}
          game={game}
          onOpenAlbum={() => {
            setPhotoId(null);
            setBook('photos');
          }}
          onClose={() => {
            setPhotoId(null);
            askLetters();
          }}
        />
      )}
      {isLetterAsked && <LetterAsk state={state} onClose={() => setIsLetterAsked(false)} />}
      {isUjigamiOpen && (
        <UjigamiModal game={game} onExplore={onExplore} onOpenShrine={onOpenShrine} onClose={() => setIsUjigamiOpen(false)} />
      )}
      {isKoyomiOpen && (
        <KoyomiModal
          game={game}
          now={now}
          onPray={() => onPray()}
          onOpenBirth={() => {
            setIsKoyomiOpen(false);
            setIsBirthOpen(true);
          }}
          onClose={() => setIsKoyomiOpen(false)}
        />
      )}
      {isAvatarOpen && <AvatarModal game={game} onExplore={onExplore} onClose={() => onOpenAvatar(false)} />}
      {isBirthOpen && <BirthModal game={game} now={now} onClose={() => setIsBirthOpen(false)} />}
      {book && (
        <GuestBook
          game={game}
          present={guests.map(({ id }) => id)}
          now={time}
          onPlace={id => {
            setBook(null);
            clearVisitors();
            placeFromCard(id);
          }}
          onOpenShrine={onOpenShrine}
          initialView={book}
          onClose={() => setBook(null)}
        />
      )}
      {treeCard && (
        <TreeCard id={treeCard} game={game} onPray={onPray} onPlace={placeFromCard} onFind={findFromCard} onClose={() => setTreeCard(null)} />
      )}
      {goenCard && (
        <GoenCard
          id={goenCard}
          game={game}
          onPlace={placeFromCard}
          onFind={findFromCard}
          onOpenShrine={onOpenShrine}
          onClose={() => setGoenCard(null)}
        />
      )}
    </div>
  );
};

const SmallPrint: React.FC<{ photo: AwayPhoto }> = ({ photo }) => {
  const image = usePhotoImage(photo);
  return <span className="my-shrine-print">{image ? <img src={image} alt="" /> : <i />}</span>;
};

/** 大木まで育った木に添える、段階の名 */
const GreatMark: React.FC<{ id: PartId }> = ({ id }) => {
  const look = parseTree(id);
  return look && isGreatTree(look) ? <b className="great">{getStageLabel(getTreeStage(look.growth), look.species)}</b> : null;
};

export default MyShrine;
