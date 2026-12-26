import React, { useState } from 'react';
import { DEFAULT_AVATAR, FACES, HAIR_COLORS, HAIRS, ROBES, SKINS, toAvatarPicture } from '../../../constants/avatar';
import { useAvatarPreview } from '../../../hooks/useAvatarPreview';
import { ShrineGame } from '../../../hooks/useShrineGame';
import { Avatar } from '../../../types';
import { tapLightly } from '../../../utils/native';
import { getSeason, getSky } from '../../../utils/skyUtils';
import Icon from '../../common/Icon';
import Modal from '../../common/Modal';
import { PartThumb } from '../../common/PartList';
import './AvatarModal.css';

interface AvatarModalProps {
  game: ShrineGame;
  onClose: () => void;
}

interface ChoicesProps<K extends keyof Avatar> {
  title: string;
  name: K;
  items: Array<{ id: Avatar[K]; name: string; color?: string }>;
  avatar: Avatar;
  onChoose: (key: K, value: Avatar[K]) => void;
}

/** 選択肢の1組。色は丸で、髪と顔は絵で見せる */
const Choices = <K extends keyof Avatar>({ title, name, items, avatar, onChoose }: ChoicesProps<K>) => {
  const chosen = items.find(({ id }) => id === avatar[name]);
  return (
    <fieldset className="avatar-choices">
      <legend>
        {title}
        <span>{chosen?.name}</span>
      </legend>
      <div className={items[0]?.color ? 'avatar-colors' : 'avatar-pictures'}>
        {items.map(item => (
          <label key={item.id}>
            <input
              type="radio"
              name={name}
              value={item.id}
              aria-label={item.name}
              checked={item.id === avatar[name]}
              onChange={() => onChoose(name, item.id)}
            />
            {item.color ? <i style={{ background: item.color }} /> : <PartThumb id={toAvatarPicture({ ...avatar, [name]: item.id })} size={68} />}
          </label>
        ))}
      </div>
    </fieldset>
  );
};

/** 分身の姿を選ぶ。どれも、いつでも選び直せる */
const AvatarModal: React.FC<AvatarModalProps> = ({ game, onClose }) => {
  const saved = game.state.avatar;
  const [avatar, setAvatar] = useState(saved ?? DEFAULT_AVATAR);
  const [opened] = useState(() => new Date());
  const { containerRef, isFailed, turn } = useAvatarPreview(avatar, getSky(game.state.settings.sky, opened), getSeason(opened));

  const choose = <K extends keyof Avatar>(key: K, value: Avatar[K]) => {
    tapLightly();
    setAvatar(current => ({ ...current, [key]: value }));
  };
  const close = () => {
    // 選ばずに閉じたら、はじめの姿のままにする
    if (!saved) game.setAvatar(DEFAULT_AVATAR);
    onClose();
  };
  const common = { avatar, onChoose: choose };

  return (
    <Modal title="分身の姿" onClose={close}>
      <div className="avatar">
        <h2>分身の姿</h2>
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
        <Choices title="髪型" name="hair" items={HAIRS} {...common} />
        <Choices title="髪の色" name="hairColor" items={HAIR_COLORS} {...common} />
        <Choices title="顔" name="face" items={FACES} {...common} />
        <Choices title="肌" name="skin" items={SKINS} {...common} />
        <Choices title="着物" name="robe" items={ROBES} {...common} />
        <p className="avatar-note">いつでも選び直せます。選んだ姿は、この端末と記録の控えにだけ残ります。</p>
        <button
          type="button"
          className="button button-primary avatar-save"
          onClick={() => {
            game.setAvatar(avatar);
            onClose();
          }}
        >
          この姿にする
        </button>
      </div>
    </Modal>
  );
};

export default AvatarModal;
