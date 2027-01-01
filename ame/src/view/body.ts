/** 飴を three.js の品にする。作っている間はただの網、命が宿ってからは骨付きの網として動く */
import * as THREE from 'three';
import { KNOTS, type Candy } from '../core/candy';
import { skinOf, type Skin } from '../core/skin';
import type { Walker } from '../core/walk';

export interface CandyMat extends THREE.MeshPhysicalMaterial { heat: { value: number } }
/** 乳白の飴。細い所ほど灯りが抜け、熱いうちは中から橙に光る */
export function candyMaterial(): CandyMat {
  const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.25, sheen: 0.3, sheenColor: new THREE.Color('#ffd9a0') }) as CandyMat; m.heat = { value: 0 };
  m.onBeforeCompile = (s) => {
    s.uniforms.uHeat = m.heat; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float thin; varying float vThin;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvThin = thin;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vThin; uniform float uHeat;').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float heat = uHeat * (1.0 - 0.8 * smoothstep(0.12, 0.5, distance(diffuseColor.rgb, vec3(0.93, 0.8, 0.6))));
      float rim = 1.0 - abs(dot(normal, normalize(vViewPosition)));
      float pass = 0.10 + 0.34 * vThin + 0.30 * pow(rim, 2.2);
      totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.72, 0.42) * pass;
      totalEmissiveRadiance *= 1.0 - 0.7 * heat; totalEmissiveRadiance += vec3(1.0, 0.15, 0.008) * heat * (0.30 + 0.95 * pow(1.0 - rim, 1.4) * (1.0 - 0.5 * vThin) + 0.30 * vThin);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.24, 0.03), heat * 0.85);`);
  }; return m;
}
export function geometryOf(s: Skin, g = new THREE.BufferGeometry()): THREE.BufferGeometry {
  g.dispose(); const f = (n: string, a: Float32Array, k: number) => g.setAttribute(n, new THREE.BufferAttribute(a, k)); f('position', s.pos, 3); f('normal', s.nor, 3); f('color', s.col, 3); f('thin', s.thin, 1); g.setAttribute('skinIndex', new THREE.BufferAttribute(s.bone, 4)); f('skinWeight', s.weight, 4); g.setIndex(new THREE.BufferAttribute(s.idx, 1)); g.boundingSphere = null; g.computeBoundingSphere(); return g;
}

const ball = new THREE.SphereGeometry(1, 28, 20), white = new THREE.MeshPhysicalMaterial({ color: '#fffaf0', roughness: 0.15, clearcoat: 1, emissive: '#4a3a28', emissiveIntensity: 0.5 }), ink = new THREE.MeshPhysicalMaterial({ color: '#070506', roughness: 0.08, clearcoat: 1 }), glint = new THREE.MeshBasicMaterial({ color: '#ffffff' });
/** 目。初めは墨の点。命が宿ると白目が開く */
export class Eye {
  readonly root = new THREE.Group(); private ball = new THREE.Mesh(ball, white); private pupil = new THREE.Group(); private size: number;
  constructor(p: THREE.Vector3, n: THREE.Vector3, size = 0.25) {
    this.size = size; const dot = new THREE.Mesh(ball, ink), g = new THREE.Mesh(ball, glint), h = new THREE.Mesh(ball, glint); dot.scale.set(0.68, 0.68, 0.42); g.position.set(-0.22, 0.28, 0.36); g.scale.setScalar(0.17); h.position.set(0.2, -0.2, 0.38); h.scale.setScalar(0.08); this.pupil.add(dot, g, h); this.root.add(this.ball, this.pupil); this.root.position.copy(p); this.root.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n); this.look(0, 1, 0, 0);
  }
  /** awake 0 墨の点〜1 開いた目。lid は瞼の開き。x, y は視線 */
  look(awake: number, lid: number, x: number, y: number) { const s = this.size; this.root.scale.set(s, s * Math.max(0.07, lid), s); this.ball.visible = awake > 0.02; this.ball.scale.set(1.05 * awake, 1.05 * awake, 0.62 * awake); this.pupil.position.set(x * 0.3 * awake, y * 0.3 * awake, 0.3 * awake); this.pupil.scale.setScalar(0.62 + 0.38 * awake); }
}

/** 歩く飴 */
export class Alive {
  readonly root = new THREE.Group(); readonly mesh: THREE.SkinnedMesh; readonly eyes: Eye[]; /** 地面からの持ち上げ（台の上など） */ lift = 0; awake = 1; scale = 1;
  private bones: THREE.Bone[]; private hold: { eye: Eye; bone: number; at: THREE.Matrix4 }[]; private t: number; private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private v = new THREE.Vector3(); private s = new THREE.Vector3();
  constructor(readonly candy: Candy, readonly walk: Walker, mat: THREE.Material, cell = 0.07, shadow = true) {
    const g = geometryOf(skinOf(candy, cell)), rest = [new THREE.Vector3(), ...candy.limbs.flatMap((l) => l.pts.map((p) => new THREE.Vector3(...p)))]; this.bones = rest.map(() => new THREE.Bone()); this.mesh = new THREE.SkinnedMesh(g, mat); this.mesh.bindMode = THREE.DetachedBindMode; this.mesh.bind(new THREE.Skeleton(this.bones, rest.map((p) => new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z))), new THREE.Matrix4()); this.mesh.frustumCulled = false; this.mesh.castShadow = shadow; this.root.add(this.mesh);
    this.hold = candy.eyes.map((e) => { let bone = 0; if (e.on >= 0) { let far = 1e9; candy.limbs[e.on]!.pts.forEach((p, i) => { const d = Math.hypot(p[0] - e.p[0], p[1] - e.p[1], p[2] - e.p[2]); if (d < far) { far = d; bone = 1 + e.on * KNOTS + i; } }); } const eye = new Eye(new THREE.Vector3(...e.p), new THREE.Vector3(...e.n), e.on < 0 ? 0.27 : 0.2), wrap = new THREE.Group(); wrap.matrixAutoUpdate = false; wrap.add(eye.root); this.root.add(wrap); return { eye, bone, at: new THREE.Matrix4().makeTranslation(-rest[bone]!.x, -rest[bone]!.y, -rest[bone]!.z) }; }); this.eyes = this.hold.map((h) => h.eye); this.t = walk.pos[0] * 1.7 + walk.pos[2]; this.sync(0);
  }
  step(dt: number) { this.walk.step(dt); this.sync(dt); }
  sync(dt: number) {
    this.t += dt; const k = this.scale, w = this.walk, y = this.lift, fat = 1 / Math.sqrt(w.stretch); w.bones.forEach((b, i) => { const sy = i ? 1 : w.stretch, sx = i ? 1 : fat; this.m.compose(this.v.set((b.p[0] - w.pos[0]) * k + w.pos[0], b.p[1] * k + y, (b.p[2] - w.pos[2]) * k + w.pos[2]), this.q.set(...b.q), this.s.set(sx * k, sy * k, sx * k)); this.bones[i]!.matrixWorld.copy(this.m); });
    const blink = ((this.t % 3.1) + 3.1) % 3.1 < 0.13 ? 0.08 : 1, x = Math.sin(this.t * 0.9) * 0.8, up = Math.sin(this.t * 0.63) * 0.4; for (const h of this.hold) { const wrap = h.eye.root.parent!; wrap.matrix.multiplyMatrices(this.bones[h.bone]!.matrixWorld, h.at); wrap.matrixWorldNeedsUpdate = true; h.eye.look(this.awake, this.awake < 1 ? 1 : w.fallen ? 1.12 : blink, x, up); }
  }
  dispose() { this.mesh.geometry.dispose(); this.mesh.skeleton.dispose(); this.root.removeFromParent(); }
}
