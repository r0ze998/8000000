import * as THREE from 'three';
import { parseAvatarPicture } from '../constants/avatar';
import { isWearId } from '../constants/wear';
import { parseFind } from '../constants/finds';
import { isGuestId } from '../constants/guests';
import { isIslandId } from '../constants/islands';
import { isKamiId } from '../constants/kami';
import { isRoomItemId } from '../constants/room';
import type { PictureId } from '../hooks/usePartThumbnails';
import { PartId } from '../types';
import { createAvatar } from './avatar';
import { buildEto, isEtoId } from './eto';
import { buildFind } from './finds';
import { buildGuest } from './guests';
import { buildIsland } from './islands';
import { buildKami } from './kami';
import { buildFeast, isFeastPicture } from './matsuri';
import { buildPart } from './models';
import { buildRoomPicture } from './room';
import { buildSign, isSignId } from './signs';
import { disposeObject, Stage } from './stage';
import { buildWear } from './wear';

const SIZE = 352;
/** 使わなくなってから片付けるまでの時間 */
const IDLE_MS = 8000;

interface Studio {
  stage: Stage;
  camera: THREE.PerspectiveCamera;
}

let studio: Studio | null = null;
let idleTimer: ReturnType<typeof setTimeout> | undefined;

const openStudio = (): Studio => {
  const stage = new Stage(document.createElement('div'), false);
  stage.pause();
  stage.setAtmosphere('day', 'summer');
  stage.scene.children.filter(child => child instanceof THREE.InstancedMesh).forEach(child => stage.scene.remove(child));
  stage.renderer.setPixelRatio(1);
  stage.renderer.setSize(SIZE, SIZE);
  // 1マスの物だけを写すので、影の範囲を絞ってくっきりさせる
  const { shadow } = (stage.scene.children.find(child => child instanceof THREE.DirectionalLight) as THREE.DirectionalLight);
  Object.assign(shadow.camera, { left: -1.2, right: 1.2, top: 1.6, bottom: -1.2, near: 0.5, far: 40 });
  shadow.camera.updateProjectionMatrix();
  shadow.normalBias = 0.012;
  return { stage, camera: new THREE.PerspectiveCamera(20, 1, 0.1, 50) };
};

/** 写る形の上下左右に合わせて、余白をそろえて切り取る */
const frame = (camera: THREE.PerspectiveCamera, object: THREE.Object3D) => {
  camera.clearViewOffset();
  camera.updateMatrixWorld();
  object.updateWorldMatrix(true, true);
  const box = new THREE.Box2();
  const point = new THREE.Vector3();
  object.traverse(child => {
    if (!(child instanceof THREE.Mesh)) return;
    const position = (child.geometry as THREE.BufferGeometry).getAttribute('position');
    for (let i = 0; i < position.count; i += 1) {
      point.fromBufferAttribute(position as THREE.BufferAttribute, i).applyMatrix4(child.matrixWorld).project(camera);
      box.expandByPoint(new THREE.Vector2(point.x, point.y));
    }
  });
  const size = box.getSize(new THREE.Vector2());
  const center = box.getCenter(new THREE.Vector2());
  const side = (Math.max(size.x, size.y) / 2) * SIZE * 1.05;
  camera.setViewOffset(SIZE, SIZE, ((center.x + 1) / 2) * SIZE - side / 2, ((1 - center.y) / 2) * SIZE - side / 2, side, side);
};

/** 分身の絵。顔の寄りでは、頭だけを大きく切り取る */
const buildAvatarObject = (stage: Stage, id: string): { object: THREE.Group; subject: THREE.Object3D } | null => {
  const picture = parseAvatarPicture(id);
  if (!picture) return null;
  const { root, head } = createAvatar(stage, picture.avatar);
  return { object: root, subject: picture.part === 'head' ? head : root };
};

const closeStudio = () => {
  studio?.stage.dispose();
  studio = null;
};

const build = (id: PictureId) => {
  const kamiId = id.replace(/^kami-/, '');
  if (kamiId !== id && isKamiId(kamiId)) return buildKami(kamiId);
  const wearId = id.replace(/^wear-/, '');
  if (wearId !== id && isWearId(wearId)) return buildWear(wearId);
  if (isSignId(id)) return buildSign(id);
  if (isEtoId(id)) return buildEto(id);
  if (isFeastPicture(id)) return buildFeast(id);
  const islandId = id.replace(/^island-/, '');
  if (islandId !== id && isIslandId(islandId)) return buildIsland(islandId, 'summer', 1);
  const roomId = id.replace(/^room-/, '');
  if (roomId !== id && isRoomItemId(roomId)) return buildRoomPicture(roomId, 'summer');
  const find = parseFind(id);
  if (find) return buildFind(find);
  return isGuestId(id) ? buildGuest(id) : buildPart(id as PartId, 'summer');
};

/** 境内と同じ立体から、一覧に並べる小さな絵を作る */
export const renderThumbnail = (id: PictureId): string => {
  clearTimeout(idleTimer);
  if (!studio || studio.stage.renderer.getContext().isContextLost()) {
    closeStudio();
    studio = openStudio();
  }
  idleTimer = setTimeout(closeStudio, IDLE_MS);

  const { stage, camera } = studio;
  const figure = buildAvatarObject(stage, id);
  const object = figure?.object ?? stage.createObject(build(id), true, false);
  const subject = figure?.subject ?? object;
  // 神さまと分身は、正面に近い向きから
  const isFacing = figure !== null || /^(kami|wear)-/.test(id) || /^room-(?!round|tatami|felt)/.test(id);
  stage.root.add(object);
  try {
    const sphere = new THREE.Box3().setFromObject(subject).getBoundingSphere(new THREE.Sphere());
    const distance = sphere.radius / Math.sin(THREE.MathUtils.degToRad(10));
    camera.position.copy(sphere.center).add((isFacing ? new THREE.Vector3(0.16, 0.12, 1) : new THREE.Vector3(0.55, 0.5, 1)).normalize().multiplyScalar(distance));
    camera.lookAt(sphere.center);
    frame(camera, subject);
    stage.renderer.render(stage.scene, camera);
    return stage.renderer.domElement.toDataURL('image/webp', 0.9);
  } finally {
    stage.root.remove(object);
    disposeObject(object);
  }
};
