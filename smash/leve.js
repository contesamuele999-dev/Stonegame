// Le leve dello stile Chen viste da vicino: inquadrature, mani che si chiudono davvero sul polso dell'altro e filo d'oro.
// Tempi e danni stanno in regole.js, le pose dei due corpi in pose.js.
import * as THREE from '../vendor/three180.js';
import { MANI, I } from './pose.js';

const { abs, sin, cos, min, max, PI } = Math, v = new THREE.Vector3(), w = new THREE.Vector3(), q = new THREE.Quaternion(), SU = new THREE.Vector3(0, 1, 0);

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

/** Porta le mani di `a` sulle ossa di `b` e ridisegna la posa; se il braccio non ci arriva, è quello di `b` a venirgli incontro.
    Le pose sono scritte per chi guarda a destra: dall'altra parte destra e sinistra si scambiano. */
export function intreccia(a, b, quale, t, specchio) {
  const altra = { L: 'R', R: 'L' }, tira = new THREE.Vector3(), petto = new THREE.Vector3();
  for (let giro = 0; giro < 2; giro++) {
    const posa = Float32Array.from(a.posa); let tocca = false, resta = null;
    b.l.gruppo.updateMatrixWorld(true); a.l.gruppo.updateMatrixWorld(true);
    a.l.corpo.worldToLocal(a.l.ossa.petto.getWorldPosition(petto));
    const prese = [];
    for (const [da, al, mano, osso, lungo = 0] of MANI[quale]) {
      const k = min(1, (t - da + 1) / 5, (al - t) / 4); if (k <= 0) continue;
      const m = specchio ? altra[mano] : mano, o = specchio ? osso : osso.replace(/[LR]$/, (s) => altra[s]), i = I['mano' + m]; // b guarda sempre dall'altra parte rispetto ad a
      b.l.ossa[o].getWorldPosition(v); if (lungo > 0) v.lerp(b.l.ossa[o.replace('avambraccio', 'mano')].getWorldPosition(w), lungo);
      v.y -= lungo < 0 ? 0.06 : 0; if (o === 'petto') { pelle(b.l, a.l.ossa['mano' + m].getWorldPosition(w)); v.copy(su).addScaledVector(nn, GROSSO.mano); } else prese.push([m, v.clone(), k]);
      if (o !== 'petto') v.addScaledVector(w.copy(v).sub(a.l.ossa['omero' + m].getWorldPosition(s0)).normalize(), -0.05); // il palmo sta oltre il polso
      a.l.corpo.worldToLocal(v).sub(petto);
      posa[i] += (v.x - posa[i]) * k; posa[i + 1] += (v.y - posa[i + 1]) * k; posa[i + 2] += (v.z - posa[i + 2]) * k; posa[i + 12] = 1; tocca = true;
    }
    if (!tocca) return; a.l.applica(posa, I, 1e-6); if (giro || !prese.length) return;
    a.l.gruppo.updateMatrixWorld(true);
    for (const [m, punto, k] of prese) { a.l.ossa['mano' + m].getWorldPosition(w).sub(punto); const d = w.length(); if (d > 0.07 && (!resta || d * k > resta)) { resta = d * k; tira.copy(w).multiplyScalar((k * min(0.45, d - 0.05)) / d); } }
    if (!resta) return;
    const i = I[specchio ? 'manoR' : 'manoL'], p = Float32Array.from(b.posa), o = b.l.ossa.petto.getWorldPosition(v).clone(); // il braccio preso è sempre il destro di chi subisce
    b.l.corpo.worldToLocal(tira.add(o)).sub(b.l.corpo.worldToLocal(o)); p[i] += tira.x; p[i + 1] += tira.y; p[i + 2] += tira.z; b.l.applica(p, I, 1e-6);
  }
}

// ------------------------------------------------------------- contatto: dove finisce un corpo e comincia l'altro
/** Il corpo come pochi cilindri tondi: [osso, osso, raggio]. */
const CORPO = [['bacino', 'petto', 0.14], ['petto', 'collo', 0.13], ['collo', 'testa', 0.1], ['cosciaL', 'stincoL', 0.08], ['cosciaR', 'stincoR', 0.08], ['stincoL', 'piedeL', 0.055], ['stincoR', 'piedeR', 0.055]];
const GROSSO = { mano: 0.075, piede: 0.07, avambraccio: 0.05, stinco: 0.07, omero: 0.09 }; // quanto sporge ogni punta oltre il suo osso
const sporge = (osso) => GROSSO[osso.replace(/[LR]$/, '')], s0 = new THREE.Vector3(), s1 = new THREE.Vector3(), pp = new THREE.Vector3(), su = new THREE.Vector3(), nn = new THREE.Vector3();
/** Il punto della pelle di `l` più vicino a p (in `su`), e quanto dista: negativo = p è già dentro. */
function pelle(l, p) {
  let meglio = 1e9;
  for (const [a, b, r] of CORPO) {
    l.ossa[a].getWorldPosition(s0); l.ossa[b].getWorldPosition(s1); if (b === 'testa') s1.y += 0.12;
    const ab = s1.sub(s0), k = max(0, min(1, nn.copy(p).sub(s0).dot(ab) / ab.lengthSq())); s0.addScaledVector(ab, k); const d = nn.copy(p).sub(s0).length() - r;
    if (d < meglio) { meglio = d; su.copy(s0).addScaledVector(nn.normalize(), r); }
  }
  return meglio;
}
/** Vuoto tra la punta che colpisce e il corpo dell'altro, in metri. */
export const distacco = (a, osso, b) => pelle(b, a.ossa[osso].getWorldPosition(pp)) - sporge(osso);

const LONTANO = 0.85, BRACCIO = 0.16; // oltre questo vuoto il colpo è energia, non contatto; quanto si allunga l'arto prima che si muova il corpo
/** Porta la punta che colpisce proprio sulla pelle dell'altro: né un palmo prima, né dentro. Uno per lottatore.
    Le regole non ne sanno niente: si sposta solo quello che si vede. */
export function creaTocco() {
  const passo = new THREE.Vector3(), arto = new THREE.Vector3(); let k = 0, osso = '', i = -1;
  return {
    get k() { return k; }, get osso() { return osso; },
    /** Da chiamare dopo che tutti hanno preso posa. `b` = chi viene toccato, o null quando il colpo è passato; `voglio` da 0 a 1. `vola` = può spostarsi anche in alto. */
    aggiorna(a, b, quale, voglio, dt, vola) {
      if (b && quale) {
        if (osso !== quale) { osso = quale; i = /^(mano|piede)/.test(quale) ? I[quale] : -1; }
        a.l.gruppo.updateMatrixWorld(true); b.l.gruppo.updateMatrixWorld(true);
        const vuoto = distacco(a.l, quale, b.l); // riempie pp (la punta), su (la pelle), nn (da che parte)
        if (abs(vuoto) > LONTANO) voglio = 0; else {
          v.copy(su).addScaledVector(nn, sporge(quale)).sub(pp); passo.copy(v); if (!vola) passo.y = 0; else passo.y = max(-0.4, min(0.4, passo.y));
          const d = passo.length(); if (i >= 0) passo.multiplyScalar(d > BRACCIO ? (d - BRACCIO) / d : 0); // mani e piedi si allungano un po', gomiti e spalle no
          if (i >= 0) { w.copy(pp).add(v).sub(passo); a.l.corpo.worldToLocal(w); if (quale[0] === 'm') w.sub(a.l.corpo.worldToLocal(a.l.ossa.petto.getWorldPosition(s0))); arto.copy(w); }
        }
        k = voglio > k ? min(voglio, k + dt * 20) : max(voglio, k - dt * 9);
      } else k = max(0, k - dt * 9);
      if (k <= 0) { osso = ''; return; }
      const q = k * k * (3 - 2 * k); a.l.gruppo.position.addScaledVector(passo, q);
      if (i >= 0) { const posa = Float32Array.from(a.posa); posa[i] += (arto.x - posa[i]) * q; posa[i + 1] += (arto.y - posa[i + 1]) * q; posa[i + 2] += (arto.z - posa[i + 2]) * q; a.l.applica(posa, I, 1e-6); }
    },
  };
}
const ALTRA = { L: 'R', R: 'L' };
/** La punta con cui colpisce la mossa m al colpo n, già dalla parte giusta. */
export const puntaDi = (l, nome, n, dir) => { const o = l.punta[nome]?.[n]; return !o ? null : dir > 0 ? o : o.slice(0, -1) + ALTRA[o.at(-1)]; };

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
