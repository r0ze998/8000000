/** 描く間合いを取る。画面の刻みを受けて、描く番の時だけ一枚進める。触れた時・場面が替わった時・目が動く間は滑らかに描く */
import { advance } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import { store } from '../store';
import { Governor, Pace } from './pace';

const pace = new Pace();
/** この先しばらく、滑らかに描く */
export const stir = (ms: number) => pace.stir(performance.now(), ms);

export function Beat({ rest, onEase }: { rest: boolean; onEase: (e: { k: number; trim: 0 | 1 | 2 }) => void }) {
  const idle = useRef(rest); idle.current = rest;
  useEffect(() => {
    const gov = new Governor(), where = () => `${store.mode}${store.view}${store.phase}${store.offer}${store.visit}${store.page}${store.trip}`; let id = 0, t = 0, last = -1, at = where();
    onEase({ k: 1, trim: 0 }); gov.hush(performance.now(), 5000); stir(3000);
    const beat = () => {
      id = requestAnimationFrame(beat); const now = performance.now(), mode = pace.mode(now, idle.current); if (!pace.due(now, mode)) return;
      // 裏へ回っていた間の時間は進めない
      t += last < 0 ? 0 : Math.min(1, (now - last) / 1000); last = now; advance(t); if (gov.drew(now, mode)) onEase({ k: gov.k, trim: gov.trim });
    };
    id = requestAnimationFrame(beat);
    // 手元では、離した後も破片が落ち着き、粉が舞う。少し長く見る
    const touch = () => stir(store.view === 'bench' ? 1600 : 900), kinds = ['pointermove', 'pointerdown', 'pointerup', 'wheel', 'keydown'] as const; kinds.forEach((k) => window.addEventListener(k, touch, { passive: true, capture: true }));
    const off = store.subscribe(() => { const to = where(); if (to !== at) { at = to; stir(2800); gov.hush(performance.now(), 2500); } else stir(1200); });
    return () => { cancelAnimationFrame(id); off(); kinds.forEach((k) => window.removeEventListener(k, touch, { capture: true })); };
  }, [onEase]);
  return null;
}
