// 声の高さだけを変える。短い遅れを2本ずらして読み、重なりをなめらかに混ぜる
class Pitch extends AudioWorkletProcessor {
  static get parameterDescriptors() { return [{ name: 'ratio', defaultValue: 1, minValue: 0.4, maxValue: 2.5, automationRate: 'k-rate' }]; }
  constructor() { super(); this.size = 8192; this.ring = new Float32Array(this.size); this.head = 0; this.phase = 0; this.span = Math.round(sampleRate * 0.045); }
  read(back) { const p = (this.head - back + this.size * 2) % this.size, i = Math.floor(p), f = p - i; return this.ring[i] * (1 - f) + this.ring[(i + 1) % this.size] * f; }
  process(inputs, outputs, { ratio }) {
    const input = inputs[0][0], out = outputs[0][0], k = ratio[0], plain = Math.abs(k - 1) < 0.02;
    for (let i = 0; i < out.length; i++) {
      this.ring[this.head] = input ? input[i] : 0;
      if (plain) out[i] = this.ring[this.head];
      else {
        this.phase = (this.phase + (1 - k) / this.span + 1) % 1;
        const a = this.phase, b = (a + 0.5) % 1, w = Math.sin(Math.PI * a) ** 2;
        out[i] = this.read(a * this.span + 2) * w + this.read(b * this.span + 2) * (1 - w);
      }
      this.head = (this.head + 1) % this.size;
    }
    return true;
  }
}
registerProcessor('pitch', Pitch);
