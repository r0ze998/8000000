import React, { useEffect, useRef, useState } from 'react';
import { getPart } from '../../constants/shrineParts';
import { usePartThumbnail } from '../../hooks/usePartThumbnails';
import { GuestId, PartId } from '../../types';
import './PartList.css';

/** 部品の絵。画面に近づいてから描き、描き終わるまでは場所だけ確保する */
export const PartThumb: React.FC<{ id: PartId | GuestId; size: number }> = ({ id, size }) => {
  const holderRef = useRef<HTMLSpanElement>(null);
  const [isNear, setIsNear] = useState(false);
  const source = usePartThumbnail(id, isNear);

  useEffect(() => {
    const holder = holderRef.current;
    if (!holder || isNear) return undefined;
    const observer = new IntersectionObserver(
      entries => {
        if (entries.some(entry => entry.isIntersecting)) setIsNear(true);
      },
      { rootMargin: '160px' }
    );
    observer.observe(holder);
    return () => observer.disconnect();
  }, [isNear, source]);

  return source ? (
    <img className="part-thumb" src={source} width={size} height={size} alt="" draggable={false} />
  ) : (
    <span ref={holderRef} className="part-thumb" style={{ width: size, height: size }} />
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
