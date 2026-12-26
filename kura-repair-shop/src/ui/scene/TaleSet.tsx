/** 金継ぎの話の舞台。夜の座敷に丸窓をひとつ。月明かりの床で茶碗が割れ、継がれ、朝の光に「景色」が立つ */
import { MeshReflectorMaterial } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import type { TaleKit } from '../../craft/tale';
import { turnBy } from '../../craft/tumble';
import { useSettings } from '../settings';
import { store, useSel, type TaleId } from '../store';
import { stir } from './Beat';
import { HIT, SIZE, TAPS, brushAt, faceOf, fallen, film, glide, penAt, poseOf, shotOf, tubeAt } from './film';
import { box } from './Furo';
import { build as assemble, discard, roll, stuff } from './kit';
import { build, type Parts } from './itemParts';
import { zoneTex } from './itemMaterial';
import { bake } from './Lights';
import { TALE } from './places';
import { mat, relight } from './Room';
import { bamboo, boards, haze, hills, maple } from './taleArt';
import { softDot, taleKit } from './textures';
import { Tool } from './Tools';

/** 丸窓の芯と半径、壁の奥行き */
const RING = { y: 4.15, r: 3.35, z: -7.4 } as const;
/** 時刻ひとつを、舞台じゅうの式が分け合う */
const now = { t: { value: 0 }, wind: { value: 0 }, dawn: { value: 0 }, rain: { value: 0 }, px: { value: 900 } };
const TONE = '#include <tonemapping_fragment>\n#include <colorspace_fragment>';
const NOISE = /* glsl */ `float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); } float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y); } float fb(vec2 p){ return .5*n2(p)+.25*n2(p*2.03+7.)+.13*n2(p*4.1+3.)+.07*n2(p*8.3); }`;

/* ---- 窓の外 ---- */
/** 空と月と山。夜から朝へ、同じ空の色だけが移る */
function Sky() {
  const [geo, m, map] = useMemo(() => { const map = hills(); return [new THREE.PlaneGeometry(64, 40), new THREE.ShaderMaterial({ depthWrite: false, uniforms: { ...now, map: { value: map } }, vertexShader: 'varying vec2 vP; varying vec2 vUv; void main(){ vP=position.xy; vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform sampler2D map; uniform float t,dawn,rain,wind; varying vec2 vP; varying vec2 vUv; ${NOISE}
    void main(){ float y=vUv.y; vec3 night=mix(vec3(.030,.052,.105),vec3(.006,.012,.034),smoothstep(.3,.95,y)), morn=mix(vec3(.8,.36,.15),vec3(.11,.18,.32),smoothstep(.36,.78,y)), wet=mix(vec3(.05,.062,.078),vec3(.022,.028,.04),y); vec3 c=mix(mix(night,wet,rain),morn,dawn);
      /* 月。窓の右上をゆっくり渡り、夜明けに薄れる */
      vec2 q=vP-vec2(3.6-wind*.035,7.2+wind*.012); float d=length(q), sea=fb(q*.62+3.4); float disc=smoothstep(2.62,2.54,d); vec3 moon=vec3(1.5,1.42,1.2)*(.72+.42*smoothstep(.62,.3,sea))*(1.-.16*smoothstep(1.2,2.6,d)); float up=(1.-rain)*(1.-.82*dawn); c+=vec3(.36,.42,.55)*exp(-d*.24)*.34*up; c=mix(c,mix(c,moon,1.-.55*dawn),disc*up);
      float cl=smoothstep(.36,.72,fb(vec2(vP.x*.07+wind*.012,vP.y*.2)+2.)); c=mix(c,mix(mix(vec3(.05,.068,.11)+vec3(.24,.25,.26)*exp(-d*.2),vec3(.06,.07,.085),rain),vec3(1.08,.56,.34),dawn),cl*.62*mix(1.,.8,dawn));
      vec4 h=texture2D(map,vec2(vUv.x*.9+.02,(y-.21)*2.25)); float on=h.a*step(.21,y)*step((y-.21)*2.25,.995); vec3 far=mix(mix(vec3(.034,.05,.088),vec3(.045,.055,.07),rain),vec3(.40,.25,.22),dawn), near=mix(vec3(.008,.013,.024),vec3(.075,.058,.07),dawn); c=mix(c,mix(near,far,smoothstep(.2,.7,h.r)),on);
      if(y<=.21) c=near; gl_FragColor=vec4(c,1.);
      ${TONE} }` }), map] as const; }, []);
  useEffect(() => () => { geo.dispose(); m.dispose(); map.dispose(); }, [geo, m, map]);
  return <mesh geometry={geo} material={m} position={[0, 4, -44]} renderOrder={-9} />;
}
/** 影絵の一枚。白い絵に、夜と朝の色を差し、梢ほど大きく揺らす */
function Layer({ tex, w, h, p, night, morn, sway, back = 0.35, cast = false, cutoff = 0.4 }: { tex: () => THREE.CanvasTexture; w: number; h: number; p: [number, number, number]; night: number; morn: number; sway: number; /** 月を背にした縁の透け */ back?: number; cast?: boolean; cutoff?: number }) {
  const [geo, m, map, dark] = useMemo(() => { const map = tex(), geo = new THREE.PlaneGeometry(w, h, 14, 10), bend = `float k=${sway < 0 ? '1.-uv.x' : 'uv.y'}; k*=k; float s=sin(wind*.9+position.x*.35)+.5*sin(wind*2.1+position.x*.9+position.y); vec3 q=position+vec3(.6*s,.25*s,.3*s)*k*${Math.abs(sway).toFixed(3)};`;
    const m = new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, uniforms: { ...now, map: { value: map }, a: { value: new THREE.Color(night) }, b: { value: new THREE.Color(morn) } }, vertexShader: `uniform float wind; varying vec2 vUv; void main(){ vUv=uv; ${bend} gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.); }`, fragmentShader: `uniform sampler2D map; uniform vec3 a,b; uniform float dawn,rain; varying vec2 vUv; void main(){ vec4 q=texture2D(map,vUv); if(q.a<.03) discard; vec3 c=mix(a*(1.-.35*rain),b,dawn)*(${(1 - back).toFixed(2)}+${(back * 2.4).toFixed(2)}*q.r*q.r); gl_FragColor=vec4(c,q.a);\n${TONE} }` });
    // 影。three は影用の材質の map と alphaTest を元の材質の値で上書きするので、葉の抜けは自分で書く。揺れも揃える
    const dark = cast ? new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: m.uniforms, vertexShader: m.vertexShader, fragmentShader: `uniform sampler2D map; varying vec2 vUv; void main(){ if(texture2D(map,vUv).a<${cutoff.toFixed(2)}) discard; gl_FragColor=vec4(1.); }` }) : null; return [geo, m, map, dark] as const; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { geo.dispose(); m.dispose(); map.dispose(); dark?.dispose(); }, [geo, m, map, dark]);
  return <mesh geometry={geo} material={m} position={p} castShadow={cast} customDepthMaterial={dark ?? undefined} />;
}
/** 山裾と藪にたまる霞 */
function Mist() {
  const map = useMemo(haze, []), ref = useRef<THREE.Group>(null); useEffect(() => () => map.dispose(), [map]);
  useFrame(() => { ref.current!.children.forEach((o, i) => { o.position.x = (i % 2 ? 3 : -4) + 2.4 * Math.sin(now.wind.value * 0.05 + i * 2); const m = (o as THREE.Mesh).material as THREE.MeshBasicMaterial; m.color.setRGB(0.075, 0.1, 0.15).lerp(warm.setRGB(0.62, 0.34, 0.2), now.dawn.value); m.opacity = 0.34 + 0.22 * now.dawn.value + 0.2 * now.rain.value; }); });
  return <group ref={ref}>{[[-34, 0.4, 40, 7], [-21, -0.6, 32, 5.5], [-13.5, -0.9, 24, 3.6]].map(([z, y, w, h]) => <mesh key={z} position={[0, y!, z!]}><planeGeometry args={[w!, h!]} /><meshBasicMaterial map={map} transparent depthWrite={false} blending={THREE.AdditiveBlending} /></mesh>)}</group>;
}
const warm = new THREE.Color();
/** 雨脚。窓の外だけに降る */
function Rain() {
  const [geo, m] = useMemo(() => { const n = 620, p = new Float32Array(n * 12), s = new Float32Array(n * 8), ix: number[] = [], r = roll(9); for (let i = 0; i < n; i++) { const x = (r() - 0.5) * 17, y = r(), z = -9 - r() * 9, v = 0.7 + r() * 0.6; for (let k = 0; k < 4; k++) { p.set([x, y, z], (i * 4 + k) * 3); s.set([k, v], (i * 4 + k) * 2); } const b = i * 4; ix.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('k', new THREE.BufferAttribute(s, 2)); g.setIndex(ix);
    return [g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: now, vertexShader: 'attribute vec2 k; uniform float wind; varying float vA; void main(){ float y=11.-14.*fract(position.y+wind*1.25*k.y), e=mod(k.x,2.)-.5, u=step(1.5,k.x); vA=1.-u; vec4 p=modelViewMatrix*vec4(position.x+u*.05+e*.02,y+u*.95*k.y,position.z,1.); gl_Position=projectionMatrix*p; }', fragmentShader: 'uniform float rain; varying float vA; void main(){ gl_FragColor=vec4(vec3(.42,.5,.62)*rain,.3*vA*rain); }' })] as const; }, []);
  useEffect(() => () => { geo.dispose(); m.dispose(); }, [geo, m]); return <mesh geometry={geo} material={m} frustumCulled={false} renderOrder={3} />;
}

/* ---- 座敷 ---- */
/** 丸窓を抜いた土壁と、桜皮の窓縁。壁は月明かりを遮り、床に丸い光を落とす */
function Wall() {
  const [wall, rim, lip] = useMemo(() => { const s = new THREE.Shape(); s.moveTo(-26, -1); s.lineTo(26, -1); s.lineTo(26, 17); s.lineTo(-26, 17); s.closePath(); const hole = new THREE.Path(); hole.absarc(0, RING.y, RING.r, 0, Math.PI * 2, true); s.holes.push(hole); const g = new THREE.ExtrudeGeometry(s, { depth: 0.5, bevelEnabled: false, curveSegments: 96 }), uv = g.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 8, uv.getY(i) / 8); return [g, new THREE.TorusGeometry(RING.r, 0.1, 10, 128), new THREE.TorusGeometry(RING.r - 0.13, 0.035, 8, 128)] as const; }, []);
  useEffect(() => () => { wall.dispose(); rim.dispose(); lip.dispose(); }, [wall, rim, lip]);
  return <group position-z={RING.z}><mesh geometry={wall} material={mat('plaster', { tint: 0x6b5a44, normal: 1.6 })} position-z={-0.5} castShadow receiveShadow /><mesh geometry={rim} material={stuff(0x2a130b, 0.32, { coat: 0.6 })} position={[0, RING.y, 0]} castShadow receiveShadow /><mesh geometry={lip} material={stuff(0x120806, 0.4)} position={[0, RING.y, -0.2]} />
    {/* 柱と長押。壁の広がりを区切る */}
    {[-7.6, 7.6].map((x) => <mesh key={x} material={mat('beam')} position={[x, 7, 0.1]} castShadow receiveShadow><boxGeometry args={[0.62, 18, 0.62]} /></mesh>)}<mesh material={mat('beam')} position={[0, 0.16, 0.12]} receiveShadow><boxGeometry args={[52, 0.34, 0.3]} /></mesh></group>;
}
/** 磨き込んだ板の間。窓と器が、ぼんやり映り込む */
function Floor() {
  const q = useSettings().quality, wood = useMemo(() => { const map = boards(); map.repeat.set(2.6, 5.2); return { map, bumpMap: map, bumpScale: 0.9 }; }, []); useEffect(() => () => wood.map.dispose(), [wood]);
  return <mesh rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[52, 52]} />{q === 'low' ? <meshStandardMaterial {...wood} color={0x6b5040} roughness={0.6} /> : <MeshReflectorMaterial {...wood} blur={[220, 70]} resolution={q === 'high' ? 512 : 256} mixBlur={1.1} mixStrength={2.6} mixContrast={1} roughness={0.62} depthScale={0.6} minDepthThreshold={0.3} maxDepthThreshold={1.4} color="#62493a" metalness={0.18} mirror={0} />}</mesh>;
}
/** 部屋の隅の行灯。暗がりに、ひとつだけ暖かい色を置く */
function Andon() {
  const g = useMemo(() => assemble((k) => { const w = stuff(0x1a0d08, 0.35, { coat: 0.5 }); for (const x of [-0.5, 0.5]) for (const z of [-0.5, 0.5]) k.box(w, [0.07, 2.3, 0.07], [x, 1.15, z]); for (const y of [0.32, 2.22]) { for (const s of [-0.5, 0.5]) { k.box(w, [1.06, 0.06, 0.06], [0, y, s]); k.box(w, [0.06, 0.06, 1.06], [s, y, 0]); } } k.box(w, [1.2, 0.09, 1.2], [0, 0.05, 0]); k.ring(w, 0.42, 0.025, [0, 2.32, 0], [0, 0, 0], Math.PI, 20); }), []), paper = useMemo(() => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: now, vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `uniform float wind,dawn; varying vec3 vP; ${NOISE} void main(){ float d=length(vec2(vP.x*1.1,(vP.y+.45)*.85)), f=.94+.06*n2(vec2(wind*2.3,1.)); vec3 c=mix(vec3(1.9,1.02,.42),vec3(.62,.2,.045),smoothstep(0.,1.25,d))*f*(.92+.16*n2(vP.xy*26.+vP.zz*26.)); gl_FragColor=vec4(c*(1.-.45*dawn),1.);\n${TONE} }` }), []);
  useEffect(() => () => { discard(g); paper.dispose(); }, [g, paper]);
  return <group position={[-5.3, 0, -4.7]} rotation-y={0.5}><primitive object={g} /><mesh material={paper} position-y={1.27}><boxGeometry args={[0.96, 1.86, 0.96]} /></mesh></group>;
}
/** 窓から斜めに落ちる光の筋と、その中の塵 */
function Shaft() {
  const [geo, m] = useMemo(() => { const g = new THREE.CylinderGeometry(RING.r * 0.96, RING.r * 1.25, 13, 72, 1, true), a = g.attributes.position!; for (let i = 0; i < a.count; i++) { const v = 0.5 - a.getY(i) / 13; a.setXYZ(i, a.getX(i), RING.y * (1 - v * 1.02) + a.getZ(i) * (1 - 0.35 * v), RING.z + 0.1 + v * 11.5); } g.computeVertexNormals();
    return [g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: now, vertexShader: 'varying vec2 vUv; varying vec3 vN,vV,vP; void main(){ vUv=uv; vP=position; vec4 p=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-p.xyz); gl_Position=projectionMatrix*p; }', fragmentShader: `uniform float wind,dawn,rain; varying vec2 vUv; varying vec3 vN,vV,vP; ${NOISE} void main(){ float e=pow(abs(dot(normalize(vN),normalize(vV))),1.6), s=.55+.45*n2(vec2(vUv.x*26.,wind*.09)), a=e*s*smoothstep(0.,.9,vUv.y)*smoothstep(1.,.86,vUv.y); vec3 c=mix(vec3(.055,.075,.125),vec3(.5,.28,.12),dawn); gl_FragColor=vec4(c*a*(1.-.8*rain),1.); }` })] as const; }, []);
  useEffect(() => () => { geo.dispose(); m.dispose(); }, [geo, m]); return <mesh geometry={geo} material={m} renderOrder={4} />;
}

/* ---- 粒 ---- */
const DOT = `attribute vec3 v; attribute vec4 k; uniform float t,wind,px,dawn; varying float vA; varying vec3 vC;`;
const round = (o: { v: string; add?: boolean; n: number; seed: number; make: (i: number, r: () => number) => { p: readonly number[]; v: readonly number[]; k: readonly number[] } }) => {
  const g = new THREE.BufferGeometry(), r = roll(o.seed), P = new Float32Array(o.n * 3), V = new Float32Array(o.n * 3), K = new Float32Array(o.n * 4); for (let i = 0; i < o.n; i++) { const q = o.make(i, r); P.set(q.p, i * 3); V.set(q.v, i * 3); K.set(q.k, i * 4); } g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('v', new THREE.BufferAttribute(V, 3)); g.setAttribute('k', new THREE.BufferAttribute(K, 4));
  return { g, m: new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: o.add === false ? THREE.NormalBlending : THREE.AdditiveBlending, uniforms: { ...now, map: { value: softDot() } }, vertexShader: `${DOT} void main(){ vA=0.; vC=vec3(1.); float s=0.; vec3 p=position; ${o.v} vec4 q=modelViewMatrix*vec4(p,1.); gl_PointSize=min(80.,s*px/-q.z); gl_Position=projectionMatrix*q; if(vA<=.001) gl_Position=vec4(2.,2.,2.,1.); }`, fragmentShader: `uniform sampler2D map; varying float vA; varying vec3 vC; void main(){ gl_FragColor=vec4(vC,texture2D(map,gl_PointCoord).a*vA);\n${TONE} }` }) };
};
function Grains({ of }: { of: () => ReturnType<typeof round> }) { const o = useMemo(of, []); useEffect(() => () => { o.g.dispose(); (o.m.uniforms.map!.value as THREE.Texture).dispose(); o.m.dispose(); }, [o]); return <points geometry={o.g} material={o.m} frustumCulled={false} renderOrder={6} />; } // eslint-disable-line react-hooks/exhaustive-deps
/** 光の筋の中を漂う塵 */
const floating = () => round({ n: 260, seed: 3, make: (_, r) => ({ p: [(r() - 0.5) * 8, r() * 5, -6 + r() * 11], v: [r() * 6.28, r() * 6.28, 0.3 + r()], k: [0.012 + r() * 0.022, r(), 0, 0] }), v: 'p+=vec3(.5*sin(wind*.11*v.z+v.x),.35*sin(wind*.09*v.z+v.y),.4*cos(wind*.1+v.x)); s=k.x; vA=(.16+.5*pow(.5+.5*sin(wind*.5*v.z+v.y*3.),4.)); vC=mix(vec3(.45,.55,.8),vec3(1.5,.95,.5),dawn);' });
/** 割れた瞬間に立つ土埃 */
const burst = () => round({ n: 190, seed: 7, add: false, make: (_, r) => { const a = r() * 6.283, q = 0.3 + r() * 1.9; return { p: [Math.cos(a) * 0.5 - 0.3, 0.06 + r() * 0.2, Math.sin(a) * 0.5], v: [Math.cos(a) * q, r() * 0.65, Math.sin(a) * q], k: [0.35 + r() * 0.75, r(), 0, 0] }; }, v: `float a=t-${HIT.toFixed(2)}; if(a>0.&&a<5.){ float e=1.-exp(-a*1.7); p+=v*e*1.35; p.y+=.12*a*v.y; s=k.x*(.45+1.1*e); vA=.085*smoothstep(0.,.12,a)*smoothstep(5.,.6,a); vC=vec3(.30,.27,.24); }` });
/** 粉筒から降る金の粉。弾くたびに、まとまって落ちる */
const gold = () => round({ n: 3400, seed: 11, make: (i, r) => { const w = i % 9 === 0 ? TAPS[0]! + r() * (TAPS[4]! - TAPS[0]!) : TAPS[i % 5]! + r() ** 2 * 0.62, h = tubeAt(w)!, a = r() * 6.283, q = Math.sqrt(r()) * 0.1; return { p: [h.p[0] + Math.cos(a) * q - 0.05, h.p[1] - 0.05, h.p[2] + Math.sin(a) * q], v: [(r() - 0.5) * 0.34, -0.55 - r() * 0.75, (r() - 0.5) * 0.3 + 0.05], k: [0.012 + r() ** 3 * 0.03, w, r() * 6.283, 1 + r()] }; },
  v: 'float a=t-k.y; if(a>0.&&a<3.6){ float e=(1.-exp(-a*1.5))/1.5; p.xz+=v.xz*(a*.75+.2*e)+.07*a*vec2(sin(a*2.6*k.w+k.z),cos(a*2.1*k.w+k.z)); p.y+=v.y*(a*1.15-.6*e); float f=p.y; s=k.x; vA=smoothstep(0.,.1,a)*smoothstep(3.6,2.2,a)*step(.02,f)*(.42+.9*pow(.5+.5*sin(t*7.*k.w+k.z*5.),6.)); vC=vec3(2.6,1.45,.42); }' });
/** 金の筋が灯った後、器のまわりへ立ちのぼる細かな光 */
const ember = (from: number) => () => round({ n: 150, seed: 21, make: (_, r) => { const a = r() * 6.283; return { p: [Math.cos(a) * (1.25 + r() * 0.5), 0.3 + r() * 1.4, Math.sin(a) * (1.25 + r() * 0.5)], v: [r() * 6.28, 0.1 + r() * 0.24, r()], k: [0.012 + r() * 0.02, r() * 7, r() * 6.283, 0] }; }, v: `float a=mod(t-${from.toFixed(1)}-k.y,7.); if(t>${from.toFixed(1)}+k.y){ p.y+=v.y*a; p.x+=.16*sin(a*.8+k.z); p.z+=.16*cos(a*.7+k.z); s=k.x; vA=.8*smoothstep(0.,1.2,a)*smoothstep(7.,4.,a)*(.4+.6*sin(t*3.+k.z)); vC=vec3(2.,1.15,.4); }` });
/** 小さな欠け。跳ねて、床に散る */
function Chips() {
  const ref = useRef<THREE.InstancedMesh>(null), l = useMemo(() => { const r = roll(5); return Array.from({ length: 110 }, () => { const a = r() * 6.283, v = 5 + r() * 17; return { x: -0.25 + Math.cos(a) * 0.4, z: Math.sin(a) * 0.4, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: 5 + r() * 19, s: 0.018 + r() ** 3 * 0.075, a: new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(), w: 20 + r() * 70 }; }); }, []), o = useMemo(() => new THREE.Object3D(), []), g = useMemo(() => { const q = new THREE.TetrahedronGeometry(1); q.scale(1, 0.45, 0.8); return q; }, []); useEffect(() => () => g.dispose(), [g]);
  useFrame(() => { const s = fallen(film.t), gone = 1 - glide(7, 8.6, film.t), m = ref.current!; m.visible = s > 0 && gone > 0; if (!m.visible) return;
    l.forEach((c, i) => { const G = 98 * SIZE * 0.6, t1 = (2 * c.vy) / G, t2 = t1 + (0.56 * c.vy) / G, a = Math.min(s, t2), y = a < t1 ? c.vy * a - (G * a * a) / 2 : Math.max(0, 0.28 * c.vy * (a - t1) - (G * (a - t1) ** 2) / 2), d = (1 - Math.exp(-a * 5)) / 5; o.position.set(c.x + c.vx * d, y + c.s * 0.35, c.z + c.vz * d); o.quaternion.setFromAxisAngle(c.a, c.w * Math.min(a, t2)); if (s > t2) o.quaternion.slerp(flat, 0.8); o.scale.setScalar(c.s * gone); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.instanceMatrix.needsUpdate = true; });
  return <instancedMesh ref={ref} args={[g, undefined, l.length]} castShadow frustumCulled={false}><meshStandardMaterial color={0x4a3226} roughness={0.8} /></instancedMesh>;
}
const flat = new THREE.Quaternion();

/* ---- 器と、手の道具 ---- */
const V = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
function Bowl({ id, kit, parts }: { id: TaleId; kit: TaleKit; parts: Parts }) {
  const brush = useRef<THREE.Group>(null), tube = useRef<THREE.Group>(null), list = useMemo(() => [parts.body, ...parts.pieces], [parts]), face = faceOf(id, kit);
  useFrame(() => {
    const t = film.t, s = shotOf(id, t); (parts.material.u.uFront.value as THREE.Vector4).set(s.ink, s.gold, s.crack, s.flow); parts.material.u.uFill.value = s.fill; parts.material.u.uShine.value = s.shine; parts.material.u.uTime.value = t;
    list.forEach((o, k) => { const p = poseOf(id, kit, k, t); o.position.set(...p.p); o.quaternion.set(...p.q); o.scale.setScalar(SIZE); });
    const b = brushAt(id, t), g = brush.current!; g.visible = !!b; if (b) { const w = penAt(kit.pen, b.at), y: [number, number, number, number] = [0, Math.sin(face / 2), 0, Math.cos(face / 2)], p = turnBy(y, w.p), n = turnBy(y, w.n), off = (1 - b.in) * 2.6; V.set(n[0] * 0.75 + 0.5, 0.95 + n[1] * 0.3, n[2] * 0.75 + 0.35).normalize(); g.quaternion.setFromUnitVectors(UP, V); g.position.set(p[0] * SIZE + n[0] * 0.02 + off * 0.9, p[1] * SIZE + off, p[2] * SIZE + n[2] * 0.02 + off * 0.6); }
    const h = tubeAt(t), c = tube.current!; c.visible = !!h; if (h) { c.rotation.set(0.42, 0, -0.62); V.set(0, 1, 0).applyEuler(c.rotation).multiplyScalar(-0.42); c.position.set(...h.p).add(V); }
  });
  return <><group>{list.map((o, i) => <primitive key={i} object={o} />)}</group><group ref={brush} scale={SIZE * 0.92} visible={false}><Tool id="fude" wet fine /></group><group ref={tube} scale={SIZE * 0.8} visible={false}><Tool id="powder" finish="gold" live /></group></>;
}
/** 漆風呂。湿し布を掛けた箱に器を据え、蓋の戸を静かに閉める */
const NICHE: [number, number, number] = [1.86, 0.52, 0.02];
function Bath() {
  const g = useMemo(() => assemble((k) => box(k, 1)), []), lid = useMemo(() => assemble((k) => { const w = mat('kiri', { tint: 0x82502f }), e = mat('kiri', { tint: 0x9c653e }); for (let i = 0; i < 4; i++) k.box(w, [0.68, 2.14, 0.07], [-1.04 + i * 0.693, 0, 0]); for (const y of [-0.8, 0.8]) k.box(e, [2.78, 0.16, 0.05], [0, y, 0.055]); k.turn(stuff(0x1b1a1c, 0.5, { metal: 0.7 }), [[0, 0], [0.15, 0], [0.17, 0.025], [0.12, 0.025], [0.1, 0.01], [0, 0.01]], [-1.05, 0, 0.04], [Math.PI / 2, 0, 0], 1, 20); }), []), door = useRef<THREE.Group>(null);
  useEffect(() => () => { discard(g); discard(lid); }, [g, lid]); useFrame(() => { door.current!.position.x = 1.42 + 2.72 * (1 - shotOf('urushi', film.t).lid); door.current!.visible = door.current!.position.x < 4.1; });
  return <group position={[-NICHE[0] + 0.9, 0, 0]}><primitive object={g} /><group ref={door} position={[4, 1.47, 1.42]}><primitive object={lid} /></group></group>;
}
/** 箱の中にこもる湯気 */
const steam = () => round({ n: 46, seed: 31, make: (_, r) => ({ p: [0.9 + (r() - 0.5) * 2.2, 0.7 + r() * 0.6, (r() - 0.5) * 1.8 + 0.2], v: [r() * 6.28, 0.12 + r() * 0.12, r()], k: [0.7 + r() * 0.8, r() * 6, 0, 0] }), v: 'float a=mod(wind+k.y,6.); p.y+=v.y*a*1.6; p.x+=.12*sin(a+v.x); s=k.x*(.6+.12*a); vA=.034*smoothstep(0.,1.6,a)*smoothstep(6.,3.4,a); vC=vec3(.75,.72,.66);' });

/* ---- 灯りと目 ---- */
const envs = new WeakMap<THREE.WebGLRenderer, THREE.Texture>();
/** 映り込み。窓の月明かり、行灯、手もとの灯り。金はこれを映して光る */
const envOf = (gl: THREE.WebGLRenderer) => { let t = envs.get(gl); if (!t) envs.set(gl, (t = bake(gl, 0x0b0a0c, 0x120c08, [[4.6, 4.6, 0, 3.4, -9, 0xa8c0f0, 5], [1.7, 4.6, -8.4, 2, 2.5, 0xffcf96, 15], [2.6, 3.8, 8.2, 3.6, 4.5, 0xffecd0, 15], [6, 1.6, 1, 8, 3, 0xfff6e8, 9], [4.4, 2.2, -3.4, 5.4, 8.6, 0xffe6c4, 7], [1.2, 5, 3.2, 2, 9.2, 0xfff2dc, 9]]))); return t; };
const MOON = new THREE.Color(0x9fbcff), SUN = new THREE.Color(0xffb978);
function Lamps({ id }: { id: TaleId }) {
  const { scene, gl } = useThree(), sun = useRef<THREE.SpotLight>(null), key = useRef<THREE.SpotLight>(null), side = useRef<THREE.PointLight>(null), aim = useMemo(() => { const o = new THREE.Object3D(); o.position.set(0, 0.6, 0.6); return o; }, []), high = useSettings().quality === 'high';
  useFrame(() => {
    const s = shotOf(id, film.t); scene.environment = envOf(gl); scene.environmentIntensity = 0.5 + 0.22 * s.lamp + 0.55 * s.dawn; relight(scene.environment, scene.environmentIntensity);
    const m = sun.current!; m.color.copy(MOON).lerp(SUN, s.dawn); m.intensity = (2600 * (1 - s.rain * 0.72)) * (1 + 1.5 * s.dawn); m.position.set(2.6 - 5.4 * s.dawn, 14.5 - 3.5 * s.dawn, -20); key.current!.intensity = 190 * s.lamp * (1 - 0.35 * s.dawn); side.current!.intensity = 26 * (0.94 + 0.06 * Math.sin(now.wind.value * 7) * Math.sin(now.wind.value * 3.1)) * (1 - 0.5 * s.dawn);
  });
  return <><primitive object={aim} /><spotLight ref={sun} target={aim} position={[2.6, 13.2, -20]} angle={0.3} penumbra={0.5} distance={60} decay={2} castShadow shadow-mapSize={high ? [2048, 2048] : [1024, 1024]} shadow-bias={-0.0003} shadow-normalBias={0.02} shadow-camera-near={6} shadow-camera-far={40} shadow-radius={5} />
    <spotLight ref={key} target={aim} position={[4.6, 5.6, 5.6]} color={0xffd9b0} angle={0.36} penumbra={1} distance={20} decay={2} castShadow={high} shadow-mapSize={[1024, 1024]} shadow-bias={-0.0004} shadow-normalBias={0.012} shadow-camera-near={2} shadow-camera-far={16} shadow-radius={5} /><pointLight ref={side} position={[-4.6, 1.7, -3.6]} color={0xff9a4a} distance={16} decay={2} /></>;
}
const eye = new THREE.Vector3(), at = new THREE.Vector3();
/** 目を時間割どおりに運ぶ。字の置き場を空けるため、像そのものを少しずらす */
function Eye({ id }: { id: TaleId }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera, size = useThree((s) => s.size);
  useEffect(() => () => { camera.clearViewOffset(); }, [camera]);
  useFrame(({ viewport }) => {
    const s = shotOf(id, film.t), tall = size.width / size.height, fit = tall < 1.45 ? Math.min(2.1, 1 + (1.45 - tall) * (tall < 1 ? 0.86 : 0.6)) : 1; eye.set(...s.eye); at.set(...s.at); eye.sub(at).multiplyScalar(fit).add(at); if (tall < 1) eye.y = Math.max(0.5, eye.y - (fit - 1) * 0.4);
    camera.position.set(eye.x + TALE[0], eye.y + TALE[1], eye.z + TALE[2]); at.set(at.x + TALE[0], at.y + TALE[1], at.z + TALE[2]); camera.fov = s.fov; camera.up.set(0, 1, 0); camera.lookAt(at);
    const w = size.width, h = size.height; if (tall < 1) camera.setViewOffset(w, h, 0, h * 0.1, w, h); else camera.setViewOffset(w, h, w * 0.085, 0, w, h);
    camera.updateMatrixWorld(); now.px.value = (h * viewport.dpr) / (2 * Math.tan((s.fov * Math.PI) / 360)); now.dawn.value = s.dawn; now.rain.value = s.rain; now.t.value = film.t; now.wind.value = film.still ? 4 : film.t; if (!film.still) stir(400);
  }, -1);
  return null;
}
/** 目が見ている所までの遠さ。ぼけの芯を合わせる */
export const talefocus = (id: TaleId, camera: THREE.Camera) => { const s = shotOf(id, film.t); at.set(s.at[0] + TALE[0], s.at[1] + TALE[1], s.at[2] + TALE[2] + 0.35); return camera.position.distanceTo(at); };

/** 暗幕の裏で器を組み、裏の店を一度描かせてから、舞台を立てる */
export function TaleSet({ id }: { id: TaleId }) {
  const [set, put] = useState<{ kit: TaleKit; parts: Parts } | null>(null), on = useSel((s) => s.lit), drawn = useRef(0);
  useEffect(() => {
    let live = true, made: Parts | null = null; film.ready = false; const t0 = performance.now(); stir(4000);
    void taleKit().then((kit) => {
      if (!live) return; const { broken, mask, map } = kit.raw; made = build('raku', broken, mask, map, null, 'gold'); made.dress(9, id === 'yobi' ? 'yobi' : 'gold', true, false); const u = made.material.u; u.uRich.value = 0; u.uZone.value = zoneTex(kit.order);
      for (const o of [made.body, ...made.pieces]) { const m = o.material as THREE.Material; m.defines = { ...m.defines, TALE: '' }; m.needsUpdate = true; }
      const parts = made; setTimeout(() => { if (!live) return; put({ kit, parts }); store.lit = true; stir(4000); store.poke(); }, Math.max(0, 700 - (performance.now() - t0)));
    });
    return () => { live = false; film.ready = false; store.lit = false; if (made) { (made.material.u.uZone.value as THREE.Texture).dispose(); made.dispose(); } };
  }, [id]);
  // 影や式の組み立てが済むまで二、三枚描いてから、幕を開ける
  useFrame(() => { if (on && set && !film.ready && ++drawn.current > 3) film.ready = true; });
  if (!set || !on) return null; const bath = id === 'urushi';
  return (
    <group position={TALE as [number, number, number]}>
      <Eye id={id} /><Lamps id={id} /><Sky /><Mist /><Layer tex={() => bamboo(3, 0.34)} w={25} h={16} p={[0, 4.6, -25]} night={0x16243a} morn={0x5f6238} sway={0.5} /><Layer tex={() => bamboo(8, 0.5)} w={19} h={13} p={[-1.5, 4.2, -16.5]} night={0x0a1420} morn={0x2f3c1c} sway={0.55} /><Layer tex={maple} w={6.6} h={4.95} p={[1.75, 6.1, -9.4]} night={0x0c1a1c} morn={0x4c6a1e} sway={-0.16} back={0.5} cast />{bath && <Rain />}
      <Wall /><Floor /><Andon /><Shaft /><Grains of={floating} />{id === 'intro' && <><Grains of={burst} /><Grains of={gold} /><Chips /></>}{!bath && <Grains of={ember(id === 'intro' ? 23 : id === 'yobi' ? 7 : 0.5)} />}
      {bath ? <><Bath /><Grains of={steam} /><group position={[0.9, NICHE[1] + 0.14, 0.05]} scale={0.8}><Bowl id={id} kit={set.kit} parts={set.parts} /></group></> : <Bowl id={id} kit={set.kit} parts={set.parts} />}
    </group>
  );
}
