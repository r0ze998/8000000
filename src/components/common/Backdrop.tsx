import React from 'react';
import { createNoise } from '../../scene/noise';
import './Backdrop.css';

const WIDTH = 1440;
const HEIGHT = 900;

/** なだらかに起伏する稜線 */
const createRidge = (seed: number, base: number, height: number, scale: number): string => {
  const noise = createNoise(seed);
  const points: string[] = [];
  for (let x = 0; x <= WIDTH; x += 12) {
    const y = base - height * (noise(x / scale, seed) * 0.72 + noise(x / (scale * 0.34), seed + 3) * 0.28);
    points.push(`${x},${y.toFixed(1)}`);
  }
  return `M0,${HEIGHT} L${points.join(' L')} L${WIDTH},${HEIGHT} Z`;
};

const RIDGES = [
  { d: createRidge(12, 520, 150, 260), level: 1 },
  { d: createRidge(27, 575, 130, 200), level: 2 },
  { d: createRidge(41, 640, 105, 150), level: 3 }
];

const STARS = (() => {
  const noise = createNoise(3);
  return Array.from({ length: 90 }, (_, i) => ({
    x: noise(i * 7.3, 1.5) * WIDTH * 1.1 - 40,
    y: Math.pow(noise(i * 3.1, 9.5), 1.4) * 460,
    r: 0.7 + noise(i * 5.7, 4.5) * 1.5
  }));
})();

/** すやり霞。絵巻で場面のあいだに引く、端の丸い雲の帯 */
const Haze: React.FC<{ x: number; y: number; scale?: number; className: string }> = ({ x, y, scale = 1, className }) => (
  <g className={`backdrop-haze ${className}`} transform={`translate(${x} ${y}) scale(${scale})`}>
    <path d="M22 0h330a22 22 0 0 1 0 44H260a10 10 0 0 0 0 20h210a20 20 0 0 1 0 40H120a20 20 0 0 1 0-40h30a10 10 0 0 0 0-20H22a22 22 0 0 1 0-44z" />
    <path className="backdrop-haze-line" d="M40 12h250M282 78h170M140 92h120" />
  </g>
);

const MOON = { x: 850, y: 236, r: 46 };

/** 光っている側の形。phase は 0 が新月、0.5 が満月 */
const drawMoon = (phase: number): string => {
  const { x, y, r } = MOON;
  // 欠けぎわは、横につぶれた半円になる
  const edge = Math.cos(phase * Math.PI * 2);
  const isWaxing = phase < 0.5;
  const limb = isWaxing ? 1 : 0;
  const inner = edge > 0 ? 1 - limb : limb;
  return `M${x} ${y - r}A${r} ${r} 0 0 ${limb} ${x} ${y + r}A${(Math.abs(edge) * r).toFixed(1)} ${r} 0 0 ${inner} ${x} ${y - r}Z`;
};

/** 画面の奥に広がる空と山並み。色は時刻ごとの CSS 変数で変わる */
const Backdrop: React.FC<{ moon: number }> = React.memo(({ moon }) => (
  <svg className="backdrop" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
      <radialGradient id="backdrop-glow">
        <stop offset="0" stopColor="var(--orb)" stopOpacity="0.55" />
        <stop offset="1" stopColor="var(--orb)" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="backdrop-mist" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="var(--mist)" stopOpacity="0" />
        <stop offset="0.6" stopColor="var(--mist)" stopOpacity="0.92" />
        <stop offset="1" stopColor="var(--mist)" />
      </linearGradient>
      <linearGradient id="backdrop-fuji" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="var(--fuji)" />
        <stop offset="1" stopColor="var(--ridge-1)" />
      </linearGradient>
    </defs>

    <g className="backdrop-stars">
      {STARS.map(star => <circle key={`${star.x}`} cx={star.x} cy={star.y} r={star.r} />)}
    </g>
    <circle
      className="backdrop-glow"
      cx="830" cy="236" r="210"
      fill="url(#backdrop-glow)"
      style={{ '--moonlight': (1 - Math.cos(moon * Math.PI * 2)) / 2 } as React.CSSProperties}
    />
    <circle className="backdrop-orb" cx="830" cy="236" r="50" />
    <g className="backdrop-moon" transform={`rotate(24 ${MOON.x} ${MOON.y})`}>
      <circle cx={MOON.x} cy={MOON.y} r={MOON.r} opacity="0.1" />
      <path d={drawMoon(moon)} />
    </g>

    <path
      fill="url(#backdrop-fuji)"
      d="M330 600C470 552 566 440 628 322q8-13 20-9l13 6 12-8 14 8 12-7 12 5q8 3 13 13C786 440 890 556 1050 600z"
    />
    <path
      className="backdrop-snow"
      d="M590 390C604 368 616 345 628 322q8-13 20-9l13 6 12-8 14 8 12-7 12 5q8 3 13 13 18 34 38 66l-21-13-13 34-22-30-15 46-22-44-19 28-15-36z"
    />
    {RIDGES.map(ridge => (
      <path key={ridge.level} d={ridge.d} style={{ fill: `var(--ridge-${ridge.level})` }} />
    ))}
    <rect y="470" width={WIDTH} height={HEIGHT - 470} fill="url(#backdrop-mist)" />

    <Haze x={-60} y={150} scale={1.1} className="backdrop-haze-1" />
    <Haze x={430} y={438} scale={0.85} className="backdrop-haze-2" />
    <Haze x={980} y={330} scale={1.15} className="backdrop-haze-3" />
    <Haze x={730} y={690} scale={0.9} className="backdrop-haze-1" />
    <Haze x={180} y={760} scale={1.2} className="backdrop-haze-3" />
  </svg>
));

export default Backdrop;
