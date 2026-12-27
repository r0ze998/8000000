import { useEffect, useRef } from 'react';
import { Ambient, startAmbient } from '../utils/soundUtils';

/** 吸う息とともに寄せて返す、風の音。はじめに吸ったときから鳴らす */
export function useAir(isOn: boolean, depth: number) {
  const air = useRef<Ambient | null>(null);

  useEffect(() => {
    if (!isOn) return;
    if (!air.current && depth > 0) air.current = startAmbient('air');
    air.current?.setLevel(depth);
  }, [isOn, depth]);

  useEffect(
    () => () => {
      air.current?.stop();
      air.current = null;
    },
    [isOn]
  );
}

export default useAir;
