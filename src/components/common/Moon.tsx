import React from 'react';

/** 光っている側の形。phase は 0 が新月、0.5 が満月 */
export const drawMoon = (phase: number, { x, y, r }: { x: number; y: number; r: number }): string => {
  // 欠けぎわは、横につぶれた半円になる
  const edge = Math.cos(phase * Math.PI * 2);
  const isWaxing = phase < 0.5;
  const limb = isWaxing ? 1 : 0;
  const inner = edge > 0 ? 1 - limb : limb;
  return `M${x} ${y - r}A${r} ${r} 0 0 ${limb} ${x} ${y + r}A${(Math.abs(edge) * r).toFixed(1)} ${r} 0 0 ${inner} ${x} ${y - r}Z`;
};

/** 満ち欠けを描いた、小さな月 */
const Moon: React.FC<{ phase: number; size: number }> = ({ phase, size }) => (
  <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
    <circle cx="50" cy="50" r="50" fill="#1b2b59" />
    <g transform="rotate(24 50 50)">
      <circle cx="50" cy="50" r="38" fill="#fff3cf" opacity="0.14" />
      <path d={drawMoon(phase, { x: 50, y: 50, r: 38 })} fill="#fff3cf" />
    </g>
  </svg>
);

export default Moon;
