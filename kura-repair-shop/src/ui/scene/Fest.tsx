/** 宵山の座敷の細部。襖・欄間・幔幕・燭台・檜扇と、客を迎える二人 */
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { settings } from '../settings';
import { Kit, build, discard, tate } from './kit';
import type { P3 } from './places';
import { skin } from './Town';
import { board, canvasTex } from './textures';
import { coarse } from './doll';
import { makeFolk } from './folk';

export const GOLD = new THREE.MeshStandardMaterial({ color: 0xd9a441, metalness: 0.85, roughness: 0.36, emissive: 0x5a3608, emissiveIntensity: 0.35 }), FLAME = new THREE.MeshStandardMaterial({ color: 0xffe6b0, emissive: 0xffa040, emissiveIntensity: 4 });
const RED = () => skin(0xa3271c, 0.6);
/** 房。結び目と、裾の広がる糸 */
export const tassel = (k: Kit, p: P3, m: THREE.Material, s = 1) => k.at(p, [0, 0, 0], s, () => { k.bar(m, [0, 1.6, 0], [0, 0, 0], 0.1, 5); k.ball(GOLD, 0.32, [0, 0, 0], 1, undefined, 8); k.turn(m, [[0.24, -0.2], [0.42, -0.5], [0.36, -0.8], [0.55, -3], [0, -3.02]], undefined, undefined, 1, 12); });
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
  const pair = useMemo(() => coarse(0.5, () => [makeFolk('tokujiro'), makeFolk('fusa')]), []); useEffect(() => () => pair.forEach((d) => d.dispose()), [pair]); useEffect(() => { pair.forEach((d) => { d.mood('glad'); d.root.traverse((o) => { o.castShadow = false; }); }); }, [pair]);
  useFrame(({ clock }) => { const t = settings().motion ? clock.elapsedTime : 0; pair.forEach((d, i) => { const b = i ? 0.02 * Math.sin(t * 0.9) : 0.34 * Math.max(0, Math.sin(t * 0.55)) ** 6; d.root.rotation.x = b; d.head.rotation.x = b * 0.8; d.head.rotation.y = 0.1 * Math.sin(t * 0.3 + i); }); });
  return <group>{pair.map((d, i) => <group key={i} position={[i ? -16.2 : -21.4, 3.95, i ? -8.4 : -6.6]} rotation-y={i ? 0.24 : 0.42} scale={0.8}><primitive object={d.root} /></group>)}</group>;
}
export function ParlourTrim({ own }: { own: boolean }) { const g = useMemo(() => build(parlour, false), []); useEffect(() => () => discard(g), [g]); return <><primitive object={g} />{own && <Hosts />}</>; }
