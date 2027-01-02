// 人と物の見た目。世界の View を受けて、2つの時刻のあいだをなめらかにつなぐ

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { BODY, HANDS, HULLS, PARTS, PROPS, WHO, flip, heading, sub, turn, type PersonView, type PropKind, type Quat, type Vec, type View, type Who, PEOPLE } from '../engine';
import { my } from './me';
import { blend, type Stage } from './stage';

const V = (v: Vec) => new THREE.Vector3(v.x, v.y, v.z);
const Q = (q: Quat) => new THREE.Quaternion(q.x, q.y, q.z, q.w);
const bone = (name: string) => `Bip01_${name}`.replaceAll(' ', '_');
const LIMBS = ['Pelvis', 'Spine1', 'Head', 'L UpperArm', 'L Forearm', 'R UpperArm', 'R Forearm', 'L Thigh', 'L Calf', 'R Thigh', 'R Calf'];
const SIZE = Object.fromEntries(Object.entries(HULLS).map(([k, ps]) => {
  const box = new THREE.Box3().setFromPoints(ps.map(V));
  return [k, { mid: box.getCenter(new THREE.Vector3()), r: box.getSize(new THREE.Vector3()).length() / 2 / Math.sqrt(3), low: box.min.y }];
})) as Record<PropKind, { mid: THREE.Vector3; r: number; low: number }>;

function dress(root: THREE.Object3D, near = false) {
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    o.castShadow = o.receiveShadow = true;
    o.frustumCulled = false;
    const list = Array.isArray(o.material) ? o.material : [o.material];
    o.material = list.map((m: THREE.MeshStandardMaterial) => {
      const c = m.clone();
      if (c.transparent) { c.transparent = false; c.depthWrite = true; c.alphaTest = 0.45; c.side = THREE.DoubleSide; }
      if (c.map) c.map.anisotropy = 4;
      blend(c, near, m.name.startsWith('fur'));
      return c;
    });
    if ((o.material as THREE.Material[]).length === 1) o.material = (o.material as THREE.Material[])[0]!;
  });
  return root;
}

class Body {
  readonly root = new THREE.Group();
  private readonly mixer: THREE.AnimationMixer;
  private readonly clips = new Map<string, THREE.AnimationAction>();
  private playing = '';
  private readonly bones = new Map<string, THREE.Bone>();
  private readonly order: THREE.Bone[] = [];
  private offsets: { q: THREE.Quaternion; p: THREE.Vector3 }[] | null = null;
  private readonly kept = new Map<THREE.Bone, THREE.Quaternion>();
  private blendIn = 0;
  private aim = 0;
  /** 腕の骨の、もとの長さ */
  private readonly arms = new Map<THREE.Bone, THREE.Vector3>();
  private readonly camera: THREE.Object3D;
  /** 急な大きさの変わりを、ゴムのように見せる */
  private wobble = 0; private size = 1;

  constructor(private readonly id: Who, model: THREE.Object3D, moves: THREE.AnimationClip[], camera: THREE.Object3D) {
    const m = dress(clone(model));
    m.rotation.y = Math.PI; // glb は +Z 向き、遊びの 0 は −Z 向き
    this.root.add(m);
    m.traverse((o) => { if (o instanceof THREE.Bone) { this.bones.set(o.name, o); this.order.push(o); } });
    this.mixer = new THREE.AnimationMixer(m);
    const hips = this.bones.get(bone('Pelvis'))!.position.clone();
    for (const c of moves) this.clips.set(c.name, this.mixer.clipAction(fit(c, hips, this.bones)));
    for (const n of ['L Forearm', 'L Hand', 'R Forearm', 'R Hand']) { const o = this.bones.get(bone(n))!; this.arms.set(o, o.position.clone()); }
    this.camera = camera.clone();
    this.camera.visible = false;
    this.root.add(this.camera);
    if (id === my.who) this.show(false);
  }

  /** 自分の体は、ふだんは影だけを見せる */
  show(on: boolean) { this.root.traverse((o) => { if (o instanceof THREE.Mesh) for (const k of [o.material].flat()) k.colorWrite = k.depthWrite = on; }); }
  /** 撮る人のカメラは、その人が撮った写真には写らない */
  hideCamera() { this.camera.visible = false; }

  private play(name: string, rate: number) {
    const next = this.clips.get(name)!;
    next.timeScale = rate;
    if (this.playing === name) return;
    const was = this.clips.get(this.playing);
    next.reset().play();
    if (was) next.crossFadeFrom(was, 0.22, false);
    else next.time = WHO.indexOf(this.id) * 0.9;
    this.playing = name;
  }

  private choose(p: PersonView): [string, number] {
    const pace = p.speed / Math.max(0.03, p.scale);
    if (pace > 0.25) return pace > 3.4 ? ['run', pace / 3.9] : ['walk', pace / 1.45];
    if (p.crouch) return ['crouch', 1];
    if (p.mood === 'shock') return ['look', 2.6];
    if (p.mood === 'joy') return ['cheer', 1.25];
    if (p.mood === 'pose') return [p.id === 'aka' ? 'cheer' : p.id === 'midori' ? 'wave' : 'stretch', 1];
    return [p.id === 'midori' ? 'look' : p.id === 'aka' ? 'talk' : 'idle', 1];
  }

  update(a: PersonView, b: PersonView, t: number, dt: number, at: THREE.Vector3, yaw: number) {
    const jump = Math.abs(Math.log(b.scale / this.size)) > 0.05;
    if (jump) { this.size = b.scale; this.wobble = 1; }
    this.wobble = Math.max(0, this.wobble - dt * 1.7);
    const sway = this.wobble ** 2 * Math.sin(this.wobble * 26) * 0.12;
    this.root.position.copy(at);
    if (!b.parts && !b.heldBy) this.root.position.y -= 0.022 * b.scale; // 草の中に立っているように、わずかに沈める
    this.root.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    this.root.scale.set(b.scale * (1 - sway * 0.5), b.scale * (1 + sway), b.scale * (1 - sway * 0.5));
    if (!b.parts) {
      if (this.offsets) { this.offsets = null; this.blendIn = 1; for (const k of this.order) this.kept.set(k, k.quaternion.clone()); }
      const [name, rate] = this.choose(b);
      this.play(name, rate);
    }
    this.mixer.update(b.parts ? 0 : dt);
    for (const [o, p] of this.arms) o.position.copy(p);
    this.root.updateMatrixWorld(true);
    if (b.parts) this.flop(a.parts ?? b.parts, b.parts, t, b.scale);
    else if (this.blendIn > 0) {
      this.blendIn = Math.max(0, this.blendIn - dt * 2);
      const k = this.blendIn * this.blendIn * (3 - 2 * this.blendIn);
      for (const o of this.order) { const q = this.kept.get(o); if (q) o.quaternion.slerp(q, k); }
      this.root.updateMatrixWorld(true);
    }
    this.aim += ((b.aim && !b.parts ? 1 : 0) - this.aim) * Math.min(1, dt * 9);
    this.camera.visible = this.aim > 0.3 && this.id !== my.who;
    if (this.aim > 0.05) this.hold(b);
  }

  /** 倒れているあいだ、物理の体に骨を合わせる */
  private flop(a: { at: Vec; rot: Quat }[], b: { at: Vec; rot: Quat }[], t: number, scale: number) {
    const q = b.map((x, i) => Q(a[i]!.rot).slerp(Q(x.rot), t)), p = b.map((x, i) => V(a[i]!.at).lerp(V(x.at), t));
    if (!this.offsets) {
      this.offsets = LIMBS.map((name, i) => {
        const o = this.bones.get(bone(name))!, back = q[i]!.clone().invert();
        return { q: back.clone().multiply(o.getWorldQuaternion(new THREE.Quaternion())), p: o.getWorldPosition(new THREE.Vector3()).sub(p[i]!).applyQuaternion(back).divideScalar(scale) };
      });
    }
    LIMBS.forEach((name, i) => {
      const o = this.bones.get(bone(name))!, off = this.offsets![i]!;
      o.parent!.updateWorldMatrix(true, false);
      const parent = o.parent!.getWorldQuaternion(new THREE.Quaternion());
      o.quaternion.copy(parent.invert().multiply(q[i]!.clone().multiply(off.q)));
      if (i === 0) o.position.copy(o.parent!.worldToLocal(off.p.clone().multiplyScalar(scale).applyQuaternion(q[0]!).add(p[0]!)));
      o.updateMatrixWorld(true);
    });
  }

  /** 右手でカメラを目に当て、左手を前に差し出す */
  private hold(p: PersonView) {
    const s = p.scale, face = Q(heading(p.yaw)).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), p.pitch));
    const head = this.bones.get(bone('Head'))!.getWorldPosition(new THREE.Vector3());
    const eye = head.clone().add(new THREE.Vector3(0, 0.27, -0.44).multiplyScalar(s).applyQuaternion(face));
    this.camera.position.copy(this.root.worldToLocal(eye.clone().add(new THREE.Vector3(0, -0.05, -0.02).multiplyScalar(s).applyQuaternion(face))));
    this.camera.quaternion.copy(this.root.quaternion.clone().invert().multiply(face)).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI));
    this.reach('R', eye.clone().add(new THREE.Vector3(0.12, -0.08, 0.05).multiplyScalar(s).applyQuaternion(face)), new THREE.Vector3(0.5, -1, 0.3).applyQuaternion(face));
    const left = p.pose === 'none' ? new THREE.Vector3(-0.1, -0.05, 0.02) : new THREE.Vector3(HANDS[p.pose].x - 0.06, HANDS[p.pose].y - 0.04, HANDS[p.pose].z + 0.12);
    this.reach('L', eye.clone().add(left.multiplyScalar(s).applyQuaternion(face)), new THREE.Vector3(-0.6, -1, 0.2).applyQuaternion(face));
  }

  /** 腕の2つの骨を曲げ、手首を目あての所へ届かせる */
  private reach(side: 'L' | 'R', to: THREE.Vector3, bend: THREE.Vector3) {
    const [a, b, c] = ['UpperArm', 'Forearm', 'Hand'].map((n) => this.bones.get(bone(`${side} ${n}`))!) as [THREE.Bone, THREE.Bone, THREE.Bone];
    // 短い腕は、届くまで餅のように伸ばす
    const long = (this.arms.get(b)!.length() + this.arms.get(c)!.length()) * a.getWorldScale(new THREE.Vector3()).x;
    const pull = 1 + (Math.min(2.6, Math.max(1, (to.distanceTo(a.getWorldPosition(new THREE.Vector3())) * 1.02) / long)) - 1) * this.aim;
    for (const o of [b, c]) o.position.copy(this.arms.get(o)!).multiplyScalar(pull);
    a.updateMatrixWorld(true);
    const pa = a.getWorldPosition(new THREE.Vector3()), pb = b.getWorldPosition(new THREE.Vector3()), pc = c.getWorldPosition(new THREE.Vector3());
    const l1 = pa.distanceTo(pb), l2 = pb.distanceTo(pc), dir = to.clone().sub(pa);
    const far = Math.min(dir.length(), (l1 + l2) * 0.999);
    dir.normalize();
    const along = (l1 * l1 - l2 * l2 + far * far) / (2 * far), out = Math.sqrt(Math.max(0, l1 * l1 - along * along));
    const side2 = bend.clone().addScaledVector(dir, -bend.dot(dir)).normalize();
    const elbow = pa.clone().addScaledVector(dir, along).addScaledVector(side2, out), wrist = pa.clone().addScaledVector(dir, far);
    const point = (o: THREE.Bone, from: THREE.Vector3, was: THREE.Vector3, want: THREE.Vector3) => {
      const spin = new THREE.Quaternion().setFromUnitVectors(was.clone().sub(from).normalize(), want.clone().sub(from).normalize());
      const world = spin.multiply(o.getWorldQuaternion(new THREE.Quaternion()));
      const local = o.parent!.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(world);
      o.quaternion.slerp(local, this.aim);
      o.updateMatrixWorld(true);
    };
    point(a, pa, pb, elbow);
    point(b, b.getWorldPosition(new THREE.Vector3()), c.getWorldPosition(new THREE.Vector3()), wrist);
  }
}

/** 人の動きを、ぬいぐるみの体つきに合わせる。向きだけを使い、腰の高さは足の長さの比で縮める */
function fit(c: THREE.AnimationClip, hips: THREE.Vector3, bones: Map<string, THREE.Bone>) {
  const tracks = c.tracks.filter((t) => (t.name.endsWith('.quaternion') && bones.has(t.name.slice(0, -11))) || t.name === `${bone('Pelvis')}.position`).map((t) => {
    if (t.name.endsWith('.quaternion')) return t;
    const copy = t.clone(), v = copy.values;
    for (let i = 0; i < v.length; i++) v[i] = hips.getComponent(i % 3) + v[i]! * SHORT;
    return copy;
  });
  return new THREE.AnimationClip(c.name, c.duration, tracks);
}

/** 一人称の左手 */
class Hand {
  readonly root = new THREE.Group();
  private readonly bones = new Map<string, THREE.Bone>();
  private readonly rest = new Map<string, THREE.Quaternion>();
  private readonly model: THREE.Object3D;
  private pinch = 0; private up = 0;

  constructor(model: THREE.Object3D) {
    this.model = dress(model, true);
    this.root.add(this.model);
    this.root.matrixAutoUpdate = false;
    model.traverse((o) => { if (o instanceof THREE.Bone) { this.bones.set(o.name, o); this.rest.set(o.name, o.quaternion.clone()); } });
  }

  /** 黄色い毛の所だけを、席の色に染める。肉球はそのまま */
  tint(color: string) {
    const from = new THREE.Color(PEOPLE.ki.color), to = new THREE.Color(color), k = [to.r / from.r, to.g / from.g, to.b / Math.max(0.03, from.b)];
    this.model.traverse((o) => {
      const c = o instanceof THREE.Mesh ? (o.geometry as THREE.BufferGeometry).getAttribute('color') : null;
      if (!c) return;
      const was = (o.userData.fur ??= Float32Array.from({ length: c.count * 3 }, (_, i) => c.getComponent(Math.floor(i / 3), i % 3))) as Float32Array;
      for (let i = 0; i < c.count; i++) {
        const r = was[i * 3]!, g = was[i * 3 + 1]!, b = was[i * 3 + 2]!, fur = THREE.MathUtils.smoothstep(Math.min(g, r) - b, 0.05, 0.25);
        c.setXYZ(i, r * (1 + (k[0]! - 1) * fur), g * (1 + (k[1]! - 1) * fur), b * (1 + (k[2]! - 1) * fur));
      }
      c.needsUpdate = true;
    });
  }

  private bend(name: string, x: number, y: number, z: number) {
    const o = this.bones.get(bone(name))!;
    o.quaternion.copy(this.rest.get(o.name)!).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z)));
  }

  update(at: THREE.Vector3, face: THREE.Quaternion, scale: number, pose: PersonView['pose'], aim: boolean, full: boolean, dt: number, time: number) {
    const k = Math.min(1, dt * 14);
    this.pinch += ((pose === 'pinch' ? 1 : 0) - this.pinch) * k;
    this.up += ((full || (aim && pose !== 'none') ? 1 : 0) - this.up) * k;
    this.root.visible = this.up > 0.02;
    if (!this.root.visible) return;
    const p = this.pinch, breathe = Math.sin(time * 1.7) * 0.02;
    for (let f = 1; f <= 4; f++) {
      const late = f === 1 ? 0 : (f - 1) * 0.1;
      // 手のひらは軽く反らし、つまむときは人さし指だけを伸ばす
      this.bend(`L Finger${f}`, 0, (f - 2) * 0.05 * (1 - p), mix(0.02 + f * 0.03, f === 1 ? 0.12 : 0.6 + late, p) + breathe);
      this.bend(`L Finger${f}1`, 0, 0, mix(0.1, f === 1 ? 0.42 : 1.1, p));
      this.bend(`L Finger${f}2`, 0, 0, mix(0.08, f === 1 ? 0.35 : 0.7, p));
    }
    // つまむときは、親指を手のひらの側へ回して、人さし指と向かい合わせる
    const thumb = this.bones.get(bone('L Finger0'))!, rest = this.rest.get(thumb.name)!;
    const was = new THREE.Vector3(1, 0, 0).applyQuaternion(rest);
    thumb.quaternion.copy(rest).slerp(new THREE.Quaternion().setFromUnitVectors(was, new THREE.Vector3(0.74, 0.7, -0.12).normalize()).multiply(rest), p);
    this.bend('L Finger01', 0, 0, mix(0, 0.12, p));
    this.bend('L Finger02', 0, 0, mix(0, 0.2, p));
    // 手の骨の X が指先、Y が手のひらの表。これを、カメラから見た向きに合わせる
    const basis = (finger: THREE.Vector3, palm: THREE.Vector3) => { const x = finger.normalize(), z = new THREE.Vector3().crossVectors(x, palm).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, z.clone().cross(x), z)); };
    const open = basis(new THREE.Vector3(0.5, 0.2, -0.84), new THREE.Vector3(-0.1, 1, 0.2)), nip = basis(new THREE.Vector3(0.86, 0.28, -0.42), new THREE.Vector3(0.15, -0.9, 0.35));
    const spot = (open0: number[], nip0: number[]) => new THREE.Vector3(...open0.map((v, i) => mix(v, nip0[i]!, p)) as [number, number, number]);
    // 手首から、手のひらの真ん中（つまむときは指のあいだ）までのずれ
    const centre = spot([0.088, 0.052, 0.006], [0.132, 0.072, -0.02]);
    const turnTo = open.slerp(nip, p);
    const want = new THREE.Matrix4().compose(at.clone(), face.clone().multiply(turnTo), new THREE.Vector3(scale, scale, scale)).multiply(new THREE.Matrix4().makeTranslation(-centre.x, -centre.y, -centre.z));
    this.root.matrix.identity(); this.root.updateMatrixWorld(true);
    const wrist = this.bones.get(bone('L Hand'))!.matrixWorld;
    const pos = new THREE.Vector3(), rot = new THREE.Quaternion();
    wrist.decompose(pos, rot, new THREE.Vector3());
    this.root.matrix.copy(want).multiply(new THREE.Matrix4().compose(pos, rot, new THREE.Vector3(1, 1, 1)).invert());
    this.root.updateMatrixWorld(true);
  }
}
/** 足の長さが、動きのもとになった人の何倍か */
const SHORT = 0.44 / 0.895;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** 砂ぼこり */
class Dust {
  readonly root = new THREE.Group();
  private readonly puffs: { s: THREE.Sprite; v: THREE.Vector3; age: number; life: number; size: number }[] = [];
  private readonly map: THREE.Texture;
  private seed = 3;
  constructor(private readonly tint: number) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d')!, r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,255,.55)'); r.addColorStop(0.5, 'rgba(255,255,255,.22)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    this.map = new THREE.CanvasTexture(c);
  }
  private rand() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }
  puff(at: Vec, size: number, power: number) {
    const n = Math.min(16, 5 + Math.round(size * 2));
    for (let i = 0; i < n && this.puffs.length < 90; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.map, color: this.tint, transparent: true, depthWrite: false }));
      const a = (i / n) * 6.283 + this.rand(), out = size * 0.35;
      s.position.set(at.x + Math.cos(a) * out, at.y + size * 0.05, at.z + Math.sin(a) * out);
      s.renderOrder = 4;
      this.root.add(s);
      this.puffs.push({ s, v: new THREE.Vector3(Math.cos(a), 0.25 + this.rand() * 0.5, Math.sin(a)).multiplyScalar(Math.sqrt(size) * power * (0.5 + this.rand())), age: 0, life: 0.6 + this.rand() * 0.7, size: size * (0.25 + this.rand() * 0.3) });
    }
  }
  update(dt: number) {
    for (let i = this.puffs.length - 1; i >= 0; i--) {
      const p = this.puffs[i]!;
      p.age += dt;
      const t = p.age / p.life;
      if (t >= 1) { this.root.remove(p.s); p.s.material.dispose(); this.puffs.splice(i, 1); continue; }
      p.v.multiplyScalar(Math.exp(-3.2 * dt));
      p.s.position.addScaledVector(p.v, dt);
      p.s.scale.setScalar(p.size * (1 + t * 2));
      p.s.material.opacity = (1 - t) ** 1.5 * 0.7;
    }
  }
}

/** 変わったものから飛び散る星と、お題がかなったときの紙ふぶき */
class Stars {
  readonly root = new THREE.Group();
  private readonly bits: { s: THREE.Sprite; v: THREE.Vector3; age: number; life: number; size: number; spin: number }[] = [];
  private readonly map: THREE.Texture;
  private seed = 11;
  constructor() {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d')!;
    g.translate(32, 32); g.beginPath();
    for (let i = 0; i < 10; i++) { const r = i % 2 ? 13 : 29, a = (i * Math.PI) / 5 - Math.PI / 2; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    g.closePath(); g.fillStyle = '#fff'; g.lineJoin = 'round'; g.lineWidth = 5; g.strokeStyle = '#fff'; g.stroke(); g.fill();
    this.map = new THREE.CanvasTexture(c);
  }
  private rand() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }
  /** size は飛び散る広さ（m） */
  burst(at: THREE.Vector3, size: number, colors: number[], n = 16) {
    for (let i = 0; i < n && this.bits.length < 120; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.map, color: colors[i % colors.length], transparent: true, depthWrite: false, toneMapped: false }));
      const a = (i / n) * 6.283 + this.rand() * 0.5, up = this.rand() * 1.6 - 0.5;
      s.position.copy(at); s.renderOrder = 5;
      this.root.add(s);
      this.bits.push({ s, v: new THREE.Vector3(Math.cos(a), up, Math.sin(a)).normalize().multiplyScalar(size * (2.2 + this.rand() * 1.8)), age: 0, life: 0.55 + this.rand() * 0.45, size: size * (0.11 + this.rand() * 0.1), spin: (this.rand() - 0.5) * 9 });
    }
  }
  clear() { for (const b of this.bits.splice(0)) { this.root.remove(b.s); b.s.material.dispose(); } }
  update(dt: number) {
    for (let i = this.bits.length - 1; i >= 0; i--) {
      const b = this.bits[i]!, t = (b.age += dt) / b.life;
      if (t >= 1) { this.root.remove(b.s); b.s.material.dispose(); this.bits.splice(i, 1); continue; }
      b.v.multiplyScalar(Math.exp(-4.5 * dt));
      b.s.position.addScaledVector(b.v, dt);
      b.s.material.rotation += b.spin * dt;
      b.s.scale.setScalar(b.size * Math.min(1, t * 9) * (1 - t ** 3));
    }
  }
}

export class Actors {
  readonly stars = new Stars();
  private readonly bodies = new Map<Who, Body>();
  private readonly props = new Map<string, THREE.Object3D>();
  private readonly models = new Map<string, THREE.Object3D>();
  private hand!: Hand;
  readonly dust: Dust;
  private time = 0;

  constructor(private readonly stage: Stage, dust: number) { this.dust = new Dust(dust); }

  async load(kinds: PropKind[], progress: (part: number) => void) {
    const names = [...new Set<string>([...kinds, 'camera'])], all = [...WHO, 'hand', 'moves', ...names];
    const loader = new GLTFLoader();
    let done = 0;
    const got = await Promise.all(all.map(async (n) => { const g = await loader.loadAsync(`models/${n}.glb`); progress(++done / all.length); return [n, g] as const; }));
    const by = new Map(got);
    for (const n of names) this.models.set(n, dress(by.get(n)!.scene));
    const moves = by.get('moves')!.animations;
    for (const w of WHO) { const b = new Body(w, by.get(w)!.scene, moves, this.models.get('camera')!); this.bodies.set(w, b); this.stage.actors.add(b.root); }
    this.hand = new Hand(by.get('hand')!.scene);
    this.stage.actors.add(this.hand.root, this.dust.root, this.stars.root);
  }

  /** 自分の席が変わった。自分の体は影だけにし、手の色を合わせる */
  seat() { for (const [w, b] of this.bodies) b.show(w !== my.who); this.hand.tint(PEOPLE[my.who].color); }

  /** who の目から見た景色にして、f のあいだに写す。自分も写る */
  seenBy(who: Who, f: () => void) {
    this.bodies.get(my.who)!.show(true); this.bodies.get(who)!.hideCamera(); this.hand.root.visible = false;
    f();
    this.bodies.get(my.who)!.show(false);
  }

  /** a から b へ、t の割合だけ進んだところを見せる。eye と face は、いまのカメラ */
  update(a: View, b: View, t: number, dt: number, eye: THREE.Vector3, face: THREE.Quaternion, yaw: number) {
    this.time += dt;
    const { stage } = this, me = b.people[my.who];
    stage.beginBalls();
    // 手は、いまのカメラについてくる。手の上のものも一緒に
    const look = Q(flip(heading(me.yaw))).premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -me.pitch));
    const hand = V(sub(me.hand, me.eye)).applyQuaternion(look).applyQuaternion(face).add(eye);
    const held = (at: Vec) => V(turn(flip(heading(me.yaw)), sub(at, me.hand))).applyQuaternion(Q(heading(yaw))).add(hand);
    this.hand.update(hand, face, me.scale, me.pose, me.aim, [...b.props, ...Object.values(b.people)].some((x) => x.heldBy === my.who), dt, this.time);

    for (const p of b.props) {
      let o = this.props.get(p.id);
      if (!o) { o = this.models.get(p.kind)!.clone(); this.props.set(p.id, o); stage.actors.add(o); }
      const q = a.props.find((x) => x.id === p.id) ?? p, same = Math.abs(q.scale / p.scale - 1) < 0.01;
      if (p.heldBy === my.who) { o.position.copy(held(p.at)); o.quaternion.copy(Q(heading(yaw - me.yaw)).multiply(Q(p.rot))); } else if (same) { o.position.copy(V(q.at).lerp(V(p.at), t)); o.quaternion.copy(Q(q.rot).slerp(Q(p.rot), t)); } else { o.position.copy(V(p.at)); o.quaternion.copy(Q(p.rot)); }
      o.scale.setScalar(p.scale);
      const { mid, r, low } = SIZE[p.kind], m = mid.clone().multiplyScalar(p.scale).applyQuaternion(o.quaternion).add(o.position);
      // 玉は下へ寄せて、地面に触れるあたりを暗くする
      const ball = Math.min(r, mid.y - low) * p.scale;
      stage.ball(m.x, m.y - ball * 0.3, m.z, ball * 1.05);
    }
    for (const w of WHO) {
      const p = b.people[w], q = a.people[w], same = Math.abs(q.scale / p.scale - 1) < 0.01;
      const at = p.heldBy === my.who ? held(p.at) : same ? V(q.at).lerp(V(p.at), t) : V(p.at);
      const spin = Math.atan2(Math.sin(p.yaw - q.yaw), Math.cos(p.yaw - q.yaw));
      this.bodies.get(w)!.update(q, p, t, dt, at, w === my.who ? yaw : p.heldBy === my.who ? p.yaw + yaw - me.yaw : q.yaw + spin * t);
      if (p.parts) for (const i of [0, 1, 2, 8, 10]) { const c = p.parts[i]!.at; stage.ball(c.x, c.y, c.z, (PARTS[i]!.r + 0.03) * p.scale); } else {
        stage.ball(at.x, at.y + 0.1 * p.scale, at.z, 0.16 * p.scale);
        stage.ball(at.x, at.y + BODY.height * 0.45 * p.scale, at.z, 0.26 * p.scale);
      }
    }
    this.dust.update(dt); this.stars.update(dt);
  }
}
export { PROPS };
