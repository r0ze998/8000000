import React, { useEffect, useMemo, useState } from 'react';
import { ISLAND_PICTURE, renderIslandPicture } from '../../../scene/islandPicture';
import { GameState, Season, Sky } from '../../../types';
import { formatDate } from '../../../utils/formatUtils';
import { hasCopies, pickIsland, toIslandUrl } from '../../../utils/islandLink';
import { drawShareCard } from '../../../utils/shareCard';
import { shareLink, sharePicture } from '../../../utils/sharePicture';
import Icon from '../../common/Icon';
import Modal from '../../common/Modal';
import './ShareModal.css';

interface IslandShareProps {
  state: GameState;
  shrineName: string;
  sky: Sky;
  season: Season;
  onClose: () => void;
}

/** 自分の島を、リンクか絵で見せる。相手に見えるものを、渡す前にそのまま見せる */
const IslandShare: React.FC<IslandShareProps> = ({ state, shrineName, sky, season, onClose }) => {
  const [withCopies, setWithCopies] = useState(false);
  const [withName, setWithName] = useState(false);
  const [image, setImage] = useState<string | null | undefined>(undefined);
  const [message, setMessage] = useState<string | null>(null);
  // 開いている間に、向こうの空や来客が変わっても描き直さない
  const [look] = useState({ state, sky, season, day: formatDate(Date.now()) });
  const island = useMemo(() => pickIsland(look.state, shrineName, { withCopies, withName }), [look, shrineName, withCopies, withName]);

  useEffect(() => {
    let isActive = true;
    setImage(undefined);
    renderIslandPicture(pickIsland(look.state, '', { withCopies, withName: false }), look.sky, look.season).then(
      next => isActive && setImage(next),
      error => {
        console.error('島の絵を描けませんでした:', error);
        if (isActive) setImage(null);
      }
    );
    return () => {
      isActive = false;
    };
  }, [look, withCopies]);

  const invite = async () => {
    try {
      setMessage((await shareLink(toIslandUrl(island), island.name ?? '小さな神社の島')) ? 'リンクを写しました。見せたい人に送ってください' : null);
    } catch {
      setMessage('この端末では、リンクを写せませんでした');
    }
  };
  const send = async () => {
    if (!image) return;
    const card = await drawShareCard({ kind: 'photo', src: image }, { title: island.name ?? 'わたしの神社', note: look.day });
    await sharePicture(card, `8000000-island-${look.day.replace(/\//g, '-')}.jpg`);
  };

  return (
    <Modal title="この島を見せる" onClose={onClose}>
      <div className="share island-share">
        <h2>この島を見せる</h2>
        {image ? (
          <img src={image} width={ISLAND_PICTURE.width} height={ISLAND_PICTURE.height} alt="相手に見える島" />
        ) : (
          <div className="share-blank" role="status">{image === null ? 'この端末では絵を描けませんでした' : '描いています'}</div>
        )}
        <div className="island-share-choices">
          <label className="share-name">
            神社の名前を入れる
            <input type="checkbox" role="switch" className="profile-switch" checked={withName} onChange={event => setWithName(event.target.checked)} />
          </label>
          {hasCopies(look.state) && (
            <label className="share-name">
              <span>
                参拝した大社の写しも見せる
                <small>行った神社が、相手に分かります</small>
              </span>
              <input type="checkbox" role="switch" className="profile-switch" checked={withCopies} onChange={event => setWithCopies(event.target.checked)} />
            </label>
          )}
        </div>
        <button type="button" className="button button-primary" onClick={invite}>
          <Icon name="share" size={18} />
          リンクで招く
        </button>
        <button type="button" className="button" disabled={!image} onClick={send}>絵にして送る</button>
        {message && <p className="island-share-message" role="status">{message}</p>}
        <p>
          入るのは、置いたもの、土地の広さ、分身の姿だけです。参拝や祈りの記録、言葉、氏神さまは入りません。リンクは、受け取った人ならだれでも開けて、あとから取り消せません。
        </p>
      </div>
    </Modal>
  );
};

export default IslandShare;
