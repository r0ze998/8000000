/** 漆風呂。湿りを抱かせた木の箱で、漆を乾かす。大きいのを買うと、段が一つ増える */
import { useEffect, useMemo } from 'react';
import { furoSize, inFuro } from '../../engine';
import { useSel, useStore } from '../store';
import { ItemView, scaleOf, slim } from './ItemView';
import { build, discard, sheet, stuff, type Kit } from './kit';
import { FURO, type P3 } from './places';
import { mat } from './Room';

const W = 5.8, D = 2.9, H = 2.55;
/** 品を置く所。下の段の左から */
const SLOT: P3[] = [0, 1].flatMap((y) => [-1.42, 1.42].map((x): P3 => [x, 0.42 + y * H, 0.12]));
function box(k: Kit, tiers: number) {
  const w = mat('kiri', { tint: 0x7a4a2e, env: 0.45 }), pale = mat('kiri', { tint: 0xb98458 }), dark = stuff(0x1a0f0b, 0.85), iron = stuff(0x1b1a1c, 0.5, { metal: 0.7 }), h = tiers * H;
  for (const x of [-1, 1]) { k.box(w, [0.2, h + 0.5, D], [x * W / 2, h / 2 + 0.25, 0]); k.box(w, [0.5, 0.22, D + 0.1], [x * (W / 2 - 0.3), 0.11, 0]); for (const y of [0.55, h]) k.box(iron, [0.03, 0.34, 0.5], [x * (W / 2 + 0.11), y, D / 2 - 0.3]); }
  k.box(dark, [W - 0.2, h, 0.08], [0, h / 2 + 0.3, -D / 2 + 0.08]); for (let t = 0; t <= tiers; t++) { k.box(w, [W + (t === tiers ? 0.24 : 0), 0.16, D + (t === tiers ? 0.16 : -0.04)], [0, 0.3 + t * H, 0]); if (t < tiers) { k.box(w, [0.14, H, D - 0.3], [0, 0.3 + t * H + H / 2, -0.1]); for (const x of [-1.42, 1.42]) k.box(pale, [2.3, 0.05, D - 0.7], [x, 0.4 + t * H, 0.02]); } }
  // 桟に掛けた湿し布と、上に乗せた引き戸
  for (let t = 0; t < tiers; t++) for (const x of [-1.42, 1.42]) { k.box(stuff(0xd9d2c0, 0.95), [1.9, 0.62, 0.05], [x, t * H + H - 0.12, -D / 2 + 0.2]); k.box(iron, [2.4, 0.04, 0.04], [x, t * H + H + 0.18, -D / 2 + 0.22]); }
  k.at([0.35, h + 0.42, -0.1], [0, 0.05, 0], 1, () => { k.box(w, [4.5, 0.1, 2.3], [0, 0, 0]); for (const z of [-0.95, 0.95]) k.box(pale, [4.5, 0.05, 0.12], [0, 0.07, z]); k.ring(iron, 0.2, 0.035, [1.9, 0.07, 0], [Math.PI / 2, 0, 0]); });
  // 霧吹きの代わりの、水の椀と刷毛
  k.at([-1.6, h + 0.47, 0.3], [0, 0, 0], 1, () => { k.turn(stuff(0x5a1510, 0.16, { coat: 1 }), [[0, 0], [0.2, 0], [0.21, 0.05], [0.34, 0.14], [0.42, 0.32], [0.38, 0.31], [0.3, 0.15], [0, 0.09]]); k.turn(stuff(0x27343a, 0.05), [[0, 0.26], [0.37, 0.26]]); k.bar(pale, [0.1, 0.34, 0.1], [0.9, 0.5, -0.3], 0.05); });
  k.face(sheet('furo2', 220, 64, (g) => { g.fillStyle = '#e8dcbf'; g.fillRect(0, 0, 220, 64); g.fillStyle = '#1d1713'; g.font = '600 40px "Shippori Mincho", serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('漆　風　呂', 110, 34); }), 1.5, 0.44, [0, h + 0.3, D / 2 + 0.1]);
}
export function Furo() {
  const st = useStore(), tiers = useSel((s) => (s.game && furoSize(s.game) > 2 ? 2 : 1)), body = useMemo(() => build((k) => box(k, tiers)), [tiers]); useEffect(() => () => discard(body), [body]);
  const list = st.mode === 'play' && st.game ? inFuro(st.game).filter((i) => i.id !== st.item?.id).slice(0, SLOT.length) : [];
  return <group position={FURO as [number, number, number]} rotation-y={0.3} scale={0.85}><primitive object={body} />{list.map((i, k) => <group key={i.id} position={SLOT[k] as [number, number, number]}><ItemView item={slim(i)} scale={scaleOf(i.form, 1.05)} /></group>)}</group>;
}
