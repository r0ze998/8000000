/** 手。丸い指で、軽く握る形。原点が握る所、腕は手前上へ伸びる */
import * as THREE from 'three';
import { mesh, std } from './stage';

export function hand(side: 1 | -1, sleeve = '#22365e'): THREE.Group {
  const g = new THREE.Group(), skin = std({ color: '#f0c4a2', roughness: 0.55 }), S = new THREE.SphereGeometry(1, 24, 18), palm = mesh(S, skin, 0, 0.42, 0.28); palm.scale.set(0.62, 0.36, 0.56); g.add(palm);
  for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 0.29, c = new THREE.CatmullRomCurve3([new THREE.Vector3(x * 0.95, 0.5, 0), new THREE.Vector3(x, 0.55, -0.4), new THREE.Vector3(x, 0.3, -0.72), new THREE.Vector3(x, -0.02, -0.72)]); g.add(mesh(new THREE.TubeGeometry(c, 12, 0.145, 10), skin)); const t = mesh(S, skin, x, -0.02, -0.72); t.scale.setScalar(0.145); g.add(t); }
  const th = new THREE.CatmullRomCurve3([new THREE.Vector3(side * 0.42, 0.35, 0.3), new THREE.Vector3(side * 0.72, 0.15, 0.2), new THREE.Vector3(side * 0.66, -0.1, -0.1)]); g.add(mesh(new THREE.TubeGeometry(th, 10, 0.16, 10), skin)); const tt = mesh(S, skin, side * 0.66, -0.1, -0.1); tt.scale.setScalar(0.16); g.add(tt);
  const dir = new THREE.Vector3(side * 0.95, 0.3, 0.8).normalize(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir), arm = mesh(new THREE.CylinderGeometry(0.42, 0.36, 2.2, 20), skin), cuff = mesh(new THREE.CylinderGeometry(0.78, 0.56, 4, 24, 1, true), std({ color: sleeve, roughness: 0.9, side: THREE.DoubleSide })); arm.quaternion.copy(q); cuff.quaternion.copy(q); arm.position.set(0, 0.4, 0.4).addScaledVector(dir, 1.1); cuff.position.set(0, 0.4, 0.4).addScaledVector(dir, 3.3); g.add(arm, cuff); return g;
}
