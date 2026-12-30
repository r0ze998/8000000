import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { findGoen, GOEN } from '../../../constants/goen';
import { findGreatShrine, GREAT_SHRINES, toYashiroId } from '../../../constants/greatShrines';
import { useDebounce } from '../../../hooks/useDebounce';
import { useMediaQuery } from '../../../hooks/useMediaQuery';
import { useShrineDirectory } from '../../../hooks/useShrineDirectory';
import { ShrineGame } from '../../../hooks/useShrineGame';
import { MapView, useShrineMap } from '../../../hooks/useShrineMap';
import { GoenId, Shrine } from '../../../types';
import { ArrivalReading } from '../../../types/ledger';
import { formatDistance } from '../../../utils/formatUtils';
import { getDistance, locateNow, locateQuietly, UserLocation } from '../../../utils/geoUtils';
import { findHomeShrine, getNearbyArea } from '../../../utils/nearby';
import { countGoen } from '../../../utils/shrineGame';
import Icon from '../../common/Icon';
import { PartThumb } from '../../common/PartList';
import ShrineDetail from './ShrineDetail';
import './Explore.css';

const LIST_LENGTH = 40;
/** これより近ければ、測り直しても地図を動かさない (m) */
const SAME_PLACE = 300;
const MEMORY_LIFE = 60 * 60 * 1000;

/** 開き直したときにすぐ出せるよう、アプリを閉じるまで覚えておく位置。端末には残さない */
let lastLocation: { location: UserLocation; at: number } | null = null;
const recallLocation = () => (lastLocation && Date.now() - lastLocation.at < MEMORY_LIFE ? lastLocation.location : null);

interface ExploreProps {
  game: ShrineGame;
  /** 開いたときに選んでおく神社の番号 */
  focusShrineId: string | null;
  onArrived: (shrine: Shrine, reading: ArrivalReading) => void;
  onReturn: () => void;
}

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

const Explore: React.FC<ExploreProps> = ({ game, focusShrineId, onArrived, onReturn }) => {
  const { shrines: allShrines, status: listStatus, retry } = useShrineDirectory();
  const [filter, setFilter] = useState<Filter | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const query = normalize(useDebounce(searchQuery, 180));
  const [selected, setSelected] = useState<Shrine | null>(null);
  const [userLocation, setUserLocation] = useState<UserLocation | null>(recallLocation);
  const [message, setMessage] = useState<string | null>(null);
  /** 現在地を使えなかった。地名から探す道を添える */
  const [isLost, setIsLost] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const [isSearching, setIsSearching] = useState(false);
  // 開くとすぐに調べはじめる
  const [isLocating, setIsLocating] = useState(true);
  const [view, setView] = useState<MapView>(null);
  /** 位置が分かったら、そこへ地図を寄せるか。先に自分で動かした人の地図は、動かさない */
  const shouldMoveRef = useRef(!focusShrineId);
  const centerRef = useRef<UserLocation | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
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

  const target = useMemo(() => {
    const great = focusShrineId ? findGreatShrine(focusShrineId) : undefined;
    const ids = great ? [great.id, ...great.branches] : [focusShrineId];
    return ids.map(id => allShrines.find(shrine => shrine.id === id)).find(Boolean) ?? null;
  }, [focusShrineId, allShrines]);
  const isFocusedRef = useRef(false);
  useEffect(() => {
    if (isFocusedRef.current) return;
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
  }, [focusShrineId, target, listStatus, bookmarks, toggleBookmark]);

  const visitedIds = useMemo(
    () => new Set(game.state.visits.map(visit => visit.shrineId)),
    [game.state.visits]
  );

  /** 近い神社の入る範囲。国外など、近くに1社も無ければ null */
  const nearbyArea = useMemo(() => userLocation && getNearbyArea(userLocation, allShrines), [userLocation, allShrines]);
  const origin = nearbyArea ? userLocation : null;

  const { ujigami } = game.state;
  const home = useMemo(() => findHomeShrine(visits, ujigami, allShrines), [visits, ujigami, allShrines]);
  /** 今いる場所が分からないあいだは、この社のまわりを並べる */
  const around = !origin && !query && !filter ? home : null;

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
    const from = origin ?? around?.location;
    if (!from) return matched.slice(0, length).map(shrine => ({ shrine, distance: null }));
    return matched
      .map(shrine => ({ shrine, distance: getDistance(from, shrine.location) }))
      .sort((a, b) => a.distance - b.distance)
      .slice(0, length)
      .map(({ shrine, distance }) => ({ shrine, distance: origin ? distance : null }));
  }, [query, searchable, shrines, origin, around, filter]);

  // 位置が分かったら、近くの神社が入るように寄せる
  useEffect(() => {
    if (!userLocation || !allShrines.length) return;
    if (!nearbyArea) {
      setMessage('近くに神社が見つかりませんでした。名前や地名で探せます');
      return;
    }
    const isSame = centerRef.current !== null && getDistance(centerRef.current, userLocation) < SAME_PLACE;
    const shouldMove = shouldMoveRef.current && !isSame;
    if (shouldMove) centerRef.current = userLocation;
    setView(current => (shouldMove || !current ? nearbyArea : current));
  }, [userLocation, nearbyArea, allShrines]);

  // それまでは、選んだ社か、縁のある社のまわりを出す。どちらも無ければ、位置が分かるのを待つ
  const anchor = selected ?? target ?? home;
  useEffect(() => {
    if (listStatus === 'loading') return;
    const area = anchor && getNearbyArea(anchor.location, allShrines);
    if (area) setView(current => current ?? area);
    else if (!isLocating || listStatus === 'error') setView(current => current ?? 'japan');
  }, [listStatus, anchor, allShrines, isLocating]);

  const { containerRef, status: mapStatus } = useShrineMap(
    shrines,
    visitedIds,
    selected,
    setSelected,
    userLocation,
    view,
    panelRef,
    isWide
  );

  const keepLocation = useCallback((location: UserLocation) => {
    lastLocation = { location, at: Date.now() };
    setUserLocation(location);
    setIsLost(false);
  }, []);

  useEffect(() => {
    let isGone = false;
    locateQuietly(!focusShrineId).then(location => {
      if (isGone) return;
      if (location) keepLocation(location);
      setIsLocating(false);
    });
    return () => {
      isGone = true;
    };
    // 開いたときに1度だけ
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const holdMap = () => {
    shouldMoveRef.current = false;
  };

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
    shouldMoveRef.current = true;
    centerRef.current = null;
    if (isLocating) return;
    setIsLocating(true);
    setMessage(null);
    try {
      keepLocation(await locateNow());
    } catch (error) {
      setMessage((error as Error).message);
      setIsLost(true);
    } finally {
      setIsLocating(false);
    }
  };

  const filters: Array<{ id: Filter; label: string }> = [
    { id: 'great', label: `大社 ${GREAT_SHRINES.length}` },
    ...(tied.size < GOEN.length ? [{ id: 'goen' as const, label: 'まだ無いご縁' }] : []),
    ...(marked.size ? [{ id: 'marked' as const, label: `心に留めた社 ${marked.size}` }] : [])
  ];

  let notice = message;
  if (!notice && mapStatus === 'error') notice = '地図を読み込めませんでした。通信状況を確かめてください';
  /** 大きな入口を出しているあいだは、検索の横の小さなボタンを出さない */
  const isNearOffered = !isLost && !notice && !userLocation && !query && !filter && !isSearching;

  return (
    <div className="explore">
      <div
        ref={containerRef}
        className="explore-map"
        aria-label="神社の地図"
        onPointerDown={() => {
          holdMap();
          setIsSearching(false);
        }}
        onWheel={holdMap}
        onKeyDown={holdMap}
      />

      {mapStatus === 'loading' && (
        <p className="explore-map-loading" role="status">
          <i aria-hidden="true" />
          地図を広げています
        </p>
      )}

      <div ref={panelRef} className={`explore-panel ${isSearching && !selected ? 'searching' : ''} ${listStatus === 'loading' && !selected ? 'loading' : ''}`}>
        {selected ? (
          <ShrineDetail
            key={selected.id}
            shrine={selected}
            game={game}
            shrines={allShrines}
            visitedIds={visitedIds}
            userLocation={userLocation}
            onClose={() => setSelected(null)}
            onSelect={setSelected}
            onArrived={onArrived}
            onReturn={onReturn}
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
                onFocus={() => {
                  holdMap();
                  setIsSearching(true);
                }}
                onKeyDown={handleSearchKey}
                value={searchQuery}
                onChange={event => setSearchQuery(event.target.value)}
              />
              {!isNearOffered && (
                <button type="button" className="explore-locate" onClick={handleLocate} aria-busy={isLocating}>
                  <Icon name="locate" size={20} />
                  {isLocating ? '確認中' : '近くの神社'}
                </button>
              )}
            </div>
            <div className="explore-filters" role="group" aria-label="絞り込み">
              {filters.map(({ id, label }) => (
                <button key={id} type="button" aria-pressed={filter === id} onClick={() => {
                    holdMap();
                    setFilter(filter === id ? null : id);
                  }}>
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
              isNearOffered && (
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
              <>
                {around && <p className="explore-around">「{around.name}」のまわりの神社</p>}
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
                            holdMap();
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
                  {results.length === 0 && (
                    <li className="explore-none">「{searchQuery}」は見つかりませんでした。別の書き方や、地名でも探せます</li>
                  )}
                </ul>
              </>
            )}
          </>
        )}
      </div>

    </div>
  );
};

export default Explore;
