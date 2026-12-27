import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { isDayGiftId } from '../constants/shrineParts';
import { parseTree } from '../constants/trees';
import { Gesture } from '../constants/manner';
import { bowPose, clapPose, createAvatar, ease, isBlinking, PALMS, Pose, SEIZA, STAND } from '../scene/avatar';
import { buildKami } from '../scene/kami';
import { buildPart } from '../scene/models';
import { createRandom } from '../scene/noise';
import { disposeObject, Inset, Stage } from '../scene/stage';
import { buildIslet } from '../scene/terrain';
import { Avatar, KamiId, PartId, Season, Sky } from '../types';

/** 分身がしていること。納めるときは、いまの所作 */
export type AvatarAct = 'stand' | 'breathe' | 'seated' | 'done' | Gesture;

interface PrayerSceneOptions {
  /** 見せる木か品。まだ決まっていなければ null で、光る種だけが見える */
  partId: PartId | null;
  /** もう育っている木。種からではなく、立っている姿から始める */
  isStanding?: boolean;
  /** 祈りの進み具合 (0〜1)。立っている木では、わずかにふくらむ */
  progress: number;
  /** 息の深さ (0〜1)。根元の光の輪が広がる */
  breath: number;
  /** 木の背の高さを、組み立てたときの何倍にするか */
  stretch?: number;
  /** 変わるたびに、根元から光の輪が走り、花びらが舞う */
  pulse?: number;
  /** 木の前に現れる神さま。組み立てておき、isKamiShown で降りてくる */
  kamiId?: KamiId | null;
  isKamiShown?: boolean;
  /** 木の前で祈る分身 */
  avatar?: Avatar | null;
  avatarAct?: AvatarAct;
  /** おじぎの深さ (0〜1) */
  bow?: number;
  /** 手を打つか合わせるたびに増える */
  claps?: number;
  sky: Sky;
  season: Season;
  inset: Inset;
  /** 画面に収める広さ。小さいほど木に寄る */
  radius?: number;
}

interface TreeChunk {
  mesh: THREE.Mesh;
  birth: number;
}

const WAVES = 3;
const SPARKS = 46;
const SPARK_SECONDS = 2.6;
/** 小島に収まる木の高さと幅。育った木は、これに合わせて縮める */
const ROOM = { height: 2.7, width: 2.35 };
const FULL_SIZE = 1.5;
/** 神さまの立つ場所。木の手前に、少し浮かぶ */
const KAMI_AT = [0.32, 0.1, 1.0] as const;
const KAMI_SECONDS = 1.9;
/** 空ごとの、神さま自身の明るさ */
const KAMI_GLOW: Record<Sky, number> = { dawn: 0.2, day: 0.06, dusk: 0.3, night: 0.62 };
/** 分身の立つ場所。神さまと木を、横から仰ぐ */
const AVATAR_AT = [-0.62, 0.01, 1.0] as const;
const AVATAR_TURN = 1.85;
const AVATAR_SIZE = 0.64;
/** 手が合っている長さ */
const CLAP_SECONDS = 0.16;
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

/** 舞い上がるひとひらの色 */
const SPARK_COLORS: Record<string, string> = { sakura: '#ffd9e3', maple: '#f6a25a', pine: '#a8d08a', cedar: '#a8d08a', bamboo: '#d3ec94' };

/** 祈っているあいだ、小島に木が育っていく立体 */
export function usePrayerScene({ partId, isStanding = false, progress, breath, stretch = 1, pulse = 0, kamiId = null, isKamiShown = false, avatar = null, avatarAct = 'stand', bow = 0, claps = 0, sky, season, inset, radius = 1.5 }: PrayerSceneOptions) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [stage, setStage] = useState<Stage | null>(null);
  const [status, setStatus] = useState<'ready' | 'error'>('ready');
  const targetRef = useRef({ progress, breath, stretch, isStanding, isKamiShown, avatarAct, bow, claps });
  targetRef.current = { progress, breath, stretch, isStanding, isKamiShown, avatarAct, bow, claps };
  const treeRef = useRef<{
    group: THREE.Group;
    chunks: TreeChunk[];
    shown: number;
    /** 小島に合わせた大きさ */
    size: number;
    /** 立っている木のふくらみ。育つ前の大きさから始まり、1 に落ち着く */
    swell: number;
  } | null>(null);
  /** 同じ木が育って入れ替わるとき、前の大きさから続ける */
  const lastRef = useRef<{ seed: string; size: number; height: number } | null>(null);
  const pulseRef = useRef<() => void>(() => undefined);

  // 舞台と、光の輪と種
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;

    let next: Stage;
    try {
      next = new Stage(container, false);
    } catch (error) {
      console.error('立体表示を始められませんでした:', error);
      setStatus('error');
      return undefined;
    }
    next.camera.position.set(3, 3.4, 9);

    const glow = (opacity: number, color = '#ffd873') =>
      new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity });
    const ringMaterial = glow(0.4);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.91, 1, 64), ringMaterial);
    const diskMaterial = glow(0);
    const disk = new THREE.Mesh(new THREE.CircleGeometry(0.93, 48), diskMaterial);
    ring.rotation.x = disk.rotation.x = -Math.PI / 2;
    ring.position.y = 0.03;
    disk.position.y = 0.025;

    const waves = Array.from({ length: WAVES }, () => {
      const mesh = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 64), glow(0));
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = 0.05;
      mesh.userData.age = 9;
      return mesh;
    });

    const seedMaterial = glow(1, '#ffc23d');
    const seed = new THREE.Mesh(new THREE.SphereGeometry(0.1, 20, 14), seedMaterial);
    const halo = new THREE.Mesh(new THREE.SphereGeometry(0.24, 20, 14), glow(0.34));
    seed.add(halo);

    const random = createRandom(4);
    const sparkMaterial = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false });
    const sparks = new THREE.InstancedMesh(new THREE.CircleGeometry(0.034, 6).scale(0.7, 1, 1), sparkMaterial, SPARKS);
    sparks.frustumCulled = false;
    sparks.visible = false;
    const paths = Array.from({ length: SPARKS }, () => ({ angle: random() * 6.28, reach: 0.4 + random() * 1.2, from: 0.7 + random() * 0.8, spin: random() * 6 }));
    let sparkAge = SPARK_SECONDS;

    next.root.add(ring, disk, seed, sparks, ...waves);
    pulseRef.current = () => {
      const wave = waves.reduce((oldest, item) => (item.userData.age > oldest.userData.age ? item : oldest));
      wave.userData.age = 0;
      const species = parseTree(String(treeRef.current?.group.userData.partId ?? ''))?.species;
      sparkMaterial.color.set(SPARK_COLORS[species ?? ''] ?? '#fff0c2');
      sparkAge = 0;
    };

    const matrix = new THREE.Matrix4();
    const turn = new THREE.Euler();
    let breathing = 0;
    const stopFrame = next.onFrame((elapsed, delta) => {
      const target = targetRef.current;
      const tree = treeRef.current;
      if (tree) {
        const speed = Math.min(1, delta * 2);
        tree.shown += ((target.isStanding ? 1 : target.progress) - tree.shown) * speed;
        tree.swell += ((target.isStanding ? 1 + target.progress * 0.05 : 1) - tree.swell) * speed;
        const { shown, group } = tree;
        const size = (0.23 + easeOut(shown) * 0.77) * tree.size * tree.swell;
        const tall = THREE.MathUtils.lerp(group.scale.y / (group.scale.x || 1), target.stretch, speed);
        group.scale.set(size, size * tall, size);
        group.visible = shown > 0.004;
        if (!next.calm) group.rotation.z = Math.sin(elapsed * 0.9) * 0.015 + Math.sin(sparkAge * 16) * 0.02 * Math.exp(-sparkAge * 5);
        tree.chunks.forEach(({ mesh, birth }) => {
          const grown = THREE.MathUtils.clamp((shown - birth * 0.92) / 0.16 + (birth === 0 ? 0.3 : 0), 0.001, 1);
          mesh.scale.setScalar(easeOut(grown));
        });
      }
      const sprouted = tree?.shown ?? 0;
      seed.visible = sprouted < 0.12;
      seedMaterial.opacity = 1 - sprouted * 8;
      seed.position.y = 0.16 + (next.calm ? 0 : Math.sin(elapsed * 1.6) * 0.03) - sprouted;
      halo.scale.setScalar(1 + breathing * 0.7 + Math.sin(elapsed * 2.2) * 0.06);

      breathing += (target.breath - breathing) * Math.min(1, delta * 6);
      ring.scale.setScalar(0.42 + breathing * 0.8);
      disk.scale.copy(ring.scale);
      ringMaterial.opacity = 0.5 + breathing * 0.45;
      diskMaterial.opacity = breathing * 0.32;

      waves.forEach(wave => {
        const age = (wave.userData.age += delta);
        wave.visible = age < 1.3;
        wave.scale.setScalar(0.3 + easeOut(Math.min(1, age / 1.3)) * 1.7);
        (wave.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.85 * (1 - age / 1.3));
      });

      sparkAge = Math.min(SPARK_SECONDS, sparkAge + delta);
      sparks.visible = sparkAge < SPARK_SECONDS && !next.calm;
      if (!sparks.visible) return;
      const t = sparkAge / SPARK_SECONDS;
      sparkMaterial.opacity = 1 - t * t;
      paths.forEach(({ angle, reach, from, spin }, i) => {
        const out = easeOut(t) * reach;
        turn.set(spin + sparkAge * 3, spin * 2 + sparkAge * 2, 0);
        matrix.makeRotationFromEuler(turn);
        matrix.setPosition(Math.cos(angle + t * 0.8) * (0.2 + out), from + Math.sin(t * Math.PI * 0.9) * 0.7 - t * t * 0.9, Math.sin(angle + t * 0.8) * (0.2 + out));
        sparks.setMatrixAt(i, matrix);
      });
      sparks.instanceMatrix.needsUpdate = true;
    });

    setStage(next);
    return () => {
      stopFrame();
      pulseRef.current = () => undefined;
      [ring, disk, seed, halo, sparks, ...waves].forEach(mesh => (mesh.material as THREE.Material).dispose());
      sparks.dispose();
      next.dispose();
      setStage(null);
    };
  }, []);

  useEffect(() => {
    if (!stage) return undefined;
    const islet = stage.createObject(buildIslet(season), false);
    stage.root.add(islet);
    return () => {
      stage.root.remove(islet);
      disposeObject(islet);
    };
  }, [stage, season]);

  // 木。選び直すと、少し若い姿から育ち直す。同じ木が育ったときは、いまの大きさから伸びる
  useEffect(() => {
    if (!stage || !partId) return undefined;
    const group = new THREE.Group();
    group.userData.partId = partId;
    // 敷石や玉砂利は、雪をかぶると小島の地面と見分けがつかない
    const model = buildPart(partId, isDayGiftId(partId) && season === 'winter' ? 'autumn' : season);
    const { min, max } = model.bounds();
    const look = parseTree(partId);
    const seed = look ? `${look.species}/${look.seed}` : partId;
    const last = lastRef.current?.seed === seed ? lastRef.current : null;
    const room = last ? 1.12 : 1;
    const size = Math.min(
      last?.size ?? FULL_SIZE,
      (ROOM.height * room) / max.y,
      (ROOM.width * room) / Math.max(max.x - min.x, max.z - min.z)
    );
    const isGrown = last !== null && last.height !== max.y && !stage.calm;
    const chunks = model.chunks.map(chunk => {
      const mesh = new THREE.Mesh(chunk.geometry, chunk.glow ? stage.glow : stage.solid);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.position.set(...chunk.at);
      mesh.scale.setScalar(0.001);
      group.add(mesh);
      return { mesh, birth: chunk.birth };
    });
    group.visible = false;
    const goal = targetRef.current.isStanding ? 1 : targetRef.current.progress;
    treeRef.current = {
      group,
      chunks,
      shown: stage.calm || isGrown ? goal : goal * 0.45,
      size,
      swell: last && isGrown ? (last.height * last.size) / (max.y * size) : 1
    };
    lastRef.current = { seed, size, height: max.y };
    stage.root.add(group);
    return () => {
      stage.root.remove(group);
      disposeObject(group);
      treeRef.current = null;
    };
  }, [stage, partId, season]);

  const glowRef = useRef({ value: 0 });
  // 神さま。光が先に満ち、上から静かに降りてくる
  useEffect(() => {
    if (!stage || !kamiId) return undefined;
    const group = new THREE.Group();
    const figure = stage.createObject(buildKami(kamiId), true, false);
    const materials = [stage.solid, stage.glow].map(source => {
      const material = source.clone();
      material.transparent = true;
      if (material instanceof THREE.MeshToonMaterial) {
        // 夜や夕方でも沈まないよう、姿そのものが自分の色で淡く光る
        material.onBeforeCompile = shader => {
          shader.uniforms.kamiGlow = glowRef.current;
          shader.fragmentShader = shader.fragmentShader
            .replace('void main() {', 'uniform float kamiGlow;\nvoid main() {')
            .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb * kamiGlow;');
        };
      }
      figure.traverse(child => {
        if (child instanceof THREE.Mesh && child.material === source) child.material = material;
      });
      return material;
    });
    const light = createHalo();
    light.mesh.position.set(0, 1.15, -0.5);
    group.add(figure, light.mesh);
    group.rotation.y = 0.24;
    group.visible = false;
    stage.root.add(group);

    let shown = 0;
    const stopFrame = stage.onFrame((elapsed, delta) => {
      const goal = targetRef.current.isKamiShown ? 1 : 0;
      shown = stage.calm ? goal : THREE.MathUtils.clamp(shown + (goal > shown ? delta : -delta) / KAMI_SECONDS, 0, 1);
      group.visible = shown > 0;
      if (!group.visible) return;
      const glow = Math.min(1, shown * 2.2);
      const body = THREE.MathUtils.smoothstep(shown, 0.28, 1);
      const isWhole = body >= 1;
      figure.visible = body > 0;
      materials.forEach(material => {
        material.opacity = body;
        // 半透明のままだと、奥の腕や髪が透けて重なる
        if (material.transparent === isWhole) {
          material.transparent = !isWhole;
          material.needsUpdate = true;
        }
      });
      const float = stage.calm ? 0 : Math.sin(elapsed * 1.1) * 0.035;
      group.position.set(KAMI_AT[0], KAMI_AT[1] + (1 - easeOut(body)) * 0.7 + float, KAMI_AT[2]);
      figure.scale.setScalar(0.86 + body * 0.14);
      light.mesh.scale.setScalar(0.4 + easeOut(glow) * 0.6);
      light.setOpacity(glow * (0.85 + (stage.calm ? 0 : Math.sin(elapsed * 1.7) * 0.07)));
      light.rays.rotation.z = stage.calm ? 0 : elapsed * 0.06;
    });
    return () => {
      stopFrame();
      stage.root.remove(group);
      disposeObject(group);
      materials.forEach(material => material.dispose());
      light.dispose();
    };
  }, [stage, kamiId]);

  // 分身。画面でした所作を、そのままなぞる
  const avatarKey = JSON.stringify(avatar);
  useEffect(() => {
    const look = JSON.parse(avatarKey) as Avatar | null;
    if (!stage || !look) return undefined;
    const figure = createAvatar(stage, look);
    figure.root.position.set(...AVATAR_AT);
    figure.root.rotation.y = AVATAR_TURN;
    figure.root.scale.setScalar(AVATAR_SIZE);
    stage.root.add(figure.root);
    let seen = targetRef.current.claps;
    let clapAge = 9;
    let isFirst = true;
    const stopFrame = stage.onFrame((elapsed, delta) => {
      const target = targetRef.current;
      if (target.claps !== seen) clapAge = 0;
      seen = target.claps;
      clapAge += delta;
      const act = target.avatarAct;
      const rate = isFirst || stage.calm ? 1 : ease(delta, act === 'clap' || act === 'hush' ? 26 : act === 'bow' ? 12 : 6);
      isFirst = false;
      figure.pose(getAvatarPose(act, target.bow, target.breath, clapAge), rate);
      const isPraying = act === 'seated' || act === 'breathe' || (act === 'palms' && clapAge < 9) || (act === 'bow' && target.bow > 0.3);
      figure.setEyes(!isPraying && (stage.calm || !isBlinking(elapsed)));
    });
    return () => {
      stopFrame();
      stage.root.remove(figure.root);
      disposeObject(figure.root);
    };
  }, [stage, avatarKey]);

  useEffect(() => {
    if (pulse > 0) pulseRef.current();
  }, [pulse]);

  useEffect(() => {
    glowRef.current.value = KAMI_GLOW[sky];
    stage?.setAtmosphere(sky, season);
  }, [stage, sky, season]);

  const { top, bottom, left, right } = inset;
  useEffect(() => {
    stage?.fit(radius, { top, bottom, left, right });
  }, [stage, radius, top, bottom, left, right]);

  return { containerRef, status };
}

/** 祈りの場では、持ち物を置き、面を外して横に掛ける */
const getAvatarPose = (act: AvatarAct, bow: number, breath: number, clapAge: number): Pose => {
  switch (act) {
    case 'bow':
      return bowPose(bow);
    case 'clap':
    case 'hush':
      return clapPose(clapAge < CLAP_SECONDS ? 0 : 1);
    case 'palms':
      return clapAge < 9 ? PALMS : clapPose(0.5);
    case 'seated':
      return { ...SEIZA, chest: breath * 0.07 };
    case 'breathe':
      // 吸うと胸がふくらみ、腕がひらく
      return { ...STAND, busy: 1, chest: breath * 0.12, headX: -breath * 0.12, leftOut: 0.4 + breath * 0.5, rightOut: 0.4 + breath * 0.5 };
    default:
      return { ...STAND, busy: 1, headX: act === 'done' ? -0.14 : -0.08 };
  }
};

/** 神さまの後ろに満ちる、やわらかい光と光の筋 */
const createHalo = () => {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const context = canvas.getContext('2d') as CanvasRenderingContext2D;
  const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64);
  [[0, 0.95], [0.35, 0.78], [0.62, 0.32], [1, 0]].forEach(([at, alpha]) => gradient.addColorStop(at as number, `rgba(255, 244, 205, ${alpha})`));
  context.fillStyle = gradient;
  context.fillRect(0, 0, 128, 128);
  const map = new THREE.CanvasTexture(canvas);
  const glow = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 4.4), glow);

  const shape = new THREE.BufferGeometry();
  const points: number[] = [];
  const colors: number[] = [];
  const COUNT = 18;
  for (let i = 0; i < COUNT; i += 1) {
    const a = (i / COUNT) * Math.PI * 2;
    const half = i % 2 ? 0.05 : 0.085;
    const long = i % 2 ? 1.75 : 2.2;
    points.push(0, 0, 0, Math.cos(a - half) * long, Math.sin(a - half) * long, 0, Math.cos(a + half) * long, Math.sin(a + half) * long, 0);
    // 先へ行くほど消える
    colors.push(1, 0.9, 0.6, 0.75, 1, 0.9, 0.6, 0, 1, 0.9, 0.6, 0);
  }
  shape.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  shape.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
  const beam = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false });
  const rays = new THREE.Mesh(shape, beam);
  rays.position.z = 0.02;
  mesh.add(rays);
  return {
    mesh,
    rays,
    setOpacity: (opacity: number) => {
      glow.opacity = opacity;
      beam.opacity = opacity;
    },
    dispose: () => {
      map.dispose();
      glow.dispose();
      beam.dispose();
    }
  };
};

export default usePrayerScene;
