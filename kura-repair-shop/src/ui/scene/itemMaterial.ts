/**
 * 品物の表面。下地の質感に、汚れ・割れ・漆・金・錆・艶のマスクをその場で重ねる。
 * MeshPhysicalMaterial の光の計算はそのまま使い、色・粗さ・金属・法線だけを差し替える。
 */
import * as THREE from 'three';
import { READS, ROWS, STEPS, kindOf, type FinishId, type FormId, type Truth } from '../../engine';
import { N } from '../../craft/atlas';
import { clueTex, glaze, markTex, tile } from './textures';

const HEAD = /* glsl */ `
uniform sampler2D uMask, uMap2, uDetail, uMark;
uniform float uStep, uTime, uGuide, uHandR, uHandTone, uLeft, uMarkOn, uCoat, uRich, uDone, uMicro;
uniform vec3 uLine, uHand, uClay;
uniform vec4 uMarkUv;
uniform sampler2D uClues; uniform vec4 uClueUv[3]; uniform vec2 uClueCell[3]; uniform vec3 uClueOn, uClueSeen; uniform float uClueGlow;
varying vec3 vObj; varying vec3 vObjN; varying float vWall;
float kLine, kDirt, kGloss, kCoatR; vec3 kGlow;
vec3 kDet(float s){ vec3 w=pow(abs(vObjN)+.001,vec3(4.)); w/=w.x+w.y+w.z; vec3 p=vObj*s; return texture2D(uDetail,p.zy).rgb*w.x+texture2D(uDetail,p.xz).rgb*w.y+texture2D(uDetail,p.xy).rgb*w.z; }
float kEdge(float g,float n){ return smoothstep(.33,.47,g+(n-.5)*.05); }
/* 汚れの縁を、細かな粒で崩す。粗いマスクでも、際がぼけない */
float kGrime(float d,float n){ return smoothstep(n*.5,n*.5+.28,d*1.12-.04); }
float kH(vec2 uv,float n){
  vec4 m=texture2D(uMask,uv); vec4 s=texture2D(uMap2,uv);
  #if KIND==0
    return kGrime(m.r,n)*(.006+.006*n)+.011*smoothstep(.12,1.,m.g)*(1.-vWall)-.004*smoothstep(.86,.97,s.r)*(1.-m.g);
  #elif KIND==1
    return (s.a-.5)*.055*(1.-m.b)-.006*smoothstep(.86,.95,s.r)*(1.-m.g)+.003*smoothstep(.2,.6,m.g);
  #elif KIND==2
    return .009*smoothstep(.2,.75,m.g)+.0006*n*m.r;
  #else
    return kGrime(m.r,n)*(.008+.02*n)+.006*s.g*(1.-m.a)*n;
  #endif
}
vec3 kBump(vec3 n,float hx,float hy,float face){ vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition); vec3 a=cross(dy,n),b=cross(n,dx); float d=dot(dx,a)*face; vec3 g=sign(d)*(hx*a+hy*b); vec3 q=abs(d)*n-g; return dot(q,q)>1e-20?normalize(q):n; }
`;
/** 色と、後で使う値を決める */
const COLOR = /* glsl */ `
vec4 mk=texture2D(uMask,vMapUv); vec4 st=texture2D(uMap2,vMapUv);
vec3 det=kDet(1.7), det2=kDet(6.); float grain=det.r*.6+det2.r*.4;
kLine=0.; kDirt=0.; kGloss=0.; kCoatR=.04; kGlow=vec3(0.);
float seam=smoothstep(.9,.97,st.r);
vec3 kBase=diffuseColor.rgb;
#if KIND==0
  float L=kEdge(mk.g,grain)*(1.-step(.5,vWall)); float V=kGrime(mk.r,grain);
  vec3 dust=mix(vec3(.3,.25,.185),vec3(.04,.034,.028),st.b); dust=mix(dust,vec3(.1,.075,.045),smoothstep(.35,.7,st.g)*.8); dust=mix(dust,vec3(.075,.105,.03),smoothstep(.72,.95,st.g)*smoothstep(.35,.7,st.b)*.85);
  float wet=uStep<.5?mk.b:0.;
  diffuseColor.rgb=mix(diffuseColor.rgb,dust*(.6+.8*grain),V*.96); diffuseColor.rgb=mix(diffuseColor.rgb,dust*1.3,smoothstep(0.,.3,mk.r)*.34*(.5+grain)*(1.-V));
  diffuseColor.rgb*=1.-.3*wet;
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.5,.48,.45),mk.a*.4*(.4+det2.b));
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.012,.008,.006),seam*(1.-L)*.92);
  kDirt=V; kGloss=wet;
#elif KIND==1
  float L=kEdge(mk.g,grain)*step(.0,1.); float V=mk.r;
  #ifdef SCREEN
  V*=1.-step(2.5,uStep);
  #endif
  vec3 stain=mix(vec3(.62,.42,.2),vec3(.34,.24,.13),smoothstep(.3,.9,V)); diffuseColor.rgb*=mix(vec3(1.),stain,smoothstep(.02,.7,V+(grain-.5)*.12*V)*.92);
  float mold=smoothstep(.55,.85,V)*smoothstep(.35,.75,det.b*.5+grain*.5); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.05,.06,.045),mold*.6);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.7,.6,.44),smoothstep(.0,.7,mk.a)*.75);
  float gap=smoothstep(.86,.92,st.r+(grain-.5)*.05);
  #ifdef DOUBLE_SIDED
  if(!gl_FrontFacing){ diffuseColor.rgb=vec3(.6,.5,.34)*(.82+.3*det.b); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.8,.68)*(.9+.2*det2.b),L*.9); }
  #endif
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.012,.009,.007),gap*(1.-L)*.95); if(gl_FrontFacing) diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.86+vec3(.05,.042,.03),gap*L);
  kDirt=0.;
  #ifdef SCREEN
  /* 焦げ：縁は茶に焼け、芯は炭になって箔が落ちている。その上に置く箔は、四角い継ぎ目を残す */
  { float on=step(2.5,uStep)*smoothstep(.3,.62,mk.r+(grain-.5)*.3), sc=st.b; vec3 raw=diffuseColor.rgb;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.17,.075,.025),smoothstep(.02,.5,sc)*.86); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.014,.011,.01)*(.6+grain),smoothstep(.45,.85,sc+(grain-.5)*.35)); kLine=smoothstep(.1,.6,sc)*.9;
    vec2 q=vec2(vObj.x,vObj.y)/.225; float sq=smoothstep(.03,.0,min(min(fract(q.x),1.-fract(q.x)),min(fract(q.y),1.-fract(q.y)))); float tone=.86+.24*texture2D(uDetail,floor(q)*.137).r;
    if(uRich<-.5){ diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.25+vec3(.012,.008,.004),on); kGloss=on; }
    else { vec3 lf=uLine*tone*(1.+.12*sq); diffuseColor.rgb=mix(diffuseColor.rgb,lf,on); kLine*=1.-on; kGloss=-on*(uRich>.25?.35:.8); }
    if(!gl_FrontFacing){ kLine=1.; kGloss=0.; } }
  #endif
#elif KIND==2
  float L=kEdge(mk.g,grain); float V=mk.r;
  float hair=smoothstep(.62,.8,texture2D(uDetail,vMapUv*vec2(3.,31.)).b)+smoothstep(.66,.8,texture2D(uDetail,vMapUv*vec2(27.,2.)+.3).b);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.17,.15,.13),V*(.38+.35*grain)); diffuseColor.rgb+=hair*V*.12;
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.24,.12,.05)*(.7+.6*grain),smoothstep(.15,.8,mk.a)*.9);
  kGloss=mk.b*step(.5,uStep); kDirt=V;
#else
  float L=0.; float V=kGrime(mk.r,grain); float pat=st.g*(1.-mk.a);
  #ifdef BRONZE
    vec3 pc=mix(vec3(.05,.15,.115),vec3(.2,.4,.31),grain); pat=smoothstep(.25,.75,pat+(grain-.5)*.35);
  #else
    vec3 pc=mix(vec3(.022,.021,.024),vec3(.07,.052,.04),grain);
  #endif
  diffuseColor.rgb=mix(diffuseColor.rgb,pc,pat*.86);
  float bare=smoothstep(.12,.7,mk.a); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.39,.36)*(.7+.5*det2.b),bare);
  vec3 rust=mix(vec3(.13,.032,.009),vec3(.4,.135,.03),smoothstep(.25,.8,det2.r*.5+grain*.5)); diffuseColor.rgb=mix(diffuseColor.rgb,rust,V);
  kGloss=step(.5,uStep)*mk.b; kDirt=V;
  #ifdef BRONZE
    diffuseColor.rgb*=1.-.22*kGloss;
  #else
    diffuseColor.rgb*=1.-.45*kGloss*(1.-uRich*.6);
  #endif
#endif
float kMetal=0., kRough=-1.;
#if KIND==0 || KIND==2
{
  /* 線：濡れた漆 → 研いだ漆 → 蒔いた金属 */
  vec3 ur=vec3(.022,.009,.005); float sand=mk.b, pow_=0.;
  #if KIND==0
    float gilt=step(3.5,uStep)*smoothstep(.25,.75,mk.b+(grain-.5)*.35);
    kRough=uStep<2.5?.07:mix(.55,.2,uStep>3.5?1.:sand);
  #else
    float gilt=1.; kRough=.3;
  #endif
  vec3 lc=mix(ur,uLine,gilt); diffuseColor.rgb=mix(diffuseColor.rgb,lc,L); kLine=L;
  /* 共直し：釉の色を合わせて、線を消す。近くで見ると、ほんの少しだけ明るい */
  if(uRich<-1.5&&gilt>0.){ diffuseColor.rgb=mix(diffuseColor.rgb,mix(ur,kBase*vec3(1.05,1.03,.98),gilt),L); kLine=L*.35; kRough=.24; }
  else if(uRich>=0.){ kMetal=gilt*.88; kRough=mix(kRough,.3+.2*det2.b,gilt); } else kRough=mix(kRough,.12,gilt);
}
#endif
if(vWall>.5){ diffuseColor.rgb=uClay*(.6+.8*grain); }
/* 隠れた銘。ルーペの下でだけ浮かぶ */
{ vec2 q=(vMapUv-uMarkUv.xy)*uMarkUv.zw+.5; if(all(greaterThan(q,vec2(0.)))&&all(lessThan(q,vec2(1.)))){ float a=texture2D(uMark,vec2(q.x,q.y)).r; float k=a*uMarkOn; diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.35+vec3(.10,.03,.015),k*.8); kGlow+=vec3(1.,.62,.2)*a*max(0.,uMarkOn-.55)*(.55+.45*sin(uTime*2.4)); } }
/* 手がかりの跡。いつも見えているが、小さい。レンズの下では、まだ見ていない跡の縁が光る */
for(int i=0;i<3;i++){ float on=i==0?uClueOn.x:i==1?uClueOn.y:uClueOn.z, was=i==0?uClueSeen.x:i==1?uClueSeen.y:uClueSeen.z; if(on<=0.||vWall>.5) continue; vec2 d=vMapUv-uClueUv[i].xy; d.x-=floor(d.x+.5); vec2 q=d*uClueUv[i].zw+.5; if(all(greaterThan(q,vec2(.01)))&&all(lessThan(q,vec2(.99)))){ vec4 a=texture2D(uClues,(uClueCell[i]+clamp(q,.02,.98))/3.); a.a*=on*smoothstep(.5,.4,length(q-.5)); diffuseColor.rgb=mix(diffuseColor.rgb,a.rgb,a.a); float r=length(q-.5); kGlow+=vec3(1.,.72,.3)*uClueGlow*(1.-was)*smoothstep(.05,.0,abs(r-.45))*(.5+.35*sin(uTime*2.6+float(i)*2.)); } }
/* なぞる線の道しるべと、道具が触れる輪 */
#if KIND<3
#ifdef SCREEN
if(uStep>2.5) kGlow+=vec3(1.,.55,.2)*uGuide*smoothstep(.2,.5,st.b)*(1.-smoothstep(.3,.5,mk.r))*(.16+.12*sin(uTime*3.)); else
#endif
kGlow+=vec3(1.,.6,.2)*uGuide*smoothstep(.84,.95,st.r)*(1.-smoothstep(.3,.5,uStep>3.5&&KIND==0?mk.b:(uStep>2.5&&KIND==0?mk.b:mk.g)))*(uStep>2.5&&KIND==0?smoothstep(.2,.32,mk.g):1.)*(.5+.4*sin(uTime*3.+vObj.y*9.));
#endif
if(uHandR>0.){ float d=distance(vObj,uHand); kGlow+=mix(vec3(.55,.75,.85)*.28,vec3(1.,.6,.2)*.7,uHandTone)*smoothstep(.014,.0,abs(d-uHandR)); }
/* あと少しのとき、落とし残した汚れが、ほのかに息をする */
if(uLeft!=0.&&vWall<.5) kGlow+=vec3(1.,.55,.18)*abs(uLeft)*(uLeft>0.?smoothstep(.12,.3,mk.r):smoothstep(.62,.25,mk.b)*.7)*(.2+.16*sin(uTime*3.2));
`;
const SURFACE = /* glsl */ `
#include <metalnessmap_fragment>
#if KIND==0
  roughnessFactor=mix(roughnessFactor,.96,max(kDirt,smoothstep(0.,.4,mk.r)*.7)); roughnessFactor=mix(roughnessFactor,.05,kGloss*(1.-kDirt)*.8); roughnessFactor=mix(roughnessFactor,.62,mk.a);
#elif KIND==1
  #ifdef SCREEN
  metalnessFactor*=1.-kLine; roughnessFactor=mix(roughnessFactor,.92,kLine); if(kGloss<0.){ metalnessFactor=mix(metalnessFactor,.8,step(.05,-kGloss)); roughnessFactor=mix(roughnessFactor,kGloss<-.5?.3:.52,step(.05,-kGloss)); } else roughnessFactor=mix(roughnessFactor,.5,kGloss*.6);
  if(!gl_FrontFacing) metalnessFactor=0.;
  #else
  metalnessFactor=0.;
  #endif
#elif KIND==2
  roughnessFactor=mix(mix(.34,.82,kDirt),.045,kGloss); roughnessFactor=mix(roughnessFactor,.8,smoothstep(.15,.8,mk.a));
#else
  roughnessFactor=mix(roughnessFactor,.72,st.g*(1.-mk.a)*.6); metalnessFactor*=1.-st.g*(1.-mk.a)*.8; roughnessFactor=mix(roughnessFactor,.3,smoothstep(.12,.7,mk.a)); metalnessFactor=mix(metalnessFactor,1.,smoothstep(.12,.7,mk.a));
  roughnessFactor=mix(roughnessFactor,.97,kDirt); metalnessFactor*=1.-kDirt; roughnessFactor=mix(roughnessFactor,uRich>.5?.24:.4,kGloss*.8);
#endif
#if KIND==0 || KIND==2
  roughnessFactor=mix(roughnessFactor,kRough,kLine); metalnessFactor=mix(metalnessFactor,kMetal,kLine);
#endif
if(vWall>.5){ roughnessFactor=1.; metalnessFactor=0.; }
`;
const NORMAL = /* glsl */ `
#include <normal_fragment_maps>
{ vec3 kn=normal; vec2 ux=dFdx(vMapUv),uy=dFdy(vMapUv); float h0=kH(vMapUv,grain); normal=mix(normal,nonPerturbedNormal,max(kLine,kDirt)*.8);
  if(vWall<.5) { float mi=uMicro*(1.-max(kLine,kDirt)); normal=kBump(normalize(normal),kH(vMapUv+ux,grain)-h0+dFdx(grain)*mi,kH(vMapUv+uy,grain)-h0+dFdy(grain)*mi,faceDirection); }
  /* 金粉の粒が、角度によって別々に光る */
  float sp=kLine*kMetal; if(sp>0.){ vec3 j=vec3(det2.b-.5,kDet(9.).b-.5,det2.r-.5); normal=normalize(normal+j*.62*sp); } }
`;

export type ItemUniforms = Record<'uMask' | 'uMap2' | 'uDetail' | 'uMark' | 'uStep' | 'uTime' | 'uGuide' | 'uHandTone' | 'uLeft' | 'uHandR' | 'uMarkOn' | 'uCoat' | 'uMicro' | 'uRich' | 'uDone' | 'uLine' | 'uHand' | 'uClay' | 'uMarkUv' | 'uClues' | 'uClueUv' | 'uClueCell' | 'uClueOn' | 'uClueSeen' | 'uClueGlow', THREE.IUniform>;
const COAT: Record<FormId, [number, number]> = { raku: [0.35, 0.3], shino: [0.45, 0.22], seiji: [0.85, 0.05], imari: [1, 0.03], bizen: [0, 0.5], sansui: [0, 1], sho: [0, 1], natsume: [1, 0.03], kinrinji: [1, 0.04], wan: [1, 0.05], tetsubin: [0, 1], kodo: [0, 1], ninsei: [0.7, 0.1], kenzan: [0.4, 0.22], byobu: [0, 1] };
const CLAY: Partial<Record<FormId, number>> = { raku: 0x6b4a36, shino: 0xb59a78, seiji: 0x9b958a, imari: 0xe4e0d6, bizen: 0x6e4230, ninsei: 0xc9b79a, kenzan: 0xa98d6a };
/** 近づいたときだけ見える、肌の粒の深さ */
const MICRO: Partial<Record<FormId, number>> = { raku: 0.0005, shino: 0.0003, bizen: 0.0014, tetsubin: 0.001, kodo: 0.0004, kenzan: 0.0003 };
export const LINE_COLOR: Partial<Record<FinishId, number>> = { gold: 0xf7bd4c, silver: 0xe6e2da, red: 0x9c1d12, yobi: 0xf7bd4c, leaf: 0xe9ad44, toned: 0xa87b38 };

export function byteTex(d: Uint8Array): THREE.DataTexture {
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); t.wrapS = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
export class ItemMaterial extends THREE.MeshPhysicalMaterial {
  readonly u: ItemUniforms;
  constructor(readonly form: FormId, mask: THREE.Texture, map2: THREE.Texture, mark: readonly [number, number, number, number], /** 呼継ぎの破片は、本体の値を分け合う */ share?: ItemUniforms) {
    const s = glaze(form)!, kind = { ceramic: 0, scroll: 1, lacquer: 2, metal: 3, screen: 1 }[kindOf(form)], screen = kindOf(form) === 'screen', [cc, cr] = COAT[form];
    super({ map: s.map, normalMap: s.normal, roughnessMap: s.orm, metalnessMap: s.orm, roughness: 1, metalness: 1, clearcoat: cc, clearcoatRoughness: cr, side: kind === 1 ? THREE.DoubleSide : THREE.FrontSide, envMapIntensity: 1 });
    this.u = {
      uMask: { value: mask }, uMap2: { value: map2 }, uDetail: { value: tile('detail').map }, uMark: { value: markTex(form) }, uStep: { value: 0 }, uTime: { value: 0 }, uGuide: { value: 0 }, uHandR: { value: 0 }, uHandTone: { value: 0 }, uLeft: { value: 0 }, uMarkOn: { value: 0 },
      uCoat: { value: cc }, uMicro: { value: MICRO[form] ?? 0 }, uRich: { value: 0 }, uDone: { value: 0 }, uLine: { value: new THREE.Color(LINE_COLOR.gold) }, uHand: { value: new THREE.Vector3() }, uClay: { value: new THREE.Color(CLAY[form] ?? 0x888888) }, uMarkUv: { value: new THREE.Vector4(...mark) },
      uClues: { value: clueTex(kindOf(form)) }, uClueUv: { value: [0, 1, 2].map(() => new THREE.Vector4(0, 0, 1, 1)) }, uClueCell: { value: [0, 1, 2].map(() => new THREE.Vector2()) }, uClueOn: { value: new THREE.Vector3() }, uClueSeen: { value: new THREE.Vector3() }, uClueGlow: { value: 0 },
    };
    if (share) this.u = { ...share, uClay: this.u.uClay, uMicro: this.u.uMicro, uClueOn: { value: new THREE.Vector3() }, uMarkOn: { value: 0 } };
    this.defines = { ...this.defines, KIND: kind, ...(form === 'kodo' ? { BRONZE: '' } : {}), ...(screen ? { SCREEN: '' } : {}) };
    // 皺は形そのものも波打たせる
    const wave = kind === 1 ? '{ float w=texture2D(uMap2,uv).a*(1.-texture2D(uMask,uv).b); transformed+=objectNormal*(w-.5*(1.-texture2D(uMask,uv).b))*.09; }' : '';
    this.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, this.u);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float wall; uniform sampler2D uMask,uMap2; varying vec3 vObj; varying vec3 vObjN; varying float vWall;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvObj=position; vObjN=normal; vWall=wall; ${wave}`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n#define nonPerturbedNormal kNp\nvec3 kNp;`).replace('#include <metalnessmap_pars_fragment>', `#include <metalnessmap_pars_fragment>\n${HEAD}`)
        .replace('#include <map_fragment>', `#include <map_fragment>\n${COLOR}`).replace('#include <metalnessmap_fragment>', SURFACE).replace('#include <normal_fragment_maps>', NORMAL)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=kGlow;')
        .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\n material.clearcoat*=(1.-kDirt)*(1.-kLine)*(1.-step(.5,vWall));\n #if KIND==2\n material.clearcoat*=kGloss*(1.-smoothstep(.15,.8,mk.a));\n #endif\n#endif`);
      // 極端に寝た面で計算が壊れた点を黒に留め、にじみの処理へ流さない
      sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\nif(!(dot(gl_FragColor.rgb,vec3(1.))<1e5)) gl_FragColor.rgb=vec3(0.); gl_FragColor.rgb=clamp(gl_FragColor.rgb,vec3(0.),vec3(40.));');
      // three が宣言する同名の変数を、先に宣言したものへ寄せる
      sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('vec3 nonPerturbedNormal = normal;', 'kNp = normal;'));
    };
    this.customProgramCacheKey = () => `kura-${kind}-${form === 'kodo'}-${screen}`;
  }
  /** 工程と仕上げを反映する */
  dress(step: number, finish: FinishId | null, done: boolean, richGold: boolean) {
    const k = kindOf(this.form), u = this.u;
    u.uStep.value = step; u.uDone.value = done && step >= STEPS[k].length ? 1 : 0;
    (u.uLine.value as THREE.Color).set(finish === 'gold' && richGold ? 0xf2a630 : LINE_COLOR[finish ?? 'gold'] ?? 0xf0b445);
    // 朱漆は金属ではないので負の値で知らせる。鉄では椿油の艶を表す
    u.uRich.value = finish === 'red' || finish === 'scar' ? -1 : finish === 'tomo' ? -2 : finish === 'oil' ? 1 : finish === 'toned' ? 0.5 : 0;
  }
  /** 品に残る跡を、読みの組み合わせに合わせて貼る。上から素性・わけ・手 */
  sign(truth: Truth, uv: readonly (readonly [number, number, number, number])[]) {
    ROWS.forEach((r, k) => { (this.u.uClueUv.value as THREE.Vector4[])[k]!.set(...uv[k]!); (this.u.uClueCell.value as THREE.Vector2[])[k]!.set((READS[r] as readonly string[]).indexOf(truth[r]), 2 - k); }); (this.u.uClueOn.value as THREE.Vector3).set(1, 1, 1);
  }
}
