import * as THREE from 'three';
import { PartId, Season } from '../types';
import { ModelBuilder, RawMesh } from './modelBuilder';
import { createNoise, createRandom } from './noise';

/** 置いた物の足もと。マスの位置から部品を引く */
export type Ground = Map<string, PartId>;

type Vec3 = [number, number, number];

interface Palette {
  grass: [string, string, string];
  blade: [string, string];
  bush: [string, string, string];
  flowers: string[];
}

const PALETTES: Record<Season, Palette> = {
  spring: { grass: ['#8fc05f', '#a9d072', '#79ad54'], blade: ['#6fa04c', '#b9dc7d'], bush: ['#4f8a4b', '#74ad58', '#a5cf72'], flowers: ['#fbc4d2', '#ffffff', '#ffe08a'] },
  summer: { grass: ['#6ba94f', '#84bd5c', '#579743'], blade: ['#4d8a3d', '#97c963'], bush: ['#2f6f41', '#4d9150', '#7fb95f'], flowers: ['#ffffff', '#f7d65a', '#8fb4ee'] },
  autumn: { grass: ['#b3a552', '#c8b760', '#9c9148'], blade: ['#8f8640', '#dcc873'], bush: ['#94482a', '#c96a33', '#e59a45'], flowers: ['#d8492c', '#ea8a35', '#e8b84a'] },
  winter: { grass: ['#dfe8ee', '#edf2f6', '#cbd9dc'], blade: ['#8ba386', '#c4d2bd'], bush: ['#3f6b52', '#5b8566', '#83a486'], flowers: ['#d8433a', '#ffffff', '#d8433a'] },
};

const GRAVEL = '#d9d3c4';
const PEBBLE = ['#cfcac0', '#b9b5ac', '#a3a29b'];
const MARGIN = [0.2, 0.4];
/** 1マスを分ける数 */
const FINE = 4;

const cellKey = (x: number, y: number) => `${x},${y}`;

const pushTriangle = (mesh: RawMesh, points: THREE.Vector3[], normals: THREE.Vector3[], colors: THREE.Color[]) => {
  points.forEach((point, i) => {
    const normal = normals[i % normals.length] as THREE.Vector3;
    const color = colors[i % colors.length] as THREE.Color;
    mesh.positions.push(point.x, point.y, point.z);
    mesh.normals.push(normal.x, normal.y, normal.z);
    mesh.colors.push(color.r, color.g, color.b);
  });
};

const createMesh = (): RawMesh => ({ positions: [], normals: [], colors: [] });

/** 葉先の明るい草むら */
const addTuft = (mesh: RawMesh, at: Vec3, height: number, blades: number, colors: [string, string], random: () => number) => {
  const root = new THREE.Color(colors[0]);
  const tip = new THREE.Color(colors[1]);
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < blades; i += 1) {
    const angle = random() * Math.PI * 2;
    const lean = 0.25 + random() * 0.45;
    const h = height * (0.7 + random() * 0.6);
    const base = new THREE.Vector3(at[0] + Math.cos(angle) * 0.02, at[1], at[2] + Math.sin(angle) * 0.02);
    const side = new THREE.Vector3(-Math.sin(angle), 0, Math.cos(angle)).multiplyScalar(0.017);
    const top = base.clone().add(new THREE.Vector3(Math.cos(angle) * h * lean, h, Math.sin(angle) * h * lean));
    const left = base.clone().sub(side);
    const right = base.clone().add(side);
    pushTriangle(mesh, [left, right, top], [up], [root, root, tip]);
    pushTriangle(mesh, [right, left, top], [up], [root, root, tip]);
  }
};

/** 小さな花。地面に落ちた花びらや葉にも使う */
const addPetals = (mesh: RawMesh, at: Vec3, size: number, color: string, petals: number, random: () => number) => {
  const tint = new THREE.Color(color);
  const up = new THREE.Vector3(0, 1, 0);
  const turn = random() * Math.PI;
  const center = new THREE.Vector3(...at);
  for (let i = 0; i < petals; i += 1) {
    const a = turn + (i / petals) * Math.PI * 2;
    const point = (angle: number, r: number) =>
      new THREE.Vector3(at[0] + Math.cos(angle) * r, at[1] + r * 0.25, at[2] + Math.sin(angle) * r);
    const [left, tip, right] = [point(a - 0.5, size * 0.75), point(a, size), point(a + 0.5, size * 0.75)] as const;
    pushTriangle(mesh, [center, tip, left], [up], [tint]);
    pushTriangle(mesh, [center, right, tip], [up], [tint]);
  }
};

/** 空に浮かぶ島。遊べるマスは平らに保ち、その外側だけを崩して自然な縁にする */
export const buildLand = (radius: number, season: Season, ground: Ground, flowers: string[] = PALETTES[season].flowers): ModelBuilder => {
  const builder = new ModelBuilder(season === 'winter');
  const random = createRandom(radius * 101 + 7);
  const noise = createNoise(radius);
  const palette = PALETTES[season];
  const half = radius + 0.5;

  // ---------------------------------------------------------------------------
  // 地表。マスの内側は細かい格子、外側に縁を2列足す
  // ---------------------------------------------------------------------------
  const lines: Array<{ value: number; margin: number }> = [];
  [...MARGIN].reverse().forEach((m, i) => lines.push({ value: -half - m, margin: MARGIN.length - i }));
  for (let i = 0; i <= (radius * 2 + 1) * FINE; i += 1) lines.push({ value: -half + i / FINE, margin: 0 });
  MARGIN.forEach((m, i) => lines.push({ value: half + m, margin: i + 1 }));

  const touching = (value: number) => Array.from(new Set([Math.round(value - 0.01), Math.round(value + 0.01)]));
  const partsAround = (x: number, y: number) =>
    touching(x).flatMap(cx => touching(y).map(cy => (cx === 0 && cy === 0 ? 'honden' : ground.get(cellKey(cx, cy)))));

  const tones = palette.grass.map(color => new THREE.Color(color)) as [THREE.Color, THREE.Color, THREE.Color];
  const gravel = new THREE.Color(GRAVEL);
  const bed = new THREE.Color('#5d8f86');
  const points: THREE.Vector3[][] = [];
  const colors: THREE.Color[][] = [];

  lines.forEach((column, i) => {
    points[i] = [];
    colors[i] = [];
    lines.forEach((row, j) => {
      const margin = Math.max(column.margin, row.margin);
      let { value: x } = column;
      let { value: z } = row;
      let y = -noise(x * 1.7, z * 1.7) * 0.014;
      const tone = noise(x * 0.55 + 9, z * 0.55) * 0.7 + noise(x * 2.3, z * 2.3 + 4) * 0.3;
      const tint = tone > 0.5
        ? tones[0].clone().lerp(tones[1], Math.min(1, (tone - 0.5) * 3.4))
        : tones[0].clone().lerp(tones[2], Math.min(1, (0.5 - tone) * 3.4));

      if (margin > 0) {
        // 角ほど張り出しを小さくして、丸い島にする
        const corner = THREE.MathUtils.smoothstep(Math.min(Math.abs(x), Math.abs(z)), half - 1.4, half);
        const keep = (1 - corner * 0.72) * (0.72 + noise(x * 1.3 + 30, z * 1.3) * 0.75);
        const pull = (value: number) => {
          const over = Math.abs(value) - half;
          return over > 0 ? Math.sign(value) * (half + over * keep) : value;
        };
        x = pull(x);
        z = pull(z);
        y = margin === 1 ? -0.02 : -0.1;
        tint.lerp(tones[2], margin === 1 ? 0.25 : 0.6);
      } else {
        const around = partsAround(x, z);
        const isPaved = (part?: string) => part === 'honden' || part === 'path-1' || part === 'gravel-1';
        if (around.every(part => part === 'water-1')) {
          y = -0.2;
          tint.copy(bed);
        } else if (around.some(isPaved)) {
          tint.lerp(gravel, around.every(isPaved) ? 0.92 : 0.5);
        } else if (around.some(part => part === 'water-1')) {
          tint.lerp(gravel, 0.35);
        }
      }
      (points[i] as THREE.Vector3[])[j] = new THREE.Vector3(x, y, z);
      (colors[i] as THREE.Color[])[j] = tint;
    });
  });

  const point = (i: number, j: number) => {
    const last = lines.length - 1;
    return (points[Math.max(0, Math.min(last, i))] as THREE.Vector3[])[Math.max(0, Math.min(last, j))] as THREE.Vector3;
  };
  const color = (i: number, j: number) => (colors[i] as THREE.Color[])[j] as THREE.Color;
  const normal = (i: number, j: number) =>
    new THREE.Vector3()
      .crossVectors(point(i, j + 1).clone().sub(point(i, j - 1)), point(i + 1, j).clone().sub(point(i - 1, j)))
      .normalize();

  const surface = createMesh();
  for (let i = 0; i < lines.length - 1; i += 1) {
    for (let j = 0; j < lines.length - 1; j += 1) {
      const quad: Array<[number, number]> = [[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]];
      [[0, 1, 2], [0, 2, 3]].forEach(triangle => {
        const corners = triangle.map(n => quad[n] as [number, number]);
        pushTriangle(surface, corners.map(c => point(...c)), corners.map(c => normal(...c)), corners.map(c => color(...c)));
      });
    }
  }
  builder.raw(surface);

  // ---------------------------------------------------------------------------
  // 岩肌。縁の輪郭を縮めながら下へ重ね、ところどころ深く垂らす
  // ---------------------------------------------------------------------------
  const last = lines.length - 1;
  const outline: THREE.Vector3[] = [];
  for (let i = 0; i < last; i += 1) outline.push(point(i, 0));
  for (let j = 0; j < last; j += 1) outline.push(point(last, j));
  for (let i = last; i > 0; i -= 1) outline.push(point(i, last));
  for (let j = last; j > 0; j -= 1) outline.push(point(0, j));

  const depth = 1.1 + radius * 0.62;
  const layers: Array<[number, number, string]> = [
    [1, 0, palette.grass[2]],
    [1.004, 0.05, palette.grass[2]],
    [0.985, 0.13, '#9c7352'],
    [0.95, 0.24, '#86624a'],
    [0.88, 0.36, '#9a8a7c'],
    [0.76, 0.5, '#84776e'],
    [0.6, 0.66, '#94867b'],
    [0.41, 0.82, '#766b66'],
    [0.2, 0.96, '#857a74'],
    [0.02, 1.04, '#6d6461'],
  ];
  const rings = layers.map(([scale, sink], k) =>
    outline.map(({ x, y, z }) => {
      if (k === 0) return new THREE.Vector3(x, y, z);
      // 草の縁は、ふぞろいに垂れる
      if (k === 1) return new THREE.Vector3(x * scale, y - 0.05 - noise(x * 2.6, z * 2.6) * 0.2, z * scale);
      const rough = noise(x * 1.1 + k * 0.6, z * 1.1 + 50);
      const hang = noise(x * 0.8 + 80, z * 0.8) - 0.4;
      const spread = scale * (0.9 + rough * 0.2);
      return new THREE.Vector3(x * spread, y - depth * sink * (0.82 + rough * 0.3 + hang * sink * 0.7), z * spread);
    })
  );
  const rock = createMesh();
  const face = new THREE.Vector3();
  for (let k = 0; k < rings.length - 1; k += 1) {
    const upper = rings[k] as THREE.Vector3[];
    const lower = rings[k + 1] as THREE.Vector3[];
    const base = new THREE.Color((layers[k + 1] as [number, number, string])[2]);
    upper.forEach((a, i) => {
      const next = (i + 1) % upper.length;
      const [b, c, d] = [upper[next], lower[next], lower[i]] as [THREE.Vector3, THREE.Vector3, THREE.Vector3];
      [[a, b, c], [a, c, d]].forEach(triangle => {
        const [p, q, r] = triangle as [THREE.Vector3, THREE.Vector3, THREE.Vector3];
        face.crossVectors(q.clone().sub(p), r.clone().sub(p)).normalize();
        const shade = (0.86 + noise(p.x * 3 + k, p.z * 3) * 0.28) * (1 - (k / rings.length) * 0.25);
        pushTriangle(rock, [p, q, r], [face.clone()], [base.clone().multiplyScalar(shade)]);
      });
    });
  }
  builder.raw(rock);

  // ---------------------------------------------------------------------------
  // 草花。置いた物の下には生やさない
  // ---------------------------------------------------------------------------
  const plants = createMesh();
  const isTree = (part?: PartId) => part !== undefined && ['sakura-1', 'maple-1', 'pine-1', 'cedar-1', 'bamboo-1', 'goshinboku-1', 'rock-1', 'flower-1', 'moss-1', 'nanohana-1', 'kikyo-1', 'suisen-1'].includes(part);
  for (let x = -radius; x <= radius; x += 1) {
    for (let y = -radius; y <= radius; y += 1) {
      const part = ground.get(cellKey(x, y));
      const isBare = (x === 0 && y === 0) || (part !== undefined && !isTree(part));
      const lush = noise(x * 0.7 + 3, y * 0.7);
      const count = Math.round(2 + lush * 7) * (season === 'winter' ? 0.45 : 1);
      for (let i = 0; i < count; i += 1) {
        // 置く前後で周りの草が動かないよう、使わないときも乱数は進める
        const at: Vec3 = [x + (random() - 0.5) * 0.92, -0.01, y + (random() - 0.5) * 0.92];
        const kind = random();
        const local = createRandom(Math.floor(kind * 1e6));
        if (isBare) continue;
        if (kind < 0.62) addTuft(plants, at, 0.07 + local() * 0.06, 5, palette.blade, local);
        else if (kind < 0.86) addPetals(plants, [at[0], 0.03 + local() * 0.04, at[2]], 0.034, flowers[Math.floor(local() * flowers.length)] as string, 5, local);
        else if (kind < 0.93 && season !== 'winter') addPetals(plants, [at[0], 0.008, at[2]], 0.05, palette.grass[1], 3, local);
      }
    }
  }

  // 縁には茂みと石を並べ、何も置いていない境内も寂しくしない
  const rim = rings[0] as THREE.Vector3[];
  let gap = 0;
  rim.forEach((edge, i) => {
    const previous = rim[(i + rim.length - 1) % rim.length] as THREE.Vector3;
    gap -= edge.distanceTo(previous);
    if (gap > 0) return;
    gap = 0.22 + random() * 0.55;
    const kind = random();
    const at: Vec3 = [edge.x * 0.972, -0.03, edge.z * 0.972];
    const seed = createRandom(i * 13 + radius);
    if (kind < 0.36) {
      const size = 0.12 + seed() * 0.1;
      builder.leaves([at[0], size * 0.55, at[2]], [size * 1.15, size * 0.85, size * 1.15], {
        count: 44, leaf: [0.07, 0.1], colors: palette.bush, random: seed, snow: 0.8,
      });
    } else if (kind < 0.58) {
      builder.blob(0.07 + seed() * 0.08, PEBBLE[i % 3] as string, seed, { at: [at[0], 0.01, at[2]], size: [1.2, 0.8, 1], snow: true, ground: true });
    } else {
      for (let k = 0; k < 3; k += 1) addTuft(plants, [at[0] + (seed() - 0.5) * 0.16, -0.03, at[2] + (seed() - 0.5) * 0.16], 0.15, 5, palette.blade, seed);
    }
  });
  builder.raw(plants);
  return builder;
};

/** 祈りの画面で、木が育つ小さな島。size は広さの倍率。ground で、地面の色を替える */
export const buildIslet = (season: Season, size = 1, ground?: [string, string]): ModelBuilder => {
  const builder = new ModelBuilder(season === 'winter');
  const random = createRandom(77);
  const noise = createNoise(5);
  const palette = PALETTES[season];
  const plants = createMesh();
  const sides = Math.round(28 * Math.sqrt(size));
  const [inner, outer] = ground ?? [palette.grass[1], palette.grass[0]];
  // 広くしても、底は間延びさせない
  const depth = Math.sqrt(size);
  const layers: Array<[number, number, string]> = [
    [0, 0.05, inner],
    [0.8, 0.03, inner],
    [1.24, -0.02, outer],
    [1.36, -0.12, palette.grass[2]],
    [1.34, -0.26, palette.grass[2]],
    [1.22, -0.42, '#9c7352'],
    [0.98, -0.66, '#86624a'],
    [0.68, -0.98, '#94867b'],
    [0.34, -1.3, '#766b66'],
    [0, -1.6, '#6d6461'],
  ];
  const at = (k: number, i: number) => {
    const [r, y] = layers[k] as [number, number, string];
    const a = ((i % sides) / sides) * Math.PI * 2;
    const rough = noise(Math.cos(a) * 2 + 7, Math.sin(a) * 2 + 7 + (k > 4 ? k * 0.4 : 0)) - 0.5;
    // 縁の丸みは、広くしても同じ幅に保つ
    const reach = k === 3 || k === 4 ? 1.24 * size + r - 1.24 : r * size;
    const spread = reach * (1 + rough * (k > 1 ? 0.24 / size : 0));
    return new THREE.Vector3(Math.cos(a) * spread, (k > 4 ? y * depth : y) + (k > 3 ? rough * 0.3 : 0), Math.sin(a) * spread);
  };
  const mesh = createMesh();
  const up = new THREE.Vector3(0, 1, 0);
  for (let k = 0; k < layers.length - 1; k += 1) {
    const tint = new THREE.Color((layers[k + 1] as [number, number, string])[2]);
    for (let i = 0; i < sides; i += 1) {
      [[at(k, i), at(k, i + 1), at(k + 1, i + 1)], [at(k, i), at(k + 1, i + 1), at(k + 1, i)]].forEach(triangle => {
        const [p, q, r] = triangle as [THREE.Vector3, THREE.Vector3, THREE.Vector3];
        const face = new THREE.Vector3().crossVectors(q.clone().sub(p), r.clone().sub(p)).normalize();
        pushTriangle(mesh, [p, q, r], [k < 2 ? up : face], [tint.clone().multiplyScalar(0.92 + noise(p.x * 3, p.z * 3 + k) * 0.16)]);
      });
    }
  }
  builder.raw(mesh);

  for (let i = 0; i < Math.round(70 * size * size); i += 1) {
    const a = random() * Math.PI * 2;
    const r = (0.25 + Math.sqrt(random()) * 0.98) * size;
    const spot: Vec3 = [Math.cos(a) * r, 0, Math.sin(a) * r];
    if (random() < 0.68) addTuft(plants, spot, 0.1 + (r / size) * 0.05, 5, palette.blade, random);
    else addPetals(plants, [spot[0], 0.06, spot[2]], 0.045, palette.flowers[i % 3] as string, 5, random);
  }
  builder.raw(plants);
  [[0.95, 0.5, 0.15], [1.08, 0.25, 0.09], [-1.02, -0.3, 0.12]].forEach(([x, z, r]) =>
    builder.blob(r as number, PEBBLE[1] as string, random, { at: [(x as number) * size, 0.03, (z as number) * size], size: [1.2, 0.8, 1], snow: true, ground: true })
  );
  // 広い島には社が並ぶので、手前の茂みは植えない
  [[-0.95, 0.46, 0.2], [0.4, -1.02, 0.24], [-0.7, 0.8, 0.13]].filter(([, z]) => size === 1 || (z as number) < 0).forEach(([x, z, r]) =>
    builder.leaves([(x as number) * size, (r as number) * 0.6, (z as number) * size], [(r as number) * 1.1, (r as number) * 0.85, r as number], {
      count: 60, leaf: [0.08, 0.11], colors: palette.bush, random,
    })
  );
  return builder;
};
