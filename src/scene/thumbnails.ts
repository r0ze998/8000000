import * as THREE from 'three';
import { PARTS } from '../constants/shrineParts';
import { PartId } from '../types';
import { buildPart } from './models';
import { disposeObject, Stage } from './stage';

const SIZE = 352;
let cache: Partial<Record<PartId, string>> | null = null;

/** 境内と同じ立体から、一覧に並べる小さな絵を作る */
export const renderThumbnails = (): Partial<Record<PartId, string>> => {
  if (cache) return cache;
  const container = document.createElement('div');
  const images: Partial<Record<PartId, string>> = {};
  const stage = new Stage(container, false);
  try {
    stage.setAtmosphere('day', 'summer');
    stage.scene.children.filter(child => child instanceof THREE.InstancedMesh).forEach(child => stage.scene.remove(child));
    stage.renderer.setPixelRatio(1);
    stage.renderer.setSize(SIZE, SIZE);
    const camera = new THREE.PerspectiveCamera(20, 1, 0.1, 50);

    PARTS.forEach(part => {
      const object = stage.createObject(buildPart(part.id, 'summer'), true, false);
      stage.root.add(object);
      const sphere = new THREE.Box3().setFromObject(object).getBoundingSphere(new THREE.Sphere());
      const distance = (sphere.radius * 1.04) / Math.sin(THREE.MathUtils.degToRad(10));
      camera.position.copy(sphere.center).add(new THREE.Vector3(0.55, 0.5, 1).normalize().multiplyScalar(distance));
      camera.lookAt(sphere.center);
      stage.renderer.render(stage.scene, camera);
      images[part.id] = stage.renderer.domElement.toDataURL('image/png');
      stage.root.remove(object);
      disposeObject(object);
    });
  } finally {
    stage.dispose();
  }
  cache = images;
  return images;
};
