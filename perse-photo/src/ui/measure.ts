// GPU に置いたものの大きさを足し上げる。ブラウザは本当の VRAM を教えてくれないので、見積もりになる

import * as THREE from 'three';
import type { Stage } from './stage';

export function vram(stage: Stage): number {
  const seen = new Set<unknown>();
  let bytes = 0;
  const texture = (t: unknown) => {
    if (!(t instanceof THREE.Texture) || seen.has(t)) return;
    seen.add(t);
    const i = t.image as { width?: number; height?: number; depth?: number; data?: ArrayBufferView } | undefined;
    if (!i) return;
    bytes += i.data ? i.data.byteLength : (i.width ?? 0) * (i.height ?? 0) * (i.depth ?? 1) * 4 * (t.generateMipmaps ? 4 / 3 : 1);
  };
  const buffer = (a: unknown) => { const array = (a as { array?: ArrayBufferView } | null)?.array; if (array && !seen.has(array)) { seen.add(array); bytes += array.byteLength; } };
  stage.scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.geometry) { Object.values(m.geometry.attributes).forEach(buffer); buffer(m.geometry.index); }
    for (const k of [m.material].flat()) {
      if (!k) continue;
      Object.values(k).forEach(texture);
      for (const u of Object.values((k as THREE.ShaderMaterial).uniforms ?? {})) texture((u as { value?: unknown }).value);
    }
    // スプラットの中身
    const packed = (o as { packedSplats?: { packedArray?: Uint32Array; extra?: Record<string, unknown> } }).packedSplats;
    if (packed?.packedArray && !seen.has(packed)) { seen.add(packed); bytes += packed.packedArray.byteLength; for (const e of Object.values(packed.extra ?? {})) if (ArrayBuffer.isView(e)) bytes += e.byteLength; }
  });
  // 並べ替えた後のスプラット（1つ 32 バイト）と、影の地図2枚、画面の色と奥行き
  const s = stage.sun.shadow.mapSize, { width, height } = stage.renderer.domElement;
  return bytes + s.x * s.y * 4 + 2048 * 2048 * 4 * 2 + width * height * 4 * 4;
}
