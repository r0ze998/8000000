import React, { useMemo, useState } from 'react';
import { DEFAULT_AVATAR } from '../../../constants/avatar';
import { getGoen } from '../../../constants/goen';
import { getWear, isTailorable, PACKS, SLOTS, THREADS_PER_WEAR, WEAR, WearItem } from '../../../constants/wear';
import { useBilling } from '../../../hooks/useBilling';
import { ShrineGame } from '../../../hooks/useShrineGame';
import { WearId } from '../../../types';
import { tapForReward, tapLightly } from '../../../utils/native';
import { playBell, unlockSound } from '../../../utils/soundUtils';
import { getSeason } from '../../../utils/skyUtils';
import { countThreads, keepOwned, listGrantedWear, listOwnedWear, listTailorable, toggleWear } from '../../../utils/wear';
import Modal from '../../common/Modal';
import { PartThumb } from '../../common/PartList';
import AvatarPreview from './AvatarPreview';
import LookChoices from './LookChoices';
import PackList from './PackList';
import ThreadMeter from './ThreadMeter';
import './Avatar.css';

interface AvatarModalProps {
  game: ShrineGame;
  onExplore: () => void;
  onClose: () => void;
}

type AvatarView = 'look' | 'wear';
/** まだ手もとに無い装いを、どうすれば着られるか */
const describeSource = (item: WearItem): string => {
  const { from, period } = item;
  const source = 'goen' in from ? `${getGoen(from.goen).name}の社へ参拝すると授かります` : `「${PACKS.find(({ id }) => id === from.pack)?.name}」の組に入っています${isTailorable(item) ? `。糸${THREADS_PER_WEAR}本で仕立てることもできます` : ''}`;
  return period ? `${source}。毎年${period.from.join('月')}日から${period.to.join('月')}日まで` : source;
};

/** 分身の姿と装い。どれも、いつでも選び直せる */
const AvatarModal: React.FC<AvatarModalProps> = ({ game, onExplore, onClose }) => {
  const { avatar: saved, visits, tailored, settings } = game.state;
  const [avatar, setAvatar] = useState(saved ?? DEFAULT_AVATAR);
  const [view, setView] = useState<AvatarView>('wear');
  const [picked, setPicked] = useState<WearId | null>(null);
  const [opened] = useState(() => new Date());
  const billing = useBilling();
  const granted = useMemo(() => listGrantedWear(visits), [visits]);
  const owned = useMemo(() => listOwnedWear({ visits, tailored }, billing.snapshot), [visits, tailored, billing.snapshot]);
  const tried = Object.values(avatar.wear).filter(id => !owned.has(id)).map(getWear);

  const threads = countThreads(game.state);
  const tailorable = listTailorable(game.state, billing.snapshot);
  /** 糸を使う前に、もう一度確かめる */
  const [isAsking, setIsAsking] = useState(false);
  const tailor = (id: WearId) => {
    setIsAsking(false);
    if (!game.tailorWear(id)) return;
    if (settings.sound) {
      unlockSound();
      playBell();
    }
    tapForReward();
  };

  const wear = (id: WearId) => {
    tapLightly();
    setIsAsking(false);
    setPicked(avatar.wear[getWear(id).slot] === id ? null : id);
    setAvatar(current => toggleWear(current, id));
  };
  const save = () => {
    game.setAvatar(keepOwned(avatar, owned));
    onClose();
  };
  const pickedItem = picked && getWear(picked);
  /** いま糸で仕立てられる、選んだ装い */
  const ready = view === 'wear' && threads >= THREADS_PER_WEAR && pickedItem && tailorable.includes(pickedItem.id) ? pickedItem : null;
  const pickedVisit = picked && granted.get(picked);

  return (
    <Modal title="分身" onClose={onClose}>
      <div className="avatar">
        <h2>分身</h2>
        <div className="avatar-top">
          <AvatarPreview avatar={avatar} season={getSeason(opened)} />
          <div className="avatar-views" role="group" aria-label="選ぶもの">
            <button type="button" aria-pressed={view === 'look'} onClick={() => setView('look')}>姿</button>
            <button type="button" aria-pressed={view === 'wear'} onClick={() => setView('wear')}>
              装い <small>{owned.size} / {WEAR.length}</small>
            </button>
          </div>
        </div>

        {view === 'look' ? (
          <LookChoices avatar={avatar} onChange={setAvatar} />
        ) : (
          <>
            <p className="avatar-picked" role="status">
              {pickedItem ? (
                <>
                  <b>{pickedItem.name}</b>
                  {pickedItem.note}
                  <small>{pickedVisit ? `${pickedVisit.shrineName}の参拝で授かりました` : tailored.includes(pickedItem.id) ? '糸で仕立てました' : owned.has(pickedItem.id) ? 'お求めの組から' : describeSource(pickedItem)}</small>
                </>
              ) : (
                '押すと着けて、もう一度押すと外します。まだ手もとに無いものも、ここで試着できます。'
              )}
            </p>
            {tailorable.length > 0 && (
              <div className="avatar-threads">
                <ThreadMeter count={threads} />
                <p>
                  <b>糸 {threads}本</b>
                  {threads >= THREADS_PER_WEAR
                    ? '組の装いから好きな1つを選んで、仕立てられます。'
                    : `祈るか参拝した日に、1本届きます。あと${THREADS_PER_WEAR - threads}本で、組の装いを1つ仕立てられます。`}
                </p>
              </div>
            )}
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
                        onClick={event => {
                          const button = event.currentTarget;
                          wear(item.id);
                          // 下の欄が広がったあとで、押した装いを見える所へ戻す
                          requestAnimationFrame(() => button.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
                        }}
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
              setIsAsking(false);
              setPicked(id);
              setAvatar(current => (current.wear[getWear(id).slot] === id ? current : toggleWear(current, id)));
            }} />
          </>
        )}

        <div className="avatar-save">
          {isAsking && ready ? (
            <div className="avatar-tailor">
              <p role="status">糸を{THREADS_PER_WEAR}本使って「{ready.name}」を仕立てます。糸には戻せません。</p>
              <button type="button" className="button button-primary" onClick={() => tailor(ready.id)}>仕立てる</button>
              <button type="button" className="button" onClick={() => setIsAsking(false)}>やめる</button>
            </div>
          ) : (
            <>
              {tried.length > 0 && (
                <p>
                  試着中の{tried.map(({ name }) => `「${name}」`).join('')}は、外して決めます。
                  {tried.some(({ from }) => 'goen' in from) && (
                    <button type="button" onClick={onExplore}>参拝する社を探す</button>
                  )}
                </p>
              )}
              {ready && (
                <button type="button" className="button avatar-ready" onClick={() => setIsAsking(true)}>
                  糸{THREADS_PER_WEAR}本で「{ready.name}」を仕立てる
                </button>
              )}
              <button type="button" className="button button-primary" onClick={save}>
                この姿にする
              </button>
            </>
          )}
        </div>
        <p className="avatar-note">
          {view === 'look'
            ? 'いつでも選び直せます。選んだ姿は、この端末と記録の控えにだけ残ります。'
            : '装いは見た目だけのもので、強さや珍しさの差はありません。授かる装いは販売しません。糸も販売せず、期限もありません。アプリの中の絵で、神社の授与品ではありません。'}
        </p>
      </div>
    </Modal>
  );
};

export default AvatarModal;
