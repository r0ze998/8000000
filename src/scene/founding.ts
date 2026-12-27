import * as THREE from 'three';
import { createRandom } from './noise';

const MOTES = 34;
/** 社が地面から現れきるまでの秒数 */
export const RISE_SECONDS = 2.4;
/** 地面の下に隠しておく深さ */
const DEPTH = 1.15;
const easeOut = (t: number) => 1 - (1 - t) ** 3;

/** 何も無い島の中心にともる光。息を吸うと集まり、社が現れると輪になって広がる */
export const createFoundingLight = () => {
  const root = new THREE.Group();
  const glow = (color: string) => new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: 0 });
  const flat = (geometry: THREE.BufferGeometry, material: THREE.Material, y: number) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = y;
    root.add(mesh);
    return mesh;
  };
  const [diskPaint, ringPaint, seedPaint, motePaint] = [glow('#ffe39a'), glow('#ffd873'), glow('#ffc23d'), glow('#fff0c2')];
  const disk = flat(new THREE.CircleGeometry(1, 48), diskPaint, 0.05);
  const ring = flat(new THREE.RingGeometry(0.93, 1, 64), ringPaint, 0.06);
  const waves = [0, 1, 2].map(i => flat(new THREE.RingGeometry(0.94, 1, 64), glow('#ffe8ad'), 0.07 + i * 0.004));
  const seed = new THREE.Mesh(new THREE.SphereGeometry(0.075, 20, 14), seedPaint);
  root.add(seed);
  const motes = new THREE.InstancedMesh(new THREE.SphereGeometry(0.022, 8, 6), motePaint, MOTES);
  motes.frustumCulled = false;
  root.add(motes);
  const random = createRandom(11);
  const paths = Array.from({ length: MOTES }, () => ({ angle: random() * 6.28, reach: 0.7 + random() * 1.5, rise: 0.1 + random() * 1.1, turn: 0.2 + random() * 0.5 }));
  const matrix = new THREE.Matrix4();
  let shown = 0;

  return {
    root,
    /** since は社が現れはじめてからの秒数。まだなら null */
    update: (elapsed: number, delta: number, breath: number, since: number | null) => {
      shown += (breath - shown) * Math.min(1, delta * 7);
      const rest = since === null ? 1 : Math.max(0, 1 - since / 1.6);
      seedPaint.opacity = rest;
      seed.position.y = 0.2 + Math.sin(elapsed * 1.5) * 0.035;
      seed.scale.setScalar(1 + shown * 1.5);
      disk.scale.setScalar(0.3 + shown * 1.1);
      diskPaint.opacity = (0.16 + shown * 0.4) * rest;
      ring.scale.setScalar(0.32 + shown * 1.18);
      ringPaint.opacity = (0.45 + shown * 0.5) * rest;
      waves.forEach((wave, i) => {
        const age = since === null ? -1 : (since - i * 0.35) / 2.2;
        wave.visible = age > 0 && age < 1;
        wave.scale.setScalar(0.4 + easeOut(Math.max(0, age)) * 2.2);
        (wave.material as THREE.MeshBasicMaterial).opacity = 0.85 * (1 - age);
      });
      // 吸う間は中心へ集まり、現れたあとは空へほどける
      const out = since === null ? 1 - shown * 0.86 : 0.25 + Math.min(1.4, since * 0.5);
      motePaint.opacity = since === null ? 0.25 + shown * 0.75 : Math.max(0, 1 - since / 3.4);
      paths.forEach(({ angle, reach, rise, turn }, i) => {
        const a = angle + elapsed * turn;
        matrix.makeTranslation(Math.cos(a) * reach * out, rise * (since === null ? 1 - shown * 0.55 : 0.5 + since * 0.7) + 0.1, Math.sin(a) * reach * out);
        motes.setMatrixAt(i, matrix);
      });
      motes.instanceMatrix.needsUpdate = true;
      root.visible = since === null || since < 3.6;
    },
    dispose: () => {
      motes.dispose();
      root.traverse(child => {
        if (!(child instanceof THREE.Mesh)) return;
        child.geometry.dispose();
        (child.material as THREE.Material).dispose();
      });
    }
  };
};

/** 社の高さ。since が null のあいだは、地面の下に隠れている */
export const setHondenRise = (honden: THREE.Object3D, since: number | null) => {
  honden.visible = since !== null;
  if (since !== null) honden.position.y = -DEPTH * (1 - easeOut(Math.min(1, since / RISE_SECONDS)));
};
