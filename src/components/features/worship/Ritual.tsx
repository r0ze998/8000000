import React, { useEffect, useRef, useState } from 'react';
import { BIRTHDAY_TALE } from '../../../constants/birth';
import { Festival } from '../../../constants/festivals';
import { getKami } from '../../../constants/kami';
import { Gesture, nameGestures } from '../../../constants/manner';
import { getShownAvatar } from '../../../utils/wear';
import { Question, WORD_LENGTH } from '../../../constants/questions';
import { parseTree } from '../../../constants/trees';
import { useBreath, BreathState } from '../../../hooks/useBreath';
import { useMediaQuery } from '../../../hooks/useMediaQuery';
import { AvatarAct, usePrayerScene } from '../../../hooks/usePrayerScene';
import { useWakeLock } from '../../../hooks/useWakeLock';
import { GameState, Ritual as RitualResult, Season, Sky, TreeId } from '../../../types';
import { isBirthdayPrayer } from '../../../utils/birth';
import { getOwnGestures, isMourning } from '../../../utils/mourning';
import { tapLightly } from '../../../utils/native';
import { BREATHS, getBreathLift, getRitualTree } from '../../../utils/shrineGame';
import { playBow, playBreath, playClap, unlockSound } from '../../../utils/soundUtils';
import { describeReading, getTale } from '../../../utils/ujigami';
import Phrase from '../../common/Phrase';
import FestivalStep from './FestivalStep';
import WashStep from './WashStep';
import './Ritual.css';

interface RitualProps {
  prayerType: string;
  /** 育てる木。無ければ、新しく植える */
  treeId?: TreeId;
  question: Question;
  /** 行事の日なら、清めがその日の所作に替わる */
  festival: Festival | null;
  state: GameState;
  sky: Sky;
  season: Season;
  onFinish: (result: RitualResult) => void;
  onCancel: () => void;
}

type Step = 'wash' | 'ask' | 'breathe' | 'offer';

const STEPS: Array<{ id: Step[]; label: string }> = [
  { id: ['wash'], label: '清める' },
  { id: ['ask', 'breathe'], label: '向き合う' },
  { id: ['offer'], label: '納める' }
];

/** 言葉が種へ届くまでの時間 */
const FLY_MS = 1700;

/** 所作で祈る。水で清め、問いに向き合い、息で木を育て、選んだ作法で納める */
const Ritual: React.FC<RitualProps> = ({ prayerType, treeId, question, festival, state, sky, season, onFinish, onCancel }) => {
  const [step, setStep] = useState<Step>('wash');
  const [openedAt] = useState(() => Date.now());
  const { sound } = state.settings;
  useWakeLock();

  return (
    <div className="ritual">
      {step === 'wash' && festival && festival.id !== 'newyear' ? (
        <FestivalStep festival={festival} state={state} sky={sky} sound={sound} onDone={() => setStep('ask')} />
      ) : step === 'wash' ? (
        <WashStep sky={sky} season={season} sound={sound} isFirstWater={festival?.id === 'newyear'} onDone={() => setStep('ask')} />
      ) : (
        <Sanctuary
          step={step}
          onStep={setStep}
          prayerType={prayerType}
          treeId={treeId}
          question={question}
          state={state}
          sky={sky}
          season={season}
          onFinish={result => onFinish({ ...result, duration: (Date.now() - openedAt) / 1000 })}
        />
      )}
      <div className="ritual-bar">
        <ol className="ritual-steps" aria-label="祈りの順">
          {STEPS.map(({ id, label }) => (
            <li key={label} aria-current={id.includes(step) ? 'step' : undefined}>
              {id.includes('wash') && festival ? festival.step : label}
            </li>
          ))}
        </ol>
        <button type="button" onClick={onCancel}>
          やめる
        </button>
      </div>
    </div>
  );
};

interface SanctuaryProps extends Omit<RitualProps, 'festival' | 'onFinish' | 'onCancel'> {
  step: Exclude<Step, 'wash'>;
  onStep: (step: Step) => void;
  onFinish: (result: Omit<RitualResult, 'duration'>) => void;
}

/** 小島の前。問いから納めるまで、同じ木の前で過ごす */
const Sanctuary: React.FC<SanctuaryProps> = ({ step, onStep, prayerType, treeId, question, state, sky, season, onFinish }) => {
  const { sound } = state.settings;
  // 忌中のあいだは、神さまをお招きしない
  const [isQuiet] = useState(() => isMourning(state, Date.now()));
  const ujigami = isQuiet ? null : state.ujigami;
  const [isKamiShown, setIsKamiShown] = useState(false);
  const isWide = useMediaQuery('(min-width: 900px)');
  const isShort = useMediaQuery('(max-height: 640px)');
  const [answer, setAnswer] = useState<{ word: string; startedAt: number } | null>(null);
  const [pulse, setPulse] = useState(0);
  const [bow, setBow] = useState(0);
  const [claps, setClaps] = useState(0);
  const [offering, setOffering] = useState<AvatarAct>('stand');
  const avatar = getShownAvatar(state);

  const breath = useBreath(count => {
    tapLightly();
    if (sound) playBreath(count);
  });
  const { count, depth } = breath;

  // 息が増えると背が伸びる。組み立て直さず、その場で縦に伸ばす
  const grown = answer && getRitualTree(state, { prayerType, treeId, ...answer, breaths: BREATHS.usual });
  // 育てる木は、はじめから立っている。息がそろったところで、次の姿へ伸びる
  const isReached = step === 'offer' || count >= BREATHS.usual;
  const partId = treeId && !isReached ? treeId : grown;
  const { height = 0 } = (partId && parseTree(partId)) || {};
  // 今日の1本がもう育っていれば、祈っても姿は変わらない
  const isResting = treeId !== undefined && grown === treeId;
  const stretch = isResting
    ? 1
    : treeId
    ? getTall(Math.min(9, height + getBreathLift(count))) / getTall(height)
    : getTall(Math.max(count, BREATHS.least) - BREATHS.least) / getTall(BREATHS.usual - BREATHS.least);
  const isGrowing = breath.state === 'inhale' || breath.state === 'full';
  const progress = answer ? Math.min(1, (count + (isGrowing ? depth * 0.4 : 0)) / BREATHS.usual) : 0;

  // 伸びた瞬間に、光の輪を走らせる
  useEffect(() => {
    if (treeId && isReached) setPulse(value => value + 1);
  }, [treeId, isReached]);

  const { containerRef } = usePrayerScene({
    partId,
    isStanding: treeId !== undefined,
    progress: treeId && isReached ? 0 : step === 'offer' ? 1 : progress,
    breath: step === 'breathe' ? depth : 0.35,
    stretch,
    pulse,
    kamiId: ujigami?.kamiId,
    isKamiShown,
    avatar,
    avatarAct: step === 'breathe' ? 'breathe' : step === 'offer' ? offering : 'stand',
    bow,
    claps,
    radius: step === 'ask' || isShort ? 1.5 : 1.12,
    sky,
    season,
    inset:
      step === 'ask'
        ? { top: isShort ? 300 : 400, bottom: 20, left: 0, right: 0 }
        : { top: isWide || isShort ? 130 : 170, bottom: (isWide || isShort ? 150 : 200) + (step === 'offer' && ujigami ? (isShort ? 50 : 40) : 0), left: 0, right: 0 }
  });

  const handleAnswer = (word: string) => {
    if (sound) unlockSound();
    setAnswer({ word, startedAt: Date.now() });
  };

  // 言葉が種に届いてから、息の場面へ移る
  useEffect(() => {
    if (!answer || step !== 'ask') return undefined;
    const timer = setTimeout(() => {
      setPulse(value => value + 1);
      onStep('breathe');
    }, answer.word ? FLY_MS : 300);
    return () => clearTimeout(timer);
  }, [answer, step, onStep]);

  return (
    <div className={`ritual-step ritual-sanctuary ${avatar ? 'with-avatar' : ''}`} style={{ '--bow': bow } as React.CSSProperties}>
      <div ref={containerRef} className="ritual-scene" />
      {step === 'ask' && !answer && <Ask question={question} isPlanting={!treeId} onAnswer={handleAnswer} />}
      {step === 'ask' && answer?.word && (
        <p className="ritual-fly" aria-hidden="true">
          {answer.word}
        </p>
      )}
      {step === 'breathe' && <Breathe breath={breath} isResting={isResting} onDone={() => onStep('offer')} />}
      {step === 'offer' && answer && (
        <Offer
          sound={sound}
          gestures={getOwnGestures(state, state.ujigami, Date.now())}
          onBow={setBow}
          onGesture={setOffering}
          kami={ujigami && { name: ujigami.kamiName, reading: describeReading(ujigami.kamiName, ujigami.kamiId), tale: isBirthdayPrayer({ question: question.text }) ? BIRTHDAY_TALE : getTale(getKami(ujigami.kamiId), state.prayers.length) }}
          onAppear={() => {
            setPulse(value => value + 1);
            setIsKamiShown(true);
          }}
          onClap={() => {
            setPulse(value => value + 1);
            setClaps(value => value + 1);
          }}
          onDone={() => onFinish({ prayerType, ...(treeId && { treeId }), question: question.text, breaths: count, ...answer })}
        />
      )}
    </div>
  );
};

/** scene/trees.ts の背の高さと同じ式 */
const getTall = (height: number) => 0.86 + Math.min(9, height) * 0.034;

// =============================================================================
// 問い
// =============================================================================

const Ask: React.FC<{ question: Question; isPlanting: boolean; onAnswer: (word: string) => void }> = ({ question, isPlanting, onAnswer }) => {
  const [word, setWord] = useState('');

  return (
    <form
      className="ritual-head ritual-ask"
      onSubmit={event => {
        event.preventDefault();
        if (word.trim()) onAnswer(word.trim());
      }}
    >
      <h1><Phrase>{question.text}</Phrase></h1>
      <div className="ritual-words">
        {question.words.map(item => (
          <button key={item} type="button" aria-pressed={word === item} onClick={() => setWord(word === item ? '' : item)}>
            {item}
          </button>
        ))}
      </div>
      <input
        className="text-input"
        aria-label="ひとこと"
        placeholder="自分の言葉で書く"
        value={word}
        maxLength={WORD_LENGTH}
        autoComplete="off"
        enterKeyHint="done"
        onChange={event => setWord(event.target.value)}
      />
      <div className="ritual-ask-actions">
        <button type="button" className="button button-small" onClick={() => onAnswer('')}>
          胸にしまう
        </button>
        <button type="submit" className="button button-small button-primary" disabled={!word.trim()}>
          {isPlanting ? '種に込める' : '木に託す'}
        </button>
      </div>
      <p className="ritual-note">{isBirthdayPrayer({ question: question.text }) ? 'この言葉は、次の誕生日に自分へ届きます' : '言葉はこの端末にだけ残り、いつか木のそばで読み返せます'}</p>
    </form>
  );
};

// =============================================================================
// 息
// =============================================================================

const BREATH_TEXT: Record<BreathState, [string, string]> = {
  ready: ['押さえて、息を吸う', '画面のどこでも。自分の速さで'],
  inhale: ['吸って', '押さえたまま'],
  full: ['離して、吐く', '細く、長く'],
  exhale: ['吐いて', '吐ききったら、また押さえて']
};

const Breathe: React.FC<{ breath: ReturnType<typeof useBreath>; isResting: boolean; onDone: () => void }> = ({ breath, isResting, onDone }) => {
  const { count, state, press, release } = breath;
  const [title, note] = BREATH_TEXT[state];
  const canOffer = count >= BREATHS.least;
  const isGrown = count >= BREATHS.usual;

  // 最後の息を吐き終えたら、そのまま納めへ進む
  useEffect(() => {
    if (count >= BREATHS.most && state === 'ready') onDone();
  }, [count, state, onDone]);

  const isKey = (event: React.KeyboardEvent) => event.key === ' ' || event.key === 'Enter';

  return (
    <>
      <button
        type="button"
        className="ritual-touch"
        aria-label="押さえている間に息を吸い、離して吐く"
        onPointerDown={event => {
          if (!event.isPrimary || event.button !== 0) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          press();
        }}
        onPointerUp={release}
        onPointerCancel={release}
        onContextMenu={event => event.preventDefault()}
        onKeyDown={event => {
          if (!isKey(event)) return;
          event.preventDefault();
          if (!event.repeat) press();
        }}
        onKeyUp={event => {
          if (!isKey(event)) return;
          event.preventDefault();
          release();
        }}
        onBlur={release}
      />
      <div className="ritual-head ritual-through">
        <h1 key={title}>{title}</h1>
        <p>{isGrown && state === 'ready' ? (isResting ? '祈りが、年輪に残ります' : '木が育ちました。続けると、背が伸びます') : note}</p>
      </div>
      <div className="ritual-foot ritual-through">
        <p className="ritual-breaths" role="status" aria-label={`息 ${count}回`}>
          {Array.from({ length: Math.max(BREATHS.usual, Math.min(BREATHS.most, count)) }, (_, i) => (
            <i key={i} className={i < count ? 'done' : ''} />
          ))}
        </p>
        <button
          type="button"
          className={`button ${isGrown ? 'button-primary' : 'button-small'}`}
          style={{ visibility: canOffer ? 'visible' : 'hidden' }}
          onClick={onDone}
        >
          {isGrown ? '納める' : 'ここで納める'}
        </button>
      </div>
    </>
  );
};

// =============================================================================
// 納める。拝、拍手、合掌の順と回数は、設定による
// =============================================================================

const GESTURE_TEXT: Record<Gesture, [string, string]> = {
  bow: ['拝', '画面を下へなぞって、深くおじぎ'],
  clap: ['拍手', '画面をたたいて、手を打つ'],
  hush: ['しのび手', '画面にふれて、音を立てずに手を打つ'],
  palms: ['合掌', '画面にふれて、手を合わせる']
};
const GESTURE_MARK: Record<Gesture, string> = { bow: '拝', clap: '拍', hush: '拍', palms: '合' };
const BOW_MS = 750;
const CLAP_MS = 260;
const PALMS_MS = 1800;
/** 神さまが現れたあとに拝が無い作法では、話を読めるだけ待つ */
const TALE_MS = 6000;

interface OfferProps {
  gestures: Gesture[];
  sound: boolean;
  /** 手を合わせたあとに現れる神さま */
  kami: { name: string; reading: string; tale: string } | null;
  onAppear: () => void;
  /** 次の所作に移った。すべて終えると done */
  onGesture: (gesture: Gesture | 'done') => void;
  onBow: (depth: number) => void;
  onClap: () => void;
  onDone: () => void;
}

const Offer: React.FC<OfferProps> = ({ gestures, sound, kami, onAppear, onGesture, onBow, onClap, onDone }) => {
  const [index, setIndex] = useState(0);
  const downY = useRef<number | null>(null);
  const isBusy = useRef(false);
  const timers = useRef<Array<ReturnType<typeof setTimeout>>>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const gesture = gestures[index];
  useEffect(() => onGesture(gesture ?? 'done'), [gesture, onGesture]);
  // 手を合わせ終えると神さまが現れ、残りの拝はその前で行う
  const lastHand = gestures.length - 1 - [...gestures].reverse().findIndex(item => item !== 'bow');
  const isPresent = kami !== null && index > lastHand;
  const [title, note] = gesture ? GESTURE_TEXT[gesture] : ['納めました', 'お祈りを、受け取りました'];
  const later = (task: () => void, ms: number) => timers.current.push(setTimeout(task, ms));

  const next = () => {
    isBusy.current = false;
    setIndex(value => value + 1);
    if (index === lastHand && kami) onAppear();
    if (index < gestures.length - 1) return;
    if (!kami) later(onDone, 900);
    else later(onDone, index === lastHand ? TALE_MS : 1500);
  };

  const finishBow = () => {
    isBusy.current = true;
    if (sound) playBow();
    onBow(1);
    later(() => {
      tapLightly();
      onBow(0);
    }, BOW_MS);
    later(next, BOW_MS * 1.8);
  };

  const clap = () => {
    isBusy.current = true;
    if (sound && gesture === 'clap') playClap();
    tapLightly();
    onClap();
    later(next, gesture === 'palms' ? PALMS_MS : CLAP_MS);
  };

  const reach = () => Math.min(260, window.innerHeight * 0.3);
  const handleUp = (event: React.PointerEvent) => {
    if (downY.current === null) return;
    const moved = event.clientY - downY.current;
    downY.current = null;
    if (isBusy.current || gesture !== 'bow') return;
    // なぞりきれなくても、軽く押しただけでも、おじぎとして受け取る
    if (Math.abs(moved) < 10 || moved > reach() * 0.4) finishBow();
    else onBow(0);
  };

  return (
    <>
      <button
        type="button"
        className="ritual-touch"
        aria-label={`${title}。${note}`}
        disabled={!gesture}
        onPointerDown={event => {
          if (!event.isPrimary || isBusy.current) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          if (gesture !== 'bow') clap();
          else downY.current = event.clientY;
        }}
        onPointerMove={event => {
          if (downY.current === null || isBusy.current) return;
          onBow(Math.max(0, Math.min(1, (event.clientY - downY.current) / reach())) * 0.85);
        }}
        onPointerUp={handleUp}
        onPointerCancel={() => {
          downY.current = null;
          if (!isBusy.current) onBow(0);
        }}
        onContextMenu={event => event.preventDefault()}
        onKeyDown={event => {
          if ((event.key !== ' ' && event.key !== 'Enter') || event.repeat || isBusy.current) return;
          event.preventDefault();
          if (gesture !== 'bow') clap();
          else finishBow();
        }}
      />
      <div className="ritual-head ritual-through">
        {isPresent ? (
          <>
            <h1 key="kami" className="ritual-kami-name">
              {kami.name}
              {kami.reading && <small>{kami.reading}</small>}
            </h1>
            <p>{gesture ? 'おじぎをして、納めます' : title}</p>
          </>
        ) : (
          <>
            <h1 key={index}>{title}</h1>
            <p>{note}</p>
          </>
        )}
      </div>
      {isPresent && <p className="ritual-tale ritual-through" role="status"><Phrase>{kami.tale}</Phrase></p>}
      <ol className={`ritual-gestures ${gestures.length > 8 ? 'many' : gestures.length > 5 ? 'some' : ''}`} aria-label={nameGestures(gestures)}>
        {gestures.map((item, i) => (
          <li key={i} className={i < index ? 'done' : i === index ? 'now' : ''}>
            {GESTURE_MARK[item]}
          </li>
        ))}
      </ol>
    </>
  );
};

export default Ritual;
