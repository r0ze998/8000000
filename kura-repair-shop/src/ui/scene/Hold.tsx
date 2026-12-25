/** 品を手に持つ。回す・寄る・道具を当てる・破片をはめる。作業台と縁台の両方で使う */
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { ROWS, STEPS, kindOf, type Row, type Spot, type StepId, type ToolId } from '../../engine';
import { cluesOf } from '../../craft/fracture';
import { CARRY, TOOLS, WASH, radiusOf, type Session } from '../../craft/session';
import { shapeOf, type V3 } from '../../craft/surface';
import { rub, rubStop, sfx, type RubKind } from '../sound';
import { settings } from '../settings';
import { store, useSel, type Feel } from '../store';
import { hand, zoomBy } from './hand';
import { build, type Parts } from './itemParts';
import { pieceGap, scatter, useParts, type Shown } from './ItemView';
import { emit, type MoteKind } from './Motes';
import type { P3 } from './places';
import { Tool, ragMat, tipMat } from './Tools';

const V = () => new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
interface Loose { mesh: THREE.Mesh; home: THREE.Vector3; mid: THREE.Vector3; p: THREE.Vector3; q: THREE.Quaternion; restP: THREE.Vector3; restQ: THREE.Quaternion; /** はまる途中（1→0） */ settle: number; /** ずれて見える量（1→0） */ slip: number }
/** 触れる所のうち、これより多く外れていたら知らせる。広い道具ほど、線の外も一緒に触れる */
const STRAY: Partial<Record<StepId, number>> = { urushi: 0.6, makie: 0.6, lining: 0.6, togi: 0.9, maki: 0.96, haku: 0.6 };
const BLACK = new THREE.Color(0x140604), HAIR = new THREE.Color(0x4a3a2c);
const PIERCE = 0.38;
const RAG = new THREE.Color(0xdfe2e4), MUD = new THREE.Color(0x4a3a28), DUST = new THREE.Color(0xb39d80), SOOT = new THREE.Color(0x4d4238), mix = new THREE.Color();
/** 工程ごとの、見やすい向き [倒し, 回し] */
const POSE: Partial<Record<StepId, [number, number]>> = { lining: [0, Math.PI] };
const isLoupe = () => store.loupe;

export function Hold({ place, table, item, session, scale }: { place: P3; /** 台の高さ。破片を並べる */ table: number; item: Shown | null; session: Session | null; scale: number }) {
  const { gl, camera } = useThree(), finish = useSel((s) => s.finish), step = useSel((s) => s.session?.step ?? -1), tool = useSel((s) => s.tool), loupe = useSel((s) => s.loupe), fine = useSel((s) => s.has('loupe')), rich = useSel((s) => s.has('gold')), burst = useSel((s) => s.burst), found = useSel((s) => (s.offer !== null ? s.lot?.found : s.item?.found) ?? false), marked = useSel((s) => (s.offer !== null ? s.lot?.mark : s.item?.mark) ?? false);
  const shown = useParts(session ? null : item, true), [made, setMade] = useState<Parts | null>(null), form = session?.form ?? item?.form ?? 'raku', kind = kindOf(form), flat = kind === 'scroll', wide = kind === 'screen', relic = useSel((s) => (s.offer !== null ? s.lot : s.item)?.truth ?? null), seenRows = useSel((s) => (s.offer !== null ? s.lot : s.item)?.seen.join() ?? '');
  const parts = session ? made : shown, sh = shapeOf(form), mid = useMemo(() => new THREE.Vector3(0, sh.height / 2, 0), [sh]);
  const spin = useRef<THREE.Group>(null), inner = useMemo(() => new THREE.Group(), []), bits = useMemo(() => new THREE.Group(), []), cursor = useRef<THREE.Group>(null), loose = useRef<Loose[]>([]), seen = useRef(-1), dwell = useRef(0);

  // 軸先の色は選んだ仕上げで変わるので、選び直したら組み直す
  const knob = flat ? finish : null;
  useEffect(() => { if (!session) { setMade(null); return; } const p = build(session.form, session.broken, session.mask, session.map, knob, true); setMade(p); return () => { setMade(null); p.dispose(); }; }, [session, knob]);
  useEffect(() => { if (parts && session) { parts.dress(session.step, finish, true, rich && finish === 'gold'); seen.current = -1; } }, [parts, session, step, finish, rich]);

  useEffect(() => { if (parts && relic) parts.sign(relic); }, [parts, relic]);

  // 器の本体と、外れている破片を並べる
  useEffect(() => {
    if (!parts) return; hand.parts = parts; inner.add(parts.body);
    const n = parts.pieces.length, r = sh.radius * scale;
    loose.current = parts.pieces.map((mesh, k) => {
      const home = session ? new THREE.Vector3(...session.shards[k]!.home) : (() => { const c = V(); mesh.geometry.computeBoundingBox(); if (flat) c.set((k ? 1 : -1) * (sh.radius + 0.13), -0.06, 0); else mesh.geometry.boundingBox!.getCenter(c); return c; })();
      const s = scatter(k, n, r), side = k % 2 ? 1 : -1, row = Math.floor(k / 2); if (session) s.p.set(side * (r + 0.5 + row * 0.16), 0.13, 0.62 - row * 0.85); if (flat) { s.p.set((k ? 1 : -1) * 1.75, 0.14, 0.95); s.q.setFromEuler(new THREE.Euler(0, k ? -0.4 : 0.4, 0)); } s.p.y += table - place[1];
      bits.add(mesh); return { mesh, home, mid: flat ? V() : home.clone(), p: s.p.clone(), q: s.q.clone(), restP: s.p, restQ: s.q, settle: 0, slip: 0 };
    });
    return () => { hand.parts = null; inner.clear(); bits.clear(); loose.current = []; };
  }, [parts, inner, bits, session, sh, scale, flat, table, place]);

  // 工程が変わったら、直す所が正面に来るように回す
  const front = useMemo(() => { if (!session || kind === 'scroll' || kind === 'screen') return 0; const s = session.broken.paths; let x = 0, z = 0; const o: V3 = [0, 0, 0]; for (const p of s) for (const [a, b] of p.line) { session.shape.patches[p.patch]!.pos(a, b, o); x += o[0]; z += o[2]; } return Math.hypot(x, z) < 1 ? 0 : -Math.atan2(x, z); }, [session, kind]);
  const base = wide ? -0.42 : flat ? -0.62 : sh.height > 1.2 ? 0.1 : sh.height < 0.4 ? 0.7 : 0.34;
  useEffect(() => { const now = session?.now, p = now && POSE[now]; hand.pivot.set(...place); hand.reach = (wide ? 2.35 : flat ? 2.4 : Math.max(sh.radius * 1.16, sh.height * 0.62) * 1.5) * scale; if (p) hand.turn.face(base + p[0], p[1] + front); else hand.turn.face(base, front, !session || session.step === 0); }, [session, step, front, base, place, sh, flat, scale, item?.seed]);
  useEffect(() => { hand.zoom = 1.25; hand.want = 1; }, [session, item?.seed, item?.form]);
  useEffect(() => { if (burst && spin.current) for (let i = 0; i < 70; i++) { const a = Math.random() * 7, r = sh.radius * scale; emit('spark', V().set(place[0] + Math.cos(a) * r, place[1] + (Math.random() - 0.5) * r * 1.2, place[2] + Math.sin(a) * r), UP, 1, 0.1); } }, [burst]);

  /* ---- 指先 ---- */
  const act = useMemo(() => {
    const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), inv = new THREE.Matrix4(), a = V(), b = V(), nrm = V(), plane = new THREE.Plane(); ray.firstHitOnly = true;
    let mode: 'none' | 'turn' | 'rub' | 'drag' = 'none', stuck = false, fresh = false, px = 0, py = 0, speed = 0, last = 0, grabbed = -1, near = 2, measured = 0, idle = 0, held = 0, stray = 0, rough = 0, scrape = 0; const at = V(), touches = new Map<number, { x: number; y: number }>(); let pinch = 0, hoverHit = false;
    const aim = (x: number, y: number) => { const r = gl.domElement.getBoundingClientRect(); ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera); };
    /** 触れられる面。洗う間は、外れた破片も拭ける */
    const solid = () => { const p = hand.parts; return p ? [p.body, ...loose.current.filter((_, k) => !session || session.now === 'dust' || session.shards[k]?.placed).filter(() => !item || !pieceGap(item) || !!session).map((l) => l.mesh)].filter((m) => m.geometry.attributes.wall) : []; };
    const hit = (x: number, y: number) => { aim(x, y); return ray.intersectObjects(solid(), false)[0] ?? null; };
    const wall = (h: THREE.Intersection) => ((h.object as THREE.Mesh).geometry.attributes.wall as THREE.BufferAttribute).getX(h.face!.a) > 0.5;
    const local = (w: THREE.Vector3, o: THREE.Object3D = inner) => a.copy(w).applyMatrix4(inv.copy(o.matrixWorld).invert());
    const gauge = (force = false) => { const t = performance.now(); if (force || t - measured > 240) { measured = t; store.measure(); } };
    const active = (): StepId | null => (store.choosing || !session ? null : session.now);

    const work = (x: number, y: number, t: number) => {
      const now = active(), h = hit(x, y), u = hand.parts?.material.u; if (!now || !u) return;
      if (!h || wall(h)) { session!.lift(); return; }
      const l = local(h.point, h.object), g = store.gear, dist = at.distanceTo(h.point), dt = Math.max(0.004, t - last); speed += (Math.min(9, dist / dt / scale) - speed) * 0.5; last = t; at.copy(h.point);
      nrm.copy(h.face!.normal); const out = session!.touch(store.tool, [l.x, l.y, l.z], [nrm.x, nrm.y, nrm.z], [h.uv!.x, h.uv!.y], g, t, now === 'lining', h.object !== hand.parts!.body && now === 'dust');
      const world = b.copy(nrm).transformDirection(h.object.matrixWorld), kindOfRub: RubKind = (now === 'urushi' || now === 'makie' || now === 'coat') && out.ink < 0.2 ? 'fude' : now === 'urushi' || now === 'makie' || now === 'coat' ? 'urushi' : now === 'press' ? 'paper' : now === 'lining' ? 'fude' : (store.tool as RubKind);
      rub(kindOfRub, Math.max(now === 'maki' ? 2 : 0.6, speed), STRAY[now] && out.off > STRAY[now] ? (now === 'togi' ? 0 : 0.3) : Math.max(WASH.has(now) ? 0 : 0.08, out.soil)); store.teach('work');
      // きれいな所や、落ちない汚れをこすり続けたら、手元の言葉で知らせる
      if (WASH.has(now)) { const step = Math.min(0.1, dt); idle = out.soil < 0.05 ? idle + step : 0; held = out.stuck > 0.6 && out.soil > 0.12 ? held + step : 0; store.sense(idle > 0.5 ? 'clean' : held > 0.5 ? 'stuck' : out.soil > 0.08 && out.stuck < 0.4 ? null : store.feel); if (store.tool === 'cloth') hand.rag = Math.min(1, hand.rag + out.removed * 1.6); }
      else { const step = Math.min(0.1, dt), lost = !!STRAY[now] && out.off > STRAY[now]; hand.ink = out.ink; stray = lost ? stray + step : 0; idle = !lost && out.soil < 0.06 ? idle + step : 0; rough = (now === 'urushi' || now === 'makie' || now === 'coat') && out.speed > 3.2 ? rough + step : 0;
        const f: Feel | null = CARRY[now] && out.ink < 0.12 ? 'dry' : rough > 0.12 ? 'fast' : stray > 0.3 ? 'off' : idle > 0.6 ? 'clean' : null; if (f || (out.soil > 0.15 && !lost) || store.feel === 'dry') store.sense(f); }
      const got = out.removed + out.worn; let m: MoteKind | null = null, n = 0, tint: number | undefined;
      if (now === 'dust' || now === 'stain') { m = store.tool === 'cloth' ? 'water' : 'dust'; n = store.tool === 'cloth' ? (out.removed > 0.0004 ? Math.min(4, 1 + got * 500) : 0) : Math.min(7, out.removed * 900); tint = mix.copy(DUST).lerp(SOOT, out.tone).getHex(); }
      else if (now === 'rust') { m = 'rust'; n = Math.min(9, got * 1500); } else if (now === 'polish') { m = 'lacquer'; n = Math.min(5, got * 1100); }
      else if (now === 'togi') { const cut = out.removed + out.laid; m = 'lacquer'; n = cut > 0.00004 ? Math.min(6, 1 + cut * 1500) : out.off > 0.9 && Math.random() < 0.3 ? 1 : 0; if (out.off > 0.9) tint = 0xd8d2c4; }
      else if (now === 'tea') { m = 'water'; n = out.laid > 0.0006 ? 1 + (Math.random() < 0.4 ? 1 : 0) : 0; tint = 0x8a5a2c; } else if (now === 'haku' && store.finish !== 'scar') { m = 'gold'; n = out.laid > 0.0003 ? 1 + Math.random() * 2 : 0; }
      else if (now === 'maki') { m = store.finish === 'silver' ? 'silver' : store.finish === 'red' ? 'red' : 'gold'; n = 2 + Math.random() * 2; } else if (now === 'makie') { m = store.finish === 'silver' ? 'silver' : store.finish === 'red' ? null : 'gold'; n = Math.random() < 0.4 ? 1 : 0; }
      if (m && n >= 1) { const p = V().copy(h.point); if (now === 'maki') p.addScaledVector(UP, 0.2 * scale); emit(m, p, now === 'maki' ? null : world, Math.round(n), radiusOf(now, store.tool, g) * scale * 0.7, tint); }
      gauge();
    };
    const pick = (x: number, y: number): number => { if (!session || (session.now !== 'fit' && session.now !== 'jiku') || store.choosing) return -1; aim(x, y); const c = loose.current.map((l, k) => ({ l, k })).filter(({ k }) => !session.shards[k]!.placed), h = ray.intersectObjects(c.map(({ l }) => l.mesh), false)[0]; if (h) return c.find(({ l }) => l.mesh === h.object)!.k;
      // ずれて嵌まった破片は、つまんで置き直せる
      const set = loose.current.map((l, k) => ({ l, k })).filter(({ k }) => session.shards[k]!.placed && session.shards[k]!.off >= 0.12), g = ray.intersectObjects([...set.map(({ l }) => l.mesh), ...(hand.parts ? [hand.parts.body] : [])], false)[0], s = g && set.find(({ l }) => l.mesh === g.object); if (s && session.pull(s.k)) return s.k;
      // 小さな破片でもつかめるように、少し外れても拾う
      let best = -1, bd = 34; const r = gl.domElement.getBoundingClientRect(); for (const { l, k } of c) { a.copy(l.p).add(b.set(...place)).project(camera); const d = Math.hypot(((a.x + 1) / 2) * r.width + r.left - x, ((1 - a.y) / 2) * r.height + r.top - y); if (d < bd) { bd = d; best = k; } } return best; };
    const homeOf = (l: Loose, o: THREE.Vector3) => o.copy(l.home).applyMatrix4(inner.matrixWorld);
    const drag = (x: number, y: number) => {
      const l = loose.current[grabbed]; if (!l) return; aim(x, y); const h = homeOf(l, V()), dir = camera.getWorldDirection(V());
      plane.setFromNormalAndCoplanarPoint(dir, h); const w = ray.ray.intersectPlane(plane, V()); if (!w) return;
      const d = w.distanceTo(h) / (PIERCE * scale); const before = near; near = d; const pull = THREE.MathUtils.smoothstep(0.75 - d, 0, 0.6) * 0.72; w.lerp(h, pull); near = w.distanceTo(h) / (PIERCE * scale);
      // 割れ口が触れ合うと、擦れる音がする。吸い付いたら、かちりと鳴る
      const now2 = performance.now(); if (near < 0.7 && near > 0.1 && Math.abs(before - near) > 0.02 && now2 - scrape > 70) { scrape = now2; sfx.graze(); } if (near <= 0.1 && before > 0.1) sfx.lift();
      w.addScaledVector(dir, -0.34 * scale * THREE.MathUtils.smoothstep(d, 0.3, 2.4)); at.copy(w);
    };
    const down = (e: PointerEvent) => {
      if (e.target !== gl.domElement) return; hand.x = e.clientX; hand.y = e.clientY; hand.inside = true; hand.touch = e.pointerType === 'touch'; touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (touches.size === 2) { if (mode === 'rub') { session?.lift(); rubStop(); } if (mode === 'drag') drop(); mode = 'turn'; const [p, q] = [...touches.values()]; pinch = Math.hypot(p!.x - q!.x, p!.y - q!.y); return; }
      try { gl.domElement.setPointerCapture(e.pointerId); } catch { /* 合成された操作では捕まえられない */ }
      px = e.clientX; py = e.clientY; hand.busy = true; last = e.timeStamp / 1000;
      // 切り替えの操作では、二度目に押したところで手を離す
      if (stuck) { stuck = false; if (mode === 'drag') { drag(px, py); drop(); } session?.lift(); rubStop(); gauge(true); mode = 'none'; fresh = true; return; }
      if (e.button !== 0 || e.shiftKey || isLoupe()) { mode = 'turn'; return; }
      grabbed = pick(px, py); if (grabbed >= 0) { mode = 'drag'; sfx.lift(); drag(px, py); return; }
      const now = active(), h = now && TOOLS[now].length ? hit(px, py) : null;
      if (h && !wall(h)) { mode = 'rub'; at.copy(h.point); session!.lift(); work(px, py, last); } else { mode = 'turn'; if (store.choosing && hit(px, py)) store.poke(); }
    };
    const drop = () => {
      const l = loose.current[grabbed], k = grabbed; grabbed = -1; if (!l || !session) return;
      const slip = V().copy(at).sub(homeOf(l, V())).applyQuaternion(hand.turn.q.clone().invert()).divideScalar(scale); if (slip.length() > 0.045) slip.setLength(0.045);
      if (session.drop(k, near, [slip.x, slip.y, slip.z])) { l.settle = 1; l.slip = session.shards[k]!.off > 0.12 ? 1 : 0; store.sense(session.shards.some((s) => s.placed && s.off >= 0.12) ? 'loose' : null); if (session.now === 'jiku') sfx.peg(); else { sfx.snap(); emit('chip', homeOf(l, V()), null, 7, 0.1 * scale); } store.teach('work'); gauge(true); if (session.shards.every((s) => s.placed && s.off < 0.12)) window.setTimeout(() => { if (store.session === session && store.meter.p >= 1 && (session.now === 'fit' || session.now === 'jiku')) store.advance(); }, 950); }
      else sfx.lift(); near = 2;
    };
    const move = (e: PointerEvent) => {
      hand.x = e.clientX; hand.y = e.clientY; hand.inside = e.target === gl.domElement || mode !== 'none'; const t = touches.get(e.pointerId);
      if (touches.size === 2 && t) { const dx = e.clientX - t.x, dy = e.clientY - t.y; t.x = e.clientX; t.y = e.clientY; const [p, q] = [...touches.values()], d = Math.hypot(p!.x - q!.x, p!.y - q!.y); if (pinch) zoomBy(pinch / Math.max(20, d)); pinch = d; hand.turn.by(dx * 0.5, dy * 0.5); return; }
      if (t) { t.x = e.clientX; t.y = e.clientY; }
      if (mode === 'turn') { hand.turn.by(e.clientX - px, e.clientY - py); px = e.clientX; py = e.clientY; }
      else if (mode === 'rub') { const all = e.getCoalescedEvents?.() ?? [], use = all.length > 1 ? all.slice(-5) : [e]; for (const c of use) work(c.clientX, c.clientY, (c.timeStamp || e.timeStamp) / 1000); }
      else if (mode === 'drag') drag(e.clientX, e.clientY);
    };
    const up = (e: PointerEvent) => { touches.delete(e.pointerId); if (fresh) { fresh = false; hand.busy = false; return; } if (settings().hold === 'toggle' && !touches.size && (mode === 'drag' || mode === 'rub')) { stuck = true; return; } if (touches.size) { mode = 'none'; return; } if (mode === 'drag') drop(); if (mode === 'rub') { session?.lift(); rubStop(); gauge(true); } mode = 'none'; hand.busy = false; if (e.pointerType === 'touch') hand.inside = isLoupe(); };
    const wheel = (e: WheelEvent) => { if (e.target !== gl.domElement) return; e.preventDefault(); zoomBy(Math.exp(e.deltaY * 0.0011)); };
    const key = (e: KeyboardEvent) => { if ((e.target as HTMLElement).closest?.('input, textarea, dialog')) return; const d = ({ ArrowLeft: [-16, 0], ArrowRight: [16, 0], ArrowUp: [0, -16], ArrowDown: [0, 16] } as Record<string, [number, number]>)[e.key]; if (d) { e.preventDefault(); hand.turn.by(...d); } if (e.key === '+' || e.key === ';') zoomBy(0.88); if (e.key === '-') zoomBy(1.14); };
    const menu = (e: Event) => e.preventDefault(), out = () => { if (mode === 'none') hand.inside = false; };
    return {
      down, move, up, wheel, key, menu, out, hit, wall, local, homeOf, work, active,
      get mode() { return mode; }, get grabbed() { return grabbed; }, get near() { return near; }, at,
      get hover() { return hoverHit; }, set hover(v: boolean) { hoverHit = v; },
    };
  }, [gl, camera, inner, session, item, scale, place]);

  useEffect(() => {
    const el = gl.domElement, w = window; el.style.touchAction = 'none';
    el.addEventListener('pointerdown', act.down); w.addEventListener('pointermove', act.move); w.addEventListener('pointerup', act.up); w.addEventListener('pointercancel', act.up); el.addEventListener('wheel', act.wheel, { passive: false }); w.addEventListener('keydown', act.key); el.addEventListener('contextmenu', act.menu); el.addEventListener('pointerleave', act.out);
    return () => { el.removeEventListener('pointerdown', act.down); w.removeEventListener('pointermove', act.move); w.removeEventListener('pointerup', act.up); w.removeEventListener('pointercancel', act.up); el.removeEventListener('wheel', act.wheel); w.removeEventListener('keydown', act.key); el.removeEventListener('contextmenu', act.menu); el.removeEventListener('pointerleave', act.out); el.style.cursor = ''; hand.busy = hand.using = false; rubStop(); };
  }, [gl, act]);

  const tmp = useMemo(() => ({ p: V(), q: new THREE.Quaternion(), n: V(), m: new THREE.Matrix4(), sweep: 0, dry: 0, at: V(), last: null as Spot | null }), []);
  /** ルーペで探す所。銘と、三つの手がかり */
  const spots = useMemo(() => { const at = ([k, s, t]: readonly [number, number, number, number]) => { const o: V3 = [0, 0, 0]; sh.patches[k]!.pos(s, t, o); return new THREE.Vector3(...o); }, l: { what: Spot; at: THREE.Vector3; size: number }[] = marked ? [{ what: 'mark', at: at(sh.mark), size: sh.mark[3] * (flat ? 2 : 1) }] : []; if (parts && relic) { const c = cluesOf({ kind, shape: sh, paths: parts.paths, pieces: [], body: null as never }); for (const r of ROWS) l.push({ what: r, at: at(c[r]), size: c[r][3] }); } return l; }, [sh, marked, flat, parts, relic, kind]);
  useFrame(({ clock }, dt0) => {
    const dt = Math.min(0.05, dt0), t = clock.elapsedTime; if (!spin.current || !parts) return;
    hand.turn.step(dt, act.mode === 'turn'); spin.current.quaternion.copy(hand.turn.q); hand.zoom += (hand.want - hand.zoom) * (1 - Math.exp(-dt * 7)); spin.current.updateMatrixWorld(true);
    const u = parts.material.u, now = act.active(); u.uTime.value = t;

    // 破片は、嵌まるまでは台の上、嵌まれば器と一緒に回る
    loose.current.forEach((l, k) => {
      const placed = session ? session.shards[k]!.placed : !item || !pieceGap(item), h = act.homeOf(l, tmp.p); if (session) { l.slip = Math.max(0, l.slip - (now === 'fit' || now === 'jiku' ? 0 : dt * 2)); if (placed && l.slip > 0) h.add(tmp.at.set(...session.shards[k]!.lean).multiplyScalar(l.slip * scale).applyQuaternion(hand.turn.q)); } const held = act.grabbed === k && act.mode === 'drag';
      if (placed) { if (l.settle > 0) { l.settle = Math.max(0, l.settle - dt * 5); l.p.lerp(h.sub(tmp.n.set(...place)), 1 - l.settle * 0.6); l.q.slerp(hand.turn.q, 1 - l.settle * 0.6); } else { l.p.copy(h).sub(tmp.n.set(...place)); l.q.copy(hand.turn.q); } }
      else if (held) { l.p.lerp(tmp.n.copy(act.at).sub(tmp.p.set(...place)), 1 - Math.exp(-dt * 22)); l.q.slerp(hand.turn.q, 1 - Math.exp(-dt * 9)); }
      else { l.p.lerp(l.restP, 1 - Math.exp(-dt * 7)); l.q.slerp(l.restQ, 1 - Math.exp(-dt * 7)); }
      l.mesh.quaternion.copy(l.q); l.mesh.scale.setScalar(scale); l.mesh.position.copy(l.p).sub(tmp.n.copy(l.mid).multiplyScalar(scale).applyQuaternion(l.q));
    });

    // 道具の先を、指した面に添わせる
    const c = cursor.current!, free = !loupe && !!now && TOOLS[now].length > 0 && act.mode !== 'turn' && act.mode !== 'drag', show = free && hand.inside && !(hand.touch && act.mode !== 'rub'); let hot = false;
    if (show) { const h = act.hit(hand.x, hand.y); if (h && !act.wall(h)) { hot = true; tmp.n.copy(h.face!.normal).transformDirection(h.object.matrixWorld); if (tmp.n.dot(tmp.p.copy(camera.position).sub(h.point)) < 0) tmp.n.negate(); c.position.copy(h.point); (u.uHand.value as THREE.Vector3).copy(act.local(h.point, h.object)); if (session && h.uv) u.uHandTone.value += (Math.min(1, session.soilAt([h.uv.x, h.uv.y]) * 5) - u.uHandTone.value) * (1 - Math.exp(-dt * 16)); if (act.mode === 'rub' && now === 'maki') act.work(hand.x, hand.y, performance.now() / 1000); } }
    else if (free && session && session.step === 0 && !store.taught.has('work') && !hand.inside) { // 初めての人には、道具がひとりでに手本を見せる
      tmp.sweep = t * 1.5; const g = gl.domElement.getBoundingClientRect(), h = act.hit(g.left + g.width * (0.5 + 0.07 * Math.sin(tmp.sweep)), g.top + g.height * (0.5 + 0.035 * Math.sin(tmp.sweep * 0.63))); if (h && !act.wall(h)) { hot = true; tmp.n.copy(h.face!.normal).transformDirection(inner.matrixWorld); c.position.copy(h.point); } }
    c.visible = hand.using = hot; hand.press = hot && act.mode === 'rub'; act.hover = hot;
    if (hot) { const right = tmp.p.setFromMatrixColumn(camera.matrixWorld, 0), up = V().setFromMatrixColumn(camera.matrixWorld, 1), lean = store.tool === 'cloth' || store.tool === 'stone' ? 0 : store.tool === 'powder' ? 0 : 0.85, dir = store.tool === 'powder' ? V().copy(UP).addScaledVector(right, 0.35).normalize() : V().copy(tmp.n).addScaledVector(right, lean).addScaledVector(up, lean * 0.55).normalize(); if (act.mode === 'rub' && store.tool === 'brush') dir.addScaledVector(right, 0.16 * Math.sin(t * 26)).normalize(); tmp.q.setFromUnitVectors(UP, dir); c.quaternion.slerp(tmp.q, 1 - Math.exp(-dt * 20)); }
    const r = now && TOOLS[now].length ? radiusOf(now, tool, store.gear) : 0; u.uHandR.value = hot && hand.inside && act.mode !== 'rub' ? r : 0;
    u.uLeft.value = now && WASH.has(now) && store.meter.p > 0.85 ? Math.min(1, (store.meter.p - 0.85) * 12) : 0;
    if (now === 'press' || now === 'coat' || now === 'tea') u.uLeft.value = store.meter.p > 0.8 && store.meter.p < 0.985 ? -Math.min(1, (store.meter.p - 0.8) * 10) : 0;
    // 持ち上げると、椀に浸して含み直す
    if (act.mode !== 'rub' && now && CARRY[now]) { if (hand.ink < 0.6) sfx.dip(); hand.ink = 1; if (store.meter.ink < 1) { store.meter.ink = 1; if (store.feel === 'dry') store.feel = null; store.poke(); } } tipMat().color.copy(HAIR).lerp(BLACK, Math.min(1, hand.ink * 2)); tipMat().roughness = 0.75 - 0.63 * Math.min(1, hand.ink * 1.6); tipMat().clearcoat = hand.ink;
    if (act.mode !== 'rub') hand.rag = Math.max(0, hand.rag - dt * 0.9); ragMat().color.copy(RAG).lerp(MUD, hand.rag * 0.5);
    u.uGuide.value = now === 'urushi' || now === 'lining' || now === 'makie' || now === 'togi' || now === 'maki' || now === 'haku' ? (store.meter.p < 0.985 ? 0.85 : 0) : 0;
    gl.domElement.style.cursor = act.mode === 'turn' ? 'grabbing' : act.mode === 'drag' ? 'grabbing' : loupe && hand.inside ? 'none' : hot && hand.inside && r > 0.05 ? 'none' : hot && hand.inside ? 'crosshair' : 'grab';

    // 次にはめる破片から器の口まで、金の粒が道を示す
    if (session && (now === 'fit' || now === 'jiku') && act.mode !== 'drag' && Math.random() < dt * 34) { const k = session.shards.findIndex((s) => !s.placed), l = loose.current[k]; if (l) { const a = tmp.p.copy(l.p).add(tmp.n.set(...place)), b = act.homeOf(l, V()), f = (t * 0.55) % 1; a.lerp(b, f); a.y += Math.sin(f * Math.PI) * 0.35 * scale; emit('gold', a, null, 1, 0.012); } }

    // 銘と手がかり：ルーペの下にとどまると見つかる
    const lens = loupe && hand.inside, known = (w: Spot) => (w === 'mark' ? found : seenRows.includes(w)); let warm = 0, here: (typeof spots)[number] | null = null;
    if (lens) { const h = act.hit(hand.x, hand.y - (hand.touch ? 90 : 0)); if (h && h.object === parts.body) { const l = act.local(h.point, h.object); let best = 1.25; for (const s of spots) { if (known(s.what)) continue; const d = l.distanceTo(s.at) / s.size; if (s.what === 'mark' && d < 2.4) warm = 1; if (d < best) { best = d; here = s; } } } }
    if (here && here.what === tmp.last) dwell.current += dt; else { dwell.current = 0; tmp.last = here?.what ?? null; }
    if (here && dwell.current > 0.5) { dwell.current = 0; tmp.last = null; store.spot(here.what); emit('spark', tmp.p.copy(here.at).applyMatrix4(inner.matrixWorld), null, 34, 0.06); }
    u.uMarkOn.value = found ? 0.5 : 0; lensMark.on = marked ? (found ? 0.95 : fine || warm ? 0.9 : 0.42) : 0; lensMark.clue = fine ? 1.3 : 0.85;
    (u.uClueSeen.value as THREE.Vector3).set(...(ROWS.map((r: Row) => (known(r) ? 1 : 0)) as [number, number, number])); if (session) { const past = session.now ? 1 : 0; (u.uClueOn.value as THREE.Vector3).set(1, past, past); }

    if (session) {
      tmp.dry += dt; if (tmp.dry > 0.25 && session.now === 'dust' && act.mode !== 'rub') { session.dry(tmp.dry * 0.5); tmp.dry = 0; }
      if (session.version !== seen.current) { seen.current = session.version; parts.mask.needsUpdate = true; }
    }
  });
  return (
    <group>
      <group ref={spin} position={place as [number, number, number]}><primitive object={inner} scale={scale} position={[-mid.x * scale, -mid.y * scale, 0]} /></group>
      <primitive object={bits} position={place as [number, number, number]} />
      <group ref={cursor} visible={false} scale={(flat ? 0.8 : 0.72) * (tool === 'stone' ? 0.62 : tool === 'cloth' ? 0.78 : 1)}><Tool id={tool as ToolId} step={STEPS[kind][step] ?? null} live fine={tool === 'brush' ? store.gear.brush : tool === 'fude' && store.gear.fude} finish={finish ?? 'gold'} wet={step >= 0 && !!session && ['urushi', 'coat', 'makie'].includes(STEPS[kind][step] ?? '')} /></group>
    </group>
  );
}
/** レンズを描く間だけ、銘を浮かび上がらせる量 */
export const lensMark = { on: 0, clue: 0 };
