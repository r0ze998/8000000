import { useEffect, useRef, useState } from 'react';
import { AvatarFigure, createAvatar, ease, isBlinking, STAND, wavePose } from '../scene/avatar';
import { disposeObject, Stage } from '../scene/stage';
import { buildIslet } from '../scene/terrain';
import { Avatar, Season } from '../types';

const HOP_SECONDS = 0.5;
const WAVE_SECONDS = 1.7;
/** 1画素なぞったときに回る角度 */
const TURN = 0.012;

/** 姿を選ぶあいだ、小島の上に立つ見本。横になぞると回る */
export function useAvatarPreview(avatar: Avatar, season: Season) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [stage, setStage] = useState<Stage | null>(null);
  const [isFailed, setIsFailed] = useState(false);
  const figureRef = useRef<AvatarFigure | null>(null);
  const turnRef = useRef(0.25);
  const ageRef = useRef(0);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;
    let next: Stage;
    try {
      next = new Stage(container, false);
    } catch (error) {
      console.error('立体表示を始められませんでした:', error);
      setIsFailed(true);
      return undefined;
    }
    next.hideIslets();
    next.fit(1.5, { top: 0, bottom: 0, left: 0, right: 0 });
    const stopFrame = next.onFrame((elapsed, delta) => {
      next.camera.position.set(0, 0.95, 4);
      next.controls.target.set(0, 0.53, 0);
      next.camera.lookAt(next.controls.target);
      const figure = figureRef.current;
      if (!figure) return;
      ageRef.current += delta;
      const age = next.calm ? 9 : ageRef.current;
      figure.root.rotation.y += (turnRef.current - figure.root.rotation.y) * (next.calm ? 1 : ease(delta, 12));
      // 選び替えるたびに、小さく跳ねる
      figure.root.position.y = 0.05 + (age < HOP_SECONDS ? Math.sin((age / HOP_SECONDS) * Math.PI) * 0.14 : 0);
      const isWaving = age > 3 && age < 3 + WAVE_SECONDS;
      figure.pose(isWaving ? wavePose(age) : { ...STAND, chest: next.calm ? 0 : Math.sin(elapsed * 1.9) * 0.012 }, next.calm ? 1 : ease(delta, 8));
      figure.setEyes(next.calm || !isBlinking(elapsed));
    });
    setStage(next);

    const canvas = next.renderer.domElement;
    // 縦のなぞりは、小窓のスクロールに譲る
    canvas.style.touchAction = 'pan-y';
    let last: number | null = null;
    const handleDown = (event: PointerEvent) => {
      last = event.clientX;
      canvas.setPointerCapture(event.pointerId);
    };
    const handleMove = (event: PointerEvent) => {
      if (last === null) return;
      turnRef.current += (event.clientX - last) * TURN;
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
      figureRef.current = null;
      next.dispose();
      setStage(null);
    };
  }, []);

  useEffect(() => {
    if (!stage) return undefined;
    // 夜でも色を見くらべられるよう、いつも昼の光で見せる
    stage.setAtmosphere('day', season);
    const islet = stage.createObject(buildIslet(season), false);
    stage.root.add(islet);
    return () => {
      stage.root.remove(islet);
      disposeObject(islet);
    };
  }, [stage, season]);

  useEffect(() => {
    if (!stage) return undefined;
    const figure = createAvatar(stage, avatar);
    figure.root.rotation.y = turnRef.current;
    figureRef.current = figure;
    ageRef.current = 0;
    stage.root.add(figure.root);
    return () => {
      figureRef.current = null;
      stage.root.remove(figure.root);
      disposeObject(figure.root);
    };
  }, [stage, avatar]);

  /** ボタンで回す。1回で8分の1周 */
  const turn = (steps: number) => {
    turnRef.current += (steps * Math.PI) / 4;
  };

  return { containerRef, isFailed, turn };
}

export default useAvatarPreview;
