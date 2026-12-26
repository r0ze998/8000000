import React from 'react';
import { KOU, KOU_COUNT } from '../../constants/koyomi';
import './YearRing.css';

const CENTER = 150;
const RADIUS = 130;

/** 夏至を上、冬至を下にして、時計回りに一年を並べる。返すのは度 */
const toAngle = (index: number) => 180 + 315 + index * 5;
const toPoint = (degrees: number, radius: number): [number, number] => {
  const a = (degrees * Math.PI) / 180;
  return [CENTER + Math.cos(a) * radius, CENTER + Math.sin(a) * radius];
};
const SEASONS = [
  { label: '春', index: 0 }, { label: '夏', index: 18 }, { label: '秋', index: 36 }, { label: '冬', index: 54 }
];

interface YearRingProps {
  today: number;
  /** 自分が生まれた候 */
  own?: number;
  /** 濃く見せる候 */
  marked: Set<number>;
  selected?: number;
  /** 渡すと、72 の目盛りをなぞって候を選べる */
  onSelect?: (index: number) => void;
}

/** 七十二候をひと回りに並べた、一年の輪 */
const YearRing: React.FC<YearRingProps> = ({ today, own, marked, selected, onSelect }) => {
  const handlePointer = (event: React.PointerEvent<SVGCircleElement>) => {
    if (event.type === 'pointermove' && !event.buttons) return;
    if (event.type === 'pointerdown') event.currentTarget.setPointerCapture(event.pointerId);
    const box = (event.currentTarget.ownerSVGElement as SVGSVGElement).getBoundingClientRect();
    const angle = (Math.atan2(event.clientY - box.top - box.height / 2, event.clientX - box.left - box.width / 2) * 180) / Math.PI;
    onSelect?.((((Math.floor((angle - toAngle(0)) / 5) % KOU_COUNT) + KOU_COUNT) % KOU_COUNT));
  };
  const [markX, markY] = toPoint(toAngle(today) + 2.5, RADIUS + 14);

  return (
    <svg className="year-ring" viewBox="0 0 300 300" aria-hidden="true">
      {KOU.map(({ index }) => {
        const angle = toAngle(index) + 2.5;
        const isChosen = index === selected;
        const [x1, y1] = toPoint(angle, RADIUS - (isChosen ? 14 : 7));
        const [x2, y2] = toPoint(angle, RADIUS + (isChosen ? 8 : 5));
        const state = isChosen ? 'chosen' : marked.has(index) ? 'marked' : '';
        return <line key={index} className={state} data-season={Math.floor(index / 18)} x1={x1} y1={y1} x2={x2} y2={y2} />;
      })}
      {SEASONS.map(({ label, index }) => {
        const [x, y] = toPoint(toAngle(index), RADIUS - 25);
        return <text key={label} x={x} y={y}>{label}</text>;
      })}
      <circle className="year-ring-today" cx={markX} cy={markY} r="3.5" />
      {own !== undefined && (
        <path
          className="year-ring-own"
          transform={`translate(${toPoint(toAngle(own) + 2.5, RADIUS + 13).join(' ')})`}
          d="M0-7 1.9-2.3 6.8-2 3 1.2 4.2 6 0 3.3-4.2 6-3 1.2-6.8-2-1.9-2.3z"
        />
      )}
      {onSelect && <circle className="year-ring-touch" cx={CENTER} cy={CENTER} r={RADIUS} onPointerDown={handlePointer} onPointerMove={handlePointer} />}
    </svg>
  );
};

export default YearRing;
