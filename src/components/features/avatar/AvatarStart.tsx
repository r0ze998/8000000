import React, { useEffect, useRef, useState } from 'react';
import { DEFAULT_AVATAR, KINDS, toAvatarPicture } from '../../../constants/avatar';
import { Avatar, AvatarKind, AvatarRobe, Season } from '../../../types';
import { tapLightly } from '../../../utils/native';
import Icon from '../../common/Icon';
import { PartThumb } from '../../common/PartList';
import AvatarPreview from './AvatarPreview';
import LookChoices from './LookChoices';
import './Avatar.css';
import './AvatarStart.css';

/** 並んだときに見分けやすい、それぞれの着物。あとで選び直せる */
const ROBE_OF: Record<AvatarKind, AvatarRobe> = {
  person: 'indigo',
  fox: 'madder',
  tanuki: 'leaf',
  cat: 'wisteria',
  rabbit: 'sakura',
  kodama: 'linen'
};

const toStarter = (kind: AvatarKind): Avatar => ({ ...DEFAULT_AVATAR, kind, robe: ROBE_OF[kind] });

interface AvatarStartProps {
  season: Season;
  onChoose: (avatar: Avatar) => void;
}

/** はじめに、境内を歩く分身を選ぶ。こちらでは決めず、選ぶまで先へ進まない */
const AvatarStart: React.FC<AvatarStartProps> = ({ season, onChoose }) => {
  const [avatar, setAvatar] = useState<Avatar | null>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const isChosen = avatar !== null;

  // 画面が替わったら、上から読めるようにする
  useEffect(() => {
    titleRef.current?.focus();
  }, [isChosen]);

  if (!avatar) {
    return (
      <div className="avatar-start">
        <div className="avatar-start-lead">
          <h1 ref={titleRef} tabIndex={-1}>
            境内を歩く、
            <br />
            あなたの姿は
          </h1>
          <p>髪や着物は、このあと選べます。</p>
        </div>
        <ul className="avatar-lineup">
          {KINDS.map(({ id, name }) => (
            <li key={id}>
              <button
                type="button"
                onClick={() => {
                  tapLightly();
                  setAvatar(toStarter(id));
                }}
              >
                <PartThumb id={toAvatarPicture(toStarter(id), 'body')} size={148} />
                <span>{name}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  return (
    <div className="avatar-start avatar-start-detail">
      <div className="avatar-start-stage">
        <button type="button" className="avatar-start-back" aria-label="ほかの姿に戻る" onClick={() => setAvatar(null)}>
          <Icon name="chevron" size={24} />
        </button>
        <AvatarPreview avatar={avatar} season={season} />
      </div>
      <div className="avatar-start-panel">
        <h1 ref={titleRef} tabIndex={-1}>
          姿をととのえる
        </h1>
        <LookChoices avatar={avatar} onChange={setAvatar} />
        <div className="avatar-save">
          <button type="button" className="button button-primary" onClick={() => onChoose(avatar)}>
            この姿で境内へ
          </button>
        </div>
        <p className="avatar-note">いつでも選び直せます。選んだ姿は、この端末と記録の控えにだけ残ります。</p>
      </div>
    </div>
  );
};

export default AvatarStart;
