import React from 'react';
import { splitPhrase } from '../../utils/phrase';
import './Phrase.css';

/** 読む切れ目でだけ折り返す見出し */
const Phrase: React.FC<{ children: string }> = ({ children }) => (
  <span className="phrase">
    {splitPhrase(children).map((part, i) => (
      <span key={i}>{part}</span>
    ))}
  </span>
);

export default Phrase;
