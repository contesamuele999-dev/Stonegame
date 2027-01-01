// Il lottatore a schermo: carica la scultura (smash/modelli/<id>.bin), la veste di materiali
// e la muove con ossa e articolazioni calcolate a ogni fotogramma dalla posa (vedi pose.js).
//
// Spazio del personaggio: +Z avanti, +Y in alto, +X la sua sinistra. Origine tra i piedi.
import * as THREE from '../vendor/three180.js';
import { LEGGERO } from './motore/quality.js';

const { sin, cos, max, min, abs, PI } = Math;
const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
const limita = (v, a, b) => max(a, min(b, v));
const VOLTI = new URL('./modelli/', import.meta.url), BASE = LEGGERO ? new URL('leggeri/', VOLTI) : VOLTI; // stesse sculture, un quarto dei triangoli

/** Luce di taglio e di riempimento: le imposta la scenografia, le usano tutti i materiali dei lottatori. */
export const luceLottatori = {
  uRimDir: { value: new THREE.Vector3(-0.5, 0.45, -0.75).normalize() }, uRim: { value: new THREE.Color(0xffb070) },
  uFill: { value: new THREE.Color(0x8090b0) },
};

// ------------------------------------------------------------------ carico ---
export async function apri(nome) {
  const r = await fetch(new URL(nome, BASE));
  if (!r.ok) throw new Error(`${nome}: ${r.status}`);
  const buf = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const n = new DataView(buf).getUint32(0, true), info = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), da = 4 + n;
  const pezzi = {};
  for (const p of info.pezzi) {
    const g = new THREE.BufferGeometry(), q = new Int16Array(buf, da + p.pos, p.n * 4), pos = new Float32Array(p.n * 3);
    for (let i = 0; i < p.n; i++) for (let k = 0; k < 3; k++) pos[i * 3 + k] = (q[i * 4 + k] / 32767) * 2;
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(buf, da + p.nor, p.n * 4), 4, true));
    g.setAttribute('aExtra', new THREE.BufferAttribute(new Uint8Array(buf, da + p.extra, p.n * 4), 4, true));
    if (p.ossa !== undefined) {
      g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(buf, da + p.ossa, p.n * 4), 4));
      g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(buf, da + p.pesi, p.n * 4), 4, true));
    }
    g.setIndex(new THREE.BufferAttribute(p.largo === 4 ? new Uint32Array(buf, da + p.idx, p.ni) : new Uint16Array(buf, da + p.idx, p.ni), 1));
    pezzi[p.nome] = g;
  }
  return { info, pezzi };
}

// --------------------------------------------------------------- materiali ---
const RUMORE = /* glsl */ `
  float h31s(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
  float ns(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(mix(h31s(i),h31s(i+vec3(1,0,0)),f.x),mix(h31s(i+vec3(0,1,0)),h31s(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31s(i+vec3(0,0,1)),h31s(i+vec3(1,0,1)),f.x),mix(h31s(i+vec3(0,1,1)),h31s(i+vec3(1,1,1)),f.x),f.y),f.z);}
  // increspa la normale a partire da un'altezza, senza bisogno di coordinate UV
  vec3 rilievo(vec3 n,float h,float forza){${LEGGERO ? 'return n;' : ''}vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);vec3 r1=cross(dy,n),r2=cross(n,dx);float d=dot(dx,r1);
    vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2);return normalize(abs(d)*n-forza*g);}`;

/** Materiale di base dei lottatori: ombra scolpita nei vertici, luce di taglio, lampo quando prendono un colpo. */
function materiale(stato, parametri, { uniformi = {}, colore = '', rilievo = '', pelle = false, chiave }) {
  const m = new THREE.MeshPhysicalMaterial({ metalness: 0, ...parametri, ...(LEGGERO ? { sheen: 0, clearcoat: 0 } : {}) }); // sul telefono niente velo di seta e niente micro-rilievo: a quella misura non si vedono
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, luceLottatori, stato, uniformi);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aExtra;varying vec4 vEx;varying vec3 vP,vN0;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvEx=aExtra;vP=position;vN0=normal;');
    let f = s.fragmentShader;
    if (pelle) f = f.replace('#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment.replace('vec3 irradiance = dotNL * directLight.color;',
      // sottopelle: la luce gira oltre il bordo dell'ombra e lì diventa rossa
      'float nl=dot(geometryNormal,directLight.direction);vec3 irradiance=clamp((nl+vec3(.42,.16,.09))/(1.+vec3(.42,.16,.09)),0.,1.);irradiance*=irradiance*.35+.65;irradiance*=directLight.color;')
      // il riflesso invece si ferma dove finisce la luce, altrimenti sui bordi esplode
      .replace('directSpecular += irradiance *', 'directSpecular += dotNL * directLight.color *'));
    f = f.replace('#include <common>', `#include <common>
        varying vec4 vEx;varying vec3 vP,vN0;uniform vec3 uRimDir,uRim,uFill,uLampo;uniform float uAcceso;uniform vec3 uMuta;uniform vec4 uMutaK;uniform vec2 uMutaY;${Object.keys(uniformi).map((k) => `uniform ${uniformi[k].value?.isTexture ? 'sampler2D' : uniformi[k].value?.isColor || uniformi[k].value?.isVector3 ? 'vec3' : uniformi[k].value?.isVector4 ? 'vec4' : 'float'} ${k};`).join('')}`)
      .replace('#include <normal_pars_fragment>', `#include <normal_pars_fragment>\n${RUMORE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\nfloat scuro=vEx.x;${colore}
        float muta=uMutaK.x*smoothstep(uMutaY.x,uMutaY.x+.08,vP.y)*(1.-smoothstep(uMutaY.y-.04,uMutaY.y,vP.y));
        if(muta>.001){float lu=dot(diffuseColor.rgb,vec3(.3,.6,.1)),ve=abs(ns(vP*22.+ns(vP*9.)*3.)-.5);diffuseColor.rgb=mix(diffuseColor.rgb,uMuta*(.5+.8*smoothstep(0.,.5,lu))*(1.-uMutaK.w*.5*smoothstep(.05,.0,ve)),muta);}
        diffuseColor.rgb*=mix(.45,1.,scuro);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${rilievo}\nmetalnessFactor=mix(metalnessFactor,uMutaK.y,muta);roughnessFactor=mix(roughnessFactor,uMutaK.z,muta);`)
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=scuro;reflectedLight.indirectSpecular*=scuro*scuro;')
      .replace('#include <emissivemap_fragment>', `{vec3 vd=normalize(vViewPosition);float fr=pow(1.-clamp(dot(vd,normal),0.,1.),3.);vec3 rd=normalize((viewMatrix*vec4(uRimDir,0.)).xyz);
        totalEmissiveRadiance+=uRim*fr*smoothstep(-.25,.75,dot(normal,rd))*scuro*(diffuseColor.rgb*.75+.08);
        totalEmissiveRadiance+=diffuseColor.rgb*uFill*(.55+.45*dot(normal,vd))*scuro${pelle ? '*1.9' : ''};
        totalEmissiveRadiance+=uLampo*uAcceso*(.25+fr*2.2);}`);
    s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => 'smash-' + chiave;
  return m;
}

const col = (h) => ({ value: new THREE.Color(h) });
function materiali(info, foto, stato) {
  const E = info.occhi, ab = info.abito, oro = info.metallo ? { metalness: 0.86, roughness: 0.3, sheen: 0 } : {}; // il Gatto Dorato è di metallo
  const pelle = (viso) => materiale(stato, { roughness: 0.56, specularIntensity: 0.55, clearcoat: 0.06, clearcoatRoughness: 0.45, ...oro }, {
    chiave: viso ? 'viso' : 'mano', pelle: true,
    uniformi: { uPelle: col(info.pelle), uCapelli: col(info.capelli.colore), ...(viso ? { tVolto: { value: foto }, uOcchi: { value: new THREE.Vector3(...E) } } : {}) },
    colore: viso ? `
      vec3 q=vP-uOcchi;vec2 fu=vec2(q.x,q.y+.02)/.2+.5;float mac=ns(vP*70.)*.5+ns(vP*170.)*.5;
      vec3 base=uPelle*(.93+.14*mac);base*=mix(vec3(1.),vec3(1.1,.9,.86),ns(vP*32.)*.55);
      vec3 viso=texture2D(tVolto,clamp(fu,.004,.996)).rgb;
      float avanti=smoothstep(-.105,-.045,q.z)*smoothstep(.0,.03,fu.y);
      diffuseColor.rgb=mix(base,viso,avanti);
      diffuseColor.rgb=mix(diffuseColor.rgb,uCapelli*1.3+uPelle*.1,vEx.y*.93); // cuoio capelluto`
      : 'float mac=ns(vP*90.)*.5+ns(vP*210.)*.5;diffuseColor.rgb=uPelle*(.9+.16*mac)*mix(vec3(1.),vec3(1.12,.86,.8),smoothstep(.06,.1,vP.y)*.45);',
    rilievo: `{float vicino=smoothstep(4.5,1.2,vViewPosition.z);float h=ns(vP*620.)*.00012+ns(vP*230.)*.00016;normal=rilievo(normal,h*vicino,1.);
      ${viso ? 'vec3 q=vP-uOcchi;float oc=length(vec2(abs(q.x)-.0315,q.y*1.5));roughnessFactor=mix(roughnessFactor,.16,smoothstep(.0125,.008,oc));float zt=smoothstep(.03,.0,abs(q.x))*smoothstep(-.06,-.02,q.y);roughnessFactor=mix(roughnessFactor,.46,zt);' : ''}}`,
  });
  // ricami in filo: racemi dorati su spalle e polsi, oppure fiori sparsi
  const RICAMI = { draghi: `float rz=max(smoothstep(1.3,1.37,vP.y+ns(vP*28.)*.05),max(vEx.y,smoothstep(.034,.028,abs(vP.x))*step(0.,vP.z)));vec3 rq=vP*38.+(ns(vP*30.)-.5)*2.6;float ra=abs(ns(rq)-.5),rb=abs(ns(vP*120.+9.)-.5),bz=smoothstep(.012,.0,abs(rz-.5)*.03);float ric=max(smoothstep(.05,.02,ra)*.95,smoothstep(.04,.01,rb)*.45*step(ra,.16))*step(.5,rz);`,
    fiori: `vec2 fq=vP.xy*vec2(17.,17.)+vec2(0.,step(0.,vP.z)*.5);vec2 fi=floor(fq);float fh=h31s(vec3(fi,step(0.,vP.z)));vec2 fd=fq-fi-.5-(vec2(fh,fract(fh*17.))-.5)*.35;float fr2=length(fd),fan=atan(fd.x,fd.y)+fh*6.;float ric=smoothstep(.03,.0,fr2-(.17+.09*abs(cos(fan*2.5))))*step(.6,fract(fh*31.))*smoothstep(.05,.09,abs(vP.x));ric*=.55+.45*smoothstep(.03,.07,fr2);` };
  const stoffa = (c, tipo, ricamo) => materiale(stato, tipo === 'seta'
    ? { roughness: 0.46, sheen: 1, sheenRoughness: 0.35, sheenColor: new THREE.Color(c).lerp(new THREE.Color(0xffffff), 0.35).multiplyScalar(0.55), side: THREE.DoubleSide, ...(c === ab.giacca || c === ab.pantaloni ? oro : {}) }
    : { roughness: tipo === 'scura' ? 0.72 : 0.86, sheen: 0.7, sheenRoughness: 0.6, sheenColor: new THREE.Color(c).multiplyScalar(0.5).addScalar(0.03), side: THREE.DoubleSide }, {
    chiave: 'stoffa-' + tipo + (ricamo ?? ''), uniformi: { uTinta: col(c), uBordo: col(ab.bordo) },
    colore: `float fil=ns(vec3(vP.x*900.,vP.y*60.,vP.z*900.))*.5+ns(vec3(vP.x*60.,vP.y*900.,vP.z*60.))*.5;
      fil=mix(.5,fil,smoothstep(4.,1.2,vViewPosition.z));diffuseColor.rgb=uTinta*(.86+.2*fil)*(.93+.14*ns(vP*9.));if(!gl_FrontFacing)diffuseColor.rgb*=.5;
      ${ricamo ? RICAMI[ricamo] + 'diffuseColor.rgb=mix(diffuseColor.rgb,uBordo*(.75+.5*fil),clamp(ric,0.,1.));' : ''}
      ${tipo === 'gilet' ? 'diffuseColor.rgb=mix(diffuseColor.rgb,uBordo,vEx.y*.85);' : ''}`,
    rilievo: `{float vicino=smoothstep(.0008,.00025,length(fwidth(vP)));float h=(sin(vP.x*2600.+vP.z*2600.)*sin(vP.y*2600.))*.00007+ns(vP*vec3(420.,70.,420.))*${tipo === 'seta' ? '.00022' : '.0004'};
      normal=rilievo(normal,h*vicino+(ns(vP*46.)+ns(vP*vec3(95.,30.,95.))*.5)*.0011,1.);}`,
  });
  const chioma = (tinta, taglio) => materiale(stato, { roughness: 0.42, specularIntensity: 0.8, sheen: 0.4, sheenRoughness: 0.4, sheenColor: new THREE.Color(tinta).multiplyScalar(tinta > '#7' ? 0.5 : 4) }, {
      chiave: 'capelli-' + taglio, uniformi: { uCapelli: col(tinta), uPelle: col(info.pelle), uOcchi: { value: new THREE.Vector3(...E) }, uNodo: { value: taglio === 'crocchia' ? 0.062 : taglio === 'basso' ? -0.03 : 0 } },
      colore: taglio === 'berretto' ? `vec3 q=vP-uOcchi;float ang=atan(q.x,q.z+.085);float cio=.5+.5*sin(ang*92.);cio=cio*.6+ns(vP*520.)*.4;diffuseColor.rgb=uCapelli*(.55+.8*cio);` : `vec3 q=vP-uOcchi;float ang=atan(q.x,q.y-uNodo);float cio=ns(vec3(ang*95.,q.z*26.,1.))*.55+ns(vec3(ang*260.,q.z*40.,4.))*.45;
        diffuseColor.rgb=uCapelli*(.45+1.25*cio);
        float ciglio=ns(vP*vec3(700.,240.,240.))*.6+ns(vP*vec3(1500.,500.,500.))*.4;diffuseColor.rgb=mix(uPelle*.45+uCapelli*.5,diffuseColor.rgb,smoothstep(ciglio*.2,ciglio*.2+.16,vEx.y));`,
      rilievo: `normal=rilievo(normal,cio*.0011,1.);roughnessFactor=${taglio === 'berretto' ? '.95' : '.34+.3*cio'};`,
    });
  return {
    testa: pelle(true), mani: pelle(false), capelli: chioma(info.capelli.colore, info.capelli.taglio), ciocche: chioma(info.capelli.colore, 'ciocche'), barba: info.barba && chioma(info.barba.colore, 'barba'),
    cappello: info.cappello && stoffa(info.cappello.colore, 'cotone'), corona: info.corona && new THREE.MeshBasicMaterial({ color: new THREE.Color(info.corona).multiplyScalar(3.2) }),
    guanto: info.guantoni && materiale(stato, { roughness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.25, ...oro }, { chiave: 'guanto' + (info.metallo ? 'oro' : ''), uniformi: { uTinta: col(info.guantoni) }, colore: `diffuseColor.rgb=mix(uTinta,vec3(.85,.8,.72),step(vP.y,-.003)*step(-.029,vP.y)*${info.metallo ? '0.' : '1.'})*(.9+.15*ns(vP*40.));`, rilievo: 'normal=rilievo(normal,ns(vP*260.)*.0004,1.);' }),
    giacca: stoffa(ab.giacca, ab.tipo === 'seta' ? 'seta' : 'cotone', ab.ricamo), collo: stoffa(ab.giacca, ab.tipo === 'seta' ? 'seta' : 'cotone'),
    pantaloni: stoffa(ab.pantaloni, ab.tipo === 'seta' ? 'seta' : 'scura'), gilet: ab.gilet && stoffa(ab.gilet, 'gilet'), cintura: ab.cintura && stoffa(ab.cintura, 'seta'), sotto: ab.sotto && stoffa(ab.sotto, 'cotone'),
    ...(info.occhiali ? { montatura: new THREE.MeshPhysicalMaterial({ color: info.occhiali.colore, roughness: 0.22, clearcoat: 0.8 }), lenti: new THREE.MeshPhysicalMaterial({ color: info.occhiali.scure ?? 0xdfe8f0, roughness: 0.03, transparent: true, opacity: info.occhiali.scure ? 0.93 : 0.08, envMapIntensity: 1.3, depthWrite: false }) } : {}),
    bordi: materiale(stato, { roughness: 0.5, sheen: 0.5, sheenColor: new THREE.Color(0x443c38) }, { chiave: 'bordi', uniformi: { uTinta: col(ab.bordo) }, colore: 'diffuseColor.rgb=uTinta;', rilievo: 'normal=rilievo(normal,sin((vP.x+vP.y)*2400.)*.0002,1.);' }),
    scarpe: materiale(stato, { roughness: 0.62 }, { chiave: 'scarpe', uniformi: { uTinta: col(ab.scarpe) }, colore: 'diffuseColor.rgb=mix(uTinta,vec3(.62,.58,.5),vEx.y);', rilievo: 'normal=rilievo(normal,ns(vP*300.)*.0004,1.);' }),
  };
}

// ------------------------------------------------------------------- arnesi ---
/** Quel che si tiene nella destra durante le mosse con `arnese`: il ventaglio di Chicca, il pennello di Katya. */
const ARNESI = {
  chicca() {
    const g = new THREE.Group(), t = document.createElement('canvas'), x = t.getContext('2d'); t.width = t.height = 512;
    x.translate(256, 256); x.fillStyle = '#d8401a'; x.fillRect(-256, -256, 512, 512);
    for (let r = 250; r > 100; r -= 3) { x.strokeStyle = `rgba(${r > 225 ? '255,214,120,.8' : '90,10,0,' + (0.02 + 0.1 * Math.random())})`; x.lineWidth = 3; x.beginPath(); x.arc(0, 0, r, 0, 7); x.stroke(); }
    x.fillStyle = '#1d0b06'; x.font = '700 92px serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.save(); x.translate(0, -178); x.fillText('扇', 0, 0); x.restore();
    const mappa = new THREE.CanvasTexture(t); mappa.colorSpace = THREE.SRGBColorSpace;
    const stecche = 26, geo = new THREE.RingGeometry(0.1, 0.34, stecche * 2, 1, PI * 0.08, PI * 0.84), p = geo.attributes.position; // tela a pieghe
    for (let i = 0; i < p.count; i++) p.setZ(i, (i % (stecche * 2 + 1)) % 2 ? 0.006 : -0.006); geo.computeVertexNormals();
    g.add(new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ map: mappa, side: THREE.DoubleSide, roughness: 0.5, sheen: 1, sheenColor: new THREE.Color(0xff8a50), emissive: 0x3a0a02 })));
    const legno = new THREE.MeshStandardMaterial({ color: 0x2a120a, roughness: 0.35 }), asta = new THREE.BoxGeometry(0.006, 0.335, 0.003).translate(0, 0.168, 0);
    for (let i = 0; i <= 13; i++) { const m = new THREE.Mesh(asta, legno); m.rotation.z = -PI * 0.42 + (i / 13) * PI * 0.84; m.position.z = -0.008; g.add(m); }
    g.position.set(0, 0.075, 0.03); return g;
  },
  katya() {
    const g = new THREE.Group(), lacca = new THREE.MeshPhysicalMaterial({ color: 0x3a0f10, roughness: 0.25, clearcoat: 1 }), oro = new THREE.MeshStandardMaterial({ color: 0xc99a3e, metalness: 1, roughness: 0.3 });
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.008, 0.42, 14), lacca));
    const a = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.013, 0.035, 14), oro); a.position.y = 0.22; g.add(a);
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.02, 14), oro); b.position.y = -0.2; g.add(b);
    const punta = new THREE.Mesh(new THREE.LatheGeometry([[0.012, 0], [0.018, 0.03], [0.013, 0.07], [0.004, 0.1], [0, 0.115]].map(([r, y]) => new THREE.Vector2(r, y)), 16), new THREE.MeshPhysicalMaterial({ color: 0x0a0a0d, roughness: 0.28, clearcoat: 0.6 })); punta.position.y = 0.235; g.add(punta);
    g.rotation.x = 0.22; g.position.set(0, 0.2, 0.045); return g; // prolunga il pugno come una lama
  },
};

// ----------------------------------------------------------------- comporre ---
let maniPronte;
/** `abito` cambia i colori dei vestiti: serve alle carte che non hanno un volto loro. */
export async function caricaLottatore(id, abito) {
  const [{ info, pezzi }, mani, foto] = await Promise.all([apri(`${id}.bin`), (maniPronte ??= apri('mani.bin').catch((e) => { maniPronte = null; throw e; })), new THREE.TextureLoader().loadAsync(new URL(`${id}-volto.webp`, VOLTI).href)]);
  if (abito) Object.assign(info.abito, abito);
  foto.colorSpace = THREE.SRGBColorSpace; foto.anisotropy = LEGGERO ? 2 : 8;
  const stato = { uLampo: { value: new THREE.Color(1, 1, 1) }, uAcceso: { value: 0 }, uMuta: { value: new THREE.Color() }, uMutaK: { value: new THREE.Vector4() }, uMutaY: { value: new THREE.Vector2(-1, 9) } }; // uMuta: la materia di cui diventa il corpo, vedi temi.js
  const M = materiali(info, foto, stato), gruppo = new THREE.Group(), corpo = new THREE.Group();
  gruppo.add(corpo);
  const ossa = info.ossa.map(() => new THREE.Bone()), O = {}, A = {};
  info.ossa.forEach(({ n, p, a }, i) => {
    O[n] = ossa[i]; A[n] = new THREE.Vector3(...a);
    ossa[i].name = n; ossa[i].position.copy(A[n]);
    if (p >= 0) { ossa[i].position.sub(new THREE.Vector3(...info.ossa[p].a)); ossa[p].add(ossa[i]); } else corpo.add(ossa[i]);
  });
  corpo.updateMatrixWorld(true);
  const sk = new THREE.Skeleton(ossa);
  O.testa.scale.setScalar(1.09); // un filo più grande del vero: a distanza di gioco il volto resta leggibile
  for (const [nome, g] of Object.entries(pezzi)) {
    const m = new THREE.SkinnedMesh(g, M[nome]);
    m.bind(sk, new THREE.Matrix4()); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.name = nome;
    corpo.add(m);
  }
  const mano = {};
  for (const s of ['L', 'R']) for (const tipo of ['palmo', 'pugno']) {
    const m = new THREE.Mesh(mani.pezzi[info.guantoni ? 'guanto' : tipo], M.guanto ?? M.mani);
    m.castShadow = m.receiveShadow = true; m.frustumCulled = false; if (s === 'R') m.scale.x = -1;
    m.scale.multiplyScalar(1.12);
    O['mano' + s].add(m); mano[tipo + s] = m;
  }
  const arnese = ARNESI[id]?.() ?? null;
  if (arnese) { arnese.visible = false; arnese.traverse((o) => { o.castShadow = true; o.frustumCulled = false; }); O.manoR.add(arnese); }
  return { arnese, id, info, gruppo, corpo, ossa: O, mano, stato, materiali: M, foto, applica: creaSolutore(O, A, mano, corpo) };
}

export function liberaLottatore(l) {
  l.gruppo.removeFromParent();
  l.gruppo.traverse((o) => { if (o.isSkinnedMesh) { o.geometry.dispose(); o.skeleton.dispose(); } });
  l.arnese?.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.map?.dispose(); o.material.dispose(); } });
  for (const m of Object.values(l.materiali)) m?.dispose();
  l.foto.dispose();
}

// ------------------------------------------------------------ articolazioni ---
/** Rotazione che porta la coppia (direzione, cerniera) di riposo su quella voluta. */
const _m = new THREE.Matrix4(), _b = V(), _c = V();
function base(dir, polo, q) { // asse Y lungo l'osso, Z verso il polo
  _c.copy(polo).addScaledVector(dir, -polo.dot(dir)); if (_c.lengthSq() < 1e-6) _c.set(dir.y, -dir.x, 0.01); _c.normalize();
  _b.crossVectors(dir, _c);
  return q.setFromRotationMatrix(_m.makeBasis(_b, dir, _c));
}

function creaSolutore(O, A, mano, corpo) {
  const lung = (a, b) => A[a].distanceTo(A[b]);
  const Lo = lung('omeroL', 'avambraccioL'), La = lung('avambraccioL', 'manoL'), Lc = lung('cosciaL', 'stincoL'), Ls = lung('stincoL', 'piedeL');
  const riposo = {};
  const dir = (a, b) => A[b].clone().sub(A[a]).normalize();
  for (const s of ['L', 'R']) {
    const dietro = new THREE.Vector3(0, 0, -1), avanti = new THREE.Vector3(0, 0, 1);
    riposo['omero' + s] = base(dir('omero' + s, 'avambraccio' + s), dietro, Q()).invert(); riposo['avambraccio' + s] = base(dir('avambraccio' + s, 'mano' + s), dietro, Q()).invert();
    riposo['coscia' + s] = base(dir('coscia' + s, 'stinco' + s), avanti, Q()).invert(); riposo['stinco' + s] = base(dir('stinco' + s, 'piede' + s), avanti, Q()).invert();
  }
  const mondo = {}; for (const n of Object.keys(O)) mondo[n] = Q();
  const pos = {}; for (const n of Object.keys(O)) pos[n] = V();
  const e = new THREE.Euler(0, 0, 0, 'YXZ'), q = Q(), v = V(), w = V(), d1 = V(), d2 = V(), polo = V(), alto = V();
  const rad = PI / 180;
  const eul = (a, i, out) => out.setFromEuler(e.set(a[i + 1] * rad, a[i] * rad, a[i + 2] * rad, 'YXZ')); // [yaw, pitch, roll]
  const metti = (n, padre) => { O[n].quaternion.copy(mondo[padre]).invert().multiply(mondo[n]); pos[n].copy(A[n]).sub(A[padre]).applyQuaternion(mondo[padre]).add(pos[padre]); };
  const falde = { a: 0, va: 0, d: 0, vd: 0, lato: 0, vl: 0 }, man = { L: V(), R: V(), vL: V(), vR: V() };
  let primo = true;

  /** Due ossa verso un bersaglio: restituisce le direzioni d1 e d2. */
  function piega(da, a, l1, l2, versoPolo) {
    v.subVectors(a, da); let D = v.length() || 1e-4; v.divideScalar(D); D = limita(D, abs(l1 - l2) + 0.01, (l1 + l2) * 0.9985);
    polo.copy(versoPolo).addScaledVector(v, -versoPolo.dot(v)); if (polo.lengthSq() < 1e-6) polo.set(0, 0, 1).addScaledVector(v, -v.z); polo.normalize();
    const c = limita((l1 * l1 + D * D - l2 * l2) / (2 * l1 * D), -1, 1), h = Math.sqrt(1 - c * c);
    d1.copy(v).multiplyScalar(c).addScaledVector(polo, h);
    d2.copy(v).multiplyScalar(D).addScaledVector(d1, -l1).normalize();
  }

  /**
   * Applica una posa (vettore di numeri, indici in pose.js). `mov` = velocità del corpo nello spazio del
   * personaggio, per stoffe che restano indietro; dt = 0 per una posa ferma.
   */
  return function applica(P, I, dt = 0, mov = null) {
    // radice: capriole e avvitamenti attorno al bacino
    eul(P, I.radice, corpo.quaternion);
    corpo.position.set(0, P[I.perno], 0).sub(v.set(0, P[I.perno], 0).applyQuaternion(corpo.quaternion));
    pos.bacino.set(P[I.bacino], P[I.bacino + 1] * A.bacino.y / 0.965, P[I.bacino + 2]);
    O.bacino.position.copy(pos.bacino); eul(P, I.bacinoR, mondo.bacino); O.bacino.quaternion.copy(mondo.bacino);
    eul(P, I.pettoR, mondo.petto); mondo.vita.copy(mondo.bacino).slerp(mondo.petto, 0.5);
    metti('vita', 'bacino'); metti('petto', 'vita');
    eul(P, I.testaR, mondo.testa); mondo.collo.copy(mondo.petto).slerp(mondo.testa, 0.45);
    metti('collo', 'petto'); metti('testa', 'collo');
    for (const s of ['L', 'R']) {
      const sg = s === 'L' ? 1 : -1, im = I['mano' + s], ip = I['piede' + s];
      // braccio: la mano parte dal petto ma sugli assi del personaggio, così "avanti" è sempre l'avversario
      w.set(P[im], P[im + 1], P[im + 2]).add(pos.petto);
      const alza = limita((P[im + 1] - 0.05) * 60, -8, 30) * sg, apri = limita(-(P[im + 2] - 0.15) * 45, -22, 16) * sg;
      mondo['spalla' + s].copy(mondo.petto).multiply(q.setFromEuler(e.set(0, apri * rad, alza * rad, 'YXZ')));
      metti('spalla' + s, 'petto'); pos['omero' + s].copy(A['omero' + s]).sub(A['spalla' + s]).applyQuaternion(mondo['spalla' + s]).add(pos['spalla' + s]);
      alto.set(P[im + 3], P[im + 4], P[im + 5]);
      piega(pos['omero' + s], w, Lo, La, alto);
      const cern = polo.clone();
      base(d1, cern, mondo['omero' + s]).multiply(riposo['omero' + s]);
      base(d2, cern, mondo['avambraccio' + s]).multiply(riposo['avambraccio' + s]);
      metti('omero' + s, 'spalla' + s); metti('avambraccio' + s, 'omero' + s);
      pos['mano' + s].copy(d2).multiplyScalar(La).add(pos['avambraccio' + s]);
      // mano: direzione delle dita (fusa con l'avambraccio) e verso del palmo
      v.set(P[im + 6], P[im + 7], P[im + 8]).multiplyScalar(1.2).add(d2).normalize();
      alto.set(P[im + 9], P[im + 10], P[im + 11]);
      base(v, alto, mondo['mano' + s]);
      O['mano' + s].quaternion.copy(mondo['avambraccio' + s]).invert().multiply(mondo['mano' + s]);
      const chiusa = P[im + 12] > 0.5; mano['pugno' + s].visible = chiusa; mano['palmo' + s].visible = !chiusa;
      // gamba: caviglia nello spazio del personaggio
      pos['coscia' + s].copy(A['coscia' + s]).sub(A.bacino).applyQuaternion(mondo.bacino).add(pos.bacino);
      w.set(P[ip], P[ip + 1], P[ip + 2]); eul(P, ip + 3, mondo['piede' + s]);
      alto.set(P[ip + 6], P[ip + 7], P[ip + 8]);
      piega(pos['coscia' + s], w, Lc, Ls, alto);
      cern.copy(polo);
      base(d1, cern, mondo['coscia' + s]).multiply(riposo['coscia' + s]); base(d2, cern, mondo['stinco' + s]).multiply(riposo['stinco' + s]);
      metti('coscia' + s, 'bacino'); metti('stinco' + s, 'coscia' + s); metti('piede' + s, 'stinco' + s);
      pos['stinco' + s].copy(d1).multiplyScalar(Lc).add(pos['coscia' + s]);
    }
    // stoffe: falde e orli delle maniche come pendoli, con la coscia che le solleva
    const inv = q.copy(mondo.bacino).invert();
    const gx = (s) => { v.subVectors(pos['stinco' + s], pos['coscia' + s]).applyQuaternion(inv); return Math.atan2(v.z, max(-v.y, 0.05)); };
    const gl = gx('L'), gr = gx('R'), peso = v.set(0, -1, 0).applyQuaternion(q.copy(corpo.quaternion).multiply(mondo.bacino).invert());
    const grav = Math.atan2(peso.z, max(-peso.y, 0.15)) * 0.55, vz = mov ? limita(mov.z, -14, 14) : 0, vy = mov ? limita(mov.y, -14, 14) : 0;
    const a = max(grav - vz * 0.05 - min(vy, 0) * 0.05, max(gl, gr) * 0.62, -0.05), d = min(grav - vz * 0.05 + min(vy, 0) * 0.05, min(gl, gr) * 0.62, 0.05);
    if (dt > 0 && !primo) {
      const k = 170, s = 15, h = min(dt, 0.033);
      falde.va += ((a - falde.a) * k - falde.va * s) * h; falde.a += falde.va * h; falde.vd += ((d - falde.d) * k - falde.vd * s) * h; falde.d += falde.vd * h;
    } else { falde.a = a; falde.d = d; falde.va = falde.vd = 0; }
    O.faldaA.quaternion.setFromEuler(e.set(-limita(falde.a, -0.1, 1.5), 0, 0)); O.faldaD.quaternion.setFromEuler(e.set(-limita(falde.d, -1.4, 0.1), 0, 0));
    for (const s of ['L', 'R']) {
      const p = pos['mano' + s], m = man[s], u = man['v' + s];
      if (dt > 0 && !primo) { // l'orlo insegue la mano con un attimo di ritardo
        const h = min(dt, 0.033); v.subVectors(p, m).multiplyScalar(420); u.addScaledVector(v, h).multiplyScalar(Math.exp(-24 * h)); m.addScaledVector(u, h);
      } else { m.copy(p); u.set(0, 0, 0); }
      v.subVectors(m, pos['avambraccio' + s]); v.y -= 0.035; v.normalize();
      w.subVectors(p, pos['avambraccio' + s]).normalize();
      q.setFromUnitVectors(w, v); // rotazione nel mondo, riportata nello spazio dell'avambraccio
      O['manica' + s].quaternion.copy(mondo['avambraccio' + s]).invert().multiply(q).multiply(mondo['avambraccio' + s]);
    }
    primo = false;
    return pos;
  };
}
