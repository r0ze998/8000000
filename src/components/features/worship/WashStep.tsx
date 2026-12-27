import React, { useEffect, useRef, useState } from 'react';
import { WaterBasin } from '../../../scene/water';
import { Season, Sky } from '../../../types';
import { tapLightly, touchSoftly } from '../../../utils/native';
import { playDrop, playWater, startAmbient } from '../../../utils/soundUtils';

interface WashStepProps {
  sky: Sky;
  season: Season;
  sound: boolean;
  /** 元日の若水 */
  isFirstWater?: boolean;
  onDone: () => void;
}

const PETAL_NAMES: Record<Season, string> = { spring: '花びら', summer: '葉', autumn: '紅葉', winter: '山茶花' };
/** 清まった水面を眺める間 */
const REST_MS = 2100;

/** 清める。水面をなでて、浮かんだ花びらを縁へ寄せる */
const WashStep: React.FC<WashStepProps> = ({ sky, season, sound, isFirstWater = false, onDone }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const basinRef = useRef<WaterBasin | null>(null);
  const pointer = useRef<{ x: number; y: number } | null>(null);
  const lastSound = useRef(0);
  const [isClear, setIsClear] = useState(false);
  // 水面を作り直さずに、いまの設定を読む
  const latest = useRef({ sound, onDone });
  latest.current = { sound, onDone };

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;
    try {
      basinRef.current = new WaterBasin(container, sky, season, {
        onClear: () => {
          setIsClear(true);
          tapLightly();
        },
        onDrop: () => {
          if (latest.current.sound) playDrop();
        }
      });
    } catch (error) {
      console.error('水面を描けませんでした:', error);
      latest.current.onDone();
      return undefined;
    }
    return () => {
      basinRef.current?.dispose();
      basinRef.current = null;
    };
  }, [sky, season]);

  useEffect(() => {
    if (!isClear) return undefined;
    const timer = setTimeout(() => latest.current.onDone(), REST_MS);
    return () => clearTimeout(timer);
  }, [isClear]);

  // 手水に、水が細く流れ続ける
  useEffect(() => {
    if (!sound) return undefined;
    const water = startAmbient('water');
    water?.setLevel(1);
    return () => water?.stop();
  }, [sound]);

  /** 水にふれた手ごたえ */
  const respond = (strength: number) => {
    if (performance.now() - lastSound.current < 130) return;
    lastSound.current = performance.now();
    touchSoftly();
    if (sound) playWater(strength);
  };

  const handleDown = ({ clientX, clientY, currentTarget, pointerId, isPrimary }: React.PointerEvent) => {
    if (!isPrimary) return;
    currentTarget.setPointerCapture(pointerId);
    pointer.current = { x: clientX, y: clientY };
    basinRef.current?.tap(clientX, clientY);
    respond(0.6);
  };

  const handleMove = ({ clientX, clientY }: React.PointerEvent) => {
    const from = pointer.current;
    if (!from) return;
    const [movedX, movedY] = [clientX - from.x, clientY - from.y];
    basinRef.current?.stroke(clientX, clientY, movedX, movedY);
    pointer.current = { x: clientX, y: clientY };
    respond(Math.min(1, Math.hypot(movedX, movedY) / 30));
  };

  const handleUp = () => {
    pointer.current = null;
  };

  return (
    <div className={`ritual-step ritual-wash ${isClear ? 'clear' : ''}`}>
      <div
        ref={containerRef}
        className="ritual-touch"
        onPointerDown={handleDown}
        onPointerMove={handleMove}
        onPointerUp={handleUp}
        onPointerCancel={handleUp}
      />
      <div className="ritual-head">
        <h1>{isClear ? '清まりました' : isFirstWater ? '若水' : '清める'}</h1>
        <p>{isClear ? '水面が、静かになりました' : `${isFirstWater ? '年のはじめの水です。' : ''}水面をなでて、${PETAL_NAMES[season]}を縁へ寄せます`}</p>
      </div>
      <div className="ritual-foot">
        <button
          type="button"
          className="button button-small"
          disabled={isClear}
          onClick={() => {
            basinRef.current?.bless();
            respond(1);
          }}
        >
          ひとすくいで清める
        </button>
      </div>
    </div>
  );
};

export default WashStep;
