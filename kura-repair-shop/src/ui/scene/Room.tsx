/** 京都の町家。土間・板の間・畳・格子戸・障子・梁・箪笥 */
import { useFrame } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { summerRoom } from '../../engine';
import { settings } from '../settings';
import { useSel } from '../store';
import { DESK, HOURS, INTAKE, ROOM, SLOTS, air, mixHour, sky, type P3 } from './places';
import { bundleGeo } from './doll';
import { build, discard, stuff } from './kit';
import { Fuse, INDOOR, LIVE, Layer } from './Fuse';
import { Goods } from './Goods';
import { bambooTex, norenTex, paperTag, softDot, tile } from './textures';
import type { TileId } from '../../craft/paint';

/** 板や柱。木目が長い辺に沿うように、テクスチャの向きと細かさを合わせる */
const geoCache = new Map<string, THREE.BoxGeometry>();
export function slab(w: number, h: number, d: number, per = 9): THREE.BoxGeometry {
  const key = [w, h, d, per].join(); const hit = geoCache.get(key); if (hit) return hit;
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv as THREE.BufferAttribute, dims: [number, number][] = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]], off = ((w * 7.13 + h * 3.7 + d * 1.9) % 1);
  for (let f = 0; f < 6; f++) { const [a, b] = dims[f]!; for (let i = 0; i < 4; i++) { const k = f * 4 + i, u = uv.getX(k) * a / per, v = uv.getY(k) * b / per; if (a > b) uv.setXY(k, v + off, u + off); else uv.setXY(k, u + off, v + off); } }
  geoCache.set(key, g); return g;
}
const mats = new Map<string, THREE.MeshStandardMaterial>();
export function mat(t: TileId, o: { tint?: number; rough?: number; env?: number; normal?: number } = {}): THREE.MeshStandardMaterial {
  const key = t + JSON.stringify(o); let m = mats.get(key);
  if (!m) { const s = tile(t); m = new THREE.MeshStandardMaterial({ map: s.map, normalMap: s.normal, roughnessMap: s.orm, roughness: o.rough ?? 1, metalness: 0, color: o.tint ?? 0xffffff }); if (o.env !== undefined) m.userData.env = o.env; m.normalScale.setScalar(o.normal ?? 1); mats.set(key, m); }
  return m;
}
/** 木目や布目が同じなら、色違いも一度に描く。色は頂点に持たせる */
export function tinted(m: THREE.Material): THREE.MeshStandardMaterial | null {
  for (const [key, v] of mats) if (v === m) { const cut = key.indexOf('{'), o = JSON.parse(key.slice(cut)) as { tint?: number; env?: number }; delete o.tint; const k = `*${key.slice(0, cut)}${JSON.stringify(o)}`; let q = mats.get(k); if (!q) { q = v.clone(); q.color.setHex(0xffffff); q.vertexColors = true; q.needsUpdate = true; mats.set(k, q); } return q; } return null;
}
/** three は、店全体の環境には素材ごとの強さを効かせない。映り込みを抑えたい素材にだけ、環境を直に持たせる */
export function relight(env: THREE.Texture, power: number) { for (const m of mats.values()) if (m.userData.env !== undefined) { if (!m.envMap) m.needsUpdate = true; m.envMap = env; m.envMapIntensity = power * (m.userData.env as number); } }
export function Slab({ s, p, r, m, per, cast = true }: { s: P3; p: P3; r?: P3; m: THREE.Material; per?: number; cast?: boolean }) {
  return <mesh geometry={slab(s[0], s[1], s[2], per)} material={m} position={p as [number, number, number]} rotation={r as [number, number, number] | undefined} castShadow={cast} receiveShadow />;
}
/** 同じ形の桟や格子を、まとめて描く */
export function Many({ size, at, m, cast = true }: { size: P3; at: readonly P3[]; m: THREE.Material; cast?: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => { const o = new THREE.Object3D(); at.forEach((p, i) => { o.position.set(...p); o.updateMatrix(); ref.current!.setMatrixAt(i, o.matrix); }); ref.current!.instanceMatrix.needsUpdate = true; ref.current!.computeBoundingSphere(); }, [at]);
  return <instancedMesh ref={ref} args={[slab(...size), m, at.length]} castShadow={cast} receiveShadow />;
}

/** 障子紙。外の格子と竹の影が映り、風で揺れる */
function usePaper() {
  return useMemo(() => new THREE.ShaderMaterial({
    uniforms: { map: { value: tile('washi').map }, shade: { value: bambooTex() }, tint: { value: new THREE.Vector3(1, 1, 1) }, time: { value: 0 }, sway: { value: 1 } }, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vUv; varying vec3 vW; void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `uniform sampler2D map,shade; uniform vec3 tint; uniform float time,sway; varying vec2 vUv; varying vec3 vW;
      void main(){ float a=abs(vW.x)>26.?vW.z:vW.x; vec3 w=texture2D(map,vec2(a,vW.y)*.11).rgb; w=mix(vec3(.62),w,.75);
        vec2 q=vec2(a*.045,vW.y*.062+.1); q.x+=sway*.006*sin(time*.7+vW.y*.5)+sway*.003*sin(time*1.9+vW.y*1.7+a); float b=mix(1.,texture2D(shade,q).r,.6);
        float bar=smoothstep(.0,.35,abs(fract(a*.62)-.5)*2.-.18); float glow=smoothstep(-6.,13.,vW.y);
        gl_FragColor=vec4(tint*w*b*mix(.66,1.,bar)*mix(.55,1.1,glow),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }), []);
}
/** 障子1枚。桟は室内側 */
function Shoji({ p, w, h, turn = 0, cols, rows, paper }: { p: P3; w: number; h: number; turn?: number; cols: number; rows: number; paper: THREE.Material }) {
  const wood = mat('kiri', { tint: 0x8a6a4c }), bars = useMemo(() => { const v: P3[] = [], u: P3[] = []; for (let i = 1; i < cols; i++) v.push([-w / 2 + (w * i) / cols, 0, 0.12]); for (let j = 1; j < rows; j++) u.push([0, -h / 2 + (h * j) / rows, 0.12]); return { v, u }; }, [w, h, cols, rows]);
  return (
    <group position={p as [number, number, number]} rotation-y={turn}>
      <mesh material={paper}><planeGeometry args={[w, h]} /></mesh>
      <Many size={[0.11, h, 0.18]} at={bars.v} m={wood} cast={false} /><Many size={[w, 0.11, 0.18]} at={bars.u} m={wood} cast={false} />
      <Many size={[0.42, h + 0.2, 0.42]} at={[[-w / 2, 0, 0.1], [w / 2, 0, 0.1]]} m={wood} cast={false} /><Many size={[w + 0.4, 0.42, 0.42]} at={[[0, -h / 2, 0.1], [0, h / 2, 0.1]]} m={wood} cast={false} />
    </group>
  );
}

function Front({ paper }: { paper: THREE.Material }) {
  const wood = mat('beam', { env: 0.6 }), pl = mat('plaster'), z = ROOM.front;
  const noren = useMemo(() => { const t = norenTex(); return [0, 1, 2, 3].map((i) => { const m = new THREE.MeshStandardMaterial({ map: t.clone(), side: THREE.DoubleSide, roughness: 0.95, normalMap: tile('silk').normal, emissive: 0x9db4ea, emissiveMap: t, emissiveIntensity: 0 }); m.map!.repeat.set(0.25, 1); m.map!.offset.set(i * 0.25, 0); m.emissiveMap = m.map;
    // 裏表のどちらから見ても、屋号が読めるようにする
    m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'vec2 nuv=gl_FrontFacing?vMapUv:vec2(1.-vMapUv.x,vMapUv.y); diffuseColor*=texture2D(map,nuv);').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance*=texture2D(emissiveMap,nuv).rgb;'); }; return m; }); }, []);
  const cloth = useMemo(() => [0, 1, 2, 3].map(() => new THREE.PlaneGeometry(4.05, 6.2, 8, 12)), []), base = useMemo(() => cloth[0]!.attributes.position!.array.slice(), [cloth]);
  const bars = useMemo(() => { const a: P3[] = []; for (let x = 0.7; x < 9; x += 0.74) a.push([x, 4.6, z + 0.35]); return a; }, [z]), rails = useMemo((): P3[] => [-3.4, 0.6, 4.6, 8.6, 12.6].map((y) => [4.6, y, z + 0.35]), [z]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime * (settings().motion ? 1 : 0);
    cloth.forEach((g, k) => { const a = g.attributes.position as THREE.BufferAttribute; for (let i = 0; i < a.count; i++) { const x = base[i * 3]!, y = base[i * 3 + 1]!, d = (3.1 - y) / 6.2; a.setZ(i, d * d * (0.75 * Math.sin(t * 0.8 + k * 0.9) + 0.35 * Math.sin(t * 1.7 + x + k * 2)) + 0.14 * Math.sin(x * 3.2 + k) * d); } a.needsUpdate = true; g.computeVertexNormals(); });
    noren.forEach((m) => { m.emissiveIntensity = 0.16 * mixHour((h) => h.street[2]); });
  });
  return (
    <group>
      {/* 上の壁と、左右の腰板 */}
      <Slab s={[54, 11, 1]} p={[0, 18.5, z]} m={pl} per={16} />
      {[-1, 1].map((k) => <group key={k}><Slab s={[17.4, 4, 0.8]} p={[k * 18.3, -2, z]} m={wood} /><Shoji p={[k * 18.2, 6.4, z + 0.3]} w={16} h={12.6} cols={8} rows={5} paper={paper} /><Slab s={[1.5, 28, 1.6]} p={[k * 9.8, 10, z + 0.3]} m={wood} /><Slab s={[1.5, 28, 1.6]} p={[k * 26.4, 10, z + 0.3]} m={wood} /></group>)}
      <Slab s={[54, 1.5, 1.7]} p={[0, 13.4, z + 0.3]} m={wood} /><Slab s={[18, 0.6, 1.4]} p={[0, -3.8, z + 0.2]} m={wood} />
      {/* 半分開いた格子戸。桟の影が床に落ちる */}
      <Many size={[0.24, 16.8, 0.36]} at={bars} m={wood} /><Many size={[9, 0.34, 0.42]} at={rails} m={wood} />
      <Slab s={[0.6, 16.8, 0.5]} p={[0.1, 4.6, z + 0.35]} m={wood} />
      <mesh position={[-4.4, 4.6, z - 0.5]} material={wood} castShadow><boxGeometry args={[0.3, 16.8, 0.3]} /></mesh>
      {/* 暖簾 */}
      <mesh position={[0, 12.1, z + 1.5]} rotation-z={Math.PI / 2} material={mat('kiri')} castShadow><cylinderGeometry args={[0.17, 0.17, 18, 12]} /></mesh>
      <group userData={LIVE}>{cloth.map((g, k) => <mesh key={k} geometry={g} material={noren[k]} position={[-6.3 + k * 4.2, 8.95, z + 1.5]} castShadow receiveShadow />)}</group>
    </group>
  );
}

function Tatami() {
  const m = mat('tatami'), hem = mat('silk', { tint: 0x8fae95 }), at = useMemo(() => { const a: P3[] = []; for (let j = 0; j < 4; j++) for (let i = -2; i < 2; i++) { const x = i * 18 + 9 + (j & 1 ? 9 : 0); if (Math.abs(x) < 36) a.push([Math.abs(x) > 26 ? Math.sign(x) * 22.5 : x, Math.abs(x) > 26 ? 0.5 : 1, -1.4 + j * 9.02]); } return a; }, []);
  const g = useMemo(() => { const p = new THREE.PlaneGeometry(17.96, 8.96); p.rotateX(-Math.PI / 2); const uv = p.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < 4; i++) uv.setXY(i, uv.getY(i) * 1.5, uv.getX(i) * 3); return p; }, []);
  return <group>{at.map(([x, w, z], i) => <group key={i} position={[x, 0, z]} scale-x={w}><mesh geometry={g} material={m} position-y={0.12} receiveShadow /><Slab s={[17.96, 0.02, 0.42]} p={[0, 0.125, 4.26]} m={hem} per={3} cast={false} /><Slab s={[17.96, 0.02, 0.42]} p={[0, 0.125, -4.26]} m={hem} per={3} cast={false} /></group>)}</group>;
}

/** 階段箪笥。段ごとの引き出しに鉄の金具 */
function Tansu() {
  const w = mat('bench', { tint: 0x9a6a48, rough: 0.8 }), iron = useMemo(() => new THREE.MeshStandardMaterial({ color: 0x17161a, roughness: 0.5, metalness: 0.75 }), []);
  return (
    <group position={[24.2, 0, 17]}>
      {[0, 1, 2, 3, 4].map((i) => <group key={i} position={[0, 0, 3.2 - i * 3.3]}><Slab s={[5, 2.7 * (i + 1), 3.2]} p={[0, 1.35 * (i + 1), 0]} m={w} per={7} /><Slab s={[5.25, 0.26, 3.34]} p={[0, 2.7 * (i + 1) + 0.1, 0]} m={w} per={7} />
        {Array.from({ length: i + 1 }, (_, j) => <group key={j} position={[-2.54, 1.35 + j * 2.7, 0]}><Slab s={[0.08, 2.3, 2.8]} p={[0, 0, 0]} m={w} per={5} /><mesh material={iron} position={[-0.08, 0, 0]}><boxGeometry args={[0.06, 0.62, 0.62]} /></mesh><mesh material={iron} position={[-0.2, -0.16, 0]} rotation-y={Math.PI / 2}><torusGeometry args={[0.32, 0.05, 8, 20, Math.PI]} /></mesh>{[-1, 1].map((k) => <mesh key={k} material={iron} position={[-0.05, 0.95, k * 1.2]}><boxGeometry args={[0.05, 0.36, 0.36]} /></mesh>)}</group>)}</group>)}
    </group>
  );
}
/** 北野を歩いて持ち帰った物。大黒さんの平たい石と、読み終えた先代の帳面 */
function Keepsakes() {
  const stone = useSel((s) => s.game?.walked.includes('ishi') ?? false), book = useSel((s) => s.game?.walked.includes('hoshi') ?? false), cover = useMemo(() => new THREE.MeshStandardMaterial({ map: paperTag(['北', '野'], { w: 256, h: 384, size: 104, bg: '#5d6f78' }), roughness: 0.95 }), []), paper = mat('washi'); useEffect(() => () => { cover.map?.dispose(); cover.dispose(); }, [cover]);
  return <>{book && <group position={[0.1, 2.88, -1.05]} rotation-y={-0.2}><Slab s={[1.3, 0.16, 1.85]} p={[0, 0.08, 0]} m={paper} per={4} /><mesh material={cover} position={[0, 0.167, 0]} rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[1.3, 1.85]} /></mesh></group>}{stone && <mesh position={book ? [0.2, 3.17, -1] : [0.2, 3, -1]} rotation-y={0.5} scale={[0.36, 0.13, 0.25]} castShadow><icosahedronGeometry args={[1, 3]} /><meshStandardMaterial color={0x5b6470} roughness={0.35} /></mesh>}</>;
}
/** 帳場。結界・文机・大福帳・そろばん */
function Desk() {
  const w = mat('bench', { tint: 0xb07a50, env: 0.35 }), dark = mat('beam', { tint: 0xc09a80 });
  const cover = useMemo(() => new THREE.MeshStandardMaterial({ map: paperTag(['大', '福', '帳'], { w: 256, h: 512, size: 118, bg: '#d9c69c' }), roughness: 0.95 }), []), paper = mat('washi');
  const beads = useMemo(() => { const a: P3[] = []; for (let i = 0; i < 13; i++) for (const y of [0.46, 0.05, -0.13, -0.31, -0.49]) a.push([-1.32 + i * 0.22, 0, -y + ((i * 7) % 3) * 0.03]); return a; }, []), bead = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => { const o = new THREE.Object3D(); beads.forEach((p, i) => { o.position.set(...p); o.updateMatrix(); bead.current!.setMatrixAt(i, o.matrix); }); bead.current!.instanceMatrix.needsUpdate = true; }, [beads]);
  const bars = useMemo(() => { const a: P3[] = []; for (let x = -5.4; x <= 5.4; x += 0.6) a.push([x, 1.9, -2.7]); return a; }, []);
  return (
    <group position={DESK as [number, number, number]} >
      <Slab s={[8, 0.35, 4]} p={[0, 2.7, 0]} m={w} /><Slab s={[0.35, 2.6, 3.6]} p={[-3.6, 1.35, 0]} m={w} /><Slab s={[0.35, 2.6, 3.6]} p={[3.6, 1.35, 0]} m={w} />
      <Many size={[0.16, 3, 0.16]} at={bars} m={dark} /><Slab s={[11.4, 0.3, 0.36]} p={[0, 3.4, -2.7]} m={dark} /><Slab s={[11.4, 0.26, 0.36]} p={[0, 0.5, -2.7]} m={dark} />
      <Keepsakes />
      <group position={[-1.7, 2.9, 0.1]} rotation-y={0.12}><Slab s={[2.1, 0.34, 2.9]} p={[0, 0.16, 0]} m={paper} per={4} /><mesh material={cover} position={[0, 0.335, 0]} rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[2.1, 2.9]} /></mesh></group>
      <group position={[1.6, 3, 0.3]} rotation-y={-0.18}><Many size={[3.1, 0.2, 0.12]} at={[[0, 0, -0.72], [0, 0, 0.72], [0, 0, -0.24]]} m={dark} /><Many size={[0.12, 0.2, 1.5]} at={[[-1.5, 0, 0], [1.5, 0, 0]]} m={dark} />
        <instancedMesh ref={bead} args={[undefined, undefined, beads.length]} castShadow><octahedronGeometry args={[0.105, 1]} /><meshPhysicalMaterial color={0x2a0f08} roughness={0.25} clearcoat={0.8} /></instancedMesh></group>
    </group>
  );
}
/** 陳列棚。拡張すると上の段が開く */
function Shelves() {
  const w = mat('bench', { tint: 0xb58060, env: 0.7 });
  return (
    <group>
      {[4.7, 10.1].map((y) => <group key={y}><Slab s={[4.6, 0.34, 19]} p={[-24.5, y + 0.15, 6]} m={w} /><Slab s={[0.3, 0.6, 19]} p={[-22.3, y - 0.14, 6]} m={w} />{SLOTS.slice(0, 3).map((s) => <Slab key={s[2]} s={[3.1, 0.2, 3.3]} p={[-24.4, y + 0.42 - 0.02, s[2]]} m={mat('kiri', { tint: 0x5a4030 })} per={5} />)}</group>)}
      {[-3.3, 15.3].map((z) => <Slab key={z} s={[4.6, 15.4, 0.42]} p={[-24.5, 7.7, z]} m={w} />)}
      <Slab s={[4.6, 0.4, 19]} p={[-24.5, 0.5, 6]} m={w} /><Slab s={[4.8, 0.42, 19.4]} p={[-24.5, 15.5, 6]} m={w} />
    </group>
  );
}
const LATHE = (pts: [number, number][], n = 40) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n);

/** 和紙の灯り。夕方から夜にかけて灯る */
export function Lamp({ p, kind = 'andon', power = 1, light = true }: { p: P3; kind?: 'andon' | 'chochin'; power?: number; light?: boolean }) {
  const l = useRef<THREE.PointLight>(null), glow = useMemo(() => new THREE.MeshStandardMaterial({ map: tile('washi').map, color: 0xf2dfc0, emissive: 0xffa04a, emissiveMap: tile('washi').map, roughness: 0.95, side: THREE.DoubleSide }), []), wood = mat('beam', { env: 0.6 });
  const ball = useMemo(() => { const a: [number, number][] = []; for (let i = 0; i <= 40; i++) { const t = i / 40, r = 1.75 * Math.sin(Math.PI * (0.13 + 0.74 * t)) ** 0.62 + 0.045 * Math.cos(i * Math.PI); a.push([r, t * 4.4]); } return LATHE(a, 36); }, []);
  useFrame(({ clock }) => { const t = clock.elapsedTime, f = settings().motion ? 1 + 0.035 * Math.sin(t * 7.3 + p[0]) + 0.025 * Math.sin(t * 13.1 + p[2]) : 1, k = mixHour((h) => h.lamp) * f * power; glow.emissiveIntensity = 2.1 * k; if (l.current) l.current.intensity = 260 * k; });
  return (
    <group position={p as [number, number, number]}>
      {kind === 'andon' ? <><mesh material={glow} position-y={2.6}><boxGeometry args={[2, 3.3, 2]} /></mesh><Many size={[0.17, 5, 0.17]} at={[[-1.05, 2.5, -1.05], [1.05, 2.5, -1.05], [-1.05, 2.5, 1.05], [1.05, 2.5, 1.05]]} m={wood} cast={false} />{[0.86, 4.3].map((y) => <group key={y}><Many size={[2.25, 0.16, 0.16]} at={[[0, y, -1.05], [0, y, 1.05]]} m={wood} cast={false} /><Many size={[0.16, 0.16, 2.25]} at={[[-1.05, y, 0], [1.05, y, 0]]} m={wood} cast={false} /></group>)}<Slab s={[2.7, 0.24, 2.7]} p={[0, 0.12, 0]} m={wood} cast={false} /></>
        : <><mesh geometry={ball} material={glow} /><mesh position-y={0} material={wood}><cylinderGeometry args={[0.8, 0.8, 0.34, 28]} /></mesh><mesh position-y={4.42} material={wood}><cylinderGeometry args={[0.8, 0.8, 0.34, 28]} /></mesh><mesh position-y={7} material={wood}><cylinderGeometry args={[0.03, 0.03, 5, 6]} /></mesh></>}
      {light && <pointLight ref={l} color={0xffa657} position={[0, 2.6, 0]} distance={34} decay={2} />}
    </group>
  );
}

/** 光の筋と、その中だけで光る埃 */
function Shafts() {
  const dot = useMemo(softDot, []), n = 520;
  const dust = useMemo(() => {
    const g = new THREE.BufferGeometry(), a = new Float32Array(n * 3), s = new Float32Array(n); for (let i = 0; i < n; i++) { a[i * 3] = Math.random() * 44 - 22; a[i * 3 + 1] = Math.random() * 20 - 4; a[i * 3 + 2] = Math.random() * 54 - 33; s[i] = Math.random(); }
    g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('seed', new THREE.BufferAttribute(s, 1)); return g;
  }, []);
  const dm = useMemo(() => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { map: { value: dot }, time: { value: 0 }, dir: { value: new THREE.Vector3() }, tint: { value: new THREE.Color() }, power: { value: 1 }, px: { value: 1 } },
    vertexShader: `attribute float seed; uniform float time,px; uniform vec3 dir; varying float vA;
      void main(){ vec3 p=position; p.x+=sin(time*.13+seed*40.)*1.6+sin(time*.05+seed*9.)*2.; p.y=mod(p.y+4.-time*(.05+.14*seed),20.)-4.+sin(time*.3+seed*60.)*.3; p.z+=cos(time*.11+seed*70.)*1.6;
        vec3 o=p-dir*((p.z+34.)/dir.z); float in1=smoothstep(-9.2,-8.2,o.x)*smoothstep(9.2,8.2,o.x)*smoothstep(-4.2,-3.,o.y)*smoothstep(12.8,11.,o.y); float lat=o.x>.4?step(.33,fract((o.x-.58)/.74)):1.; vA=(.06+in1*lat)*(.35+.65*seed);
        vec4 m=modelViewMatrix*vec4(p,1.); gl_PointSize=min(26.,(.6+1.3*seed)*px*46./-m.z)*(.55+.45*sin(time*1.4+seed*90.)); gl_Position=projectionMatrix*m; }`,
    fragmentShader: `uniform sampler2D map; uniform vec3 tint; uniform float power; varying float vA; void main(){ gl_FragColor=vec4(tint*1.5,texture2D(map,gl_PointCoord).a*vA*.62*power);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  }), [dot]);
  // 格子の隙間ごとの光の帯
  const beam = useMemo(() => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { dir: { value: new THREE.Vector3() }, tint: { value: new THREE.Color() }, power: { value: 1 }, time: { value: 0 } },
    vertexShader: `uniform vec3 dir; varying float vK; varying float vY; varying float vX; void main(){ vec3 p=position; vK=p.z; vY=p.y; vX=p.x; vec3 w=vec3(p.x,mix(-3.8,12.4,p.y),-33.2)+dir*(p.z*40./length(dir)); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
    fragmentShader: `uniform vec3 tint; uniform float power,time; varying float vK; varying float vY; varying float vX; void main(){ float a=smoothstep(0.,.05,vK)*pow(1.-vK,1.6)*smoothstep(0.,.14,vY)*smoothstep(1.,.8,vY); a*=.8+.2*sin(vX*2.3+vK*7.+time*.18); gl_FragColor=vec4(tint,a*.05*power);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  }), []);
  const bg = useMemo(() => { const p: number[] = [], ix: number[] = []; const xs = [...Array.from({ length: 11 }, (_, i) => 1.07 + i * 0.74), -1, -2.4, -3.8, -5.2, -6.6, -8]; xs.forEach((x, k) => { p.push(x, 0, 0, x, 1, 0, x, 0, 1, x, 1, 1); const b = k * 4; ix.push(b, b + 1, b + 3, b, b + 3, b + 2); }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4); return g; }, []);
  useFrame(({ clock, gl }) => {
    const c = new THREE.Color(HOURS[sky.from].sunColor).lerp(new THREE.Color(HOURS[sky.to].sunColor), sky.k), t = settings().motion ? clock.elapsedTime : 3;
    for (const m of [dm, beam]) { m.uniforms.dir!.value.set(mixHour((h) => h.sun[0]), mixHour((h) => h.sun[1]), mixHour((h) => h.sun[2])); m.uniforms.tint!.value.copy(c); m.uniforms.power!.value = mixHour((h) => h.shaft) * air.sun ** 1.5; m.uniforms.time!.value = t; }
    dm.uniforms.px!.value = gl.getPixelRatio();
  });
  return <><points geometry={dust} material={dm} frustumCulled={false} /><mesh geometry={bg} material={beam} frustumCulled={false} /></>;
}

export function Room() {
  const summer = useSel((s) => summerRoom(s.dayNo)), big = useSel((s) => s.has('shelf')), andon = useSel((s) => s.has('andon')), furin = useSel((s) => s.has('furin')), wood = mat('beam', { env: 0.6 }), paper = usePaper(), earth = mat('earth'), pl = mat('plaster');
  useFrame(({ clock }) => { paper.uniforms.time!.value = clock.elapsedTime; paper.uniforms.sway!.value = settings().motion ? 1 : 0; const w = air.rain, d = 1 - 0.5 * w, k = air.glow * 0.7; paper.uniforms.tint!.value.set(mixHour((h) => h.paper[0]) * (1 - 0.56 * w) + k, mixHour((h) => h.paper[1]) * d + k * 0.5, mixHour((h) => h.paper[2]) * (1 - 0.34 * w) + k * 0.17); });
  const jar = useMemo(() => LATHE([[0, 0], [1.6, 0], [1.9, 0.4], [3.1, 3], [3.2, 4.6], [2.2, 6.4], [1.6, 6.9], [1.75, 7.3], [1.5, 7.3], [1.4, 6.8]]), []), jarM = useMemo(() => new THREE.MeshStandardMaterial({ map: tile('earth').map, normalMap: tile('earth').normal, color: 0xc07a52, roughness: 0.7 }), []);
  const { x, front, step, back, top } = ROOM;
  return (
    <group><Fuse when={`${summer}/${big}/${andon}`}>
      {/* 床：土間・板の間・畳 */}
      <Slab s={[54, 1, 20.4]} p={[0, -4.5, -24.2]} m={earth} per={18} cast={false} />
      <Slab s={[54, 0.5, 8.1]} p={[0, -0.18, -10]} m={mat('floor', { env: 0.3, tint: 0xffcfa4 })} per={12} />
      <Slab s={[54, 1.1, 0.9]} p={[0, -0.42, step]} m={wood} /><Slab s={[54, 3.4, 0.4]} p={[0, -2.4, step + 0.4]} m={mat('floor', { env: 0.3, tint: 0xffcfa4 })} />
      <Slab s={[54, 0.2, 31]} p={[0, -0.05, 9.6]} m={wood} cast={false} /><Tatami />
      <mesh position={[-3.5, -3, -16.5]} receiveShadow castShadow material={earth} scale={[1, 0.3, 0.45]}><sphereGeometry args={[5, 40, 20]} /></mesh>
      {/* 左右と奥の壁 */}
      <Slab s={[1, 28, 58]} p={[-x - 0.5, 10, -5]} m={pl} per={16} cast={false} />
      <Slab s={[1, 28, 21]} p={[x + 0.5, 10, -23.5]} m={pl} per={16} cast={false} /><Slab s={[1, 28, 16]} p={[x + 0.5, 10, 16]} m={pl} per={16} cast={false} /><Slab s={[1, 9, 21]} p={[x + 0.5, 19.5, -2.5]} m={pl} per={16} cast={false} /><Slab s={[1, 2, 21]} p={[x + 0.5, -0.9, -2.5]} m={wood} per={16} cast={false} />
      {/* 梅雨のあいだは障子を立て、夏越を過ぎたら簀戸に替えて坪庭を見せる */}
      {!summer && <><Shoji p={[x - 0.2, 7.4, 4.2]} w={7.6} h={14.6} turn={-Math.PI / 2} cols={4} rows={6} paper={paper} /><Shoji p={[x - 0.5, 7.4, -9]} w={7.6} h={14.6} turn={-Math.PI / 2} cols={4} rows={6} paper={paper} /></>}
      <Slab s={[54, 28, 1]} p={[0, 10, back + 0.5]} m={pl} per={16} cast={false} />
      <Front paper={paper} />
      {/* 柱・長押・梁・天井 */}
      {[-1, 1].map((k) => [front + 1, step + 0.4, 12.4, back - 0.6].map((z) => <Slab key={`${k}${z}`} s={[1.5, 28, 1.5]} p={[k * (x - 0.4), 10, z]} m={wood} cast={false} />))}
      {[-1, 1].map((k) => <Slab key={k} s={[0.6, 1, 56]} p={[k * (x - 0.2), 15.4, -5]} m={wood} cast={false} />)}
      {[-26, -13.6, -1, 11].map((z) => <Slab key={z} s={[55, 2.3, 2]} p={[0, 20.4, z]} m={wood} per={14} cast={false} />)}<Slab s={[2.4, 2.6, 58]} p={[3, 22.4, -5]} m={wood} per={14} cast={false} />
      <Slab s={[56, 0.5, 60]} p={[0, top + 0.2, -5]} m={mat('floor', { tint: 0x9a8a80 })} per={20} cast={false} />
      <Tansu /><Desk /><Shelves />
      <mesh geometry={jar} material={jarM} position={[-15.4, -4, -30.6]} castShadow receiveShadow />
      <mesh geometry={jar} material={jarM} position={[-12.4, -4, -31.4]} scale={0.62} castShadow receiveShadow />
      {/* 持ち帰った荷を置く縁台 */}
      <group position={INTAKE as [number, number, number]}><Slab s={[17, 0.4, 5.6]} p={[0, -0.35, 0]} m={mat('bench', { tint: 0xa07858 })} />{[-7.6, 7.6].map((k) => <Slab key={k} s={[0.6, 3, 4.6]} p={[k, -2, 0]} m={wood} />)}</group>
      <Lamp p={[15.6, 0.1, 2.4]} /><Lamp p={[-19.4, 0.1, -9.4]} power={0.8} /><Lamp p={[6, 12.6, -25]} kind="chochin" power={0.9} /><Lamp p={[-12.6, 12.6, -25]} kind="chochin" power={0.9} light={false} />
      {andon && <><Lamp p={[0.6, 0.1, 0.2]} power={0.8} light={false} /><Lamp p={[-20.4, 0.1, 18]} power={0.9} /></>}
      </Fuse><Layer n={INDOOR}><Goods /></Layer>
      {furin && <Furin />}
      <Shafts /><Incoming />
    </group>
  );
}
/** 風鈴 */
function Furin() {
  const g = useRef<THREE.Group>(null), strip = useMemo(() => paperTag(['風'], { w: 64, h: 256, size: 40, bg: '#e8dcc0', ink: '#a3271c' }), []);
  useFrame(({ clock }) => { const t = settings().motion ? clock.elapsedTime : 0; g.current!.rotation.z = 0.09 * Math.sin(t * 1.3) + 0.05 * Math.sin(t * 2.9); });
  return <group ref={g} position={[-7.6, 13, -31.6]}><mesh position-y={-2}><sphereGeometry args={[0.95, 32, 20, 0, 7, 0, 2.2]} /><meshPhysicalMaterial color={0xbfe3ea} roughness={0.04} transparent opacity={0.42} side={THREE.DoubleSide} /></mesh><mesh position-y={-1}><cylinderGeometry args={[0.02, 0.02, 2.4, 4]} /><meshBasicMaterial color={0x443322} /></mesh><mesh position-y={-4.2}><planeGeometry args={[0.7, 2.2]} /><meshStandardMaterial map={strip} side={THREE.DoubleSide} roughness={0.9} /></mesh></group>;
}

/** 市から持ち帰って、まだ手を付けていない品。風呂敷に包んだまま縁台に置く */
function Incoming() {
  const n = useSel((s) => (s.mode === 'play' && s.game ? s.game.items.filter((i) => i.order === null && i.step === 0 && !i.result).length : 0)), g = useMemo(() => build((k) => { for (let i = 0; i < Math.min(4, n); i++) k.add(bundleGeo(), stuff([0x4a3f72, 0x2f5a52, 0x8a3b32, 0x3d5276][i]!, 0.8), [-5.4 + i * 3.6, 0, i % 2 ? 0.5 : -0.3], [0, i * 0.7, 0], [1.35, 1.25, 1.35]); }), [n]);
  useEffect(() => () => discard(g), [g]); return <group position={[INTAKE[0], INTAKE[1] - 0.14, INTAKE[2]]}><primitive object={g} /></group>;
}
