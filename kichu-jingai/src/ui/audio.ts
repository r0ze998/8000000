import { getSettings, subscribeSettings } from './settings';

/** 音はすべて合成。音源ファイルは持たない */
let ctx: AudioContext | null = null;
let mute: BiquadFilterNode;
let master: GainNode, music: GainNode, fx: GainNode, room: ConvolverNode;
let noiseBuf: AudioBuffer;

export function unlockAudio() {
  if (ctx) { if (ctx.state === 'suspended') void ctx.resume(); return; }
  try { ctx = new AudioContext(); } catch { return; }
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14; comp.ratio.value = 5; // 強い打撃が重なっても割れないよう、出口で 0.7 から上をなだらかに丸める
  const lift = ctx.createGain(); lift.gain.value = 1.35;
  const soft = ctx.createWaveShaper(), curve = new Float32Array(4097);
  for (let i = 0; i < 4097; i++) { const x = (i / 2048 - 1) * 2, a = Math.abs(x); curve[i] = Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.27 * Math.tanh((a - 0.7) / 0.27)); }
  soft.curve = curve; const half = ctx.createGain(); half.gain.value = 0.5; // 曲線の端は ±2
  comp.connect(lift); lift.connect(half); half.connect(soft); soft.connect(ctx.destination);
  master = ctx.createGain(); master.gain.value = getSettings().volume; master.connect(comp);
  music = ctx.createGain(); music.gain.value = 0.55; mute = ctx.createBiquadFilter(); mute.type = 'lowpass'; mute.frequency.value = 18000; music.connect(mute); mute.connect(master);
  fx = ctx.createGain(); fx.gain.value = 0.95; fx.connect(master);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  // 座敷の残響
  const ir = ctx.createBuffer(2, ctx.sampleRate * 1.8, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const x = ir.getChannelData(c);
    for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / x.length, 3.2);
  }
  room = ctx.createConvolver(); room.buffer = ir;
  const wet = ctx.createGain(); wet.gain.value = 0.28; room.connect(wet); wet.connect(master);
  subscribeSettings(() => { master.gain.value = getSettings().volume; });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) void ctx?.suspend(); else void ctx?.resume();
  });
  setInterval(tickMusic, 30);
}

interface ToneOpt { f: number; to?: number; type?: OscillatorType; at?: number; a?: number; d: number; v: number; out?: AudioNode; wet?: number; lp?: number }
function tone(o: ToneOpt) {
  if (!ctx) return;
  const t = o.at ?? ctx.currentTime;
  const osc = ctx.createOscillator(); osc.type = o.type ?? 'sine';
  osc.frequency.setValueAtTime(o.f, t);
  if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + o.d * 0.7);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(o.v, t + (o.a ?? 0.003));
  g.gain.exponentialRampToValueAtTime(0.0001, t + (o.a ?? 0.003) + o.d);
  let n: AudioNode = osc;
  if (o.lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; osc.connect(f); n = f; }
  n.connect(g); g.connect(o.out ?? fx);
  if (o.wet) { const w = ctx.createGain(); w.gain.value = o.wet; g.connect(w); w.connect(room); }
  osc.start(t); osc.stop(t + o.d + 0.1);
}
interface NoiseOpt { d: number; v: number; f: number; to?: number; q?: number; type?: BiquadFilterType; at?: number; out?: AudioNode; wet?: number }
function noise(o: NoiseOpt) {
  if (!ctx) return;
  const t = o.at ?? ctx.currentTime;
  const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
  const f = ctx.createBiquadFilter(); f.type = o.type ?? 'bandpass'; f.Q.value = o.q ?? 1;
  f.frequency.setValueAtTime(o.f, t);
  if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + o.d);
  const g = ctx.createGain(); g.gain.setValueAtTime(o.v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + o.d);
  s.connect(f); f.connect(g); g.connect(o.out ?? fx);
  if (o.wet) { const w = ctx.createGain(); w.gain.value = o.wet; g.connect(w); w.connect(room); }
  s.start(t, Math.random()); s.stop(t + o.d + 0.05);
}

const mokugyo = (v = 0.5, pitch = 1, at?: number, out?: AudioNode) => {
  tone({ f: 430 * pitch, to: 300 * pitch, d: 0.11, v, at, out, wet: 0.5 });
  tone({ f: 1010 * pitch, to: 720 * pitch, d: 0.035, v: v * 0.4, at, out });
};
const orin = (v = 0.3, base = 528, at?: number, out?: AudioNode) => {
  [1, 2.74, 5.38, 8.9].forEach((k, i) => tone({ f: base * k * (1 + i * 0.0007), d: 4.2 / (i * 0.8 + 1), v: v / (i * 1.6 + 1), at, out, wet: 0.7 }));
  tone({ f: base * 1.004, d: 4, v: v * 0.5, at, out });
};
const taiko = (v = 0.8, at?: number, out?: AudioNode) => {
  tone({ f: 120, to: 46, d: 0.42, v, at, out, wet: 0.3 });
  noise({ f: 300, d: 0.05, v: v * 0.4, at, out, type: 'lowpass' });
};
const pluck = (f: number, v: number, at?: number, out?: AudioNode) => {
  tone({ f, d: 0.9, v, type: 'triangle', at, out, wet: 0.6, lp: 2600 });
  tone({ f: f * 2.003, d: 0.35, v: v * 0.4, type: 'sawtooth', at, out, lp: 3200 });
};

export const sfx = {
  hover: () => tone({ f: 900, d: 0.03, v: 0.05 }),
  pick: () => { noise({ f: 3200, d: 0.05, v: 0.25, type: 'highpass' }); tone({ f: 620, d: 0.05, v: 0.12 }); },
  type: () => tone({ f: 210 + Math.random() * 40, d: 0.022, v: 0.05, type: 'square', lp: 1200 }),
  ok: () => mokugyo(0.5, 1.1),
  page: () => noise({ f: 1800, to: 4200, d: 0.16, v: 0.3, q: 0.7 }),
  card: () => { noise({ f: 2400, to: 700, d: 0.12, v: 0.5 }); mokugyo(0.55, 1.5); if (ctx) orin(0.1, 1056, ctx.currentTime + 0.07); },
  coin: () => { [1320, 1760, 2217].forEach((f, i) => ctx && tone({ f, d: 0.25, v: 0.13, at: ctx.currentTime + i * 0.055, wet: 0.4 })); },
  swing: () => noise({ f: 700, to: 3600, d: 0.13, v: 0.45, q: 1.4 }),
  /** 剥がし：低い一撃を短く強く、その後に紙が裂ける */
  slam: () => {
    if (!ctx) return;
    const t = ctx.currentTime;
    taiko(1, t); tone({ f: 70, to: 28, d: 0.7, v: 0.9, at: t }); noise({ f: 900, to: 120, d: 0.28, v: 0.9, at: t, type: 'lowpass', wet: 0.5 });
    tone({ f: 196, d: 0.5, v: 0.22, type: 'sawtooth', at: t, lp: 1500 }); tone({ f: 207.6, d: 0.5, v: 0.22, type: 'sawtooth', at: t, lp: 1500 });
    for (let i = 0; i < 9; i++) noise({ f: 1500 + Math.random() * 3500, d: 0.05, v: 0.4, at: t + 0.5 + i * 0.034, q: 2.5 });
  },
  /** 数珠の糸が切れ、玉が畳に散る */
  burst: () => { if (!ctx) return; const t = ctx.currentTime; noise({ f: 2600, d: 0.05, v: 0.5, at: t, type: 'highpass' }); for (let i = 0; i < 18; i++) tone({ f: 1500 + Math.random() * 1500, d: 0.045, v: 0.16 * (1 - i / 24), at: t + 0.12 + i * 0.045 + Math.random() * 0.03, wet: 0.4 }); },
  /** 画面が割れる */
  crack: () => { if (!ctx) return; const t = ctx.currentTime; taiko(1, t); noise({ f: 5200, to: 1800, d: 0.2, v: 0.6, at: t, type: 'highpass', wet: 0.5 }); for (let i = 0; i < 7; i++) noise({ f: 3000 + Math.random() * 4000, d: 0.03, v: 0.35, q: 3, at: t + 0.03 + i * 0.028 }); },
  /** 札が飛ぶ */
  throwCard: () => { if (!ctx) return; const t = ctx.currentTime; for (let i = 0; i < 4; i++) noise({ f: 1400 + i * 700, to: 3200 + i * 900, d: 0.06, v: 0.34, q: 2, at: t + i * 0.05 }); },
  /** 急所に刺さる。止めの間に主要な音が鳴り終わる */
  pierce: () => { if (!ctx) return; const t = ctx.currentTime; taiko(1, t); noise({ f: 2600, to: 300, d: 0.16, v: 1, at: t, type: 'lowpass' }); tone({ f: 1960, to: 1300, d: 0.22, v: 0.3, type: 'square', at: t, lp: 5200, wet: 0.6 }); tone({ f: 2940, d: 0.4, v: 0.16, at: t, wet: 0.8 }); },
  /** 言葉が割れて散る */
  shatter: () => { if (!ctx) return; const t = ctx.currentTime; for (let i = 0; i < 16; i++) { const a = t + (i / 16) ** 1.6 * 0.42; tone({ f: 1700 + Math.random() * 3600, d: 0.05 + Math.random() * 0.1, v: 0.12, type: 'triangle', at: a, wet: 0.5 }); noise({ f: 4000 + Math.random() * 3000, d: 0.03, v: 0.2, at: a, type: 'highpass' }); } },
  /** 弾かれる */
  clang: () => { if (!ctx) return; const t = ctx.currentTime; [523, 787, 1213, 1931].forEach((f, i) => tone({ f, to: f * 0.985, d: 0.5 - i * 0.08, v: 0.2, type: 'square', at: t, lp: 4600, wet: 0.5 })); noise({ f: 3400, d: 0.05, v: 0.7, at: t }); },
  /** 紙を一枚、裂く */
  tear: () => { if (!ctx) return; const t = ctx.currentTime; for (let i = 0; i < 6; i++) noise({ f: 2000 + i * 500, d: 0.03, v: 0.42, at: t + i * 0.018, q: 2.4 }); },
  whoosh: () => noise({ f: 320, to: 2200, d: 0.24, v: 0.32, q: 0.9 }),
  /** 木魚問答の拍と、打ち返し */
  beat: (strong = false) => mokugyo(strong ? 0.75 : 0.42, strong ? 0.86 : 1.12),
  parry: (perfect: boolean) => { if (!ctx) return; const t = ctx.currentTime; taiko(perfect ? 1 : 0.7, t); mokugyo(0.9, 1.5, t); noise({ f: 3000, to: 900, d: 0.1, v: 0.6, at: t }); if (perfect) tone({ f: 2349, d: 0.3, v: 0.16, at: t, wet: 0.8 }); },
  miss: () => {
    if (!ctx) return;
    const t = ctx.currentTime;
    tone({ f: 160, to: 70, d: 0.3, v: 0.5, type: 'sawtooth', lp: 900 });
    for (let i = 0; i < 7; i++) tone({ f: 1500 + Math.random() * 900, d: 0.05, v: 0.16, at: t + 0.09 + i * (0.045 + i * 0.008) });
  },
  glitch: (level = 1) => {
    if (!ctx) return;
    const t = ctx.currentTime;
    const n = 3 + level * 6;
    for (let i = 0; i < n; i++) {
      tone({ f: 90 + Math.random() * 2600, d: 0.018 + Math.random() * 0.03, v: 0.05 + 0.05 * level, type: 'square', at: t + i * 0.024 });
      if (level > 1) noise({ f: 5200, d: 0.02, v: 0.2, at: t + i * 0.03, type: 'highpass' });
    }
  },
  /** 筆が紙を走る */
  brush: () => { if (!ctx) return; const t = ctx.currentTime; [0, 0.24, 0.5].forEach((d, i) => noise({ f: 900 + i * 300, to: 2600, d: 0.2, v: 0.3, q: 0.8, at: t + d })); },
  /** 筆の一画 */
  stroke: (n = 0) => noise({ f: 700 + (n % 4) * 180, to: 2300, d: 0.15, v: 0.24, q: 0.8 }),
  /** 闇の中の、誰かの息 */
  breath: (n = 0) => { noise({ f: 520 + (n * 137) % 300, to: 1300, d: 0.5, v: 0.13, q: 0.7, wet: 0.5 }); },
  /** 灯りを消す。小さな音のあとに、低い一撃 */
  lampOut: () => { if (!ctx) return; const t = ctx.currentTime; tone({ f: 1900, to: 900, d: 0.03, v: 0.3, type: 'square', at: t }); tone({ f: 52, to: 24, d: 1.6, v: 0.9, at: t + 0.5, wet: 0.5 }); orin(0.35, 176, t + 0.55); },
  /** 戸や門が閉まる */
  shut: (v = 1) => { if (!ctx) return; const t = ctx.currentTime; noise({ f: 260, to: 620, d: 0.4, v: 0.45 * v, q: 0.8, at: t }); taiko(v, t + 0.42); noise({ f: 700, to: 90, d: 0.35, v: 0.9 * v, at: t + 0.42, type: 'lowpass', wet: 0.6 }); },
  /** 廊下を歩く */
  steps: () => { if (!ctx) return; const t = ctx.currentTime; [0, 0.19, 0.37].forEach((d, i) => { tone({ f: 95 - i * 6, to: 55, d: 0.1, v: 0.4, at: t + d, wet: 0.3 }); noise({ f: 420, d: 0.05, v: 0.22, at: t + d, type: 'lowpass' }); }); tone({ f: 340, to: 410, d: 0.16, v: 0.035, type: 'sawtooth', at: t + 0.25, lp: 1100 }); },
  /** 身を乗り出す。衣擦れ */
  lean: () => { noise({ f: 900, to: 2300, d: 0.32, v: 0.16, q: 0.6 }); tone({ f: 74, d: 0.4, v: 0.25 }); },
  /** 灯りが決め手にかかった */
  near: () => { tone({ f: 660, to: 880, d: 0.35, v: 0.09, wet: 0.6 }); },
  /** 決め手を見つけた */
  find: () => { if (!ctx) return; const t = ctx.currentTime; taiko(0.9, t); orin(0.3, 792, t + 0.04); noise({ f: 1200, to: 5200, d: 0.22, v: 0.35, at: t }); },
  /** 黒電話のベル。二度 */
  ring: () => { if (!ctx) return; const t = ctx.currentTime; for (const at of [0, 0.42, 1.9, 2.32]) for (let i = 0; i < 9; i++) { tone({ f: i % 2 ? 1310 : 1046, d: 0.07, v: 0.16, type: 'triangle', at: t + at + i * 0.034, wet: 0.35 }); tone({ f: i % 2 ? 2630 : 2092, d: 0.05, v: 0.05, at: t + at + i * 0.034 }); } },
  /** 受話器の向こうがつながる */
  dial: () => { if (!ctx) return; const t = ctx.currentTime; noise({ f: 2400, d: 0.05, v: 0.3, at: t }); noise({ f: 1700, to: 1500, d: 1.1, v: 0.05, q: 2, at: t + 0.06 }); tone({ f: 118, d: 0.9, v: 0.05, at: t + 0.05 }); },
  bell: () => orin(0.42),
  bigBell: () => { orin(0.6, 264); orin(0.25, 396); taiko(0.7); },
  drum: () => taiko(0.9),
  heart: () => { if (!ctx) return; tone({ f: 62, to: 40, d: 0.16, v: 0.75 }); tone({ f: 58, to: 36, d: 0.16, v: 0.5, at: ctx.currentTime + 0.17 }); },
  vote: (yes: boolean) => { mokugyo(0.6, yes ? 1.3 : 0.7); if (yes) tone({ f: 880, d: 0.3, v: 0.12, wet: 0.4 }); else tone({ f: 130, d: 0.3, v: 0.25, type: 'sawtooth', lp: 700 }); },
};

// ---------------------------------------------------------------- 環境音
let bed: { src: AudioBufferSourceNode; g: GainNode } | null = null;
/** 雨。同じ音を流したまま音量だけを移す */
export function ambience(kind: 'rain' | 'off', v = 0) {
  if (!ctx) return;
  const t = ctx.currentTime;
  if (kind === 'off') { if (bed) { bed.g.gain.setTargetAtTime(0.0001, t, 0.12); bed.src.stop(t + 0.9); bed = null; } return; }
  if (!bed) {
    const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    const lo = ctx.createBiquadFilter(); lo.type = 'lowpass'; lo.frequency.value = 5200;
    const hi = ctx.createBiquadFilter(); hi.type = 'highpass'; hi.frequency.value = 700;
    const g = ctx.createGain(); g.gain.value = 0.0001;
    src.connect(lo); lo.connect(hi); hi.connect(g); g.connect(fx); src.start(); bed = { src, g };
  }
  bed.g.gain.setTargetAtTime(v * 0.12, t, 0.35);
}

/** 張り上げる台詞の頭に重ねる、腹に響く一打 */
export function bark() {
  if (!ctx) return;
  taiko(0.5, ctx.currentTime); noise({ f: 1800, d: 0.06, v: 0.3 });
}

// ---------------------------------------------------------------- 音楽

/** warm は寝ずの番と食卓、memory は回想。どちらも同じ旋律を弾く */
export type Mode = 'off' | 'quiet' | 'warm' | 'memory' | 'debate' | 'final';
let mode: Mode = 'off';
let step = 0;
let nextAt = 0;
let heat = 0;
let slow = false;

export function setMusic(m: Mode) {
  if (m === mode) return;
  mode = m; step = 0; heat = 0; slow = false; muffle(false);
  if (ctx) { nextAt = ctx.currentTime + 0.12; music.gain.cancelScheduledValues(ctx.currentTime); music.gain.setTargetAtTime(0.55, ctx.currentTime, 0.05); }
}
/** 0（線香が満ちている）〜1（燃え尽きる寸前） */
export const setHeat = (h: number) => { heat = Math.max(0, Math.min(1, h)); };
export const setSlow = (s: boolean) => { slow = s; };
/** 会話の間は、曲を襖の向こうへやる */
export function muffle(on: boolean) { if (ctx) mute.frequency.setTargetAtTime(on ? 620 : 18000, ctx.currentTime, 0.09); }
/** 一瞬の無音 */
export function hush(ms: number) {
  if (!ctx) return;
  const t = ctx.currentTime;
  music.gain.cancelScheduledValues(t);
  music.gain.setTargetAtTime(0.0001, t, 0.008);
  music.gain.setTargetAtTime(0.55, t + ms / 1000, 0.12);
}

const N = { D: 146.83, Eb: 155.56, G: 196, A: 220, Bb: 233.08 };
const SCALE = [N.D, N.Eb, N.G, N.A, N.Bb, N.D * 2, N.Eb * 2, N.G * 2, N.A * 2, N.Bb * 2];
/** 半音で書いた譜。0 が D3。- は休み */
const hz = (n: number) => 146.83 * 2 ** (n / 12);
const score = (s: string) => s.trim().split(/\s+/).map((x) => (x === '-' ? null : Number(x)));
/** 論戦の曲。二小節ごとに和音が移る八小節を、節（A・B）で弾き分ける */
const CHORD = [[0, 3, 7], [-4, 0, 3], [-7, -4, 0], [-5, -1, 2]];
const ROOT = [0, -4, -7, -5];
const RIFF = score('0 - 0 1 - 0 7 - 0 - 0 1 - 8 7 5');
const LEAD_A = score(`12 - - 13 12 - 8 7  - - 5 7 8 - 7 -   12 - - 13 15 - 13 12  - - 8 - 12 - - -
  12 - - 13 12 - 8 7  - - 5 7 8 - 12 -   14 - - 12 11 - 8 7  - 8 - 11 14 - - -`);
const LEAD_B = score(`19 - 18 19 - 20 19 -  15 - 12 - 13 - 15 -   20 - 19 20 - 22 20 -  15 - 12 - 15 - 20 -
  17 - 15 17 - 20 17 -  12 - 8 - 12 - 15 -   14 - 11 14 - 17 14 -  19 - 17 - 14 11 8 7`);
const KICK = [1, 0, 0, 0.6, 0, 0, 1, 0, 0.5, 0, 1, 0, 0, 0, 0.7, 0];
const WOOD = [1, 0, 0.4, 0, 0.7, 0.35, 0, 0.5, 1, 0, 0.4, 0.4, 0.7, 0, 0.5, 0.35];

function tickMusic() {
  if (!ctx || mode === 'off' || ctx.state !== 'running') return;
  if (nextAt < ctx.currentTime - 0.3) nextAt = ctx.currentTime + 0.02;
  while (nextAt < ctx.currentTime + 0.12) {
    playStep(step, nextAt);
    const bpm = mode === 'quiet' ? 58 : mode === 'warm' ? 66 : mode === 'memory' ? 54 : (mode === 'final' ? 168 : 136 + heat * 32) * (slow ? 0.5 : 1);
    nextAt += 60 / bpm / 4;
    step++;
  }
}
/** 重ねた鋸波を開閉するフィルタに通した、主旋律の音 */
function saw(f: number, d: number, v: number, t: number, bright: number) {
  if (!ctx) return;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 5; lp.frequency.setValueAtTime(bright, t); lp.frequency.exponentialRampToValueAtTime(bright * 0.35, t + d);
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  for (const c of [-7, 6]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = c; o.connect(lp); o.start(t); o.stop(t + d + 0.02); }
  lp.connect(g); g.connect(music); const w = ctx.createGain(); w.gain.value = 0.3; g.connect(w); w.connect(room);
}
/** 飯の節。八分音符で八小節。嬰ヘと嬰ハを避けた五音だけで、最後まで主音に落ちきらない */
const MEAL = score(`16 - 19 - 21 - 19 -  14 - - 16 14 - 9 -  12 - 14 - 16 - 19 -  14 - - - - - - -
  16 - 19 - 21 - 24 -  21 - 19 - 16 - 14 -  12 - 14 - 19 - 16 -  14 - - - 12 - - -`);
const MEAL_ROOT = [0, -3, -7, -5, 0, -3, -7, -5], MEAL_THIRD = [4, 0, -3, -1, 4, 0, -3, -1];
function playMeal(s: number, t: number, far: boolean) {
  const i = s % 16, bar = Math.floor(s / 16) % 16, m = bar % 8, second = bar >= 8;
  const r = MEAL_ROOT[m]!;
  if (i === 0) {
    for (const [n, v] of [[r - 12, far ? 0.07 : 0.13], [r, far ? 0.05 : 0.06], [MEAL_THIRD[m]! + 12, 0.035], [r + 7, 0.035]] as const) tone({ f: hz(n), d: 3.8, a: far ? 1.4 : 0.7, v, type: 'triangle', at: t, out: music, wet: 0.5, lp: far ? 900 : 1500 });
  }
  if (!far && (i === 4 || i === 10)) pluck(hz(r + (i === 4 ? 7 : 12)), 0.045, t, music);
  const x = i % 2 === 0 ? MEAL[m * 8 + i / 2] : null;
  if (x === null || x === undefined || (second && m < 4 && !far && i % 4)) return;
  if (far) { tone({ f: hz(x + 12), d: 2.2, v: 0.085, at: t, out: music, wet: 0.9 }); tone({ f: hz(x + 12) * 3.01, d: 0.5, v: 0.018, at: t, out: music, wet: 0.6 }); }
  else pluck(hz(x), 0.12, t, music);
}
function playStep(s: number, t: number) {
  if (mode === 'warm' || mode === 'memory') { playMeal(s, t, mode === 'memory'); return; }
  const i = s % 16;
  const bar = Math.floor(s / 16);
  if (mode === 'quiet') {
    if (i === 0 && bar % 4 === 0) orin(0.13, 264, t, music);
    if (i === 0) tone({ f: N.D / 2, d: 4, a: 1.2, v: 0.16, type: 'triangle', at: t, out: music });
    if (i === 8 && bar % 2) tone({ f: N.A / 2, d: 3, a: 1, v: 0.1, type: 'triangle', at: t, out: music });
    const motif = [5, 6, 5, 3, 4, 3, 1, 0];
    if (i % 4 === 0 && (bar * 3 + i / 4) % 5 < 2) pluck(SCALE[motif[(bar * 2 + i / 4) % 8]!]!, 0.13, t, music);
    if (i === 14 && bar % 4 === 3) mokugyo(0.18, 0.9, t, music);
    return;
  }
  const hot = mode === 'final';
  // 頭四小節は太鼓と低音だけ。以後、三味線 → 主旋律 → 高い節 → 一小節の息継ぎ、と重なっていく
  const part = Math.floor(bar / 8) % 4, m8 = bar % 8, c = Math.floor(m8 / 2), intro = bar < 4 && !hot, rest = m8 === 7 && part === 3 && i >= 8;
  const w = WOOD[i]!;
  if (w) mokugyo(0.2 * w, i % 4 === 0 ? 1 : 1.18, t, music);
  if (rest) { if (i % 2 === 0) taiko(0.3 + i * 0.035, t, music); return; }
  const k = KICK[i]!;
  if (k) { tone({ f: 150, to: 44, d: 0.2, v: 0.62 * k, at: t, out: music }); noise({ f: 1400, d: 0.012, v: 0.2 * k, at: t, out: music }); }
  if (i % 8 === 4) { noise({ f: 1900, d: 0.15, v: 0.34, at: t, out: music, q: 0.5 }); tone({ f: 215, to: 150, d: 0.09, v: 0.24, type: 'triangle', at: t, out: music }); }
  noise({ f: 8600, d: i % 4 === 2 ? 0.07 : 0.022, v: i % 4 === 2 ? 0.1 : 0.055, at: t, out: music, type: 'highpass' });
  if (m8 === 0 && i === 0 && part % 2 === 0) { noise({ f: 5200, d: 1.4, v: 0.18, at: t, out: music, type: 'highpass' }); orin(0.12, 528, t, music); }
  const b = ROOT[c]!, r = RIFF[i];
  if (i % 2 === 0 || r === null) tone({ f: hz(b - 12 + (i % 4 === 2 ? 12 : 0)), d: 0.13, v: 0.32, type: 'sawtooth', lp: 420 + heat * 800 + (hot ? 420 : 0), at: t, out: music });
  if (!intro && r !== null && r !== undefined) pluck(hz(r), 0.085, t, music);
  if (!intro && (i === 0 || i === 6 || i === 11)) for (const n of CHORD[c]!) saw(hz(n + 12), i === 0 ? 0.3 : 0.14, 0.035, t, 2400);
  if (part > 0 || hot) {
    const L0 = part === 2 || (hot && part % 2 === 0) ? LEAD_B : LEAD_A, x = L0[((bar % 4) * 16 + i) % L0.length];
    if (x !== null && x !== undefined) saw(hz(x), 0.26, part === 3 ? 0.06 : 0.085, t, 2600 + heat * 2600 + (hot ? 1400 : 0));
  }
  if (hot && i % 2 === 1) tone({ f: hz(CHORD[c]![(i >> 1) % 3]! + 24), d: 0.06, v: 0.035, type: 'square', at: t, out: music });
}
