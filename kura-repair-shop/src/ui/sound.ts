/**
 * 音。素材ファイルを使わず WebAudio で合成する。
 * 硬い物の響き（陶片・鈴・そろばん・小銭・鉄）は、モード合成（@audio/synth-modal）で固有の倍音と減衰を与える。
 * こする音は、道具を動かす速さに合わせて鳴り続ける。
 */
import modal from '@audio/synth-modal';
import type { ToolId } from '../engine';
import { onSettings, settings } from './settings';

let ctx: AudioContext | null = null;
let fxBus: GainNode, amBus: GainNode, out: DynamicsCompressorNode;
let tap: MediaStreamAudioDestinationNode | null = null;

function level() {
  if (!ctx) return;
  const s = settings();
  fxBus.gain.setTargetAtTime(s.sfx, ctx.currentTime, 0.05);
  amBus.gain.setTargetAtTime(s.ambientOn ? s.ambient : 0, ctx.currentTime, 0.4);
}
onSettings(level);

function ac(): AudioContext {
  if (!ctx) {
    ctx = new AudioContext();
    fxBus = ctx.createGain(); amBus = ctx.createGain();
    out = ctx.createDynamicsCompressor(); out.threshold.value = -12; out.ratio.value = 6; out.attack.value = 0.004;
    // 畳と土壁の部屋。高い音ほど早く吸われる、短い響き
    const room = ctx.createConvolver(), n = Math.floor(ctx.sampleRate * 0.9), b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let v = 0; for (let i = 0; i < n; i++) { const k = i / n; v += ((Math.random() * 2 - 1) - v) * (0.75 - 0.6 * k); d[i] = v * (1 - k) ** 4; } }
    room.buffer = b; const wet = ctx.createGain(); wet.gain.value = 0.34;
    fxBus.connect(out); amBus.connect(out); fxBus.connect(room); room.connect(wet).connect(out); out.connect(ctx.destination);
    fxBus.gain.value = settings().sfx; amBus.gain.value = settings().ambientOn ? settings().ambient : 0;
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}
/** 録画に混ぜる音の出口 */
export function audioTap(): MediaStream { const c = ac(); if (!tap) { tap = c.createMediaStreamDestination(); out.connect(tap); } return tap.stream; }

/* ---- 響く物 ---- */
interface Body { f: number; modes: { ratio: number; gain: number; t60?: number }[]; t60: number; damp: number; noise?: boolean }
/** 倍音の比は板・鉢・棒の振動から。陶器は高く短く、鈴は長く、鉄は濁って重い */
const BODY = {
  shard: { f: 2150, t60: 0.16, damp: 0.5, modes: [{ ratio: 1, gain: 1 }, { ratio: 1.73, gain: 0.8 }, { ratio: 2.33, gain: 0.7 }, { ratio: 3.91, gain: 0.45 }, { ratio: 5.2, gain: 0.3 }] },
  bowl: { f: 930, t60: 0.5, damp: 0.7, modes: [{ ratio: 1, gain: 1 }, { ratio: 2.71, gain: 0.6 }, { ratio: 4.95, gain: 0.35 }, { ratio: 7.6, gain: 0.18 }] },
  furin: { f: 2380, t60: 2.6, damp: 0.6, modes: [{ ratio: 1, gain: 1 }, { ratio: 1.004, gain: 0.7 }, { ratio: 2.68, gain: 0.34 }, { ratio: 4.9, gain: 0.12 }] },
  rin: { f: 520, t60: 4.5, damp: 0.55, modes: [{ ratio: 1, gain: 1 }, { ratio: 1.003, gain: 0.8 }, { ratio: 2.76, gain: 0.4 }, { ratio: 5.4, gain: 0.2 }] },
  bead: { f: 1650, t60: 0.045, damp: 0.3, modes: [{ ratio: 1, gain: 1 }, { ratio: 2.76, gain: 0.7 }, { ratio: 5.4, gain: 0.4 }], noise: true },
  coin: { f: 3900, t60: 0.42, damp: 0.4, modes: [{ ratio: 1, gain: 1 }, { ratio: 1.36, gain: 0.8 }, { ratio: 2.1, gain: 0.55 }, { ratio: 2.9, gain: 0.3 }] },
  iron: { f: 610, t60: 0.7, damp: 0.75, modes: [{ ratio: 1, gain: 1 }, { ratio: 1.58, gain: 0.8 }, { ratio: 2.24, gain: 0.6 }, { ratio: 3.4, gain: 0.35 }] },
  wood: { f: 340, t60: 0.09, damp: 0.5, modes: [{ ratio: 1, gain: 1 }, { ratio: 2.76, gain: 0.5 }, { ratio: 5.4, gain: 0.25 }], noise: true },
  bamboo: { f: 480, t60: 0.14, damp: 0.4, modes: [{ ratio: 1, gain: 1 }, { ratio: 3, gain: 0.4 }, { ratio: 5, gain: 0.15 }], noise: true },
} satisfies Record<string, Body>;
const rung = new Map<string, AudioBuffer>();
function ring(k: keyof typeof BODY, { gain = 0.4, at = 0, pitch = 1, bus, pan = 0 }: { gain?: number; at?: number; pitch?: number; bus?: AudioNode; pan?: number } = {}) {
  const c = ac(), b: Body = BODY[k];
  let buf = rung.get(k);
  if (!buf) {
    const d = modal(b.f, { modes: b.modes, t60: b.t60, damping: b.damp, exciter: b.noise ? 'noise' : 'impulse', fs: c.sampleRate, amp: 0.9 });
    let top = 1e-6; for (const v of d) top = Math.max(top, Math.abs(v)); for (let i = 0; i < d.length; i++) d[i] = d[i]! / top;
    buf = c.createBuffer(1, d.length, c.sampleRate); buf.copyToChannel(d as Float32Array<ArrayBuffer>, 0); rung.set(k, buf);
  }
  const s = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner(); s.buffer = buf; s.playbackRate.value = pitch; g.gain.value = gain; p.pan.value = pan;
  s.connect(g).connect(p).connect(bus ?? fxBus); s.start(c.currentTime + at);
}

/* ---- 擦れる音・息 ---- */
let hiss: AudioBuffer | null = null;
/** 3秒の白色雑音。切り出し位置を変えて使い回す */
function white(): AudioBuffer { const c = ac(); if (!hiss) { hiss = c.createBuffer(1, c.sampleRate * 3, c.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } return hiss; }
function puff(dur: number, { gain = 0.2, freq = 1200, to, q = 0.8, at = 0, attack = 0.01, bus, type = 'bandpass', pan = 0 }: { gain?: number; freq?: number; to?: number; q?: number; at?: number; attack?: number; bus?: AudioNode; type?: BiquadFilterType; pan?: number } = {}) {
  const c = ac(), t0 = c.currentTime + at, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner();
  s.buffer = white(); s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(freq, t0); if (to) f.frequency.exponentialRampToValueAtTime(to, t0 + dur); p.pan.value = pan;
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(gain, t0 + Math.min(attack, dur * 0.8)); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  s.connect(f).connect(g).connect(p).connect(bus ?? fxBus); s.start(t0, Math.random() * 2); s.stop(t0 + dur + 0.02);
}
function tone(freq: number, dur: number, { gain = 0.1, to, at = 0, type = 'sine', bus, attack = 0.006 }: { gain?: number; to?: number; at?: number; type?: OscillatorType; bus?: AudioNode; attack?: number } = {}) {
  const c = ac(), t0 = c.currentTime + at, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(freq, t0); if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(gain, t0 + attack); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur); o.connect(g).connect(bus ?? fxBus); o.start(t0); o.stop(t0 + dur + 0.02);
}
const vary = (k = 0.08) => 1 - k + Math.random() * k * 2;

export const sfx = {
  tap: () => { ring('wood', { gain: 0.16, pitch: 1.6 * vary() }); },
  hover: () => puff(0.03, { gain: 0.03, freq: 3600, q: 1.4 }),
  page: () => { puff(0.26, { gain: 0.14, freq: 900, to: 3600, q: 0.7, attack: 0.08 }); puff(0.08, { gain: 0.08, freq: 420, at: 0.2 }); },
  walk: () => [0, 0.34, 0.68].forEach((at) => { tone(96 * vary(), 0.09, { gain: 0.14, to: 52, at }); puff(0.12, { gain: 0.05, freq: 1500, at, q: 0.5 }); }),
  pick: () => { ring('wood', { gain: 0.24, pitch: 1.15 * vary() }); puff(0.09, { gain: 0.05, freq: 2400 }); },
  no: () => { ring('wood', { gain: 0.24, pitch: 0.62 }); ring('wood', { gain: 0.18, pitch: 0.58, at: 0.11 }); },
  /** 陶片が嵌まる：擦れて、当たって、器ぜんたいが小さく鳴る */
  snap: () => { puff(0.05, { gain: 0.1, freq: 5200, q: 0.6 }); ring('shard', { gain: 0.62, at: 0.035, pitch: vary() }); ring('shard', { gain: 0.3, at: 0.062, pitch: 1.24 * vary() }); ring('bowl', { gain: 0.24, at: 0.04, pitch: vary(0.03) }); tone(150, 0.09, { gain: 0.24, to: 80, at: 0.035 }); },
  lift: () => { ring('shard', { gain: 0.13, pitch: 1.3 * vary() }); puff(0.05, { gain: 0.05, freq: 4200 }); },
  peg: () => { puff(0.12, { gain: 0.1, freq: 700, to: 1500, attack: 0.08 }); ring('wood', { gain: 0.5, at: 0.11 }); ring('bamboo', { gain: 0.2, at: 0.115, pitch: 1.4 }); },
  /** 工程が仕上がる */
  done: () => { ring('rin', { gain: 0.24, pitch: 1.5 }); ring('furin', { gain: 0.07, at: 0.18 }); },
  cert: (s: boolean) => { tone(110, 0.16, { gain: 0.5, to: 48 }); puff(0.07, { gain: 0.3, freq: 460 }); ring('rin', { gain: 0.32, at: 0.25 }); if (s) [1.5, 2, 2.5].forEach((p, i) => ring('furin', { gain: 0.12, pitch: p * 0.5, at: 0.5 + i * 0.14 })); },
  glint: () => { ring('furin', { gain: 0.16, pitch: 1.5 }); ring('furin', { gain: 0.1, pitch: 2, at: 0.09 }); },
  /** 引き戸：敷居を滑り、戸当たりで止まる */
  door: () => { puff(0.74, { gain: 0.17, freq: 260, to: 420, q: 0.9, attack: 0.16 }); for (let i = 0; i < 9; i++) ring('wood', { gain: 0.05 + 0.04 * Math.random(), pitch: 0.7 * vary(0.2), at: 0.07 + i * 0.075 }); ring('wood', { gain: 0.55, pitch: 0.6, at: 0.78 }); tone(82, 0.14, { gain: 0.3, to: 46, at: 0.78 }); },
  chime: (at = 0) => { ring('furin', { gain: 0.2, at, pan: 0.35 }); ring('furin', { gain: 0.12, at: at + 0.21, pitch: 1.004, pan: 0.35 }); ring('furin', { gain: 0.07, at: at + 0.52, pan: 0.35 }); },
  guest: () => { sfx.door(); sfx.chime(0.86); [1.0, 1.4, 1.78].forEach((at) => { ring('wood', { gain: 0.2, pitch: 1.05 * vary(), at }); }); },
  soroban: () => { [0, 0.07, 0.12, 0.21, 0.26, 0.36].forEach((at) => ring('bead', { gain: 0.32 * vary(0.3), pitch: vary(0.14), at })); puff(0.16, { gain: 0.06, freq: 2600, at: 0.44 }); },
  coin: (n = 3) => { for (let i = 0; i < n; i++) { ring('coin', { gain: 0.2 * vary(0.3), pitch: vary(0.12), at: 0.05 + i * 0.085 * vary(0.3) }); } ring('wood', { gain: 0.14, pitch: 1.3, at: 0.03 }); },
  pay: () => { sfx.soroban(); window.setTimeout(() => sfx.coin(5), 520); },
  shutter: () => { ring('bead', { gain: 0.3, pitch: 1.4 }); ring('bead', { gain: 0.2, pitch: 0.9, at: 0.06 }); },
};

/* ---- 道具の音。動かしている間だけ、速さに付いて鳴る ---- */
interface Voice { g: GainNode; f: BiquadFilterNode; g2: GainNode; f2: BiquadFilterNode; am: GainNode }
let voice: Voice | null = null, kindNow: string | null = null, hush = 0, grit = 0;
/** 帯域1 / 帯域2 / 粗さ。馬毛は乾いて高く、布は湿って低く、漆は鈍く粘り、砥石はざらつく */
const RUB: Record<Exclude<ToolId, 'loupe'> | 'urushi' | 'paper', { f: number; q: number; g: number; f2: number; q2: number; g2: number; rough: number }> = {
  brush: { f: 3300, q: 0.7, g: 0.3, f2: 7200, q2: 0.8, g2: 0.14, rough: 26 }, cloth: { f: 820, q: 0.6, g: 0.42, f2: 2300, q2: 1.6, g2: 0.12, rough: 7 }, fude: { f: 1500, q: 0.8, g: 0.16, f2: 420, q2: 2.2, g2: 0.2, rough: 5 },
  urushi: { f: 330, q: 3.2, g: 0.5, f2: 1250, q2: 2.4, g2: 0.09, rough: 9 }, stone: { f: 2500, q: 1.1, g: 0.36, f2: 5600, q2: 1.6, g2: 0.2, rough: 46 }, powder: { f: 8200, q: 1.1, g: 0.09, f2: 11000, q2: 0.8, g2: 0.06, rough: 60 }, paper: { f: 1900, q: 0.6, g: 0.28, f2: 5200, q2: 0.7, g2: 0.12, rough: 14 },
};
export type RubKind = keyof typeof RUB;
export function rub(k: RubKind, speed: number) {
  const c = ac(), t = c.currentTime, r = RUB[k];
  if (!voice) {
    const s = c.createBufferSource(); s.buffer = white(); s.loop = true; const f = c.createBiquadFilter(), f2 = c.createBiquadFilter(), g = c.createGain(), g2 = c.createGain(), am = c.createGain(); f.type = f2.type = 'bandpass'; g.gain.value = g2.gain.value = 0;
    s.connect(f).connect(g).connect(am); s.connect(f2).connect(g2).connect(am); am.connect(fxBus); s.start(); voice = { g, f, g2, f2, am };
  }
  if (kindNow !== k) { kindNow = k; voice.f.Q.value = r.q; voice.f2.Q.value = r.q2; }
  const v = Math.min(1, speed / 5), a = Math.sqrt(v);
  voice.f.frequency.setTargetAtTime(r.f * (0.78 + 0.5 * v) * vary(0.05), t, 0.03); voice.f2.frequency.setTargetAtTime(r.f2 * (0.85 + 0.35 * v), t, 0.03);
  voice.g.gain.setTargetAtTime(r.g * a, t, 0.025); voice.g2.gain.setTargetAtTime(r.g2 * a * a, t, 0.02);
  // 一定の雑音に聞こえないよう、毛先や砥粒の引っ掛かりで揺らす
  voice.am.gain.setTargetAtTime(1 - 0.45 * Math.random(), t, 1 / r.rough);
  if (t > grit) {
    if (k === 'cloth' && v > 0.1 && Math.random() < 0.4) tone(380 + Math.random() * 700, 0.05, { gain: 0.035 * v, to: 900 + Math.random() * 900 }); // 水の粒
    if (k === 'powder') for (let i = 0; i < 3; i++) ring('furin', { gain: 0.007 + Math.random() * 0.011, pitch: 2.4 + Math.random() * 2.6, at: Math.random() * 0.08, pan: Math.random() - 0.5 }); // 金の粒
    if (k === 'urushi' && Math.random() < 0.5) tone(150 + Math.random() * 90, 0.08, { gain: 0.05 * a, to: 95 }); // 筆が離れる粘り
    grit = t + (k === 'powder' ? 0.06 : 0.09);
  }
  clearTimeout(hush); hush = window.setTimeout(rubStop, 70);
}
export function rubStop() { if (!voice || !ctx) return; voice.g.gain.setTargetAtTime(0, ctx.currentTime, 0.05); voice.g2.gain.setTargetAtTime(0, ctx.currentTime, 0.04); }

/* ---- 京都の町家の環境音 ---- */
export type Hour = 'morning' | 'noon' | 'evening' | 'night';
let hour: Hour = 'morning', beds: { wind: GainNode; town: GainNode; insect: GainNode } | null = null, timer = 0, beat = 0;
const DAY: Record<Hour, [number, number, number]> = { morning: [0.1, 0.05, 0], noon: [0.07, 0.09, 0.012], evening: [0.09, 0.05, 0.02], night: [0.06, 0.015, 0.05] };
export function setHour(h: Hour) { hour = h; if (!beds || !ctx) return; const [w, m, i] = DAY[h], t = ctx.currentTime; beds.wind.gain.setTargetAtTime(w, t, 1.5); beds.town.gain.setTargetAtTime(m, t, 1.5); beds.insect.gain.setTargetAtTime(i, t, 1.5); }
/** 鶯：すっと伸びる笛のあとに、ほけきょ */
function uguisu(pan: number) { const c = ac(), p = c.createStereoPanner(); p.pan.value = pan; p.connect(amBus); tone(1480, 0.95, { gain: 0.05, to: 1500, bus: p, attack: 0.6 }); tone(2500, 0.09, { gain: 0.07, to: 3300, at: 0.98, bus: p }); tone(3400, 0.08, { gain: 0.07, to: 2300, at: 1.09, bus: p }); tone(2050, 0.24, { gain: 0.07, to: 2700, at: 1.2, bus: p }); }
function sparrow(pan: number) { const c = ac(), p = c.createStereoPanner(); p.pan.value = pan; p.connect(amBus); const n = 2 + Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) tone(4200 * vary(), 0.06, { gain: 0.03, to: 3300 * vary(), at: i * 0.13 * vary(), bus: p }); }
const shishi = () => { puff(0.5, { gain: 0.035, freq: 1500, to: 2600, at: 0, bus: amBus, attack: 0.3, pan: 0.6 }); ring('bamboo', { gain: 0.3, at: 0.62, bus: amBus, pan: 0.6 }); };
/** 遠くの琴。都節の五音を、間を置いて爪弾く */
const KOTO = [146.8, 155.6, 196, 220, 233.1, 293.7, 311.1, 392];
function koto(i: number, at = 0, gain = 0.05) { const f = KOTO[Math.max(0, Math.min(KOTO.length - 1, i))]!; [[1, 1, 2.1], [2.002, 0.45, 1.3], [3.006, 0.24, 0.7], [4.02, 0.12, 0.4]].forEach(([m, g, d]) => tone(f * m!, d!, { gain: gain * g!, at, bus: amBus, type: m === 1 ? 'triangle' : 'sine' })); }
export function startAmbient() {
  if (timer) return;
  const c = ac(), bed = (type: BiquadFilterType, f: number, q: number) => { const s = c.createBufferSource(); s.buffer = white(); s.loop = true; const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const g = c.createGain(); g.gain.value = 0; s.connect(b).connect(g).connect(amBus); s.start(0, Math.random() * 2); return { b, g }; };
  const wind = bed('lowpass', 360, 0.4), town = bed('bandpass', 170, 0.7), insect = bed('bandpass', 4600, 16);
  const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 0.07; lg.gain.value = 130; lfo.connect(lg).connect(wind.b.frequency); lfo.start();
  // 虫の声は細かく震える
  const tr = c.createOscillator(), tg = c.createGain(), am = c.createGain(); tr.frequency.value = 17; tg.gain.value = 0.5; am.gain.value = 0.5; tr.connect(tg).connect(am.gain); insect.g.disconnect(); insect.g.connect(am).connect(amBus); tr.start();
  beds = { wind: wind.g, town: town.g, insect: insect.g }; setHour(hour);
  timer = window.setInterval(() => {
    if (document.hidden || !settings().ambientOn || settings().ambient === 0) return;
    beat++; const r = Math.random();
    if (hour === 'morning' && beat % 13 === 4) uguisu(Math.random() * 1.4 - 0.7);
    if ((hour === 'morning' || hour === 'noon') && r < 0.13) sparrow(Math.random() * 1.6 - 0.8);
    if (beat % 23 === 9) shishi();
    if (r > 0.95) ring('furin', { gain: 0.05, bus: amBus, pan: 0.4, pitch: vary(0.02) });
    if (hour === 'evening' && beat % 31 === 6) ring('rin', { gain: 0.16, pitch: 0.24, bus: amBus, pan: -0.5 }); // 遠い寺の鐘
    if (beat % 9 === 0 && Math.random() < 0.75) { const i = Math.floor(Math.random() * 6); koto(i, 0); if (Math.random() < 0.6) koto(i + 1, 0.42, 0.035); if (Math.random() < 0.35) koto(i + 3, 1.1, 0.03); }
  }, 900);
}
/** 開発時の確認用。すべての効果音の名前 */
export const soundNames = Object.keys(sfx) as (keyof typeof sfx)[];
/** 開発時の確認用。いま出ている音の大きさを測る口 */
export function meter(): AnalyserNode { const c = ac(), a = c.createAnalyser(); a.fftSize = 4096; out.connect(a); return a; }
