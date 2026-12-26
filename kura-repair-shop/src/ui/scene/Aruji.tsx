/** 店の主。部屋を歩き、座って手を動かし、客を迎える。見ている間だけ描く */
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { inFuro } from '../../engine';
import { settings } from '../settings';
import { store, useSel, type View } from '../store';
import { stir } from './Beat';
import { coarse, type Mood } from './doll';
import { makeFolk, type Doll } from './folk';
import { STOPS, Walker, deed, type Place, type Stop } from './life';
import { SALE, type P3 } from './places';
import { ease, type Pose, type V3 } from './rig';

/** 瞬きと、構えのなめらかな移り変わり */
export class Puppet {
  private pose: Pose | null = null; private head: V3 = [0, 0, 0]; private next = 2; private shut = false; private face: Mood = 'calm';
  constructor(readonly d: Doll) {}
  move(a: { pose: Pose; head: V3 }, dt: number, t: number, mood: Mood = 'calm') {
    const still = !settings().motion, k = still || !this.pose ? 1 : 1 - Math.exp(-dt * 9); this.pose = this.pose ? ease(this.pose, a.pose, k) : a.pose; this.pose.sit = a.pose.sit; this.pose.gait = a.pose.gait; this.head = [0, 1, 2].map((i) => this.head[i]! + (a.head[i]! - this.head[i]!) * k) as unknown as V3;
    this.d.pose(this.pose); this.d.head.rotation.set(this.pose.lean + this.head[0], this.pose.twist + this.head[1], this.head[2]); this.d.chest.scale.y = still ? 1 : 1 + 0.006 * Math.sin(t * 1.7);
    this.next -= dt; if (this.shut) { if (this.next < 0) { this.shut = false; this.face = mood; this.next = 2 + 2.6 * Math.abs(Math.sin(t * 12.9)); this.d.mood(mood); } } else if (this.next < 0 || this.face !== mood) { this.shut = true; this.next = 0.11; this.d.mood('blink'); }
  }
}
/** 次にすること。客がいれば迎え、乾きを待つ品があれば覗き、あとは仕事と一服 */
export function choose(n: number, s: { guest: boolean; wet: boolean; phase: string; work: boolean }): Place {
  if (s.guest) return 'greet'; const day: Place[] = s.phase === 'night' || s.phase === 'evening' ? ['write', 'warm', ...(s.wet ? ['check' as const] : []), 'mend'] : s.phase === 'morning' ? ['watch', 'write', 'mend', ...(s.wet ? ['check' as const] : [])] : ['mend', ...(s.wet ? ['check' as const] : []), 'mend', 'warm', 'watch']; return day[n % day.length]!;
}
export function Aruji() {
  const root = useRef<THREE.Group>(null), d = useMemo(() => coarse(0.7, () => makeFolk('aruji')), []), p = useMemo(() => new Puppet(d), [d]), w = useMemo(() => new Walker(STOPS.mend), []), s = useRef({ n: 0, left: 16, view: 'shop' as View, away: 0 }); useEffect(() => () => d.dispose(), [d]); useEffect(() => { if (import.meta.env.DEV) Object.assign(window, { __aruji: { w, s: s.current, STOPS } }); }, [w]);
  useFrame(({ clock }, raw) => {
    const q = s.current, dt = Math.min(0.05, raw), t = clock.elapsedTime, g = root.current!, view = store.view, here = store.mode !== 'title' && view === 'shop'; if (view !== q.view) { if (q.view === 'bench' && view === 'shop') { w.put(STOPS.mend); q.left = 9; } q.view = view; }
    // 帳場や作業台では、主の目で見る。目が離れてから消える
    q.away = here ? 0 : q.away + dt; g.visible = here || (store.mode === 'play' && view !== 'street' && view !== 'letter' && q.away < 0.45); if (!g.visible && q.away > 60 && !store.guest) return;
    const guest = store.phase !== 'evening' && (!!store.guest || !!store.thanks), want = { guest, wet: !!store.game && inFuro(store.game).length > 0, phase: store.phase, work: true };
    if (guest) { if (!g.visible) { if (w.stop !== STOPS.greet || !w.still) w.put(STOPS.greet); } else w.go(STOPS.greet); q.left = 5; } else { q.left -= dt; if (w.stop === STOPS.greet || q.left < 0) { q.n++; q.left = 15 + 8 * Math.abs(Math.sin(q.n * 7.7)); const to = STOPS[choose(q.n, want)]; if (settings().motion) w.go(to); else w.put(to); } }
    if (settings().motion) { w.tick(dt); if (g.visible && w.since === 0) stir(250); } else w.put(w.stop); if (!g.visible) return; const a = deed(w.stop.deed, settings().motion ? t : 2, w.since); g.position.set(w.x, 0.12 + 0.42 * w.sit * (w.stop.deed === 'mend' || w.stop.deed === 'write' ? 1 : 0), w.z); g.rotation.y = w.ry;
    p.move({ pose: { ...a.pose, sit: w.sit * w.sit * (3 - 2 * w.sit), gait: w.gait, step: w.step }, head: a.head }, dt, t, store.thanks && store.thanks.bond > 0 ? 'glad' : 'calm');
  });
  return <group ref={root}><primitive object={d.root} dispose={null} /></group>;
}
/** 夕方の売り場で、帳場に座って客と話す */
const KEEP: Stop = { x: 18, z: -2.4, to: [11.2, -9.5], sit: true, deed: 'sell', via: 0 };
export function Keeper() {
  const d = useMemo(() => coarse(0.7, () => makeFolk('aruji')), []), p = useMemo(() => new Puppet(d), [d]), glad = useSel((s) => !!s.game?.visits[s.visit]?.bought), at: P3 = [SALE[0] + KEEP.x, SALE[1] + 0.5, SALE[2] + KEEP.z]; useEffect(() => () => d.dispose(), [d]);
  useFrame(({ clock }, dt) => { const t = clock.elapsedTime, a = deed('sell', settings().motion ? t : 2, 9); p.move({ pose: { ...a.pose, sit: 1 }, head: a.head }, Math.min(0.05, dt), t, glad ? 'glad' : 'calm'); });
  return <group position={at as [number, number, number]} rotation-y={Math.atan2(KEEP.to[0] - KEEP.x, KEEP.to[1] - KEEP.z)}><primitive object={d.root} dispose={null} /></group>;
}
