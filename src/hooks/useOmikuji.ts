import { useEffect, useState } from 'react';
import { OmikujiResult, PartId } from '../types';
import { ShrineGame } from './useShrineGame';

const SHAKE_MS = 900;

/** おみくじを引いて、結ぶか持ち帰るまで */
export function useOmikuji(game: ShrineGame) {
  const [slip, setSlip] = useState<OmikujiResult | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [tiedParts, setTiedParts] = useState<PartId[]>([]);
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
    draw: () => setIsDrawing(true),
    tie: () => setTiedParts(game.tieOmikuji()?.parts ?? []),
    keep: game.keepOmikuji
  };
}

export type OmikujiDraw = ReturnType<typeof useOmikuji>;

export default useOmikuji;
