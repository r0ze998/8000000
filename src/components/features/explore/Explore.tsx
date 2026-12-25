import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { findGreatShrine, GREAT_SHRINES, toYashiroId } from '../../../constants/greatShrines';
import { useDebounce } from '../../../hooks/useDebounce';
import { useMediaQuery } from '../../../hooks/useMediaQuery';
import { useShrineDirectory } from '../../../hooks/useShrineDirectory';
import { ShrineGame } from '../../../hooks/useShrineGame';
import { useShrineMap } from '../../../hooks/useShrineMap';
import { Shrine } from '../../../types';
import { formatDistance } from '../../../utils/formatUtils';
import { getDistance, requestLocation, UserLocation } from '../../../utils/geoUtils';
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
  onVisited: (shrine: Shrine) => void;
  onPrayFromAfar: (shrine: Shrine) => void;
}

// カタカナで打っても、ひらがなの読みに当たるようにする
const normalize = (text: string) =>
  text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[ァ-ヶ]/g, char => String.fromCharCode(char.charCodeAt(0) - 0x60))
    .replace(/\s/g, '');

const Explore: React.FC<ExploreProps> = ({ game, focusShrineId, onVisited, onPrayFromAfar }) => {
  const { shrines: allShrines, status: listStatus, retry } = useShrineDirectory(game.state.customShrines);
  const [isGreatOnly, setIsGreatOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const query = normalize(useDebounce(searchQuery, 180));
  const [selected, setSelected] = useState<Shrine | null>(null);
  const [userLocation, setUserLocation] = useState<UserLocation | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const isWide = useMediaQuery('(min-width: 900px)');

  const shrines = useMemo(
    () => (isGreatOnly ? allShrines.filter(shrine => findGreatShrine(shrine.id)) : allShrines),
    [allShrines, isGreatOnly]
  );

  const isFocusedRef = useRef(false);
  useEffect(() => {
    if (isFocusedRef.current) return;
    const great = focusShrineId ? findGreatShrine(focusShrineId) : undefined;
    const ids = great ? [great.id, ...great.branches] : [focusShrineId];
    const target = ids.map(id => allShrines.find(shrine => shrine.id === id)).find(Boolean);
    if (!target) return;
    isFocusedRef.current = true;
    setSelected(target);
  }, [focusShrineId, allShrines]);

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
    const length = isGreatOnly ? Infinity : LIST_LENGTH;
    const matched = query
      ? searchable.filter(item => item.text.includes(query)).map(item => item.shrine)
      : shrines;
    if (!userLocation) return matched.slice(0, length).map(shrine => ({ shrine, distance: null }));
    return matched
      .map(shrine => ({ shrine, distance: getDistance(userLocation, shrine.location) }))
      .sort((a, b) => a.distance - b.distance)
      .slice(0, length);
  }, [query, searchable, shrines, userLocation, isGreatOnly]);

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
      return location;
    } catch (error) {
      setMessage((error as Error).message);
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

  const handleAdd = async () => {
    if (userLocation || (await locate())) setIsAdding(true);
  };

  let notice = message;
  if (!notice && mapStatus === 'error') notice = '地図を読み込めませんでした。通信状況を確かめてください';

  return (
    <div className="explore">
      <div ref={containerRef} className="explore-map" aria-label="神社の地図" onPointerDown={() => setIsSearching(false)} />

      <div className={`explore-panel ${isSearching && !selected ? 'searching' : ''}`}>
        {selected ? (
          <ShrineDetail
            key={selected.id}
            shrine={selected}
            game={game}
            userLocation={userLocation}
            onClose={() => setSelected(null)}
            onVisited={onVisited}
            onPrayFromAfar={onPrayFromAfar}
          />
        ) : (
          <>
            <div className="explore-search">
              <Icon name="search" size={20} />
              <input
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
            <button
              type="button"
              className="explore-great-only"
              aria-pressed={isGreatOnly}
              onClick={() => setIsGreatOnly(value => !value)}
            >
              写しを授かれる{GREAT_SHRINES.length}社だけを見る
            </button>
            {notice && <p className="explore-notice" role="status">{notice}</p>}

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
                        <span className="explore-address">{shrine.location.address}</span>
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
          onClose={() => setIsAdding(false)}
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
