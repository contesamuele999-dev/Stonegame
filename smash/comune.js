// Pezzi usati sia da Smash (gioco.js) sia dalle sfide con le carte (sfida.js).
import * as THREE from '../vendor/three180.js';
import { MOSSE } from './regole.js';
import { I, guardaMossa } from './pose.js';
import { shared } from './motore/arena-shaders.js';

const { min, abs, sin, hypot, random } = Math, vv = new THREE.Vector3();

/** Una pennellata d'inchiostro, setola per setola: fa da maschera dietro alle scritte. */
export function pennellata() {
  const t = document.createElement('canvas'); t.width = 900; t.height = 200; const g = t.getContext('2d'); g.lineCap = 'round';
  for (let i = 0; i < 120; i++) {
    const k = i / 119, y = 22 + k * 156, orlo = abs(k - 0.5) * 2, x0 = 14 + orlo * orlo * 34 + random() * 14, x1 = 880 - orlo * 90 - random() * 190; let x = x0; g.lineWidth = 1.6 + random() * 2.6;
    while (x < x1) { const q = (x - x0) / (x1 - x0), lungo = 60 + random() * 220 * (1 - q * 0.7); g.globalAlpha = min(1, 1.15 - q * q * 0.5 - random() * 0.25); g.beginPath(); g.moveTo(x, y + sin(x * 0.006) * 5); g.lineTo(min(x1, x + lungo), y + sin((x + lungo) * 0.006) * 5); g.stroke(); x += lungo + (random() < q * 0.85 ? random() * 46 * q : 0); }
  }
  return `url(${t.toDataURL()})`;
}
/** Testo a lettere separate, per farle arrivare una alla volta. Chi usa un lettore di schermo sente la frase intera. */
export const lettere = (t, da = 0) => { let n = da; return `<span class="sm-voce">${t}</span><span aria-hidden="true">${t.split(' ').map((p) => `<span class="sm-parola">${[...p].map((c) => `<i style="--i:${n++}">${c}</i>`).join('')}</span>`).join(' ')}</span>`; };

/** Con quale arto colpisce ogni mossa: si guarda la posa nel momento del colpo. Serve alle scie. */
const ARTI = ['manoL', 'manoR', 'piedeL', 'piedeR'];
/** Anche gomiti, ginocchia e spalle: il punto esatto che deve toccare l'altro. */
export const PUNTE = [...ARTI, 'avambraccioL', 'avambraccioR', 'stincoL', 'stincoR', 'omeroL', 'omeroR'];
export function misuraArti(l, quali = ARTI) {
  const out = {}; l.gruppo.position.set(0, 0, 0); l.gruppo.rotation.y = 0;
  for (const [n, m] of Object.entries(MOSSE)) { if (!m.colpi.length || m.come) continue; out[n] = m.colpi.map((h) => {
    l.applica(guardaMossa(n, (h.da + h.a) / 2), I); l.gruppo.updateMatrixWorld(true); let meglio = null, d = 1e9;
    for (const o of quali) { l.ossa[o].getWorldPosition(vv); const q = hypot(vv.z - h.x, vv.y - h.y); if (q < d) { d = q; meglio = o; } } return meglio; }); }
  return out;
}
/** Bolla di energia: guardia di Smash, difese delle carte. */
export function scudo(scena, tinta) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 28), new THREE.ShaderMaterial({ uniforms: { uTime: shared.uTime, uC: { value: new THREE.Color(tinta) }, uK: { value: 0 }, uBotta: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec3 vN,vV,vP;void main(){vP=position;vec4 mv=modelViewMatrix*vec4(position,1.);vN=normalMatrix*normal;vV=-mv.xyz;gl_Position=projectionMatrix*mv;}',
    fragmentShader: 'uniform float uTime,uK,uBotta;uniform vec3 uC;varying vec3 vN,vV,vP;void main(){float f=pow(1.-abs(dot(normalize(vN),normalize(vV))),2.4);float a=atan(vP.x,vP.y),r=sin(a*8.+uTime*2.+vP.z*6.)*sin(vP.y*9.-uTime*3.);gl_FragColor=vec4((uC*(f*1.5+.05+.07*smoothstep(.4,1.,r))+vec3(1.)*uBotta*(f+.25))*uK,1.);}' }));
  m.visible = false; m.renderOrder = 6; scena.add(m); return m;
}
