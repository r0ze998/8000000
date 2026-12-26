/** 棚・縁台・撮影台に置く品物。準備は worker に任せ、できたら現れる */
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { useEffect, useMemo, useState } from 'react';
import * as THREE from 'three';
import { STEPS, kindOf, nowIn, readTrace, traceOf, type FinishId, type FormId, type Item } from '../../engine';
import type { Raw } from '../../craft/session';
import { build, type Parts } from './itemParts';
import { prepare } from './textures';

type Slim = Pick<Raw, 'broken' | 'mask' | 'map' | 'zone'>;
const cache = new Map<string, Promise<Slim>>();
/** 同じ品を何度も組み立て直さない。覚えるのは直近の16点 */
function fetchItem(form: FormId, seed: number, step: number, mask: string | null, trace: string | null): Promise<Slim> {
  const key = `${form}/${seed}/${step}/${mask?.length ?? 0}/${mask?.slice(-24) ?? ''}/${trace ?? ''}`; let p = cache.get(key);
  if (!p) { p = prepare(form, seed, step, mask, trace).then(({ broken, mask: m, map, zone }) => ({ broken, mask: m, map, zone })); cache.set(key, p); if (cache.size > 16) cache.delete(cache.keys().next().value!); }
  return p;
}
export interface Shown { form: FormId; seed: number; step: number; mask: string | null; finish: FinishId | null; /** 来歴の札。撮影の見本など、来歴のない品は null */ trace?: string | null }
export function useParts(it: Shown | null, bvh = false, richGold = false, /** 離れて見るだけの品。面を減らす */ far = false): Parts | null {
  const [parts, set] = useState<Parts | null>(null), { form, seed, step, mask, finish } = it ?? { form: null, seed: 0, step: 0, mask: null, finish: null }, trace = it?.trace ?? null;
  useEffect(() => { if (!form) { set(null); return; } let on = true, made: Parts | null = null; void fetchItem(form, seed, step, mask, trace).then((r) => { if (!on) return; made = build(form, r.broken, r.mask, r.map, r.zone, finish, bvh, far); const t = trace ? readTrace(trace) : null; made.history(t, nowIn(form, step, t)); set(made); }); return () => { on = false; set(null); made?.dispose(); }; }, [form, seed, step, mask, trace, finish, bvh, far]);
  useEffect(() => { if (parts && form) parts.dress(step, finish, true, richGold); }, [parts, form, step, finish, richGold]);
  return parts;
}
/** 品物を置いたときの、破片の散らし方 */
export function scatter(k: number, n: number, radius: number): { p: THREE.Vector3; q: THREE.Quaternion } {
  const a = Math.PI * (0.5 + (k - (n - 1) / 2) * 0.42), d = radius * 1.12 + 0.62; // 手前に扇形に並べる
  return { p: new THREE.Vector3(Math.cos(a) * d * 1.18, 0.16, Math.sin(a) * d), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(-1.25, 0.5 - k * 0.6, 0.25 * k)) };
}
export const pieceGap = (it: { form: FormId; step: number }) => { const at = STEPS[kindOf(it.form)].findIndex((s) => s === 'fit' || s === 'jiku'); return at >= 0 && it.step <= at; };

export function ItemView({ item, scale = 1, onClick, name, hover, richGold, base, close, dim }: { item: Shown; scale?: number; onClick?: () => void; name?: string; hover?: (on: boolean) => void; richGold?: boolean; base?: boolean; /** 間近に見せる。細かい面で描く */ close?: boolean; /** 箱の中など、周りの光が届きにくい所。映り込みを、この割合まで抑える */ dim?: number }) {
  const parts = useParts(item, false, richGold, !close), gap = pieceGap(item);
  const root = useMemo(() => new THREE.Group(), []);
  useEffect(() => {
    if (!parts) return; root.add(parts.body);
    parts.pieces.forEach((m, k) => { if (gap && kindOf(item.form) === 'ceramic') { const s = scatter(k, parts.pieces.length, parts.body.geometry.boundingSphere!.radius * 0.8), c = new THREE.Vector3(); m.geometry.computeBoundingBox(); m.geometry.boundingBox!.getCenter(c); m.quaternion.copy(s.q); m.position.copy(s.p).sub(c.applyQuaternion(s.q)); } else if (kindOf(item.form) === 'scroll') m.position.set((k ? 1 : -1) * 1.28, -0.06, 0); if (!(gap && kindOf(item.form) === 'scroll')) root.add(m); });
    return () => { root.clear(); };
  }, [parts, root, gap, item.form]);
  useFrame(({ clock, scene }) => { if (!parts) return; const m = parts.material; m.u.uTime.value = clock.elapsedTime; if (dim !== undefined && scene.environment) { if (!m.envMap) m.needsUpdate = true; m.envMap = scene.environment; m.envMapIntensity = scene.environmentIntensity * dim; } });
  const press = onClick && { onClick: (e: ThreeEvent<MouseEvent>) => { if (e.delta > 6) return; e.stopPropagation(); onClick(); }, onPointerOver: (e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); document.body.style.cursor = 'pointer'; hover?.(true); }, onPointerOut: () => { document.body.style.cursor = ''; hover?.(false); } };
  const flat = kindOf(item.form) === 'scroll';
  return <group scale={scale} name={name} {...press}>
    <primitive object={root} position={flat ? [0, 0.16, 0] : [0, 0, 0]} rotation={flat ? [-0.12, 0, 0] : [0, 0, 0]} />
    {base && flat && <mesh position={[0, 2.1, -0.5]} rotation-x={-0.12}><boxGeometry args={[0.12, 4.4, 0.12]} /><meshStandardMaterial color={0x2a1a10} roughness={0.6} /></mesh>}
  </group>;
}
export const slim = (i: Pick<Item, 'form' | 'seed' | 'step' | 'mask' | 'finish'> & { trace?: string | null }): Shown => ({ form: i.form, seed: i.seed, step: i.step, mask: i.mask, finish: i.finish, trace: 'truth' in i ? traceOf(i as Item) : i.trace ?? null });
/** 掛け軸は大きいので、台や棚では縮めて飾る */
export const scaleOf = (f: FormId, k: number) => (kindOf(f) === 'scroll' ? k * 0.62 : kindOf(f) === 'screen' ? k * 0.62 : f === 'imari' || f === 'kenzan' ? k * 0.82 : k);
