import React from 'react';
import { HAIR_COLORS, HAIRS, KINDS, ROBES, SKINS, toAvatarPicture } from '../../../constants/avatar';
import { Avatar } from '../../../types';
import { tapLightly } from '../../../utils/native';
import { PartThumb } from '../../common/PartList';
import './Avatar.css';

type LookKey = 'kind' | 'coat' | 'hair' | 'hairColor' | 'skin' | 'robe';

interface ChoicesProps<K extends LookKey> {
  title: string;
  name: K;
  items: Array<{ id: Avatar[K]; name: string; color?: string }>;
  avatar: Avatar;
  /** 絵で見せるときの切り取り方。無ければ色の丸 */
  picture?: 'head' | 'body';
  onChoose: (key: K, value: Avatar[K]) => void;
}

/** 選択肢の1組。装いに隠れないよう、絵は何も着けない姿で描く */
const Choices = <K extends LookKey>({ title, name, items, avatar, picture, onChoose }: ChoicesProps<K>) => {
  const chosen = items.find(({ id }) => id === avatar[name]);
  return (
    <fieldset className="avatar-choices">
      <legend>
        {title}
        <span>{chosen?.name}</span>
      </legend>
      <div className={picture ? 'avatar-pictures' : 'avatar-colors'}>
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
            {picture ? <PartThumb id={toAvatarPicture({ ...avatar, [name]: item.id, wear: {}, isMasked: false }, picture)} size={68} /> : <i style={{ background: item.color }} />}
          </label>
        ))}
      </div>
    </fieldset>
  );
};

interface LookChoicesProps {
  avatar: Avatar;
  onChange: (avatar: Avatar) => void;
}

/** 姿、髪、肌、着物の選択肢。はじめに選ぶ画面と、選び直す小窓で使う */
const LookChoices: React.FC<LookChoicesProps> = ({ avatar, onChange }) => {
  const choose = <K extends LookKey>(key: K, value: Avatar[K]) => {
    tapLightly();
    onChange({ ...avatar, [key]: value });
  };
  const common = { avatar, onChoose: choose };
  const kind = KINDS.find(({ id }) => id === avatar.kind);

  return (
    <>
      <Choices title="姿" name="kind" items={KINDS} picture="head" {...common} />
      {avatar.kind === 'person' ? (
        <>
          <Choices title="髪型" name="hair" items={HAIRS} picture="head" {...common} />
          <Choices title="髪の色" name="hairColor" items={HAIR_COLORS} {...common} />
          <Choices title="肌" name="skin" items={SKINS} {...common} />
        </>
      ) : (
        kind && <Choices title={avatar.kind === 'kodama' ? '葉' : '毛の色'} name="coat" items={kind.coats} {...common} />
      )}
      <Choices title="着物" name="robe" items={ROBES} picture="body" {...common} />
    </>
  );
};

export default LookChoices;
