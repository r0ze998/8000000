/** 手道具の模型。使う先端を原点に置き、柄は上（+y）へ伸ばす */
import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { FinishId, ToolId } from '../../engine';
import { LINE_COLOR } from './itemMaterial';
import { mat, slab } from './Room';

const lathe = (p: readonly (readonly [number, number])[], n = 28) => new THREE.LatheGeometry(p.map(([x, y]) => new THREE.Vector2(x, y)), n);
const flesh = new Map<string, THREE.Material>();
const std = (k: string, make: () => THREE.Material) => { let m = flesh.get(k); if (!m) flesh.set(k, (m = make())); return m; };
const lacquer = (c: number) => std(`l${c}`, () => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.05 }));
const brass = () => std('brass', () => new THREE.MeshStandardMaterial({ color: 0xb98d45, metalness: 1, roughness: 0.32 }));
/** 布巾。拭いた汚れが移る */
export const ragMat = () => std('rag', () => mat('silk', { tint: 0x7f93b8, rough: 0.9 }).clone()) as THREE.MeshStandardMaterial;
/** 漆を含んだ穂先。含みが減ると、艶が引いて毛の色が戻る */
export const tipMat = () => std('tipw', () => new THREE.MeshPhysicalMaterial({ color: 0x140604, roughness: 0.12, clearcoat: 1 })) as THREE.MeshPhysicalMaterial;
/** 金・銀・朱の粉 */
export const powderMat = (f: FinishId) => std(`p${f}`, () => new THREE.MeshStandardMaterial({ color: LINE_COLOR[f] ?? 0xf0b445, metalness: f === 'red' ? 0 : 1, roughness: 0.42 }));

function Hairs({ n, w, d, h, color, taper = 0.6 }: { n: number; w: number; d: number; h: number; color: number; taper?: number }) {
  const ref = useRef<THREE.InstancedMesh>(null), g = useMemo(() => { const c = new THREE.ConeGeometry(0.011, h, 4, 1); c.rotateX(Math.PI); c.translate(0, h / 2, 0); return c; }, [h]);
  useLayoutEffect(() => { const o = new THREE.Object3D(), c = new THREE.Color(); for (let i = 0; i < n; i++) { const a = (i * 0.618) % 1, b = (i * 0.7549) % 1, x = (a - 0.5) * w, z = (b - 0.5) * d; o.position.set(x * (1 + 0.12 * Math.sin(i)), 0.02 * Math.abs(Math.sin(i * 7.7)), z); o.rotation.set((b - 0.5) * 0.12, 0, -(a - 0.5) * 0.18 * taper); o.updateMatrix(); ref.current!.setMatrixAt(i, o.matrix); ref.current!.setColorAt(i, c.set(color).multiplyScalar(0.7 + 0.6 * ((i * 0.37) % 1))); } ref.current!.instanceMatrix.needsUpdate = true; ref.current!.instanceColor!.needsUpdate = true; }, [n, w, d, color, taper]);
  return <instancedMesh ref={ref} args={[g, undefined, n]} castShadow><meshStandardMaterial roughness={0.75} /></instancedMesh>;
}
export function Tool({ id, finish = 'gold', wet = false }: { id: ToolId; finish?: FinishId; wet?: boolean }) {
  const wood = mat('kiri', { tint: 0xc99a68 }), dark = lacquer(0x2a100a);
  const g = useMemo(() => ({
    grip: lathe([[0, 0], [0.05, 0.02], [0.07, 0.3], [0.052, 0.9], [0.06, 1.14], [0.045, 1.24], [0, 1.27]]), fude: lathe([[0.034, 0], [0.036, 0.4], [0.03, 1.3], [0.012, 1.62], [0, 1.64]]), hair: lathe([[0, 0], [0.008, 0.02], [0.024, 0.1], [0.032, 0.18], [0.028, 0.23]], 14),
    tube: lathe([[0.1, 0], [0.105, 0.01], [0.105, 0.95], [0.09, 0.95], [0.09, 0.02]]), node: lathe([[0.107, 0], [0.114, 0.012], [0.107, 0.024]]),
    cloth: (() => { const b = new THREE.BoxGeometry(0.72, 0.13, 0.5, 18, 3, 14), p = b.attributes.position as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); p.setXYZ(i, x * (1 - 0.05 * Math.sin(z * 12)), y + 0.065 + 0.022 * Math.sin(x * 9 + z * 5) + 0.016 * Math.sin(z * 14 - x * 4) + (y > 0 ? 0.03 * Math.cos(x * 4) : 0), z * (1 - 0.04 * Math.cos(x * 9))); } b.computeVertexNormals(); return b; })(),
    ring: new THREE.TorusGeometry(0.42, 0.035, 14, 56), glass: new THREE.SphereGeometry(0.8, 32, 16, 0, 7, 0, 0.55),
  }), []);
  switch (id) {
    case 'brush': return <group><Hairs n={260} w={0.44} d={0.13} h={0.34} color={0x3a2416} /><mesh geometry={slab(0.5, 0.2, 0.19, 3)} material={wood} position-y={0.4} castShadow /><mesh geometry={slab(0.51, 0.05, 0.2, 3)} material={brass()} position-y={0.33} /><mesh geometry={g.grip} material={wood} position-y={0.48} castShadow /></group>;
    case 'cloth': return <mesh geometry={g.cloth} material={ragMat()} castShadow receiveShadow />;
    case 'fude': return <group><mesh geometry={g.hair} material={wet ? tipMat() : std('tip', () => new THREE.MeshPhysicalMaterial({ color: 0x4a3a2c, roughness: 0.7, clearcoat: 0 }))} /><mesh geometry={slab(0.075, 0.1, 0.075)} material={brass()} position-y={0.27} scale={[0.95, 1, 0.95]} /><mesh geometry={g.fude} material={dark} position-y={0.3} castShadow /></group>;
    case 'stone': return <mesh geometry={slab(0.62, 0.2, 0.34, 4)} material={std('stone', () => new THREE.MeshStandardMaterial({ color: 0x66716c, roughness: 0.92, bumpScale: 1 }))} position-y={0.1} castShadow receiveShadow />;
    case 'powder': return <group position-y={0.26}><mesh geometry={g.tube} material={std('bamboo', () => new THREE.MeshStandardMaterial({ color: 0xc5a464, roughness: 0.5 }))} castShadow />{[0.2, 0.62].map((y) => <mesh key={y} geometry={g.node} material={wood} position-y={y} />)}<mesh position-y={0.012} rotation-x={Math.PI / 2} material={powderMat(finish)}><circleGeometry args={[0.098, 24]} /></mesh></group>;
    case 'loupe': return <group><mesh geometry={g.ring} material={brass()} castShadow /><mesh geometry={g.glass} position-z={-0.68} rotation-x={Math.PI / 2}><meshPhysicalMaterial color={0xe8f4f2} roughness={0.02} transparent opacity={0.2} depthWrite={false} /></mesh><mesh geometry={g.grip} material={dark} position-y={-0.44} rotation-z={Math.PI} castShadow /></group>;
  }
}

/** 台の上の置き方。[位置, 向き] */
export const REST: Record<ToolId, readonly [readonly [number, number, number], readonly [number, number, number]]> = {
  brush: [[-1.72, 0.1, -0.5], [Math.PI / 2, 0, 1.25]], cloth: [[-2.25, 0, 0.55], [0, 0.35, 0]], fude: [[2.2, 0.36, -0.5], [0.2, 0.3, 1.02]],
  stone: [[2.2, 0, 0.78], [0, -0.3, 0]], powder: [[2.62, -0.26, -1.4], [0, 0, 0]], loupe: [[-2.75, 0.05, -1.35], [-Math.PI / 2, 0, -1.9]],
};
/** 漆を入れた椀、粉皿、砥石の水受け */
export function Wares({ finish }: { finish: FinishId | null }) {
  const bowl = useMemo(() => lathe([[0, 0.03], [0.14, 0.02], [0.16, 0], [0.18, 0.05], [0.3, 0.14], [0.36, 0.34], [0.35, 0.35], [0.33, 0.33], [0.27, 0.17], [0, 0.1]], 48), []), dish = useMemo(() => lathe([[0, 0.02], [0.15, 0.015], [0.2, 0.05], [0.24, 0.1], [0.23, 0.105], [0.18, 0.06], [0, 0.045]], 40), []);
  return (
    <group>
      <group position={[1.82, 0, -0.2]}><mesh geometry={bowl} material={lacquer(0x0d0b0c)} castShadow receiveShadow /><mesh rotation-x={-Math.PI / 2} position-y={0.21} material={lacquer(0x1a0603)}><circleGeometry args={[0.29, 40]} /></mesh></group>
      {(['gold', 'silver', 'red'] as const).map((f, i) => <group key={f} position={[1.02 + i * 0.54, 0, -1.68 + i * 0.05]} scale={finish === f ? 1.12 : 1}><mesh geometry={dish} material={lacquer(i === 2 ? 0x15100f : 0x5c130d)} castShadow receiveShadow /><mesh material={powderMat(f)} position-y={0.04} scale={[0.155, 0.075, 0.155]}><sphereGeometry args={[1, 28, 14]} /></mesh></group>)}
    </group>
  );
}
