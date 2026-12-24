/** 島の景色を画面の一番奥に敷き、局面を流し込む */
import { useEffect, useLayoutEffect, useRef } from 'react';
import { actionsOn, type GameState, type LocId } from '../../engine';
import { useSettings } from '../settings';
import { store, useStore } from '../store';
import { World, type Mode, type SceneState } from './plates';

let world: World | null = null;
export const stageAnchor = (id: LocId) => (el: HTMLElement | null) => world?.anchor(id, el);

function sceneOf(s: GameState | null): SceneState {
  const st = store;
  if (!s) return { mode: 'title', day: 1, dusk: 0, at: 'inn', alarm: false, ending: null };
  const settled = !st.playing;
  const over = s.phase === 'over' && settled;
  const nightly = st.night && !(settled && s.phase === 'day');
  const f = st.fight;
  const mode: Mode = f ? (f.b.raid ? 'night' : 'ring') : over ? 'end' : nightly ? 'night' : s.contact && !st.night ? 'parley' : st.view === 'map' || st.night ? 'map' : 'desk';
  return {
    mode, day: s.day, dusk: st.night ? 0 : 1 - s.ap / Math.max(actionsOn(s.day), s.ap, 1),
    at: s.contact ? s.actors[s.contact.ai].loc : s.actors.you.loc, alarm: !!s.binding || !!s.actors.you.bomb, ending: over ? s.ending!.kind : null,
  };
}

export function Stage() {
  const ref = useRef<HTMLCanvasElement>(null), flat = useRef<HTMLDivElement>(null);
  const st = useStore();
  const cfg = useSettings();
  useLayoutEffect(() => {
    world = new World(ref.current!, flat.current!);
    const size = () => world?.resize();
    size(); addEventListener('resize', size); store.poke();
    return () => { removeEventListener('resize', size); world?.dispose(); world = null; };
  }, []);
  useEffect(() => { world?.setQuality(cfg.quality); world?.setCalm(!cfg.motion); }, [cfg.quality, cfg.motion]);
  useEffect(() => { if (st.shaking) world?.jolt(st.fx?.f === 'boom' ? 1.5 : 0.95); if (st.fx?.f === 'boom') world?.flare(1); }, [st.shaking, st.fx]);
  useEffect(() => {
    world?.set(sceneOf(st.game));
    // 拡大率は App が後から書き込むので、枠を測るたびに読み直す
    const read = () => { world?.setZoom(parseFloat(document.documentElement.style.getPropertyValue('--z')) || 1); const r = document.querySelector('[data-hole]')?.getBoundingClientRect(); world?.setFrame(r ? { x: r.left, y: r.top, w: r.width, h: r.height } : null); };
    read(); const id = requestAnimationFrame(read); const later = () => requestAnimationFrame(read); addEventListener('resize', later);
    return () => { cancelAnimationFrame(id); removeEventListener('resize', later); };
  });
  return <div className="stage" aria-hidden="true"><div ref={flat} /><canvas ref={ref} /></div>;
}
