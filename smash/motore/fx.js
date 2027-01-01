import * as THREE from '../../vendor/three180.js';
import { ShaderPass } from '../../vendor/three180.js';
import { shared } from './arena-shaders.js';

// Grading cinematografico in spazio lineare (prima di OutputPass): contrasto e
// toni divisi per arena, foschia di calore, grana leggera e, sull'impatto,
// aberrazione cromatica + zoom blur centrati sul colpo.
// Telefono: un passaggio solo fa bordi lisci, nitidezza, colore e uscita a schermo. Lavora ai pixel dello schermo leggendo la scena,
// che e' disegnata piu' piccola: costa meno dei due passaggi che sostituisce e toglie scalette e velo di sfocato.
const NITIDO = /* glsl */ `uniform vec2 uPasso;
  const vec3 LUMA=vec3(.2126,.7152,.0722);
  vec3 P(vec2 u){vec3 c=texture2D(tDiffuse,u).rgb;return c/(1.+dot(c,LUMA));} // compressa: una luce forte non seghetta il suo bordo
  vec3 nitido(vec2 uv){
    vec3 m=P(uv),a=P(uv+uPasso*vec2(-.5)),b=P(uv+uPasso*vec2(.5,-.5)),c=P(uv+uPasso*vec2(-.5,.5)),d=P(uv+uPasso*vec2(.5));
    vec4 l=sqrt(max(vec4(dot(a,LUMA),dot(b,LUMA),dot(c,LUMA),dot(d,LUMA)),0.));float lm=sqrt(max(dot(m,LUMA),0.));
    float lo=min(lm,min(min(l.x,l.y),min(l.z,l.w))),hi=max(lm,max(max(l.x,l.y),max(l.z,l.w)));
    vec3 r=m+(m-(a+b+c+d)*.25)*NITIDEZZA;
    if(hi-lo>max(.04,hi*.13)){ // bordo: si media lungo la sua direzione
      vec2 v=vec2(l.z+l.w-l.x-l.y,l.x+l.z-l.y-l.w);
      v=clamp(v/(min(abs(v.x),abs(v.y))+max((l.x+l.y+l.z+l.w)*.03,.008)),-6.,6.)*uPasso;
      vec3 A=.5*(P(uv-v/6.)+P(uv+v/6.)),B=A*.5+.25*(P(uv-v*.5)+P(uv+v*.5));float lb=sqrt(max(dot(B,LUMA),0.));
      r=lb<lo||lb>hi?A:B;
    }
    r=max(r,0.);return r/max(1.-dot(r,LUMA),.02);}
  `;

/** `telefono`: la versione in un passaggio solo, che sostituisce anche OutputPass. */
export function createGradePass(telefono = false) {
  return new ShaderPass({
    uniforms: {
      tDiffuse: { value: null },
      uImpact: { value: 0 },
      uCenter: { value: new THREE.Vector2(0.5, 0.5) },
      uPasso: { value: new THREE.Vector2(1, 1) }, // un pixel della scena (solo telefono)
      uTime: { value: 0 },
      uShadowTint: { value: new THREE.Color(1, 1, 1) },
      uLightTint: { value: new THREE.Color(1, 1, 1) },
      uTone: { value: new THREE.Vector4(1.1, 1.06, 0.22, 0) }, // saturazione, contrasto, vignettatura, calore
    },
    vertexShader: `varying vec2 vUv;
      void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader: `uniform sampler2D tDiffuse;uniform float uImpact;uniform vec2 uCenter;uniform float uTime;uniform vec3 uShadowTint,uLightTint;uniform vec4 uTone;varying vec2 vUv;
      ${telefono ? NITIDO.replace('NITIDEZZA', '.9') : ''}
      float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
      float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
      void main(){
        vec2 uv=vUv;
        if(uTone.w>0.){ // aria rovente: rifrazione che sale dal basso, assente al centro dell'azione
          float m=uTone.w*smoothstep(.95,.35,uv.y)*smoothstep(.12,.45,abs(uv.y-.42)+abs(uv.x-.5)*.35);
          vec2 p=vec2(uv.x*26.,uv.y*15.-uTime*1.5);uv+=(vec2(vn(p),vn(p+9.))-.5)*m;
        }
        vec2 d=uv-uCenter;
        ${telefono ? 'vec3 c=nitido(uv);' : `vec2 ca=d*length(d)*(.002+uImpact*.014);
        vec3 c=vec3(texture2D(tDiffuse,uv-ca).r,texture2D(tDiffuse,uv).g,texture2D(tDiffuse,uv+ca).b);`}
        if(uImpact>.02){
          vec3 acc=c;
          for(int i=1;i<6;i++) acc+=texture2D(tDiffuse,uv-d*float(i)*.008*uImpact).rgb;
          c=mix(c,acc/6.,clamp(uImpact,0.,.85));
        }
        float l=dot(c,vec3(.2126,.7152,.0722));
        c*=mix(uShadowTint,uLightTint,smoothstep(.02,.55,l));
        c=mix(vec3(l),c,uTone.x);
        c=pow(max(c,0.)/.18,vec3(uTone.y))*.18; // contrasto attorno al grigio medio
        c*=1.+(hash(vUv*913.+fract(uTime)*97.)-.5)*.035;
        vec2 v=(vUv-.5)*vec2(1.,.82);
        c*=1.-uTone.z*smoothstep(.28,.78,length(v));
        gl_FragColor=vec4(max(c,0.),1.);
        ${telefono ? '#include <tonemapping_fragment>\n#include <colorspace_fragment>' : ''}
      }`,
  });
}

// Schegge d'impatto: un solo InstancedMesh (1 draw call) con gravita' e rimbalzo.
const SHARDS = 192;

export function createShards(scene) {
  const mesh = new THREE.InstancedMesh(
    new THREE.TetrahedronGeometry(0.075),
    new THREE.MeshBasicMaterial({ toneMapped: false }),
    SHARDS,
  );
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  const color = new THREE.Color();
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const s = new THREE.Vector3();
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  const list = Array.from({ length: SHARDS }, (_, i) => {
    mesh.setMatrixAt(i, zero);
    mesh.setColorAt(i, color.set(0xffffff)); // crea instanceColor prima della prima compilazione
    return { life: 0, max: 1, p: new THREE.Vector3(), v: new THREE.Vector3(), spin: new THREE.Vector3(), rot: new THREE.Vector3() };
  });
  scene.add(mesh);
  let cursor = 0, alive = 0;

  function burst(at, hex, count, speed = 1) {
    color.set(hex).multiplyScalar(2.4); // HDR: sopra la soglia del bloom
    for (let n = 0; n < count; n++) {
      const i = cursor++ % SHARDS;
      const p = list[i];
      p.life = p.max = 0.35 + Math.random() * 0.45;
      p.p.set(at.x, at.y, at.z);
      p.v.randomDirection().multiplyScalar((3.5 + Math.random() * 6) * speed);
      p.v.y = Math.abs(p.v.y) * 0.8 + 2.5;
      p.spin.randomDirection().multiplyScalar(18);
      mesh.setColorAt(i, color);
    }
    mesh.instanceColor.needsUpdate = true;
    alive = SHARDS;
  }

  function update(dt) {
    if (!alive) return;
    alive = 0;
    for (let i = 0; i < SHARDS; i++) {
      const p = list[i];
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) { mesh.setMatrixAt(i, zero); continue; }
      alive++;
      p.v.y -= 22 * dt;
      p.v.multiplyScalar(1 - 1.6 * dt);
      p.p.addScaledVector(p.v, dt);
      if (p.p.y < 0.04 && p.v.y < 0) { p.p.y = 0.04; p.v.y *= -0.32; p.v.x *= 0.6; p.v.z *= 0.6; }
      p.rot.addScaledVector(p.spin, dt);
      q.setFromEuler(e.set(p.rot.x, p.rot.y, p.rot.z));
      s.setScalar(Math.min(1, (p.life / p.max) * 2.5) * (0.7 + (i % 5) * 0.15));
      mesh.setMatrixAt(i, m.compose(p.p, q, s));
    }
    mesh.instanceMatrix.needsUpdate = true;
  }

  return { burst, update };
}

// Polvere dei movimenti: atterraggi, scatti, passi e onde d'urto. Un solo
// Points con traiettorie in vertex shader: la CPU scrive solo alla nascita.
const PUFFS = 320;

export function createDust(scene) {
  const geometry = new THREE.BufferGeometry();
  const attribute = (name, size) => {
    const a = new THREE.BufferAttribute(new Float32Array(PUFFS * size), size).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute(name, a);
    return a;
  };
  const origin = attribute('position', 3), velocity = attribute('aVelocity', 3), life = attribute('aLife', 4), tint = attribute('aTint', 3);
  life.array.fill(-99);
  const uniforms = { uTime: { value: 0 }, uPunti: shared.uPunti };
  const points = new THREE.Points(geometry, new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `attribute vec3 aVelocity,aTint;attribute vec4 aLife;uniform float uTime,uPunti;varying vec3 vTint;varying vec2 vK;
      void main(){float t=uTime-aLife.x;float k=t/max(aLife.y,.01);vTint=aTint;vK=vec2(k,aLife.w);
        vec3 p=position+aVelocity*(1.-exp(-t*3.2))/3.2+vec3(0.,t*.25,0.);vec4 mv=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;
        float on=step(0.,t)*step(k,1.);gl_PointSize=on*min(aLife.z*(.45+1.1*sqrt(clamp(k,0.,1.)))*projectionMatrix[1][1]*540.*uPunti/-mv.z,260.);if(on<.5)gl_Position=vec4(2.,2.,2.,1.);}`,
    fragmentShader: `varying vec3 vTint;varying vec2 vK;
      float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      void main(){vec2 p=gl_PointCoord*2.-1.;float r=length(p);float s=n(p*2.2+vK.y*40.)*.6+n(p*5.+vK.y*17.)*.4;
        float a=smoothstep(1.,.15,r+(s-.5)*.9)*pow(1.-vK.x,1.6)*.42*smoothstep(0.,.06,vK.x);if(a<.004)discard;
        gl_FragColor=vec4(vTint*(.75+.5*s)*(1.-p.y*.18),a);}`,
    transparent: true, depthWrite: false,
  }));
  points.frustumCulled = false;
  points.renderOrder = 4;
  scene.add(points);
  const color = new THREE.Color();
  let cursor = 0, now = 0;

  return {
    /** `ring` = 1 anello radente, 0 sbuffo; dir spinge la nuvola (scie di scatto). */
    burst(at, hex, count, { speed = 2.5, size = 0.9, ring = 1, dir = null, duration = 0.8 } = {}) {
      color.set(hex).multiplyScalar(0.7);
      for (let n = 0; n < count; n++) {
        const i = cursor++ % PUFFS, a = Math.random() * Math.PI * 2, s = speed * (0.55 + Math.random() * 0.6);
        origin.setXYZ(i, at.x + Math.cos(a) * 0.25, at.y + 0.08, at.z + Math.sin(a) * 0.25);
        velocity.setXYZ(i, Math.cos(a) * s * ring + (dir?.x ?? 0) * s, Math.random() * speed * 0.35, Math.sin(a) * s * ring + (dir?.z ?? 0) * s);
        life.setXYZW(i, now, duration * (0.6 + Math.random() * 0.7), size * (0.6 + Math.random() * 0.8), Math.random());
        tint.setXYZ(i, color.r, color.g, color.b);
      }
      for (const a of [origin, velocity, life, tint]) a.needsUpdate = true;
    },
    update(dt) { now += dt; uniforms.uTime.value = now; },
  };
}

// Lampo d'impatto: un quad rivolto alla camera, tutto calcolato in fragment
// (nucleo, raggi affusolati, striscia anamorfica, anello d'urto; scudo se parato).
export function createImpacts(scene, camera, size = 14) {
  const geometry = new THREE.PlaneGeometry(2, 2);
  const pool = Array.from({ length: size }, () => {
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
      uniforms: { uK: { value: 1 }, uSeed: { value: 0 }, uGuard: { value: 0 }, uColor: { value: new THREE.Color() } },
      vertexShader: 'varying vec2 vP;void main(){vP=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform float uK,uSeed,uGuard;uniform vec3 uColor;varying vec2 vP;
        float h(float n){return fract(sin(n*91.345+uSeed*47.1)*47453.5453);}
        void main(){float r=length(vP),a=atan(vP.y,vP.x)/6.28318+.5;float k=uK,inv=1.-k,out1=1.-pow(1.-k,3.);
          vec3 c=vec3(0.);
          c+=mix(uColor,vec3(1.),.65)*exp(-r*r*(80.+k*240.))*1.2*inv*inv;                   // nucleo
          c+=uColor*exp(-r*7.)*.22*inv*inv;                                                   // alone
          for(int i=0;i<2;i++){float n=i==0?17.:31.;float id=floor(a*n),f=fract(a*n)-.5;float q=h(id+float(i)*50.);  // raggi
            float len=(.35+.62*q)*out1;float w=(.10+.22*h(id+9.))*(1.-smoothstep(0.,len,r))*n/(n+r*60.);
            float ray=smoothstep(w,w*.2,abs(f))*step(.42,q)*smoothstep(len*.72*k,len*.72*k+.1,r)*step(r,len);
            c+=mix(uColor,vec3(1.),.35)*ray*2.6*inv*(1.-uGuard*.7);}
          c+=mix(uColor,vec3(1.),.4)*exp(-vP.y*vP.y*2600.)*exp(-abs(vP.x)*3.2)*1.5*pow(inv,3.);// striscia
          float R=.12+.80*out1;float wob=.004*sin(a*6.28318*7.+uSeed*20.);
          c+=uColor*exp(-pow((r-R+wob)*(46.+k*50.),2.))*.9*inv*inv;                           // onda
          if(uGuard>.5){float s=6.28318/6.;float an=mod(a*6.28318,s)-s*.5;float hx=r*cos(an);  // scudo esagonale
            c+=uColor*(exp(-pow((hx-.52)*46.,2.))*2.2+smoothstep(.52,.2,hx)*.12+exp(-pow((hx-.36-k*.2)*40.,2.))*.8)*inv;}
          c*=smoothstep(1.,.82,r);gl_FragColor=vec4(c,1.);}`,
      transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    }));
    mesh.visible = false;
    mesh.renderOrder = 20;
    scene.add(mesh);
    return { mesh, life: 0, max: 1, roll: 0 };
  });
  let cursor = 0;
  return {
    burst(at, color, power = 1, guarded = false) {
      const p = pool[cursor++ % size], u = p.mesh.material.uniforms;
      p.life = p.max = guarded ? 0.24 : 0.3 + power * 0.07;
      p.roll = guarded ? 0 : Math.random() * 0.7 - 0.35;
      p.mesh.position.set(at.x, at.y, at.z);
      p.mesh.scale.setScalar(guarded ? 1.3 : 0.9 + power * 0.58);
      p.mesh.visible = true;
      u.uSeed.value = Math.random() * 10;
      u.uGuard.value = guarded ? 1 : 0;
      u.uColor.value.set(color);
    },
    update(dt) {
      for (const p of pool) {
        if (!p.mesh.visible) continue;
        p.life -= dt;
        if (p.life <= 0) { p.mesh.visible = false; continue; }
        p.mesh.quaternion.copy(camera.quaternion);
        p.mesh.rotateZ(p.roll);
        p.mesh.material.uniforms.uK.value = 1 - p.life / p.max;
      }
    },
  };
}

// Proiettile: sfera di plasma con guscio e scia orientata lungo la traiettoria.
const NOISE3 = `float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
const orbGeometry = new THREE.IcosahedronGeometry(0.42, 5);
const tailGeometry = new THREE.ConeGeometry(0.44, 2.7, 24, 12, true).rotateX(-Math.PI / 2).translate(0, 0, -1.35); // punta indietro, moto verso +z
const ORB_VERTEX = `uniform float uTime;varying vec3 vP,vN,vV;${NOISE3}
void main(){vP=position;vec3 q=position;
#ifdef TAIL
float t=clamp(-q.z/2.7,0.,1.);q.xy+=(vec2(n3(vec3(q.z*1.7+uTime*7.,1.,0.)),n3(vec3(q.z*1.7+uTime*7.,5.,0.)))-.5)*t*.5;
#else
q+=normal*(n3(position*6.+uTime*4.)-.5)*.12;
#endif
vec4 mv=modelViewMatrix*vec4(q,1.);vN=normalMatrix*normal;vV=-mv.xyz;gl_Position=projectionMatrix*mv;}`;

export function createProjectile() {
  const uniforms = { uTime: { value: 0 }, uColor: { value: new THREE.Color() } };
  const material = (tail) => new THREE.ShaderMaterial({
    uniforms, defines: tail ? { TAIL: 1 } : {}, vertexShader: ORB_VERTEX,
    fragmentShader: `uniform float uTime;uniform vec3 uColor;varying vec3 vP,vN,vV;${NOISE3}
      void main(){float f=1.-abs(dot(normalize(vN),normalize(vV)));
      #ifdef TAIL
      float t=clamp(-vP.z/2.7,0.,1.);float n=n3(vec3(vP.xy*5.,vP.z*2.2+uTime*11.))*.65+n3(vec3(vP.xy*11.,vP.z*5.+uTime*19.))*.35;
      float a=smoothstep(.95,.1,f)*pow(1.-t,1.5)*smoothstep(.15,.75,n+.25*(1.-t));gl_FragColor=vec4(mix(uColor*1.5,vec3(1.5),pow(1.-t,5.)*.5),a*.85);
      #else
      float n=n3(vP*7.+vec3(0.,uTime*3.,uTime*5.));float v=pow(1.-abs(n*2.-1.),4.);
      gl_FragColor=vec4(uColor*(.5+v*1.5)+vec3(.8)*v*pow(1.-f,2.)+uColor*pow(f,2.)*1.8,1.);
      #endif
      }`,
    transparent: tail, depthWrite: !tail, side: tail ? THREE.DoubleSide : THREE.FrontSide, blending: tail ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  const group = new THREE.Group();
  const tail = new THREE.Mesh(tailGeometry, material(true));
  tail.renderOrder = 6;
  group.add(new THREE.Mesh(orbGeometry, material(false)), tail);
  group.userData.set = (shot, color, time) => {
    group.position.set(shot.x, shot.y, shot.z);
    group.rotation.y = Math.atan2(shot.vx, shot.vz);
    group.scale.setScalar(Math.max(0.8, (shot.radius ?? 0.55) / 0.55));
    uniforms.uColor.value.set(color);
    uniforms.uTime.value = time;
  };
  return group;
}

// Scia di un colpo: nastro tra due ossa, ammorbidito con Catmull-Rom perche' i
// frame attivi sono pochissimi e un nastro a segmenti dritti si vedrebbe.
const TRAIL_LIFE = 0.17, TRAIL_STEPS = 44;

export function createTrail(scene) {
  const geometry = new THREE.BufferGeometry();
  const position = new THREE.BufferAttribute(new Float32Array((TRAIL_STEPS + 1) * 6), 3).setUsage(THREE.DynamicDrawUsage);
  const info = new THREE.BufferAttribute(new Float32Array((TRAIL_STEPS + 1) * 4), 2).setUsage(THREE.DynamicDrawUsage);
  const index = [];
  for (let i = 0; i < TRAIL_STEPS; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  geometry.setAttribute('position', position).setAttribute('aInfo', info).setIndex(index);
  const color = { value: new THREE.Color() };
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms: { uColor: color },
    vertexShader: 'attribute vec2 aInfo;varying vec2 vI;void main(){vI=aInfo;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform vec3 uColor;varying vec2 vI;
      void main(){float f=pow(1.-clamp(vI.x,0.,1.),1.6),edge=smoothstep(.5,.82,vI.y)*smoothstep(1.,.86,vI.y);f*=smoothstep(1.,.9,vI.y);
        vec3 c=uColor*(pow(vI.y,2.2)*.8+.04)+mix(uColor,vec3(1.),.5)*edge*.6;gl_FragColor=vec4(c*f,1.);}`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  }));
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.renderOrder = 7;
  scene.add(mesh);
  const samples = []; // dal piu' recente al piu' vecchio
  const p = new THREE.Vector3();
  const curve = (key, i, t) => {
    const at = (n) => samples[Math.min(samples.length - 1, Math.max(0, n))][key];
    const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
    const axis = (k) => b[k] + 0.5 * t * (c[k] - a[k] + t * (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k] + t * (3 * (b[k] - c[k]) + d[k] - a[k])));
    return p.set(axis('x'), axis('y'), axis('z'));
  };

  return {
    clear() { samples.length = 0; mesh.visible = false; },
    /** bones = [osso interno, osso esterno] mentre il colpo parte, null per lasciar svanire. */
    update(bones, hex, dt) {
      for (const s of samples) s.age += dt;
      while (samples.length && samples.at(-1).age > TRAIL_LIFE) samples.pop();
      if (bones && (dt > 0 || !samples.length)) {
        const inner = bones[0].getWorldPosition(new THREE.Vector3()), outer = bones[1].getWorldPosition(new THREE.Vector3());
        outer.lerp(inner, -0.55); // oltre il polso o la caviglia: la punta dell'arto
        samples.unshift({ inner, outer, age: 0 });
        color.value.set(hex);
      }
      mesh.visible = samples.length > 1;
      if (!mesh.visible) return;
      for (let i = 0; i <= TRAIL_STEPS; i++) {
        const u = (i / TRAIL_STEPS) * (samples.length - 1), k = Math.min(samples.length - 2, Math.floor(u)), t = u - k;
        const age = (samples[k].age + (samples[k + 1].age - samples[k].age) * t) / TRAIL_LIFE;
        curve('inner', k, t); position.setXYZ(i * 2, p.x, p.y, p.z); info.setXY(i * 2, age, 0);
        curve('outer', k, t); position.setXYZ(i * 2 + 1, p.x, p.y, p.z); info.setXY(i * 2 + 1, age, 1);
      }
      position.needsUpdate = info.needsUpdate = true;
    },
  };
}

// Aura di carica degli speciali: fiamme che salgono attorno al corpo e un
// cerchio d'energia a terra che si stringe man mano che il colpo e' pronto.
export function createAura(scene) {
  const uniforms = { uTime: { value: 0 }, uLevel: { value: 0 }, uCharge: { value: 0 }, uColor: { value: new THREE.Color() } };
  const additive = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending };
  const flame = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 1.05, 3.1, 40, 18, true).translate(0, 1.55, 0), new THREE.ShaderMaterial({
    uniforms, ...additive,
    vertexShader: `uniform float uTime,uLevel;varying vec3 vN,vV;varying vec3 vP;${NOISE3}
      void main(){float h=position.y/3.1;vec3 q=position;q.xz*=1.+(n3(vec3(position.xz*2.,h*3.-uTime*5.))-.5)*.75*h+.12*sin(h*9.-uTime*14.)*h;q.y*=.45+.55*uLevel;
        vP=vec3(position.x,h,position.z);vec4 mv=modelViewMatrix*vec4(q,1.);vN=normalMatrix*normal;vV=-mv.xyz;gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `uniform float uTime,uLevel;uniform vec3 uColor;varying vec3 vN,vV,vP;${NOISE3}
      void main(){float rim=1.-abs(dot(normalize(vN),normalize(vV)));float h=vP.y;
        float n=n3(vec3(vP.xz*2.6,h*3.2-uTime*6.5))*.62+n3(vec3(vP.xz*6.,h*7.-uTime*11.))*.38;
        float body=smoothstep(.30+h*.42,.72+h*.2,n+rim*.22);float a=body*(1.-smoothstep(.55,1.,h))*smoothstep(0.,.08,h)*uLevel;
        gl_FragColor=vec4(uColor*(.12+rim*.75)*a,1.);}`,
  }));
  const circle = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 6.4).rotateX(-Math.PI / 2).translate(0, 0.05, 0), new THREE.ShaderMaterial({
    uniforms, ...additive,
    vertexShader: 'varying vec2 vP;void main(){vP=position.xz/3.2;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform float uTime,uLevel,uCharge;uniform vec3 uColor;varying vec2 vP;
      float ring(float r,float R,float w){return exp(-pow((r-R)/w,2.));}
      void main(){float r=length(vP),a=atan(vP.y,vP.x);float shrink=mix(.95,.40,uCharge);
        float v=ring(r,shrink,.018)*step(.25,fract(a/6.28318*6.+uTime*.9))+ring(r,shrink*.8,.010)*step(.45,fract(a/6.28318*14.-uTime*1.6));
        v+=pow(max(0.,sin(a*9.+r*14.+uTime*16.)),14.)*smoothstep(shrink*1.1,shrink*.5,r)*smoothstep(.08,.3,r)*.55; // energia risucchiata
        v+=exp(-r*r*9.)*.55;gl_FragColor=vec4(uColor*v*1.15*uLevel*smoothstep(1.,.85,r),1.);}`,
  }));
  const group = new THREE.Group();
  group.add(flame, circle);
  flame.renderOrder = circle.renderOrder = 5;
  group.visible = false;
  scene.add(group);
  return {
    update(at, floorY, wanted, charge, hex, time, dt) {
      const level = uniforms.uLevel.value = THREE.MathUtils.damp(uniforms.uLevel.value, wanted, wanted > uniforms.uLevel.value ? 14 : 7, dt);
      group.visible = level > 0.02;
      if (!group.visible) return;
      uniforms.uTime.value = time;
      uniforms.uCharge.value = charge;
      uniforms.uColor.value.set(hex);
      group.position.copy(at);
      circle.position.y = floorY - at.y;
    },
  };
}

// Onde d'urto: parete d'energia che si apre. In piedi e' un anello a terra o
// una colonna; ruotata lungo un asse diventa il cono di rottura di uno scatto.
export function createWaves(scene, size = 10) {
  const geometry = new THREE.CylinderGeometry(1, 1, 1, 72, 6, true).translate(0, 0.5, 0);
  const up = new THREE.Vector3(0, 1, 0), axis = new THREE.Vector3();
  const pool = Array.from({ length: size }, () => {
    const uniforms = { uK: { value: 1 }, uSeed: { value: 0 }, uColor: { value: new THREE.Color() } };
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
      uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform float uK,uSeed;uniform vec3 uColor;varying vec3 vP;${NOISE3}
        void main(){float h=vP.y,inv=1.-uK;float n=n3(vec3(vP.xz*7.+uSeed,h*2.5-uK*6.));float spikes=n3(vec3(vP.xz*15.+uSeed,uK*3.));
          float a=smoothstep(1.,.0,h/(.25+.85*spikes))*(.35+.9*n)*pow(inv,1.3);
          vec3 c=uColor*a*.55+mix(uColor,vec3(1.),.45)*exp(-h*18.)*.8*inv*inv;gl_FragColor=vec4(c,1.);}`,
    }));
    mesh.visible = false;
    mesh.renderOrder = 6;
    scene.add(mesh);
    return { mesh, uniforms, life: 0, max: 1, from: 1, to: 1, height: 1 };
  });
  let cursor = 0;
  return {
    burst(at, hex, { from = 0.4, to = 3, height = 1.2, duration = 0.45, dir = null } = {}) {
      const w = pool[cursor++ % size];
      Object.assign(w, { life: duration, max: duration, from, to, height });
      w.mesh.position.set(at.x, at.y, at.z);
      w.mesh.quaternion.setFromUnitVectors(up, dir ? axis.set(dir.x, dir.y ?? 0, dir.z).normalize() : up);
      w.uniforms.uColor.value.set(hex);
      w.uniforms.uSeed.value = Math.random() * 40;
      w.mesh.visible = true;
    },
    update(dt) {
      for (const w of pool) {
        if (!w.mesh.visible) continue;
        w.life -= dt;
        if (w.life <= 0) { w.mesh.visible = false; continue; }
        const k = 1 - w.life / w.max, r = w.from + (w.to - w.from) * (1 - (1 - k) ** 3);
        w.uniforms.uK.value = k;
        w.mesh.scale.set(r, w.height * (0.55 + 0.45 * Math.min(1, k * 5)), r);
      }
    },
  };
}
