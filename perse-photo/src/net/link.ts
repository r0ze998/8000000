// WebRTC の1本。速い道と確かな道を1つずつ持つ

export const ICE: RTCConfiguration = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] };
const MAX = 20000;

export class Link {
  readonly pc = new RTCPeerConnection(ICE);
  private fast: RTCDataChannel | null = null;
  private sure: RTCDataChannel | null = null;
  private dead = false;
  onFast: (b: ArrayBuffer) => void = () => undefined;
  onSure: (m: unknown) => void = () => undefined;
  onClose: () => void = () => undefined;
  readonly ready: Promise<void>;
  private opened!: () => void;

  constructor() {
    this.ready = new Promise((ok) => { this.opened = ok; });
    // disconnected は一時的なことが多い。しばらく戻らなければ切れたとみなす
    let gone = 0;
    this.pc.onconnectionstatechange = () => {
      clearTimeout(gone);
      const s = this.pc.connectionState;
      if (s === 'failed' || s === 'closed') this.close(); else if (s === 'disconnected') gone = window.setTimeout(() => this.close(), 6000);
    };
  }
  private wire(c: RTCDataChannel) {
    if (c.label === 'fast') { this.fast = c; c.binaryType = 'arraybuffer'; c.onmessage = (e) => { if (e.data instanceof ArrayBuffer) this.onFast(e.data); }; } else if (c.label === 'sure') {
      this.sure = c;
      c.onmessage = (e) => { if (typeof e.data !== 'string' || e.data.length > MAX) return; let m: unknown; try { m = JSON.parse(e.data); } catch { return; } this.onSure(m); };
      c.onclose = () => this.close();
    }
    c.onopen = () => { if (this.fast?.readyState === 'open' && this.sure?.readyState === 'open') this.opened(); };
  }
  private async gathered() {
    if (this.pc.iceGatheringState !== 'complete') await new Promise<void>((ok) => { const t = setTimeout(ok, 2500); this.pc.addEventListener('icegatheringstatechange', () => { if (this.pc.iceGatheringState === 'complete') { clearTimeout(t); ok(); } }); });
    return this.pc.localDescription!.sdp;
  }
  async offer() {
    this.wire(this.pc.createDataChannel('fast', { ordered: false, maxRetransmits: 0 })); this.wire(this.pc.createDataChannel('sure'));
    await this.pc.setLocalDescription(await this.pc.createOffer());
    return this.gathered();
  }
  async accept(sdp: string) { await this.pc.setRemoteDescription({ type: 'answer', sdp }); }
  async answer(sdp: string) {
    this.pc.ondatachannel = (e) => this.wire(e.channel);
    await this.pc.setRemoteDescription({ type: 'offer', sdp });
    await this.pc.setLocalDescription(await this.pc.createAnswer());
    return this.gathered();
  }
  /** 詰まっているときは捨てる。古い様子を溜めて送るより、次を送るほうがよい */
  flash(b: ArrayBuffer) { if (this.fast?.readyState === 'open' && this.fast.bufferedAmount < 24000) this.fast.send(b); }
  tell(m: unknown) { if (this.sure?.readyState === 'open') this.sure.send(JSON.stringify(m)); }
  close() { if (this.dead) return; this.dead = true; this.pc.close(); this.onClose(); }
}
