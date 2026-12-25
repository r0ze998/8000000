/** 埃・水・錆・金粉。手元で舞う粒は、すべてここから出す */
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { settings } from '../settings';
import { softDot } from './textures';

const N = 720, pos = new Float32Array(N * 3), vel = new Float32Array(N * 3), col = new Float32Array(N * 3), info = new Float32Array(N * 3), life = new Float32Array(N), span = new Float32Array(N).fill(1), drag = new Float32Array(N), fall = new Float32Array(N), size = new Float32Array(N);
let at = 0;
export type MoteKind = 'dust' | 'water' | 'rust' | 'lacquer' | 'chip' | 'gold' | 'silver' | 'red' | 'spark';
/** 色 / 大きさ / 寿命 / 落ちる速さ / 空気の重さ / 光る量 */
const LOOK: Record<MoteKind, { c: number; s: number; t: number; g: number; d: number; a: number; v: number }> = {
  dust: { c: 0xa8947a, s: 0.2, t: 1.7, g: -0.12, d: 2.6, a: 0, v: 0.9 }, water: { c: 0xcfe4ee, s: 0.045, t: 0.7, g: 5, d: 0.3, a: 0.3, v: 1.2 }, rust: { c: 0x9a4418, s: 0.055, t: 1, g: 4.2, d: 0.8, a: 0, v: 0.9 },
  lacquer: { c: 0x3a3230, s: 0.05, t: 0.8, g: 2.6, d: 1.4, a: 0, v: 0.6 }, chip: { c: 0xc9b9a0, s: 0.05, t: 0.9, g: 5, d: 0.6, a: 0, v: 1.4 },
  gold: { c: 0xffb02e, s: 0.026, t: 1.5, g: 0.8, d: 2.2, a: 1, v: 0.22 }, silver: { c: 0xd5dae4, s: 0.026, t: 1.5, g: 0.8, d: 2.2, a: 0.9, v: 0.22 }, red: { c: 0xc93a22, s: 0.028, t: 1.3, g: 0.9, d: 2.2, a: 0.1, v: 0.2 },
  spark: { c: 0xffa928, s: 0.034, t: 2.1, g: -0.2, d: 1.5, a: 1, v: 1.7 },
};
const c = new THREE.Color();
export function emit(k: MoteKind, p: THREE.Vector3, n: THREE.Vector3 | null, count: number, spread = 0.05, /** 汚れの色をそのまま飛ばす */ tint?: number) {
  const l = LOOK[k]; if (!settings().motion) count = Math.ceil(count * 0.4);
  for (let i = 0; i < count; i++) {
    const j = at++ % N, r = () => Math.random() - 0.5; c.set(tint ?? l.c).multiplyScalar(0.75 + Math.random() * 0.5);
    pos[j * 3] = p.x + r() * spread * 2; pos[j * 3 + 1] = p.y + r() * spread * 2; pos[j * 3 + 2] = p.z + r() * spread * 2;
    vel[j * 3] = r() * l.v + (n ? n.x * l.v * 0.6 : 0); vel[j * 3 + 1] = r() * l.v * 0.7 + (n ? n.y * l.v * 0.6 : 0) + (k === 'dust' ? 0.25 : 0); vel[j * 3 + 2] = r() * l.v + (n ? n.z * l.v * 0.6 : 0);
    col[j * 3] = c.r; col[j * 3 + 1] = c.g; col[j * 3 + 2] = c.b; span[j] = life[j] = l.t * (0.6 + Math.random() * 0.7); size[j] = l.s * (0.6 + Math.random() * 0.8); fall[j] = l.g; drag[j] = l.d; info[j * 3 + 2] = l.a;
  }
}
export function Motes() {
  const g = useMemo(() => { const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.BufferAttribute(pos, 3)); b.setAttribute('tone', new THREE.BufferAttribute(col, 3)); b.setAttribute('info', new THREE.BufferAttribute(info, 3)); return b; }, []);
  const m = useMemo(() => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { map: { value: softDot() }, px: { value: 900 }, time: { value: 0 } },
    vertexShader: `attribute vec3 tone,info; uniform float px,time; varying vec3 vC; varying vec2 vI; void main(){ vC=tone; float tw=info.z>.5?.5+.9*abs(sin(time*9.+position.x*40.+position.z*23.)):1.; vC*=1.+info.z*.9*tw; vI=vec2(info.y,info.z); vec4 p=modelViewMatrix*vec4(position,1.); gl_PointSize=min(90.,info.x*px/-p.z); gl_Position=projectionMatrix*p; }`,
    fragmentShader: `uniform sampler2D map; varying vec3 vC; varying vec2 vI; void main(){ float a=texture2D(map,gl_PointCoord).a*vI.x; if(a<.004) discard; vec4 q=vec4(vC,1.);
      gl_FragColor=q;
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      gl_FragColor=vec4(gl_FragColor.rgb*a,a*(1.-.75*vI.y)); }`,
  }), []);
  useEffect(() => () => { life.fill(0); }, []);
  useFrame(({ clock, size: s, viewport, camera }, dt0) => {
    const dt = Math.min(0.05, dt0); m.uniforms.time!.value = clock.elapsedTime; m.uniforms.px!.value = (s.height * viewport.dpr) / (2 * Math.tan(((camera as THREE.PerspectiveCamera).fov * Math.PI) / 360));
    for (let i = 0; i < N; i++) {
      if (life[i]! <= 0) { info[i * 3 + 1] = 0; info[i * 3] = 0; continue; }
      life[i]! -= dt; const k = Math.exp(-drag[i]! * dt); vel[i * 3 + 1] = vel[i * 3 + 1]! * k - fall[i]! * dt; vel[i * 3]! *= k; vel[i * 3 + 2]! *= k;
      for (let j = 0; j < 3; j++) pos[i * 3 + j]! += vel[i * 3 + j]! * dt;
      const f = Math.max(0, life[i]! / span[i]!); info[i * 3] = size[i]! * (drag[i]! > 2.4 ? 1.7 - f * 0.7 : 1); info[i * 3 + 1] = Math.min(1, f * 2.4) * (drag[i]! > 2.4 ? 0.3 : 0.95);
    }
    for (const k of ['position', 'tone', 'info']) (g.attributes[k] as THREE.BufferAttribute).needsUpdate = true;
  });
  return <points geometry={g} material={m} frustumCulled={false} renderOrder={5} />;
}
