import { useEffect, useRef, useState } from 'react';
import { L } from './lang';
import { useSettings } from './settings';
import type { Layers } from './rooms';

/**
 * 焼いた絵に、動く灯りを当て直す。
 * 奥行きから各画素の位置を復元し、灯りの距離・面の向き・影・視差を毎フレーム計算する。
 */
export interface Optics {
  /** 画角（横の半分の正接）と、奥行きの手前と奥 */
  tan: number; near: number; far: number;
  /** 余白を残して表示する割合 */
  crop: number;
  /** 灯りを物の手前どれだけに掲げるか */
  lift: number;
  power: number; ambient: number;
  /** 下地の濃さ（墨を黒く保つ）と、艶の強さ */
  tone: number; gloss: number;
}
export const ROOM_OPTICS: Optics = { tan: 18 / (26 * 0.86), near: 1.8, far: 12, crop: 0.9, lift: 0.85, power: 3.9, ambient: 0.2, tone: 1.12, gloss: 0.5 };
export const ITEM_OPTICS: Optics = { tan: 18 / 49, near: 2.0, far: 4.6, crop: 0.95, lift: 0.5, power: 0.95, ambient: 0.3, tone: 1.65, gloss: 0.16 };

/** 画面が毎フレーム読む指示。x,y は絵の中の位置（0〜1） */
export interface Aim { light: [number, number]; look: [number, number]; zoom: number; focus: [number, number]; bright: number }
export const newAim = (): Aim => ({ light: [0.5, 0.45], look: [0, 0], zoom: 1, focus: [0.5, 0.5], bright: 1 });
export interface Frame {
  /** 絵の中の位置が、いま画面のどこ（0〜1）に見えるか */
  place: (u: number, v: number) => [number, number];
  /** 画面の位置を絵の中の位置へ */
  pick: (x: number, y: number) => [number, number];
  light: [number, number];
  dt: number;
}

const VS = 'attribute vec2 p;varying vec2 s;void main(){s=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0,1);}';
const FS = `precision highp float;
varying vec2 s;uniform sampler2D C,A,G;uniform vec2 cam,foc,res;uniform vec3 L,lens;uniform float zoom,crop,k,time,power,amb,asp,bright,tone,gloss;
const float D0=.25;
float dep(float d){return 1./(d*(1./lens.y-1./lens.z)+1./lens.z);}
vec3 pos(vec2 u,float z){return vec3((u.x-.5)*2.*lens.x,-(u.y-.5)*2.*lens.x*asp,-1.)*z;}
vec2 proj(vec3 p){return vec2(p.x/(-p.z)/(2.*lens.x)+.5,-p.y/(-p.z)/(2.*lens.x*asp)+.5);}
float rnd(vec2 c){return fract(52.9829189*fract(dot(c,vec2(.06711056,.00583715))));}
vec2 at(vec2 b,float d){return foc+(b-foc-cam*(d-D0))/(1.+k*(d-D0));}
void main(){
  vec2 b=foc+(s-.5)*crop/zoom;float d=1.,st=1./22.;vec2 u=b;float hit=0.;
  for(int i=0;i<22;i++){u=at(b,d);if(texture2D(G,u).b>=d){hit=d;break;}d-=st;}
  float lo=hit,hi=hit+st;for(int i=0;i<5;i++){float m=(lo+hi)*.5;if(texture2D(G,at(b,m)).b>=m)lo=m;else hi=m;}
  u=at(b,lo);vec4 g=texture2D(G,u);float z=dep(g.b);vec3 P=pos(u,z);
  vec2 q=g.rg*2.-1.;vec3 N=normalize(vec3(q,sqrt(max(0.,1.-dot(q,q)))+.02));
  vec3 c=pow(texture2D(C,u).rgb,vec3(2.2)),a=pow(texture2D(A,u).rgb,vec3(2.2*tone));
  vec3 v=L-P;float r=length(v);vec3 l=v/r;
  float nl=max(dot(N,l),0.)*.86+.14,at_=1./(.36+r*r*1.15);
  float sh=1.,j=rnd(gl_FragCoord.xy);
  for(int i=0;i<14;i++){float t=(float(i)+.35+j)/15.;vec3 w=P+v*t;vec2 e=proj(w);float zz=dep(texture2D(G,e).b),x=-w.z-zz;if(x>.035+.012*z&&x<.9)sh-=.16;}
  sh=clamp(sh,.06,1.);
  vec3 V=normalize(-P),H=normalize(l+V);float sp=pow(max(dot(N,H),0.),46.)*gloss*(1.-.6*dot(a,vec3(.33)));
  float sky=smoothstep(.0,.02,g.b);
  float fl=1.+.05*sin(time*11.3)+.035*sin(time*23.7+1.)+.03*sin(time*5.1);
  vec3 warm=vec3(1.,.60,.29);
  vec3 o=c*amb+(a*nl*1.15+sp)*warm*at_*sh*power*fl*sky;
  vec2 ls=proj(L);vec2 dd=(u-ls)*vec2(1.,asp);float gl=exp(-dot(dd,dd)*55.)*.10+exp(-dot(dd,dd)*700.)*.16;
  o+=warm*gl*fl*min(power,1.6);
  vec2 y=(s-.5)*vec2(1.05,1.);o*=1.-smoothstep(.22,.78,dot(y,y)*2.2)*.62;
  o*=bright;o=o*(1.+o*.18)/(1.+o*.62);o=pow(max(o,0.),vec3(1./2.2));
  o+=(j-.5)/255.*1.6;gl_FragColor=vec4(o,1.);
}`;

const STALL = 30_000;
/** 届いている間は待ち続け、途切れたら届くまで取り直す。無い絵（4xx）と、取り直しても変わらない file:// では諦める */
async function fetchUntilDone(url: string): Promise<Blob> {
  for (let n = 0; ; n++) {
    const stop = new AbortController();
    let timer = setTimeout(() => stop.abort(), STALL), hopeless = location.protocol === 'file:';
    try {
      const r = await fetch(url, { signal: stop.signal });
      if (!r.ok) { hopeless ||= r.status < 500 && r.status !== 429; throw new Error(`${r.status} ${url}`); }
      const parts: BlobPart[] = [], body = r.body!.getReader();
      for (;;) {
        const { done, value } = await body.read();
        if (done) return new Blob(parts, { type: r.headers.get('content-type') ?? '' });
        parts.push(value); clearTimeout(timer); timer = setTimeout(() => stop.abort(), STALL);
      }
    } catch (e) { if (hopeless) throw e; } finally { clearTimeout(timer); }
    await new Promise((go) => setTimeout(go, Math.min(8000, 500 * 2 ** n)));
  }
}

const bitmaps = new Map<string, Promise<ImageBitmap>>();
const load = (url: string): Promise<ImageBitmap> => {
  let p = bitmaps.get(url);
  if (!p) {
    p = fetchUntilDone(url)
      .then((b) => createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }));
    p.catch(() => bitmaps.delete(url));
    bitmaps.set(url, p);
    // 使い終えた絵を溜め込まない。部屋5つと物証数点ぶんを残す
    if (bitmaps.size > 30) { const k = bitmaps.keys().next().value!; const old = bitmaps.get(k)!; bitmaps.delete(k); void old.then((b) => b.close()).catch(() => undefined); }
  }
  return p;
};
export const preloadLayers = (l: Layers) => { void Promise.all([l.c, l.a, l.g].map(load)).catch(() => undefined); };

function program(gl: WebGLRenderingContext): WebGLProgram | null {
  const p = gl.createProgram();
  for (const [t, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]] as const) {
    const s = gl.createShader(t)!;
    gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.warn('灯りの描画を用意できません', gl.getProgramInfoLog(p)); return null; }
  return p;
}

export function Relit({ layers, optics: o, width, height, aim, onFrame, onReady, className = '' }: {
  layers: Layers; optics: Optics; width: number; height: number; aim: Aim; onFrame?: (f: Frame) => void; onReady?: () => void; className?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { calm } = useSettings();
  const [waiting, setWaiting] = useState(true);
  const cb = useRef({ onFrame, onReady }); cb.current = { onFrame, onReady };
  const still = useRef(calm); still.current = calm;
  useEffect(() => {
    const cv = ref.current!;
    const gl = cv.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    const prog = gl && program(gl);
    let dead = false, id = 0;
    const asp = height / width, tex: WebGLTexture[] = [];
    let geo: Uint8ClampedArray | null = null;
    const GW = 320, GH = Math.round(320 * asp);
    const depthAt = (u: number, v: number): number => {
      if (!geo) return 0.25;
      const x = Math.max(0, Math.min(GW - 1, Math.round(u * GW))), y = Math.max(0, Math.min(GH - 1, Math.round(v * GH)));
      return geo[(y * GW + x) * 4 + 2]! / 255;
    };
    const metres = (d: number) => 1 / (d * (1 / o.near - 1 / o.far) + 1 / o.far);
    // なめらかに追うための現在値
    const cur = { lx: aim.light[0], ly: aim.light[1], lz: 3, cx: 0, cy: 0, zoom: aim.zoom, fx: aim.focus[0], fy: aim.focus[1], b: 0, seen: false };
    let last = performance.now(), slow = 0, frames = 0, scale = 1;
    const start = last;
    const frame = (now: number) => {
      if (dead) return;
      const dt = Math.min(60, now - last); last = now;
      const f = (rate: number) => 1 - Math.exp(-dt / rate);
      cur.lx += (aim.light[0] - cur.lx) * f(70); cur.ly += (aim.light[1] - cur.ly) * f(70);
      const surf = metres(depthAt(cur.lx, cur.ly));
      const want = Math.max(o.near * 0.55, surf - o.lift);
      cur.lz = cur.seen ? cur.lz + (want - cur.lz) * f(150) : want; cur.seen = true;
      const swing = still.current ? 0 : 1;
      cur.cx += (aim.look[0] * 0.055 * (0.25 + 0.75 * swing) - cur.cx) * f(190); cur.cy += (aim.look[1] * 0.034 * (0.25 + 0.75 * swing) - cur.cy) * f(190);
      cur.zoom += (aim.zoom - cur.zoom) * f(230); cur.b += (aim.bright - cur.b) * f(210);
      const m = o.crop / 2 / cur.zoom + 0.012;
      const lim = (x: number) => Math.max(m, Math.min(1 - m, x));
      cur.fx += (aim.focus[0] - cur.fx) * f(230); cur.fy += (aim.focus[1] - cur.fy) * f(230);
      const fx = lim(cur.fx), fy = lim(cur.fy), k = (cur.zoom - 1) * 0.7;
      if (gl && prog && geo) {
        // 描画が追いつかない環境では、絵の細かさを落として滑らかさを守る
        if (dt > 24) slow++; if (++frames >= 50) { if (slow > 25 && scale > 0.5) { scale *= 0.75; cv.width = Math.round(width * scale); cv.height = Math.round(height * scale); gl.viewport(0, 0, cv.width, cv.height); } slow = 0; frames = 0; }
        const t = (now - start) / 1000, bob = swing * 0.03;
        const u = (n: string) => gl.getUniformLocation(prog, n);
        const X = (cur.lx - 0.5) * 2 * o.tan * cur.lz + Math.sin(t * 1.7) * bob, Y = -(cur.ly - 0.5) * 2 * o.tan * asp * cur.lz + 0.05 + Math.sin(t * 2.3) * bob;
        gl.uniform3f(u('L'), X, Y, -cur.lz); gl.uniform2f(u('cam'), cur.cx, cur.cy); gl.uniform2f(u('foc'), fx, fy);
        gl.uniform1f(u('zoom'), cur.zoom); gl.uniform1f(u('k'), k); gl.uniform1f(u('time'), still.current ? 0 : t); gl.uniform1f(u('bright'), cur.b);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      cb.current.onFrame?.({
        dt, light: [cur.lx, cur.ly],
        place: (a, b) => { const d = depthAt(a, b) - 0.25; return [0.5 + ((a - fx) * (1 + k * d) + cur.cx * d) * cur.zoom / o.crop, 0.5 + ((b - fy) * (1 + k * d) + cur.cy * d) * cur.zoom / o.crop]; },
        pick: (x, y) => [fx + (x - 0.5) * o.crop / cur.zoom, fy + (y - 0.5) * o.crop / cur.zoom],
      });
      id = requestAnimationFrame(frame);
    };
    void Promise.all([layers.c, layers.a, layers.g].map(load)).then((im) => {
      if (dead) return;
      const c2 = document.createElement('canvas'); c2.width = GW; c2.height = GH;
      const g2 = c2.getContext('2d', { willReadFrequently: true })!; g2.drawImage(im[2]!, 0, 0, GW, GH); geo = g2.getImageData(0, 0, GW, GH).data;
      if (gl && prog) {
        gl.useProgram(prog); gl.viewport(0, 0, cv.width, cv.height);
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
        const loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
        im.forEach((b, i) => {
          const t = gl.createTexture()!; tex.push(t); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t);
          gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, b);
          for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_2D, k, v);
          gl.uniform1i(gl.getUniformLocation(prog, 'CAG'[i]!), i);
        });
        const set = (n: string, v: number) => gl.uniform1f(gl.getUniformLocation(prog, n), v);
        gl.uniform3f(gl.getUniformLocation(prog, 'lens'), o.tan, o.near, o.far);
        set('crop', o.crop); set('power', o.power); set('amb', o.ambient); set('tone', o.tone); set('gloss', o.gloss); set('asp', asp);
      } else cv.style.background = `url("${layers.c}") center/cover`;
      last = performance.now(); cv.dataset.ready = '1'; setWaiting(false); cb.current.onReady?.(); id = requestAnimationFrame(frame);
    }).catch(() => { if (!dead) { cv.style.background = `url("${layers.c}") center/cover`; setWaiting(false); cb.current.onReady?.(); id = requestAnimationFrame(frame); } });
    return () => { dead = true; cancelAnimationFrame(id); tex.forEach((t) => gl?.deleteTexture(t)); gl?.getExtension('WEBGL_lose_context')?.loseContext(); };
  }, [layers.c]); // eslint-disable-line react-hooks/exhaustive-deps
  return <><canvas ref={ref} className={`relit ${className}`} width={width} height={height} aria-hidden />{waiting && <p className="fetching" role="status">{L('灯りを入れています', 'Lighting the lamps')}</p>}</>;
}
