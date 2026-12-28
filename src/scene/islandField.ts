import * as THREE from 'three';
import { getIsland, ISLANDS } from '../constants/islands';
import { GuestId, IslandId, IslandShrine, PartId, Season } from '../types';
import { IslandGuest } from '../utils/guests';
import { callGuest, createGuest, moveGuest, placeGuest } from './guests';
import { buildIsland, createFall } from './islands';
import { buildPart } from './models';
import { disposeObject, Stage } from './stage';

type Spot = [number, number, number];

/**
 * 小島の浮かぶ場所と大きさ。土地の半径の何倍か。far は渡れるようになる前。
 * wide は、左右に部品のある広い画面での near。view は渡ったときに見る方角で、境内が手前に入らない向き
 */
const PLACES: Record<IslandId, { far: Spot; near: Spot; wide?: Spot; view: number }> = {
  hana: { far: [-1.6, 0.15, -1.2], near: [-1.5, 0.18, -1.3], wide: [-1.75, -0.25, -1.1], view: -0.4 },
  momiji: { far: [-1.2, 0.55, -2.35], near: [-1.0, 0.5, -2.15], wide: [-1.1, 0.08, -1.75], view: -0.4 },
  matsu: { far: [-2.0, -0.75, 0.3], near: [-1.95, -0.6, 0.5], view: 0.6 },
  taki: { far: [1.95, -0.1, -0.95], near: [1.75, -0.2, -0.75], view: 0.6 }
};
const FAR_SCALE = 0.11;
const NEAR_SCALE = 0.112;
/** 近づきすぎて、社が境内のものより大きく見えないように */
const MAX_SCALE = 0.85;

/** 小島に見せるもの */
export interface IslandView {
  id: IslandId;
  isOpen: boolean;
  shrines: IslandShrine[];
  guest?: IslandGuest;
}

export interface IslandHit {
  id: IslandId;
  slot: number | null;
  guest: GuestId | null;
}

interface Model {
  group: THREE.Group;
  key: string;
  view: IslandView;
  base: THREE.Group;
  fall: ReturnType<typeof createFall> | null;
  shrines: Map<number, { object: THREE.Group; partId: PartId }>;
  guest: { object: THREE.Group; key: string } | null;
  height: number;
  phase: number;
}

/** 境内のまわりの小島をまとめて持つ。変わった所だけ作り直す */
export class IslandField {
  private readonly models = new Map<IslandId, Model>();
  private readonly marks = new THREE.Group();
  private readonly glow = new THREE.MeshBasicMaterial({ color: '#ff8a1e', transparent: true, depthWrite: false });
  private readonly plate = new THREE.PlaneGeometry(0.94, 0.94).rotateX(-Math.PI / 2);
  private readonly frame = new THREE.RingGeometry(0.6, 0.7, 4, 1, Math.PI / 4).rotateX(-Math.PI / 2);
  private readonly line = new THREE.MeshBasicMaterial({ color: '#d63f26', transparent: true, depthTest: false });
  private radius = 0;
  private isWide = false;

  constructor(private readonly stage: Stage) {}

  sync(views: IslandView[], radius: number, season: Season, isWide: boolean) {
    this.radius = radius;
    this.isWide = isWide;
    views.forEach(view => {
      const { id, isOpen, shrines } = view;
      const size = getIsland(id).slots.length;
      const key = `${season}/${isOpen}/${shrines.length === 0 ? 'empty' : shrines.length === size ? 'full' : 'some'}`;
      const model = this.models.get(id) ?? this.create(id);
      if (model.key !== key) {
        this.clearBase(model);
        model.base = this.stage.createObject(buildIsland(id, season, isOpen ? 1 : 0, shrines.length));
        model.group.add(model.base);
        if (id === 'taki' && isOpen) {
          model.fall = createFall();
          model.base.add(model.fall.object);
        }
        // 季節で雪の載り方が変わる
        if (model.key.split('/')[0] !== season) this.clearShrines(model);
        model.key = key;
      }
      model.view = view;
      this.syncShrines(model, season);
      this.syncGuest(model);
      this.place(model);
    });
  }

  private create(id: IslandId): Model {
    const group = new THREE.Group();
    // 社の正面を、はじめの視点のほうへ向ける
    group.rotation.y = Math.max(-0.2, PLACES[id].view - 0.12);
    this.stage.root.add(group);
    const model: Model = {
      group,
      key: '',
      view: { id, isOpen: false, shrines: [] },
      base: new THREE.Group(),
      fall: null,
      shrines: new Map(),
      guest: null,
      height: 0,
      phase: ISLANDS.findIndex(island => island.id === id) * 1.7
    };
    this.models.set(id, model);
    return model;
  }

  private place(model: Model) {
    const { group, view } = model;
    const { far, near, wide = near } = PLACES[view.id];
    const [x, y, z] = this.isWide ? wide : view.isOpen ? near : far;
    group.position.set(x * this.radius, y * this.radius, z * this.radius);
    // 土地が狭いうちは、島どうしが重ならないよう離す
    const gap = view.isOpen ? Math.max(0, 4 - this.radius) * 0.35 : 0;
    group.position.addScaledVector(new THREE.Vector3(x, 0, z).normalize(), gap);
    group.scale.setScalar(view.isOpen ? Math.min(MAX_SCALE, NEAR_SCALE * (this.radius + 1.8)) : FAR_SCALE * (this.radius + 1.2));
    model.height = group.position.y;
  }

  private syncShrines(model: Model, season: Season) {
    const { view, shrines, group } = model;
    const isFirst = shrines.size === 0 && view.shrines.length > 1;
    const next = new Map(view.shrines.map(item => [item.slot, item]));
    shrines.forEach(({ object, partId }, slot) => {
      if (next.get(slot)?.partId === partId) return;
      group.remove(object);
      disposeObject(object);
      shrines.delete(slot);
    });
    next.forEach(({ partId }, slot) => {
      if (shrines.has(slot)) return;
      const place = getIsland(view.id).slots[slot];
      if (!place) return;
      const object = this.stage.createObject(buildPart(partId, season));
      object.position.set(place.x, 0.06, place.z);
      object.rotation.y = place.turn;
      object.userData.age = isFirst ? 1 : 0;
      group.add(object);
      shrines.set(slot, { object, partId });
    });
  }

  private syncGuest(model: Model) {
    const { guest } = model.view;
    const key = JSON.stringify(guest);
    if (model.guest?.key === key) return;
    if (model.guest) {
      model.group.remove(model.guest.object);
      disposeObject(model.guest.object);
      model.guest = null;
    }
    if (!guest) return;
    const object = createGuest(this.stage, guest.id);
    placeGuest(object, guest.id, guest.x, guest.z, () => false);
    // 枝に止まるものも、根元に下りてくる
    if (object.userData.motion !== 'hover') {
      const home = object.userData.home as THREE.Vector3;
      home.setY(0.06);
      if (object.userData.motion === 'perch') home.setZ(guest.z + 0.5);
      object.position.copy(home);
    }
    model.group.add(object);
    model.guest = { object, key };
  }

  update(elapsed: number, delta: number) {
    const { calm } = this.stage;
    this.models.forEach(({ group, height, phase, fall, shrines, guest }) => {
      if (!calm) {
        group.position.y = height + Math.sin(elapsed * 0.5 + phase) * 0.05;
        fall?.update(elapsed);
        if (guest) moveGuest(guest.object, elapsed, delta);
      }
      shrines.forEach(({ object }) => {
        const age = (object.userData.age = (object.userData.age as number) + delta);
        const pop = calm || age > 0.5 ? 1 : 1 + Math.sin(Math.min(1, age / 0.5) * Math.PI * 2.5) * 0.16 * (1 - age / 0.5);
        object.scale.set(2 - pop, pop, 2 - pop);
      });
    });
    this.glow.opacity = 0.7 + Math.sin(elapsed * 3.2) * 0.2;
  }

  /** 置ける場所と、選んでいる場所に印をつける */
  mark(id: IslandId | null, slot: number | null) {
    this.marks.clear();
    this.marks.removeFromParent();
    const model = id && this.models.get(id);
    if (!id || !model || !model.view.isOpen) return;
    getIsland(id).slots.forEach(({ x, z, turn }, i) => {
      if (!model.shrines.has(i)) {
        const plate = new THREE.Mesh(this.plate, this.glow);
        plate.position.set(x, 0.085, z);
        plate.rotation.y = turn;
        this.marks.add(plate);
      }
      if (i !== slot) return;
      const frame = new THREE.Mesh(this.frame, this.line);
      frame.position.set(x, 0.1, z);
      frame.rotation.y = turn;
      frame.renderOrder = 2;
      this.marks.add(frame);
    });
    model.group.add(this.marks);
  }

  /** 渡って見るときの、中心と、見せたい範囲の半径 */
  getSight(id: IslandId): { center: THREE.Vector3; reach: number; angle: number } | null {
    const model = this.models.get(id);
    if (!model) return null;
    const { group, view, height } = model;
    const reach = (view.isOpen ? getIsland(id).size * 1.24 + 0.1 : 1.6) * group.scale.x;
    return { center: group.position.clone().setY(height), reach, angle: PLACES[id].view };
  }

  /** 渡っている島の中で、押した物を探す。島の外なら null */
  pickInside(id: IslandId, raycaster: THREE.Raycaster): IslandHit | null {
    const model = this.models.get(id);
    if (!model) return null;
    model.group.updateMatrixWorld();
    const ray = raycaster.ray.clone().applyMatrix4(model.group.matrixWorld.clone().invert());
    const { size, slots } = getIsland(id);
    const hit = new THREE.Vector3();
    if (model.guest) {
      const { x, y, z } = model.guest.object.position;
      if (ray.intersectSphere(new THREE.Sphere(new THREE.Vector3(x, y + 0.2, z), 0.34), hit)) {
        callGuest(model.guest.object);
        return { id, slot: null, guest: model.view.guest?.id ?? null };
      }
    }
    let found: number | null = null;
    let nearest = Infinity;
    if (model.view.isOpen) {
      slots.forEach(({ x, z }, i) => {
        const height = model.shrines.has(i) ? 0.95 : 0.12;
        const box = new THREE.Box3(new THREE.Vector3(x - 0.52, 0, z - 0.52), new THREE.Vector3(x + 0.52, height, z + 0.52));
        if (!ray.intersectBox(box, hit) || hit.distanceTo(ray.origin) >= nearest) return;
        nearest = hit.distanceTo(ray.origin);
        found = i;
      });
    }
    if (found !== null) return { id, slot: found, guest: null };
    const ground = ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit);
    return ground && Math.hypot(ground.x, ground.z) < 1.4 * (model.view.isOpen ? size : 1) ? { id, slot: null, guest: null } : null;
  }

  /** 境内から見えている島のうち、押したもの。木の高さまで応える */
  pick(raycaster: THREE.Raycaster, except?: IslandId): IslandId | null {
    let found: IslandId | null = null;
    let nearest = Infinity;
    this.models.forEach(({ group, view }, id) => {
      if (id === except) return;
      const reach = (view.isOpen ? getIsland(id).size : 1) * 1.36 * group.scale.x;
      const center = group.position.clone().setY(group.position.y + reach * 0.35);
      const distance = center.distanceTo(raycaster.ray.origin);
      if (raycaster.ray.distanceToPoint(center) > reach * 1.05 || distance >= nearest) return;
      nearest = distance;
      found = id;
    });
    return found;
  }

  private clearBase(model: Model) {
    model.fall?.dispose();
    model.fall = null;
    model.group.remove(model.base);
    disposeObject(model.base);
  }

  private clearShrines(model: Model) {
    model.shrines.forEach(({ object }) => {
      model.group.remove(object);
      disposeObject(object);
    });
    model.shrines.clear();
  }

  dispose() {
    this.marks.clear();
    this.models.forEach(model => {
      this.clearBase(model);
      this.clearShrines(model);
      if (model.guest) disposeObject(model.guest.object);
      model.group.removeFromParent();
    });
    this.models.clear();
    [this.glow, this.line].forEach(material => material.dispose());
    [this.plate, this.frame].forEach(geometry => geometry.dispose());
  }
}
