/** 宵山の細部。鉾の縄がらみと房と囃子方、旧家の座敷の襖・幔幕・燭台・檜扇 */
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { settings } from '../settings';
import { faceGeo, headGeo } from './doll';
import { faceOf, cut, wear } from './Block';
import { Kit, build, discard, tate, type P2 } from './kit';
import type { P3 } from './places';
import { skin } from './Town';
import { board, canvasTex } from './textures';
import { makeFolk } from './folk';

const GOLD = new THREE.MeshStandardMaterial({ color: 0xd9a441, metalness: 0.85, roughness: 0.36, emissive: 0x5a3608, emissiveIntensity: 0.35 }), FLAME = new THREE.MeshStandardMaterial({ color: 0xffe6b0, emissive: 0xffa040, emissiveIntensity: 4 });
const ROPE = () => skin(0xc9ad70, 0.95), WOOD = () => skin(0x6a4a30, 0.7), RED = () => skin(0xa3271c, 0.6), VERM = () => skin(0x8e2419, 0.45);
/** 房。結び目と、裾の広がる糸 */
const tassel = (k: Kit, p: P3, m: THREE.Material, s = 1) => k.at(p, [0, 0, 0], s, () => { k.bar(m, [0, 1.6, 0], [0, 0, 0], 0.1, 5); k.ball(GOLD, 0.32, [0, 0, 0], 1, undefined, 8); k.turn(m, [[0.24, -0.2], [0.42, -0.5], [0.36, -0.8], [0.55, -3], [0, -3.02]], undefined, undefined, 1, 12); });
function hoko(k: Kit) {
  // 縄がらみ。釘を使わず、荒縄で櫓を締める
  for (const x of [-12.6, 12.6]) for (const z of [-8, 8]) { k.box(WOOD(), [1.5, 15, 1.5], [x, 9.6, z]); for (let i = 0; i < 13; i++) k.box(ROPE(), [1.86, 0.3, 1.86], [x, 4 + i * 0.36, z], [0, 0, (i % 2 ? 1 : -1) * 0.03]); for (let i = 0; i < 9; i++) k.box(ROPE(), [1.86, 0.3, 1.86], [x, 11 + i * 0.36, z], [0, 0, (i % 2 ? 1 : -1) * 0.03]); }
  for (const z of [-8, 8]) { k.bar(WOOD(), [-12.6, 4, z], [12.6, 13, z], 0.6, 8); k.bar(WOOD(), [-12.6, 13, z], [12.6, 4, z], 0.6, 8); for (let i = -4; i <= 4; i++) k.bar(ROPE(), [i * 0.35 - 1, 7.4, z + 0.7], [i * 0.35 + 1, 9.6, z + 0.7], 0.14, 5); } for (const x of [-12.6, 12.6]) for (const y of [4.4, 12.4]) k.box(WOOD(), [1.1, 1.1, 18], [x, y, 0]);
  // 車輪の金具
  for (const x of [-11, 11]) for (const z of [-13.4, 13.4]) for (let i = 0; i < 7; i++) { const a = i * 0.898; k.box(GOLD, [2.2, 0.5, 0.24], [x + Math.cos(a) * 8.4, 9.6 + Math.sin(a) * 8.4, z], [0, 0, a + Math.PI / 2]); }
  // 裾幕、水引、欄縁の飾り金具
  const suso = skin(0xffffff, 0.9, mizuhiki(), 0.8); for (const z of [-10.7, 10.7]) k.face(suso, 28, 3.6, [0, 34.6, z], [0, z > 0 ? 0 : Math.PI, 0]); for (const x of [-13.8, 13.8]) k.face(suso, 21.4, 3.6, [x, 34.6, 0], [0, x > 0 ? Math.PI / 2 : -Math.PI / 2, 0]);
  for (let i = -6; i <= 6; i++) for (const z of [-12.3, 12.3]) k.box(GOLD, [1.3, 1.1, 0.2], [i * 2.3, 37.5, z]); for (let i = -5; i <= 5; i++) for (const x of [-15.3, 15.3]) k.box(GOLD, [0.2, 1.1, 1.3], [x, 37.5, i * 2.2]);
  for (const z of [-11, 11]) { for (let i = -2; i <= 2; i++) tassel(k, [i * 6, 35.4, z], RED(), 1.2); k.box(GOLD, [27.6, 0.4, 0.3], [0, 17.7, z * 0.97]); } for (const z of [-9, -4.5, 4.5, 9]) tassel(k, [-14.2, 35.4, z], RED(), 1.2); k.box(GOLD, [0.3, 0.4, 21], [-13.7, 17.7, 0]);
  // 囃子の座の高欄と、鉦を吊る紐
  for (const z of [-11.4, 11.4]) { for (const y of [40, 41.6]) k.box(VERM(), [29, 0.34, 0.34], [0, y, z]); for (let i = -4; i <= 4; i++) k.box(VERM(), [0.3, 3.2, 0.3], [i * 3.4, 40, z]); for (let i = -3; i <= 3; i++) { k.bar(RED(), [i * 3.6, 56, z * 0.92], [i * 3.6, 45.6, z * 0.98], 0.07, 4); k.rod(GOLD, 0.62, 0.62, 0.3, [i * 3.6, 45.2, z * 0.98], [Math.PI / 2, 0, 0], 14); tassel(k, [i * 3.6 + 1.7, 55, z * 0.98], skin(0x5a3a86, 0.6), 0.9); } }
  // 屋根の破風と軒
  for (const x of [-18.8, 18.8]) for (const s of [-1, 1]) k.box(GOLD, [0.3, 1, 16.4], [x, 60, s * 6.6], [s * 0.5, 0, 0]); for (const s of [-1, 1]) for (let i = 0; i < 13; i++) k.box(VERM(), [0.5, 0.6, 14], [-16.8 + i * 2.8, 59.4, s * 6.6], [s * 0.5, 0, 0]);
  // 会所の二階から渡す橋
  k.box(WOOD(), [5, 0.5, 18], [2, 38.6, -20.5]); for (const x of [-0.3, 4.3]) { for (const y of [40.4, 41.8]) k.bar(WOOD(), [x, y, -12], [x, y, -29], 0.2, 6); for (let z = -12; z >= -29; z -= 3.4) k.bar(WOOD(), [x, 38.6, z], [x, 42, z], 0.2, 6); }
  // 曳き綱は、輪にして櫓の前に掛けてある
  for (const z of [-4.4, 4.4]) { k.bar(WOOD(), [-13, 12.4, z], [-15.2, 12.9, z], 0.3, 6); for (let i = 0; i < 6; i++) k.at([-14 - (i % 3) * 0.4, 9.2 + Math.sin(i * 2) * 0.2, z], [0, Math.PI / 2, 0], [0.8, 1.15, 1], () => k.ring(ROPE(), 2.7 - (i % 2) * 0.35, 0.3, undefined, undefined, undefined, 28)); }
  // 囃子方。揃いの浴衣に、鉢巻き
  const yu = wear('hayashi', '#e9e4d6', '#23477f', 2), hair = skin(0x1c1310, 0.42), body: P2[] = [[0, 0], [2.4, 0], [2.5, 0.5], [1.9, 1.7], [1.7, 3.2], [1.4, 3.9], [0.7, 4.4]];
  for (const z of [-1, 1]) for (let i = 0; i < 6; i++) k.at([-10.8 + i * 4.3, 38.8, z * 9.4], [0, z > 0 ? 0 : Math.PI, 0], 0.66, () => { k.turn(yu, body, undefined, undefined, [1.1, 1, 0.9], 16); k.turn(skin(0x23365e, 0.7), [[1.78, 1.9], [1.9, 2], [1.86, 2.5], [1.74, 2.6]], undefined, undefined, [1.1, 1, 0.9], 16); for (const s of [-1, 1]) { k.line(yu, [[s * 1.3, 3.7, 0.2], [s * 1.9, 2.7, 0.9], [s * 0.9, 3 + (i % 3) * 0.3, 2]], 0.44, 8, 7); k.ball(skin(0xe6c4a2, 0.65), 0.34, [s * 0.8, 3.1 + (i % 3) * 0.3, 2.2], 1, undefined, 7); } if (i % 3 === 1) k.bar(skin(0xb98a50), [-0.6, 3.7, 2.4], [2.6, 3.9, 2], 0.12, 5); else k.bar(skin(0xb98a50), [0.7, 3.2, 2.3], [0.9, 5, 3.2], 0.07, 4);
    k.at([0, 6.2, 0.1], [0, (i - 2.5) * 0.12, 0], 0.96, () => { k.add(headGeo(0, 22, 14), skin(0xe6c4a2, 0.6)); k.add(faceGeo(0, 16, 14), faceOf(3)); k.add(cut([[0, 0.78], [0.8, 0.95], [1.3, 1.5], [2.2, 2], [3.15, 2.1]], 0.04), hair); k.ring(skin(0xe9e4d6), 2.24, 0.18, [0, 0.8, 0], [Math.PI / 2 - 0.12, 0, 0], undefined, 24); }); });
}
let miz: THREE.Texture | null = null;
const mizuhiki = () => (miz ??= canvasTex(board(1024, 128, (g) => { g.fillStyle = '#23365e'; g.fillRect(0, 0, 1024, 128); g.strokeStyle = '#d9b45a'; g.lineWidth = 7; for (const y of [8, 120]) { g.beginPath(); g.moveTo(0, y); g.lineTo(1024, y); g.stroke(); } for (let i = 0; i < 16; i++) { const x = 32 + i * 64; g.lineWidth = 4; for (let r = 8; r < 32; r += 8) { g.beginPath(); g.arc(x, 78, r, Math.PI, 0); g.stroke(); } g.fillStyle = i % 2 ? '#c2413a' : '#e9dfc4'; g.beginPath(); g.ellipse(x + 32, 44, 18, 10, 0, 0, 7); g.fill(); } })));
export function HokoTrim() { const g = useMemo(() => build(hoko, false), []); useEffect(() => () => discard(g), [g]); return <primitive object={g} />; }

/** 座敷の設え。+z が通り、床は 3.9 */
function parlour(k: Kit) {
  const f = 3.92, black = skin(0x17120f, 0.35), beam = skin(0x5a3b26, 0.65), paper = skin(0xffffff, 0.8, fusumaTex(), 0.8), heri = skin(0x23302a, 0.9), bamboo = skin(0xa98f4f, 0.5);
  // 襖と欄間、長押、竿縁天井
  for (let i = 0; i < 6; i++) { const x = -21.5 + i * 8.6, z = -25.5 + (i % 2) * 0.24; k.face(paper, 8.5, 13.2, [x, f + 6.7, z]); for (const s of [-1, 1]) k.box(black, [0.22, 13.4, 0.2], [x + s * 4.24, f + 6.7, z]); for (const y of [0.1, 13.3]) k.box(black, [8.6, 0.22, 0.2], [x, f + y, z]); k.rod(GOLD, 0.36, 0.36, 0.12, [x + (i % 2 ? -3.4 : 3.4), f + 5.8, z + 0.05], [Math.PI / 2, 0, 0], 18); }
  k.box(beam, [52, 0.9, 0.7], [0, f + 13.9, -25.3]); for (const s of [-1, 1]) { k.box(beam, [0.5, 0.9, 25], [s * 25.6, f + 13.9, -13]); k.box(beam, [0.9, 17, 0.9], [s * 25.4, 12.2, -25.2]); } for (let x = -25; x < 25.5; x += 0.75) k.box(beam, [0.18, 2.2, 0.18], [x, f + 15.4, -25.4]); for (let x = -22; x <= 22; x += 5.5) k.box(beam, [0.4, 0.34, 26], [x, 20.2, -13]);
  for (const x of [-17.3, 0, 17.3]) k.box(heri, [0.5, 0.03, 25], [x, f + 0.01, -13]); for (const z of [-1, -13, -25]) k.box(heri, [52, 0.03, 0.5], [0, f + 0.012, z]);
  // 定紋を染めた幔幕。左右を絞って掛ける
  k.at([0, 0, 0.9], [0, 0, 0], 1, () => { const g = new THREE.PlaneGeometry(50, 3.8, 90, 6), a = g.attributes.position!; for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), t = (1.9 - y) / 3.8, d = Math.abs((((x + 25) / 12.5) % 1) - 0.5) * 2; a.setY(i, y + t * 1.7 * d ** 5); a.setZ(i, 0.18 * Math.sin(x * 2.4) * t); } g.computeVertexNormals(); k.add(g, skin(0xffffff, 0.9, makuTex(), 0.8), [0, 17.9, 0]); k.rod(bamboo, 0.16, 0.16, 51, [0, 19.8, 0], [0, 0, Math.PI / 2], 8); for (const x of [-25, -12.5, 0, 12.5, 25]) tassel(k, [x, 18.4, 0.3], skin(0x7a2a5a, 0.6), 0.75); });
  // 結界の青竹
  for (let x = -24; x <= 24; x += 8) k.rod(bamboo, 0.24, 0.24, 2, [x, f + 1, -1.8], undefined, 10); for (const y of [0.9, 1.8]) k.rod(bamboo, 0.2, 0.2, 49, [0, f + y, -1.8], [0, 0, Math.PI / 2], 10);
  // 燭台
  for (const x of [16.5]) k.at([x, f, -10.5], [0, 0, 0], 1, () => { k.turn(black, [[0, 0], [1.3, 0], [1.3, 0.2], [0.4, 0.5], [0.16, 1.2], [0.24, 3.4], [0.14, 3.7], [0.14, 6.2], [0.7, 6.5], [0.74, 6.62], [0.1, 6.6]], undefined, undefined, 1, 22); k.rod(RED(), 0.16, 0.24, 1.6, [0, 7.4, 0], undefined, 12); k.ball(FLAME, 0.17, [0, 8.5, 0], [1, 2.1, 1], undefined, 8); });
  // 檜扇。扇のように開く葉と、斑のある橙の花。祇園祭の花
  k.at([21, f + 0.1, -13], [0, -0.3, 0], 1, () => { k.box(black, [4.4, 0.3, 3.4], [0, 0.6, 0]); for (const x of [-1.8, 1.8]) k.box(black, [0.3, 0.6, 3], [x, 0.3, 0]); k.turn(skin(0x3a4a42, 0.4), [[0, 0.75], [0.8, 0.78], [1.3, 1.6], [1.1, 2.6], [0.6, 3.2], [1, 3.8]], undefined, undefined, 1, 22); const leaf = new THREE.PlaneGeometry(0.62, 1, 1, 8), a = leaf.attributes.position!; for (let i = 0; i < a.count; i++) { const t = a.getY(i) + 0.5; a.setX(i, a.getX(i) * Math.sin(Math.PI * (0.12 + 0.86 * t)) ** 0.6); a.setZ(i, -0.12 * t * t); a.setY(i, t); } leaf.computeVertexNormals(); const g1 = skin(0x4a7a45, 0.6), g2 = skin(0x5f8f56, 0.6); [[0, 3.6, 0, 1], [-1, 4.4, 0.4, 0.8], [1.2, 4.6, -0.2, 0.85], [0.2, 6.2, 0.1, 0.8]].forEach(([x, y, z, s], j) => { for (let i = -3; i <= 3; i++) for (const b of [0, Math.PI]) k.add(leaf, i % 2 ? g1 : g2, [x!, y!, z! + 0.02 * i], [0, b, (b ? 1 : -1) * i * 0.27 + (j - 1) * 0.1], [s!, (4.4 - Math.abs(i) * 0.35) * s!, 1]); });
    for (const [x, y, z] of [[-0.6, 9.4, 0.5], [0.7, 10.4, 0.3], [1.7, 8.8, 0.4], [-1.7, 8.4, 0.6], [0.1, 8.2, 0.9]] as const) { k.bar(g1, [x * 0.3, 5, 0], [x, y, z], 0.07, 4); for (let i = 0; i < 6; i++) { const q = i * 1.047; k.ball(skin(0xe0762a, 0.6), 0.36, [x + Math.cos(q) * 0.36, y + Math.sin(q) * 0.36, z + 0.1], [1, 0.42, 0.24], [0, 0, q], 8); } k.ball(skin(0x8c2a1e), 0.12, [x, y, z + 0.18], 1, undefined, 6); } });
  // 香炉と、敷物の縁
  k.at([0, f + 0.2, -9.4], [0, 0, 0], 1, () => { k.box(black, [2.6, 0.2, 1.8], [0, 0.4, 0]); for (const x of [-1, 1]) k.box(black, [0.2, 0.4, 1.4], [x, 0.2, 0]); k.turn(skin(0x6f8f86, 0.25), [[0, 0.5], [0.4, 0.5], [0.66, 0.9], [0.6, 1.3], [0.68, 1.36], [0.5, 1.36]], undefined, undefined, 1, 20); k.turn(GOLD, [[0.6, 1.38], [0.4, 1.62], [0, 1.74]], undefined, undefined, 1, 18); });
}
let fus: THREE.Texture | null = null, mak: THREE.Texture | null = null;
const fusumaTex = () => (fus ??= canvasTex(board(512, 800, (g) => { g.fillStyle = '#e6dcc4'; g.fillRect(0, 0, 512, 800); const k = g.createLinearGradient(0, 0, 0, 800); k.addColorStop(0, 'rgba(180,150,80,.35)'); k.addColorStop(0.4, 'rgba(180,150,80,0)'); k.addColorStop(1, 'rgba(120,140,140,.3)'); g.fillStyle = k; g.fillRect(0, 0, 512, 800); g.fillStyle = 'rgba(196,164,96,.55)'; for (let j = 0; j < 9; j++) for (let i = 0; i < 5; i++) { const x = 60 + i * 100 + (j % 2) * 50, y = 60 + j * 88; for (const [dx, dy, r] of [[0, -12, 9], [-13, 2, 8], [13, 2, 8]] as const) { g.beginPath(); g.ellipse(x + dx, y + dy, r, r * 1.3, dx * 0.05, 0, 7); g.fill(); } } g.strokeStyle = 'rgba(60,70,80,.35)'; g.lineWidth = 2; for (let q = 0; q < 5; q++) { g.beginPath(); g.moveTo(0, 640 + q * 26); for (let x = 0; x <= 512; x += 16) g.lineTo(x, 640 + q * 26 + 7 * Math.sin(x * 0.0245 * 2 + q)); g.stroke(); } })));
const makuTex = () => (mak ??= canvasTex(board(2048, 160, (g) => { g.fillStyle = '#4b2350'; g.fillRect(0, 0, 2048, 160); g.fillStyle = 'rgba(255,255,255,.08)'; for (let y = 0; y < 160; y += 4) g.fillRect(0, y, 2048, 1); for (let i = 0; i < 4; i++) { const x = 256 + i * 512; g.fillStyle = '#efe6d2'; g.beginPath(); g.arc(x, 78, 54, 0, 7); g.fill(); g.fillStyle = '#4b2350'; g.beginPath(); g.arc(x, 78, 46, 0, 7); g.fill(); tate(g, '松', x, 80, 66, '#efe6d2', 800); } })));
/** 屏風の脇で客を迎える、徳次郎とふさ */
function Hosts() {
  const pair = useMemo(() => [makeFolk('tokujiro'), makeFolk('fusa')], []); useEffect(() => () => pair.forEach((d) => d.dispose()), [pair]); useEffect(() => { pair.forEach((d) => { d.mood('glad'); d.root.traverse((o) => { o.castShadow = false; }); }); }, [pair]);
  useFrame(({ clock }) => { const t = settings().motion ? clock.elapsedTime : 0; pair.forEach((d, i) => { const b = i ? 0.02 * Math.sin(t * 0.9) : 0.34 * Math.max(0, Math.sin(t * 0.55)) ** 6; d.root.rotation.x = b; d.head.rotation.x = b * 0.8; d.head.rotation.y = 0.1 * Math.sin(t * 0.3 + i); }); });
  return <group>{pair.map((d, i) => <group key={i} position={[i ? -16.2 : -21.4, 3.95, i ? -8.4 : -6.6]} rotation-y={i ? 0.24 : 0.42} scale={0.8}><primitive object={d.root} /></group>)}</group>;
}
export function ParlourTrim({ own }: { own: boolean }) { const g = useMemo(() => build(parlour, false), []); useEffect(() => () => discard(g), [g]); return <><primitive object={g} />{own && <Hosts />}</>; }
