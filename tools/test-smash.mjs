// Controlla le regole del picchiaduro (smash/regole.js) senza grafica. Uso: node tools/test-smash.mjs
import assert from 'node:assert/strict';
import { EFFETTI, MOSSE, PALCO, REG, SCHEDE, comandiIA, creaPartita, forzaVolo, passo } from '../smash/regole.js';

const prove = [];
const prova = (nome, f) => prove.push([nome, f]);
/** Partita con i due lottatori vicini; `gira(n, a, b)` avanza di n fotogrammi e raccoglie gli eventi. */
function campo(a = 'samuele', b = 'chen', dist = 1) {
  const p = creaPartita({ lottatori: [a, b], seme: 7 });
  const [f, g] = p.lottatori;
  f.x = -dist / 2; g.x = dist / 2;
  const gira = (n, ca = {}, cb = {}) => { const ev = []; for (let i = 0; i < n; i++) ev.push(...passo(p, [typeof ca === 'function' ? ca(i) : ca, typeof cb === 'function' ? cb(i) : cb])); return ev; };
  return { p, f, g, gira };
}
const una = (com) => (i) => (i === 0 ? com : { x: com.x ?? 0, y: com.y ?? 0 });

prova('il volo cresce con la percentuale e cala con il peso', () => {
  assert.ok(forzaVolo(10, 100, 100, 26, 82) > forzaVolo(10, 0, 100, 26, 82) * 1.5);
  assert.ok(forzaVolo(10, 100, 110, 26, 82) < forzaVolo(10, 100, 85, 26, 82));
});
prova('un colpo prende una volta sola e alza la percentuale', () => {
  const { g, gira } = campo();
  const ev = gira(40, una({ leggero: true, x: 1 }));
  assert.equal(ev.filter((e) => e.tipo === 'colpo').length, 1);
  assert.ok(g.danno > 8 && g.danno < 13, `danno ${g.danno}`);
});
prova('il pugno arriva proprio allo startup', () => {
  const { gira } = campo();
  let quando = -1;
  for (let i = 0; i < 20 && quando < 0; i++) if (gira(1, i ? {} : { leggero: true }).some((e) => e.tipo === 'colpo')) quando = i;
  assert.equal(quando, MOSSE.jab1.colpi[0].da);
});
prova('a percentuale alta il colpo forte butta fuori, a zero no', () => {
  for (const [danno, fuori] of [[0, false], [160, true]]) {
    const { g, gira } = campo(); g.danno = danno;
    const ev = gira(200, una({ forte: true, x: 1 }));
    assert.equal(ev.some((e) => e.tipo === 'fuori' && e.i === 1), fuori, `a ${danno}%`);
    assert.equal(ev.find((e) => e.tipo === 'colpo').letale, fuori);
  }
});
prova('la guardia ferma il colpo e si consuma, poi si rompe', () => {
  const { g, gira } = campo();
  gira(10, {}, { guardia: true });
  const ev = gira(40, una({ forte: true, x: 1 }), { guardia: true });
  assert.ok(ev.some((e) => e.tipo === 'guardia'));
  assert.equal(g.danno, 0);
  assert.ok(g.scudo < REG.scudo - 12);
  g.scudo = 3;
  assert.ok(gira(60, una({ forte: true, x: 1 }), { guardia: true }).some((e) => e.tipo === 'scudoRotto'));
});
prova('guardia alzata all\'ultimo: parata perfetta, scudo intatto', () => {
  const { g, gira } = campo();
  const ev = gira(20, una({ leggero: true, x: 1 }), (i) => ({ guardia: i >= 7 }));
  assert.ok(ev.some((e) => e.tipo === 'parata'));
  assert.equal(g.danno, 0);
});
prova('la Spallata del Prodigio sfonda la guardia', () => {
  const { g, gira } = campo('chen', 'samuele', 2);
  gira(10, {}, { guardia: true });
  gira(40, una({ speciale: true, x: 1 }), { guardia: true });
  assert.ok(g.danno > 10);
});
prova('Gomiti di Ferro regge il colpo e continua', () => {
  const { f, gira } = campo('samuele', 'chen', 1.1);
  const ev = gira(40, una({ speciale: true, x: 1 }), (i) => (i === 4 ? { leggero: true } : {}));
  assert.ok(ev.some((e) => e.tipo === 'corazza' && e.i === 0));
  assert.ok(ev.some((e) => e.tipo === 'colpo' && e.da === 0));
  assert.ok(f.danno > 0);
});
prova('Videopatia mette ansia: chi la subisce colpisce più piano', () => {
  const colpo = (ansia) => { const { g, f, gira } = campo(); f.ansia = ansia; gira(30, una({ leggero: true, x: 1 })); return g.danno; };
  assert.ok(colpo(300) < colpo(0) * 0.75);
  const { g, gira } = campo('samuele', 'chen', 1.6);
  gira(30, una({ speciale: true }));
  assert.ok(g.ansia > 200);
});
prova('Addestramento Anticinese potenzia un solo colpo', () => {
  const { f, gira } = campo('chen', 'samuele', 1);
  f.x = -6;
  gira(70, una({ speciale: true }));
  assert.ok(f.potenziato);
  f.x = -0.5;
  gira(30, una({ leggero: true, x: 1 }));
  assert.equal(f.potenziato, false);
});
prova('ogni lottatore ha quattro speciali diversi, con nome e ideogrammi', () => {
  for (const [id, s] of Object.entries(SCHEDE)) {
    const n = Object.values(s.speciali); assert.equal(new Set(n).size, 4, id);
    for (const k of n) assert.ok(MOSSE[k]?.nome && /^[\u4e00-\u9fff]+$/.test(MOSSE[k].cinese), `${id} ${k}`);
  }
});
/** Fa usare uno speciale contro Chen e restituisce il campo dopo n fotogrammi. */
const speciale = (id, com, dist = 1, n = 50, cb = {}) => { const k = campo(id, 'chen', dist); k.ev = k.gira(n, una({ speciale: true, ...com }), cb); return k; };
prova('Elia: Perfezionismo indebolisce, Disallineamento cura una volta per vita', () => {
  assert.ok(speciale('elia', {}, 1.6).g.ansia > 200);
  const { f, gira } = campo('elia', 'chen', 12); f.danno = 80; f.veleno = 200;
  gira(70, una({ speciale: true, y: -1 })); assert.ok(f.danno < 60, `danno ${f.danno}`); assert.equal(f.veleno, 0);
  const d = f.danno; gira(70, una({ speciale: true, y: -1 })); assert.equal(f.danno, d);
});
prova('Andrea: Calma toglie i malanni e protegge, Rimprovero passa la forza', () => {
  const { f, g, gira } = campo('andrea', 'niccolo', 12); f.lento = f.muto = 0; f.ansia = 300;
  gira(50, una({ speciale: true })); assert.equal(f.ansia, 0); assert.ok(f.calma > 100);
  f.x = -0.5; g.x = 0.6; const ev = gira(50, {}, una({ speciale: true }));
  assert.ok(ev.some((e) => e.tipo === 'colpo' && e.da === 1)); assert.ok(!ev.some((e) => e.tipo === 'stordito'));
  const r = speciale('andrea', { x: 1 }, 1.4); assert.ok(r.f.grinta > 100 && r.g.fragile > 100);
});
prova('Strahinja: Dolori fa danno nel tempo senza spostare, Organizzazione confonde', () => {
  const { g, gira } = speciale('strahinja', {}, 1.4, 40); const x = g.x, d = g.danno;
  assert.ok(g.veleno > 200); assert.ok(Math.abs(x - 0.7) < 0.3); gira(120); assert.ok(g.danno > d + 3);
  const k = campo('strahinja', 'chen', 6); k.g.confuso = 60; k.gira(20, {}, { x: 1 }); assert.ok(k.g.vx < 0);
  assert.ok(speciale('strahinja', { x: 1 }, 1.2, 60).g.confuso > 100);
});
prova('Katya: Firma toglie gli speciali, Annotazione prende anche chi schiva', () => {
  const { g, gira } = speciale('katya', {}, 1.2, 60); assert.ok(g.muto > 200);
  const ev = gira(5, {}, una({ speciale: true })); assert.ok(ev.some((e) => e.tipo === 'muto')); assert.notEqual(g.mossa, 'addestramento');
  const schiva = (id, com) => { const k = campo(id, 'chen', 1.6); return k.gira(45, una({ speciale: true, ...com }), (i) => ({ guardia: i >= 6, y: i === 11 ? -1 : 0 })).some((e) => e.tipo === 'colpo'); };
  assert.ok(schiva('katya', { x: 1 })); assert.ok(!schiva('andrea', { x: 1 }));
});
prova('Chicca: Blocco rallenta, Ventaglio passa la guardia', () => {
  assert.ok(speciale('chicca', {}, 1.1).g.lento > 150);
  const corre = (lento) => { const k = campo('chen', 'samuele', 14); k.f.lento = lento; const x = k.f.x; k.gira(40, { x: 1 }); return k.f.x - x; };
  assert.ok(corre(100) < corre(0) * 0.7);
  const { g, gira } = campo('chicca', 'chen', 1.2); gira(10, {}, { guardia: true }); gira(50, una({ speciale: true, x: 1 }), { guardia: true }); assert.ok(g.danno > 5);
});
prova('Niccolò: il Lei stordisce ma non due volte di fila, il Mutandone rinforza', () => {
  const { f, g, gira, ev } = speciale('niccolo', {}, 1.2, 30); assert.ok(ev.some((e) => e.tipo === 'stordito')); assert.equal(g.stato, 'stordito');
  gira(90); f.x = g.x - 1.1; f.dir = 1; const dopo = gira(40, una({ speciale: true })); assert.ok(!dopo.some((e) => e.tipo === 'stordito'));
  const k = speciale('niccolo', { y: -1 }, 12, 60); assert.ok(k.f.grinta > 200 && k.f.tosto > 200);
});
prova('i malanni finiscono da soli e spariscono quando si rientra', () => {
  const { f, gira } = campo('samuele', 'chen', 10); for (const e of EFFETTI) f[e] = 30;
  gira(40); for (const e of EFFETTI) assert.equal(f[e], 0, e);
  for (const e of EFFETTI) f[e] = 900; Object.assign(f, { x: -25, terra: false }); gira(REG.rientro + 3); for (const e of EFFETTI) assert.equal(f[e], 0, e);
});
prova('salto, doppio salto e appoggi', () => {
  const { f, gira } = campo(); f.x = -5.6;
  gira(1, { salto: true, saltoTenuto: true }); gira(14, { saltoTenuto: true });
  gira(1, { salto: true }); gira(90);
  assert.equal(f.appoggio, 0); assert.equal(f.y, PALCO.appoggi[0].y);
  gira(1, { y: -1 }); gira(60);
  assert.equal(f.y, 0);
});
prova('ogni appoggio si raggiunge con il doppio salto', () => {
  const alto = (v) => (v * v) / (2 * REG.gravita);
  for (const s of Object.values(SCHEDE)) assert.ok(alto(REG.salto) * s.agile > 1.9);
  for (const a of PALCO.appoggi) assert.ok(PALCO.appoggi.concat({ y: 0 }).some((b) => b.y < a.y && a.y - b.y < (alto(REG.salto) + alto(REG.salto2)) * 0.9));
});
prova('chi cade vicino alla terrazza si aggrappa e risale', () => {
  const { f, gira } = campo();
  Object.assign(f, { x: -PALCO.meta - 0.6, y: 0.5, terra: false, vy: -2 });
  assert.ok(gira(30).some((e) => e.tipo === 'bordo'));
  gira(12); gira(1, { y: 1 }); gira(25);
  assert.equal(f.y, 0); assert.ok(f.terra);
});
prova('fuori dal ring si perde una vita e si rientra; finite le vite la partita finisce', () => {
  const { p, f, gira } = campo();
  for (let v = 2; v >= 0; v--) {
    Object.assign(f, { x: -25, terra: false, appoggio: null });
    const ev = gira(1);
    assert.equal(f.vite, v); assert.ok(ev.some((e) => e.tipo === 'fuori'));
    if (v) { gira(REG.rientro + 1); assert.equal(f.stato, 'libero'); assert.ok(f.inv > 0); assert.equal(f.danno, 0); }
  }
  assert.ok(p.finita); assert.equal(p.vincitore, 1);
});
prova('fuori tutti e due insieme: la partita ha comunque un esito', () => {
  const { p, f, g, gira } = campo();
  f.vite = g.vite = 1; f.danno = 80; g.danno = 40;
  Object.assign(f, { x: -30, terra: false }); Object.assign(g, { x: 30, terra: false });
  gira(1);
  assert.ok(p.finita); assert.equal(p.vincitore, 1);
});
prova('due colpi nello stesso istante prendono entrambi', () => {
  const { f, g, gira } = campo('samuele', 'samuele');
  gira(20, una({ leggero: true, x: 1 }), una({ leggero: true, x: -1 }));
  assert.ok(f.danno > 0 && g.danno > 0);
});
prova('ogni mossa finisce da sola e lascia liberi', () => {
  for (const nome of Object.keys(MOSSE)) {
    const { p, f, gira } = campo('samuele', 'chen', 14);
    f.x = 0; p.lottatori[1].x = 9;
    if (MOSSE[nome].aria && !MOSSE[nome].impotente) Object.assign(f, { y: 6, terra: false });
    Object.assign(f, { stato: 'mossa', mossa: nome, t: 0, presi: new Set() });
    gira(160);
    assert.equal(f.stato, 'libero', nome);
  }
});
const IDS = Object.keys(SCHEDE);
prova('computer contro computer, da 2 a 4 lottatori: finisce sempre, senza blocchi né valori rotti', () => {
  let tempi = 0;
  for (let s = 0; s < 64; s++) {
    const n = 2 + (s % 3), chi = Array.from({ length: n }, (_, k) => IDS[(s * 3 + k * 5 + (s >> 3)) % IDS.length]);
    const p = creaPartita({ lottatori: chi, seme: s * 991 + 3 });
    let fermi = 0;
    while (!p.finita && p.t < 60 * 600) {
      const prima = p.lottatori.map((f) => f.x + f.y);
      passo(p, p.lottatori.map((_, i) => comandiIA(p, i, ['facile', 'normale', 'difficile'][(s + i) % 3])));
      for (const f of p.lottatori) assert.ok([f.x, f.y, f.vx, f.vy, f.danno].every(Number.isFinite), `seme ${s} t ${p.t}`);
      fermi = p.lottatori.every((f, i) => f.x + f.y === prima[i]) ? fermi + 1 : 0;
      assert.ok(fermi < 900, `fermi da 15 secondi, seme ${s}`);
    }
    assert.ok(p.finita, `seme ${s} non finisce: ${chi}`);
    assert.equal(p.lottatori.filter((f) => f.stato !== 'eliminato').length <= 1, true);
    tempi += p.t / 60;
  }
  console.log(`  durata media ${(tempi / 64).toFixed(0)} s`);
});
prova('il computer difficile batte quello facile', () => {
  let forte = 0; const N = 80;
  for (let s = 0; s < N; s++) {
    const p = creaPartita({ lottatori: [IDS[s % IDS.length], IDS[(s * 3 + 1) % IDS.length]], seme: s * 77 + 5 });
    while (!p.finita && p.t < 36000) passo(p, [comandiIA(p, 0, s & 2 ? 'difficile' : 'facile'), comandiIA(p, 1, s & 2 ? 'facile' : 'difficile')]);
    if (p.vincitore === (s & 2 ? 0 : 1)) forte++;
  }
  console.log(`  difficile vince ${Math.round((forte / N) * 100)}%`); assert.ok(forte / N > 0.75);
});
prova('tutti contro tutti: nessun lottatore domina e nessuno è inutile', () => {
  const CASA = IDS.slice(0, 8); // gli altri li misura tools/smash-tara.mjs, a gruppi in parallelo
  const v = Object.fromEntries(CASA.map((k) => [k, 0])); let giri = 0; const N = 12;
  for (let s = 0; s < N; s++) for (const a of CASA) for (const b of CASA) {
    if (a === b) continue;
    const p = creaPartita({ lottatori: [a, b], vite: 2, seme: s * 31 + giri++ });
    while (!p.finita && p.t < 36000) passo(p, [comandiIA(p, 0), comandiIA(p, 1)]);
    v[p.lottatori[p.vincitore].id]++;
  }
  const quota = Object.entries(v).map(([k, n]) => [k, n / (N * 2 * (CASA.length - 1))]);
  console.log('  vittorie: ' + quota.map(([k, q]) => `${k} ${Math.round(q * 100)}%`).join(', '));
  for (const [k, q] of quota) assert.ok(q > 0.35 && q < 0.65, `${k} ${q}`);
});

let rotte = 0;
for (const [nome, f] of prove) {
  if (process.argv[2] && !nome.includes(process.argv[2])) continue;
  try { f(); console.log('ok  ' + nome); } catch (e) { rotte++; console.log('NO  ' + nome + '\n    ' + (e.stack || e).split('\n').slice(0, 6).join('\n    ')); }
}
console.log(rotte ? `${rotte} prove fallite` : 'tutto a posto');
process.exit(rotte ? 1 : 0);
