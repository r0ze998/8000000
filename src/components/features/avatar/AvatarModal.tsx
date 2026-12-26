import React, { useMemo, useState } from 'react';
import { DEFAULT_AVATAR, HAIR_COLORS, HAIRS, KINDS, ROBES, SKINS, toAvatarPicture } from '../../../constants/avatar';
import { getGoen } from '../../../constants/goen';
import { getWear, PACKS, SLOTS, WEAR, WearItem } from '../../../constants/wear';
import { useAvatarPreview } from '../../../hooks/useAvatarPreview';
import { useBilling } from '../../../hooks/useBilling';
import { ShrineGame } from '../../../hooks/useShrineGame';
import { Avatar, WearId } from '../../../types';
import { tapLightly } from '../../../utils/native';
import { getSeason, getSky } from '../../../utils/skyUtils';
import { keepOwned, listGrantedWear, listOwnedWear, toggleWear } from '../../../utils/wear';
import Icon from '../../common/Icon';
import Modal from '../../common/Modal';
import { PartThumb } from '../../common/PartList';
import PackList from './PackList';
import './AvatarModal.css';

interface AvatarModalProps {
  game: ShrineGame;
  /** はじめに開く側 */
  initialView?: AvatarView;
  onExplore: () => void;
  onClose: () => void;
}

export type AvatarView = 'look' | 'wear';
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

/** まだ手もとに無い装いを、どうすれば着られるか */
const describeSource = ({ from }: WearItem): string =>
  'goen' in from ? `${getGoen(from.goen).name}の社へ参拝すると授かります` : `「${PACKS.find(({ id }) => id === from.pack)?.name}」の組に入っています`;

/** 分身の姿と装い。どれも、いつでも選び直せる */
const AvatarModal: React.FC<AvatarModalProps> = ({ game, initialView = 'look', onExplore, onClose }) => {
  const { avatar: saved, visits } = game.state;
  const [avatar, setAvatar] = useState(saved ?? DEFAULT_AVATAR);
  const [view, setView] = useState(initialView);
  const [picked, setPicked] = useState<WearId | null>(null);
  const [opened] = useState(() => new Date());
  const billing = useBilling();
  const { containerRef, isFailed, turn } = useAvatarPreview(avatar, getSky(game.state.settings.sky, opened), getSeason(opened));
  const granted = useMemo(() => listGrantedWear(visits), [visits]);
  const owned = useMemo(() => listOwnedWear(visits, billing.snapshot), [visits, billing.snapshot]);
  const tried = Object.values(avatar.wear).filter(id => !owned.has(id)).map(getWear);

  const choose = <K extends LookKey>(key: K, value: Avatar[K]) => {
    tapLightly();
    setAvatar(current => ({ ...current, [key]: value }));
  };
  const wear = (id: WearId) => {
    tapLightly();
    setPicked(avatar.wear[getWear(id).slot] === id ? null : id);
    setAvatar(current => toggleWear(current, id));
  };
  const save = () => {
    game.setAvatar(keepOwned(avatar, owned));
    onClose();
  };
  const close = () => {
    // 選ばずに閉じたら、はじめの姿のままにする
    if (!saved) game.setAvatar(DEFAULT_AVATAR);
    onClose();
  };
  const common = { avatar, onChoose: choose };
  const kind = KINDS.find(({ id }) => id === avatar.kind);
  const pickedItem = picked && getWear(picked);
  const pickedVisit = picked && granted.get(picked);

  return (
    <Modal title="分身" onClose={close}>
      <div className="avatar">
        <h2>分身</h2>
        <div className="avatar-top">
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
          <div className="avatar-views" role="group" aria-label="選ぶもの">
            <button type="button" aria-pressed={view === 'look'} onClick={() => setView('look')}>姿</button>
            <button type="button" aria-pressed={view === 'wear'} onClick={() => setView('wear')}>
              装い <small>{owned.size} / {WEAR.length}</small>
            </button>
          </div>
        </div>

        {view === 'look' ? (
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
        ) : (
          <>
            <p className="avatar-picked" role="status">
              {pickedItem ? (
                <>
                  <b>{pickedItem.name}</b>
                  {pickedItem.note}
                  <small>{pickedVisit ? `${pickedVisit.shrineName}の参拝で授かりました` : owned.has(pickedItem.id) ? 'お求めの組から' : describeSource(pickedItem)}</small>
                </>
              ) : (
                '押すと着けて、もう一度押すと外します。まだ手もとに無いものも、ここで試着できます。'
              )}
            </p>
            {SLOTS.map(slot => {
              const items = WEAR.filter(item => item.slot === slot.id);
              const current = avatar.wear[slot.id];
              return (
                <section key={slot.id} className="avatar-slot" aria-label={slot.name}>
                  <h3>
                    {slot.name}
                    <span>{current ? getWear(current).name : 'なし'}</span>
                  </h3>
                  <div className="avatar-items">
                    {[...items].sort((a, b) => Number(owned.has(b.id)) - Number(owned.has(a.id))).map(item => (
                      <button
                        key={item.id}
                        type="button"
                        className={owned.has(item.id) ? '' : 'away'}
                        aria-pressed={current === item.id}
                        aria-label={owned.has(item.id) ? item.name : `${item.name}を試着。${describeSource(item)}`}
                        onClick={() => wear(item.id)}
                      >
                        <PartThumb id={`wear-${item.id}`} size={62} />
                        <span>{item.name}</span>
                      </button>
                    ))}
                  </div>
                  {slot.id === 'mask' && current && current !== 'glasses' && (
                    <label className="avatar-masked">
                      顔にかぶる
                      <input
                        type="checkbox"
                        role="switch"
                        className="profile-switch"
                        checked={avatar.isMasked}
                        onChange={event => setAvatar({ ...avatar, isMasked: event.target.checked })}
                      />
                    </label>
                  )}
                </section>
              );
            })}
            <PackList billing={billing} owned={owned} onTry={id => {
              tapLightly();
              setPicked(id);
              setAvatar(current => (current.wear[getWear(id).slot] === id ? current : toggleWear(current, id)));
            }} />
          </>
        )}

        <div className="avatar-save">
          {tried.length > 0 && (
            <p>
              試着中の{tried.map(({ name }) => `「${name}」`).join('')}は、外して決めます。
              {tried.some(({ from }) => 'goen' in from) && (
                <button type="button" onClick={onExplore}>参拝する社を探す</button>
              )}
            </p>
          )}
          <button type="button" className="button button-primary" onClick={save}>
            この姿にする
          </button>
        </div>
        <p className="avatar-note">
          {view === 'look'
            ? 'いつでも選び直せます。選んだ姿は、この端末と記録の控えにだけ残ります。'
            : '装いは見た目だけのもので、強さや珍しさの差はありません。授かる装いは販売しません。アプリの中の絵で、神社の授与品ではありません。'}
        </p>
      </div>
    </Modal>
  );
};

export default AvatarModal;
