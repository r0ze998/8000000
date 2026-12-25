import React from 'react';
import { getPart } from '../../constants/shrineParts';
import { useNear } from '../../hooks/useNear';
import { usePartThumbnail } from '../../hooks/usePartThumbnails';
import { FindId, GuestId, PartId } from '../../types';
import './PartList.css';

/** 部品の絵。画面に近づいてから描き、描き終わるまでは場所だけ確保する */
export const PartThumb: React.FC<{ id: PartId | GuestId | FindId; size: number }> = ({ id, size }) => {
  const { ref, isNear } = useNear<HTMLSpanElement>();
  const source = usePartThumbnail(id, isNear);

  return source ? (
    <img className="part-thumb" src={source} width={size} height={size} alt="" draggable={false} />
  ) : (
    <span ref={ref} className="part-thumb" style={{ width: size, height: size }} />
  );
};

/** 同じ部品をまとめ、数を添えて並べる */
const PartList: React.FC<{ parts: PartId[] }> = ({ parts }) => {
  const ids = Array.from(new Set(parts));
  return (
    <ul className="part-list">
      {ids.map(id => {
        const count = parts.filter(item => item === id).length;
        return (
          <li key={id} className="part-list-item">
            <PartThumb id={id} size={76} />
            <span>
              {getPart(id).name}
              {count > 1 && <b> ×{count}</b>}
            </span>
          </li>
        );
      })}
    </ul>
  );
};

export default PartList;
