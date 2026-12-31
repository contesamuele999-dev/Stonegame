// Trova forza e peso dei lottatori di smash/schede.js perché vincano tutti più o meno quanto gli altri.
// Uso: node tools/smash-tara.mjs [giri] → stampa la tabella TARATURA. Con 0 giri misura soltanto, e fallisce se qualcuno esce da 32-68%.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import { SCHEDE, comandiIA, creaPartita, passo } from '../smash/regole.js';
import { ALTRI } from '../smash/schede.js';

const TUTTI = Object.keys(SCHEDE);
if (!isMainThread) {
  parentPort.on('message', ({ ids, tara, partite, giro }) => {
    for (const k in tara) [SCHEDE[k].forza, SCHEDE[k].peso] = tara[k];
    const v = {};
    for (const id of ids) { let n = 0;
      for (let i = 0; i < partite; i++) {
        const altri = TUTTI.filter((k) => k !== id), b = altri[(i * 7 + giro) % altri.length], coppia = i % 2 ? [id, b] : [b, id];
        const p = creaPartita({ lottatori: coppia, vite: 2, seme: i * 977 + giro * 13 + 1 });
        while (!p.finita && p.t < 36000) passo(p, [comandiIA(p, 0), comandiIA(p, 1)]);
        if (p.finita && coppia[p.vincitore] === id) n++;
      }
      v[id] = n / partite; }
    parentPort.postMessage(v);
  });
} else {
  const giri = +(process.argv[2] ?? 6), F = 10, operai = Array.from({ length: F }, () => new Worker(fileURLToPath(import.meta.url)));
  const tara = Object.fromEntries(TUTTI.map((k) => [k, [SCHEDE[k].forza ?? 0, SCHEDE[k].peso ?? 0]]));
  const misura = async (partite, giro, ids = TUTTI) => Object.assign({}, ...await Promise.all(operai.map((w, i) => new Promise((ok) => { w.once('message', ok); w.postMessage({ ids: ids.filter((_, k) => k % F === i), tara, partite, giro }); }))));
  for (let g = 0; g < giri; g++) {
    const v = await misura(60 + g * 20, g), passo = 0.42 / (1 + g * 0.35);
    for (const k in ALTRI) { tara[k][0] = +(tara[k][0] + (0.5 - v[k]) * passo).toFixed(3); tara[k][1] = Math.round(tara[k][1] + (0.5 - v[k]) * passo * 70); }
  }
  const v = await misura(160, 99);
  console.log('vittorie: ' + TUTTI.map((k) => `${k} ${Math.round(v[k] * 100)}`).join(', '));
  if (giri) console.log('export const TARATURA = {\n  ' + Object.keys(ALTRI).map((k) => `${k}: [${tara[k]}]`).join(', ') + ',\n};');
  const fuori = TUTTI.filter((k) => v[k] < 0.32 || v[k] > 0.68); if (fuori.length) console.log('fuori misura: ' + fuori); process.exit(fuori.length ? 1 : 0);
}
