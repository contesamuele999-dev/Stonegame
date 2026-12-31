// Le otto armi delle carte, da mettere in pugno ai lottatori. Origine nel pugno, la lama va verso +Y.
import * as THREE from '../vendor/three180.js';

const V2 = (l) => l.map(([x, y]) => new THREE.Vector2(x, y));
const M = {
  acciaio: () => new THREE.MeshStandardMaterial({ color: 0xdfe6ee, metalness: 0.95, roughness: 0.2 }),
  ottone: () => new THREE.MeshStandardMaterial({ color: 0xc89a48, metalness: 0.9, roughness: 0.32 }),
  legno: () => new THREE.MeshPhysicalMaterial({ color: 0x7a4a24, roughness: 0.45, clearcoat: 0.4, clearcoatRoughness: 0.3 }),
  cera: () => new THREE.MeshPhysicalMaterial({ color: 0xc9a468, roughness: 0.5, clearcoat: 0.35 }), // legno di cera bianca
  rosso: () => new THREE.MeshStandardMaterial({ color: 0xc01824, roughness: 0.85, side: THREE.DoubleSide }),
};
/** Lama piatta col filo smussato, dal profilo visto di lato. */
const lama = (punti, spesso) => new THREE.ExtrudeGeometry(new THREE.Shape(V2(punti)), { depth: spesso * 0.2, bevelEnabled: true, bevelThickness: spesso * 0.4, bevelSize: 0.007, bevelSegments: 1, curveSegments: 18 }).translate(0, 0, -spesso * 0.1);
const curva = (lungo, largo, piega, da = 0, n = 12) => { // dorso e filo di una lama ricurva
  const dorso = [], filo = [];
  for (let i = 0; i <= n; i++) { const k = i / n, y = da + k * lungo, x = piega * k * k; dorso.push([x - largo * 0.4, y]); filo.push([x + largo * (0.6 + 0.35 * Math.sin(k * 2.6)) * (k > 0.86 ? (1 - k) / 0.14 : 1) - (k > 0.86 ? largo * 0.4 * (k - 0.86) / 0.14 : 0), y]); }
  return [...dorso, ...filo.reverse()];
};

/** Restituisce { gruppo, punta, doppia }: `punta` serve alla scia, `doppia` dice se va una lama per mano. */
export function creaArma(id) {
  const g = new THREE.Group(), usati = {}, m = (n) => (usati[n] ??= M[n]());
  const metti = (geo, mat, y = 0, r = [0, 0, 0]) => { const o = new THREE.Mesh(geo, m(mat)); o.position.y = y; o.rotation.set(...r); o.castShadow = true; o.frustumCulled = false; g.add(o); return o; };
  const cil = (a, b, h, n = 14) => new THREE.CylinderGeometry(a, b, h, n);
  const fiocco = (y, r, h) => { metti(new THREE.ConeGeometry(r, h, 14, 1, true), 'rosso', y, [Math.PI, 0, 0]); metti(cil(r * 0.5, r * 0.5, 0.02), 'ottone', y + h / 2); };
  const nastro = (y) => metti(new THREE.PlaneGeometry(0.05, 0.26, 1, 4).translate(0, -0.13, 0), 'rosso', y, [0, 0.6, 0.12]);
  let alto = 0.9;
  if (id === 'jian' || id === 'shuangjian') { // dritta, a due fili
    metti(lama([[-0.016, 0.1], [0.016, 0.1], [0.013, 0.78], [0, 0.86], [-0.013, 0.78]], 0.01), 'acciaio');
    metti(new THREE.BoxGeometry(0.1, 0.028, 0.034), 'ottone', 0.085); metti(cil(0.014, 0.016, 0.16), 'legno', 0); metti(new THREE.SphereGeometry(0.022, 14, 10), 'ottone', -0.09); nastro(-0.1); alto = 0.86;
  } else if (id === 'dao' || id === 'shuangdao') { // curva, a un filo
    metti(lama(curva(0.68, 0.06, 0.09, 0.1), 0.01), 'acciaio'); metti(new THREE.SphereGeometry(0.058, 20, 8).scale(1, 0.22, 0.8), 'ottone', 0.09); metti(cil(0.015, 0.017, 0.17), 'legno', 0); metti(new THREE.TorusGeometry(0.026, 0.006, 8, 18), 'ottone', -0.11); nastro(-0.13); alto = 0.8;
  } else if (id === 'qiang') { // lancia col fiocco rosso
    metti(cil(0.013, 0.019, 1.95), 'cera', 0.28); metti(lama([[-0.012, 0], [0.012, 0], [0.032, 0.09], [0, 0.26], [-0.032, 0.09]], 0.014), 'acciaio', 1.26); fiocco(1.17, 0.055, 0.17); alto = 1.5;
  } else if (id === 'dadao') { // l'alabarda di Guan Yu
    metti(cil(0.017, 0.018, 1.62), 'legno', 0.12); metti(lama(curva(0.56, 0.17, 0.12), 0.014), 'acciaio', 0.95); metti(new THREE.SphereGeometry(0.045, 18, 12).scale(1, 1.4, 1), 'ottone', 0.94); fiocco(0.84, 0.045, 0.13); metti(new THREE.ConeGeometry(0.022, 0.12, 12), 'acciaio', -0.75, [Math.PI, 0, 0]); alto = 1.5;
  } else { const lungo = id === 'dagan' ? 2.7 : 1.65, giu = id === 'dagan' ? 0.75 : 0.6; metti(cil(0.013, 0.021, lungo), 'cera', lungo / 2 - giu); alto = lungo - giu; } // bastone e asta lunga
  const punta = new THREE.Object3D(); punta.position.y = alto; g.add(punta);
  return { gruppo: g, punta, doppia: id.startsWith('shuang'), lunga: ['qiang', 'dadao', 'dagan', 'qimeigun'].includes(id) };
}

export function liberaArma(a) { a.gruppo.removeFromParent(); a.gruppo.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); }

/** Il nome dell'attacco base con l'arma in mano. */
export const NOMI_ARMI = {
  jian: ['Stoccata di spada', '刺劍'], shuangjian: ['Doppia spada', '雙劍'], dao: ['Fendente di sciabola', '劈刀'], shuangdao: ['Doppia sciabola', '雙刀'],
  qiang: ['Affondo di lancia', '中平槍'], dadao: ['Fendente di alabarda', '春秋大刀'], qimeigun: ['Colpo di bastone', '劈棍'], dagan: ["Scossa dell'asta lunga", '抖桿'],
};
