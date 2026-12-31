// Parco inglese sotto la pioggia, all'imbrunire: terrazza di mattoni bagnati sul lago, lampioni a gas accesi, querce,
// gazebo della musica, cabina rossa, ponte di pietra e la torre dell'orologio persa nella foschia.
import * as THREE from '../../vendor/three180.js';
import { PALCO } from '../regole.js';
import { surfaceMaterial } from '../motore/surface-textures.js';
import { NOISE, gpuParticles, shared } from '../motore/arena-shaders.js';
import { TAU, bladeGeometry, foliageMaterial, scatter, sweepGeometry, treeGeometry, vineGeometry } from '../motore/arena-props.js';
import { colore, quadro, tela } from './pezzi.js';

export const LOOK = {
  skySun: [-0.45, 0.3, -0.84], sunDir: [-0.42, 0.78, 0.46],
  sky: { top: 0x2c3a4c, horizon: 0x8496a2, bottom: 0x4c5a62, sun: 0xc4d4e0, sunPower: 0.35, sunSize: 0.12, ridge: 0x5c6c78, ridgeHeight: 0.07, ridgeSharp: 0.15, clouds: { cover: 0.85, scale: 0.9, speed: 0.02, lit: 0x94a4b0, dark: 0x303c4a } },
  sun: [0xb4cbe2, 1.9], fill: [0x9db6d2, 0.7], hemi: [0x9db4c8, 0x42503c, 0.72], env: 0.62,
  air: { density: 0.019, falloff: 0.08, base: -3, patchy: 0.6, mist: 0.12, thick: 3, shaft: 0.25, scale: 0.1, sun: [0x9fb6c8, 1.1], ambient: 0x3f4c58, low: 0x4a5a64, wind: [0.7, 0, 0.1] },
  grade: { saturation: 1.1, contrast: 1.1, vignette: 0.32, shadow: [0.94, 1, 1.08], light: [1.05, 1.01, 0.94] },
  polvere: 0xb4c6d2, esposizione: 0.98, eroe: [0xe4eeff, 0.2], bloom: 0.34, bordo: [0xbfdcff, 0.95], verso: [-0.55, 0.5, -0.65],
};

/** Cerchi delle gocce: ogni cella ha la sua goccia che cade, si allarga e svanisce. Rende la pendenza dell'acqua. */
const GOCCE = `${NOISE}
  vec2 gocce(vec2 p,float t){vec2 s=vec2(0.);for(int k=0;k<2;k++){vec2 q=p*(k==0?1.:1.63)+float(k)*7.3,c=floor(q);float f=h21(c+float(k)*31.),u=t*(.75+f*.5)+f*9.,n=floor(u);u-=n;
    vec2 d=fract(q)-(.3+.4*h22(c+n*1.7));float r=length(d),e=(r-u*.34)*34.;s+=d/(r+.01)*sin(e)*exp(-e*e*.09)*(1.-u)*(1.-u);}return s;}`;
/** Velo d'acqua sul pavimento: solo i cerchi e i riflessi dei lampioni, sommati alla pietra bagnata. */
const velo = () => new THREE.ShaderMaterial({
  uniforms: { uTime: shared.uTime }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3,
  vertexShader: 'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
  fragmentShader: `uniform float uTime;varying vec3 vW;${GOCCE}
    void main(){vec2 g=gocce(vW.xz*2.6,uTime);float k=max(0.,dot(g,normalize(vec2(-.5,-.8))));float f=pow(1.-clamp(normalize(cameraPosition-vW).y,0.,1.),2.);gl_FragColor=vec4(mix(vec3(.55,.68,.8),vec3(1.,.8,.5),smoothstep(.3,.9,n21(vW.xz*.3)))*k*(.12+.5*f),1.);}`,
});
/** Lago: colore del cielo a specchio, increspature del vento, cerchi di pioggia, scie calde dei lampioni. */
const lago = () => new THREE.ShaderMaterial({
  uniforms: { uTime: shared.uTime },
  vertexShader: 'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
  fragmentShader: `uniform float uTime;varying vec3 vW;${GOCCE}
    float o(vec2 p){return fbm2(p*.55+uTime*vec2(.16,.07))+.4*n21(p*2.3-uTime*vec2(.3,.5));}
    void main(){vec3 v=normalize(cameraPosition-vW);float d=length(cameraPosition-vW);vec2 p=vW.xz;float e=.12,h=o(p);vec2 g=vec2(o(p+vec2(e,0.))-h,o(p+vec2(0.,e))-h)/e*.22/(1.+d*.02)+gocce(p*1.1,uTime)*.5*exp(-d*.03);
      vec3 n=normalize(vec3(-g.x,1.,-g.y)),r=reflect(-v,n);float f=.04+.96*pow(1.-max(dot(n,v),0.),4.);
      vec3 cielo=mix(vec3(.27,.34,.39),vec3(.07,.1,.15),smoothstep(0.,.7,r.y));vec3 c=mix(vec3(.012,.03,.034),cielo,f);
      for(int i=0;i<4;i++){float x=float(i)*9.-13.5;vec3 l=normalize(vec3(x,3.,-6.)-vW);c+=vec3(1.,.62,.28)*pow(max(dot(r,l),0.),160.)*1.6;}
      gl_FragColor=vec4(mix(c,vec3(.2,.26,.3),smoothstep(35.,130.,d)),1.);}`,
});

export function costruisci(k) {
  const { gruppo, fermi, animati, luci, random, rnd, metti, cubo, cil, scuro, leggera } = k;
  const mattoni = surfaceMaterial('mattoni', [0x5b2a20, 0x8f4a36, 0x7a7168], { tile: 2, normal: 0.9, macro: 0.6, roughness: 0.62, cover: { color: 0x39482a, from: 0.74, soft: 0.3, rough: 0.9 } });
  const lastre = surfaceMaterial('rock', [0x47494a, 0x787a78, 0x565c50], { tile: 4.6, normal: 0.55, macro: 0.6, roughness: 0.42, puddles: true, env: 1.5 });
  const pietra = surfaceMaterial('rock', [0x6b6d68, 0x9ea096, 0x6d7560], { tile: 3.2, normal: 0.7, macro: 0.7, roughness: 0.6, cover: { color: 0x44542f, from: 0.7, soft: 0.3, rough: 0.9 } });
  const terra = surfaceMaterial('moss', [0x24341a, 0x47602a, 0x30401f], { tile: 5, normal: 0.8, macro: 0.8 });
  const assi = surfaceMaterial('plank', [0x3a2a1e, 0x6d5038, 0x7d6c58], { tile: 2.2, normal: 0.9, macro: 0.5, roughness: 0.5, env: 1.4 });
  const ferro = colore(0x15211d, { metalness: 0.55, roughness: 0.34 }), verde = colore(0x1d4a38, { metalness: 0.3, roughness: 0.34 }), rosso = colore(0xa81214, { roughness: 0.22, metalness: 0.1 }), dorato = colore(0xb8924a, { metalness: 0.9, roughness: 0.3 });
  const calda = new THREE.MeshStandardMaterial({ color: 0xffe2b0, emissive: 0xffb45c, emissiveIntensity: 3.2 }), finestra = new THREE.MeshStandardMaterial({ color: 0xffd8a0, emissive: 0xffa850, emissiveIntensity: 1.1, roughness: 0.2 });
  const curva = (p, r, m = ferro, dove = fermi) => metti(sweepGeometry(p, () => r, { sides: 8, segments: 18, rough: 0 }), m, [0, 0, 0], [0, 0, 0], 1, dove);
  /** Voluta di ferro battuto nel piano xy. */
  const ricciolo = (x, y, z, s, verso = 1, m = ferro) => curva(Array.from({ length: 11 }, (_, i) => { const a = i * 0.62, r = s * (1 - i * 0.082); return [x + verso * Math.cos(a) * r, y + Math.sin(a) * r, z]; }), 0.018, m);

  // ---- terrazza sul lago
  const L = PALCO.meta, F = 3.3, Z = -4.2, FONDO = -30, W = 30;
  const pav = new THREE.Mesh(cubo(L * 2 + 0.1, 0.4, F - Z, 0.05), lastre); pav.position.set(0, -0.2, (F + Z) / 2); pav.receiveShadow = true; gruppo.add(pav);
  metti(cubo(L * 2 + 0.5, 0.24, F - Z + 0.4, 0.06), pietra, [0, -0.5, (F + Z) / 2]); metti(cubo(L * 2, 8.4, F - Z - 0.1, 0.04), mattoni, [0, -4.8, (F + Z) / 2]); metti(cubo(W * 2, 8.6, Z - FONDO, 0.04), mattoni, [0, -4.72, (Z + FONDO) / 2]); metti(cubo(W * 2 + 0.3, 0.24, 0.6, 0.05), pietra, [0, -0.46, Z - 0.05]);
  for (let i = 0; i < 5; i++) { const x = -7.4 + i * 3.7; metti(cubo(0.8, 8, 0.4, 0.06), pietra, [x, -5, F]); if (i < 4) { metti(cil(1.1, 1.1, 0.12, 36), pietra, [x + 1.85, -4.4, F - 0.02], [Math.PI / 2, 0, 0]); metti(cil(0.85, 0.85, 0.16, 32), ferro, [x + 1.85, -4.4, F - 0.01], [Math.PI / 2, 0, 0]); } }
  const acqua = new THREE.Mesh(new THREE.PlaneGeometry(L * 2 - 0.2, F - Z - 0.3).rotateX(-Math.PI / 2), velo()); acqua.position.set(0, 0.012, (F + Z) / 2); gruppo.add(acqua);
  const specchio = new THREE.Mesh(new THREE.PlaneGeometry(420, 260).rotateX(-Math.PI / 2), lago()); specchio.position.set(0, -7.2, -60); gruppo.add(specchio);
  // prato e viale lastricato che va verso il gazebo
  metti(cubo(W * 2, 0.4, Z - FONDO, 0.05), terra, [0, -0.25, (Z + FONDO) / 2]); metti(cubo(W * 2, 0.3, 2.6, 0.03), lastre, [0, -0.16, Z - 1.3]); metti(cubo(4.2, 0.3, 13, 0.03), lastre, [0, -0.165, -12]);
  const erba = foliageMaterial({ wind: 0.5, color: 0x5c7d34, press: false, sun: new THREE.Vector3(...LOOK.sunDir), sunColor: LOOK.sun[0], translucency: 0.3, roughness: 0.45 });
  gruppo.add(scatter(bladeGeometry(), erba, leggera ? 2600 : 11000, (d) => { const z = -7 - random() ** 1.5 * 17, x = rnd(-24, 24); if (Math.abs(x) < 2.3 && z > -19) return false; d.position.set(x, -0.06, z); d.rotation.y = random() * TAU; d.scale.set(1.1, rnd(0.18, 0.42), 1.1); }, { shadow: false }));

  // ringhiera di ferro sul fondo, aperta davanti al viale
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const x = s * (4 + i * 2.6); metti(cubo(0.3, 1.2, 0.3, 0.04), pietra, [x, 0.6, Z - 2.7]); metti(new THREE.SphereGeometry(0.19, 14, 10), pietra, [x, 1.34, Z - 2.7]); if (i < 5) { for (const y of [0.18, 0.95]) metti(cil(0.022, 0.022, 2.3, 8), ferro, [x + s * 1.3, y, Z - 2.7], [0, 0, Math.PI / 2]); for (let q = 1; q < 11; q++) { metti(cil(0.014, 0.014, 0.95, 6), ferro, [x + s * (0.15 + q * 0.21), 0.55, Z - 2.7]); metti(new THREE.ConeGeometry(0.032, 0.12, 6), ferro, [x + s * (0.15 + q * 0.21), 1.08, Z - 2.7]); } } }

  // ---- lampioni a gas
  const lampione = (x, z, s = 1, luce = 0) => {
    const a = (g, m, y, r = [0, 0, 0], q = 1) => metti(g, m, [x, y * s, z], r, Array.isArray(q) ? q.map((v) => v * s) : q * s);
    a(cil(0.2, 0.28, 0.35, 10), ferro, 0.17); a(cil(0.1, 0.17, 0.5, 10), ferro, 0.58); a(cil(0.05, 0.08, 2.9, 12), ferro, 2.2); a(new THREE.TorusGeometry(0.09, 0.03, 8, 16), dorato, 0.86, [Math.PI / 2, 0, 0]); a(new THREE.TorusGeometry(0.07, 0.025, 8, 16), dorato, 3.4, [Math.PI / 2, 0, 0]); a(cil(0.02, 0.02, 0.7, 8), ferro, 3.2, [0, 0, Math.PI / 2]);
    a(cil(0.2, 0.12, 0.42, 6), calda, 3.9).castShadow = false; a(cil(0.05, 0.27, 0.2, 6), ferro, 4.21); a(cil(0.13, 0.1, 0.06, 6), ferro, 3.67); a(new THREE.SphereGeometry(0.05, 10, 8), dorato, 4.36); for (let i = 0; i < 6; i++) { const t = (i / 6) * TAU; metti(cil(0.012, 0.012, 0.43, 5), ferro, [x + Math.sin(t) * 0.165 * s, 3.9 * s, z + Math.cos(t) * 0.165 * s], [Math.cos(t) * 0.18, 0, -Math.sin(t) * 0.18], s); }
    if (luce) luci.push({ p: [x, 3.9 * s, z + 0.3], c: 0xffa850, i: luce, r: 13, v: 1.1, f: 0.07, fase: x });
  };
  lampione(-8.6, -3.5, 1.02, 26); lampione(8.6, -3.5, 1.02, 26); lampione(-3.4, -8.5, 1.02, 16); lampione(3.4, -8.5, 1.02, 16);
  for (const [x, z] of [[-3, -15], [3, -15], [-15, -8.2], [15, -8.2], [-21, -10], [21, -10]]) lampione(x, z);

  // ---- appoggi: due pergole di ferro e legno e il ponticello con l'orologio
  const edera = foliageMaterial({ wind: 0.25, press: false, sun: new THREE.Vector3(...LOOK.sunDir), sunColor: LOOK.sun[0], translucency: 0.25, roughness: 0.4 });
  PALCO.appoggi.forEach((p, n) => {
    const centro = n === 2, z = -0.15, pd = centro ? 1.5 : 2.1;
    for (let i = 0; i < 6; i++) metti(cubo(p.w + 0.06, 0.08, pd / 6 - 0.025, 0.015), assi, [p.x, p.y - 0.04, z - pd / 2 + (i + 0.5) * (pd / 6)]);
    metti(cubo(p.w + 0.16, 0.2, pd + 0.1, 0.03), verde, [p.x, p.y - 0.2, z]); for (const b of [-1, 1]) metti(cubo(p.w + 0.2, 0.05, 0.05, 0.01), dorato, [p.x, p.y - 0.13, z + b * (pd / 2 + 0.05)]);
    const xs = centro ? 2.6 : p.w / 2 - 0.4, zc = centro ? -1.7 : -1.2;
    for (const s of [-1, 1]) {
      const x = p.x + s * xs, alto = centro ? p.y + 1.5 : p.y - 0.28; metti(cil(0.09, 0.11, alto, 14), verde, [x, alto / 2, zc]); metti(cil(0.2, 0.26, 0.4, 10), verde, [x, 0.2, zc]); metti(new THREE.TorusGeometry(0.12, 0.035, 8, 18), dorato, [x, 0.46, zc], [Math.PI / 2, 0, 0]); metti(new THREE.TorusGeometry(0.11, 0.03, 8, 18), dorato, [x, p.y - 0.9, zc], [Math.PI / 2, 0, 0]);
      curva([[x, p.y - 0.85, zc], [x - s * 0.18, p.y - 0.5, zc], [x - s * 0.7, p.y - 0.32, zc]], 0.028, verde); ricciolo(x - s * 0.24, p.y - 0.62, zc + 0.02, 0.15, -s, verde); curva([[x, p.y - 0.9, zc], [x, p.y - 0.55, zc + 0.3], [x, p.y - 0.32, zc + 0.85]], 0.03, verde);
    }
    if (centro) {
      // arco con l'orologio della stazione, appeso sopra il ponticello
      curva([[-2.6, p.y + 1.5, zc], [-1.7, p.y + 2.25, zc], [0, p.y + 2.6, zc], [1.7, p.y + 2.25, zc], [2.6, p.y + 1.5, zc]], 0.07, verde); curva([[-2.6, p.y + 1.15, zc], [-1.6, p.y + 1.85, zc], [0, p.y + 2.15, zc], [1.6, p.y + 1.85, zc], [2.6, p.y + 1.15, zc]], 0.04, verde);
      for (let i = -4; i <= 4; i++) if (i) ricciolo(i * 0.5, p.y + 2.18 - i * i * 0.035, zc + 0.01, 0.13, Math.sign(i), verde);
      for (const s of [-1, 1]) { metti(new THREE.SphereGeometry(0.13, 14, 10), dorato, [s * 2.6, p.y + 1.62, zc]); metti(new THREE.ConeGeometry(0.06, 0.3, 10), dorato, [s * 2.6, p.y + 1.85, zc]); metti(cubo(0.1, 0.12, 1.6, 0.02), verde, [s * 2, p.y - 0.34, -0.95]); }
      const faccia = tela(512, 512, (g, w) => { const c = w / 2; g.fillStyle = '#f6efda'; g.beginPath(); g.arc(c, c, 250, 0, TAU); g.fill(); g.lineWidth = 14; g.strokeStyle = '#1b2622'; g.stroke(); g.fillStyle = '#1b2622'; g.font = '700 54px Georgia,serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((t, i) => { const a = (i / 12) * TAU; g.fillText(t, c + Math.sin(a) * 188, c - Math.cos(a) * 188); }); for (const [a, l, s] of [[4.2, 110, 15], [0.62, 168, 9]]) { g.save(); g.translate(c, c); g.rotate(a); g.fillRect(-s / 2, -l, s, l + 24); g.restore(); } g.beginPath(); g.arc(c, c, 14, 0, TAU); g.fill(); });
      metti(cil(0.62, 0.62, 0.2, 40), ferro, [0, p.y + 1.72, zc], [Math.PI / 2, 0, 0]); metti(new THREE.TorusGeometry(0.6, 0.05, 10, 44), dorato, [0, p.y + 1.72, zc + 0.1]); const q = new THREE.Mesh(new THREE.CircleGeometry(0.56, 48), new THREE.MeshStandardMaterial({ map: faccia, emissive: 0xffe0a8, emissiveMap: faccia, emissiveIntensity: 0.75, roughness: 0.3 })); q.position.set(0, p.y + 1.72, zc + 0.115); gruppo.add(q);
    } else {
      const v = vineGeometry(random, p.w - 0.3, { strands: leggera ? 8 : 17, length: 0.95, dark: 0x16301a, light: 0x5d8a44 }); metti(v, edera, [p.x, p.y - 0.2, z - pd / 2 - 0.02], [0, 0, 0], 1, gruppo); metti(vineGeometry(random, 0.7, { strands: 9, length: 1.9, dark: 0x16301a, light: 0x5d8a44 }), edera, [p.x - Math.sign(p.x) * xs, p.y - 0.25, zc + 0.12], [0, 0, 0], 1, gruppo);
      metti(cubo(0.7, 0.42, 0.02, 0.01), verde, [p.x, p.y - 0.62, zc]); quadro(k, tela(420, 250, (g, w, h) => { g.fillStyle = '#143a2c'; g.fillRect(0, 0, w, h); g.strokeStyle = '#c9a65a'; g.lineWidth = 9; g.strokeRect(12, 12, w - 24, h - 24); g.fillStyle = '#ecd9a6'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 58px Georgia,serif'; g.fillText(p.x < 0 ? 'LAKE' : 'ROSE', w / 2, 88); g.font = '400 50px Georgia,serif'; g.fillText(p.x < 0 ? 'TERRACE' : 'GARDEN', w / 2, 168); }), 0.7, 0.42, [p.x, p.y - 0.62, zc + 0.02], { spesso: 0.01 });
    }
  });

  { // ---- gazebo della musica in fondo al viale
    const g = new THREE.Group(); g.position.set(0, 0, -21); fermi.add(g); const a = (geo, m, p, r, s) => metti(geo, m, p, r, s, g), R = 3.6;
    a(cil(R + 0.5, R + 0.7, 0.9, 8), mattoni, [0, 0.45, 0]); a(cil(R + 0.65, R + 0.65, 0.12, 8), pietra, [0, 0.95, 0]); a(cil(R - 0.6, R - 0.6, 0.06, 32), finestra, [0, 4.6, 0]).castShadow = false;
    for (let i = 0; i < 8; i++) { const t = (i / 8) * TAU + TAU / 16, x = Math.sin(t) * R, z = Math.cos(t) * R; a(cil(0.08, 0.1, 3.6, 12), verde, [x, 2.8, z]); a(new THREE.TorusGeometry(0.1, 0.035, 8, 16), dorato, [x, 4.2, z], [Math.PI / 2, 0, 0]); const u = t + TAU / 16, l = 2 * R * Math.sin(TAU / 16), m = R * Math.cos(TAU / 16); a(cubo(l, 0.34, 0.08, 0.02), verde, [Math.sin(u) * m, 4.5, Math.cos(u) * m], [0, u, 0]); if (i !== 7) { a(cubo(l, 0.07, 0.07, 0.02), verde, [Math.sin(u) * m, 1.9, Math.cos(u) * m], [0, u, 0]); for (let q = -4; q <= 4; q++) a(cil(0.018, 0.018, 0.86, 6), verde, [Math.sin(u) * m + Math.cos(u) * q * l * 0.11, 1.45, Math.cos(u) * m - Math.sin(u) * q * l * 0.11]); } }
    a(cil(1, R + 0.9, 1.7, 8), colore(0x3d5a54, { metalness: 0.5, roughness: 0.38 }), [0, 5.5, 0]); a(cil(0.9, 1, 0.6, 8), verde, [0, 6.6, 0]); a(new THREE.SphereGeometry(1.05, 24, 12, 0, TAU, 0, Math.PI / 2), colore(0x3d5a54, { metalness: 0.5, roughness: 0.38 }), [0, 6.9, 0]); a(new THREE.ConeGeometry(0.1, 1.1, 10), dorato, [0, 8.4, 0]);
  }
  { // cabina telefonica rossa
    const g = new THREE.Group(); g.position.set(12.4, 0, -7.6); g.rotation.y = -0.35; fermi.add(g); const a = (geo, m, p) => metti(geo, m, p, [0, 0, 0], 1, g);
    a(cubo(1.06, 0.14, 1.06, 0.02), ferro, [0, 0.07, 0]); for (const x of [-1, 1]) for (const z of [-1, 1]) a(cubo(0.14, 2.3, 0.14, 0.02), rosso, [x * 0.43, 1.25, z * 0.43]); a(cubo(1.04, 0.36, 1.04, 0.03), rosso, [0, 2.45, 0]); a(cubo(0.92, 0.16, 0.92, 0.05), rosso, [0, 2.7, 0]); a(new THREE.SphereGeometry(0.6, 24, 10, 0, TAU, 0, 0.8), rosso, [0, 2.35, 0]);
    a(cubo(0.74, 2, 0.74, 0.01), finestra, [0, 1.3, 0]).castShadow = false; for (let i = 0; i <= 8; i++) a(cubo(0.82, 0.035, 0.82, 0.005), rosso, [0, 0.34 + i * 0.235, 0]); for (const x of [-0.16, 0.16]) { a(cubo(0.03, 1.9, 0.83, 0.005), rosso, [x, 1.3, 0]); a(cubo(0.83, 1.9, 0.03, 0.005), rosso, [0, 1.3, x]); } a(cubo(0.84, 0.3, 0.84, 0.01), rosso, [0, 0.3, 0]);
    const t = quadro({ gruppo, metti, cubo }, tela(512, 110, (q, w, h) => { q.fillStyle = '#f7f1e0'; q.fillRect(0, 0, w, h); q.fillStyle = '#14100e'; q.font = '700 66px Georgia,serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText('TELEPHONE', w / 2, h / 2 + 4); }), 0.76, 0.17, [12.4 + Math.sin(-0.35) * 0.53, 2.47, -7.6 + Math.cos(-0.35) * 0.53], { giro: -0.35, spesso: 0.01 }); t.children[0].material.emissive.setHex(0x9a8a60);
  }
  const panchina = (x, z, giro) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = giro; fermi.add(g); const a = (geo, m, p, r) => metti(geo, m, p, r, 1, g); for (let i = 0; i < 4; i++) a(cubo(1.8, 0.045, 0.1, 0.01), assi, [0, 0.46, -0.2 + i * 0.13]); for (let i = 0; i < 4; i++) a(cubo(1.8, 0.1, 0.04, 0.01), assi, [0, 0.6 + i * 0.14, -0.3 - i * 0.03], [-0.2, 0, 0]); for (const s of [-0.8, 0.8]) { a(cubo(0.05, 0.46, 0.5, 0.01), ferro, [s, 0.23, -0.02]); a(cubo(0.05, 0.62, 0.05, 0.01), ferro, [s, 0.76, -0.36], [-0.2, 0, 0]); a(cubo(0.05, 0.05, 0.5, 0.01), ferro, [s, 0.7, -0.05]); } };
  panchina(-6.2, -6.1, 0); panchina(6.2, -6.1, 0); panchina(-17.5, -7.4, 0.2);
  { // ombrello dimenticato, aperto accanto alla panchina
    const c = new THREE.MeshStandardMaterial({ color: 0x16243c, roughness: 0.35, side: THREE.DoubleSide, flatShading: true }); metti(new THREE.SphereGeometry(0.62, 8, 5, 0, TAU, 0, 1.15), c, [-4.6, 0.12, -6], [0.5, 0.4, -1], [1, 0.8, 1]); metti(cil(0.012, 0.012, 0.85, 6), dorato, [-4.86, 0.2, -5.95], [0.4, 0.4, -1]); }
  // siepi tosate e rose
  const siepe = foliageMaterial({ wind: 0.08, press: false, sun: new THREE.Vector3(...LOOK.sunDir), sunColor: LOOK.sun[0], translucency: 0.2, roughness: 0.4 });
  const cespuglio = (w, h, d, n, dark, light) => { // foglioline sulla superficie di un parallelepipedo
    const g = vineGeometry(random, w, { strands: n, length: h * 1.5, dark, light }), p = g.attributes.position; for (let i = 0; i < p.count; i += 4) { const z = (random() - 0.5) * d; for (let q = 0; q < 4 && i + q < p.count; q++) p.setZ(i + q, p.getZ(i + q) + z); } return g; };
  for (const s of [-1, 1]) for (const [x, z, w] of [[5.4, -10.4, 4.6], [11.5, -10.8, 5.4], [18, -11.6, 6]]) { metti(cubo(w, 1, 0.9, 0.2), terra, [s * x, 0.5, z]); metti(cespuglio(w, 1, 0.5, leggera ? 16 : 40, 0x14301a, 0x4f7a3a), siepe, [s * x, 1.12, z + 0.46], [0, 0, 0], 1, gruppo); if (x < 12) for (let i = 0; i < 14; i++) metti(new THREE.IcosahedronGeometry(rnd(0.05, 0.09), 1), i % 3 ? rosso : colore(0xe8d8d0), [s * x + rnd(-w / 2, w / 2), rnd(0.3, 1.1), z + 0.6]); }

  // ---- querce, ponte di pietra e città nella foschia
  const foglie = foliageMaterial({ wind: 0.7, sun: new THREE.Vector3(...LOOK.sunDir), sunColor: LOOK.sun[0], translucency: 0.35, press: false, roughness: 0.42 }), corteccia = surfaceMaterial('bark', [0x2a241e, 0x5a4c3e, 0x47522f], { tile: 2, normal: 1.2, roughness: 0.6 });
  for (const [x, z, h, s, autunno] of [[-13.4, -12.5, 7.5, 1.15, 0], [14, -13.5, 7.5, 1.1, 1], [-22, -15, 9, 1.3, 1], [23, -16, 9, 1.3, 0], [-9.5, -23, 9, 1.2, 0], [10, -24, 9, 1.2, 0]]) { const a = treeGeometry(random, { height: h, leaves: leggera ? 900 : 2500, dark: autunno ? 0x5e3510 : 0x1c3418, light: autunno ? 0xc98a34 : 0x688c42 }), r = [0, random() * 6, 0]; metti(a.wood, corteccia, [x, 0, z], r, s); metti(a.leaves, foglie, [x, 0, z], r, s, gruppo); }
  const nebbia = (h) => new THREE.MeshBasicMaterial({ color: h, fog: false }), lontano = nebbia(0x5a6a75), medio = nebbia(0x4c5c66), accese = nebbia(0xd8a868);
  const torre = (x, z, s) => { const a = (geo, m, p, r) => metti(geo, m, [x + p[0] * s, p[1] * s, z + p[2] * s], r, s, gruppo).castShadow = false; a(cubo(3, 26, 3), lontano, [0, 6, 0]); a(cubo(3.6, 4, 3.6), lontano, [0, 21, 0]); a(cil(0.1, 2.3, 7, 4), lontano, [0, 26.4, 0], [0, Math.PI / 4, 0]); a(cil(1.25, 1.25, 0.2, 28), accese, [0, 21, 1.85], [Math.PI / 2, 0, 0]); for (const q of [-1.5, 1.5]) a(new THREE.ConeGeometry(0.25, 2, 6), lontano, [q, 24, 1.5]); };
  torre(-27, -72, 1.05);
  for (let i = 0; i < 22; i++) { const x = -62 + i * 6, h = rnd(5, 11); if (Math.abs(x + 27) < 4) continue; metti(cubo(5.6, h + 10, 4), lontano, [x, h / 2 - 5, -74], [0, 0, 0], 1, gruppo).castShadow = false; metti(cil(0.1, 3.8, 2.4, 4), lontano, [x, h + 1.1, -74], [0, Math.PI / 4, 0], 1, gruppo).castShadow = false; for (let q = 0; q < 3; q++) if (random() < 0.6) metti(cubo(0.5, 0.8, 0.1), accese, [x + rnd(-2, 2), rnd(1, h - 1), -71.9], [0, 0, 0], 1, gruppo).castShadow = false; }
  { // ponte a tre archi sul lago, oltre il prato
    const s = new THREE.Shape(); s.moveTo(-26, -8); s.lineTo(-26, 0.6); s.quadraticCurveTo(0, 5, 26, 0.6); s.lineTo(26, -8); for (const c of [14, 0, -14]) { s.lineTo(c + 5, -8); s.lineTo(c + 5, -4); s.absarc(c, -4, 5, 0, Math.PI, false); s.lineTo(c - 5, -8); } const m = metti(new THREE.ExtrudeGeometry(s, { depth: 3, bevelEnabled: false }), medio, [34, 0, -46], [0, -0.25, 0], 1, gruppo); m.castShadow = false; }

  // ---- pioggia: tre strati, spruzzi a terra, foschia bassa, foglie strappate dal vento
  const strato = (n, box, center, size, v, opacity) => gruppo.add(gpuParticles({ count: leggera ? n * 0.4 : n, random, box, center, color: 0xa8bccc, color2: 0xe0ecf6, size, velocity: [-0.9, -v, 0], swirl: 0, shape: 'streak', opacity, power: 0.9 }));
  strato(1000, [30, 16, 5], [0, 5, 2.5], 0.62, 15, 0.42); strato(2200, [44, 17, 12], [0, 5.5, -6], 0.95, 16, 0.42); strato(1300, [76, 26, 20], [0, 9, -24], 1.9, 17, 0.34);
  const spruzzo = (n, w, y, d, x, z) => gruppo.add(gpuParticles({ count: leggera ? n * 0.4 : n, random, box: [w, 0.16, d], center: [x, y + 0.07, z], color: 0xc4d6e4, size: 0.026, velocity: [0, 0.35, 0], swirl: 0.02, twinkle: 1, opacity: 0.6, power: 1 }));
  spruzzo(420, L * 2, 0, F - Z, 0, (F + Z) / 2); for (const p of PALCO.appoggi) spruzzo(80, p.w, p.y, 2, p.x, -0.15);
  gruppo.add(gpuParticles({ count: leggera ? 14 : 36, random, box: [40, 2.4, 14], center: [0, 0.6, -10], color: 0x7d90a0, color2: 0x9cacb8, size: 3, velocity: [0.5, 0, 0], swirl: 0.5, shape: 'soft', opacity: 0.1, additive: false }));
  gruppo.add(gpuParticles({ count: leggera ? 16 : 42, random, box: [30, 11, 12], center: [0, 4.5, -4], color: 0xb87a2c, color2: 0x6e8a3c, size: 0.16, velocity: [-2.2, -1.4, 0.2], swirl: 0.9, shape: 'leaf', opacity: 0.95, power: 0.7, additive: false }));

  { // due anatre sul lago
    const corpo = colore(0x5a4a3c), testa = colore(0x14503a, { roughness: 0.3 }), becco = colore(0xd8a028), anatre = [0, 1].map((i) => { const g = new THREE.Group(), a = (r, m, p, s) => metti(new THREE.SphereGeometry(r, 16, 12), m, p, [0, 0, 0], s, g); a(0.34, corpo, [0, 0.1, 0], [1.5, 0.75, 0.9]); a(0.15, testa, [0.48, 0.5, 0], [1.1, 1, 1]); a(0.1, testa, [0.42, 0.32, 0], [1, 1.7, 1]); a(0.07, becco, [0.66, 0.47, 0], [1.6, 0.5, 1]); a(0.14, corpo, [-0.5, 0.24, 0], [1.6, 0.6, 0.7]); gruppo.add(g); return g; });
    animati.push((t) => anatre.forEach((g, i) => { const a = t * 0.12 + i * 0.5; g.position.set(12.6 + Math.cos(a) * 1.8, -7.2 + Math.sin(t * 1.4 + i) * 0.03, 4 + Math.sin(a) * 1.2); g.rotation.y = -a - Math.PI / 2; })); }
}
