import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { buildPart } from '../scene/models';
import { Inset, Stage } from '../scene/stage';
import { buildIslet } from '../scene/terrain';
import { PartId, Season, Sky } from '../types';

interface PrayerSceneOptions {
  partId: PartId;
  /** 祈りの進み具合 (0〜1) */
  progress: number;
  /** 息の深さ (0〜1)。根元の光の輪が広がる */
  breath: number;
  sky: Sky;
  season: Season;
  inset: Inset;
}

const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

/** 祈っているあいだ、選んだ木が芽から育っていく立体 */
export function usePrayerScene({ partId, progress, breath, sky, season, inset }: PrayerSceneOptions) {
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<Stage | null>(null);
  const progressRef = useRef(progress);
  const breathRef = useRef(breath);
  const [status, setStatus] = useState<'ready' | 'error'>('ready');

  progressRef.current = progress;
  breathRef.current = breath;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;

    let stage: Stage;
    try {
      stage = new Stage(container, false);
    } catch (error) {
      console.error('立体表示を始められませんでした:', error);
      setStatus('error');
      return undefined;
    }
    stageRef.current = stage;
    stage.camera.position.set(3, 3.4, 9);
    stage.root.add(stage.createObject(buildIslet(season), false));

    const tree = new THREE.Group();
    const chunks = buildPart(partId, season).chunks.map(chunk => {
      const mesh = new THREE.Mesh(chunk.geometry, chunk.glow ? stage.glow : stage.solid);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.position.set(...chunk.at);
      tree.add(mesh);
      return { mesh, birth: chunk.birth };
    });
    stage.root.add(tree);

    const ringMaterial = new THREE.MeshBasicMaterial({ color: '#fff0c2', transparent: true, depthWrite: false, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 64), ringMaterial);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.03;
    stage.root.add(ring);

    let shown = progressRef.current;
    let breathing = 0;
    const stopFrame = stage.onFrame((elapsed, delta) => {
      shown += (progressRef.current - shown) * Math.min(1, delta * 2);
      tree.scale.setScalar(0.35 + easeOut(shown) * 1.15);
      if (!stage.calm) tree.rotation.z = Math.sin(elapsed * 0.9) * 0.015;
      chunks.forEach(({ mesh, birth }) => {
        const grown = THREE.MathUtils.clamp((shown - birth * 0.92) / 0.16 + (birth === 0 ? 0.3 : 0), 0.001, 1);
        mesh.scale.setScalar(easeOut(grown));
      });
      breathing += (breathRef.current - breathing) * Math.min(1, delta * 6);
      ring.scale.setScalar(0.5 + breathing * 0.72);
      ringMaterial.opacity = 0.35 + breathing * 0.5;
    });

    return () => {
      stopFrame();
      ringMaterial.dispose();
      stage.dispose();
      stageRef.current = null;
    };
  }, [partId, season]);

  useEffect(() => {
    stageRef.current?.setAtmosphere(sky, season);
  }, [sky, season, partId]);

  const { top, bottom, left, right } = inset;
  useEffect(() => {
    stageRef.current?.fit(1.5, { top, bottom, left, right });
  }, [top, bottom, left, right, partId, season]);

  return { containerRef, status };
}

export default usePrayerScene;
