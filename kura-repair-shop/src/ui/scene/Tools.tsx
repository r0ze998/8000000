/** 手道具の模型。使う先端を原点に置き、柄は上（+y）へ伸ばす。同じ刷毛・筆・砥でも、工程に合う実物へ持ち替える */
import { useFrame } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { FinishId, StepId, ToolId } from '../../engine';
import { hand } from './hand';
import { lookOf, type Look } from './look';
import { LINE_COLOR } from './itemMaterial';
import { FONT, build, discard, roll, sheet, stuff, tate, type Kit } from './kit';
import { mat } from './Room';
import { board, canvasTex } from './textures';

const flesh = new Map<string, THREE.Material>();
const std = (k: string, make: () => THREE.Material) => { let m = flesh.get(k); if (!m) flesh.set(k, (m = make())); return m; };
export const lacquer = (c: number) => std(`l${c}`, () => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.05 }));
const BRASS = () => stuff(0xb98d45, 0.3, { metal: 1 }), COPPER = () => stuff(0xa8623c, 0.35, { metal: 1 }), WOOD = (t = 0xc99a68) => mat('kiri', { tint: t }), HEMP = () => stuff(0xcdb68a, 0.95), THREAD = (c: number) => stuff(c, 0.7);
/** 豆絞りの布巾。拭いた汚れが移る */
export const ragMat = () => std('rag', () => { const m = mat('silk', { rough: 0.95 }).clone(); m.map = canvasTex(board(512, 512, (g) => {
  g.fillStyle = '#fff'; g.fillRect(0, 0, 512, 512); g.fillStyle = '#28406b'; const r = roll(5); for (let y = 0; y < 9; y++) for (let x = 0; x < 11; x++) { g.beginPath(); g.ellipse(46 * x + 26, 56 * y + 32, 12 + r() * 3, 12 + r() * 3, r() * 3, 0, 7); g.fill(); g.save(); g.globalAlpha = 0.35; g.lineWidth = 3; g.strokeStyle = '#28406b'; g.stroke(); g.restore(); }
  g.strokeStyle = 'rgba(40,50,80,.10)'; for (let i = 0; i < 512; i += 4) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 512); g.moveTo(0, i); g.lineTo(512, i); g.stroke(); }
}), true, THREE.RepeatWrapping); m.side = THREE.DoubleSide; return m; }) as THREE.MeshStandardMaterial;
/** 漆を含んだ穂先。含みが減ると、艶が引いて毛の色が戻る */
export const tipMat = () => std('tipw', () => new THREE.MeshPhysicalMaterial({ color: 0x140604, roughness: 0.12, clearcoat: 1 })) as THREE.MeshPhysicalMaterial;
/** 金・銀・朱の粉 */
export const powderMat = (f: FinishId) => std(`p${f}`, () => new THREE.MeshStandardMaterial({ color: LINE_COLOR[f] ?? 0xf0b445, metalness: f === 'red' ? 0 : 1, roughness: 0.42 }));

/* ---- 毛 ---- */
interface Fur { /** 植わる幅と奥行き */ w: number; d: number; h: number; /** 束の数（横・縦）と、一束の毛 */ nx: number; nz: number; each: number; color: number; thick?: number; /** 毛先の開き */ flare?: number; /** 毛先の乱れ */ rough?: number }
/** 束ごとに穴へ植えた毛。毛先はわずかに乱れ、色も一本ずつ違う */
function Hairs({ w, d, h, nx, nz, each, color, thick = 0.009, flare = 0.14, rough = 0.03 }: Fur) {
  const ref = useRef<THREE.InstancedMesh>(null), n = nx * nz * each, g = useMemo(() => { const c = new THREE.ConeGeometry(thick * 1.1, h, 3, 1, true); c.rotateX(Math.PI); c.translate(0, -h / 2, 0); return c; }, [h, thick]);
  useLayoutEffect(() => {
    const o = new THREE.Object3D(), c = new THREE.Color(), r = roll(nx * 31 + each), base = Math.min(w / nx, d / nz) * 0.3; let i = 0;
    for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) { const u = nx > 1 ? a / (nx - 1) - 0.5 : 0, v = nz > 1 ? b / (nz - 1) - 0.5 : 0, lean = (r() - 0.5) * 0.05; for (let e = 0; e < each; e++) { const q = r() * 6.283, s = Math.sqrt(r()) * base; o.position.set(u * w + Math.cos(q) * s, h, v * d + Math.sin(q) * s); o.rotation.set(-v * flare - Math.sin(q) * s * 1.6 + (r() - 0.5) * rough, 0, u * flare + Math.cos(q) * s * 1.6 + lean + (r() - 0.5) * rough); o.scale.set(1, 1 - r() * 0.07, 1); o.updateMatrix(); ref.current!.setMatrixAt(i, o.matrix); ref.current!.setColorAt(i++, c.set(color).multiplyScalar(0.6 + 0.8 * r())); } }
    ref.current!.instanceMatrix.needsUpdate = true; ref.current!.instanceColor!.needsUpdate = true; ref.current!.computeBoundingSphere();
  }, [w, d, h, nx, nz, each, color, flare, rough]);
  useEffect(() => () => g.dispose(), [g]);
  // 影は、束をまとめた一つの箱に落とさせる
  return <><instancedMesh ref={ref} args={[g, undefined, n]}><meshStandardMaterial roughness={0.62} /></instancedMesh><mesh position-y={h * 0.54} material={std('veil', () => new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }))} castShadow raycast={() => undefined}><boxGeometry args={[w * (1 + flare * 0.3), h * 0.9, d * 1.1]} /></mesh></>;
}
/** 毛先は品に留まり、柄が先に行く。動かすと反対へしなり、押すと縮む */
function Supple({ h, soft, live, tip, children }: { h: number; /** しなりやすさ */ soft: number; live: boolean; tip: React.ReactNode; children: React.ReactNode }) {
  const hair = useRef<THREE.Group>(null), body = useRef<THREE.Group>(null), s = useMemo(() => ({ was: new THREE.Vector3(), now: new THREE.Vector3(), q: new THREE.Quaternion(), x: 0, z: 0, p: 0, seen: false }), []);
  useFrame((_, dt) => {
    if (!live) return; const g = body.current!.parent!; g.getWorldPosition(s.now); if (!s.seen || !hand.using) { s.was.copy(s.now); s.seen = hand.using; }
    const v = s.was.sub(s.now).applyQuaternion(g.getWorldQuaternion(s.q).invert()).multiplyScalar(0.05 / Math.max(dt, 0.004)), k = 1 - Math.exp(-dt * 14), top = h * soft, cap = (n: number) => top * Math.tanh(n / top); s.x += (cap(v.x) - s.x) * k; s.z += (cap(v.z) - s.z) * k; s.p += ((hand.press ? 0.16 : 0) - s.p) * k; s.was.copy(s.now);
    // 先（y=0）で x だけずれ、根元（y=h）では動かない
    hair.current!.matrix.set(1 + s.p * 0.5, -s.x / h, 0, s.x, 0, 1 - s.p, 0, 0, 0, -s.z / h, 1 + s.p * 0.5, s.z, 0, 0, 0, 1); hair.current!.matrixWorldNeedsUpdate = true; body.current!.position.y = -s.p * h;
  });
  return <><group ref={hair} matrixAutoUpdate={false}>{tip}</group><group ref={body}>{children}</group></>;
}
/** 動かない部分は、一度だけ組む */
function Body({ make, id }: { make: (k: Kit) => void; id: string }) { const g = useMemo(() => build(make), [id]); useEffect(() => () => discard(g), [g]); return <primitive object={g} />; } // eslint-disable-line react-hooks/exhaustive-deps

/* ---- 部品 ---- */
/** 角を落とした板。長い辺に沿って木目が走る */
export function plank(w: number, h: number, d: number, c = 0.03, per = 5): THREE.BufferGeometry {
  const y = h / 2, z = d / 2, s = new THREE.Shape(); s.moveTo(-z + c, -y); s.lineTo(z - c, -y); s.lineTo(z, -y + c); s.lineTo(z, y - c); s.lineTo(z - c, y); s.lineTo(-z + c, y); s.lineTo(-z, y - c); s.lineTo(-z, -y + c); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false }), uv = g.attributes.uv as THREE.BufferAttribute; g.translate(0, 0, -w / 2); g.rotateY(Math.PI / 2); for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / per + w * 0.31 + d * 0.17, uv.getY(i) / per + d * 0.53); return g;
}
const wound = (k: Kit, m: THREE.Material, r: number, y: number, n: number, t = 0.006) => { for (let i = 0; i < n; i++) k.ring(m, r, t, [0, y + i * t * 1.7, 0], [Math.PI / 2, 0, 0], undefined, 14); };
/** 柄に回した細い札。字は焼き印か、金の沈み彫り */
const brand = (k: Kit, key: string, text: string, ink: string, ground: string, r: number, y: number, h: number) => k.add(new THREE.CylinderGeometry(r, r, h, 8, 1, true, -0.55, 1.1), sheet(`brand/${key}`, 48, 256, (g) => { g.fillStyle = ground; g.fillRect(0, 0, 48, 256); tate(g, text, 24, 128, Math.min(34, 220 / text.length), ink, 700, 1.05); }, 0.5), [0, y, 0]);
const GRIP = [[0.04, 0], [0.05, 0.02], [0.062, 0.1], [0.072, 0.3], [0.066, 0.5], [0.05, 0.78], [0.052, 0.96], [0.063, 1.12], [0.055, 1.22], [0.03, 1.26], [0, 1.27]] as const;

/** 埃を払う馬毛の刷毛。買い替えると、柄が拭き漆になり、口金が付く */
function duster(k: Kit, fine: boolean) {
  const w = fine ? WOOD(0x8a4a2c) : WOOD(); k.add(plank(0.5, 0.17, 0.19, 0.03, 3), w, [0, 0.41, 0]); k.add(plank(0.485, 0.03, 0.175, 0.008, 3), WOOD(0xe0bb8c), [0, 0.325, 0]); k.turn(w, GRIP, [0, 0.49, 0], undefined, 1, 20);
  wound(k, COPPER(), 0.064, 0.52, 5, 0.007); for (const x of [-0.2, 0.2]) for (const s of [-1, 1]) k.ball(BRASS(), 0.012, [x, 0.41, s * 0.096], [1, 1, 0.5]); for (const s of [-1, 1]) k.bar(COPPER(), [-0.2, 0.41, s * 0.0965], [0.2, 0.41, s * 0.0965], 0.004, 4);
  if (fine) { for (const x of [-0.246, 0.246]) k.box(BRASS(), [0.012, 0.176, 0.196], [x, 0.41, 0]); k.ring(BRASS(), 0.054, 0.009, [0, 1.3, 0], [Math.PI / 2, 0, 0]); }
  k.ring(stuff(0x2a1a10, 0.9), 0.02, 0.006, [0, 1.64, 0.052]); k.line(HEMP(), [[0, 1.64, 0.05], [0.05, 1.78, 0.09], [0.02, 1.95, 0.05], [-0.05, 1.79, 0], [0, 1.64, -0.05]], 0.011, 28, 5);
  brand(k, 'uma', fine ? '上毛' : '蔵', '#2a130a', fine ? '#7a4026' : '#c08f5e', 0.0735, 0.8, 0.26);
}
/** 撫で刷毛。柄はなく、薄い板に毛を綴じる */
function smoother(k: Kit) {
  k.add(plank(1, 0.34, 0.06, 0.02, 3), WOOD(0xd9b27c), [0, 0.5, 0]); k.add(plank(1.01, 0.06, 0.085, 0.02, 3), WOOD(0x9a6a40), [0, 0.68, 0]); for (const s of [-1, 1]) { for (const y of [0.37, 0.43]) k.bar(THREAD(0xeee6d2), [-0.48, y, s * 0.033], [0.48, y, s * 0.033], 0.004, 4); for (let i = 0; i < 24; i++) k.bar(THREAD(0xeee6d2), [-0.47 + i * 0.041, 0.35, s * 0.033], [-0.45 + i * 0.041, 0.45, s * 0.033], 0.004, 4); }
  k.face(sheet('brand/nade', 96, 64, (g) => { g.fillStyle = '#d3a972'; g.fillRect(0, 0, 96, 64); g.strokeStyle = '#3a1a0c'; g.lineWidth = 3; g.strokeRect(22, 6, 52, 52); tate(g, '京', 48, 33, 38, '#3a1a0c'); }), 0.18, 0.12, [0.33, 0.56, 0.0305]);
}
/** 棕櫚の刷毛。錆を起こす固い毛を、銅の針金で束ねる */
function palm(k: Kit) {
  k.turn(stuff(0x5a3a22, 1), [[0.17, 0.3], [0.2, 0.36], [0.16, 0.5], [0.09, 0.62], [0.07, 0.68]], undefined, undefined, [1, 1, 0.6], 20); for (const [y, r] of [[0.4, 0.195], [0.5, 0.165], [0.6, 0.11]] as const) k.at([0, y, 0], [0, 0, 0], [1, 1, 0.6], () => wound(k, COPPER(), r, 0, 3, 0.008));
  k.rod(stuff(0xb58c4c, 0.45), 0.055, 0.05, 0.95, [0, 1.12, 0], undefined, 14); for (const y of [0.86, 1.22, 1.5]) k.ring(stuff(0x8f6a36, 0.6), 0.055, 0.009, [0, y, 0], [Math.PI / 2, 0, 0]); k.line(HEMP(), [[0.05, 1.54, 0], [0.09, 1.7, 0.03], [0, 1.8, 0], [-0.09, 1.7, -0.03], [-0.05, 1.54, 0]], 0.011, 24, 5);
}
/** 面相筆。竹の軸に、穂を絹糸で巻き締める */
function menso(k: Kit, fine: boolean) {
  const shaft = fine ? lacquer(0x5c130d) : lacquer(0x2a100a); k.turn(stuff(0xd9bd83, 0.5), [[0.027, 0.21], [0.031, 0.235], [0.034, 0.34], [0.034, 0.36]], undefined, undefined, 1, 14); wound(k, THREAD(fine ? 0xb98d2f : 0x8c2f22), 0.031, 0.24, 7, 0.0045); wound(k, THREAD(0xe9dfc6), 0.034, 0.322, 3, 0.004);
  k.turn(shaft, [[0.034, 0.35], [0.037, 0.36], [0.037, 0.75], [0.033, 1.35], [0.022, 1.75], [0.012, 1.93], [0, 1.95]], undefined, undefined, 1, 16); for (const y of fine ? [0.38, 0.4, 1.72] : [0.38]) k.ring(BRASS(), y > 1 ? 0.0235 : 0.037, 0.004, [0, y, 0], [Math.PI / 2, 0, 0], undefined, 14);
  brand(k, `men${fine}`, fine ? '根朱替り　極細' : '面相　小', '#d8b35a', fine ? '#5c130d' : '#26100a', 0.0378, 0.7, 0.5);
}
/** 漆刷毛。人毛を檜の薄板で挟み、漆で固める。減れば板を削って毛を出す */
function urushiBrush(k: Kit) { k.add(plank(0.3, 0.9, 0.055, 0.012, 3), WOOD(0xe3c08e), [0, 0.62, 0]); k.add(plank(0.304, 0.42, 0.061, 0.012, 3), lacquer(0x1a0c09), [0, 0.86, 0]); k.add(plank(0.302, 0.03, 0.059, 0.008, 3), lacquer(0x6b1a10), [0, 0.64, 0]); for (const s of [-1, 1]) k.box(stuff(0x3a2418, 0.7), [0.27, 0.05, 0.004], [0, 0.19, s * 0.028]); k.face(sheet('brand/urushi', 64, 96, (g) => { g.fillStyle = '#dcb886'; g.fillRect(0, 0, 64, 96); tate(g, '八分', 32, 48, 36, '#3a1a0c'); }), 0.12, 0.18, [0, 0.4, 0.029]); }
/** 糊刷毛。白い山羊の毛を、杉の柄に絹糸で綴じる */
function pasteBrush(k: Kit) { k.add(plank(0.26, 0.2, 0.05, 0.012, 3), WOOD(0xb98450), [0, 0.36, 0]); for (const s of [-1, 1]) for (const y of [0.29, 0.33]) k.bar(THREAD(0xa33527), [-0.12, y, s * 0.028], [0.12, y, s * 0.028], 0.005, 4); k.turn(WOOD(0xb98450), [[0.04, 0], [0.045, 0.06], [0.034, 0.3], [0.045, 0.86], [0.03, 0.92], [0, 0.93]], [0, 0.45, 0], undefined, [1, 1, 0.6], 16); k.ring(stuff(0x3a1f10, 0.9), 0.014, 0.006, [0, 1.28, 0.026]); }
/** 仕上砥。面の真ん中がすり減り、研ぎ汁の跡が残る */
function whetstone(k: Kit) {
  const box = (y0: number, y1: number, hollow: number, wide: number) => { const g = new THREE.BoxGeometry(0.62 * wide, y1 - y0, 0.34 * wide, 22, 3, 12), p = g.attributes.position!; for (let i = 0; i < p.count; i++) { let x = p.getX(i), z = p.getZ(i); const y = p.getY(i), ex = Math.max(0, Math.abs(x) - 0.285) / 0.025, ez = Math.max(0, Math.abs(z) - 0.145) / 0.025, c = 0.006 * Math.min(1, ex * ez); x -= Math.sign(x) * c; z -= Math.sign(z) * c; p.setXYZ(i, x, y + (y > 0 ? -hollow * (Math.cos(Math.min(1, Math.abs(x) / 0.31) * Math.PI) * 0.5 + 0.5) - 0.008 * Math.min(1, ex + ez) : 0), z); } g.translate(0, (y0 + y1) / 2, 0); g.computeVertexNormals(); return g; };
  k.add(box(0.062, 0.2, 0.022, 1), sheet('stone/top', 512, 256, (g) => { g.fillStyle = '#7d8579'; g.fillRect(0, 0, 512, 256); const r = roll(8); for (let i = 0; i < 2600; i++) { g.fillStyle = r() > 0.5 ? 'rgba(210,214,198,.12)' : 'rgba(40,46,42,.13)'; g.fillRect(r() * 512, r() * 256, 1 + r() * 3, 1 + r() * 2); } for (let i = 0; i < 7; i++) { g.strokeStyle = `rgba(66,58,40,${0.1 + r() * 0.16})`; g.lineWidth = 1 + r() * 4; g.beginPath(); const y = r() * 256; g.moveTo(0, y); g.bezierCurveTo(170, y + r() * 60 - 30, 340, y + r() * 60 - 30, 512, y + r() * 40 - 20); g.stroke(); } const q = g.createRadialGradient(256, 128, 10, 256, 128, 200); q.addColorStop(0, 'rgba(58,64,60,.5)'); q.addColorStop(1, 'rgba(58,64,60,0)'); g.fillStyle = q; g.fillRect(0, 0, 512, 256); }, 0.72));
  k.add(box(0, 0.064, 0, 1), stuff(0x5a4c3a, 0.95)); k.face(sheet('stone/seal', 256, 64, (g) => { g.fillStyle = '#747c70'; g.fillRect(0, 0, 256, 64); g.fillStyle = '#22336a'; g.font = `700 40px ${FONT}`; g.textBaseline = 'middle'; g.fillText('山城　合砥', 12, 34); g.strokeStyle = '#a63224'; g.lineWidth = 4; g.strokeRect(210, 12, 38, 40); }), 0.36, 0.09, [-0.06, 0.12, 0.1705]);
}
/** 研ぎ炭。油桐を焼いた、柔らかな炭。小口に年輪と割れ */
function charcoal(k: Kit) {
  const end = sheet('coal/end', 128, 96, (g) => { g.fillStyle = '#17181a'; g.fillRect(0, 0, 128, 96); for (let i = 1; i < 15; i++) { g.strokeStyle = i % 2 ? 'rgba(120,124,130,.35)' : 'rgba(0,0,0,.6)'; g.lineWidth = 2; g.beginPath(); g.arc(20, 130, i * 11, 0, 7); g.stroke(); } g.strokeStyle = '#000'; g.lineWidth = 3; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(20, 130); g.lineTo(20 + 160 * Math.cos(-0.25 - i * 0.22), 130 + 160 * Math.sin(-0.25 - i * 0.22)); g.stroke(); } }, 0.6), c = stuff(0x1b1c1f, 0.62);
  k.add(plank(0.56, 0.22, 0.3, 0.018, 3), c, [0, 0.11, 0]); for (const s of [-1, 1]) k.face(end, 0.27, 0.2, [s * 0.281, 0.11, 0], [0, s * Math.PI / 2, 0]); const r = roll(12); for (let i = 0; i < 22; i++) { const x = -0.26 + r() * 0.3, z = -0.13 + r() * 0.26; k.box(stuff(i % 3 ? 0x060607 : 0x34363b, 0.8), [0.1 + r() * 0.24, 0.003, 0.004], [Math.min(0.14, x + 0.1), 0.2205, z]); } for (const [x, a] of [[-0.12, 0.1], [0.16, -0.06]] as const) k.box(stuff(0x030303, 1), [0.006, 0.2, 0.31], [x, 0.115, 0], [0, a, 0]);
}
/** 鯛の牙。磨きに使う。竹の軸に牙を漆で留め、糸で巻く */
function tooth(k: Kit) {
  const g = new THREE.CylinderGeometry(0.03, 0.03, 0.2, 14, 10), p = g.attributes.position!; for (let i = 0; i < p.count; i++) { const y = (p.getY(i) + 0.1) / 0.2, s = 0.3 + 0.7 * Math.sin(Math.min(1, y * 1.5 + 0.12) * Math.PI * 0.5); p.setXYZ(i, p.getX(i) * s + 0.028 * (1 - y) ** 2, y * 0.2, p.getZ(i) * s); } g.computeVertexNormals(); k.add(g, stuff(0xf1e6cb, 0.16, { coat: 1 }));
  k.turn(lacquer(0x2a100a), [[0.031, 0.165], [0.038, 0.18], [0.039, 0.23], [0.036, 0.25]], undefined, undefined, 1, 14); wound(k, THREAD(0xa33527), 0.038, 0.19, 5, 0.0045);
  k.turn(stuff(0xb98f4c, 0.45), [[0.034, 0.24], [0.036, 0.26], [0.036, 1.2], [0.033, 1.32], [0, 1.33]], undefined, undefined, 1, 14); for (const y of [0.52, 0.94]) k.ring(stuff(0x8f6a36, 0.6), 0.036, 0.006, [0, y, 0], [Math.PI / 2, 0, 0], undefined, 14);
  brand(k, 'tai', '鯛牙', '#2a130a', '#b98f4c', 0.0372, 0.72, 0.24);
}
/** 小刀。古い継ぎを起こす、片刃の切り出し。柄に藤を巻く */
function knife(k: Kit) {
  const steel = stuff(0xb9bcc0, 0.22, { metal: 1 }), s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(0.13, 0.2); s.lineTo(0.13, 0.66); s.lineTo(-0.03, 0.66); s.lineTo(-0.03, 0.05); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: 0.014, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 1 }); k.add(g, steel, [0, 0, -0.007]);
  k.bar(stuff(0xeef0f2, 0.08, { metal: 1 }), [0.004, 0.012, 0.009], [0.126, 0.2, 0.009], 0.006, 4); k.add(plank(0.15, 0.08, 0.05, 0.01, 3), COPPER(), [0.05, 0.66, 0]); k.add(plank(0.15, 0.86, 0.075, 0.03, 4), WOOD(0x6f4126), [0.05, 1.1, 0]);
  for (let i = 0; i < 15; i++) k.at([0.05, 0.78 + i * 0.022, 0], [0, 0, 0], [1, 1, 0.56], () => k.ring(stuff(i % 5 ? 0xc79a56 : 0xa8783a, 0.6), 0.083, 0.011, undefined, [Math.PI / 2, 0, 0], undefined, 16)); k.ball(COPPER(), 0.018, [0.05, 1.44, 0.036], [1, 1, 0.5]);
}
/** 檜の箆。先へ行くほど薄く削る。先に、盛る前の錆漆が付いている */
function spatula(k: Kit) {
  const g = new THREE.BoxGeometry(0.17, 1.35, 0.05, 4, 24, 2), p = g.attributes.position!; for (let i = 0; i < p.count; i++) { const y = (p.getY(i) + 0.675) / 1.35, t = Math.min(1, y * 2.2); p.setXYZ(i, p.getX(i) * (0.62 + 0.38 * Math.min(1, y * 5)) * (1 - 0.32 * Math.max(0, y - 0.5)), y * 1.35, p.getZ(i) * (0.12 + 0.88 * t)); } g.computeVertexNormals(); k.add(g, WOOD(0xe8c795));
  k.add(new THREE.SphereGeometry(1, 16, 10), stuff(0x3a1c14, 0.42, { coat: 0.4 }), [0, 0.075, 0.012], [0.1, 0, 0], [0.062, 0.085, 0.024]); k.face(sheet('brand/hera', 48, 128, (q) => { q.fillStyle = '#deba86'; q.fillRect(0, 0, 48, 128); tate(q, '檜', 24, 64, 34, '#3a1a0c'); }), 0.07, 0.18, [0, 1.05, 0.027]);
}
/** 粉筒。葦の筒を斜めに切り、口に紗を張る。指で弾いて蒔く */
function tube(k: Kit, finish: FinishId) {
  const skin = sheet('bamboo', 128, 256, (g) => { g.fillStyle = '#c3a262'; g.fillRect(0, 0, 128, 256); const r = roll(21); for (let i = 0; i < 90; i++) { g.fillStyle = r() > 0.55 ? `rgba(240,222,164,${r() * 0.35})` : `rgba(96,70,30,${r() * 0.28})`; g.fillRect(r() * 128, 0, 1 + r() * 3, 256); } for (let i = 0; i < 14; i++) { g.fillStyle = 'rgba(70,44,18,.3)'; g.beginPath(); g.ellipse(r() * 128, r() * 256, 1 + r() * 4, 3 + r() * 12, 0, 0, 7); g.fill(); } }, 0.68);
  // 下の口だけを、斜めに
  const cut = (g: THREE.BufferGeometry) => { const p = g.attributes.position!; for (let i = 0; i < p.count; i++) if (p.getY(i) < 0.13) p.setY(i, p.getY(i) + (p.getX(i) + 0.1) * 0.62); g.computeVertexNormals(); return g; }, pipe = (r: number) => new THREE.CylinderGeometry(r * 0.96, r, 0.92, 26, 8, true).translate(0, 0.46, 0);
  k.add(cut(pipe(0.1)), skin); k.add(cut(pipe(0.086)), stuff(0xe5d3a4, 0.8)); k.add(new THREE.RingGeometry(0.083, 0.0965, 26), stuff(0xe0c88f, 0.8), [0, 0.92, 0], [-Math.PI / 2, 0, 0]); for (const y of [0.4, 0.72]) k.turn(stuff(0xa98548, 0.6), [[0.098, 0], [0.108, 0.008], [0.106, 0.018], [0.098, 0.026]], [0, y, 0], undefined, 1, 24);
  const tilt = Math.atan(0.62); k.add(new THREE.CircleGeometry(0.097, 28), sheet('gauze', 128, 128, (g) => { g.fillStyle = '#e8dcb8'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#8d7a4c'; g.lineWidth = 1.4; for (let i = 0; i < 128; i += 6) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 128); g.moveTo(0, i); g.lineTo(128, i); g.stroke(); } }, 0.9), [0, 0.06, 0], [Math.PI / 2, tilt, 0], [1 / Math.cos(tilt), 1, 1]); for (let i = 0; i < 5; i++) k.at([0, 0.1 + i * 0.012, 0], [0, 0, tilt], [1 / Math.cos(tilt), 1, 1], () => k.ring(THREAD(0xa33527), 0.1015, 0.0055, undefined, [Math.PI / 2, 0, 0], undefined, 24));
  k.add(new THREE.CircleGeometry(0.084, 20), powderMat(finish), [0, 0.66, 0], [-Math.PI / 2, 0, 0]); k.face(sheet(`slip/${finish}`, 48, 128, (g) => { g.fillStyle = '#efe6cd'; g.fillRect(0, 0, 48, 128); tate(g, { gold: '丸粉', yobi: '丸粉', silver: '銀粉' }[finish as string] ?? '色粉', 24, 64, 38); }), 0.075, 0.2, [0, 0.56, 0.1015]);
}
/** ルーペ。刻みのある二重の枠と、締め螺子 */
function loupe(k: Kit) {
  const b = BRASS(); k.turn(b, [[0.385, -0.05], [0.43, -0.05], [0.445, -0.035], [0.445, -0.02], [0.432, -0.012], [0.432, 0.012], [0.445, 0.02], [0.445, 0.035], [0.43, 0.05], [0.385, 0.05], [0.385, -0.05]], undefined, [Math.PI / 2, 0, 0], 1, 64); k.ring(stuff(0x15110f, 0.5), 0.387, 0.012, [0, 0, 0.048], undefined, undefined, 56); k.ring(stuff(0x15110f, 0.5), 0.387, 0.012, [0, 0, -0.048], undefined, undefined, 56);
  for (let i = 0; i < 90; i++) { const a = (i / 90) * 6.283; k.box(b, [0.007, 0.012, 0.03], [Math.cos(a) * 0.436, Math.sin(a) * 0.436, 0], [0, 0, a - Math.PI / 2]); } k.at([0, 0, 0], [0, 0, Math.PI], 1, () => {
    k.turn(b, [[0.045, 0.42], [0.06, 0.45], [0.036, 0.48], [0.036, 0.53], [0.058, 0.55], [0.062, 0.6], [0.056, 0.66], [0.06, 0.68]], undefined, undefined, 1, 24); for (let i = 0; i < 18; i++) k.box(b, [0.007, 0.05, 0.007], [Math.cos(i * 0.349) * 0.061, 0.6, Math.sin(i * 0.349) * 0.061], [0, -i * 0.349, 0]); k.turn(lacquer(0x2a100a), [[0.056, 0.66], [0.068, 0.8], [0.074, 1], [0.062, 1.3], [0.056, 1.5], [0.062, 1.62]], undefined, undefined, 1, 24); k.turn(b, [[0.063, 1.6], [0.067, 1.62], [0.067, 1.68], [0.05, 1.73], [0, 1.74]], undefined, undefined, 1, 24); k.ring(b, 0.04, 0.008, [0, 1.775, 0], undefined, undefined, 18); for (const y of [0.7, 1.56]) k.ring(b, y < 1 ? 0.0605 : 0.0605, 0.005, [0, y, 0], [Math.PI / 2, 0, 0], undefined, 20);
    k.rod(b, 0.014, 0.014, 0.16, [0, 0.505, 0], [Math.PI / 2, 0, 0], 8); k.rod(b, 0.026, 0.026, 0.02, [0, 0.505, 0.08], [Math.PI / 2, 0, 0], 12); k.box(stuff(0x3a2a14, 0.8), [0.04, 0.006, 0.004], [0, 0.505, 0.091], [0, 0, 0.6]); });
}
/** 畳んだ布巾。四つ折りの耳と、縫った端が見える */
function folded(): THREE.BufferGeometry[] {
  const wave = (x: number, z: number) => 0.016 * Math.sin(x * 9 + z * 5) + 0.012 * Math.sin(z * 14 - x * 4) + 0.02 * Math.cos(x * 4), H = 0.044;
  return [0, 1, 2, 3].flatMap((i) => { const w = 0.72 - (i % 2) * 0.018, d = 0.5 - (i > 1 ? 0.014 : 0), off = [(i % 2) * 0.012, i * 0.006 - 0.008] as const, g = new THREE.BoxGeometry(w, H * 0.8, d, 22, 1, 16), p = g.attributes.position!; for (let q = 0; q < p.count; q++) { const x = p.getX(q), y = p.getY(q), z = p.getZ(q), e = Math.max(Math.abs(x) / (w / 2), Math.abs(z) / (d / 2)), lift = (i + 0.5) * H + wave(x, z) * (0.35 + i * 0.25) - Math.max(0, e - 0.86) * 0.05 * i; p.setXYZ(q, x * (1 - 0.03 * Math.sin(z * 12 + i)) + off[0], Math.max(0.002, y * (1 - Math.max(0, e - 0.9) * 4) + lift), z * (1 - 0.03 * Math.cos(x * 9 + i)) + off[1]); } g.computeVertexNormals();
    // 折り山。二枚ずつが、片側でつながる
    if (i % 2) return [g]; const c = new THREE.CylinderGeometry(H * 0.95, H * 0.95, 0.485, 10, 12, false, Math.PI, Math.PI), a = c.attributes.position!; c.rotateX(Math.PI / 2); for (let q = 0; q < a.count; q++) { const z = a.getZ(q); a.setXYZ(q, a.getX(q) * 0.7 - 0.35, a.getY(q) + (i + 1) * H + wave(-0.35, z) * (0.4 + i * 0.25), z); } c.computeVertexNormals(); return [g, c]; });
}

const FUR: Partial<Record<Look, Fur>> = {
  brush: { w: 0.44, d: 0.13, h: 0.31, nx: 15, nz: 4, each: 7, color: 0x3a2416 }, press: { w: 0.93, d: 0.02, h: 0.33, nx: 44, nz: 2, each: 5, color: 0x4a3020, flare: 0.05, rough: 0.02 }, rust: { w: 0.26, d: 0.13, h: 0.34, nx: 9, nz: 4, each: 8, color: 0x6e4526, thick: 0.012, flare: 0.5, rough: 0.12 },
  coat: { w: 0.27, d: 0.026, h: 0.17, nx: 34, nz: 3, each: 3, color: 0x1a1210, thick: 0.007, flare: 0.03, rough: 0.008 }, paste: { w: 0.22, d: 0.03, h: 0.27, nx: 20, nz: 3, each: 5, color: 0xe9e0cc, flare: 0.12 },
};
/** 面相の穂。命毛まで、一筋に締まる */
function Point({ wet }: { wet: boolean }) {
  const g = useMemo(() => { const c = new THREE.LatheGeometry(([[0, 0], [0.0022, 0.012], [0.006, 0.035], [0.014, 0.075], [0.023, 0.12], [0.0285, 0.165], [0.028, 0.2], [0.025, 0.225]] as const).map(([x, y]) => new THREE.Vector2(x, y)), 18), p = c.attributes.position!; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + 0.07 * Math.sin(a * 9); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } c.computeVertexNormals(); return c; }, []); useEffect(() => () => g.dispose(), [g]);
  return <mesh geometry={g} material={wet ? tipMat() : std('tip', () => new THREE.MeshPhysicalMaterial({ color: 0x4a3a2c, roughness: 0.7, clearcoat: 0 }))} castShadow />;
}
export function Tool({ id, step, finish = 'gold', wet = false, live = false, fine = false }: { id: ToolId; step?: StepId | null; finish?: FinishId; wet?: boolean; /** 手に持っている。毛がしなる */ live?: boolean; /** 買い足した上等の道具 */ fine?: boolean }) {
  const look = lookOf(id, step), rag = useMemo(() => (look === 'cloth' ? folded() : []), [look]); useEffect(() => () => rag.forEach((g) => g.dispose()), [rag]); const fur = FUR[look], hair = fur && <Hairs {...fur} />;
  switch (look) {
    case 'brush': return <Supple h={0.31} soft={0.6} live={live} tip={hair}><Body id={`brush${fine}`} make={(k) => duster(k, fine)} /></Supple>;
    case 'press': return <Supple h={0.33} soft={0.5} live={live} tip={hair}><Body id="press" make={smoother} /></Supple>;
    case 'rust': return <Supple h={0.34} soft={0.25} live={live} tip={hair}><Body id="rust" make={palm} /></Supple>;
    case 'coat': return <Supple h={0.17} soft={0.5} live={live} tip={<>{hair}{wet && <mesh material={tipMat()} position-y={0.05} scale={[0.145, 0.05, 0.022]}><sphereGeometry args={[1, 18, 10]} /></mesh>}</>}><Body id="coat" make={urushiBrush} /></Supple>;
    case 'paste': return <Supple h={0.27} soft={0.6} live={live} tip={hair}><Body id="paste" make={pasteBrush} /></Supple>;
    case 'fude': return <Supple h={0.225} soft={0.5} live={live} tip={<Point wet={wet} />}><Body id={`fude${fine}`} make={(k) => menso(k, fine)} /></Supple>;
    case 'cloth': return <group>{rag.map((g, i) => <mesh key={i} geometry={g} material={ragMat()} castShadow receiveShadow />)}</group>;
    case 'stone': return <Body id="stone" make={whetstone} />;
    case 'coal': return <Body id="coal" make={charcoal} />;
    case 'tai': return <Body id="tai" make={tooth} />;
    case 'blade': return <Body id="blade" make={knife} />;
    case 'hera': return <Body id="hera" make={spatula} />;
    case 'powder': return <group position-y={live ? 0.2 : 0}><Body id={`tube${finish}`} make={(k) => tube(k, finish)} /></group>;
    case 'loupe': return <group><Body id="loupe" make={loupe} /><mesh rotation-x={Math.PI / 2} scale={[0.385, 0.05, 0.385]} material={std('glass', () => new THREE.MeshPhysicalMaterial({ color: 0xe8f4f2, roughness: 0.02, transparent: true, opacity: 0.2, depthWrite: false, clearcoat: 1 }))}><sphereGeometry args={[1, 40, 14]} /></mesh></group>;
  }
}

/** 台の上の置き方。[位置, 向き]。平たい刷毛は、寝かせて置く */
type Rest = readonly [readonly [number, number, number], readonly [number, number, number]];
export const restOf = (id: ToolId, step?: StepId | null): Rest => { const l = lookOf(id, step); return l === 'coat' || l === 'paste' ? [[2.9, l === 'coat' ? 0.035 : 0.04, -1.03], [Math.PI / 2, 0, 1.52]] : l === 'press' ? [[-1.62, 0.05, -0.5], [Math.PI / 2, 0, 1.25]] : l === 'tai' ? [[2.9, 0.04, -0.98], [Math.PI / 2, 0, 1.52]] : l === 'rust' ? [[-1.72, 0.13, -0.5], [Math.PI / 2, 0, 1.25]] : REST[id]; };
const REST: Record<ToolId, Rest> = {
  brush: [[-1.72, 0.1, -0.5], [Math.PI / 2, 0, 1.25]], cloth: [[-2.25, 0.004, 0.55], [0, 0.35, 0]], fude: [[2.95, 0.18, -0.66], [0, -0.19, 1.641]],
  blade: [[-2.5, 0.045, -0.28], [Math.PI / 2, 0, 1.38]], hera: [[2.95, 0.05, -0.34], [Math.PI / 2, 0, 1.5]],
  stone: [[2.2, 0.07, 0.78], [0, -0.3, 0]], powder: [[2.62, 0.05, -1.4], [0, -0.25, 0]], loupe: [[-2.75, 0.06, -1.35], [-Math.PI / 2, 0, -1.9]],
};
