/**
 * 見せかけの DOM。いまの React の画面（src/ui）をそのまま動かし、結果だけを Spawn の箱に写す。
 * CSS は自前で照合し、px を拡大率に合わせてから、1つの箱に1本の style として渡す。
 */
import RULES from './gen/styles';
import FACES from './gen/faces';
import { parse, type Part, type Sel } from './sel';

declare const spawn: (o: Record<string, unknown>) => Box;
declare const hostDoc: { documentElement: { requestFullscreen(): Promise<void> }; fullscreenElement?: unknown; exitFullscreen(): Promise<void> };
declare const destroy: (b: Box) => void;
declare const canvas: { width: number; height: number; safeArea: number[]; cutouts?: number[][] };
interface Box { style: string; text: string; children: Box[]; press?: { pressed: number | boolean; held: number | boolean; released: number | boolean }; hover?: { on: boolean; x: number; y: number }; textInput?: { focused: boolean } }

type Fn = (e: Ev) => void;
export class Ev {
  target: Node | null = null; currentTarget: Node | null = null; isTrusted = false; defaultPrevented = false; stopped = false; pointerType = 'mouse'; clientX = 0; clientY = 0; key = '';
  constructor(readonly type: string, init: Record<string, unknown> = {}) { Object.assign(this, init); }
  preventDefault() { this.defaultPrevented = true; }
  stopPropagation() { this.stopped = true; }
}
interface Ctx { vars: Record<string, string>; zoom: number; fam: string; weight: number; color: string; flow: 'block' | 'flex' | 'inline' }

let W = 1280, H = 800, dirtyAny = false;
export let vw = 1280, vh = 800;
let focus: El | null = null;
const live = new Set<El>();

class Node {
  parentNode: El | null = null; box: Box | null = null; css = '';
  nodeType = 1;
  get nextSibling(): Node | null { const k = this.parentNode?.childNodes; return k ? k[k.indexOf(this) + 1] ?? null : null; }
  get parentElement() { return this.parentNode; }
  remove() { this.parentNode?.removeChild(this); }
  get ownerDocument() { return doc; }
}
class Text extends Node {
  nodeType = 3; private s: string;
  constructor(s: string) { super(); this.s = String(s); }
  get data() { return this.s; } set data(v: string) { this.s = String(v); this.parentNode?.touch(); }
  get nodeValue() { return this.s; } get textContent() { return this.s; }
}
const kebab = (k: string) => (k.startsWith('--') ? k : k.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase()));
class Style {
  map = new Map<string, string>();
  constructor(readonly own: El) { return new Proxy(this, { set: (t, k, v) => { t.setProperty(kebab(String(k)), v); return true; } }); }
  setProperty(k: string, v: unknown) { const s = v == null ? '' : String(v); if ((this.map.get(k) ?? '') === s) return; if (s === '') this.map.delete(k); else this.map.set(k, s); this.own.touch(); }
  removeProperty(k: string) { this.setProperty(k, ''); }
  getPropertyValue(k: string) { return this.map.get(k) ?? ''; }
}
export class El extends Node {
  childNodes: Node[] = []; attrs = new Map<string, string>(); classes = new Set<string>(); on = new Map<string, Set<Fn>>();
  style: Style; dataset: Record<string, string>; dirty = true; ctx: Ctx | null = null; kids = ''; hot = false; down = false; before: Box | null = null; after: Box | null = null; extra: Box[] = [];
  value = ''; checked = false; texts = new Map<Node, Box>();
  constructor(readonly localName: string) {
    super(); this.style = new Style(this);
    this.dataset = new Proxy({} as Record<string, string>, { get: (_t, k) => this.attrs.get('data-' + kebab(String(k))), set: (_t, k, v) => { this.setAttribute('data-' + kebab(String(k)), v); return true; } });
  }
  get tagName() { return this.localName.toUpperCase(); }
  get firstChild() { return this.childNodes[0] ?? null; }
  get type() { return this.attrs.get('type') ?? ''; }
  get disabled() { return this.attrs.has('disabled'); }
  touch() { this.dirty = true; dirtyAny = true; }
  /** 兄弟や子孫への影響があるので、属性が変わったら親から見直す */
  private changed() { (this.parentNode ?? this).touch(); }
  setAttribute(k: string, v: unknown) { const s = String(v); if (this.attrs.get(k) === s) return; this.attrs.set(k, s); if (k === 'class') this.classes = new Set(s.split(/\s+/).filter(Boolean)); this.changed(); }
  getAttribute(k: string) { return this.attrs.get(k) ?? null; }
  removeAttribute(k: string) { if (!this.attrs.delete(k)) return; if (k === 'class') this.classes = new Set(); this.changed(); }
  appendChild(n: Node) { return this.insertBefore(n, null); }
  insertBefore(n: Node, ref: Node | null) {
    if (n.parentNode) { const k = n.parentNode.childNodes, i = k.indexOf(n); if (i >= 0) k.splice(i, 1); n.parentNode.touch(); }
    const i = ref ? this.childNodes.indexOf(ref) : -1; if (i < 0) this.childNodes.push(n); else this.childNodes.splice(i, 0, n);
    n.parentNode = this; if (n instanceof El) n.dirty = true; this.touch(); return n;
  }
  removeChild(n: Node) { const i = this.childNodes.indexOf(n); if (i >= 0) this.childNodes.splice(i, 1); n.parentNode = null; bin(n, this); this.touch(); return n; }
  addEventListener(t: string, f: Fn) { const k = t.toLowerCase(); let s = this.on.get(k); if (!s) this.on.set(k, (s = new Set())); s.add(f); this.touch(); }
  removeEventListener(t: string, f: Fn) { this.on.get(t.toLowerCase())?.delete(f); }
  dispatchEvent(e: Ev) {
    e.target ??= this;
    for (let n: El | null = this; n && !e.stopped; n = n.parentNode) { e.currentTarget = n; for (const f of [...(n.on.get(e.type) ?? [])]) f.call(n, e); }
    return !e.defaultPrevented;
  }
  click() {
    if (this.disabled) return;
    if (this instanceof Input && this.type === 'checkbox') { this.checked = !this.checked; this.touch(); this.dispatchEvent(new Ev('change')); return; }
    const box = this.localName === 'label' ? this.querySelector('input') : null; if (box?.type === 'checkbox') { box.click(); return; }
    this.dispatchEvent(new Ev('click'));
  }
  focus() { if (focus === this) return; const was = focus; focus = this; (was?.parentNode ?? this).touch(); this.parentNode?.touch(); }
  blur() { if (focus === this) { focus = null; this.parentNode?.touch(); } }
  contains(n: Node | null) { for (let k = n; k; k = k.parentNode) if (k === this) return true; return false; }
  matches(s: string) { return s.split(',').some((q) => hit(this, parsed(q))); }
  closest(s: string): El | null { for (let n: El | null = this; n; n = n.parentNode) if (n.matches(s)) return n; return null; }
  querySelectorAll(s: string): El[] { const out: El[] = []; const go = (n: El) => { for (const c of n.childNodes) if (c instanceof El) { if (c.matches(s)) out.push(c); go(c); } }; go(this); return out; }
  querySelector(s: string) { return this.querySelectorAll(s)[0] ?? null; }
  /** 位置は読めない。指の位置は箱の中での割合で渡すので、大きさ1の四角として答える */
  getBoundingClientRect() {
    if (!this.attrs.has('data-hole')) return { left: 0, top: 0, right: 1, bottom: 1, width: 1, height: 1 };
    const z = parseFloat(html.style.getPropertyValue('--z')) || 1, small = W <= 860, c = this.classes;
    const [l, t, r, b] = c.has('aim') ? (small ? [0, 100, 0, H - 368] : [92 * z, 74 * z, (424 + (parseFloat(html.style.getPropertyValue('--side')) || 0)) * z, 140 * z]) : c.has('parley-seat') ? (small ? [6, 0, 6, H - 230] : [22 * z, 18 * z, 722 * z, 18 * z])
      : c.has('title-hole') ? (small ? [0, H * 0.34, 0, H * 0.22] : [W * 0.43, 0, 0, 0]) : c.has('end-hole') ? (small ? [0, 0, 0, H * 0.6] : [W * 0.52, 0, 0, 0]) : [0, 0, 0, H * (small || c.has('fight-hole') ? 0.44 : 0.34)];
    return { left: l!, top: t!, right: W - r!, bottom: H - b!, width: W - l! - r!, height: H - t! - b! };
  }
  scrollIntoView() { /* 箱の巻き取りは Spawn が持つ */ }
}
export class Input extends El {
  stepUp() { this.step(1); } stepDown() { this.step(-1); }
  private step(d: number) { const s = +(this.attrs.get('step') ?? 1); this.put(+this.value + s * d); }
  put(v: number) { const lo = +(this.attrs.get('min') ?? 0), hi = +(this.attrs.get('max') ?? 100), s = +(this.attrs.get('step') ?? 1); const n = Math.min(hi, Math.max(lo, lo + Math.round((v - lo) / s) * s)), t = String(+n.toFixed(4)); if (t !== String(this.value)) { this.value = t; this.touch(); } }
}
export class Button extends El {}
for (const k of ['click', 'pointermove', 'pointerleave', 'pointerup', 'pointerdown', 'input', 'change', 'keydown', 'focus', 'blur']) Object.defineProperty(El.prototype, 'on' + k, { value: null, writable: true });
/** 何を頼まれても素通しする描画先。実際の描画は scene.js が受け持つ */
const NOGL = new Proxy({}, { get: (_t, k) => (/^[A-Z]/.test(String(k)) ? 1 : k === 'isContextLost' ? () => false : () => 1) });
class Canvas extends El { width = 1; height = 1; getContext() { return NOGL; } }
const make = (t: string) => { const k = t.toLowerCase(); return k === 'input' ? new Input(k) : k === 'button' ? new Button(k) : k === 'canvas' ? new Canvas(k) : new El(k); };
const html = new El('html'), body = new El('body'); html.appendChild(body);
export const doc = {
  documentElement: Object.assign(html, { requestFullscreen: () => hostDoc.documentElement.requestFullscreen() }), body, nodeType: 9, hidden: false, get fullscreenElement() { return hostDoc.fullscreenElement ?? null; }, exitFullscreen: () => hostDoc.exitFullscreen(),
  createElement: make, createElementNS: (_n: string, t: string) => make(t), createTextNode: (s: string) => new Text(s),
  querySelector: (s: string) => html.querySelector(s), querySelectorAll: (s: string) => html.querySelectorAll(s), getElementById: () => body,
  get activeElement() { return focus && html.contains(focus) ? focus : body; }, addEventListener() {}, removeEventListener() {},
};

// ---- 選択子の照合 ----
const cache = new Map<string, Sel>();
const parsed = (s: string) => { let q = cache.get(s); if (!q) cache.set(s, (q = parse(s))); return q; };
const elems = (n: El) => (n.parentNode?.childNodes.filter((c) => c instanceof El) ?? [n]) as El[];
function pseudo(n: El, p: string): boolean {
  switch (p) {
    case 'hover': { for (const h of live) if (h.hot && (h === n || n.contains(h))) return !n.disabled; return false; }
    case 'active': return n.down && !n.disabled;
    case 'disabled': return n.disabled;
    case 'focus-visible': return focus === n && html.attrs.get('data-input') !== 'mouse';
    case 'root': return n === html;
    case 'empty': return n.childNodes.length === 0;
    case 'first-child': return elems(n)[0] === n;
    case 'last-child': return elems(n).at(-1) === n;
  }
  const m = /^nth-(last-)?child\((\d+)\)$/.exec(p);
  if (m) { const k = elems(n), i = m[1] ? k.length - k.indexOf(n) : k.indexOf(n) + 1; return i === +m[2]!; }
  return false;
}
function one(n: El, p: Part): boolean {
  if (p.tag && p.tag !== n.localName) return false;
  for (const c of p.cls) if (!n.classes.has(c)) return false;
  for (const [k, v] of p.attrs) if (v === null ? !n.attrs.has(k) : n.attrs.get(k) !== v) return false;
  for (const q of p.not) if (one(n, q)) return false;
  for (const q of p.pseudo) if (!pseudo(n, q)) return false;
  return true;
}
function hit(n: El, s: Sel, i = s.parts.length - 1): boolean {
  const p = s.parts[i]!; if (!one(n, p)) return false; if (i === 0) return true;
  if (p.rel === '>') return !!n.parentNode && hit(n.parentNode, s, i - 1);
  if (p.rel === '+' || p.rel === '~') { const k = elems(n); for (let j = k.indexOf(n) - 1; j >= 0; j--) { if (hit(k[j]!, s, i - 1)) return true; if (p.rel === '+') return false; } return false; }
  for (let a = n.parentNode; a; a = a.parentNode) if (hit(a, s, i - 1)) return true;
  return false;
}
interface Rule { s: Sel; m: number[] | null; d: [string, string, boolean][]; o: number }
const byClass = new Map<string, Rule[]>(), byTag = new Map<string, Rule[]>(), every: Rule[] = [];
RULES.rules.forEach(([src, m, d]: [string, number[] | null, [string, string, boolean][]], o: number) => {
  const s = parse(src), last = s.parts.at(-1)!, r: Rule = { s, m, d, o };
  const put = (map: Map<string, Rule[]>, k: string) => { const l = map.get(k); if (l) l.push(r); else map.set(k, [r]); };
  if (last.cls[0]) put(byClass, last.cls[0]); else if (last.tag) put(byTag, last.tag); else every.push(r);
});
const FRAMES = RULES.frames as Record<string, [string, [string, string][]][]>;

// ---- 値を求める ----
const DROP = /^(-webkit-|user-select|touch-action|scrollbar|will-change|accent-color|font-synthesis|font-feature|content$|container-type|mask|mix-blend|backface|transform-style|appearance|zoom$|text-wrap|font-variant)/;
const INLINE = new Set(['span', 'b', 'i', 'em', 'small', 'strong', 'label', 'kbd', 'a', 'br']);
const base = (n: El) => (INLINE.has(n.localName) ? 'inline' : n.localName === 'button' || n.localName === 'input' ? 'inline-block' : 'block');
function resolve(v: string, vars: Record<string, string>, depth = 0): string {
  if (depth > 12 || !v.includes('var(')) return v;
  const at = v.indexOf('var('); let i = at + 4, d = 1; for (; i < v.length && d; i++) { if (v[i] === '(') d++; else if (v[i] === ')') d--; }
  const inside = v.slice(at + 4, i - 1), c = inside.indexOf(','), name = (c < 0 ? inside : inside.slice(0, c)).trim();
  return resolve(v.slice(0, at) + (vars[name] ?? (c < 0 ? '' : inside.slice(c + 1).trim())) + v.slice(i), vars, depth + 1);
}
const num = (x: number) => String(Math.round(x * 1000) / 1000);
function scale(v: string, z: number, cq: number) {
  return v.replace(/url\([^)]*\)|'[^']*'|(-?\d*\.?\d+)(px|vw|vh|dvh|cqw)\b/g, (all, n?: string, u?: string) => (n === undefined ? all : num(+n * z * (u === 'px' ? 1 : u === 'vw' ? W / 100 : u === 'cqw' ? cq : H / 100)) + 'px'));
}
/** 単位が1種類だけの calc は、ここで数に直す（掛け算の入れ子を Spawn の箱は読めない） */
function reckon(v: string): string {
  let at = v.indexOf('calc('); if (at < 0) return v; let out = '', from = 0;
  while (at >= 0) {
    let i = at + 5, d = 1; for (; i < v.length && d; i++) { if (v[i] === '(') d++; else if (v[i] === ')') d--; }
    const toks = v.slice(at + 4, i).replaceAll('calc', '').match(/-?\d*\.?\d+[a-z%]*|[()*/+-]/g) ?? []; let k = 0, bad = false, unit = '';
    const atom = (): number => { const t = toks[k++] ?? ''; if (t === '(') { const r = sum(); k++; return r; } if (t === '-') return -atom(); const m = /^(-?\d*\.?\d+)([a-z%]*)$/.exec(t); if (!m) { bad = true; return 0; } if (m[2]) { if (unit && unit !== m[2]) bad = true; unit = m[2]; } return +m[1]!; };
    const mul = (): number => { let r = atom(); while (toks[k] === '*' || toks[k] === '/') r = toks[k++] === '*' ? r * atom() : r / atom(); return r; };
    const sum = (): number => { let r = mul(); while (k < toks.length && toks[k] !== ')') { if (toks[k] === '+') { k++; r += mul(); } else if (toks[k] === '-') { k++; r -= mul(); } else r += mul(); } return r; };
    const r = atom(); out += v.slice(from, at) + (bad || Number.isNaN(r) ? v.slice(at, i) : num(r) + unit); from = i; at = v.indexOf('calc(', i);
  }
  return out + v.slice(from);
}
const least = (v: string) => v.replace(/\bmin\((-?[\d.]+)px, (-?[\d.]+)px\)/g, (_, a: string, b: string) => Math.min(+a, +b) + 'px');
const FAM = (s: string) => (/^['"]?Gloock/.test(s) ? 'num' : /^['"]?Kaisei/.test(s) ? 'mincho' : 'goth');
const face = (f: string, w: number) => (f === 'num' ? `font-family:'${FACES.gloock}','${FACES.kaisei700}',serif;font-weight:400;` : f === 'mincho' ? `font-family:'${w >= 600 ? FACES.kaisei700 : FACES.kaisei500}',serif;font-weight:400;` : `font-family:'${w >= 600 ? FACES.zen700 : FACES.zen500}',sans-serif;font-weight:400;`);
const hash = (s: string) => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };

function gather(n: El): [Rule[], Rule[], Rule[]] {
  const own: Rule[] = [], bf: Rule[] = [], af: Rule[] = [];
  const take = (l?: Rule[]) => { if (l) for (const r of l) { if (r.m && !r.m.every((q) => media[q])) continue; if (hit(n, r.s)) (r.s.el === 'before' ? bf : r.s.el === 'after' ? af : own).push(r); } };
  take(every); take(byTag.get(n.localName)); for (const c of n.classes) take(byClass.get(c));
  const by = (a: Rule, b: Rule) => a.s.spec - b.s.spec || a.o - b.o;
  own.sort(by); if (bf.length) bf.sort(by); if (af.length) af.sort(by);
  return [own, bf, af];
}
function computed(rules: Rule[], inline: Map<string, string> | null, up: Ctx, disp: string, img: string | null): { css: string; ctx: Ctx; map: Map<string, string> } {
  const map = new Map<string, string>(), late: [string, string][] = [];
  const put = (k: string, v: string) => { map.delete(k); map.set(k, v); };
  for (const r of rules) for (const [k, v, imp] of r.d) if (imp) late.push([k, v]); else put(k, v);
  if (inline) for (const [k, v] of inline) put(k, v);
  for (const [k, v] of late) put(k, v);
  let vars = up.vars; for (const [k, v] of map) if (k.startsWith('--') && v !== 'inherit') { if (vars === up.vars) vars = Object.create(up.vars) as Record<string, string>; vars[k] = v; }
  if (vars !== up.vars) for (const k of Object.keys(vars)) vars[k] = resolve(vars[k]!, vars);
  let zoom = up.zoom; const zv = map.get('zoom'); if (zv) zoom *= parseFloat(resolve(zv, vars)) || 1;
  const cq = parseFloat(vars['--cq'] ?? '1') || 1, val = (v: string) => least(reckon(scale(resolve(v, vars), zoom, cq)));
  let { fam, weight, color } = up, out = '', ring = '';
  const position = map.get('position') ?? 'static'; disp = map.get('display') ?? disp;
  if (up.flow === 'flex' || position === 'absolute' || position === 'fixed') disp = disp === 'inline' || disp === 'inline-block' ? 'block' : disp === 'inline-flex' ? 'flex' : disp === 'inline-grid' ? 'grid' : disp;
  out += `display:${disp};`;
  for (const [k, raw] of map) {
    if (k.startsWith('--') || k === 'display' || DROP.test(k)) continue;
    if (k === 'font') {
      const v = resolve(raw, vars); if (v === 'inherit') continue;
      const m = /^(?:(\d{3}|bold)\s+)?([\d.]+(?:px|em|cqw|%)|calc\([^)]*\)|min\([^)]*\))(?:\/([\d.]+(?:px)?))?\s+(.+)$/.exec(v); if (!m) continue;
      weight = m[1] ? (m[1] === 'bold' ? 700 : +m[1]) : 400; fam = FAM(m[4]!); out += `font-size:${least(scale(m[2]!, zoom, cq))};line-height:${m[3] ? scale(m[3], zoom, cq) : '1.45'};`; continue;
    }
    if (k === 'font-family') { fam = FAM(resolve(raw, vars)); continue; }
    if (k === 'font-weight') { weight = +raw || 700; continue; }
    let v = val(raw);
    if (v.includes('soft-light')) continue;
    if (k === 'position') v = v === 'fixed' ? 'absolute' : v;
    if (k === 'color') { if (v === 'inherit') continue; color = v; }
    if (v.includes('currentColor')) v = v.replaceAll('currentColor', color);
    if (k === 'filter' || k === 'backdrop-filter') { v = v.replace(/blur\([^)]*\)/g, '').trim(); if (!v) continue; }
    if (k === 'outline') { if (v !== 'none' && v !== '0') { const m = /([\d.]+)px solid (.+)/.exec(v); if (m) ring = `0 0 0 ${m[1]}px ${m[2]}`; } continue; }
    if (k === 'outline-offset') continue;
    if (k === 'animation' || k === 'animation-name') {
      if (v === 'none') continue;
      for (const name of Object.keys(FRAMES)) {
        const re = new RegExp(`(^|[\\s,])${name}(?=$|[\\s,])`); if (!re.test(v)) continue;
        const text = FRAMES[name]!.map(([at, ds]) => `${at}{${ds.filter(([p]) => !DROP.test(p)).map(([p, q]) => `${p}:${val(q).replace(/blur\([^)]*\)/g, '')}`).filter((q) => !q.endsWith(':')).join(';')}}`).join('');
        const id = name + hash(text); v = v.replace(re, `$1${id}`); out += `@keyframes ${id}{${text}}`;
      }
    }
    out += `${k}:${v};`;
  }
  // 選択中の枠は影として重ねる（箱に外枠線が無い）
  if (ring) { const sh = map.get('box-shadow'); out += `box-shadow:${ring}${sh && sh !== 'none' ? ',' + val(sh) : ''};`; }
  if (fam !== up.fam || weight !== up.weight) out += face(fam, weight);
  if (img !== null) {
    const a = (RULES.art as Record<string, unknown>)[img] as { cdn: string; wh?: [number, number] } | undefined, fit = map.get('object-fit') ?? 'fill', auto = (k: string) => !map.has(k) || map.get(k) === 'auto';
    if (a) { out += `background-image:url('${a.cdn}');background-repeat:no-repeat;background-size:${fit === 'fill' ? '100% 100%' : fit};background-position:${val(map.get('object-position') ?? '50% 50%')};`; if (a.wh && !map.has('aspect-ratio') && !map.has('inset') && (auto('width') || auto('height'))) out += `aspect-ratio:${a.wh[0]}/${a.wh[1]};` + (auto('width') && auto('height') ? `width:${num(a.wh[0] * zoom)}px;` : ''); }
  }
  return { css: out, map, ctx: { vars, zoom, fam, weight, color, flow: /flex|grid/.test(disp) ? 'flex' : disp === 'none' ? 'block' : disp.startsWith('inline') && disp !== 'inline-block' ? 'inline' : 'block' } };
}

// ---- 箱へ写す ----
const trash: Box[] = [];
const fresh = (style: string, text = '', more: Record<string, unknown> = {}) => spawn({ style, text, children: [], ...more });
/** 外れた木の箱は、親の並びから外したあとで消す */
function bin(n: Node, from?: El) {
  if (from) { const t = from.texts.get(n); if (t) { trash.push(t); from.texts.delete(n); } }
  if (n.box) { trash.push(n.box); n.box = null; }
  if (n instanceof El) { live.delete(n); if (focus === n) focus = null; for (const b of [n.before, n.after, ...n.extra, ...n.texts.values()]) if (b) trash.push(b); n.before = n.after = null; n.extra = []; n.texts.clear(); n.css = n.kids = ''; n.dirty = true; for (const c of n.childNodes) bin(c); }
}
const ids = new WeakMap<Box, number>(); let nid = 0; const idOf = (b: Box) => { let i = ids.get(b); if (!i) ids.set(b, (i = ++nid)); return i; };
const words = new WeakMap<Box, string>();
const say = (b: Box, t: string) => { if ((words.get(b) ?? '') !== t) { b.text = t; words.set(b, t); } };
const dress = new WeakMap<Box, string>();
const wear = (b: Box, s: string) => { if (dress.get(b) !== s) { b.style = s; dress.set(b, s); } };
const newBox = (s: string, t = '', more?: Record<string, unknown>) => { const b = fresh(s, t, more); dress.set(b, s); words.set(b, t); return b; };

function paint(n: El, up: Ctx) {
  const [own, bf, af] = gather(n);
  let img = n.localName === 'img' ? n.attrs.get('src') ?? '' : null; if (img && n.parentNode?.classes.has('fight-foe')) img = (RULES.fade as Record<string, string>)[img] ?? img;
  const { css, ctx, map } = computed(own, n.style.map, up, base(n), img);
  n.ctx = ctx; n.dirty = false;
  // 本物のボタンは中身を上下の中央に置く。中身が1つの物だけ、それに倣う
  const mid = n.localName === 'button' && (n.childNodes.every((c) => c instanceof Text) || n.childNodes.filter((c) => !(c instanceof El && c.localName === 'kbd')).length <= 1) ? css.replace(/^display:(inline-)?(block|inline);/, (_a, i?: string) => `display:${i ? 'inline-' : ''}flex;${n.childNodes.some((c) => c instanceof El && c.localName === 'kbd') ? 'align-items:center' : 'flex-direction:column'};justify-content:center;`) : css;
  const wantsPress = n.on.has('click') || n.localName === 'button' || n.localName === 'input' || n.localName === 'label' || n.classes.has('sheet') || n.classes.has('study'), scrolls = /auto|scroll/.test(map.get('overflow') ?? map.get('overflow-y') ?? '');
  const hoverable = wantsPress || n.on.has('pointermove');
  if (wantsPress || hoverable) live.add(n);
  const style = scrolls ? mid.replace(/overflow:auto;/, 'overflow-x:hidden;overflow-y:auto;') : mid;
  if (!n.box) n.box = newBox(style, '', { ...(wantsPress ? { press: {} } : {}), ...(hoverable ? { hover: {} } : {}), ...(scrolls ? { scroll: {} } : {}), ...(n.localName === 'input' && !['range', 'checkbox'].includes(n.type) ? { textInput: {} } : {}) });
  else { wear(n.box, style); if (wantsPress && !n.box.press) n.box.press = {} as Box['press']; if (hoverable && !n.box.hover) n.box.hover = {} as Box['hover']; }
  if (n.localName === 'svg') { drawSvg(n, ctx); return; }
  if (n.localName === 'input') { drawInput(n as Input, ctx); return; }
  if (/^display:none/.test(css)) return;
  const list: Box[] = [], plain = n.childNodes.length > 0 && !bf.length && !af.length && n.childNodes.every((c) => c instanceof Text || (c as El).localName === 'br');
  const pe = (b: Box | null, rules: Rule[]) => { if (!rules.length) { if (b) trash.push(b); return null; } const q = computed(rules, null, ctx, 'inline', null), c = q.map.get('content'); if (!c || c === 'none') { if (b) trash.push(b); return null; } const t = resolve(c, ctx.vars).replace(/^['"]|['"]$/g, ''); if (!b) return newBox(q.css, t); wear(b, q.css); say(b, t); return b; };
  if (plain) {
    for (const t of n.texts.values()) trash.push(t); n.texts.clear();
    const br = n.childNodes.some((c) => c instanceof El); say(n.box, n.childNodes.map((c) => (c instanceof Text ? c.data : '\n')).join(''));
    if (br) wear(n.box, style + 'white-space:pre-line;');
  } else {
    say(n.box, '');
    n.before = pe(n.before, bf); if (n.before) list.push(n.before);
    for (const c of n.childNodes) {
      if (c instanceof Text || (c as El).localName === 'br') {
        const t = c instanceof Text ? c.data : '\n'; if (t === '') continue;
        const s = ctx.flow === 'flex' ? 'display:block;' : t === '\n' ? 'display:inline;white-space:pre-line;' : 'display:inline;'; let b = n.texts.get(c);
        if (!b) n.texts.set(c, (b = newBox(s, t))); else { wear(b, s); say(b, t); } list.push(b);
      } else { const e = c as El; paint(e, ctx); list.push(e.box!); }
    }
    n.after = pe(n.after, af); if (n.after) list.push(n.after);
  }
  arrange(n, list);
}
function arrange(n: El, list: Box[]) { const k = list.map(idOf).join(); if (k !== n.kids) { n.box!.children = list; n.kids = k; } }

/** 小さな線画（印と相場の線）は、一度だけ画用紙に描いて絵として貼る */
const inked = new Map<string, string>();
function drawSvg(n: El, ctx: Ctx) {
  const [, , vw, vh] = (n.attrs.get('viewBox') ?? '0 0 24 24').split(' ').map(Number) as [number, number, number, number];
  const shapes = n.childNodes.filter((c): c is El => c instanceof El).map((c) => (c.localName === 'path' ? c.attrs.get('d')! : 'M' + (c.attrs.get('points') ?? '').split(' ').join('L')));
  const g = computed(gather(n)[0], null, ctx, 'block', null).map, wide = n.classes.has('spark'), sw = wide ? 1.8 : parseFloat(resolve(g.get('stroke-width') ?? '1.7', ctx.vars)), col = resolve(ctx.color, ctx.vars), key = shapes.join('|') + col + sw;
  if (!shapes.length) return;
  const put = (u: string) => { if (n.box) { const s = n.box.style.replace(/background-image:url\('blob[^;]*;[^;]*;[^;]*;/, ''); wear(n.box, `${s}background-image:url('${u}');background-size:100% 100%;background-repeat:no-repeat;`); } };
  const have = inked.get(key); if (have) { put(have); return; }
  const k = 4, cv = new OffscreenCanvas(vw * k, vh * k), c = cv.getContext('2d')!; c.scale(k, k); c.strokeStyle = col; c.lineWidth = sw; c.lineJoin = 'round'; c.lineCap = 'round'; for (const s of shapes) c.stroke(new Path2D(s));
  void cv.convertToBlob().then((b) => { const u = URL.createObjectURL(b); inked.set(key, u); put(u); });
}
function drawInput(n: Input, ctx: Ctx) {
  const z = ctx.zoom, px = (v: number) => num(v * z) + 'px';
  if (n.type === 'range') {
    const lo = +(n.attrs.get('min') ?? 0), hi = +(n.attrs.get('max') ?? 100), at = Math.max(0, Math.min(1, (+n.value - lo) / (hi - lo))) * 100;
    if (!n.extra.length) n.extra = [newBox('display:block;'), newBox('display:block;'), newBox('display:block;')];
    wear(n.extra[0]!, `display:block;position:absolute;left:0;right:0;top:50%;height:${px(6)};margin-top:${px(-3)};border-radius:9px;background:#1b27472e;pointer-events:none;`);
    wear(n.extra[1]!, `display:block;position:absolute;left:0;width:${num(at)}%;top:50%;height:${px(6)};margin-top:${px(-3)};border-radius:9px;background:#0d7f92;pointer-events:none;`);
    wear(n.extra[2]!, `display:block;position:absolute;left:${num(at)}%;top:50%;width:${px(20)};height:${px(20)};margin:${px(-10)} 0 0 ${px(-10)};border-radius:50%;background:#fffaf0;box-shadow:0 1px 5px #0b143080,inset 0 0 0 ${px(3)} #0d7f92;pointer-events:none;`);
    arrange(n, n.extra);
  } else if (n.type === 'checkbox') {
    if (!n.extra.length) n.extra = [newBox('display:block;', '')];
    wear(n.extra[0]!, `display:${n.checked ? 'block' : 'none'};position:absolute;left:22%;top:22%;right:22%;bottom:22%;border-radius:${px(3)};background:#0d7f92;pointer-events:none;`); arrange(n, n.extra);
  } else say(n.box!, String(n.value ?? ''));
}

const media: boolean[] = [];
const measure = () => { vw = W; vh = H;  RULES.media.forEach((q: string, i: number) => { media[i] = [...q.matchAll(/\((max|min)-(width|height):\s*(\d+)px\)/g)].every(([, m, a, v]) => { const x = a === 'width' ? W : H; return m === 'max' ? x <= +v! : x >= +v!; }); }); };
let rootBox: Box | null = null;
function flush() {
  if (!dirtyAny) return; dirtyAny = false;
  const top: Ctx = { vars: {}, zoom: 1, fam: '', weight: 0, color: '#000', flow: 'block' };
  // 一番外は紙ではなく景色なので、背景は持たせない
  const walk = (n: El, up: Ctx) => { if (n.dirty || !n.ctx) { paint(n, up); return; } for (const c of n.childNodes) if (c instanceof El && !/^display:none/.test(n.box ? dress.get(n.box) ?? '' : '')) walk(c, n.ctx); };
  walk(html, top);
  if (!rootBox) { rootBox = html.box!; }
  for (const b of trash.splice(0)) destroy(b);
}

// ---- 毎フレーム：大きさ・押す・載せる・つまむ ----
const wins = new Map<string, Set<(e: Ev) => void>>();
export const winOn = (t: string, f: (e: Ev) => void) => { let s = wins.get(t); if (!s) wins.set(t, (s = new Set())); s.add(f); };
export const winOff = (t: string, f: (e: Ev) => void) => { wins.get(t)?.delete(f); };
export const winSend = (e: Ev) => { e.target ??= doc.activeElement as El; for (const f of [...(wins.get(e.type) ?? [])]) f(e); return true; };
let rafs: [number, (t: number) => void][] = [], rid = 0, clock = 0;
export const nextFrame = (f: (t: number) => void) => { rafs.push([++rid, f]); return rid; };
export const dropFrame = (i: number) => { rafs = rafs.filter(([k]) => k !== i); };
export const now = () => clock;
export const size = () => [W, H] as const;
let wasHot: El | null = null, armed: El | null = null, sx = 0, sy = 0, slid = false;

let railWas = '';
/** Spawn 側のメニューが右上に載る幅。上の帯だけに掛かるなら --rail、下まで続くなら --side も空ける */
export const rail = { fake: null as number[][] | null };
function dodge() {
  const z = parseFloat(html.style.getPropertyValue('--z')) || 1; let top = 0, side = 0;
  for (const [x, y, w, h] of (rail.fake ?? canvas.cutouts ?? []) as [number, number, number, number][]) if (x > W * 0.5 && w < W * 0.4) { if (y < 64 * z) top = Math.max(top, W - x); if (y + h > 110 * z) side = Math.max(side, W - x); }
  const k = `${top}|${side}|${z}`; if (k === railWas) return; railWas = k;
  html.style.setProperty('--rail', num(top / z) + 'px'); html.style.setProperty('--side', num(side / z) + 'px'); winSend(new Ev('resize'));
}
export function frame(dt: number, touch: boolean, moved: boolean, mx = 0, my = 0) {
  clock += dt * 1000;
  if (canvas.width !== W || canvas.height !== H) { W = canvas.width; H = canvas.height; measure(); html.touch(); winSend(new Ev('resize')); }
  dodge();
  if (moved && !touch) winSend(new Ev('pointermove', { clientX: mx, clientY: my }));
  // 指の下にある物。入れ子なら一番内側だけを数える
  let hot: El | null = null, hit: El | null = null; const pressed: El[] = [], let_go: El[] = [];
  if (armed && touch && Math.hypot(mx - sx, my - sy) > 14) slid = true;
  for (const n of [...live]) {
    const b = n.box; if (!b) continue;
    const on = !!b.hover?.on && !touch;
    if (on !== n.hot) { n.hot = on; n.touch(); if (!on) { n.down = false; const e = new Ev('pointerleave'); if (n.on.has('pointerleave')) { e.target = e.currentTarget = n; for (const f of [...n.on.get('pointerleave')!]) f.call(n, e); } } }
    if (on && moved && n.on.has('pointermove')) { const e = new Ev('pointermove', { clientX: b.hover!.x, clientY: b.hover!.y }); e.target = e.currentTarget = n; for (const f of [...n.on.get('pointermove')!]) f.call(n, e); }
    if (on && n.localName === 'button' && !n.disabled) hot = n;
    if (b.press) {
      const held = !!b.press.held; if (held !== n.down) { n.down = held; n.touch(); }
      if (b.press.pressed) pressed.push(n); if (b.press.released) let_go.push(n);
      if (n instanceof Input && n.type === 'range') { if (held && b.hover) { const lo = +(n.attrs.get('min') ?? 0), hi = +(n.attrs.get('max') ?? 100), was = n.value; n.put(lo + b.hover.x * (hi - lo)); if (n.value !== was) n.dispatchEvent(new Ev('input')); } if (b.press.released) n.dispatchEvent(new Ev('pointerup')); }
    }
    if (b.textInput && b.text !== String(n.value ?? '')) { n.value = b.text; words.set(b, b.text); n.dispatchEvent(new Ev('input')); }
  }
  for (const n of pressed) if (!hit || hit.contains(n)) hit = n;
  // 触れた物を覚え、同じ物の上で離したら1回。指を滑らせたら（巻き取り）数えない
  if (hit) { armed = hit; sx = mx; sy = my; slid = false; }
  if (armed && let_go.includes(armed)) { const n = armed; armed = null; if (!slid && n.box && !(n instanceof Input && n.type === 'range')) n.click(); }
  if (hot !== wasHot) { wasHot = hot; if (hot) winSend(new Ev('pointerover', { target: hot })); }
  const run = rafs; rafs = []; for (const [, f] of run) f(clock);
  flush();
}
export const refresh = () => html.touch();
W = canvas.width; H = canvas.height; measure();

// ---- 残りの代用品 ----
/** 保存。起動時に全部読み込んでおき、書くときだけ端末へ流す */
declare const storage: { read(n: string): Promise<Uint8Array | null>; write(n: string, v: string): Promise<void> };
const kept = new Map<string, string>();
export const shelf = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v); storage.write(k, v).catch(() => {}); } };
export const unpack = async (keys: string[]) => { await Promise.all(keys.map(async (k) => { try { const v = await storage.read(k); if (v) kept.set(k, new TextDecoder().decode(v)); } catch { /* 初めての端末 */ } })); };
/** 絵の先読みは Spawn が受け持つ。大きさだけ答える */
export class Picture { src = ''; naturalWidth = 1; naturalHeight = 1; async decode() { const a = (RULES.art as Record<string, { wh: [number, number] }>)[this.src]; if (a) [this.naturalWidth, this.naturalHeight] = a.wh; } }
export const win = { setTimeout: (f: () => void, ms?: number) => setTimeout(f, ms) as unknown as number, setInterval: (f: () => void, ms?: number) => setInterval(f, ms) as unknown as number };
/** 確認用：巻き取れる箱の様子 */
export const scrolls = () => { const out: string[] = []; const go = (n: El) => { const s = (n.box as unknown as { scroll?: { y: number; end: number } } | null)?.scroll; if (s) out.push([...n.classes].join('.') + ' ' + Math.round(s.y) + '/' + Math.round(s.end) + ' ' + (dress.get(n.box!) ?? '').match(/(overflow|max-height)[^;]*;/g)); for (const c of n.childNodes) if (c instanceof El) go(c); }; go(html); return out.join('\n'); };
