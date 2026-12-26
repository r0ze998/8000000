// 行事の日の所作の舞台。祈りの順の「清める」に替わって、その日だけの動きをひとつ行う。
// どれも、押す・なぞるのほかに、ボタンひとつ（help）でも進められる

import * as THREE from 'three';
import type { FestivalId } from '../constants/festivals';
import type { Sky } from '../types';
import { Drift } from './air';
import { drawAndon } from './lamps';
import { ModelBuilder } from './modelBuilder';
import { buildPart } from './models';
import { createRandom } from './noise';
import { buildSign, drawBamboo, drawChinowa, drawDango, drawIslet, drawOni, drawPampas, drawPyre, TANZAKU } from './signs';
import { Inset, Stage } from './stage';

export type StagedFestival = Exclude<FestivalId, 'newyear'>;

/** 誕生日の舞台に使う、生まれた日の候と月 */
export interface BirthView {
  kou: number;
  moon: number;
}

export interface FestivalEvents {
  /** ひとつ進んだ */
  onStep: (count: number) => void;
  /** 動きに合わせて鳴らす音 */
  onSound: (sound: 'beans' | 'pass' | 'hang' | 'wind' | 'fire' | 'light' | 'bright', strength: number) => void;
  onDone: () => void;
}

const { clamp, lerp, smoothstep } = THREE.MathUtils;
const NONE: Drift = { shape: 'round', colors: ['#ffffff'], count: 0, size: 0.01, fall: 0 };
const LUCK: Drift = { shape: 'petal', colors: ['#ffe28a', '#fff6d2', '#ffc6d4'], count: 60, size: 0.075, fall: 0.5 };

/** 光るものに使う、重ねると明るくなる素材 */
const createLight = (color: string, opacity = 1) =>
  new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });

const createGlow = (color: string): THREE.Sprite => {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const context = canvas.getContext('2d') as CanvasRenderingContext2D;
  const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, '#ffffff');
  gradient.addColorStop(0.25, 'rgba(255,255,255,0.45)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 64, 64);
  return new THREE.Sprite(
    new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(canvas), color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
  );
};

export abstract class FestivalScene {
  protected readonly stage: Stage;
  protected isDone = false;
  protected readonly random = createRandom(12);
  private readonly raycaster = new THREE.Raycaster();

  constructor(container: HTMLElement, sky: Sky, protected readonly events: FestivalEvents, view: [number, number, number], private readonly radius: number) {
    this.stage = new Stage(container, false);
    this.stage.camera.position.set(...view);
    this.stage.setAtmosphere(sky, 'summer', NONE);
    this.stage.hideIslets();
    this.stage.onFrame((elapsed, delta) => this.update(elapsed, delta));
  }

  fit(inset: Inset) {
    this.stage.fit(this.radius, inset);
  }

  dispose() {
    // 舞台が片付けるのは形だけなので、自分で作った素材を先に捨てる
    this.stage.root.traverse(child => {
      const { material } = child as THREE.Mesh;
      if (!material || Array.isArray(material) || material === this.stage.solid || material === this.stage.glow) return;
      (material as THREE.SpriteMaterial).map?.dispose();
      material.dispose();
    });
    this.stage.dispose();
  }

  down(_x: number, _y: number) {}
  move(_x: number, _y: number, _movedX: number, _movedY: number) {}
  up() {}
  /** ボタンで進める */
  abstract help(choice?: number): void;
  protected abstract update(elapsed: number, delta: number): void;

  protected add(draw: (b: ModelBuilder) => void, castShadow = true): THREE.Group {
    const builder = new ModelBuilder(false);
    draw(builder);
    const object = this.stage.createObject(builder, castShadow);
    this.stage.root.add(object);
    return object;
  }

  /** 灯りや火や月に照らされるように、そばに置く光 */
  protected shine(color: string, power: number, at: [number, number, number]): THREE.PointLight {
    const light = new THREE.PointLight(color, power, 0, 1.2);
    light.position.set(...at);
    this.stage.root.add(light);
    return light;
  }

  protected aim(x: number, y: number): THREE.Raycaster {
    const box = this.stage.renderer.domElement.getBoundingClientRect();
    this.raycaster.setFromCamera(new THREE.Vector2(((x - box.left) / box.width) * 2 - 1, -((y - box.top) / box.height) * 2 + 1), this.stage.camera);
    return this.raycaster;
  }

  /** 平らな面の上の、指のある所 */
  protected locate(x: number, y: number, plane: THREE.Plane): THREE.Vector3 | null {
    return this.aim(x, y).ray.intersectPlane(plane, new THREE.Vector3());
  }

  protected finish() {
    if (this.isDone) return;
    this.isDone = true;
    this.events.onSound('bright', 1);
    this.events.onDone();
  }

  /** 奥の空の星 */
  protected addStars(count: number, color = '#fff4d4', size = 0.05, place?: (i: number) => THREE.Vector3): THREE.Points {
    const points = Array.from({ length: count }, (_, i) => place?.(i) ?? new THREE.Vector3((this.random() - 0.5) * 13, this.random() * 9 - 0.5, -5 - this.random() * 2));
    const stars = new THREE.Points(
      new THREE.BufferGeometry().setFromPoints(points),
      new THREE.PointsMaterial({ color, size, transparent: true, opacity: 0.85, depthWrite: false })
    );
    this.stage.root.add(stars);
    return stars;
  }
}

// =============================================================================
// 節分。鬼を押すと豆が飛び、2度当たると帰っていく
// =============================================================================

interface Oni {
  object: THREE.Group;
  home: THREE.Vector3;
  hits: number;
  /** 当たってからの秒 */
  hitAge: number;
  leaving: number;
}

const HITS = 2;
const FLIGHT = 0.42;

class Setsubun extends FestivalScene {
  private readonly onis: Oni[];
  private beans: Array<{ mesh: THREE.Mesh; from: THREE.Vector3; to: THREE.Vector3; age: number; target: Oni }> = [];
  private readonly beanMaterial = new THREE.MeshToonMaterial({ color: '#efd08e' });
  private readonly beanShape = new THREE.SphereGeometry(0.055, 8, 6);
  private thrown = 0;

  constructor(container: HTMLElement, events: FestivalEvents) {
    super(container, 'night', events, [0, 4.6, 10], 1.4);
    const { stage } = this;
    this.shine('#ffc78a', 9, [0, 2.4, 3.2]);
    this.addStars(70);
    const ground = this.add(b => drawIslet(b, 'autumn'), false);
    ground.scale.setScalar(2.1);
    (['torii-1', 'lantern-stone', 'lantern-stone', 'pine-1'] as const).forEach((id, i) => {
      const object = stage.createObject(buildPart(id, 'winter'));
      const [x, z, scale] = [[0, -1.35, 1.35], [-0.95, -1.15, 1], [0.95, -1.15, 1], [-1.6, -0.6, 0.85]][i] as [number, number, number];
      object.position.set(x, 0, z);
      object.scale.setScalar(scale);
      stage.root.add(object);
    });
    this.add(b => {
      b.box(0.5, 0.28, 0.5, '#e0b984', { at: [0, 0.14, 1.5] });
      [-1, 1].forEach(s => {
        b.box(0.54, 0.07, 0.04, '#c99f6b', { at: [0, 0.3, 1.5 + s * 0.25] });
        b.box(0.04, 0.07, 0.54, '#c99f6b', { at: [s * 0.25, 0.3, 1.5] });
      });
      const random = createRandom(2);
      for (let i = 0; i < 46; i += 1) b.ball(0.05, i % 2 ? '#efd08e' : '#d9b26a', { at: [(random() - 0.5) * 0.42, 0.3 + random() * 0.08, 1.5 + (random() - 0.5) * 0.42], ground: true }, 7);
    });
    this.onis = [['#d8513a', -0.98, 0.1, 1.05], ['#5a8fc4', 0.08, -0.35, 1.15], ['#74a94f', 1.05, 0.15, 0.98]].map(([skin, x, z, scale]) => {
      const object = this.add(b => drawOni(b, skin as string));
      object.scale.setScalar(scale as number);
      const home = new THREE.Vector3(x as number, 0, z as number);
      object.position.copy(home);
      return { object, home, hits: 0, hitAge: 9, leaving: 0 };
    });
  }

  private get standing() {
    return this.onis.filter(oni => oni.hits < HITS);
  }

  private throwAt(oni: Oni) {
    oni.hits += 1;
    this.thrown += 1;
    this.events.onSound('beans', 1);
    for (let i = 0; i < 8; i += 1) {
      const mesh = new THREE.Mesh(this.beanShape, this.beanMaterial);
      this.stage.root.add(mesh);
      const spread = () => (this.random() - 0.5) * 0.42;
      this.beans.push({
        mesh,
        from: new THREE.Vector3(spread(), 0.4, 1.75 + spread() * 0.3),
        to: new THREE.Vector3(oni.home.x + spread(), 0.5 + spread(), oni.home.z + 0.2),
        age: -i * 0.022,
        target: oni
      });
    }
    this.events.onStep(this.thrown);
  }

  down(x: number, y: number) {
    const { ray } = this.aim(x, y);
    const near = this.standing
      .map(oni => ({ oni, distance: ray.distanceToPoint(oni.home.clone().setY(0.5)) }))
      .sort((a, b) => a.distance - b.distance)[0];
    if (near && near.distance < 1.1) this.throwAt(near.oni);
  }

  help() {
    const next = this.standing[0];
    if (next) this.throwAt(next);
  }

  protected update(elapsed: number, delta: number) {
    this.beans = this.beans.filter(bean => {
      const wasFlying = bean.age < FLIGHT;
      bean.age += delta;
      const { mesh, from, to, target } = bean;
      if (bean.age < 0) return true;
      const t = bean.age / FLIGHT;
      if (t <= 1) {
        mesh.position.lerpVectors(from, to, t);
        mesh.position.y += Math.sin(t * Math.PI) * 0.75;
        return true;
      }
      if (wasFlying) target.hitAge = Math.min(target.hitAge, 0.06);
      if (wasFlying && target.hitAge > 0.05) target.hitAge = 0;
      // 跳ね返って、地面に落ちる
      const fall = bean.age - FLIGHT;
      mesh.position.set(to.x * (1 + fall * 0.12), Math.max(0.05, to.y + fall * 0.9 - fall * fall * 4.5), to.z + Math.min(0.55, fall * 0.9));
      if (fall < 5) return true;
      this.stage.root.remove(mesh);
      return false;
    });

    this.onis.forEach((oni, i) => {
      const { object, home } = oni;
      oni.hitAge += delta;
      const flinch = Math.max(0, 1 - oni.hitAge / 0.45);
      if (oni.hits >= HITS && (oni.leaving > 0 || (oni.hitAge > 0.35 && oni.hitAge < 8))) oni.leaving += delta;
      const away = oni.leaving;
      // うろうろして、当たると跳ね、二度目で背を向けて走り去る
      const pace = this.stage.calm || away ? 0 : 1;
      object.position.set(
        home.x + Math.sin(elapsed * 0.9 + i * 2) * 0.09 * pace + (home.x > 0 ? 1 : -1) * away * away * 1.7,
        Math.abs(Math.sin(elapsed * 3 + i)) * 0.035 * pace + Math.sin(flinch * Math.PI) * 0.26 + Math.abs(Math.sin(away * 13)) * 0.12 * (away ? 1 : 0),
        home.z - flinch * 0.12 - away * 0.9
      );
      object.rotation.y = away ? (home.x > 0 ? 1 : -1) * Math.min(1, away * 5) * 2 : Math.sin(elapsed * 1.3 + i * 1.7) * 0.18 * pace;
      object.rotation.z = Math.sin(flinch * 14) * 0.2 * flinch;
      object.visible = away < 2;
    });
    if (!this.isDone && this.onis.every(({ leaving }) => leaving > 0.7)) {
      this.stage.setAtmosphere('dawn', 'winter', LUCK);
      this.finish();
    }
  }

  dispose() {
    this.beanMaterial.dispose();
    this.beanShape.dispose();
    super.dispose();
  }
}

// =============================================================================
// 夏越の祓。光を導いて、茅の輪を左、右、左と回る
// =============================================================================

const LOOPS = [-1, 1, -1] as const;
const LEAD = 1.35;
const LOOP_LENGTH = 6;
const PATH_LENGTH = LEAD + LOOP_LENGTH * LOOPS.length + LEAD;

/** 輪の手前から入り、外を回って戻る道。s はたどった長さ */
const walk = (s: number): THREE.Vector3 => {
  if (s <= LEAD) return new THREE.Vector3(0, 0, LEAD - s);
  const rest = s - LEAD;
  const loop = Math.floor(rest / LOOP_LENGTH);
  if (loop >= LOOPS.length) return new THREE.Vector3(0, 0, -(rest - LOOP_LENGTH * LOOPS.length));
  const a = ((rest % LOOP_LENGTH) / LOOP_LENGTH) * Math.PI * 2;
  return new THREE.Vector3((LOOPS[loop] as number) * 0.95 * (1 - Math.cos(a)), 0, -1.05 * Math.sin(a));
};

const TRAIL = 26;
const GUIDES = 13;

class Nagoshi extends FestivalScene {
  private s = 0;
  private passed = 0;
  private isAuto = false;
  private finger: THREE.Vector3 | null = null;
  private readonly ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private readonly light = createGlow('#fff0b4');
  private readonly core: THREE.Mesh;
  private readonly trail: THREE.Sprite[];
  private readonly guides: THREE.Mesh[];
  private readonly ring: THREE.Group;
  private ringAge = 9;

  constructor(container: HTMLElement, sky: Sky, events: FestivalEvents) {
    super(container, sky, events, [0, 6.4, 10], 1.7);
    const { stage } = this;
    const ground = this.add(b => drawIslet(b, 'summer'), false);
    ground.scale.setScalar(2.4);
    this.ring = this.add(b => drawChinowa(b, 0.62));
    this.ring.scale.setScalar(1.28);
    [['cedar-1', -2.05, -1.0, 1], ['cedar-1', 2.05, -1.05, 1.1], ['lantern-stone', -0.62, 1.5, 0.9], ['lantern-stone', 0.62, 1.5, 0.9]].forEach(([id, x, z, scale]) => {
      const object = stage.createObject(buildPart(id as 'cedar-1' | 'lantern-stone', 'summer'));
      object.position.set(x as number, 0, z as number);
      object.scale.setScalar(scale as number);
      stage.root.add(object);
    });
    this.core = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 10), new THREE.MeshBasicMaterial({ color: '#fffbe6' }));
    this.light.scale.setScalar(0.95);
    this.trail = Array.from({ length: TRAIL }, (_, i) => {
      const sprite = createGlow('#ffe08a');
      sprite.scale.setScalar(0.36 * (1 - i / TRAIL));
      sprite.material.opacity = 0.75 * (1 - i / TRAIL);
      return sprite;
    });
    // 先の道を示す点
    this.guides = Array.from({ length: GUIDES }, (_, i) => {
      const dot = new THREE.Mesh(new THREE.CircleGeometry(0.055, 14), new THREE.MeshBasicMaterial({ color: '#fffbe0', transparent: true, opacity: 0.95 * (1 - i / GUIDES), depthWrite: false }));
      dot.rotation.x = -Math.PI / 2;
      return dot;
    });
    stage.root.add(this.core, this.light, ...this.trail, ...this.guides);
  }

  down(x: number, y: number) {
    this.finger = this.locate(x, y, this.ground);
  }

  move(x: number, y: number) {
    this.finger = this.locate(x, y, this.ground);
  }

  up() {
    this.finger = null;
  }

  help() {
    this.isAuto = true;
  }

  protected update(elapsed: number, delta: number) {
    const before = this.s;
    if (this.isDone || this.isAuto) this.s = Math.min(PATH_LENGTH, this.s + delta * 4.2);
    else if (this.finger) {
      // 指に近づく向きにだけ、道の上を進む
      let budget = delta * 7;
      while (budget > 0) {
        const here = walk(this.s).distanceTo(this.finger);
        if (walk(this.s + 0.12).distanceTo(this.finger) >= here || here < 0.16) break;
        this.s = Math.min(PATH_LENGTH, this.s + 0.04);
        budget -= 0.04;
      }
    }
    // 輪をくぐった回数
    const passes = this.s < LEAD ? 0 : Math.min(LOOPS.length + 1, Math.floor((this.s - LEAD) / LOOP_LENGTH) + 1);
    if (passes > this.passed) {
      this.passed = passes;
      this.ringAge = 0;
      this.events.onSound('pass', passes);
      this.events.onStep(passes);
      if (passes > LOOPS.length) this.finish();
    }

    const at = walk(this.s);
    const hover = 0.34 + (this.stage.calm ? 0 : Math.sin(elapsed * 3) * 0.03);
    this.core.position.copy(at).setY(hover);
    this.light.position.copy(this.core.position);
    this.light.scale.setScalar(0.95 + Math.sin(elapsed * 4) * 0.06);
    this.trail.forEach((sprite, i) => {
      const back = this.s - (i + 1) * 0.075;
      sprite.visible = back > 0;
      sprite.position.copy(walk(Math.max(0, back))).setY(hover);
    });
    this.guides.forEach((dot, i) => {
      const ahead = this.s + 0.35 + i * 0.24 - (this.stage.calm ? 0 : (elapsed * 0.3) % 0.24);
      dot.visible = !this.isDone && ahead < PATH_LENGTH;
      dot.position.copy(walk(Math.min(PATH_LENGTH, ahead))).setY(0.03);
    });
    this.ringAge += delta;
    const swell = Math.max(0, 1 - this.ringAge / 0.8);
    this.ring.scale.setScalar(1.28 * (1 + Math.sin(swell * Math.PI) * 0.045));
    if (before < PATH_LENGTH && this.s >= PATH_LENGTH) this.isAuto = false;
  }
}

// =============================================================================
// 七夕。短冊を笹に結ぶたびに、星がともる
// =============================================================================

const HANG_AT = [2, 5, 1, 4, 3] as const;

class Tanabata extends FestivalScene {
  private readonly strips: Array<{ object: THREE.Group; to: THREE.Vector3; age: number; isHung: boolean; star: THREE.Sprite }> = [];
  private readonly bamboo: THREE.Group;
  private readonly tips: THREE.Vector3[];
  private readonly river: THREE.Points[];
  private riverLight = 0;

  constructor(container: HTMLElement, events: FestivalEvents) {
    super(container, 'night', events, [0, 1.7, 10], 1.25);
    this.shine('#dfe8ff', 11, [0.6, 3.4, 3.6]);
    this.stage.root.position.y = -1.35;
    this.addStars(60, '#cfdcff', 0.045);
    const ground = this.add(b => drawIslet(b, 'summer'), false);
    ground.scale.setScalar(1.35);
    let tips: Array<[number, number, number]> = [];
    this.bamboo = this.add(b => {
      tips = drawBamboo(b, 1.75);
    });
    this.bamboo.scale.setScalar(1.55);
    this.tips = tips.map(tip => new THREE.Vector3(...tip).multiplyScalar(1.55));
    // 天の川。斜めに流れる帯に、細かな星を集める
    this.river = [['#fdf3da', 0.045, 620, 0.55], ['#b9ccff', 0.07, 170, 0.8], ['#ffd9e6', 0.05, 180, 0.62]].map(([color, size, count, width]) =>
      this.addStars(count as number, color as string, size as number, () => {
        const along = (this.random() - 0.5) * 11;
        const across = (this.random() + this.random() + this.random() - 1.5) * (width as number) * 1.3;
        return new THREE.Vector3(along * 0.62 - across * 0.75, 3.1 + along * 0.75 + across * 0.62, -4.5 - this.random());
      })
    );
    this.river.forEach(points => ((points.material as THREE.PointsMaterial).opacity = 0));
  }

  /** choice は短冊の色 */
  help(choice = this.strips.length) {
    if (this.strips.length >= TANZAKU.length) return;
    const index = this.strips.length;
    const color = TANZAKU[choice % TANZAKU.length] as string;
    const object = this.add(b => {
      b.limb([0, 0, 0], [0, -0.12, 0], 0.008, 0.008, '#ffffff', { ground: true });
      b.box(0.17, 0.52, 0.014, color, { at: [0, -0.37, 0], ground: true });
      // 願いごとの筆の跡
      [0.13, 0.03, -0.07, -0.16].forEach((y, i) => b.box(0.05 + (i % 2) * 0.03, 0.02, 0.016, choice === 3 ? '#4a4654' : '#fdfaf3', { at: [0, -0.37 + y, 0.002], ground: true }));
    });
    const star = createGlow('#fff1b0');
    const angle = Math.PI * (0.16 + index * 0.17);
    star.position.set(Math.cos(angle) * 1.75, 2.75 + Math.sin(angle) * 1.0, -1.5);
    star.scale.setScalar(0);
    this.stage.root.add(star);
    const to = (this.tips[HANG_AT[index] as number] as THREE.Vector3).clone();
    this.strips.push({ object, to, age: 0, isHung: false, star });
  }

  down() {
    this.help();
  }

  protected update(elapsed: number, delta: number) {
    this.bamboo.rotation.z = this.stage.calm ? 0 : Math.sin(elapsed * 0.8) * 0.016;
    this.strips.forEach((strip, i) => {
      strip.age += delta;
      const t = clamp(strip.age / 0.85, 0, 1);
      const ease = 1 - (1 - t) ** 3;
      const { object, to, star } = strip;
      object.position.set(lerp((i - 2) * 0.42, to.x, ease), lerp(-1.6, to.y, ease) + Math.sin(ease * Math.PI) * 0.25, lerp(1.6, to.z + 0.03, ease));
      const after = strip.age - 0.85;
      object.rotation.set(0, (1 - ease) * 3, after > 0 && !this.stage.calm ? Math.sin(after * 5) * 0.3 * Math.exp(-after * 1.1) + Math.sin(elapsed * 1.4 + i) * 0.05 : 0);
      if (t === 1 && !strip.isHung) {
        strip.isHung = true;
        this.events.onSound('hang', i + 1);
        this.events.onStep(i + 1);
      }
      const lit = clamp(after / 0.5, 0, 1);
      star.scale.setScalar(lit * (0.6 + Math.sin(elapsed * 2.6 + i * 2) * 0.08) + Math.sin(lit * Math.PI) * 0.7);
    });
    const isAll = this.strips.length === TANZAKU.length && this.strips.every(({ isHung }) => isHung);
    if (isAll) this.riverLight = Math.min(1, this.riverLight + delta / 1.8);
    this.river.forEach((points, i) => ((points.material as THREE.PointsMaterial).opacity = this.riverLight * (0.85 + Math.sin(elapsed * 1.7 + i * 2) * 0.13)));
    if (this.riverLight > 0.35) this.finish();
  }
}

// =============================================================================
// 十五夜。雲を払って、月を迎える
// =============================================================================

const MOON_AT = new THREE.Vector3(0, 1.75, -2.4);
const CLOUD_Z = -1;

class Jugoya extends FestivalScene {
  private readonly clouds: Array<{ object: THREE.Group; material: THREE.MeshBasicMaterial; speed: THREE.Vector2; home: THREE.Vector3; isGone: boolean }>;
  private readonly glow = createGlow('#ffe9a8');
  private readonly plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -CLOUD_Z);
  private lastSound = 0;
  private light = 0.15;

  constructor(container: HTMLElement, events: FestivalEvents) {
    super(container, 'night', events, [0, 1.1, 10], 1.35);
    const { stage } = this;
    this.shine('#fff0c8', 10, [0.3, 2.2, 3]);
    stage.root.position.y = -0.9;
    this.addStars(80, '#e8edff', 0.045);
    const moon = new THREE.Mesh(new THREE.CircleGeometry(1.32, 64), new THREE.MeshBasicMaterial({ color: '#ffefb8' }));
    moon.position.copy(MOON_AT);
    // 月の模様。餅をつく兎に見立てられてきたあたり
    const shade = new THREE.MeshBasicMaterial({ color: '#f1d68c' });
    [[-0.32, 0.32, 0.36, 0.28], [0.1, 0.12, 0.34, 0.4], [-0.5, 0.75, 0.1, 0.3], [-0.24, 0.8, 0.1, 0.3], [0.42, -0.35, 0.32, 0.24], [0.68, 0.28, 0.17, 0.13], [-0.42, -0.5, 0.24, 0.15]].forEach(([x, y, w, h]) => {
      const spot = new THREE.Mesh(new THREE.CircleGeometry(1, 28), shade);
      spot.scale.set(w as number, h as number, 1);
      spot.position.set(MOON_AT.x + (x as number), MOON_AT.y + (y as number), MOON_AT.z + 0.01);
      stage.root.add(spot);
    });
    this.glow.position.copy(MOON_AT).setZ(MOON_AT.z - 1.6);
    stage.root.add(moon, this.glow);

    // 縁側に、団子と芒
    this.add(b => {
      b.box(17, 0.14, 1.5, '#b98a58', { at: [0, -0.1, 0.5], ground: true });
      [-0.1, 0.25, 0.6, 0.95].forEach(z => b.box(17, 0.01, 0.018, '#8f6740', { at: [0, -0.025, z], ground: true }));
      b.box(17, 0.3, 0.1, '#8f6740', { at: [0, -0.3, 1.2], ground: true });
      b.cylinder(0.13, 0.19, 0.42, '#5f7fa8', { at: [-1.15, 0.19, 0.4] }, 18);
      [2.7, 1.9, 1.2, 0.5, 3.4].forEach((angle, i) => drawPampas(b, -1.15 + (i - 2) * 0.03, 0.4, 1.25 + (i % 3) * 0.2, angle));
    });
    const dango = this.add(drawDango);
    dango.position.set(0.72, -0.03, 0.45);
    dango.scale.setScalar(1.15);

    const puffs: Array<[number, number, number]> = [[-0.62, 0, 0.3], [-0.26, 0.17, 0.42], [0.2, 0.22, 0.46], [0.62, 0.03, 0.34], [0.02, -0.06, 0.42]];
    const shape = new THREE.SphereGeometry(1, 20, 14);
    this.clouds = [[-0.65, 2.3, 1.15], [0.6, 1.95, 1.2], [-0.3, 1.3, 1.25], [0.75, 1.05, 1.0], [-0.95, 1.75, 0.9]].map(([x, y, scale], i) => {
      const object = new THREE.Group();
      const material = new THREE.MeshBasicMaterial({ color: ['#6f80b4', '#8291c2', '#7888bb'][i % 3], transparent: true, opacity: 0.97 });
      puffs.forEach(([px, py, r]) => {
        const puff = new THREE.Mesh(shape, material);
        puff.position.set(px, py, 0);
        puff.scale.set(r * 1.2, r * 0.82, r * 0.2);
        object.add(puff);
      });
      object.scale.setScalar(scale as number);
      object.position.set(x as number, y as number, CLOUD_Z + i * 0.05);
      stage.root.add(object);
      return { object, material, speed: new THREE.Vector2(), home: object.position.clone(), isGone: false };
    });
  }

  move(x: number, y: number, movedX: number, movedY: number) {
    const finger = this.locate(x, y, this.plane);
    if (!finger || this.isDone) return;
    finger.sub(this.stage.root.position);
    const { ray } = this.aim(x - movedX, y - movedY);
    const from = ray.intersectPlane(this.plane, new THREE.Vector3());
    if (!from) return;
    const push = new THREE.Vector2(finger.x - from.x, finger.y - (from.y - this.stage.root.position.y));
    this.clouds.forEach(({ object, speed }) => {
      const near = 1 - smoothstep(Math.hypot((object.position.x - finger.x) * 0.75, object.position.y - finger.y), 0.35, 1.15);
      speed.addScaledVector(push, near * 3.4);
    });
    if (performance.now() - this.lastSound > 280 && push.length() > 0.03) {
      this.lastSound = performance.now();
      this.events.onSound('wind', clamp(push.length() * 3, 0, 1));
    }
  }

  help() {
    this.events.onSound('wind', 1);
    this.clouds.forEach(({ home, speed }, i) => speed.set((home.x >= 0 ? 1 : -1) * (3 + i * 0.3), 0.35));
  }

  protected update(elapsed: number, delta: number) {
    let gone = 0;
    this.clouds.forEach((cloud, i) => {
      const { object, material, speed, home } = cloud;
      const distance = Math.hypot(object.position.x - MOON_AT.x, object.position.y - MOON_AT.y);
      if (!cloud.isGone && distance > 1.75) {
        cloud.isGone = true;
        this.events.onStep(this.clouds.filter(item => item.isGone).length);
      }
      if (cloud.isGone) {
        // 月から外れた雲は、そのまま流れて薄れる
        gone += 1;
        speed.x += (object.position.x >= 0 ? 1 : -1) * delta * 0.9;
        material.opacity = Math.max(0, material.opacity - delta * 0.55);
        object.visible = material.opacity > 0;
      } else if (!this.stage.calm) object.position.y = object.position.y + Math.cos(elapsed * 0.7 + i) * 0.0009 + (home.y - object.position.y) * delta * 0.05;
      object.position.x += speed.x * delta;
      object.position.y += speed.y * delta;
      speed.multiplyScalar(Math.exp(-delta * 1.7));
    });
    const target = 0.2 + (gone / this.clouds.length) * 0.8;
    this.light += (target - this.light) * Math.min(1, delta * 2);
    this.glow.scale.setScalar(5 + this.light * 3.4 + Math.sin(elapsed * 1.2) * 0.1);
    this.glow.material.opacity = this.light * 0.62;
    if (gone === this.clouds.length) this.finish();
  }
}

// =============================================================================
// 大晦日。薪をくべて火を大きくする
// =============================================================================

export const FIRE_LOGS = 5;
const SPARKS = 70;

class Omisoka extends FestivalScene {
  private readonly logs: Array<{ object: THREE.Group; age: number; to: THREE.Vector3; turn: number }> = [];
  private readonly flames: Array<{ mesh: THREE.Mesh; seed: number; size: number }> = [];
  private readonly glow = createGlow('#ff9a3c');
  private readonly sparks: THREE.InstancedMesh;
  private readonly seeds: number[][];
  private readonly warmth: THREE.PointLight;
  private heat = 0.3;
  private target = 0.3;
  private gust = 0;

  constructor(container: HTMLElement, events: FestivalEvents) {
    super(container, 'night', events, [0, 4.2, 10], 1.25);
    const { stage } = this;
    this.warmth = this.shine('#ff9a48', 6, [0, 1.3, 1.1]);
    stage.root.position.y = -0.75;
    this.addStars(90);
    const ground = this.add(b => drawIslet(b, 'snow'), false);
    ground.scale.setScalar(1.95);
    const pyre = this.add(drawPyre);
    pyre.scale.setScalar(1.5);
    [['torii-1', 0, -1.45, 1.2], ['pine-1', -1.4, -0.75, 0.95], ['cedar-1', 1.4, -0.8, 0.95]].forEach(([id, x, z, scale]) => {
      const object = stage.createObject(buildPart(id as 'torii-1' | 'pine-1' | 'cedar-1', 'winter'));
      object.position.set(x as number, 0, z as number);
      object.scale.setScalar(scale as number);
      stage.root.add(object);
    });

    const shape = new THREE.ConeGeometry(0.5, 1, 9, 5);
    // 根元はふくらみ、先は細くなる炎の形
    const position = shape.getAttribute('position');
    for (let i = 0; i < position.count; i += 1) {
      const t = position.getY(i) + 0.5;
      const swell = 0.62 + Math.sin(t * 2.6) * 0.5;
      position.setXYZ(i, position.getX(i) * swell, t, position.getZ(i) * swell);
    }
    [['#ee5a22', 0.58, 1.12, 5, 0.25], ['#ff9326', 0.46, 0.98, 5, 0.19], ['#ffcf55', 0.33, 0.8, 4, 0.13], ['#fff3c4', 0.2, 0.52, 3, 0.07]].forEach(([color, width, height, count, reach], layer) => {
      for (let i = 0; i < (count as number); i += 1) {
        const mesh = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ color: color as string }));
        const a = (i / (count as number)) * Math.PI * 2 + layer;
        mesh.position.set(Math.cos(a) * (reach as number), 0.42, Math.sin(a) * (reach as number) * 0.7 + layer * 0.17);
        mesh.userData.base = [width, height];
        stage.root.add(mesh);
        this.flames.push({ mesh, seed: i * 1.9 + layer * 0.8, size: 0.75 + ((i * 0.37) % 1) * 0.5 });
      }
    });
    this.glow.position.set(0, 1.1, 0.2);
    // 地面で切れて見えないよう、すべての上に重ねる
    this.glow.material.depthTest = false;
    this.sparks = new THREE.InstancedMesh(new THREE.CircleGeometry(0.026, 6), createLight('#ffc25a'), SPARKS);
    this.sparks.frustumCulled = false;
    this.seeds = Array.from({ length: SPARKS }, () => [this.random(), this.random(), this.random()]);
    stage.root.add(this.glow, this.sparks);
  }

  down() {
    this.help();
  }

  help() {
    const index = this.logs.length;
    if (index >= FIRE_LOGS) return;
    const turn = index * 1.25 + 0.3;
    const object = this.add(b => {
      b.limb([-0.42, 0, 0], [0.42, 0, 0], 0.075, 0.07, index % 2 ? '#7a553c' : '#8f6646');
      [-1, 1].forEach(s => b.cylinder(0.062, 0.062, 0.01, '#e0bd8c', { at: [s * 0.425, 0, 0], turn: [0, 0, Math.PI / 2], ground: true }, 12));
    });
    this.logs.push({ object, age: 0, turn, to: new THREE.Vector3(Math.cos(turn) * 0.1, 0.46 + index * 0.05, Math.sin(turn) * 0.1 + 0.1) });
  }

  protected update(elapsed: number, delta: number) {
    this.logs.forEach((log, i) => {
      const wasFalling = log.age < 0.6;
      log.age += delta;
      const t = clamp(log.age / 0.6, 0, 1);
      log.object.position.set(lerp((i % 2 ? 1 : -1) * 1.5, log.to.x, t), lerp(0.2, log.to.y, t) + Math.sin(t * Math.PI) * 0.85, lerp(1.7, log.to.z, t));
      log.object.rotation.set(0, log.turn, (1 - t) * 4);
      if (wasFalling && t === 1) {
        this.gust = 1;
        this.target = 0.3 + ((i + 1) / FIRE_LOGS) * 0.7;
        this.events.onSound('fire', this.target);
        this.events.onStep(i + 1);
      }
    });
    this.gust = Math.max(0, this.gust - delta * 0.55);
    this.heat += (this.target - this.heat) * Math.min(1, delta * 2.4);
    const speed = this.stage.calm ? 0.25 : 1;
    this.flames.forEach(({ mesh, seed, size }) => {
      const [width, height] = mesh.userData.base as [number, number];
      const lick = 1 + Math.sin(elapsed * 7 * speed + seed * 3) * 0.13 + Math.sin(elapsed * 11.3 * speed + seed * 5) * 0.08 + this.gust * 0.22;
      const heat = 0.42 + this.heat * 0.95;
      mesh.scale.set(width * heat * size, height * heat * lick * size * 1.35, width * heat * size);
      mesh.rotation.set(0, seed, Math.sin(elapsed * 3.4 * speed + seed * 2) * 0.11);
    });
    this.glow.scale.setScalar(2.6 + this.heat * 3 + Math.sin(elapsed * 6) * 0.12);
    this.glow.material.opacity = 0.2 + this.heat * 0.36;
    this.warmth.intensity = 2 + this.heat * 7 + Math.sin(elapsed * 9 * speed) * 0.7;

    const matrix = new THREE.Matrix4();
    const shown = this.stage.calm ? 0 : Math.round(SPARKS * (0.15 + this.heat * 0.45 + this.gust * 0.4));
    this.seeds.forEach(([a, b, c], i) => {
      const t = ((a as number) + elapsed * (0.22 + (b as number) * 0.24)) % 1;
      const drift = (c as number) * 6.28 + t * 2.5;
      matrix.makeScale(1 - t, 1 - t, 1);
      matrix.setPosition(Math.cos(drift) * (0.16 + t * 0.85), 0.8 + t * 3.6, 0.45 + Math.sin(drift) * 0.3);
      if (i >= shown) matrix.makeScale(0, 0, 0);
      this.sparks.setMatrixAt(i, matrix);
    });
    this.sparks.instanceMatrix.needsUpdate = true;
    if (this.logs.length === FIRE_LOGS && (this.logs[FIRE_LOGS - 1] as { age: number }).age > 2.4) this.finish();
  }

  dispose() {
    this.sparks.dispose();
    super.dispose();
  }
}

// =============================================================================
// 誕生日。生まれた候の小島を、ひと月にひとつ、十二の灯で照らす
// =============================================================================

export const BIRTH_LAMPS = 12;

/** 満ち欠けを描いた月 */
const createMoon = (phase: number): THREE.Sprite => {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const context = canvas.getContext('2d') as CanvasRenderingContext2D;
  const edge = Math.cos(phase * Math.PI * 2);
  const isWaxing = phase < 0.5;
  context.translate(64, 64);
  context.rotate(0.4);
  context.fillStyle = 'rgba(255,246,214,0.13)';
  context.beginPath();
  context.arc(0, 0, 54, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = '#fff3cf';
  context.beginPath();
  context.arc(0, 0, 54, -Math.PI / 2, Math.PI / 2, !isWaxing);
  // 欠けぎわは、横につぶれた半円
  context.ellipse(0, 0, Math.abs(edge) * 54, 54, 0, Math.PI / 2, -Math.PI / 2, isWaxing === (edge > 0));
  context.fill();
  return new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false }));
};

interface Lamp {
  group: THREE.Group;
  dark: THREE.Group;
  lit: THREE.Group;
  halo: THREE.Sprite;
  home: THREE.Vector3;
  /** ともってからの秒。まだなら null */
  age: number | null;
}

class Birthday extends FestivalScene {
  private readonly lamps: Lamp[];
  private readonly islet: THREE.Group;
  private readonly warmth: THREE.PointLight;
  private light = 0;
  private doneAge = 0;

  constructor(container: HTMLElement, events: FestivalEvents, { kou, moon }: BirthView) {
    super(container, 'night', events, [0, 5.4, 10], 1.32);
    const { stage } = this;
    this.addStars(110);
    const orb = createMoon(moon);
    orb.position.set(-1.7, 0.35, -5);
    orb.scale.setScalar(0.95);
    stage.root.add(orb);
    this.islet = stage.createObject(buildSign(`sign-${kou}`));
    this.islet.scale.setScalar(1.12);
    this.islet.rotation.y = 0.2;
    stage.root.add(this.islet);
    this.warmth = this.shine('#ffc27a', 0, [0, 2.1, 1.9]);
    // 手前から、時計回りに
    this.lamps = Array.from({ length: BIRTH_LAMPS }, (_, i) => {
      const a = Math.PI / 2 + ((i + 0.5) / BIRTH_LAMPS) * Math.PI * 2;
      const home = new THREE.Vector3(Math.cos(a) * 1.6, -0.28 + Math.sin(a) * -0.12, Math.sin(a) * 1.62);
      const group = new THREE.Group();
      const [dark, lit] = [false, true].map(isLit => {
        const object = this.add(b => drawAndon(b, isLit), false);
        group.add(object);
        return object;
      }) as [THREE.Group, THREE.Group];
      lit.visible = false;
      const halo = createGlow('#ffb35c');
      halo.position.set(0, 0.25, 0);
      halo.scale.setScalar(0);
      group.add(halo);
      group.position.copy(home);
      group.rotation.y = -a + Math.PI / 2;
      stage.root.add(group);
      return { group, dark, lit, halo, home, age: null };
    });
  }

  private kindle(lamp: Lamp) {
    lamp.age = 0;
    lamp.dark.visible = false;
    lamp.lit.visible = true;
    const count = this.lamps.filter(({ age }) => age !== null).length;
    this.events.onSound('light', count);
    this.events.onStep(count);
  }

  down(x: number, y: number) {
    this.touch(x, y, 0.6);
  }

  move(x: number, y: number) {
    this.touch(x, y, 0.32);
  }

  /** 指の近くの灯をともす */
  private touch(x: number, y: number, reach: number) {
    const { ray } = this.aim(x, y);
    const near = this.lamps
      .filter(({ age }) => age === null)
      .map(lamp => ({ lamp, distance: ray.distanceToPoint(lamp.home.clone().setY(lamp.home.y + 0.22)) }))
      .sort((a, b) => a.distance - b.distance)[0];
    if (near && near.distance < reach) this.kindle(near.lamp);
  }

  help() {
    const next = this.lamps.find(({ age }) => age === null);
    if (next) this.kindle(next);
  }

  protected update(elapsed: number, delta: number) {
    const { calm } = this.stage;
    const count = this.lamps.filter(({ age }) => age !== null).length;
    this.light += (count / BIRTH_LAMPS - this.light) * Math.min(1, delta * 2.6);
    this.warmth.intensity = this.light * 15;
    this.lamps.forEach((lamp, i) => {
      if (lamp.age !== null) lamp.age += delta;
      const age = lamp.age ?? 0;
      const pop = calm || age > 0.5 ? 1 : 1 + Math.sin(Math.min(1, age / 0.5) * Math.PI) * 0.26;
      lamp.group.scale.setScalar(1.08 * pop);
      lamp.halo.scale.setScalar(lamp.age === null ? 0 : Math.min(1, age * 3) * (1.15 + (calm ? 0 : Math.sin(elapsed * 2.3 + i * 1.7) * 0.07)));
      lamp.group.position.y = lamp.home.y + (calm ? 0 : Math.sin(elapsed * 0.9 + i * 0.9) * 0.035) + (this.isDone && !calm ? smoothstep(this.doneAge - i * 0.06, 0, 2.6) * 0.5 : 0);
    });
    if (!calm) this.islet.position.y = Math.sin(elapsed * 0.6) * 0.025;
    if (this.isDone) this.doneAge += delta;
    else if (this.lamps.every(({ age }) => age !== null && age > 0.7)) {
      this.stage.setAtmosphere('night', 'summer', LUCK);
      this.finish();
    }
  }
}

/** 夏越だけは、いまの空の下で行う。ほかは夜の行事 */
export const createFestivalScene = (id: StagedFestival, container: HTMLElement, sky: Sky, events: FestivalEvents, birth: BirthView = { kou: 0, moon: 0.5 }): FestivalScene => {
  switch (id) {
    case 'birthday':
      return new Birthday(container, events, birth);
    case 'setsubun':
      return new Setsubun(container, events);
    case 'nagoshi':
      return new Nagoshi(container, sky, events);
    case 'tanabata':
      return new Tanabata(container, events);
    case 'jugoya':
      return new Jugoya(container, events);
    case 'omisoka':
      return new Omisoka(container, events);
  }
};
