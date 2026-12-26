import React from 'react';
import { getGoenLevel, getNextGoenLevel, GOEN, GOEN_LEVELS, toGoenPart } from '../../../constants/goen';
import { GoenId, VisitRecord } from '../../../types';
import { countGoen } from '../../../utils/shrineGame';
import { PartThumb } from '../../common/PartList';
import './GoenBook.css';

interface GoenBookProps {
  visits: VisitRecord[];
  onOpenGoen: (id: GoenId) => void;
}

/** 同じ神さまの社どうしの縁。結んだ縁は、境内に小さな社として建つ */
const GoenBook: React.FC<GoenBookProps> = ({ visits, onOpenGoen }) => {
  const counts = countGoen(visits);

  return (
    <section className="goen-book">
      <h2>
        ご縁
        <span>{counts.size} / {GOEN.length}</span>
      </h2>
      <p>
        日本の神社の多くは、もとの社から神さまを迎えてできました。同じ神さまの社をめぐると、
        境内の社が{GOEN_LEVELS.map(({ suffix, shrines }) => `${suffix}（${shrines}社）`).join('、')}と育ちます。
      </p>
      <ul>
        {GOEN.map(goen => {
          const count = counts.get(goen.id) ?? 0;
          const next = getNextGoenLevel(count);
          return (
            <li key={goen.id}>
              <button type="button" className={count ? 'tied' : ''} onClick={() => onOpenGoen(goen.id)}>
                <PartThumb id={toGoenPart(goen.id, getGoenLevel(count) || 1)} size={92} />
                <b>{goen.name}</b>
                <span>{!count ? 'まだ' : next ? `${count}社・あと${next.shrines - count}` : `${count}社`}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
};

export default GoenBook;
