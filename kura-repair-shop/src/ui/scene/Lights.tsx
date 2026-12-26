/** 日の光・行灯・手元の灯り。映り込みに使う環境も、その場で組んで焼く */
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { Phase } from '../../engine';
import { useSettings } from '../settings';
import { store, useSel, type Glow } from '../store';
import { relight } from './Room';
import { stroller } from './stroll';
import { BENCH, FAIR, GUEST, HOURS, KITANO, MARKET, ROOM, SALE, air, mixHour, sky } from './places';

type Panel = [w: number, h: number, x: number, y: number, z: number, color: number, power: number];
export function bake(gl: THREE.WebGLRenderer, wall: number, floor: number, panels: Panel[]): THREE.Texture {
  const s = new THREE.Scene(), gen = new THREE.PMREMGenerator(gl), trash: { dispose: () => void }[] = [];
  const box = (w: number, h: number, d: number, p: [number, number, number], m: THREE.Material) => { const g = new THREE.BoxGeometry(w, h, d), o = new THREE.Mesh(g, m); o.position.set(...p); s.add(o); trash.push(g, m); };
  box(20, 14, 20, [0, 3, 0], new THREE.MeshBasicMaterial({ color: wall, side: THREE.BackSide })); box(20, 0.2, 20, [0, -3.4, 0], new THREE.MeshBasicMaterial({ color: floor }));
  for (const [w, h, x, y, z, c, k] of panels) { const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) }), g = new THREE.PlaneGeometry(w, h), o = new THREE.Mesh(g, m); m.side = THREE.DoubleSide; o.position.set(x, y, z); o.lookAt(0, 0.5, 0); s.add(o); trash.push(g, m); }
  const t = gen.fromScene(s, 0.035).texture; gen.dispose(); trash.forEach((x) => x.dispose()); return t;
}
/** 障子の桟で区切られた明かり。金や漆に、和室らしい映り込みを作る */
function shoji(c: number, k: number, x: number, z: number, along: 'x' | 'z'): Panel[] { const a: Panel[] = []; for (let i = -2; i <= 2; i++) for (let j = 0; j < 2; j++) a.push([1.75, 2.5, along === 'x' ? x + i * 2 : x, 0.6 + j * 2.8, along === 'z' ? z + i * 2 : z, c, k]); return a; }
const HOUR_ENV: Record<Phase, (gl: THREE.WebGLRenderer) => THREE.Texture> = {
  morning: (gl) => bake(gl, 0x5a4c3f, 0x4c4128, [...shoji(0xfff0d8, 6, 0, -9.4, 'x'), ...shoji(0xffe9c8, 4, 9.4, 0, 'z'), [3, 3, -6, 6, 6, 0xffd9a8, 3]]),
  noon: (gl) => bake(gl, 0x6b6052, 0x575035, [...shoji(0xffffff, 7, 0, -9.4, 'x'), ...shoji(0xfff6e2, 5, 9.4, 0, 'z'), [3, 3, -6, 6, 6, 0xfff0d8, 3]]),
  evening: (gl) => bake(gl, 0x50301f, 0x40291a, [...shoji(0xff9a4a, 7, 0, -9.4, 'x'), ...shoji(0xff8a40, 4, 9.4, 0, 'z'), [2, 3, 6, 1, 6, 0xffa050, 9], [3, 3, -6, 6, 6, 0xffb070, 3]]),
  night: (gl) => bake(gl, 0x1c1713, 0x1a130c, [[2, 3.2, 7, 1, 3, 0xff9a48, 26], [2, 3.2, -8, 1, -3, 0xff9a48, 18], [3, 3, 0, 7, -7, 0xffa65a, 9], ...shoji(0x4060a0, 0.7, 0, -9.4, 'x')]),
};
const GLOW_ENV: Record<Glow, (gl: THREE.WebGLRenderer) => THREE.Texture> = {
  warm: (gl) => bake(gl, 0x100b08, 0x080605, [[2.2, 5, 7.5, 2.4, 3, 0xffd2a0, 22], [1.4, 5, -8, 2.5, 1, 0xffb070, 12], [7, 1.6, 0, 8, 2, 0xfff4e4, 9], [4, 2.4, -3, 4, 9, 0xffdcb4, 3]]),
  cool: (gl) => bake(gl, 0x070a10, 0x05070b, [[3, 6, -7.5, 3, 3, 0xbcd4ff, 18], [1, 6, 8, 2, -1, 0x6d92e6, 12], [6, 1.2, 0, 8, -2, 0xe4eeff, 8], [2, 2, 6, 0.5, 6, 0xffb878, 5]]),
  rim: (gl) => bake(gl, 0x040404, 0x030303, [[1, 7, 8, 2.5, -5, 0xfff2dd, 40], [1, 7, -8, 2.5, -5, 0xfff2dd, 40], [5, 0.9, 0, 8, 0, 0xffe3ba, 11], [1.4, 1.4, 1, 3, 9, 0xffd9a6, 3]]),
};
const lamps: Record<Glow, [key: number, keyPower: number, rim: number, rimPower: number]> = { warm: [0xffe2c2, 130, 0xffecd6, 100], cool: [0xcfe0ff, 110, 0x88aaff, 130], rim: [0xffe6c8, 26, 0xfff4e2, 260] };

export function Lights() {
  const { gl, scene } = useThree(), photo = useSel((s) => s.view === 'photo'), glow = useSel((s) => s.glow), phase = useSel((s) => s.phase), high = useSettings().quality;
  const sun = useRef<THREE.DirectionalLight>(null), hemi = useRef<THREE.HemisphereLight>(null), hand = useRef<THREE.SpotLight>(null), fill = useRef<THREE.PointLight>(null);
  const envs = useMemo(() => new Map<string, THREE.Texture>(), []), target = useMemo(() => { const o = new THREE.Object3D(); o.position.set(0, 0, -8); return o; }, []), bench = useMemo(() => { const o = new THREE.Object3D(); o.position.set(BENCH[0], BENCH[1] + 0.3, BENCH[2]); return o; }, []);
  const env = (k: string, f: (g: THREE.WebGLRenderer) => THREE.Texture) => { let t = envs.get(k); if (!t) envs.set(k, (t = f(gl))); return t; };
  useEffect(() => { if (sky.to !== phase) { sky.from = sky.to; sky.to = phase; sky.k = 0; } }, [phase]);
  useEffect(() => () => { envs.forEach((t) => t.dispose()); envs.clear(); }, [envs]);
  const size = high === 'high' ? 2048 : 1024, tint = useMemo(() => [new THREE.Color(), new THREE.Color()] as const, []);
  const tick = useRef({ sun: 9, hand: 9, n: 0, sunAt: -9, handAt: -9, key: '', still: 0 });
  useFrame((_, dt) => {
    if (sky.k < 1) sky.k = Math.min(1, sky.k + dt / 2.4);
    if (store.tale && store.lit) { sun.current!.intensity = hemi.current!.intensity = 0; sun.current!.shadow.autoUpdate = hand.current!.shadow.autoUpdate = false; return; } // 語りの舞台は、自分の灯りを持つ
    const w = store.today.weather, goal = { rain: w === 'rain' ? 1 : 0, sun: w === 'rain' ? 0.1 : w === 'cloud' ? 0.5 : 1 }, ease = Math.min(1, dt * 1.6); air.rain += (goal.rain - air.rain) * ease; air.sun += (goal.sun - air.sun) * ease; air.glow = Math.min(1, Math.max(0, mixHour((h) => h.lamp) * 0.9 - 0.2) + air.rain * 0.22);
    const now = sky.k > 0.5 ? sky.to : sky.from;
    // 雨の夕方は、西日の代わりに青い暮れ方の空を映す
    const wet = air.rain > 0.5 && now === 'evening' ? 'night' : now;
    scene.environment = photo ? env(`g:${glow}`, GLOW_ENV[glow]) : env(wet, HOUR_ENV[wet]);
    scene.environmentIntensity = photo ? 1 : mixHour((h) => h.env) * (wet !== now ? 1.5 : 1) * (0.35 + 0.65 * Math.abs(sky.k * 2 - 1)); if (!photo) relight(scene.environment, scene.environmentIntensity);
    const s = sun.current!, out = store.view === 'market', sale = store.view === 'shelf', stroll = store.view === 'walk'; if (stroll) target.position.set(stroller.x, KITANO[1], stroller.z - 6); else target.position.set(0, out ? FAIR[1] - 3 : sale ? SALE[1] : 0, out ? -70 : -8); /* 市では、日を背に受けて荷を見る */ const d: [number, number, number] = stroll ? [-0.4, -0.86, -0.5] : out ? [0.5, -0.72, -0.62] : [mixHour((h) => h.sun[0]), mixHour((h) => h.sun[1]), mixHour((h) => h.sun[2])], l = Math.hypot(...d);
    s.position.set(target.position.x - (d[0] / l) * 60, target.position.y - (d[1] / l) * 60, target.position.z - (d[2] / l) * 60);
    s.color.copy(tint[0].set(HOURS[sky.from].sunColor)).lerp(tint[1].set(HOURS[sky.to].sunColor), sky.k); s.intensity = photo || store.view === 'letter' || store.view === 'vault' ? 0 : mixHour((h) => h.sunPower) * air.sun * (stroll ? 2.4 : out ? 0.5 : 1);
    hemi.current!.color.copy(tint[0].set(HOURS[sky.from].sky)).lerp(tint[1].set(HOURS[sky.to].sky), sky.k).lerp(tint[1].set(0x6b86b4), air.rain * 0.7); hemi.current!.intensity = photo ? 0 : mixHour((h) => h.skyPower) * 2.2 * (1 + 0.25 * air.rain) * (stroll ? 1.7 : 1);
    // 影は、要る時にだけ描き直す。手元は作業中だけ毎回、日の影は多くて一秒に八度、遅い機械では五枚に一度。二つが同じ回に重ならないよう、ずらす
    const w8 = tick.current, busy = store.view === 'bench' || store.view === 'photo' || (stroll && stroller.gait > 0); w8.n++; w8.sun += dt; w8.hand += dt; s.shadow.autoUpdate = hand.current!.shadow.autoUpdate = false;
    // しばらく何も入れ替わらなければ、影もほとんど動かない。市と店の間では一秒に二度、暖簾や葉の揺れる店では四度まで落とす
    const key = `${store.view}${store.offer}${store.phase}${store.chosen}${store.visit}${store.modal}${photo}`; if (key !== w8.key) { w8.key = key; w8.still = 0; } w8.still += dt; const calm = !busy && store.offer === null && w8.still > 4 && sky.k >= 1, lit = !out && !sale && store.view !== 'vault' && store.view !== 'street' && !stroll; /* 手元の灯りが画面に入る所か */
    if (s.intensity > 0.001 && w8.sun > (calm ? (out || sale ? 0.5 : 0.25) : 0.125) && w8.n - w8.sunAt > 4) { s.shadow.needsUpdate = true; w8.sun = 0; w8.sunAt = w8.n; } else if (busy || (lit && w8.hand > (calm ? 0.5 : 0.25) && w8.n - w8.handAt > 4)) { hand.current!.shadow.needsUpdate = true; w8.hand = 0; w8.handAt = w8.n; }
    const near = store.view === 'bench'; hand.current!.intensity += ((photo ? 0 : near ? 210 : 90) - hand.current!.intensity) * Math.min(1, dt * 3);
    // 市の品と、逆光になる客の顔に、手前から灯りを足す
    const at = store.view === 'counter'; fill.current!.position.set(at ? GUEST[0] + 3 : MARKET[0] - 2, at ? GUEST[1] + 12 : MARKET[1] + 7, at ? GUEST[2] + 11 : MARKET[2] + 8);
    fill.current!.intensity += ((photo ? 0 : store.view === 'market' ? 95 : at ? 130 : 0) - fill.current!.intensity) * Math.min(1, dt * 3);
  });
  const block = useMemo(() => new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide }), []);
  const [key, kp, rim, rp] = lamps[glow];
  return (
    <>
      <primitive object={target} /><primitive object={bench} />
      <directionalLight ref={sun} target={target} castShadow shadow-mapSize={[size, size]} shadow-bias={-0.0006} shadow-normalBias={0.06} shadow-radius={3}><orthographicCamera attach="shadow-camera" args={[-34, 34, 34, -34, 10, 130]} /></directionalLight>
      <hemisphereLight ref={hemi} groundColor={0x5a4632} />
      {/* 手元の灯り */}
      <spotLight ref={hand} target={bench} position={[BENCH[0] - 4.5, BENCH[1] + 9, BENCH[2] + 3.5]} color={0xffe2ba} angle={0.42} penumbra={0.9} distance={26} decay={2} castShadow={high !== 'low'} shadow-mapSize={[1024, 1024]} shadow-bias={-0.0004} shadow-normalBias={0.012} shadow-camera-near={4} shadow-camera-far={18} shadow-radius={4} />
      <pointLight ref={fill} color={0xffe3c0} position={[MARKET[0] - 2, MARKET[1] + 7, MARKET[2] + 8]} distance={24} decay={2} intensity={0} />
      {/* 屋根と障子。姿は見せず、日の光だけを遮る */}
      <mesh castShadow material={block} position={[0, ROOM.top + 1, -5]} rotation-x={Math.PI / 2}><planeGeometry args={[60, 64]} /></mesh>
      {[-18.3, 18.3].map((x) => <mesh key={x} castShadow material={block} position={[x, 6, ROOM.front]}><planeGeometry args={[17.4, 16]} /></mesh>)}
      <mesh castShadow material={block} position={[-28, 9, -5]} rotation-y={Math.PI / 2}><planeGeometry args={[60, 34]} /></mesh><mesh castShadow material={block} position={[28, 9, -24]} rotation-y={Math.PI / 2}><planeGeometry args={[21, 34]} /></mesh>
      {photo && <group position={[0, 80, 0]}><Key p={[4.5, 5.4, 4]} c={key} k={kp} /><Key p={[-4.6, 3.4, -4.6]} c={rim} k={rp} /><Key p={[4.8, 2.8, -4.4]} c={rim} k={rp * 0.6} /></group>}
    </>
  );
}
function Key({ p, c, k }: { p: [number, number, number]; c: number; k: number }) {
  const at = useMemo(() => new THREE.Object3D(), []); at.position.set(0, 0.6, 0);
  return <><primitive object={at} /><spotLight target={at} position={p} color={c} intensity={k} angle={0.4} penumbra={1} distance={18} decay={2} castShadow={p[2] > 0} shadow-mapSize={[1024, 1024]} shadow-bias={-0.0004} shadow-normalBias={0.012} shadow-camera-near={2} shadow-camera-far={14} shadow-radius={5} /></>;
}
