// Pezzi di scenografia usati da più arene.
import * as THREE from '../../vendor/three180.js';
import { NOISE, shared } from '../motore/arena-shaders.js';
import { LEGGERO } from '../motore/quality.js';

export const PENNELLO = '"Kaiti SC","KaiTi","STKaiti","Noto Serif CJK SC",serif';
export const colore = (h, o = {}) => new THREE.MeshStandardMaterial({ color: h, roughness: 0.6, ...o });

/** Disegno su tela usato come texture: `disegna(g, w, h)`. */
export function tela(w, h, disegna) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; disegna(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

/** Tetto a padiglione cinese: falde concave, gronda che si alza negli angoli, coppi in rilievo. */
export function tetto(largo, fondo, alto, { colmo = 0.5, spicco = 0.9, coppi = 0.42 } = {}) {
  const pos = [], idx = [], NU = Math.max(12, Math.round((largo * 2 + fondo * 2) / coppi) * (LEGGERO ? 4 : 6)), NV = LEGGERO ? 6 : 12;
  const p = (u, v) => { // u gira attorno, v dalla gronda al colmo
    const P = 2 * (largo + fondo); let s = ((u % 1) + 1) % 1 * P, x, z, k, giro = s;
    if (s < largo) { x = s - largo / 2; z = fondo / 2; k = Math.abs(x) / (largo / 2); } else if ((s -= largo) < fondo) { x = largo / 2; z = fondo / 2 - s; k = Math.abs(z) / (fondo / 2); } else if ((s -= fondo) < largo) { x = largo / 2 - s; z = -fondo / 2; k = Math.abs(x) / (largo / 2); } else { s -= largo; x = -largo / 2; z = s - fondo / 2; k = Math.abs(z) / (fondo / 2); }
    const rx = Math.sign(x) * Math.min(Math.abs(x), (largo * colmo) / 2), angolo = k ** 5 * (1 - v) ** 2.2;
    const X = x + (rx - x) * v, Z = z * (1 - v), sporge = 1 + angolo * 0.05;
    const cop = 0.055 * Math.abs(Math.sin((giro / coppi) * Math.PI)) * (1 - v * 0.4);
    return [X * sporge, alto * (v * 0.5 + v * v * 0.5) + angolo * spicco + cop, Z * sporge];
  };
  for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) pos.push(...p(i / NU, j / NV));
  for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const a = j * (NU + 1) + i, b = a + 1, c = a + NU + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  const sotto = pos.length / 3; // sottogronda
  for (let i = 0; i <= NU; i++) { const q = p(i / NU, 0); pos.push(q[0], q[1] - 0.12, q[2], q[0] * 0.72, q[1] * 0.3 - 0.06, q[2] * 0.72); }
  for (let i = 0; i < NU; i++) { const a = sotto + i * 2; idx.push(i, a, i + 1, a, a + 2, i + 1, a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

/** Stendardo di seta appeso: ondeggia dal bordo alto in giù. */
export function stendardo(segno, fondo, w, h) {
  const n = 256, c = document.createElement('canvas'); c.width = n; c.height = Math.round((n * h) / w); const g = c.getContext('2d');
  g.fillStyle = fondo; g.fillRect(0, 0, n, c.height); g.strokeStyle = '#d9a857'; g.lineWidth = 8; g.strokeRect(12, 12, n - 24, c.height - 24);
  g.fillStyle = '#e8bf72'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '150px "Kaiti SC","KaiTi","STKaiti","Noto Serif CJK SC",serif';
  [...segno].forEach((s, i) => g.fillText(s, n / 2, (c.height * (i + 1)) / (segno.length + 1)));
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.MeshStandardMaterial({ map, side: THREE.DoubleSide, roughness: 0.55, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.16 });
  m.onBeforeCompile = (s) => { s.uniforms.uTime = shared.uTime; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', 'float giu=1.-uv.y;float fase=modelMatrix[3].x*1.7;vec3 transformed=position;transformed.z+=(sin(giu*5.-uTime*2.4+fase)*.16+sin(uv.x*4.+giu*9.-uTime*4.1+fase)*.05+.18)*giu*1.3;transformed.x+=sin(uTime*1.3+fase)*.12*giu;'); };
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h, 10, 28), m);
}

/** Mare di nuvole visto dall'alto, acceso dal sole basso. */
export const nuvole = (sole, { ombra = [0.17, 0.12, 0.22], luce = [1, 0.55, 0.36], alone = [1.4, 0.62, 0.24], foschia = [0.88, 0.42, 0.22] } = {}) => new THREE.ShaderMaterial({
  uniforms: { uTime: shared.uTime, uSun: { value: new THREE.Vector3(...sole).normalize() }, uA: { value: new THREE.Vector3(...ombra) }, uB: { value: new THREE.Vector3(...luce) }, uC: { value: new THREE.Vector3(...alone) }, uD: { value: new THREE.Vector3(...foschia) } },
  vertexShader: 'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
  fragmentShader: `uniform float uTime;uniform vec3 uSun,uA,uB,uC,uD;varying vec3 vW;${NOISE}
    float d(vec2 p){return fbm2(p+vec2(fbm2(p*.6+uTime*.012),fbm2(p*.6+4.-uTime*.01))*1.5+vec2(uTime*.02,0.));}
    void main(){vec2 p=vW.xz*.045;float a=d(p),b=d(p+normalize(uSun.xz)*.16);float l=clamp(.5+(a-b)*3.4,0.,1.);
      vec3 v=normalize(vW-cameraPosition);float mu=pow(max(dot(v,uSun),0.),5.);
      vec3 c=mix(uA,uB,l*smoothstep(.2,.7,a));c+=uC*mu*(.3+l);
      float lontano=smoothstep(40.,150.,length(vW-cameraPosition));c=mix(c,uD,lontano*.75);gl_FragColor=vec4(c*.75,1.);}`,
});

/** Quadro appeso con la sua cornice; `cornice` è un materiale, null se è un foglio nudo. */
export function quadro({ gruppo, metti, cubo }, map, w, h, p, { cornice = null, spesso = 0.05, bordo = 0.045, giro = 0, lucido = 0.75 } = {}) {
  const g = new THREE.Group(); g.position.set(...p); g.rotation.y = giro; gruppo.add(g);
  if (cornice) metti(cubo(w + bordo * 2, h + bordo * 2, spesso, 0.012), cornice, [0, 0, 0], [0, 0, 0], 1, g);
  const f = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map, roughness: lucido, transparent: false, alphaTest: 0.5, side: THREE.DoubleSide })); f.position.z = spesso / 2 + 0.004; f.receiveShadow = f.castShadow = true; g.add(f);
  return g;
}

/** Tempio stilizzato del marchio della scuola: tre tetti su un basamento a gradini. */
export function marchio(g, x, y, s, tinta) {
  g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = tinta;
  [[0.2, -0.86, 0.3], [0.32, -0.6, 0.3], [0.44, -0.32, 0.32]].forEach(([l, t, a]) => { g.beginPath(); g.moveTo(-l * 0.45, t); g.quadraticCurveTo(-l * 0.55, t + a * 0.45, -l, t + a * 0.55); g.lineTo(l, t + a * 0.55); g.quadraticCurveTo(l * 0.55, t + a * 0.45, l * 0.45, t); g.fill(); g.fillRect(-l * 0.62, t + a * 0.6, l * 1.24, a * 0.16); });
  g.fillRect(-0.03, -1, 0.06, 0.16); for (let i = 0; i < 6; i++) g.fillRect(-0.3 + i * 0.112, -0.06, 0.045, 0.2);
  [[0.42, 0.17], [0.54, 0.29], [0.68, 0.41]].forEach(([l, t]) => g.fillRect(-l, t, l * 2, 0.085)); g.restore();
}
/** Simbolo del taiji disegnato in (x, y) con raggio r. */
export function taiji(g, x, y, r, chiaro, nero) {
  const c = (cx, cy, q, f) => { g.beginPath(); g.arc(cx, cy, q, 0, 7); g.fillStyle = f; g.fill(); };
  c(x, y, r, chiaro); g.beginPath(); g.arc(x, y, r, Math.PI / 2, -Math.PI / 2); g.arc(x, y - r / 2, r / 2, -Math.PI / 2, Math.PI / 2); g.arc(x, y + r / 2, r / 2, -Math.PI / 2, Math.PI / 2, true); g.fillStyle = nero; g.fill();
  c(x, y - r / 2, r * 0.14, chiaro); c(x, y + r / 2, r * 0.14, nero); g.beginPath(); g.arc(x, y, r, 0, 7); g.lineWidth = r * 0.04; g.strokeStyle = nero; g.stroke();
}

/** Bronzo antico per le sculture (attributo aExtra.x = ombra scolpita): scuro e verderame nelle pieghe, lucido dove sporge, con un leggero broccato inciso. */
export function bronzoAntico() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.72, roughness: 0.46 });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aExtra;varying float vO;varying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=aExtra.x;vP=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vO;varying vec3 vP;${NOISE}`)
      .replace('#include <map_fragment>', 'float gr=n31(vP*38.),mac=n31(vP*vec3(7.,3.5,7.)+3.),alto=smoothstep(.45,.95,vO+gr*.14-.05);vec3 br=mix(vec3(.05,.038,.028),vec3(.36,.27,.175),alto);br=mix(br,vec3(.10,.17,.14),smoothstep(.56,.85,mac)*(1.-alto*.75)*.75);diffuseColor.rgb*=br*(.86+.28*gr);')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(roughness+(1.-alto)*.32+(gr-.5)*.2,.2,1.);')
      .replace('#include <normal_fragment_maps>', `{float lon=smoothstep(.012,.004,length(fwidth(vP)));vec3 k=vP*46.;float h=(sin(k.x+2.*sin(k.y*.7))*sin(k.y+2.*sin(k.x*.6+k.z*.6))*.5*step(vP.y,1.4)+n31(vP*170.)*.7)*.0011*lon;
        vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition),r1=cross(dy,normal),r2=cross(normal,dx);float d=dot(dx,r1);normal=normalize(abs(d)*normal-sign(d)*(dFdx(h)*r1+dFdy(h)*r2));}`)
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=vO;reflectedLight.indirectSpecular*=vO*vO;reflectedLight.directSpecular*=.4+.6*vO;');
  };
  return m;
}
