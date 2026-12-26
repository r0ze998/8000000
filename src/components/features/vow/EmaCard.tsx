import React from 'react';
import './Vow.css';

/** 屋根形の板に、朱の紐を通した絵馬 */
const EmaCard: React.FC<{ word: string; isLarge?: boolean }> = ({ word, isLarge = false }) => (
  <span className={`ema-card ${isLarge ? 'large' : ''} ${word.length > 24 ? 'long' : word.length > 10 ? 'middle' : ''}`}>
    <svg viewBox="0 0 240 180" aria-hidden="true">
      <defs>
        <linearGradient id="ema-wood" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f3d9a8" />
          <stop offset="1" stopColor="#dcb478" />
        </linearGradient>
      </defs>
      <path d="M8 52 120 12 232 52V170H8z" fill="url(#ema-wood)" stroke="#a9763d" strokeWidth="3" strokeLinejoin="round" />
      <path d="M12 78c60-9 120 8 216-2M12 112c70 9 140-7 216 3M12 146c50-6 130 7 216-3" fill="none" stroke="#c4935a" strokeWidth="1.4" opacity="0.55" />
      <path d="M2 54 120 11 238 54" fill="none" stroke="#8a5a2c" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M108 36C98 16 108 0 120 0s22 16 12 36" fill="none" stroke="#cf3a22" strokeWidth="4" strokeLinecap="round" />
      <circle cx="108" cy="37" r="3.6" fill="#6b421d" />
      <circle cx="132" cy="37" r="3.6" fill="#6b421d" />
    </svg>
    <span className="ema-word">{word}</span>
  </span>
);

export default EmaCard;
