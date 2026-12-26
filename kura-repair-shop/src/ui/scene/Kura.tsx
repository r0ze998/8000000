/** 蔵。白い土壁と太い柱の部屋に、売らずに残した仕事を形ごとに一つずつ並べる。空いた枠は、まだ直していない形 */
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { FORMS, GOODS, VAULT_STEPS, kindOf, vaultRank, type FormId } from '../../engine';
import { say } from '../i18n';
import { useSettings } from '../settings';
import { sfx } from '../sound';
import { useStore } from '../store';
import { Fuse } from './Fuse';
import { ItemView } from './ItemView';
import { build, discard, roll, sheet, stuff, tate, type Kit } from './kit';
import { VAULT, type P3 } from './places';
import { Lamp, Slab, mat } from './Room';
import { paperTag } from './textures';

const flat = (f: FormId) => kindOf(f) === 'scroll';
const LEVEL = [9.98, 6.48, 2.98], COLS = [-5.25, -1.75, 1.75, 5.25], WALL = -10;
/** 形ごとの、決まった置き場所。軸は両脇の壁に掛ける */
const PLACE = new Map<FormId, P3>([...GOODS.filter((f) => !flat(f)).map((f, i): [FormId, P3] => [f, [COLS[i % 4]!, LEVEL[Math.floor(i / 4)]!, WALL + 1.75]]), ...GOODS.filter(flat).map((f, i): [FormId, P3] => [f, [i ? 9.9 : -9.9, 3.5, WALL + 0.7]])]);
const SIZE: Partial<Record<FormId, number>> = { imari: 1.5, kenzan: 1.5, kodo: 1.7, tetsubin: 1.7 };

function room(k: Kit) {
  const wood = mat('beam', { env: 0.6 }), pale = mat('kiri', { tint: 0xc79a68 }), iron = stuff(0x1b1a1c, 0.6, { metal: 0.7 });
  // 棚。太い側板と、三段の棚板。後ろは縦の板張り
  for (const x of [-7.2, 0, 7.2]) k.box(wood, [0.42, 13.3, 3.3], [x, 6.65, WALL + 1.7]); for (const y of [0.7, 2.8, 6.3, 9.8, 13.3]) k.box(wood, [14.8, 0.3, 3.4], [0, y, WALL + 1.75]); for (let i = 0; i < 12; i++) k.box(mat('kiri', { tint: i % 3 ? 0x86603e : 0x7a5636 }), [1.2, 12.6, 0.1], [-6.6 + i * 1.2, 6.8, WALL + 0.2]);
  for (const y of [2.8, 6.3, 9.8]) k.box(pale, [14, 0.04, 2.9], [0, y + 0.17, WALL + 1.8]);
  // 下の段に、箱書きのある桐箱
  const r = roll(41), words = ['茶碗', '香合', '水指', '鉄瓶', '棗', '花入', '皿十', '古裂']; for (let i = 0; i < 6; i++) { const w = 1.5 + r() * 0.5, h = 1 + r() * 0.5, x = (i < 3 ? -5.7 : 1.3) + (i % 3) * 2.2; k.at([x, 0.86, WALL + 1.9], [0, (r() - 0.5) * 0.24, 0], 1, () => { k.box(pale, [w, h, 1.7], [0, h / 2, 0]); k.box(mat('kiri', { tint: 0xd8b283 }), [w + 0.08, 0.14, 1.78], [0, h + 0.05, 0]); k.box(stuff([0x7c2f26, 0x35506e, 0x6b5a2a][i % 3]!, 0.8), [0.12, h + 0.2, 1.8], [0, h / 2 + 0.08, 0]); k.face(sheet(`kura/${words[i % 8]}`, 64, 96, (g) => { g.fillStyle = '#e9dcbd'; g.fillRect(0, 0, 64, 96); tate(g, words[i % 8]!, 32, 48, 30); }), 0.5, 0.75, [w * 0.27, h * 0.5, 0.86]); }); }
  // 柱と梁、腰の板、鉄の金具
  for (const x of [-12.7, 12.7]) { k.box(wood, [1.1, 17, 1.1], [x, 8.5, WALL + 0.5]); k.box(wood, [0.9, 17, 0.9], [x, 8.5, 14]); } k.box(wood, [27, 1.1, 1], [0, 15.6, WALL + 0.6]); for (const x of [-10.4, -5.2, 0, 5.2, 10.4]) k.box(wood, [0.8, 0.9, 26], [x, 17, 0]); for (const x of [-9.9, 9.9]) { k.box(wood, [4.6, 0.22, 0.3], [x, 10.9, WALL + 0.35]); k.ball(iron, 0.09, [x, 10.6, WALL + 0.55]); }
  // 長持と、立てかけた梯子
  k.at([-11, 0, 1.6], [0, Math.PI / 2, 0], 1, () => { k.box(mat('kiri', { tint: 0x6f452a }), [6.4, 2.5, 2.9], [0, 1.45, 0]); k.box(mat('kiri', { tint: 0x7d5133 }), [6.7, 0.3, 3.1], [0, 2.8, 0]); for (const x of [-2.6, 0, 2.6]) { k.box(iron, [0.26, 2.7, 0.06], [x, 1.5, 1.49]); k.box(iron, [0.26, 0.06, 3.1], [x, 2.98, 0]); } k.ring(iron, 0.28, 0.06, [0, 1.6, 1.6]); });
  k.at([11.2, 0, 3.4], [0, -0.35, 0.16], 1, () => { for (const z of [-0.8, 0.8]) k.bar(mat('kiri', { tint: 0xb98a58 }), [0, 0, z], [0, 13, z], 0.13); for (let i = 0; i < 9; i++) k.bar(mat('kiri', { tint: 0xc79a68 }), [0, 1.2 + i * 1.35, -0.8], [0, 1.2 + i * 1.35, 0.8], 0.09); });
  // 窓の鉄格子
  for (let i = 0; i < 5; i++) k.bar(iron, [12.9, 10.2, -5.2 + i * 0.8], [12.9, 13.2, -5.2 + i * 0.8], 0.08); for (const y of [10, 13.4]) k.box(wood, [0.5, 0.35, 4.4], [13, y, -3.6]); for (const z of [-5.7, -1.5]) k.box(wood, [0.5, 3.6, 0.35], [13, 11.7, z]);
}
/** 長い名は、真ん中あたりの切れ目で二行に */
function lines(t: string): string[] { if (t.length <= 14) return [t]; const cut = [...t.matchAll(/ |・|(?=「)/g)].map((m) => m.index).filter((i) => i > 0).sort((a, b) => Math.abs(a - t.length / 2) - Math.abs(b - t.length / 2))[0]; return cut ? [t.slice(0, cut).trim(), t.slice(cut).trim()] : [t]; }
/** 名札。空いた枠では、薄い字で待つ */
function Name({ text, p, on }: { text: string; p: P3; on: boolean }) {
  const m = useMemo(() => new THREE.MeshStandardMaterial({ map: paperTag(lines(text), { w: 384, h: 92, size: text.length > 14 ? 34 : text.length > 9 ? 36 : 46, ink: on ? '#1d1713' : '#9a8a70' }), roughness: 0.95 }), [text, on]); useEffect(() => () => { m.map!.dispose(); m.dispose(); }, [m]);
  return <mesh material={m} position={p as [number, number, number]} rotation-x={-0.16}><boxGeometry args={[2.5, 0.6, 0.03]} /></mesh>;
}
export function Kura() {
  const st = useStore(), g = st.game, body = useMemo(() => build(room), []), rank = vaultRank(g?.vault.length ?? 0), title = VAULT_STEPS[rank - 1]?.name, lang = useSettings().lang; useEffect(() => () => discard(body), [body]);
  const sign = useMemo(() => new THREE.MeshStandardMaterial({ map: paperTag([title ? say(title) : lang === 'ja' ? '蔵' : 'KURA'], { w: 768, h: 150, size: lang === 'ja' ? 78 : 58 }), roughness: 0.9 }), [title, lang]); useEffect(() => () => { sign.map!.dispose(); sign.dispose(); }, [sign]);
  const seat = useMemo(() => build((k) => { const w = mat('kiri', { tint: 0x4f3322 }); for (const [f, p] of PLACE) if (!flat(f)) { k.box(w, [2.4, 0.09, 1.9], [p[0], p[1] + 0.05, p[2]]); for (const x of [-1, 1]) k.box(w, [0.12, 0.08, 1.8], [p[0] + x, p[1] + 0.02, p[2]]); } }), []); useEffect(() => () => discard(seat), [seat]);
  if (!g) return null; const wall = mat('plaster', { tint: 0xe2d6bc });
  return (
    <group position={VAULT as [number, number, number]}>
      <Fuse><Slab s={[28.4, 0.6, 42]} p={[0, -0.3, 5]} m={mat('floor', { tint: 0x8f6b4c, env: 0.5 })} per={10} /><Slab s={[28.4, 20, 0.6]} p={[0, 9, WALL - 0.3]} m={wall} per={14} /><Slab s={[0.6, 20, 42]} p={[-13.5, 9, 5]} m={wall} per={14} /><Slab s={[0.6, 20, 42]} p={[13.5, 9, 5]} m={wall} per={14} /><Slab s={[28.4, 0.6, 42]} p={[0, 17.8, 5]} m={mat('floor', { tint: 0x6f4d36 })} /></Fuse>
      <primitive object={body} /><primitive object={seat} />
      <mesh position={[13.12, 11.7, -3.6]} rotation-y={-Math.PI / 2}><planeGeometry args={[4, 3.2]} /><meshBasicMaterial color={st.phase === 'night' ? 0x2c3f66 : 0xffeccb} /></mesh>
      <mesh material={sign} position={[0, 14.2, WALL + 3.3]} rotation-x={0.08}><boxGeometry args={[6.6, 1.3, 0.08]} /></mesh>
      {[...PLACE].map(([f, p]) => { const v = g.vault.find((q) => q.form === f), on = !!v && st.chosen === v.id, hang = flat(f);
        return <group key={f}>{v && <group position={[p[0], p[1] + (hang ? 0 : 0.1), p[2]]}><ItemView item={v} scale={hang ? 1.85 : SIZE[f] ?? 2.05} richGold={st.has('gold')} onClick={() => { st.chosen = on ? null : v.id; sfx.pick(); st.poke(); }} />{on && !hang && <mesh rotation-x={-Math.PI / 2} position-y={0.05}><ringGeometry args={[1.42, 1.5, 56]} /><meshBasicMaterial color={0xffc873} transparent opacity={0.85} /></mesh>}</group>}<Name text={say(FORMS[f].label)} on={!!v} p={hang ? [p[0], 2.6, WALL + 0.5] : [p[0], p[1] - 0.2, WALL + 3.5]} /></group>; })}
      <Lamp p={[-10.8, 0.1, 7]} power={0.9} light={false} /><Lamp p={[11.8, 0.1, -3]} power={0.9} light={false} />
      <pointLight position={[-5, 11, 7]} color={0xffd9a6} intensity={250} distance={40} decay={2} /><pointLight position={[7, 10, 5]} color={0xffe8cc} intensity={300} distance={40} decay={2} />
    </group>
  );
}
