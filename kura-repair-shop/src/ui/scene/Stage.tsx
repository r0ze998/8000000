/** 店の全景。立ち位置ごとに、触れる物を入れ替える */
import { Html, MeshReflectorMaterial } from '@react-three/drei';
import { Canvas, createPortal, useFrame, useThree } from '@react-three/fiber';
import { Beat } from './Beat';
import { dprOf } from './pace';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { kindOf, onShelf, orderOf, priceOf, restKind, stepsOf, summerRoom, type ToolId } from '../../engine';
import { toolsOf } from '../../craft/session';
import { SHEET, shapeOf } from '../../craft/surface';
import { t, yen, type Key } from '../i18n';
import { settings, useSettings } from '../settings';
import { sfx } from '../sound';
import { SAMPLE, store, useSel, useStore, type View } from '../store';
import { paper } from './doll';
import { Effects } from './Effects';
import { Fair } from './Fair';
import { INDOOR } from './Fuse';
import { hand } from './hand';
import { Hold } from './Hold';
import { ItemView, pieceGap, scaleOf, slim, useParts, type Shown } from './ItemView';
import type { Parts } from './itemParts';
import { Lens } from './Lens';
import { Furo } from './Furo';
import { Kura } from './Kura';
import { Lights } from './Lights';
import { Mise } from './Mise';
import { Motes, emit } from './Motes';
import { Aruji, Keeper } from './Aruji';
import { GIVE } from './life';
import { Kitano } from './Kitano';
import { People, arrival } from './People';
import { BENCH, DESK, FURO, OFFERED, GUEST, MARKET, PATRON, SALE, SHOW, SLOTS, STAGE, type P3 } from './places';
import { nearFirst } from './order';
import { Rig, reel } from './Rig';
import './shade';
import { Room } from './Room';
import { Daylight, Era, Garden, GardenSun, Glow, Kitchen, Rain, Street } from './Town';
import { Letter } from './Letter';
import { TaleSet } from './TaleSet';
import { paperTag, setAniso, softDot, taleKit } from './textures';
import { Tool, restOf } from './Tools';
import { BenchTop } from './Bench';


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
  return <><Spot on={on} to="bench" at={[BENCH[0], 3, BENCH[2]]} size={[9, 5, 5]} name="goBench" tip={[BENCH[0], 6.8, BENCH[2] - 1]} /><Spot on={on && st.mode === 'play'} to="shelf" at={[-18, 5, -33]} size={[15, 14, 2]} name="goShelf" tip={[-18, 9, -32]} /><Spot on={on && st.mode === 'play'} to="counter" at={[DESK[0] + 1, 2, DESK[2]]} size={[12, 5, 6]} name={st.guest ? 'goGuest' : 'goCounter'} tip={st.guest ? [GUEST[0], 11.6, GUEST[2]] : [DESK[0], 5.6, DESK[2]]} /><Spot on={on && st.mode === 'play'} to="furo" at={[FURO[0], 1.6, FURO[2]]} size={[5.4, 3.2, 3.4]} name="furo" tip={[FURO[0] - 0.4, 3.9, FURO[2]]} /><Spot on={on && st.mode === 'play' && summerRoom(st.dayNo)} to="garden" at={[29, 5, -3]} size={[3, 14, 16]} name="goGarden" tip={[29, 9.6, -6]} /><Spot on={on && st.mode === 'play' && st.phase === 'morning'} to="market" at={[0, 4, -33]} size={[18, 15, 2]} name={`out_${st.outing}`} tip={[1.5, 9.4, -32]} /></>;
}

const PIVOT: P3 = [BENCH[0], BENCH[1] + 1.05, BENCH[2]];
function Bench() {
  const st = useStore(), near = st.view === 'bench', ses = st.session, now = ses?.now, it = st.item, [hot, set] = useState<ToolId | null>(null), shown = useMemo(() => (it ? slim(it) : null), [it]);
  const place = useMemo<P3>(() => { if (!ses) return PIVOT; const sh = shapeOf(ses.form), k = scaleOf(ses.form, 1); return [BENCH[0], BENCH[1] + 0.34 + (kindOf(ses.form) === 'scroll' ? 0.98 : kindOf(ses.form) === 'screen' ? 0.95 : Math.max(0.42, (sh.height / 2) * k)), BENCH[2]]; }, [ses]);
  // その品に使う道具だけを出す
  const kind = it ? kindOf(it.form) : 'ceramic', road = stepsOf(it ?? { form: 'raku', step: 0, did: [], read: {}, old: null }), ids = (['brush', 'cloth', 'blade', 'hera', 'fude', 'stone', 'powder', 'loupe'] as const).filter((id) => id === 'loupe' || road.some((q) => toolsOf(q.step, kind, ses?.trace ?? null).includes(id))), kit = st.kit;
  return (
    <group>
      <group position={BENCH as [number, number, number]}>
        <BenchTop kind={kind} finish={st.finish} />
        {ids.map((id) => { const using = near && !!now && st.tool === id && !st.loupe && kit.length > 0, can = near && (id === 'loupe' || kit.includes(id)), lift = using || (near && hot === id && can), [p, r] = restOf(id, now); if ((id === 'loupe' && near && st.loupe)) return null;
          return <Tooling key={id} p={p} r={r} up={lift ? 0.16 : 0} mine={using} glow={can && !using && !st.choosing} act={() => { if (near && ses) store.hold(id); }} hover={(v) => { if (near) set(v ? id : null); }}><Tool id={id} step={now} finish={st.finish ?? 'gold'} fine={id === 'brush' ? st.gear.brush : id === 'fude' && st.gear.fude} /></Tooling>; })}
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
    const p = LOTS(all.length, i); return <group key={o.id} position={p as [number, number, number]} rotation-y={(i * 37 % 10 - 5) * 0.03}><ItemView item={shown} scale={scaleOf(o.form, 1.5)} base onClick={near ? () => st.look(o.id) : undefined} /><Tag text={yen(o.price)} p={[0, 0, 2.05]} /></group>;
  })}</>;
}
/** 立てた値札 */
function Tag({ text, p, tone, turn = 0 }: { text: string; p: P3; tone?: string; turn?: number }) {
  const m = useMemo(() => new THREE.MeshStandardMaterial({ map: paperTag([text], { w: 256, h: 104, size: 58, ...(tone ? { ink: tone } : {}) }), roughness: 0.95 }), [text, tone]); useEffect(() => () => { m.map!.dispose(); m.dispose(); }, [m]);
  return <group position={p as [number, number, number]} rotation-y={turn}><mesh material={m} position={[0, 0.27, 0]} rotation-x={-0.28} castShadow><boxGeometry args={[1.3, 0.53, 0.025]} /></mesh></group>;
}
const SHOWN = (['raku', 'seiji', 'natsume'] as const).map((f) => slim(SAMPLE(f)));
/** 作業場の棚。預かった品と、直し終えて行き先を待つ品 */
function Shelf() {
  const st = useStore(), list = st.mode === 'play' && st.game ? st.game.items.filter((i) => !i.shelf && i.id !== st.item?.id && !(i.dry !== null && restKind(i.form) === 'urushi') && orderOf(st.game!, i.order)?.state !== 'waiting' && (i.order !== null || i.step > 0 || i.result)).slice(0, SLOTS.length).map(slim) : SHOWN;
  return <>{list.map((s, k) => <group key={`${s.form}${s.seed}`} position={SLOTS[k] as [number, number, number]} rotation-y={Math.PI / 2}><ItemView item={s} scale={scaleOf(s.form, 1.9)} /></group>)}</>;
}
/** 客が差し出した品。風呂敷を敷いて、上がり口に置く */
const cloth = new THREE.PlaneGeometry(3.9, 3.9, 30, 30).rotateX(-Math.PI / 2); { const p = cloth.attributes.position!; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), r = Math.max(Math.abs(x), Math.abs(z)) / 1.95; p.setY(i, 0.12 + 0.07 * r * r * (1 + Math.sin(x * 5 + z * 2.3) * Math.cos(z * 4.1 - x)) + 0.01 * Math.sin(x * 9)); p.setX(i, x * (1 - 0.05 * Math.cos(z * 1.6))); } cloth.computeVertexNormals(); }
function Offered() {
  const st = useStore(), o = st.guest, i = o && st.game?.items.find((q) => q.id === o.item), bowl = st.view === 'counter' ? st.bowl : null, at = bowl ?? (st.view === 'counter' && i ? slim(i) : null), m = useMemo(() => new THREE.MeshStandardMaterial({ color: 0x5d4a86, roughness: 0.75, side: THREE.DoubleSide }), []); useEffect(() => () => m.dispose(), [m]);
  const box = useRef<THREE.Group>(null); useFrame(() => { const g = box.current; if (!g) return; const k = settings().motion && !bowl ? Math.max(0, Math.min(1, (arrival.since - GIVE[0]) / (GIVE[1] - GIVE[0]))) : 1, e = k * k * (3 - 2 * k); g.visible = k > 0; g.position.set(OFFERED[0] + (GUEST[0] - OFFERED[0]) * (1 - e), OFFERED[1] + 1.1 * Math.sin(e * Math.PI * 0.5 + Math.PI * 0.5), OFFERED[2] - 3.4 * (1 - e)); });
  if (!at) return null; const tall = kindOf(at.form) === 'scroll' || kindOf(at.form) === 'screen';
  return <group ref={box} visible={false} position={OFFERED as [number, number, number]} rotation-y={0.12}>{!tall && <mesh geometry={cloth} material={m} rotation-y={0.7} receiveShadow castShadow />}<group position-y={0.14}><ItemView close item={at} scale={scaleOf(at.form, tall ? 1.9 : 1.75)} base /></group></group>;
}
/** 店の間に並べた品 */
function ForSale() {
  const st = useStore(), list = st.game ? onShelf(st.game) : [], near = st.phase !== 'evening';
  return <group position={SALE as [number, number, number]}>{list.map((i, k) => <group key={i.id} position={SHOW[k] as [number, number, number]}><ItemView item={slim(i)} scale={scaleOf(i.form, 1.75)} base richGold={st.has('gold')} onClick={near ? () => { st.chosen = i.id; sfx.pick(); st.poke(); } : undefined} /><Tag text={yen(priceOf(i, i.shelf!.tier))} p={[0.9, 0.02, 1.9]} tone={i.shelf!.tier === 'collector' ? '#a3271c' : i.shelf!.tier === 'bold' ? '#7a5a1c' : undefined} />{near && st.chosen === i.id && <mesh rotation-x={-Math.PI / 2} position-y={0.06}><ringGeometry args={[1.32, 1.4, 64]} /><meshBasicMaterial color={0xffc873} transparent opacity={0.8} /></mesh>}</group>)}</group>;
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
  const ph = useSel((s) => s.photo), rich = useSel((s) => s.has('gold')), q = useSettings().quality, shot = useSel((s) => s.shot), root = useRef<THREE.Group>(null), shade = useMemo(softDot, []), shown = useMemo(() => (ph ? slim(ph) : null), [ph]), parts = useParts(shown, false, rich), versus = useSel((s) => s.split !== null), first = useMemo<Shown | null>(() => (ph && versus ? { form: ph.form, seed: ph.seed, step: 0, mask: null, finish: null, trace: ph.trace } : null), [ph, versus]), old = useParts(first), past = useRef<THREE.Group>(null);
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
/** 初めての人には、表紙を見ている間に、話の茶碗を割っておく */
const foresee = () => { const id = store.untold('intro') ? setTimeout(() => void taleKit(), 1500) : 0; return () => clearTimeout(id); };
function Boot() { useEffect(foresee, []); const gl = useThree((s) => s.gl), scene = useThree((s) => s.scene), camera = useThree((s) => s.camera); useEffect(() => { gl.localClippingEnabled = true; nearFirst(gl, camera); setAniso(Math.min(gl.capabilities.getMaxAnisotropy(), settings().quality === 'high' ? 8 : 4)); if (import.meta.env.DEV) Object.assign(window, { __stage: { gl, scene, camera } }); }, [gl, scene, camera]); return null; }

/** 店の奥の物。通りへ出て小物の層が消えている間は、これも描かない */
function Inside({ children }: { children: React.ReactNode }) { const g = useRef<THREE.Group>(null); useFrame(({ camera }) => { g.current!.visible = camera.layers.isEnabled(INDOOR); }); return <group ref={g}>{children}</group>; }
/** 窓の大きさ。画素の上限を決めるのに使う */
function useWide() { const [v, set] = useState([window.innerWidth, window.innerHeight] as const); useEffect(() => { const f = () => set([window.innerWidth, window.innerHeight]); window.addEventListener('resize', f); return () => window.removeEventListener('resize', f); }, []); return v; }
export function Stage() {
  const tale = useSel((s) => s.tale), lit = useSel((s) => s.tale !== null && s.lit), photo = useSel((s) => s.view === 'photo'), away = useSel((s) => s.view === 'market'), sale = useSel((s) => s.view === 'shelf'), vault = useSel((s) => s.view === 'vault'), walk = useSel((s) => s.view === 'walk'), evening = useSel((s) => s.phase === 'evening'), letter = useSel((s) => s.view === 'letter'), { quality } = useSettings(), [w, h] = useWide(), [ease, setEase] = useState({ k: 1, trim: 0 as 0 | 1 | 2 });
  return (
    <Canvas className="stage" frameloop="never" shadows={{ type: THREE.PCFShadowMap }} dpr={dprOf(quality, window.devicePixelRatio || 1, w, h, ease.k)} camera={{ fov: 54, near: 0.25, far: 420, position: [3.5, 12, 22] }} gl={{ antialias: quality === 'low', powerPreference: 'high-performance', toneMapping: THREE.ACESFilmicToneMapping, preserveDrawingBuffer: false }}>
      <color attach="background" args={[0x0b0908]} />
      {/* 描く間合いを取る。追いつかないときは、画素と仕上げを少しずつ減らして滑らかさを守る */}
      <Beat key={quality} onEase={setEase} />
      <Boot /><Rig /><Lights />
      <group visible={!photo && !away && !sale && !vault && !walk && !lit}><Room /><Street /><Garden /><Kitchen /><Era /><Rain /><Daylight /><Glow /><GardenSun />{letter && <Letter />}{!photo && <><Inside><Bench /><Shelf /><Furo /><Offered /></Inside>{!sale && <><People /><Aruji /></>}<Spots /></>}</group>
      {/* 金継ぎの話。舞台が立つまでは、暗幕の裏で店を一度描いておく */}
      {tale && <TaleSet key={tale} id={tale} />}
      {away && <><Fair /><Market /></>}{sale && <><Mise /><ForSale />{evening && <><People at={PATRON} /><Keeper /></>}</>}{vault && <Kura />}{walk && <Kitano />}{photo && <Studio />}
      <Motes /><Lens /><Effects trim={ease.trim} />
    </Canvas>
  );
}
