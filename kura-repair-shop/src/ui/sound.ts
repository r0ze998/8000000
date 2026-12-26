/**
 * 音。素材ファイルを使わず WebAudio で合成する。
 * 硬い物の響き（陶片・鈴・そろばん・小銭・鉄）は、モード合成（@audio/synth-modal）で固有の倍音と減衰を与える。
 * こする音は、道具を動かす速さに合わせて鳴り続ける。
 */
import modal from '@audio/synth-modal';
import { hayashiOf, type Kind, ToolId } from '../engine';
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
  /** 濡れた道を踏む。石と土で変える */
  step: (road: boolean) => { tone((road ? 120 : 96) * vary(), 0.06, { gain: 0.05, to: 60 }); puff(0.09, { gain: 0.035, freq: road ? 2300 : 1500, q: 0.5 }); puff(0.14, { gain: 0.018, freq: 4200, at: 0.03, q: 0.4 }); },
  /** 機。踏み木、杼、筬 */
  loom: (k: number) => { const g = k * k; ring('wood', { gain: 0.11 * g, pitch: 0.72 }); puff(0.12, { gain: 0.035 * g, freq: 1800, to: 900, at: 0.14 }); ring('wood', { gain: 0.16 * g, pitch: 0.52, at: 0.34 }); tone(88, 0.1, { gain: 0.08 * g, to: 54, at: 0.34 }); },
  /** 市電の鐘を、二つ */
  tram: () => { for (const at of [0, 0.42]) { ring('rin', { gain: 0.2, pitch: 1.3, at }); ring('coin', { gain: 0.1, pitch: 0.55, at }); } },
  /** 茅の輪をくぐる。茅の擦れと、遠い鈴 */
  ring: () => { puff(0.7, { gain: 0.07, freq: 2600, to: 1200, q: 0.4, attack: 0.2 }); ring('furin', { gain: 0.1, pitch: 0.9, at: 0.3 }); ring('furin', { gain: 0.07, pitch: 1.2, at: 0.5 }); },
  pick: () => { ring('wood', { gain: 0.24, pitch: 1.15 * vary() }); puff(0.09, { gain: 0.05, freq: 2400 }); },
  no: () => { ring('wood', { gain: 0.24, pitch: 0.62 }); ring('wood', { gain: 0.18, pitch: 0.58, at: 0.11 }); },
  /** 陶片が嵌まる：擦れて、当たって、器ぜんたいが小さく鳴る */
  snap: () => { puff(0.05, { gain: 0.1, freq: 5200, q: 0.6 }); ring('shard', { gain: 0.62, at: 0.035, pitch: vary() }); ring('shard', { gain: 0.3, at: 0.062, pitch: 1.24 * vary() }); ring('bowl', { gain: 0.24, at: 0.04, pitch: vary(0.03) }); tone(150, 0.09, { gain: 0.24, to: 80, at: 0.035 }); },
  lift: () => { ring('shard', { gain: 0.13, pitch: 1.3 * vary() }); puff(0.05, { gain: 0.05, freq: 4200 }); },
  /** 器が落ちて割れる */
  shatter: () => { tone(120, 0.14, { gain: 0.4, to: 50 }); puff(0.16, { gain: 0.24, freq: 3200, to: 1200, q: 0.5 }); [0, 0.02, 0.05, 0.11, 0.2, 0.31, 0.46].forEach((at, i) => ring('shard', { gain: 0.6 / (1 + i * 0.5), pitch: vary(0.35), at })); },
  /** 器が宙にある。風を切る息と、低い張り */
  hang: () => { puff(2.7, { gain: 0.05, freq: 240, to: 1100, q: 0.9, attack: 2.3 }); tone(58, 2.8, { gain: 0.09, to: 74, attack: 2.2 }); },
  /** 引き延ばされた一瞬に割れる。重い当たりの後、破片の声が長く尾を引く */
  burst: () => { sfx.shatter(); tone(64, 0.9, { gain: 0.42, to: 34 }); ring('bowl', { gain: 0.4, pitch: 0.62 }); for (let i = 0; i < 16; i++) ring('shard', { gain: 0.16 / (1 + i * 0.12), pitch: 0.7 + Math.random() * 1.5, at: 0.12 + i * 0.075 * vary(0.5), pan: Math.random() * 1.2 - 0.6 }); puff(1.6, { gain: 0.05, freq: 2600, to: 500, q: 0.5 }); },
  /** 破片がひとつ、床に触れる */
  clink: (k = 1) => ring('shard', { gain: 0.05 + 0.2 * Math.min(1, k), pitch: 0.8 + Math.random() * 0.7, pan: Math.random() - 0.5 }),
  /** 粉筒を指で弾く */
  flick: () => { ring('bamboo', { gain: 0.26, pitch: 1.9 * vary(0.05) }); for (let i = 0; i < 9; i++) ring('furin', { gain: 0.012 + Math.random() * 0.014, pitch: 2.2 + Math.random() * 2.6, at: 0.12 + i * 0.08 * vary(0.4), pan: Math.random() - 0.5 }); },
  /** 割れ口どうしが擦れる */
  graze: () => { puff(0.035, { gain: 0.05, freq: 4600 * vary(0.2), q: 1.2 }); ring('shard', { gain: 0.05, pitch: 1.7 * vary(0.15) }); },
  /** 工程の仕事が、すべて行き届いた */
  full: () => { ring('furin', { gain: 0.15, pitch: 1.25 }); ring('furin', { gain: 0.1, pitch: 1.875, at: 0.1 }); ring('rin', { gain: 0.09, pitch: 2, at: 0.05 }); },
  /** 筆を椀に浸す */
  dip: () => { tone(210 * vary(), 0.09, { gain: 0.06, to: 120 }); puff(0.05, { gain: 0.03, freq: 700 }); },
  peg: () => { puff(0.12, { gain: 0.1, freq: 700, to: 1500, attack: 0.08 }); ring('wood', { gain: 0.5, at: 0.11 }); ring('bamboo', { gain: 0.2, at: 0.115, pitch: 1.4 }); },
  /** 工程が仕上がる */
  done: () => { ring('rin', { gain: 0.24, pitch: 1.5 }); ring('furin', { gain: 0.07, at: 0.18 }); },
  cert: (s: boolean) => { tone(110, 0.16, { gain: 0.5, to: 48 }); puff(0.07, { gain: 0.3, freq: 460 }); ring('rin', { gain: 0.32, at: 0.25 }); if (s) [1.5, 2, 2.5].forEach((p, i) => ring('furin', { gain: 0.12, pitch: p * 0.5, at: 0.5 + i * 0.14 })); },
  /** 弾く・叩く。応えの鈍さは、帳面の文と揃える。0=こもる、1=よう響く、2=割れの所で切れる */
  knock: (k: Kind, how: number) => { const p = k === 'metal' ? 0.8 : k === 'lacquer' ? 1.2 : 1; if (k === 'metal') ring('rin', { gain: how === 0 ? 0.1 : 0.26, pitch: (how === 0 ? 0.62 : 1.1) * p }); else if (k === 'lacquer') ring('wood', { gain: 0.5, pitch: how === 0 ? 0.8 : 1.5 }); else ring('shard', { gain: how === 0 ? 0.14 : 0.34, pitch: how === 0 ? 0.55 : how === 1 ? 1.35 : 1.05 }); tone(how === 0 ? 120 : 210, how === 1 ? 0.12 : 0.05, { gain: 0.2, to: how === 0 ? 80 : 150 }); if (how === 0) puff(0.05, { gain: 0.05, freq: 320 }); },
  /** 水を一滴 */
  drop: () => { tone(760, 0.07, { gain: 0.12, to: 1500 }); tone(520, 0.05, { gain: 0.06, to: 900, at: 0.08 }); },
  /** 霧や息を吹く */
  mist: () => { puff(0.5, { gain: 0.09, freq: 2600, to: 1500, q: 0.6, attack: 0.12 }); },
  /** 合わない割れ口が、嫌がる */
  jam: () => { puff(0.06, { gain: 0.09, freq: 900, q: 1.4 }); ring('shard', { gain: 0.12, pitch: 0.6 }); },
  /** 脆い縁が、ぱらぱらと落ちる */
  crumble: () => { for (let i = 0; i < 7; i++) ring('shard', { gain: 0.03 + Math.random() * 0.05, pitch: 1.8 + Math.random() * 1.4, at: 0.03 + i * 0.045 * vary(0.5) }); puff(0.18, { gain: 0.05, freq: 3400, q: 0.8 }); },
  /** 蔵の扉。重い土の戸が、敷居を擦る */
  vault: () => { puff(1.1, { gain: 0.16, freq: 130, to: 210, q: 1.1, attack: 0.3 }); ring('wood', { gain: 0.6, pitch: 0.42, at: 1.0 }); tone(58, 0.24, { gain: 0.4, to: 36, at: 1.02 }); },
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
  urushi: { f: 330, q: 3.2, g: 0.5, f2: 1250, q2: 2.4, g2: 0.09, rough: 9 }, stone: { f: 2500, q: 1.1, g: 0.36, f2: 5600, q2: 1.6, g2: 0.2, rough: 46 }, powder: { f: 8200, q: 1.1, g: 0.09, f2: 11000, q2: 0.8, g2: 0.06, rough: 60 }, blade: { f: 2900, q: 1.6, g: 0.22, f2: 6100, q2: 2.4, g2: 0.16, rough: 32 }, hera: { f: 520, q: 1.6, g: 0.4, f2: 1700, q2: 1.8, g2: 0.12, rough: 12 }, paper: { f: 1900, q: 0.6, g: 0.28, f2: 5200, q2: 0.7, g2: 0.12, rough: 14 },
};
export type RubKind = keyof typeof RUB;
export function rub(k: RubKind, speed: number, /** 道具の下の汚れ。きれいな所は、軽く滑る音になる */ soil = 1) {
  const c = ac(), t = c.currentTime, r = RUB[k];
  if (!voice) {
    const s = c.createBufferSource(); s.buffer = white(); s.loop = true; const f = c.createBiquadFilter(), f2 = c.createBiquadFilter(), g = c.createGain(), g2 = c.createGain(), am = c.createGain(); f.type = f2.type = 'bandpass'; g.gain.value = g2.gain.value = 0;
    s.connect(f).connect(g).connect(am); s.connect(f2).connect(g2).connect(am); am.connect(fxBus); s.start(); voice = { g, f, g2, f2, am };
  }
  if (kindNow !== k) { kindNow = k; voice.f.Q.value = r.q; voice.f2.Q.value = r.q2; }
  const v = Math.min(1, speed / 5), a = Math.sqrt(v);
  voice.f.frequency.setTargetAtTime(r.f * (0.78 + 0.5 * v) * vary(0.05), t, 0.03); voice.f2.frequency.setTargetAtTime(r.f2 * (0.85 + 0.35 * v), t, 0.03);
  const bite = Math.min(1, soil * 2.4);
  voice.g.gain.setTargetAtTime(r.g * a * (0.3 + 0.7 * bite), t, 0.025); voice.g2.gain.setTargetAtTime(r.g2 * a * a * (0.25 + 0.75 * bite), t, 0.02);
  // 一定の雑音に聞こえないよう、毛先や砥粒の引っ掛かりで揺らす
  voice.am.gain.setTargetAtTime(1 - (0.12 + 0.4 * bite) * Math.random(), t, 1 / r.rough);
  if (t > grit) {
    if (k === 'stone' && bite < 0.1 && v > 0.1 && Math.random() < 0.35) tone(2500 + Math.random() * 500, 0.04, { gain: 0.022 * v }); // 石が、削る物の無い肌を滑る
    if (k === 'cloth' && bite < 0.1 && v > 0.12 && Math.random() < 0.1) tone(1250 + Math.random() * 300, 0.07, { gain: 0.03 * v, to: 1900 }); // 拭き上がった肌が鳴く
    if (k === 'cloth' && v > 0.1 && Math.random() < 0.4 * bite) tone(380 + Math.random() * 700, 0.05, { gain: 0.035 * v, to: 900 + Math.random() * 900 }); // 水の粒
    if (k === 'powder') for (let i = 0; i < 3; i++) ring('furin', { gain: 0.007 + Math.random() * 0.011, pitch: 2.4 + Math.random() * 2.6, at: Math.random() * 0.08, pan: Math.random() - 0.5 }); // 金の粒
    if (k === 'urushi' && Math.random() < 0.5) tone(150 + Math.random() * 90, 0.08, { gain: 0.05 * a, to: 95 }); // 筆が離れる粘り
    grit = t + (k === 'powder' ? 0.06 : 0.09);
  }
  clearTimeout(hush); hush = window.setTimeout(rubStop, 70);
}
export function rubStop() { if (!voice || !ctx) return; voice.g.gain.setTargetAtTime(0, ctx.currentTime, 0.05); voice.g2.gain.setTargetAtTime(0, ctx.currentTime, 0.04); }

/* ---- 京都の町家の環境音 ---- */
export type Hour = 'morning' | 'noon' | 'evening' | 'night';
let hour: Hour = 'morning', beds: { wind: GainNode; town: GainNode; insect: GainNode; rain: GainNode; drip: GainNode } | null = null, timer = 0, beat = 0;
const DAY: Record<Hour, [number, number, number]> = { morning: [0.1, 0.05, 0], noon: [0.07, 0.09, 0.012], evening: [0.09, 0.05, 0.02], night: [0.06, 0.015, 0.05] };
/** 空模様・日付・外にいるか。雨脚と囃子の近さを決める */
let scene = { rain: false, day: 1, open: false, fair: false };
export function setScene(s: typeof scene) { scene = s; if (!beds || !ctx) return; const t = ctx.currentTime, k = s.rain ? (s.open ? 1 : 0.6) : 0; beds.rain.gain.setTargetAtTime(0.09 * k, t, 1.2); beds.drip.gain.setTargetAtTime(0.05 * k, t, 1.2); beds.town.gain.setTargetAtTime(DAY[hour][1] * (s.fair ? 2.4 : 1), t, 1); }
export function setHour(h: Hour) { hour = h; if (!beds || !ctx) return; const [w, m, i] = DAY[h], t = ctx.currentTime; beds.wind.gain.setTargetAtTime(w, t, 1.5); beds.town.gain.setTargetAtTime(m, t, 1.5); beds.insect.gain.setTargetAtTime(i, t, 1.5); }
/** にいにい蝉。細く続いて、ふっとやむ。七月に入ってから鳴く */
function cicada(pan: number) { const c = ac(), p = c.createStereoPanner(), g = c.createGain(), o = c.createOscillator(), k = c.createGain(); p.pan.value = pan; o.frequency.value = 46; k.gain.value = 0.45; g.gain.value = 0.5; o.connect(k).connect(g.gain); g.connect(p).connect(amBus); o.start(); o.stop(c.currentTime + 6); puff(5.6, { gain: 0.05, freq: 5600, to: 5200, q: 9, attack: 2.2, bus: g }); }
/** 市電。遠くで唸り、継ぎ目を踏んで、鐘を二つ */
function tram() { const c = ac(), p = c.createStereoPanner(), t = c.currentTime; p.pan.setValueAtTime(-0.8, t); p.pan.linearRampToValueAtTime(0.8, t + 6); p.connect(amBus); tone(82, 6, { gain: 0.05, to: 104, bus: p, attack: 2.4, type: 'triangle' }); puff(6, { gain: 0.05, freq: 240, q: 0.7, attack: 2.6, bus: p }); for (let i = 0; i < 6; i++) for (const d of [0, 0.13]) ring('iron', { gain: 0.035, pitch: 0.34, at: 1.4 + i * 0.62 + d, bus: p }); for (const d of [0, 0.36]) ring('rin', { gain: 0.05, pitch: 1.7, at: 2.2 + d, bus: p }); }
function sparrow(pan: number) { const c = ac(), p = c.createStereoPanner(); p.pan.value = pan; p.connect(amBus); const n = 2 + Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) tone(4200 * vary(), 0.06, { gain: 0.03, to: 3300 * vary(), at: i * 0.13 * vary(), bus: p }); }
/** 鹿威しが頭を下げた時刻（秒）。庭の竹が、これに合わせて動く */
export const tipped = { at: -99 };
const shishi = () => { tipped.at = performance.now() / 1000; puff(0.5, { gain: 0.035, freq: 1500, to: 2600, at: 0, bus: amBus, attack: 0.3, pan: 0.6 }); ring('bamboo', { gain: 0.3, at: 0.62, bus: amBus, pan: 0.6 }); };
/* ---- 撥弦と、囃子 ---- */
const strings = new Map<number, AudioBuffer>();
/** 弾いた弦（Karplus-Strong）。一周期ぶんの雑音を遅延線に回し、隣どうしの平均で高い音から減らす */
function plucked(f: number): AudioBuffer {
  let b = strings.get(f); if (b) return b;
  const c = ac(), fs = c.sampleRate, n = Math.floor(fs * 2.8), P = fs / f - 0.5, N = Math.floor(P), frac = P - N, d = new Float32Array(n), line = new Float32Array(N + 1); let low = 0, i = 0;
  // 爪が当たる所を弦の端寄りにして、琴らしい硬さを残す
  const raw = Array.from({ length: N + 1 }, () => { low += (Math.random() * 2 - 1 - low) * 0.62; return low; }), at = Math.max(1, Math.round(N * 0.13)); for (let k = 0; k <= N; k++) line[k] = raw[k]! - raw[(k + at) % (N + 1)]!;
  const keep = 0.5 ** (1 / (f * 0.62)); let old = 0; for (let k = 0; k < n; k++) { const j = (i + 1) % (N + 1), v = line[i]! * frac + line[j]! * (1 - frac); d[k] = v; line[i] = keep * (0.5 * v + 0.5 * old); old = v; i = j; }
  let top = 1e-6; for (const v of d) top = Math.max(top, Math.abs(v)); for (let k = 0; k < n; k++) d[k] = (d[k]! / top) * Math.min(1, (n - k) / 6000);
  b = c.createBuffer(1, n, fs); b.copyToChannel(d as Float32Array<ArrayBuffer>, 0); strings.set(f, b); return b;
}
/** 琴。都節の五音を、間を置いて爪弾く */
const KOTO = [146.8, 155.6, 196, 220, 233.1, 293.7, 311.1, 392];
function koto(i: number, at = 0, gain = 0.05) { const c = ac(), s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(); s.buffer = plucked(KOTO[Math.max(0, Math.min(KOTO.length - 1, i))]!); f.type = 'lowpass'; f.frequency.value = 2600; g.gain.value = gain * 2.4; s.connect(f).connect(g).connect(amBus); s.start(c.currentTime + at); }
/** 句。雨の日は低く、間も長い。毎回同じ順には並ばない */
const PHRASES: readonly (readonly (readonly [number, number])[])[] = [[[5, 0], [4, 0.6], [3, 1.2], [1, 2.4], [0, 3.6]], [[0, 0], [2, 0.6], [3, 1.2], [4, 1.8], [3, 3]], [[3, 0], [5, 0.9], [6, 1.2], [5, 1.8], [3, 3], [2, 3.6]], [[7, 0], [6, 0.45], [5, 0.9], [3, 2.1], [4, 2.7], [3, 3.6]], [[0, 0], [5, 0.12], [4, 1.8], [2, 3]]];
let phrase = 0;
/** 話の間は、店の琴を休ませる */
let mute = false;
export const hushKoto = (on: boolean) => { mute = on; };
/** 話に合わせて、琴を一つ弾く。低い方から 0〜7 */
export const pluck = (i: number, gain = 0.07) => koto(i, 0, gain);
function song() { if (mute) return; const next = (phrase + 1 + Math.floor(Math.random() * (PHRASES.length - 1))) % PHRASES.length, slow = scene.rain ? 1.3 : 1.05; phrase = next; for (const [n, t] of PHRASES[next]!) koto(scene.rain ? Math.max(0, n - 1) : n, t * slow * vary(0.02), 0.055 * vary(0.2)); }
/** 祇園囃子の気配。鉦・笛・太鼓で組んだ創作で、実在の曲の写しではない */
let hayBus: { g: GainNode; f: BiquadFilterNode } | null = null, bar = 0, hayAt = 0;
const FUE = [[1174, 1174, 1318, 1174], [987, 1174, 987, 880], [1318, 1568, 1318, 1174], [1174, 987, 880, 987]] as const;
function hayashi(c: AudioContext) {
  // 山鉾の囃子は、吉符入りのころから夕方に稽古が聞こえ、宵山に近づくほど寄ってくる
  const near = hayashiOf(scene.day) * (scene.open ? 1 : hour === 'evening' || hour === 'night' ? 0.55 : 0); if (near <= 0.02) { hayAt = 0; return; }
  if (!hayBus) { const g = c.createGain(), f = c.createBiquadFilter(); f.type = 'lowpass'; f.connect(g).connect(amBus); hayBus = { g, f }; } hayBus.g.gain.setTargetAtTime(near, c.currentTime, 0.8); hayBus.f.frequency.setTargetAtTime(700 + 6800 * near * near, c.currentTime, 0.8);
  if (hayAt < c.currentTime) hayAt = c.currentTime + 0.1; const bus = hayBus.f, S = 0.42;
  while (hayAt < c.currentTime + 1.1) {
    const t = hayAt - c.currentTime, b = bar % 8; // コン・チキ・チン
    ring('rin', { gain: 0.15, pitch: 1.62, at: t, bus, pan: 0.2 }); ring('coin', { gain: 0.05, pitch: 0.62, at: t + S, bus, pan: 0.2 }); ring('coin', { gain: 0.04, pitch: 0.66, at: t + S * 1.5, bus, pan: 0.2 }); ring('rin', { gain: 0.1, pitch: 2.02, at: t + S * 2, bus, pan: 0.2 });
    tone(118, 0.34, { gain: 0.26, to: 74, at: t, bus }); if (b % 2) tone(150, 0.2, { gain: 0.14, to: 96, at: t + S * 2.5, bus });
    if (b !== 3 && b !== 7) FUE[b % 4]!.forEach((f, i) => { tone(f * (1 + 0.004 * Math.random()), S * 0.98, { gain: 0.034, at: t + i * S, bus, attack: 0.07 }); puff(S * 0.8, { gain: 0.006, freq: f * 2, q: 3, at: t + i * S, attack: 0.05, bus }); });
    hayAt += S * 4; bar++;
  }
}
export function startAmbient() {
  if (timer) return;
  const c = ac(), bed = (type: BiquadFilterType, f: number, q: number) => { const s = c.createBufferSource(); s.buffer = white(); s.loop = true; const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const g = c.createGain(); g.gain.value = 0; s.connect(b).connect(g).connect(amBus); s.start(0, Math.random() * 2); return { b, g }; };
  const wind = bed('lowpass', 360, 0.4), town = bed('bandpass', 170, 0.7), insect = bed('bandpass', 4600, 16), rain = bed('highpass', 1500, 0.3), drip = bed('bandpass', 480, 0.6);
  const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 0.07; lg.gain.value = 130; lfo.connect(lg).connect(wind.b.frequency); lfo.start();
  // 虫の声は細かく震える
  const tr = c.createOscillator(), tg = c.createGain(), am = c.createGain(); tr.frequency.value = 17; tg.gain.value = 0.5; am.gain.value = 0.5; tr.connect(tg).connect(am.gain); insect.g.disconnect(); insect.g.connect(am).connect(amBus); tr.start();
  beds = { wind: wind.g, town: town.g, insect: insect.g, rain: rain.g, drip: drip.g }; setHour(hour); setScene(scene);
  timer = window.setInterval(() => {
    if (document.hidden || !settings().ambientOn || settings().ambient === 0) return;
    beat++; const r = Math.random(), july = scene.day >= 3; hayashi(c); if (scene.rain) for (let i = 0; i < 2; i++) { const f = 700 + Math.random() * 900; tone(f, 0.07, { gain: 0.02, to: f * 1.9, at: Math.random() * 0.8, bus: amBus }); } // 軒の雫
    if (july && !scene.rain && (hour === 'morning' || hour === 'noon') && beat % 12 === 4) cicada(Math.random() * 1.4 - 0.7);
    if (hour !== 'night' && beat % 37 === 15) tram();
    if (!scene.rain && (hour === 'morning' || hour === 'noon') && r < 0.13) sparrow(Math.random() * 1.6 - 0.8);
    if (beat % 23 === 9) shishi();
    if (r > 0.95) ring('furin', { gain: 0.05, bus: amBus, pan: 0.4, pitch: vary(0.02) });
    if (hour === 'evening' && beat % 31 === 6) ring('rin', { gain: 0.16, pitch: 0.24, bus: amBus, pan: -0.5 }); // 遠い寺の鐘
    if (beat % 10 === 0 && !(scene.open && hayashiOf(scene.day) > 0.3) && Math.random() < 0.8) song();
  }, 900);
}
/** 開発時の確認用。すべての効果音の名前 */
export const soundNames = Object.keys(sfx) as (keyof typeof sfx)[];
/** 開発時の確認用。いま出ている音の大きさを測る口 */
export function meter(): AnalyserNode { const c = ac(), a = c.createAnalyser(); a.fftSize = 4096; out.connect(a); return a; }
