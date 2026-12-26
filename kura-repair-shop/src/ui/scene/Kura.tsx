/** 蔵。白い土壁と太い柱の部屋に、売らずに残した仕事を形ごとに一つずつ並べる。空いた枠は、まだ直していない形 */
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { FORMS, VAULT_STEPS, kindOf, vaultRank, type FormId } from '../../engine';
import { say } from '../i18n';
import { settings, useSettings } from '../settings';
import { sfx } from '../sound';
import { useStore } from '../store';
import { Fuse } from './Fuse';
import { ItemView } from './ItemView';
import { build, discard, roll } from './kit';
import { PANE, WALL, boxes, doorway, frame, isDish, seat, shelves, stowed, walls, window2 } from './kuranai';
import { HOURS, VAULT, VAULT_AT, air, mixHour, sky, type P3 } from './places';
import { Lamp, Slab, mat } from './Room';
import { board, canvasTex, paperTag, softDot } from './textures';

const flat = (f: FormId) => kindOf(f) === 'scroll';
const SIZE: Partial<Record<FormId, number>> = { imari: 1.42, kenzan: 1.42, kodo: 1.7, tetsubin: 1.7 };

/** 長い名は、真ん中あたりの切れ目で二行に */
function lines(t: string): string[] { if (t.length <= 14) return [t]; const cut = [...t.matchAll(/ |・|(?=「)/g)].map((m) => m.index).filter((i) => i > 0).sort((a, b) => Math.abs(a - t.length / 2) - Math.abs(b - t.length / 2))[0]; return cut ? [t.slice(0, cut).trim(), t.slice(cut).trim()] : [t]; }
/** 名札。空いた枠では、薄い字で待つ */
function Name({ text, p, on }: { text: string; p: P3; on: boolean }) {
  const m = useMemo(() => new THREE.MeshStandardMaterial({ map: paperTag(lines(text), { w: 384, h: 92, size: text.length > 14 ? 34 : text.length > 9 ? 36 : 46, ink: on ? '#1d1713' : '#9a8a70' }), roughness: 0.95 }), [text, on]); useEffect(() => () => { m.map!.dispose(); m.dispose(); }, [m]);
  return <mesh material={m} position={p as [number, number, number]} rotation-x={-0.16}><boxGeometry args={[2.5, 0.6, 0.03]} /></mesh>;
}
/** 物の下に落ちる、柔らかい影。蔵には影を落とす灯りがないので、置いた所を暗くして重さを出す */
const SHADE: readonly [number, number, number, number, number][] = [[0, 0.02, WALL + 2.6, 18, 6.4], [-9.9, 0.02, WALL + 1.8, 4.4, 3.4], [9.7, 0.02, WALL + 1.8, 4.8, 3.4], [11, 0.02, 1.4, 4.8, 8.6], [-2.6, 0.075, -2.6, 4.8, 2.9], [1.7, 0.075, -2.4, 3.6, 2.8], [5.9, 0.02, -3.4, 3.6, 3.2], [11.7, 0.02, -6.6, 4.4, 4.4], [-11.8, 0.03, -0.1, 2.6, 3.8]];
function Soft({ g }: { g: readonly FormId[] }) {
  const m = useMemo(() => new THREE.MeshBasicMaterial({ color: 0x120a05, alphaMap: softDot(), transparent: true, opacity: 0.62, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), []), all = useMemo(() => [...SHADE, ...g.filter((f) => !flat(f)).map((f): (typeof SHADE)[number] => { const p = VAULT_AT.get(f)!; return [p[0], p[1] + 0.118, p[2] + 0.05, 2.5, 1.9]; })], [g]); useEffect(() => () => { m.alphaMap!.dispose(); m.dispose(); }, [m]);
  return <>{all.map(([x, y, z, w, d], i) => <mesh key={i} material={m} position={[x, y, z]} rotation-x={-Math.PI / 2} scale={[w, d, 1]}><planeGeometry /></mesh>)}</>;
}
/** 高窓から射す光。壁の厚みを抜けて床へ届く筋と、その中だけで光る埃 */
function Beam() {
  const { a, b, lo, hi } = PANE, dir = useMemo(() => new THREE.Vector3(-0.72, -0.86, 0.24), []);
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry(), c: P3[] = [[13.3, lo, a], [13.3, lo, b], [13.3, hi, b], [13.3, hi, a]], end = c.map((p): P3 => { const t = p[1] / -dir.y; return [p[0] + dir.x * t, 0.09, p[2] + dir.z * t]; }), pos: number[] = [], k: number[] = [];
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; pos.push(...c[i]!, ...c[j]!, ...end[j]!, ...c[i]!, ...end[j]!, ...end[i]!); k.push(0, 0, 0, 1, 1, 0, 1, 1, 0, 0, 1, 1); k.splice(-12); k.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(k, 2)); return { g, end };
  }, [a, b, lo, hi, dir]);
  const patch = useMemo(() => { const g = new THREE.BufferGeometry(), e = geo.end; g.setAttribute('position', new THREE.Float32BufferAttribute([...e[0]!, ...e[1]!, ...e[2]!, ...e[0]!, ...e[2]!, ...e[3]!], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], 2)); return g; }, [geo]);
  const dust = useMemo(() => { const g = new THREE.BufferGeometry(), n = 130, p = new Float32Array(n * 3), s = new Float32Array(n), q = (i: number, f: number) => ((Math.sin(i * f) * 43758.5) % 1 + 1) % 1; for (let i = 0; i < n; i++) { const t = q(i, 12.98) * 11, y = lo + (hi - lo) * q(i, 78.2), z = a + (b - a) * q(i, 39.4); p.set([13.3 + dir.x * t, y + dir.y * t, z + dir.z * t], i * 3); s[i] = q(i, 7.7); } g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('seed', new THREE.BufferAttribute(s, 1)); return g; }, [a, b, lo, hi, dir]);
  const u = useMemo(() => ({ tint: { value: new THREE.Color() }, power: { value: 0 }, time: { value: 0 }, px: { value: 900 } }), []);
  const mats = useMemo(() => { const base = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: u } as const, tail = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}', plain = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';
    return [new THREE.ShaderMaterial({ ...base, vertexShader: plain, fragmentShader: `uniform vec3 tint; uniform float power; varying vec2 vUv; void main(){ float e=smoothstep(0.,.18,vUv.x)*smoothstep(1.,.82,vUv.x); gl_FragColor=vec4(tint*power*.062*e*mix(1.,.12,vUv.y),1.);${tail}` }),
      new THREE.ShaderMaterial({ ...base, vertexShader: plain, fragmentShader: `uniform vec3 tint; uniform float power; varying vec2 vUv; void main(){ vec2 s=smoothstep(vec2(0.),vec2(.14),vUv)*smoothstep(vec2(1.),vec2(.86),vUv); float bar=smoothstep(.05,.2,abs(fract(vUv.x*6.+.5)-.5)); gl_FragColor=vec4(tint*power*.3*s.x*s.y*mix(.35,1.,bar)*mix(1.,.6,vUv.y),1.);${tail}` }),
      new THREE.ShaderMaterial({ ...base, vertexShader: 'attribute float seed; uniform float time,px; varying float vA; void main(){ vec3 p=position+vec3(sin(time*.11+seed*40.),sin(time*.07+seed*70.),cos(time*.09+seed*55.))*.5; vA=.35+.65*abs(sin(time*.4+seed*30.)); vec4 q=modelViewMatrix*vec4(p,1.); gl_PointSize=(.03+.05*seed)*px/-q.z; gl_Position=projectionMatrix*q; }', fragmentShader: `uniform vec3 tint; uniform float power; varying float vA; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(tint*power*.55*vA*smoothstep(.5,.1,d),1.);${tail}` })]; }, [u]);
  useEffect(() => () => { geo.g.dispose(); patch.dispose(); dust.dispose(); mats.forEach((m) => m.dispose()); }, [geo, patch, dust, mats]);
  useFrame(({ clock, size, viewport, camera }) => { u.power.value = mixHour((h) => h.shaft) * (0.12 + 0.88 * air.sun); u.tint.value.set(HOURS[sky.from].sunColor).lerp(HUE.set(HOURS[sky.to].sunColor), sky.k); if (settings().motion) u.time.value = clock.elapsedTime; u.px.value = (size.height * viewport.dpr) / (2 * Math.tan(((camera as THREE.PerspectiveCamera).fov * Math.PI) / 360)); });
  return <><mesh geometry={geo.g} material={mats[0]!} renderOrder={4} /><mesh geometry={patch} material={mats[1]!} renderOrder={3} /><points geometry={dust} material={mats[2]!} renderOrder={5} /></>;
}
const HUE = new THREE.Color();
/** 戸口の外。飛石と植え込みと塀が、蔵の暗さの向こうに明るい */
const yardTex = () => { const t = yardPaint(); t.repeat.set(2, 1); return t; };
const yardPaint = () => canvasTex(board(256, 512, (g) => { const r = roll(23); const s = g.createLinearGradient(0, 0, 0, 512); s.addColorStop(0, '#dfe6df'); s.addColorStop(0.36, '#cfd3bb'); s.addColorStop(0.62, '#a99c78'); s.addColorStop(1, '#8b7d60'); g.fillStyle = s; g.fillRect(0, 0, 256, 512); g.fillStyle = '#b79c6c'; g.fillRect(0, 150, 256, 178); g.fillStyle = '#5b4a38'; g.fillRect(0, 140, 256, 12); for (let x = 6; x < 256; x += 42) g.fillRect(x, 150, 5, 178); g.filter = 'blur(2.4px)'; for (let i = 0; i < 2600; i++) { const far = i < 1300, y = far ? 20 + r() ** 1.5 * 170 : 200 + r() * 140, x = far ? r() * 256 : r() < 0.6 ? r() * 96 : 180 + r() * 76, c = r() * (far ? 0.7 : 1); g.fillStyle = `rgba(${52 + c * 88},${80 + c * 84},${44 + c * 44},.6)`; g.beginPath(); g.ellipse(x, y, 1.5 + r() * 3.5, 1 + r() * 2, r() * 3, 0, 7); g.fill(); } for (let i = 0; i < 4; i++) { g.fillStyle = '#b5b0a2'; g.beginPath(); g.ellipse(128 + (i % 2 ? 26 : -20), 356 + i * 42, 34 + i * 9, 11 + i * 3, 0, 0, 7); g.fill(); } }), true, THREE.RepeatWrapping);
function Outside() {
  const m = useMemo(() => new THREE.MeshBasicMaterial({ map: yardTex() }), []), p = useMemo(() => new THREE.MeshBasicMaterial(), []); useEffect(() => () => { m.map!.dispose(); m.dispose(); p.dispose(); }, [m, p]);
  useFrame(() => { const c = [0, 1, 2].map((i) => mixHour((h) => h.street[i]!)), f = 0.55 + 0.45 * air.sun; m.color.setRGB(c[0]! * f * 0.62, c[1]! * f * 0.62, c[2]! * f * (0.62 + 0.1 * air.rain)); p.color.setRGB(c[0]! * f, c[1]! * f, c[2]! * f); });
  return <><mesh material={m} position={[-20.5, 6, -11.5]} rotation-y={Math.PI / 2}><planeGeometry args={[26, 18]} /></mesh><mesh material={p} position={[17, 11.7, -3.6]} rotation-y={-Math.PI / 2}><planeGeometry args={[7, 7]} /></mesh></>;
}
const NONE: readonly FormId[] = [];
export function Kura() {
  const st = useStore(), g = st.game, body = useMemo(() => build((k) => { walls(k); frame(k); doorway(k); window2(k); shelves(k); stowed(k); }), []), rank = vaultRank(g?.vault.length ?? 0), title = VAULT_STEPS[rank - 1]?.name, lang = useSettings().lang; useEffect(() => () => discard(body), [body]);
  const sign = useMemo(() => new THREE.MeshStandardMaterial({ map: paperTag([title ? say(title) : lang === 'ja' ? '蔵' : 'KURA'], { w: 768, h: 150, size: lang === 'ja' ? 78 : 58 }), roughness: 0.9 }), [title, lang]); useEffect(() => () => { sign.map!.dispose(); sign.dispose(); }, [sign]);
  const names = g?.vault.map((v) => v.form).join() ?? '', kept = useMemo(() => (names ? (names.split(',') as FormId[]) : NONE), [names]);
  const own = useMemo(() => build((k) => { [...VAULT_AT].forEach(([f, p], n) => { if (!flat(f)) seat(k, p, f, n, kept.includes(f)); }); boxes(k, kept); }), [kept, lang]); useEffect(() => () => discard(own), [own]);
  if (!g) return null;
  return (
    <group position={VAULT as [number, number, number]}>
      <Fuse><Slab s={[28.4, 0.6, 42]} p={[0, -0.3, 5]} m={mat('floor', { tint: 0x8f6b4c, env: 0.5 })} per={10} /><Slab s={[28.4, 0.6, 42]} p={[0, 17.8, 5]} m={mat('floor', { tint: 0x6f4d36 })} /></Fuse>
      <primitive object={body} /><primitive object={own} /><Outside /><Beam /><Soft g={kept} />
      <group position={[0, 14.35, WALL + 3.75]} rotation-x={0.1}><Fuse><Slab s={[7, 1.66, 0.12]} p={[0, 0, -0.08]} m={mat('beam', { env: 0.6 })} />{[-0.76, 0.76].map((y) => <Slab key={y} s={[7.2, 0.14, 0.2]} p={[0, y, 0]} m={mat('kiri', { tint: 0x5a3620 })} />)}{[-3.53, 3.53].map((x) => <Slab key={x} s={[0.14, 1.66, 0.2]} p={[x, 0, 0]} m={mat('kiri', { tint: 0x5a3620 })} />)}</Fuse><mesh material={sign} position-z={0.02}><boxGeometry args={[6.7, 1.3, 0.05]} /></mesh></group>
      {[...VAULT_AT].map(([f, p]) => { const v = g.vault.find((q) => q.form === f), on = !!v && st.chosen === v.id, hang = flat(f), dish = isDish(f);
        return <group key={f}>{v && <group position={[p[0], p[1] + (hang ? 0 : dish ? 1.06 : 0.115), p[2] + (dish ? 0.02 : 0)]} rotation-x={dish ? 1.2 : 0}><ItemView item={v} scale={hang ? 1.85 : SIZE[f] ?? 2.05} close={on} richGold={st.has('gold')} onClick={() => { st.chosen = on ? null : v.id; sfx.pick(); st.poke(); }} /></group>}<Name text={say(FORMS[f].label)} on={!!v} p={hang ? [p[0], 2.6, WALL + 0.5] : [p[0], p[1] - 0.2, WALL + 3.55]} /></group>; })}
      <Lamp p={[-10.8, 0.1, 7]} power={0.9} light={false} /><Lamp p={[11.7, 0.1, -6.6]} power={0.9} light={false} />
      <pointLight position={[-5, 11, 7]} color={0xffd9a6} intensity={250} distance={40} decay={2} /><pointLight position={[7, 10, 5]} color={0xffe8cc} intensity={300} distance={40} decay={2} />
    </group>
  );
}
