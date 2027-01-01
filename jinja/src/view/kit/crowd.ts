/** 遠目の人。一人分の部品を材ごとにまとめ、大勢いても重くならないようにする */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { person, type Look } from './people';

export function far(l: Look): THREE.Group {
  const p = person(l).root, by = new Map<THREE.Material, THREE.BufferGeometry[]>(); p.updateMatrixWorld(true); p.traverse((o) => { if (!(o instanceof THREE.Mesh)) return; const g0 = o.geometry as THREE.BufferGeometry, g = g0.index ? g0.toNonIndexed() : g0.clone(); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); g.applyMatrix4(o.matrixWorld); const m = o.material as THREE.Material, a = by.get(m) ?? []; a.push(g); by.set(m, a); g0.dispose(); });
  const r = new THREE.Group(); by.forEach((g, m) => { const b = new THREE.Mesh(mergeGeometries(g)!, m); b.castShadow = true; r.add(b); }); return r;
}
