/** 客。御所人形に倣い、胡粉の白い肌と大きな頭、短い体で作る。戸口から歩いて来て、話と仕上がりに応じて顔が変わる */
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import type { ClientId } from '../../engine';
import { settings } from '../settings';
import { useSel } from '../store';
import type { Mood } from './doll';
import { Puppet } from './Aruji';
import { PARTY, makeFolk, type Folk } from './folk';
import { stir } from './Beat';
import { manner } from './life';
import { GUEST, type P3 } from './places';

/** 戸口から立つ所までの道のりと、歩いた長さに合わせた足の拍 */
const WAY = 19, PACE = Math.PI / 2.1;
/** 歩き・着いてからの秒数を、二人連れでも一つに保つ */
interface Gait { walk: number; step: number; since: number }
/** 上がり口の客が、着いてから何秒か。差し出す品の動きを合わせる */
export const arrival = { since: 0 };
/** 一人の人形。瞬き・息づかい・身ぶりは、少しずつ拍をずらす */
function Figure({ who, mood, at, beat, gait, gives }: { who: Folk; mood: Mood; at: readonly [number, number]; beat: number; gait: Gait; gives: boolean }) {
  const d = useMemo(() => makeFolk(who), [who]), p = useMemo(() => new Puppet(d), [d]), s = useRef({ since: 9, was: mood }); useEffect(() => () => d.dispose(), [d]);
  useFrame(({ clock }, raw) => {
    const t = clock.elapsedTime + beat * 7, q = s.current, dt = Math.min(0.05, raw), sway = settings().motion ? 1 : 0; q.since += dt; if (q.was !== mood) { q.was = mood; q.since = 0; }
    const a = manner(sway ? gait.since - beat * 0.5 : 9, sway ? t : 0, mood, beat + who.length * 0.13, gives && beat === 0), glad = mood === 'glad', low = mood === 'sad' ? 0.2 : mood === 'worry' ? 0.1 : 0.02, bow = (glad || mood === 'sad') && q.since < 1.9 ? Math.sin((q.since / 1.9) * Math.PI) ** 2 * sway : 0;
    p.move({ pose: { ...a.pose, gait: gait.walk, step: gait.step + beat * 1.4, lean: a.pose.lean + 0.34 * bow }, head: [a.head[0] + low + 0.028 * Math.sin(t * 0.9) * sway + 0.16 * bow, a.head[1] + 0.06 * Math.sin(t * 0.6) * sway, a.head[2] + (mood === 'worry' ? 0.05 : 0) + 0.025 * Math.sin(t * 0.75) * sway] }, dt, t, mood);
    d.root.position.y = glad && sway ? 0.1 * Math.max(0, Math.sin(t * 5.2)) * Math.max(0, 1 - Math.abs(q.since - 2.6)) : 0;
  });
  return <primitive object={d.root} position-x={at[0]} position-z={at[1]} dispose={null} />;
}
function Person({ id, mood, leaving, gone, at, gives }: { at: P3; id: ClientId; mood: Mood; leaving: boolean; gone: () => void; gives: boolean }) {
  const root = useRef<THREE.Group>(null), s = useMemo(() => ({ k: 0, turn: 0.05, gait: { walk: 0, step: 0, since: 0 } as Gait }), []), party = PARTY[id] ?? [id as Folk], two = party.length > 1;
  useFrame((_, raw) => {
    const dt = Math.min(0.05, raw), g = root.current!, was = s.k, still = !settings().motion, aim = leaving ? Math.PI : 0.05;
    // 帰りは、向き直ってから歩き出す
    s.turn += Math.sign(aim - s.turn) * Math.min(Math.abs(aim - s.turn), dt * 5); if (still) s.turn = aim; if (!leaving || s.turn > 2.2) s.k += (leaving ? -1 : 1) * dt * (still ? 9 : 0.42); if (s.k < 0 && leaving) { gone(); return; } s.k = Math.max(0, Math.min(1, s.k));
    const e = (k: number) => 1 - (1 - k) ** 1.7, went = Math.abs(e(s.k) - e(was)) * WAY, v = dt > 0 ? went / dt : 0; s.gait.walk += (Math.min(1, v / 5) - s.gait.walk) * Math.min(1, dt * 9); s.gait.step += went * PACE; s.gait.since = s.k >= 1 && !leaving ? s.gait.since + dt : 0; if (went > 0) stir(400); if (gives) arrival.since = s.gait.since;
    g.position.set(at[0] + (1 - e(s.k)) * 0.4, at[1] + 0.12 * s.gait.walk * Math.abs(Math.cos(s.gait.step)), at[2] - (1 - e(s.k)) * WAY); g.rotation.set(0, s.turn, s.gait.walk * Math.sin(s.gait.step) * 0.03); g.visible = s.k > 0.02;
  });
  return <group ref={root}>{party.map((f, i) => <Figure key={f} who={f} mood={mood} beat={i * 0.7} gait={s.gait} gives={gives} at={two ? (i ? [2.15, 1.2] : [-1.85, -0.9]) : [0, 0]} />)}</group>;
}
/** 話のはじめは案じ顔の人もいる。納めたあとは、縁の動きがそのまま顔に出る */
const moodOf = (bond: number): Mood => (bond > 0 ? 'glad' : bond < 0 ? 'sad' : 'calm');
export function People({ at = GUEST }: { at?: P3 }) {
  const who = useSel((s): ClientId | null => (s.phase === 'evening' ? s.game?.visits[s.visit]?.client ?? null : s.view === 'photo' ? null : s.thanks ? s.thanks.client : s.modal === 'heir' ? 'kuramochi' : s.guest?.client ?? null)), mood = useSel((s): Mood => { if (s.phase === 'evening') { const v = s.game?.visits[s.visit]; return v?.bought ? 'glad' : v?.left ? 'sad' : v?.bid ? 'worry' : 'calm'; } return s.thanks ? moodOf(s.thanks.bond) : s.guest?.story || (s.guest && s.guest.back !== null && s.game?.items.find((i) => i.id === s.guest!.item)?.worn === 'open') ? 'worry' : 'calm'; });
  const [line, setLine] = useState<{ id: ClientId; key: number; leaving: boolean }[]>([]), n = useRef(0);
  useEffect(() => { setLine((q) => { const rest = q.map((p) => ({ ...p, leaving: true })).slice(-1); return who ? [...rest, { id: who, key: ++n.current, leaving: false }] : rest; }); }, [who]);
  return <>{line.map((p) => <Person key={p.key} at={at} gives={at === GUEST} id={p.id} mood={p.leaving ? 'calm' : mood} leaving={p.leaving} gone={() => setLine((q) => q.filter((x) => x.key !== p.key))} />)}</>;
}
