/** 宵山の座敷の細部。襖・欄間・幔幕・燭台・檜扇と、客を迎える二人 */
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { settings } from '../settings';
import { build, discard } from './kit';
import { FLAME, SHADE, WICKS, parlour } from './parlour';
import { board, canvasTex } from './textures';
import { coarse } from './doll';
import { makeFolk } from './folk';

export { GOLD, FLAME, tassel } from './parlour';
const HALO = canvasTex(board(128, 128, (g) => { const q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(255,190,100,.85)'); q.addColorStop(0.25, 'rgba(255,150,60,.3)'); q.addColorStop(1, 'rgba(255,120,40,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); }));
/** 蝋燭の炎。芯から細く立ち、ときどき揺れる */
function Candles() {
  const root = useRef<THREE.Group>(null), halo = useMemo(() => new THREE.SpriteMaterial({ map: HALO, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), []); useEffect(() => () => halo.dispose(), [halo]);
  useFrame(({ clock }) => { const t = settings().motion ? clock.elapsedTime : 0; root.current!.children.forEach((c, i) => { const f = 1 + 0.09 * Math.sin(t * 11 + i * 3) + 0.07 * Math.sin(t * 17.3 + i), draft = Math.max(0, Math.sin(t * 0.7 + i * 2)) ** 12; c.children[0]!.scale.set(1.02 - 0.1 * (f - 1), f * (1 - 0.2 * draft), 1); c.children[0]!.rotation.z = 0.05 * Math.sin(t * 3.1 + i) + 0.35 * draft * Math.sin(t * 5); c.children[1]!.scale.setScalar(4.6 * f); }); SHADE.emissiveIntensity = 1.15 + 0.06 * Math.sin(t * 8.3) * Math.sin(t * 2.1); });
  return <group ref={root}>{WICKS.map((p) => <group key={p[0]} position={p as [number, number, number]}><mesh material={FLAME} geometry={FIRE} /><sprite material={halo} position-y={0.35} /></group>)}</group>;
}
const FIRE = new THREE.LatheGeometry([[0, 0], [0.1, 0.06], [0.17, 0.24], [0.13, 0.5], [0.05, 0.8], [0, 0.98]].map(([x, y]) => new THREE.Vector2(x, y)), 12);
/** 屏風の脇で客を迎える、徳次郎とふさ */
function Hosts() {
  const pair = useMemo(() => coarse(0.5, () => [makeFolk('tokujiro'), makeFolk('fusa')]), []); useEffect(() => () => pair.forEach((d) => d.dispose()), [pair]); useEffect(() => { pair.forEach((d) => { d.mood('glad'); d.root.traverse((o) => { o.castShadow = false; }); }); }, [pair]);
  useFrame(({ clock }) => { const t = settings().motion ? clock.elapsedTime : 0; pair.forEach((d, i) => { const b = i ? 0.02 * Math.sin(t * 0.9) : 0.34 * Math.max(0, Math.sin(t * 0.55)) ** 6; d.root.rotation.x = b; d.head.rotation.x = b * 0.8; d.head.rotation.y = 0.1 * Math.sin(t * 0.3 + i); }); });
  return <group>{pair.map((d, i) => <group key={i} position={[i ? -16.2 : -21.4, 3.95, i ? -8.4 : -6.6]} rotation-y={i ? 0.24 : 0.42} scale={0.8}><primitive object={d.root} /></group>)}</group>;
}
export function ParlourTrim({ own }: { own: boolean }) { const g = useMemo(() => build(parlour, false), []); useEffect(() => () => discard(g), [g]); return <><primitive object={g} /><Candles />{own && <Hosts />}</>; }
