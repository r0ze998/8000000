import React, { useEffect, useRef } from 'react';
import { findDayCharm, getCharmName, getGrade, GRADE_NAMES, parseCharm } from '../../../constants/charms';
import { useCharmScene } from '../../../hooks/useCharmScene';
import { CharmId } from '../../../types';
import { PartThumb } from '../../common/PartList';
import './Charms.css';

interface CharmParcelProps {
  id: CharmId;
  isOpened: boolean;
  onOpen?: () => void;
  /** 選んだ品は、現れたところまで送る */
  isChosen?: boolean;
}

/** おみくじに付いてきた包み。押すとほどけて、縁起物が現れる。どの段でも、開き方は同じ */
const CharmParcel: React.FC<CharmParcelProps> = ({ id, isOpened, onOpen, isChosen = false }) => {
  const { containerRef, isFailed } = useCharmScene(id, isOpened);
  const ref = useRef<HTMLElement>(null);
  const found = parseCharm(id);

  // くじの紙の下にあるので、開いたら全体が見えるところまで送る
  const wasOpened = useRef(isOpened && !isChosen);
  useEffect(() => {
    if (!isOpened || wasOpened.current) return;
    wasOpened.current = true;
    ref.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [isOpened]);

  if (!found) return null;
  const { charm, look } = found;
  const grade = getGrade(charm.kind, look);
  return (
    <section ref={ref} className="charm-parcel" aria-label="一緒に来た縁起物">
      <div className="charm-stage">
        {isFailed ? <PartThumb id={isOpened ? id : 'musubi-1'} size={190} /> : <div ref={containerRef} className="charm-view" aria-hidden="true" />}
        {!isOpened && (
          <button type="button" className="charm-open" onClick={onOpen}>
            <span>包みをひらく</span>
          </button>
        )}
      </div>
      <div role="status" className="charm-words">
        {isOpened && (
          <>
            <small>{grade ? GRADE_NAMES[grade] : `${findDayCharm(charm.kind)?.day}だけの品`}</small>
            <b>{getCharmName(charm, look)}</b>
            <p>{charm.note}</p>
          </>
        )}
      </div>
    </section>
  );
};

export default CharmParcel;
