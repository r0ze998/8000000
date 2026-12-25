import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

type Vec3 = [number, number, number];

interface ChunkOptions {
  at?: Vec3;
  turn?: Vec3;
  size?: Vec3;
  /** 夜に光る面 */
  glow?: boolean;
  /** 冬に上を向いた面へ雪を載せる */
  snow?: boolean;
  /** 木が育つとき、現れ始める進み具合 (0〜1) */
  birth?: number;
  /** 面の角を立てず、丸く見せる */
  smooth?: boolean;
  /** 地面に敷くもの。根元の陰をつけない */
  ground?: boolean;
}

interface LeafOptions {
  count: number;
  /** 葉1枚の幅と長さ */
  leaf: [number, number];
  /** 陰、中間、日なたの色 */
  colors: [string, string, string];
  random: () => number;
  birth?: number;
  /** 内側を埋める塊の大きさ。0 なら葉だけ */
  core?: number;
  /** 雪が積もる割合 */
  snow?: number;
}

/** 三角形を直に並べるための入れ物 */
export interface RawMesh {
  positions: number[];
  normals: number[];
  colors: number[];
}

export interface Chunk {
  geometry: THREE.BufferGeometry;
  at: Vec3;
  glow: boolean;
  birth: number;
}

const SNOW = new THREE.Color('#eef3f7');
/** 幅がこれより細い物は影を省く */
const DETAIL_SIZE = 0.036;
const UP = new THREE.Vector3(0, 1, 0);

/** 根元ほど暗くして、地面に立っているように見せる */
const contactShade = (y: number) => {
  const t = Math.min(1, Math.max(0, y / 0.34));
  return 0.74 + 0.26 * t * (2 - t);
};

/** 色つきの形を集めて、描画回数が少なくなるよう1つにまとめる */
export class ModelBuilder {
  readonly chunks: Chunk[] = [];
  readonly lights: THREE.Vector3[] = [];

  constructor(private readonly snowy: boolean) {}

  add(source: THREE.BufferGeometry, color: string, options: ChunkOptions = {}): this {
    const { at = [0, 0, 0], turn, size, glow = false, snow = false, birth = 0, smooth = false, ground = false } = options;
    const geometry = source.index ? source.toNonIndexed() : source;
    geometry.deleteAttribute('uv');
    if (size) geometry.scale(...size);
    if (turn) {
      geometry.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...turn)));
    }
    if (!smooth) geometry.computeVertexNormals();

    const base = new THREE.Color(color);
    const normals = geometry.getAttribute('normal');
    const positions = geometry.getAttribute('position');
    const colors = new Float32Array(normals.count * 3);
    const mixed = new THREE.Color();
    for (let i = 0; i < normals.count; i += 1) {
      mixed.copy(base);
      if (snow && this.snowy && normals.getY(i) > 0.55) mixed.lerp(SNOW, 0.92);
      if (!glow && !ground) mixed.multiplyScalar(contactShade(positions.getY(i) + at[1]));
      mixed.toArray(colors, i * 3);
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.chunks.push({ geometry, at, glow, birth });
    return this;
  }

  box(w: number, h: number, d: number, color: string, options?: ChunkOptions): this {
    return this.add(new THREE.BoxGeometry(w, h, d), color, options);
  }

  cylinder(top: number, bottom: number, h: number, color: string, options?: ChunkOptions, sides = 8): this {
    return this.add(new THREE.CylinderGeometry(top, bottom, h, sides), color, { smooth: sides >= 8, ...options });
  }

  ball(radius: number, color: string, options?: ChunkOptions, sides = 14): this {
    return this.add(new THREE.SphereGeometry(radius, sides, Math.ceil(sides * 0.7)), color, { smooth: true, ...options });
  }

  /** 2点を結ぶ、先の細い枝 */
  limb(from: Vec3, to: Vec3, thick: number, thin: number, color: string, options?: ChunkOptions): this {
    const start = new THREE.Vector3(...from);
    const direction = new THREE.Vector3(...to).sub(start);
    const length = direction.length();
    const geometry = new THREE.CylinderGeometry(thin, thick, length, 8);
    geometry.translate(0, length / 2, 0);
    geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, direction.normalize()));
    return this.add(geometry, color, { at: from, smooth: true, ...options });
  }

  /**
   * 葉の茂み。小さな葉を楕円の表面に重ね、法線を中心から外へ向ける。
   * 1枚ずつの向きがばらばらでも、全体がひとつの丸い茂みとして陰る
   */
  leaves(at: Vec3, radii: Vec3, options: LeafOptions): this {
    const { count, leaf, colors, random, birth = 0, core = 0.84, snow = 0.7 } = options;
    const [dark, middle, light] = colors.map(color => new THREE.Color(color)) as [THREE.Color, THREE.Color, THREE.Color];
    const mesh: RawMesh = { positions: [], normals: [], colors: [] };
    const out = new THREE.Vector3();
    const side = new THREE.Vector3();
    const along = new THREE.Vector3();
    const center = new THREE.Vector3();
    const tint = new THREE.Color();

    for (let i = 0; i < count; i += 1) {
      const height = 1 - ((i + 0.5) / count) * 1.75;
      const ring = Math.sqrt(Math.max(0, 1 - height * height));
      const angle = i * 2.39996 + random() * 0.7;
      out.set(Math.cos(angle) * ring, height, Math.sin(angle) * ring);
      const reach = 0.84 + random() * 0.24;
      center.set(out.x * radii[0] * reach, out.y * radii[1] * reach, out.z * radii[2] * reach);

      // 表面に寝かせ、少しだけ乱す
      along.set(random() - 0.5, random() - 0.5, random() - 0.5).addScaledVector(out, -along.dot(out) * 0.7).normalize();
      side.crossVectors(along, out).normalize();
      const size = 0.75 + random() * 0.5;
      side.multiplyScalar((leaf[0] * size) / 2);
      along.multiplyScalar((leaf[1] * size) / 2);

      const sun = THREE.MathUtils.clamp(0.5 + out.y * 0.42 + out.x * 0.1 + (random() - 0.5) * 0.42, 0, 1);
      if (sun < 0.5) tint.lerpColors(dark, middle, sun * 2);
      else tint.lerpColors(middle, light, sun * 2 - 1);
      // 上を向いた側だけを、ふちを乱して白くする
      if (this.snowy && out.y > 1.05 - snow + random() * 0.45) tint.copy(SNOW);
      tint.multiplyScalar(contactShade(center.y + at[1]));

      const corners = [
        center.clone().sub(along),
        center.clone().add(side),
        center.clone().add(along),
        center.clone().sub(side)
      ] as const;
      out.y += 0.2;
      out.normalize();
      // 裏からも見えるように、両方の向きで張る
      [0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2].forEach(index => {
        const corner = corners[index] as THREE.Vector3;
        mesh.positions.push(corner.x, corner.y, corner.z);
        mesh.normals.push(out.x, out.y, out.z);
        mesh.colors.push(tint.r, tint.g, tint.b);
      });
    }
    this.raw(mesh, { at, birth });
    if (core) {
      this.ball(1, `#${dark.clone().lerp(middle, 0.3).getHexString()}`, {
        at,
        birth,
        size: [radii[0] * core, radii[1] * core, radii[2] * core]
      }, 10);
    }
    return this;
  }

  /** 並べ終えた三角形をそのまま加える */
  raw(mesh: RawMesh, { at = [0, 0, 0], birth = 0 }: Pick<ChunkOptions, 'at' | 'birth'> = {}): this {
    if (!mesh.positions.length) return this;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(mesh.positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(mesh.normals, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(mesh.colors, 3));
    this.chunks.push({ geometry, at, glow: false, birth });
    return this;
  }

  /** 角のある塊。葉や岩に使う */
  blob(radius: number, color: string, random: () => number, options?: ChunkOptions, detail = 1): this {
    const geometry = new THREE.IcosahedronGeometry(radius, detail);
    const position = geometry.getAttribute('position');
    const seen = new Map<string, number>();
    for (let i = 0; i < position.count; i += 1) {
      const key = [position.getX(i), position.getY(i), position.getZ(i)]
        .map(n => n.toFixed(3))
        .join();
      const scale = seen.get(key) ?? 0.86 + random() * 0.26;
      seen.set(key, scale);
      position.setXYZ(i, position.getX(i) * scale, position.getY(i) * scale, position.getZ(i) * scale);
    }
    return this.add(geometry, color, options);
  }

  /** 反りのある切妻屋根。front を伸ばすと流造になる */
  roof(
    span: number,
    length: number,
    height: number,
    color: string,
    options: ChunkOptions & { front?: number; thickness?: number; bend?: number } = {}
  ): this {
    // bend が 1 なら反りのない直線の屋根
    const { front = span / 2, thickness = 0.05, bend = 1.55, ...rest } = options;
    const steps = bend === 1 ? 1 : 7;
    const curve = (t: number) => height * Math.pow(t, bend);
    const shape = new THREE.Shape();
    const top: Array<[number, number]> = [];
    for (let i = 0; i <= steps; i += 1) top.push([-(span / 2) * (1 - i / steps), curve(i / steps)]);
    for (let i = steps - 1; i >= 0; i -= 1) top.push([front * (1 - i / steps), curve(i / steps) - (front - span / 2) * 0.35 * (1 - i / steps)]);
    top.forEach(([x, y], i) => (i === 0 ? shape.moveTo(x, y) : shape.lineTo(x, y)));
    [...top].reverse().forEach(([x, y]) => shape.lineTo(x * 0.97, y - thickness));

    const geometry = new THREE.ExtrudeGeometry(shape, { depth: length, bevelEnabled: false });
    geometry.translate(0, 0, -length / 2);
    // 断面の x を前後 (z) に、押し出した向きを左右 (x) にする
    geometry.rotateY(-Math.PI / 2);
    return this.add(geometry, color, { snow: true, ...rest });
  }

  /** (u, v) を 0〜1 で動かして張る曲面。縦の筋ごとに色を替える */
  sheet(point: (u: number, v: number) => Vec3, nu: number, nv: number, colors: [string, string], options?: ChunkOptions): this {
    colors.forEach((color, parity) => {
      const positions: number[] = [];
      for (let i = parity; i < nu; i += 2) {
        for (let k = 0; k < nv; k += 1) {
          const [a, b, c, d] = [[i, k], [i + 1, k], [i + 1, k + 1], [i, k + 1]].map(([x, y]) => point((x as number) / nu, (y as number) / nv)) as [Vec3, Vec3, Vec3, Vec3];
          positions.push(...a, ...b, ...c, ...a, ...c, ...d);
        }
      }
      if (!positions.length) return;
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      this.add(geometry, color, { snow: true, ...options });
    });
    return this;
  }

  /** 別に組み立てた物を、向きと大きさを変えて組み込む */
  graft(child: ModelBuilder, { at = [0, 0, 0], turn = 0, scale = 1 }: { at?: Vec3; turn?: number; scale?: number } = {}): this {
    const matrix = new THREE.Matrix4().compose(
      new THREE.Vector3(...at),
      new THREE.Quaternion().setFromAxisAngle(UP, turn),
      new THREE.Vector3(scale, scale, scale)
    );
    child.chunks.forEach(chunk => {
      const geometry = chunk.geometry.translate(...chunk.at).applyMatrix4(matrix);
      this.chunks.push({ ...chunk, geometry, at: [0, 0, 0] });
    });
    child.lights.forEach(light => this.lights.push(light.applyMatrix4(matrix)));
    return this;
  }

  /** 同じ季節の、空の組み立て場 */
  fresh(): ModelBuilder {
    return new ModelBuilder(this.snowy);
  }

  bounds(): THREE.Box3 {
    const box = new THREE.Box3();
    this.chunks.forEach(({ geometry, at }) => {
      geometry.computeBoundingBox();
      box.union((geometry.boundingBox as THREE.Box3).clone().translate(new THREE.Vector3(...at)));
    });
    return box;
  }

  light(x: number, y: number, z: number): this {
    this.lights.push(new THREE.Vector3(x, y, z));
    return this;
  }

  /** まとめた形。光る面と、影を落としても見えない細かな物は別にする */
  merge(): Record<'solid' | 'detail' | 'glow', THREE.BufferGeometry | null> {
    const kindOf = ({ geometry, glow }: Chunk) => {
      if (glow) return 'glow';
      geometry.computeBoundingBox();
      const { x, y, z } = (geometry.boundingBox as THREE.Box3).getSize(new THREE.Vector3());
      const middle = x + y + z - Math.max(x, y, z) - Math.min(x, y, z);
      return middle < DETAIL_SIZE ? 'detail' : 'solid';
    };
    const kinds = this.chunks.map(kindOf);
    const join = (kind: ReturnType<typeof kindOf>) => {
      const items = this.chunks
        .filter((_, i) => kinds[i] === kind)
        .map(chunk => chunk.geometry.clone().translate(...chunk.at));
      return items.length ? mergeGeometries(items) : null;
    };
    return { solid: join('solid'), detail: join('detail'), glow: join('glow') };
  }
}
