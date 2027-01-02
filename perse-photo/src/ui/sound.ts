// 音はぜんぶその場で合成する。録音した素材は使わない。
// 録画のときは OfflineAudioContext を渡して、同じ音を後から書き出す

export class Sound {
  private readonly out: GainNode;
  private readonly noise: AudioBuffer;

  constructor(private readonly ctx: BaseAudioContext) {
    const press = ctx.createDynamicsCompressor();
    press.threshold.value = -14; press.ratio.value = 5;
    const gain = ctx.createGain();
    gain.gain.value = 0.75;
    gain.connect(press).connect(ctx.destination);
    this.out = gain;
    this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    let s = 1;
    for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = (s / 2147483647) * 2 - 1; }
  }

  set volume(v: number) { this.out.gain.value = 0.94 * v; }

  private env(at: number, peak: number, attack: number, fall: number) {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + attack + fall);
    g.connect(this.out);
    return g;
  }
  private hiss(at: number, peak: number, attack: number, fall: number, type: BiquadFilterType, freq: number, q = 0.8, to = freq) {
    const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter();
    s.buffer = this.noise; s.loop = true;
    f.type = type; f.Q.value = q; f.frequency.setValueAtTime(freq, at); f.frequency.exponentialRampToValueAtTime(to, at + attack + fall);
    s.connect(f).connect(this.env(at, peak, attack, fall));
    s.start(at, (at * 7.3) % 1.5); s.stop(at + attack + fall + 0.05);
  }
  private tone(at: number, peak: number, attack: number, fall: number, type: OscillatorType, from: number, to: number) {
    const o = this.ctx.createOscillator();
    o.type = type; o.frequency.setValueAtTime(from, at); o.frequency.exponentialRampToValueAtTime(to, at + attack + fall * 0.8);
    o.connect(this.env(at, peak, attack, fall));
    o.start(at); o.stop(at + attack + fall + 0.05);
  }

  /** 幕が開く、閉じる、巻き上げる */
  shutter(at = this.ctx.currentTime) {
    this.hiss(at, 0.9, 0.001, 0.028, 'bandpass', 3600, 0.9); this.tone(at, 0.5, 0.001, 0.05, 'triangle', 240, 90);
    this.hiss(at + 0.062, 0.7, 0.001, 0.04, 'bandpass', 2300, 0.9); this.tone(at + 0.062, 0.45, 0.001, 0.06, 'triangle', 190, 70);
    for (let i = 0; i < 9; i++) this.hiss(at + 0.17 + i * 0.021, 0.1, 0.001, 0.012, 'bandpass', 2600 + i * 170, 3);
  }
  aim(up: boolean, at = this.ctx.currentTime) { this.hiss(at, 0.09, 0.02, 0.09, 'bandpass', up ? 900 : 1700, 1.2, up ? 2100 : 700); }
  /** 縮むと高く、膨らむと低く。大きさが変わるほどはっきり */
  change(k: number, at = this.ctx.currentTime, i = 0) {
    const t = at + 0.13 + i * 0.075, d = Math.min(1, Math.abs(Math.log(k)) / 2.5);
    if (k < 1) { const f = 420 + 560 * d; this.tone(t, 0.34, 0.004, 0.13, 'sine', f * 0.6, f * 1.7); this.tone(t + 0.05, 0.13, 0.004, 0.16, 'sine', f * 1.7, f * 2.5); } else { const f = 190 - 90 * d; this.tone(t, 0.55, 0.015, 0.4 + d * 0.4, 'sine', f * 1.5, f * 0.55); this.hiss(t, 0.16 * d + 0.05, 0.06, 0.4 + d * 0.3, 'lowpass', 500, 0.7, 120); }
  }
  /** 大きいものほど低く、長い */
  thud(size: number, speed: number, far: number, at = this.ctx.currentTime) {
    const v = Math.min(1, (speed / 7) * (0.35 + Math.sqrt(size) * 0.45)) / (1 + far * 0.07), s = Math.min(8, Math.max(0.05, size));
    if (v < 0.03) return;
    const f = 170 / s ** 0.55;
    this.tone(at, v * 0.95, 0.002, 0.09 + s * 0.09, 'sine', f * 1.9, Math.max(26, f * 0.6));
    this.hiss(at, v * 0.5, 0.001, 0.05 + s * 0.06, 'lowpass', 2600 / s ** 0.5, 0.7, 180);
    if (s > 2) this.hiss(at + 0.05, v * 0.28, 0.05, 0.9, 'lowpass', 420, 0.6, 90);
  }
  rip(at = this.ctx.currentTime) { for (let i = 0; i < 6; i++) this.hiss(at + i * 0.028, 0.3, 0.002, 0.045, 'bandpass', 2400 + i * 460, 1.1); this.hiss(at, 0.22, 0.05, 0.2, 'highpass', 2800); }
  ready(at = this.ctx.currentTime) { this.tone(at, 0.16, 0.004, 0.09, 'sine', 1320, 1320); this.tone(at + 0.12, 0.16, 0.004, 0.14, 'sine', 1760, 1760); }
  oof(scale: number, at = this.ctx.currentTime) { const f = 210 / Math.max(0.12, scale) ** 0.5; this.tone(at, 0.2, 0.01, 0.2, 'triangle', f * 1.5, f * 0.75); }
  /** ひとことを、ぷくぷくした声で。小人は高く早く、巨人は低くゆっくり */
  voice(scale: number, letters: number, who: number, at = this.ctx.currentTime) {
    const s = Math.min(3, Math.max(0.05, scale)), f = (300 + who * 45) / s ** 0.42, gap = 0.075 * s ** 0.18;
    for (let i = 0; i < Math.min(9, letters); i++) {
      const t = at + 0.25 + i * gap, k = 1 + 0.22 * Math.sin(i * 2.4 + who) + (i === Math.min(9, letters) - 1 ? 0.25 : 0);
      this.tone(t, 0.13, 0.008, gap * 0.85, 'triangle', f * k, f * k * 1.12); this.tone(t, 0.045, 0.006, gap * 0.6, 'square', f * k * 2, f * k * 2.1);
    }
  }
  /** お題がかなった */
  fanfare(at = this.ctx.currentTime) {
    [523, 659, 784, 1047].forEach((f, i) => { this.tone(at + 0.35 + i * 0.085, 0.24, 0.004, i === 3 ? 0.5 : 0.16, 'triangle', f, f); this.tone(at + 0.35 + i * 0.085, 0.07, 0.004, i === 3 ? 0.4 : 0.12, 'sine', f * 2, f * 2); });
  }
  /** 残りわずか。1秒に1回 */
  tickTock(last: boolean, at = this.ctx.currentTime) { this.tone(at, 0.16, 0.002, 0.06, 'sine', last ? 1500 : 1000, last ? 1500 : 1000); }
  finish(at = this.ctx.currentTime) { [392, 523, 659, 784, 659, 1047].forEach((f, i) => this.tone(at + i * 0.13, 0.25, 0.005, i === 5 ? 0.9 : 0.2, 'triangle', f, f)); }
  /** 狙いが合った */
  lock(at = this.ctx.currentTime) { this.tone(at, 0.12, 0.002, 0.05, 'sine', 1560, 1560); this.tone(at + 0.055, 0.12, 0.002, 0.07, 'sine', 2080, 2080); }
  /** ボタン */
  press(at = this.ctx.currentTime) { this.tone(at, 0.2, 0.002, 0.07, 'triangle', 520, 780); this.hiss(at, 0.08, 0.001, 0.02, 'bandpass', 2600, 1); }
  hover(at = this.ctx.currentTime) { this.tone(at, 0.05, 0.002, 0.03, 'sine', 900, 980); }
  /** 撮られた */
  caught(at = this.ctx.currentTime) { [660, 554, 440, 330].forEach((f, i) => this.tone(at + 0.1 + i * 0.075, 0.2, 0.004, 0.12, 'triangle', f, f * 0.94)); }
  whoosh(at = this.ctx.currentTime) { this.hiss(at, 0.22, 0.05, 0.16, 'bandpass', 700, 1, 1900); }
  step(scale: number, i: number, at = this.ctx.currentTime) { this.hiss(at, 0.055 * Math.min(2.4, scale ** 0.4), 0.004, 0.06, 'bandpass', (i % 2 ? 620 : 540) / Math.max(0.2, scale) ** 0.4, 0.9); }
  /** 外の風。ずっと小さく鳴らす */
  wind(until?: number) {
    const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain(), lfo = this.ctx.createOscillator(), depth = this.ctx.createGain();
    s.buffer = this.noise; s.loop = true; f.type = 'lowpass'; f.frequency.value = 330; g.gain.value = 0.035;
    lfo.frequency.value = 0.13; depth.gain.value = 0.014; lfo.connect(depth).connect(g.gain);
    s.connect(f).connect(g).connect(this.out); s.start(); lfo.start();
    if (until) { s.stop(until); lfo.stop(until); }
  }
}
