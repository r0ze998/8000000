/** ルーペ。指した所だけを本当に拡大して描き直す。絵を引き伸ばさないので、筆の一粒まで見える */
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { settings } from '../settings';
import { useSel } from '../store';
import { hand } from './hand';
import { lensMark } from './Hold';

// 台の上のルーペと同じ造り。刻みのある枠、首の締め輪、漆の柄
const over = { depthTest: false, transparent: true } as const, brass = new THREE.MeshStandardMaterial({ color: 0xc79a4c, metalness: 1, roughness: 0.26, ...over }), dark = new THREE.MeshStandardMaterial({ color: 0x15110f, roughness: 0.5, ...over }), lacquered = new THREE.MeshPhysicalMaterial({ color: 0x2a100a, roughness: 0.3, clearcoat: 1, ...over });
const spun = (p: readonly (readonly [number, number])[]) => new THREE.LatheGeometry(p.map(([x, y]) => new THREE.Vector2(x, y)), 28);
const grip = spun([[0.1, -0.72], [0.135, -0.6], [0.15, -0.25], [0.115, 0.25], [0.1, 0.45]]), collar = spun([[0.112, 0.4], [0.125, 0.42], [0.125, 0.47], [0.1, 0.5], [0.1, 0.56], [0.13, 0.58], [0.13, 0.65], [0.075, 0.68], [0.075, 0.76]]), cap = spun([[0, -0.86], [0.08, -0.84], [0.118, -0.78], [0.118, -0.7], [0.105, -0.68]]);
const notch = mergeGeometries(Array.from({ length: 120 }, (_, i) => new THREE.BoxGeometry(0.014, 0.022, 0.05).translate(0, 1.074, 0).rotateZ((i / 120) * Math.PI * 2)));
export function Lens() {
  const on = useSel((s) => s.loupe && (s.view === 'bench' || s.offer !== null)), fine = useSel((s) => s.has('loupe')), { gl, scene, camera, size } = useThree(), root = useRef<THREE.Group>(null);
  const rt = useMemo(() => new THREE.WebGLRenderTarget(640, 640, { samples: 4, type: THREE.HalfFloatType }), []), cam = useMemo(() => new THREE.PerspectiveCamera(), []);
  const glass = useMemo(() => new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, transparent: true, uniforms: { map: { value: rt.texture } }, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    // 縁へ行くほど歪み、色が割れ、暗くなる
    fragmentShader: `uniform sampler2D map; varying vec2 vUv; void main(){ vec2 d=vUv-.5; float r=length(d)*2.; float k=1.-.16*r*r*r; vec2 q=.5+d*k; float s=.006*r*r; vec3 c=vec3(texture2D(map,q+d*s).r,texture2D(map,q).g,texture2D(map,q-d*s).b); c*=1.-.5*smoothstep(.72,1.,r); c+=vec3(1.,.95,.86)*.1*smoothstep(.62,.95,r)*smoothstep(.0,.6,d.y+d.x*-.6); gl_FragColor=vec4(c,smoothstep(1.,.985,r));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  }), [rt]);
  useEffect(() => () => { rt.dispose(); glass.dispose(); }, [rt, glass]);
  useFrame(() => {
    const g = root.current; if (!g) return; const show = on && hand.inside; g.visible = false; if (!show) return;
    const c = camera as THREE.PerspectiveCamera, r = gl.domElement.getBoundingClientRect(), y = hand.y - (hand.touch ? 90 : 0), px = Math.min(210, Math.min(size.width, size.height) * 0.24), zoom = fine ? 3.6 : 2.3, x = hand.x - r.left, yy = y - r.top;
    cam.copy(c, false); cam.setViewOffset(size.width, size.height, x - px / zoom, yy - px / zoom, (px * 2) / zoom, (px * 2) / zoom); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const m = hand.parts?.material.u, was = m?.uMarkOn.value as number | undefined, ring = m?.uHandR.value as number | undefined; if (m) m.uClueGlow.value = lensMark.clue; if (m) { m.uMarkOn.value = lensMark.on; m.uHandR.value = 0; }
    const shadow = gl.shadowMap.autoUpdate, prev = gl.getRenderTarget(); gl.shadowMap.autoUpdate = false; if (settings().quality !== 'low') gl.setRenderTarget(rt); else gl.setRenderTarget(rt); gl.clear(); gl.render(scene, cam); gl.setRenderTarget(prev); gl.shadowMap.autoUpdate = shadow;
    if (m) { m.uMarkOn.value = was!; m.uHandR.value = ring!; m.uClueGlow.value = 0; }
    // カメラのすぐ前に、指した位置へ合わせて置く
    const d = 1, h = Math.tan((c.fov * Math.PI) / 360) * d, sx = (x / size.width) * 2 - 1, sy = 1 - (yy / size.height) * 2; g.position.set(sx * h * c.aspect, sy * h, -d).applyMatrix4(c.matrixWorld); g.quaternion.copy(c.quaternion); g.scale.setScalar((px / size.height) * 2 * h); g.visible = true;
  });
  return (
    <group ref={root} visible={false}>
      <mesh material={glass} renderOrder={20}><circleGeometry args={[1, 72]} /></mesh>
      <mesh renderOrder={21}><torusGeometry args={[1.02, 0.055, 18, 96]} /><primitive object={brass} attach="material" /></mesh>
      <mesh renderOrder={22} geometry={notch} material={brass} /><mesh renderOrder={23}><torusGeometry args={[0.972, 0.012, 8, 96]} /><primitive object={dark} attach="material" /></mesh>
      <group position={[0.96, -1.5, 0]} rotation-z={0.57}><mesh renderOrder={18} geometry={grip} material={lacquered} /><mesh renderOrder={19} geometry={collar} material={brass} /><mesh renderOrder={19} geometry={cap} material={brass} /></group>
    </group>
  );
}
