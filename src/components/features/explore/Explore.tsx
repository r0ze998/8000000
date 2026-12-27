import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { findGoen, GOEN } from '../../../constants/goen';
import { findGreatShrine, GREAT_SHRINES, toYashiroId } from '../../../constants/greatShrines';
import { useDebounce } from '../../../hooks/useDebounce';
import { useMediaQuery } from '../../../hooks/useMediaQuery';
import { useShrineDirectory } from '../../../hooks/useShrineDirectory';
import { ShrineGame } from '../../../hooks/useShrineGame';
import { useShrineMap } from '../../../hooks/useShrineMap';
import { GoenId, Reward, Shrine } from '../../../types';
import { ArrivalReading } from '../../../types/ledger';
import { formatDistance } from '../../../utils/formatUtils';
import { getDistance, requestLocation, UserLocation } from '../../../utils/geoUtils';
import { recheckShrine } from '../../../utils/marks';
import { countGoen } from '../../../utils/shrineGame';
import Icon from '../../common/Icon';
import { PartThumb } from '../../common/PartList';
import AddShrineModal from './AddShrineModal';
import ShrineDetail from './ShrineDetail';
import './Explore.css';

const LIST_LENGTH = 40;

interface ExploreProps {
  game: ShrineGame;
  /** 開いたときに選んでおく神社の番号 */
  focusShrineId: string | null;
  onArrived: (shrine: Shrine, reading: ArrivalReading) => void;
  onReturn: () => void;
  /** 授かったものを見せている間は、次の神社を確かめない */
  isBusy: boolean;
  /** 電波が無いときに加えた神社を確かめられて、参拝の分を授かった */
  onSettled: (shrine: Shrine, reward: Reward) => void;
}

/** これより誤差が大きいと、どの神社にいるのか分からない (m) */
const ADD_ACCURACY = 200;

type Filter = 'great' | 'goen' | 'marked';

const isMatch = (filter: Filter, shrine: Shrine, tied: Map<GoenId, number>, marked: Set<string>) => {
  if (filter === 'great') return Boolean(findGreatShrine(shrine.id));
  if (filter === 'marked') return marked.has(shrine.id);
  const goen = findGoen(shrine.name);
  return goen !== null && !tied.has(goen.id);
};

// カタカナで打っても、ひらがなの読みに当たるようにする
const normalize = (text: string) =>
  text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[ァ-ヶ]/g, char => String.fromCharCode(char.charCodeAt(0) - 0x60))
    .replace(/\s/g, '');

const Explore: React.FC<ExploreProps> = ({ game, focusShrineId, onArrived, onReturn, isBusy, onSettled }) => {
  const { shrines: allShrines, status: listStatus, retry } = useShrineDirectory(game.state.customShrines);
  const [filter, setFilter] = useState<Filter | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const query = normalize(useDebounce(searchQuery, 180));
  const [selected, setSelected] = useState<Shrine | null>(null);
  const [userLocation, setUserLocation] = useState<UserLocation | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  /** 現在地を使えなかった。地名から探す道を添える */
  const [isLost, setIsLost] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const isWide = useMediaQuery('(min-width: 900px)');

  const { visits, bookmarks } = game.state;
  const { toggleBookmark } = game;
  const tied = useMemo(() => countGoen(visits), [visits]);
  // 一覧から外れた神社は、数えない
  const marked = useMemo(() => {
    const ids = new Set(bookmarks.map(item => item.shrineId));
    return new Set(allShrines.filter(({ id }) => ids.has(id)).map(({ id }) => id));
  }, [bookmarks, allShrines]);
  const shrines = useMemo(
    () => (filter ? allShrines.filter(shrine => isMatch(filter, shrine, tied, marked)) : allShrines),
    [allShrines, filter, tied, marked]
  );

  const isFocusedRef = useRef(false);
  useEffect(() => {
    if (isFocusedRef.current) return;
    const great = focusShrineId ? findGreatShrine(focusShrineId) : undefined;
    const ids = great ? [great.id, ...great.branches] : [focusShrineId];
    const target = ids.map(id => allShrines.find(shrine => shrine.id === id)).find(Boolean);
    if (target) {
      isFocusedRef.current = true;
      setSelected(target);
    } else if (focusShrineId && listStatus === 'ready') {
      isFocusedRef.current = true;
      const mark = bookmarks.find(item => item.shrineId === focusShrineId);
      if (mark) toggleBookmark({ id: mark.shrineId, name: mark.shrineName });
      setMessage(
        mark
          ? `「${mark.shrineName}」は、いまの地図にありません。心に留めた社から外しました`
          : 'この神社は、いまの地図にありません。参拝帳の記録は残っています'
      );
    }
  }, [focusShrineId, allShrines, listStatus, bookmarks, toggleBookmark]);

  const visitedIds = useMemo(
    () => new Set(game.state.visits.map(visit => visit.shrineId)),
    [game.state.visits]
  );

  const searchable = useMemo(
    () =>
      shrines.map(shrine => ({
        shrine,
        text: normalize(`${shrine.name}${shrine.kana ?? ''}${shrine.location.address}`)
      })),
    [shrines]
  );

  const results = useMemo(() => {
    // 大社だけのときは数が限られるので、すべて並べる
    const length = filter === 'great' ? Infinity : LIST_LENGTH;
    const matched = query
      ? searchable.filter(item => item.text.includes(query)).map(item => item.shrine)
      : shrines;
    if (!userLocation) return matched.slice(0, length).map(shrine => ({ shrine, distance: null }));
    return matched
      .map(shrine => ({ shrine, distance: getDistance(userLocation, shrine.location) }))
      .sort((a, b) => a.distance - b.distance)
      .slice(0, length);
  }, [query, searchable, shrines, userLocation, filter]);

  const { containerRef, status: mapStatus } = useShrineMap(
    shrines,
    visitedIds,
    selected,
    setSelected,
    userLocation,
    isWide ? { bottom: 0, left: 420 } : { bottom: 330, left: 0 }
  );

  const locate = useCallback(async () => {
    setIsLocating(true);
    setMessage(null);
    try {
      const location = await requestLocation();
      setUserLocation(location);
      setIsLost(false);
      return location;
    } catch (error) {
      setMessage((error as Error).message);
      setIsLost(true);
      return null;
    } finally {
      setIsLocating(false);
    }
  }, []);

  // 検索の途中は、キーボードに結果が隠れないよう一覧を上まで広げる。選ぶか確定するまで畳まない
  const handleSearchKey = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
    event.currentTarget.blur();
    setIsSearching(false);
  };

  const closeKeyboard = () => (document.activeElement as HTMLElement | null)?.blur();

  const handleLocate = async () => {
    setSelected(null);
    setIsSearching(false);
    await locate();
  };

  // 前に調べた位置は使わず、今いる場所を調べ直す
  const handleAdd = async () => {
    const location = await locate();
    if (!location) return;
    if (location.accuracy > ADD_ACCURACY) {
      setMessage(`今の位置は誤差が約${formatDistance(location.accuracy)}あり、神社を加えられませんでした。空の見える場所でもう一度お試しください`);
      return;
    }
    setIsAdding(true);
  };

  /** 印で確かめ直す。いま確かめられなければ、そのままにする */
  const { checkShrine, settleVisits } = game;
  const check = useCallback(
    async (shrine: Shrine) => {
      if (listStatus !== 'ready') return;
      const verdict = await recheckShrine(shrine, allShrines);
      if (verdict.kind !== 'waiting') checkShrine(shrine.id, verdict.kind === 'found' ? verdict.mark : null);
      return verdict.kind;
    },
    [listStatus, allShrines, checkShrine]
  );

  // 電波が無いときに加えた神社を、1つずつ確かめる。つながらなければ、次に開いたときにまた試す
  const waiting = game.state.customShrines.find(shrine => shrine.check === 'waiting');
  const isCheckingRef = useRef(false);
  const triedRef = useRef(new Set<string>());
  useEffect(() => {
    if (!waiting || isBusy || isCheckingRef.current || listStatus !== 'ready' || triedRef.current.has(waiting.id)) return;
    isCheckingRef.current = true;
    triedRef.current.add(waiting.id);
    check(waiting).then(kind => {
      isCheckingRef.current = false;
      if (kind === 'found') {
        const settled = settleVisits(waiting.id);
        if (settled) onSettled(waiting, settled.reward);
        else setMessage(`「${waiting.name}」を、地図の印で確かめました`);
      } else if (kind && kind !== 'waiting') {
        setMessage(`「${waiting.name}」は地図の印で確かめられず、記録だけを残します`);
      }
    });
  }, [waiting, isBusy, listStatus, check, settleVisits, onSettled]);

  const filters: Array<{ id: Filter; label: string }> = [
    { id: 'great', label: `大社 ${GREAT_SHRINES.length}` },
    ...(tied.size < GOEN.length ? [{ id: 'goen' as const, label: 'まだ無いご縁' }] : []),
    ...(marked.size ? [{ id: 'marked' as const, label: `心に留めた社 ${marked.size}` }] : [])
  ];

  let notice = message;
  if (!notice && mapStatus === 'error') notice = '地図を読み込めませんでした。通信状況を確かめてください';

  return (
    <div className="explore">
      <div ref={containerRef} className="explore-map" aria-label="神社の地図" onPointerDown={() => setIsSearching(false)} />

      {mapStatus === 'loading' && (
        <p className="explore-map-loading" role="status">
          <i aria-hidden="true" />
          地図を広げています
        </p>
      )}

      <div className={`explore-panel ${isSearching && !selected ? 'searching' : ''} ${listStatus === 'loading' && !selected ? 'loading' : ''}`}>
        {selected ? (
          <ShrineDetail
            key={selected.id}
            shrine={game.state.customShrines.find(({ id }) => id === selected.id) ?? selected}
            game={game}
            shrines={allShrines}
            visitedIds={visitedIds}
            userLocation={userLocation}
            onClose={() => setSelected(null)}
            onSelect={setSelected}
            onArrived={onArrived}
            onReturn={onReturn}
            onCheck={check}
          />
        ) : (
          <>
            <div className="explore-search">
              <Icon name="search" size={20} />
              <input
                ref={searchRef}
                type="search"
                className="explore-search-input"
                placeholder="神社の名前や地名"
                aria-label="神社を検索"
                enterKeyHint="search"
                onFocus={() => setIsSearching(true)}
                onKeyDown={handleSearchKey}
                value={searchQuery}
                onChange={event => setSearchQuery(event.target.value)}
              />
              <button type="button" className="explore-locate" onClick={handleLocate} aria-busy={isLocating}>
                <Icon name="locate" size={20} />
                {isLocating ? '確認中' : '近くの神社'}
              </button>
            </div>
            <div className="explore-filters" role="group" aria-label="絞り込み">
              {filters.map(({ id, label }) => (
                <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(filter === id ? null : id)}>
                  {label}
                </button>
              ))}
            </div>
            {isLost && message ? (
              <div className="explore-near lost">
                <p role="status">{message}</p>
                <button type="button" className="button button-small" onClick={() => searchRef.current?.focus()}>
                  地名で探す
                </button>
              </div>
            ) : notice ? (
              <p className="explore-notice" role="status">{notice}</p>
            ) : (
              !userLocation && !query && !filter && !isSearching && (
                <button type="button" className="explore-near" onClick={handleLocate} aria-busy={isLocating}>
                  <Icon name="locate" size={24} />
                  <span>
                    <b>{isLocating ? '今いる場所を調べています…' : 'いまいる所の、近くの神社'}</b>
                    近い順に並べます。位置は保存しません
                  </span>
                  <Icon name="chevron" size={20} />
                </button>
              )
            )}

            {listStatus === 'error' ? (
              <div className="explore-empty">
                <p>神社の一覧を読み込めませんでした。</p>
                <button type="button" className="button button-small" onClick={retry}>
                  もう一度読み込む
                </button>
              </div>
            ) : listStatus === 'loading' ? (
              <p className="explore-empty" role="status">神社の一覧を読み込んでいます…</p>
            ) : (
              <ul className="explore-list" onTouchMove={closeKeyboard}>
                {results.map(({ shrine, distance }) => {
                  const great = findGreatShrine(shrine.id);
                  const goen = findGoen(shrine.name);
                  return (
                    <li key={shrine.id}>
                      <button
                        type="button"
                        className={great ? 'great' : ''}
                        onClick={() => {
                          setIsSearching(false);
                          setSelected(shrine);
                        }}
                      >
                        {great && <PartThumb id={toYashiroId(great)} size={56} />}
                        <span className="explore-name">
                          {shrine.name}
                          {visitedIds.has(shrine.id) && <em>参拝済み</em>}
                        </span>
                        <span className="explore-address">
                          {[goen && goen.id !== 'local' && goen.name, shrine.location.address].filter(Boolean).join(' ・ ')}
                        </span>
                        {distance !== null && <b>{formatDistance(distance)}</b>}
                      </button>
                    </li>
                  );
                })}
                <li className="explore-add">
                  {results.length === 0 && <p>「{searchQuery}」は見つかりませんでした。</p>}
                  <button type="button" className="button button-small" onClick={handleAdd}>
                    <Icon name="plus" size={18} />
                    今いる神社を地図に加える
                  </button>
                </li>
              </ul>
            )}
          </>
        )}
      </div>

      {isAdding && userLocation && (
        <AddShrineModal
          location={userLocation}
          shrines={allShrines}
          onClose={() => setIsAdding(false)}
          onOpen={shrine => {
            setIsAdding(false);
            setSelected(shrine);
          }}
          onAdd={shrine => {
            game.addShrine(shrine);
            setIsAdding(false);
            setSelected(shrine);
          }}
        />
      )}
    </div>
  );
};

export default Explore;
