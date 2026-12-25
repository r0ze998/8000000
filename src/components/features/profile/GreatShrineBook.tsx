import React, { useMemo, useState } from 'react';
import { findGreatShrine, GREAT_SHRINES, REGIONS, toYashiroId } from '../../../constants/greatShrines';
import { VisitRecord } from '../../../types';
import { PartThumb } from '../../common/PartList';
import './GreatShrineBook.css';

interface GreatShrineBookProps {
  visits: VisitRecord[];
  onOpenShrine: (id: string) => void;
}

/** 大きな神社の一覧。参拝した社だけ色がつく */
const GreatShrineBook: React.FC<GreatShrineBookProps> = ({ visits, onOpenShrine }) => {
  const visited = useMemo(
    () => new Set(visits.map(visit => findGreatShrine(visit.shrineId)?.id).filter(Boolean)),
    [visits]
  );
  const [regionName, setRegionName] = useState(() => {
    const latest = [...visits].reverse().map(visit => findGreatShrine(visit.shrineId)).find(Boolean);
    return (REGIONS.find(region => region.prefectures.includes(latest?.prefecture ?? '東京都')) ?? REGIONS[0])?.name;
  });
  const region = REGIONS.find(item => item.name === regionName);

  return (
    <section className="great-book">
      <h2>
        大社めぐり
        <span>{visited.size} / {GREAT_SHRINES.length}社</span>
      </h2>
      <div className="great-book-regions" role="group" aria-label="地方">
        {REGIONS.map(({ name, prefectures }) => {
          const shrines = GREAT_SHRINES.filter(shrine => prefectures.includes(shrine.prefecture));
          return (
            <button key={name} type="button" aria-pressed={name === regionName} onClick={() => setRegionName(name)}>
              {name}
              <small>{shrines.filter(shrine => visited.has(shrine.id)).length}/{shrines.length}</small>
            </button>
          );
        })}
      </div>
      {region?.prefectures.map(prefecture => {
        const shrines = GREAT_SHRINES.filter(shrine => shrine.prefecture === prefecture);
        return shrines.length > 0 && (
          <div key={prefecture} className="great-book-prefecture">
            <h3>{prefecture}</h3>
            <ul>
              {shrines.map(shrine => {
                const isVisited = visited.has(shrine.id);
                return (
                  <li key={shrine.id}>
                    <button
                      type="button"
                      className={isVisited ? 'visited' : ''}
                      onClick={() => onOpenShrine(shrine.id)}
                    >
                      <PartThumb id={toYashiroId(shrine)} size={92} />
                      <span>{shrine.name}</span>
                      <span className="visually-hidden">{isVisited ? '参拝済み' : '未参拝'}。地図で開く</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </section>
  );
};

export default GreatShrineBook;
