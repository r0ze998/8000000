import React from 'react';
import { toAvatarPicture } from '../../../constants/avatar';
import { useAvatarPreview } from '../../../hooks/useAvatarPreview';
import { Avatar, Season } from '../../../types';
import Icon from '../../common/Icon';
import { PartThumb } from '../../common/PartList';
import './Avatar.css';

interface AvatarPreviewProps {
  avatar: Avatar;
  season: Season;
}

/** 小島に立つ見本。なぞるか、ボタンで回す */
const AvatarPreview: React.FC<AvatarPreviewProps> = ({ avatar, season }) => {
  const { containerRef, isFailed, turn } = useAvatarPreview(avatar, season);
  return (
    <div className="avatar-stage">
      {isFailed ? <PartThumb id={toAvatarPicture(avatar, 'body')} size={200} /> : <div ref={containerRef} className="avatar-view" />}
      {!isFailed && (
        <>
          <button type="button" className="avatar-turn" aria-label="左へ回す" onClick={() => turn(-1)}>
            <Icon name="chevron" size={22} />
          </button>
          <button type="button" className="avatar-turn" aria-label="右へ回す" onClick={() => turn(1)}>
            <Icon name="chevron" size={22} />
          </button>
        </>
      )}
    </div>
  );
};

export default AvatarPreview;
