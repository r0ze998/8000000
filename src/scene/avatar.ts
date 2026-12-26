import * as THREE from 'three';
import { HAIR_COLORS, RobeColors, ROBES, SKINS } from '../constants/avatar';
import { Avatar, AvatarFace, AvatarHair } from '../types';
import { ModelBuilder } from './modelBuilder';
import type { Stage } from './stage';

// 2頭身の分身。高さはおよそ1で、足の裏が原点。正面は +z
// 体を頭、胴、腕、足に分けて組み、関節の角度を姿勢として動かす

type Vec3 = [number, number, number];

const INK = '#1f1922';
const WHITE = '#fffaf2';
const RED = '#d8432f';
const STRAW = '#e2bf7b';
const STRAW_DARK = '#b98f4c';
const CLOTH = '#5f8a5a';
/** 動くので、地面からの高さで暗くする陰は付けない */
const PLAIN = { ground: true };
const TAU = Math.PI * 2;

const HIP = 0.21;
const WAIST = 0.18;
const HEAD_CENTER = 0.25;

const at = (x: number, y: number, z: number): Vec3 => [x, HEAD_CENTER + y, z];

const lathe = (b: ModelBuilder, points: Array<[number, number]>, color: string, size: Vec3) =>
  b.add(new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), 30), color, { smooth: true, size, ...PLAIN });

// =============================================================================
// 頭
// =============================================================================

const drawCap = (b: ModelBuilder, color: string, reach = 0.62, size = 0.292) =>
  b.add(new THREE.SphereGeometry(size, 32, 20, 0, TAU, 0, Math.PI * reach), color, { at: at(0, 0.018, -0.028), size: [1.07, 0.95, 1], turn: [-0.8, 0, 0], smooth: true, ...PLAIN });

/** 分け目から左右へ流す前髪 */
const drawFringe = (b: ModelBuilder, color: string) => {
  const locks: Array<[number, number, number, number, number]> = [
    [-0.2, 0.1, 0.13, 0.75, 1.25],
    [-0.115, 0.15, 0.195, 0.95, 1.3],
    [0, 0.175, 0.212, 1.15, 1.15],
    [0.1, 0.155, 0.197, -0.8, 1.2],
    [0.19, 0.105, 0.135, -0.6, 1.25]
  ];
  locks.forEach(([x, y, z, roll, long]) => b.ball(0.088, color, { at: at(x, y, z), size: [0.72, long, 0.5], turn: [-0.35, x * 2, -roll], ...PLAIN }, 16));
  [-1, 1].forEach(s => b.ball(0.05, color, { at: at(s * 0.268, 0, 0.06), size: [0.55, 1.7, 0.9], ...PLAIN }, 12));
};

/** isCovered は、笠をかぶっているとき。突き抜ける髪を収める */
const HAIR: Record<AvatarHair, (b: ModelBuilder, color: string, isCovered: boolean) => void> = {
  short: (b, color, isCovered) => {
    drawCap(b, color);
    drawFringe(b, color);
    if (isCovered) return;
    b.limb(at(-0.02, 0.255, -0.05), at(0.05, 0.34, -0.12), 0.035, 0.005, color, PLAIN);
    b.limb(at(0.03, 0.255, -0.05), at(0.1, 0.315, -0.12), 0.035, 0.005, color, PLAIN);
  },
  crop: (b, color) => {
    drawCap(b, color, 0.56, 0.283);
    [-1, 1].forEach(s => b.ball(0.04, color, { at: at(s * 0.262, 0.03, 0.045), size: [0.5, 1.4, 0.8], ...PLAIN }, 12));
  },
  curl: (b, color, isCovered) => {
    drawCap(b, color, 0.6);
    // 頭の上半分をおおう巻き毛
    for (let i = 0; i < 46; i += 1) {
      const height = 1 - (i / 46) * 1.2;
      const ring = Math.sqrt(1 - height * height);
      const a = i * 2.39996;
      const [x, y, z] = [Math.cos(a) * ring, height, Math.sin(a) * ring];
      // 顔にはかからない
      if ((z > 0.34 && y < 0.52) || (isCovered && y > 0.45)) continue;
      b.ball(0.07 + (i % 3) * 0.008, color, { at: at(x * 0.283, 0.03 + y * 0.262, -0.02 + z * 0.262), ...PLAIN }, 10);
    }
  },
  bob: (b, color) => {
    drawCap(b, color);
    drawFringe(b, color);
    [-1, 1].forEach(s => b.ball(0.12, color, { at: at(s * 0.235, -0.09, -0.03), size: [0.72, 1.45, 1.1], ...PLAIN }, 16));
    b.ball(0.23, color, { at: at(0, -0.1, -0.12), size: [1.26, 0.95, 0.87], ...PLAIN }, 20);
  },
  long: (b, color) => {
    drawCap(b, color);
    drawFringe(b, color);
    [-1, 1].forEach(s => b.ball(0.1, color, { at: at(s * 0.24, -0.1, -0.03), size: [0.7, 1.75, 1.05], ...PLAIN }, 16));
    b.add(new THREE.LatheGeometry([[0.02, -0.46], [0.13, -0.45], [0.185, -0.36], [0.225, -0.16], [0.26, 0.02]].map(([x, y]) => new THREE.Vector2(x, y)), 26), color, {
      at: at(0, 0, -0.105), size: [1.05, 1, 0.6], smooth: true, ...PLAIN
    });
    b.limb(at(-0.12, -0.29, -0.215), at(0, -0.29, -0.25), 0.018, 0.018, RED, PLAIN);
    b.limb(at(0.12, -0.29, -0.215), at(0, -0.29, -0.25), 0.018, 0.018, RED, PLAIN);
    b.ball(0.026, RED, { at: at(0, -0.29, -0.252), ...PLAIN }, 10);
  },
  tail: (b, color) => {
    drawCap(b, color);
    drawFringe(b, color);
    b.add(new THREE.TorusGeometry(0.05, 0.022, 8, 18), RED, { at: at(0, 0.13, -0.3), turn: [0.5, 0, 0], smooth: true, ...PLAIN });
    b.ball(0.088, color, { at: at(0, 0.09, -0.37), size: [0.9, 1.1, 0.85], turn: [0.5, 0, 0], ...PLAIN }, 16);
    b.limb(at(0, 0.06, -0.39), at(0, -0.2, -0.4), 0.076, 0.012, color, PLAIN);
  },
  bun: (b, color, isCovered) => {
    drawCap(b, color);
    drawFringe(b, color);
    const [y, z, tilt] = isCovered ? [-0.09, -0.36, 1.35] : [0.32, -0.08, 0];
    b.ball(0.115 - tilt * 0.02, color, { at: at(0, y, z), ...PLAIN }, 18);
    b.add(new THREE.TorusGeometry(0.066, 0.023, 8, 20), RED, { at: isCovered ? at(0, -0.075, -0.295) : at(0, 0.245, -0.065), turn: [Math.PI / 2 - 0.15 - tilt, 0, 0], smooth: true, ...PLAIN });
  },
  none: () => undefined
};

const buildHead = ({ hair, hairColor, skin }: Avatar, isCovered: boolean): ModelBuilder => {
  const b = new ModelBuilder(false);
  const tone = colorOf(SKINS, skin);
  b.ball(0.27, tone, { at: at(0, 0, 0), size: [1.1, 0.96, 1], ...PLAIN }, 30);
  [-1, 1].forEach(s => b.ball(0.045, tone, { at: at(s * 0.295, -0.04, 0), size: [0.5, 1, 0.8], ...PLAIN }, 12));
  HAIR[hair](b, colorOf(HAIR_COLORS, hairColor), isCovered);
  return b;
};

const colorOf = <T extends { id: string; color: string }>(list: T[], id: string): string => (list.find(item => item.id === id) as T).color;

const mix = (color: string, other: string, amount: number) => `#${new THREE.Color(color).lerp(new THREE.Color(other), amount).getHexString()}`;

/** 弧を描く線。まゆ、閉じた目、口に使う */
const arc = (b: ModelBuilder, x: number, y: number, z: number, radius: number, thick: number, color: string, isUp: boolean, span = Math.PI, tilt = 0) => {
  const from = (Math.PI - span) / 2;
  b.add(new THREE.TorusGeometry(radius, thick, 6, 14, span), color, { at: at(x, y, z), turn: [0, x * 1.5, (isUp ? 0 : Math.PI) + from + tilt], smooth: true, ...PLAIN });
};

/** 頬と口と、開いた目。閉じた目は別に組み、まばたきで入れ替える */
const buildFace = (face: AvatarFace, skin: string): [ModelBuilder, ModelBuilder, ModelBuilder] => {
  const [base, open, closed] = [new ModelBuilder(false), new ModelBuilder(false), new ModelBuilder(false)] as const;
  const line = INK;
  [-1, 1].forEach(s => {
    base.ball(0.036, mix(skin, '#ff8f86', 0.5), { at: at(s * 0.178, -0.095, 0.205), size: [1.2, 0.7, 0.4], ...PLAIN }, 12);
    arc(closed, s * 0.108, -0.035, 0.252, 0.032, 0.0075, line, false, Math.PI * 0.86);
    if (face === 'smile') {
      arc(open, s * 0.108, -0.05, 0.252, 0.034, 0.0085, line, true, Math.PI * 0.86);
      return;
    }
    const tall = face === 'gentle' ? 1.12 : 1.3;
    open.ball(0.034, line, { at: at(s * 0.108, -0.03, 0.25), size: [0.85, tall, 0.5], ...PLAIN }, 14);
    open.ball(0.0115, '#ffffff', { at: at(s * 0.108 + 0.011, -0.012, 0.268), ...PLAIN }, 8);
    if (face === 'gentle') {
      arc(open, s * 0.112, -0.022, 0.255, 0.04, 0.006, line, true, Math.PI * 0.62, -s * 0.34);
      arc(base, s * 0.11, 0.032, 0.252, 0.05, 0.0055, line, true, Math.PI * 0.42, -s * 0.2);
    }
    if (face === 'brave') base.limb(at(s * 0.062, 0.05, 0.26), at(s * 0.152, 0.062, 0.232), 0.0115, 0.006, line, PLAIN);
  });
  const lip = mix('#b0423e', skin, 0.1);
  if (face === 'smile') {
    // 開いた口
    base.add(new THREE.CircleGeometry(0.034, 18, Math.PI, Math.PI), lip, { at: at(0, -0.084, 0.267), turn: [0.28, 0, 0], smooth: true, ...PLAIN });
  } else {
    arc(base, 0, -0.088, 0.262, face === 'brave' ? 0.03 : 0.026, 0.0065, lip, false, face === 'brave' ? Math.PI * 0.6 : Math.PI);
  }
  return [base, open, closed];
};

/** 参拝した日の旅姿。菅笠をかぶり、包みを負う */
const buildKasa = (): ModelBuilder => {
  const b = new ModelBuilder(false);
  b.add(new THREE.ConeGeometry(0.4, 0.22, 36, 1), STRAW, { at: at(0, 0.27, -0.02), smooth: true, ...PLAIN });
  b.add(new THREE.ConeGeometry(0.39, 0.2, 36, 1, true).scale(1, 1, 1).rotateX(Math.PI).scale(1, -1, 1), STRAW_DARK, { at: at(0, 0.262, -0.02), smooth: true, ...PLAIN });
  [0.14, 0.26, 0.37].forEach(r => b.add(new THREE.TorusGeometry(r, 0.006, 5, 40), STRAW_DARK, { at: at(0, 0.383 - r * 0.55, -0.02), turn: [Math.PI / 2, 0, 0], smooth: true, ...PLAIN }));
  [-1, 1].forEach(s => b.limb(at(s * 0.3, 0.15, 0.03), at(s * 0.12, -0.25, 0.13), 0.008, 0.008, RED, PLAIN));
  return b;
};

const buildBundle = (): ModelBuilder => {
  const b = new ModelBuilder(false);
  b.ball(0.115, CLOTH, { at: [0, 0.17, -0.205], size: [1.25, 0.85, 0.75], ...PLAIN }, 18);
  [-1, 1].forEach(s => {
    b.limb([0, 0.235, -0.25], [s * 0.07, 0.285, -0.27], 0.026, 0.01, CLOTH, PLAIN);
    b.limb([s * 0.11, 0.2, -0.15], [s * 0.135, 0.29, -0.02], 0.016, 0.018, CLOTH, PLAIN);
  });
  b.limb([-0.135, 0.29, -0.02], [0.05, 0.16, 0.148], 0.02, 0.017, CLOTH, PLAIN);
  b.limb([0.135, 0.29, -0.02], [0.05, 0.16, 0.148], 0.02, 0.017, CLOTH, PLAIN);
  b.ball(0.027, CLOTH, { at: [0.05, 0.157, 0.152], ...PLAIN }, 10);
  return b;
};

// =============================================================================
// 体
// =============================================================================

const buildBody = ({ color, under, obi }: RobeColors, skin: string): ModelBuilder => {
  const b = new ModelBuilder(false);
  lathe(b, [[0, 0], [0.165, 0.01], [0.176, 0.055], [0.15, 0.2], [0.115, 0.29], [0.05, 0.325]], color, [1, 1, 0.82]);
  b.add(new THREE.TorusGeometry(0.158, 0.018, 8, 32), obi, { at: [0, 0.112, 0], turn: [Math.PI / 2, 0, 0], size: [1, 0.83, 1.9], smooth: true, ...PLAIN });
  b.ball(0.05, skin, { at: [0, 0.305, 0.03], ...PLAIN }, 14);
  // 右前に重ねた衿
  b.limb([-0.068, 0.308, 0.052], [0.034, 0.142, 0.134], 0.02, 0.018, under, PLAIN);
  b.limb([0.068, 0.308, 0.052], [-0.04, 0.142, 0.137], 0.021, 0.019, under, PLAIN);
  b.limb([0.079, 0.302, 0.05], [-0.022, 0.138, 0.139], 0.018, 0.017, mix(color, INK, 0.16), PLAIN);
  // 帯の結び目
  b.box(0.082, 0.05, 0.03, obi, { at: [0, 0.118, -0.142], ...PLAIN });
  return b;
};

const buildArm = ({ color, under }: RobeColors, skin: string): ModelBuilder => {
  const b = new ModelBuilder(false);
  b.ball(0.055, color, { at: [0, -0.005, 0], ...PLAIN }, 12);
  b.limb([0, 0, 0], [0, -0.165, 0], 0.054, 0.077, color, PLAIN);
  b.ball(0.077, color, { at: [0, -0.163, 0], size: [1, 0.5, 1], ...PLAIN }, 14);
  b.ball(0.06, under, { at: [0, -0.183, 0], size: [1, 0.42, 1], ...PLAIN }, 14);
  b.ball(0.045, skin, { at: [0, -0.216, 0], ...PLAIN }, 14);
  return b;
};

const buildLeg = ({ pants }: RobeColors): ModelBuilder => {
  const b = new ModelBuilder(false);
  b.limb([0, 0.03, 0], [0, -0.13, 0], 0.071, 0.06, pants, PLAIN);
  b.ball(0.052, WHITE, { at: [0, -0.155, 0.018], size: [0.95, 0.8, 1.35], ...PLAIN }, 14);
  b.box(0.1, 0.022, 0.17, '#a87a4c', { at: [0, -0.198, 0.02], ...PLAIN });
  [-1, 1].forEach(s => b.limb([0, -0.146, 0.086], [s * 0.046, -0.176, 0.01], 0.009, 0.009, RED, PLAIN));
  return b;
};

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
}

export const STAND: Pose = {
  lift: 0, bodyY: 0, bodyZ: 0, lean: 0, twist: 0, roll: 0, chest: 0,
  headX: 0, headY: 0, headZ: 0,
  leftSwing: 0, leftOut: 0.4, rightSwing: 0, rightOut: 0.4,
  leftStep: 0, rightStep: 0, spread: 0, hipY: 0, hipZ: 0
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
    leftStep: -swing * 0.62,
    rightStep: swing * 0.62,
    leftSwing: swing * 0.62,
    rightSwing: -swing * 0.62,
    leftOut: 0.34,
    rightOut: 0.34
  };
};

/** おじぎ。depth が 1 で、深い拝 */
export const bowPose = (depth: number): Pose => ({ ...STAND, lean: depth * 1.2, bodyZ: -depth * 0.045, bodyY: depth * 0.01, headX: depth * 0.16, ...arms(-depth * 0.95, 0.4 - depth * 0.3) });

/** 胸の前で手を打つ。gap が 0 で、手が合う */
export const clapPose = (gap: number): Pose => ({ ...STAND, headX: 0.06, ...arms(-1.28, -0.6 + gap * 0.8) });

export const PALMS: Pose = { ...STAND, headX: 0.26, lean: 0.06, ...arms(-1.34, -0.6) };

/** 正座 */
export const SEIZA: Pose = { ...STAND, bodyY: -0.09, headX: 0.12, leftStep: 1.5, rightStep: 1.5, spread: 0.04, hipY: -0.135, hipZ: 0.1, ...arms(-0.62, -0.06) };

/** 足を投げ出して座る */
export const SIT: Pose = { ...STAND, bodyY: -0.145, lean: -0.08, headX: 0.04, leftStep: -1.46, rightStep: -1.46, spread: 0.2, hipY: -0.135, ...arms(-0.7, 0.02) };

/** 身を低くして、小さなものをのぞき込む */
export const CROUCH: Pose = { ...STAND, bodyY: -0.1, lean: 0.3, headX: 0.12, leftStep: -1.1, rightStep: -1.1, spread: 0.1, hipY: -0.09, hipZ: -0.06, ...arms(-0.95, -0.14) };

export const LOOK_UP: Pose = { ...STAND, headX: -0.38, lean: -0.08, ...arms(0.22, 0.24) };

export const wavePose = (time: number): Pose => ({ ...STAND, headZ: -0.1, roll: -0.03, rightSwing: -0.18, rightOut: 2.45 + Math.sin(time * 9) * 0.3 });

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

/** 分身を1人組み立てる。isTraveling なら旅姿 */
export const createAvatar = (stage: Stage, avatar: Avatar, isTraveling = false): AvatarFigure => {
  const robe = ROBES.find(({ id }) => id === avatar.robe) as RobeColors;
  const skin = colorOf(SKINS, avatar.skin);
  const root = new THREE.Group();
  const upper = new THREE.Group();
  const head = new THREE.Group();
  const put = (builder: ModelBuilder, parent: THREE.Group, position: Vec3 = [0, 0, 0], castShadow = true) => {
    const object = stage.createObject(builder, castShadow, false);
    object.position.set(...position);
    parent.add(object);
    return object;
  };

  const [left, right] = [-1, 1].map(s => put(buildLeg(robe), root, [s * 0.075, HIP, 0])) as [THREE.Group, THREE.Group];
  root.add(upper);
  put(buildBody(robe, skin), upper);
  const [leftArm, rightArm] = [-1, 1].map(s => put(buildArm(robe, skin), upper, [s * 0.122, 0.262, 0])) as [THREE.Group, THREE.Group];
  head.position.set(0, 0.29, 0.005);
  upper.add(head);
  put(buildHead(avatar, isTraveling), head);
  const [face, open, closed] = buildFace(avatar.face, skin).map(builder => put(builder, head, [0, 0, 0], false)) as [THREE.Group, THREE.Group, THREE.Group];
  // 顔に落ちる影で、目もとが汚れて見えないようにする
  [face, open, closed].forEach(group => group.traverse(child => { child.receiveShadow = false; }));
  closed.visible = false;
  if (isTraveling) {
    put(buildKasa(), head);
    put(buildBundle(), upper);
  }

  const now: Pose = { ...STAND };
  const apply = () => {
    root.userData.lift = now.lift;
    upper.position.set(0, WAIST + now.bodyY + now.lift, now.bodyZ);
    upper.rotation.set(now.lean, now.twist, now.roll);
    upper.scale.set(1 + now.chest * 0.4, 1 + now.chest * 0.25, 1 + now.chest);
    head.rotation.set(now.headX, now.headY, now.headZ);
    head.scale.set(1 / upper.scale.x, 1 / upper.scale.y, 1 / upper.scale.z);
    leftArm.rotation.set(now.leftSwing, 0, -now.leftOut);
    rightArm.rotation.set(now.rightSwing, 0, now.rightOut);
    left.position.set(-0.075, HIP + now.hipY + now.lift, now.hipZ);
    right.position.set(0.075, HIP + now.hipY + now.lift, now.hipZ);
    left.rotation.set(now.leftStep, -now.spread, 0);
    right.rotation.set(now.rightStep, now.spread, 0);
  };
  apply();

  return {
    root,
    head,
    pose: (goal, rate) => {
      POSE_KEYS.forEach(key => {
        now[key] += (goal[key] - now[key]) * rate;
      });
      apply();
    },
    setEyes: isOpen => {
      open.visible = isOpen;
      closed.visible = !isOpen;
    }
  };
};

/** ときどき、まばたきをする */
export const isBlinking = (elapsed: number): boolean => elapsed % 4.3 < 0.13 || (elapsed + 1.7) % 9.1 < 0.12;

/** 時間に合わせて近づく割合。描く間隔によらず、同じ速さで動く */
export const ease = (delta: number, speed: number): number => 1 - Math.exp(-delta * speed);
