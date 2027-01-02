// 場所を映す。実写の背景（スプラット）に、ふつうのメッシュの影と光をなじませるのが役目。
//
//   1. 人や物のメッシュを、奥行きつきで描く
//   2. スプラットを、その奥行きと比べながら重ねる
//   3. 当たり判定の粗いメッシュを見えないまま重ね、影だけを掛け算で落とす
//
// 場所じたいの影は写真に焼き込まれている。だから日なたの所だけを影で暗くし、
// 場所の影に入った人や物には日を当てない（baseSun）。

import * as THREE from 'three';
import { SparkRenderer, SplatMesh } from '@sparkjsdev/spark';
import { heading, type Place, type Vec } from '../engine';

export interface Look {
  /** 太陽のある向きと、色と強さ */
  sun: Vec; sunColor: number; sunPower: number;
  /** まわりの光の強さ */
  air: number;
  /** 影の色。1 で影なし */
  shade: [number, number, number];
  splat?: string;
  /** まわりの光を写し取る位置 */
  probe: Vec;
  sky: number;
}

/** 計測で重さを切り分けるための上書き。例: ?tune=std:5,shadow:2048,shade:0 */
const tune = Object.fromEntries((new URLSearchParams(location.search).get('tune') ?? '').split(',').map((x) => x.split(':') as [string, string]).map(([k, v]) => [k, Number(v)])) as Record<string, number | undefined>;

const BALLS = 28;
const shared = {
  baseMap: { value: null as THREE.Texture | null },
  baseMatrix: { value: new THREE.Matrix4() },
  balls: { value: Array.from({ length: BALLS }, () => new THREE.Vector4(0, -99, 0, 0)) },
  shade: { value: new THREE.Vector3(0.5, 0.5, 0.5) },
};

const HEAD = /* glsl */ `
  uniform sampler2D baseMap; uniform mat4 baseMatrix; uniform vec4 balls[${BALLS}]; uniform vec3 shade;
  varying vec3 vPlace;
  float baseSun(vec3 p) {
    vec3 q = (baseMatrix * vec4(p, 1.)).xyz * .5 + .5;
    if (q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1. || q.z > 1.) return 1.;
    float lit = 0.; vec2 px = 1.4 / vec2(textureSize(baseMap, 0));
    for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) lit += step(q.z - .0035, texture2D(baseMap, q.xy + vec2(i, j) * px).r);
    return lit / 9.;
  }
  // 足もとの、触れ合うあたりの暗さ。影の地図より細かく、どの大きさでも効く
  float nearShade(vec3 p, vec3 n) {
    float open = 1.;
    for (int i = 0; i < ${BALLS}; i++) {
      vec4 b = balls[i]; vec3 d = b.xyz - p; float l2 = dot(d, d);
      if (b.w <= 0. || l2 > b.w * b.w * 25.) continue;
      float l = sqrt(l2);
      open *= 1. - .85 * clamp(dot(n, d / l) * .6 + .4, 0., 1.) * min(1., b.w * b.w / max(l2, 1e-6));
    }
    return max(open, .22);
  }`;

/** ぬいぐるみの毛並み。体の形に沿った細かい筋で色と向きを乱し、ふちを明るくする。遠くでは消す */
const FUR = /* glsl */ `
  varying vec3 vFur;
  float hash3(vec3 p) { p = fract(p * vec3(.1031, .103, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
  float tuft(vec3 p) {
    vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(mix(hash3(i), hash3(i + vec3(1, 0, 0)), f.x), mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), f.x), mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }
  float furAt(vec3 p) { float w = tuft(p * 9.) * 1.6; return tuft(vec3(p.x * 190. + w, p.y * 52., p.z * 190. - w)) * .65 + tuft(vec3(p.x * 74., p.y * 26. + w, p.z * 74.)) * .35; }`;

/** ふつうの材質に、場所の影と、足もとの暗さを足す */
export function blend(m: THREE.MeshStandardMaterial, near = false, fur = false) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPlace;').replace('#include <project_vertex>', '#include <project_vertex>\nvPlace = (modelMatrix * vec4(transformed, 1.)).xyz;');
    const lights = THREE.ShaderChunk.lights_fragment_begin.replaceAll('RE_Direct( directLight', 'directLight.color *= baseSun(vPlace);\n\t\tRE_Direct( directLight');
    if (!lights.includes('baseSun')) throw new Error('three.js の光の計算の形が変わり、場所の影を足せません');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + HEAD).replace('#include <lights_fragment_begin>', lights);
    if (near) s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight *= nearShade(vPlace, inverseTransformDirection(normal, viewMatrix));\n#include <opaque_fragment>');
    if (!fur) return;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFur;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFur = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + FUR)
      .replace('#include <normal_fragment_maps>', `
        float furFade = 1. - smoothstep(.0025, .011, length(fwidth(vFur)));
        float furH = furFade > 0. ? furAt(vFur) : .5;
        if (furFade > 0.) {
          vec3 dx = dFdx(vViewPosition), dy = dFdy(vViewPosition); float hx = dFdx(furH), hy = dFdy(furH), size = length(fwidth(vFur)) / max(length(fwidth(vViewPosition)), 1e-7);
          vec3 r1 = cross(dy, normal), r2 = cross(normal, dx); float det = dot(dx, r1);
          normal = normalize(abs(det) * normal + sign(det) * (hx * r1 + hy * r2) * .004 / max(size, 1e-5) * furFade);
        }
        diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(.3, .6, .1))), diffuseColor.rgb, .95) * .8; // 実写の中で蛍光色に見えないように
        diffuseColor.rgb *= mix(1., .72 + .56 * furH, furFade);`)
      .replace('#include <opaque_fragment>', 'outgoingLight += diffuseColor.rgb * pow(1. - saturate(dot(normal, normalize(vViewPosition))), 2.5) * .4;\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => `perse${near}${fur}`;
}

const receiver = () => new THREE.ShaderMaterial({
  lights: true, transparent: true, depthWrite: false, toneMapped: false,
  polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2,
  blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights), ...shared },
  vertexShader: /* glsl */ `
    #include <common>
    #include <shadowmap_pars_vertex>
    varying vec3 vPlace; varying vec3 vUp;
    void main() {
      #include <beginnormal_vertex>
      #include <defaultnormal_vertex>
      #include <begin_vertex>
      #include <project_vertex>
      #include <worldpos_vertex>
      #include <shadowmap_vertex>
      vPlace = worldPosition.xyz; vUp = normal;
    }`,
  fragmentShader: /* glsl */ `
    #include <common>
    #include <packing>
    #include <lights_pars_begin>
    #include <shadowmap_pars_fragment>
    #include <shadowmask_pars_fragment>
    ${HEAD}
    varying vec3 vUp;
    void main() {
      float dark = (1. - getShadowMask()) * baseSun(vPlace);
      gl_FragColor = vec4(mix(vec3(1.), shade, dark) * nearShade(vPlace, normalize(vUp)), 1.);
    }`,
});

/** 当たり判定の形を、そのまま見るための形にする */
export function shapeOf(place: Place): THREE.BufferGeometry {
  const points: number[] = [], faces: number[] = [];
  const add = (g: THREE.BufferGeometry, m: THREE.Matrix4) => {
    g.applyMatrix4(m);
    const base = points.length / 3;
    points.push(...(g.attributes.position!.array as Float32Array));
    for (const i of g.index!.array) faces.push(base + i);
  };
  for (const b of place.boxes ?? []) {
    const q = heading(b.yaw ?? 0);
    add(new THREE.BoxGeometry(b.half.x * 2, b.half.y * 2, b.half.z * 2), new THREE.Matrix4().compose(new THREE.Vector3(b.at.x, b.at.y, b.at.z), new THREE.Quaternion(q.x, q.y, q.z, q.w), new THREE.Vector3(1, 1, 1)));
  }
  const g = new THREE.BufferGeometry();
  if (place.mesh) { g.setAttribute('position', new THREE.BufferAttribute(place.mesh.points, 3)); g.setIndex(new THREE.BufferAttribute(place.mesh.faces, 1)); } else { g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3)); g.setIndex(faces); }
  g.computeVertexNormals();
  return g;
}

export class Stage {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(62, 1, 0.03, 600);
  readonly sun = new THREE.DirectionalLight();
  readonly actors = new THREE.Group();
  private spark: SparkRenderer | null = null;
  private readonly toSun: THREE.Vector3;
  private balls = 0;
  /** 影を落とす範囲の半分（m） */
  private readonly reach = 14;

  constructor(canvas: HTMLCanvasElement, private readonly place: Place, private readonly look: Look, private readonly fine = false) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !look.splat, powerPreference: 'high-performance', preserveDrawingBuffer: true });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.toSun = new THREE.Vector3(look.sun.x, look.sun.y, look.sun.z).normalize();
    this.scene.background = new THREE.Color(look.sky);
    shared.shade.value.set(...look.shade);
    const s = this.sun;
    s.color.set(look.sunColor); s.intensity = look.sunPower; s.castShadow = true;
    s.shadow.mapSize.setScalar(tune.shadow ?? (fine ? 4096 : 2048));
    Object.assign(s.shadow.camera, { left: -this.reach, right: this.reach, top: this.reach, bottom: -this.reach, near: 1, far: 110 });
    s.shadow.bias = -0.0003; s.shadow.normalBias = 0.012; s.shadow.radius = 2.5;
    this.scene.add(s, s.target, this.actors);
  }

  async load(progress: (part: number) => void) {
    const shape = shapeOf(this.place);
    this.bakeBase(shape);
    if (this.look.splat) {
      const splat = new SplatMesh({ url: this.look.splat, onProgress: (e: ProgressEvent) => progress(e.total ? e.loaded / e.total : 0) });
      await splat.initialized;
      this.spark = new SparkRenderer({ renderer: this.renderer, maxStdDev: Math.sqrt(tune.std ?? (this.fine ? 7 : 5)), minPixelRadius: tune.minpx ?? 0, minAlpha: tune.alpha ?? 0.5 / 255 });
      this.spark.renderOrder = 1;
      this.scene.add(this.spark, splat);
      const depth = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 }));
      depth.renderOrder = 2;
      const shade = new THREE.Mesh(shape, receiver());
      shade.receiveShadow = true; shade.renderOrder = 3;
      this.scene.add(depth, shade);
      const { x, y, z } = this.look.probe;
      depth.visible = shade.visible = false;
      this.scene.environment = await this.spark.renderEnvMap({ scene: this.scene, worldCenter: new THREE.Vector3(x, y, z), size: 128, hideObjects: [this.actors], update: true });
      depth.visible = shade.visible = tune.shade !== 0;
      splat.visible = tune.splat !== 0;
    } else {
      const flat = shape.toNonIndexed();
      flat.computeVertexNormals();
      const m = new THREE.MeshStandardMaterial({ color: 0xd9d6cf, roughness: 0.95 });
      blend(m, true);
      const mesh = new THREE.Mesh(flat, m);
      mesh.receiveShadow = true;
      this.scene.add(mesh, new THREE.HemisphereLight(0xdfe9f5, 0x9a938a, 2.2));
    }
    this.scene.environmentIntensity = this.look.air;
  }

  /** 絵と材質を先に GPU へ送り、遊びはじめの引っかかりを減らす */
  async warm() {
    this.actors.traverse((o) => { for (const m of [(o as THREE.Mesh).material].flat()) if (m) for (const t of Object.values(m)) if (t instanceof THREE.Texture) this.renderer.initTexture(t); });
    await this.renderer.compileAsync(this.scene, this.camera);
  }

  /** 場所じたいが作る影を、はじめに一度だけ写し取る */
  private bakeBase(shape: THREE.BufferGeometry) {
    const size = 2048;
    const target = new THREE.WebGLRenderTarget(size, size, { depthTexture: new THREE.DepthTexture(size, size, THREE.FloatType) });
    target.depthTexture!.minFilter = target.depthTexture!.magFilter = THREE.NearestFilter;
    shape.computeBoundingSphere();
    const { center, radius } = shape.boundingSphere!;
    const r = Math.min(radius, 34), cam = new THREE.OrthographicCamera(-r, r, r, -r, 1, 160);
    cam.position.copy(center).addScaledVector(this.toSun, 80); cam.lookAt(center); cam.updateMatrixWorld();
    const scene = new THREE.Scene();
    scene.add(new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })));
    this.renderer.setRenderTarget(target); this.renderer.clear(); this.renderer.render(scene, cam); this.renderer.setRenderTarget(null);
    shared.baseMap.value = target.depthTexture;
    shared.baseMatrix.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
  }

  /** 足もとを暗くする玉を並べ直す */
  beginBalls() { this.balls = 0; }
  ball(x: number, y: number, z: number, r: number) { if (this.balls < BALLS) shared.balls.value[this.balls++]!.set(x, y, z, r); }

  size(width: number, height: number, ratio: number) {
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
  }

  render() {
    for (let i = this.balls; i < BALLS; i++) shared.balls.value[i]!.w = 0;
    // 影の範囲は、見ている先を追う。絵のざらつきが動かないよう、刻んで動かす
    const ahead = this.camera.getWorldDirection(new THREE.Vector3()).setY(0).normalize().multiplyScalar(this.reach * 0.55).add(this.camera.position);
    const grid = (this.reach * 2) / 128;
    this.sun.target.position.set(Math.round(ahead.x / grid) * grid, 0, Math.round(ahead.z / grid) * grid);
    this.sun.position.copy(this.sun.target.position).addScaledVector(this.toSun, 55);
    this.camera.updateProjectionMatrix();
    this.renderer.render(this.scene, this.camera);
  }
}
