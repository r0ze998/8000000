import { useEffect, useState } from 'react';
import { CharmId, OmikujiResult, PartId } from '../types';
import { useMediaQuery } from './useMediaQuery';
import { ShrineGame } from './useShrineGame';

const SHAKE_MS = 900;

/** おみくじを引いて、結ぶか持ち帰るまで */
export function useOmikuji(game: ShrineGame) {
  const [slip, setSlip] = useState<OmikujiResult | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [tiedParts, setTiedParts] = useState<PartId[]>([]);
  // 動きを減らす設定では、包みをほどいた姿から見せる
  const isCalm = useMediaQuery('(prefers-reduced-motion: reduce)');
  const [hasOpened, setHasOpened] = useState(false);
  const [chosen, setChosen] = useState<CharmId | null>(null);
  const isOpened = hasOpened || isCalm;
  const { drawOmikuji } = game;

  // 振っている間に閉じたら引かなかったことにして、あとで引けるようにする
  useEffect(() => {
    if (!isDrawing) return undefined;
    const timer = setTimeout(() => {
      setSlip(drawOmikuji()?.result ?? null);
      setIsDrawing(false);
    }, SHAKE_MS);
    return () => clearTimeout(timer);
  }, [isDrawing, drawOmikuji]);

  return {
    slip,
    /** 結んだか、持ち帰ったか。まだなら undefined */
    fate: slip ? game.state.omikuji?.fate : undefined,
    isDrawing,
    /** はじめて結んで授かったもの */
    tiedParts,
    isOpened,
    open: () => setHasOpened(true),
    /** 包みから出たか、選んだ縁起物。開くまでは明かさない */
    charm: chosen ?? (isOpened ? slip?.charm : undefined),
    /** 好きなものを選べる回 */
    canChoose: slip !== null && !slip.charm && !chosen && game.state.charmChoices > 0,
    choose: setChosen,
    draw: () => setIsDrawing(true),
    tie: () => setTiedParts(game.tieOmikuji()?.parts ?? []),
    keep: game.keepOmikuji
  };
}

export type OmikujiDraw = ReturnType<typeof useOmikuji>;

export default useOmikuji;
