// 手水鉢を真上から見た水面。
// 高さの地図を隣どうしで伝え合う方法は WebGL Water (Evan Wallace) にならう。
// 浮かぶ花びらも同じ波で動かすため、計算は GPU でなく手もとで行う

import * as THREE from 'three';
import { Season, Sky } from '../types';
import { Pacer } from '../utils/pace';
import { createRandom } from './noise';
import { prefersReducedMotion } from './stage';

/** 短い辺のマス数 */
const CELLS = 96;
const PETALS = 84;
/** 花びらをここより外へ寄せれば、清まったとみなす（鉢の半幅に対する割合） */
const CLEAR_AREA = 0.62;
const CLEAR_RATE = 0.12;

interface WaterLook {
  /** 深い所、浅い所、映り込む空、光 */
  deep: string;
  shallow: string;
  sky: string;
  light: string;
  stone: string;
}

const LOOKS: Record<Sky, WaterLook> = {
  dawn: { deep: '#355f88', shallow: '#86b3c6', sky: '#ffd9d2', light: '#fff1e0', stone: '#a49a9e' },
  day: { deep: '#0b6076', shallow: '#4cb3b4', sky: '#d3f1f8', light: '#fffdf4', stone: '#a2a49b' },
  dusk: { deep: '#35265c', shallow: '#97517c', sky: '#ffb488', light: '#ffe0b0', stone: '#766774' },
  night: { deep: '#060f2c', shallow: '#20407a', sky: '#7d9fe6', light: '#fff3cf', stone: '#3a4666' }
};

const PETAL_LOOKS: Record<Season, { colors: string[]; size: number; shape: (s: THREE.Shape) => void }> = {
  spring: {
    colors: ['#ffd3de', '#fbb9cb', '#ffe9ee'],
    size: 0.052,
    shape: s => s.moveTo(0, -1).bezierCurveTo(1.1, -0.4, 0.9, 0.8, 0.28, 1).lineTo(0, 0.68).lineTo(-0.28, 1).bezierCurveTo(-0.9, 0.8, -1.1, -0.4, 0, -1)
  },
  summer: {
    colors: ['#6fae4e', '#93c763', '#4f9146'],
    size: 0.062,
    shape: s => s.moveTo(0, -1.2).bezierCurveTo(0.75, -0.5, 0.7, 0.5, 0, 1.2).bezierCurveTo(-0.7, 0.5, -0.75, -0.5, 0, -1.2)
  },
  autumn: {
    colors: ['#e2562b', '#f0983a', '#c23a22'],
    size: 0.068,
    shape: s => {
      // 柄から左右へ、真ん中ほど長い7つの切れ込み
      const lobes = [0.5, 0.86, 1.1, 1.28, 1.1, 0.86, 0.5];
      const at = (a: number, r: number) => [Math.cos(a) * r, Math.sin(a) * r] as const;
      const start = -Math.PI * 0.4;
      const step = (Math.PI * 1.8) / lobes.length;
      s.moveTo(0.035, -1.05).lineTo(0.05, -0.2);
      lobes.forEach((r, i) => {
        const a = start + step * (i + 0.5);
        s.lineTo(...at(a - step * 0.16, r * 0.62)).lineTo(...at(a, r)).lineTo(...at(a + step * 0.16, r * 0.62));
        if (i < lobes.length - 1) s.lineTo(...at(a + step * 0.5, 0.34));
      });
      s.lineTo(-0.05, -0.2).lineTo(-0.035, -1.05);
    }
  },
  winter: {
    colors: ['#d8413f', '#ee6a62', '#fff6f2'],
    size: 0.06,
    shape: s => s.moveTo(0, -1).bezierCurveTo(0.7, -0.8, 1.2, 0.5, 0.5, 1).bezierCurveTo(0.3, 1.1, 0.1, 0.9, 0, 0.62).bezierCurveTo(-0.1, 0.9, -0.3, 1.1, -0.5, 1).bezierCurveTo(-1.2, 0.5, -0.7, -0.8, 0, -1)
  }
};

const VERTEX = `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const FRAGMENT = `
precision highp float;
varying vec2 vUv;
uniform sampler2D wave;
uniform vec2 size;      // 画面の半分の大きさ。短い辺が 1
uniform vec2 basin;     // 鉢の半分の大きさ
uniform vec3 deep, shallow, sky, light, stone;
uniform float time, shine;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float rocky(vec2 p) { return noise(p * 3.0) * 0.5 + noise(p * 7.0) * 0.3 + noise(p * 19.0) * 0.2; }
// 水底に揺れる光の網
float net(vec2 p) {
  float t = time * 0.35;
  vec2 q = p * 2.3;
  float a = 0.0;
  for (int i = 0; i < 3; i++) {
    float k = float(i);
    q += vec2(sin(q.y * 1.3 + t + k * 1.7), cos(q.x * 1.4 - t * 0.8 + k * 2.1)) * 0.55;
    a += abs(sin(q.x + k) * sin(q.y - k));
  }
  return pow(clamp(1.0 - a / 1.9, 0.0, 1.0), 2.2);
}
float roundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

void main() {
  vec2 p = (vUv * 2.0 - 1.0) * size;
  float edge = roundBox(p, basin, 0.3) + (noise(p * 4.0) - 0.5) * 0.035;
  vec2 slope = texture2D(wave, vUv).xy;
  float height = texture2D(wave, vUv).z;

  // 水
  vec2 bent = p + slope * 0.5;
  float depth = smoothstep(0.0, 0.62, -edge);
  vec3 floorColor = mix(stone * 0.45, deep, 0.5 + depth * 0.45) * (0.6 + rocky(bent) * 0.8);
  vec3 color = mix(mix(shallow, deep, 0.25 + depth * 0.75), floorColor, 0.4);
  color += shallow * net(bent) * 0.75;
  // 空の映り込みは、奥（上）ほど濃い
  float mirror = smoothstep(-size.y, size.y, p.y + slope.y * 1.2) * 0.5;
  color = mix(color, sky, mirror * mirror * 0.9);
  // 月か日の影
  vec2 orb = p - vec2(0.0, basin.y * 0.1) + slope * 0.85;
  float disk = smoothstep(0.235, 0.215, length(orb));
  color = mix(color, light, disk * (0.16 + shine * 0.74));
  color += light * exp(-dot(orb, orb) * 7.0) * (0.04 + shine * 0.26);
  // 波の光る側と陰る側
  float facing = dot(slope, normalize(vec2(-0.5, 1.0)));
  color += light * smoothstep(0.02, 0.16, facing) * 0.6;
  color *= 1.0 - 0.5 * smoothstep(0.02, 0.2, -facing);
  color += light * max(height, 0.0) * 0.12;
  // 縁が落とす影と、水ぎわの光
  color *= mix(0.55, 1.0, smoothstep(0.0, 0.17, -roundBox(p + vec2(0.05, -0.07), basin, 0.3)));
  color += light * smoothstep(0.018, 0.0, abs(edge + 0.02)) * 0.28;

  // 石の縁
  float grain = rocky(p * 5.0 + 8.0);
  float speck = noise(p * 90.0) * noise(p * 47.0 + 5.0);
  vec3 rim = stone * (0.62 + grain * 0.62) * (1.0 - smoothstep(0.42, 0.7, speck) * 0.34);
  rim += light * smoothstep(0.03, 0.0, abs(edge - 0.028)) * 0.2;
  rim *= 1.0 - 0.45 * smoothstep(0.05, 0.42, edge);
  // 外側のくぼみにだけ苔がつく
  float mossy = smoothstep(0.62, 0.82, noise(p * 3.4 + 3.0) * 0.6 + grain * 0.4 + smoothstep(0.02, 0.3, edge) * 0.1);
  rim = mix(rim, vec3(0.13, 0.2, 0.07) * (0.08 + dot(stone, vec3(0.95))) * (0.6 + noise(p * 60.0) * 0.8), mossy * 0.8);
  gl_FragColor = vec4(mix(color, rim, smoothstep(-0.006, 0.01, edge)), 1.0);
  #include <colorspace_fragment>
}
`;

interface Petal {
  x: number;
  y: number;
  vx: number;
  vy: number;
  turn: number;
  spin: number;
  size: number;
}

export class WaterBasin {
  private readonly renderer = new THREE.WebGLRenderer({ antialias: true });
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -1, 1);
  private readonly material: THREE.ShaderMaterial;
  private readonly plane: THREE.Mesh;
  private readonly petals: Petal[];
  private readonly petalMesh: THREE.InstancedMesh;
  private readonly shadowMesh: THREE.InstancedMesh;
  private readonly observer: ResizeObserver;
  private readonly isCalm = prefersReducedMotion();
  private columns = 0;
  private rows = 0;
  private height = new Float32Array(0);
  private speed = new Float32Array(0);
  private texels = new Uint16Array(0);
  private texture: THREE.DataTexture | null = null;
  private size = new THREE.Vector2(1, 1);
  private basin = new THREE.Vector2(1, 1);
  private readonly pacer = new Pacer(0);
  private frameId = 0;
  private last = 0;
  private rest = 0;
  private elapsed = 0;
  private nextDrop = 0.8;
  private isPlaced = false;
  private shine = 0;
  private isClear = false;

  constructor(
    private readonly container: HTMLElement,
    sky: Sky,
    season: Season,
    private readonly events: { onClear: () => void; onDrop: () => void }
  ) {
    const look = LOOKS[sky];
    this.renderer.setPixelRatio(this.pacer.getRatio(window.devicePixelRatio));
    container.appendChild(this.renderer.domElement);
    this.material = new THREE.ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        wave: { value: null },
        size: { value: this.size },
        basin: { value: this.basin },
        time: { value: 0 },
        shine: { value: 0 },
        deep: { value: new THREE.Color(look.deep) },
        shallow: { value: new THREE.Color(look.shallow) },
        sky: { value: new THREE.Color(look.sky) },
        light: { value: new THREE.Color(look.light) },
        stone: { value: new THREE.Color(look.stone) }
      }
    });
    this.plane = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material);
    this.plane.frustumCulled = false;
    this.plane.renderOrder = -1;

    const { colors, size, shape } = PETAL_LOOKS[season];
    const outline = new THREE.Shape();
    shape(outline);
    const geometry = new THREE.ShapeGeometry(outline, 8);
    const random = createRandom(Math.floor(Math.random() * 1e9));
    this.petals = Array.from({ length: PETALS }, () => ({
      x: 0, y: 0, vx: 0, vy: 0, turn: random() * 6.28, spin: (random() - 0.5) * 0.3, size: size * (0.75 + random() * 0.5)
    }));
    const paint = { depthTest: false, depthWrite: false, transparent: true, side: THREE.DoubleSide };
    this.shadowMesh = new THREE.InstancedMesh(geometry, new THREE.MeshBasicMaterial({ ...paint, color: '#0a1c30', opacity: 0.22 }), PETALS);
    this.petalMesh = new THREE.InstancedMesh(geometry, new THREE.MeshBasicMaterial(paint), PETALS);
    // 夜や夕方は、花びらも空の色に沈める
    const shade = new THREE.Color(sky === 'night' ? '#8b9cd0' : sky === 'dusk' ? '#e9bfc4' : '#ffffff');
    this.petals.forEach((_, i) => this.petalMesh.setColorAt(i, new THREE.Color(colors[i % colors.length]).multiply(shade)));
    this.shadowMesh.renderOrder = 1;
    this.petalMesh.renderOrder = 2;
    this.shadowMesh.frustumCulled = false;
    this.petalMesh.frustumCulled = false;
    this.scene.add(this.plane, this.shadowMesh, this.petalMesh);

    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(container);
    document.addEventListener('visibilitychange', this.handleVisibility);
    this.resize();
    this.frameId = requestAnimationFrame(this.loop);
  }

  /** 画面の点を、短い辺の半分を 1 とした座標にする */
  private toWater(clientX: number, clientY: number): [number, number] {
    const box = this.renderer.domElement.getBoundingClientRect();
    return [((clientX - box.left) / box.width * 2 - 1) * this.size.x, (1 - (clientY - box.top) / box.height * 2) * this.size.y];
  }

  /** 指でなでる。動いた向きへ水と花びらを押す */
  stroke(clientX: number, clientY: number, movedX: number, movedY: number) {
    const [x, y] = this.toWater(clientX, clientY);
    const unit = 2 / Math.min(this.container.clientWidth, this.container.clientHeight);
    const [mx, my] = [movedX * unit, -movedY * unit];
    this.press(x, y, 0.13, -Math.min(0.5, 0.12 + Math.hypot(mx, my) * 1.6));
    this.push(x, y, 0.36, mx * 5.5, my * 5.5, 0.32 * Math.min(1, Math.hypot(mx, my) * 14));
  }

  /** 水面を叩く。輪が広がり、まわりの花びらが離れる */
  tap(clientX: number, clientY: number) {
    this.splash(...this.toWater(clientX, clientY));
  }

  /** 真ん中から清める。指で触れられないときの代わり */
  bless() {
    this.press(0, this.basin.y * 0.1, 0.2, -1.3);
    this.push(0, this.basin.y * 0.1, 2, 0, 0, 0.8);
  }

  private splash(x: number, y: number) {
    this.press(x, y, 0.16, -1.3);
    this.push(x, y, 0.6, 0, 0, 0.62);
  }

  private press(x: number, y: number, radius: number, power: number) {
    const { columns, rows, size } = this;
    const cx = ((x / size.x + 1) / 2) * columns;
    const cy = ((y / size.y + 1) / 2) * rows;
    const reach = (radius / 2) * Math.min(columns, rows);
    for (let j = Math.max(1, Math.floor(cy - reach)); j < Math.min(rows - 1, cy + reach); j += 1) {
      for (let i = Math.max(1, Math.floor(cx - reach)); i < Math.min(columns - 1, cx + reach); i += 1) {
        const far = Math.hypot(i - cx, j - cy) / reach;
        if (far < 1) this.speed[j * columns + i] += power * 0.34 * (0.5 + 0.5 * Math.cos(far * Math.PI));
      }
    }
  }

  private push(x: number, y: number, radius: number, vx: number, vy: number, burst: number) {
    this.petals.forEach(petal => {
      const dx = petal.x - x;
      const dy = petal.y - y;
      const far = Math.hypot(dx, dy) || 0.001;
      if (far > radius) return;
      const power = 1 - far / radius;
      petal.vx += (vx + (dx / far) * burst) * power;
      petal.vy += (vy + (dy / far) * burst) * power;
      petal.spin += (Math.random() - 0.5) * 3 * power;
    });
  }

  private resize() {
    const { clientWidth: width, clientHeight: height } = this.container;
    if (!width || !height) return;
    const short = Math.min(width, height);
    this.renderer.setSize(width, height);
    this.size.set(width / short, height / short);
    this.basin.set(Math.min(width / short - 0.09, 1.7), Math.min(height / short - 0.13, 1.72));
    Object.assign(this.camera, { left: -this.size.x, right: this.size.x, top: this.size.y, bottom: -this.size.y });
    this.camera.updateProjectionMatrix();

    this.columns = Math.round((width / short) * CELLS);
    this.rows = Math.round((height / short) * CELLS);
    this.height = new Float32Array(this.columns * this.rows);
    this.speed = new Float32Array(this.columns * this.rows);
    this.texels = new Uint16Array(this.columns * this.rows * 4);
    this.texture?.dispose();
    this.texture = new THREE.DataTexture(this.texels, this.columns, this.rows, THREE.RGBAFormat, THREE.HalfFloatType);
    this.texture.minFilter = THREE.LinearFilter;
    this.texture.magFilter = THREE.LinearFilter;
    this.material.uniforms.wave!.value = this.texture;

    if (this.isPlaced) return;
    this.isPlaced = true;
    // 真ん中に多く、むらなく散らす
    this.petals.forEach((petal, i) => {
      const a = i * 2.39996;
      const r = Math.sqrt((i + 0.5) / PETALS) * 0.9;
      petal.x = Math.cos(a) * r * this.basin.x + (Math.random() - 0.5) * 0.12;
      petal.y = Math.sin(a) * r * this.basin.y * 0.92 + (Math.random() - 0.5) * 0.12;
    });
  }

  private simulate() {
    const { columns, rows, height, speed } = this;
    for (let j = 1; j < rows - 1; j += 1) {
      for (let i = 1; i < columns - 1; i += 1) {
        const k = j * columns + i;
        const around = ((height[k - 1] as number) + (height[k + 1] as number) + (height[k - columns] as number) + (height[k + columns] as number)) / 4;
        speed[k] = ((speed[k] as number) + (around - (height[k] as number)) * 0.9) * 0.984;
      }
    }
    for (let k = 0; k < height.length; k += 1) height[k] = ((height[k] as number) + (speed[k] as number)) * 0.998;
  }

  private slopeAt(x: number, y: number): [number, number] {
    const i = Math.round(((x / this.size.x + 1) / 2) * this.columns);
    const j = Math.round(((y / this.size.y + 1) / 2) * this.rows);
    if (i < 1 || j < 1 || i > this.columns - 2 || j > this.rows - 2) return [0, 0];
    const k = j * this.columns + i;
    const { height, columns } = this;
    return [(height[k - 1] as number) - (height[k + 1] as number), (height[k - columns] as number) - (height[k + columns] as number)];
  }

  private movePetals(delta: number) {
    const inner = 0.07;
    this.petals.forEach(petal => {
      const [sx, sy] = this.slopeAt(petal.x, petal.y);
      petal.vx += sx * delta * 2.4;
      petal.vy += sy * delta * 2.4;
      const drag = Math.exp(-delta * 1.7);
      petal.vx *= drag;
      petal.vy *= drag;
      petal.spin *= Math.exp(-delta * 1.2);
      petal.x += petal.vx * delta;
      petal.y += petal.vy * delta;
      petal.turn += petal.spin * delta;
      // 縁に寄ったら、そこに留まる
      const limitX = this.basin.x - inner;
      const limitY = this.basin.y - inner;
      const corner = Math.pow(Math.abs(petal.x / limitX), 5) + Math.pow(Math.abs(petal.y / limitY), 5);
      if (corner > 1) {
        const scale = Math.pow(corner, -1 / 5);
        petal.x *= scale;
        petal.y *= scale;
        petal.vx *= 0.3;
        petal.vy *= 0.3;
      }
    });

    if (this.isClear) return;
    const inside = this.petals.filter(({ x, y }) => Math.hypot(x / this.basin.x, y / this.basin.y) < CLEAR_AREA).length;
    this.shine += (Math.max(0, 1 - inside / (PETALS * 0.4)) * 0.8 - this.shine) * Math.min(1, delta * 2);
    if (inside / PETALS > CLEAR_RATE) return;
    this.isClear = true;
    this.press(0, this.basin.y * 0.1, 0.3, -1.1);
    // 残った花びらも、静かに縁へ寄せる
    this.push(0, this.basin.y * 0.1, 3, 0, 0, 0.7);
    this.events.onClear();
  }

  private draw() {
    const { height, columns, rows, texels } = this;
    const { toHalfFloat } = THREE.DataUtils;
    for (let j = 1; j < rows - 1; j += 1) {
      for (let i = 1; i < columns - 1; i += 1) {
        const k = j * columns + i;
        texels[k * 4] = toHalfFloat((height[k - 1] as number) - (height[k + 1] as number));
        texels[k * 4 + 1] = toHalfFloat((height[k - columns] as number) - (height[k + columns] as number));
        texels[k * 4 + 2] = toHalfFloat(height[k] as number);
      }
    }
    if (this.texture) this.texture.needsUpdate = true;

    const matrix = new THREE.Matrix4();
    const spin = new THREE.Quaternion();
    const axis = new THREE.Vector3(0, 0, 1);
    this.petals.forEach(({ x, y, turn, size }, i) => {
      const [sx, sy] = this.slopeAt(x, y);
      spin.setFromAxisAngle(axis, turn + sx * 0.6);
      const swell = size * (1 + sy * 0.3);
      matrix.compose(new THREE.Vector3(x + 0.012, y - 0.03, 0), spin, new THREE.Vector3(swell, swell, 1));
      this.shadowMesh.setMatrixAt(i, matrix);
      matrix.compose(new THREE.Vector3(x + sx * 0.06, y + sy * 0.06, 0), spin, new THREE.Vector3(swell, swell, 1));
      this.petalMesh.setMatrixAt(i, matrix);
    });
    this.shadowMesh.instanceMatrix.needsUpdate = true;
    this.petalMesh.instanceMatrix.needsUpdate = true;
    this.material.uniforms.time!.value = this.isCalm ? 0 : this.elapsed;
    this.material.uniforms.shine!.value = this.shine;
    this.renderer.render(this.scene, this.camera);
  }

  private loop = (now: number) => {
    this.frameId = requestAnimationFrame(this.loop);
    if (!this.pacer.tick(now)) return;
    const ratio = this.pacer.getRatio(window.devicePixelRatio);
    if (ratio !== this.renderer.getPixelRatio()) this.renderer.setPixelRatio(ratio);
    const delta = Math.min(0.05, (now - (this.last || now)) / 1000);
    this.last = now;
    this.elapsed += delta;
    if (this.isClear) this.shine += (1 - this.shine) * Math.min(1, delta * 3);
    if (this.elapsed > this.nextDrop) {
      this.nextDrop = this.elapsed + 2.4 + Math.random() * 1.6;
      this.press((Math.random() - 0.5) * 0.1, this.basin.y * 0.8, 0.09, -0.75);
      this.events.onDrop();
    }
    // 画面の速さによらず、毎秒90回の決まった刻みで進める
    this.rest += delta;
    while (this.rest > 1 / 90) {
      this.rest -= 1 / 90;
      this.simulate();
    }
    this.movePetals(delta);
    this.draw();
  };

  private handleVisibility = () => {
    cancelAnimationFrame(this.frameId);
    this.last = 0;
    this.pacer.rest();
    if (!document.hidden) this.frameId = requestAnimationFrame(this.loop);
  };

  dispose() {
    cancelAnimationFrame(this.frameId);
    this.observer.disconnect();
    document.removeEventListener('visibilitychange', this.handleVisibility);
    this.texture?.dispose();
    [this.plane, this.petalMesh, this.shadowMesh].forEach(mesh => {
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
    });
    this.petalMesh.dispose();
    this.shadowMesh.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }
}
