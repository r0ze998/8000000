import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { buildHonden, buildPart } from '../scene/models';
import { disposeObject, Inset, Stage } from '../scene/stage';
import { buildLand } from '../scene/terrain';
import { PartId, PlacedPart, Season, Sky } from '../types';

export interface Cell {
  x: number;
  y: number;
}

interface ShrineSceneOptions {
  radius: number;
  placed: PlacedPart[];
  sky: Sky;
  season: Season;
  inset: Inset;
  /** 置ける場所。部品を選んでいるときだけ渡す */
  openCells?: Cell[];
  /** 印をつけるマス */
  focusCell?: Cell | null;
  onCellTap?: (cell: Cell, partCell: Cell | null) => void;
  interactive?: boolean;
  autoRotate?: boolean;
}

type SceneStatus = 'ready' | 'error';

const SWAYING = new Set(['sakura-1', 'maple-1', 'pine-1', 'cedar-1', 'bamboo-1', 'flag-1', 'goshinboku-1']);
const NO_CELLS: Cell[] = [];
const cellKey = ({ x, y }: Cell) => `${x},${y}`;

/** 境内の立体。containerRef を付けた要素の中に描く */
export function useShrineScene({
  radius,
  placed,
  sky,
  season,
  inset,
  openCells = NO_CELLS,
  focusCell = null,
  onCellTap,
  interactive = true,
  autoRotate = false,
}: ShrineSceneOptions) {
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<Stage | null>(null);
  const landRef = useRef<THREE.Group | null>(null);
  const partsRef = useRef(new Map<string, { object: THREE.Group; item: PlacedPart }>());
  const markersRef = useRef<THREE.Group | null>(null);
  const focusRef = useRef<THREE.Mesh | null>(null);
  const onCellTapRef = useRef(onCellTap);
  const [status, setStatus] = useState<SceneStatus>('ready');

  useEffect(() => {
    onCellTapRef.current = onCellTap;
  }, [onCellTap]);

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

    const stopFrame = stage.onFrame((elapsed, delta) => {
      markers.children.forEach(marker => {
        ((marker as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.7 + Math.sin(elapsed * 3.2) * 0.2;
      });
      parts.forEach(({ object, item }) => {
        // 置いた瞬間に弾む
        const age = (object.userData.age = (object.userData.age as number) + delta);
        const pop = stage.calm || age > 0.5 ? 1 : 1 + Math.sin(Math.min(1, age / 0.5) * Math.PI * 2.5) * 0.16 * (1 - age / 0.5);
        object.scale.set(2 - pop, pop, 2 - pop);
        if (!stage.calm && SWAYING.has(item.partId)) {
          object.rotation.z = Math.sin(elapsed * 1.1 + item.x * 1.7 + item.y) * 0.018;
        }
      });
    });

    // なぞって回す操作と区別して、軽く押したときだけマスを選ぶ
    const canvas = stage.renderer.domElement;
    let down: { x: number; y: number; id: number } | null = null;
    const handleDown = (event: PointerEvent) => {
      down = event.isPrimary ? { x: event.clientX, y: event.clientY, id: event.pointerId } : null;
    };
    const handleUp = (event: PointerEvent) => {
      if (!down || down.id !== event.pointerId) return;
      const moved = Math.hypot(event.clientX - down.x, event.clientY - down.y);
      down = null;
      if (moved > 8 || !onCellTapRef.current) return;

      const bounds = canvas.getBoundingClientRect();
      const pointer = new THREE.Vector2(
        ((event.clientX - bounds.left) / bounds.width) * 2 - 1,
        -((event.clientY - bounds.top) / bounds.height) * 2 + 1
      );
      const raycaster = new THREE.Raycaster();
      raycaster.setFromCamera(pointer, stage.camera);

      let partCell: Cell | null = null;
      let nearest = Infinity;
      parts.forEach(({ object, item }) => {
        const hit = raycaster.intersectObject(object, true)[0];
        if (hit && hit.distance < nearest) {
          nearest = hit.distance;
          partCell = { x: item.x, y: item.y };
        }
      });
      const point = raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3());
      if (point) onCellTapRef.current({ x: Math.round(point.x), y: Math.round(point.z) }, partCell);
    };
    canvas.addEventListener('pointerdown', handleDown);
    canvas.addEventListener('pointerup', handleUp);

    return () => {
      canvas.removeEventListener('pointerdown', handleDown);
      canvas.removeEventListener('pointerup', handleUp);
      stopFrame();
      parts.clear();
      focus.material.dispose();
      stage.dispose();
      stageRef.current = null;
      landRef.current = null;
    };
    // autoRotate と interactive は表示中に変わらない
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    stageRef.current?.setAtmosphere(sky, season);
  }, [sky, season]);

  const { top, bottom, left, right } = inset;
  useEffect(() => {
    stageRef.current?.fit(radius, { top, bottom, left, right });
  }, [radius, top, bottom, left, right]);

  // 土地と本殿
  const groundKey = JSON.stringify(placed.map(item => [cellKey(item), item.partId]));
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    if (landRef.current) {
      stage.root.remove(landRef.current);
      disposeObject(landRef.current);
    }
    const land = stage.createObject(
      buildLand(radius, season, new Map(JSON.parse(groundKey) as Array<[string, PartId]>)),
      false
    );
    land.add(stage.createObject(buildHonden(radius, season)));
    landRef.current = land;
    stage.root.add(land);
  }, [radius, season, groundKey]);

  // 置いた部品。変わったものだけ作り直す
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const parts = partsRef.current;
    const isFirst = parts.size === 0;
    const next = new Map(placed.map(item => [cellKey(item), item]));

    parts.forEach(({ object, item }, key) => {
      if (next.get(key)?.partId === item.partId && object.userData.season === season) return;
      stage.root.remove(object);
      disposeObject(object);
      parts.delete(key);
    });
    next.forEach((item, key) => {
      const known = parts.get(key);
      const object = known?.object ?? stage.createObject(buildPart(item.partId, season));
      object.rotation.y = -item.rotation * (Math.PI / 2);
      if (known) {
        known.item = item;
        return;
      }
      object.position.set(item.x, 0, item.y);
      object.userData.season = season;
      object.userData.age = isFirst && placed.length > 1 ? 1 : 0;
      stage.root.add(object);
      parts.set(key, { object, item });
    });
  }, [placed, season]);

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

  useEffect(() => {
    const focus = focusRef.current;
    if (!focus) return;
    focus.visible = focusCell !== null;
    if (focusCell) focus.position.set(focusCell.x, 0.09, focusCell.y);
  }, [focusCell]);

  return { containerRef, status };
}

export default useShrineScene;
