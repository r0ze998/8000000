import React from 'react';
import { findSlip } from '../../../constants/omikuji';
import { Birth, OmikujiResult } from '../../../types';
import { getBirthTurn } from '../../../utils/birth';
import { toKanjiNumber } from '../../../utils/formatUtils';
import Phrase from '../../common/Phrase';
import './Omikuji.css';

/** おみくじの紙。運勢より、言葉を読んでもらう */
const OmikujiPaper = React.forwardRef<HTMLDivElement, { result: OmikujiResult; birth: Birth | null }>(({ result, birth }, ref) => {
  const turn = birth && getBirthTurn(birth, result.timestamp);
  return (
    <div ref={ref} className="omikuji-paper">
      <svg className="omikuji-frame" viewBox="0 0 260 300" preserveAspectRatio="none" aria-hidden="true">
        <rect x="8" y="8" width="244" height="284" />
        <rect x="13" y="13" width="234" height="274" />
      </svg>
      <p className="omikuji-title">
        御神籤
        {result.number && <span>第{toKanjiNumber(result.number)}番</span>}
      </p>
      <p className="omikuji-rank">{result.rank}</p>
      <p className="omikuji-message"><Phrase>{result.message}</Phrase></p>
      <dl className="omikuji-omens">
        {findSlip(result.number)?.omens.map(({ label, text }) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{text}</dd>
          </div>
        ))}
      </dl>
      {turn && (
        <p className="omikuji-birth">
          <small>「{turn.year.mark}」の年のあなたへ</small>
          <Phrase>{turn.line}</Phrase>
        </p>
      )}
    </div>
  );
});
OmikujiPaper.displayName = 'OmikujiPaper';

export default OmikujiPaper;
