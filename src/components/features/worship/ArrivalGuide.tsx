import React, { useEffect, useRef } from 'react';
import { findGoen, toGoenPart } from '../../../constants/goen';
import { findGreatShrine, toYashiroId } from '../../../constants/greatShrines';
import { isFourClaps } from '../../../constants/manner';
import { isMemorialShrine } from '../../../constants/memorialShrines';
import { PictureId } from '../../../hooks/usePartThumbnails';
import { Arrival } from '../../../types';
import Backdrop from '../../common/Backdrop';
import { PartThumb } from '../../common/PartList';
import Phrase from '../../common/Phrase';
import './ArrivalGuide.css';

/** enter は鳥居の前、away はお参りの間、back は戻ってきたとき */
export type ArrivalStep = 'enter' | 'away' | 'back';

interface ArrivalGuideProps {
  arrival: Arrival;
  step: ArrivalStep;
  isResting: boolean;
  moon: React.ComponentProps<typeof Backdrop>['moon'];
  onStep: (step: ArrivalStep) => void;
  /** お参りを終えて、参拝を記録する */
  onDone: () => void;
  /** 今日は記録しない */
  onLeave: () => void;
  /** いったん閉じる。境内からまた開ける */
  onClose: () => void;
}

/** 着いてから、お参りを終えるまで。神前では画面を閉じてもらい、記録は戻ってきてからにする */
const ArrivalGuide: React.FC<ArrivalGuideProps> = ({ arrival, step, isResting, moon, onStep, onDone, onLeave, onClose }) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const { shrineId, shrineName } = arrival;
  const isMemorial = isMemorialShrine(shrineName);
  const great = isMemorial ? null : findGreatShrine(shrineId);
  const goen = isMemorial ? null : findGoen(shrineName);
  const picture: PictureId = great ? toYashiroId(great) : goen ? toGoenPart(goen.id, 3) : 'lantern-stone';

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  const steps: Array<{ picture: PictureId; name: string; text: string }> = [
    { picture: 'torii-1', name: '鳥居', text: '一礼して、くぐります' },
    { picture: 'path-1', name: '参道', text: '真ん中を少しよけて歩きます' },
    { picture: 'temizu-1', name: '手水舎', text: '手と口を清めます。無ければ、そのままで' },
    {
      picture,
      name: '神前',
      text: isFourClaps(shrineName)
        ? 'この社では、二拝四拍手一拝が知られています'
        : '二拝二拍手一拝が広く知られた作法です。社の案内があれば、そちらに'
    }
  ];

  return (
    <dialog
      ref={dialogRef}
      className={`arrival-guide ${step}`}
      aria-label={`${shrineName}に着きました`}
      onCancel={event => {
        event.preventDefault();
        onClose();
      }}
    >
      <Backdrop moon={moon} />
      {step === 'enter' ? (
        <div key="enter" className="arrival-body">
          <header>
            <p>着きました</p>
            <h1><Phrase>{shrineName}</Phrase></h1>
          </header>
          <ol>
            {steps.map(({ picture: id, name, text }) => (
              <li key={name}>
                <PartThumb id={id} size={64} />
                <p>
                  <b>{name}</b>
                  {text}
                </p>
              </li>
            ))}
          </ol>
          {isResting && <p className="arrival-note">忌中のお参りは、控えるのが一般的です。土地や社で違うので、迷ったら神社にお尋ねください。</p>}
          <footer>
            <button type="button" className="button button-primary" onClick={() => onStep('away')}>
              お参りに行く
            </button>
            <button type="button" className="button button-plain" onClick={onDone}>
              もう済ませました
            </button>
          </footer>
        </div>
      ) : step === 'away' ? (
        <div key="away" className="arrival-body arrival-quiet">
          <h1>いってらっしゃい</h1>
          <p>
            <Phrase>画面を閉じて、ゆっくりお参りください。戻ってきたら、ここでお待ちしています。</Phrase>
          </p>
          <footer>
            <button type="button" className="button" onClick={onDone}>
              お参りを終えました
            </button>
          </footer>
        </div>
      ) : (
        <div key="back" className="arrival-body arrival-quiet">
          <PartThumb id={picture} size={190} />
          <p>{shrineName}</p>
          <h1><Phrase>お参りできましたか</Phrase></h1>
          <footer>
            <button type="button" className="button button-primary" onClick={onDone}>
              はい、お参りしました
            </button>
            <button type="button" className="button" onClick={() => onStep('away')}>
              まだ途中です
            </button>
            <button type="button" className="button button-plain" onClick={onLeave}>
              今日は記録しない
            </button>
          </footer>
        </div>
      )}
    </dialog>
  );
};

export default ArrivalGuide;
