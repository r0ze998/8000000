import * as THREE from 'three';
import { PlacedPart, Season, Sky } from '../types';
import { VisitScene } from '../utils/widget';
import { buildGuest, placeGuest } from './guests';
import { createLand, createPlaced } from './precinct';
import { disposeObject, Stage } from './stage';

const WIDTH = 720;
const HEIGHT = 560;

const nextFrame = () => new Promise(resolve => setTimeout(resolve, 60));

/** ホーム画面のウィジェットに出す、空を抜いた境内の絵。空ごとと、来客の顔ぶれごとに、1枚ずつ PNG で返す */
export const renderWidgetArt = async (
  placed: PlacedPart[],
  season: Season,
  skies: Sky[],
  visits: VisitScene[] = []
): Promise<Record<string, string>> => {
  // 小さく出す絵なので、広い境内でも、置いた物が収まるだけの島にする
  const radius = Math.max(2, ...placed.map(({ x, y }) => Math.max(Math.abs(x), Math.abs(y))));
  const stage = new Stage(document.createElement('div'), false);
  try {
    stage.pause();
    stage.renderer.setPixelRatio(1);
    stage.renderer.setSize(WIDTH, HEIGHT);
    // 影の範囲を島に合わせる。雲や遠くの島は、切り取ると端が欠けるので写さない
    stage.fit(radius, { top: 0, bottom: 0, left: 0, right: 0 });
    stage.scene.children.filter(child => child !== stage.root && child instanceof THREE.Group).forEach(child => {
      child.visible = false;
    });
    const ground = new Map(placed.map(item => [`${item.x},${item.y}`, item.partId]));
    stage.root.add(createLand(stage, radius, season, ground), ...placed.map(item => createPlaced(stage, item, season)));

    const camera = new THREE.PerspectiveCamera(24, WIDTH / HEIGHT, 0.5, 200);
    camera.position.set(9, 9.4, 13);
    camera.lookAt(0, 0, 0);
    frame(camera, stage.root);

    const images: Record<string, string> = {};
    const isOpen = (x: number, y: number) => !ground.has(`${x},${y}`);
    const scenes = [...skies.map(sky => ({ image: sky as string, sky, guests: [] as VisitScene['guests'] })), ...visits];
    for (const { image, sky, guests } of scenes) {
      // 1枚ごとに手を離し、操作が引っかからないようにする
      await nextFrame();
      stage.setAtmosphere(sky, season);
      stage.scene.children.filter(child => child instanceof THREE.InstancedMesh).forEach(child => {
        child.visible = false;
      });
      const visitors = guests.map(({ id, x, y }) => {
        const object = stage.createObject(buildGuest(id));
        placeGuest(object, id, x, y, isOpen);
        stage.root.add(object);
        return object;
      });
      stage.renderer.render(stage.scene, camera);
      images[image] = stage.renderer.domElement.toDataURL('image/png');
      visitors.forEach(object => {
        stage.root.remove(object);
        disposeObject(object);
      });
    }
    return images;
  } finally {
    stage.dispose();
  }
};

/** 島の端まで入るように、向きを変えずに離れてから、写る範囲を切り取る */
const frame = (camera: THREE.PerspectiveCamera, object: THREE.Object3D) => {
  const { radius } = new THREE.Box3().setFromObject(object).getBoundingSphere(new THREE.Sphere());
  camera.position.setLength(radius / Math.sin(THREE.MathUtils.degToRad(camera.fov / 2)));
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();
  object.updateMatrixWorld(true);

  const box = new THREE.Box2();
  const point = new THREE.Vector3();
  object.traverse(child => {
    if (!(child instanceof THREE.Mesh) || child.geometry instanceof THREE.PlaneGeometry) return;
    const position = child.geometry.getAttribute('position');
    for (let i = 0; i < position.count; i += 1) {
      point.fromBufferAttribute(position, i).applyMatrix4(child.matrixWorld).project(camera);
      box.expandByPoint(new THREE.Vector2(point.x, point.y));
    }
  });
  const size = box.getSize(new THREE.Vector2());
  const center = box.getCenter(new THREE.Vector2());
  const scale = (Math.max(size.x, size.y) / 2) * 1.02;
  const width = WIDTH * scale;
  const height = HEIGHT * scale;
  camera.setViewOffset(WIDTH, HEIGHT, ((center.x + 1) / 2) * WIDTH - width / 2, ((1 - center.y) / 2) * HEIGHT - height / 2, width, height);
};
