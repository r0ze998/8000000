import React, { useEffect, useState } from 'react';
import { useBreath } from '../../../hooks/useBreath';
import { touchSoftly } from '../../../utils/native';
import './BreathTouch.css';

/** すぐに離したとき。叱らず、やり方だけを添える */
export const SHORT_TEXT: [string, string] = ['ゆっくり押さえて吸います', '吸いきったら、離して吐きます'];

const isKey = (event: React.KeyboardEvent) => event.key === ' ' || event.key === 'Enter';

/** 息をする面。画面のどこを押さえても吸う息になり、押さえた所から、息の深さだけ波紋が広がる */
const BreathTouch: React.FC<{ breath: ReturnType<typeof useBreath> }> = ({ breath }) => {
  const { depth, state, press, release } = breath;
  const [touch, setTouch] = useState<{ x: number; y: number; turn: number } | null>(null);
  const isHeld = state === 'inhale' || state === 'full';

  const start = (x: number, y: number) => {
    setTouch(current => ({ x, y, turn: (current?.turn ?? 0) + 1 }));
    touchSoftly();
    press();
  };

  // 吸いきったことは、画面を見ていなくても分かるようにする
  useEffect(() => {
    if (state === 'full') touchSoftly();
  }, [state]);

  return (
    <>
      <button
        type="button"
        className="breath-touch"
        aria-label="押さえている間に息を吸い、離して吐く"
        onPointerDown={event => {
          if (!event.isPrimary || event.button !== 0) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          const box = event.currentTarget.getBoundingClientRect();
          start(event.clientX - box.left, event.clientY - box.top);
        }}
        onPointerUp={release}
        onPointerCancel={release}
        onContextMenu={event => event.preventDefault()}
        onKeyDown={event => {
          if (!isKey(event)) return;
          event.preventDefault();
          if (!event.repeat) start(event.currentTarget.clientWidth / 2, event.currentTarget.clientHeight / 2);
        }}
        onKeyUp={event => {
          if (!isKey(event)) return;
          event.preventDefault();
          release();
        }}
        onBlur={release}
      />
      {touch && (
        <span
          key={touch.turn}
          className={`breath-ripple ${isHeld ? 'held' : ''}`}
          style={{ left: touch.x, top: touch.y, '--depth': depth } as React.CSSProperties}
          aria-hidden="true"
        >
          <i />
          <i />
          <i />
        </span>
      )}
    </>
  );
};

export default BreathTouch;
