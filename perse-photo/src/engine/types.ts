// 4人で遊ぶときに行き来するのは、ここにある型だけにする。
// 手もとの操作も、友達の動きも、同じ Command として主（あるじ）の世界に渡す。

import type { PropKind, Who } from './data';
import type { Quat, Vec } from './math';

export type Pose = 'none' | 'palm' | 'pinch';

export interface Input {
  /** 左右と前後。−1〜1 */
  x: number; z: number;
  yaw: number; pitch: number;
  run: boolean; jump: boolean; crouch: boolean;
  /** カメラを構えている */
  aim: boolean;
  pose: Pose;
  /** 縦の画角（ラジアン） */
  fov: number;
}

export type Command =
  | ({ t: 'input'; who: Who } & Input)
  /** seen は、切った人の画面に映っていた刻み。離れて遊ぶとき、見えたとおりに撮れるようにする */
  | { t: 'shoot'; who: Who; aspect: number; seen?: number }
  /** いちばん新しい自分の写真を破り、写ったものを元に戻す */
  | { t: 'rip'; who: Who }
  /** 手に持っているものを、離すか投げる */
  | { t: 'drop'; who: Who; throw: boolean }
  /** 友達に、自分を撮ってもらう */
  | { t: 'call'; who: Who };

/** 写真1枚に起きたこと */
export interface PhotoChange { id: string; name: string; /** 高さ（m） */ from: number; to: number; on: string | null; held: boolean }
export interface Photo { id: number; who: Who; changes: PhotoChange[]; /** 手に持ったものの足もとが切れていて、何も変わらなかった */ cut?: boolean }

export type GameEvent =
  | { t: 'photo'; photo: Photo }
  | { t: 'rip'; who: Who; id: number }
  | { t: 'thud'; at: Vec; size: number; speed: number; id: string }
  | { t: 'fall'; who: Who }
  | { t: 'up'; who: Who }
  /** 撮り合いで、小人や巨人が元の大きさに戻った */
  | { t: 'back'; who: Who }
  | { t: 'ready'; who: Who; target: Who };

export type Mood = 'calm' | 'pose' | 'joy' | 'shock';

export interface PersonView {
  id: Who; at: Vec; yaw: number; pitch: number; scale: number; speed: number;
  grounded: boolean; crouch: boolean; aim: boolean; pose: Pose; mood: Mood;
  /** だれかの手に乗っている */
  heldBy: Who | null;
  /** 倒れているあいだだけ、体の各部 */
  parts: { at: Vec; rot: Quat }[] | null;
  eye: Vec; hand: Vec;
  fov: number;
  /** 元の大きさに戻るまで（秒） */
  back: number;
}
export interface PropView { id: string; kind: PropKind; at: Vec; rot: Quat; scale: number; heldBy: Who | null }
export interface View { tick: number; people: Record<Who, PersonView>; props: PropView[] }

/** 場所。見た目は持たず、当たる形と、始まりの並びだけ */
export interface Place {
  name: string;
  boxes?: { at: Vec; half: Vec; yaw?: number; tilt?: number }[];
  mesh?: { points: Float32Array; faces: Uint32Array };
  people: Record<Who, { at: Vec; yaw: number }>;
  props: { kind: PropKind; at: Vec; yaw?: number; scale?: number }[];
  /** 友達が歩く所と、つながり */
  ways: { at: Vec; to: number[] }[];
  low: Vec; high: Vec;
}
