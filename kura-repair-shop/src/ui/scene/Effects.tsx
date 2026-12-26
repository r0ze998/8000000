/** 仕上げの光学。画質の設定で段を変える */
import { useFrame } from '@react-three/fiber';
import { Bloom, DepthOfField, EffectComposer, FXAA, N8AO, Noise, SMAA, ToneMapping, Vignette } from '@react-three/postprocessing';
import { ToneMappingMode, type DepthOfFieldEffect } from 'postprocessing';
import { useCallback, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useSettings } from '../settings';
import { useSel } from '../store';
import { hand } from './hand';
import { STAGE } from './places';
import { talefocus } from './TaleSet';

export function Effects({ trim }: { /** 遅い機械で外した仕上げの段 */ trim: 0 | 1 | 2 }) {
  const q = useSettings().quality, tale = useSel((s) => (s.lit ? s.tale : null)), near = useSel((s) => s.view === 'bench' || s.view === 'photo' || s.offer !== null || (s.tale !== null && s.lit)), photo = useSel((s) => s.view === 'photo'), dof = useRef<DepthOfFieldEffect>(null), at = useMemo(() => new THREE.Vector3(), []);
  // 陰りの処理は、そのままだと透ける物を見分けるために、場面をさらに二度描く。湯気や光の筋に陰りが薄く乗るだけなので、省く
  const once = useCallback((a: { autoDetectTransparency: boolean; configuration: { transparencyAware: boolean } } | null) => { if (!a) return; a.autoDetectTransparency = false; a.configuration.transparencyAware = false; if (import.meta.env.DEV) Object.assign(window, { __ao: a }); }, []);
  useFrame(({ camera }) => { const d = dof.current; if (!d) return; if (tale) { const far = talefocus(tale, camera); d.cocMaterial.focusDistance = far; d.cocMaterial.focusRange = Math.max(3.6, (far - 3) * 3.4); return; /* 引きでは窓の外の塔まで読め、寄りでは溶ける */ } at.copy(hand.pivot); if (photo) at.y += STAGE[1]; const focus = camera.position.distanceTo(at); d.cocMaterial.focusDistance = focus; d.cocMaterial.focusRange = Math.max(4.5, hand.reach * 5); });
  if (q === 'low') return null;
  return (
    <EffectComposer key={`${q}${near && q === 'high'}${trim}`} multisampling={0} enableNormalPass={false}>
      {q === 'high' && !trim ? <N8AO ref={once} halfRes aoRadius={near ? 0.7 : 2.6} distanceFalloff={0.6} intensity={near ? 1.7 : 2.4} color="#120a05" quality="medium" /> : <></>}
      {q === 'high' && near && !trim ? <DepthOfField ref={dof} bokehScale={tale ? 4 : photo ? 4.2 : 3.2} resolutionScale={0.5} /> : <></>}
      {trim < 2 ? <Bloom mipmapBlur luminanceThreshold={1} luminanceSmoothing={0.25} intensity={photo || tale ? 0.75 : 0.55} radius={0.72} /> : <></>}
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      {trim < 2 ? <SMAA /> : <FXAA />}
      <Vignette offset={0.24} darkness={photo || tale ? 0.62 : 0.5} />
      <Noise premultiply opacity={0.32} />
    </EffectComposer>
  );
}
