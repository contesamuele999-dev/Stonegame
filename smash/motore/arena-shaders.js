import * as THREE from '../../vendor/three180.js';

// Shader e uniform condivisi dalle arene. Le uniform in `shared` sono gli stessi
// oggetti per tutti i materiali: main.js/arena-view.js le aggiornano una volta sola.
export const shared = {
  uPunti: { value: 1 }, // altezza dello schermo rispetto a 1080: i punti restano grandi uguale
  uTime: { value: 0 },
  uShock: { value: new THREE.Vector4(0, 0, 0, 99) }, // xyz = punto d'impatto, w = secondi trascorsi
  uShockPower: { value: 0 },
  uShockColor: { value: new THREE.Color(0xffffff) },
  uFeetA: { value: new THREE.Vector3(0, -99, 0) },
  uFeetB: { value: new THREE.Vector3(0, -99, 0) },
};

export const NOISE = /* glsl */ `
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float n21(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float n31(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
const mat2 ROT=mat2(.8,.6,-.6,.8);
float fbm2(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n21(p);p=ROT*p*2.03+17.1;a*=.5;}return s/.97;}
float shockRing(vec3 wp,vec4 shock){
  float d=distance(wp.xz,shock.xz)+abs(wp.y-shock.y)*.5;float r=shock.w*17.;
  return exp(-pow((d-r)/(.35+shock.w*1.6),2.))*exp(-shock.w*3.4);}
`;

const vec3Of = (hex, k = 1) => new THREE.Color(hex).multiplyScalar(k);

// ---------------------------------------------------------------- cielo ---

/** Cielo procedurale: gradiente, sole/luna, stelle, nuvole illuminate, creste, aurora, skyline. */
export function skyMaterial(look) {
  const s = look.sky;
  return new THREE.ShaderMaterial({
    defines: {
      ...(s.aurora ? { AURORA: 1 } : {}),
      ...(s.city ? { CITY: 1 } : {}),
      ...(s.volcano ? { VOLCANO: 1 } : {}),
      ...(s.moon ? { MOON: 1 } : {}),
    },
    uniforms: {
      uTime: shared.uTime,
      uTop: { value: vec3Of(s.top) }, uHorizon: { value: vec3Of(s.horizon) }, uBottom: { value: vec3Of(s.bottom) },
      uSunDir: { value: new THREE.Vector3(...look.skySun).normalize() },
      uSunColor: { value: vec3Of(s.sun, s.sunPower ?? 1) }, uSunSize: { value: s.sunSize ?? 0.05 },
      uStars: { value: s.stars ?? 0 },
      uClouds: { value: new THREE.Vector3(s.clouds?.cover ?? 0, s.clouds?.scale ?? 1, s.clouds?.speed ?? 0.01) },
      uCloudLit: { value: vec3Of(s.clouds?.lit ?? 0xffffff) }, uCloudDark: { value: vec3Of(s.clouds?.dark ?? 0x222222) },
      uRidge: { value: vec3Of(s.ridge ?? s.horizon) }, uRidgeHeight: { value: s.ridgeHeight ?? 0 }, uRidgeSharp: { value: s.ridgeSharp ?? 1 },
      uAccent: { value: vec3Of(s.accent ?? s.horizon) },
    },
    // La cupola segue la camera: nessuna parallasse, orizzonte sempre all'infinito.
    vertexShader: `varying vec3 vDir;void main(){vDir=position;vec4 p=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);gl_Position=vec4(p.xy,0.,p.w);}`,
    fragmentShader: /* glsl */ `
      uniform float uTime,uSunSize,uStars,uRidgeHeight,uRidgeSharp;uniform vec3 uTop,uHorizon,uBottom,uSunDir,uSunColor,uClouds,uCloudLit,uCloudDark,uRidge,uAccent;varying vec3 vDir;
      ${NOISE}
      float ridgeLine(vec2 a,float k,float seed){
        float s=0.,w=.5;vec2 p=a*k+seed;
        for(int i=0;i<5;i++){float n=n21(p);s+=w*mix(n,1.-abs(n*2.-1.),uRidgeSharp);p=ROT*p*2.1+9.7;w*=.48;}
        return s;}
      float cloudDensity(vec2 p){
        vec2 w=vec2(fbm2(p*.7+uTime*uClouds.z*.6),fbm2(p*.7+7.3-uTime*uClouds.z*.4));
        return fbm2(p+w*1.3+vec2(uTime*uClouds.z,0.));}
      void main(){
        vec3 d=normalize(vDir);float h=d.y;vec2 az=normalize(d.xz+1e-5);
        float mu=dot(d,uSunDir),mp=max(mu,0.);
        vec3 col=mix(uHorizon,uTop,pow(smoothstep(-.02,.8,h),.6));
        col=mix(col,uBottom,smoothstep(.01,-.22,h));
        // stelle: griglia angolare con disco morbido e scintillio individuale
        if(uStars>0.&&h>0.){
          vec3 g=d*95.;vec3 id=floor(g);float r=h31(id);
          vec3 c=fract(g)-.5-(vec3(h31(id+3.),h31(id+7.),h31(id+11.))-.5)*.6;
          float tw=.6+.4*sin(uTime*(1.+r*4.)+r*90.);
          float st=smoothstep(.17,.0,length(c))*step(.955,r)*tw*(.4+3.*fract(r*71.));
          col+=mix(vec3(.7,.82,1.),vec3(1.,.85,.7),fract(r*37.))*st*uStars*smoothstep(.02,.25,h);
          float mw=fbm2(vec2(dot(d,vec3(.5,.2,.84))*3.,dot(d,vec3(.84,-.3,-.45))*7.));
          col+=mix(uAccent,vec3(.6,.7,1.),mw)*pow(mw,4.)*.55*uStars*exp(-pow(dot(d,vec3(.35,.72,-.6))*2.3-.7,2.)*3.);
        }
        #ifdef AURORA
        if(h>.015){
          vec3 au=vec3(0.);
          for(int i=0;i<18;i++){
            float k=float(i)/17.;float t=(1.+k*.85)/(h+.16);vec2 p=d.xz*t;
            p+=vec2(n21(p*.55+uTime*.05),n21(p*.55+5.-uTime*.04))*1.5;
            float n=n21(p*1.05+vec2(uTime*.035,0.));float line=pow(1.-abs(n*2.-1.),11.);
            float ray=.55+.45*n21(vec2(p.x*7.,p.y*7.+uTime*.35));
            vec3 c=mix(vec3(.1,1.,.55),mix(vec3(.12,.55,1.),vec3(.75,.2,.95),smoothstep(.45,1.,k)),smoothstep(.08,.6,k));
            au+=c*line*ray*exp(-k*2.1);
          }
          col+=au*.30*smoothstep(.015,.17,h)*smoothstep(1.,.5,h);
        }
        #endif
        // alone e disco
        col+=uSunColor*(pow(mp,5.)*.05+pow(mp,28.)*.11+pow(mp,240.)*.35);
        float disc=smoothstep(cos(uSunSize),cos(uSunSize*.94),mu);
        #ifdef MOON
        vec3 mr=normalize(cross(uSunDir,vec3(0.,1.,0.)));vec2 mc=vec2(dot(d,mr),dot(d,cross(mr,uSunDir)))/sin(uSunSize);
        float crater=fbm2(mc*2.4+3.);col=mix(col,uSunColor*(1.1+crater*1.5)*(1.-.55*smoothstep(.1,1.2,length(mc+vec2(.45,-.2)))),disc);
        #else
        col+=uSunColor*disc*5.;
        #endif
        // nuvole: piano proiettato, ombreggiate campionando la densita' verso il sole
        if(uClouds.x>0.&&h>.0){
          vec2 p=d.xz/(h+.13)*uClouds.y;float c0=cloudDensity(p);
          float cov=smoothstep(1.-uClouds.x,1.-uClouds.x+.32,c0);
          float toward=cloudDensity(p+normalize(uSunDir.xz+1e-4)*.22);
          float lit=clamp(.45+(c0-toward)*3.2,0.,1.);
          vec3 cc=mix(uCloudDark,uCloudLit,lit)+uSunColor*pow(mp,9.)*(.35+lit)*.55;
          col=mix(col,cc,cov*smoothstep(.0,.13,h)*.92);
        }
        // creste montuose su tre piani, piu' chiare in lontananza
        if(uRidgeHeight>0.){
          for(int i=0;i<3;i++){
            float k=float(i);float line=(ridgeLine(az,2.6+k*1.5,k*13.7)-.32)*uRidgeHeight*(1.25-k*.33)-k*.008;
            #ifdef VOLCANO
            if(i==0){float a=acos(clamp(dot(az,normalize(uSunDir.xz)),-1.,1.));line=max(line,.27*pow(max(1.-a/.62,0.),1.35)*(1.-.0*a)-step(a,.055)*.018);}
            #endif
            float m=smoothstep(line+.0035,line-.0015,h);
            vec3 rc=mix(uRidge,uHorizon,.62-k*.24)*(.8+.45*ridgeLine(az*3.+h*4.,6.,k));
            rc+=uSunColor*pow(mp,10.)*.10*(1.-k*.3);
            #ifdef VOLCANO
            if(i==0){float a=acos(clamp(dot(az,normalize(uSunDir.xz)),-1.,1.));
              // colate che scendono dal cratere allargandosi col cono
              float sx=a*sign(az.x-uSunDir.x)/(.05+max(.27-h,0.)*1.7)*3.4;sx+=(n21(vec2(h*22.,floor(sx)*7.))-.5)*.7;
              float vein=smoothstep(.17,.03,abs(fract(sx)-.5))*step(.35,h11(floor(sx)+3.))*(.55+.45*n21(vec2(sx*3.,h*40.+uTime*.3)));
              rc+=vec3(3.2,.62,.08)*vein*smoothstep(.05,.26,h)*smoothstep(.34,.03,a);}
            #endif
            col=mix(col,mix(rc,uHorizon,smoothstep(.05,-.01,h)*.55),m);
          }
        }
        #ifdef VOLCANO
        { // pennacchio di cenere illuminato dal cratere
          vec2 q=vec2(dot(d,normalize(vec3(-uSunDir.z,0.,uSunDir.x))),h-.245);
          q.x+=(n21(vec2(q.y*6.-uTime*.05,1.))-.5)*.12*smoothstep(0.,.4,q.y)+q.y*.22;
          float w=.028+q.y*.33;float pl=smoothstep(w,w*.25,abs(q.x))*smoothstep(-.005,.03,q.y);
          float n=fbm2(vec2(q.x*13.,q.y*9.-uTime*.16));
          vec3 pc=mix(vec3(.028,.014,.013),vec3(.17,.075,.05),n)+vec3(2.6,.5,.07)*exp(-max(q.y,0.)*13.)*(.2+n);
          if(dot(az,normalize(uSunDir.xz))>0.) col=mix(col,pc,pl*(.35+.65*smoothstep(.25,.6,n)));
        }
        #endif
        #ifdef CITY
        { // skyline digitale all'orizzonte con finestre accese
          float ang=atan(d.z,d.x);
          for(int i=0;i<3;i++){
            float k=float(i);float cells=170.-k*46.;float id=floor(ang/6.28318*cells);
            float hh=(.035+.12*pow(h11(id+k*77.),2.4))*(1.15-k*.22);
            float m=step(h,hh)*step(-.35,h);
            vec2 w=vec2(fract(ang/6.28318*cells)*4.,h*(230.-k*40.));
            float on=step(.80,h21(floor(w)+id*3.+k*91.))*step(.25,fract(w.x))*step(.35,fract(w.y));
            vec3 b=mix(uRidge,uHorizon,.55-k*.2)*(.55+.45*h11(id+3.));
            b+=mix(uAccent,vec3(1.,.35,.75),step(.8,h11(id+9.)))*on*(.55+k*.35);
            b+=uAccent*smoothstep(.003,.0,abs(h-hh))*.5*step(.6,h11(id+5.));
            col=mix(col,b,m);
          }
        }
        #endif
        gl_FragColor=vec4(max(col,0.),1.);
      }`,
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
    fog: false,
  });
}

// ----------------------------------------------------------------- lava ---

/** Lava con crosta in deriva: `fall` la fa scorrere in verticale per le cascate. */
export function lavaMaterial({ fall = false, scale = 0.16, power = 1 } = {}) {
  return new THREE.ShaderMaterial({
    defines: fall ? { FALL: 1 } : {},
    uniforms: { uTime: shared.uTime, uShock: shared.uShock, uShockPower: shared.uShockPower, uScale: { value: scale }, uPower: { value: power } },
    vertexShader: /* glsl */ `
      uniform float uTime;varying vec3 vWp;varying vec2 vUv;${NOISE}
      void main(){vUv=uv;vec4 w=modelMatrix*vec4(position,1.);
        #ifndef FALL
        w.y+=(n21(w.xz*.22+uTime*.16)-.5)*.5+(n21(w.xz*.7-uTime*.23)-.5)*.16;
        #endif
        vWp=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: /* glsl */ `
      uniform float uTime,uScale,uPower,uShockPower;uniform vec4 uShock;varying vec3 vWp;varying vec2 vUv;${NOISE}
      vec3 heat(float t){ // rampa a corpo nero: nero, rosso, arancio, giallo-bianco (HDR)
        return vec3(.018,.006,.005)+vec3(1.9,.13,.012)*smoothstep(.12,.5,t)+vec3(1.9,.85,.05)*smoothstep(.42,.8,t)+vec3(1.4,1.7,.75)*smoothstep(.78,1.05,t);}
      void main(){
        #ifdef FALL
        vec2 p=vec2(vUv.x*5.+sin(vUv.y*9.)*.12,vUv.y*7.+uTime*.42);
        float n=fbm2(p*vec2(1.6,.55)+fbm2(p*.8)*1.2);
        float t=.16+n*.92-pow(abs(vUv.x*2.-1.),3.)*.55;
        float edge=smoothstep(1.,.78,abs(vUv.x*2.-1.)+n21(p*vec2(1.,1.4))*.25);
        gl_FragColor=vec4(heat(t)*uPower,edge);
        #else
        vec2 p=vWp.xz*uScale;float tt=uTime*.045;
        vec2 w=vec2(fbm2(p+tt),fbm2(p+vec2(5.2,1.3)-tt*.8));
        vec2 q=p+w*1.5+vec2(tt*.9,tt*.35);
        // crosta: celle che si fratturano, col magma vivo nelle fughe
        vec2 g=floor(q*1.7),f=fract(q*1.7);float f1=9.,f2=9.;
        for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=vec2(x,y);vec2 r=o+.5+.42*sin(uTime*.11+6.283*h22(g+o))-f;float d=dot(r,r);if(d<f1){f2=f1;f1=d;}else if(d<f2)f2=d;}
        float seam=1.-smoothstep(.0,.34,sqrt(f2)-sqrt(f1));
        float n=fbm2(q*3.1+tt*2.);float fine=fbm2(q*11.+w*3.);float open=smoothstep(.52,.76,fbm2(q*.62+3.));
        float t=max(seam*(.5+.55*n),open*(.42+.55*n))*(.62+.76*fine);
        t+=shockRing(vWp,uShock)*uShockPower*.5;
        vec3 c=heat(t)*uPower;
        c+=vec3(.055,.045,.045)*smoothstep(.35,.7,fine)*(1.-smoothstep(.1,.45,t));
        gl_FragColor=vec4(c,1.);
        #endif
      }`,
    transparent: fall,
    side: fall ? THREE.DoubleSide : THREE.FrontSide,
    depthWrite: !fall,
  });
}

// ----------------------------------------------------------- particelle ---

const PARTICLE_SHAPE = {
  glow: `float a=exp(-r*r*5.)*smoothstep(1.,.6,r);`,
  soft: `float a=pow(max(1.-r,0.),1.6)*.55;`,
  // foglia: ellisse che ruota e si assottiglia, come se girasse su se stessa
  leaf: `float an=vSeed.x*6.28+uTime*(1.+vSeed.y*2.);vec2 u=mat2(cos(an),-sin(an),sin(an),cos(an))*q;u.x/=.16+.5*abs(sin(uTime*(1.4+vSeed.z*2.)+vSeed.w*6.));float a=smoothstep(.0,.14,(1.-u.y*u.y)*.62-abs(u.x));`,
  streak: `float a=exp(-q.x*q.x*420.)*smoothstep(1.,.2,abs(q.y));`,
};

/**
 * Particelle animate interamente in vertex shader (nessun upload per frame).
 * velocity in m/s; il volume `box` si ripete in modo continuo.
 */
export function gpuParticles({ count, random, box, center = [0, 0, 0], color, color2 = color, size = 0.12, velocity = [0, 0, 0], swirl = 0.6, shape = 'glow', twinkle = 0, opacity = 1, power = 1, additive = true }) {
  const position = new Float32Array(count * 3), seed = new Float32Array(count * 4);
  for (let i = 0; i < position.length; i++) position[i] = random();
  for (let i = 0; i < seed.length; i++) seed[i] = random();
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uPunti: shared.uPunti, uTime: shared.uTime, uShock: shared.uShock, uShockPower: shared.uShockPower,
      uBox: { value: new THREE.Vector3(...box) }, uCenter: { value: new THREE.Vector3(...center) },
      uVelocity: { value: new THREE.Vector3(...velocity) }, uSwirl: { value: swirl }, uSize: { value: size },
      uColor: { value: vec3Of(color, power) }, uColor2: { value: vec3Of(color2, power) },
      uTwinkle: { value: twinkle }, uOpacity: { value: opacity },
    },
    vertexShader: /* glsl */ `
      attribute vec4 aSeed;uniform float uPunti,uTime,uSwirl,uSize,uShockPower;uniform vec3 uBox,uCenter,uVelocity;uniform vec4 uShock;
      varying vec4 vSeed;varying float vFade;${NOISE}
      void main(){
        vSeed=aSeed;
        vec3 p=fract(position+uVelocity*uTime*(.55+.9*aSeed.x)/uBox);
        vec3 edge=smoothstep(vec3(0.),vec3(.12),p)*smoothstep(vec3(1.),vec3(.88),p);vFade=edge.x*edge.y*edge.z;
        p=(p-.5)*uBox+uCenter;
        float t=uTime*(.35+aSeed.y*.7);
        p+=uSwirl*vec3(sin(t+aSeed.z*40.)+.5*sin(t*2.3+aSeed.w*30.),.6*sin(t*1.3+aSeed.x*50.),cos(t*.9+aSeed.w*40.)+.5*cos(t*1.9+aSeed.z*20.));
        vec3 away=p-uShock.xyz;p+=normalize(away+1e-4)*shockRing(p,uShock)*uShockPower*2.4;
        vec4 mv=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;
        float s=uSize*(.45+1.1*aSeed.y*aSeed.y);
        gl_PointSize=clamp(s*projectionMatrix[1][1]*900.*uPunti/-mv.z,1.,90.);
        vFade*=smoothstep(.8,3.,-mv.z); // niente macchie giganti davanti all'obiettivo
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime,uTwinkle,uOpacity;uniform vec3 uColor,uColor2;varying vec4 vSeed;varying float vFade;
      void main(){
        vec2 q=gl_PointCoord*2.-1.;float r=length(q);
        ${PARTICLE_SHAPE[shape]}
        a*=mix(1.,pow(.5+.5*sin(uTime*(1.2+vSeed.x*3.)+vSeed.w*60.),3.),uTwinkle)*vFade*uOpacity;
        if(a<.004)discard;
        gl_FragColor=vec4(mix(uColor,uColor2,vSeed.z),a);
      }`,
    transparent: true,
    depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = 5;
  return points;
}

// ------------------------------------------------- luci e ologrammi finti ---

/** Cono/cilindro di luce: intenso al centro della sagoma e svanente verso la punta e i bordi. */
export function beamMaterial(color, power = 1, { pulse = 0, flip = false } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: shared.uTime, uColor: { value: vec3Of(color, power) }, uPulse: { value: pulse } },
    vertexShader: `varying vec2 vUv;varying vec3 vN,vV;void main(){vUv=uv;vec4 mv=modelViewMatrix*vec4(position,1.);vN=normalMatrix*normal;vV=-mv.xyz;gl_Position=projectionMatrix*mv;}`,
    fragmentShader: /* glsl */ `
      uniform float uTime,uPulse;uniform vec3 uColor;varying vec2 vUv;varying vec3 vN,vV;${NOISE}
      void main(){
        float f=pow(abs(dot(normalize(vN),normalize(vV))),2.2);float y=${flip ? 'vUv.y' : '1.-vUv.y'};
        float a=f*pow(max(1.-y,0.),1.7)*(1.-uPulse+uPulse*(.6+.4*sin(uTime*5.-y*16.)));
        a*=.8+.4*n21(vec2(vUv.x*14.,y*5.+uTime*.7));
        gl_FragColor=vec4(uColor,a);
      }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  });
}

/** Pannello olografico: glifi, scanline e disturbi. */
export function hologramMaterial(colorA, colorB, seed = 0) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: shared.uTime, uA: { value: vec3Of(colorA, 1.35) }, uB: { value: vec3Of(colorB, 1.35) }, uSeed: { value: seed } },
    vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: /* glsl */ `
      uniform float uTime,uSeed;uniform vec3 uA,uB;varying vec2 vUv;${NOISE}
      void main(){
        vec2 u=vUv;float gl=step(.965,h11(floor(uTime*9.)+uSeed));u.x+=gl*(h11(floor(u.y*22.)+uTime)-.5)*.12;
        vec2 g=vec2(u.x*12.,u.y*20.);vec2 id=floor(g);float sp=floor(uTime*(.6+h11(id.x+uSeed)*2.2));
        vec2 c=fract(g);vec2 b=floor(c*vec2(4.,5.));
        float glyph=step(.52,h21(b+id*7.+sp*3.+uSeed))*step(.1,c.x)*step(c.x,.88)*step(.12,c.y)*step(.35,h21(id+sp+uSeed));
        float col=step(.4,h11(id.x*3.+uSeed));
        // grafico a barre nella fascia bassa, anello nella fascia alta
        float bar=step(u.y,.26*(.3+.7*n21(vec2(floor(u.x*24.),uTime*.8+uSeed))))*step(.2,fract(u.x*24.));
        vec2 r=(u-vec2(.5,.72))*vec2(1.2,.75)*3.1;float ring=smoothstep(.05,.0,abs(length(r)-.55))+smoothstep(.03,.0,abs(length(r)-.4))*step(.3,fract(atan(r.y,r.x)*1.4+uTime*.3));
        float v=max(max(glyph*col*step(.3,u.y)*.55,bar*.8),ring);
        float scan=.72+.28*sin(vUv.y*260.-uTime*7.);
        float edge=smoothstep(.0,.015,min(min(vUv.x,1.-vUv.x),min(vUv.y,1.-vUv.y)));
        float frame=1.-smoothstep(.0,.012,abs(min(min(vUv.x,1.-vUv.x),min(vUv.y,1.-vUv.y))-.02));
        gl_FragColor=vec4(mix(uA,uB,vUv.y),(v*.75+frame*.8+.07)*scan*edge*.75);
      }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  });
}

/** Barriera energetica a esagoni sul bordo del ring: quasi invisibile, si accende sugli impatti. */
export function barrierMaterial(color, height) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: shared.uTime, uShock: shared.uShock, uShockPower: shared.uShockPower, uFeetA: shared.uFeetA, uFeetB: shared.uFeetB, uColor: { value: vec3Of(color, 1.5) }, uH: { value: height } },
    vertexShader: `varying vec3 vWp;varying vec2 vUv;void main(){vUv=uv;vec4 w=modelMatrix*vec4(position,1.);vWp=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: /* glsl */ `
      uniform float uTime,uH,uShockPower;uniform vec4 uShock;uniform vec3 uColor,uFeetA,uFeetB;varying vec3 vWp;varying vec2 vUv;${NOISE}
      float hexE(vec2 p){const vec2 s=vec2(1.,1.7320508);vec4 c=floor(vec4(p,p-vec2(.5,1.))/s.xyxy)+.5;vec4 h=vec4(p-c.xy*s,p-(c.zw+.5)*s);
        vec2 q=abs(dot(h.xy,h.xy)<dot(h.zw,h.zw)?h.xy:h.zw);return .5-max(q.x*.5+q.y*.8660254,q.x);}
      void main(){
        float along=abs(vWp.x)>abs(vWp.z)?vWp.z:vWp.x;float y=clamp(vWp.y/uH,0.,1.);
        float line=smoothstep(.055,.0,hexE(vec2(along,vWp.y)*1.7));
        float near=exp(-min(distance(vWp,uFeetA+vec3(0.,1.,0.)),distance(vWp,uFeetB+vec3(0.,1.,0.)))*.75);
        float wave=shockRing(vWp,uShock)*uShockPower;
        float a=line*(.03+near*1.1+wave*1.6)+pow(1.-y,7.)*.32+wave*.12;
        gl_FragColor=vec4(uColor,a*(1.-y));
      }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  });
}

/** Scie di traffico: ogni istanza scorre lungo la propria corsia (tutto in vertex shader). */
export function trafficStreaks(count, random, lanes, colors) {
  const base = new THREE.BoxGeometry(1, 0.07, 0.16);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.index = base.index;
  geometry.setAttribute('position', base.attributes.position);
  const from = new Float32Array(count * 3), to = new Float32Array(count * 3), data = new Float32Array(count * 2), tint = new Float32Array(count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const lane = lanes[Math.floor(random() * lanes.length)];
    const jitter = [(random() - 0.5) * 1.4, (random() - 0.5) * 0.9, (random() - 0.5) * 1.4];
    for (let k = 0; k < 3; k++) { from[i * 3 + k] = lane[0][k] + jitter[k]; to[i * 3 + k] = lane[1][k] + jitter[k]; }
    data[i * 2] = random(); data[i * 2 + 1] = 0.05 + random() * 0.07;
    c.set(colors[Math.floor(random() * colors.length)]).multiplyScalar(2.6).toArray(tint, i * 3);
  }
  geometry.setAttribute('aFrom', new THREE.InstancedBufferAttribute(from, 3));
  geometry.setAttribute('aTo', new THREE.InstancedBufferAttribute(to, 3));
  geometry.setAttribute('aData', new THREE.InstancedBufferAttribute(data, 2));
  geometry.setAttribute('aTint', new THREE.InstancedBufferAttribute(tint, 3));
  geometry.instanceCount = count;
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms: { uTime: shared.uTime },
    vertexShader: /* glsl */ `
      attribute vec3 aFrom,aTo,aTint;attribute vec2 aData;uniform float uTime;varying vec3 vC;varying float vX;
      void main(){
        float t=fract(aData.x+uTime*aData.y);vec3 dir=normalize(aTo-aFrom);vec3 side=normalize(cross(dir,vec3(0.,1.,0.)));vec3 up=cross(side,dir);
        vec3 p=mix(aFrom,aTo,t)+dir*position.x*2.6+up*position.y+side*position.z;
        vX=position.x+.5;vC=aTint*smoothstep(0.,.08,t)*smoothstep(1.,.92,t);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `varying vec3 vC;varying float vX;void main(){gl_FragColor=vec4(vC*(.12+pow(vX,3.)*1.6),1.);}`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  mesh.frustumCulled = false;
  return mesh;
}
