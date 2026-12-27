import React, { useEffect, useRef } from 'react';
import { OmikujiDraw } from '../../../hooks/useOmikuji';
import { Birth } from '../../../types';
import PartList from '../../common/PartList';
import OmikujiPaper from './OmikujiPaper';

/** 引いた紙と、結ぶか持ち帰ったあとのひとこと */
export const OmikujiSlip: React.FC<{ omikuji: OmikujiDraw; birth: Birth | null }> = ({ omikuji: { slip, fate, tiedParts }, birth }) => {
  const paperRef = useRef<HTMLDivElement>(null);
  // 下のボタンを押して開くので、背の低い画面でもくじの頭から見せる
  useEffect(() => {
    paperRef.current?.scrollIntoView({ block: 'nearest' });
  }, [slip]);
  if (!slip) return null;
  return (
    <>
      <OmikujiPaper ref={paperRef} result={slip} birth={birth} />
      {fate && (
        <p className="completion-lead" role="status">
          {fate === 'tied' ? '境内の結び所に、結びました' : '持ち帰りました。参拝帳で読み返せます'}
        </p>
      )}
      {tiedParts.length > 0 && (
        <>
          <p className="completion-lead">はじめて結んだので、授かりました</p>
          <PartList parts={tiedParts} />
        </>
      )}
    </>
  );
};

export const OmikujiChoices: React.FC<{ omikuji: OmikujiDraw }> = ({ omikuji }) => (
  <div className="completion-choices">
    <button type="button" className="button" onClick={omikuji.tie}>
      境内に結ぶ
    </button>
    <button type="button" className="button" onClick={omikuji.keep}>
      持ち帰る
    </button>
  </div>
);
