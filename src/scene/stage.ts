import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { PartId, Season, Sky } from '../types';
import { Pacer } from '../utils/pace';
import { Drift, SEASON_DRIFT } from './air';
import { ModelBuilder } from './modelBuilder';
import { buildPart } from './models';
import { createRandom } from './noise';
import { buildIslet } from './terrain';

/** 画面の部品で隠れる幅。島が見える範囲の中央に来るようにずらす */
export interface Inset {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

interface SkyLight {
  hemiSky: string;
  hemiGround: string;
  hemi: number;
  sun: string;
  sunPower: number;
  sunFrom: [number, number, number];
  cloud: string;
  /** 灯りの強さ (0〜1) */
  lamp: number;
}

const LIGHTS: Record<Sky, SkyLight> = {
  dawn: { hemiSky: '#fff0f0', hemiGround: '#a7a3b8', hemi: 1.45, sun: '#ffdcc4', sunPower: 1.9, sunFrom: [9, 7, 5], cloud: '#fff3ee', lamp: 0.25 },
  day: { hemiSky: '#f2faff', hemiGround: '#b9bf9c', hemi: 1.4, sun: '#fff1d6', sunPower: 2.05, sunFrom: [6, 12, 7], cloud: '#ffffff', lamp: 0 },
  dusk: { hemiSky: '#ffd6cf', hemiGround: '#7d6a90', hemi: 1.25, sun: '#ffa56a', sunPower: 2.1, sunFrom: [-9, 6, 6], cloud: '#ffe4d6', lamp: 0.75 },
  night: { hemiSky: '#8ea6e6', hemiGround: '#2b3560', hemi: 0.85, sun: '#a9beff', sunPower: 0.85, sunFrom: [-5, 11, 4], cloud: '#8496cc', lamp: 1 },
};

/** 社の中。空の光は弱く、床板の照り返しと灯りで暖かくする */
const INDOOR: Record<Sky, SkyLight> = {
  dawn: { hemiSky: '#fbeef0', hemiGround: '#b08a78', hemi: 1.3, sun: '#ffd9c0', sunPower: 1.25, sunFrom: [4, 10, 7], cloud: '#ffffff', lamp: 0.55 },
  day: { hemiSky: '#fbfaf6', hemiGround: '#b39878', hemi: 1.3, sun: '#fff3df', sunPower: 1.75, sunFrom: [4, 10, 7], cloud: '#ffffff', lamp: 0.2 },
  dusk: { hemiSky: '#ffdccb', hemiGround: '#8a6464', hemi: 1.15, sun: '#ffc09a', sunPower: 1.05, sunFrom: [4, 9, 7], cloud: '#ffffff', lamp: 0.85 },
  night: { hemiSky: '#a9a6da', hemiGround: '#5f4a55', hemi: 0.95, sun: '#ffd3ae', sunPower: 0.55, sunFrom: [3, 10, 7], cloud: '#ffffff', lamp: 1 },
};
/** 窓からの光に浮かぶ、細かなちり */
const DUST: Drift = { shape: 'round', colors: ['#fff3cf', '#ffe3a6'], count: 26, size: 0.011, fall: -0.03, wind: 0.05, isLight: true };

/** 最初にカメラのある向き */
const FRONT = Math.atan2(13, 9);

export const prefersReducedMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const createGradient = () => {
  const map = new THREE.DataTexture(new Uint8Array([40, 48, 60, 86, 176, 226, 246, 255]), 8, 1, THREE.RedFormat);
  // 段の境目をにじませ、水彩のような陰にする
  map.minFilter = THREE.LinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
};

const createGlowTexture = () => {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const context = canvas.getContext('2d') as CanvasRenderingContext2D;
  const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, 'rgba(255,186,96,1)');
  gradient.addColorStop(0.35, 'rgba(255,140,48,0.4)');
  gradient.addColorStop(1, 'rgba(255,110,30,0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
};

/** 手前に浮かぶ暦の小島まで寄れるように、視点の動く範囲を広げる幅 */
const KOYOMI_REACH = 2;

/** 分身を追うときの、視点の近さと、見る高さ */
export const FOLLOW_DISTANCE = 7.4;
const FOLLOW_NEAREST = 4.6;
const FOLLOW_HEIGHT = 0.42;

/** 開いたときに、分身のそばにいる長さと、そのあと島全体へ引く速さ */
const OPENING_SECONDS = 4;
const OPENING_PULL = 1.5;
/** 触られたときは待たせずに引く */
const PULL = 4.5;
/** 小島へは、ゆっくり渡る */
const VISIT_PULL = 2.6;

/** 分身を見る視点の方角。rise は見下ろす強さ */
export const toFollowDirection = (angle: number, rise = 0.42) => new THREE.Vector3(Math.sin(angle) * 0.93, rise, Math.cos(angle) * 0.93).normalize();

type Frame = (elapsed: number, delta: number) => void;

/** 光・空気・カメラ・描画の繰り返しをまとめた舞台。中身は使う側が root に入れる */
/** はじめの視点の向き */
const VIEW = new THREE.Vector3(9, 9.4, 13);
/** 小島を見る向き。奥の木まで入るよう、少し低くする */
const VISIT_RISE = 0.52;
const VIEW_ABOVE = new THREE.Vector3(9, 14, 13);

export class Stage {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(24, 1, 0.5, 200);
  readonly root = new THREE.Group();
  readonly renderer: THREE.WebGLRenderer;
  readonly controls: OrbitControls;
  readonly solid = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: createGradient() });
  readonly glow = new THREE.MeshBasicMaterial({ vertexColors: true });
  readonly calm = prefersReducedMotion();

  private readonly hemi = new THREE.HemisphereLight();
  private readonly sun = new THREE.DirectionalLight();
  private readonly glowMap = createGlowTexture();
  private readonly halo = new THREE.SpriteMaterial({ map: this.glowMap, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
  // 地面の灯りは加算せずに重ねる。青い夜の地面でも白くならず、暖かい色が残る
  private readonly pool = new THREE.MeshBasicMaterial({ map: this.glowMap, depthWrite: false, transparent: true });
  private readonly cloudMaterial = new THREE.MeshLambertMaterial();
  private readonly clouds = new THREE.Group();
  /** 遠くに浮かぶ小島 */
  private readonly islets = new THREE.Group();
  /** 鳥居の小島は、氏神さまを決めると、その社の小島に替わる */
  private hasUjigami = false;
  private season: Season = 'spring';
  private drift: { mesh: THREE.InstancedMesh; look: Drift; seeds: number[][] } | null = null;
  private readonly frames = new Set<Frame>();
  private readonly observer: ResizeObserver;
  private readonly clock = new THREE.Clock();
  private frameId = 0;
  /** 電池を食わないよう、毎秒およそ40回までに抑える */
  private readonly pacer = new Pacer(22);
  private elapsed = 0;
  private inset: Inset = { top: 0, bottom: 0, left: 0, right: 0 };
  private readonly shift = new THREE.Vector2();
  private fitRadius = 3;
  private userMoved = false;
  private fitDistance = 20;
  private nearest = 5;
  /** 寄ったまま追いかける相手 */
  private followed: { object: THREE.Object3D; last: THREE.Vector3 } | null = null;
  /** 渡っている小島。視点の動く範囲と影を、そちらへ移す */
  private visiting: { center: THREE.Vector3; reach: number } | null = null;
  /** 島の手前にあるものを、どこまで消したか (0〜1) */
  private cut = 0;
  private cutAt = 0;
  private sunFrom: [number, number, number] = [6, 12, 7];
  /** 社の中にいるときの、視点の動ける範囲 */
  private indoor: THREE.Box3 | null = null;
  private isPaused = false;
  /** 寄っていく先。着くか、触られるまで近づける */
  private goal: { target: THREE.Vector3; position: THREE.Vector3 } | null = null;
  private pull = PULL;
  /** 開いたときの場面の残り秒数。0 なら終わっている */
  private opening = 0;
  /** 開いたときの場面を、触って切り上げた時刻 */
  skippedAt = -Infinity;

  constructor(private readonly container: HTMLElement, interactive: boolean) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(this.pacer.getRatio(window.devicePixelRatio));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.03;
    this.scene.add(this.root, this.hemi, this.sun, this.sun.target, this.clouds, this.islets);

    this.camera.position.copy(VIEW);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.enabled = interactive;
    this.controls.minPolarAngle = 0.35;
    this.controls.maxPolarAngle = 1.35;
    this.controls.addEventListener('start', () => {
      if (this.opening > 0) {
        this.skippedAt = performance.now();
        this.endOpening();
        return;
      }
      this.userMoved = true;
      this.goal = null;
      this.controls.autoRotate = false;
    });
    this.controls.addEventListener('change', () => {
      const { target } = this.controls;
      if (this.indoor) {
        if (!this.goal) target.clamp(this.indoor.min, this.indoor.max);
        return;
      }
      if (this.visiting) {
        const { center, reach } = this.visiting;
        // 渡っていく途中は、行き先まで動けるようにしておく
        if (!this.goal) target.clamp(center.clone().subScalar(reach * 0.5), center.clone().addScalar(reach * 0.5));
        return;
      }
      if (this.goal) return;
      target.clamp(
        new THREE.Vector3(-this.fitRadius, 0, -this.fitRadius),
        new THREE.Vector3(this.fitRadius, 0.5, this.fitRadius + KOYOMI_REACH)
      );
    });
    // 操作しない背景では、ページのスクロールを妨げない
    if (!interactive) this.renderer.domElement.style.touchAction = 'auto';

    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(container);
    document.addEventListener('visibilitychange', this.handleVisibility);
    this.resize();
    this.loop();
  }

  onFrame(frame: Frame): () => void {
    this.frames.add(frame);
    return () => this.frames.delete(frame);
  }

  /** ほかの画面を重ねている間、描画を休む */
  setPaused(isPaused: boolean) {
    this.isPaused = isPaused;
  }

  /** 社の中の舞台にする。空のものを消し、視点を部屋の正面の側に限る */
  enterRoom(bounds: THREE.Box3, sky: Sky, season: Season) {
    this.indoor = bounds;
    this.islets.visible = false;
    this.clouds.visible = false;
    this.controls.enablePan = false;
    Object.assign(this.controls, { minAzimuthAngle: -0.62, maxAzimuthAngle: 1.12, minPolarAngle: 0.62, maxPolarAngle: 1.42 });
    this.setAtmosphere(sky, season, DUST, INDOOR[sky]);
  }

  /** 部屋の中の1点へ寄る。width と height は、見せたい範囲の半分 */
  lookAt(target: THREE.Vector3, angle: number, rise: number, width: number, height: number, isInstant = false) {
    const distance = this.measure(width, height);
    this.controls.minDistance = Math.min(distance, 3.2);
    this.controls.maxDistance = Math.max(distance * 1.15, this.controls.maxDistance);
    this.pull = VISIT_PULL;
    this.goal = {
      target: target.clone(),
      position: target.clone().add(new THREE.Vector3(Math.sin(angle) * Math.cos(rise), Math.sin(rise), Math.cos(angle) * Math.cos(rise)).multiplyScalar(distance))
    };
    this.userMoved = true;
    if (this.calm || isInstant) this.approach(1);
  }

  /** drift は、その時期に空から舞うもの。渡さなければ、季節のもの */
  setAtmosphere(sky: Sky, season: Season, drift: Drift = SEASON_DRIFT[season], light: SkyLight = LIGHTS[sky]) {
    this.hemi.color.set(light.hemiSky);
    this.hemi.groundColor.set(light.hemiGround);
    this.hemi.intensity = light.hemi;
    this.sun.color.set(light.sun);
    this.sun.intensity = light.sunPower;
    this.sunFrom = light.sunFrom;
    this.aimSun();
    this.cloudMaterial.color.set(light.cloud);
    this.glow.color.setScalar(0.82 + light.lamp * 0.5);
    this.halo.opacity = light.lamp * 0.5;
    this.pool.opacity = light.lamp * 0.62;
    this.halo.visible = light.lamp > 0;
    this.pool.visible = light.lamp > 0;
    this.buildDrift(drift, sky);
    if (season !== this.season) {
      this.season = season;
      if (this.islets.children.length) this.buildIslets(this.fitRadius);
    }
  }

  /** 島の半径に合わせて引き、隠れない範囲の中央に置く。isEased なら、向きを変えずにゆっくり収め直す */
  fit(radius: number, inset: Inset, isEased = false) {
    const changed = radius !== this.fitRadius;
    this.fitRadius = radius;
    this.inset = inset;
    if (changed) this.userMoved = false;
    this.buildClouds(radius);
    if (changed || !this.islets.children.length) this.buildIslets(radius);

    this.aimSun();
    const { x, y } = this.shift;
    this.resize();
    if (!isEased || changed || this.calm) return;
    this.shift.set(x, y);
    this.applyShift();
    if (this.followed || this.visiting) return;
    const direction = this.camera.position.clone().sub(this.controls.target).normalize();
    this.opening = 0;
    this.pull = PULL;
    this.goal = { target: new THREE.Vector3(), position: direction.multiplyScalar(this.fitDistance) };
    this.userMoved = false;
  }

  /** 隠れない範囲の中央と、画面の中央とのずれ */
  private getShift(): THREE.Vector2 {
    const { top, bottom, left, right } = this.inset;
    return new THREE.Vector2((right - left) / 2, (bottom - top) / 2);
  }

  private applyShift() {
    const { clientWidth: width, clientHeight: height } = this.container;
    this.camera.setViewOffset(width, height, this.shift.x, this.shift.y, width, height);
  }

  /** 影の落ちる範囲を、境内か、渡っている小島に合わせる */
  private aimSun() {
    const { camera } = this.sun.shadow;
    const center = this.visiting?.center ?? new THREE.Vector3();
    const reach = this.visiting ? this.visiting.reach * 1.5 : this.fitRadius * 1.5 + 1;
    Object.assign(camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 0.5, far: 60 });
    camera.updateProjectionMatrix();
    this.sun.target.position.copy(center);
    this.sun.position.set(...this.sunFrom).add(center);
  }

  /** 小島へ渡る。reach は見せたい範囲の半径、angle は見る方角 */
  visit(center: THREE.Vector3, reach: number, angle: number) {
    this.opening = 0;
    this.pull = VISIT_PULL;
    this.followed = null;
    this.visiting = { center: center.clone(), reach };
    this.aimSun();
    const target = center.clone().add(new THREE.Vector3(0, reach * 0.22, 0));
    const distance = this.measure(reach * 1.12, reach * 1.02);
    this.controls.minDistance = Math.min(this.controls.minDistance, distance * 0.45);
    this.goal = { target, position: target.clone().addScaledVector(new THREE.Vector3(Math.sin(angle), VISIT_RISE, Math.cos(angle)).normalize(), distance) };
    this.userMoved = true;
    if (this.calm) this.approach(1);
  }

  /** 着くころに、島と視点の間に入る境内やほかの島を、手前から消す */
  private cutFront(delta: number) {
    const isNear = this.visiting && (!this.goal || this.camera.position.distanceTo(this.goal.position) < this.visiting.reach * 1.6);
    if (!isNear && this.cut === 0) return;
    this.cut += ((isNear ? 1 : 0) - this.cut) * (this.calm ? 1 : 1 - Math.exp(-delta * 5));
    if (!isNear && this.cut < 0.01) this.cut = 0;
    if (this.visiting) this.cutAt = this.camera.position.distanceTo(this.visiting.center) - this.visiting.reach * 1.25;
    this.camera.near = THREE.MathUtils.lerp(0.5, Math.max(0.5, this.cutAt), this.cut);
    this.camera.updateProjectionMatrix();
  }

  /** その幅と高さが、隠れない範囲に収まる距離 */
  private measure(needWidth: number, needHeight: number): number {
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    const { top, bottom, left, right } = this.inset;
    const half = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    return Math.max((needWidth * height) / (Math.max(120, width - left - right) * half), (needHeight * height) / (Math.max(120, height - top - bottom) * half));
  }

  /** 主役だけを見せる場面で、遠くの小島を消す */
  hideIslets() {
    this.islets.visible = false;
  }

  /** 品を1つだけ見せる場面で、雲も小島も出さない */
  hideSurroundings() {
    this.hideIslets();
    this.clouds.visible = false;
  }

  setUjigami(isChosen: boolean) {
    this.hasUjigami = isChosen;
    this.islets.children.forEach(islet => {
      if (islet.userData.partId === 'torii-1') islet.visible = !isChosen;
    });
  }

  /** 動くものに寄り、そのまま追いかける。向きと距離は、見る人が変えられる */
  follow(object: THREE.Object3D) {
    this.opening = 0;
    this.pull = PULL;
    this.followed = { object, last: object.position.clone() };
    this.controls.minDistance = Math.min(this.controls.minDistance, FOLLOW_NEAREST);
    const target = object.position.clone().setY(FOLLOW_HEIGHT);
    // いまの向きのまま近づき、低い視点に下りる
    const direction = this.camera.position.clone().sub(this.controls.target).setY(0).normalize().multiplyScalar(0.93).setY(0.42);
    this.goal = { target, position: target.clone().addScaledVector(direction.normalize(), FOLLOW_DISTANCE) };
    this.userMoved = true;
    if (this.calm) this.approach(1);
  }

  /** 開いたとき。分身のそばから始め、しばらくして島全体へ引く。direction は、分身から見たカメラの方角 */
  open(object: THREE.Object3D, direction: THREE.Vector3) {
    if (this.calm) return;
    this.follow(object);
    this.goal = null;
    this.controls.target.copy(object.position).setY(FOLLOW_HEIGHT);
    this.camera.position.copy(this.controls.target).addScaledVector(direction, FOLLOW_DISTANCE);
    this.opening = OPENING_SECONDS;
  }

  /** 開いたときの場面を切り上げる */
  endOpening(pull = PULL) {
    if (this.opening <= 0) return;
    this.focus(null);
    this.pull = pull;
  }

  private chase() {
    if (!this.followed) return;
    const { object, last } = this.followed;
    const moved = object.position.clone().sub(last).setY(0);
    last.copy(object.position);
    this.controls.target.add(moved);
    this.camera.position.add(moved);
    this.goal?.target.add(moved);
    this.goal?.position.add(moved);
  }

  /** その場所へ寄る。null なら島全体に戻る */
  focus(point: THREE.Vector3 | null) {
    this.opening = 0;
    this.pull = PULL;
    // 近さの限りは、引き終えてから戻す。先に戻すと、視点が跳ぶ
    this.followed = null;
    if (this.visiting) {
      this.visiting = null;
      this.pull = VISIT_PULL;
      this.aimSun();
    }
    const target = point ? point.clone().setY(Math.min(point.y, 0.5)) : new THREE.Vector3();
    // 寄るときは、手前の物に隠れないよう高めから見る
    const direction = point ? VIEW_ABOVE : VIEW;
    const distance = point ? Math.max(this.nearest, this.fitDistance * 0.42) : this.fitDistance;
    this.goal = { target, position: target.clone().addScaledVector(direction.clone().normalize(), distance) };
    this.userMoved = point !== null;
    if (this.calm) this.approach(1);
  }

  private approach(rate: number) {
    if (!this.goal) return;
    const { target, position } = this.goal;
    this.controls.target.lerp(target, rate);
    this.camera.position.lerp(position, rate);
    if (this.camera.position.distanceTo(position) < 0.02) this.goal = null;
  }

  /** 形を登録して、影と灯りつきの物として返す */
  createObject(builder: ModelBuilder, castShadow = true, lamps = true): THREE.Group {
    const group = new THREE.Group();
    const { solid, detail, glow } = builder.merge();
    [solid, detail].forEach(geometry => {
      if (!geometry) return;
      const mesh = new THREE.Mesh(geometry, this.solid);
      mesh.castShadow = castShadow && geometry === solid;
      mesh.receiveShadow = true;
      group.add(mesh);
    });
    if (glow) group.add(new THREE.Mesh(glow, this.glow));
    if (lamps) this.addLamps(group, builder.lights);
    return group;
  }

  private addLamps(group: THREE.Group, lights: THREE.Vector3[]) {
    lights.forEach(position => {
      const halo = new THREE.Sprite(this.halo);
      halo.position.copy(position);
      halo.scale.setScalar(1.1);
      halo.raycast = () => undefined;
      const pool = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), this.pool);
      pool.rotation.x = -Math.PI / 2;
      pool.position.set(position.x, 0.07, position.z);
      pool.raycast = () => undefined;
      group.add(halo, pool);
    });
  }

  /** 底の平らな、もくもくした雲 */
  private buildClouds(radius: number) {
    disposeObject(this.clouds);
    this.clouds.clear();
    const random = createRandom(42);
    const count = 9;
    for (let i = 0; i < count; i += 1) {
      const cloud = new THREE.Group();
      const puffs = 6 + Math.floor(random() * 4);
      for (let k = 0; k < puffs; k += 1) {
        const t = k / (puffs - 1) - 0.5;
        const size = (0.62 - Math.abs(t) * 0.7) * (0.75 + random() * 0.4);
        const puff = new THREE.Mesh(new THREE.SphereGeometry(size, 14, 10), this.cloudMaterial);
        puff.position.set(t * 2.4, size * 0.42, (random() - 0.5) * 0.7);
        puff.scale.y = 0.8;
        cloud.add(puff);
      }
      // 手前には置かず、画面の下の文字にかからないようにする
      const angle = FRONT + Math.PI * (0.42 + ((i + random() * 0.6) / count) * 1.16);
      const distance = radius * 1.3 + 1.8 + random() * 2.4;
      cloud.position.set(Math.cos(angle) * distance, -1.6 - random() * radius * 0.8, Math.sin(angle) * distance);
      cloud.scale.setScalar((0.5 + radius * 0.13) * (0.7 + random() * 0.5));
      cloud.rotation.y = random() * Math.PI;
      cloud.userData.home = cloud.position.x;
      cloud.userData.speed = 0.08 + random() * 0.08;
      this.clouds.add(cloud);
    }
  }

  private buildIslets(radius: number) {
    disposeObject(this.islets);
    this.islets.clear();
    const places: Array<[number, number, number, number, PartId]> = [
      [-1.75, 0.1, -1.15, 0.11, 'sakura-1'],
      [-0.1, 0.4, -2.0, 0.12, 'torii-1'],
      [-2.0, -0.75, 0.3, 0.1, 'pine-1'],
    ];
    places.forEach(([x, y, z, scale, partId], i) => {
      const islet = this.createObject(buildIslet(this.season), false);
      const part = this.createObject(buildPart(partId, this.season), false, false);
      part.scale.setScalar(1.35);
      islet.add(part);
      islet.position.set(x * radius, y * radius, z * radius);
      islet.scale.setScalar(scale * (radius + 1.2));
      islet.rotation.y = i * 2;
      islet.userData.height = y * radius;
      islet.userData.partId = partId;
      islet.visible = !(partId === 'torii-1' && this.hasUjigami);
      this.islets.add(islet);
    });
  }

  private buildDrift(look: Drift, sky: Sky) {
    if (this.drift) {
      this.scene.remove(this.drift.mesh);
      disposeObject(this.drift.mesh);
      (this.drift.mesh.material as THREE.Material).dispose();
      this.drift.mesh.dispose();
      this.drift = null;
    }
    if (this.calm) return;
    const { colors, count, size, shape } = look;
    const random = createRandom(9);
    const isRain = shape === 'rain';
    const geometry = isRain ? new THREE.PlaneGeometry(size * 0.12, size) : new THREE.CircleGeometry(size, 6).scale(shape === 'petal' ? 0.68 : shape === 'leaf' ? 0.55 : 1, 1, 1);
    const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, transparent: isRain, opacity: isRain ? 0.55 : 1 });
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    // 自分で光るもののほかは、夕方と夜の空の色に沈める
    const shade = new THREE.Color(look.isLight ? '#ffffff' : sky === 'night' ? '#b4c0e6' : sky === 'dusk' ? '#f3d2cc' : '#ffffff');
    for (let i = 0; i < count; i += 1) mesh.setColorAt(i, new THREE.Color(colors[i % colors.length]).multiply(shade));
    mesh.frustumCulled = false;
    this.drift = { mesh, look, seeds: Array.from({ length: count }, () => [random(), random(), random(), random()]) };
    this.scene.add(mesh);
  }

  private updateDrift() {
    if (!this.drift) return;
    const { mesh, seeds, look } = this.drift;
    const { fall, wind = 0, shape } = look;
    const isRain = shape === 'rain';
    const matrix = new THREE.Matrix4();
    const rotation = new THREE.Euler();
    const position = new THREE.Vector3();
    const scale = new THREE.Vector3();
    const height = 3.2 + this.fitRadius * 0.5;
    const spread = this.fitRadius * 2 + 2;
    // 雨粒は、いつも細い面をカメラへ向ける
    const facing = Math.atan2(this.camera.position.x - this.controls.target.x, this.camera.position.z - this.controls.target.z);
    seeds.forEach(([a, b, c, d], i) => {
      const t = ((((b as number) - (this.elapsed * fall * (0.7 + (d as number) * 0.6)) / height) % 1) + 1) % 1;
      if (isRain) rotation.set(0, facing, -wind * 0.12);
      else rotation.set(this.elapsed * (0.6 + (d as number)), this.elapsed * 0.7 + i, 0);
      matrix.makeRotationFromEuler(rotation);
      const sway = isRain ? 0 : 1;
      const blown = ((((a as number) + (this.elapsed * wind * (0.7 + (c as number) * 0.6)) / spread) % 1) + 1) % 1;
      position.set(
        (blown - 0.5) * spread + Math.sin(this.elapsed * 0.6 + i) * 0.35 * sway,
        t * height,
        ((c as number) - 0.5) * spread + Math.cos(this.elapsed * 0.5 + i) * 0.25 * sway
      );
      // カメラのすぐ前を横切るものは、大きな破片に見えるので隠す
      const near = position.distanceTo(this.camera.position);
      const blink = look.isLight ? 0.35 + 0.65 * Math.max(0, Math.sin(this.elapsed * (0.8 + (d as number)) + i * 2)) : 1;
      matrix.scale(scale.setScalar(THREE.MathUtils.smoothstep(near, 4, 9) * blink));
      matrix.setPosition(position);
      mesh.setMatrixAt(i, matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }

  private resize() {
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    if (!width || !height) return;
    this.renderer.setSize(width, height);

    this.camera.aspect = width / height;
    this.shift.copy(this.getShift());
    this.applyShift();

    // 斜めから見た島の幅と高さが、空いている範囲に収まる距離
    const distance = this.measure((this.fitRadius + 0.5) * 1.28 + 0.2, (this.fitRadius + 0.5) * 0.95 + 1);
    this.nearest = Math.min(distance * 0.35, 9);
    this.controls.minDistance = this.visiting || this.indoor ? this.controls.minDistance : this.followed || this.goal ? Math.min(this.nearest, FOLLOW_NEAREST) : this.nearest;
    this.controls.maxDistance = distance * 1.3;
    this.fitDistance = distance;
    this.camera.far = distance * 3;
    if (!this.userMoved && !this.goal) {
      const direction = this.camera.position.clone().sub(this.controls.target).normalize();
      this.controls.target.set(0, 0, 0);
      this.camera.position.copy(direction.multiplyScalar(distance));
    }
    this.camera.updateProjectionMatrix();
    this.controls.update();
  }

  private handleVisibility = () => {
    cancelAnimationFrame(this.frameId);
    if (!document.hidden) {
      this.pacer.rest();
      this.clock.getDelta();
      this.loop();
    }
  };

  private loop = () => {
    this.frameId = requestAnimationFrame(this.loop);
    if (this.isPaused) {
      this.pacer.rest();
      return;
    }
    if (!this.pacer.tick(performance.now())) return;
    const ratio = this.pacer.getRatio(window.devicePixelRatio);
    if (ratio !== this.renderer.getPixelRatio()) this.renderer.setPixelRatio(ratio);
    this.renderer.shadowMap.autoUpdate = this.pacer.hasShadow();

    const delta = Math.min(this.clock.getDelta(), 0.1);
    this.elapsed += delta;
    if (!this.calm) {
      this.clouds.children.forEach(cloud => {
        cloud.position.x = cloud.userData.home + Math.sin(this.elapsed * cloud.userData.speed) * 0.8;
      });
      this.islets.children.forEach((islet, i) => {
        islet.position.y = islet.userData.height + Math.sin(this.elapsed * 0.5 + i * 2) * 0.09;
      });
    }
    // 渡っている間は、手前に浮かぶ雲を消す
    this.clouds.children.forEach(cloud => {
      cloud.visible = !this.visiting || cloud.position.distanceTo(this.camera.position) > this.controls.target.distanceTo(this.camera.position) + this.visiting.reach * 3;
    });
    this.cutFront(delta);
    this.updateDrift();
    this.frames.forEach(frame => frame(this.elapsed, delta));
    this.chase();
    if (this.opening > 0 && this.opening <= delta) this.endOpening(OPENING_PULL);
    else this.opening = Math.max(0, this.opening - delta);
    this.approach(1 - Math.exp(-delta * this.pull));
    const shift = this.getShift();
    if (!this.shift.equals(shift)) {
      if (this.shift.distanceTo(shift) < 0.5) this.shift.copy(shift);
      else this.shift.lerp(shift, 1 - Math.exp(-delta * PULL));
      this.applyShift();
    }
    if (!this.followed && !this.goal && !this.visiting && !this.indoor) this.controls.minDistance = this.nearest;
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  };

  /** 自分で描くときに、繰り返しの描画を止める */
  pause() {
    cancelAnimationFrame(this.frameId);
    document.removeEventListener('visibilitychange', this.handleVisibility);
  }

  dispose() {
    cancelAnimationFrame(this.frameId);
    this.observer.disconnect();
    document.removeEventListener('visibilitychange', this.handleVisibility);
    this.controls.dispose();
    disposeObject(this.scene);
    [this.solid, this.glow, this.halo, this.pool, this.cloudMaterial].forEach(m => m.dispose());
    this.solid.gradientMap?.dispose();
    this.glowMap.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }
}

export const disposeObject = (object: THREE.Object3D) => {
  object.traverse(child => {
    if (child instanceof THREE.Mesh) child.geometry.dispose();
  });
};
