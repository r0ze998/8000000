// 声。4人が直接つながる。小人の声は甲高く、巨人の声は低く、離れるほど小さく、いる向きから聞こえる。

import { WHO, clamp, type View, type Who } from '../engine';
import { ICE } from './link';
import type { Party } from './party';

interface Line { pc: RTCPeerConnection; send: RTCRtpSender | null; pitch: AudioWorkletNode | null; gain: GainNode; pan: StereoPannerNode; meter: AnalyserNode; tag: HTMLAudioElement; wait: RTCIceCandidateInit[]; loud: number }

/** 大きさから声の高さ。10cm で約2倍、5m で約0.7倍 */
export const pitchOf = (scale: number) => clamp(scale ** -0.3, 0.6, 2.1);

export class Voice {
  private readonly lines = new Map<Who, Line>();
  private stream: MediaStream | null = null;
  private own: AnalyserNode | null = null;
  private loaded: Promise<unknown>;
  private readonly out: GainNode;
  /** いま話している大きさ。0〜1 */
  readonly level = Object.fromEntries(WHO.map((w) => [w, 0])) as Record<Who, number>;

  constructor(private readonly ctx: AudioContext, private readonly party: Party) {
    this.out = ctx.createGain(); this.out.connect(ctx.destination);
    this.loaded = ctx.audioWorklet.addModule('./pitch.js').catch(() => null); // 使えなければ、声はそのまま
    party.onRtc = (from, data) => void this.hear(from, data).catch(() => undefined);
    this.sync();
  }
  set volume(v: number) { this.out.gain.value = v; }
  get on() { return !!this.stream?.getAudioTracks()[0]?.enabled; }

  /** 席に合わせて、つなぐ相手を増やしたり減らしたりする。席の並びが早いほうから声をかける */
  sync() {
    for (const s of this.party.seats) {
      if (s.who === this.party.me) continue;
      if (s.human && !this.lines.has(s.who) && WHO.indexOf(this.party.me) < WHO.indexOf(s.who)) void this.call(s.who);
      if (!s.human) this.drop(s.who);
    }
  }
  private line(who: Who): Line {
    this.drop(who);
    const { ctx } = this, pc = new RTCPeerConnection(ICE), gain = ctx.createGain(), pan = ctx.createStereoPanner(), meter = ctx.createAnalyser();
    meter.fftSize = 512; gain.connect(pan).connect(this.out);
    const l: Line = { pc, send: null, pitch: null, gain, pan, meter, tag: new Audio(), wait: [], loud: 0 };
    pc.onicecandidate = (e) => { if (e.candidate) this.party.rtc(who, { ice: e.candidate.toJSON() }); };
    pc.ontrack = (e) => void this.loaded.then((ok) => {
      const stream = new MediaStream([e.track]);
      l.tag.srcObject = stream; l.tag.muted = true; void l.tag.play().catch(() => undefined); // こうしておかないと、Chrome では音が流れてこない
      const src = ctx.createMediaStreamSource(stream);
      src.connect(meter);
      if (ok === null) { src.connect(gain); return; }
      l.pitch = new AudioWorkletNode(ctx, 'pitch', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1] });
      src.connect(l.pitch).connect(gain);
    });
    this.lines.set(who, l);
    return l;
  }
  private async call(who: Who) {
    const l = this.line(who);
    l.send = l.pc.addTransceiver('audio', { direction: 'sendrecv' }).sender;
    await l.send.replaceTrack(this.stream?.getAudioTracks()[0] ?? null);
    await l.pc.setLocalDescription(await l.pc.createOffer());
    this.party.rtc(who, { offer: l.pc.localDescription!.sdp });
  }
  private async hear(from: Who, data: unknown) {
    const d = (data ?? {}) as { offer?: string; answer?: string; ice?: RTCIceCandidateInit };
    if (typeof d.offer === 'string') {
      const l = this.line(from);
      await l.pc.setRemoteDescription({ type: 'offer', sdp: d.offer });
      const t = l.pc.getTransceivers()[0];
      if (t) { t.direction = 'sendrecv'; l.send = t.sender; await t.sender.replaceTrack(this.stream?.getAudioTracks()[0] ?? null); }
      await l.pc.setLocalDescription(await l.pc.createAnswer());
      this.party.rtc(from, { answer: l.pc.localDescription!.sdp });
      for (const c of l.wait.splice(0)) await l.pc.addIceCandidate(c);
      return;
    }
    const l = this.lines.get(from);
    if (!l) return;
    if (typeof d.answer === 'string') { await l.pc.setRemoteDescription({ type: 'answer', sdp: d.answer }); for (const c of l.wait.splice(0)) await l.pc.addIceCandidate(c); } else if (d.ice) { if (l.pc.remoteDescription) await l.pc.addIceCandidate(d.ice); else if (l.wait.length < 40) l.wait.push(d.ice); }
  }
  private drop(who: Who) { const l = this.lines.get(who); if (!l) return; this.lines.delete(who); l.pc.close(); l.tag.srcObject = null; l.gain.disconnect(); this.level[who] = 0; }

  /** マイクを入れる、切る。はじめの1回だけ、許しを求める。使えなければ false */
  async toggle(on = !this.on): Promise<boolean> {
    if (on && !this.stream) {
      try { this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); } catch { return false; }
      this.own = this.ctx.createAnalyser(); this.own.fftSize = 512;
      this.ctx.createMediaStreamSource(this.stream).connect(this.own);
      for (const l of this.lines.values()) await l.send?.replaceTrack(this.stream.getAudioTracks()[0]!);
    }
    for (const t of this.stream?.getAudioTracks() ?? []) t.enabled = on;
    this.party.mic(on);
    return true;
  }

  private readonly box = new Float32Array(512);
  private loud(m: AnalyserNode) { m.getFloatTimeDomainData(this.box); let s = 0; for (const v of this.box) s += v * v; return Math.min(1, Math.sqrt(s / this.box.length) * 9); }

  /** 毎画面。view が無ければ待合室なので、そのままの声で聞かせる */
  update(view: View | null, yaw: number) {
    const now = this.ctx.currentTime, me = view?.people[this.party.me];
    for (const [w, l] of this.lines) {
      this.level[w] = Math.max(this.loud(l.meter), this.level[w] * 0.86);
      const p = view?.people[w];
      let gain = 1, pan = 0, k = 1;
      if (p && me) {
        const x = p.eye.x - me.eye.x, z = p.eye.z - me.eye.z, far = Math.hypot(x, p.eye.y - me.eye.y, z);
        // 遠くても聞こえなくはしない。聞こえないと、撮り合いにならない
        gain = clamp(1.25 / (1 + far * 0.09), 0.34, 1.15); k = pitchOf(p.scale);
        pan = far > 0.3 ? clamp((x * Math.cos(yaw) - z * Math.sin(yaw)) / far, -1, 1) * 0.75 : 0;
      }
      l.gain.gain.setTargetAtTime(gain, now, 0.08); l.pan.pan.setTargetAtTime(pan, now, 0.08); l.pitch?.parameters.get('ratio')!.setTargetAtTime(k, now, 0.05);
    }
    this.level[this.party.me] = this.own && this.on ? Math.max(this.loud(this.own), this.level[this.party.me] * 0.86) : 0;
  }
  close() { for (const w of [...this.lines.keys()]) this.drop(w); for (const t of this.stream?.getTracks() ?? []) t.stop(); this.stream = null; this.out.disconnect(); }
}
