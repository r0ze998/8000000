import React from 'react';
import { THREADS_PER_WEAR } from '../../../constants/wear';

const COLORS = ['#d63f26', '#e7a93c', '#3f8f6a', '#3f7fa0', '#8a6fae'];

/** 機に張った糸。いま何本あるかを見せる。10本を超えた分は、数字だけで伝える */
const ThreadMeter: React.FC<{ count: number; size?: number }> = ({ count, size = 64 }) => (
  <svg className="thread-meter" width={size} height={size} viewBox="0 0 64 64" role="img" aria-label={`糸 ${count}本`}>
    {Array.from({ length: THREADS_PER_WEAR }, (_, i) => {
      const x = 11.3 + i * 4.6;
      return i < count ? (
        <line key={i} className="thread" x1={x} y1={12} x2={x} y2={52} stroke={COLORS[i % COLORS.length]} />
      ) : (
        <line key={i} className="rest" x1={x} y1={12} x2={x} y2={52} />
      );
    })}
    <path className="frame" d="M5 10H59M5 54H59M7 6V58M57 6V58" />
  </svg>
);

export default ThreadMeter;
