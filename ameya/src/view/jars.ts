/** 棚の瓶と、柄の見本。中の飴は、残りの袋の数だけ減っていく */
import * as THREE from 'three';
import type { Design } from '../core/kumi';
import { dice } from '../core/rng';
import { YEN, batchOf, patOf, slotsOf, type State } from '../core/shop';
import { FONT, at, box, mesh, paint, phy, std } from './kit/stage';
import { wood } from './kit/town';
import { HUE, TOP } from './room';
import { sectionTex } from './section';

const faces = new WeakMap<Design, THREE.Texture>();
export const faceOf = (d: Design) => { let t = faces.get(d); if (!t) { t = sectionTex(d, null, 0.5, 256); faces.set(d, t); } return t; };
const MAX = 46;
export class Jars {
  readonly root = new THREE.Group(); /** 縦の画面では、瓶の間を詰める */ tall = false; private js: { g: THREE.Group; candy: THREE.InstancedMesh; disc: THREE.Mesh; tag: THREE.Mesh; key: string; tags: string; hop: number }[] = []; private step: THREE.Mesh; private desk = new THREE.Group(); private hits: THREE.Mesh[] = []; private plates: THREE.Mesh[] = [];
  constructor() {
    const w = std({ map: wood('#a9764a', '#4a2b14', 11), roughness: 0.7 }), glass = new THREE.MeshPhysicalMaterial({ color: '#eaf6f4', transparent: true, opacity: 0.11, roughness: 0.12, clearcoat: 0.5, envMapIntensity: 0.5, depthWrite: false, side: THREE.DoubleSide }), body = new THREE.LatheGeometry([[0, 0.02], [0.98, 0.02], [1.02, 0.2], [1.02, 2.1], [0.82, 2.45], [0.82, 2.6]].map(([x, y]) => new THREE.Vector2(x!, y!)), 32); this.step = box(8, 0.8, 2.2, w, 0, TOP + 0.4, 0.5); this.root.add(this.step);
    // 銭箱、算盤、重ねた紙袋
    const dark = std({ map: wood('#6b4427', '#26130a', 8), roughness: 0.7 }), bead = std({ color: '#3a1d10', roughness: 0.35 }), brass = std({ color: '#c9a24a', metalness: 0.9, roughness: 0.35 }), chest = at(new THREE.Group(), 6.6, TOP, 3.4), soro = at(new THREE.Group(), -6.3, TOP + 0.12, 5), bags = at(new THREE.Group(), -6.6, TOP, 2.6); chest.rotation.y = -0.25; soro.rotation.y = 0.2; bags.rotation.y = 0.14; chest.add(box(2.3, 1.1, 1.5, dark, 0, 0.55, 0), box(2.4, 0.14, 1.6, dark, 0, 1.15, 0), box(0.9, 0.05, 0.12, std({ color: '#120a06' }), 0, 1.23, 0), box(0.3, 0.34, 0.06, brass, 0, 0.7, 0.78)); soro.add(box(3.2, 0.16, 0.12, dark, 0, 0, -0.55), box(3.2, 0.16, 0.12, dark, 0, 0, 0.55), box(3.2, 0.14, 0.07, dark, 0, 0, -0.2), box(0.12, 0.16, 1.2, dark, -1.6, 0, 0), box(0.12, 0.16, 1.2, dark, 1.6, 0, 0)); const bd = new THREE.InstancedMesh(new THREE.ConeGeometry(0.1, 0.09, 10), bead, 65), bo = new THREE.Object3D(); for (let c = 0; c < 13; c++) for (let k = 0; k < 5; k++) { bo.position.set(-1.44 + c * 0.24, 0.02, k ? -0.08 + k * 0.12 + ((c * 3) % 2) * 0.07 : -0.38); bo.updateMatrix(); bd.setMatrixAt(c * 5 + k, bo.matrix); } soro.add(bd); for (let k = 0; k < 7; k++) { const b = box(1.5, 0.05, 1.9, std({ color: k % 2 ? '#f7f1e2' : '#efe6d0', roughness: 0.95 }), (k % 3) * 0.05, 0.03 + k * 0.055, 0); b.rotation.y = (k % 4) * 0.03; bags.add(b); } bags.add(box(0.08, 0.5, 1.96, std({ color: '#c8321f', roughness: 0.9 }), 0.2, 0.22, 0)); this.desk.add(chest, soro, bags); this.root.add(this.desk);
    for (let i = 0; i < 6; i++) { const g = new THREE.Group(), candy = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.24, 0.24, 0.17, 20), [phy({ roughness: 0.25, clearcoat: 0.7 }), phy({ roughness: 0.25, clearcoat: 0.7 }), phy({ roughness: 0.25, clearcoat: 0.7 })], MAX), r = dice(i + 90), o = new THREE.Object3D(); for (let k = 0; k < MAX; k++) { const a = k * 2.4 + r(), d = k % 5 === 0 ? 0.2 : 0.56 + r() * 0.16; o.position.set(Math.cos(a) * d, 0.2 + (k / MAX) * 1.95, Math.sin(a) * d); o.rotation.set(Math.PI / 2 + (r() - 0.5) * 1.2, (r() - 0.5) * 1, (r() - 0.5) * 1.6); o.updateMatrix(); candy.setMatrixAt(k, o.matrix); } candy.castShadow = true;
      const disc = mesh(new THREE.CylinderGeometry(0.78, 0.78, 0.22, 40), phy({}), 0, 0.98, 1.28); disc.rotation.set(Math.PI / 2 - 0.2, Math.PI / 2, 0); disc.renderOrder = 2; const tag = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 0.5), std({ roughness: 0.9 })); at(tag, 0, 0.22, 1.66); tag.rotation.x = -0.45; g.add(candy, new THREE.Mesh(body, glass), mesh(new THREE.CylinderGeometry(0.92, 0.92, 0.24, 28), w, 0, 2.7, 0), disc, tag); const hit = new THREE.Mesh(new THREE.BoxGeometry(2.1, 3.2, 2.4), new THREE.MeshBasicMaterial({ visible: false })), plate = mesh(new THREE.CylinderGeometry(0.95, 1, 0.14, 32), w); this.hits.push(hit); this.plates.push(plate); this.root.add(hit, plate); g.visible = false; this.root.add(g); this.js.push({ g, candy, disc, tag, key: '', tags: '', hop: 0 }); }
  }
  /** 触った瓶。無ければ -1 */
  pick(ray: THREE.Raycaster) { const h = ray.intersectObjects(this.hits.filter((m) => m.userData.on), false)[0]; return h ? this.hits.indexOf(h.object as THREE.Mesh) : -1; }
  spot(s: State, i: number): [number, number, number, number] { const n = slotsOf(s) - 2; return i < 2 ? [(i ? 1 : -1) * (this.tall ? 2.55 : 3.7), TOP + 0.8, 0.4, 0.95] : [(i - 2 - (n - 1) / 2) * (this.tall ? (n > 3 ? 1.24 : 1.5) : n > 3 ? 1.5 : 1.75), TOP, n > 3 ? (this.tall ? 6.7 : 3.7) : 3.3, n > 3 ? (this.tall ? 0.6 : 0.68) : 0.8]; }
  show(s: State) {
    this.step.scale.x = this.tall ? 0.8 : 1; this.desk.visible = !this.tall;
    this.js.forEach((j, i) => {
      const on = i < slotsOf(s), [hx, hy, hz, hk] = this.spot(s, Math.min(i, 5)), hit = this.hits[i]!, plate = this.plates[i]!; hit.userData.on = plate.visible = on; hit.position.set(hx, hy + 1.3 * hk, hz + 0.3); hit.updateMatrixWorld(); plate.position.set(hx, hy + 0.07, hz); plate.scale.set(hk, 1, hk);
      const x = i < slotsOf(s) ? s.shelf[i] : null, b = batchOf(s, x?.batch), p = patOf(s, b?.pat); j.g.visible = !!(x && b && p); if (!x || !b || !p) { j.key = ''; return; } const [a, y, z, k] = this.spot(s, i); at(j.g, a, y, z); j.g.scale.setScalar(k); j.candy.count = Math.min(MAX, Math.max(3, b.bags * 2 + 2)); const key = `${p.id}/${b.q.toFixed(1)}`;
      if (key !== j.key) { j.key = key; const t = faceOf(p.design), rim = HUE[p.design.rim], ms = j.candy.material as THREE.MeshPhysicalMaterial[]; ms[0]!.color.set(rim); for (const m of ms.slice(1)) { m.map = t; m.needsUpdate = true; } /* 見本は、白く照り返さないように艶を抑える */ const f = phy({ map: t, roughness: 0.6, clearcoat: 0.15, envMapIntensity: 0.35 }); j.disc.material = [phy({ color: rim, roughness: 0.5, clearcoat: 0.2 }), f, f] as unknown as THREE.Material; j.hop = 1; }
      const tags = `${YEN.price[x.tier]}`; if (tags !== j.tags) { j.tags = tags; const m = j.tag.material as THREE.MeshStandardMaterial; m.map?.dispose(); m.map = paint(200, 80, (c) => { c.fillStyle = '#f8efd9'; c.fillRect(0, 0, 200, 80); c.strokeStyle = '#a3241c'; c.lineWidth = 5; c.strokeRect(5, 5, 190, 70); c.fillStyle = '#2b1a10'; c.font = `700 52px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(`${tags}円`, 100, 43); }); m.needsUpdate = true; }
    });
  }
  hop(i: number) { const j = this.js[i]; if (j) j.hop = 1; }
  tick(dt: number): boolean { let on = false; for (const j of this.js) { if (j.hop > 0) on = true; j.hop = Math.max(0, j.hop - dt * 2.2); j.disc.position.y = 0.98 + Math.sin(j.hop * Math.PI) * 0.45; } return on; }
}
