// 来客のしぐさ。体、頭、尾の傾きだけを決め、置き場所や形には触れない

import { GuestId } from '../types';

/** 体と頭と尾の、いつもの姿からのずれ。角度はラジアン。頭の pitch は、うつむく向きが正 */
export interface GuestPose {
  lift: number;
  pitch: number;
  roll: number;
  yaw: number;
  /** 縮む割合。負なら伸びる */
  squash: number;
  headPitch: number;
  headYaw: number;
  headRoll: number;
  /** 首をのばす長さ */
  headReach: number;
  tailPitch: number;
  tailYaw: number;
  /** もう1つの居場所への進み具合 (0〜1) */
  travel: number;
  /** 体を寝かせて飛んでいる度合い (0〜1) */
  flight: number;
}

export const STILL_POSE: GuestPose = {
  lift: 0, pitch: 0, roll: 0, yaw: 0, squash: 0, headPitch: 0, headYaw: 0, headRoll: 0, headReach: 0, tailPitch: 0, tailYaw: 0, travel: 0, flight: 0
};
export const POSE_KEYS = Object.keys(STILL_POSE) as Array<keyof GuestPose>;

interface GuestAct {
  seconds: number;
  /** s は始めてからの秒、t は進み具合 (0〜1) */
  pose: (s: number, t: number) => Partial<GuestPose>;
}

const TAU = Math.PI * 2;
const wave = (s: number, hz: number) => Math.sin(s * hz * TAU);
/** 間をおいて、とん、と打つ */
const beat = (s: number, hz: number) => Math.max(0, wave(s, hz));
const step = (t: number, from: number, to: number) => {
  const x = Math.min(1, Math.max(0, (t - from) / (to - from)));
  return x * x * (3 - 2 * x);
};
/** 行って、しばらくいて、戻る */
const stay = (t: number, out: [number, number], back: [number, number]) => step(t, ...out) - step(t, ...back);

const act = (seconds: number, pose: GuestAct['pose']): GuestAct => ({ seconds, pose });

const ACTS = {
  look: act(4, s => ({ headYaw: wave(s, 0.25) * 0.75, headPitch: -0.06 })),
  /** 地面や花をつつく */
  peck: act(3, s => ({ pitch: 0.42, headPitch: 0.2 + beat(s, 1.7) * 0.75, tailPitch: 0.15 })),
  /** うつむいて、体をなめるように頭を動かす */
  groom: act(4.5, s => ({ headYaw: 0.75, headPitch: 0.45 + wave(s, 1) * 0.2, headRoll: 0.2 })),
  sleep: act(6.5, s => ({ squash: 0.2 + wave(s, 0.25) * 0.02, headPitch: 0.5, headRoll: 0.22, headReach: -0.05, tailYaw: 0.3 })),
  sniff: act(3.4, s => ({ pitch: 0.12, headPitch: 0.36 + wave(s, 2.6) * 0.07, headYaw: wave(s, 0.35) * 0.4 })),
  tilt: act(3.2, s => ({ headRoll: (s < 1.6 ? 1 : -1) * 0.42, headPitch: -0.05 })),
  /** 首だけで、うしろを向く */
  turnBack: act(5, (_, t) => ({ headYaw: stay(t, [0.05, 0.32], [0.62, 0.9]) * 3.1 })),
  gaze: act(4, s => ({ headPitch: -0.42, headYaw: wave(s, 0.2) * 0.15 })),
  nod: act(2.6, s => ({ pitch: beat(s, 0.8) * 0.16, headPitch: beat(s, 0.8) * 0.5 })),
  /** おじぎをしてから、尾をふるわせる */
  bow: act(3, (s, t) => ({ pitch: stay(t, [0.05, 0.18], [0.24, 0.38]) * 0.6, tailPitch: t > 0.4 && t < 0.85 ? wave(s, 5) * 0.32 : 0 })),
  shake: act(1.6, s => ({ squash: -0.05, yaw: wave(s, 5) * 0.16, headYaw: wave(s, 5) * -0.22, tailYaw: wave(s, 5) * 0.3 })),
  /** 羽をふくらませ、低くなって浴びる */
  bathe: act(4.5, (s, t) => ({ travel: stay(t, [0, 0.16], [0.84, 1]), squash: 0.16, roll: wave(s, 3) * 0.12, yaw: wave(s, 2.2) * 0.2, headPitch: beat(s, 1.1) * 0.55, tailYaw: wave(s, 4) * 0.3 })),
  /** 胸をはって声をあげる */
  call: act(3.4, (_, t) => ({ pitch: stay(t, [0.08, 0.28], [0.72, 0.9]) * -0.24, headPitch: stay(t, [0.08, 0.28], [0.72, 0.9]) * -0.5, headReach: stay(t, [0.2, 0.35], [0.7, 0.85]) * 0.05, squash: stay(t, [0.08, 0.28], [0.72, 0.9]) * -0.06 })),
  croak: act(4, s => ({ squash: wave(s, 1.4) * 0.07, headPitch: -0.16 + wave(s, 1.4) * 0.06 })),
  nibble: act(4, s => ({ headPitch: 0.24 + wave(s, 4) * 0.08, tailPitch: wave(s, 0.6) * 0.08 })),
  hops: act(3, s => ({ lift: Math.abs(wave(s, 0.8)) * 0.14, squash: Math.abs(wave(s, 0.8)) * -0.05 })),
  /** 前足で土をかく */
  dig: act(3.6, s => ({ pitch: 0.4, headPitch: 0.4, lift: beat(s, 2.6) * 0.025, tailPitch: beat(s, 2.6) * -0.14 })),
  /** 羽ばたくように伸びあがり、左右へまわる */
  dance: act(6, s => ({ lift: Math.abs(wave(s, 0.5)) * 0.17, yaw: wave(s, 0.25) * 0.8, headPitch: wave(s, 0.5) * 0.35, roll: wave(s, 0.5) * 0.09 })),
  /** 逆立ちして、水の底をさがす */
  dip: act(4, (s, t) => ({ pitch: stay(t, [0.08, 0.25], [0.7, 0.88]) * 1.35, lift: stay(t, [0.08, 0.25], [0.7, 0.88]) * 0.06, tailYaw: wave(s, 2) * 0.3, yaw: wave(s, 1) * 0.08 })),
  reach: act(5, (s, t) => ({ headReach: stay(t, [0.05, 0.4], [0.75, 1]) * 0.09, headPitch: -0.12, headYaw: wave(s, 0.2) * 0.5 })),
  graze: act(5, s => ({ headPitch: 0.95 + wave(s, 1.3) * 0.07, headYaw: wave(s, 0.2) * 0.2 })),
  /** うしろ足で立ちあがる */
  stand: act(3.6, s => ({ pitch: -0.42, lift: 0.03, headPitch: 0.32, headYaw: wave(s, 0.35) * 0.5 })),
  scratch: act(3.2, s => ({ headRoll: 0.32 + wave(s, 3.4) * 0.07, headPitch: 0.1, roll: -0.06 })),
  root: act(4, s => ({ pitch: 0.12, headPitch: 0.32 + beat(s, 0.9) * -0.26, headYaw: wave(s, 0.45) * 0.3 })),
  /** 足をふみならす */
  stamp: act(3, s => ({ lift: beat(s, 2) * 0.05, pitch: wave(s, 2) * 0.05, headPitch: -0.12 })),
  sway: act(5, s => ({ headYaw: wave(s, 0.3) * 0.5, headRoll: wave(s, 0.3) * 0.2, headPitch: -0.1, headReach: 0.04 })),
  toss: act(2.8, s => ({ headPitch: wave(s, 1.3) * 0.26, headRoll: wave(s, 1.3) * 0.13, tailYaw: wave(s, 1) * 0.5 })),
  wag: act(3.6, s => ({ tailYaw: wave(s, 0.7) * 0.42, headRoll: 0.12 })),
  /** おなかを鳴らす */
  drum: act(3.2, s => ({ pitch: -0.13, squash: beat(s, 1.8) * -0.05, lift: beat(s, 1.8) * 0.02, headPitch: -0.1, headRoll: wave(s, 0.9) * 0.15 })),
  /** 宙からおりて、羽を休める */
  settle: act(6, (_, t) => ({ travel: stay(t, [0, 0.25], [0.8, 1]) })),
  /** 隣の木へ飛び移り、しばらくして帰る */
  glide: act(7, (_, t) => ({
    travel: stay(t, [0.08, 0.26], [0.68, 0.86]),
    flight: stay(t, [0.05, 0.1], [0.24, 0.3]) - stay(t, [0.65, 0.7], [0.84, 0.9])
  })),
  climb: act(4, (s, t) => ({ lift: stay(t, [0, 0.4], [0.7, 1]) * 0.14, roll: wave(s, 1.6) * 0.07, headYaw: wave(s, 0.8) * 0.2 }))
} as const;

export type ActId = keyof typeof ACTS;

interface Habit {
  /** 触れたときに見せる、その生きものらしいしぐさ */
  sign: ActId;
  others: ActId[];
  /** 好きなもののそばで見せる、とっておき */
  fond: ActId;
}

const HABITS: Record<GuestId, Habit> = {
  'guest-sparrow': { sign: 'peck', others: ['look', 'shake'], fond: 'bathe' },
  'guest-cat': { sign: 'groom', others: ['look', 'sleep'], fond: 'sleep' },
  'guest-tanuki': { sign: 'sniff', others: ['tilt', 'look'], fond: 'drum' },
  'guest-owl': { sign: 'turnBack', others: ['tilt', 'nod'], fond: 'call' },
  'guest-mejiro': { sign: 'peck', others: ['look', 'shake'], fond: 'bathe' },
  'guest-butterfly': { sign: 'settle', others: [], fond: 'settle' },
  'guest-frog': { sign: 'croak', others: ['look'], fond: 'hops' },
  'guest-firefly': { sign: 'look', others: [], fond: 'look' },
  'guest-dragonfly': { sign: 'settle', others: [], fond: 'settle' },
  'guest-squirrel': { sign: 'nibble', others: ['look', 'wag'], fond: 'dig' },
  'guest-duck': { sign: 'dip', others: ['shake', 'look'], fond: 'dip' },
  'guest-turtle': { sign: 'reach', others: ['look'], fond: 'reach' },
  'guest-crane': { sign: 'groom', others: ['look', 'nod'], fond: 'dance' },
  'guest-fox': { sign: 'look', others: ['tilt', 'wag'], fond: 'gaze' },
  'guest-redstart': { sign: 'bow', others: ['look', 'bow'], fond: 'tilt' },
  'guest-musasabi': { sign: 'glide', others: ['climb', 'look'], fond: 'climb' },
  'guest-deer': { sign: 'graze', others: ['look', 'nod'], fond: 'nod' },
  'guest-crow': { sign: 'tilt', others: ['peck', 'hops'], fond: 'call' },
  'guest-rabbit': { sign: 'stand', others: ['sniff', 'look'], fond: 'hops' },
  'guest-monkey': { sign: 'scratch', others: ['look', 'tilt'], fond: 'call' },
  'guest-cock': { sign: 'call', others: ['peck', 'look'], fond: 'call' },
  'guest-dove': { sign: 'nod', others: ['tilt', 'peck'], fond: 'nod' },
  'guest-boar': { sign: 'root', others: ['sniff', 'look'], fond: 'stamp' },
  'guest-snake': { sign: 'sway', others: ['look'], fond: 'reach' },
  'guest-horse': { sign: 'toss', others: ['graze', 'look'], fond: 'nod' }
};

export const getHabit = (id: GuestId): Habit => HABITS[id];
export const getActSeconds = (id: ActId): number => ACTS[id].seconds;

/** ひとつのしぐさの、いまの姿。始めと終わりは、いつもの姿につながる */
export const poseAt = (id: ActId, s: number): GuestPose => {
  const { seconds, pose } = ACTS[id];
  const t = s / seconds;
  if (t <= 0 || t >= 1) return STILL_POSE;
  const share = step(t, 0, 0.12) * (1 - step(t, 0.88, 1));
  const now = pose(s, t);
  const result = { ...STILL_POSE };
  POSE_KEYS.forEach(key => {
    // 居場所の行き来は、それ自体が滑らかに始まって終わる
    result[key] = (now[key] ?? 0) * (key === 'travel' || key === 'flight' ? 1 : share);
  });
  return result;
};

/** しぐさとしぐさの間 */
const PERIOD = 9;
const REST = 1.8;

/** 決まった間をおいて、順に見せるしぐさ。phase は1匹ごとにずらす */
export const chooseAct = (id: GuestId, time: number, isFond: boolean): { act: ActId; s: number } => {
  const { sign, others, fond } = HABITS[id];
  const acts = isFond ? [fond, sign, ...others] : [sign, ...others];
  const turn = Math.floor(time / PERIOD);
  return { act: acts[turn % acts.length] as ActId, s: time - turn * PERIOD - REST };
};
