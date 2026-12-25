/** 店の間。通りに面した売り場。直した品を雛段に並べ、夕方の客を迎える。作業場とは別に組む */
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { useSettings } from '../settings';
import { useSel } from '../store';
import { Fuse } from './Fuse';
import { Crowd } from './Block';
import { build, discard } from './kit';
import { counter, doma, front, mats, passers, stairs, steps, street, walls } from './misenoma';
import { SALE, type P3 } from './places';
import { Lamp, Slab, mat } from './Room';
import { Glow, House, Rain, skyTex } from './Town';
import { useFrame } from '@react-three/fiber';
import { air, mixHour } from './places';

const F = -4;
export function Mise() {
  const big = useSel((s) => s.has('shelf')), rain = useSel((s) => s.today.weather === 'rain'), room = useMemo(() => build((k) => { front(k); doma(k); mats(k); stairs(k); walls(k); counter(k); }), []), step = useMemo(() => build((k) => steps(k, big ? 2 : 1)), [big]); useEffect(() => () => discard(room), [room]); useEffect(() => () => discard(step), [step]);
  const out = useMemo(() => build((k) => street(k), false), []), q = useSettings().quality, people = useMemo(() => passers(q === 'low' ? 5 : q === 'medium' ? 8 : 11), [q]); useEffect(() => () => discard(out), [out]);
  const wall = mat('plaster', { tint: 0xd2bd94 }), wood = mat('beam', { env: 0.6 }), sky = useMemo(() => { const m = skyTex().clone(); m.wrapS = THREE.RepeatWrapping; m.repeat.x = 2; m.needsUpdate = true; return new THREE.MeshBasicMaterial({ map: m, fog: false, side: THREE.BackSide }); }, []); useEffect(() => () => { sky.map!.dispose(); sky.dispose(); }, [sky]);
  useFrame(() => { const w = air.rain * 0.7, c = ([0, 1, 2] as const).map((i) => mixHour((h) => h.street[i]) * 0.7), a = (c[0]! + c[1]! + c[2]!) / 3; sky.color.setRGB(c[0]! + (a * 0.5 - c[0]!) * w, c[1]! + (a * 0.58 - c[1]!) * w, c[2]! + (a * 0.7 - c[2]!) * w); });
  const at = (p: P3) => p as [number, number, number];
  return (
    <group position={at(SALE)}>
      <mesh material={sky} position={[0, 62, -60]} rotation-y={Math.PI}><cylinderGeometry args={[230, 230, 280, 48, 1, true]} /></mesh>
      <Fuse>
        <Slab s={[48, 0.6, 26]} p={[2, -0.3, 0]} m={mat('tatami')} per={18} /><Slab s={[48, 4, 0.8]} p={[2, -2, -13]} m={wood} /><Slab s={[48, 0.3, 14]} p={[2, F - 0.15, -20]} m={mat('earth')} />
        {[-22.3, 26.3].map((x) => <Slab key={x} s={[0.5, 25, 42]} p={[x, 8, -6]} m={wall} />)}<Slab s={[50, 0.6, 44]} p={[2, 20.6, -6]} m={mat('floor', { tint: 0x9a8a80 })} />{[-20, -10, 0, 10].map((z) => <Slab key={z} s={[49, 1.6, 1.4]} p={[2, 19.2, z]} m={wood} cast={false} />)}
        {[-54, 0, 54].map((x, i) => <group key={x} position={[x, F - 0.4, -82]}><House x={0} v={i + 1} open={false} noren={([['京扇', '#7c2b24', '#f0dfbf'], ['白生地', '#e7dcc4', '#1f2a44'], ['筆墨', '#3c3a2e', '#e6dcc6']] as const)[i]!} /></group>)}
      </Fuse>
      <primitive object={out} /><primitive object={room} /><primitive object={step} />
      <Lamp p={[-1.5, 13.4, -1]} kind="chochin" power={0.9} /><Lamp p={[13.6, 13.4, -8]} kind="chochin" power={0.9} /><Lamp p={[-14.8, 0.1, -5.4]} power={0.7} light={false} /><Crowd at={SALE} who={people} />
      <pointLight position={[-4, 9.5, 9]} color={0xffe6c8} intensity={330} distance={40} decay={2} />
      <Glow />{rain && <group position={[0, 0, 12]}><Rain /></group>}
    </group>
  );
}
