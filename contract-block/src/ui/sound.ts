/** 音。素材ファイルを使わず WebAudio で合成する */
let ctx: AudioContext | null = null;
let muted = false;
try { muted = localStorage.getItem('contractblock.muted') === '1'; } catch { /* 保存できない環境でも鳴らす */ }
export const isMuted = () => muted;
export function setMuted(v: boolean) { muted = v; try { localStorage.setItem('contractblock.muted', v ? '1' : '0'); } catch { /* 無視してよい */ } }

function tone(freq: number, dur: number, { type = 'square', gain = 0.05, at = 0, to }: { type?: OscillatorType; gain?: number; at?: number; to?: number } = {}) {
  if (muted) return;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur + 0.02);
  } catch { /* 音が出せなくても遊べる */ }
}
/** ざらついた音。瓦礫、テープ、雨だれに使う */
function noise(dur: number, { gain = 0.1, freq = 1200, to = 200, at = 0 }: { gain?: number; freq?: number; to?: number; at?: number } = {}) {
  if (muted) return;
  try {
    ctx ??= new AudioContext();
    const t = ctx.currentTime + at, n = Math.floor(ctx.sampleRate * dur), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = b; f.type = 'lowpass'; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(ctx.destination); s.start(t);
  } catch { /* 音が出せなくても遊べる */ }
}
export const sfx = {
  wheel: () => tone(1500, 0.018, { gain: 0.02 }),
  brick: (i: number) => tone(300 + i * 45, 0.035, { type: 'triangle', gain: 0.05, at: i * 0.045 }),
  zap: () => { tone(90, 0.22, { type: 'sawtooth', gain: 0.05, to: 60 }); noise(0.12, { gain: 0.05, freq: 6000, to: 2000 }); },
  cascade: () => [1319, 1568, 1760, 2093, 1760, 2349].forEach((f, i) => tone(f, 0.12, { gain: 0.03, at: i * 0.045 })),
  stamp: () => { noise(0.09, { gain: 0.16, freq: 900, to: 120 }); tone(130, 0.1, { type: 'triangle', gain: 0.2, to: 60 }); },
  tap: () => tone(620, 0.05, { gain: 0.025 }),
  no: () => { tone(170, 0.12); tone(130, 0.16, { at: 0.08 }); },
  tick: () => tone(900, 0.03, { gain: 0.018 }),
  coin: () => { tone(988, 0.07, { gain: 0.04 }); tone(1319, 0.2, { gain: 0.04, at: 0.06 }); },
  lose: () => tone(330, 0.3, { type: 'sawtooth', gain: 0.035, to: 110 }),
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.18, { at: i * 0.07 })),
  crash: () => { tone(120, 0.6, { type: 'sawtooth', gain: 0.1, to: 30 }); noise(0.7, { gain: 0.24, freq: 2600, to: 90 }); tone(2400, 0.16, { gain: 0.03, to: 200 }); noise(0.1, { gain: 0.2, freq: 1500, to: 300, at: 0.52 }); },
  gavel: () => { tone(210, 0.09, { type: 'triangle', gain: 0.3, to: 90 }); tone(210, 0.12, { type: 'triangle', gain: 0.3, to: 80, at: 0.16 }); },
  deploy: () => [262, 392, 523].forEach((f, i) => tone(f, 0.12, { at: i * 0.06, type: 'triangle', gain: 0.1 })),
  night: () => tone(220, 0.7, { type: 'triangle', gain: 0.08, to: 98 }),
};
