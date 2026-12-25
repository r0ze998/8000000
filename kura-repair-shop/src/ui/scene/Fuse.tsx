/** 動かない物を、素材ごとに一つの形へ溶かし込む。姿は変えずに、描く回数だけを減らす */
import { useLayoutEffect, useRef, type ReactNode } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { pool } from './kit';

/** これより面の多い群れは、まとめ描きのままにしておく */
const MOST = 6000;
/** この印の付いた物（揺れる物・動く物）と、その中身には触れない */
export const LIVE = { live: true };
const faces = (g: THREE.BufferGeometry) => (g.index ? g.index.count : g.attributes.position!.count) / 3;

/** 中の物を一度だけまとめる。中身が入れ替わるときは when を変える */
export function Fuse({ children, when = '' }: { children: ReactNode; when?: string }) {
  const inside = useRef<THREE.Group>(null), made = useRef<THREE.Group>(null);
  useLayoutEffect(() => {
    const root = inside.current!, to = made.current!, sets = new Map<string, { m: THREE.Material; cast: boolean; take: boolean; list: THREE.BufferGeometry[] }>(), hid: THREE.Object3D[] = [], at = new THREE.Matrix4(), one = new THREE.Matrix4();
    root.updateWorldMatrix(true, true); const back = root.matrixWorld.clone().invert();
    const walk = (o: THREE.Object3D) => {
      if (o.userData.live || !o.visible) return; o.children.forEach(walk); if (!(o instanceof THREE.Mesh)) return;
      const m = o.material as THREE.Material, g = o.geometry as THREE.BufferGeometry, n = o instanceof THREE.InstancedMesh ? o.count : 1; if (Array.isArray(m) || m.transparent || o.renderOrder || !g.attributes.normal || !g.attributes.uv || faces(g) * n > MOST) return;
      at.multiplyMatrices(back, o.matrixWorld); if (at.determinant() <= 0) return;
      const p = m.userData.k === undefined || m.userData.k === 1 ? pool(m) : null, c = (m as THREE.MeshStandardMaterial).color, into = p ?? m, key = [into.uuid, o.castShadow, o.receiveShadow].join(); let s = sets.get(key); if (!s) sets.set(key, (s = { m: into, cast: o.castShadow, take: o.receiveShadow, list: [] }));
      for (let i = 0; i < n; i++) {
        const q = new THREE.BufferGeometry(), v = g.attributes.position!.count; for (const a of ['position', 'normal', 'uv']) q.setAttribute(a, g.attributes[a]!.clone()); q.setIndex(g.index ? g.index.clone() : [...Array(v).keys()]);
        if (p) { const a = new Float32Array(v * 3); for (let j = 0; j < v; j++) a.set([c.r, c.g, c.b], j * 3); q.setAttribute('color', new THREE.BufferAttribute(a, 3)); }
        if (o instanceof THREE.InstancedMesh) { o.getMatrixAt(i, one); q.applyMatrix4(one.premultiply(at)); } else q.applyMatrix4(at); s.list.push(q);
      }
      hid.push(o);
    };
    walk(root); hid.forEach((o) => { o.visible = false; });
    for (const s of sets.values()) { const x = new THREE.Mesh(mergeGeometries(s.list), s.m); s.list.forEach((g) => g.dispose()); x.castShadow = s.cast; x.receiveShadow = s.take; to.add(x); }
    return () => { hid.forEach((o) => { o.visible = true; }); to.children.slice().forEach((x) => { (x as THREE.Mesh).geometry.dispose(); to.remove(x); }); };
  }, [when]);
  return <><group ref={inside}>{children}</group><group ref={made} /></>;
}

/** 店の中の小物を置く層。通りに出ている間は、目の側でこの層を映さない */
export const INDOOR = 2;
/** 道の映り込みに入れない物を置く層。目には映る */
export const UNMIRRORED = 3;
/** 中の物を、決めた層へ移す。灯りは動かさない */
export function Layer({ n, children }: { n: number; children: ReactNode }) {
  const g = useRef<THREE.Group>(null); useLayoutEffect(() => { g.current!.traverse((o) => { if (o instanceof THREE.Mesh) o.layers.set(n); }); }); return <group ref={g}>{children}</group>;
}
