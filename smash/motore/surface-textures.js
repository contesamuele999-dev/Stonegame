import * as THREE from '../../vendor/three180.js';
import { FullScreenQuad } from '../../vendor/three180.js';
import { NOISE, shared } from './arena-shaders.js';
import { LEGGERO } from './quality.js';

// Materiali PBR procedurali. Le texture vengono "cotte" sulla GPU una volta per
// tipo/palette (altezza -> albedo, normal+altezza, AO/roughness/metal/glow) e poi
// proiettate in triplanare nello spazio mondo: densita' uniforme su qualunque
// geometria, niente UV stirate, niente file da scaricare.

const SIZE = LEGGERO ? 512 : 1024;

const TILE_NOISE = /* glsl */ `
float hh(vec2 p){vec3 q=fract(vec3(p.xyx+uSeed)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 hh2(vec2 p){return vec2(hh(p),hh(p+71.7));}
float tn(vec2 p,float per){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(hh(mod(i,per)),hh(mod(i+vec2(1,0),per)),f.x),mix(hh(mod(i+vec2(0,1),per)),hh(mod(i+vec2(1,1),per)),f.x),f.y);}
float tf(vec2 uv,float per,int oct){float a=.5,s=0.,n=0.;for(int i=0;i<8;i++){if(i>=oct)break;s+=a*tn(uv*per,per);n+=a;a*=.5;per*=2.;}return s/n;}
float ridged(vec2 uv,float per,int oct){float a=.5,s=0.,n=0.;for(int i=0;i<8;i++){if(i>=oct)break;float v=1.-abs(tn(uv*per,per)*2.-1.);s+=a*v*v;n+=a;a*=.5;per*=2.;}return s/n;}
// x = distanza dal bordo cella, y = distanza dal centro, z = id
vec3 vor(vec2 uv,float per,float jit){vec2 p=uv*per,n=floor(p),f=fract(p),mg=vec2(0.),mr=vec2(0.);float md=8.;
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(i,j);vec2 r=g+.5+(hh2(mod(n+g,per))-.5)*jit-f;float d=dot(r,r);if(d<md){md=d;mr=r;mg=g;}}
  float ed=8.;
  for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){vec2 g=mg+vec2(i,j);vec2 r=g+.5+(hh2(mod(n+g,per))-.5)*jit-f;if(dot(mr-r,mr-r)>1e-5)ed=min(ed,dot(.5*(mr+r),normalize(r-mr)));}
  return vec3(ed,sqrt(md),hh(mod(n+mg,per)+13.));}
struct Surf{float h;vec3 alb;float rough;float metal;float glow;};
`;

// Ogni tipo scrive altezza 0..1, albedo lineare, ruvidita', metallo e maschera di emissione.
const SURFACES = {
  // Paratie sci-fi: pannelli suddivisi, viti, feritoie, tracce luminose.
  panel: `
    vec2 g=uv*4.;vec2 c=floor(g),f=fract(g);float r=hh(mod(c,4.));vec2 sc=vec2(1.);
    if(r>.72){sc=vec2(2.,1.);}else if(r>.46){sc=vec2(1.,2.);}else if(r<.14){sc=vec2(2.);}
    vec2 sub=floor(f*sc);vec2 q=fract(f*sc);float id=hh(mod(c,4.)*7.+sub);
    vec2 e2=min(q,1.-q)/sc;float e=min(e2.x,e2.y);vec2 em=min(f,1.-f);float big=min(em.x,em.y);
    float bev=smoothstep(.008,.026,e);float wear=tf(uv,6.,6),fine=tf(uv,64.,3);
    float bolt=1.-smoothstep(.009,.014,length(min(q,1.-q)/sc-.05));
    float vent=step(.80,id)*step(.10,e)*smoothstep(.25,.5,abs(fract(q.y*9.)-.5)*2.);
    float ventArea=step(.80,id)*step(.10,e);
    s.h=bev*(.55+id*.22)+bolt*.12-ventArea*.12+vent*.14+fine*.02;
    float scratch=smoothstep(.72,.95,tn(uv*vec2(8.,200.),8.)*tn(uv*vec2(160.,8.)+3.,8.)*1.7);
    s.alb=mix(uA,uB,clamp(id*.85+wear*.35-.1,0.,1.));s.alb*=.72+.4*wear;s.alb+=uC*scratch*.10;
    s.alb=mix(s.alb,uC*.35,smoothstep(.026,.012,e)*smoothstep(.006,.012,e)*smoothstep(.45,.7,wear)*.7);
    s.rough=.24+wear*.34+(1.-bev)*.3-scratch*.1;s.metal=.85;
    float tr=smoothstep(.0045,.0015,abs(em.x-.10))*step(.1,em.y)+smoothstep(.0045,.0015,abs(em.y-.10))*step(.1,em.x);
    s.glow=smoothstep(.0085,.002,big)+tr*step(.62,hh(mod(c,4.)+31.))*.55;`,
  // Roccia stratificata con fratture: rupi, massi, piloni.
  rock: `
    float w=tf(uv,4.,5);vec2 u=uv+vec2(w,tf(uv+.37,4.,5))*.09;vec3 v=vor(u,5.,.95),k=vor(u+.13,13.,.9);
    float big=tf(uv,3.,7),rd=ridged(uv,5.,6),fine=tf(uv,48.,4);
    float cr=smoothstep(.0,.05,v.x),cr2=smoothstep(.0,.035,k.x);
    s.h=clamp(.12+cr*.28*(.6+v.z*.5)+cr2*.12+big*.32+rd*.18+fine*.07,0.,1.);
    s.alb=mix(uA,uB,smoothstep(.25,.75,big*.7+v.z*.35));s.alb=mix(s.alb,uC,smoothstep(.58,.8,tf(uv+.61,9.,5))*.55);
    s.alb*=.7+.5*fine;s.alb*=mix(.5,1.,cr)*mix(.8,1.,cr2);
    s.rough=.78+.2*fine;s.metal=0.;s.glow=0.;`,
  // Lastre laviche: crosta nera, magma nelle fughe.
  basalt: `
    float w=tf(uv,5.,5);vec2 u=uv+vec2(w,tf(uv+.41,5.,5))*.07;vec3 v=vor(u,4.,.92),k=vor(u*1.+.21,11.,.95);
    float fine=tf(uv,40.,5),rd=ridged(uv,8.,5),mask=tf(uv+.7,3.,4);
    float sl=smoothstep(.0,.09,v.x);float cr=smoothstep(.0,.03,k.x);
    s.h=clamp(sl*(.52+v.z*.22)+cr*.1*sl+rd*.14*sl+fine*.08,0.,1.);
    s.alb=mix(uA,uB,v.z*.6+fine*.5);s.alb=mix(s.alb,uC,smoothstep(.6,.85,rd)*.35);s.alb*=.55+.6*fine;
    s.rough=.62+.3*fine-smoothstep(.62,.8,mask)*.2;s.metal=.04;
    float live=smoothstep(.40,.62,mask);float hot=(1.-smoothstep(.0,.02+.075*live,v.x))*(.07+live);float vein=(1.-smoothstep(.0,.022,k.x))*smoothstep(.52,.68,mask);
    s.glow=clamp(hot+vein*.6,0.,1.);`,
  // Ghiaccio vivo: fratture profonde, bolle e brina.
  ice: `
    float w=tf(uv,4.,4);vec2 u=uv+vec2(w,tf(uv+.3,4.,4))*.13;vec3 v=vor(u,3.,.95),k=vor(u+.4,8.,1.);
    float frost=tf(uv,5.,7),fine=tf(uv,90.,3);
    float cr=1.-smoothstep(.0,.016,v.x),cr2=(1.-smoothstep(.0,.010,k.x))*smoothstep(.42,.6,frost);
    float white=smoothstep(.0,.10,v.x);float bub=smoothstep(.11,.03,vor(uv+.17,26.,.9).y)*smoothstep(.5,.72,tf(uv+.9,6.,3));
    s.h=clamp(.62+frost*.12-cr*.4-cr2*.18+fine*.02,0.,1.);
    s.alb=mix(uA,uB,smoothstep(.3,.72,frost));s.alb=mix(s.alb,uC,max((1.-white)*.5,max(cr2*.6,bub*.5)));
    float fr=smoothstep(.54,.74,frost);s.alb=mix(s.alb,uC,fr*.38);
    s.rough=.07+fr*.40+cr*.35+fine*.05;s.metal=0.;s.glow=cr*.8+cr2*.35;`,
  // Terriccio, muschio, radici e sassi.
  moss: `
    float big=tf(uv,3.,6),m=smoothstep(.42,.60,tf(uv+.2,4.,6)),fine=tf(uv,60.,4);
    vec3 v=vor(uv+vec2(big)*.05,9.,.95);float st=step(.70,v.z)*smoothstep(.03,.13,v.x)*(1.-m*.75);
    float root=smoothstep(.86,.97,ridged(uv+vec2(tf(uv,5.,3))*.08,3.,2))*(1.-m*.6);
    float tuft=tn(uv*170.,170.)*tn(uv*83.+.5,83.);
    s.h=clamp(big*.28+m*(.24+tuft*.34)+st*.42+root*.32+fine*.10,0.,1.);
    s.alb=mix(uA*(.55+.8*fine),uB*(.5+1.1*tuft+.35*big),m);s.alb=mix(s.alb,uC*(.6+.55*fine)*(.75+.4*v.z),st);s.alb=mix(s.alb,uA*1.5,root*.55);
    s.rough=mix(.93,.72,st);s.metal=0.;s.glow=0.;`,
  // Assi di legno con venature, nodi e chiodi.
  plank: `
    float rows=6.;float y=uv.y*rows,row=floor(y),cy=fract(y);float off=hh(vec2(row,3.));float x=fract(uv.x+off)*2.,bx=floor(x),cx=fract(x);
    float id=hh(vec2(row,bx+9.));float gap=smoothstep(.0,.05,min(cy,1.-cy))*smoothstep(.0,.008,min(cx,1.-cx));
    vec2 gu=vec2(uv.x,uv.y);float wob=tf(gu+id,3.,4);
    float gr=tn(vec2(gu.x*8.,gu.y*150.+wob*22.),8.)*.6+tn(vec2(gu.x*16.+3.,gu.y*330.+wob*30.),16.)*.4;
    vec2 kc=vec2(.2+.6*hh(vec2(row,bx+20.)),.5);float kd=length((vec2(cx,cy)-kc)*vec2(3.4,1.));float knot=smoothstep(.26,.05,kd)*step(.55,id);
    float ring=.5+.5*sin(kd*70.);float nail=1.-smoothstep(.010,.018,min(length((vec2(cx,cy)-vec2(.03,.25))*vec2(.5,.166)*3.),length((vec2(cx,cy)-vec2(.03,.75))*vec2(.5,.166)*3.)));
    float wear=tf(uv+.5,5.,6);
    s.h=clamp(gap*(.62+id*.16+gr*.14)-knot*ring*.08+nail*.1,0.,1.);
    s.alb=mix(uA,uB,clamp(id*.65+gr*.55-.1,0.,1.));s.alb*=.62+.5*gr;s.alb=mix(s.alb,uA*.35,knot*(.4+.4*ring));
    s.alb=mix(s.alb,uC,smoothstep(.55,.78,wear)*.4);s.alb=mix(s.alb,vec3(.03),nail);s.alb*=mix(.25,1.,gap);
    s.rough=.72+.22*gr-smoothstep(.6,.8,wear)*.1;s.metal=nail*.6;s.glow=0.;`,
  // Sabbia compatta con increspature eoliche e lastre affioranti.
  sand: `
    float big=tf(uv,3.,6),fine=tf(uv,110.,3);float warp=tf(uv+.3,4.,4);
    float rip=.5+.5*sin((uv.y*24.+uv.x*6.+warp*5.)*6.28318);
    vec3 v=vor(uv+vec2(warp,big)*.06,4.,.9);float sl=smoothstep(.02,.09,v.x);float expo=smoothstep(.44,.60,tf(uv+.8,3.,4))*sl;
    vec3 p=vor(uv+.5,34.,.95);float peb=step(.86,p.z)*smoothstep(.05,.22,p.x);
    s.h=clamp(.3+rip*.10*(1.-expo)+big*.16+expo*(.26+v.z*.1)+peb*.16+fine*.06,0.,1.);
    s.alb=mix(uA,uB,big*.7+rip*.18+fine*.25);s.alb=mix(s.alb,uC*(.7+.5*fine)*(.8+.35*v.z),expo*.85);s.alb=mix(s.alb,uC*.7,peb*.6);
    s.rough=.88-expo*.12;s.metal=0.;s.glow=0.;`,
  // Neve ventata con cristalli che brillano (roughness puntiforme bassa).
  snow: `
    float big=tf(uv,3.,6),rd=ridged(uv+vec2(big)*.06,4.,5),fine=tf(uv,120.,3);float sp=step(.985,hh(floor(uv*512.)));
    s.h=clamp(.35+big*.32+rd*.22+fine*.09,0.,1.);s.alb=mix(uA,uB,smoothstep(.2,.7,s.h));s.alb=mix(s.alb,uC,smoothstep(.6,.85,rd)*.3);
    s.rough=mix(.82,.16,sp);s.metal=0.;s.glow=0.;`,
  // Parquet chiaro a listelli, verniciato: fibra lungo X, giunti sottili.
  parquet: `
    float rows=28.;float y=uv.y*rows,row=floor(y),cy=fract(y);float x=fract(uv.x+hh(vec2(row,3.)))*4.,bx=floor(x),cx=fract(x);
    float id=hh(vec2(row,bx+9.));float gap=smoothstep(.0,.05,min(cy,1.-cy))*smoothstep(.0,.006,min(cx,1.-cx));
    float gr=tn(vec2(uv.x*10.+id*7.,uv.y*280.+tf(uv+id,4.,3)*9.),280.)*.6+tn(vec2(uv.x*30.,uv.y*560.),560.)*.4;float wear=tf(uv+.5,4.,5);
    s.h=clamp(.5*gap+.3+id*.05+gr*.05,0.,1.);
    s.alb=mix(uA,uB,clamp(id*.75+gr*.35-.05,0.,1.));s.alb=mix(s.alb,uC,step(.88,hh(vec2(row+40.,bx)))*.55);s.alb*=.86+.2*gr;s.alb*=mix(.42,1.,gap);
    s.rough=.24+.10*gr+.16*smoothstep(.45,.75,wear)+(1.-gap)*.4;s.metal=0.;s.glow=0.;`,
  // Intonaco: buccia fine e qualche alone.
  intonaco: `
    float big=tf(uv,3.,5),fine=tf(uv,90.,4);s.h=clamp(.5+big*.12+fine*.16,0.,1.);
    s.alb=mix(uA,uB,big*.6+fine*.4);s.alb=mix(s.alb,uC,smoothstep(.58,.82,tf(uv+.4,4.,6))*.5);s.rough=.82+.12*fine;s.metal=0.;s.glow=0.;`,
  // Mattoni a corsi sfalsati con la malta consumata.
  mattoni: `
    float rows=12.;float y=uv.y*rows,row=floor(y),cy=fract(y);float x=uv.x*6.+mod(row,2.)*.5,bx=mod(floor(x),6.),cx=fract(x);
    float id=hh(vec2(row,bx+5.)),fine=tf(uv,48.,4),w=tf(uv,12.,4)*.05;float e=min(min(cx,1.-cx)*2.,min(cy,1.-cy))-w*.6;float m=smoothstep(.03,.09,e);
    s.h=clamp(m*(.55+id*.18)+fine*.18,0.,1.);s.alb=mix(uC*(.7+.4*fine),mix(uA,uB,id)*(.7+.5*fine),m);s.rough=.88;s.metal=0.;s.glow=0.;`,
  // Corteccia solcata, fibre lungo V.
  bark: `
    float w=tf(uv,4.,5);vec2 u=vec2(uv.x+w*.10,uv.y);float a=tn(vec2(u.x*16.,uv.y*4.),4.);
    vec3 v=vor(vec2(u.x,uv.y*.5+w*.1),8.,.95);float rg=1.-abs(tn(vec2(u.x*22.+a*2.,uv.y*6.),2.)*2.-1.);
    float f=tf(uv,50.,4);float plate=smoothstep(.0,.16,v.x);
    s.h=clamp(plate*.5+rg*.25+f*.2,0.,1.);s.alb=mix(uA,uB,s.h);s.alb=mix(s.alb,uC,smoothstep(.55,.75,tf(uv+.4,5.,5))*.6);s.alb*=.55+.6*f;
    s.rough=.9;s.metal=0.;s.glow=0.;`,
};

let baker = null;

/** Da chiamare una volta con il renderer prima di creare materiali. */
export function initSurfaceBaker(renderer) {
  if (baker?.renderer === renderer) return;
  baker = { renderer, quad: new FullScreenQuad(null), cache: new Map(), anisotropy: Math.min(LEGGERO ? 2 : 16, renderer.capabilities.getMaxAnisotropy()) };
}

function target(type) {
  const rt = new THREE.WebGLRenderTarget(SIZE, SIZE, {
    type, depthBuffer: false, generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter,
    wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping,
  });
  rt.texture.anisotropy = baker.anisotropy;
  return rt;
}

function bake(kind, colors, seed) {
  const key = `${kind}:${colors.join(',')}:${seed}`;
  if (baker.cache.has(key)) return baker.cache.get(key);
  const { renderer, quad } = baker;
  const uniforms = {
    uSeed: { value: seed * 17.13 }, tHeight: { value: null },
    uA: { value: new THREE.Color(colors[0]) }, uB: { value: new THREE.Color(colors[1]) }, uC: { value: new THREE.Color(colors[2] ?? colors[1]) },
  };
  const pass = (output, rt, surface = true) => {
    quad.material = new THREE.ShaderMaterial({
      uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending,
      vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `uniform float uSeed;uniform vec3 uA,uB,uC;uniform sampler2D tHeight;varying vec2 vUv;${TILE_NOISE}
        void main(){vec2 uv=vUv;Surf s;s.h=0.;s.alb=vec3(0.);s.rough=1.;s.metal=0.;s.glow=0.;${surface ? `{${SURFACES[kind]}}` : ''}${output}}`,
    });
    renderer.setRenderTarget(rt);
    quad.render(renderer);
    quad.material.dispose();
  };
  const previous = renderer.getRenderTarget();
  const height = target(THREE.HalfFloatType), albedo = target(THREE.HalfFloatType), normal = target(THREE.HalfFloatType), orm = target(THREE.UnsignedByteType);
  pass('gl_FragColor=vec4(s.h,s.rough,s.metal,s.glow);', height);
  pass('gl_FragColor=vec4(max(s.alb,0.),1.);', albedo);
  uniforms.tHeight.value = height.texture;
  const px = (1 / SIZE).toFixed(8);
  // normal in xyz, altezza in w (serve alla parallasse)
  pass(`float e=${px};float h=texture2D(tHeight,uv).r;
    float dx=texture2D(tHeight,uv+vec2(e,0.)).r-texture2D(tHeight,uv-vec2(e,0.)).r;float dy=texture2D(tHeight,uv+vec2(0.,e)).r-texture2D(tHeight,uv-vec2(0.,e)).r;
    gl_FragColor=vec4(normalize(vec3(-dx*14.,-dy*14.,1.)),h);`, normal, false);
  // cavita': differenza fra altezza locale e media dei dintorni dalle mip
  pass(`vec4 m=texture2D(tHeight,uv);float a=textureLod(tHeight,uv,4.).r*.55+textureLod(tHeight,uv,6.).r*.45;
    gl_FragColor=vec4(clamp(1.-(a-m.r)*2.4,.25,1.),m.g,m.b,m.a);`, orm, false);
  renderer.setRenderTarget(previous);
  height.dispose();
  const set = { albedo: albedo.texture, normal: normal.texture, orm: orm.texture, targets: [albedo, normal, orm] };
  baker.cache.set(key, set);
  return set;
}

/** Libera le texture cotte: si chiama cambiando arena, cosi' la VRAM non cresce. */
export function disposeSurfaces() {
  if (!baker) return;
  for (const set of baker.cache.values()) for (const rt of set.targets) rt.dispose();
  baker.cache.clear();
}

const VERTEX_HEAD = `#include <common>
varying vec3 vWp;varying vec3 vWn;
#ifdef LOCAL_SPACE
varying vec3 vLp;varying vec3 vLn;
#endif`;
const VERTEX_BODY = `#include <project_vertex>
{vec4 wq=vec4(transformed,1.);vec3 wn=objectNormal;
#ifdef USE_INSTANCING
wq=instanceMatrix*wq;mat3 im=mat3(instanceMatrix);wn/=vec3(dot(im[0],im[0]),dot(im[1],im[1]),dot(im[2],im[2]));wn=im*wn;
#endif
vWp=(modelMatrix*wq).xyz;mat3 mm=mat3(modelMatrix);wn/=vec3(dot(mm[0],mm[0]),dot(mm[1],mm[1]),dot(mm[2],mm[2]));vWn=normalize(mm*wn);
#ifdef LOCAL_SPACE
vLp=transformed;vLn=objectNormal;
#endif
}`;

const FRAGMENT_HEAD = `#include <common>
varying vec3 vWp;varying vec3 vWn;
#ifdef LOCAL_SPACE
varying vec3 vLp;varying vec3 vLn;
#endif
uniform sampler2D tAlb,tNrm,tOrm;uniform float uTexScale,uNormalAmp,uParallax,uMacro,uTime,uShockPower;
uniform vec3 uOffset,uGlow,uCoverColor,uTint,uShockColor;uniform vec4 uCover,uShock;uniform float uPulse;
#ifdef REFLECT
uniform sampler2D tReflect;uniform mat4 uReflectMatrix;uniform float uReflect;
#endif
${NOISE}
vec3 pNrm;vec4 pOrm;float pGlow;`;

const FRAGMENT_MAP = `
{
  #ifdef LOCAL_SPACE
  vec3 wn=normalize(vLn),sp=vLp;
  #else
  vec3 wn=normalize(vWn),sp=vWp;
  #endif
  vec3 bw=pow(abs(wn),vec3(5.));bw/=bw.x+bw.y+bw.z;
  sp-=uOffset;
  vec2 ux=sp.zy*uTexScale,uy=sp.xz*uTexScale,uz=sp.xy*uTexScale;
  #ifdef UPRIGHT
  ux=ux.yx;uz=uz.yx;
  #endif
  #ifdef PARALLAX
  { // parallasse a passi sul piano orizzontale: fughe e lastre hanno profondita' vera
    vec2 dx=dFdx(uy),dy=dFdy(uy);
    vec3 V=normalize(cameraPosition-vWp);
    if(bw.y>.6){
      vec2 stepUv=-V.xz/max(V.y,.22)*uParallax*uTexScale/12.;float layer=1.,hp=1.,hc=textureGrad(tNrm,uy,dx,dy).a;vec2 u=uy;
      for(int i=0;i<12;i++){if(hc>=layer)break;layer-=1./12.;u+=stepUv;hp=hc;hc=textureGrad(tNrm,u,dx,dy).a;}
      float a=(hc-layer),b=(layer+1./12.-hp);uy=mix(u,u-stepUv,clamp(a/max(a+b,1e-4),0.,1.));
    }
  }
  #endif
  vec4 nx=texture2D(tNrm,ux),ny=texture2D(tNrm,uy),nz=texture2D(tNrm,uz);
  #ifdef UPRIGHT
  nx.xy=nx.yx;nz.xy=nz.yx;
  #endif
  float ph=nx.a*bw.x+ny.a*bw.y+nz.a*bw.z;
  vec3 alb=texture2D(tAlb,ux).rgb*bw.x+texture2D(tAlb,uy).rgb*bw.y+texture2D(tAlb,uz).rgb*bw.z;
  pOrm=texture2D(tOrm,ux)*bw.x+texture2D(tOrm,uy)*bw.y+texture2D(tOrm,uz)*bw.z;pGlow=pOrm.a;
  // variazione su larga scala: rompe la ripetizione della texture
  float m1=n31(vWp*.13),m2=n31(vWp*.47+9.);float mac=m1*.65+m2*.35;
  alb*=mix(1.,.55+.9*mac,uMacro);pOrm.g=clamp(pOrm.g*mix(1.,.8+.4*m2,uMacro),.03,1.);
  float amp=uNormalAmp;
  #ifdef COVER
  float cv=smoothstep(uCover.x,uCover.x+uCover.y,normalize(vWn).y+(mac-.5)*.7+(ph-.5)*.45);
  alb=mix(alb,uCoverColor*(.5+.75*n31(vWp*3.1)*(.6+.8*m1))*mix(vec3(1.),vec3(1.12,.95,.7),m2),cv);pOrm.g=mix(pOrm.g,uCover.z,cv);pOrm.b*=1.-cv;pGlow*=1.-cv;amp*=1.-cv*.65;
  #endif
  #ifdef PUDDLES
  { // acqua raccolta nei punti bassi
    float wet=smoothstep(.55,.7,n31(vec3(vWp.xz*.23,4.)))*smoothstep(.52,.34,ph)*bw.y;
    alb*=1.-wet*.55;pOrm.g=mix(pOrm.g,.04,wet);amp*=1.-wet;
  }
  #endif
  vec3 tx=nx.xyz,ty=ny.xyz,tz=nz.xyz;tx.xy*=amp;ty.xy*=amp;tz.xy*=amp;
  tx=vec3(tx.xy+wn.zy,abs(tx.z)*wn.x);ty=vec3(ty.xy+wn.xz,abs(ty.z)*wn.y);tz=vec3(tz.xy+wn.xy,abs(tz.z)*wn.z);
  pNrm=normalize(tx.zyx*bw.x+ty.xzy*bw.y+tz.xyz*bw.z);
  diffuseColor.rgb*=alb*uTint;
}`;

/**
 * Materiale standard con superficie procedurale.
 * @param {keyof typeof SURFACES} kind
 * @param {number[]} colors tre colori sRGB: base, chiaro, dettaglio
 * @param {{ tile?: number, normal?: number, parallax?: number, macro?: number, glow?: number, glowPower?: number, pulse?: number,
 *   cover?: { color: number, from: number, soft: number, rough?: number }, puddles?: boolean, local?: boolean,
 *   metalness?: number, roughness?: number, env?: number, seed?: number, tint?: number, reflect?: number, transparent?: boolean }} o
 */
export function surfaceMaterial(kind, colors, o = {}) {
  const set = bake(kind, colors, o.seed ?? 1);
  const material = new THREE.MeshStandardMaterial({
    color: 0xffffff, roughness: o.roughness ?? 1, metalness: o.metalness ?? 1,
    envMapIntensity: o.env ?? 1, transparent: o.transparent ?? false, side: o.side ?? THREE.FrontSide,
  });
  if (o.parallax && !LEGGERO) material.defines.PARALLAX = 1;
  if (o.cover) material.defines.COVER = 1;
  if (o.upright) material.defines.UPRIGHT = 1; // fibre verticali sulle facce laterali
  if (o.puddles) material.defines.PUDDLES = 1;
  if (o.local) material.defines.LOCAL_SPACE = 1;
  if (o.reflect) material.defines.REFLECT = 1;
  const uniforms = {
    tAlb: { value: set.albedo }, tNrm: { value: set.normal }, tOrm: { value: set.orm },
    uOffset: { value: new THREE.Vector3(...(o.offset ?? [0, 0, 0])) }, uTexScale: { value: 1 / (o.tile ?? 5) }, uNormalAmp: { value: o.normal ?? 1 }, uParallax: { value: o.parallax ?? 0 }, uMacro: { value: o.macro ?? 0.7 },
    uGlow: { value: new THREE.Color(o.glow ?? 0).multiplyScalar(o.glowPower ?? 1) }, uPulse: { value: o.pulse ?? 0 }, uTint: { value: new THREE.Color(o.tint ?? 0xffffff) },
    uCoverColor: { value: new THREE.Color(o.cover?.color ?? 0) }, uCover: { value: new THREE.Vector4(o.cover?.from ?? 1, o.cover?.soft ?? 0.3, o.cover?.rough ?? 0.85, 0) },
    uTime: shared.uTime, uShock: shared.uShock, uShockPower: shared.uShockPower, uShockColor: shared.uShockColor,
    tReflect: { value: null }, uReflectMatrix: { value: new THREE.Matrix4() }, uReflect: { value: o.reflect ?? 0 },
  };
  material.userData.uniforms = uniforms;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', VERTEX_HEAD).replace('#include <project_vertex>', VERTEX_BODY);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', FRAGMENT_HEAD)
      .replace('#include <map_fragment>', FRAGMENT_MAP)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(roughness*pOrm.g,.035,1.);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=metalness*pOrm.b;')
      .replace('#include <normal_fragment_maps>', `
        #ifdef LOCAL_SPACE
        normal=normalize(normalize(vNormal)+normalMatrixLocal(pNrm-normalize(vLn)));
        #else
        normal=normalize((viewMatrix*vec4(pNrm,0.)).xyz);
        #endif`)
      .replace('#include <emissivemap_fragment>', `
        { float ring=shockRing(vWp,uShock)*uShockPower;
          float puls=1.-uPulse+uPulse*(.55+.45*sin(uTime*1.7-length(vWp.xz)*.55))+uPulse*1.6*pow(n21(vWp.xz*.35+uTime*.35),4.);
          totalEmissiveRadiance+=uGlow*pGlow*(puls+ring*5.)+uShockColor*ring*(.06+pGlow*.6); }`)
      .replace('#include <aomap_fragment>', `
        reflectedLight.indirectDiffuse*=pOrm.r;reflectedLight.indirectSpecular*=mix(pOrm.r,1.,.25);reflectedLight.directDiffuse*=mix(1.,pOrm.r,.55);`)
      .replace('#include <opaque_fragment>', `
        #ifdef REFLECT
        if(vWn.y>.7){
          vec4 rc=uReflectMatrix*vec4(vWp,1.);vec2 ru=rc.xy/rc.w+pNrm.xz*.045;
          float fr=.05+.95*pow(1.-clamp(dot(normalize(cameraPosition-vWp),pNrm),0.,1.),4.);
          vec3 rf=min(textureLod(tReflect,ru,roughnessFactor*5.5).rgb,vec3(6.));
          outgoingLight=mix(outgoingLight,outgoingLight*.35+rf,clamp(fr*uReflect*(1.-roughnessFactor*.85),0.,.9));
        }
        #endif
        #include <opaque_fragment>`);
    // normali perturbate in spazio oggetto (mesh in movimento): basta la rotazione vista-modello
    shader.vertexShader = shader.vertexShader.replace('void main() {', 'varying mat3 vNm;\nvoid main() {\nvNm=normalMatrix;');
    shader.fragmentShader = shader.fragmentShader.replace('void main() {', 'varying mat3 vNm;\nvec3 normalMatrixLocal(vec3 n){return vNm*n;}\nvoid main() {');
  };
  material.customProgramCacheKey = () => 'udigi-surface';
  return material;
}
