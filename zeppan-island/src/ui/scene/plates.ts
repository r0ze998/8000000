/** 描き上げた島の絵を敷き、水面のゆらぎ・きらめき・視差・時刻の移り変わりだけを実時間で足す */
import type { LocId } from '../../engine';
import { LOC_IDS } from '../../engine';
import anchorsJson from '../../assets/map.json';
import { plateUrl, type PlateName } from '../assets';

export type Mode = 'title' | 'map' | 'desk' | 'night' | 'parley' | 'ring' | 'end';
export interface SceneState {
  mode: Mode;
  day: number;
  /** その日の行動をどれだけ使ったか 0〜1。進むほど夕暮れになる */
  dusk: number;
  /** 交渉の席がある拠点 */
  at: LocId;
  alarm: boolean;
  ending: 'escape' | 'rival' | 'timeout' | 'dead' | null;
}
export type Quality = 'high' | 'low';
interface Rect { x: number; y: number; w: number; h: number }

const ANCHORS = anchorsJson as unknown as Record<LocId, [number, number, number, number]> & { _w: number };
/** 絵ごとの性質。at=主役の中心、sea=水面が始まる高さ（0 は全面が海） */
const INFO: Record<'map' | 'wide' | 'tall' | 'spot' | 'ring', { at: [number, number]; sea: number }> = {
  map: { at: [0.5, 0.505], sea: 0 }, wide: { at: [0.5, 0.62], sea: 0.36 }, tall: { at: [0.5, 0.52], sea: 0.4 }, spot: { at: [0.5, 0.45], sea: 2 }, ring: { at: [0.5, 0.42], sea: 2 },
};
const kindOf = (n: PlateName): keyof typeof INFO => (n === 'ring' ? 'ring' : n.startsWith('map') ? 'map' : n.startsWith('spot') ? 'spot' : n === 'title_p' ? 'tall' : 'wide');
/** 潮位は五段階。日が進むほど浜が消える */
export const tideOf = (day: number) => Math.min(12, Math.round(day / 3) * 3) as 0 | 3 | 6 | 9 | 12;

const VERT = `#version 300 es
in vec2 p; out vec2 s; void main(){ s = p*.5+.5; s.y = 1.-s.y; gl_Position = vec4(p,0,1); }`;
const FRAG = `#version 300 es
precision highp float;
in vec2 s; out vec4 o;
uniform sampler2D img; uniform vec4 box; uniform vec2 res; uniform float t, alpha, sea, blur, red, flash, dim;
float h(vec2 p){ p = fract(p*vec2(123.34,345.45)); p += dot(p,p+34.35); return fract(p.x*p.y); }
float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
float wet(vec3 c){ return smoothstep(.10,.26,c.b-c.r)*smoothstep(-.02,.10,c.b-c.g*.82)*smoothstep(-.02,.08,c.g-c.r+.10); }
void main(){
  vec2 uv = (s*res-box.xy)/box.zw; vec2 px = 1./box.zw, gx = dFdx(uv)*.7, gy = dFdy(uv)*.7;
  vec3 c = texture(img, uv, blur-.6).rgb;
  if (t > 0. && uv.y > sea && blur < 1.) {
    float far = sea > 0. ? smoothstep(sea, 1., uv.y) : 1.; float k = mix(2.2, 1., far);
    vec2 q = uv*vec2(46.,64.)*k; float a = n(q+vec2(t*.35,t*.22)), b = n(q*1.9-vec2(t*.3,-t*.26));
    float w = wet(c)*(sea > 0. ? smoothstep(sea, sea+.08, uv.y) : 1.); vec2 d = (vec2(a,b)-.5)*px*vec2(9.,6.)*mix(.35,1.,far); vec3 e = textureGrad(img, uv+d, gx, gy).rgb;
    c = mix(c, e, w*wet(e));
    vec2 g = uv*vec2(420.,640.)*k; float sp = n(g+vec2(t*.5,0.))*n(g*.53-vec2(0.,t*.6))*n(uv*vec2(9.,13.)+t*.05);
    c += w*vec3(1.,.97,.88)*smoothstep(.40,.72,sp)*.42*mix(.4,1.,far);
    c += w*.035*(n(uv*vec2(26.,40.)*k+vec2(-t*.16,t*.2))-.5)*2.;
  }
  vec2 v = s-.5; float vg = dot(v,v);
  c *= 1.-dim; c = mix(c, c*vec3(1.12,.42,.40), red*smoothstep(.12,.55,vg)); c = mix(c, vec3(1.), flash);
  o = vec4(c, alpha);
}`;

interface Tex { tex: WebGLTexture | null; url: string; w: number; h: number; ready: boolean; used: number }
interface Layer { name: PlateName; mode: Mode; alpha: number }
const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt));

export class World {
  private gl: WebGL2RenderingContext | null;
  private u: Record<string, WebGLUniformLocation | null> = {};
  private texs = new Map<string, Tex>();
  private layers: Layer[] = [];
  private state: SceneState | null = null;
  private anchors = new Map<LocId, HTMLElement>();
  private frame: Rect | null = null;
  private box: Rect | null = null;
  private boxMode: Mode | null = null;
  private zoom = 1; private w = 1; private h = 1;
  private raf = 0; private last = 0; private t = 1;
  private dusk = 0; private blur = 0; private red = 0; private shake = 0; private flash = 0;
  private quality: Quality = 'high'; private calm = false;
  private ptr = { x: 0, y: 0, sx: 0, sy: 0 };

  /** flat は WebGL が使えないときの受け皿。同じ計算で背景画像を敷く */
  constructor(readonly canvas: HTMLCanvasElement, readonly flat: HTMLElement) {
    this.gl = canvas.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: false, powerPreference: 'high-performance' });
    if (this.gl) this.setup(this.gl); else document.documentElement.dataset.flat = '1';
    addEventListener('pointermove', this.onPointer, { passive: true });
    canvas.addEventListener('webglcontextlost', this.onLost); canvas.addEventListener('webglcontextrestored', this.onBack);
    this.raf = requestAnimationFrame(this.tick);
  }
  private onPointer = (e: PointerEvent) => { if (e.pointerType !== 'touch') { this.ptr.x = e.clientX / innerWidth - 0.5; this.ptr.y = e.clientY / innerHeight - 0.5; } };
  private onLost = (e: Event) => { e.preventDefault(); this.texs.clear(); };
  private onBack = () => { if (this.gl) this.setup(this.gl); };
  private setup(gl: WebGL2RenderingContext) {
    const pr = gl.createProgram()!;
    for (const [k, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
      const sh = gl.createShader(k)!; gl.shaderSource(sh, src); gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) ?? 'shader');
      gl.attachShader(pr, sh);
    }
    gl.linkProgram(pr); gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const p = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(p); gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
    for (const n of ['box', 'res', 't', 'alpha', 'sea', 'blur', 'red', 'flash', 'dim']) this.u[n] = gl.getUniformLocation(pr, n);
    gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  set(s: SceneState) {
    if (s.mode === 'map' && this.state && this.state.day !== s.day) this.dusk = 0;
    this.state = s;
  }
  setQuality(q: Quality) { if (q !== this.quality) { this.quality = q; this.texs.forEach((x) => this.gl?.deleteTexture(x.tex)); this.texs.clear(); } this.resize(); }
  setCalm(v: boolean) { this.calm = v; }
  setFrame(f: Rect | null) { this.frame = f && f.w > 40 && f.h > 40 ? f : null; }
  setZoom(z: number) { this.zoom = z; }
  anchor(id: LocId, el: HTMLElement | null) { if (el) this.anchors.set(id, el); else this.anchors.delete(id); }
  jolt(p: number) { if (!this.calm) this.shake = Math.max(this.shake, p); }
  flare(v = 1) { this.flash = Math.max(this.flash, this.calm ? v * 0.4 : v); }
  resize() {
    this.w = innerWidth; this.h = innerHeight; const d = Math.min(devicePixelRatio || 1, this.quality === 'high' ? 2 : 1);
    const cw = Math.round(this.w * d), ch = Math.round(this.h * d);
    if (this.canvas.width !== cw || this.canvas.height !== ch) { this.canvas.width = cw; this.canvas.height = ch; this.boxMode = null; }
  }
  dispose() {
    cancelAnimationFrame(this.raf); removeEventListener('pointermove', this.onPointer);
    this.canvas.removeEventListener('webglcontextlost', this.onLost); this.canvas.removeEventListener('webglcontextrestored', this.onBack);
    this.texs.forEach((x) => this.gl?.deleteTexture(x.tex)); this.texs.clear();
  }

  /** 使う絵を取り寄せる。大きいので、使わなくなった物は手放す */
  private load(name: PlateName): Tex {
    let x = this.texs.get(name);
    if (x) { x.used = this.t; return x; }
    x = { tex: null, url: plateUrl(name), w: 1, h: 1, ready: false, used: this.t }; this.texs.set(name, x);
    const me = x, half = this.quality === 'low';
    void (async () => {
      try {
        const img = new Image(); img.src = me.url; await img.decode();
        me.w = img.naturalWidth; me.h = img.naturalHeight;
        const gl = this.gl;
        if (gl && !gl.isContextLost()) {
          const bmp = await createImageBitmap(img, half ? { resizeWidth: me.w >> 1, resizeHeight: me.h >> 1, resizeQuality: 'high' } : {});
          if (this.texs.get(name) !== me) { bmp.close(); return; }
          me.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, me.tex);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, bmp); gl.generateMipmap(gl.TEXTURE_2D); bmp.close();
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
        }
        me.ready = true;
      } catch { if (this.texs.get(name) === me) setTimeout(() => this.texs.delete(name), 1500); }
    })();
    return x;
  }
  private sweep() {
    if (this.texs.size <= 4) return;
    for (const [k, x] of [...this.texs].sort((a, b) => a[1].used - b[1].used)) { if (this.texs.size <= 4 || this.t - x.used < 2) break; this.gl?.deleteTexture(x.tex); this.texs.delete(k); }
  }

  private plateOf(s: SceneState): PlateName {
    if (s.mode === 'title') return this.w / this.h < 0.85 ? 'title_p' : 'title';
    if (s.mode === 'night') return 'night';
    if (s.mode === 'ring') return 'ring';
    if (s.mode === 'end') return s.ending ?? 'timeout';
    if (s.mode === 'parley') return `spot_${s.at}`;
    return `map${tideOf(s.day)}_day`;
  }

  /** 絵を画面のどこに、どの大きさで置くか */
  private fit(name: PlateName, mode: Mode, iw: number, ih: number): Rect {
    const k = kindOf(name), info = INFO[k], f = this.frame ?? { x: 0, y: 0, w: this.w, h: this.h }; const cx = f.x + f.w / 2, cy = f.y + f.h / 2; let w: number;
    if (k === 'map') {
      w = Math.min(f.w / (ANCHORS._w * 0.9), f.h / (ANCHORS._w * 0.74));
      if (!this.gl) w = Math.max(w, (this.w - cx) * 2, cx * 2);   // 折り返しが効かないので、端まで届く大きさにする
      if (mode === 'desk') w = Math.max(this.w, this.h) * 1.25;
      return { x: (mode === 'desk' ? this.w / 2 : cx) - w * info.at[0], y: (mode === 'desk' ? this.h / 2 : cy) - w * info.at[1], w, h: w };
    }
    const wideTitle = name === 'title', aside = mode === 'end' && this.w > this.h, s = Math.max(this.w / iw, this.h / ih) * (wideTitle ? 1.13 : aside ? 1.5 : 1.035); w = iw * s; const h = ih * s;
    const px = k === 'tall' || mode === 'title' ? this.w / 2 : cx, clamp = (v: number, size: number, view: number) => Math.min(0, Math.max(view - size, v));
    if (wideTitle) return { x: -16, y: clamp(this.h * 0.64 - h * info.at[1], h, this.h), w, h };   // 左は題字のために空ける
    if (aside) return { x: clamp(this.w * 0.76 - w * 0.5, w, this.w), y: clamp(this.h * 0.6 - h * info.at[1], h, this.h), w, h };   // 終局は左に成績が載るので、島を右へ寄せる
    return { x: clamp(px - w * info.at[0], w, this.w), y: k === 'wide' && this.w > this.h ? clamp(this.h * 0.62 - h * info.at[1], h, this.h) : clamp(cy - h * info.at[1], h, this.h), w, h };
  }

  private tick = (now: number) => {
    this.raf = requestAnimationFrame(this.tick);
    const s = this.state; const dt = Math.min(0.05, (now - this.last) / 1000 || 0.016); this.last = now; this.t += dt;
    if (!s) return;
    this.dusk = damp(this.dusk, s.mode === 'map' || s.mode === 'desk' ? s.dusk : 0, 1.6, dt); this.blur = damp(this.blur, s.mode === 'desk' ? 4.2 : 0, 7, dt); this.red = damp(this.red, s.alarm && s.mode !== 'end' ? 1 : 0, 3, dt);
    this.shake = Math.max(0, this.shake - dt * 2.4); this.flash = Math.max(0, this.flash - dt * 2.2);
    this.ptr.sx = damp(this.ptr.sx, this.calm ? 0 : this.ptr.x, 3, dt); this.ptr.sy = damp(this.ptr.sy, this.calm ? 0 : this.ptr.y, 3, dt);
    // 次の絵が届いてから重ね、溶けるように入れ替える
    const want = this.plateOf(s), wx = this.load(want), top = this.layers.at(-1);
    if (top?.name !== want) { if (wx.ready) this.layers.push({ name: want, mode: s.mode, alpha: this.layers.length ? 0 : 1 }); } else top.mode = s.mode;
    const head = this.layers.at(-1);
    if (head) { head.alpha = Math.min(1, head.alpha + dt * (this.calm ? 8 : 2.4)); if (head.alpha >= 1) this.layers = [head]; }
    this.draw(s, dt); this.sweep();
  };

  private draw(s: SceneState, dt: number) {
    const gl = this.gl; const head = this.layers.at(-1);
    if (gl && !gl.isContextLost()) { gl.viewport(0, 0, this.canvas.width, this.canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.uniform2f(this.u.res!, this.w, this.h); }
    for (const l of this.layers) {
      const x = this.load(l.name); if (!x.ready) continue;
      let b = this.fit(l.name, l.mode, x.w, x.h);
      if (l === head && kindOf(l.name) === 'map') {   // 地図の寄り引きは滑らかに
        if (this.box && this.boxMode && !this.calm) for (const k of ['x', 'y', 'w', 'h'] as const) this.box[k] = damp(this.box[k], b[k], 8, dt); else this.box = { ...b };
        this.boxMode = l.mode; b = { ...this.box! };
      }
      const par = kindOf(l.name) === 'map' ? 10 : 16, a = this.shake * this.shake * 16;
      b.x += -this.ptr.sx * par + Math.sin(this.t * 71) * a; b.y += -this.ptr.sy * par * 0.7 + Math.sin(this.t * 83 + 1) * a;
      if (l === head && s.mode === 'map' && kindOf(l.name) === 'map') this.pin(b);
      this.paint(x, b, l.alpha, l.name, l === head ? this.blur : 0);
      const duskName = l.name.replace('_day', '_dusk') as PlateName;
      if (kindOf(l.name) === 'map') { const d = this.load(duskName); if (d.ready && this.dusk > 0.01) this.paint(d, b, l.alpha * this.dusk * 0.92, duskName, this.blur); }
    }
    if (kindOf(this.plateOf(s)) !== 'map') this.boxMode = null;
  }
  private paint(x: Tex, b: Rect, alpha: number, name: PlateName, blur: number) {
    const gl = this.gl;
    if (!gl) { if (alpha >= 0.5) { const f = this.flat.style; if (this.flat.dataset.src !== x.url) { this.flat.dataset.src = x.url; f.backgroundImage = `url("${x.url}")`; } f.backgroundSize = `${b.w}px ${b.h}px`; f.backgroundPosition = `${b.x}px ${b.y}px`; } return; }
    if (!x.tex || gl.isContextLost()) return;
    const u = this.u; gl.bindTexture(gl.TEXTURE_2D, x.tex);
    gl.uniform4f(u.box!, b.x, b.y, b.w, b.h); gl.uniform1f(u.t!, this.calm ? 0 : this.t); gl.uniform1f(u.alpha!, alpha); gl.uniform1f(u.sea!, INFO[kindOf(name)].sea);
    gl.uniform1f(u.blur!, kindOf(name) === 'spot' ? 1.6 : blur); gl.uniform1f(u.red!, this.red); gl.uniform1f(u.flash!, this.flash); gl.uniform1f(u.dim!, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  private pin(b: Rect) {
    for (const id of LOC_IDS) {
      const el = this.anchors.get(id); if (!el) continue; const [x, y0] = ANCHORS[id], y = y0 - (id === 'market' ? 0.022 : 0);   // 闇市の名札は手前の宿に掛からない高さへ
      el.style.transform = `translate(${((b.x + x * b.w) / this.zoom).toFixed(2)}px, ${((b.y + y * b.h) / this.zoom).toFixed(2)}px)`; el.style.setProperty('--s', String(Math.min(1.25, Math.max(0.55, b.w / this.zoom / 1500))));
    }
  }
}
