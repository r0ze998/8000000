import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Gesture } from '../constants/manner';
import { createAvatar, ease, isBlinking, Pose, SEIZA } from '../scene/avatar';
import { getGestureAt, gesturePose, getGestureSeconds } from '../scene/avatarWalk';
import { buildRoom, buildRoomItem, FLAMES, ROOM_SPOTS } from '../scene/room';
import { createDoorGlow, createFlame, createSunbeam, disposeLight, Flame } from '../scene/roomLight';
import { disposeObject, Inset, Stage } from '../scene/stage';
import { Avatar, RoomItemId, RoomPlace, Season, Sky } from '../types';

interface RoomSceneOptions {
  isGrand: boolean;
  isResting: boolean;
  /** 今日、毎月一日のお供えを新しくした */
  isRenewed: boolean;
  items: Array<{ place: RoomPlace; id: RoomItemId }>;
  /** 寄って見ている所 */
  place: RoomPlace | null;
  avatar: Avatar | null;
  isTraveling: boolean;
  gestures: Gesture[];
  sky: Sky;
  season: Season;
  inset: Inset;
  onTap: (place: RoomPlace) => void;
  onStep: (step: Gesture) => void;
  /** 作法を終え、御扉から光がもれはじめた */
  onGlow: () => void;
}

/** 視点の動ける範囲 */
const BOUNDS = new THREE.Box3(new THREE.Vector3(-1.6, 0.3, -1.3), new THREE.Vector3(1.6, 1.4, 0.9));

interface View {
  at: [number, number, number];
  angle: number;
  rise: number;
  /** 見せたい範囲の、幅と高さの半分 */
  width: number;
  height: number;
}

/** 部屋の全体。縦長の画面では、御扉の前を大きく見せる */
const WHOLE: View = { at: [0, 0.82, -0.25], angle: 0.4, rise: 0.4, width: 2.75, height: 1.75 };
const TALL: View = { at: [0, 0.78, -0.3], angle: 0.3, rise: 0.46, width: 1.8, height: 1.75 };
const VIEWS: Record<RoomPlace, View> = {
  offering: { at: [0, 0.42, -0.22], angle: 0.26, rise: 0.42, width: 0.78, height: 0.6 },
  light: { at: [0, 0.6, -0.4], angle: 0.24, rise: 0.3, width: 1.4, height: 0.95 },
  flower: { at: [0, 0.6, -0.42], angle: 0.2, rise: 0.26, width: 1.1, height: 0.95 },
  seat: { at: [0, 0.3, 0.75], angle: 0.5, rise: 0.5, width: 1.05, height: 0.8 },
  veil: { at: [0, 1.2, -1.2], angle: 0.16, rise: 0.12, width: 1.45, height: 0.95 },
  left: { at: [-1.4, 0.6, 0.45], angle: 0.72, rise: 0.24, width: 0.95, height: 0.9 },
  right: { at: [1.4, 0.55, 0.45], angle: -0.4, rise: 0.3, width: 0.98, height: 0.9 },
  wall: { at: [0, 0.98, -1.2], angle: 0.1, rise: 0.12, width: 2.35, height: 1.2 }
};

/** 御扉の前を見るときは、手前に座る分身を外す */
const CLEARED: Array<RoomPlace | null> = ['offering', 'light', 'flower', 'veil', 'wall'];

/** 敷物の上に座る高さ */
const SEATS: Partial<Record<RoomItemId, number>> = { round: 0.05, tatami: 0.14, felt: 0.11 };
const AVATAR_SIZE = 0.94;
/** 置いた品が、ふわりと収まるまで */
const SETTLE_SECONDS = 0.45;
/** 手を合わせ終えて、御扉から光がもれている長さ */
export const GLOW_SECONDS = 7;

/** 座ったまま、上半身だけで作法を行う */
const kneel = ({ lean, bodyZ, headX, leftSwing, leftOut, rightSwing, rightOut }: Pose): Pose => ({
  ...SEIZA, lean: lean * 0.92, bodyZ, headX, leftSwing, leftOut, rightSwing, rightOut, busy: 1
});

interface Placed {
  id: RoomItemId;
  groups: THREE.Group[];
  flames: Flame[];
  /** 置いた時刻。はじめから置いてあれば、動かさない */
  since: number | null;
}

/** 社の中の立体。containerRef を付けた要素の中に描く */
export function useRoomScene({ isGrand, isResting, isRenewed, items, place, avatar, isTraveling, gestures, sky, season, inset, onTap, onStep, onGlow }: RoomSceneOptions) {
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<Stage | null>(null);
  const placedRef = useRef(new Map<RoomPlace, Placed>());
  const lampsRef = useRef<THREE.PointLight[]>([]);
  const seatRef = useRef(0);
  /** 作法を始めた時刻 */
  const prayedAt = useRef<number | null>(null);
  const isRestingRef = useRef(isResting);
  isRestingRef.current = isResting;
  const callbacks = useRef({ onTap, onStep, onGlow, gestures });
  callbacks.current = { onTap, onStep, onGlow, gestures };
  const viewRef = useRef({ place, inset });
  viewRef.current = { place, inset };
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [isPraying, setIsPraying] = useState(false);

  const look = useCallback((isInstant: boolean) => {
    const stage = stageRef.current;
    const container = containerRef.current;
    if (!stage || !container) return;
    const { place, inset } = viewRef.current;
    const width = container.clientWidth - inset.left - inset.right;
    const height = container.clientHeight - inset.top - inset.bottom;
    const view = place ? VIEWS[place] : width < height * 1.25 ? TALL : WHOLE;
    stage.lookAt(new THREE.Vector3(...view.at), view.angle, view.rise, view.width, view.height, isInstant);
  }, []);

  // 部屋
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;
    let stage: Stage;
    try {
      stage = new Stage(container, true);
    } catch (error) {
      console.error('立体表示を始められませんでした:', error);
      setStatus('error');
      return undefined;
    }
    stageRef.current = stage;
    const placed = placedRef.current;
    stage.fit(2, viewRef.current.inset);
    const door = createDoorGlow();
    stage.root.add(door.root);
    const lamps = [-1, 1].map(() => {
      const lamp = new THREE.PointLight('#ffc684', 0, 4.2, 1.5);
      stage.root.add(lamp);
      return lamp;
    });
    lampsRef.current = lamps;

    const stopFrame = stage.onFrame(elapsed => {
      placed.forEach(item => {
        if (!stage.calm) item.flames.forEach(flame => flame.update(elapsed));
        if (item.since === null) return;
        const t = stage.calm ? 1 : Math.min(1, (performance.now() - item.since) / 1000 / SETTLE_SECONDS);
        // 少し行き過ぎてから収まる
        const size = 1 + Math.sin(t * Math.PI) * 0.07 - (1 - t) ** 3 * 0.35;
        item.groups.forEach(group => group.scale.setScalar(size));
        if (t === 1) item.since = null;
      });
      const began = prayedAt.current;
      const since = began === null ? -1 : (performance.now() - began) / 1000 - getGestureSeconds(callbacks.current.gestures);
      const t = since / GLOW_SECONDS;
      // すっと満ちて、ゆっくり引く
      const glow = t > 0 && t < 1 && !isRestingRef.current ? Math.min(1, t * 6) * (1 - t) ** 1.3 : 0;
      door.setPower(glow);
      lamps.forEach((lamp, i) => {
        const wave = stage.calm ? 0 : Math.sin(elapsed * 6.7 + i * 3) * 0.05 + Math.sin(elapsed * 11.3 + i) * 0.04;
        lamp.intensity = ((lamp.userData.power ?? 0) + glow * 1.3) * (1 + wave);
      });
    });

    // なぞって回す操作と区別して、軽く押したときだけ選ぶ
    const canvas = stage.renderer.domElement;
    let down: { x: number; y: number; id: number } | null = null;
    const handleDown = (event: PointerEvent) => {
      down = event.isPrimary ? { x: event.clientX, y: event.clientY, id: event.pointerId } : null;
    };
    const handleUp = (event: PointerEvent) => {
      const from = down;
      down = null;
      if (!from || from.id !== event.pointerId || Math.hypot(event.clientX - from.x, event.clientY - from.y) > 8) return;
      const bounds = canvas.getBoundingClientRect();
      const raycaster = new THREE.Raycaster();
      raycaster.setFromCamera(
        new THREE.Vector2(((event.clientX - bounds.left) / bounds.width) * 2 - 1, -((event.clientY - bounds.top) / bounds.height) * 2 + 1),
        stage.camera
      );
      const hit = raycaster.intersectObjects(stage.root.children.filter(child => child.visible), true)[0];
      for (let object: THREE.Object3D | null = hit?.object ?? null; object; object = object.parent) {
        if (object.userData.isAvatar) {
          startPrayer();
          return;
        }
        if (object.userData.place) {
          callbacks.current.onTap(object.userData.place as RoomPlace);
          return;
        }
      }
    };
    canvas.addEventListener('pointerdown', handleDown);
    canvas.addEventListener('pointerup', handleUp);
    const observer = new ResizeObserver(() => look(true));
    observer.observe(container);
    look(true);
    setStatus('ready');

    return () => {
      observer.disconnect();
      canvas.removeEventListener('pointerdown', handleDown);
      canvas.removeEventListener('pointerup', handleUp);
      stopFrame();
      disposeLight(door.root);
      placed.forEach(item => item.flames.forEach(flame => disposeLight(flame.root)));
      placed.clear();
      stageRef.current = null;
      stage.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [look]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return undefined;
    const room = stage.createObject(buildRoom(isGrand, isResting, isRenewed), true, false);
    stage.root.add(room);
    return () => {
      stage.root.remove(room);
      disposeObject(room);
    };
  }, [isGrand, isResting, isRenewed]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return undefined;
    stage.enterRoom(BOUNDS, sky, season);
    const beam = createSunbeam(sky);
    stage.root.add(beam);
    return () => {
      stage.root.remove(beam);
      disposeLight(beam);
    };
  }, [sky, season]);

  // 品
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const placed = placedRef.current;
    const isFirst = placed.size === 0;
    const wanted = new Map(items.map(({ place, id }) => [place, id]));
    placed.forEach((item, key) => {
      if (wanted.get(key) === item.id) return;
      item.flames.forEach(flame => {
        flame.root.removeFromParent();
        disposeLight(flame.root);
      });
      item.groups.forEach(group => {
        stage.root.remove(group);
        disposeObject(group);
      });
      placed.delete(key);
    });
    wanted.forEach((id, key) => {
      if (placed.has(key)) return;
      const flames: Flame[] = [];
      const groups = ROOM_SPOTS[key].map(({ at, turn }, i) => {
        const builder = buildRoomItem(id, season);
        // 影を落とすと、壁の絵にすじが出る
        const group = stage.createObject(builder, key !== 'wall');
        group.position.set(...at);
        group.rotation.y = turn;
        group.userData.place = key;
        const size = FLAMES[id];
        const wick = builder.lights[0];
        if (size && wick) {
          const flame = createFlame(size, i);
          flame.root.position.copy(wick);
          group.add(flame.root);
          flames.push(flame);
        }
        stage.root.add(group);
        return group;
      });
      placed.set(key, { id, groups, flames, since: isFirst ? null : performance.now() });
    });
    seatRef.current = SEATS[wanted.get('seat') as RoomItemId] ?? 0.01;
  }, [items, season]);

  // 灯りの照り返し
  const light = items.find(item => item.place === 'light')?.id;
  useEffect(() => {
    const power = light ? { dawn: 0.55, day: 0.25, dusk: 1.1, night: 1.9 }[sky] : 0;
    lampsRef.current.forEach((lamp, i) => {
      const spot = ROOM_SPOTS.light[i];
      if (!spot) return;
      lamp.position.set(spot.at[0], light === 'hanging' ? 0.95 : 0.85, spot.at[2] + 0.22);
      lamp.userData.power = power;
    });
  }, [light, sky]);

  // 分身
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || !avatar) return undefined;
    const figure = createAvatar(stage, avatar, isTraveling);
    figure.root.userData.isAvatar = true;
    figure.root.scale.setScalar(AVATAR_SIZE);
    figure.root.rotation.y = Math.PI;
    stage.root.add(figure.root);
    figure.pose(SEIZA, 1);
    let seen = -1;
    const stopFrame = stage.onFrame((elapsed, delta) => {
      figure.root.visible = !CLEARED.includes(viewRef.current.place);
      figure.root.position.set(0, seatRef.current, 0.76);
      const { gestures, onStep } = callbacks.current;
      const time = prayedAt.current === null ? Infinity : (performance.now() - prayedAt.current) / 1000;
      if (time < getGestureSeconds(gestures)) {
        const current = getGestureAt(gestures, time);
        figure.pose(current ? kneel(gesturePose(gestures, time)) : SEIZA, ease(delta, 16));
        figure.setEyes(!(current?.gesture === 'palms' || current?.gesture === 'bow'));
        if (current && current.index !== seen) {
          seen = current.index;
          onStep(current.gesture);
        }
        return;
      }
      if (seen !== -1) {
        seen = -1;
        setIsPraying(false);
        callbacks.current.onGlow();
      }
      // ときどき、こちらを振り返る
      const turn = stage.calm ? 0 : THREE.MathUtils.smoothstep(Math.sin(elapsed * 0.42 - 0.6), 0.55, 0.8);
      const breath = stage.calm ? 0 : Math.sin(elapsed * 1.6) * 0.012;
      figure.pose({ ...SEIZA, twist: turn * -0.35, headY: turn * -0.95, chest: breath, headX: SEIZA.headX * (1 - turn) }, ease(delta, 5));
      figure.setEyes(!isBlinking(elapsed));
    });
    return () => {
      stopFrame();
      prayedAt.current = null;
      setIsPraying(false);
      stage.root.remove(figure.root);
      disposeObject(figure.root);
    };
  }, [avatar, isTraveling]);

  const startPrayer = useCallback(() => {
    const began = prayedAt.current;
    if (began !== null && (performance.now() - began) / 1000 < getGestureSeconds(callbacks.current.gestures)) return;
    prayedAt.current = performance.now();
    setIsPraying(true);
  }, []);

  const { top, bottom, left, right } = inset;
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    stage.fit(2, { top, bottom, left, right });
    look(false);
  }, [place, top, bottom, left, right, look]);

  return { containerRef, status, isPraying, startPrayer };
}

export default useRoomScene;
