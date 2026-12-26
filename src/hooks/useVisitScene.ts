import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Gesture } from '../constants/manner';
import { createAvatar, ease, isBlinking, PALMS, STAND, walkPose } from '../scene/avatar';
import { getGestureAt, gesturePose, getGestureSeconds } from '../scene/avatarWalk';
import { buildHonden, buildPart } from '../scene/models';
import { createRandom } from '../scene/noise';
import { disposeObject, Stage } from '../scene/stage';
import { buildIslet } from '../scene/terrain';
import { Avatar, PartId, Season, Sky } from '../types';

interface VisitSceneOptions {
  avatar: Avatar;
  /** 参拝した社の写しか、ご縁の社。無ければ、ふつうの社殿 */
  partId: PartId | null;
  gestures: Gesture[];
  /** 納めたあと、光と花びらを舞わせる。慰霊の社では静かに終える */
  isFestive: boolean;
  sky: Sky;
  season: Season;
  /** 所作が移るたびに呼ぶ。すべて終えると done */
  onStep: (step: Gesture | 'done') => void;
  /** 場面を出せないか、終えたとき */
  onEnd: () => void;
}

/** 島と社を、分身に対してどれだけ大きくするか */
const LAND = 1.75;
/** 島の真ん中の高さ */
const GROUND = 0.075;
const SHRINE = 1.62;
const AVATAR_SIZE = 0.72;
const WALK = { from: 2.02, to: 0.98, seconds: 2.3 };
/** 納めたあと、手を下ろして見上げている長さ */
const REST_SECONDS = 1.5;
/** 動きを減らす設定では、手を合わせた姿だけを見せる */
const CALM_SECONDS = 2.6;
const PETALS = 40;
const PETAL_COLORS: Record<Season, string> = { spring: '#ffd3df', summer: '#d4efa2', autumn: '#f2a65a', winter: '#ffffff' };
/** 両脇に立つ木 */
const TREES: Array<[PartId, number, number, number]> = [['cedar-1', -1.5, -1.05, 0.98], ['cedar-1', 1.55, -1.0, 0.92], ['pine-1', -1.8, 0.2, 0.78], ['maple-1', 1.8, 0.25, 0.78]];

/** 参拝した社の前で、旅の装いの分身が作法のとおりに手を合わせる */
export function useVisitScene({ avatar, partId, gestures, isFestive, sky, season, onStep, onEnd }: VisitSceneOptions) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isReady, setIsReady] = useState(false);
  const callbacks = useRef({ onStep, onEnd });
  callbacks.current = { onStep, onEnd };
  // 始まった時に決まったことだけで、最後まで通す
  const [scene] = useState({ avatar, partId, gestures, isFestive, sky, season });

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;
    let stage: Stage;
    try {
      stage = new Stage(container, false);
    } catch (error) {
      console.error('立体表示を始められませんでした:', error);
      callbacks.current.onEnd();
      return undefined;
    }
    const { isFestive, gestures, season } = scene;
    stage.hideIslets();
    stage.fit(3, { top: 0, bottom: 0, left: 0, right: 0 });
    stage.setAtmosphere(scene.sky, season);

    const place = (group: THREE.Object3D, x: number, z: number, scale: number, y = GROUND - 0.02) => {
      group.position.set(x, y, z);
      group.scale.setScalar(scale);
      stage.root.add(group);
      return group;
    };
    const objects = [
      place(stage.createObject(buildIslet(season), false), 0, 0.1, LAND, 0),
      place(stage.createObject(scene.partId ? buildPart(scene.partId, season) : buildHonden(3, season)), 0, -0.62, SHRINE),
      ...TREES.map(([id, x, z, scale]) => place(stage.createObject(buildPart(id, season)), x, z, scale)),
      ...[0.55, 1.13, 1.71].map(z => place(stage.createObject(buildPart('path-1', season), false), 0, z, 0.58, GROUND))
    ];

    const figure = createAvatar(stage, scene.avatar, true);
    figure.root.rotation.y = Math.PI;
    figure.root.scale.setScalar(AVATAR_SIZE);
    stage.root.add(figure.root);

    const random = createRandom(8);
    const petalMaterial = new THREE.MeshBasicMaterial({ color: PETAL_COLORS[season], side: THREE.DoubleSide, transparent: true, depthWrite: false });
    const petals = new THREE.InstancedMesh(new THREE.CircleGeometry(0.036, 6).scale(0.7, 1, 1), petalMaterial, PETALS);
    petals.frustumCulled = false;
    petals.visible = false;
    const paths = Array.from({ length: PETALS }, () => ({ angle: random() * 6.28, reach: 0.5 + random() * 1.5, rise: 0.7 + random() * 1.1, spin: random() * 6 }));
    stage.root.add(petals);

    const { calm } = stage;
    const walking = calm ? 0 : WALK.seconds;
    const praying = calm ? CALM_SECONDS : getGestureSeconds(gestures);
    const total = walking + praying + (calm ? 0 : REST_SECONDS);
    const matrix = new THREE.Matrix4();
    const turn = new THREE.Euler();
    let time = 0;
    let seen = -1;
    let isFirst = true;
    let hasEnded = false;
    const stopFrame = stage.onFrame((elapsed, delta) => {
      // 重い端末で飛ばないよう、1コマで進む長さを抑える
      time += Math.min(delta, 0.1);
      const t = Math.min(1, time / total);
      // 斜め後ろから寄り、社と横顔の両方を見せる
      const { clientWidth, clientHeight } = container;
      const upright = THREE.MathUtils.smoothstep(clientHeight / Math.max(1, clientWidth), 0.8, 1.7);
      const near = THREE.MathUtils.smoothstep(calm ? 1 : t, 0, 0.7);
      const distance = (4.6 - near * 0.7) * (1 + upright * 0.72);
      // 縦長の画面では、後ろへ回って社と分身を重ねる
      const angle = 0.98 - near * 0.2 - upright * 0.3;
      stage.controls.target.set(upright * 0.1, 0.62 + upright * 0.16, 0.28 - upright * 0.12);
      stage.camera.position.set(Math.sin(angle) * distance, 0.95 + distance * 0.17, 0.28 + Math.cos(angle) * distance);
      stage.camera.lookAt(stage.controls.target);

      const walked = calm ? 1 : Math.min(1, time / WALK.seconds);
      const eased = walked < 0.8 ? walked : 0.8 + 0.2 * (1 - Math.pow(1 - (walked - 0.8) / 0.2, 2));
      figure.root.position.set(0, GROUND + 0.02, THREE.MathUtils.lerp(WALK.from, WALK.to, eased));
      const since = time - walking;
      const rate = isFirst ? 1 : ease(delta, 12);
      isFirst = false;
      if (calm) figure.pose(PALMS, 1);
      else if (walked < 1) figure.pose(walkPose(time * 1.55), rate);
      else if (since < praying) figure.pose(gesturePose(gestures, since), ease(delta, 20));
      else figure.pose({ ...STAND, headX: -0.16 }, ease(delta, 5));
      const current = calm ? null : getGestureAt(gestures, since);
      const isDone = since >= praying && !calm;
      figure.setEyes(!calm && current?.gesture !== 'palms' && !(current?.gesture === 'bow' && current.t > 0.15 && current.t < 0.85) && !isBlinking(elapsed));

      const index = isDone ? gestures.length : current?.index ?? -1;
      if (index !== seen && index >= 0) {
        seen = index;
        callbacks.current.onStep(gestures[index] ?? 'done');
      }
      if (isDone && isFestive) {
        const age = Math.min(1, (since - praying) / (REST_SECONDS + 0.8));
        petals.visible = true;
        petalMaterial.opacity = 1 - age * age;
        const out = 1 - Math.pow(1 - age, 3);
        paths.forEach(({ angle: a, reach, rise, spin }, i) => {
          turn.set(spin + age * 7, spin * 2 + age * 5, 0);
          matrix.makeRotationFromEuler(turn);
          matrix.setPosition(Math.cos(a + age) * reach * out, 0.35 + rise * Math.sin(age * Math.PI * 0.8), 0.5 + Math.sin(a + age) * reach * out);
          petals.setMatrixAt(i, matrix);
        });
        petals.instanceMatrix.needsUpdate = true;
      }
      if (time >= total && !hasEnded) {
        hasEnded = true;
        callbacks.current.onEnd();
      }
    });
    setIsReady(true);

    return () => {
      stopFrame();
      [...objects, figure.root].forEach(object => {
        stage.root.remove(object);
        disposeObject(object);
      });
      petals.dispose();
      petals.geometry.dispose();
      petalMaterial.dispose();
      stage.dispose();
    };
  }, [scene]);

  return { containerRef, isReady };
}

export default useVisitScene;
