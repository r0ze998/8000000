/** 店の全景。立ち位置ごとに、触れる物を入れ替える */
import { Html, MeshReflectorMaterial, PerformanceMonitor } from '@react-three/drei';
import { Canvas, createPortal, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { kindOf, onShelf, priceOf, summerRoom, type FormId, type Item, type ToolId } from '../../engine';
import { TOOLS } from '../../craft/session';
import { SHEET, shapeOf } from '../../craft/surface';
import { t, yen, type Key } from '../i18n';
import { useSettings } from '../settings';
import { sfx } from '../sound';
import { SAMPLE, store, useSel, useStore, type View } from '../store';
import { paper } from './doll';
import { Effects } from './Effects';
import { hand } from './hand';
import { Hold } from './Hold';
import { ItemView, pieceGap, useParts, type Shown } from './ItemView';
import type { Parts } from './itemParts';
import { Lens } from './Lens';
import { Lights } from './Lights';
import { Motes, emit } from './Motes';
import { People } from './People';
import { BENCH, DESK, GUEST, MARKET, SLOTS, STAGE, type P3 } from './places';
import { Rig, reel } from './Rig';
import './shade';
import { Room, Slab, mat } from './Room';
import { Daylight, Era, Garden, GardenSun, Glow, Kitchen, Rain, Street } from './Town';
import { Letter } from './Letter';
import { paperTag, setAniso, softDot } from './textures';
import { REST, Tool, Wares } from './Tools';

const slim = (i: Pick<Item, 'form' | 'seed' | 'step' | 'mask' | 'finish'>): Shown => ({ form: i.form, seed: i.seed, step: i.step, mask: i.mask, finish: i.finish });
/** 掛け軸は大きいので、台や棚では縮めて飾る */
const scaleOf = (f: FormId, k: number) => (kindOf(f) === 'scroll' ? k * 0.62 : kindOf(f) === 'screen' ? k * 0.62 : f === 'imari' || f === 'kenzan' ? k * 0.82 : k);

const ndc = new THREE.Vector3();
/** 札は画面の外へ出さない。縦長の画面でも、どの場所へも移れるように */
const inFrame = (o: THREE.Object3D, c: THREE.Camera, s: { width: number; height: number }) => { ndc.setFromMatrixPosition(o.matrixWorld); const back = ndc.clone().applyMatrix4(c.matrixWorldInverse).z > 0; ndc.project(c); const m = 78, x = (back ? -ndc.x : ndc.x) * 0.5 + 0.5; return [Math.min(s.width - m, Math.max(m, x * s.width)), Math.min(s.height - 170, Math.max(96, (0.5 - ndc.y * 0.5) * s.height))]; };
/** 店の見取り。触れると、その場所へ移る */
function Spot({ to, at, size, name, tip, on }: { to: View; at: P3; size: P3; name: Key; tip: P3; on: boolean }) {
  const [hot, set] = useState(false), go = () => { if (to === 'bench') store.toBench(); else store.go(to); };
  useEffect(() => { document.body.style.cursor = hot && on ? 'pointer' : ''; return () => { document.body.style.cursor = ''; }; }, [hot, on]);
  if (!on) return null;
  return (
    <>
      <mesh position={at as [number, number, number]} onClick={(e) => { if (e.delta > 6) return; e.stopPropagation(); go(); }} onPointerOver={(e) => { e.stopPropagation(); set(true); sfx.hover(); }} onPointerOut={() => set(false)}><boxGeometry args={size as [number, number, number]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
      <Html position={tip as [number, number, number]} center zIndexRange={[5, 0]} calculatePosition={inFrame}><button type="button" className={`spot${hot ? ' is-hot' : ''}`} data-spot={to} onClick={go} onPointerEnter={() => set(true)} onPointerLeave={() => set(false)}><i />{t(name)}</button></Html>
    </>
  );
}
function Spots() {
  const st = useStore(), on = st.view === 'shop' && st.mode !== 'title' && !st.modal; useSettings();
  return <><Spot on={on} to="bench" at={[BENCH[0], 3, BENCH[2]]} size={[9, 5, 5]} name="goBench" tip={[BENCH[0], 6.8, BENCH[2] - 1]} /><Spot on={on && st.mode === 'play'} to="shelf" at={[-24.4, 7, 6]} size={[5, 14, 19]} name="goShelf" tip={[-23, 10.6, 4]} /><Spot on={on && st.mode === 'play'} to="counter" at={[DESK[0] + 1, 2, DESK[2]]} size={[12, 5, 6]} name={st.guest ? 'goGuest' : 'goCounter'} tip={st.guest ? [GUEST[0], 11.6, GUEST[2]] : [DESK[0], 5.6, DESK[2]]} /><Spot on={on && st.mode === 'play' && summerRoom(st.dayNo)} to="garden" at={[29, 5, -3]} size={[3, 14, 16]} name="goGarden" tip={[29, 9.6, -6]} /><Spot on={on && st.phase === 'morning'} to="market" at={[MARKET[0], 1, MARKET[2]]} size={[17, 5, 7]} name="goMarket" tip={[MARKET[0], 4.4, MARKET[2]]} /></>;
}

const PIVOT: P3 = [BENCH[0], BENCH[1] + 1.05, BENCH[2]];
function Bench() {
  const st = useStore(), near = st.view === 'bench', ses = st.session, now = ses?.now, it = st.item, [hot, set] = useState<ToolId | null>(null), shown = useMemo(() => (it ? slim(it) : null), [it]);
  const place = useMemo<P3>(() => { if (!ses) return PIVOT; const sh = shapeOf(ses.form), k = scaleOf(ses.form, 1); return [BENCH[0], BENCH[1] + 0.34 + (kindOf(ses.form) === 'scroll' ? 0.98 : kindOf(ses.form) === 'screen' ? 0.95 : Math.max(0.42, (sh.height / 2) * k)), BENCH[2]]; }, [ses]);
  const ids: ToolId[] = ['brush', 'cloth', 'fude', 'stone', 'powder', 'loupe'];
  return (
    <group>
      <group position={BENCH as [number, number, number]}>
        <Slab s={[9, 0.42, 4.6]} p={[0, -0.21, 0]} m={mat('bench', { normal: 1.2, env: 0.55 })} per={5} /><Slab s={[8.4, 0.5, 0.3]} p={[0, -0.6, 1.9]} m={mat('bench')} /><Slab s={[8.4, 0.5, 0.3]} p={[0, -0.6, -1.9]} m={mat('bench')} />
        {[-4, 4].flatMap((x) => [-1.9, 1.9].map((z) => <Slab key={`${x}${z}`} s={[0.5, 3, 0.5]} p={[x, -1.7, z]} m={mat('bench')} />))}
        <Slab s={[3, 0.03, 2.4]} p={[0, 0.012, 0.1]} m={mat('silk', { tint: 0x515b6e })} per={2.5} /><Slab s={[3.02, 0.032, 0.09]} p={[0, 0.013, 1.12]} m={mat('silk', { tint: 0xb89b62 })} per={2.5} />
        <Wares finish={st.finish} />
        {ids.map((id) => { const using = near && !!now && st.tool === id && !st.loupe && TOOLS[now].length > 0, can = near && (id === 'loupe' || (!!now && TOOLS[now].includes(id))), lift = using || (near && hot === id && can), [p, r] = REST[id]; if ((id === 'loupe' && near && st.loupe)) return null;
          return <Tooling key={id} p={p} r={r} up={lift ? 0.16 : 0} mine={using} glow={can && !using && !st.choosing} act={() => { if (near && ses) store.hold(id); }} hover={(v) => { if (near) set(v ? id : null); }}><Tool id={id} finish={st.finish ?? 'gold'} /></Tooling>; })}
        {st.opening && <Html center position={[0, 1.2, 0]}><span className="wait">{t('loading')}…</span></Html>}
      </group>
      {ses && shown && (near ? <Hold key={it!.id} place={place} table={BENCH[1]} item={shown} session={ses} scale={scaleOf(ses.form, 1)} /> : null)}
      {!near && shown && it && <group position={BENCH as [number, number, number]}><ItemView item={shown} scale={scaleOf(it.form, 1)} /></group>}
    </group>
  );
}
/** 台に置かれた道具。選べるものは、縁がほのかに光る */
function Tooling({ p, r, up, mine, glow, act, hover, children }: { p: readonly [number, number, number]; r: readonly [number, number, number]; up: number; mine: boolean; glow: boolean; act: () => void; hover: (on: boolean) => void; children: React.ReactNode }) {
  const g = useRef<THREE.Group>(null), halo = useRef<THREE.Mesh>(null); useFrame(({ clock }, dt) => { g.current!.visible = !(mine && hand.using); g.current!.position.y += (p[1] + up - g.current!.position.y) * (1 - Math.exp(-dt * 12)); if (halo.current) (halo.current.material as THREE.MeshBasicMaterial).opacity = 0.16 + 0.1 * Math.sin(clock.elapsedTime * 2.6); });
  return (
    <group ref={g} position={[p[0], p[1], p[2]]} onClick={(e) => { if (e.delta > 6) return; e.stopPropagation(); act(); }} onPointerOver={(e) => { e.stopPropagation(); hover(true); }} onPointerOut={() => hover(false)}>
      <group rotation={r as [number, number, number]}>{children}</group>
      {glow && <mesh ref={halo} rotation-x={-Math.PI / 2} position-y={0.012 - p[1] > 0.02 ? 0.03 : 0.012 - p[1]} raycast={() => undefined}><ringGeometry args={[0.34, 0.37, 56]} /><meshBasicMaterial color={0xffc873} transparent opacity={0.2} depthWrite={false} /></mesh>}
    </group>
  );
}

const LOTS = (n: number, i: number): P3 => [MARKET[0] + (i - (n - 1) / 2) * (14 / Math.max(4, n)), MARKET[1], MARKET[2] + (i % 2 ? 0.7 : -0.5)];
const HOLD_AT: P3 = [MARKET[0], MARKET[1] + 3.6, MARKET[2] + 5.4];
function Market() {
  const st = useStore(); if (st.mode !== 'play' || st.phase !== 'morning' || !st.game) return null; const near = st.view === 'market', all = st.game.offers;
  return <>{all.map((o, i) => {
    if (o.sold) return null; const shown: Shown = { form: o.form, seed: o.seed, step: 0, mask: null, finish: null };
    if (near && st.offer === o.id) return <Hold key={o.id} place={HOLD_AT} table={HOLD_AT[1] - 1.6} item={shown} session={null} scale={scaleOf(o.form, 1.35)} />;
    const p = LOTS(all.length, i); return <group key={o.id} position={p as [number, number, number]} rotation-y={(i * 37 % 10 - 5) * 0.03}><ItemView item={shown} scale={scaleOf(o.form, 1.5)} base onClick={near ? () => st.look(o.id) : undefined} /><Tag text={yen(o.price)} p={[0, 0, 2.05 - (i % 2 ? 0.5 : 0)]} /></group>;
  })}</>;
}
/** 立てた値札 */
function Tag({ text, p, tone, turn = 0 }: { text: string; p: P3; tone?: string; turn?: number }) {
  const m = useMemo(() => new THREE.MeshStandardMaterial({ map: paperTag([text], { w: 256, h: 104, size: 58, ...(tone ? { ink: tone } : {}) }), roughness: 0.95 }), [text, tone]); useEffect(() => () => { m.map!.dispose(); m.dispose(); }, [m]);
  return <group position={p as [number, number, number]} rotation-y={turn}><mesh material={m} position={[0, 0.27, 0]} rotation-x={-0.28} castShadow><boxGeometry args={[1.3, 0.53, 0.025]} /></mesh></group>;
}
const SHOWN = (['raku', 'seiji', 'natsume'] as const).map((f) => slim(SAMPLE(f)));
function Shelf() {
  const st = useStore(), list = st.mode === 'play' && st.game ? onShelf(st.game) : null, near = st.view === 'shelf';
  if (!list) return <>{SHOWN.map((s, i) => <group key={s.form} position={SLOTS[i] as [number, number, number]} rotation-y={Math.PI / 2}><ItemView item={s} scale={scaleOf(s.form, 1.9)} /></group>)}</>;
  return <>{list.map((i, k) => <group key={i.id} position={SLOTS[k] as [number, number, number]} rotation-y={Math.PI / 2}><ItemView item={slim(i)} scale={scaleOf(i.form, 1.9)} base richGold={st.has('gold')} onClick={near ? () => { st.chosen = i.id; sfx.pick(); st.poke(); } : undefined} /><Tag text={yen(priceOf(i, i.shelf!.tier))} p={[1.35, 0.02, 1.3]} tone={i.shelf!.tier === 'collector' ? '#a3271c' : i.shelf!.tier === 'bold' ? '#7a5a1c' : undefined} />{near && st.chosen === i.id && <mesh rotation-x={-Math.PI / 2} position-y={0.04}><ringGeometry args={[1.32, 1.4, 64]} /><meshBasicMaterial color={0xffc873} transparent opacity={0.8} /></mesh>}</group>)}</>;
}

/** 見比べの境。画面の縦線をそのまま空間の面にして、左に直す前、右に直した後だけを残す */
function Versus({ before, after }: { before: Parts | null; after: Parts | null }) {
  const at = useRef(0.94), rig = useRef<THREE.Group>(null), L = useMemo(() => new THREE.Plane(), []), R = useMemo(() => new THREE.Plane(), []), word = (s: string) => paper(384, 96, (g) => { g.font = "700 54px 'Shippori Mincho', 'Hiragino Mincho ProN', serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = '#000'; g.shadowBlur = 12; g.fillStyle = '#f3e8d2'; g.fillText(s, 192, 50); }), words = useMemo(() => [word(t('before')), word(t('after'))] as const, []), n = useMemo(() => new THREE.Vector3(), []);
  useEffect(() => { const cut = (p: Parts | null, plane: THREE.Plane | null) => { if (p) [p.body, ...p.pieces].forEach((m) => m.traverse((o) => { if (o instanceof THREE.Mesh) for (const x of [o.material, o.customDepthMaterial].flat() as (THREE.Material | undefined)[]) if (x) { x.clippingPlanes = plane ? [plane] : null; x.needsUpdate = true; } })); }; cut(before, L); cut(after, R); return () => cut(after, null); }, [before, after, L, R]);
  useEffect(() => () => words.forEach((w) => w.dispose()), [words]);
  useFrame(({ camera: c }, dt) => {
    const to = store.split ?? 0.5; at.current += (to - at.current) * (1 - Math.exp(-dt * 14)); const cam = c as THREE.PerspectiveCamera, tall = Math.tan((cam.fov * Math.PI) / 360), x = (at.current * 2 - 1) * tall * cam.aspect; cam.updateMatrixWorld();
    n.set(1, 0, x).normalize().transformDirection(cam.matrixWorld); R.setFromNormalAndCoplanarPoint(n, cam.position); L.copy(R).negate();
    const g = rig.current!; g.position.copy(cam.position); g.quaternion.copy(cam.quaternion); const s = Math.min(1, cam.aspect * 0.9) * tall; g.children.forEach((m, i) => { if (!i) { m.position.set(x, 0, -1); m.scale.set(0.0045 * tall, tall * 2, 1); } else { m.position.set(x + (i === 1 ? -1 : 1) * 0.5 * s, 0.7 * tall, -1); m.scale.set(0.46 * s, 0.115 * s, 1); } });
  });
  return createPortal(<group ref={rig}>{[null, ...words].map((w, i) => <mesh key={i} renderOrder={50 + i}><planeGeometry args={[1, 1]} /><meshBasicMaterial map={w} color={w ? 0xffffff : 0xe2b65c} transparent depthTest={false} depthWrite={false} toneMapped={false} fog={false} /></mesh>)}</group>, useThree((s) => s.scene));
}
/** 撮影台。店を消して、品だけを照らす */
function Studio() {
  const ph = useSel((s) => s.photo), rich = useSel((s) => s.has('gold')), q = useSettings().quality, shot = useSel((s) => s.shot), root = useRef<THREE.Group>(null), shade = useMemo(softDot, []), shown = useMemo(() => (ph ? slim(ph) : null), [ph]), parts = useParts(shown, false, rich), versus = useSel((s) => s.split !== null), first = useMemo<Shown | null>(() => (ph && versus ? { form: ph.form, seed: ph.seed, step: 0, mask: null, finish: null } : null), [ph, versus]), old = useParts(first), past = useRef<THREE.Group>(null);
  const form = ph?.form ?? 'raku', sh = shapeOf(form), flat = kindOf(form) === 'scroll', k = flat ? 0.5 : 1 / Math.max(sh.radius * 1.15, sh.height * 0.8), tall = flat ? SHEET.h * k : sh.height * k, gap = shown ? pieceGap(shown) : false;
  useEffect(() => { hand.pivot.set(0, 0.42 + tall / 2, 0); hand.reach = flat ? 1.5 : Math.max(sh.radius * k, tall / 2) * 1.35; }, [tall, sh, k, flat]);
  useEffect(() => { const g = root.current; if (!parts || !g) return; g.rotation.y = flat ? 0 : parts.front - 0.35; g.add(parts.body); parts.pieces.forEach((m, i) => { if (flat) m.position.set((i ? 1 : -1) * (SHEET.w / 2 + 0.13), -0.06, 0); if (!gap) g.add(m); }); return () => { g.clear(); }; }, [parts, flat, gap]);
  useEffect(() => { const g = past.current; if (!old || !g) return; g.add(old.body); old.pieces.forEach((m, i) => { if (flat) m.position.set((i ? 1 : -1) * (SHEET.w / 2 + 0.13), -0.06, 0); if (!pieceGap({ form, step: 0 })) g.add(m); }); return () => { g.clear(); }; }, [old, flat, form]);
  useFrame(({ clock }, dt) => { if (!root.current) return; if (past.current) past.current.rotation.copy(root.current.rotation); const s = shot === 'turn' ? 0.5 : shot === 'drift' ? 0.16 : 0.1; if (flat) root.current.rotation.y = Math.sin(reel.t * 0.35) * (shot === 'turn' ? 0.85 : 0.35); else root.current.rotation.y += dt * s; if (parts) parts.material.u.uTime.value = clock.elapsedTime; if (Math.random() < dt * 5) emit('gold', new THREE.Vector3((Math.random() - 0.5) * 5, STAGE[1] + 2.4 + Math.random() * 1.2, (Math.random() - 0.5) * 4), null, 1, 0.1); });
  return (
    <group position={STAGE as [number, number, number]}>
      <mesh rotation-x={-Math.PI / 2} receiveShadow><circleGeometry args={[16, 64]} />{q === 'low' ? <meshStandardMaterial color={0x0a0807} roughness={0.9} /> : <MeshReflectorMaterial blur={[260, 90]} resolution={q === 'high' ? 1024 : 512} mixBlur={1} mixStrength={9} roughness={0.75} depthScale={0.7} minDepthThreshold={0.3} maxDepthThreshold={1.3} color="#0c0a09" metalness={0.5} mirror={0} />}</mesh>
      <mesh position-y={0.2} castShadow receiveShadow><cylinderGeometry args={[1.42, 1.5, 0.4, 96]} /><meshStandardMaterial color={0x0b0909} roughness={0.55} /></mesh>
      <mesh position-y={0.4} rotation-x={Math.PI / 2}><torusGeometry args={[1.41, 0.012, 10, 128]} /><meshStandardMaterial color={0xd8a24a} metalness={1} roughness={0.3} /></mesh>
      {/* 高台の下の、柔らかな影 */}
      <mesh rotation-x={-Math.PI / 2} position-y={0.404} scale={flat ? [1.5, 0.5, 1] : [Math.max(0.35, sh.radius * k) * 1.9, Math.max(0.35, sh.radius * k) * 1.9, 1]}><planeGeometry args={[1, 1]} /><meshBasicMaterial map={shade} color={0x000000} transparent opacity={0.9} depthWrite={false} toneMapped={false} /></mesh>
      <mesh position-y={4} scale={[1, 0.8, 1]}><sphereGeometry args={[17, 40, 24]} /><meshBasicMaterial color={0x090706} side={THREE.BackSide} /></mesh>
      <group position-y={0.41 + (flat ? 0.04 : 0)} scale={k}><group ref={root} /><group ref={past} /></group>{versus && old && parts && <Versus before={old} after={parts} />}
    </group>
  );
}
function Boot() { const gl = useThree((s) => s.gl), scene = useThree((s) => s.scene), camera = useThree((s) => s.camera); useEffect(() => { gl.localClippingEnabled = true; setAniso(gl.capabilities.getMaxAnisotropy()); if (import.meta.env.DEV) Object.assign(window, { __stage: { gl, scene, camera } }); }, [gl, scene, camera]); return null; }

export function Stage() {
  const photo = useSel((s) => s.view === 'photo'), letter = useSel((s) => s.view === 'letter'), { quality } = useSettings(), cap = quality === 'high' ? 1.75 : quality === 'medium' ? 1.35 : 1, most = Math.min(window.devicePixelRatio || 1, cap), [k, set] = useState(1);
  return (
    <Canvas className="stage" shadows={{ type: THREE.PCFShadowMap }} dpr={Math.max(0.6, most * k)} camera={{ fov: 54, near: 0.25, far: 420, position: [3.5, 12, 22] }} gl={{ antialias: quality === 'low', powerPreference: 'high-performance', toneMapping: THREE.ACESFilmicToneMapping, preserveDrawingBuffer: false }}>
      <color attach="background" args={[0x0b0908]} />
      {/* 描画が追いつかないときは、解像度を少しずつ下げて滑らかさを守る */}
      <PerformanceMonitor flipflops={4} onDecline={() => set((x) => Math.max(0.55, x * 0.86))} onIncline={() => set((x) => Math.min(1, x * 1.1))} />
      <Boot /><Rig /><Lights />
      <group visible={!photo}><Room /><Street /><Garden /><Kitchen /><Era /><Rain /><Daylight /><Glow /><GardenSun />{letter && <Letter />}{!photo && <><Bench /><Market /><Shelf /><People /><Spots /></>}</group>
      {photo && <Studio />}
      <Motes /><Lens /><Effects />
    </Canvas>
  );
}
