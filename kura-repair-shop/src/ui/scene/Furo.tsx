/** 漆風呂。湿りを抱かせた木の箱で、漆を乾かす。大きいのを買うと、段が一つ増える。押すと近くへ寄って、乾き具合を見られる */
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { daysToDry, furoSize, inFuro } from '../../engine';
import { settings, useSettings } from '../settings';
import { useSel, useStore } from '../store';
import { ItemView, scaleOf, slim } from './ItemView';
import { FONT, build, discard, roll, sheet, stuff, type Kit } from './kit';
import { FURO, type P3 } from './places';
import { mat } from './Room';
import { paperTag } from './textures';

const W = 5.8, D = 2.9, H = 2.55, BAY = [-1.86, 0, 1.86] as const;
/** 品を置く所。下の段の左から */
const SLOT: P3[] = [0, 1].flatMap((y) => BAY.map((x): P3 => [x, 0.52 + y * H, 0.02]));
/** 湿し布。棒に掛けて二つに折り、裾ほど水を含んで重く暗い */
function cloth(k: Kit, p: P3, seed: number) {
  const m = sheet('furo/nuno', 64, 128, (g) => { const s = g.createLinearGradient(0, 0, 0, 128); s.addColorStop(0, '#d8d1bd'); s.addColorStop(0.45, '#bdb7a2'); s.addColorStop(1, '#7f7c6c'); g.fillStyle = s; g.fillRect(0, 0, 64, 128); const r = roll(3); for (let i = 0; i < 128; i += 2) { g.fillStyle = `rgba(255,255,255,${r() * 0.09})`; g.fillRect(0, i, 64, 1); g.fillStyle = `rgba(40,36,26,${r() * 0.09})`; g.fillRect(i / 2, 0, 1, 128); } }, 0.5);
  for (const [z, h] of [[0.06, 1.02], [-0.05, 0.8]] as const) { const g = new THREE.PlaneGeometry(1.32, h, 20, 8), a = g.attributes.position!; for (let i = 0; i < a.count; i++) { const x = a.getX(i), t = 0.5 - a.getY(i) / h; a.setZ(i, (0.05 * Math.sin(x * 9 + seed) + 0.03 * Math.sin(x * 17 + seed * 2)) * t + z); a.setY(i, a.getY(i) - 0.035 * t * Math.sin(x * 4 + seed)); } g.computeVertexNormals(); k.add(g, m, [p[0], p[1] - h / 2 + 0.03, p[2]]); }
}
/** 語りの場面でも同じ箱を使う */
export function box(k: Kit, tiers: number) {
  const w = mat('kiri', { tint: 0x7a4a2e, env: 0.45 }), pale = mat('kiri', { tint: 0xb98458 }), end = mat('kiri', { tint: 0x9c653e }), wet = stuff(0x5a3a26, 0.3), iron = stuff(0x1b1a1c, 0.5, { metal: 0.7 }), brass = stuff(0xb8923e, 0.35, { metal: 0.8 }), bead = stuff(0xc6d2d2, 0.04, { coat: 1 }), h = tiers * H, r = roll(17), top = h + 0.38;
  // 側板は三枚を矧ぎ、外から二本の桟で留める。角は組み手
  for (const x of [-1, 1]) {
    for (let i = 0; i < 3; i++) k.box(i === 1 ? mat('kiri', { tint: 0x744429, env: 0.45 }) : w, [0.2, h + 0.34, D / 3 - 0.012], [x * W / 2, h / 2 + 0.31, (i - 1) * (D / 3)]); k.box(w, [0.5, 0.24, D + 0.12], [x * (W / 2 - 0.3), 0.12, 0]);
    for (let t = 0; t < tiers; t++) k.box(end, [0.07, 0.16, D - 0.3], [x * (W / 2 + 0.13), 0.3 + H * (t + 0.5), 0]);
    for (let i = 0; i < 7; i++) k.box(i % 2 ? end : w, [0.026, 0.17, 0.3], [x * (W / 2 + 0.11), h + 0.3, -1.2 + i * 0.4]);
    k.ring(iron, 0.24, 0.035, [x * (W / 2 + 0.2), 0.3 + H * 0.5 + (tiers - 1) * H * 0.5 + 0.1, 0], [0, Math.PI / 2, 0]); k.ball(iron, 0.07, [x * (W / 2 + 0.17), 0.3 + H * 0.5 + (tiers - 1) * H * 0.5 + 0.36, 0], 1, undefined, 8);
    for (const y of [0.5, h + 0.14]) { k.box(iron, [0.03, 0.36, 0.5], [x * (W / 2 + 0.115), y, D / 2 - 0.26]); k.box(iron, [0.22, 0.36, 0.03], [x * (W / 2), y, D / 2 + 0.012]); for (const q of [-0.1, 0.1]) k.ball(brass, 0.026, [x * (W / 2), y + q, D / 2 + 0.03], 1, undefined, 6); }
  }
  // 中は、湿りを吸って黒ずんだ杉。板の継ぎ目と、壁に付いた露
  k.box(stuff(0x120b07, 0.9), [W - 0.1, h, 0.04], [0, h / 2 + 0.3, -D / 2 + 0.03]); for (let i = 0; i < 6; i++) k.box(i % 2 ? wet : stuff(0x664430, 0.4), [(W - 0.2) / 6 - 0.012, h, 0.08], [-(W - 0.2) / 2 + ((i + 0.5) * (W - 0.2)) / 6, h / 2 + 0.3, -D / 2 + 0.08]);
  for (let t = 0; t <= tiers; t++) { const lid = t === tiers; k.box(w, [W + (lid ? 0.24 : 0), 0.16, D + (lid ? 0.16 : -0.04)], [0, 0.3 + t * H, 0]); if (lid) { k.box(end, [W + 0.26, 0.05, 0.05], [0, 0.4 + t * H, D / 2 + 0.07]); continue; }
    const y = 0.38 + t * H; k.box(stuff(0x3a2417, 0.75), [W - 0.24, 0.012, D - 0.24], [0, y + 0.006, 0]); for (const x of [-0.93, 0.93]) { k.box(w, [0.09, H - 0.16, D - 0.3], [x, y + (H - 0.16) / 2, -0.1]); k.box(end, [0.11, H - 0.16, 0.05], [x, y + (H - 0.16) / 2, D / 2 - 0.24]); }
    // 敷居と鴨居の溝。蓋の戸はここへ落とし込む
    for (const q of [0.02, H - 0.2]) k.box(end, [W - 0.2, 0.05, 0.07], [0, y + q, D / 2 - 0.05]);
    for (const x of BAY) {
      // 品は桟の上に載せて、裏からも湿りを回す
      for (const z of [-0.75, 0.75]) k.box(end, [1.66, 0.07, 0.1], [x, y + 0.045, z]); for (let i = 0; i < 5; i++) k.box(pale, [0.12, 0.05, 1.9], [x - 0.68 + i * 0.34, y + 0.105, 0]);
      // 湿し布と、それを受ける水の皿
      const by = y + H - 0.42; k.rod(mat('kiri', { tint: 0xa98a50 }), 0.035, 0.035, 1.74, [x, by, -D / 2 + 0.3], [0, 0, Math.PI / 2], 7); for (const q of [-0.83, 0.83]) k.box(end, [0.1, 0.2, 0.16], [x + q, by - 0.04, -D / 2 + 0.27]); cloth(k, [x, by + 0.04, -D / 2 + 0.3], x + t * 2.3);
      k.at([x + 0.52, y + 0.13, -D / 2 + 0.42], [0, 0, 0], 0.85, () => { k.turn(stuff(0x9c6b4a, 0.8), [[0, 0], [0.2, 0], [0.28, 0.1], [0.26, 0.1], [0.19, 0.03], [0, 0.03]], undefined, undefined, 1, 18); k.turn(stuff(0x2c393a, 0.35), [[0, 0.07], [0.24, 0.07]], undefined, undefined, 1, 18); });
      for (let i = 0; i < 26; i++) { const s = 0.012 + r() ** 2 * 0.026, side = r(); if (side < 0.5) k.ball(bead, s, [x + (r() - 0.5) * 1.6, y + 0.5 + r() * (H - 1), -D / 2 + 0.128], [1, 1.5, 0.6], undefined, 5); else k.ball(bead, s, [x + (x < 0 ? -0.9 : 0.9), y + 0.4 + r() * (H - 0.8), (r() - 0.5) * 2.2], [0.6, 1.5, 1], undefined, 5); }
    }
  }
  // 外した蓋の戸を、上に寝かせる。桟と、指を掛ける切り欠き
  k.at([0.55, top + 0.06, -0.12], [0, 0.05, 0], 1, () => { for (let i = 0; i < 4; i++) k.box(i % 2 ? w : mat('kiri', { tint: 0x82502f, env: 0.45 }), [4.3, 0.09, 0.545], [0, 0.03, -0.82 + i * 0.55]); for (const x of [-1.7, 1.7]) { k.box(end, [0.18, 0.06, 2.1], [x, 0.1, 0]); for (const z of [-0.8, 0, 0.8]) k.ball(iron, 0.025, [x, 0.135, z], 1, undefined, 6); } k.turn(iron, [[0, 0], [0.2, 0], [0.22, 0.03], [0.15, 0.03], [0.13, 0.012], [0, 0.012]], [0, 0.076, 0.6], undefined, 1, 18); });
  // 湿しの道具。水の椀と刷毛、霧吹き、畳んだ布、乾きの控え
  k.at([-2.2, top, 0.55], [0, 0, 0], 1, () => { k.turn(stuff(0x5a1510, 0.16, { coat: 1 }), [[0, 0], [0.2, 0], [0.21, 0.05], [0.34, 0.14], [0.42, 0.32], [0.38, 0.31], [0.3, 0.15], [0, 0.09]]); k.turn(stuff(0x27343a, 0.05), [[0, 0.26], [0.37, 0.26]]); });
  k.at([-0.6, top + 0.15, 0.7], [0, 0.5, 0], 1, () => { k.box(pale, [0.9, 0.05, 0.24], [0, 0.05, 0]); k.box(stuff(0x1f1814, 0.6), [0.2, 0.06, 0.3], [0.52, 0.05, 0]); k.box(stuff(0x352a22, 0.95), [0.26, 0.04, 0.28], [0.74, 0.045, 0]); });
  k.at([-2.35, top, -0.55], [0, 0.6, 0], 1, () => { k.turn(brass, [[0, 0], [0.24, 0], [0.26, 0.04], [0.26, 0.46], [0.2, 0.56], [0.08, 0.62], [0.08, 0.72], [0, 0.72]]); k.bar(brass, [0, 0.7, 0], [0, 0.9, 0], 0.03); k.bar(brass, [-0.16, 0.9, 0], [0.16, 0.9, 0], 0.035); k.bar(brass, [0.08, 0.66, 0], [0.34, 0.7, 0], 0.03); k.turn(brass, [[0.03, 0], [0.07, 0.07], [0, 0.07]], [0.33, 0.7, 0], [0, 0, -Math.PI / 2], 1, 10); k.ring(brass, 0.26, 0.016, [0, 0.12, 0], [Math.PI / 2, 0, 0]); });
  k.at([1.95, top + 0.17, -0.55], [0, -0.25, 0], 1, () => { for (let i = 0; i < 3; i++) k.box(stuff([0xcfc7b0, 0xc2b99f, 0xd8d1bc][i]!, 0.95), [0.86 - i * 0.03, 0.07, 0.6 - i * 0.02], [0, 0.03 + i * 0.07, 0]); k.box(stuff(0x35506e, 0.9), [0.04, 0.074, 0.57], [0.3, 0.17, 0]); });
  k.at([1.5, top + 0.16, 0.45], [0, 0.22, 0], 1, () => { k.box(stuff(0x35465a, 0.9), [0.62, 0.05, 0.86], [0, 0.025, 0]); k.box(stuff(0xe8dcc0, 0.95), [0.6, 0.03, 0.84], [0.005, 0.03, 0]); k.box(stuff(0x35465a, 0.9), [0.62, 0.01, 0.86], [0, 0.055, 0]); k.face(sheet('furo/hikae', 60, 150, (g) => { g.fillStyle = '#e8dcbf'; g.fillRect(0, 0, 60, 150); g.fillStyle = '#1d1713'; g.font = `700 32px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; ['乾', '控'].forEach((c, i) => g.fillText(c, 30, 48 + i * 50)); }), 0.2, 0.5, [-0.12, 0.062, 0], [-Math.PI / 2, 0, 0]); for (let i = 0; i < 4; i++) k.box(stuff(0xe9e2d0, 0.9), [0.05, 0.075, 0.012], [-0.29, 0.03, -0.3 + i * 0.2]); });
  // 銘の板
  k.box(end, [1.72, 0.44, 0.06], [-0.6, h + 0.3, D / 2 + 0.1]); k.face(sheet('furo2', 220, 64, (g) => { g.fillStyle = '#e8dcbf'; g.fillRect(0, 0, 220, 64); g.fillStyle = '#1d1713'; g.font = `600 40px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('漆　風　呂', 110, 34); }), 1.5, 0.36, [-0.6, h + 0.3, D / 2 + 0.135]); for (const x of [-0.81, 0.81]) k.ball(brass, 0.028, [-0.6 + x, h + 0.3, D / 2 + 0.135], 1, undefined, 6);
  // 湿度計の胴
  k.at([1.7, h + 0.34, D / 2 + 0.1], [Math.PI / 2, 0, 0], 1, () => { k.turn(brass, [[0, 0], [0.4, 0], [0.42, 0.05], [0.42, 0.12], [0.37, 0.14], [0.36, 0.1]], undefined, undefined, 1, 30); k.turn(stuff(0xefe6cf, 0.8), [[0, 0.09], [0.36, 0.09]], undefined, undefined, 1, 30); });
  k.face(sheet('furo/shitsu', 128, 128, (g) => { g.fillStyle = '#efe6cf'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#3f6a58'; g.lineWidth = 7; g.beginPath(); g.arc(64, 64, 45, turnOf(68) - Math.PI / 2, turnOf(88) - Math.PI / 2); g.stroke(); g.strokeStyle = g.fillStyle = '#241a12'; for (let v = 0; v <= 100; v += 5) { const a = turnOf(v), s = v % 20 ? 5 : 9; g.lineWidth = v % 20 ? 1.4 : 2.4; g.beginPath(); g.moveTo(64 + Math.sin(a) * 55, 64 - Math.cos(a) * 55); g.lineTo(64 + Math.sin(a) * (55 - s), 64 - Math.cos(a) * (55 - s)); g.stroke(); } g.font = '700 11px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; for (let v = 0; v <= 100; v += 20) { const a = turnOf(v); g.fillText(String(v), 64 + Math.sin(a) * 36, 64 - Math.cos(a) * 36); } g.font = `600 11px ${FONT}`; g.fillText('湿度', 64, 92); }), 0.5, 0.5, [1.7, h + 0.34, D / 2 + 0.196]);
}
/** 目盛りの値を、針の傾きに */
const turnOf = (v: number) => ((v - 50) / 50) * 2.2;
/** 漆には七、八分の湿りがいい。晴れた日は下がり、乾きが遅い */
const DAMP = { rain: 84, cloud: 76, clear: 60 } as const;
function Needle({ y }: { y: number }) {
  const g = useRef<THREE.Group>(null), now = useRef(50), w = useSel((s) => s.today.weather);
  useFrame(({ clock }, dt) => { now.current += (DAMP[w] - now.current) * Math.min(1, dt * 1.2); g.current!.rotation.z = -turnOf(now.current + (settings().motion ? 0.5 * Math.sin(clock.elapsedTime * 1.7) : 0)); });
  return <group ref={g} position={[1.7, y, D / 2 + 0.205]}><mesh position-y={0.09}><boxGeometry args={[0.016, 0.26, 0.006]} /><meshStandardMaterial color={0x8f2418} roughness={0.5} /></mesh><mesh><sphereGeometry args={[0.025, 8, 6]} /><meshStandardMaterial color={0x2a2018} roughness={0.4} /></mesh></group>;
}
/** 布の裾から、ときどき皿へ落ちる雫 */
function Drip({ p, wait }: { p: P3; wait: number }) {
  const m = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => { const q = m.current!, t = clock.elapsedTime % wait; q.visible = settings().motion; const grow = Math.min(1, t / (wait - 0.5)), f = Math.max(0, t - (wait - 0.5)); q.scale.set(0.024 * grow, 0.036 * grow, 0.024 * grow); q.position.set(p[0], p[1] - Math.min(1.05, 14 * f * f), p[2]); });
  return <mesh ref={m}><sphereGeometry args={[1, 8, 6]} /><meshPhysicalMaterial color={0xcfdcdc} roughness={0.03} clearcoat={1} /></mesh>;
}
const KAN = ['〇', '一', '二', '三', '四', '五'];
/** 桁から下げた、乾くまでの日数の札 */
function Days({ n, p }: { n: number; p: P3 }) {
  const { lang } = useSettings(), m = useMemo(() => new THREE.MeshStandardMaterial({ map: paperTag(lang === 'ja' ? ['あ', 'と', KAN[n] ?? String(n), '日'] : [String(n), n === 1 ? 'day' : 'days', 'left'], { w: 96, h: 208, size: lang === 'ja' ? 40 : 34 }), roughness: 0.95, side: THREE.DoubleSide }), [n, lang]), g = useRef<THREE.Group>(null); useEffect(() => () => { m.map!.dispose(); m.dispose(); }, [m]);
  useFrame(({ clock }) => { g.current!.rotation.set(0, settings().motion ? 0.12 * Math.sin(clock.elapsedTime * 0.8 + p[0]) : 0, settings().motion ? 0.025 * Math.sin(clock.elapsedTime * 1.1 + p[0]) : 0); });
  return <group ref={g} position={p as [number, number, number]}><mesh position-y={-0.1}><cylinderGeometry args={[0.008, 0.008, 0.22, 4]} /><meshStandardMaterial color={0x8f2f22} /></mesh><mesh material={m} position-y={-0.62}><planeGeometry args={[0.38, 0.82]} /></mesh></group>;
}
export function Furo() {
  const st = useStore(), near = st.view === 'furo', tiers = useSel((s) => (s.game && furoSize(s.game) > 3 ? 2 : 1)), body = useMemo(() => build((k) => box(k, tiers)), [tiers]); useEffect(() => () => discard(body), [body]);
  const list = st.mode === 'play' && st.game ? inFuro(st.game).filter((i) => i.id !== st.item?.id).slice(0, SLOT.length) : [], day = st.game?.day ?? 1;
  return (
    <group position={FURO as [number, number, number]} rotation-y={0.3} scale={0.85}>
      <primitive object={body} /><Needle y={tiers * H + 0.34} />{near && Array.from({ length: tiers }, (_, t) => BAY.map((x, i) => <Drip key={`${t}${i}`} p={[x + 0.52, 0.38 + t * H + H - 1.42, -D / 2 + 0.38]} wait={4.3 + i * 1.9 + t} />))}
      {list.map((i, k) => <group key={i.id}><group position={SLOT[k] as [number, number, number]}><ItemView item={slim(i)} scale={scaleOf(i.form, 0.92)} close={near} dim={0.3} /></group><Days n={daysToDry(i, day)} p={[SLOT[k]![0] + 0.68, SLOT[k]![1] + H - 0.36, D / 2 - 0.12]} /></group>)}
    </group>
  );
}
