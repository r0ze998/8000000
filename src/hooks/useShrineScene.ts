import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { isTreeId } from '../constants/trees';
import { TIE_STAGES } from '../constants/ujigami';
import { buildFind, buildGlint } from '../scene/finds';
import { createFoundingLight, setHondenRise } from '../scene/founding';
import { callGuest, createGuest, moveGuest, noticeOthers, placeGuest, placeTrace, seatAt, setSurroundings } from '../scene/guests';
import { getAir } from '../scene/air';
import { buildBirthLamps } from '../scene/lamps';
import { buildNewRope, buildOwnMatsuri } from '../scene/matsuri';
import { createLand, createPlaced } from '../scene/precinct';
import { createAvatar } from '../scene/avatar';
import { AvatarWalk } from '../scene/avatarWalk';
import { buildSign, SignId } from '../scene/signs';
import { disposeObject, FOLLOW_DISTANCE, Inset, Stage, toFollowDirection } from '../scene/stage';
import { buildUjigami } from '../scene/ujigami';
import { Gesture } from '../constants/manner';
import { Avatar, GuestId, IslandId, PartId, PlacedPart, Season, Sky, Trace, Ujigami } from '../types';
import { IslandField, IslandHit, IslandView } from '../scene/islandField';
import { isGuestPair } from '../constants/guestLines';
import { GuestMood, PresentGuest } from '../utils/guests';
import { Act, Plan, Spot } from '../utils/stroll';

export interface Cell {
  x: number;
  y: number;
}

interface ShrineSceneOptions {
  radius: number;
  placed: PlacedPart[];
  /** 絵馬と結び所に、自分で掛けた数 */
  hung?: Partial<Record<PartId, number>>;
  sky: Sky;
  season: Season;
  inset: Inset;
  /** 置ける場所。部品を選んでいるときだけ渡す */
  openCells?: Cell[];
  /** 印をつけるマス */
  focusCell?: Cell | null;
  /** いまの候。舞うものと、地面の花が変わる */
  kou?: number;
  /** 手前に浮かぶ、暦の小島の景色 */
  sign?: SignId | null;
  onSignTap?: () => void;
  /** 生まれた候なら、社殿の前に灯をともす。その人の星の色 */
  birthLamps?: string;
  /** 社殿の前の、祭りの飾り */
  dressing?: 'matsuri' | 'mikoshi' | 'rope';
  /** 向こうに浮かぶ、氏神さまの小島 */
  ujigami?: UjigamiView | null;
  /** 境内のまわりの小島。渡さなければ、飾りの小島を浮かべる */
  islands?: IslandView[];
  /** 渡っている小島と、選んでいる場所 */
  islandId?: IslandId | null;
  islandSlot?: number | null;
  /** 小島を押したとき。渡っている間に島の外を押すと null */
  onIslandTap?: (hit: IslandHit | null) => void;
  onUjigamiTap?: () => void;
  /** 社殿を押したとき */
  onHondenTap?: () => void;
  /** ほかの画面を重ねている間、描画を休む */
  isPaused?: boolean;
  /** 島だけを眺めている。切り替わるときは、構図をゆっくり直す */
  isViewing?: boolean;
  /** 手もとの部品を開いている。眺めと同じように、島をゆっくり収め直す */
  isArranging?: boolean;
  onCellTap?: (cell: Cell, partCell: Cell | null, guest: GuestId | null, trace: GuestId | null) => void;
  guests?: PresentGuest[];
  /** 来客のなじみ具合と、そばにある好きなもの */
  moods?: GuestMood[];
  /** 近くに寄って見せる来客 */
  focusGuest?: GuestId | null;
  /** 来客を迎える置き方がそろったマス。光らせる */
  readyCells?: Cell[];
  /** 留守の間に来た生きものが残したもの */
  traces?: Trace[];
  focusTrace?: GuestId | null;
  /** 境内を歩く分身。null なら出さない */
  avatar?: Avatar | null;
  /** 今日、実際の神社に参拝した。旅姿になる */
  isTraveling?: boolean;
  /** 分身が社殿の前で行う作法 */
  gestures?: Gesture[];
  /** 分身に寄って、追いかける */
  isAvatarFocused?: boolean;
  /** 開いたときに、分身のそばから見せる */
  isOpening?: boolean;
  onAvatarTap?: () => void;
  onAvatarAct?: (act: Act) => void;
  interactive?: boolean;
  autoRotate?: boolean;
  /** 神社が生まれる場面。何も無い島に光だけがあり、isRisen で社が現れる。途中で外さない */
  founding?: { breath: number; isRisen: boolean };
}

export interface UjigamiView extends Pick<Ujigami, 'shrineId' | 'shrineName'> {
  /** TIE_STAGES の番号 */
  stage: number;
  /** 今日参拝して、灯りがともっている */
  isLit: boolean;
  /** 今日が例祭 */
  isFestival: boolean;
}

type SceneStatus = 'ready' | 'error';

/** 風に揺れるもの */
const isSwaying = (id: PartId) => isTreeId(id) || id === 'flag-1' || id === 'goshinboku-1';
/** 暦の小島のある向きと、土地の縁からの間 */
const SIGN_AT = [-0.117, 0.992] as const;
const SIGN_GAP = 1.95;
/** 氏神さまの小島の場所と大きさ。土地の半径の何倍か。通うほど、はじめから終わりへ近づく */
const UJIGAMI_FROM = { at: [-0.22, 0.3, -1.98], scale: 0.15 } as const;
/** 押せる範囲の半径。小島の土台とほぼ同じ */
const UJIGAMI_TAP = 1.45;
const UJIGAMI_TO = { at: [0.1, 0.16, -1.62], scale: 0.3 } as const;
const NO_HUNG: Partial<Record<PartId, number>> = {};
const NO_CELLS: Cell[] = [];
const NO_GUESTS: PresentGuest[] = [];
const NO_MOODS: GuestMood[] = [];
const NO_TRACES: Trace[] = [];
const NO_GESTURES: Gesture[] = [];
/** 分身を押せる範囲の半径と、その中心の高さ */
/** これより長く離れていたら、戻ったときにも開く場面を見せる */
const REOPEN_AFTER = 5 * 60 * 1000;
/** 開く場面で比べる、道の数 */
const OPENING_DRAFTS = 40;
/** 進む向きから見た視点の方角。0 は真正面 */
const OPENING_TURNS = [0.6, 1, 1.4, 1.8, 2.3, 2.8].flatMap(turn => [turn, -turn]);
/** 視点の高さ。物に囲まれているときは、上から見る */
const OPENING_RISES = [0.42, 0.75];
/** これより良い組み合わせが見つかったら、比べるのをやめる */
const OPENING_ENOUGH = 0.12;
const HONDEN_BOX = new THREE.Box3(new THREE.Vector3(-0.85, 0, -0.85), new THREE.Vector3(0.85, 2, 0.85));

const turnBetween = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

interface Opening {
  plan: Plan;
  view: THREE.Vector3;
}

/**
 * 物に隠れず、顔の見える道と視点の組み合わせを選ぶ。
 * 形そのものと比べると開くのが遅れるので、物を囲む箱で確かめる
 */
const chooseOpening = (walk: AvatarWalk, objects: THREE.Object3D[]): Opening | null => {
  // 敷石のような低い物は、隠さない
  const boxes = [HONDEN_BOX, ...objects.map(object => new THREE.Box3().setFromObject(object))].filter(({ max }) => max.y > 0.15);
  const ray = new THREE.Ray();
  const hit = new THREE.Vector3();
  const isHidden = ({ x, y }: Spot, view: THREE.Vector3) =>
    [0.75, 0.45, 0.15].some(height => {
      ray.origin.set(x, height, y);
      ray.direction.copy(view);
      return boxes.some(box => ray.intersectBox(box, hit) !== null && hit.distanceTo(ray.origin) < FOLLOW_DISTANCE);
    });
  let best: Opening | null = null;
  let least = Infinity;
  for (let i = 0; i < OPENING_DRAFTS && least > OPENING_ENOUGH; i += 1) {
    const plan = walk.draftOpening();
    if (!plan) break;
    // そばにいる間に通る所は、どこでも見えること。角を曲がっても、後ろ姿にならないこと
    const near = plan.route.slice(0, 3);
    const from = near[0] as Spot;
    const steps = near.length > 1 ? near.slice(1).map((spot, k) => [near[k] as Spot, spot] as const) : [[from, plan.face as Spot] as const];
    const facings = steps.map(([a, b]) => Math.atan2(b.x - a.x, b.y - a.y));
    const facing = facings[0] as number;
    const spots = near.length > 1 ? [from, ...steps.flatMap(([a, b]) => [{ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, b])] : [from];
    for (const rise of OPENING_RISES) {
      for (const turn of OPENING_TURNS) {
        const angle = facing + turn;
        const back = Math.max(...facings.map(other => turnBetween(angle, other)));
        let score = Math.max(0, back - 1.2) * 0.5 + (rise - 0.42) * 0.3;
        if (score >= least) continue;
        const view = toFollowDirection(angle, rise);
        for (const spot of spots) {
          if (score >= least) break;
          if (isHidden(spot, view)) score += 2 / spots.length;
        }
        if (score < least) {
          least = score;
          best = { plan, view };
        }
      }
    }
  }
  return best;
};
const AVATAR_TAP = { radius: 0.4, height: 0.36 } as const;
const cellKey = ({ x, y }: Cell) => `${x},${y}`;

/** 境内の立体。containerRef を付けた要素の中に描く */
export function useShrineScene({
  radius,
  placed,
  hung = NO_HUNG,
  sky,
  season,
  inset,
  openCells = NO_CELLS,
  focusCell = null,
  kou,
  sign = null,
  birthLamps,
  dressing,
  onSignTap,
  ujigami = null,
  onUjigamiTap,
  islands,
  islandId = null,
  islandSlot = null,
  onIslandTap,
  onHondenTap,
  isPaused = false,
  isViewing = false,
  isArranging = false,
  onCellTap,
  guests = NO_GUESTS,
  moods = NO_MOODS,
  focusGuest = null,
  readyCells = NO_CELLS,
  traces = NO_TRACES,
  focusTrace = null,
  avatar = null,
  isTraveling = false,
  gestures = NO_GESTURES,
  isAvatarFocused = false,
  isOpening = false,
  onAvatarTap,
  onAvatarAct,
  interactive = true,
  autoRotate = false,
  founding
}: ShrineSceneOptions) {
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<Stage | null>(null);
  const foundingRef = useRef(founding);
  foundingRef.current = founding;
  const landRef = useRef<THREE.Group | null>(null);
  const partsRef = useRef(new Map<string, { object: THREE.Group; item: PlacedPart }>());
  const guestsRef = useRef(new Map<GuestId, THREE.Group>());
  const moodsRef = useRef(moods);
  moodsRef.current = moods;
  const tracesRef = useRef(new Map<GuestId, THREE.Group>());
  const markersRef = useRef<THREE.Group | null>(null);
  const readyRef = useRef<THREE.Group | null>(null);
  const focusRef = useRef<THREE.Mesh | null>(null);
  const signRef = useRef<THREE.Group | null>(null);
  const onCellTapRef = useRef(onCellTap);
  const ujigamiRef = useRef<THREE.Group | null>(null);
  const onSignTapRef = useRef(onSignTap);
  const onUjigamiTapRef = useRef(onUjigamiTap);
  const onHondenTapRef = useRef(onHondenTap);
  const onIslandTapRef = useRef(onIslandTap);
  const fieldRef = useRef<IslandField | null>(null);
  const islandIdRef = useRef(islandId);
  islandIdRef.current = islandId;
  const walkRef = useRef<AvatarWalk | null>(null);
  const onAvatarTapRef = useRef(onAvatarTap);
  const onAvatarActRef = useRef(onAvatarAct);
  const isPlacingRef = useRef(false);
  isPlacingRef.current = openCells.length > 0;
  const radiusRef = useRef(radius);
  radiusRef.current = radius;
  const [status, setStatus] = useState<SceneStatus>('ready');

  useEffect(() => {
    onCellTapRef.current = onCellTap;
    onSignTapRef.current = onSignTap;
    onUjigamiTapRef.current = onUjigamiTap;
    onHondenTapRef.current = onHondenTap;
    onIslandTapRef.current = onIslandTap;
    onAvatarTapRef.current = onAvatarTap;
    onAvatarActRef.current = onAvatarAct;
  }, [onCellTap, onSignTap, onUjigamiTap, onHondenTap, onIslandTap, onAvatarTap, onAvatarAct]);

  useEffect(() => {
    stageRef.current?.setPaused(isPaused);
  }, [isPaused]);

  // 舞台
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;

    let stage: Stage;
    try {
      stage = new Stage(container, interactive);
    } catch (error) {
      console.error('立体表示を始められませんでした:', error);
      setStatus('error');
      return undefined;
    }
    stageRef.current = stage;
    stage.controls.autoRotate = autoRotate && !stage.calm;
    stage.controls.autoRotateSpeed = 0.7;

    const parts = partsRef.current;
    const visitors = guestsRef.current;
    const finds = tracesRef.current;
    const markers = new THREE.Group();
    markersRef.current = markers;
    const focus = new THREE.Mesh(
      new THREE.RingGeometry(0.56, 0.66, 4, 1, Math.PI / 4),
      new THREE.MeshBasicMaterial({ color: '#d63f26', side: THREE.DoubleSide, depthTest: false, transparent: true })
    );
    focus.rotation.x = -Math.PI / 2;
    focus.position.y = 0.09;
    focus.renderOrder = 2;
    focus.visible = false;
    focusRef.current = focus;
    stage.root.add(markers, focus);
    const light = foundingRef.current ? createFoundingLight() : null;
    if (light) stage.root.add(light.root);
    let risenAt: number | null = null;

    const stopFrame = stage.onFrame((elapsed, delta) => {
      const birth = foundingRef.current;
      if (light && birth) {
        if (birth.isRisen && risenAt === null) risenAt = elapsed;
        const since = risenAt === null ? null : stage.calm ? 99 : elapsed - risenAt;
        light.update(elapsed, delta, birth.breath, since);
        const honden = landRef.current?.userData.honden as THREE.Object3D | undefined;
        if (honden) setHondenRise(honden, since);
      }
      markers.children.forEach(marker => {
        ((marker as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.7 + Math.sin(elapsed * 3.2) * 0.2;
      });
      const islet = signRef.current;
      if (islet && !stage.calm) islet.position.y = (islet.userData.y as number) + Math.sin(elapsed * 0.8) * 0.05;
      const home = ujigamiRef.current;
      if (home && !stage.calm) home.position.y = (home.userData.y as number) + Math.sin(elapsed * 0.5 + 2) * 0.06;
      fieldRef.current?.update(elapsed, delta);
      walkRef.current?.update(elapsed, delta);
      if (!stage.calm) {
        const walker = walkRef.current?.root;
        noticeOthers(visitors, walker?.visible ? walker.position : null, id => moodsRef.current.some(mood => mood.id === id && mood.isFamiliar), isGuestPair);
        visitors.forEach(object => moveGuest(object, elapsed, delta));
      }
      if (!stage.calm) {
        finds.forEach(object => {
          const glint = object.userData.glint as THREE.Object3D;
          glint.position.y = 0.55 + Math.sin(elapsed * 2 + object.position.x) * 0.06;
          glint.rotation.y = elapsed * 1.6;
          glint.scale.setScalar(1 + Math.sin(elapsed * 3.1 + object.position.z) * 0.14);
        });
      }
      const ready = readyRef.current;
      if (ready && !stage.calm) {
        const age = (ready.userData.age = (ready.userData.age as number) + delta);
        ready.children.forEach((object, i) => {
          const t = THREE.MathUtils.smootherstep(age - i * 0.12, 0.1, 0.7);
          if (object.userData.isRing) object.scale.setScalar(0.4 + t * 0.6);
          else {
            object.position.y = (object.userData.y as number) - (1 - t) * 0.5 + Math.sin(elapsed * 2 + i) * 0.05;
            object.rotation.y = elapsed * 1.6;
            object.scale.setScalar(Math.max(0.001, t * 1.5));
          }
        });
      }
      parts.forEach(({ object, item }) => {
        // 置いた瞬間に弾む
        const age = (object.userData.age = (object.userData.age as number) + delta);
        const pop = stage.calm || age > 0.5 ? 1 : 1 + Math.sin(Math.min(1, age / 0.5) * Math.PI * 2.5) * 0.16 * (1 - age / 0.5);
        if (foundingRef.current) object.scale.setScalar(stage.calm ? 1 : Math.max(0.001, THREE.MathUtils.smootherstep(age, 0, 2.2)));
        else object.scale.set(2 - pop, pop, 2 - pop);
        if (!stage.calm && isSwaying(item.partId)) {
          object.rotation.z = Math.sin(elapsed * 1.1 + item.x * 1.7 + item.y) * 0.018;
        }
      });
    });

    // なぞって回す操作と区別して、軽く押したときだけマスを選ぶ
    const canvas = stage.renderer.domElement;
    let down: { x: number; y: number; id: number; isSkip: boolean } | null = null;
    const handleDown = (event: PointerEvent) => {
      down = event.isPrimary ? { x: event.clientX, y: event.clientY, id: event.pointerId, isSkip: performance.now() - stage.skippedAt < 100 } : null;
    };
    const handleUp = (event: PointerEvent) => {
      if (!down || down.id !== event.pointerId) return;
      const moved = Math.hypot(event.clientX - down.x, event.clientY - down.y);
      const { isSkip } = down;
      down = null;
      if (moved > 8 || !onCellTapRef.current) return;

      const bounds = canvas.getBoundingClientRect();
      const pointer = new THREE.Vector2(
        ((event.clientX - bounds.left) / bounds.width) * 2 - 1,
        -((event.clientY - bounds.top) / bounds.height) * 2 + 1
      );
      const raycaster = new THREE.Raycaster();
      raycaster.setFromCamera(pointer, stage.camera);

      // 小島に渡っている間は、島のことだけに応える
      const field = fieldRef.current;
      const visited = islandIdRef.current;
      if (field && visited) {
        if (isSkip) return;
        const inside = field.pickInside(visited, raycaster);
        const other = inside ? null : field.pick(raycaster, visited);
        onIslandTapRef.current?.(inside ?? (other && { id: other, slot: null, guest: null }));
        return;
      }

      let partCell: Cell | null = null;
      let nearest = Infinity;
      parts.forEach(({ object, item }) => {
        const hit = raycaster.intersectObject(object, true)[0];
        if (hit && hit.distance < nearest) {
          nearest = hit.distance;
          partCell = { x: item.x, y: item.y };
        }
      });
      // 暦の小島は、手前にあって境内の物と重ならない
      const islet = signRef.current;
      const isletAt = islet && raycaster.ray.intersectBox(new THREE.Box3().setFromObject(islet), new THREE.Vector3());
      // 向こう側から見ているときは、土地の陰になる
      const landAt = raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3());
      const isLandFirst =
        isletAt && landAt && Math.max(Math.abs(landAt.x), Math.abs(landAt.z)) <= radiusRef.current + 0.5 &&
        landAt.distanceTo(stage.camera.position) < isletAt.distanceTo(stage.camera.position);
      if (isletAt && !isLandFirst && !isSkip) {
        onSignTapRef.current?.();
        return;
      }
      // 氏神さまの小島は奥にあるので、手前の物に当たったときは譲る
      const home = ujigamiRef.current;
      if (home && !isSkip && nearest === Infinity && raycaster.ray.distanceToPoint(home.localToWorld(new THREE.Vector3(0, 0.25, 0))) < home.scale.x * UJIGAMI_TAP) {
        const ground = raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3());
        const isLand = ground && Math.max(Math.abs(ground.x), Math.abs(ground.z)) <= radiusRef.current + 0.5;
        if (!isLand) {
          onUjigamiTapRef.current?.();
          return;
        }
      }
      // 小島も、手前の物と土地に譲る
      const island = !isSkip && nearest === Infinity ? field?.pick(raycaster) : null;
      if (island) {
        const ground = raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3());
        if (!ground || Math.max(Math.abs(ground.x), Math.abs(ground.z)) > radiusRef.current + 0.5) {
          onIslandTapRef.current?.({ id: island, slot: null, guest: null });
          return;
        }
      }
      // 部品を置いている間は、足もとのマスを選べるよう譲る
      const walk = walkRef.current;
      if (walk?.root.visible && !isPlacingRef.current && onAvatarTapRef.current) {
        const center = walk.root.position.clone();
        center.y += AVATAR_TAP.height;
        // 物の上を押したときは、姿そのものに当たったときだけ。何もない所なら、少し外側でも応える
        const isHit = partCell
          ? (raycaster.intersectObject(walk.root, true)[0]?.distance ?? Infinity) < nearest
          : raycaster.ray.intersectsSphere(new THREE.Sphere(center, AVATAR_TAP.radius));
        if (isHit) {
          walk.greet(stage.camera.position);
          onAvatarTapRef.current();
          return;
        }
      }
      // 開いたときの場面を切り上げただけなら、ほかの物は選ばない
      if (isSkip) return;
      // 小さくて押しにくいので、姿の少し外側でも応える
      let guest: GuestId | null = null;
      visitors.forEach((object, id) => {
        const { center, radius: size } = new THREE.Box3().setFromObject(object).getBoundingSphere(new THREE.Sphere());
        const hit = raycaster.ray.intersectSphere(new THREE.Sphere(center, Math.max(size, 0.22)), new THREE.Vector3());
        if (hit && hit.distanceTo(stage.camera.position) - 0.4 < nearest) guest = id;
      });
      let trace: GuestId | null = null;
      finds.forEach((object, id) => {
        const center = object.position.clone().setY(0.3);
        const hit = raycaster.ray.intersectSphere(new THREE.Sphere(center, 0.44), new THREE.Vector3());
        if (hit && hit.distanceTo(stage.camera.position) - 0.4 < nearest) trace = id;
      });
      const land = landRef.current;
      const honden = !isPlacingRef.current && !guest && !trace && land ? raycaster.intersectObject(land, true)[0] : undefined;
      if (honden && honden.distance < nearest && honden.point.y > 0.12 && Math.max(Math.abs(honden.point.x), Math.abs(honden.point.z)) < 0.72 && onHondenTapRef.current) {
        onHondenTapRef.current();
        return;
      }
      const point = raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3());
      if (point) onCellTapRef.current({ x: Math.round(point.x), y: Math.round(point.z) }, partCell, guest, trace);
    };
    canvas.addEventListener('pointerdown', handleDown);
    canvas.addEventListener('pointerup', handleUp);

    return () => {
      canvas.removeEventListener('pointerdown', handleDown);
      canvas.removeEventListener('pointerup', handleUp);
      stopFrame();
      light?.dispose();
      fieldRef.current?.dispose();
      fieldRef.current = null;
      parts.clear();
      visitors.clear();
      finds.clear();
      focus.material.dispose();
      stage.dispose();
      stageRef.current = null;
      landRef.current = null;
      signRef.current = null;
      ujigamiRef.current = null;
    };
    // autoRotate と interactive は表示中に変わらない
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    stageRef.current?.setAtmosphere(sky, season, kou === undefined ? undefined : getAir(kou).drift);
  }, [sky, season, kou]);

  const { top, bottom, left, right } = inset;
  const framing = `${isViewing}/${isArranging}`;
  const lastFraming = useRef(framing);
  useEffect(() => {
    stageRef.current?.fit(radius, { top, bottom, left, right }, lastFraming.current !== framing);
    lastFraming.current = framing;
  }, [radius, top, bottom, left, right, framing]);

  // 土地と社殿
  const flowers = kou === undefined ? undefined : getAir(kou).flowers;
  const groundKey = JSON.stringify(placed.map(item => [cellKey(item), item.partId]));
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    if (landRef.current) {
      stage.root.remove(landRef.current);
      disposeObject(landRef.current);
    }
    const land = createLand(stage, radius, season, new Map(JSON.parse(groundKey) as Array<[string, PartId]>), flowers);
    landRef.current = land;
    stage.root.add(land);
  }, [radius, season, groundKey, flowers]);

  // 暦の小島
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || !sign) return undefined;
    const islet = stage.createObject(buildSign(sign));
    const scale = 0.46 + radius * 0.08;
    islet.scale.setScalar(scale);
    // 狭い土地では寄って見るので、画面の左で切れないよう内側へ寄せる
    const inward = Math.max(0, 4 - radius) * 0.17;
    const [x, y, z] = [SIGN_AT[0] * (radius + SIGN_GAP) + inward * 0.82, -0.3, SIGN_AT[1] * (radius + SIGN_GAP) - inward * 0.57];
    islet.position.set(x, y, z);
    islet.userData.y = y;
    // 景色の正面を、はじめの視点に向ける
    islet.rotation.y = 0.42;
    signRef.current = islet;
    stage.root.add(islet);
    return () => {
      signRef.current = null;
      stage.root.remove(islet);
      disposeObject(islet);
    };
  }, [sign, radius]);

  // 生まれた候の灯
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || !birthLamps) return undefined;
    const lamps = stage.createObject(buildBirthLamps(birthLamps));
    stage.root.add(lamps);
    return () => {
      stage.root.remove(lamps);
      disposeObject(lamps);
    };
  }, [birthLamps]);

  // 祭りの飾り
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || !dressing) return undefined;
    const object = stage.createObject(dressing === 'rope' ? buildNewRope() : buildOwnMatsuri(season, dressing === 'mikoshi'));
    stage.root.add(object);
    return () => {
      stage.root.remove(object);
      disposeObject(object);
    };
  }, [dressing, season]);

  // 氏神さまの小島
  const ujigamiKey = JSON.stringify(ujigami);
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return undefined;
    const view = JSON.parse(ujigamiKey) as UjigamiView | null;
    stage.setUjigami(view !== null);
    if (!view) return undefined;
    const islet = stage.createObject(buildUjigami(view, view.stage, view.isLit, season, view.isFestival));
    const t = view.stage / (TIE_STAGES.length - 1);
    const [x, y, z] = UJIGAMI_FROM.at.map((from, i) => THREE.MathUtils.lerp(from, UJIGAMI_TO.at[i] as number, t) * radius) as [number, number, number];
    islet.position.set(x, y, z);
    islet.userData.y = y;
    islet.scale.setScalar(THREE.MathUtils.lerp(UJIGAMI_FROM.scale, UJIGAMI_TO.scale, t) * (radius + 1.2));
    // 社の正面を、境内のほうへ少し開いて向ける
    islet.rotation.y = 0.3;
    ujigamiRef.current = islet;
    stage.root.add(islet);
    return () => {
      ujigamiRef.current = null;
      stage.root.remove(islet);
      disposeObject(islet);
    };
  }, [ujigamiKey, radius, season]);

  // まわりの小島
  const isWide = right > 0;
  const islandKey = islands ? JSON.stringify(islands) : '';
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || !islandKey) return;
    stage.hideIslets();
    fieldRef.current = fieldRef.current ?? new IslandField(stage);
    fieldRef.current.sync(JSON.parse(islandKey) as IslandView[], radius, season, isWide);
  }, [islandKey, radius, season, isWide]);

  useEffect(() => {
    fieldRef.current?.mark(islandId, islandSlot);
  }, [islandId, islandSlot, islandKey, radius, season]);

  // 小島へ渡り、境内へ戻る
  const wasVisiting = useRef(false);
  useEffect(() => {
    const sight = islandId && fieldRef.current?.getSight(islandId);
    if (sight) stageRef.current?.visit(sight.center, sight.reach, sight.angle);
    else if (wasVisiting.current) stageRef.current?.focus(null);
    wasVisiting.current = Boolean(sight);
  }, [islandId, radius, top, bottom, left, right]);

  // 置いた部品。変わったものだけ作り直す
  const hungKey = JSON.stringify(hung);
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const parts = partsRef.current;
    const isFirst = parts.size === 0;
    const next = new Map(placed.map(item => [cellKey(item), item]));
    const counts = JSON.parse(hungKey) as Partial<Record<PartId, number>>;
    const countHung = ({ partId }: PlacedPart) => counts[partId];

    parts.forEach(({ object, item }, key) => {
      if (next.get(key)?.partId === item.partId && object.userData.season === season && object.userData.hung === countHung(item)) return;
      stage.root.remove(object);
      disposeObject(object);
      parts.delete(key);
    });
    next.forEach((item, key) => {
      const known = parts.get(key);
      if (known) {
        known.object.rotation.y = -item.rotation * (Math.PI / 2);
        known.item = item;
        return;
      }
      const object = createPlaced(stage, item, season, countHung(item));
      object.userData.season = season;
      object.userData.hung = countHung(item);
      object.userData.age = isFirst && placed.length > 1 ? 1 : 0;
      stage.root.add(object);
      parts.set(key, { object, item });
    });
  }, [placed, season, hungKey]);

  // 来客。入れ替わった分だけ作り直す
  const guestKey = JSON.stringify(guests);
  const traceKey = JSON.stringify(traces);
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const visitors = guestsRef.current;
    const occupied = new Set((JSON.parse(groundKey) as Array<[string, PartId]>).map(([key]) => key));
    const isOpen = (x: number, y: number) => {
      const isLand = Math.max(Math.abs(x), Math.abs(y)) <= radius;
      return isLand && !(x === 0 && y === 0) && !occupied.has(cellKey({ x, y }));
    };
    const next = new Map((JSON.parse(guestKey) as PresentGuest[]).map(guest => [guest.id, guest]));
    visitors.forEach((object, id) => {
      if (next.has(id)) return;
      stage.root.remove(object);
      disposeObject(object);
      visitors.delete(id);
    });
    next.forEach(({ id, x, y }) => {
      let object = visitors.get(id);
      if (!object) {
        object = createGuest(stage, id);
        stage.root.add(object);
        visitors.set(id, object);
      }
      placeGuest(object, id, x, y, isOpen);
      const [cx, cy] = object.userData.cell as [number, number];
      occupied.add(cellKey({ x: cx, y: cy }));
    });

    // 残していったもの。来客のいないマスに置く
    const finds = tracesRef.current;
    const left = new Map((JSON.parse(traceKey) as Trace[]).map(trace => [trace.guestId, trace]));
    finds.forEach((object, id) => {
      if (left.has(id)) return;
      stage.root.remove(object);
      disposeObject(object);
      finds.delete(id);
    });
    left.forEach(({ guestId, x, y }) => {
      let object = finds.get(guestId);
      if (!object) {
        object = stage.createObject(buildFind(guestId));
        const glint = stage.createObject(buildGlint(), false);
        glint.position.y = 0.55;
        object.add(glint);
        object.userData.glint = glint;
        stage.root.add(object);
        finds.set(guestId, object);
      }
      placeTrace(object, x, y, isOpen);
      const [cx, cy] = object.userData.cell as [number, number];
      occupied.add(cellKey({ x: cx, y: cy }));
    });
  }, [guestKey, traceKey, groundKey, radius]);

  // 来客のそばの、好きなもの、羽を休める所、飛び移る先
  const moodKey = JSON.stringify(moods.map(({ id, fond, mate }) => ({ id, fond, mate })));
  useEffect(() => {
    /** 部品のてっぺん */
    const topOf = (cell: Cell | undefined) => {
      const part = cell && partsRef.current.get(cellKey(cell))?.object;
      return part && cell ? new THREE.Vector3(cell.x, new THREE.Box3().setFromObject(part).max.y, cell.y) : undefined;
    };
    (JSON.parse(moodKey) as GuestMood[]).forEach(({ id, fond, mate }) => {
      const object = guestsRef.current.get(id);
      if (!object) return;
      const [x, y] = object.userData.cell as [number, number];
      const liked = topOf(fond);
      const isHovering = object.userData.motion === 'hover';
      const far =
        id === 'guest-musasabi' ? mate && seatAt(object, mate.x, mate.y)
        : isHovering ? liked ?? topOf({ x, y })
        : id === 'guest-mejiro' || id === 'guest-sparrow' ? liked
        : undefined;
      setSurroundings(object, { fond: liked, far });
    });
  }, [moodKey, guestKey, groundKey]);

  // 分身。姿が変わったら、同じ場所で作り直す
  const avatarKey = JSON.stringify(avatar);
  const gestureKey = gestures.join();
  // 神社をひらくときは、選んだ姿がすぐ見えるよう、社の手前に立たせる
  const avatarSpotRef = useRef<THREE.Vector3 | null>(founding ? new THREE.Vector3(1, 0, 2) : null);
  const isNight = sky === 'night';
  useEffect(() => {
    const stage = stageRef.current;
    const look = JSON.parse(avatarKey) as Avatar | null;
    if (!stage || !look) return undefined;
    const walk = new AvatarWalk(createAvatar(stage, look, isTraveling), stage.calm, act => onAvatarActRef.current?.(act), avatarSpotRef.current);
    walkRef.current = walk;
    stage.root.add(walk.root);
    return () => {
      avatarSpotRef.current = walk.root.position.clone();
      walkRef.current = null;
      stage.root.remove(walk.root);
      disposeObject(walk.root);
    };
  }, [avatarKey, isTraveling]);

  useEffect(() => {
    const cellOf = (object: THREE.Object3D) => {
      const [x, y] = object.userData.cell as [number, number];
      return { x, y };
    };
    const visitors = Array.from(guestsRef.current).map(([id, object]) => ({ id, ...cellOf(object), motion: object.userData.motion as string }));
    walkRef.current?.setGround({
      radius,
      placed,
      guests: visitors,
      high: visitors.filter(({ motion }) => motion === 'hover' || motion === 'perch'),
      taken: Array.from(tracesRef.current.values()).map(cellOf),
      isNight,
      gestures: gestureKey ? (gestureKey.split(',') as Gesture[]) : []
    });
  }, [avatarKey, isTraveling, radius, placed, guestKey, traceKey, isNight, gestureKey]);

  // 開いたときと、しばらく離れて戻ったとき、分身のそばから見せる
  const isBusyRef = useRef(false);
  isBusyRef.current = openCells.length > 0 || focusCell !== null || Boolean(focusGuest || focusTrace) || isAvatarFocused;
  useEffect(() => {
    if (!isOpening) return undefined;
    const show = () => {
      const [stage, walk] = [stageRef.current, walkRef.current];
      if (!stage || !walk?.root.visible || isBusyRef.current) return;
      const opening = chooseOpening(walk, Array.from(partsRef.current.values()).map(({ object }) => object));
      if (!opening) return;
      walk.open(opening.plan);
      stage.open(walk.root, opening.view);
    };
    show();
    let leftAt = 0;
    const handleVisibility = () => {
      if (document.hidden) leftAt = Date.now();
      else if (leftAt && Date.now() - leftAt > REOPEN_AFTER && !isBusyRef.current) {
        show();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
    // はじめの1度だけ
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // 置く所を選びはじめたら、場面を切り上げる
  useEffect(() => {
    if (openCells.length > 0 || focusCell) stageRef.current?.endOpening();
  }, [openCells, focusCell]);

  // 選んだ分身か来客か跡に寄り、やめたら全体に戻る
  const wasFocused = useRef(false);
  useEffect(() => {
    const object = (focusGuest && guestsRef.current.get(focusGuest)) || (focusTrace && tracesRef.current.get(focusTrace));
    const walk = isAvatarFocused ? walkRef.current : null;
    if (walk) stageRef.current?.follow(walk.root);
    else if (object) {
      stageRef.current?.focus(object.userData.home as THREE.Vector3);
      if (focusGuest) callGuest(object);
    }
    else if (wasFocused.current) stageRef.current?.focus(null);
    wasFocused.current = Boolean(walk || object);
  }, [focusGuest, focusTrace, isAvatarFocused, avatarKey, isTraveling]);

  // 置ける場所の印
  useEffect(() => {
    const markers = markersRef.current;
    if (!markers) return undefined;
    const geometry = new THREE.PlaneGeometry(0.86, 0.86);
    const material = new THREE.MeshBasicMaterial({ color: '#ff8a1e', transparent: true, depthWrite: false });
    openCells.forEach(({ x, y }) => {
      const marker = new THREE.Mesh(geometry, material);
      marker.rotation.x = -Math.PI / 2;
      marker.position.set(x, 0.05, y);
      markers.add(marker);
    });
    return () => {
      markers.clear();
      geometry.dispose();
      material.dispose();
    };
  }, [openCells]);

  // 来客を迎える置き方がそろった印。輪と、物の上に浮かぶ光
  const readyKey = JSON.stringify(readyCells);
  useEffect(() => {
    const stage = stageRef.current;
    const cells = JSON.parse(readyKey) as Cell[];
    if (!stage || !cells.length) return undefined;
    const group = new THREE.Group();
    group.userData.age = 0;
    const geometry = new THREE.RingGeometry(0.44, 0.52, 40);
    const material = new THREE.MeshBasicMaterial({ color: '#ffd75e', side: THREE.DoubleSide, depthWrite: false, transparent: true, opacity: 0.95 });
    cells.forEach(cell => {
      const ring = new THREE.Mesh(geometry, material);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(cell.x, 0.1, cell.y);
      ring.userData.isRing = true;
      const part = partsRef.current.get(cellKey(cell))?.object;
      const top = part ? new THREE.Box3().setFromObject(part).max.y : 0;
      const glint = stage.createObject(buildGlint(), false);
      glint.userData.y = top + 0.3;
      glint.position.set(cell.x, top + 0.3, cell.y);
      glint.scale.setScalar(1.5);
      group.add(ring, glint);
    });
    readyRef.current = group;
    stage.root.add(group);
    return () => {
      readyRef.current = null;
      stage.root.remove(group);
      disposeObject(group);
    };
  }, [readyKey]);

  useEffect(() => {
    const focus = focusRef.current;
    if (!focus) return;
    focus.visible = focusCell !== null;
    if (focusCell) focus.position.set(focusCell.x, 0.09, focusCell.y);
  }, [focusCell]);

  return { containerRef, status };
}

export default useShrineScene;
