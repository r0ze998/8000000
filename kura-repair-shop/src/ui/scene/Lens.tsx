/** ルーペ。指した所だけを本当に拡大して描き直す。絵を引き伸ばさないので、筆の一粒まで見える */
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { settings } from '../settings';
import { useSel } from '../store';
import { hand } from './hand';
import { lensMark } from './Hold';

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
      <mesh renderOrder={21}><torusGeometry args={[1.02, 0.055, 18, 96]} /><meshStandardMaterial color={0xc79a4c} metalness={1} roughness={0.26} depthTest={false} transparent /></mesh>
      <mesh renderOrder={19} position={[0.96, -1.5, 0]} rotation-z={0.57}><cylinderGeometry args={[0.1, 0.14, 1.5, 24]} /><meshPhysicalMaterial color={0x2a100a} roughness={0.3} clearcoat={1} depthTest={false} transparent /></mesh>
    </group>
  );
}
