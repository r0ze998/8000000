import { useEffect, useRef, useState } from 'react';
import { buildPart } from '../scene/models';
import { createParcel, Parcel } from '../scene/parcel';
import { Stage } from '../scene/stage';
import { CharmId } from '../types';

const OPEN_SECONDS = 0.95;
/** 紙がこれだけ開いてから、中の品が起き上がる */
const RISE_AT = 0.38;
const RISE_SECONDS = 0.62;
/** 一周にかける秒数 */
const TURN_SECONDS = 14;
/** 1画素なぞったときに回る角度 */
const TURN = 0.012;
const FACE = 0.42;

/** 行きすぎて、少し戻る */
const spring = (t: number) => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2;

/** 包みをほどき、縁起物をゆっくり回して見せる。横になぞると回せる */
export function useCharmScene(id: CharmId, isOpened: boolean) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isFailed, setIsFailed] = useState(false);
  const isOpenedRef = useRef(isOpened);
  isOpenedRef.current = isOpened;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;
    let stage: Stage;
    try {
      stage = new Stage(container, false);
    } catch (error) {
      console.error('立体表示を始められませんでした:', error);
      setIsFailed(true);
      return undefined;
    }
    stage.hideSurroundings();
    // 夜でも色が分かるよう、いつも昼の光で見せる
    stage.setAtmosphere('day', 'summer');
    stage.fit(1.2, { top: 0, bottom: 0, left: 0, right: 0 });

    const parcel: Parcel = createParcel(stage);
    const charm = stage.createObject(buildPart(id, 'summer'), true, false);
    charm.position.y = 0.02;
    charm.visible = false;
    stage.root.add(parcel.root, charm);

    let age = isOpenedRef.current ? Infinity : 0;
    let turned = FACE;
    let last: number | null = null;
    const stopFrame = stage.onFrame((elapsed, delta) => {
      stage.camera.position.set(0, 1.5, 3.72);
      stage.controls.target.set(0, 0.45, 0);
      stage.camera.lookAt(stage.controls.target);
      if (!isOpenedRef.current) {
        // 待つあいだは、ときどき小さく揺れて、押せることを伝える
        const beat = stage.calm ? 1 : elapsed % 2.6;
        parcel.root.rotation.z = beat < 0.5 ? Math.sin(beat * Math.PI * 6) * 0.045 * (1 - beat * 2) : 0;
        return;
      }
      age = stage.calm ? Infinity : age + delta;
      parcel.root.rotation.z = 0;
      parcel.open(Math.min(1, age / OPEN_SECONDS));
      const rise = Math.min(1, Math.max(0, (age - RISE_AT) / RISE_SECONDS));
      charm.visible = rise > 0;
      charm.scale.setScalar(Math.max(0.001, spring(rise)));
      if (last === null && !stage.calm && rise === 1) turned += (delta / TURN_SECONDS) * Math.PI * 2;
      charm.rotation.y = turned - (1 - rise) * 1.6;
    });

    const canvas = stage.renderer.domElement;
    // 縦のなぞりは、小窓のスクロールに譲る
    canvas.style.touchAction = 'pan-y';
    const handleDown = (event: PointerEvent) => {
      if (!isOpenedRef.current) return;
      last = event.clientX;
      canvas.setPointerCapture(event.pointerId);
    };
    const handleMove = (event: PointerEvent) => {
      if (last === null) return;
      turned += (event.clientX - last) * TURN;
      last = event.clientX;
    };
    const handleUp = () => {
      last = null;
    };
    canvas.addEventListener('pointerdown', handleDown);
    canvas.addEventListener('pointermove', handleMove);
    canvas.addEventListener('pointerup', handleUp);
    canvas.addEventListener('pointercancel', handleUp);
    return () => {
      stopFrame();
      stage.dispose();
    };
  }, [id]);

  return { containerRef, isFailed };
}

export default useCharmScene;
