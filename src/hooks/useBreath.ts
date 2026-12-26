import { useCallback, useEffect, useRef, useState } from 'react';

/** 息を吸いきる、吐ききるまでの目安（秒）。これより長くても短くてもよい */
const INHALE = 4.2;
const EXHALE = 5.6;
/** これより短い押さえは、息に数えない */
const SHORTEST = 1.2;
const TICK_MS = 60;

export type BreathState = 'ready' | 'inhale' | 'full' | 'exhale';

/** 画面を押さえている間を吸う息、離している間を吐く息とみなす。速さは本人の息に任せる */
export function useBreath(onBreath: (count: number) => void) {
  const [count, setCount] = useState(0);
  const [depth, setDepth] = useState(0);
  const [isHolding, setIsHolding] = useState(false);
  const heldAt = useRef<number | null>(null);
  const countRef = useRef(0);
  const onBreathRef = useRef(onBreath);
  onBreathRef.current = onBreath;

  useEffect(() => {
    const timer = setInterval(() => {
      const step = TICK_MS / 1000;
      setDepth(value =>
        heldAt.current === null ? Math.max(0, value - step / EXHALE) : Math.min(1, value + step / INHALE)
      );
    }, TICK_MS);
    return () => clearInterval(timer);
  }, []);

  const press = useCallback(() => {
    if (heldAt.current !== null) return;
    heldAt.current = performance.now();
    setIsHolding(true);
  }, []);

  const release = useCallback(() => {
    if (heldAt.current === null) return;
    const seconds = (performance.now() - heldAt.current) / 1000;
    heldAt.current = null;
    setIsHolding(false);
    if (seconds < SHORTEST) return;
    countRef.current += 1;
    setCount(countRef.current);
    onBreathRef.current(countRef.current);
  }, []);

  const state: BreathState = isHolding ? (depth >= 1 ? 'full' : 'inhale') : depth > 0 ? 'exhale' : 'ready';
  return { count, depth, state, press, release };
}

export default useBreath;
