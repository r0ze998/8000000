import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { KINDS, toAvatarPicture, toStarter } from '../../../constants/avatar';
import { LAND_STAGES } from '../../../constants/shrineParts';
import { useAir } from '../../../hooks/useAir';
import { useBreath } from '../../../hooks/useBreath';
import { useMediaQuery } from '../../../hooks/useMediaQuery';
import { useShrineScene } from '../../../hooks/useShrineScene';
import { Avatar, GameState, PlacedPart, Season, Sky } from '../../../types';
import { Backup, BACKUP_ACCEPT, READ_ERROR, readBackup } from '../../../utils/backup';
import { mayLoseRecords } from '../../../utils/deviceUtils';
import { tapForReward, tapLightly } from '../../../utils/native';
import { findTreePrayers, foundShrine } from '../../../utils/shrineGame';
import { playBell, playBreath, playPlace, unlockSound } from '../../../utils/soundUtils';
import KeepGuide from '../../common/KeepGuide';
import Modal from '../../common/Modal';
import { PartThumb } from '../../common/PartList';
import RingReveal from '../provenance/RingReveal';
import BreathTouch from '../worship/BreathTouch';
import './Founding.css';

/** 社が現れてから、鳥居、木、分身選びへ移るまでの間 */
const TORII_MS = 1700;
const TREE_MS = 3200;
const REST_MS = 6400;
/** ここまで吸えていれば、途中で離しても受け取る */
const ENOUGH = 0.5;

const NOTHING: PlacedPart[] = [];

type Step = 'breath' | 'rising' | 'avatar' | 'ring';

export interface FoundingResult {
  name: string;
  avatar: Avatar;
  startedAt: number;
  duration: number;
}

interface FoundingProps {
  state: GameState;
  sky: Sky;
  season: Season;
  onDone: (result: FoundingResult) => void;
  /** 控えから始める。読めなければ false */
  onRestore: (backup: Backup) => boolean;
  /** iPhone で記録を残す方法を読んだ */
  onReadGuide: () => void;
  /** 預けた島に戻る。預かる先が無い組み立てでは出さない */
  onLogin?: () => void;
}

/** 神社が生まれる場面。何も無い島にひと呼吸を届けると、社と鳥居と1本目の木が立つ。はじめの一度だけ */
const Founding: React.FC<FoundingProps> = ({ state, sky, season, onDone, onRestore, onReadGuide, onLogin }) => {
  const { sound } = state.settings;
  const [step, setStep] = useState<Step>('breath');
  const [openedAt] = useState(() => Date.now());
  /** 息が届いた時刻。木の姿はここから決まるので、見せた木がそのまま育つ */
  const [foundedAt, setFoundedAt] = useState<number | null>(null);
  /** 現れたものの数。敷石と鳥居、そのあとに木 */
  const [shown, setShown] = useState(0);
  const [avatar, setAvatar] = useState<Avatar | null>(null);
  const [name, setName] = useState('');
  const [isNaming, setIsNaming] = useState(false);
  const [isEarly, setIsEarly] = useState(false);
  const [isGuideOpen, setIsGuideOpen] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const isWide = useMediaQuery('(min-width: 900px)');
  const isShort = useMediaQuery('(max-height: 640px)');

  const rise = useCallback(() => {
    if (sound) playBell();
    tapForReward();
    setFoundedAt(at => at ?? Date.now());
    setStep('rising');
  }, [sound]);

  const depthRef = useRef(0);
  const breath = useBreath(() => {
    if (depthRef.current >= ENOUGH) rise();
    else setIsEarly(true);
  });
  const { depth, state: air } = breath;
  depthRef.current = depth;
  const isHeld = air === 'inhale' || air === 'full';
  useAir(sound && step === 'breath', depth);
  useEffect(() => {
    if (step === 'breath' && air === 'full') rise();
  }, [step, air, rise]);
  useEffect(() => {
    if (isHeld) setIsEarly(false);
  }, [isHeld]);

  const duration = foundedAt ? (foundedAt - openedAt) / 1000 : 0;
  const founded = useMemo(() => (foundedAt ? foundShrine(state, foundedAt, duration) : null), [state, foundedAt, duration]);
  const placed = useMemo(() => founded?.state.placed.slice(0, shown) ?? NOTHING, [founded, shown]);
  const rings = founded ? findTreePrayers(founded.state, founded.treeId) : [];

  useEffect(() => {
    if (step !== 'rising') return undefined;
    const timers = [
      setTimeout(() => {
        setShown(2);
        if (sound) playPlace();
        tapLightly();
      }, TORII_MS),
      setTimeout(() => {
        setShown(3);
        if (sound) playBreath(3);
        tapLightly();
      }, TREE_MS),
      setTimeout(() => setStep('avatar'), REST_MS)
    ];
    return () => timers.forEach(clearTimeout);
  }, [step, sound]);

  useEffect(() => {
    if (step === 'avatar' || step === 'ring') titleRef.current?.focus();
    if (step === 'ring' && sound) playBreath(5);
  }, [step, sound]);

  const hasPanel = step === 'avatar' || step === 'ring';
  const { containerRef } = useShrineScene({
    radius: LAND_STAGES[0].radius,
    placed,
    sky,
    season,
    inset: isWide
      ? { top: 40, bottom: 40, left: 0, right: hasPanel ? 460 : 0 }
      : { top: isShort ? 90 : 150, bottom: hasPanel ? (isShort ? 290 : 380) : 170, left: 0, right: 0 },
    avatar,
    interactive: false,
    founding: { breath: depth, isRisen: step !== 'breath' }
  });

  const handleFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      if (onRestore(await readBackup(file))) return;
    } catch {
      // 下で知らせる
    }
    setMessage(READ_ERROR);
  };

  const finish = () => {
    if (avatar && foundedAt) onDone({ name, avatar, startedAt: foundedAt, duration });
  };

  const isBegun = step !== 'breath';
  let lead = 'ゆっくり押さえて、息をひとつ';
  if (isBegun) lead = shown < 2 ? '社が、しずまりました' : shown < 3 ? '鳥居が、立ちました' : '最初の木が、芽ぶきました';
  else if (isHeld) lead = '吸って';
  else if (breath.isShort) lead = 'ゆっくり押さえて吸います';
  else if (isEarly) lead = 'もう少し、ゆっくり';

  return (
    <div className={`founding ${step}`} onPointerDown={sound ? unlockSound : undefined} onKeyDown={sound ? unlockSound : undefined}>
      <div ref={containerRef} className="founding-scene" />

      {step === 'breath' && <BreathTouch breath={breath} />}
      {!hasPanel && (
        <p key={isBegun ? lead : isHeld ? 'held' : 'wait'} className="founding-lead" role="status">
          {lead}
        </p>
      )}

      {step === 'breath' && (
        <div className={`founding-foot ${isHeld ? 'away' : ''}`}>
          {message && <p role="alert">{message}</p>}
          <p>
            登録しなくても、はじめられます。記録はこの端末の中に残ります。
            <a href="terms.html">利用規約</a>と<a href="privacy.html">プライバシーポリシー</a>に同意のうえ、お使いください。
          </p>
          <div>
            {mayLoseRecords() && (
              <button type="button" onClick={() => setIsGuideOpen(true)}>先に、ホーム画面へ置く</button>
            )}
            {onLogin && <button type="button" onClick={onLogin}>預けた島に戻る</button>}
            <button type="button" onClick={() => fileRef.current?.click()}>記録の控えから続ける</button>
          </div>
          <input ref={fileRef} type="file" accept={BACKUP_ACCEPT} hidden onChange={handleFile} />
        </div>
      )}

      {step === 'avatar' && (
        <section className="founding-panel" aria-labelledby="founding-title">
          <h1 ref={titleRef} id="founding-title" tabIndex={-1}>ここを歩く、あなたの姿は</h1>
          <ul>
            {KINDS.map(({ id, name: label }) => (
              <li key={id}>
                <button
                  type="button"
                  aria-pressed={avatar?.kind === id}
                  onClick={() => {
                    tapLightly();
                    setAvatar(toStarter(id));
                  }}
                >
                  <PartThumb id={toAvatarPicture(toStarter(id), 'body')} size={isShort ? 58 : 84} />
                  <span>{label}</span>
                </button>
              </li>
            ))}
          </ul>
          <button type="button" className="button button-primary" disabled={!avatar} onClick={() => setStep('ring')}>
            {avatar ? 'この姿にする' : '姿をひとつ選ぶ'}
          </button>
          <p>髪や着物も、あとからいつでも変えられます</p>
        </section>
      )}

      {step === 'ring' && founded && (
        <section className="founding-panel" aria-labelledby="founding-title">
          <h1 ref={titleRef} id="founding-title" tabIndex={-1} className="visually-hidden">1本目の年輪</h1>
          <RingReveal id={founded.treeId} prayers={rings} />
          {isNaming && (
            <input
              className="text-input"
              aria-label="あなたの神社の名前"
              value={name}
              maxLength={10}
              placeholder="マイ神社"
              autoComplete="off"
              enterKeyHint="done"
              onChange={event => setName(event.target.value)}
              onKeyDown={event => {
                if (event.key === 'Enter' && !event.nativeEvent.isComposing) event.currentTarget.blur();
              }}
              // 押して開いた欄なので、すぐ書けるようにする
              autoFocus
            />
          )}
          <button type="button" className="button button-primary" onClick={finish}>境内へ</button>
          {!isNaming && (
            <button type="button" className="founding-link" onClick={() => setIsNaming(true)}>この神社に、名前をつける</button>
          )}
        </section>
      )}

      {isGuideOpen && (
        <Modal title="記録を残すために" onClose={() => setIsGuideOpen(false)}>
          <div className="modal-form">
            <h2>先に、ホーム画面へ</h2>
            <p>iPhoneとiPadでは、ブラウザのままだと、7日ほど開かないうちに記録が消えることがあります。ホーム画面から始めると、記録が残りやすくなります。</p>
            <KeepGuide />
            <button
              type="button"
              className="button"
              onClick={() => {
                onReadGuide();
                setIsGuideOpen(false);
              }}
            >
              このままブラウザで始める
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default Founding;
