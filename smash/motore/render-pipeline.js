import * as THREE from '../../vendor/three180.js';
import { EffectComposer } from '../../vendor/three180.js';
import { Pass, FullScreenQuad } from '../../vendor/three180.js';
import { UnrealBloomPass } from '../../vendor/three180.js';
import { OutputPass } from '../../vendor/three180.js';
import { GTAOPass } from '../../vendor/three180.js';
import { createGradePass } from './fx.js';
import { LEGGERO, PARTENZA, TIERS, createGovernor } from './quality.js';

// Catena: scena (HDR, MSAA, depth) -> occlusione -> luce volumetrica -> bloom ->
// grading -> output. Un solo rendering della scena: AO e volumetrica leggono la
// stessa depth, quindi vento, piattaforme sfumate e trasparenze restano coerenti.

const FULLSCREEN = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';

class ScenePass extends Pass {
  constructor(scene, camera, w, h) {
    super();
    Object.assign(this, { scene, camera });
    this.target = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(w, h) });
    this.quad = new FullScreenQuad(new THREE.ShaderMaterial({
      uniforms: { tDiffuse: { value: this.target.texture } }, vertexShader: FULLSCREEN, depthTest: false, depthWrite: false,
      fragmentShader: 'uniform sampler2D tDiffuse;varying vec2 vUv;void main(){gl_FragColor=min(texture2D(tDiffuse,vUv),vec4(40.));}',
    }));
  }

  setSize(w, h) { this.target.setSize(w, h); }

  render(renderer, writeBuffer) {
    renderer.setRenderTarget(this.target);
    renderer.clear();
    renderer.render(this.scene, this.camera);
    renderer.setRenderTarget(writeBuffer);
    this.quad.render(renderer);
  }
}

/** Rumore bianco 3D: col filtro trilineare diventa value noise periodico a costo di una lettura. */
function noiseVolume(n = 32) {
  const data = new Uint8Array(n ** 3);
  let s = 1234567;
  for (let i = 0; i < data.length; i++) { s = Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9 | 0; data[i] = (s >>> 24) & 255; }
  const texture = new THREE.Data3DTexture(data, n, n, n);
  texture.format = THREE.RedFormat;
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.wrapS = texture.wrapT = texture.wrapR = THREE.RepeatWrapping;
  texture.needsUpdate = true;
  return texture;
}

export const VOLUME_LIGHTS = 4;

const DEPTH_GLSL = `uniform sampler2D tDepth;uniform mat4 uProjInv;
float viewDist(vec2 uv){float d=texture2D(tDepth,uv).r;vec4 v=uProjInv*vec4(uv*2.-1.,d*2.-1.,1.);return -v.z/v.w;}`;

class VolumetricPass extends Pass {
  constructor(camera, sun, depthTexture) {
    super();
    this.needsSwap = false;
    Object.assign(this, { camera, sun, scala: 1 / 2 });
    const make = () => new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, depthBuffer: false });
    this.a = make();
    this.b = make();
    const v3 = () => new THREE.Vector3();
    this.projInv = { value: camera.projectionMatrixInverse };
    const common = { tDepth: { value: depthTexture }, uProjInv: this.projInv };
    this.uniforms = {
      ...common,
      tNoise: { value: noiseVolume() }, tShadow: { value: null }, uShadowMatrix: { value: sun.shadow.matrix }, uHasShadow: { value: 0 },
      uCamWorld: { value: camera.matrixWorld }, uCamPos: { value: v3() }, uTime: { value: 0 }, uPassi: { value: 34 },
      uSunDir: { value: v3().set(0, 1, 0) }, uGlowDir: { value: v3().set(0, 1, 0) }, uSunColor: { value: new THREE.Color() }, uAmbient: { value: new THREE.Color() }, uAmbientLow: { value: new THREE.Color() },
      uDensity: { value: new THREE.Vector4(0.02, 0.12, 0, 0.5) }, // densita', decadimento in quota, quota base, irregolarita'
      uMist: { value: new THREE.Vector4(0, 1.5, 24, 8) }, // densita', spessore, raggio interno, sfumatura
      uShaft: { value: new THREE.Vector2(0.6, 0.08) }, uWind: { value: v3().set(0.4, 0, 0.2) }, uFlat: { value: 0 },
      uLightPos: { value: Array.from({ length: VOLUME_LIGHTS }, () => new THREE.Vector4(0, -99, 0, 1)) },
      uLightColor: { value: Array.from({ length: VOLUME_LIGHTS }, () => new THREE.Color(0)) },
    };
    this.march = new THREE.ShaderMaterial({
      defines: { LIGHTS: VOLUME_LIGHTS }, uniforms: this.uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending,
      vertexShader: FULLSCREEN,
      fragmentShader: /* glsl */ `
        #include <packing>
        precision highp sampler3D;
        ${DEPTH_GLSL}
        uniform sampler3D tNoise;uniform sampler2D tShadow;uniform mat4 uShadowMatrix,uCamWorld;uniform float uHasShadow,uTime,uFlat;uniform int uPassi;
        uniform vec3 uCamPos,uSunDir,uGlowDir,uSunColor,uAmbient,uAmbientLow,uWind;uniform vec4 uDensity,uMist;uniform vec2 uShaft;
        uniform vec4 uLightPos[LIGHTS];uniform vec3 uLightColor[LIGHTS];varying vec2 vUv;
        const float MAX_DIST=95.;
        float hg(float mu,float g){float k=1.-g*g;return k/pow(max(1.+k*0.+g*g-2.*g*mu,1e-3),1.5)*.0796;}
        float density(vec3 p){
          vec3 q=p+uWind*uTime;
          float n=texture(tNoise,q*.0048).r*.62+texture(tNoise,q*.0151+.3).r*.38;
          float d=uDensity.x*exp(-max(p.y-uDensity.z,0.)*uDensity.y)*mix(1.,smoothstep(.22,.78,n)*2.,uDensity.w);
          // banco basso attorno al ring: riempie il mondo senza velare i lottatori
          float r=mix(length(p.xz),max(abs(p.x)-9.,-p.z+2.)+uMist.z-6.,uFlat);
          float ring=smoothstep(uMist.z,uMist.z+uMist.w,r);
          d+=uMist.x*exp(-max(p.y-uDensity.z,0.)/uMist.y)*ring*smoothstep(.34,.74,n);
          return d*mix(.22,1.,smoothstep(7.,34.,distance(p,uCamPos)));} // aria piu' limpida sull'azione
        float sunlight(vec3 p){
          float lit=1.;
          if(uHasShadow>.5){vec4 s=uShadowMatrix*vec4(p,1.);s.xyz/=s.w;
            if(all(greaterThan(s.xyz,vec3(0.)))&&all(lessThan(s.xyz,vec3(1.))))lit=step(s.z-.0015,unpackRGBAToDepth(texture2D(tShadow,s.xy)));}
          // maschera proiettata lungo il sole: fasci visibili anche dove nulla proietta ombra
          vec3 u=normalize(cross(uSunDir,vec3(0.,1.,.01))),w=cross(u,uSunDir);
          float c=texture(tNoise,vec3(dot(p,u),dot(p,w),uTime*.25)*uShaft.y*.33+.17).r*.7+texture(tNoise,vec3(dot(p,u),dot(p,w),uTime*.4)*uShaft.y+.5).r*.3;
          return lit*mix(1.,smoothstep(.40,.66,c)*1.9,uShaft.x);}
        void main(){
          float d=texture2D(tDepth,vUv).r;vec4 v=uProjInv*vec4(vUv*2.-1.,d*2.-1.,1.);v/=v.w;
          vec3 rd=(uCamWorld*vec4(v.xyz,1.)).xyz-uCamPos;float dist=length(rd);rd/=dist;
          bool sky=d>=.99999;float far=sky?1e4:dist;float end=min(far,MAX_DIST);
          float jit=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
          float mu=dot(rd,uGlowDir);float phase=hg(mu,.78)*.42+hg(mu,.35)*.7+.035;
          vec3 L=vec3(0.);float T=1.;float prev=0.;
          for(int i=0;i<uPassi;i++){
            float a=(float(i)+1.)/float(uPassi);float t1=end*a*mix(a,1.,.35);float dt=t1-prev;
            vec3 p=uCamPos+rd*(prev+dt*jit);prev=t1;
            float k=density(p);if(k<1e-5)continue;
            vec3 S=uSunColor*phase*sunlight(p)+mix(uAmbientLow,uAmbient,smoothstep(-2.,14.,p.y));
            for(int j=0;j<LIGHTS;j++){vec3 q=uLightPos[j].xyz-p;float r2=dot(q,q);float rr=uLightPos[j].w;S+=uLightColor[j]*pow(max(1.-r2/(rr*rr),0.),2.)/(1.+r2*.22);}
            float e=exp(-k*dt);L+=T*S*(1.-e);T*=e;if(T<.01)break;
          }
          // oltre il raggio di marcia basta l'integrale analitico
          if(far>MAX_DIST){float y=uCamPos.y+rd.y*MAX_DIST;float len=min(far,sky?130.:400.)-MAX_DIST;
            float k=uDensity.x*exp(-max(y-uDensity.z,0.)*uDensity.y)*.8;float e=exp(-k*len);L+=T*(uSunColor*phase*.6+uAmbient)*(1.-e);T*=e;}
          gl_FragColor=vec4(L,T);
        }`,
    });
    this.blur = new THREE.ShaderMaterial({
      uniforms: { ...common, tDiffuse: { value: null }, uDir: { value: new THREE.Vector2() } }, depthTest: false, depthWrite: false, blending: THREE.NoBlending,
      vertexShader: FULLSCREEN,
      fragmentShader: `${DEPTH_GLSL}uniform sampler2D tDiffuse;uniform vec2 uDir;varying vec2 vUv;
        void main(){float c=viewDist(vUv);vec4 s=vec4(0.);float w=0.;
          for(int i=-4;i<=4;i++){float x=float(i);vec2 u=vUv+uDir*x;float d=viewDist(u);float k=exp(-x*x*.11)*exp(-abs(d-c)/(.35+c*.05));s+=texture2D(tDiffuse,u)*k;w+=k;}
          gl_FragColor=s/w;}`,
    });
    // dst = L + dst * T
    this.composite = new THREE.ShaderMaterial({
      uniforms: { ...common, tDiffuse: { value: this.a.texture }, uTexel: { value: new THREE.Vector2() } }, depthTest: false, depthWrite: false, transparent: true,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.SrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      vertexShader: FULLSCREEN,
      fragmentShader: `${DEPTH_GLSL}uniform sampler2D tDiffuse;uniform vec2 uTexel;varying vec2 vUv;
        void main(){float c=viewDist(vUv);vec2 p=vUv/uTexel-.5;vec2 b=floor(p),f=p-b;vec4 s=vec4(0.);float w=0.;
          for(int y=0;y<2;y++)for(int x=0;x<2;x++){vec2 o=vec2(x,y);vec2 u=(b+o+.5)*uTexel;vec2 q=mix(1.-f,f,o);float k=(q.x*q.y+.001)/(.02+abs(viewDist(u)-c)/(1.+c*.1));s+=texture2D(tDiffuse,u)*k;w+=k;}
          gl_FragColor=s/w;}`,
    });
    this.quad = new FullScreenQuad(this.march);
  }

  setSize(w, h) {
    const hw = Math.max(1, Math.ceil(w * this.scala)), hh = Math.max(1, Math.ceil(h * this.scala));
    this.a.setSize(hw, hh);
    this.b.setSize(hw, hh);
    this.texel = new THREE.Vector2(1 / hw, 1 / hh);
    this.composite.uniforms.uTexel.value.copy(this.texel);
  }

  render(renderer, _write, readBuffer) {
    const u = this.uniforms, shadow = this.sun.shadow.map;
    u.uCamPos.value.setFromMatrixPosition(this.camera.matrixWorld);
    u.tShadow.value = shadow?.texture ?? null;
    u.uHasShadow.value = shadow ? 1 : 0;
    const draw = (material, target) => { this.quad.material = material; renderer.setRenderTarget(target); this.quad.render(renderer); };
    draw(this.march, this.a);
    this.blur.uniforms.tDiffuse.value = this.a.texture;
    this.blur.uniforms.uDir.value.set(this.texel.x * 1.3, 0);
    draw(this.blur, this.b);
    this.blur.uniforms.tDiffuse.value = this.b.texture;
    this.blur.uniforms.uDir.value.set(0, this.texel.y * 1.3);
    draw(this.blur, this.a);
    const autoClear = renderer.autoClear;
    renderer.autoClear = false;
    draw(this.composite, this.renderToScreen ? null : readBuffer);
    renderer.autoClear = autoClear;
  }
}

const MEMO = 'stt_grafica';
/** Il livello che andava bene poco fa: si riparte da li', non dai primi secondi a scatti. */
const ricorda = () => { let m; try { m = sessionStorage.getItem(MEMO)?.split(',').map(Number); } catch { /* memoria vietata: si parte da capo */ } return m?.length === 2 && m.every((n) => n >= 0 && n < TIERS.length) ? m : [PARTENZA, 0]; };

export function createPipeline({ renderer, scene, camera, sun, size }) {
  const [partenza, tetto] = LEGGERO ? ricorda() : [0, 0];
  const [w, h] = size, state = { reflections: true, tier: null };
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType }));
  const scenePass = new ScenePass(scene, camera, w, h);
  const gtao = new GTAOPass(scene, camera, w, h);
  gtao.setGBuffer(scenePass.target.depthTexture);
  gtao.blendIntensity = 1;
  gtao.updateGtaoMaterial({ radius: 0.9, distanceExponent: 1.3, thickness: 1.4, scale: 1.1, samples: 12, distanceFallOff: 1 });
  gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
  const volume = new VolumetricPass(camera, sun, scenePass.target.depthTexture);
  const bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.4, 0.55, 1.0);
  const misuraBloom = bloom.setSize.bind(bloom); bloom.setSize = (x, y) => misuraBloom(x * (state.tier?.bloom || 1), y * (state.tier?.bloom || 1));
  const grade = createGradePass(LEGGERO);
  for (const pass of [scenePass, gtao, volume, bloom, grade, ...(LEGGERO ? [] : [new OutputPass()])]) composer.addPass(pass);

  const applyTier = (tier) => {
    state.tier = tier;
    state.reflections = tier.reflections;
    volume.scala = tier.volume;
    volume.uniforms.uPassi.value = tier.volumeSteps;
    gtao.enabled = tier.ao;
    bloom.enabled = tier.bloom > 0;
    if (scenePass.target.samples !== tier.msaa) { scenePass.target.samples = tier.msaa; scenePass.target.dispose(); }
    const ratio = Math.min(devicePixelRatio, tier.pixelRatio);
    renderer.setPixelRatio(Math.min(devicePixelRatio, tier.schermo ?? ratio)); // sul telefono lo schermo e' piu' fitto della scena: ci pensa il passaggio finale
    composer.setPixelRatio(ratio); // ridimensiona anche le tele di volume e bloom
    sun.shadow.autoUpdate = tier.ombre === 1;
    sun.shadow.needsUpdate = true;
    if (sun.shadow.mapSize.x !== tier.shadow) {
      sun.shadow.mapSize.setScalar(tier.shadow);
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
    }
  };
  const governor = createGovernor((n) => { applyTier(TIERS[n]); if (LEGGERO) try { sessionStorage.setItem(MEMO, [n, governor.tetto]); } catch { /* memoria vietata: pazienza */ } }, { partenza, tetto });
  applyTier(TIERS[partenza]);

  renderer.debug.checkShaderErrors = false; // leggere l'esito di ogni shader ferma tutto finche' la scheda non ha finito
  /** Disegna una volta, fuori schermo, anche quello che ora e' nascosto: shader, texture e maglie sono gia' sulla scheda quando servono. */
  const scalda = (cosa) => {
    const com = [], mostra = (o) => { if (!o.isLight) { com.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; } };
    cosa.traverse(mostra); cosa.traverseAncestors(mostra);
    sun.shadow.needsUpdate = true;
    renderer.setRenderTarget(scenePass.target); renderer.render(scene, camera); renderer.setRenderTarget(null);
    for (const [o, v, f] of com) { o.visible = v; o.frustumCulled = f; }
  };
  /** Compila in anticipo per la tela su cui si disegna davvero: per lo schermo verrebbero shader diversi, mai usati. */
  const compila = async (cosa = scene, prova = true) => {
    renderer.setRenderTarget(scenePass.target);
    const fatto = renderer.compileAsync(cosa, camera, scene).catch(() => {});
    renderer.setRenderTarget(null);
    await fatto; if (prova) scalda(cosa);
  };

  let giri = 0;
  /** Disegna un fotogramma; le ombre, dove il livello lo chiede, si rifanno un giro si' e qualcuno no. */
  const disegna = (dt) => { grade.uniforms.uPasso.value.set(1 / scenePass.target.width, 1 / scenePass.target.height); if (giri++ % state.tier.ombre === 0) sun.shadow.needsUpdate = true; composer.render(dt); };
  let ultimo = 0;
  /** Sul telefono non si corre oltre i 60-90 al secondo (scalda e poi rallenta), e chi non ce la fa va a 30 fissi. */
  const tocca = (ora) => { if (LEGGERO && ora - ultimo < (governor.lento ? 29 : 10)) return false; ultimo = ora; return true; };

  return { composer, scenePass, gtao, volume, bloom, grade, state, governor, applyTier, compila, disegna, tocca };
}
