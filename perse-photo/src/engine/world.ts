// 世界。主がこれを1つだけ持ち、全員の Command を受けて、決まった間隔で進める。
// 画面、時刻、Math.random には触れない。

import RAPIER from '@dimforge/rapier3d-deterministic-compat';
import { Friend } from './friend';
import { BODY, HANDS, HULLS, PARTS, PEOPLE, PROPS, TUNE, WHO, type PropKind, type Who } from './data';
import { createLens, type Lens } from './lens';
import { IDENTITY, add, clamp, dot, flip, heading, len, mix, mul, sub, times, turn, unit, vec, type Quat, type Vec } from './math';
import { SMALL } from './round';
import { readPhoto, resolve, HAND, SKY, type Scene, type Sight } from './shutter';
import type { Command, GameEvent, Input, Mood, Photo, Place, PropView, View } from './types';

const GROUP = { static: 1, prop: 2, person: 4, limb: 8, held: 16 } as const;
const groups = (is: number, hits: number) => ((is << 16) | hits) >>> 0;
const ALL = 0xffff;
const DT = 1 / TUNE.hz;
/** 撮り合いで、小人でいる時間（秒） */
const BACK = 7;
/** 遅れて届いた写真のために、どこまで巻き戻せるか（刻み） */
const PAST = 36;

interface Trace { tick: number; people: Map<Who, Vec>; props: Map<string, { at: Vec; rot: Quat }> }

/** 手に持っているものの、手から見た位置と向き */
interface Grip { who: Who; at: Vec; rot: Quat; /** 落ち着く先。ここへすべるように収まる */ to: Vec }

interface Prop { id: string; kind: PropKind; scale: number; body: RAPIER.RigidBody; shape: RAPIER.Collider; grip: Grip | null; last: Vec; quiet: number; /** 宙に止まっている残り（秒） */ hang: number }

export interface Person {
  id: Who; at: Vec; fall: number; scale: number; input: Input; grounded: boolean; speed: number;
  body: RAPIER.RigidBody; shape: RAPIER.Collider; walker: RAPIER.KinematicCharacterController;
  grip: Grip | null; limbs: RAPIER.RigidBody[] | null; down: number; shock: number; hand: Vec;
  crouch: number; mood: Mood; hang: number; /** 元の大きさに戻るまで（秒）。撮り合いのときだけ */ back: number;
}

interface Memory { id: string; at: Vec; rot: Quat; scale: number; grip: Grip | null }
interface Shot { photo: Photo; before: Memory[] }

const REST: Input = { x: 0, z: 0, yaw: 0, pitch: 0, run: false, jump: false, crouch: false, aim: false, pose: 'none', fov: HANDS.base };

/** 高さ（m）。人は背丈、物はいちばん上までの高さ */
const TALL = Object.fromEntries(Object.entries(HULLS).map(([k, ps]) => [k, Math.max(...ps.map((p) => p.y))])) as Record<PropKind, number>;
const LONG = Object.fromEntries(Object.entries(HULLS).map(([k, ps]) => [k, Math.max(...(['x', 'y', 'z'] as const).map((a) => Math.max(...ps.map((p) => p[a])) - Math.min(...ps.map((p) => p[a]))))])) as Record<PropKind, number>;

export class World {
  tick = 0;
  readonly rng = { seed: 1 };
  readonly people = {} as Record<Who, Person>;
  readonly props = new Map<string, Prop>();
  readonly album: Shot[] = [];
  private readonly world: RAPIER.World;
  private readonly owners = new Map<number, string>();
  private readonly friends: Friend[] = [];
  private readonly past: Trace[] = [];
  /** 巻き戻しているあいだの形。空間の検索は次に進めるまで古いままなので、これだけ1つずつ当てる */
  private shifted = new Map<string, RAPIER.Collider>();
  /** 狙われていると知らせたあと、次に知らせるまで */
  private readonly told = new Map<string, number>();
  private events: GameEvent[] = [];
  private photos = 0;

  static async create(place: Place, seed = 7, humans: Who[] = ['ki'], /** 撮り合い */ duel = false): Promise<World> {
    await RAPIER.init();
    return new World(place, seed, humans, duel);
  }

  private constructor(readonly place: Place, seed: number, humans: Who[], readonly duel: boolean) {
    this.rng.seed = seed;
    this.world = new RAPIER.World(vec(0, -BODY.gravity, 0));
    this.world.timestep = DT;
    const ground = this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
    const solid = (desc: RAPIER.ColliderDesc) => this.world.createCollider(desc.setFriction(0.9).setCollisionGroups(groups(GROUP.static, ALL)), ground);
    for (const b of place.boxes ?? []) {
      const rot = times(heading(b.yaw ?? 0), { x: Math.sin((b.tilt ?? 0) / 2), y: 0, z: 0, w: Math.cos((b.tilt ?? 0) / 2) });
      solid(RAPIER.ColliderDesc.cuboid(b.half.x, b.half.y, b.half.z).setTranslation(b.at.x, b.at.y, b.at.z).setRotation(rot));
    }
    if (place.mesh) solid(RAPIER.ColliderDesc.trimesh(place.mesh.points, place.mesh.faces, RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES));
    place.props.forEach((p, i) => this.addProp(`${p.kind}${i}`, p.kind, p.at, heading(p.yaw ?? 0), p.scale ?? 1));
    for (const id of WHO) this.addPerson(id, place.people[id].at, place.people[id].yaw);
    for (const w of WHO) this.seat(w, humans.includes(w));
    this.world.step();
  }

  /** 席に人が座ったか、空いたか。空いた席は友達役が引き継ぐ */
  seat(who: Who, human: boolean) {
    const i = this.friends.findIndex((f) => f.id === who);
    if (human && i >= 0) { this.friends.splice(i, 1); this.people[who].input = { ...REST, yaw: this.people[who].input.yaw }; this.people[who].mood = 'calm'; } else if (!human && i < 0) this.friends.push(new Friend(who, this));
  }

  // ─── つくる ───

  private addProp(id: string, kind: PropKind, at: Vec, rot: Quat, scale: number) {
    const body = this.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(at.x, at.y, at.z).setRotation(rot).setCcdEnabled(true).setAngularDamping(0.4).setLinearDamping(0.02));
    const prop: Prop = { id, kind, scale, body, shape: null as unknown as RAPIER.Collider, grip: null, last: vec(), quiet: 0, hang: 0 };
    this.props.set(id, prop);
    this.fitProp(prop, scale);
  }

  private fitProp(p: Prop, scale: number) {
    if (p.shape) { this.owners.delete(p.shape.handle); this.world.removeCollider(p.shape, false); }
    p.scale = scale;
    const { mass, bounce } = PROPS[p.kind];
    const points = new Float32Array(HULLS[p.kind].flatMap((v) => [v.x * scale, v.y * scale, v.z * scale]));
    const desc = RAPIER.ColliderDesc.convexHull(points)!.setMass(clamp(mass * scale ** 3, 0.02, 60000)).setRestitution(bounce).setFriction(0.7);
    p.shape = this.world.createCollider(desc.setCollisionGroups(p.grip ? groups(GROUP.held, 0) : groups(GROUP.prop, ALL)), p.body);
    this.owners.set(p.shape.handle, p.id);
  }

  private addPerson(id: Who, at: Vec, yaw: number) {
    const body = this.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(at.x, at.y, at.z));
    const p: Person = {
      id, at, fall: 0, scale: 1, input: { ...REST, yaw }, grounded: true, speed: 0, body, shape: null as unknown as RAPIER.Collider,
      walker: null as unknown as RAPIER.KinematicCharacterController, grip: null, limbs: null, down: 0, shock: 0, hand: { ...HANDS.rest }, crouch: 0, mood: 'calm', hang: 0, back: 0,
    };
    this.people[id] = p;
    this.fitPerson(p, 1);
  }

  private fitPerson(p: Person, scale: number) {
    if (p.shape) { this.owners.delete(p.shape.handle); this.world.removeCollider(p.shape, false); }
    if (p.walker) this.world.removeCharacterController(p.walker);
    p.scale = scale;
    const r = BODY.radius * scale, half = (BODY.height * scale) / 2 - r;
    p.shape = this.world.createCollider(RAPIER.ColliderDesc.capsule(half, r).setTranslation(0, half + r, 0).setFriction(0.5), p.body);
    this.owners.set(p.shape.handle, p.id);
    const w = this.world.createCharacterController(0.012 * scale + 0.002);
    w.enableAutostep(0.34 * scale, 0.12 * scale, false);
    w.enableSnapToGround(0.28 * scale);
    w.setMaxSlopeClimbAngle((52 * Math.PI) / 180);
    w.setMinSlopeSlideAngle((62 * Math.PI) / 180);
    w.setApplyImpulsesToDynamicBodies(true);
    w.setCharacterMass(clamp(BODY.mass * scale ** 3, 0.02, 8000));
    p.walker = w;
    this.mark(p);
  }

  /** いまの状態に合わせて、何とぶつかるかを決める */
  private mark(p: Person) {
    p.shape.setCollisionGroups(p.grip ? groups(GROUP.held, 0) : p.limbs ? groups(GROUP.held, 0) : groups(GROUP.person, ALL));
    p.shape.setEnabled(!p.limbs);
  }

  // ─── 操作 ───

  apply(c: Command) {
    const p = this.people[c.who];
    if (c.t === 'input') {
      const { t: _, who: __, ...input } = c;
      // 持ち方を替えたら、手の中のものも持ち直す
      const swap = (input.pose === 'pinch') !== (p.input.pose === 'pinch');
      p.input = input;
      if (swap) this.regrip(p);
    } else if (c.t === 'shoot') this.shoot(p, c.aspect, c.seen);
    else if (c.t === 'rip') this.rip(p);
    else if (c.t === 'drop') this.release(p, c.throw);
    else if (c.t === 'call') this.friends.find((f) => f.canShoot())?.aimAt(c.who);
  }

  eyeOf(p: Person): Vec {
    const high = BODY.eye - (BODY.eye - BODY.crouch) * p.crouch;
    if (p.limbs) return add(vecOf(p.limbs[2]!.translation()), vec(0, 0.04 * p.scale, 0));
    return add(p.at, vec(0, high * p.scale, 0));
  }

  private handOf(p: Person): Vec {
    const q = times(heading(p.input.yaw), { x: Math.sin(p.input.pitch / 2), y: 0, z: 0, w: Math.cos(p.input.pitch / 2) });
    return add(this.eyeOf(p), turn(q, mul(p.hand, p.scale)));
  }

  /** この手を出すときの、カメラから見た位置 */
  private reach(p: Person): Vec {
    const { pose, aim, fov } = p.input;
    if (!aim) return HANDS.rest;
    const h = pose === 'pinch' ? HANDS.pinch : HANDS.palm;
    const s = Math.tan(fov / 2) / Math.tan(HANDS.base / 2);
    return vec(h.x * s, h.y * s, h.z);
  }

  lensOf(p: Person, aspect: number): Lens {
    return createLens(this.eyeOf(p), p.input.yaw, p.input.pitch, p.input.fov, aspect);
  }

  heldBy(who: Who): (Prop | Person)[] {
    return [...this.props.values(), ...WHO.map((w) => this.people[w])].filter((x) => x.grip?.who === who);
  }

  /** 撮る人から見える景色 */
  sceneOf(p: Person): Scene {
    const eye = this.eyeOf(p);
    const hand = this.handOf(p), face = flip(heading(p.input.yaw));
    const shown = p.input.pose;
    const size = mul(HANDS.size, p.scale);
    const origin = turn(face, sub(eye, hand));
    const look = (dir: Vec): Sight | null => {
      const ray = new RAPIER.Ray(eye, dir);
      const hit = this.world.castRay(ray, 300, true, undefined, undefined, undefined, undefined, (c) => { const o = this.owners.get(c.handle); return o !== p.id && !(o && this.shifted.has(o)); });
      let near: Sight | null = hit ? { id: this.owners.get(hit.collider.handle) ?? null, t: hit.timeOfImpact } : null;
      for (const [id, c] of this.shifted) { const t = c.castRay(ray, near?.t ?? 300, true); if (t >= 0 && t < (near?.t ?? 300)) near = { id, t }; }
      const t = shown === 'palm' ? hitBox(origin, turn(face, dir), size) : null;
      if (t !== null && (!near || t < near.t)) return { id: HAND, t };
      return near;
    };
    const subjects = [
      ...[...this.props.values()].map((x) => ({ id: x.id, points: pointsOf(x.kind, x.scale, vecOf(x.body.translation()), quatOf(x.body.rotation())) })),
      ...WHO.filter((w) => w !== p.id).map((w) => this.people[w]).map((x) => ({ id: x.id, points: bodyPoints(x) })),
    ];
    const s = Math.tan(p.input.fov / 2) / Math.tan(HANDS.base / 2);
    const at = HANDS.pinch;
    return {
      subjects, look, pinched: this.heldBy(p.id).map((x) => x.id),
      pinch: shown === 'pinch' ? { u: 0, v: (at.y * s) / -at.z / Math.tan(p.input.fov / 2), t: len(at) * p.scale } : null,
    };
  }

  // ─── 撮る ───

  /** ほかの人と物を、切った人の画面に映っていた所へ戻す。返すのは、写真で変わらなかったものを今に戻す手続き */
  private rewind(by: Person, seen: number) {
    const late = this.tick - seen, was = this.past.find((t) => t.tick === Math.round(seen));
    if (!was || late < 1) return () => undefined;
    const undo = new Map<string, () => void>();
    for (const w of WHO) {
      const x = this.people[w], at = was.people.get(w), now = x.at;
      if (w === by.id || x.grip || x.limbs || !at || len(sub(at, now)) > 4) continue;
      x.at = at; x.body.setTranslation(at, true);
      undo.set(w, () => { x.at = now; x.body.setTranslation(now, true); });
    }
    for (const x of this.props.values()) {
      const t = was.props.get(x.id), now = vecOf(x.body.translation()), turned = quatOf(x.body.rotation());
      if (x.grip || !t || x.body.isSleeping() || len(sub(t.at, now)) > 6) continue;
      x.body.setTranslation(t.at, true); x.body.setRotation(t.rot, true);
      undo.set(x.id, () => { x.body.setTranslation(now, true); x.body.setRotation(turned, true); });
    }
    this.shifted = new Map([...undo.keys()].map((id) => [id, this.find(id).shape]));
    this.world.propagateModifiedBodyPositionsToColliders();
    return (photo: Photo) => {
      for (const [id, back] of undo) if (!photo.changes.some((c) => c.id === id)) back();
      this.world.propagateModifiedBodyPositionsToColliders();
    };
  }
  private remembered() {
    this.past.push({ tick: this.tick, people: new Map(WHO.filter((w) => !this.people[w].grip && !this.people[w].limbs && this.people[w].hang <= 0).map((w) => [w, this.people[w].at])), props: new Map([...this.props.values()].filter((x) => !x.grip && x.hang <= 0).map((x) => [x.id, { at: vecOf(x.body.translation()), rot: quatOf(x.body.rotation()) }])) });
    if (this.past.length > PAST) this.past.shift();
  }

  /** 撮り合いで、人が人を手のひらに重ねかけたら、狙われた側に知らせる */
  private watch() {
    const robots = new Set(this.friends.map((f) => f.id));
    for (const w of WHO) {
      const p = this.people[w];
      if (robots.has(w) || !p.input.aim || p.input.pose === 'none' || p.limbs) continue;
      const eye = this.eyeOf(p), palm = unit(sub(this.handOf(p), eye));
      for (const o of WHO) {
        const x = this.people[o], key = w + o;
        if (o === w || x.grip || x.scale < SMALL || (this.told.get(key) ?? -999) > this.tick - 110) continue;
        const foot = sub(x.at, eye);
        if (dot(unit(foot), palm) < 0.97 || len(foot) > 30 || !this.clear(eye, this.eyeOf(x))) continue;
        this.told.set(key, this.tick); this.events.push({ t: 'ready', who: w, target: o });
      }
    }
  }

  private shoot(p: Person, aspect: number, seen?: number) {
    if (!p.input.aim) return;
    const restore = seen === undefined ? null : this.rewind(p, seen);
    const lens = this.lensOf(p, aspect);
    const touches = readPhoto(lens, this.sceneOf(p));
    this.shifted = new Map(); // 読み取りはここまで。大きさを変えると形が作り直される
    const before = [...this.props.values(), ...WHO.map((w) => this.people[w])].map((x) => this.remember(x));
    const photo: Photo = { id: ++this.photos, who: p.id, changes: [] };
    // 下に見えるものから順に動かす。上に乗るものは、動いたあとの相手に合わせる
    const order = new Map(touches.map((t) => [t.id, t.v]));
    for (const c of resolve(touches).sort((a, b) => order.get(a.id)! - order.get(b.id)!)) {
      const made = this.change(p, lens, c.id, c.k, c.on);
      if (made) photo.changes.push(made);
    }
    if (photo.changes.length) {
      this.album.push({ photo, before: before.filter((b) => photo.changes.some((c) => c.id === b.id)) });
      if (this.album.length > TUNE.album) this.album.shift();
    }
    restore?.(photo);
    photo.cut = !photo.changes.length && this.heldBy(p.id).some((x) => !touches.some((t) => t.id === x.id));
    this.events.push({ t: 'photo', photo });
  }

  private change(by: Person, lens: Lens, id: string, k: number, on: string | null) {
    const x = this.find(id);
    const person = isPerson(x);
    if (person && x.limbs) this.stand(x);
    const long = person ? BODY.height * x.scale : LONG[x.kind] * x.scale;
    const tall = person ? BODY.height * x.scale : TALL[x.kind] * x.scale;
    const at = person ? x.at : vecOf(x.body.translation());
    const away = len(sub(at, lens.eye));
    const far = on === SKY || k === Infinity ? TUNE.sky / away : k;
    k = clamp(far, TUNE.small / long, TUNE.large / long);
    const held = this.holder(by, on) && k < 1.5;
    if (!held) k = this.fitAir(x, lens.eye, k);
    if (Math.abs(Math.log(k)) < 0.08) return null;
    const to = add(lens.eye, mul(sub(at, lens.eye), k));
    x.grip = null;
    if (person) { this.fitPerson(x, x.scale * k); x.at = to; x.fall = 0; x.shock = 1.6; x.back = this.duel ? BACK : 0; x.body.setTranslation(to, true); } else {
      this.fitProp(x, x.scale * k);
      x.body.setBodyType(RAPIER.RigidBodyType.Dynamic, true);
      x.body.setTranslation(to, true); x.body.setLinvel(vec(), true); x.body.setAngvel(vec(), true);
      x.last = vec(); x.quiet = 0.2;
    }
    // 落ちる前に、ひと呼吸だけ宙に止まる。写真と同じ絵を、もう一度見せるため
    this.hang(x, held ? 0 : TUNE.hang);
    if (held) this.grab(by, x);
    else if (person && !held) this.land(x);
    this.world.propagateModifiedBodyPositionsToColliders();
    return { id, name: person ? PEOPLE[x.id].name : PROPS[x.kind].name, from: tall, to: tall * k, on, held: !!held };
  }

  private hang(x: Prop | Person, seconds: number) {
    x.hang = seconds;
    if (!isPerson(x)) x.body.setGravityScale(seconds > 0 ? 0 : 1, true);
  }

  /** 触れて見えた相手が、手か、手に乗っているものか */
  private holder(by: Person, on: string | null): boolean {
    return on === HAND || (!!on && on !== SKY && this.find(on).grip?.who === by.id);
  }

  /** 壁や地面に埋まるなら、絵が変わらないまま手前へ寄せる。だめなら持ち上げる */
  private fitAir(x: Prop | Person, eye: Vec, k: number): number {
    const at = isPerson(x) ? x.at : vecOf(x.body.translation());
    const inside = (p: Vec) => { const { low, high } = this.place; return p.x > low.x && p.x < high.x && p.z > low.z && p.z < high.z; };
    const free = (s: number) => {
      const to = add(eye, mul(sub(at, eye), s));
      return inside(to) && !this.blocked(x, to, s);
    };
    if (k > 1) for (let i = 0; i <= 24; i++) { const s = 1 + (k - 1) * (1 - i / 26); if (free(s)) return s; }
    return k;
  }

  /** 大きさを s 倍にして置いたとき、動かない場所に埋まるか。足もとは少し浮かせて見る */
  private blocked(x: Prop | Person, to: Vec, s: number): boolean {
    const scale = x.scale * s;
    const only = (c: RAPIER.Collider) => !this.owners.has(c.handle);
    if (isPerson(x)) {
      const r = BODY.radius * scale * 0.85, half = (BODY.height * scale) / 2 - r;
      return !!this.world.intersectionWithShape(add(to, vec(0, half + r + 0.16 * scale * BODY.height, 0)), IDENTITY, new RAPIER.Capsule(half * 0.9, r), undefined, undefined, undefined, undefined, only);
    }
    const lift = TALL[x.kind] * scale * 0.12;
    const points = new Float32Array(HULLS[x.kind].flatMap((v) => [v.x * scale * 0.92, v.y * scale * 0.9, v.z * scale * 0.92]));
    return !!this.world.intersectionWithShape(add(to, vec(0, lift, 0)), quatOf(x.body.rotation()), new RAPIER.ConvexPolyhedron(points), undefined, undefined, undefined, undefined, only);
  }

  /** 人が埋まっていたら、頭が出る所まで持ち上げる */
  private land(p: Person) {
    const step = 0.08 * p.scale * BODY.height;
    for (let i = 0; i < 16 && this.blocked(p, p.at, 1); i++) p.at = add(p.at, vec(0, step, 0));
    p.body.setTranslation(p.at, true);
  }

  private remember(x: Prop | Person): Memory {
    return isPerson(x) ? { id: x.id, at: x.at, rot: IDENTITY, scale: x.scale, grip: x.grip } : { id: x.id, at: vecOf(x.body.translation()), rot: quatOf(x.body.rotation()), scale: x.scale, grip: x.grip };
  }

  private rip(p: Person) {
    if (this.duel) return; // 撮り合いでは、なかったことにできない
    const i = this.album.map((s) => s.photo.who).lastIndexOf(p.id);
    if (i < 0) return;
    const [shot] = this.album.splice(i, 1);
    for (const m of shot!.before) {
      const x = this.find(m.id);
      x.grip = m.grip;
      this.hang(x, 0);
      if (isPerson(x)) { if (x.limbs) this.stand(x); this.fitPerson(x, m.scale); x.at = m.at; x.fall = 0; x.body.setTranslation(m.at, true); } else {
        this.fitProp(x, m.scale);
        x.body.setBodyType(m.grip ? RAPIER.RigidBodyType.KinematicPositionBased : RAPIER.RigidBodyType.Dynamic, true);
        x.body.setTranslation(m.at, true); x.body.setRotation(m.rot, true); x.body.setLinvel(vec(), true); x.body.setAngvel(vec(), true); x.last = vec();
      }
    }
    this.events.push({ t: 'rip', who: p.id, id: shot!.photo.id });
  }

  // ─── 手 ───

  private grab(p: Person, x: Prop | Person) {
    const hand = this.handOf(p), face = flip(heading(p.input.yaw));
    const at = isPerson(x) ? x.at : vecOf(x.body.translation());
    const rot = isPerson(x) ? heading(x.input.yaw) : quatOf(x.body.rotation());
    const from = mul(turn(face, sub(at, hand)), 1 / p.scale);
    x.grip = { who: p.id, at: from, rot: times(face, rot), to: from };
    if (isPerson(x)) this.mark(x); else { x.body.setBodyType(RAPIER.RigidBodyType.KinematicPositionBased, true); x.shape.setCollisionGroups(groups(GROUP.held, 0)); }
    this.regrip(p);
  }

  /** つまんだものは上の端を指に、乗せたものは手のひらに収める。2つ目からは、上に積む */
  private regrip(p: Person) {
    const { x: w, y: top, z: d } = HANDS.size;
    let pile = top;
    for (const x of this.heldBy(p.id).sort((a, b) => a.grip!.at.y - b.grip!.at.y)) {
      const tall = ((isPerson(x) ? BODY.height : TALL[x.kind]) * x.scale) / p.scale, g = x.grip!;
      if (p.input.pose === 'pinch') g.to = vec(0, -Math.min(tall * 0.93, Math.max(tall * 0.5, HANDS.hang)), 0); // 長いものは胴をつまむ。足もとまで写真に収まるように
      else { g.to = vec(clamp(g.at.x, -w * 0.5, w * 0.5), pile, clamp(g.at.z, -d * 0.5, d * 0.5)); pile += tall; }
      if (!isPerson(x)) g.rot = heading(yawOf(g.rot));
    }
  }

  private release(p: Person, hard: boolean) {
    const q = times(heading(p.input.yaw), { x: Math.sin(p.input.pitch / 2), y: 0, z: 0, w: Math.cos(p.input.pitch / 2) });
    const push = mul(turn(q, unit(vec(0, hard ? 0.25 : 0, -1))), (hard ? 9 : 0.6) * Math.sqrt(p.scale));
    for (const x of this.heldBy(p.id)) {
      x.grip = null;
      if (isPerson(x)) { this.mark(x); this.topple(x, push); } else {
        x.shape.setCollisionGroups(groups(GROUP.prop, ALL));
        x.body.setBodyType(RAPIER.RigidBodyType.Dynamic, true);
        x.body.setLinvel(push, true); x.last = push;
      }
    }
  }

  // ─── 倒れる、起きる ───

  topple(p: Person, push: Vec) {
    if (p.limbs || p.grip) return;
    const s = p.scale, face = heading(p.input.yaw);
    p.limbs = PARTS.map((part) => {
      const at = add(p.at, turn(face, mul(part.at, s)));
      const body = this.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(at.x, at.y, at.z).setRotation(face).setCcdEnabled(s < 0.5).setAngularDamping(1.2).setLinearDamping(0.05));
      const shape = this.world.createCollider(RAPIER.ColliderDesc.capsule(part.half * s, part.r * s).setMass(clamp(part.mass * s ** 3, 0.004, 4000)).setFriction(0.8).setRestitution(0.15).setCollisionGroups(groups(GROUP.limb, GROUP.static | GROUP.prop | GROUP.person)), body);
      this.owners.set(shape.handle, p.id);
      const spin = mul(vec(this.shake(), this.shake(), this.shake()), 1.5);
      body.setLinvel(push, true); body.setAngvel(spin, true);
      return body;
    });
    PARTS.forEach((part, i) => {
      if (part.to === undefined) return;
      const other = PARTS[part.to]!;
      const joint = RAPIER.JointData.spherical(mul(sub(part.joint!, other.at), s), mul(sub(part.joint!, part.at), s));
      this.world.createImpulseJoint(joint, p.limbs![part.to]!, p.limbs![i]!, true).setContactsEnabled(false);
    });
    p.down = 0; p.fall = 0;
    this.mark(p);
    this.events.push({ t: 'fall', who: p.id });
  }

  /** 撮り合いでは、しばらくすると元の大きさに戻る。手の上からは降ろす */
  private recover() {
    for (const w of WHO) {
      const p = this.people[w];
      if (p.back <= 0 || (p.back -= DT) > 0) continue;
      this.stand(p);
      const by = p.grip && this.people[p.grip.who];
      p.grip = null; p.fall = 0;
      if (by) p.at = add(by.at, turn(heading(by.input.yaw), vec(0, 0.1, -1.1 * by.scale)));
      this.fitPerson(p, 1); this.land(p);
      this.events.push({ t: 'back', who: w });
    }
  }

  private shake() { this.rng.seed = (Math.imul(this.rng.seed, 1664525) + 1013904223) | 0; return (this.rng.seed >>> 0) / 2147483648 - 1; }

  private stand(p: Person) {
    if (!p.limbs) return;
    const at = vecOf(p.limbs[0]!.translation());
    for (const b of p.limbs) { for (let i = 0; i < b.numColliders(); i++) this.owners.delete(b.collider(i).handle); this.world.removeRigidBody(b); }
    p.limbs = null;
    const hit = this.world.castRay(new RAPIER.Ray(add(at, vec(0, 0.3 * p.scale, 0)), vec(0, -1, 0)), 4 * p.scale + 1, true, undefined, groups(ALL, GROUP.static | GROUP.prop));
    p.at = vec(at.x, hit ? at.y + 0.3 * p.scale - hit.timeOfImpact + 0.02 * p.scale : at.y, at.z);
    p.body.setTranslation(p.at, true);
    this.mark(p);
    this.events.push({ t: 'up', who: p.id });
  }

  // ─── 進める ───

  step(): GameEvent[] {
    for (const f of this.friends) f.think(DT);
    for (const w of WHO) this.walk(this.people[w]);
    if (this.duel) { this.recover(); this.watch(); }
    this.carry();
    this.world.step();
    this.listen();
    this.bump();
    this.tick++;
    this.remembered();
    // 刻みと刻みのあいだに届いた操作の分も、ここで一緒に渡す
    return this.events.splice(0);
  }

  private walk(p: Person) {
    const { input: i, scale: s } = p;
    p.shock = Math.max(0, p.shock - DT);
    p.crouch += ((i.crouch ? 1 : 0) - p.crouch) * 0.2;
    const reach = this.reach(p);
    p.hand = mix(p.hand, reach, 0.22);
    if (p.limbs) {
      p.down += DT;
      const slow = len(vecOf(p.limbs[0]!.linvel())) < 0.5 * Math.sqrt(s);
      p.at = add(vecOf(p.limbs[0]!.translation()), vec(0, -0.4 * s, 0));
      if ((p.down > BODY.down && slow) || p.down > BODY.downMax) this.stand(p);
      if (p.at.y < this.place.low.y) this.rescue(p);
      return;
    }
    if (p.grip) {
      p.speed = 0; p.fall = 0;
      // 手の上から、自分で跳び降りる
      if (i.jump) { p.grip = null; this.mark(p); p.fall = BODY.jump * 1.4 * s ** 0.5; p.grounded = false; p.at = add(p.at, mul(turn(heading(i.yaw), vec(0, 0, -1)), 0.06 * s + 0.05)); p.body.setTranslation(p.at, true); }
      return;
    }
    if ((p.hang -= DT) > 0) { p.speed = 0; return; }
    // 大きいほど歩幅は広いが、動きはゆっくりに見える
    const pace = (i.run && !i.aim ? BODY.run : BODY.walk) * (i.crouch ? 0.5 : 1) * s ** 0.62;
    const size = Math.hypot(i.x, i.z);
    const go = size > 0.01 ? mul(turn(heading(i.yaw), vec(i.x / Math.max(1, size), 0, i.z / Math.max(1, size))), pace) : vec();
    if (p.grounded && i.jump) { p.fall = BODY.jump * s ** 0.5; p.grounded = false; }
    p.fall = Math.max(p.fall - BODY.gravity * DT, -40);
    const want = vec(go.x * DT, p.fall * DT, go.z * DT);
    p.walker.computeColliderMovement(p.shape, want, undefined, undefined, (c) => { const o = this.owners.get(c.handle); return o !== p.id && !(o && this.find(o).grip); });
    const moved = vecOf(p.walker.computedMovement());
    const was = p.fall, grounded = p.walker.computedGrounded();
    if (grounded && was < 0) {
      if (!p.grounded && was < -2.5) this.events.push({ t: 'thud', at: p.at, size: BODY.height * s * 0.6, speed: -was, id: p.id });
      p.fall = 0;
      if (was < -9 * Math.sqrt(Math.max(1, s))) { this.topple(p, vec(go.x, 0, go.z)); return; }
    }
    p.grounded = grounded;
    p.speed = Math.hypot(moved.x, moved.z) / DT;
    p.at = add(p.at, moved);
    p.body.setNextKinematicTranslation(p.at);
    p.mood = p.shock > 0 ? 'shock' : p.mood === 'shock' ? 'calm' : p.mood;
    if (p.at.y < this.place.low.y) this.rescue(p);
  }

  /** 世界の外へ落ちたら、はじめの場所へ戻す。大きさはそのまま */
  private rescue(p: Person) {
    if (p.limbs) this.stand(p);
    p.at = add(this.place.people[p.id].at, vec(0, 0.3, 0)); p.fall = 0;
    p.body.setTranslation(p.at, true);
  }

  /** 手に持っているものを、手について動かす */
  private carry() {
    for (const w of WHO) {
      const p = this.people[w], hand = this.handOf(p), face = heading(p.input.yaw);
      for (const x of this.heldBy(w)) {
        x.grip!.at = mix(x.grip!.at, x.grip!.to, 0.16);
        const at = add(hand, turn(face, mul(x.grip!.at, p.scale)));
        if (isPerson(x)) { x.at = at; x.body.setNextKinematicTranslation(at); } else { x.body.setNextKinematicTranslation(at); x.body.setNextKinematicRotation(times(face, x.grip!.rot)); }
      }
    }
  }

  /** 急に速さが変わったものは、何かにぶつかっている */
  private listen() {
    for (const p of this.props.values()) {
      if (p.hang > 0 && (p.hang -= DT) <= 0) this.hang(p, 0);
      if (p.grip) continue;
      const v = vecOf(p.body.linvel()), hit = len(sub(v, p.last));
      p.quiet -= DT;
      if (hit > 1.1 && p.quiet <= 0 && len(p.last) > 1) { this.events.push({ t: 'thud', at: vecOf(p.body.translation()), size: LONG[p.kind] * p.scale, speed: hit, id: p.id }); p.quiet = 0.18; }
      p.last = v;
      const at = vecOf(p.body.translation());
      if (at.y < this.place.low.y) { const home = this.place.props[[...this.props.keys()].indexOf(p.id)]!; p.body.setTranslation(add(home.at, vec(0, 1, 0)), true); p.body.setLinvel(vec(), true); p.last = vec(); }
    }
  }

  /** 重いものや速いもの、大きな足に当たった人は倒れる */
  private bump() {
    for (const w of WHO) {
      const p = this.people[w];
      if (p.limbs || p.grip || p.shock > 1.5) continue;
      const mass = BODY.mass * p.scale ** 3, r = BODY.radius * p.scale, half = (BODY.height * p.scale) / 2 - r;
      this.world.intersectionsWithShape(add(p.at, vec(0, half + r, 0)), IDENTITY, new RAPIER.Capsule(half, r * 1.12), (c) => {
        const id = this.owners.get(c.handle);
        if (!id || id === w || p.limbs) return true;
        const x = this.find(id);
        if (x.grip) return true;
        if (isPerson(x)) {
          // 3倍より大きい人の、足もとにいる
          if (!x.limbs && x.scale > p.scale * 3 && x.speed > 0.3) { const d = unit(vec(p.at.x - x.at.x, 0.4, p.at.z - x.at.z)); this.topple(p, mul(d, 2.2 * Math.sqrt(x.scale))); }
          return true;
        }
        const v = vecOf(x.body.linvel()), to = sub(add(p.at, vec(0, half, 0)), vecOf(x.body.translation()));
        const heavy = (PROPS[x.kind].mass * x.scale ** 3) / mass;
        if (dot(v, unit(to)) > 1.1 * Math.sqrt(p.scale) && heavy > 0.12) this.topple(p, add(mul(v, clamp(heavy, 0.25, 1) * 0.9), vec(0, 1.6 * Math.sqrt(p.scale), 0)));
        return true;
      });
    }
  }

  find(id: string): Prop | Person { return this.props.get(id) ?? this.people[id as Who]; }

  /** 2つの点のあいだに、さえぎるものが無いか */
  clear(from: Vec, to: Vec): boolean {
    const d = sub(to, from), far = len(d);
    return !this.world.castRay(new RAPIER.Ray(from, unit(d)), far - 0.1, true, undefined, groups(ALL, GROUP.static));
  }

  say(e: GameEvent) { this.events.push(e); }

  // ─── 見せる ───

  view(): View {
    const people = {} as View['people'];
    for (const w of WHO) {
      const p = this.people[w];
      people[w] = {
        id: w, at: p.at, yaw: p.grip ? yawOf(times(heading(this.people[p.grip.who].input.yaw), p.grip.rot)) : p.input.yaw, pitch: p.input.pitch, scale: p.scale, speed: p.speed, grounded: p.grounded, crouch: p.input.crouch,
        aim: p.input.aim, pose: p.input.pose, mood: p.mood, heldBy: p.grip?.who ?? null, fov: p.input.fov, back: Math.max(0, p.back), eye: this.eyeOf(p), hand: this.handOf(p),
        parts: p.limbs && p.limbs.map((b) => ({ at: vecOf(b.translation()), rot: quatOf(b.rotation()) })),
      };
    }
    const props: PropView[] = [...this.props.values()].map((p) => ({ id: p.id, kind: p.kind, at: vecOf(p.body.translation()), rot: quatOf(p.body.rotation()), scale: p.scale, heldBy: p.grip?.who ?? null }));
    return { tick: this.tick, people, props };
  }
}

const isPerson = (x: Prop | Person): x is Person => 'limbs' in x;
const vecOf = (v: RAPIER.Vector): Vec => ({ x: v.x, y: v.y, z: v.z });
const quatOf = (q: RAPIER.Rotation): Quat => ({ x: q.x, y: q.y, z: q.z, w: q.w });
const yawOf = (q: Quat) => { const f = turn(q, vec(0, 0, -1)); return Math.atan2(-f.x, -f.z); };

const pointsOf = (kind: PropKind, scale: number, at: Vec, rot: Quat) => HULLS[kind].map((v) => add(at, turn(rot, mul(v, scale))));
const bodyPoints = (p: Person): Vec[] => {
  if (p.limbs) return p.limbs.flatMap((b, i) => [1, -1].map((s) => add(vecOf(b.translation()), turn(quatOf(b.rotation()), vec(0, s * (PARTS[i]!.half + PARTS[i]!.r) * p.scale, 0)))));
  const r = BODY.radius * p.scale, h = BODY.height * p.scale;
  return [0, 0.5, 1].flatMap((t) => Array.from({ length: 8 }, (_, i) => add(p.at, vec(Math.cos((i * Math.PI) / 4) * r * (t === 0.5 ? 1 : 0.5), h * t, Math.sin((i * Math.PI) / 4) * r * (t === 0.5 ? 1 : 0.5)))));
};

/** 原点を中心にした箱に、視線が当たるまでの距離 */
const hitBox = (o: Vec, d: Vec, half: Vec): number | null => {
  let near = 0, far = Infinity;
  for (const a of ['x', 'y', 'z'] as const) {
    if (Math.abs(d[a]) < 1e-9) { if (Math.abs(o[a]) > half[a]) return null; continue; }
    const t1 = (-half[a] - o[a]) / d[a], t2 = (half[a] - o[a]) / d[a];
    near = Math.max(near, Math.min(t1, t2)); far = Math.min(far, Math.max(t1, t2));
  }
  return near <= far && near > 0 ? near : null;
};
