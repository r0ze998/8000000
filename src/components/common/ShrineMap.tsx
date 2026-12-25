import React, { useEffect, useState } from 'react';
import { useShrineMap, UserLocation } from '../../hooks/useShrineMap';
import { Shrine } from '../../types';
import './ShrineMap.css';

const RARITY_LABELS: Record<Shrine['rarity'], string> = {
  legendary: '伝説',
  epic: '希少',
  rare: '珍しい',
  common: '一般',
};

interface ShrineMapProps {
  shrines: Shrine[];
  userLocation?: UserLocation | null;
  /** 地図の上に重ねて出す短い知らせ */
  message?: string | null;
  /** 長いページの途中に置くとき true */
  embedded?: boolean;
}

const ShrineMap: React.FC<ShrineMapProps> = ({
  shrines,
  userLocation = null,
  message = null,
  embedded = false,
}) => {
  const [selected, setSelected] = useState<Shrine | null>(null);
  const { containerRef, status } = useShrineMap(
    shrines,
    selected?.id ?? null,
    setSelected,
    userLocation,
    embedded
  );

  // 絞り込みで地図から消えた神社の説明は閉じる
  useEffect(() => {
    setSelected(current => (current && shrines.includes(current) ? current : null));
  }, [shrines]);

  let notice = message;
  if (status === 'loading') notice = '地図を読み込み中...';
  if (status === 'error') notice = '地図を読み込めませんでした。通信状況を確かめてください';

  return (
    <div className="shrine-map">
      <div ref={containerRef} className="shrine-map-canvas" />

      {notice && <p className="map-notice" role="status">{notice}</p>}

      {selected && (
        <div className="shrine-details">
          <button
            type="button"
            className="close-button"
            aria-label="閉じる"
            onClick={() => setSelected(null)}
          >
            ×
          </button>
          <h3 className="shrine-name">{selected.name}</h3>
          <span className={`shrine-rarity rarity-${selected.rarity}`}>
            {RARITY_LABELS[selected.rarity]}
          </span>
          <p className="shrine-description">{selected.description}</p>
          <p className="shrine-address">{selected.location.address}</p>
          {selected.benefits && (
            <div className="benefits-list">
              {selected.benefits.map(benefit => (
                <span key={benefit} className="benefit-tag">{benefit}</span>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default ShrineMap;
