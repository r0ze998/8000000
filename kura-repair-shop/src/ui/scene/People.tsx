/** 客。御所人形に倣い、胡粉の白い肌と大きな頭、短い体で作る。戸口から歩いて来る */
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import type { ClientId } from '../../engine';
import { settings } from '../settings';
import { useSel } from '../store';
import { GUEST } from './places';
import { LOOKS, faceTex, kimonoTex, type Look } from './textures';

const lathe = (p: [number, number][], n = 48) => new THREE.LatheGeometry(p.map(([x, y]) => new THREE.Vector2(x, y)), n);
/** 布も顔も u=0.75 を正面に描いてある。回転体と球では u の始まる向きが違うので、それぞれ +z へ回す */
const BODY = Math.PI / 2, FACE = Math.PI;
function Hair({ l }: { l: Look }) {
  const m = useMemo(() => new THREE.MeshPhysicalMaterial({ color: l.hairColor, roughness: 0.32, clearcoat: 0.7, clearcoatRoughness: 0.2 }), [l]);
  const cap = (deg: number, tilt: number, r = 2.12) => <mesh material={m} rotation-x={tilt} castShadow><sphereGeometry args={[r, 40, 24, 0, Math.PI * 2, 0, deg]} /></mesh>, ball = (p: [number, number, number], s: number, k = 1) => <mesh material={m} position={p} scale={[1, k, 1]} castShadow><sphereGeometry args={[s, 28, 18]} /></mesh>, pin = <mesh position={[0.9, 2.3, -0.4]} rotation-z={-0.9}><cylinderGeometry args={[0.05, 0.05, 2.6, 8]} /><meshStandardMaterial color={0xc9974a} metalness={0.8} roughness={0.3} /></mesh>;
  switch (l.hair) {
    case 'bald': return null;
    case 'hat': return <mesh position-y={1.35} material={m} castShadow><cylinderGeometry args={[1.62, 1.86, 1.15, 40]} /></mesh>;
    case 'bun': return <>{cap(1.42, -0.42)}{ball([0, 2.2, -0.9], 0.86, 0.85)}{pin}</>;
    case 'updo': return <>{cap(1.5, -0.44)}{ball([0, 2.05, -0.8], 1.25, 0.72)}{ball([1.35, 0.9, -1], 0.75)}{ball([-1.35, 0.9, -1], 0.75)}{pin}</>;
    case 'bob': case 'long': return <>{cap(1.36, -0.34, 2.14)}<mesh material={m} rotation-y={Math.PI} position-y={-0.55} castShadow><cylinderGeometry args={[2.12, 2.2, 2.1, 40, 1, true, -1.9, 3.8]} /></mesh></>;
    default: return cap(1.3, -0.5);
  }
}
function Person({ id, leaving, gone }: { id: ClientId; leaving: boolean; gone: () => void }) {
  const l = LOOKS[id], root = useRef<THREE.Group>(null), head = useRef<THREE.Group>(null), k = useRef(0), tall = 0.92 + ((id.charCodeAt(0) * 7) % 5) * 0.03;
  const body = useMemo(() => lathe([[0, 0], [1.9, 0], [2.02, 0.2], [2.08, 1.4], [1.96, 3.6], [1.78, 5.2], [1.86, 6.4], [1.94, 7.4], [1.72, 8.2], [1.1, 8.72], [0.6, 8.95], [0, 9]]), []);
  const cloth = useMemo(() => new THREE.MeshPhysicalMaterial({ map: kimonoTex(l), roughness: 0.42, clearcoat: 0.3, clearcoatRoughness: 0.35 }), [l]), skin = useMemo(() => new THREE.MeshPhysicalMaterial({ map: faceTex(l), emissive: 0xf3dcc4, emissiveIntensity: 0.07, roughness: 0.4, clearcoat: 0.35, clearcoatRoughness: 0.3 }), [l]);
  const sleeve = useMemo(() => new THREE.MeshPhysicalMaterial({ color: l.base, roughness: 0.5, clearcoat: 0.25 }), [l]), gofun = useMemo(() => new THREE.MeshPhysicalMaterial({ color: 0xf6ecdf, roughness: 0.38, clearcoat: 0.4 }), []);
  useEffect(() => () => { cloth.map!.dispose(); cloth.dispose(); skin.map!.dispose(); skin.dispose(); }, [cloth, skin]);
  useFrame(({ clock }, dt) => {
    k.current += (leaving ? -1 : 1) * Math.min(0.05, dt) * (settings().motion ? 0.55 : 9); if (k.current < 0 && leaving) { gone(); return; } k.current = Math.min(1, k.current);
    const e = 1 - (1 - Math.max(0, k.current)) ** 2.2, t = clock.elapsedTime, w = k.current < 1 ? 1 : 0, g = root.current!; g.position.set(GUEST[0] + (1 - e) * 0.4, GUEST[1] + w * Math.abs(Math.sin(e * 15)) * 0.22, GUEST[2] - (1 - e) * 19); g.rotation.set(0, leaving && k.current < 0.97 ? Math.PI : 0.05, w * Math.sin(e * 15) * 0.035);
    head.current!.rotation.set(0.05 * Math.sin(t * 0.9) + 0.03, 0.07 * Math.sin(t * 0.6), 0.03 * Math.sin(t * 0.75)); g.visible = k.current > 0.02;
  });
  return (
    <group ref={root} scale={tall}>
      <mesh geometry={body} material={cloth} rotation-y={BODY} scale={[1.08, 0.8, 1]} castShadow receiveShadow />
      {/* 袖と、膝の前で重ねた手 */}
      {[-1, 1].map((s) => <group key={s} position={[s * 1.72, 5.2, 0.5]} rotation={[-0.42, s * -0.5, s * 0.26]}><mesh material={sleeve} scale={[0.72, 1.55, 0.98]} castShadow><sphereGeometry args={[1.05, 28, 20]} /></mesh></group>)}<mesh material={gofun} position={[0, 3.85, 1.98]} scale={[1.15, 0.72, 0.7]} castShadow><sphereGeometry args={[0.52, 24, 16]} /></mesh>
      <group ref={head} position-y={9.5} scale={1.32}><mesh material={skin} rotation-y={FACE} castShadow><sphereGeometry args={[2.05, 48, 32]} /></mesh><Hair l={l} /></group>
    </group>
  );
}
export function People() {
  const who = useSel((s): ClientId | null => (s.phase === 'evening' ? s.game?.visits[s.visit]?.client ?? null : s.view === 'photo' ? null : s.thanks ? s.thanks.client : s.guest?.client ?? null)), [line, setLine] = useState<{ id: ClientId; key: number; leaving: boolean }[]>([]), n = useRef(0);
  useEffect(() => { setLine((q) => { const rest = q.map((p) => ({ ...p, leaving: true })).slice(-1); return who ? [...rest, { id: who, key: ++n.current, leaving: false }] : rest; }); }, [who]);
  return <>{line.map((p) => <Person key={p.key} id={p.id} leaving={p.leaving} gone={() => setLine((q) => q.filter((x) => x.key !== p.key))} />)}</>;
}
