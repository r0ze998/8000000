import React, { useEffect, useRef, useState } from 'react';
import { getVariety, parseTree } from '../../../constants/trees';
import { usePhotoImage } from '../../../hooks/usePhotoImage';
import { AwayPhoto, PrayerRecord, TreeId, VisitRecord } from '../../../types';
import { getPhotoTitle } from '../../../utils/away';
import { formatDate } from '../../../utils/formatUtils';
import { CARD, CardArt, CardText, drawShareCard } from '../../../utils/shareCard';
import { sharePicture } from '../../../utils/sharePicture';
import Icon from '../../common/Icon';
import Modal from '../../common/Modal';
import VisitSeal from '../profile/VisitSeal';
import { RingDisc } from '../provenance/TreeRings';
import './ShareModal.css';

export type ShareSubject =
  | { kind: 'ring'; id: TreeId; prayers: PrayerRecord[] }
  | { kind: 'visit'; visit: VisitRecord }
  | { kind: 'photo'; photo: AwayPhoto };

/** 写しの絵が届くまで待つ、長さの上限 */
const WAIT_MS = 4000;

const formatDay = (time: number) => {
  const date = new Date(time);
  return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`;
};

/** 題と添え書き。人がつけた木の名前や、祈りの言葉は入れない */
const describe = (subject: ShareSubject): CardText => {
  switch (subject.kind) {
    case 'ring': {
      const { id, prayers } = subject;
      const look = parseTree(id);
      const first = prayers[0];
      return {
        title: `${look ? getVariety(look).name : '木'}の年輪`,
        note: [first && `${formatDay(first.timestamp)}に植えて`, `${prayers.length}回の祈り`].filter(Boolean).join('、')
      };
    }
    case 'visit':
      return { title: '参拝の印', note: formatDay(subject.visit.timestamp) };
    default:
      return { title: getPhotoTitle(subject.photo), note: `留守の間の写真　${formatDay(subject.photo.at)}` };
  }
};

/** 写しの絵を、描き終わるまで待つ */
const waitForPicture = async (element: HTMLElement) => {
  for (let waited = 0; waited < WAIT_MS && element.querySelector('.visit-seal-shrine > :not(img)'); waited += 100) {
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  await Promise.all(Array.from(element.querySelectorAll('img')).map(image => image.decode().catch(() => undefined)));
};

/** 記録を1枚の絵にして、確かめてから渡す。送り先は、本人が端末の画面で選ぶ */
const ShareModal: React.FC<{ subject: ShareSubject; onClose: () => void }> = ({ subject, onClose }) => {
  const sourceRef = useRef<HTMLDivElement>(null);
  const [image, setImage] = useState<string | null | undefined>(undefined);
  const [hasName, setHasName] = useState(true);
  const [now] = useState(() => Date.now());

  return (
    <Modal title="1枚の絵にする" onClose={onClose}>
      <div className="share">
        <h2>1枚の絵にする</h2>
        {image ? (
          <img src={image} width={CARD.width} height={CARD.height} alt={`${describe(subject).title}の絵`} />
        ) : (
          <div className="share-blank" role="status">{image === null ? 'この端末では絵を描けませんでした' : '描いています'}</div>
        )}
        {subject.kind === 'visit' && (
          <label className="share-name">
            神社の名前を入れる
            <input type="checkbox" role="switch" className="profile-switch" checked={hasName} onChange={event => setHasName(event.target.checked)} />
          </label>
        )}
        <button
          type="button"
          className="button button-primary"
          disabled={!image}
          onClick={() => image && sharePicture(image, `8000000-${subject.kind}-${formatDate(now).replace(/\//g, '-')}.jpg`)}
        >
          <Icon name="share" size={18} />
          保存・共有
        </button>
        <p>絵は端末の中で描きます。祈りの言葉や願いは入りません。</p>
      </div>
      <div ref={sourceRef} className="share-source" aria-hidden="true">
        {subject.kind === 'ring' && <RingDisc id={subject.id} prayers={subject.prayers} selected={-1} />}
        {subject.kind === 'visit' && <VisitSeal visit={subject.visit} size={280} />}
        {subject.kind === 'photo' ? (
          <PhotoSource photo={subject.photo} onReady={src => src && drawShareCard({ kind: 'photo', src }, describe(subject)).then(setImage, () => setImage(null))} />
        ) : (
          <Draw key={String(hasName)} source={sourceRef} subject={subject} hasName={hasName} onDraw={setImage} />
        )}
      </div>
    </Modal>
  );
};

const Draw: React.FC<{
  source: React.RefObject<HTMLDivElement>;
  subject: Exclude<ShareSubject, { kind: 'photo' }>;
  hasName: boolean;
  onDraw: (image: string | null) => void;
}> = ({ source, subject, hasName, onDraw }) => {
  useEffect(() => {
    let isActive = true;
    const draw = async () => {
      const root = source.current;
      const svg = root?.querySelector<SVGSVGElement>('svg');
      const seal = root?.querySelector<HTMLElement>('.visit-seal');
      if (!root || !svg) return;
      let art: CardArt = { kind: 'ring', svg };
      if (seal) {
        await waitForPicture(seal);
        art = { kind: 'seal', element: seal, hasName };
      }
      const image = await drawShareCard(art, describe(subject));
      if (isActive) onDraw(image);
    };
    draw().catch(error => {
      console.error('1枚の絵を描けませんでした:', error);
      if (isActive) onDraw(null);
    });
    return () => {
      isActive = false;
    };
    // 開いている間、元の記録は変わらない
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
};

const PhotoSource: React.FC<{ photo: AwayPhoto; onReady: (src: string | null) => void }> = ({ photo, onReady }) => {
  const src = usePhotoImage(photo);
  const onReadyRef = useRef(onReady);
  onReadyRef.current = onReady;
  useEffect(() => {
    if (src !== undefined) onReadyRef.current(src);
  }, [src]);
  return null;
};

export default ShareModal;
