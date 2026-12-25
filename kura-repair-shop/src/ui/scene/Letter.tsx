/** 便りの場面。納めた品が、使われている所を小さな舞台で見せる */
import { useMemo } from 'react';
import * as THREE from 'three';
import { kindOf } from '../../engine';
import { useSel } from '../store';
import { ItemView, type Shown } from './ItemView';
import { FAR, type P3 } from './places';
import { Slab, mat } from './Room';
import { Bits, skin, type Bit } from './Town';
import { tile } from './textures';

const lathe = (p: [number, number][], n = 40) => new THREE.LatheGeometry(p.map(([x, y]) => new THREE.Vector2(x, y)), n);
const BOWL: [number, number][] = [[0, 0.1], [0.5, 0], [0.6, 0], [0.62, 0.12], [1.05, 0.5], [1.2, 1.3], [1.16, 1.34], [1.0, 0.6], [0.5, 0.24], [0, 0.22]];
export function Letter() {
  const l = useSel((s) => s.letter), it = useMemo<Shown | null>(() => (l ? { form: l.keep.form, seed: l.keep.seed, step: l.keep.step, mask: l.keep.mask, finish: l.keep.finish, trace: l.keep.trace } : null), [l]), bowl = useMemo(() => lathe(BOWL), []), kama = useMemo(() => lathe([[0, 0], [1.4, 0.1], [2.2, 1], [2.4, 2], [1.9, 3], [1.2, 3.3], [1.2, 3.6], [0.3, 3.75], [0.3, 4], [0, 4.1]]), []);
  const paper = useMemo(() => new THREE.MeshStandardMaterial({ map: tile('washi').map, color: 0xfff4de, emissive: 0xffe6c0, emissiveMap: tile('washi').map, emissiveIntensity: 1.1 }), []);
  // 照らす先。舞台の中に置かないと、店の床を狙ってしまう
  const aim = useMemo(() => { const o = new THREE.Object3D(); o.position.set(0.6, 1, -1.4); return o; }, []);
  if (!l || !it) return null; const pl = l.place, scroll = kindOf(it.form) === 'scroll', table = pl === 'kitchen' || pl === 'studio', dark = mat('beam', { env: 0.6 }), top = table ? mat('bench', { tint: pl === 'studio' ? 0x9a8468 : 0xb98a5e, env: 0.4 }) : pl === 'shop' ? mat('bench', { tint: 0x7a5038 }) : mat('tatami'), wall = mat('plaster', { tint: { kitchen: 0xb89a72, tea: 0x8f7a58, inn: 0xa86a4a, studio: 0xc9c2b2, parlour: 0xb89a72, shop: 0x8a7458 }[pl] });
  const at = (p: P3) => p as [number, number, number];
  return (
    <group position={FAR as [number, number, number]}>
      <Slab s={[34, 1, 22]} p={[0, -0.5, 0]} m={top} per={table ? 12 : 9} cast={false} /><Slab s={[40, 26, 0.6]} p={[0, 12, -9]} m={wall} per={14} cast={false} /><Slab s={[0.6, 26, 26]} p={[17, 12, 0]} m={wall} per={14} cast={false} /><Slab s={[40, 0.6, 26]} p={[0, 20, 0]} m={dark} cast={false} />
      {/* 左手の障子から、朝の光 */}
      <mesh material={paper} position={[-14, 8, -1]} rotation-y={Math.PI / 2.3}><planeGeometry args={[18, 14]} /></mesh><group position={[-13.9, 8, -1]} rotation-y={Math.PI / 2.3}><Bits at={[-6, -3, 0, 3, 6].map((x): Bit => ({ p: [x, 0, 0.1], s: [0.18, 14, 0.2] })).concat([-4.6, 0, 4.6].map((y): Bit => ({ p: [0, y, 0.1], s: [18, 0.18, 0.2] })))} m={dark} /></group>
      <spotLight position={[-10, 13, 6]} color={0xffeacb} intensity={2000} angle={0.7} penumbra={0.9} distance={46} decay={2} castShadow shadow-mapSize={[1024, 1024]} shadow-bias={-0.0005} shadow-normalBias={0.03} target={aim} /><primitive object={aim} /><pointLight position={[6, 8, 9]} color={0xffd9ae} intensity={150} distance={30} decay={2} />
      {pl === 'inn' && <><Slab s={[17, 0.8, 7]} p={[2, 0.4, -5.4]} m={mat('bench', { tint: 0x2a1610, env: 0.9 })} /><Slab s={[1, 22, 1]} p={[-7, 11, -4]} m={dark} /></>}
      {pl === 'kitchen' && <><group position={at([5.4, 0, -2.6])}><mesh material={mat('kiri', { tint: 0xd8b98a })} position-y={1.1} castShadow receiveShadow><cylinderGeometry args={[2.5, 2.3, 2.2, 36, 1, true]} /></mesh><mesh position-y={1.6} rotation-x={-Math.PI / 2}><circleGeometry args={[2.35, 36]} /><meshPhysicalMaterial color={0xaec4bd} roughness={0.05} clearcoat={1} /></mesh><mesh position={[-0.3, 1.65, 0.2]} rotation-y={0.4} castShadow><boxGeometry args={[1.7, 0.7, 1.5]} /><meshStandardMaterial color={0xf6f1e4} roughness={0.55} /></mesh></group><mesh geometry={bowl} material={skin(0x37507a, 0.25)} position={at([-5.2, 0, -2])} castShadow /></>}
      {pl === 'tea' && <><group position={at([5.6, 0, -3.4])}><mesh geometry={kama} material={skin(0x1c1a1b, 0.55, undefined, 0.2)} position-y={1.4} castShadow /><mesh position-y={0.9} material={skin(0x3a2a22, 0.6)} castShadow><cylinderGeometry args={[2.9, 2.4, 1.8, 36]} /></mesh></group><group position={at([-4, 0, 1.2])}><mesh material={mat('kiri', { tint: 0xd9bf86 })} position-y={0.5} castShadow><cylinderGeometry args={[0.42, 0.46, 1, 20]} /></mesh><mesh material={skin(0xe2cf9c, 0.7)} position-y={1.3}><cylinderGeometry args={[0.62, 0.4, 0.9, 40, 1, true]} /></mesh></group></>}
      {pl === 'studio' && <><Slab s={[15, 0.4, 3]} p={[3, 5.4, -7.2]} m={dark} />{[-3, 0.4, 3.6, 7].map((x, i) => <mesh key={x} geometry={bowl} material={skin([0xb5aa98, 0xa89a86, 0xc2b8a8, 0x9c8f7c][i]!, 1)} position={at([x, 5.6, -7.2])} scale={0.9 + (i % 3) * 0.12} castShadow />)}<mesh geometry={bowl} material={skin(0xb5aa98, 1)} position={at([-5, 0, -2.4])} rotation-z={0.03} castShadow /></>}
      {pl === 'shop' && <>{[[-6, -4, 2.6], [6.2, -4.6, 3.4], [8.8, -1.6, 1.8]].map(([x, z, h]) => <Slab key={x} s={[3, h!, 2.6]} p={[x!, h! / 2, z!]} m={mat('kiri')} />)}</>}
      {/* 笹を一枝 */}
      {(pl === 'inn' || pl === 'studio') && <group position={at([-5.6, 0.7, -5])}><mesh material={skin(0x2d3a36, 0.3)} position-y={1.3} castShadow><cylinderGeometry args={[0.7, 0.9, 2.6, 24]} /></mesh><Bits at={Array.from({ length: 26 }, (_, i) => ({ p: [Math.sin(i * 2.4) * (0.3 + i * 0.05), 2.9 + i * 0.15, Math.cos(i * 1.9) * 0.6], s: [1.15, 0.02, 0.2], r: [0.2, i * 1.3, -0.5] }))} m={skin(0x5b8040, 0.7)} /></group>}
      <group position={at(scroll ? [1.6, 0.9, -5.6] : pl === 'inn' ? [2.4, 0.82, -3.8] : [0, 0.02, 0])} rotation-y={0.2}><ItemView close item={it} scale={scroll ? 2.5 : kindOf(it.form) === 'metal' ? 2.6 : 3} base={false} /></group>
    </group>
  );
}
