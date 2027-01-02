// 録画の控えから、同じ音を書き出す

import { Sound } from './sound';
import type { Game } from './game';

export async function wav(log: Game['log'], seconds: number): Promise<string> {
  const rate = 44100, ctx = new OfflineAudioContext(1, Math.ceil(seconds * rate), rate), sound = new Sound(ctx);
  sound.wind(seconds);
  // 時刻は、どの音も引数の最後か、決まった位置で受け取る
  const slot: Record<string, number> = { shutter: 0, aim: 1, change: 1, thud: 3, rip: 0, ready: 0, oof: 1, whoosh: 0, step: 2, voice: 3, fanfare: 0, tickTock: 1, finish: 0 };
  for (const { at, name, args } of log) { const a = [...args]; a[slot[name]!] = at; (sound[name as 'rip'] as (...x: unknown[]) => void)(...a); }
  const pcm = (await ctx.startRendering()).getChannelData(0), out = new DataView(new ArrayBuffer(44 + pcm.length * 2));
  const text = (o: number, s: string) => [...s].forEach((c, i) => out.setUint8(o + i, c.charCodeAt(0)));
  text(0, 'RIFF'); out.setUint32(4, 36 + pcm.length * 2, true); text(8, 'WAVEfmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 1, true);
  out.setUint32(24, rate, true); out.setUint32(28, rate * 2, true); out.setUint16(32, 2, true); out.setUint16(34, 16, true); text(36, 'data'); out.setUint32(40, pcm.length * 2, true);
  pcm.forEach((v, i) => out.setInt16(44 + i * 2, Math.max(-1, Math.min(1, v)) * 32767, true));
  const bytes = new Uint8Array(out.buffer);
  let s = '';
  for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return btoa(s);
}
