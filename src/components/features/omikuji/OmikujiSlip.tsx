import React, { useEffect, useRef, useState } from 'react';
import { OmikujiDraw } from '../../../hooks/useOmikuji';
import { ShrineGame } from '../../../hooks/useShrineGame';
import CharmParcel from '../charms/CharmParcel';
import CharmPicker from '../charms/CharmPicker';
import PartList from '../../common/PartList';
import OmikujiPaper from './OmikujiPaper';

/** 引いた紙と、一緒に来た縁起物、結ぶか持ち帰ったあとのひとこと */
export const OmikujiSlip: React.FC<{ omikuji: OmikujiDraw; game: ShrineGame }> = ({ omikuji, game }) => {
  const { slip, fate, tiedParts, isOpened, charm, canChoose } = omikuji;
  const [isPicking, setIsPicking] = useState(false);
  const paperRef = useRef<HTMLDivElement>(null);
  // 下のボタンを押して開くので、背の低い画面でもくじの頭から見せる
  useEffect(() => {
    paperRef.current?.scrollIntoView({ block: 'nearest' });
  }, [slip]);
  if (!slip) return null;
  return (
    <>
      <OmikujiPaper ref={paperRef} result={slip} birth={game.state.birth} />
      {slip.charm && <CharmParcel id={slip.charm} isOpened={isOpened} onOpen={omikuji.open} />}
      {canChoose && (
        <>
          <p className="completion-lead">今日は、好きな縁起物を1つ選べます</p>
          <button type="button" className="button" onClick={() => setIsPicking(true)}>縁起物を選ぶ</button>
        </>
      )}
      {!slip.charm && charm && <CharmParcel id={charm} isOpened isChosen />}
      {isPicking && (
        <CharmPicker
          game={game}
          onChosen={id => {
            omikuji.choose(id);
            setIsPicking(false);
          }}
          onClose={() => setIsPicking(false)}
        />
      )}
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
