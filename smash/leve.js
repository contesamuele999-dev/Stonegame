// Le leve dello stile Chen viste da vicino: inquadrature, mani che si chiudono davvero sul polso dell'altro e filo d'oro.
// Tempi e danni stanno in regole.js, le pose dei due corpi in pose.js.
import * as THREE from '../vendor/three180.js';
import { MANI, I } from './pose.js';

const { sin, cos, min, max, PI } = Math, v = new THREE.Vector3(), w = new THREE.Vector3(), q = new THREE.Quaternion(), SU = new THREE.Vector3(0, 1, 0);

/** Inquadrature: [dal fotogramma, giro, altezza, distanza, avanti, quota, deriva]. Giro e altezza della camera in gradi: 0 = di fianco,
    positivo = dietro la schiena di chi subisce. Avanti e quota dicono cosa si guarda, in metri da chi tiene. Ogni riga è uno stacco. */
const RIPRESE = {
  levaFilo: [[0, 30, 8, 3.4, 0.4, 1.15, -10], [17, -34, 14, 2.3, 0.45, 1.05, 14], [40, 52, -4, 2.9, 0.5, 0.95, -16], [66, 6, 3, 4.6, 0.8, 0.95, 6]],
  levaSchiena: [[0, -32, 6, 3.3, 0.4, 1.2, 10], [20, 38, 10, 3, 0.25, 1.2, -18], [38, 4, -5, 5.2, -0.2, 1.25, -10], [56, -42, 20, 5, -0.5, 0.7, 12]],
  levaPiccola: [[0, 34, 6, 3.3, 0.4, 1.2, -8], [16, -28, 12, 2.3, 0.4, 1.15, 12], [40, 46, 0, 3, 0.4, 1.1, -18], [66, -18, -8, 3.8, 0.4, 1.25, 12]],
  levaCriniera: [[0, -30, 8, 3.3, 0.4, 1.15, 10], [22, 36, 3, 3.9, 0.3, 0.95, -14], [48, -12, 30, 4.4, 0.6, 0.55, 8], [66, 44, 4, 4, 0.6, 0.75, -14]],
  levaSpalla: [[0, 30, 6, 3.3, 0.4, 1.2, -10], [20, -36, 10, 2.7, 0.3, 1.2, 14], [44, 24, -5, 3.4, 0.3, 1.1, -10], [60, -8, 2, 5.4, 1, 1.15, -8]],
};
/** Mette camera e mira per il fotogramma t della leva. Restituisce il numero dell'inquadratura: quando cambia si stacca. */
export function inquadra(c, aspetto, vai, mira) {
  const R = RIPRESE[c.nome]; let n = R.length - 1; while (n && R[n][0] > c.t) n--;
  const [da, az, el, dist, x, y, deriva] = R[n], a = ((az + deriva * ((c.t - da) / 60)) * PI) / 180, e = (el * PI) / 180, d = dist * max(1, min(2.5, 1.5 / aspetto)) * (1 - min(0.1, (c.t - da) * 0.0022));
  mira.set(c.x + x * c.dir, c.y + y, 0); vai.set(mira.x + sin(a) * cos(e) * d * c.dir, max(c.y + 0.25, mira.y + sin(e) * d), cos(a) * cos(e) * d);
  return n;
}

/** Porta le mani di `a` sulle ossa di `b` e ridisegna la posa. Le pose sono scritte per chi guarda a destra: dall'altra parte destra e sinistra si scambiano. */
export function intreccia(a, b, quale, t, specchio) {
  const posa = Float32Array.from(a.posa), altra = { L: 'R', R: 'L' }; let tocca = false;
  b.l.gruppo.updateMatrixWorld(true); a.l.gruppo.updateMatrixWorld(true);
  const petto = a.l.ossa.petto.getWorldPosition(w).clone(); a.l.corpo.worldToLocal(petto);
  for (const [da, al, mano, osso, lungo = 0] of MANI[quale]) {
    const k = min(1, (t - da + 1) / 5, (al - t) / 4); if (k <= 0) continue;
    const m = specchio ? altra[mano] : mano, o = specchio ? osso : osso.replace(/[LR]$/, (s) => altra[s]), i = I['mano' + m]; // b guarda sempre dall'altra parte rispetto ad a
    b.l.ossa[o].getWorldPosition(v); if (lungo > 0) v.lerp(b.l.ossa[o.replace('avambraccio', 'mano')].getWorldPosition(w), lungo);
    v.y -= lungo < 0 ? 0.06 : 0; a.l.corpo.worldToLocal(v).sub(petto);
    posa[i] += (v.x - posa[i]) * k; posa[i + 1] += (v.y - posa[i + 1]) * k; posa[i + 2] += (v.z - posa[i + 2]) * k; posa[i + 12] = 1; tocca = true;
  }
  if (tocca) a.l.applica(posa, I, 0);
}

/** Il filo di seta (纏絲): una spirale di luce che si avvita sull'avambraccio tenuto. */
export function creaFilo(scena) {
  const punti = Array.from({ length: 60 }, (_, k) => { const u = k / 59, a = u * PI * 7, r = 0.085 + sin(u * PI) * 0.03; return new THREE.Vector3(cos(a) * r, (u - 0.5) * 0.34, sin(a) * r); });
  const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(punti), 120, 0.0055, 5), new THREE.MeshBasicMaterial({ color: 0xffc860, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  m.visible = false; m.renderOrder = 7; m.frustumCulled = false; scena.add(m);
  return {
    /** `l` è chi viene tenuto, `k` quanto si vede, `lato` il braccio preso. */
    aggiorna(l, lato, k, tempo) {
      m.visible = !!l && k > 0.01; if (!m.visible) return;
      l.ossa['avambraccio' + lato].getWorldPosition(v); l.ossa['mano' + lato].getWorldPosition(w); m.position.copy(v).lerp(w, 0.75);
      m.quaternion.setFromUnitVectors(SU, w.sub(v).normalize()).multiply(q.setFromAxisAngle(SU, -tempo * 11)); m.material.opacity = k;
    },
  };
}
