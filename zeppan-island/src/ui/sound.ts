/** 音。素材ファイルを使わず WebAudio で合成する。効果音と、場面で変わる環境音楽 */
import { onSettings, setSettings, settings } from './settings';

let ctx: AudioContext | null = null;
let fxBus: GainNode, muBus: GainNode, room: ConvolverNode;
let muted = false;
try { muted = localStorage.getItem('zeppan.muted') === '1'; } catch { /* 保存できない環境でも鳴らす */ }

export const isMuted = () => muted;
export function setMuted(v: boolean) {
  muted = v;
  try { localStorage.setItem('zeppan.muted', v ? '1' : '0'); } catch { /* 無視してよい */ }
  level(); setSettings({});
}
function level() {
  if (!ctx) return;
  fxBus.gain.setTargetAtTime(muted ? 0 : settings().sfx, ctx.currentTime, 0.05);
  muBus.gain.setTargetAtTime(muted ? 0 : settings().music * 0.8, ctx.currentTime, 0.2);
}
onSettings(level);

function ac(): AudioContext {
  if (!ctx) {
    ctx = new AudioContext();
    fxBus = ctx.createGain(); muBus = ctx.createGain(); room = ctx.createConvolver();
    const n = ctx.sampleRate * 2.2, b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3.2; }
    room.buffer = b;
    const wet = ctx.createGain(); wet.gain.value = 0.22;
    const limit = ctx.createDynamicsCompressor(); limit.threshold.value = -10; limit.ratio.value = 8;
    fxBus.connect(limit); muBus.connect(limit); fxBus.connect(room); muBus.connect(room); room.connect(wet).connect(limit); limit.connect(ctx.destination);
    fxBus.gain.value = muted ? 0 : settings().sfx; muBus.gain.value = muted ? 0 : settings().music * 0.8;
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}
function tone(freq: number, dur: number, { type = 'sine', gain = 0.16, at = 0, to, bus }: { type?: OscillatorType; gain?: number; at?: number; to?: number; bus?: AudioNode } = {}) {
  const c = ac(), t = c.currentTime + at;
  const o = c.createOscillator(); const g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(bus ?? fxBus); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur: number, { gain = 0.2, freq = 1200, q = 0.8, at = 0, to }: { gain?: number; freq?: number; q?: number; at?: number; to?: number } = {}) {
  const c = ac(), t = c.currentTime + at;
  const b = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
  const s = c.createBufferSource(); s.buffer = b;
  const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(freq, t); f.Q.value = q; if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = c.createGain(); g.gain.value = gain;
  s.connect(f).connect(g).connect(fxBus); s.start(t);
}
const bell = (f: number, gain = 0.14, at = 0) => [1, 2.76, 5.4].forEach((m, i) => tone(f * m, 1.8 / (i + 1), { gain: gain / (i + 1), at }));
/** 同じ音が続いて機械的に聞こえないよう、少しだけ高さを散らす */
const vary = () => 0.94 + Math.random() * 0.12;

const drumHit = (gain: number, at = 0) => { tone(92, 0.34, { gain, to: 40, at }); noise(0.05, { gain: gain * 0.5, freq: 300, at }); };

export const sfx = {
  tap: () => { noise(0.045, { gain: 0.22, freq: 1500 * vary(), q: 1.6 }); tone(210 * vary(), 0.05, { gain: 0.08, to: 120 }); },
  hover: () => noise(0.025, { gain: 0.05, freq: 3400 * vary(), q: 1.2 }),
  page: () => { noise(0.22, { gain: 0.26, freq: 900, to: 3800, q: 0.7 }); noise(0.07, { gain: 0.16, freq: 420, at: 0.17 }); },
  draw: () => noise(0.13, { gain: 0.2, freq: 1300 * vary(), to: 3600, q: 0.8 }),
  walk: () => [0, 0.17, 0.34].forEach((at) => { tone(150 * vary(), 0.07, { gain: 0.2, to: 70, at }); noise(0.05, { gain: 0.14, freq: 700, at }); }),
  /** 札が収まる：紙の滑り → 判を捺す重い音 */
  stamp: () => { noise(0.14, { gain: 0.2, freq: 1400, to: 3000 }); tone(130, 0.24, { gain: 0.6, to: 48, at: 0.3 }); noise(0.08, { gain: 0.6, freq: 420, at: 0.3 }); bell(523, 0.05, 0.36); },
  /** 札を手に入れた：めくる音 → 駆け上がる四つの音 */
  get: () => { noise(0.14, { gain: 0.2, freq: 1400, to: 3000 }); noise(0.09, { gain: 0.3, freq: 2600, at: 0.42 }); [523, 659, 784, 1047, 1319].forEach((f, i) => { tone(f, 0.34, { type: 'triangle', gain: 0.17, at: 0.52 + i * 0.075 }); tone(f * 2, 0.2, { gain: 0.05, at: 0.52 + i * 0.075 }); }); bell(2093, 0.05, 0.95); },
  coin: () => { tone(1250 * vary(), 0.1, { type: 'triangle', gain: 0.12 }); tone(1870, 0.16, { type: 'triangle', gain: 0.12, at: 0.06 }); },
  slash: () => { noise(0.24, { gain: 0.6, freq: 5200, to: 700, q: 0.7 }); tone(420, 0.25, { type: 'sawtooth', gain: 0.12, to: 60 }); tone(70, 0.4, { gain: 0.4, to: 34, at: 0.05 }); },
  ward: () => { bell(620, 0.16); noise(0.1, { gain: 0.24, freq: 4200 }); },
  hit: () => { tone(110, 0.26, { type: 'square', gain: 0.22, to: 34 }); noise(0.16, { gain: 0.6, freq: 340 }); },
  challenge: () => { drumHit(0.5); drumHit(0.6, 0.18); noise(0.3, { gain: 0.3, freq: 900, to: 4200, q: 0.7, at: 0.3 }); },
  /** 札と札がぶつかる。傷が大きいほど重く、受けた側のときは低く */
  clash: (n: number, mine: boolean) => {
    const w = Math.min(1, 0.35 + n * 0.09);
    noise(0.07, { gain: 0.9 * w, freq: 3200, q: 0.6 }); noise(0.2, { gain: 0.8 * w, freq: mine ? 260 : 620 });
    tone(mine ? 96 : 170, 0.3, { type: 'square', gain: 0.24 * w, to: mine ? 30 : 58 }); if (!mine && n) bell(784, 0.07 * w, 0.03);
  },
  bell: () => { bell(196, 0.3); bell(196, 0.24, 0.7); },
  deplete: () => { tone(92, 0.6, { gain: 0.6, to: 36 }); noise(0.12, { gain: 0.6, freq: 280 }); bell(147, 0.2, 0.12); },
  fuse: () => { noise(0.7, { gain: 0.16, freq: 5200, q: 0.4 }); [0, 0.16, 0.32].forEach((at) => tone(880, 0.05, { type: 'square', gain: 0.06, at })); },
  boom: () => { noise(1.3, { gain: 1, freq: 170, q: 0.3 }); tone(85, 1.1, { gain: 0.7, to: 22 }); },
  no: () => tone(160, 0.12, { type: 'square', gain: 0.08, to: 110 }),
  win: () => [392, 494, 587, 784].forEach((f, i) => bell(f, 0.12, i * 0.16)),
  dusk: () => { bell(98, 0.26); tone(220, 1.4, { gain: 0.1, to: 82 }); },
};

/* ---- 環境音楽：昼は波と明るい分散和音、夜は間遠な爪弾き ---- */
export type Mood = 'title' | 'day' | 'night' | 'danger' | 'end';
let mood: Mood = 'title';
let sea: { g: GainNode; f: BiquadFilterNode } | null = null;
let timer = 0, beat = 0;
const SCALE = [146.8, 155.6, 196, 220, 233.1, 293.7, 311.1, 392, 440];
/** 昼の和音（ハ・ト・イ短・ヘ）と、その上を歩く旋律 */
const CHORDS = [[130.8, 261.6, 329.6, 392], [98, 246.9, 293.7, 392], [110, 261.6, 329.6, 440], [87.3, 261.6, 349.2, 440]];
const TUNE = [659, 784, 0, 659, 587, 0, 784, 0, 523, 659, 880, 0, 784, 0, 698, 659, 659, 784, 1047, 0, 988, 784, 0, 587, 659, 0, 880, 784, 698, 0, 587, 0];
function pluck(freq: number, gain: number, at = 0) {
  const c = ac(), t = c.currentTime + at;
  [[1, 1, 1.9], [2.003, 0.42, 1.1], [3.01, 0.2, 0.55], [5.02, 0.08, 0.25]].forEach(([m, g, d]) => tone(freq * m!, d!, { type: m === 1 ? 'triangle' : 'sine', gain: gain * g!, at: t - c.currentTime, bus: muBus }));
}
const drum = (gain: number, at = 0) => { tone(74, 0.5, { gain, to: 38, at, bus: muBus }); };
export function setMood(m: Mood) {
  mood = m;
  if (sea && ctx) { sea.g.gain.setTargetAtTime(m === 'day' ? 0.05 : m === 'danger' ? 0.09 : 0.075, ctx.currentTime, 1.2); sea.f.frequency.setTargetAtTime(m === 'day' ? 620 : 330, ctx.currentTime, 1.2); }
}
export function startMusic() {
  if (timer) return;
  const c = ac();
  const len = c.sampleRate * 6, b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0); let v = 0;
  for (let i = 0; i < len; i++) { v = v * 0.97 + (Math.random() * 2 - 1) * 0.12; d[i] = v; }
  for (let i = 0; i < 8000; i++) d[i] = d[i]! * (i / 8000) + d[len - 8000 + i]! * (1 - i / 8000);
  const s = c.createBufferSource(); s.buffer = b; s.loop = true; s.loopEnd = (len - 8000) / c.sampleRate;
  const f = c.createBiquadFilter(); f.type = 'lowpass'; const g = c.createGain(); g.gain.value = 0;
  const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 0.11; lg.gain.value = 0.025; lfo.connect(lg).connect(g.gain); lfo.start();
  s.connect(f).connect(g).connect(muBus); s.start(); sea = { g, f }; setMood(mood);
  timer = window.setInterval(() => {
    if (document.hidden || muted || settings().music === 0) return;
    beat++;
    const hot = mood === 'danger', night = mood === 'night';
    if (hot && beat % 2 === 0) { drum(0.5); drum(0.28, 0.2); }
    if (night && beat % 6 === 0) drum(0.36);
    if (!hot && !night) {
      const c = CHORDS[Math.floor(beat / 4) % 4]!, k = beat % 4;
      if (k === 0) pluck(c[0]!, 0.09);
      pluck(c[1 + (k % 3)]!, 0.045); pluck(c[1 + ((k + 1) % 3)]!, 0.035, 0.31);
      const m = TUNE[beat % 32]!; if (m && Math.floor(beat / 32) % 3 !== 2) pluck(m, 0.05);
      return;
    }
    const p = hot ? 0.32 : 0.13;
    if (Math.random() < p) {
      const i = Math.floor(Math.random() * (night || hot ? 5 : SCALE.length)), at = Math.random() * 0.2;
      pluck(SCALE[i]! * (night ? 0.5 : 1), 0.1, at);
      if (Math.random() < 0.4) pluck(SCALE[Math.min(SCALE.length - 1, i + 1)]! * (night ? 0.5 : 1), 0.07, at + 0.22);
    }
    if (beat % 24 === 0) tone(night || hot ? 73.4 : 110, 9, { gain: 0.05, bus: muBus });
  }, 620);
}
