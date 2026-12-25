/** 手の中の品。どこを向き、どこを指しているか。描画の部品どうしが、この場所だけを通して話す */
import * as THREE from 'three';
import type { Parts } from './itemParts';
import { Turn } from './turn';

export const hand = {
  turn: new Turn(),
  /** 1 が標準の距離。小さいほど近い */
  zoom: 1, want: 1,
  parts: null as Parts | null,
  /** 品の中心（世界座標）と、収めたい半径 */
  pivot: new THREE.Vector3(), reach: 1,
  /** 指している画面の位置（px）。画面の外なら inside が false */
  x: 0, y: 0, inside: false, touch: false,
  busy: false,
  /** 道具が品に触れる位置にある。台の上の同じ道具は、その間だけ姿を消す */
  using: false,
  /** 道具を品に押し当てて動かしている。毛先が縮む */
  press: false,
  /** 布巾に移った汚れ（0〜1）。手を離すと濯がれる */
  rag: 0,
  /** 筆の含み（0〜1） */
  ink: 1,
};
export const zoomBy = (k: number) => { hand.want = Math.min(1.6, Math.max(0.3, hand.want * k)); };
