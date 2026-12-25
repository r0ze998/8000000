/** 描く順と、描かずに済む物の見分け。どちらも絵は変えずに、無駄な計算だけを減らす */
import * as THREE from 'three';

const ball = new THREE.Sphere(), eye = new THREE.Vector3();
/** 物を包む球。世界の座標で返す */
export function reach(o: THREE.Mesh): THREE.Sphere {
  const own = o instanceof THREE.InstancedMesh ? o.boundingSphere : null; if (!own && !o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
  return ball.copy(own ?? o.geometry.boundingSphere!).applyMatrix4(o.matrixWorld);
}
/** 近い物から描く。後ろに隠れる画素の、重い光の計算をせずに済む。同じくらいの近さなら、素材の揃う順 */
export function nearFirst(gl: THREE.WebGLRenderer, camera: THREE.Camera) {
  const far = new Map<number, number>(); let at = -1;
  const of = (o: THREE.Object3D) => {
    if (gl.info.render.frame !== at) { at = gl.info.render.frame; far.clear(); eye.setFromMatrixPosition(camera.matrixWorld); }
    let k = far.get(o.id); if (k === undefined) { const s = reach(o as THREE.Mesh); far.set(o.id, (k = Math.round((s.center.distanceTo(eye) + s.radius * 0.35) / 3))); } return k;
  };
  gl.setOpaqueSort((a, b) => a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || of(a.object) - of(b.object) || a.material.id - b.material.id || a.z - b.z || a.id - b.id);
}

/** 壁の開口部。目と四辺を結ぶ面の内側だけが、その向こうに見える */
export class Opening {
  private side = Array.from({ length: 4 }, () => new THREE.Plane()); private mid = new THREE.Vector3();
  constructor(private corner: readonly THREE.Vector3[]) { corner.forEach((c) => this.mid.addScaledVector(c, 0.25)); }
  look(from: THREE.Vector3) { this.side.forEach((p, i) => { p.setFromCoplanarPoints(from, this.corner[i]!, this.corner[(i + 1) % 4]!); if (p.distanceToPoint(this.mid) < 0) p.negate(); }); }
  shows(s: THREE.Sphere) { return this.side.every((p) => p.distanceToPoint(s.center) > -s.radius); }
}
