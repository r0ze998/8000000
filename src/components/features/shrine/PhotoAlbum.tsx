import React, { useState } from 'react';
import { useNear } from '../../../hooks/useNear';
import { usePhotoImage } from '../../../hooks/usePhotoImage';
import { ShrineGame } from '../../../hooks/useShrineGame';
import { AwayPhoto } from '../../../types';
import { getPhotoTitle } from '../../../utils/away';
import { formatDate } from '../../../utils/formatUtils';
import PhotoView from './PhotoView';

/** 一度に並べる枚数 */
const PAGE = 24;

const Print: React.FC<{ photo: AwayPhoto; onOpen: () => void }> = ({ photo, onOpen }) => {
  const { ref, isNear } = useNear<HTMLButtonElement>();
  const image = usePhotoImage(photo, isNear);
  return (
    <button ref={ref} type="button" className={photo.isOpened ? '' : 'new'} onClick={onOpen}>
      {image ? <img src={image} width={360} height={270} alt="" /> : <span className="photo-print-blank" />}
      <b>{getPhotoTitle(photo)}</b>
      <small>{formatDate(photo.at)}</small>
    </button>
  );
};

/** 留守の間に撮れた写真を、新しい順に並べる */
const PhotoAlbum: React.FC<{ game: ShrineGame }> = ({ game }) => {
  const [shown, setShown] = useState(PAGE);
  const [openId, setOpenId] = useState<string | null>(null);
  const photos = [...game.state.photos].reverse();
  const open = photos.find(({ id }) => id === openId);

  if (!photos.length) {
    return <p className="photo-album-empty">まだ写真はありません。会ったことのある生きものが留守の間に来ると、ときどき写真が残ります。</p>;
  }
  return (
    <>
      <ul className="photo-album">
        {photos.slice(0, shown).map(photo => (
          <li key={photo.id}>
            <Print photo={photo} onOpen={() => setOpenId(photo.id)} />
          </li>
        ))}
      </ul>
      {photos.length > shown && (
        <button type="button" className="button photo-album-more" onClick={() => setShown(shown + PAGE)}>
          前の写真も見る
        </button>
      )}
      {open && <PhotoView photo={open} game={game} onClose={() => setOpenId(null)} />}
    </>
  );
};

export default PhotoAlbum;
