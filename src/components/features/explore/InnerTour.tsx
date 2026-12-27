import React, { useMemo } from 'react';
import { listInnerIds } from '../../../constants/innerShrines';
import { Shrine } from '../../../types';
import { formatDistance } from '../../../utils/formatUtils';
import { getDistance } from '../../../utils/geoUtils';
import Icon from '../../common/Icon';
import './InnerTour.css';

interface InnerTourProps {
  /** 境内を持つ、大きな神社 */
  host: Shrine;
  shrines: Shrine[];
  visitedIds: Set<string>;
  onSelect: (shrine: Shrine) => void;
}

/** 境内めぐり。大きな神社の中の小さな社を並べ、お参りした社に印を付ける */
const InnerTour: React.FC<InnerTourProps> = ({ host, shrines, visitedIds, onSelect }) => {
  const inner = useMemo(() => {
    const ids = listInnerIds(host.id);
    return shrines
      .filter(shrine => shrine.hostId === host.id || ids.includes(shrine.id))
      .map(shrine => ({ shrine, distance: getDistance(host.location, shrine.location) }))
      .sort((a, b) => a.distance - b.distance);
  }, [host, shrines]);

  if (!inner.length) return null;
  return (
    <section className="inner-tour" aria-label="境内めぐり">
      <h3>境内めぐり</h3>
      <p>この境内にある、小さな社です。そばまで行くと、1社ずつお参りを記録できます。</p>
      <ul>
        {inner.map(({ shrine, distance }) => {
          const isVisited = visitedIds.has(shrine.id);
          return (
            <li key={shrine.id}>
              <button type="button" className={isVisited ? 'visited' : ''} onClick={() => onSelect(shrine)}>
                <span className="inner-tour-mark">{isVisited && <Icon name="check" size={16} />}</span>
                <span>
                  <b>{shrine.name}</b>
                  {isVisited ? 'お参りしました' : distance >= 20 ? `本社から約${formatDistance(distance)}` : '本社のすぐそば'}
                </span>
                <Icon name="chevron" size={20} />
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
};

export default InnerTour;
