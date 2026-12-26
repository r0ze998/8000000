import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { Festival } from '../../../constants/festivals';
import { useMediaQuery } from '../../../hooks/useMediaQuery';
import { BIRTH_LAMPS, createFestivalScene, FestivalEvents, FestivalScene, StagedFestival } from '../../../scene/festivals';
import { GameState, Sky } from '../../../types';
import { describeBirth, findLetter, getBirthTurn } from '../../../utils/birth';
import { tapLightly } from '../../../utils/native';
import { playBeans, playBreath, playFire, playWater, playWind } from '../../../utils/soundUtils';
import './FestivalStep.css';

interface FestivalStepProps {
  festival: Festival;
  state: GameState;
  sky: Sky;
  sound: boolean;
  onDone: () => void;
}

/** 終わった景色を眺める間。言葉が届いたときは、読めるだけ待つ */
const REST_MS = 2900;
const LETTER_MS = 5200;

const TEXT: Record<StagedFestival, { title: string; note: string; done: string; rest: string; help: string }> = {
  birthday: { title: '灯をともす', note: '灯を押すか、なぞって、ひと月ずつ', done: 'おめでとうございます', rest: 'この一年も、すこやかに', help: 'ひとつともす' },
  setsubun: { title: '鬼は外', note: '鬼を押して、豆をまきます', done: '福は内', rest: '春が、入ってきました', help: '豆をまく' },
  nagoshi: { title: '茅の輪をくぐる', note: '光をなぞって、道の点へ導きます', done: '祓われました', rest: '残りの半年も、すこやかに', help: '光にまかせて回る' },
  tanabata: { title: '短冊を結ぶ', note: '色を選んで、笹に飾ります', done: '星に届きました', rest: '天の川が、見えています', help: '' },
  jugoya: { title: '月を待つ', note: '雲をなでて、月から払います', done: '月が出ました', rest: '芒と団子を、供えました', help: 'ひと息で払う' },
  omisoka: { title: '年を送る', note: '画面を押して、火に薪をくべます', done: 'よい年を', rest: '今年を、見送りました', help: '薪をくべる' }
};
/** くぐるたびに、次の向きを伝える */
const TURNS = ['', '左へ回って、もう一度', '右へ回って、もう一度', '左へ回って、最後にもう一度', ''];
const COLORS = ['青', '赤', '黄', '白', '紫'];

/** 行事の日だけの所作。清めの代わりに行う */
const FestivalStep: React.FC<FestivalStepProps> = ({ festival, state, sky, sound, onDone }) => {
  const id = festival.id as StagedFestival;
  const containerRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<FestivalScene | null>(null);
  const pointer = useRef<{ x: number; y: number } | null>(null);
  const [count, setCount] = useState(0);
  const [hung, setHung] = useState<number[]>([]);
  const [isDone, setIsDone] = useState(false);
  const isShort = useMediaQuery('(max-height: 640px)');
  const latest = useRef({ sound, onDone });
  latest.current = { sound, onDone };
  const text = TEXT[id];

  // 大晦日は、今年残した言葉が火の粉と一緒に上がる。記録からは消えない
  const words = useMemo(() => {
    if (id !== 'omisoka') return [];
    const year = new Date().getFullYear();
    const own = state.prayers.filter(({ word, timestamp }) => word && new Date(timestamp).getFullYear() === year).map(({ word }) => word as string);
    // 一年の中から、間をあけて選ぶ
    return Array.from(new Set(own)).filter((_, i, all) => i % Math.max(1, Math.ceil(all.length / 5)) === 0).slice(0, 5);
  }, [id, state.prayers]);

  const { birth } = state;
  const letter = useMemo(() => (id === 'birthday' ? findLetter(state, Date.now()) : null), [id, state]);
  // 節分の翌日の立春から、年の星が替わる
  const nextTurn = id === 'setsubun' && birth ? getBirthTurn(birth, new Date().setHours(36, 0, 0, 0)).year : null;
  const birthView = useMemo(() => {
    if (id !== 'birthday' || !birth) return undefined;
    const { kou, moon } = describeBirth(birth, Date.now());
    return { kou: kou.index, moon: moon.phase };
  }, [id, birth]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;
    const handleSound: FestivalEvents['onSound'] = (kind, strength) => {
      if (!latest.current.sound) return;
      if (kind === 'beans') playBeans();
      else if (kind === 'pass' || kind === 'hang') playBreath(strength);
      else if (kind === 'light') playBreath(strength);
      else if (kind === 'wind') playWind(strength);
      else if (kind === 'fire') playFire();
      else {
        playBreath(6);
        playWater(0.3);
      }
    };
    try {
      sceneRef.current = createFestivalScene(id, container, sky, {
        onStep: value => {
          setCount(value);
          tapLightly();
        },
        onSound: handleSound,
        onDone: () => setIsDone(true)
      }, birthView);
    } catch (error) {
      console.error('行事の景色を描けませんでした:', error);
      latest.current.onDone();
      return undefined;
    }
    return () => {
      sceneRef.current?.dispose();
      sceneRef.current = null;
    };
  }, [id, sky, birthView]);

  useEffect(() => {
    sceneRef.current?.fit({ top: isShort ? 130 : 170, bottom: isShort ? 90 : 130, left: 0, right: 0 });
  }, [id, sky, isShort]);

  useEffect(() => {
    if (!isDone) return undefined;
    const timer = setTimeout(() => latest.current.onDone(), letter ? LETTER_MS : REST_MS);
    return () => clearTimeout(timer);
  }, [isDone, letter]);

  const hang = (color: number) => {
    if (hung.includes(color)) return;
    setHung([...hung, color]);
    sceneRef.current?.help(color);
  };

  const handleDown = ({ clientX, clientY, currentTarget, pointerId, isPrimary }: React.PointerEvent) => {
    if (!isPrimary || isDone) return;
    currentTarget.setPointerCapture(pointerId);
    pointer.current = { x: clientX, y: clientY };
    if (id === 'tanabata') {
      const next = COLORS.findIndex((_, i) => !hung.includes(i));
      if (next >= 0) hang(next);
    } else sceneRef.current?.down(clientX, clientY);
  };

  const handleMove = ({ clientX, clientY }: React.PointerEvent) => {
    const from = pointer.current;
    if (!from) return;
    sceneRef.current?.move(clientX, clientY, clientX - from.x, clientY - from.y);
    pointer.current = { x: clientX, y: clientY };
  };

  const handleUp = () => {
    pointer.current = null;
    sceneRef.current?.up();
  };

  return (
    <div className="ritual-step ritual-festival" data-festival={id} data-sky={id === 'nagoshi' ? undefined : 'night'}>
      <div
        ref={containerRef}
        className="ritual-touch"
        onPointerDown={handleDown}
        onPointerMove={handleMove}
        onPointerUp={handleUp}
        onPointerCancel={handleUp}
      />
      <div className="ritual-head ritual-through">
        <h1 key={String(isDone)}>{isDone ? text.done : text.title}</h1>
        <p role="status">{isDone ? (nextTurn ? `明日から、あなたは「${nextTurn.mark}」の年` : text.rest) : (id === 'nagoshi' && TURNS[count]) || (id === 'birthday' && count > 0 ? `あと${BIRTH_LAMPS - count}` : text.note)}</p>
      </div>
      {isDone && letter && (
        <p className="ritual-letter" role="status">
          <small>{letter.label}</small>
          {letter.word}
        </p>
      )}
      {words.slice(0, count).map((word, i) => (
        <p key={word} className="ritual-ember" style={{ '--side': i % 2 ? 1 : -1 } as React.CSSProperties} aria-hidden="true">
          {word}
        </p>
      ))}
      <div className={`ritual-foot ${isDone ? 'ritual-gone' : ''}`}>
        {id === 'tanabata' ? (
          <div className="ritual-tanzaku" role="group" aria-label="短冊の色">
            {COLORS.map((color, i) => (
              <button key={color} type="button" data-color={i} aria-label={`${color}の短冊を結ぶ`} disabled={hung.includes(i)} onClick={() => hang(i)} />
            ))}
          </div>
        ) : (
          <button type="button" className="button button-small" disabled={isDone} onClick={() => sceneRef.current?.help()}>
            {text.help}
          </button>
        )}
      </div>
    </div>
  );
};

export default FestivalStep;
