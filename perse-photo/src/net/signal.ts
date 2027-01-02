// 部屋番号から相手を見つけ、つなぐための文面（SDP）を1往復だけ渡す。ゲームの中身はここを通らない。
// どちらの道も、客が offer を出し、主が answer を返す。

export interface Signal {
  /** 番号を取って待つ。offer が来たら answer を返す。返り値は閉じる手続き */
  host(code: string, answer: (from: string, offer: string) => Promise<string>, lost: () => void): Promise<() => void>;
  join(code: string, offer: string): Promise<{ answer: string; close: () => void }>;
}
export class RoomError extends Error { constructor(readonly kind: 'taken' | 'missing' | 'offline' | 'nolink' | 'full' | 'version') { super(kind); } }

/** 使わない行を落として短くする。載せられる長さに限りがある */
export const shorten = (sdp: string) => sdp.split('\r\n').filter((l) => !/^a=(extmap-allow-mixed|msid-semantic)|^a=candidate:.* tcp /i.test(l)).join('\r\n');
/** 返事を同時に載せる数。1人の持ち分は 4KB まで */
const AT_ONCE = 2;

const later = <T>(ms: number, e: RoomError) => new Promise<T>((_, no) => setTimeout(() => no(e), ms));

/** PeerServer（MIT）の言葉で話す。?broker=ws://... で自分のサーバーに替えられる */
export function peerServer(url = 'wss://0.peerjs.com/peerjs'): Signal {
  const open = (id: string, hear: (m: { type: string; src?: string; payload?: unknown }) => void, lost: () => void) => new Promise<WebSocket>((ok, no) => {
    const ws = new WebSocket(`${url}?key=peerjs&id=${id}&token=${Math.random().toString(36).slice(2)}&version=1.5.5`);
    const beat = setInterval(() => ws.readyState === 1 && ws.send('{"type":"HEARTBEAT"}'), 5000), late = setTimeout(() => { no(new RoomError('offline')); ws.close(); }, 9000);
    ws.onmessage = (e) => {
      let m: { type: string; src?: string; payload?: unknown };
      try { m = JSON.parse(String(e.data)); } catch { return; }
      if (m.type === 'OPEN') { clearTimeout(late); ok(ws); } else if (m.type === 'ID-TAKEN') { no(new RoomError('taken')); ws.close(); } else if (m.type === 'ERROR') no(new RoomError('offline')); else hear(m);
    };
    ws.onerror = () => no(new RoomError('offline'));
    ws.onclose = () => { clearInterval(beat); clearTimeout(late); no(new RoomError('offline')); lost(); };
  });
  const name = (code: string) => `perse-photo-${code.toLowerCase()}`;
  const sdp = (p: unknown) => { const s = (p as { sdp?: unknown } | undefined)?.sdp; return typeof s === 'string' && s.length < 20000 ? s : null; };
  return {
    async host(code, answer, lost) {
      let closed = false;
      const ws: WebSocket = await open(name(code), (m) => {
        const offer = m.type === 'OFFER' && sdp(m.payload);
        if (offer && m.src) void answer(m.src, offer).then((a) => ws.send(JSON.stringify({ type: 'ANSWER', dst: m.src, payload: { sdp: a } })), () => undefined);
      }, () => { if (!closed) lost(); });
      return () => { closed = true; ws.close(); };
    },
    async join(code, offer) {
      let got!: (a: string) => void, no!: (e: Error) => void;
      const reply = new Promise<string>((a, b) => { got = a; no = b; });
      const ws = await open(`${name(code)}-${Math.random().toString(36).slice(2, 10)}`, (m) => { const a = m.type === 'ANSWER' && sdp(m.payload); if (a) got(a); else if (m.type === 'EXPIRE' || m.type === 'LEAVE') no(new RoomError('missing')); }, () => no(new RoomError('offline')));
      ws.send(JSON.stringify({ type: 'OFFER', dst: name(code), payload: { sdp: offer } }));
      try { return { answer: await Promise.race([reply, later<string>(12000, new RoomError('missing'))]), close: () => ws.close() }; } catch (e) { ws.close(); throw e; }
    },
  };
}

interface Peer { peer: string; sameTab: boolean; presence: Readonly<Record<string, unknown>> }
interface Named { presence(p: Record<string, unknown>): Promise<void>; peers(): readonly Peer[]; onPeers(f: () => void): () => void; leave(): Promise<void> }
export interface ClaudeRoom { join(name: string): Promise<Named> }

/** claude.ai の上で遊ぶとき。同じページを開いている人の一覧に、文面を載せて渡す */
export function claudeRoom(room: ClaudeRoom): Signal {
  const name = (code: string) => `perse-${code.toLowerCase()}`;
  const text = (v: unknown) => (typeof v === 'string' && v.length < 4000 ? v : null);
  return {
    async host(code, answer) {
      const r = await room.join(name(code)), done = new Set<string>();
      if (r.peers().some((p) => !p.sameTab && p.presence.host === true)) { void r.leave(); throw new RoomError('taken'); }
      const answers = new Map<string, string>();
      const show = () => { void r.presence({ host: true, to: Object.fromEntries(answers) }).catch(() => undefined); };
      show();
      const look = () => {
        const here = r.peers();
        // つなぎ終えた客は offer を下げる。返事も下げて、場所を空ける
        for (const id of done) if (!here.some((p) => p.peer === id && p.presence.offer)) { answers.delete(id); done.delete(id); show(); }
        for (const p of here) {
          const offer = text(p.presence.offer);
          if (p.sameTab || !offer || done.has(p.peer) || done.size >= AT_ONCE) continue;
          done.add(p.peer);
          void answer(p.peer, offer).then((a) => { answers.set(p.peer, shorten(a)); show(); }, () => done.delete(p.peer));
        }
      };
      const off = r.onPeers(look);
      return () => { off(); void r.leave(); };
    },
    async join(code, offer) {
      const r = await room.join(name(code));
      let off = () => {};
      try {
        await r.presence({ offer: shorten(offer) });
        const me = () => r.peers().find((p) => p.sameTab)?.peer;
        const reply = new Promise<string>((ok) => {
          const look = () => { const id = me(), h = r.peers().find((p) => p.presence.host === true), a = id && text((h?.presence.to as Record<string, unknown> | undefined)?.[id]); if (a) ok(a); };
          off = r.onPeers(look);
        });
        const answer = await Promise.race([reply, later<string>(15000, new RoomError('missing'))]);
        return { answer, close: () => { off(); void r.presence({ offer: null }).catch(() => undefined).then(() => r.leave()); } };
      } catch (e) { off(); void r.leave(); throw e; }
    },
  };
}
