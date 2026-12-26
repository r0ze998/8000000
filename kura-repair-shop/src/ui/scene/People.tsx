/** 客。御所人形に倣い、胡粉の白い肌と大きな頭、短い体で作る。戸口から歩いて来て、話と仕上がりに応じて顔が変わる */
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import type { ClientId } from '../../engine';
import { settings } from '../settings';
import { useSel } from '../store';
import type { Mood } from './doll';
import { PARTY, makeFolk, type Folk } from './folk';
import { GUEST, type P3 } from './places';

/** 一人の人形。瞬き・息づかい・うなずきは、少しずつ拍をずらす */
function Figure({ who, mood, at, beat }: { who: Folk; mood: Mood; at: readonly [number, number]; beat: number }) {
  const d = useMemo(() => makeFolk(who), [who]), s = useRef({ face: 'calm' as Mood, shut: false, next: 1.6 + beat, since: 9, was: mood }); useEffect(() => () => d.dispose(), [d]);
  useFrame(({ clock }, raw) => {
    const t = clock.elapsedTime + beat * 7, q = s.current, dt = Math.min(0.05, raw), still = !settings().motion; q.since += dt; if (q.was !== mood) { q.was = mood; q.since = 0; }
    // 瞬きの間に、顔を入れ替える
    if (q.shut) { q.next -= dt; if (q.next < 0) { q.shut = false; q.face = mood; q.next = 1.8 + 3.2 * ((Math.sin(t * 12.9) * 43758.5) % 1 + 1) / 2; d.mood(mood); } } else { q.next -= dt; if (q.next < 0 || q.face !== mood) { q.shut = true; q.next = 0.11; d.mood('blink'); } }
    const sway = still ? 0 : 1, glad = mood === 'glad', low = mood === 'sad' ? 0.2 : mood === 'worry' ? 0.1 : 0.02, bow = (glad || mood === 'sad') && q.since < 1.9 ? Math.sin((q.since / 1.9) * Math.PI) ** 2 : 0;
    // ときどき店の中へ目をやり、手もとへ目を落とす
    const aside = Math.max(0, Math.sin(t * 0.37)) ** 10 * sway, look = Math.max(0, Math.sin(t * 0.29 + 2)) ** 10 * sway * (1 - bow);
    d.head.rotation.set(low + 0.028 * Math.sin(t * 0.9) * sway + 0.22 * bow + 0.13 * look, 0.06 * Math.sin(t * 0.6) * sway + 0.24 * aside * (Math.sin(t * 0.11) > 0 ? 1 : -1) - 0.08 * look, (mood === 'worry' ? 0.07 : 0) + 0.025 * Math.sin(t * 0.75) * sway); d.chest.scale.y = 1 + 0.006 * Math.sin(t * 1.7) * sway; d.root.rotation.x = 0.2 * bow * sway; d.root.position.y = glad && sway ? 0.1 * Math.max(0, Math.sin(t * 5.2)) * Math.max(0, 1 - Math.abs(q.since - 2.6)) : 0;
  });
  return <primitive object={d.root} position-x={at[0]} position-z={at[1]} dispose={null} />;
}
function Person({ id, mood, leaving, gone, at }: { at: P3; id: ClientId; mood: Mood; leaving: boolean; gone: () => void }) {
  const root = useRef<THREE.Group>(null), k = useRef(0), party = PARTY[id] ?? [id as Folk], two = party.length > 1;
  useFrame((_, dt) => {
    k.current += (leaving ? -1 : 1) * Math.min(0.05, dt) * (settings().motion ? 0.55 : 9); if (k.current < 0 && leaving) { gone(); return; } k.current = Math.min(1, k.current);
    const e = 1 - (1 - Math.max(0, k.current)) ** 2.2, w = k.current < 1 ? 1 : 0, g = root.current!; g.position.set(at[0] + (1 - e) * 0.4, at[1] + w * Math.abs(Math.sin(e * 15)) * 0.22, at[2] - (1 - e) * 19); g.rotation.set(0, leaving && k.current < 0.97 ? Math.PI : 0.05, w * Math.sin(e * 15) * 0.035); g.visible = k.current > 0.02;
  });
  return <group ref={root}>{party.map((f, i) => <Figure key={f} who={f} mood={mood} beat={i * 0.7} at={two ? (i ? [2.15, 1.2] : [-1.85, -0.9]) : [0, 0]} />)}</group>;
}
/** 話のはじめは案じ顔の人もいる。納めたあとは、縁の動きがそのまま顔に出る */
const moodOf = (bond: number): Mood => (bond > 0 ? 'glad' : bond < 0 ? 'sad' : 'calm');
export function People({ at = GUEST }: { at?: P3 }) {
  const who = useSel((s): ClientId | null => (s.phase === 'evening' ? s.game?.visits[s.visit]?.client ?? null : s.view === 'photo' ? null : s.thanks ? s.thanks.client : s.guest?.client ?? null)), mood = useSel((s): Mood => { if (s.phase === 'evening') { const v = s.game?.visits[s.visit]; return v?.bought ? 'glad' : 'calm'; } return s.thanks ? moodOf(s.thanks.bond) : s.guest?.story || (s.guest && s.guest.back !== null && s.game?.items.find((i) => i.id === s.guest!.item)?.worn === 'open') ? 'worry' : 'calm'; });
  const [line, setLine] = useState<{ id: ClientId; key: number; leaving: boolean }[]>([]), n = useRef(0);
  useEffect(() => { setLine((q) => { const rest = q.map((p) => ({ ...p, leaving: true })).slice(-1); return who ? [...rest, { id: who, key: ++n.current, leaving: false }] : rest; }); }, [who]);
  return <>{line.map((p) => <Person key={p.key} at={at} id={p.id} mood={p.leaving ? 'calm' : mood} leaving={p.leaving} gone={() => setLine((q) => q.filter((x) => x.key !== p.key))} />)}</>;
}
