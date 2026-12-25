// 島の景色。絵を最大3枚の枠に流し込み、重ね・水面のゆらぎ・きらめき・夕暮れ・ぼかしを1枚の板の上で描く。
// 動かし方（どの絵をどこに）は spawn/world.ts が決め、knobs に書く。
const small = Math.min(canvas.width, canvas.height) < 600;
export const SIDE = small ? 1536 : 2560;
const make = (n) => { const c = new OffscreenCanvas(n, n), g = c.getContext("2d"); g.fillStyle = "#62b6e6"; g.fillRect(0, 0, n, n); return { c, g }; };
export const slots = [0, 1, 2].map(() => ({ big: make(SIDE), mid: make(512), soft: make(160) }));
export const schema = "bool";
export const local = true;
export const textures = {
  big0: { source: slots[0].big.c }, big1: { source: slots[1].big.c }, big2: { source: slots[2].big.c },
  mid0: { source: slots[0].mid.c }, mid1: { source: slots[1].mid.c }, mid2: { source: slots[2].mid.c },
  soft0: { source: slots[0].soft.c }, soft1: { source: slots[1].soft.c }, soft2: { source: slots[2].soft.c },
};
export const vertexCount = 6;
export const pipeline = { depthCompare: "always", depthWriteEnabled: false };
/** 0:画面の幅・高さ・時刻・枚数 / 1:赤・閃光・水面の強さ / 以降は1枚につき2行（x,y,w,h と 枠番号・濃さ・海の高さ・ぼけ） */
export const knobs = new Float32Array(32);
export const buffers = { knobs };
export const pointerEvents = "none";
export const shader = `
var<storage, read> knobs: array<vec4f>;
struct VertexOutput { at: vec3f }
fn vertex(v: VertexInput, k: Thing) -> VertexOutput { return VertexOutput(toWorld(vec3f(quad(v.vertexIndex) - 0.5, 0.0), k)); }
fn grain(q: vec2f) -> f32 { var p = fract(q * vec2f(123.34, 345.45)); p += dot(p, p + 34.35); return fract(p.x * p.y); }
fn swell(p: vec2f) -> f32 { let i = floor(p); var f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(grain(i), grain(i + vec2f(1., 0.)), f.x), mix(grain(i + vec2f(0., 1.)), grain(i + vec2f(1., 1.)), f.x), f.y); }
fn wetness(c: vec3f) -> f32 { return smoothstep(.10, .26, c.b - c.r) * smoothstep(-.02, .10, c.b - c.g * .82) * smoothstep(-.02, .08, c.g - c.r + .10); }
fn fold(u: vec2f) -> vec2f { let m = abs(u) % vec2f(2.); return 1. - abs(m - 1.); }
fn toEye(c: vec3f) -> vec3f { return pow(max(c, vec3f(0.)), vec3f(1. / 2.2)); }
fn toLight(c: vec3f) -> vec3f { return pow(max(c, vec3f(0.)), vec3f(2.2)); }
fn plate(n: f32, uv: vec2f, gx: vec2f, gy: vec2f) -> vec3f {
  let u = fold(uv);
  if (n < .5) { return toEye(textureSampleGrad(big0, linearSampler, u, gx, gy).rgb); }
  if (n < 1.5) { return toEye(textureSampleGrad(big1, linearSampler, u, gx, gy).rgb); }
  return toEye(textureSampleGrad(big2, linearSampler, u, gx, gy).rgb);
}
fn thin(n: f32, u: vec2f) -> vec3f {
  if (n < .5) { return textureSampleLevel(soft0, linearSampler, u, 0.).rgb; } if (n < 1.5) { return textureSampleLevel(soft1, linearSampler, u, 0.).rgb; }
  return textureSampleLevel(soft2, linearSampler, u, 0.).rgb;
}
fn hazy(n: f32, uv: vec2f, k: f32) -> vec3f {
  let u = fold(uv); var a: vec3f; let e = .8 / 160.;
  if (n < .5) { a = textureSampleLevel(mid0, linearSampler, u, 0.).rgb; } else if (n < 1.5) { a = textureSampleLevel(mid1, linearSampler, u, 0.).rgb; } else { a = textureSampleLevel(mid2, linearSampler, u, 0.).rgb; }
  if (k < .01) { return toEye(a); }
  var b = thin(n, u) * 4.;
  b += (thin(n, u + vec2f(e, 0.)) + thin(n, u - vec2f(e, 0.)) + thin(n, u + vec2f(0., e)) + thin(n, u - vec2f(0., e))) * 2.;
  b += thin(n, u + vec2f(e, e)) + thin(n, u - vec2f(e, e)) + thin(n, u + vec2f(e, -e)) + thin(n, u + vec2f(-e, e));
  return toEye(mix(a, b / 16., k));
}
fn fragment(c: VertexOutput) -> vec4f {
  let res = knobs[0].xy; let s = c.pixel.xy / mainCamera.resolution.xy; let t = knobs[0].z; var o = vec3f(.56, .81, .95);
  for (var i = 0; i < i32(knobs[0].w); i++) {
    let box = knobs[2 + i * 2]; let q = knobs[3 + i * 2]; let uv = (s * res - box.xy) / box.zw; let px = 1. / box.zw; let gs = res / mainCamera.resolution.xy * px * .6; let gx = vec2f(gs.x, 0.); let gy = vec2f(0., gs.y);
    let sea = q.z; let blur = q.w; var e: vec3f;
    if (blur < .98) {
      e = plate(q.x, uv, gx, gy);
      if (knobs[1].z > 0. && uv.y > sea && blur < .4) {
        let far = select(1., smoothstep(sea, 1., uv.y), sea > 0.); let k = mix(2.2, 1., far); let w2 = uv * vec2f(46., 64.) * k;
        let a = swell(w2 + vec2f(t * .35, t * .22)); let b = swell(w2 * 1.9 - vec2f(t * .3, -t * .26));
        let w = wetness(e) * select(1., smoothstep(sea, sea + .08, uv.y), sea > 0.); let d = (vec2f(a, b) - .5) * px * vec2f(9., 6.) * mix(.35, 1., far); let r = plate(q.x, uv + d, gx, gy);
        e = mix(e, r, w * wetness(r)); let g = uv * vec2f(420., 640.) * k; let sp = swell(g + vec2f(t * .5, 0.)) * swell(g * .53 - vec2f(0., t * .6)) * swell(uv * vec2f(9., 13.) + t * .05);
        e += w * vec3f(1., .97, .88) * smoothstep(.40, .72, sp) * .42 * mix(.4, 1., far); e += w * .035 * (swell(uv * vec2f(26., 40.) * k + vec2f(-t * .16, t * .2)) - .5) * 2.;
      }
    }
    if (blur > .02) { let h = hazy(q.x, uv, smoothstep(.4, 1., blur)); e = mix(e, h, smoothstep(.0, .5, blur)); }
    o = mix(o, e, q.y);
  }
  let v = s - .5; o = mix(o, o * vec3f(1.12, .42, .40), knobs[1].x * smoothstep(.12, .55, dot(v, v))); o = mix(o, vec3f(1.), knobs[1].y);
  return vec4f(toLight(o), 1.);
}
`;
spawn({ camera: 0, at: [1, 0, 0, 50], rotation: [0, 0, 0], size: [10, 10, 100] });
spawn({ scene: true, at: [1, 0, 0, 0], size: [120, 120, 1] });
