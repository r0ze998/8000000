import * as THREE from 'three';
import { TRAVEL_WEAR } from '../constants/wear';
import { Avatar } from '../types';
import { buildArm, buildHead, buildLeg, buildSkirt, buildTorso, getColors, HIP } from './avatarBody';
import { HEAD_Y, HEM, NECK, SHOULDER, TAU, Vec3, WAIST } from './avatarParts';
import type { ModelBuilder } from './modelBuilder';
import type { Stage } from './stage';
import { buildBack, buildHeadwear, buildHeld, buildMask, buildOuter, getCover, getSleeve, getTilt, isFixedMask } from './wear';

// 分身。高さはおよそ1で、足の裏が原点。正面は +z
// 頭、胴、着物の裾、腕、足に分けて組み、関節の角度を姿勢として動かす

// =============================================================================
// 姿勢
// =============================================================================

/** 関節の角度と、体の高さ。腕の out は外へ、足の spread は外へ開く向きが正 */
export interface Pose {
  lift: number;
  bodyY: number;
  bodyZ: number;
  lean: number;
  twist: number;
  roll: number;
  chest: number;
  headX: number;
  headY: number;
  headZ: number;
  leftSwing: number;
  leftOut: number;
  rightSwing: number;
  rightOut: number;
  leftStep: number;
  rightStep: number;
  spread: number;
  hipY: number;
  hipZ: number;
  /** 着物の裾を畳む度合い。1 で、地面に座る */
  fold: number;
  /** 畳んだ裾を前へ出す長さ */
  foldZ: number;
  /** 両手を使う所作。1 で、持ち物を置き、面を横へ回す */
  busy: number;
}

export const STAND: Pose = {
  lift: 0, bodyY: 0, bodyZ: 0, lean: 0, twist: 0, roll: 0, chest: 0,
  headX: 0, headY: 0, headZ: 0,
  leftSwing: 0, leftOut: 0.4, rightSwing: 0, rightOut: 0.4,
  leftStep: 0, rightStep: 0, spread: 0, hipY: 0, hipZ: 0,
  fold: 0, foldZ: 0, busy: 0
};

const arms = (swing: number, out: number) => ({ leftSwing: swing, leftOut: out, rightSwing: swing, rightOut: out });

/** 一歩ずつの歩み。phase は1周で左右1歩ずつ */
export const walkPose = (phase: number): Pose => {
  const swing = Math.sin(phase * TAU);
  return {
    ...STAND,
    lift: Math.abs(Math.cos(phase * TAU)) * 0.02,
    lean: 0.05,
    twist: swing * 0.1,
    roll: Math.cos(phase * TAU) * 0.035,
    headY: -swing * 0.07,
    leftStep: -swing * 0.5,
    rightStep: swing * 0.5,
    leftSwing: swing * 0.5,
    rightSwing: -swing * 0.5,
    leftOut: 0.34,
    rightOut: 0.34
  };
};

/** おじぎ。depth が 1 で、深い拝 */
export const bowPose = (depth: number): Pose => ({ ...STAND, lean: depth * 1.12, bodyZ: -depth * 0.03, headX: depth * 0.14, busy: 1, ...arms(-depth * 0.9, 0.4 - depth * 0.32) });

/** 胸の前で手を打つ。gap が 0 で、手が合う */
export const clapPose = (gap: number): Pose => ({ ...STAND, headX: 0.06, busy: 1, ...arms(-1.22, -0.52 + gap * 0.8) });

export const PALMS: Pose = { ...STAND, headX: 0.24, lean: 0.06, busy: 1, ...arms(-1.26, -0.52) };

/** 正座 */
export const SEIZA: Pose = { ...STAND, fold: 1, foldZ: 0.03, headX: 0.12, leftStep: 1.45, rightStep: 1.45, spread: 0.04, hipY: -0.145, hipZ: 0.02, busy: 1, ...arms(-0.72, -0.12) };

/** 足を投げ出して座る */
export const SIT: Pose = { ...STAND, fold: 1, foldZ: 0.05, lean: -0.08, headX: 0.04, leftStep: -1.4, rightStep: -1.4, spread: 0.16, hipY: -0.15, hipZ: 0.1, ...arms(-0.62, 0.05) };

/** 身を低くして、小さなものをのぞき込む */
export const CROUCH: Pose = { ...STAND, fold: 0.62, foldZ: 0.01, lean: 0.26, headX: 0.12, leftStep: -0.3, rightStep: -0.3, hipZ: 0.02, ...arms(-0.8, 0) };

export const LOOK_UP: Pose = { ...STAND, headX: -0.34, lean: -0.07, ...arms(0.2, 0.3) };

export const wavePose = (time: number): Pose => ({ ...STAND, headZ: -0.1, roll: -0.03, rightSwing: -0.2, rightOut: 2.05 + Math.sin(time * 9) * 0.26 });

// =============================================================================
// 組み立て
// =============================================================================

const POSE_KEYS = Object.keys(STAND) as Array<keyof Pose>;

export interface AvatarFigure {
  root: THREE.Group;
  head: THREE.Group;
  /** 姿勢へ近づける。rate が 1 なら、すぐにその姿勢になる */
  pose: (goal: Pose, rate: number) => void;
  setEyes: (isOpen: boolean) => void;
}

/** 右手を前に出し、持ち物を立てて持つ */
const HOLD = { swing: -0.95, out: 0.12 };
/** 面を頭の横へ回す角度 */
const ASIDE = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.55, 1.02, -0.2, 'YXZ'));
/** 横に回した面は、ひと回り小さくして頭に沿わせる */
const ASIDE_SIZE = 0.8;
const ASIDE_AT = new THREE.Vector3(0, 0, 0.056).applyQuaternion(ASIDE).add(new THREE.Vector3(0, HEAD_Y - NECK, 0));
const FACE_AT = new THREE.Vector3(0, HEAD_Y - NECK, 0);
const FACE_ON = new THREE.Quaternion();
/** 裾を畳んだときの高さと奥行き */
const FOLDED = { height: 0.5, depth: 1.36, width: 1.1 };

/** 分身を1人組み立てる。isTraveling なら、空いている所に旅の装いを足す */
export const createAvatar = (stage: Stage, avatar: Avatar, isTraveling = false): AvatarFigure => {
  const wear = isTraveling ? { ...TRAVEL_WEAR, ...avatar.wear } : avatar.wear;
  const colors = getColors(avatar);
  const root = new THREE.Group();
  const upper = new THREE.Group();
  const head = new THREE.Group();
  const put = (builder: ModelBuilder, parent: THREE.Group, position: Vec3 = [0, 0, 0], castShadow = true) => {
    const object = stage.createObject(builder, castShadow, false);
    object.position.set(...position);
    parent.add(object);
    return object;
  };

  const [left, right] = [-1, 1].map(s => put(buildLeg(colors), root, [s * 0.058, HIP, 0])) as [THREE.Group, THREE.Group];
  const skirt = put(buildSkirt(colors), root);
  root.add(upper);
  // 背に負うものや羽織りものの下では、帯の結びを省く
  put(buildTorso(avatar, colors, Boolean(wear.outer && wear.outer !== 'scarf') || Boolean(wear.back && wear.back !== 'satchel')), upper);
  if (wear.outer) put(buildOuter(wear.outer), upper);
  if (wear.back) put(buildBack(wear.back), upper);
  const sleeve = getSleeve(wear.outer);
  const [leftArm, rightArm] = [-1, 1].map(s => put(buildArm(colors, sleeve), upper, [s * 0.093, SHOULDER - WAIST, 0])) as [THREE.Group, THREE.Group];
  const held = wear.hand ? put(buildHeld(wear.hand), upper) : null;
  const tilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(...getTilt(wear.hand)));

  head.position.set(0, NECK - WAIST, 0);
  upper.add(head);
  const [skull, open, closed] = buildHead(avatar, colors, getCover(wear.head)).map((builder, i) => put(builder, head, [0, 0, 0], i === 0)) as [THREE.Group, THREE.Group, THREE.Group];
  // 目に落ちる影や、笠と傘の影で、顔が暗く沈まないようにする
  [skull, open, closed].forEach(group => group.traverse(child => { child.receiveShadow = false; }));
  closed.visible = false;
  if (wear.head) put(buildHeadwear(wear.head), head);
  const mask = wear.mask ? put(buildMask(wear.mask), head, [0, HEAD_Y - NECK, 0]) : null;
  const isFixed = Boolean(wear.mask && isFixedMask(wear.mask));

  const now: Pose = { ...STAND };
  const hand = new THREE.Vector3();
  const apply = () => {
    const { fold, busy, lift } = now;
    root.userData.lift = lift;
    const height = 1 - fold * (1 - FOLDED.height);
    const hem = HEM * (1 - fold * 0.94);
    skirt.position.set(0, hem + lift, fold * now.foldZ);
    skirt.scale.set(1 + fold * (FOLDED.width - 1), height, 1 + fold * (FOLDED.depth - 1));
    upper.position.set(0, hem + (WAIST - HEM) * height + now.bodyY + lift, now.bodyZ);
    upper.rotation.set(now.lean, now.twist, now.roll);
    upper.scale.set(1 + now.chest * 0.4, 1 + now.chest * 0.25, 1 + now.chest);
    head.rotation.set(now.headX, now.headY, now.headZ);
    head.scale.set(1 / upper.scale.x, 1 / upper.scale.y, 1 / upper.scale.z);
    leftArm.rotation.set(now.leftSwing, 0, -now.leftOut);
    rightArm.rotation.set(now.rightSwing, 0, now.rightOut);
    left.position.set(-0.058, HIP + now.hipY + lift, now.hipZ);
    right.position.set(0.058, HIP + now.hipY + lift, now.hipZ);
    left.rotation.set(now.leftStep, -now.spread, 0);
    right.rotation.set(now.rightStep, now.spread, 0);
    if (held) {
      held.visible = busy < 0.95;
      held.scale.setScalar(Math.max(0.001, 1 - busy));
      hand.set(0, -0.172, 0.004).applyEuler(rightArm.rotation).add(rightArm.position);
      // 座るときは、地面につかえないよう少し引き上げる
      held.position.set(hand.x, hand.y + fold * 0.1, hand.z);
      held.quaternion.copy(upper.quaternion).invert().multiply(tilt);
    }
    if (mask && !isFixed) {
      const aside = avatar.isMasked ? busy : 1;
      mask.quaternion.slerpQuaternions(FACE_ON, ASIDE, aside);
      mask.position.lerpVectors(FACE_AT, ASIDE_AT, aside);
      mask.scale.setScalar(1 - aside * (1 - ASIDE_SIZE));
    }
  };
  apply();

  let isOpen = true;
  const showEyes = () => {
    // 面をかぶっているあいだは、目を描かない
    const isHidden = Boolean(mask && !isFixed && avatar.isMasked && now.busy < 0.3);
    open.visible = isOpen && !isHidden;
    closed.visible = !isOpen && !isHidden;
  };
  showEyes();

  return {
    root,
    head,
    pose: (goal, rate) => {
      const aim = { ...goal };
      if (held && !goal.busy) {
        // 手を振るときは、空いている左手で
        if (goal.rightOut > goal.leftOut + 1) Object.assign(aim, { leftSwing: goal.rightSwing, leftOut: goal.rightOut, roll: -goal.roll, headZ: -goal.headZ });
        Object.assign(aim, { rightSwing: HOLD.swing - goal.lean, rightOut: HOLD.out });
      }
      POSE_KEYS.forEach(key => {
        now[key] += (aim[key] - now[key]) * rate;
      });
      apply();
      showEyes();
    },
    setEyes: next => {
      isOpen = next;
      showEyes();
    }
  };
};

/** ときどき、まばたきをする */
export const isBlinking = (elapsed: number): boolean => elapsed % 4.3 < 0.13 || (elapsed + 1.7) % 9.1 < 0.12;

/** 時間に合わせて近づく割合。描く間隔によらず、同じ速さで動く */
export const ease = (delta: number, speed: number): number => 1 - Math.exp(-delta * speed);
