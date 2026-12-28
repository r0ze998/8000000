// 留守の間の写真。その日の境内を背に、来ていた生きものを写す

import * as THREE from 'three';
import { AwayPhoto, GuestId, PhotoPose, Sky } from '../types';
import { getSeason, getSky } from '../utils/skyUtils';
import { hash } from '../utils/hash';
import { buildGuest, getGuestPlace, GuestMotion } from './guests';
import { ModelBuilder } from './modelBuilder';
import { createLand, createPlaced } from './precinct';
import { disposeObject, Stage } from './stage';
import { buildLand } from './terrain';

export const PHOTO_WIDTH = 720;
export const PHOTO_HEIGHT = 540;
const IDLE_MS = 8000;

/** 空の上から下への色と、日か月の色 */
const SKIES: Record<Sky, { colors: [string, string, string]; disc: string; height: number }> = {
  dawn: { colors: ['#bfd0ee', '#f1d9e2', '#fdebcf'], disc: '#fff3d8', height: 0.62 },
  day: { colors: ['#8fcfe8', '#c6e8ee', '#eef7ea'], disc: '#fff6d8', height: 0.2 },
  dusk: { colors: ['#54568f', '#a8668a', '#dd8a66'], disc: '#ffd9a0', height: 0.6 },
  night: { colors: ['#0c1533', '#1b2b59', '#3a5089'], disc: '#f7edc8', height: 0.2 }
};

let stage: Stage | null = null;
let idleTimer: ReturnType<typeof setTimeout> | undefined;

const openStage = (): Stage => {
  const next = new Stage(document.createElement('div'), false);
  next.pause();
  next.renderer.setPixelRatio(1);
  next.renderer.setSize(PHOTO_WIDTH, PHOTO_HEIGHT);
  return next;
};

const closeStage = () => {
  stage?.dispose();
  stage = null;
};

const cellKey = (x: number, y: number) => `${x},${y}`;

/** 写真を撮る高さ。飛んでいるものは、羽が見えるように見下ろす */
const getElevation = (pose: PhotoPose, motion: GuestMotion) => (motion === 'hover' ? 0.62 : pose === 'near' ? 0.14 : 0.27);
const HALF = THREE.MathUtils.degToRad(17);
/** 横に広い分も含めた、写る角度の半分 */
const HALF_WIDE = Math.atan(Math.tan(HALF) * (PHOTO_WIDTH / PHOTO_HEIGHT));
const ANGLES = 24;

/** 目から見た、その場所までの奥行きと、視線からのずれ */
const measure = (eye: THREE.Vector2, line: THREE.Vector2, x: number, y: number) => {
  const rel = new THREE.Vector2(x, y).sub(eye);
  const along = rel.dot(line);
  return { along, off: rel.x * line.y - rel.y * line.x };
};

/** 立つ場所と、撮る向き。置いた物と本殿が、後ろにいちばんよく入るものを選ぶ */
const findView = (photo: AwayPhoto, motion: GuestMotion, distance: number): { x: number; y: number; angle: number } => {
  const { x, y, radius, parts } = photo;
  const things = [{ x: 0, y: 0 }, ...parts];
  const taken = new Set(things.map(part => cellKey(part.x, part.y)));
  const isGround = motion === 'hop' || motion === 'rest' || photo.pose === 'meet';
  const spots: Array<[number, number]> = [];
  for (let dx = -2; dx <= 2; dx += 1) {
    for (let dy = -2; dy <= 2; dy += 1) {
      const [cx, cy] = [x + dx, y + dy];
      if (Math.max(Math.abs(cx), Math.abs(cy)) <= radius && !taken.has(cellKey(cx, cy))) spots.push([cx, cy]);
    }
  }
  if (!isGround || !spots.length) spots.splice(0, spots.length, [x, y]);

  let best = { x, y, angle: 0 };
  let most = -Infinity;
  spots.forEach(([sx, sy]) => {
    for (let i = 0; i < ANGLES; i += 1) {
      const angle = ((i + (hash(photo.id) % 10) / 10) / ANGLES) * Math.PI * 2;
      const eye = new THREE.Vector2(sx + Math.cos(angle) * distance, sy + Math.sin(angle) * distance);
      const line = new THREE.Vector2(-Math.cos(angle), -Math.sin(angle));
      let score = -Math.hypot(sx - x, sy - y) * 0.5;
      things.forEach(part => {
        if (part.x === sx && part.y === sy) return;
        const { along, off } = measure(eye, line, part.x, part.y);
        const isHonden = part.x === 0 && part.y === 0;
        const body = isHonden ? 0.85 : 0.5;
        // 手前をふさぐ物
        if (along > -body && along < distance - 0.3) {
          if (Math.abs(off) < body + along * 0.3) score -= isHonden ? 9 : 2.2;
          return;
        }
        if (along < distance) return;
        const edge = Math.abs(off) / (along * Math.tan(HALF_WIDE));
        if (edge > 1) return;
        const isHome = part.x === x && part.y === y;
        score += (isHonden ? 2.2 : isHome ? 2.6 : 1) * (1 - edge * 0.45) * (along < distance + 4 ? 1 : 0.5);
      });
      if (score > most) {
        most = score;
        best = { x: sx, y: sy, angle };
      }
    }
  });
  return best;
};

export const paintSky = (context: CanvasRenderingContext2D, sky: Sky, seed: number, width = PHOTO_WIDTH, height = PHOTO_HEIGHT) => {
  const { colors, disc, height: rise } = SKIES[sky];
  const gradient = context.createLinearGradient(0, 0, 0, height);
  colors.forEach((color, i) => gradient.addColorStop(i / 2, color));
  context.fillStyle = gradient;
  context.fillRect(0, 0, width, height);
  if (sky === 'night') {
    context.fillStyle = '#ffffff';
    for (let i = 0; i < 60; i += 1) {
      const star = hash(`${seed}/${i}`);
      context.globalAlpha = 0.3 + (star % 60) / 100;
      context.fillRect(star % width, (star >>> 10) % (height * 0.6), 1.6 + (star % 2), 1.6 + (star % 2));
    }
    context.globalAlpha = 1;
  }
  context.fillStyle = disc;
  context.globalAlpha = 0.9;
  context.beginPath();
  context.arc(width * (seed % 2 ? 0.2 : 0.8), height * rise, 46, 0, Math.PI * 2);
  context.fill();
  context.globalAlpha = 1;
};

/** 灯りのにじみを含めない、体の大きさ */
const measureBody = (object: THREE.Object3D): THREE.Box3 => {
  const box = new THREE.Box3();
  object.updateMatrixWorld(true);
  object.children.forEach(child => {
    if (child instanceof THREE.Mesh && !(child.geometry instanceof THREE.PlaneGeometry)) box.expandByObject(child);
  });
  return box;
};

/** 部品の中心から、その高さで外へ出るまでの距離。茂みに埋もれないように、来客をそこまで出す */
const reachOut = (part: THREE.Object3D, toward: THREE.Vector3, heights: number[]): number => {
  part.updateMatrixWorld(true);
  const from = 4;
  return Math.max(
    0.3,
    ...heights.map(height => {
      const start = part.position.clone().addScaledVector(toward, from).setY(height);
      const hit = new THREE.Raycaster(start, toward.clone().negate(), 0, from).intersectObjects(part.children.filter(child => !(child instanceof THREE.Sprite)), false)[0];
      return hit ? from - hit.distance : 0;
    })
  );
};

const compose = (target: Stage, photo: AwayPhoto, sky: Sky): THREE.PerspectiveCamera => {
  const { guestId, mateId, pose, radius, parts, at } = photo;
  const season = getSeason(new Date(at));
  const seed = hash(photo.id);
  const { motion, isOnTop } = getGuestPlace(guestId);
  const addGuest = (id: GuestId, size = 1) => {
    const place = getGuestPlace(id);
    const object = target.createObject(buildGuest(id));
    object.scale.setScalar(place.scale * size);
    // 並んで写るときは、枝や水面から降りてくる
    const height = place.motion === 'hop' || place.motion === 'rest' || pose !== 'meet' ? place.height : place.motion === 'hover' ? 0.4 : 0.03;
    object.position.set(0, height, 0);
    // 宙や枝にいる相手の灯りは、地面を照らさず、にじみも小さくする
    object.children.filter(child => child instanceof THREE.Mesh && child.geometry instanceof THREE.PlaneGeometry).forEach(child => object.remove(child));
    object.children.filter(child => child instanceof THREE.Sprite).forEach(child => child.scale.setScalar(0.42));
    target.root.add(object);
    return object;
  };
  const guest = addGuest(guestId);
  const box = measureBody(guest);
  const size = box.getSize(new THREE.Vector3());
  const middle = box.getCenter(new THREE.Vector3());
  const mate = pose === 'meet' && mateId ? addGuest(mateId) : null;
  const other = mate ? measureBody(mate).getSize(new THREE.Vector3()) : size;

  const share = pose === 'near' ? 0.56 : pose === 'meet' ? 0.36 : pose === 'family' ? 0.3 : 0.34;
  const span = Math.max(size.y, other.y, Math.max(size.x, size.z) * 0.8);
  const distance = Math.max(0.8, span / (share * 2 * Math.tan(HALF)));
  const { x, y, angle } = findView(photo, motion, distance);
  const toward = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle));
  const side = new THREE.Vector3(-toward.z, 0, toward.x);
  // 木にいるものは、茂みの外の枝先に出す
  const home = parts.find(part => part.x === x && part.y === y);
  const base = new THREE.Vector3(x, 0, y);
  if (home && motion !== 'swim' && !(isOnTop && !mate)) {
    const object = createPlaced(target, home, season);
    const reach = reachOut(object, toward, [box.min.y, middle.y, box.max.y]) + size.z * 0.4;
    disposeObject(object);
    base.addScaledVector(toward, reach);
    if (motion === 'perch' && !mate) {
      const twig = new ModelBuilder(season === 'winter');
      const foot = -0.02;
      const wide = pose === 'family' ? 1.15 : 0.34;
      twig.limb([0, foot - 0.06, 0], [toward.x * reach, foot, toward.z * reach], 0.05, 0.024, '#6b4a33');
      twig.limb([toward.x * reach + side.x * wide, foot, toward.z * reach + side.z * wide], [toward.x * reach - side.x * wide, foot - 0.02, toward.z * reach - side.z * wide], 0.022, 0.014, '#6b4a33');
      const branch = target.createObject(twig);
      branch.position.set(x, guest.position.y, y);
      target.root.add(branch);
    }
  }
  guest.position.add(base);
  mate?.position.add(base);
  middle.add(base);
  const camera = new THREE.PerspectiveCamera(34, PHOTO_WIDTH / PHOTO_HEIGHT, 0.05, 120);
  camera.position.copy(middle).addScaledVector(toward, distance);
  camera.position.y = middle.y + distance * getElevation(pose, motion);
  if (sky === 'night') target.root.add(new THREE.AmbientLight('#b9c6ff', 0.75));

  const front = Math.atan2(toward.x, toward.z);
  const lean = seed % 2 ? 1 : -1;
  guest.rotation.y = front + lean * 0.25;
  let aim = middle.clone();
  if (guestId === 'guest-butterfly') guest.rotation.x = 0.7;
  if (pose === 'back') guest.rotation.y = front + Math.PI + lean * 0.55;
  if (pose === 'jump') {
    guest.position.y += 0.24;
    guest.rotation.z = lean * 0.14;
    guest.rotation.y = front + lean * 0.7;
    aim.y += 0.1;
  }
  if (pose === 'family') {
    [[1, 0.56, 0.25], [1.75, 0.48, -0.1]].forEach(([step, scale, ahead], i) => {
      const child = addGuest(guestId, scale);
      const gap = Math.max(size.x, size.z, 0.24) * (motion === 'swim' ? 0.5 : 0.72) * (step as number);
      child.position.add(base).addScaledVector(side, lean * gap).addScaledVector(toward, motion === 'perch' ? 0 : (ahead as number) * size.y);
      child.rotation.y = front - lean * (0.2 + i * 0.35);
      if (motion === 'hover') child.position.y = guest.position.y + (i ? 0.12 : -0.06);
      if (motion === 'perch') child.position.y = guest.position.y;
    });
    aim.addScaledVector(side, lean * Math.max(size.x, size.z) * 0.5);
  }
  if (mate) {
    const gap = (Math.max(size.x, size.z) + Math.max(other.x, other.z)) * 0.5 + 0.1;
    mate.position.addScaledVector(side, lean * gap);
    guest.rotation.y = Math.atan2(side.x * lean, side.z * lean) + lean * 0.5;
    mate.rotation.y = Math.atan2(-side.x * lean, -side.z * lean) - lean * 0.5;
    const pair = measureBody(guest).union(measureBody(mate));
    aim = pair.getCenter(new THREE.Vector3());
    const whole = pair.getSize(new THREE.Vector3());
    const reach = Math.max(distance, Math.max(whole.y * 1.9, Math.hypot(whole.x, whole.z) * 1.25) / (2 * Math.tan(HALF)));
    camera.position.copy(aim).addScaledVector(toward, reach);
    camera.position.y = aim.y + reach * 0.24;
  }
  // 中央から少し外して、行く先を空ける
  if (pose === 'back' || pose === 'jump') aim.addScaledVector(side, lean * distance * 0.09);
  camera.lookAt(aim);

  // カメラのすぐ前と、来客との間にある物は写さない
  const eye = new THREE.Vector2(camera.position.x, camera.position.z);
  const line = new THREE.Vector2(aim.x, aim.z).sub(eye);
  const length = line.length();
  line.normalize();
  const isClear = (px: number, py: number) => {
    const { along, off } = measure(eye, line, px, py);
    return along > length - 0.3 || along < -1 || Math.abs(off) > 0.62 + along * 0.4;
  };
  // 枝先まで出たときは、出た先にある物も写さない
  const isApart = (px: number, py: number) => !home || motion === 'swim' || Math.hypot(px - base.x, py - base.z) > 0.95;
  const shown = parts.filter(part => part === home || (isClear(part.x, part.y) && isApart(part.x, part.y)));
  const ground = new Map(shown.map(part => [cellKey(part.x, part.y), part.partId]));
  target.root.add(
    isClear(0, 0) ? createLand(target, radius, season, ground) : target.createObject(buildLand(radius, season, ground), false),
    ...shown.map(part => createPlaced(target, part, season))
  );
  return camera;
};

/** 写真を JPEG で返す。同じ記録からは、いつも同じ絵になる */
export const renderPhoto = (photo: AwayPhoto): string => {
  clearTimeout(idleTimer);
  if (!stage || stage.renderer.getContext().isContextLost()) {
    closeStage();
    stage = openStage();
  }
  idleTimer = setTimeout(closeStage, IDLE_MS);
  const date = new Date(photo.at);
  const sky = getSky('auto', date);
  try {
    stage.setAtmosphere(sky, getSeason(date));
    stage.scene.children.filter(child => child instanceof THREE.InstancedMesh).forEach(child => {
      child.visible = false;
    });
    stage.fit(photo.radius, { top: 0, bottom: 0, left: 0, right: 0 });
    stage.renderer.setSize(PHOTO_WIDTH, PHOTO_HEIGHT);
    const camera = compose(stage, photo, sky);
    stage.renderer.render(stage.scene, camera);

    const canvas = document.createElement('canvas');
    canvas.width = PHOTO_WIDTH;
    canvas.height = PHOTO_HEIGHT;
    const context = canvas.getContext('2d') as CanvasRenderingContext2D;
    paintSky(context, sky, hash(photo.id));
    context.drawImage(stage.renderer.domElement, 0, 0, PHOTO_WIDTH, PHOTO_HEIGHT);
    return canvas.toDataURL('image/jpeg', 0.92);
  } finally {
    disposeObject(stage.root);
    stage.root.clear();
  }
};
