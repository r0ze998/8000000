/** 品物を手で回す感触。離しても、少しだけ回り続ける */
import * as THREE from 'three';
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion();
export class Turn {
  readonly q = new THREE.Quaternion();
  private vx = 0; private vy = 0;
  goal: THREE.Quaternion | null = null;
  by(dx: number, dy: number) { this.goal = null; this.vx = dx * 0.0085; this.vy = dy * 0.0085; this.spin(this.vx, this.vy); }
  private spin(a: number, b: number) { this.q.premultiply(q.setFromAxisAngle(Y, a)).premultiply(q.setFromAxisAngle(X, b)).normalize(); }
  face(pitch: number, yaw: number, now = false) { const g = new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, 0, 'XYZ')); if (now) { this.q.copy(g); this.goal = null; } else this.goal = g; this.vx = this.vy = 0; }
  step(dt: number, held: boolean) {
    if (this.goal) { this.q.slerp(this.goal, 1 - Math.exp(-dt * 5)); if (this.q.angleTo(this.goal) < 0.004) this.goal = null; return; }
    if (held) { this.vx *= 0.7; this.vy *= 0.7; return; }
    const k = Math.exp(-dt * 4.2); this.vx *= k; this.vy *= k; if (Math.abs(this.vx) + Math.abs(this.vy) > 1e-5) this.spin(this.vx * dt * 60, this.vy * dt * 60);
  }
}
