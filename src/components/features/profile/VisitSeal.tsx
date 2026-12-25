import React from 'react';
import { findGreatShrine, toYashiroId } from '../../../constants/greatShrines';
import { Season, VisitRecord } from '../../../types';
import { getSeason } from '../../../utils/skyUtils';
import { PartThumb } from '../../common/PartList';
import './VisitSeal.css';

const KANJI = ['〇', '一', '二', '三', '四', '五', '六', '七', '八', '九'];

const toKanji = (n: number): string => {
  const ones = n % 10;
  const tens = Math.floor(n / 10);
  return `${tens > 1 ? KANJI[tens] : ''}${tens > 0 ? '十' : ''}${ones > 0 ? KANJI[ones] : ''}`;
};

/** 同じ神社なら、いつも同じ絵柄になる番号 */
const pickScene = (id: string, count: number) =>
  Array.from(id).reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) % 9973, 7) % count;

// =============================================================================
// 季節の飾り
// =============================================================================

const PETAL = 'M0 0C-3.400-2.200-3.600-6.400-1.200-8.400L0-7.300 1.200-8.400C3.600-6.400 3.400-2.200 0 0z';
const MAPLE = 'M0 9V3.500L-3.200 4.800-2.600 3-7.600 1-5.900-.2-7.800-3.700-4.900-3.300-4.400-4.600-2.100-2.400-2.700-7.200-1.200-6.400 0-9.600 1.200-6.400 2.700-7.200 2.100-2.400 4.400-4.600 4.900-3.300 7.800-3.700 5.900-.2 7.600 1 2.600 3 3.200 4.800 0 3.500z';

const Blossom: React.FC<{ x: number; y: number; size?: number; fill: string }> = ({ x, y, size = 1, fill }) => (
  <g transform={`translate(${x} ${y}) scale(${size})`}>
    {[0, 72, 144, 216, 288].map(turn => <path key={turn} d={PETAL} fill={fill} transform={`rotate(${turn})`} />)}
    <circle r="1.5" fill="#e9a23b" />
  </g>
);

const Leaf: React.FC<{ x: number; y: number; turn: number; size?: number; fill: string }> = ({ x, y, turn, size = 1, fill }) => (
  <path d={MAPLE} fill={fill} transform={`translate(${x} ${y}) rotate(${turn}) scale(${size})`} />
);

const Flake: React.FC<{ x: number; y: number; size?: number }> = ({ x, y, size = 1 }) => (
  <g transform={`translate(${x} ${y}) scale(${size})`} fill="none" stroke="#8fb3cf" strokeWidth="1" strokeLinecap="round">
    {[0, 60, 120].map(turn => (
      <path key={turn} d="M0-7V7M-2.200-5.600L0-3.600 2.200-5.600M-2.200 5.600L0 3.600 2.200 5.600" transform={`rotate(${turn})`} />
    ))}
  </g>
);

const DECORATIONS: Record<Season, React.ReactNode> = {
  spring: (
    <>
      <path d="M100 4C84 8 76 15 62 15M84 9c-3 7-8 10-12 18" fill="none" stroke="#7a5236" strokeWidth="1.8" strokeLinecap="round" />
      <Blossom x={62} y={15} size={0.9} fill="#f6b3c5" />
      <Blossom x={77} y={11} fill="#f9c9d5" />
      <Blossom x={91} y={8} size={1.15} fill="#f4a5ba" />
      <Blossom x={71} y={27} size={0.8} fill="#f9c9d5" />
      <Blossom x={92} y={24} size={0.75} fill="#f6b3c5" />
      <path d={PETAL} fill="#f6b3c5" transform="translate(24 72) rotate(40) scale(.6)" />
      <path d={PETAL} fill="#f4a5ba" transform="translate(88 58) rotate(-60) scale(.6)" />
    </>
  ),
  summer: (
    <>
      <path d="M100 2C88 8 80 14 74 26M94 6C80 6 70 8 60 14" fill="none" stroke="#5f8d3d" strokeWidth="1.6" strokeLinecap="round" />
      {[[62, 13, 62], [71, 9, 40], [80, 8, 100], [76, 22, 10], [82, 15, -20], [90, 13, 20]].map(([x, y, turn]) => (
        <path key={`${x}`} d="M0 0C-3 5-2 11 0 15 2 11 3 5 0 0z" fill={(turn as number) % 40 ? '#6fa84e' : '#96c463'} transform={`translate(${x} ${y}) rotate(${turn})`} />
      ))}
      <circle cx="22" cy="74" r="1.4" fill="#f0c94a" />
      <circle cx="87" cy="55" r="1.4" fill="#f0c94a" />
    </>
  ),
  autumn: (
    <>
      <path d="M100 5C86 6 74 9 62 17M82 8c-2 7-6 11-9 19" fill="none" stroke="#7a5236" strokeWidth="1.6" strokeLinecap="round" />
      <Leaf x={62} y={17} turn={-60} fill="#e2562b" />
      <Leaf x={77} y={11} turn={20} fill="#f0953a" />
      <Leaf x={92} y={10} turn={-15} size={1.15} fill="#cf3f24" />
      <Leaf x={73} y={28} turn={40} size={0.85} fill="#e9a23b" />
      <Leaf x={90} y={26} turn={80} size={0.75} fill="#e2562b" />
      <Leaf x={22} y={74} turn={110} size={0.55} fill="#f0953a" />
    </>
  ),
  winter: (
    <>
      <path d="M100 6C86 8 78 12 68 22M88 8c-2 6-3 10-7 17" fill="none" stroke="#6d5a48" strokeWidth="1.5" strokeLinecap="round" />
      {[[66, 20], [71, 24], [66, 27], [79, 25], [84, 27], [80, 31], [90, 14], [95, 17]].map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="2.700" fill="#d8433a" />
      ))}
      <path d="M100 2C90 1 80 4 74 10 84 11 94 9 100 5z" fill="#fff" stroke="#c5d6e3" strokeWidth=".7" />
      <Flake x={24} y={76} size={0.8} />
      <Flake x={88} y={52} size={0.6} />
      <Flake x={14} y={84} size={0.5} />
    </>
  )
};

const TONES: Record<Season, { sun: string; far: string; near: string; ground: string }> = {
  spring: { sun: '#fbd9c2', far: '#d5dfe9', near: '#b9d0b4', ground: '#a5c78c' },
  summer: { sun: '#fbe3a6', far: '#c0dae2', near: '#8fbfa0', ground: '#6fa879' },
  autumn: { sun: '#f8cfa0', far: '#dccfd6', near: '#dcae7c', ground: '#c98c56' },
  winter: { sun: '#f6dcd4', far: '#d9e3ec', near: '#bccddb', ground: '#e8eff4' }
};

// =============================================================================
// 足もとの景色
// =============================================================================

const Torii: React.FC<{ x: number; y: number; size?: number }> = ({ x, y, size = 1 }) => (
  <g transform={`translate(${x} ${y}) scale(${size})`}>
    <path d="M-11 0L-9.500-24H-6.500L-7.500 0zM11 0L9.500-24H6.500L7.500 0zM-13-19H13V-16H-13zM-1.500-25H1.500V-18H-1.500z" fill="#d63f26" />
    <path d="M-16-29C-6-26.500 6-26.500 16-29L15-25C6-23.200-6-23.200-15-25z" fill="#d63f26" />
    <path d="M-17-31.500C-6-28.500 6-28.500 17-31.500L16.300-28.700C6-26.200-6-26.200-16.300-28.700z" fill="#33292a" />
  </g>
);

const Cedar: React.FC<{ x: number; y: number; size?: number; fill: string }> = ({ x, y, size = 1, fill }) => (
  <path d="M0-30L5-20H2.500L7.500-11H4L10-1H-10L-4-11H-7.500L-2.500-20H-5z" fill={fill} transform={`translate(${x} ${y}) scale(${size})`} />
);

const SCENES = [
  // 山の麓の鳥居
  (tone: typeof TONES[Season]) => (
    <>
      <path d="M-4 122C18 116 32 98 44 88l4 2 4-3 4 3 4-2C70 98 84 116 104 122V136H-4z" fill={tone.far} />
      <path d="M35 97c4-4 6-7 9-9l4 2 4-3 4 3 4-2c3 3 5 5 8 9l-5-1-4 5-5-5-4 6-4-5-5 3z" fill="#fff" />
      <path d="M-2 124C20 114 40 120 56 122 74 124 88 116 102 120V136H-2z" fill={tone.near} />
      <Cedar x={18} y={128} size={0.7} fill="#4c8260" />
      <Cedar x={27} y={130} size={0.5} fill="#6b9c74" />
      <Cedar x={85} y={128} size={0.75} fill="#4c8260" />
      <Torii x={54} y={132} size={0.86} />
      <path d="M-2 131C30 127 70 129 102 131V136H-2z" fill={tone.ground} />
    </>
  ),
  // 海に立つ鳥居
  (tone: typeof TONES[Season]) => (
    <>
      <path d="M-2 114C14 104 26 108 38 112 56 102 78 104 102 112V136H-2z" fill={tone.far} />
      <rect x="-2" y="113" width="104" height="24" fill="#9cc7d6" />
      <Torii x={50} y={126} size={0.95} />
      {[0, 1, 2].map(row =>
        Array.from({ length: 9 }, (_, i) => (
          <g key={`${row}-${i}`} transform={`translate(${i * 13 - (row % 2) * 6.5} ${126 + row * 5})`}>
            <circle r="6.500" fill={row === 0 ? '#6ba9bf' : row === 1 ? '#5597b0' : '#43859f'} stroke="#e8f4f6" strokeWidth=".8" />
            <circle r="3.500" fill="none" stroke="#e8f4f6" strokeWidth=".7" />
          </g>
        ))
      )}
    </>
  ),
  // 杜の社殿
  (tone: typeof TONES[Season]) => (
    <>
      <path d="M-2 116C20 100 34 110 50 104 70 98 86 106 102 112V136H-2z" fill={tone.far} />
      {[[8, 1.05], [20, 0.85], [82, 0.9], [93, 1.1]].map(([x, size]) => <Cedar key={x} x={x as number} y={130} size={size as number} fill="#4c8260" />)}
      <Cedar x={31} y={130} size={0.65} fill="#6b9c74" />
      <Cedar x={71} y={130} size={0.65} fill="#6b9c74" />
      <path d="M38 118H64V130H38z" fill="#fbf6ea" stroke="#7a5236" strokeWidth="1.2" />
      <path d="M47 120H55V130H47z" fill="#a97a4a" />
      <path d="M31 119C39 115 43 108 45 103H57C59 108 63 115 71 119z" fill="#4a9484" />
      <path d="M43 101H59V104H43zM43 103L39 96M46 103L42 96M59 103L63 96M56 103L60 96" fill="#2f6a60" stroke="#c9973c" strokeWidth="1.2" />
      <path d="M-2 130C30 127 70 128 102 130V136H-2z" fill={tone.ground} />
    </>
  )
];

/** 参拝した日に押す印。神社が授ける御朱印ではなく、このアプリの記録 */
const VisitSeal: React.FC<{ visit: VisitRecord; size: number }> = ({ visit, size }) => {
  const date = new Date(visit.timestamp);
  const season = getSeason(date);
  const tone = TONES[season];
  const drawScene = SCENES[pickScene(visit.shrineId, SCENES.length)] as typeof SCENES[number];

  const great = findGreatShrine(visit.shrineId);
  const name = visit.shrineName.slice(0, 10);
  // 長い名前は2行に分ける
  const lines = name.length > 5 ? [name.slice(0, Math.ceil(name.length / 2)), name.slice(Math.ceil(name.length / 2))] : [name];
  const longest = Math.max(...lines.map(line => line.length));

  return (
    <div className={`visit-seal ${great ? 'great' : ''}`} style={{ width: size, height: size * 1.36 }}>
      <svg viewBox="0 0 100 136" aria-hidden="true">
        <circle cx="50" cy="54" r="33" fill={tone.sun} />
        {great ? <path d="M-2 112C16 102 32 108 50 103 70 98 86 105 102 110V136H-2z" fill={tone.far} /> : drawScene(tone)}
        {DECORATIONS[season]}
        <rect x="3" y="3" width="94" height="130" rx="2" fill="none" stroke="#c9a24e" strokeWidth=".8" />
      </svg>
      {great && (
        <span className="visit-seal-shrine">
          <PartThumb id={toYashiroId(great)} size={size * 0.7} />
        </span>
      )}
      <span className="visit-seal-name" style={{ fontSize: Math.min(size * 0.21, (size * (great ? 0.6 : 0.72)) / longest) }}>
        {lines.map(line => (
          <span key={line}>{line}</span>
        ))}
      </span>
      <span className="visit-seal-date" style={{ fontSize: Math.max(10, size * 0.082) }}>
        {toKanji(date.getMonth() + 1)}月{toKanji(date.getDate())}日
      </span>
      <span className="visit-seal-stamp" style={{ fontSize: size * 0.1 }}>参拝</span>
    </div>
  );
};

export default VisitSeal;
