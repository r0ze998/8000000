/**
 * 品物の表面。下地の質感に、汚れ・割れ・漆・金・錆・艶のマスクをその場で重ねる。
 * MeshPhysicalMaterial の光の計算はそのまま使い、色・粗さ・金属・法線だけを差し替える。
 */
import * as THREE from 'three';
import { ROWS, STEPS, kindOf, proofOf, type FinishId, type FormId, type StepId, type Trace, type Truth } from '../../engine';
import { N } from '../../craft/atlas';
import { clueTex, glaze, markTex, tile } from './textures';

const HEAD = /* glsl */ `
uniform sampler2D uMask, uMap2, uDetail, uMark, uZone;
/* 来歴：わけ（1 打った・2 火・3 年月）、前の手（1 膠・2 漆）、固めたか、差し込みの工程の番号、使われた姿（1 浮き・2 燻み） */
uniform float uCauseK, uPastK, uFirm, uStage, uWorn;
/* 割れ目に詰めたもの（1 麦漆・2 研いだ錆漆）、欠けを埋めたか、語りの場面での金の磨き上がり */
uniform float uFill, uKoku, uShine;
uniform float uStep, uTime, uGuide, uHandR, uHandTone, uLeft, uMarkOn, uCoat, uRich, uDone, uMicro;
uniform vec3 uLine, uHand, uClay;
uniform vec4 uMarkUv;
uniform sampler2D uClues; uniform vec4 uClueUv[3]; uniform vec2 uClueCell[3]; uniform vec3 uClueOn, uClueSeen; uniform float uClueGlow;
varying vec3 vObj; varying vec3 vObjN; varying float vWall;
float kLine, kDirt, kGloss, kCoatR; vec3 kGlow;
#ifdef TALE
/* 語りの場面：漆の進み・金の進み・割れ目の見え方・金を渡る照り。順は uZone に入っている（R 漆・G 金） */
uniform vec4 uFront;
#endif
vec4 kMask(vec2 uv){ vec4 m=texture2D(uMask,uv);
  #ifdef TALE
  vec2 q=texture2D(uZone,uv).rg; m.g=(1.-smoothstep(.25,1.65,(1.-m.g)*4.))*smoothstep(q.r-.004,q.r+.008,uFront.x); m.b=smoothstep(q.g-.02,q.g+.06,uFront.y);
  #endif
  return m; }
/* 錆漆の色 */
vec3 kSabi(float g){ return vec3(.17,.108,.07)*(.72+.56*g); }
vec3 kDet(float s){ vec3 w=pow(abs(vObjN)+.001,vec3(4.)); w/=w.x+w.y+w.z; vec3 p=vObj*s; return texture2D(uDetail,p.zy).rgb*w.x+texture2D(uDetail,p.xz).rgb*w.y+texture2D(uDetail,p.xy).rgb*w.z; }
float kEdge(float g,float n){ return smoothstep(.33,.47,g+(n-.5)*.05); }
/* 汚れの縁を、細かな粒で崩す。粗いマスクでも、際がぼけない */
float kGrime(float d,float n){ return smoothstep(n*.5,n*.5+.28,d*1.12-.04); }
float kH(vec2 uv,float n){
  vec4 m=kMask(uv); vec4 s=texture2D(uMap2,uv);
  #ifdef TALE
  s.r*=uFront.z;
  #endif
  #if KIND==0
    float pit=uCauseK>.5&&uCauseK<1.5?texture2D(uZone,uv).g*(1.-smoothstep(.2,.6,m.g))*(1.-vWall)*(.85+.3*n):0.;
    pit*=1.-uKoku*step(3.5,uStep); float flat_=step(2.5,uStep)*step(uStep,3.5)*m.b;
    return -.016*pit+ kGrime(m.r,n)*(.006+.006*n)+.013*smoothstep(.12,1.,m.g)*(1.-.8*flat_)*(1.-vWall)-.004*smoothstep(.86,.97,s.r)*(1.-m.g)*(1.-.45*uFill);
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
vec4 mk=kMask(vMapUv); vec4 st=texture2D(uMap2,vMapUv);
#ifdef TALE
st.r*=uFront.z;
#endif
vec3 det=kDet(1.7), det2=kDet(6.); float grain=det.r*.6+det2.r*.4;
kLine=0.; kDirt=0.; kGloss=0.; kCoatR=.04; kGlow=vec3(0.);
float seam=smoothstep(.9,.97,st.r);
vec3 kBase=diffuseColor.rgb;
vec2 zn=texture2D(uZone,vMapUv).rg; float isBlow=step(.5,uCauseK)*step(uCauseK,1.5), isFire=step(1.5,uCauseK)*step(uCauseK,2.5), isTime=step(2.5,uCauseK), soaking=step(.5,uStage)*step(uStage,3.5)*(1.-step(1.5,uStage)*step(uStage,2.5)), tarn=step(1.5,uWorn);
float old=step(.5,uStep)*step(.5,uPastK)*smoothstep(.05,.22,zn.r)*(1.-tarn), kWet=0.;
#if KIND==0
  float L=kEdge(mk.g,grain)*(1.-step(.5,vWall)); float V=kGrime(mk.r,grain);
  if(tarn>.5) V=0.;
  /* 打った欠け・火の脆さ・年月の染み */
  { float chip=isBlow*smoothstep(.35,.7,zn.g+(grain-.5)*.3); diffuseColor.rgb=mix(diffuseColor.rgb,mix(uClay*(.55+.75*grain),kSabi(grain),uKoku*step(3.5,uStep)),chip*(1.-L)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8,.77,.7),isBlow*(1.-uKoku*step(3.5,uStep))*smoothstep(.1,.4,zn.g)*(1.-chip)*step(.52,det2.b)*.7*(1.-L));
    diffuseColor.rgb=mix(diffuseColor.rgb,mix(uClay*.42,vec3(.045,.036,.032),det.b)*(.6+.8*grain),isFire*smoothstep(.15,.85,zn.g+(grain-.5)*.7)*mix(.85,.5,uFirm)*(1.-L));
    diffuseColor.rgb*=mix(vec3(1.),vec3(.56,.36,.2),isTime*zn.g*.8*(1.-L)); }
  vec3 dust=mix(vec3(.3,.25,.185),vec3(.04,.034,.028),st.b); dust=mix(dust,vec3(.1,.075,.045),smoothstep(.35,.7,st.g)*.8); dust=mix(dust,vec3(.075,.105,.03),smoothstep(.72,.95,st.g)*smoothstep(.35,.7,st.b)*.85);
  /* 前の人の膠は黄ばんで透け、漆は飴色の筋で残る */
  dust=mix(dust,uPastK<1.5?mix(kBase,vec3(.52,.33,.09),.62)*(1.05-.35*mk.b*soaking):vec3(.3,.13,.03),old);
  float wet=uStep<.5||soaking>.5?mk.b:0.;
  diffuseColor.rgb=mix(diffuseColor.rgb,dust*(.6+.8*grain),V*.96); diffuseColor.rgb=mix(diffuseColor.rgb,dust*1.3,smoothstep(0.,.3,mk.r)*.34*(.5+grain)*(1.-V));
  diffuseColor.rgb*=1.-.3*wet;
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.5,.48,.45),mk.a*.4*(.4+det2.b));
  diffuseColor.rgb=mix(diffuseColor.rgb,uFill<1.5?mix(vec3(.012,.008,.006),vec3(.1,.052,.024)*(.6+.8*grain),uFill):kSabi(grain),seam*(1.-L)*.92);
  kDirt=V*(1.-.9*old); kGloss=max(wet,V*old);
#elif KIND==1
  float L=kEdge(mk.g,grain)*(1.-soaking); float V=mk.r*(1.-old), tape=old*smoothstep(.12,.3,mk.r)*(gl_FrontFacing?1.:0.);
  diffuseColor.rgb*=mix(vec3(1.),vec3(.66,.47,.29),isFire*zn.g*.75*(1.-.35*uFirm)*(.7+.6*grain)); kWet=mk.g*soaking; diffuseColor.rgb*=1.-.34*kWet;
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
  diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.9,.6,.22)+vec3(.1,.062,.012),tape*(.78+.3*grain)); kGloss=max(kWet*.7,tape*.9);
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
  float L=kEdge(mk.g,grain); float V=mk.r*(1.-old)*(1.-tarn), nis=old*smoothstep(.05,.3,mk.r+(grain-.5)*.1);
  { float ck=smoothstep(.6,.74,texture2D(uDetail,vMapUv*vec2(2.2,38.)).b)+.6*smoothstep(.62,.8,texture2D(uDetail,vMapUv*vec2(3.7,61.)+.4).b); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.33,.24,.17),clamp(isTime*zn.g*ck,0.,1.)*mix(.85,.22,uFirm)); }
  diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.1,.9,.5)+vec3(.034,.019,.0015)*(.35+1.3*det.b),nis);
  float hair=smoothstep(.62,.8,texture2D(uDetail,vMapUv*vec2(3.,31.)).b)+smoothstep(.66,.8,texture2D(uDetail,vMapUv*vec2(27.,2.)+.3).b);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.17,.15,.13),V*(.38+.35*grain)); diffuseColor.rgb+=hair*V*.12;
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.24,.12,.05)*(.7+.6*grain),smoothstep(.15,.8,mk.a)*.9);
  kGloss=max(mk.b*step(.5,uStep),nis*.75); kDirt=V;
#else
  float L=0.; float V=kGrime(mk.r,grain); float pat=st.g*(1.-mk.a);
  #ifdef BRONZE
    vec3 pc=mix(vec3(.05,.15,.115),vec3(.2,.4,.31),grain); pat=smoothstep(.25,.75,pat+(grain-.5)*.35);
  #else
    vec3 pc=mix(vec3(.022,.021,.024),vec3(.07,.052,.04),grain);
  #endif
  diffuseColor.rgb=mix(diffuseColor.rgb,pc,pat*.86);
  float bare=smoothstep(.12,.7,mk.a); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.39,.36)*(.7+.5*det2.b),bare);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.15,.05,.07)*(.6+.9*grain),isFire*smoothstep(.1,.8,zn.g+(grain-.5)*.5)*mix(.8,.3,uFirm));
  vec3 rust=mix(vec3(.13,.032,.009),vec3(.4,.135,.03),smoothstep(.25,.8,det2.r*.5+grain*.5)); rust=mix(rust,vec3(.009,.009,.012),old); diffuseColor.rgb=mix(diffuseColor.rgb,rust,V);
  kGloss=max(step(.5,uStep)*mk.b,V*old); kDirt=V*(1.-old);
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
  vec3 ur=vec3(.022,.009,.005); float sand=mk.b, shine=1., sink=0.;
  #if KIND==0
    /* 錆漆（埋める・研ぐ）→ 弁柄を混ぜた漆の薄い線 → 蒔いたままの粉 → 磨いた金。厚く溜まった漆には、粉が沈んで赤が勝つ */
    float gilt=uStep<4.5?0.:uStep<5.5?smoothstep(.25,.75,mk.b+(grain-.5)*.35):smoothstep(.2,.42,mk.b+(grain-.5)*.1); shine=uStep<5.5?0.:smoothstep(.56,.94,mk.b);
    float thick=smoothstep(.56,.82,mk.g+(grain-.5)*.06); sink=smoothstep(.7,.84,mk.g+(grain-.5)*.16+(det2.b-.5)*.1);
    if(uStep>1.5&&uStep<3.5){ ur=mix(kSabi(grain),kSabi(grain)*1.25,sand); kRough=mix(.92,.6,sand); }
    else if(uStep>3.5){ ur=uRich<-.5&&uRich>-1.5?uLine*mix(1.12,.5,thick):mix(vec3(.2,.024,.012),vec3(.052,.006,.004),thick); kRough=mix(.2,.035,thick); }
    else kRough=.07;
    #ifdef TALE
    /* 金の下に引く、弁柄を混ぜた赤い漆。蒔くまでは濡れて光る。粉の着いたばかりの際は明るい */
    gilt=smoothstep(.25,.75,mk.b+(grain-.5)*.35); shine=uShine; sink=0.; ur=vec3(.115,.011,.006); kRough=.06; { vec2 q=texture2D(uZone,vMapUv).rg; float e=(uFront.y-q.g)/.05, w=fract(q.r-uFront.w+.5)-.5; kGlow+=vec3(1.,.6,.2)*L*gilt*(step(uFront.y,1.1)*.7*exp(-e*e)+step(.001,uFront.w)*.42*exp(-w*w*(w>0.?2600.:120.))*(.6+.8*det2.b)); }
    #endif
  #else
    float gilt=1.; kRough=.3;
  #endif
  vec3 lc=mix(ur,uLine*mix(vec3(.5,.44,.42)*(.8+.4*grain),vec3(1.),shine),gilt*(1.-.86*sink)); gilt*=1.-.86*sink; { float tr=tarn*smoothstep(.1,.75,mk.r+(grain-.5)*.35); lc=mix(lc,mix(vec3(.085,.07,.078),vec3(.2,.13,.09),det.b),tr); kRough=mix(kRough,.5,tr); }
  diffuseColor.rgb=mix(diffuseColor.rgb,lc,L); kLine=L;
  /* 共直し：釉の色を合わせて、線を消す。近くで見ると、ほんの少しだけ明るい */
  if(uRich<-1.5&&gilt>0.){ diffuseColor.rgb=mix(diffuseColor.rgb,mix(ur,kBase*vec3(1.05,1.03,.98),gilt),L); kLine=L*.35; kRough=.24; }
  else if(uRich>=0.){ kMetal=gilt*mix(.3,.88,shine); kRough=mix(kRough,mix(.86,.3+.2*det2.b,shine),gilt); } else kRough=mix(kRough,mix(.6,.12,shine),gilt);
}
#endif
/* 割れ口。麦漆を塗った所は、飴色に濡れる */
float glued=0.;
if(vWall>.5){ glued=smoothstep(1.25,1.7,vWall+(grain-.5)*.3);
#ifdef TALE
glued=min(uFill,1.)*smoothstep(.2,.6,uFill+grain*.4);
#endif
diffuseColor.rgb=mix(uClay*(.6+.8*grain),vec3(.15,.07,.028)*(.6+.8*det2.b),glued); if(uStep>.5&&uStep<1.5&&uStage<.5) kGlow+=vec3(1.,.6,.2)*uGuide*(1.-glued)*(.17+.13*sin(uTime*3.)); }
/* 隠れた銘。ルーペの下でだけ浮かぶ */
{ vec2 q=(vMapUv-uMarkUv.xy)*uMarkUv.zw+.5; if(all(greaterThan(q,vec2(0.)))&&all(lessThan(q,vec2(1.)))){ float a=texture2D(uMark,vec2(q.x,q.y)).r; float k=a*uMarkOn; diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.35+vec3(.10,.03,.015),k*.8); kGlow+=vec3(1.,.62,.2)*a*max(0.,uMarkOn-.55)*(.55+.45*sin(uTime*2.4)); } }
/* 手がかりの跡。いつも見えているが、小さい。レンズの下では、まだ見ていない跡の縁が光る */
for(int i=0;i<3;i++){ float on=i==0?uClueOn.x:i==1?uClueOn.y:uClueOn.z, was=i==0?uClueSeen.x:i==1?uClueSeen.y:uClueSeen.z; if(on<=0.||vWall>.5) continue; vec2 d=vMapUv-uClueUv[i].xy; d.x-=floor(d.x+.5); vec2 q=d*uClueUv[i].zw+.5; if(all(greaterThan(q,vec2(.01)))&&all(lessThan(q,vec2(.99)))){ vec4 a=texture2D(uClues,(uClueCell[i]+clamp(q,.02,.98))/3.); a.a*=on*smoothstep(.5,.4,length(q-.5)); diffuseColor.rgb=mix(diffuseColor.rgb,a.rgb,a.a); float r=length(q-.5); kGlow+=vec3(1.,.72,.3)*uClueGlow*(1.-was)*smoothstep(.05,.0,abs(r-.45))*(.5+.35*sin(uTime*2.6+float(i)*2.)); } }
/* なぞる線の道しるべと、道具が触れる輪 */
#if KIND<3
#ifdef SCREEN
if(uStep>2.5) kGlow+=vec3(1.,.55,.2)*uGuide*smoothstep(.2,.5,st.b)*(1.-smoothstep(.3,.5,mk.r))*(.16+.12*sin(uTime*3.)); else
#endif
if(uStage>.5){
  float todo=uStage<2.5?zn.r*smoothstep(.06,.2,mk.r):uStage<3.5?smoothstep(.1,.4,zn.g)*(1.-smoothstep(.2,.5,KIND==1?mk.g:mk.b)):uStage<5.5?smoothstep(.1,.4,zn.g)*(1.-smoothstep(.3,.5,mk.g)):uWorn<1.5?smoothstep(.84,.95,st.r)*(1.-smoothstep(.3,.5,mk.g)):0.;
  kGlow+=vec3(1.,.6,.2)*uGuide*todo*(.085+.075*sin(uTime*3.))*(KIND==2?.16:1.); } else
{ float todo=1.-smoothstep(.3,.5,mk.g);
#if KIND==0
  float on=smoothstep(.2,.32,mk.g); if(uStep<1.5) todo=0.; else if((uStep>2.5&&uStep<3.5)||(uStep>4.5&&uStep<5.5)) todo=on*(1.-smoothstep(.3,.5,mk.b)); else if(uStep>5.5) todo=on*smoothstep(.3,.4,mk.b)*(1.-smoothstep(.62,.84,mk.b))*.35;
#endif
  kGlow+=vec3(1.,.6,.2)*uGuide*smoothstep(.84,.95,st.r)*todo*(.5+.4*sin(uTime*3.+vObj.y*9.)); }
#endif
if(uHandR>0.){ float d=distance(vObj,uHand); kGlow+=mix(vec3(.55,.75,.85)*.28,vec3(1.,.6,.2)*.7,uHandTone)*smoothstep(.014,.0,abs(d-uHandR)); }
/* あと少しのとき、落とし残した汚れが、ほのかに息をする */
if(uLeft!=0.&&vWall<.5) kGlow+=vec3(1.,.55,.18)*abs(uLeft)*(uLeft>0.?smoothstep(.12,.3,mk.r):smoothstep(.62,.25,mk.b)*.7)*(.2+.16*sin(uTime*3.2));
`;
const SURFACE = /* glsl */ `
#include <metalnessmap_fragment>
#if KIND==0
  roughnessFactor=mix(roughnessFactor,.96,max(kDirt,smoothstep(0.,.4,mk.r)*.7)); roughnessFactor=mix(roughnessFactor,.05,kGloss*(1.-kDirt)*.8); roughnessFactor=mix(roughnessFactor,.62,mk.a); roughnessFactor=mix(roughnessFactor,.95,max(isBlow*smoothstep(.35,.7,zn.g),isFire*zn.g*(1.-.6*uFirm))*(1.-kLine)*(1.-old));
#elif KIND==1
  #ifdef SCREEN
  metalnessFactor*=1.-kLine; roughnessFactor=mix(roughnessFactor,.92,kLine); if(kGloss<0.){ metalnessFactor=mix(metalnessFactor,.8,step(.05,-kGloss)); roughnessFactor=mix(roughnessFactor,kGloss<-.5?.3:.52,step(.05,-kGloss)); } else roughnessFactor=mix(roughnessFactor,.5,kGloss*.6);
  if(!gl_FrontFacing) metalnessFactor=0.;
  #else
  metalnessFactor=0.; roughnessFactor=mix(roughnessFactor,.22,kGloss);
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
if(vWall>.5){ roughnessFactor=mix(1.,.22,glued); metalnessFactor=0.; }
`;
const NORMAL = /* glsl */ `
#include <normal_fragment_maps>
{ vec3 kn=normal; vec2 ux=dFdx(vMapUv),uy=dFdy(vMapUv); float h0=kH(vMapUv,grain); normal=mix(normal,nonPerturbedNormal,max(kLine,kDirt)*.8);
  if(vWall<.5) { float mi=uMicro*(1.-max(kLine,kDirt)); normal=kBump(normalize(normal),kH(vMapUv+ux,grain)-h0+dFdx(grain)*mi,kH(vMapUv+uy,grain)-h0+dFdy(grain)*mi,faceDirection); }
  /* 金粉の粒が、角度によって別々に光る */
  float sp=kLine*kMetal; if(sp>0.){ vec3 j=vec3(det2.b-.5,kDet(9.).b-.5,det2.r-.5); normal=normalize(normal+j*.62*sp); } }
`;

export type ItemUniforms = Record<'uZone' | 'uCauseK' | 'uPastK' | 'uFirm' | 'uStage' | 'uWorn' | 'uMask' | 'uMap2' | 'uDetail' | 'uMark' | 'uStep' | 'uTime' | 'uGuide' | 'uHandTone' | 'uLeft' | 'uHandR' | 'uMarkOn' | 'uCoat' | 'uMicro' | 'uRich' | 'uDone' | 'uLine' | 'uHand' | 'uClay' | 'uMarkUv' | 'uClues' | 'uClueUv' | 'uClueCell' | 'uClueOn' | 'uClueSeen' | 'uClueGlow' | 'uFront' | 'uFill' | 'uKoku' | 'uShine', THREE.IUniform>;
const COAT: Record<FormId, [number, number]> = { raku: [0.35, 0.3], shino: [0.45, 0.22], seiji: [0.85, 0.05], imari: [1, 0.03], bizen: [0, 0.5], sansui: [0, 1], sho: [0, 1], natsume: [1, 0.03], kinrinji: [1, 0.04], wan: [1, 0.05], tetsubin: [0, 1], kodo: [0, 1], ninsei: [0.7, 0.1], kenzan: [0.4, 0.22], byobu: [0, 1] };
const CLAY: Partial<Record<FormId, number>> = { raku: 0x6b4a36, shino: 0xb59a78, seiji: 0x9b958a, imari: 0xe4e0d6, bizen: 0x6e4230, ninsei: 0xc9b79a, kenzan: 0xa98d6a };
/** 近づいたときだけ見える、肌の粒の深さ */
const MICRO: Partial<Record<FormId, number>> = { raku: 0.0005, shino: 0.0003, bizen: 0.0014, tetsubin: 0.001, kodo: 0.0004, kenzan: 0.0003 };
export const LINE_COLOR: Partial<Record<FinishId, number>> = { gold: 0xf7bd4c, silver: 0xe6e2da, red: 0x9c1d12, yobi: 0xf7bd4c, leaf: 0xe9ad44, toned: 0xa87b38 };

/** 来歴のない品が差す、何もない地図 */
const BLANK = new THREE.DataTexture(new Uint8Array(4), 1, 1, THREE.RGBAFormat); BLANK.needsUpdate = true;
export function zoneTex(d: Uint8Array): THREE.DataTexture { const t = new THREE.DataTexture(d, N, N, THREE.RGFormat); t.wrapS = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t; }
const STAGE: Partial<Record<StepId, number>> = { toku: 1, hagi: 2, katame: 3, tome: 4, koku: 5, care: 6 };
export function byteTex(d: Uint8Array): THREE.DataTexture {
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); t.wrapS = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
export class ItemMaterial extends THREE.MeshPhysicalMaterial {
  readonly u: ItemUniforms;
  constructor(readonly form: FormId, mask: THREE.Texture, map2: THREE.Texture, mark: readonly [number, number, number, number], /** 呼継ぎの破片は、本体の値を分け合う */ share?: ItemUniforms) {
    const s = glaze(form)!, kind = { ceramic: 0, scroll: 1, lacquer: 2, metal: 3, screen: 1 }[kindOf(form)], screen = kindOf(form) === 'screen', [cc, cr] = COAT[form];
    super({ map: s.map, normalMap: s.normal, roughnessMap: s.orm, metalnessMap: s.orm, roughness: 1, metalness: 1, clearcoat: cc, clearcoatRoughness: cr, side: kind === 1 ? THREE.DoubleSide : THREE.FrontSide, envMapIntensity: 1 });
    this.u = {
      uZone: { value: BLANK }, uCauseK: { value: 0 }, uPastK: { value: 0 }, uFirm: { value: 0 }, uFill: { value: 0 }, uKoku: { value: 0 }, uShine: { value: 1 }, uStage: { value: 0 }, uWorn: { value: 0 },
      uMask: { value: mask }, uMap2: { value: map2 }, uDetail: { value: tile('detail').map }, uMark: { value: markTex(form) }, uStep: { value: 0 }, uTime: { value: 0 }, uGuide: { value: 0 }, uHandR: { value: 0 }, uHandTone: { value: 0 }, uLeft: { value: 0 }, uMarkOn: { value: 0 },
      uCoat: { value: cc }, uMicro: { value: MICRO[form] ?? 0 }, uRich: { value: 0 }, uDone: { value: 0 }, uLine: { value: new THREE.Color(LINE_COLOR.gold) }, uHand: { value: new THREE.Vector3() }, uClay: { value: new THREE.Color(CLAY[form] ?? 0x888888) }, uMarkUv: { value: new THREE.Vector4(...mark) },
      uClues: { value: clueTex(kindOf(form)) }, uClueUv: { value: [0, 1, 2].map(() => new THREE.Vector4(0, 0, 1, 1)) }, uClueCell: { value: [0, 1, 2].map(() => new THREE.Vector2()) }, uClueOn: { value: new THREE.Vector3() }, uClueSeen: { value: new THREE.Vector3() }, uClueGlow: { value: 0 }, uFront: { value: new THREE.Vector4(1.1, 1.2, 1, 0) },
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
    u.uStep.value = step; if (k === 'ceramic') u.uFill.value = step > 3 ? 2 : step > 1 ? 1 : 0; u.uDone.value = done && step >= STEPS[k].length ? 1 : 0;
    (u.uLine.value as THREE.Color).set(finish === 'gold' && richGold ? 0xf2a630 : LINE_COLOR[finish ?? 'gold'] ?? 0xf0b445);
    // 朱漆は金属ではないので負の値で知らせる。鉄では椿油の艶を表す
    u.uRich.value = finish === 'red' || finish === 'scar' ? -1 : finish === 'tomo' ? -2 : finish === 'oil' ? 1 : finish === 'toned' ? 0.5 : 0;
  }
  /** 来歴と、いまの工程を反映する。地図がなければ、何も残っていない品として描く */
  history(zone: THREE.Texture | null, t: Trace | null, now: StepId | null) {
    const u = this.u; u.uZone.value = zone ?? BLANK; u.uCauseK.value = t && zone ? { blow: 1, fire: 2, time: 3 }[t.cause] : 0; u.uPastK.value = t && zone ? { none: 0, glue: 1, urushi: kindOf(this.form) === 'ceramic' ? 2 : 0 }[t.past] : 0;
    u.uFirm.value = t?.did.includes('katame') ? 1 : 0; u.uKoku.value = t?.did.includes('koku') ? 1 : 0; u.uStage.value = (now && STAGE[now]) ?? 0; u.uWorn.value = t?.worn === 'tarnish' ? 2 : t?.worn === 'open' ? 1 : 0;
  }
  /** 品に残る跡を、読みの組み合わせに合わせて貼る。上から素性・わけ・手 */
  sign(truth: Truth, seed: number, uv: readonly (readonly [number, number, number, number])[]) {
    ROWS.forEach((r, k) => { (this.u.uClueUv.value as THREE.Vector4[])[k]!.set(...uv[k]!); (this.u.uClueCell.value as THREE.Vector2[])[k]!.set(proofOf(r, truth, seed).eye, 2 - k); }); (this.u.uClueOn.value as THREE.Vector3).set(1, 1, 1);
  }
}
