import { memo, useRef } from 'react';
import { PERSON_IDS, type PersonId } from '../engine';
import { Portrait } from './bits';
import type { Expr } from './portraits';
import { stageUrl } from './rooms';

const STEP = 360 / PERSON_IDS.length;
const WALLS = 32;
const WALL_W = 295.5; // 半径 1500 の円筒を 32 枚の板で張る
const bg = (n: string) => ({ backgroundImage: `url("${stageUrl(n)}")` });

export interface Shot { pitch: number; dolly: number; roll: number; shift: number }
export const SHOTS: Shot[] = [
  { pitch: -3, dolly: 560, roll: -3, shift: -250 },
  { pitch: 1, dolly: 640, roll: 4, shift: 260 },
  { pitch: -5, dolly: 500, roll: 0, shift: -230 },
  { pitch: 0, dolly: 700, roll: -6, shift: 250 },
  { pitch: -4, dolly: 610, roll: 5, shift: -260 },
];
export const WIDE: Shot = { pitch: -9, dolly: -120, roll: 0, shift: 0 };

/** 棺を囲む円座。カメラは円の中心を軸に回り込み、発言者の正面に構える */
export const Court = memo(function Court({ focus, shot, exprs = {}, glitch, dark, gone }: {
  focus: PersonId; shot: Shot; exprs?: Partial<Record<PersonId, Expr>>; glitch?: 0 | 1 | 2 | 3; dark?: boolean; gone?: PersonId;
}) {
  const yaw = useRef(0);
  const target = PERSON_IDS.indexOf(focus) * STEP;
  // 近い側へ回る。360 度をまたいでも逆回転しない
  yaw.current += ((((target - yaw.current) % 360) + 540) % 360) - 180;
  return (
    <div className={`court ${dark ? 'dark' : ''}`} aria-hidden>
      <div className="world" style={{
        transform: `translateX(${shot.shift}px) translateZ(${shot.dolly}px) rotateZ(${shot.roll}deg) rotateX(${shot.pitch}deg) rotateY(${yaw.current}deg)`,
      }}>
        {Array.from({ length: WALLS }, (_, i) => (
          <div key={i} className="wall" style={{ transform: `rotateY(${(-i * 360) / WALLS}deg) translateZ(-1500px)`, ...bg('pano'), backgroundPositionX: -(WALLS / 2 + i - 0.5) * WALL_W }} />
        ))}
        <div className="coffin"><i className="sh" /><i className="s1" style={bg('end')} /><i className="s2" style={bg('end')} /><i className="s3" style={bg('side')} /><i className="s4" style={bg('side')} /><i className="top" style={bg('top')} /></div>
        {PERSON_IDS.map((p, i) => {
          const diff = Math.abs(((((i * STEP - target) % 360) + 540) % 360) - 180);
          return (
            <div key={p} className={`seat ${p === focus ? 'focus' : ''}`} style={{
              transform: `rotateY(${-i * STEP}deg) translateZ(-760px)`, opacity: p === gone ? 0 : diff > 110 ? 0 : 1,
            }}>
              <Portrait id={p} expr={exprs[p]} glitch={p === focus ? glitch : 0} />
            </div>
          );
        })}
        {PERSON_IDS.map((p, i) => {
          // カメラの手前に来る燭台は、画面を塞ぐので消す
          const diff = Math.abs((((((i + 0.5) * STEP - target) % 360) + 540) % 360) - 180);
          return <div key={p} className="candle" style={{ transform: `rotateY(${-(i + 0.5) * STEP}deg) translateZ(-900px)`, opacity: diff > 100 ? 0 : 1, ...bg('candle') }}><i /></div>;
        })}
      </div>
      <div className="vignette" />
    </div>
  );
});
