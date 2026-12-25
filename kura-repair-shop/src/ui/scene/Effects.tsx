/** 仕上げの光学。画質の設定で段を変える */
import { useFrame } from '@react-three/fiber';
import { Bloom, DepthOfField, EffectComposer, N8AO, Noise, SMAA, ToneMapping, Vignette } from '@react-three/postprocessing';
import { ToneMappingMode, type DepthOfFieldEffect } from 'postprocessing';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useSettings } from '../settings';
import { useSel } from '../store';
import { hand } from './hand';
import { STAGE } from './places';

export function Effects() {
  const q = useSettings().quality, near = useSel((s) => s.view === 'bench' || s.view === 'photo' || s.offer !== null), photo = useSel((s) => s.view === 'photo'), dof = useRef<DepthOfFieldEffect>(null), at = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ camera }) => { const d = dof.current; if (!d) return; at.copy(hand.pivot); if (photo) at.y += STAGE[1]; const focus = camera.position.distanceTo(at); d.cocMaterial.focusDistance = focus; d.cocMaterial.focusRange = Math.max(2.2, hand.reach * (photo ? 1.5 : 2.4)); });
  if (q === 'low') return null;
  return (
    <EffectComposer key={`${q}${near && q === 'high'}`} multisampling={0} enableNormalPass={false}>
      {q === 'high' ? <N8AO halfRes aoRadius={near ? 0.7 : 2.6} distanceFalloff={0.6} intensity={near ? 1.7 : 2.4} color="#120a05" quality="medium" /> : <></>}
      {q === 'high' && near ? <DepthOfField ref={dof} bokehScale={photo ? 4.2 : 3.2} resolutionScale={0.5} /> : <></>}
      <Bloom mipmapBlur luminanceThreshold={1} luminanceSmoothing={0.25} intensity={photo ? 0.75 : 0.55} radius={0.72} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <SMAA />
      <Vignette offset={0.24} darkness={photo ? 0.62 : 0.5} />
      <Noise premultiply opacity={0.32} />
    </EffectComposer>
  );
}
