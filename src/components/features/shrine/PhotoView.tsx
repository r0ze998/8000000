import React, { useEffect, useState } from 'react';
import { usePhotoImage } from '../../../hooks/usePhotoImage';
import { ShrineGame } from '../../../hooks/useShrineGame';
import { AwayPhoto } from '../../../types';
import { getPhotoTitle } from '../../../utils/away';
import { formatDate, formatTurn } from '../../../utils/formatUtils';
import { sharePicture } from '../../../utils/sharePicture';
import Icon from '../../common/Icon';
import Modal from '../../common/Modal';
import ShareModal from '../share/ShareModal';
import './PhotoView.css';

interface PhotoViewProps {
  photo: AwayPhoto;
  game: ShrineGame;
  /** 写真帖を開く。写真帖から開いたときは渡さない */
  onOpenAlbum?: () => void;
  onClose: () => void;
}

/** 留守の間の写真を1枚、大きく見せる */
const PhotoView: React.FC<PhotoViewProps> = ({ photo, game, onOpenAlbum, onClose }) => {
  const image = usePhotoImage(photo);
  const [isSharing, setIsSharing] = useState(false);
  const { openPhoto } = game;
  const title = getPhotoTitle(photo);

  useEffect(() => {
    openPhoto(photo.id);
  }, [openPhoto, photo.id]);

  return (
    <Modal title="留守の間の写真" onClose={onClose}>
      <div className="photo-view">
        <figure>
          {image ? <img src={image} width={720} height={540} alt={title} /> : (
            <div className="photo-blank" role="status">{image === null ? 'この端末では写真を描けませんでした' : '現像しています'}</div>
          )}
          <figcaption>
            <b>{title}</b>
            {new Date(photo.at).getFullYear()}年{formatTurn(photo.at)}
          </figcaption>
        </figure>
        <div className="photo-view-actions">
          {onOpenAlbum && (
            <button type="button" className="button" onClick={onOpenAlbum}>
              写真帖
            </button>
          )}
          <button
            type="button"
            className="button"
            disabled={!image}
            onClick={() => image && sharePicture(image, `8000000-${formatDate(photo.at).replace(/\//g, '-')}.jpg`)}
          >
            <Icon name="share" size={18} />
            保存・共有
          </button>
        </div>
        <button type="button" className="photo-view-card" disabled={!image} onClick={() => setIsSharing(true)}>
          余白をつけて、1枚の絵にする
        </button>
      </div>
      {isSharing && <ShareModal subject={{ kind: 'photo', photo }} onClose={() => setIsSharing(false)} />}
    </Modal>
  );
};

export default PhotoView;
