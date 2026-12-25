import React, { useMemo, useState } from 'react';
import ShrineMap from '../../common/ShrineMap';
import { shrines } from '../../../data/shrines';
import { UserLocation } from '../../../hooks/useShrineMap';
import './Explore.css';

const Explore: React.FC = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [userLocation, setUserLocation] = useState<UserLocation | null>(null);
  const [locationMessage, setLocationMessage] = useState<string | null>(null);

  const filteredShrines = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return shrines.filter(shrine =>
      [shrine.name, shrine.description, shrine.location.address].some(text =>
        text.toLowerCase().includes(query)
      )
    );
  }, [searchQuery]);

  const handleSearch = (event: React.ChangeEvent<HTMLInputElement>) => {
    setSearchQuery(event.target.value);
    setLocationMessage(null);
  };

  const handleLocate = () => {
    if (!navigator.geolocation) {
      setLocationMessage('この端末では現在地を使えません');
      return;
    }
    setLocationMessage('現在地を調べています...');
    navigator.geolocation.getCurrentPosition(
      position => {
        setLocationMessage(null);
        setUserLocation({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        });
      },
      () => setLocationMessage('現在地を取得できませんでした'),
      { timeout: 10000 }
    );
  };

  return (
    <div className="explore">
      <div className="explore-header">
        <h2>🗺️ 探索</h2>
        <div className="search-container">
          <input
            type="text"
            className="search-input"
            placeholder="神社を検索..."
            aria-label="神社を検索"
            value={searchQuery}
            onChange={handleSearch}
          />
          <button type="button" className="locate-button" onClick={handleLocate}>
            📍 現在地
          </button>
        </div>
      </div>

      <div className="explore-map">
        <ShrineMap
          shrines={filteredShrines}
          userLocation={userLocation}
          message={filteredShrines.length === 0 ? '見つかりませんでした' : locationMessage}
        />
      </div>
    </div>
  );
};

export default Explore;
