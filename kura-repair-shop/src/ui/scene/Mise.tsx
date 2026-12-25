/** 店の間。通りに面した売り場。直した品を雛段に並べ、夕方の客を迎える。作業場とは別に組む */
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { useSel } from '../store';
import { Fuse } from './Fuse';
import { FONT, Kit, build, discard, roll, sheet, stuff, tate } from './kit';
import { SALE, SHOW, type P3 } from './places';
import { Lamp, Slab, mat } from './Room';
import { Glow, House, Rain, skin, skyTex } from './Town';
import { useFrame } from '@react-three/fiber';
import { air, mixHour } from './places';

const F = -4, WALL = -26, BEAM = () => stuff(0x4a3022, 0.6), DARK = () => stuff(0x2f1e16, 0.5), KIRI = (c = 0xc9a678) => stuff(c, 0.6), BLACK = () => stuff(0x1b1412, 0.55, { coat: 0.15 }), BRASS = () => stuff(0xc9a24a, 0.3, { metal: 0.9 });
/** 通り側。柱と格子、硝子の引き違い戸、内から見た暖簾 */
function front(k: Kit) {
  const b = BEAM(), d = DARK(), glass = stuff(0xcfe0e2, 0.06, { glass: 0.12 }); for (const x of [-22, -7.4, 5, 19, 26]) k.box(b, [1.2, 24, 1.2], [x, 8, WALL]); k.box(b, [50, 1.6, 1.4], [2, 13.8, WALL]); k.box(b, [27, 0.7, 1], [-7.6, 0.6, WALL]); k.box(stuff(0xb9a27a, 0.95), [50, 7, 0.6], [2, 18.1, WALL]);
  // 飾り窓の格子。細い桟の間から、通りが見える
  for (let x = -21; x < 4.6; x += 0.92) if (Math.abs(x + 7.4) > 0.7) k.box(d, [0.24, 12.6, 0.36], [x, 7, WALL + 0.1]); for (const y of [3.6, 7.6, 11.2]) k.box(d, [26, 0.24, 0.24], [-8.6, y, WALL + 0.36]); k.box(stuff(0xb9a27a, 0.95), [27, 4.2, 0.6], [-8.6, -1.9, WALL]);
  // 開けた引き戸
  for (const [x, z] of [[17.2, 0.5], [16.4, 0.9]] as const) { k.box(d, [0.4, 16.6, 0.3], [x - 2.6, 4.5, WALL + z]); k.box(d, [0.4, 16.6, 0.3], [x + 1.8, 4.5, WALL + z]); for (const y of [-3.4, 1.6, 6, 10.4, 12.7]) k.box(d, [4.6, 0.36, 0.3], [x - 0.4, y, WALL + z]); k.box(glass, [4.2, 11, 0.06], [x - 0.4, 7.1, WALL + z]); }
  k.at([12, 11.7, WALL - 0.7], [0, 0, 0], 1, () => { k.rod(KIRI(0xa98f4f), 0.16, 0.16, 14.4, [0, 1.7, 0], [0, 0, Math.PI / 2], 8); for (let i = 0; i < 3; i++) { const g = new THREE.PlaneGeometry(4.4, 5, 12, 6), a = g.attributes.position!, u = g.attributes.uv!; for (let q = 0; q < a.count; q++) { a.setZ(q, 0.22 * Math.sin(a.getX(q) * 2.2 + i) * (0.5 - a.getY(q) / 5)); u.setX(q, 1 - (i + 1 - u.getX(q)) / 3); } g.computeVertexNormals(); k.add(g, sheet('mise-noren', 768, 288, (c) => { c.fillStyle = '#23375c'; c.fillRect(0, 0, 768, 288); for (let y = 0; y < 288; y += 3) { c.fillStyle = 'rgba(255,255,255,.04)'; c.fillRect(0, y, 768, 1); } c.save(); c.translate(768, 0); c.scale(-1, 1); c.fillStyle = 'rgba(214,214,206,.75)'; c.font = `800 150px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; [...'修理屋'].forEach((s, q) => c.fillText(s, 128 + q * 256, 150)); c.restore(); }), [-4.6 + i * 4.6, -0.9, 0]); } });
  // 敷居の石と、三和土の履物、番傘
  k.box(stuff(0x77726a, 0.9), [14, 0.5, 2.6], [12, F + 0.2, WALL + 0.4]); k.box(stuff(0x8a857a, 0.9), [7, 1.6, 2.6], [12, F + 0.8, -14.6]); for (const s of [-0.6, 0.6]) { k.box(KIRI(), [0.95, 0.2, 2.2], [12 + s, F + 2.1, -14.6]); for (const z of [-0.6, 0.5]) k.box(KIRI(0xa98050), [0.9, 0.4, 0.2], [12 + s, F + 1.8, -14.6 + z]); for (const q of [-1, 1]) k.line(stuff(0xa3271c, 0.8), [[12 + s, F + 2.2, -15.3], [12 + s + q * 0.2, F + 2.5, -14.8], [12 + s + q * 0.4, F + 2.2, -14]], 0.07); }
}
/** 品を載せる雛段。黒塗りの縁に、鶯色の布 */
function steps(k: Kit, tiers: number) {
  const b = BLACK(), cloth = stuff(0x8f9a72, 0.95), w = 17.6, cx = SHOW[0]![0]; for (let i = 0; i < tiers; i++) { const y = SHOW[i * 3]![1], z = SHOW[i * 3]![2]; k.box(KIRI(0x7a5236), [w - 0.4, y, 4.6], [cx, y / 2, z]); k.box(cloth, [w, 0.12, 5], [cx, y - 0.07, z]); k.box(b, [w + 0.3, 0.3, 0.16], [cx, y - 0.24, z + 2.5]); { const g = new THREE.PlaneGeometry(w, y - 0.5 - (i ? SHOW[0]![1] : 0), 60, 2), a = g.attributes.position!, h = y - 0.5 - (i ? SHOW[0]![1] : 0); for (let q = 0; q < a.count; q++) a.setZ(q, 0.07 * Math.sin(a.getX(q) * 6) * (0.5 - a.getY(q) / h)); g.computeVertexNormals(); k.add(g, cloth, [cx, y - 0.4 - h / 2, z + 2.42]); }
    for (let q = 0; q < 3; q++) { const s = SHOW[i * 3 + q]!; k.box(KIRI(0x8a6242), [3.7, 0.16, 3.3], [s[0], s[1] - 0.09 + 0.02, s[2]]); for (const e of [-1, 1]) for (const f of [-1, 1]) k.ball(BRASS(), 0.07, [s[0] + e * 1.7, s[1] + 0.01, s[2] + f * 1.5], [1, 0.4, 1], undefined, 6); } }
}
/** 壁まわり。掛け花入、値を書かない看板、包みの棚、そろばんの載る帳場 */
function walls(k: Kit) {
  const b = BEAM(), w = stuff(0x7a5236, 0.5), r = roll(12); for (const s of [-1, 1]) { const x = s < 0 ? -22 : 26; for (const z of [WALL, -13, 0, 13]) k.box(b, [1.1, 24, 1.1], [x, 8, z]); k.box(b, [0.7, 0.9, 42], [x, 13.4, -6]); k.box(sheet('koshi', 256, 128, (g) => { g.fillStyle = '#cdbf9c'; g.fillRect(0, 0, 256, 128); g.strokeStyle = 'rgba(110,86,50,.4)'; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, 128); g.stroke(); } }), [0.1, 3.4, 40], [x - s * 0.36, 1.8, -6]); }
  // 板の看板
  k.at([-21.3, 9.4, -7.6], [0, Math.PI / 2, 0], 1, () => { k.box(w, [3.4, 7.6, 0.2]); k.face(sheet('arimasu', 256, 576, (g) => { g.fillStyle = '#6a4630'; g.fillRect(0, 0, 256, 576); for (let y = 0; y < 576; y += 7) { g.fillStyle = `rgba(30,16,8,${0.08 + 0.1 * r()})`; g.fillRect(0, y, 256, 2); } tate(g, '直し物', 166, 220, 104, '#ecd9ae', 800, 1.14); tate(g, 'あり〼', 70, 350, 80, '#ecd9ae', 700, 1.14); }), 3.2, 7.3, [0, 0, 0.12]); });
  // 包みの棚。桐箱・風呂敷・紐
  k.at([-19.6, 0, -16.4], [0, Math.PI / 2, 0], 1, () => { for (const y of [0.3, 3.6, 6.6]) k.box(w, [8, 0.26, 3.4], [0, y, 0]); for (const x of [-3.9, 3.9]) k.box(w, [0.26, 6.8, 3.4], [x, 3.4, 0]); for (let i = 0; i < 5; i++) { const s = 1.1 + r() * 0.5; k.box(KIRI(), [s, s, 1.7], [-3 + i * 1.5, 0.45 + s / 2, 0], [0, r() * 0.1, 0]); k.box(KIRI(0xb38f60), [s + 0.08, 0.14, 1.78], [-3 + i * 1.5, 0.45 + s, 0]); k.line(stuff(0x6b4a86, 0.8), [[-3 + i * 1.5, 0.5, 0.88], [-3 + i * 1.5, 0.5 + s, 0.9], [-3 + i * 1.5, 0.56 + s, -0.4]], 0.05, 6, 4); } for (let i = 0; i < 4; i++) for (let q = 0; q < 4 - (i % 2); q++) k.box(stuff([0x4a3f72, 0x2f5a52, 0x8a3b32, 0x3d5276, 0xb98a3a][(i + q) % 5]!, 0.85), [1.6, 0.22, 2], [-2.8 + i * 1.9, 3.85 + q * 0.24, 0], [0, r() * 0.1 - 0.05, 0]); for (let i = 0; i < 3; i++) k.turn(stuff([0xa3271c, 0xe6dcc6, 0x3d5276][i]!, 0.8), [[0.1, 0], [0.6, 0], [0.6, 0.9], [0.1, 0.9]], [-2.4 + i * 2.3, 6.75, 0], undefined, 1, 16); });
  // 帳場。低い机に、そろばんと大福帳、呼び鈴
  k.at([20.4, 0, -4], [0, -0.7, 0], 1, () => { k.box(w, [7.4, 0.36, 3.6], [0, 3, 0]); for (const x of [-3.3, 3.3]) k.box(w, [0.4, 2.9, 3.3], [x, 1.5, 0]); k.box(w, [6.2, 1, 0.2], [0, 2.3, 1.5]); k.at([-1.3, 3.25, 0.5], [0, 0.1, 0], 1, () => { k.box(BLACK(), [2.9, 0.16, 0.12], [0, 0.08, 0.55]); k.box(BLACK(), [2.9, 0.16, 0.12], [0, 0.08, -0.55]); k.box(BLACK(), [2.9, 0.14, 0.07], [0, 0.09, -0.2]); for (const x of [-1.45, 1.45]) k.box(BLACK(), [0.12, 0.16, 1.2], [x, 0.08, 0]); for (let i = 0; i < 13; i++) { const x = -1.26 + i * 0.21; k.rod(KIRI(), 0.02, 0.02, 1.1, [x, 0.1, 0], [Math.PI / 2, 0, 0], 4); for (let q = 0; q < 5; q++) k.add(new THREE.ConeGeometry(0.095, 0.08, 6).translate(0, 0.0, 0), stuff(0x8a5a34, 0.4), [x, 0.1, q ? -0.05 + q * 0.12 : -0.42], [Math.PI / 2, 0, 0]); } });
    k.box(stuff(0xe9dfc8, 0.9), [1.5, 0.3, 2.1], [1.4, 3.35, 0.1], [0, -0.1, 0]); k.face(sheet('daifuku', 128, 192, (g) => { g.fillStyle = '#e9dfc8'; g.fillRect(0, 0, 128, 192); tate(g, '大福帳', 64, 96, 46, '#1d1713', 800, 1.1); }), 1.4, 2, [1.4, 3.52, 0.1], [-Math.PI / 2, 0, -0.1]); k.turn(BRASS(), [[0.44, 0], [0.4, 0.12], [0.26, 0.34], [0, 0.42]], [2.9, 3.22, 0.7], undefined, 1, 16); k.ball(BRASS(), 0.07, [2.9, 3.68, 0.7], 1, undefined, 6); });
  // 客の腰掛けと煙草盆
  k.at([18.4, 0, -11], [0, -0.3, 0], 1, () => { k.box(stuff(0x2f4a5f, 0.95), [3.2, 0.5, 3], [0, 0.35, 0]); k.box(w, [1.9, 0.9, 1.4], [-3, 0.5, 0.3]); k.turn(stuff(0x5f7f78, 0.3, { coat: 0.6 }), [[0, 0.9], [0.34, 0.9], [0.4, 1.4], [0.33, 1.42], [0.3, 1.1], [0, 1.1]], [-3.3, 0, 0.3], undefined, 1, 18); k.rod(KIRI(0xa98f4f), 0.2, 0.2, 0.8, [-2.5, 1.2, 0.3], undefined, 10); });
  // 季節の一枝を活けた籠
  k.at([-15.6, 0, -9.6], [0, 0.4, 0], 1, () => { k.box(BLACK(), [3, 0.3, 2.4], [0, 4.2, 0]); for (const x of [-1.2, 1.2]) for (const z of [-0.9, 0.9]) k.box(BLACK(), [0.2, 4.1, 0.2], [x, 2, z]); const bas = stuff(0x7a5a30, 0.7); k.turn(bas, [[0, 4.35], [0.7, 4.35], [0.95, 5], [0.6, 6], [0.72, 6.3]], undefined, undefined, 1, 14); for (let i = 0; i < 8; i++) k.ring(stuff(0x5f4524, 0.7), 0.74 + 0.2 * Math.sin(i * 0.5), 0.05, [0, 4.5 + i * 0.22, 0], [Math.PI / 2, 0, 0], undefined, 12); k.line(bas, [[-0.68, 6.1, 0], [-0.6, 7.8, 0], [0, 8.5, 0], [0.6, 7.8, 0], [0.68, 6.1, 0]], 0.07, 14, 5); for (let i = 0; i < 9; i++) { const a = i * 2.4, h = 7.4 + (i % 4) * 0.8, x = Math.cos(a) * 1.1, z = Math.sin(a) * 0.8; k.line(stuff(0x55753f, 0.8), [[0, 6, 0], [x * 0.4, 7, z * 0.4], [x, h, z]], 0.03, 6, 4); k.ball(stuff(0x5f8447, 0.8), 0.34, [x * 0.7, h - 0.7, z * 0.7], [1.5, 0.16, 0.7], [0.3, a, 0.4], 7); if (i % 2) for (let q = 0; q < 5; q++) k.ball(stuff([0x5f6fc0, 0xe9e6f2][i % 4 === 1 ? 0 : 1]!, 0.7), 0.22, [x + Math.cos(q * 1.257) * 0.22, h + Math.sin(q * 1.257) * 0.22, z + 0.1], [1, 0.9, 0.25], undefined, 6); } });
}
export function Mise() {
  const big = useSel((s) => s.has('shelf')), rain = useSel((s) => s.today.weather === 'rain'), room = useMemo(() => build((k) => { front(k); walls(k); }), []), step = useMemo(() => build((k) => steps(k, big ? 2 : 1)), [big]); useEffect(() => () => discard(room), [room]); useEffect(() => () => discard(step), [step]);
  const wall = mat('plaster', { tint: 0xd2bd94 }), wood = mat('beam', { env: 0.6 }), sky = useMemo(() => { const m = skyTex().clone(); m.wrapS = THREE.RepeatWrapping; m.repeat.x = 2; m.needsUpdate = true; return new THREE.MeshBasicMaterial({ map: m, fog: false, side: THREE.BackSide }); }, []); useEffect(() => () => { sky.map!.dispose(); sky.dispose(); }, [sky]);
  useFrame(() => { const w = air.rain * 0.7, c = ([0, 1, 2] as const).map((i) => mixHour((h) => h.street[i]) * 0.7), a = (c[0]! + c[1]! + c[2]!) / 3; sky.color.setRGB(c[0]! + (a * 0.5 - c[0]!) * w, c[1]! + (a * 0.58 - c[1]!) * w, c[2]! + (a * 0.7 - c[2]!) * w); });
  const at = (p: P3) => p as [number, number, number];
  return (
    <group position={at(SALE)}>
      <mesh material={sky} position={[0, 62, -60]} rotation-y={Math.PI}><cylinderGeometry args={[230, 230, 280, 48, 1, true]} /></mesh>
      <Fuse>
        <Slab s={[48, 0.6, 26]} p={[2, -0.3, 0]} m={mat('tatami')} per={18} /><Slab s={[48, 4, 0.8]} p={[2, -2, -13]} m={wood} /><Slab s={[48, 0.3, 14]} p={[2, F - 0.15, -20]} m={mat('earth')} />
        {[-22.3, 26.3].map((x) => <Slab key={x} s={[0.5, 25, 42]} p={[x, 8, -6]} m={wall} />)}<Slab s={[50, 0.6, 44]} p={[2, 20.6, -6]} m={mat('floor', { tint: 0x9a8a80 })} />{[-20, -10, 0, 10].map((z) => <Slab key={z} s={[49, 1.6, 1.4]} p={[2, 19.2, z]} m={wood} cast={false} />)}
        <mesh material={skin(0x8a8175)} position={[0, F - 0.4, -70]} rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[260, 88]} /></mesh>
        {[-54, 0, 54].map((x, i) => <group key={x} position={[x, F - 0.4, -82]}><House x={0} v={i + 1} open={false} noren={([['京扇', '#7c2b24', '#f0dfbf'], ['白生地', '#e7dcc4', '#1f2a44'], ['筆墨', '#3c3a2e', '#e6dcc6']] as const)[i]!} /></group>)}
      </Fuse>
      <primitive object={room} /><primitive object={step} />
      <Lamp p={[-1.5, 13.4, -1]} kind="chochin" power={0.9} /><Lamp p={[13.6, 13.4, -8]} kind="chochin" power={0.9} /><Lamp p={[-19.2, 0.1, -3]} power={0.7} light={false} />
      <pointLight position={[-4, 9.5, 9]} color={0xffe6c8} intensity={330} distance={40} decay={2} />
      <Glow />{rain && <group position={[0, 0, 12]}><Rain /></group>}
    </group>
  );
}
