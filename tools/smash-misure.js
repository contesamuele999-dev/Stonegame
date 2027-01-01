// Misure da fare dentro tools/smash-gioco.html, dalla console: const m = await import('/tools/smash-misure.js')
// Fa giocare il computer contro se stesso e conta quante volte la telecamera perde un lottatore.
import * as THREE from '../vendor/three180.js';
import { inAttesa } from '../smash/regole.js';

const v = new THREE.Vector3();
const spegni = (P) => { const c = P.pipeline.composer, vero = c.render; P.ferma(); c.render = () => {}; return () => { c.render = vero; }; };

/** Quota di fotogrammi con un lottatore fuori dallo schermo, in gara e nel finale. `persi` raccoglie i casi peggiori. */
export async function telecamera(prova, { partite = 3, secondi = 150 } = {}) {
  const out = { gara: 0, garaFuori: 0, fine: 0, fineFuori: 0, scatto: 0, persi: [] };
  for (let n = 0; n < partite; n++) {
    document.querySelector('[data-s="combatti"],[data-s="rivincita"]').click(); await new Promise((r) => setTimeout(r, 300));
    const riaccendi = spegni(prova()); prova().partita.umani = 0; let finito = 0, x = null, vx = 0;
    for (let k = 0; k < secondi * 60 && finito < 180; k++) {
      prova().vai(1 / 60); const { partita: p, cam, stato, V } = prova(); if (stato !== 'gara' && stato !== 'fine') { x = null; continue; }
      if (stato === 'fine') finito++;
      let male = 0; p.lottatori.forEach((f, i) => { if (inAttesa(f) || p.leva || document.querySelector('.cinema') || (stato === 'fine' && i !== p.vincitore)) return; for (const h of [0.3, 1.5]) { v.set(V[i].x, V[i].y + h, 0).project(cam); const d = Math.max(Math.abs(v.x), Math.abs(v.y)) - 1; if (d > male) { male = d; } } });
      out[stato]++; if (male > 0) { out[stato + 'Fuori']++; out.persi.push([stato + (stato === 'fine' ? finito : ''), +male.toFixed(2), k, p.lottatori.map((f) => `${f.stato} ${f.x.toFixed(1)},${f.y.toFixed(1)}`).join(' | ')]); }
      const nuovo = cam.position.x, dv = x === null ? 0 : Math.abs(nuovo - x - vx) * 60; if (x !== null) vx = nuovo - x; x = nuovo; if (stato === 'gara' && !p.leva) out.scatto = Math.max(out.scatto, dv);
      if (k % 600 === 0) await null;
    }
    riaccendi(); prova().vai(4);
  }
  out.persi.sort((a, b) => b[1] - a[1]).splice(12); return out;
}

// ------------------------------------------------------------- contatto
const regole = await import('../smash/regole.js'), leve = await import('../smash/leve.js'), { MANI } = await import('../smash/pose.js');
const { MOSSE, LEVE, SCHEDE, faiLeva, passo } = regole, w = new THREE.Vector3();
/** Mette due lottatori fermi uno davanti all'altro, in gara e senza computer. */
export async function campo(prova, x = -2) {
  if (!prova().partita || prova().stato === 'scelta') { document.querySelector('[data-s="combatti"]').click(); await new Promise((r) => setTimeout(r, 300)); }
  prova().ferma(); while (prova().stato !== 'gara') prova().vai(0.5); const p = prova().partita; p.umani = 2; return p;
}
function rimetti(prova, dist, x = -2, dir = 1) {
  const p = prova().partita; p.leva = ''; for (const f of p.lottatori) { Object.assign(f, { stato: 'libero', mossa: null, t: 0, vx: 0, vy: 0, y: 0, terra: true, appoggio: null, danno: 0, fermo: 0, stordito: 0, volo: 0, inv: 0, desto: 0, vite: 3, coda: {}, scudo: 60, muto: 0, ansia: 0, lento: 0, confuso: 0, veleno: 0, tosto: 0, calma: 0, grinta: 0, spintaX: 0, spintaY: 0 }); }
  const [a, b] = p.lottatori; a.x = x; a.dir = dir; b.x = x + dist * dir; b.dir = -dir; prova().vai(0.7); return p;
}
/** Distanza tra la punta che colpisce e il corpo di chi prende il colpo, nel momento del colpo, per ogni mossa speciale di `chi`. */
export function speciali(prova, dist = [0.8, 1.2, 1.6], nomi = null) {
  const out = [], P = prova(), c = P.pipeline.composer, vero = c.render; c.render = () => {};
  for (const n of nomi ?? Object.values(SCHEDE[P.partita.lottatori[0].id].speciali)) for (const d of dist) {
    const p = rimetti(prova, d), [a, b] = p.lottatori, prima = b.danno; Object.assign(a, { stato: 'mossa', mossa: n, t: 0, presi: new Set(), carica: 0 }); let g = [];
    for (let k = 0; k < 60 && a.stato === 'mossa'; k++) { const da = b.danno; prova().vai(1 / 60); if (b.danno > da) { prova().vai(3 / 60); const A = P.V[0], B = P.V[1], i = MOSSE[n].colpi.findIndex((h) => a.t >= h.da - 1 && a.t <= h.a + 1), o = A.l.punta[regole.radice(n)][Math.max(0, i)]; if (A.l.ossa[o]) { A.l.gruppo.updateMatrixWorld(true); B.l.gruppo.updateMatrixWorld(true); g.push(`${o} ${leve.distacco(A.l, o, B.l).toFixed(2)}`); } } }
    out.push(`${n} a ${d}: ${g.join(', ') || (b.danno > prima ? '?' : 'a vuoto')}`);
  }
  c.render = vero; return out;
}
/** Per ogni leva: quanto distano in media e al peggio le mani dal punto che dovrebbero stringere, mentre stringono. */
export function prese(prova, dir = 1) {
  const out = [], P = prova(), c = P.pipeline.composer, vero = c.render; c.render = () => {};
  for (const n of LEVE) {
    const p = rimetti(prova, 0.8, -2 * dir, dir), [a, b] = p.lottatori; faiLeva(p, a, b, n); const g = [];
    while (p.leva) { prova().vai(1 / 60); const t = a.t; if (!p.leva) break; const A = P.V[0].l, B = P.V[1].l; A.gruppo.updateMatrixWorld(true); B.gruppo.updateMatrixWorld(true);
      for (const [da, al, m, o, lungo = 0] of MANI[n]) { if (o === 'petto' || t < da + 6 || t > al - 6) continue; const sp = dir < 0, s = { L: 'R', R: 'L' }, M = sp ? s[m] : m, O = sp ? o : o.replace(/[LR]$/, (q) => s[q]);
        B.ossa[O].getWorldPosition(v); if (lungo > 0) v.lerp(B.ossa[O.replace('avambraccio', 'mano')].getWorldPosition(w), lungo); g.push([v.distanceTo(A.ossa['mano' + M].getWorldPosition(w)), t, m + '-' + o]); } }
    g.sort((x, y) => y[0] - x[0]); out.push(`${n}: media ${(g.reduce((s, q) => s + q[0], 0) / g.length).toFixed(2)}, peggio ${g[0][0].toFixed(2)} al ${g[0][1]} (${g[0][2]})`);
  }
  c.render = vero; return out;
}
/** Foglio di provini: ogni riga è una leva o una mossa [nome, distanza], ogni colonna un fotogramma. */
export function foglio(prova, righe, istanti, { w: L = 400, h: H = 190, dir = 1, vicino = true } = {}) {
  document.getElementById('foglio')?.remove(); const f = document.createElement('canvas'); f.id = 'foglio'; f.width = L * istanti.length; f.height = H * righe.length; f.style.cssText = 'position:fixed;left:0;top:0;z-index:9999'; document.body.append(f); const g = f.getContext('2d'), P = prova();
  righe.forEach(([n, d = 1], r) => {
    const p = rimetti(prova, d, -2 * dir, dir), [a, b] = p.lottatori; if (MOSSE[n].leva) faiLeva(p, a, b, n); else Object.assign(a, { stato: 'mossa', mossa: n, t: 0, presi: new Set(), carica: 0 }); let k = 0;
    istanti.map((t) => (MOSSE[n].leva ? t : t + MOSSE[n].colpi.at(-1).da)).forEach((t, c) => { for (; k < t; k++) P.vai(1 / 60);
      if (vicino) { const q = P.cam.position.clone(), o = P.cam.quaternion.clone(), x = (P.V[0].x + P.V[1].x) / 2; P.cam.position.set(x, 1.2, 4.2); P.cam.lookAt(x, 1, 0); P.cam.updateMatrixWorld(); P.pipeline.disegna(0); P.cam.position.copy(q); P.cam.quaternion.copy(o); }
      const T = P.renderer.domElement, sw = T.height * L / H; g.drawImage(T, (T.width - sw) / 2, 0, sw, T.height, c * L, r * H, L, H); g.fillStyle = '#fff'; g.font = '13px sans-serif'; g.fillText(`${n} ${t}`, c * L + 5, r * H + 14); });
  });
}

// ------------------------------------------------------------- grafica
/** Millisecondi veri della scheda grafica per un fotogramma intero, mediana di `n`. Serve Chrome con EXT_disjoint_timer_query. */
export async function gpu(prova, n = 60) {
  const P = prova(), gl = P.renderer.getContext(), ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'); if (!ext) return null; const t = [];
  for (let k = 0; k < n; k++) { const q = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, q); P.pipeline.disegna(1 / 60); gl.endQuery(ext.TIME_ELAPSED_EXT); gl.flush(); while (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) await new Promise((r) => setTimeout(r, 1)); t.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6); gl.deleteQuery(q); }
  return +t.sort((a, b) => a - b)[n >> 1].toFixed(3);
}
