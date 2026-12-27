import * as THREE from 'three';
import { Gesture } from '../constants/manner';
import { PartId } from '../types';
import { Act, createWalk, Ground, planNext, Plan, planOpening, smoothRoute, Spot } from '../utils/stroll';
import { AvatarFigure, bowPose, clapPose, CROUCH, ease, isBlinking, LOOK_UP, PALMS, Pose, SIT, STAND, walkPose, wavePose } from './avatar';

/** 境内での大きさ。鳥居をくぐれる背の高さにする */
export const AVATAR_SCALE = 0.7;
const SPEED = 0.42;
/** 左右1歩ずつで進む長さ */
const STRIDE = 0.34;
const HOP_SECONDS = 0.45;
const START: Spot = { x: 0, y: 2 };

/** 社殿の前で行う、ひとつの所作の長さ */
const GESTURE_SECONDS: Record<Gesture, number> = { bow: 1.9, clap: 0.55, hush: 0.55, palms: 2.4 };
const BASE_SECONDS: Record<Act['kind'], [number, number]> = {
  walk: [0, 0],
  stand: [1.4, 0],
  greet: [2.4, 0],
  look: [2.6, 3],
  guest: [6, 4],
  rest: [15, 12],
  pray: [0, 0]
};

export interface WalkGround extends Ground {
  isNight: boolean;
  /** 社殿の前で行う作法 */
  gestures: Gesture[];
  /** 宙や枝にいて、見上げる来客のマス */
  high: Spot[];
}

const middle = (t: number, from: number, to: number) => THREE.MathUtils.smoothstep(t, from, to);

/** 前に進み出てから、最初の所作までの間 */
const GESTURE_PAUSE = 0.5;

export const getGestureSeconds = (gestures: Gesture[]): number => gestures.reduce((sum, gesture) => sum + GESTURE_SECONDS[gesture], GESTURE_PAUSE);

/** 所作を順に行うときの、いまの所作。t はその中での進み具合 (0〜1) */
export const getGestureAt = (gestures: Gesture[], time: number): { gesture: Gesture; index: number; t: number } | null => {
  let start = GESTURE_PAUSE;
  for (const [index, gesture] of Array.from(gestures.entries())) {
    const t = (time - start) / GESTURE_SECONDS[gesture];
    if (t < 0) return null;
    if (t < 1) return { gesture, index, t };
    start += GESTURE_SECONDS[gesture];
  }
  return null;
};

/** 所作を順に行うときの、いまの姿勢 */
export const gesturePose = (gestures: Gesture[], time: number): Pose => {
  const current = getGestureAt(gestures, time);
  if (!current) return STAND;
  const { gesture, t } = current;
  if (gesture === 'bow') return bowPose(middle(t, 0, 0.4) * (1 - middle(t, 0.62, 1)));
  return gesture === 'palms' ? PALMS : clapPose(Math.abs(t - 0.5) * 2);
};

/** 境内での分身。歩く、休む、来客を見る、手を合わせるを、ひとつずつ続ける */
export class AvatarWalk {
  readonly root: THREE.Group;
  private ground: WalkGround | null = null;
  private walk: ReturnType<typeof createWalk> | null = null;
  private cell: Spot = START;
  private plan: Plan = { act: { kind: 'stand' }, route: [START] };
  private points: Spot[] = [];
  private lengths: number[] = [];
  private travelled = 0;
  private stride = 0;
  private time = 0;
  private until = 0;
  private heading = 0.6;
  private goalHeading = 0.6;
  private hop: { from: THREE.Vector3; to: Spot; age: number } | null = null;
  private last: Act['kind'] | null = null;
  private shown = '';

  constructor(
    private readonly figure: AvatarFigure,
    private readonly calm: boolean,
    private readonly onAct: (act: Act) => void,
    /** 姿を変えたときに、続きから歩く場所 */
    private readonly start: THREE.Vector3 | null = null,
    private readonly random: () => number = Math.random
  ) {
    this.root = figure.root;
    this.root.scale.setScalar(AVATAR_SCALE);
    this.root.visible = false;
  }

  get isWalking() {
    return this.points.length > 0;
  }

  /** 置いた物や来客が変わったとき。足もとがふさがれたら、隣へ跳んでよける */
  setGround(ground: WalkGround) {
    const isFirst = this.ground === null;
    this.ground = ground;
    this.walk = createWalk(ground);
    if (isFirst || !this.root.visible) {
      const spot = this.walk.findNearest(isFirst && this.start ? { x: Math.round(this.start.x), y: Math.round(this.start.z) } : START);
      this.root.visible = spot !== null;
      if (!spot) return;
      this.cell = spot;
      this.root.position.set(spot.x, this.heightAt(spot.x, spot.y), spot.y);
      this.root.rotation.y = this.heading;
      this.begin({ act: { kind: 'stand' }, route: [spot] });
      if (isFirst && !this.start) this.open();
      return;
    }
    const here = { x: Math.round(this.root.position.x), y: Math.round(this.root.position.z) };
    if (this.isWalking) {
      const rest = this.plan.route.slice(this.plan.route.findIndex(({ x, y }) => x === here.x && y === here.y));
      const goal = rest[rest.length - 1];
      // 残りの道がそのまま通れるなら、歩きつづける
      if (goal && this.walk.findRoute(here, goal)?.length === rest.length) return;
    } else if (this.walk.canStand(this.cell)) {
      return;
    }
    const spot = this.walk.canStand(here) ? here : this.walk.findNearest(here);
    if (!spot) {
      this.root.visible = false;
      return;
    }
    this.points = [];
    this.cell = spot;
    this.hop = { from: this.root.position.clone(), to: spot, age: 0 };
    this.begin({ act: { kind: 'stand' }, route: [spot] });
  }

  /** 境内を開いたときの姿の案 */
  draftOpening(): Plan | null {
    return this.ground && planOpening(this.ground, this.calm ? () => 0 : this.random);
  }

  /** 境内を開いたとき。本殿へ歩いてくる途中か、手を合わせている所から始める */
  open(plan = this.draftOpening()) {
    if (!plan) return;
    const spot = plan.route[0] as Spot;
    const next = plan.route[1] ?? (plan.face as Spot);
    this.hop = null;
    this.cell = spot;
    this.root.visible = true;
    this.root.position.set(spot.x, this.heightAt(spot.x, spot.y), spot.y);
    this.heading = this.goalHeading = Math.atan2(next.x - spot.x, next.y - spot.y);
    this.root.rotation.y = this.heading;
    this.begin(plan);
    // 歩き出しではなく、歩いている途中から見せる
    if (this.isWalking) this.travelled = 0.3;
  }

  /** 押されたら足を止め、見ている人のほうを向いて手を振る */
  greet(camera: THREE.Vector3) {
    if (!this.root.visible || this.hop) return;
    this.goalHeading = Math.atan2(camera.x - this.root.position.x, camera.z - this.root.position.z);
    const here = { x: Math.round(this.root.position.x), y: Math.round(this.root.position.z) };
    // くぐっている途中では止まらず、通り抜けてからにする
    if (this.isWalking && !this.walk?.canStand(here)) return;
    if (this.isWalking) this.cell = here;
    this.points = [];
    this.begin({ act: { kind: 'greet' }, route: [this.cell] });
  }

  update(elapsed: number, delta: number) {
    if (!this.root.visible || !this.ground) return;
    if (this.calm) {
      // 動きを減らす設定では、手を合わせた姿のまま
      this.figure.pose(this.plan.act.kind === 'pray' ? PALMS : STAND, 1);
      return;
    }
    this.time += delta;
    if (this.hop) this.updateHop(delta);
    else if (this.isWalking) this.updateWalk(delta);
    else if (this.time > this.until) this.next();

    const turn = Math.atan2(Math.sin(this.goalHeading - this.heading), Math.cos(this.goalHeading - this.heading));
    this.heading += turn * ease(delta, this.isWalking ? 7 : 5);
    this.root.rotation.y = this.heading;

    this.figure.pose(this.getPose(elapsed), ease(delta, this.isWalking || this.plan.act.kind === 'pray' ? 16 : 7));
    const isAsleep = this.plan.act.kind === 'rest' && !this.isWalking && this.time > (this.ground.isNight ? 1.5 : 7);
    const isPraying = this.plan.act.kind === 'pray' && !this.isWalking && this.time > 0.5;
    this.figure.setEyes(!isAsleep && !isPraying && !isBlinking(elapsed));
    this.fitGate(delta);
  }

  private getPose(elapsed: number): Pose {
    if (this.hop) return { ...STAND, leftOut: 1.3, rightOut: 1.3 };
    if (this.isWalking) return walkPose(this.stride);
    const breath = Math.sin(elapsed * 1.9) * 0.012;
    const { act } = this.plan;
    switch (act.kind) {
      case 'greet':
        return this.time < 0.35 ? STAND : wavePose(this.time);
      case 'pray':
        return gesturePose(this.ground?.gestures ?? [], this.time);
      case 'rest': {
        // 日中もしばらくすると、うとうとする
        const isAsleep = this.time > (this.ground?.isNight ? 1.5 : 7);
        const nod = isAsleep ? 0.2 + Math.sin(elapsed * 0.9) * 0.05 : 0;
        return { ...SIT, chest: Math.sin(elapsed * 1.3) * 0.03, headX: SIT.headX + nod, headZ: isAsleep ? 0.13 : Math.sin(elapsed * 0.5) * 0.06, headY: isAsleep ? 0 : Math.sin(elapsed * 0.37) * 0.3 };
      }
      case 'guest': {
        const isHigh = this.ground?.high.some(({ x, y }) => x === this.plan.face?.x && y === this.plan.face?.y);
        return { ...(isHigh ? { ...LOOK_UP, headX: -0.3 } : CROUCH), headZ: Math.sin(elapsed * 0.8) * 0.12, chest: breath };
      }
      case 'look':
        return { ...LOOK_UP, headY: Math.sin(elapsed * 0.6) * 0.35, chest: breath };
      default:
        return { ...STAND, chest: breath, headY: Math.sin(elapsed * 0.7) * 0.12 };
    }
  }

  private next() {
    const { ground } = this;
    if (!ground) return;
    this.begin(planNext(ground, this.cell, this.last, this.random, ground.isNight));
  }

  private begin(plan: Plan) {
    this.plan = plan;
    this.last = plan.act.kind;
    const goal = plan.route[plan.route.length - 1] as Spot;
    if (plan.route.length > 1) {
      // 休むときは幹のほうへ少し寄る
      const end = plan.act.kind === 'rest' && plan.face ? { x: goal.x - (plan.face.x - goal.x) * 0.12, y: goal.y - (plan.face.y - goal.y) * 0.12 } : goal;
      this.points = smoothRoute(plan.route, { x: this.root.position.x, y: this.root.position.z }, end);
      this.lengths = [0];
      this.points.slice(1).forEach((point, i) => {
        const before = this.points[i] as Spot;
        this.lengths.push((this.lengths[i] as number) + Math.hypot(point.x - before.x, point.y - before.y));
      });
      this.travelled = 0;
      this.stride = 0;
      this.report({ kind: 'walk' });
      return;
    }
    this.points = [];
    this.arrive();
  }

  private arrive() {
    const { act, face, route } = this.plan;
    this.points = [];
    this.cell = route[route.length - 1] as Spot;
    this.time = 0;
    const [least, more] = BASE_SECONDS[act.kind];
    this.until =
      act.kind === 'pray' ? (this.ground?.gestures ?? []).reduce((sum, gesture) => sum + GESTURE_SECONDS[gesture], 1.2) : least + this.random() * more;
    if (face) this.goalHeading = Math.atan2(face.x - this.cell.x, face.y - this.cell.y);
    this.report(act);
  }

  private report(act: Act) {
    const key = JSON.stringify(act);
    if (key === this.shown) return;
    this.shown = key;
    this.onAct(act);
  }

  private updateWalk(delta: number) {
    const total = this.lengths[this.lengths.length - 1] as number;
    // 歩き出しと着く手前は、ゆっくり
    const pace = Math.min(1, 0.35 + this.travelled * 4, 0.35 + (total - this.travelled) * 4);
    const step = SPEED * pace * delta;
    this.travelled = Math.min(total, this.travelled + step);
    this.stride += step / STRIDE;
    let i = this.lengths.findIndex(length => length >= this.travelled);
    if (i < 1) i = 1;
    const [a, b] = [this.points[i - 1] as Spot, this.points[i] as Spot];
    const span = (this.lengths[i] as number) - (this.lengths[i - 1] as number);
    const t = span > 0 ? (this.travelled - (this.lengths[i - 1] as number)) / span : 1;
    const [x, y] = [a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t];
    if (span > 0.0001) this.goalHeading = Math.atan2(b.x - a.x, b.y - a.y);
    const height = this.heightAt(x, y);
    this.root.position.set(x, this.root.position.y + (height - this.root.position.y) * ease(delta, 14), y);
    if (this.travelled >= total) this.arrive();
  }

  private updateHop(delta: number) {
    const hop = this.hop as NonNullable<typeof this.hop>;
    hop.age += delta;
    const t = Math.min(1, hop.age / HOP_SECONDS);
    const height = this.heightAt(hop.to.x, hop.to.y);
    this.root.position.set(
      THREE.MathUtils.lerp(hop.from.x, hop.to.x, t),
      THREE.MathUtils.lerp(hop.from.y, height, t) + Math.sin(t * Math.PI) * 0.34,
      THREE.MathUtils.lerp(hop.from.z, hop.to.y, t)
    );
    if (t >= 1) this.hop = null;
  }

  private partAt(x: number, y: number) {
    const [cx, cy] = [Math.round(x), Math.round(y)];
    return this.ground?.placed.find(item => item.x === cx && item.y === cy);
  }

  /** 足もとの高さ。石畳と、反り橋の上 */
  private heightAt(x: number, y: number): number {
    const part = this.partAt(x, y);
    if (part?.partId === 'bridge-1') {
      const along = part.rotation % 2 === 0 ? y - part.y : x - part.x;
      return Math.cos(along * Math.PI) * 0.27 + 0.075;
    }
    return part?.partId === 'path-1' ? 0.042 : part?.partId === 'gravel-1' ? 0.026 : part?.partId === 'moss-1' ? 0.06 : part?.partId === 'stepping-1' || part?.partId === 'gate-1' ? 0.05 : 0;
  }

  /** 千本鳥居は低いので、中では少し縮む */
  private fitGate(delta: number) {
    const { x, z } = this.root.position;
    const low: PartId = 'senbon-1';
    const isLow = [-0.3, 0, 0.3].some(d => this.partAt(x + d, z)?.partId === low || this.partAt(x, z + d)?.partId === low);
    const goal = isLow && this.isWalking ? AVATAR_SCALE * 0.84 : AVATAR_SCALE;
    this.root.scale.setScalar(this.root.scale.x + (goal - this.root.scale.x) * ease(delta, 6));
  }
}
