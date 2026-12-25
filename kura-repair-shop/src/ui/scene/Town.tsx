/** 店の外の京都。通りと向かいの町家、店の表構え、坪庭、雨。宵山の夜には鉾が立つ */
import { MeshReflectorMaterial } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { hayashiOf, summerRoom } from '../../engine';
import { settings, useSettings } from '../settings';
import { store, useSel } from '../store';
import { ItemView } from './ItemView';
import { ROOM, STREET, air, mixHour, type P3 } from './places';
import { Many, Slab, mat } from './Room';
import { board, canvasTex, softDot, tile } from './textures';

const MINCHO = "'Shippori Mincho', 'Hiragino Mincho ProN', serif";
/** 外の素材。日陰の面も、空の明るさをうっすら返す */
const out = new Map<string, THREE.MeshStandardMaterial>();
export function skin(color: number, rough = 0.85, map?: THREE.Texture, k = 1): THREE.MeshStandardMaterial {
  const key = `${color}/${rough}/${map?.uuid ?? ''}/${k}`; let m = out.get(key); if (!m) { m = new THREE.MeshStandardMaterial({ color, roughness: rough, map: map ?? null, emissive: color, emissiveMap: map ?? null, emissiveIntensity: 0 }); m.userData.k = k; out.set(key, m); } return m;
}
/** 空の色を、外の素材ぜんぶへ配る */
export function Daylight() {
  // 雨の空は青い。灯りの橙と、ここで釣り合わせる
  useFrame(() => { const w = air.rain * 0.8, r = mixHour((h) => h.street[0]), g = mixHour((h) => h.street[1]), b = mixHour((h) => h.street[2]), a = (r + g + b) / 3, c: P3 = [r + (a * 0.36 - r) * w, g + (a * 0.6 - g) * w, b + (a * 1.0 - b) * w]; out.forEach((m) => { const y = (m.color.r + m.color.g + m.color.b) / 3, k = w * 0.7; m.emissive.setRGB((m.color.r + (y - m.color.r) * k) * c[0], (m.color.g + (y - m.color.g) * k) * c[1], (m.color.b + (y - m.color.b) * k) * c[2]); m.emissiveIntensity = (0.2 + 0.26 * w) * (m.userData.k as number); }); });
  return null;
}
export interface Bit { p: P3; s: P3; r?: P3 }
const cube = new THREE.BoxGeometry(1, 1, 1), pipe = new THREE.CylinderGeometry(0.5, 0.5, 1, 10, 1);
export function Bits({ at, m, geo = cube, shadow = false }: { at: readonly Bit[]; m: THREE.Material; geo?: THREE.BufferGeometry; shadow?: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => { const o = new THREE.Object3D(); at.forEach((b, i) => { o.position.set(...b.p); o.scale.set(...b.s); o.rotation.set(...((b.r ?? [0, 0, 0]) as [number, number, number])); o.updateMatrix(); ref.current!.setMatrixAt(i, o.matrix); }); ref.current!.instanceMatrix.needsUpdate = true; ref.current!.computeBoundingSphere(); }, [at]);
  return <instancedMesh ref={ref} key={at.length} args={[geo, m, at.length]} receiveShadow castShadow={shadow} />;
}
const range = (a: number, b: number, d: number) => Array.from({ length: Math.max(0, Math.floor((b - a) / d) + 1) }, (_, i) => a + i * d);
const lathe = (p: [number, number][], n = 28) => new THREE.LatheGeometry(p.map(([x, y]) => new THREE.Vector2(x, y)), n);

/* ---- 屋根 ---- */
/** 桟瓦の屋根。表へ向かって下る片流れ */
function Roof({ w, y, z, deep, slope }: { w: number; y: number; z: number; deep: number; slope: number }) {
  const l = deep / Math.cos(slope), c = { y: y + (deep / 2) * Math.tan(slope), z: z + deep / 2 }, grey = skin(0x3a3e44, 0.55), ridge = skin(0x2c3035, 0.5);
  const tubes = useMemo(() => range(-w / 2 + 0.7, w / 2 - 0.6, 1.9).map((x): Bit => ({ p: [x, c.y + 0.42, c.z], s: [0.95, l, 0.95], r: [Math.PI / 2 + slope, 0, 0] })), [w, c.y, c.z, l, slope]), ends = useMemo(() => range(-w / 2 + 0.7, w / 2 - 0.6, 1.9).map((x): Bit => ({ p: [x, y + 0.3, z + deep + 0.1], s: [1.25, 0.5, 1.25], r: [Math.PI / 2, 0, 0] })), [w, y, z, deep]);
  const steps = useMemo(() => range(0, l - 1, 2.1).map((d): Bit => ({ p: [0, y + 0.18 + (deep - d * Math.cos(slope)) * 0 + d * Math.sin(slope), z + deep - d * Math.cos(slope)], s: [w, 0.24, 0.5], r: [slope, 0, 0] })), [w, y, z, deep, l, slope]);
  return <group><mesh material={ridge} position={[0, c.y, c.z]} rotation-x={slope}><boxGeometry args={[w, 0.5, l]} /></mesh><Bits at={tubes} m={grey} geo={pipe} /><Bits at={ends} m={ridge} geo={pipe} /><Bits at={steps} m={ridge} /><mesh material={skin(0x4a3527)} position={[0, y - 0.45, z + deep - 0.5]}><boxGeometry args={[w, 0.5, 0.8]} /></mesh></group>;
}
const slipTex = (text: string, bg: string, ink: string, w = 256, h = 512, size = 120) => canvasTex(board(w, h, (g) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); for (let i = 0; i < 500; i++) { g.fillStyle = i & 1 ? 'rgba(255,255,255,.03)' : 'rgba(0,0,0,.06)'; g.fillRect((i * 97) % w, (i * 61) % h, 1.5, 26); } g.fillStyle = ink; g.font = `800 ${size}px ${MINCHO}`; g.textAlign = 'center'; g.textBaseline = 'middle'; const n = [...text]; n.forEach((c, i) => g.fillText(c, w / 2, h / 2 + (i - (n.length - 1) / 2) * size * 1.12)); }));
const texts = new Map<string, THREE.Texture>();
const slip = (...a: Parameters<typeof slipTex>) => { const k = a.join('|'); let t = texts.get(k); if (!t) texts.set(k, (t = slipTex(...a))); return t; };

/** 提灯。胴に字を入れ、日が落ちると灯る */
export function Chochin({ p, text, s = 1, tint = '#efe3c8', ink = '#a3271c' }: { p: P3; text: string; s?: number; tint?: string; ink?: string }) {
  const m = useMemo(() => { const t = canvasTex(board(512, 256, (g) => { g.fillStyle = tint; g.fillRect(0, 0, 512, 256); for (let y = 0; y < 256; y += 13) { g.fillStyle = 'rgba(90,60,30,.22)'; g.fillRect(0, y, 512, 2); } g.fillStyle = ink; g.font = `800 ${text.length > 1 ? 86 : 120}px ${MINCHO}`; g.textAlign = 'center'; g.textBaseline = 'middle'; for (const x of [128, 384]) [...text].forEach((c, i) => g.fillText(c, x, 128 + (i - (text.length - 1) / 2) * 92)); })); return new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffa95c, roughness: 0.9 }); }, [text, tint, ink]);
  const g = useMemo(() => { const a: [number, number][] = []; for (let i = 0; i <= 24; i++) { const t = i / 24; a.push([1.3 * Math.sin(Math.PI * (0.16 + 0.68 * t)) ** 0.6 + 0.03 * Math.cos(i * Math.PI), t * 3.8]); } return lathe(a, 28); }, []), root = useRef<THREE.Group>(null);
  useFrame(({ clock }) => { m.emissiveIntensity = 0.12 + 1.9 * air.glow; root.current!.rotation.z = settings().motion ? 0.03 * Math.sin(clock.elapsedTime * 1.1 + p[0]) : 0; });
  return <group position={p as [number, number, number]} scale={s}><group ref={root}><group position-y={-4.4}><mesh geometry={g} material={m} />{[0, 3.8].map((y) => <mesh key={y} position-y={y} material={skin(0x15100e, 0.5)}><cylinderGeometry args={[0.68, 0.68, 0.24, 20]} /></mesh>)}</group></group></group>;
}
/** 虫籠窓。漆喰の縦桟 */
const Mushiko = ({ x, y, z, w }: { x: number; y: number; z: number; w: number }) => <group position={[x, y, z]}><mesh material={skin(0x0e0b0a, 1, undefined, 0.2)}><boxGeometry args={[w, 6.4, 0.3]} /></mesh><Bits at={range(-w / 2 + 0.9, w / 2 - 0.8, 1.35).map((a) => ({ p: [a, 0, 0.3], s: [0.66, 6.4, 0.5] }))} m={skin(0xcdbf9f, 0.95)} /></group>;
/** 犬矢来。割竹を弓なりに並べた、泥はねよけ */
const Yarai = ({ from, to }: { from: number; to: number }) => { const at = useMemo(() => range(from, to, 0.78).flatMap((x): Bit[] => [{ p: [x, 1.3, 3.5], s: [0.5, 2.9, 0.12], r: [-0.2, 0, 0] }, { p: [x, 4, 2.62], s: [0.5, 2.8, 0.12], r: [-0.46, 0, 0] }, { p: [x, 5.9, 1.35], s: [0.5, 2, 0.12], r: [-0.95, 0, 0] }]), [from, to]), w = to - from, x = (from + to) / 2; return <group><Bits at={at} m={skin(0x9a8350, 0.6)} /><Bits at={[[1.5, 3.62], [4.4, 2.62]].map(([y, z]) => ({ p: [x, y!, z!], s: [w + 0.8, 0.24, 0.2] }))} m={skin(0x6f5a33, 0.6)} /></group>; };
/** 鍾馗さん。小屋根の上で、鬼をにらむ瓦の人形 */
const Shoki = ({ p }: { p: P3 }) => <group position={p as [number, number, number]}><mesh material={skin(0x33373c, 0.6)}><coneGeometry args={[1, 2.6, 7]} /></mesh><mesh material={skin(0x33373c, 0.6)} position-y={1.4}><sphereGeometry args={[0.52, 12, 10]} /></mesh><mesh material={skin(0x33373c, 0.6)} position={[0, 1.9, 0]}><boxGeometry args={[1.3, 0.25, 0.5]} /></mesh><mesh material={skin(0x33373c, 0.6)} position={[0.9, 0.6, 0.3]} rotation-z={-0.5}><boxGeometry args={[0.16, 2.6, 0.2]} /></mesh></group>;

/** 灯りの透ける障子紙。家々の窓 */
function useWindow(k: number) { const m = useMemo(() => new THREE.MeshStandardMaterial({ map: tile('washi').map, color: 0xd9c8a4, emissive: 0xffa452, emissiveMap: tile('washi').map, roughness: 1 }), []); useFrame(() => { m.emissiveIntensity = 0.1 + k * air.glow; }); return m; }
/** 向かいの町家。表は +z を向く。open なら格子を外し、座敷が見える */
function House({ x, v, open, noren }: { x: number; v: number; open: boolean; noren: [string, string, string] }) {
  const wood = skin(0x4b3324, 0.7), dark = skin(0x2f2018, 0.75), wall = skin([0xb9a27a, 0xc2b08c, 0xa8906a][v % 3]!, 0.95, tile('plaster').map), win = useWindow([0.9, 0.55, 0.75][v % 3]!), flip = v & 1 ? -1 : 1, thin = v % 3 === 1 ? 1.5 : 0.95;
  const bars = useMemo(() => range(-24.6, 5.4, thin).map((a): Bit => ({ p: [a * flip, 10.4, 0.5], s: [thin * 0.42, 15.4, 0.5] })), [thin, flip]), rails = useMemo((): Bit[] => [3, 8.2, 13.4, 18.2].map((y) => ({ p: [-9.6 * flip, y, 0.45], s: [31, 0.42, 0.42] })), [flip]), door = useMemo(() => range(8.6, 20.4, 0.9).map((a): Bit => ({ p: [a * flip, 8.8, -0.3], s: [0.36, 17, 0.36] })), [flip]);
  const cloth = useMemo(() => skin(0xffffff, 0.95, slip(noren[0], noren[1], noren[2], 512, 256, 110)), [noren]);
  return (
    <group position-x={x}>
      {open ? null : <><mesh material={win} position={[-9.6 * flip, 10.6, 0]}><planeGeometry args={[30.4, 15]} /></mesh><Bits at={bars} m={wood} /><Bits at={rails} m={wood} /><mesh material={wall} position={[-9.6 * flip, 1.4, 0.2]}><boxGeometry args={[31, 3, 0.6]} /></mesh><Bits at={door} m={wood} /><mesh material={win} position={[14.5 * flip, 8.8, -0.7]}><planeGeometry args={[12.8, 17]} /></mesh><mesh material={cloth} position={[14.5 * flip, 14.6, 1]}><planeGeometry args={[12.4, 5.4]} /></mesh><Yarai from={flip > 0 ? -25 : -5.6} to={flip > 0 ? 5.6 : 25} /></>}
      <Bits at={[-26.4, 7 * flip, 22 * flip, 26.4].map((a) => ({ p: [open && Math.abs(a) < 26 ? 26.4 * Math.sign(a) : a, 10.5, 0.2], s: [1.2, 21, 1.4] }))} m={dark} /><mesh material={dark} position={[0, 20, 0.2]}><boxGeometry args={[54, 1.6, 1.4]} /></mesh>
      <Roof w={54.6} y={18.6} z={-0.6} deep={9.6} slope={0.33} />
      <mesh material={wall} position={[0, 30, -2]}><boxGeometry args={[54, 18, 1]} /></mesh><Mushiko x={-12} y={31} z={-1.3} w={18} /><Mushiko x={13} y={31} z={-1.3} w={14} /><Bits at={[-26.2, 0.6, 26.2].map((a) => ({ p: [a, 30, -1.4], s: [1.1, 18, 0.6] }))} m={dark} />
      <Roof w={55} y={37.4} z={-20} deep={25} slope={0.42} />{v % 2 === 0 && <Shoki p={[18 * flip, 23.4, 5]} />}
    </group>
  );
}
/** 店の表構え。室内の戸口と障子の外側に、格子と小屋根を付ける。表は -z を向く */
function Facade({ fest }: { fest: boolean }) {
  const wood = skin(0x4b3324, 0.68), dark = skin(0x2f2018, 0.75), wall = skin(0xb9a27a, 0.95, tile('plaster').map), bars = useMemo(() => [-1, 1].flatMap((k) => range(10.9, 25.4, 0.95).map((a): Bit => ({ p: [a * k, 9.6, 1], s: [0.42, 14.4, 0.5] }))), []), rails = useMemo(() => [-1, 1].flatMap((k) => [2.4, 7, 11.8, 16.8].map((y): Bit => ({ p: [k * 18.2, y, 0.95], s: [16, 0.42, 0.42] }))), []);
  const sign = useMemo(() => skin(0xffffff, 0.7, slip('蔵の修理屋', '#5a3b26', '#e8cf96', 256, 1024, 150), 0.7), []), plate = useMemo(() => skin(0xffffff, 0.8, slip('金継ぎ・表具・漆・鋳物', '#d8c49a', '#1d1611', 96, 1024, 74), 0.7), []);
  return (
    <group position={[0, STREET.y, ROOM.front - 0.6]} rotation-y={Math.PI}>
      <Bits at={bars} m={wood} /><Bits at={rails} m={wood} /><Yarai from={-25.6} to={-10.6} /><Yarai from={10.6} to={25.6} />
      <Bits at={[-26.8, -9.9, 9.9, 26.8].map((a) => ({ p: [a, 10.5, 0.6], s: [1.3, 21, 1.4] }))} m={dark} /><mesh material={dark} position={[0, 19.8, 0.6]}><boxGeometry args={[54.6, 1.8, 1.5]} /></mesh><mesh material={skin(0x77726a, 0.8)} position={[0, 0.3, 1.6]}><boxGeometry args={[20, 0.7, 4]} /></mesh>
      <Roof w={56} y={18.8} z={-0.4} deep={10.4} slope={0.33} /><mesh material={wall} position={[0, 31, -1.6]}><boxGeometry args={[55, 19, 1]} /></mesh><Mushiko x={-14} y={31.6} z={-0.9} w={17} /><Mushiko x={14} y={31.6} z={-0.9} w={17} /><Bits at={[-26.8, 0, 26.8].map((a) => ({ p: [a, 31, -1], s: [1.1, 19, 0.7] }))} m={dark} />
      <Roof w={57} y={39} z={-20} deep={25} slope={0.42} /><Shoki p={[-7, 24, 5]} />
      {/* 看板と、折り畳みの床几 */}
      <group position={[-11.6, 11, 3]}><mesh material={sign}><boxGeometry args={[0.7, 12.6, 3.1]} /></mesh><mesh material={sign} position={[0, 0, 0.02]}><planeGeometry args={[0.1, 0.1]} /></mesh></group><mesh material={sign} position={[12.2, 10.6, 1.7]}><planeGeometry args={[3, 12]} /></mesh><mesh material={plate} position={[-8.7, 9.6, 1.6]}><planeGeometry args={[1.1, 11.6]} /></mesh>
      <group position={[18, 3.9, 5.2]}><mesh material={wood}><boxGeometry args={[12, 0.4, 4]} /></mesh><Bits at={[[-5, -1.8], [5, -1.8]].map(([a, b]) => ({ p: [a!, b!, 1.4], s: [0.5, 3.6, 0.5] }))} m={wood} /></group>
      <Chochin p={[-6.6, 17.6, 7.2]} text="修理" s={1.25} /><Chochin p={[6.6, 17.6, 7.2]} text="修理" s={1.25} />
      {fest && [-22, -17, 17, 22].map((a) => <Chochin key={a} p={[a, 18, 7.6]} text="御神燈" s={0.95} ink="#1d1712" />)}
      <pointLight position={[0, 11, 9]} color={0xffa657} intensity={0} distance={30} decay={2} ref={(l) => { if (l) glowers.add(l); }} />
    </group>
  );
}
/** 灯ともし頃に、空の暗さに合わせて点く灯り */
const glowers = new Set<THREE.PointLight>();
export function Glow() { useFrame(() => glowers.forEach((l) => { l.intensity = (l.userData.k as number | undefined ?? 210) * air.glow; })); return null; }

/* ---- 通り ---- */
const skyTex = () => canvasTex(board(2048, 1024, (g) => {
  const s = g.createLinearGradient(0, 0, 0, 1024); s.addColorStop(0, '#9fb4cc'); s.addColorStop(0.55, '#dfe4e4'); s.addColorStop(0.72, '#f6ead4'); s.addColorStop(1, '#efe0c4'); g.fillStyle = s; g.fillRect(0, 0, 2048, 1024);
  // 東山三十六峰。奥ほど淡い
  for (const [y, a, c, k] of [[640, 66, '#9fb0b8', 2], [690, 52, '#7b9190', 7], [745, 40, '#56706a', 13]] as const) { g.filter = 'blur(2px)'; g.fillStyle = c; g.beginPath(); g.moveTo(0, 1024); for (let x = 0; x <= 2048; x += 16) g.lineTo(x, y - a * (0.5 + 0.34 * Math.sin(x * 0.0041 + k) + 0.24 * Math.sin(x * 0.0113 + k * 2) + 0.1 * Math.sin(x * 0.031 + k))); g.lineTo(2048, 1024); g.fill(); }
}));
function Ground() {
  const q = useSettings().quality, show = useSel((s) => s.mode === 'title' || s.view === 'street'), wet = useSel((s) => s.today.weather === 'rain'), t = tile('earth');
  const m = useMemo(() => new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normal, color: 0x8d857a, roughness: 0.9 }), [t]); useFrame(() => { m.roughness = 0.92 - 0.6 * air.rain; m.color.setHex(0x9a9184).multiplyScalar(1 - 0.5 * air.rain); });
  const g = useMemo(() => { const p = new THREE.PlaneGeometry(420, 62); const uv = p.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < 4; i++) uv.setXY(i, uv.getX(i) * 22, uv.getY(i) * 3.2); return p; }, []);
  return <mesh geometry={g} material={show && q !== 'low' ? undefined : m} rotation-x={-Math.PI / 2} position={[0, STREET.y - 0.02, -66]} receiveShadow>{show && q !== 'low' && <MeshReflectorMaterial map={t.map} normalMap={t.normal} normalScale={new THREE.Vector2(0.35, 0.35)} color={wet ? '#4a4744' : '#8a8175'} blur={[300, 120]} resolution={q === 'high' ? 1024 : 512} mixBlur={wet ? 0.9 : 1.4} mixStrength={wet ? 3.2 : 0.55} roughness={wet ? 0.5 : 0.95} metalness={0.1} depthScale={0} mirror={0} />}</mesh>;
}
/** 傘を差して行き交う人 */
const WALK = [[-1, 0.05, 0x3b4f74, 0xa3392c, 0], [1, 0.42, 0x6b3f46, 0xd8c493, 1], [-1, 0.68, 0x4d5a48, 0x2d3a52, 0], [1, 0.9, 0x2f3038, 0x1c1c20, 1]] as const;
function Passers() {
  const root = useRef<THREE.Group>(null), body = useMemo(() => lathe([[0, 0], [1.5, 0], [1.7, 0.5], [1.6, 5], [1.45, 7.4], [1.2, 8.6], [0.5, 9.1], [0, 9.1]], 20), []), cone = useMemo(() => new THREE.ConeGeometry(4.6, 1.7, 22, 1, true), []);
  useFrame(({ clock }) => { const t = settings().motion ? clock.elapsedTime : 20; root.current!.children.forEach((g, i) => { const [d, o] = WALK[i]!, k = (o + t * 0.011 * (0.8 + 0.2 * i)) % 1, x = (k * 2 - 1) * 130 * d; g.position.set(x, STREET.y + 0.18 * Math.abs(Math.sin(t * 3.1 + i)), -58 - i * 7); g.rotation.set(0, d > 0 ? Math.PI / 2 : -Math.PI / 2, 0.02 * Math.sin(t * 3.1 + i)); const u = g.children[2]!; u.visible = air.rain > 0.3; }); });
  return <group ref={root}>{WALK.map(([, , robe, umb], i) => <group key={i}><mesh geometry={body} material={skin(robe, 0.8)} /><mesh position-y={10.7} material={skin(0xeadcc8, 0.7)}><sphereGeometry args={[1.45, 20, 14]} /></mesh><group position={[0.6, 13.2, 0.8]}><mesh geometry={cone} position-y={0.6}><meshStandardMaterial color={umb} side={THREE.DoubleSide} roughness={0.55} emissive={umb} emissiveIntensity={0.12} /></mesh><mesh position-y={-2.4} material={skin(0x6a4a2a)}><cylinderGeometry args={[0.1, 0.1, 7, 6]} /></mesh></group><mesh position={[0, 11.3, -0.25]} material={skin(0x15100f, 0.5)}><sphereGeometry args={[1.45, 20, 12, 0, 7, 0, 1.5]} /></mesh></group>)}</group>;
}
const NOREN: readonly [string, string, string][] = [['白生地', '#e7dcc4', '#1f2a44'], ['京扇', '#7c2b24', '#f0dfbf'], ['松居', '#1f2a44', '#e6dcc6'], ['筆墨', '#3c3a2e', '#e6dcc6'], ['御菓子', '#4a2f45', '#efe0c4']];
export function Street() {
  const day = useSel((s) => s.dayNo), night = useSel((s) => s.view === 'street'), title = useSel((s) => s.mode === 'title'), fest = hayashiOf(day) > 0.35, far = useMemo(() => { const t = skyTex(); t.wrapS = THREE.RepeatWrapping; t.repeat.x = 2; return new THREE.MeshBasicMaterial({ map: t, fog: false, side: THREE.BackSide }); }, []), top = useMemo(() => new THREE.MeshBasicMaterial({ fog: false }), []), away = useSel((s) => { const k = s.game?.keeps.find((q) => q.story === 'byobu'); return !k || k.way === 'leave'; }), refused = useSel((s) => s.game?.keeps.find((q) => q.story === 'byobu')?.way === 'leave');
  useFrame(() => { const w = air.rain, l = (a: number, b: number) => a + (b - a) * w * 0.75, r = mixHour((h) => h.street[0]), g = mixHour((h) => h.street[1]), b = mixHour((h) => h.street[2]), avg = (r + g + b) / 3; far.color.setRGB(l(r, avg * 0.42), l(g, avg * 0.5), l(b, avg * 0.62)); top.color.set(0x9fb4cc).multiply(far.color); });
  return (
    <group>
      <mesh material={far} position={[0, 62, -60]} rotation-y={Math.PI}><cylinderGeometry args={[230, 230, 280, 48, 1, true]} /></mesh><mesh material={top} position={[0, 200, -60]} rotation-x={Math.PI / 2}><circleGeometry args={[232, 40]} /></mesh>
      <Ground />
      {/* 溝石 */}
      <mesh material={skin(0x6f6a62)} position={[0, STREET.y + 0.2, -44.6]}><boxGeometry args={[420, 0.5, 1.4]} /></mesh><mesh material={skin(0x6f6a62)} position={[0, STREET.y + 0.2, STREET.far + 4.8]}><boxGeometry args={[420, 0.5, 1.4]} /></mesh>
      <group position={[0, STREET.y, STREET.far]}>{/* 戸口や表紙から見えない家並は描かない */}{[-108, -54, 0, 54, 108].map((x, i) => <group key={x} visible={night || (!title && i === 2)}><House x={x} v={i} open={night && i === 2 && !refused} noren={NOREN[i]!} /></group>)}{night && fest && [-108, -54, 0, 54, 108].flatMap((x) => [-14, 14].map((a) => <Chochin key={x + a} p={[x + a, 17.4, 8.4]} text="御神燈" ink="#1d1712" />))}</group>
      <Facade fest={fest} />{[-110, 110].map((x, i) => <group key={x} visible={night} position={[x > 0 ? x : x, STREET.y, ROOM.front - 0.6]} rotation-y={Math.PI}><House x={0} v={i + 1} open={false} noren={NOREN[i + 3]!} /></group>)}{[-55.2, 55.2].map((x, i) => <group key={x} visible={night || title} position={[x, STREET.y, ROOM.front - 0.6]} rotation-y={Math.PI}><House x={0} v={i + 2} open={false} noren={i ? ['漬物', '#3f4a2e', '#efe0c4'] : ['豆腐', '#e7dcc4', '#8c2a1e']} /></group>)}
      <Passers />{night && <><Parlour own={!away} /><Hoko p={[62, STREET.y, -70]} /></>}
    </group>
  );
}

/* ---- 宵山 ---- */
/** 格子を外した向かいの座敷。屏風と、朱の毛氈と、花 */
function Parlour({ own }: { own: boolean }) {
  const keep = useSel((s) => s.game?.keeps.find((k) => k.story === 'byobu') ?? null), it = useMemo(() => (own && keep ? { form: keep.form, seed: keep.seed, step: keep.step, mask: keep.mask, finish: keep.finish } : { form: 'byobu' as const, seed: 77, step: 4, mask: null, finish: 'leaf' as const }), [own, keep]), wall = mat('plaster', { tint: 0xd8c49c }), wood = mat('beam', { env: 0.6 });
  return (
    <group position={[0, STREET.y, STREET.far]}>
      <Slab s={[52, 0.6, 26]} p={[0, 3.6, -13.5]} m={mat('tatami')} per={18} cast={false} /><Slab s={[52, 3.4, 0.8]} p={[0, 1.7, -0.6]} m={wood} cast={false} /><Slab s={[52, 18, 0.6]} p={[0, 12, -26]} m={wall} cast={false} />{[-1, 1].map((k) => <Slab key={k} s={[0.6, 18, 26]} p={[k * 26, 12, -13]} m={wall} cast={false} />)}<Slab s={[52, 0.5, 26]} p={[0, 20.6, -13]} m={wood} cast={false} />
      <Slab s={[44, 0.16, 13]} p={[0, 3.98, -13]} m={mat('felt', { env: 0.4 })} per={4} cast={false} /><group position={[0, 4.1, -17]}><ItemView item={it} scale={5.4} /></group>
      <group position={[20.6, 4.1, -14]}><mesh material={skin(0x2b3a34, 0.35)}><cylinderGeometry args={[1, 0.8, 4, 20]} /></mesh><Bits at={range(0, 30, 1).map((i) => ({ p: [Math.sin(i * 2.1) * (0.3 + (i % 6) * 0.3), 4.2 + (i % 6) * 0.72, Math.cos(i * 1.7) * (0.3 + (i % 5) * 0.24)], s: [i % 3 ? 1.5 : 0.1, i % 3 ? 0.03 : 2.4, i % 3 ? 0.34 : 0.1], r: [Math.sin(i) * 0.3, i * 1.3, Math.cos(i * 2) * 0.5] }))} m={skin(0x4f7a3f, 0.7)} /></group>
      <pointLight position={[-15, 16, -6]} color={0xffb469} intensity={620} distance={46} decay={2} /><pointLight position={[15, 15, -6]} color={0xffb469} intensity={620} distance={46} decay={2} />{[-22.6, 22.6].map((x) => <Chochin key={x} p={[x, 19, 1.6]} text="松居" s={1.2} ink="#1d1712" />)}
    </group>
  );
}
/** 鉾。大きな車と、胴懸と、囃子の座と、屋根。前に駒形提灯を組む */
function Hoko({ p }: { p: P3 }) {
  const wood = skin(0x5a3b25, 0.6), black = skin(0x15100e, 0.4), gold = useMemo(() => new THREE.MeshStandardMaterial({ color: 0xd9a441, metalness: 0.9, roughness: 0.34 }), []), rug = useMemo(() => skin(0xffffff, 0.95, canvasTex(board(512, 512, (g) => { g.fillStyle = '#7d211b'; g.fillRect(0, 0, 512, 512); for (const [k, c] of [[14, '#d9b45a'], [30, '#24405f'], [70, '#d9b45a'], [82, '#8f2a22']] as const) { g.strokeStyle = c; g.lineWidth = 12; g.strokeRect(k, k, 512 - 2 * k, 512 - 2 * k); } for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) { const x = 128 + i * 64, y = 128 + j * 64; g.fillStyle = (i + j) % 2 ? '#d9b45a' : '#3c6a72'; g.beginPath(); for (let a = 0; a < 16; a++) { const q = a & 1 ? 12 : 27; g.lineTo(x + Math.cos((a / 16) * 6.283) * q, y + Math.sin((a / 16) * 6.283) * q); } g.fill(); } })), 0.8), []);
  const paper = useMemo(() => { const t = canvasTex(board(256, 128, (g) => { g.fillStyle = '#fff3d6'; g.fillRect(0, 0, 256, 128); g.fillStyle = '#b0301f'; for (const x of [64, 192]) { g.beginPath(); g.arc(x, 64, 24, 0, 7); g.fill(); g.fillStyle = '#fff3d6'; g.beginPath(); g.arc(x, 64, 10, 0, 7); g.fill(); g.fillStyle = '#b0301f'; } })); return new THREE.MeshStandardMaterial({ color: 0xffe2ac, emissive: 0xffa040, emissiveMap: t, map: t, emissiveIntensity: 2.3, roughness: 1 }); }, []);
  const lamp = useMemo(() => lathe([[0.7, -1.7], [1.25, -1.1], [1.42, 0], [1.25, 1.1], [0.7, 1.7]], 16), []);
  // 駒形提灯。下ほど幅が広い、将棋の駒の形
  const rows = useMemo(() => [3, 5, 6, 7, 7, 7].flatMap((n, j) => Array.from({ length: n }, (_, i): Bit => ({ p: [-21, 60 - j * 4.4, (i - (n - 1) / 2) * 3.3], s: [1, 1, 1] }))), []);
  useFrame(({ clock }) => { paper.emissiveIntensity = settings().motion ? 2.2 + 0.12 * Math.sin(clock.elapsedTime * 5.3) : 2.2; });
  const men = useMemo(() => range(-9, 9, 4.5), []), body = useMemo(() => lathe([[0, 0], [1.3, 0], [1.3, 3.6], [0.7, 4.5], [0, 4.6]], 14), []);
  return (
    <group position={p as [number, number, number]}>
      {[[-11, 12], [-11, -12], [11, 12], [11, -12]].map(([x, z]) => <group key={`${x}${z}`} position={[x!, 9.6, z!]}><mesh material={black}><torusGeometry args={[8.4, 1.1, 10, 40]} /></mesh>{range(0, 9, 1).map((i) => <mesh key={i} material={wood} rotation-z={(i / 10) * Math.PI}><boxGeometry args={[16, 0.7, 0.7]} /></mesh>)}<mesh material={gold} rotation-x={Math.PI / 2}><cylinderGeometry args={[1.8, 1.8, 2.6, 18]} /></mesh></group>)}
      <mesh material={wood} position-y={15.5}><boxGeometry args={[36, 2.6, 20]} /></mesh><mesh position-y={27} material={rug}><boxGeometry args={[27, 19, 21]} /></mesh><mesh material={skin(0x8e2419, 0.4)} position-y={37.4}><boxGeometry args={[30, 1.4, 24]} /></mesh><mesh material={gold} position-y={38.4}><boxGeometry args={[30.4, 0.4, 24.4]} /></mesh>
      {[-13.4, 13.4].flatMap((x) => [-10.6, 10.6].map((z) => <mesh key={`${x}${z}`} material={skin(0x8e2419, 0.4)} position={[x, 47, z]}><boxGeometry args={[1, 19, 1]} /></mesh>))}
      {men.flatMap((x) => [-9.4, 9.4].map((z) => <group key={`${x}${z}`} position={[x, 38.6, z]}><mesh geometry={body} material={skin(0xe6e0d2, 0.8)} /><mesh position-y={5.7} material={skin(0xeadcc8, 0.7)}><sphereGeometry args={[1.15, 14, 10]} /></mesh></group>))}
      {/* 大屋根と真木 */}
      {[-1, 1].map((k) => <mesh key={k} material={black} position={[0, 60.2, k * 6.6]} rotation-x={k * 0.5}><boxGeometry args={[37, 0.9, 17]} /></mesh>)}<mesh material={gold} position-y={64.4}><boxGeometry args={[38, 1, 1.4]} /></mesh>{[-18.4, 18.4].map((x) => <mesh key={x} material={gold} position={[x, 60.2, 0]} rotation-y={Math.PI / 2}><coneGeometry args={[7.4, 5.6, 3]} /></mesh>)}
      <mesh material={skin(0x8e2419, 0.5)} position-y={118}><cylinderGeometry args={[0.35, 0.8, 112, 10]} /></mesh>{[92, 118, 140].map((y) => <mesh key={y} material={skin(0x2e5a3c, 0.9)} position-y={y} scale={[1, 1.4, 1]}><sphereGeometry args={[2.4, 14, 10]} /></mesh>)}<mesh material={gold} position-y={176} rotation-z={Math.PI}><torusGeometry args={[3.4, 0.6, 8, 28, Math.PI]} /></mesh>
      <Bits at={rows} m={paper} geo={lamp} /><Bits at={[[62.6, 9], [58, 15], [53.4, 19], [49, 22], [44.6, 23], [40.2, 23]].map(([y, w]) => ({ p: [-21, y!, 0], s: [0.3, 0.3, w!] }))} m={wood} /><Bits at={[-8, 8].map((z) => ({ p: [-21, 40, z], s: [0.5, 50, 0.5] }))} m={wood} />
      <pointLight position={[-28, 44, 0]} color={0xffa24a} intensity={3600} distance={110} decay={2} /><pointLight position={[0, 48, 0]} color={0xffb060} intensity={700} distance={40} decay={2} />
    </group>
  );
}

/* ---- 雨 ---- */
const RAIN = { x: 150, y: 58, z0: -98, z1: -44 };
export function Rain() {
  const n = 3400, rings = 220, on = useSel((s) => s.today.weather === 'rain');
  const g = useMemo(() => { const a = new Float32Array(n * 6), e = new Float32Array(n * 2), b = new THREE.BufferGeometry(); for (let i = 0; i < n; i++) { const yard = i % 6 === 0, eave = i % 9 === 1, x = yard ? 30 + Math.random() * 30 : eave ? (Math.floor(Math.random() * 40) - 20) * 1.35 : (Math.random() - 0.5) * RAIN.x, z = yard ? -20 + Math.random() * 34 : eave ? -45.6 : RAIN.z0 + Math.random() * (RAIN.z1 - RAIN.z0), y = Math.random() * (eave ? 20 : RAIN.y); for (const k of [0, 1]) { a.set([x, y, z], i * 6 + k * 3); e[i * 2 + k] = k + (eave ? 2 : 0); } } b.setAttribute('position', new THREE.BufferAttribute(a, 3)); b.setAttribute('end', new THREE.BufferAttribute(e, 1)); return b; }, []);
  const m = useMemo(() => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { time: { value: 0 }, power: { value: 0 }, tint: { value: new THREE.Color() } },
    vertexShader: `attribute float end; uniform float time; varying float vA; void main(){ vec3 p=position; float eave=step(1.5,end), e=end-2.*eave, h=mix(${RAIN.y.toFixed(1)},20.,eave), v=mix(74.,38.,eave); p.y=mod(p.y-time*v*(.86+.28*fract(p.x*7.31)),h)-4.4+e*mix(2.6,.9,eave); p.x+=e*.16*(1.-eave); vA=e*mix(.34,.6,eave); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`,
    fragmentShader: `uniform float power; uniform vec3 tint; varying float vA; void main(){ gl_FragColor=vec4(tint,vA*power);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` }), []);
  const rg = useMemo(() => { const p: number[] = [], u: number[] = [], s: number[] = [], ix: number[] = []; for (let i = 0; i < rings; i++) { const yard = i % 5 === 0, x = yard ? 30 + Math.random() * 28 : (Math.random() - 0.5) * 90, z = yard ? -18 + Math.random() * 30 : -96 + Math.random() * 50, y = (yard ? -1.86 : STREET.y + 0.06), k = Math.random(); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) { p.push(x + a * 1.1, y, z + b * 1.1); u.push(a, b); s.push(k); } const o = i * 4; ix.push(o, o + 2, o + 1, o, o + 3, o + 2); } const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); b.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); b.setAttribute('seed', new THREE.Float32BufferAttribute(s, 1)); b.setIndex(ix); return b; }, []);
  const rm = useMemo(() => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { time: { value: 0 }, power: { value: 0 }, tint: { value: new THREE.Color() } }, vertexShader: 'attribute float seed; varying vec2 vU; varying float vS; void main(){ vU=uv; vS=seed; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform float time,power; uniform vec3 tint; varying vec2 vU; varying float vS; void main(){ float t=fract(time*1.3+vS*9.), r=length(vU); float a=smoothstep(.09,.0,abs(r-t*.95))*(1.-t); gl_FragColor=vec4(tint,a*.5*power);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` }), []);
  useFrame(({ clock }) => { const t = settings().motion ? clock.elapsedTime : 1; for (const x of [m, rm]) { x.uniforms.time!.value = t; x.uniforms.power!.value = air.rain; (x.uniforms.tint!.value as THREE.Color).setRGB(0.5 + 0.35 * mixHour((h) => h.street[0]), 0.55 + 0.35 * mixHour((h) => h.street[1]), 0.66 + 0.32 * mixHour((h) => h.street[2])); } });
  return on ? <><lineSegments geometry={g} material={m} frustumCulled={false} /><mesh geometry={rg} material={rm} frustumCulled={false} /></> : null;
}

/* ---- 坪庭 ---- */
/** 奥の坪庭。燈籠・手水鉢・飛石・苔・竹。夏は簀戸を引いて、風を通す */
export function Garden() {
  const summer = useSel((s) => summerRoom(s.dayNo)), moss = skin(0x5c7a3a, 1, tile('plaster').map), stone = skin(0x8b8980, 0.95), wall = skin(0xc6b48e, 0.95, tile('plaster').map), leaf = skin(0x5f8a3e, 0.6, undefined, 1.3), culm = skin(0x7d9a4a, 0.45, undefined, 1.2);
  const stalks = useMemo(() => Array.from({ length: 13 }, (_, i): Bit => ({ p: [54 - (i % 3) * 2.2 + Math.sin(i * 3) * 0.8, 14, -16 + i * 1.6], s: [0.8, 34, 0.8], r: [0.03 * Math.sin(i * 2), 0, 0.05 * Math.cos(i * 5)] })), []), nodes = useMemo(() => stalks.flatMap((b, i) => range(1, 27, 4.2).map((y): Bit => ({ p: [b.p[0] - (y - 14) * b.r![2], y + (i % 4) * 0.7, b.p[2] + (y - 14) * b.r![0]], s: [0.96, 0.22, 0.96] }))), [stalks]), leaves = useMemo(() => Array.from({ length: 460 }, (_, i): Bit => { const h = (k: number) => Math.abs(Math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1, b = stalks[i % 13]!; return { p: [b.p[0] - 2.4 + (h(1) - 0.6) * 9, 6 + h(2) * 20, b.p[2] + (h(3) - 0.5) * 7], s: [2.1 + h(4) * 1.4, 0.03, 0.42], r: [h(5) * 1.2 - 0.6, h(6) * 6.28, -0.5 - h(7) * 0.7] }; }), [stalks]);
  const drop = useRef<THREE.Mesh>(null), light = useRef<THREE.PointLight>(null); useFrame(({ clock }) => { const t = clock.elapsedTime; drop.current!.position.y = 2.2 - ((t * 0.9) % 1) * 2.6; if (light.current) light.current.intensity = 190 * air.glow; });
  const reed = useMemo(() => { const t = canvasTex(board(256, 512, (g) => { g.clearRect(0, 0, 256, 512); for (let x = 0; x < 256; x += 4) { g.fillStyle = `rgba(${150 + (x * 7) % 40},${118 + (x * 5) % 30},70,.9)`; g.fillRect(x, 0, 2.6, 512); } g.fillStyle = 'rgba(60,40,24,.9)'; for (let y = 40; y < 512; y += 96) g.fillRect(0, y, 256, 3); }), true, THREE.RepeatWrapping); return new THREE.MeshStandardMaterial({ map: t, transparent: true, side: THREE.DoubleSide, roughness: 0.8, alphaTest: 0.05, emissive: 0x6a5634, emissiveIntensity: 0.25 }); }, []);
  const frame = mat('kiri', { tint: 0x5a3c28 }), glowM = useMemo(() => new THREE.MeshStandardMaterial({ color: 0xffd9a0, emissive: 0xffa040, emissiveIntensity: 0 }), []); useFrame(() => { glowM.emissiveIntensity = 2.4 * air.glow; });
  const seen = useSel((s) => s.mode !== 'title' && s.view !== 'street' && s.view !== 'letter');
  return (
    <><group visible={seen}>
      <mesh material={moss} position={[45, -2.4, -3]} receiveShadow><boxGeometry args={[36, 1, 40]} /></mesh>
      <mesh material={wall} position={[62, 7, -3]}><boxGeometry args={[1, 20, 42]} /></mesh>{[-23, 17].map((z) => <mesh key={z} material={wall} position={[45, 7, z]}><boxGeometry args={[36, 20, 1]} /></mesh>)}<group position={[61, 17, -3]} rotation-y={-Math.PI / 2}><Roof w={42} y={0} z={-2} deep={4} slope={0.4} /></group>
      <Bits at={stalks} m={culm} geo={pipe} /><Bits at={nodes} m={skin(0xb9bf83, 0.6)} geo={pipe} /><Bits at={leaves} m={leaf} />
      {[[51, -12, 3.2], [55, 3, 4.2], [47, 10, 3], [44.6, -18, 3], [57, -6, 2.4]].map(([x, z, r]) => <mesh key={`${x}`} material={skin(0x44662f, 1, tile('plaster').map)} position={[x!, -2, z!]} scale={[1, 0.62, 1]}><icosahedronGeometry args={[r!, 3]} /></mesh>)}
      {[[31, -2.6, 2.3], [35.6, -1.6, 1.9], [39.6, -4.6, 2.1], [43, -8.4, 2.4], [46, -12, 2]].map(([x, z, r], i) => <mesh key={i} material={stone} position={[x!, -1.86, z!]} scale={[1, 0.22, 0.86]} rotation-y={i} receiveShadow><icosahedronGeometry args={[r!, 2]} /></mesh>)}
      {/* 石燈籠 */}
      <group position={[38.6, -2, -15.6]}>{([[1.9, 1.9, 0.8, 0.4, 6], [0.85, 0.95, 5.6, 3.6, 12], [1.9, 1.3, 0.9, 6.8, 6], [2.9, 2.6, 0.6, 9.7, 6]] as const).map(([a, b, h, y, n], i) => <mesh key={i} material={stone} position-y={y} castShadow receiveShadow><cylinderGeometry args={[a, b, h, n]} /></mesh>)}<mesh material={glowM} position-y={8.3}><boxGeometry args={[1.5, 1.8, 1.5]} /></mesh><Bits at={[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => ({ p: [a! * 1.05, 8.3, b! * 1.05], s: [0.5, 2.1, 0.5] }))} m={stone} /><mesh material={stone} position-y={10.8}><coneGeometry args={[3.1, 1.9, 6]} /></mesh><mesh material={stone} position-y={12.1}><sphereGeometry args={[0.66, 14, 12]} /></mesh></group>
      {/* 手水鉢と筧 */}
      <group position={[34.6, -2, -7.6]}><mesh material={stone} position-y={1.5} castShadow receiveShadow><cylinderGeometry args={[2.5, 2.1, 3, 18]} /></mesh><mesh position-y={3.02} rotation-x={-Math.PI / 2}><circleGeometry args={[1.8, 28]} /><meshPhysicalMaterial color={0x16241f} roughness={0.04} clearcoat={1} /></mesh><mesh material={culm} position={[2.4, 5.2, 0]} rotation-z={1.2}><cylinderGeometry args={[0.32, 0.32, 5.4, 12]} /></mesh><mesh material={culm} position={[4.6, 3, 0]}><cylinderGeometry args={[0.45, 0.45, 7, 12]} /></mesh><mesh ref={drop} position={[0.05, 4, 0]}><sphereGeometry args={[0.1, 8, 8]} /><meshStandardMaterial color={0xcfe4ee} roughness={0.05} emissive={0x9fc4d8} emissiveIntensity={0.4} /></mesh></group>
      {/* 濡れ縁 */}
      <Slab s={[5, 0.5, 21]} p={[30.2, -0.6, -2.5]} m={mat('floor', { env: 0.3, tint: 0xb98f6c })} per={12} cast={false} />
      {/* 夏の建具：葦の簀戸と、軒の簾 */}
      {summer && <><mesh material={reed} position={[28.6, 12.6, -2.5]} rotation-y={-Math.PI / 2}><planeGeometry args={[20.6, 4.4]} /></mesh>{[5.1].map((z) => <group key={z} position={[ROOM.x - 0.2, 8.4, z]} rotation-y={-Math.PI / 2}><mesh material={reed}><planeGeometry args={[5.4, 12.6]} /></mesh><Many size={[0.4, 12.8, 0.4]} at={[[-2.7, 0, 0.1], [2.7, 0, 0.1]]} m={frame} cast={false} /><Many size={[5.6, 0.4, 0.4]} at={[[0, -6.2, 0.1], [0, 0, 0.1], [0, 6.2, 0.1]]} m={frame} cast={false} /></group>)}</>}
    </group>{/* 灯りの数が変わると描き方を作り直すので、灯りだけは消さない */}<pointLight ref={light} position={[36.2, 6.3, -14.6]} color={0xffa657} distance={30} decay={2} intensity={0} /><pointLight position={[44, 24, -4]} color={0xdfeccf} intensity={0} distance={60} decay={2} ref={(l) => { if (l) daylit.add(l); }} /></>
  );
}
const daylit = new Set<THREE.PointLight>();
export function GardenSun() { useFrame(() => daylit.forEach((l) => { l.intensity = 900 * Math.max(0, mixHour((h) => h.street[1]) - 0.2) * (1 - 0.45 * air.rain); })); return null; }

/* ---- 通り庭 ---- */
/** 土間の左手。おくどさん・荒神棚の布袋さん・火の札・天窓 */
export function Kitchen() {
  const clay = useMemo(() => new THREE.MeshStandardMaterial({ map: tile('plaster').map, color: 0x6f4a3a, roughness: 0.75 }), []), iron = skin(0x1a1a1c, 0.5, undefined, 0.2), wood = mat('kiri', { tint: 0xc9a274 }), beam = mat('beam', { env: 0.6 }), charm = useMemo(() => new THREE.MeshStandardMaterial({ map: slip('火の用心', '#efe5cc', '#1d1a17', 128, 512, 96), roughness: 1 }), []);
  const pot = useMemo(() => lathe([[0, 0], [1.5, 0.2], [2.1, 1.2], [2.2, 2], [2.9, 2.1], [2.9, 2.35], [2.1, 2.4], [1.9, 3.2], [2, 3.3]], 30), []), hotei = useMemo(() => lathe([[0, 0], [0.62, 0], [0.7, 0.35], [0.56, 0.8], [0.3, 1.02], [0.36, 1.3], [0.24, 1.54], [0, 1.6]], 18), []), beamLight = useRef<THREE.Mesh>(null), bm = useMemo(() => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 } }, vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform float k; varying vec2 vU; void main(){ float a=smoothstep(0.,.35,vU.x)*smoothstep(1.,.65,vU.x)*pow(vU.y,1.3); gl_FragColor=vec4(vec3(1.,.95,.84),a*.13*k); }' }), []);
  useFrame(() => { bm.uniforms.k!.value = Math.max(0, mixHour((h) => h.street[1]) - 0.15) * (1 - 0.4 * air.rain) * 0.7; });
  return (
    <group>
      <group position={[-22.6, -4, -23.4]}><mesh material={clay} position-y={2.2} castShadow receiveShadow><boxGeometry args={[7, 4.4, 14]} /></mesh>{[-4.4, 0, 4.4].map((z, i) => <group key={z} position={[0.4, 4.1, z]}><mesh geometry={pot} material={iron} scale={i === 1 ? 1 : 0.76} castShadow /><mesh material={wood} position-y={i === 1 ? 3.6 : 2.8} castShadow><cylinderGeometry args={[(i === 1 ? 2.1 : 1.6), (i === 1 ? 2.1 : 1.6), 0.5, 28]} /></mesh><mesh material={wood} position-y={i === 1 ? 4.05 : 3.2}><boxGeometry args={[2.4, 0.45, 0.5]} /></mesh><mesh material={skin(0x090706, 1, undefined, 0)} position={[3.16, -2.6, 0]} rotation-y={Math.PI / 2}><circleGeometry args={[1.15, 24]} /></mesh></group>)}<Bits at={range(-1, 1, 0.5).map((i) => ({ p: [5 + i, 0.4 + Math.abs(i) * 0.3, 5.6], s: [0.5, 0.5, 4.4] }))} m={skin(0x7a5638)} shadow /></group>
      {/* 荒神棚。布袋さんが、小さい順に七つ */}
      <group position={[-25.4, 9.4, -23.4]}><Slab s={[2.6, 0.3, 10]} p={[0, 0, 0]} m={beam} />{range(0, 6, 1).map((i) => <mesh key={i} geometry={hotei} material={skin(0xa9754c, 0.7)} position={[0.2, 0.15, -3.9 + i * 1.3]} scale={0.6 + i * 0.12} castShadow />)}</group><mesh material={charm} position={[-26.3, 6.2, -30]} rotation-y={Math.PI / 2}><planeGeometry args={[1.5, 5]} /></mesh>
      <mesh ref={beamLight} material={bm} position={[-19.6, 9.6, -24]} rotation-z={0.14}><planeGeometry args={[9, 28]} /></mesh>
    </group>
  );
}
/** 店の中の、昭和三十九年。柱時計と真空管ラジオ */
export function Era() {
  const pen = useRef<THREE.Group>(null), hands = useRef<THREE.Group>(null), dial = useMemo(() => new THREE.MeshStandardMaterial({ roughness: 0.6, map: canvasTex(board(256, 256, (g) => { g.fillStyle = '#efe6d0'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#1b1613'; g.font = '700 30px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((n, i) => { const a = (i / 12) * 6.283 - 1.571; g.fillText(n, 128 + Math.cos(a) * 96, 128 + Math.sin(a) * 96); }); })) }), []), cloth = useMemo(() => new THREE.MeshStandardMaterial({ map: tile('silk').map, color: 0xb59a68, roughness: 0.95 }), []), box = mat('bench', { tint: 0x7a4a30, env: 0.6 }), brass = useMemo(() => new THREE.MeshStandardMaterial({ color: 0xc79a4c, metalness: 1, roughness: 0.3 }), []);
  const phase = useSel((s) => s.phase); useFrame(({ clock }) => { pen.current!.rotation.z = settings().motion ? 0.16 * Math.sin(clock.elapsedTime * 3.14) : 0; const h = { morning: 7.6, noon: 12.3, evening: 18.4, night: 21.7 }[phase]; hands.current!.children[0]!.rotation.z = -(h / 12) * 6.283; hands.current!.children[1]!.rotation.z = -(h % 1) * 6.283; });
  return (
    <group>
      <group position={[-9.6, 9.4, ROOM.front + 2.4]}><mesh material={box} castShadow><boxGeometry args={[2.6, 5.6, 1]} /></mesh><mesh material={dial} position={[0, 1.3, 0.52]}><circleGeometry args={[1.05, 32]} /></mesh><mesh material={brass} position={[0, 1.3, 0.52]}><torusGeometry args={[1.08, 0.09, 8, 36]} /></mesh><group ref={hands} position={[0, 1.3, 0.58]}><group><mesh position-y={0.26} material={skin(0x15100e)}><boxGeometry args={[0.09, 0.56, 0.03]} /></mesh></group><group><mesh position-y={0.38} material={skin(0x15100e)}><boxGeometry args={[0.06, 0.8, 0.03]} /></mesh></group></group><mesh material={skin(0x0d0a09, 0.4)} position={[0, -1.3, 0.51]}><planeGeometry args={[1.6, 2.2]} /></mesh><group ref={pen} position={[0, -0.3, 0.6]}><mesh material={brass} position-y={-0.8}><boxGeometry args={[0.05, 1.5, 0.03]} /></mesh><mesh material={brass} position-y={-1.6} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.32, 0.32, 0.06, 24]} /></mesh></group></group>
      <group position={[24.6, 5.8, 13.8]} rotation-y={-Math.PI / 2}><mesh material={box} castShadow><boxGeometry args={[3, 1.9, 1.5]} /></mesh><mesh material={cloth} position={[-0.6, 0.1, 0.76]}><planeGeometry args={[1.5, 1.4]} /></mesh><mesh material={dial} position={[0.85, 0.4, 0.77]}><planeGeometry args={[0.9, 0.5]} /></mesh>{[0.55, 1.15].map((x) => <mesh key={x} material={brass} position={[x, -0.45, 0.8]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.17, 0.17, 0.14, 18]} /></mesh>)}</group>
    </group>
  );
}
export const dotTex = softDot;
export const isOut = () => store.mode === 'title' || store.view === 'street';
