// Controlla le regole del picchiaduro (smash/regole.js) senza grafica. Uso: node tools/test-smash.mjs
import assert from 'node:assert/strict';
import { COMANDI, EFFETTI, LEVE, MOSSE, PALCO, PRESA, REG, SCHEDE, SERIE, comandiIA, creaPartita, faiLeva, forzaVolo, passo } from '../smash/regole.js';
import { levetta } from '../smash/comandi.js';
import { codifica, creaDuello, decodifica } from '../smash/rete.js';
import { GRADINI, LEZIONI, SCENDI, comandiMaestro, creaAllenamento, creaScala, daFare, leggiScala, livelloDi, luogoDi, rivale, sali, segui } from '../smash/percorsi.js';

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
prova('ci si ferma dove si vuole, e levetta a metà vuol dire passo lento', () => {
  const k = campo('elia', 'chen', 14); k.gira(30, { x: 1 }); const v = k.f.vx, x = k.f.x; k.gira(30); assert.ok(v > 6.5 && k.f.x - x < 0.5, `scivola ${k.f.x - x}`);
  const m = campo('elia', 'chen', 14); m.gira(30, { x: 0.5 }); assert.ok(m.f.vx > 1 && m.f.vx < v * 0.55, `a metà ${m.f.vx}`);
  const t = campo('elia', 'chen', 14), x0 = t.f.x; t.gira(4, { x: 1 }); t.gira(20); assert.ok(t.f.x - x0 < 0.5, `un tocco ${t.f.x - x0}`);
});
prova('più si tiene il salto più si va in alto', () => {
  const alto = (n) => { const { f, gira } = campo('elia', 'chen', 14); let y = 0; for (let i = 0; i < 60; i++) { gira(1, { salto: i === 0, saltoTenuto: i < n }); y = Math.max(y, f.y); } return y; };
  const [a, b, c] = [2, 8, 20].map(alto); assert.ok(a < b && b < c * 0.8 && c > 2, `${a} ${b} ${c}`);
});
prova('la levetta del telefono: ferma al centro, dritta quando è quasi dritta', () => {
  assert.deepEqual(levetta(5, 3), [0, 0]); assert.deepEqual(levetta(56, 20), [1, 0]); assert.equal(levetta(10, -56)[0], 0); const [x, y] = levetta(40, 40); assert.ok(x > 0.6 && y < -0.6); assert.ok(levetta(28, 0)[0] < 0.5);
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
prova('ogni comando cambia colpo: niente ripetizioni vicine, e si vedono tutti', () => {
  for (const [com, lista] of [[{ leggero: true, x: 1 }, COMANDI.leggero.avanti], [{ leggero: true, y: 1 }, COMANDI.leggero.su], [{ leggero: true, y: -1 }, COMANDI.leggero.giu], [{ forte: true, x: 1 }, COMANDI.forte.fermo]]) {
    const { p, f, gira } = campo('samuele', 'chen', 14); const usciti = [];
    for (let k = 0; k < lista.length * 4; k++) { Object.assign(f, { x: 0, dir: 1, vx: 0 }); gira(1, com); gira(1); usciti.push(f.mossa); for (let n = 0; n < 200 && f.stato !== 'libero'; n++) gira(1); gira(8); }
    assert.equal(new Set(usciti).size, lista.length, usciti.join());
    usciti.forEach((m, k) => assert.ok(lista.includes(m) && m !== usciti[k - 1], usciti.join()));
  }
});
prova('le sequenze mescolano pugni, gomiti, ginocchia e calci; il forte le chiude', () => {
  const fatte = new Set(); let chiuse = 0;
  for (let k = 0; k < SERIE.length * 2; k++) {
    const { f, g, p, gira } = campo('samuele', 'chen', 1.2); p.seme = 100 + k * 77;
    const nomi = gira(110, (i) => ({ leggero: i % 3 === 0 })).filter((e) => e.tipo === 'mossa' && e.i === 0).map((e) => e.nome);
    const q = SERIE.find((l) => l.every((m, n) => m === nomi[n])); assert.ok(q, nomi.join()); fatte.add(SERIE.indexOf(q));
    Object.assign(f, { stato: 'libero', x: -0.5, vx: 0, fermo: 0 }); Object.assign(g, { stato: 'libero', x: 9 }); gira(20);
    const ev = gira(50, (i) => ({ leggero: i === 0, forte: i === 6 })); if (ev.some((e) => e.tipo === 'mossa' && e.nome.startsWith('chiudi'))) chiuse++;
  }
  assert.ok(fatte.size >= 5, `${fatte.size} sequenze viste`); assert.equal(chiuse, SERIE.length * 2);
});
const PRENDE = { guardia: true, leggero: true };
/** Presa già chiusa: samuele tiene chen. */
function preso() { const q = campo('samuele', 'chen', 0.9); q.gira(1, PRENDE, { guardia: true }); for (let i = 0; i < 20 && q.f.stato !== 'tiene'; i++) q.gira(1, {}, { guardia: true }); assert.equal(q.f.stato + q.g.stato, 'tienepreso'); return q; }
prova('la presa batte la guardia; al momento giusto parte la leva, fuori tempo solo una spinta', () => {
  for (const [dir, nome] of [[{ x: 1 }, 'levaCriniera'], [{ x: -1 }, 'levaSchiena'], [{ y: 1 }, 'levaSpalla'], [{ y: -1 }, 'levaFilo'], [{}, null]]) {
    const { p, f, g, gira } = preso(), ev = gira(PRESA.da); ev.push(...gira(1, { ...dir, leggero: true }));
    assert.ok(p.leva && (!nome || p.leva === nome), `${p.leva} ${nome}`); const m = MOSSE[p.leva], fine = gira(m.colpi[0].da + 1);
    assert.equal(p.leva, ''); assert.equal(g.stato, 'colpito'); assert.ok(g.danno > 13 && g.danno < 26, `${m.nome} ${g.danno}`); assert.equal(fine.filter((e) => e.tipo === 'colpo').length, 1);
    gira(300); assert.equal(f.stato, 'libero'); assert.equal(g.desto, 0);
  }
  for (const quando of [PRESA.da - 6, PRESA.a + 2]) { const { p, g, gira } = preso(); gira(quando); const ev = gira(1, { leggero: true }); assert.ok(!p.leva && ev.some((e) => e.tipo === 'mancata')); assert.ok(g.danno < 8); }
  const { f, gira } = campo('samuele', 'chen', 4); gira(1, PRENDE); gira(12); assert.equal(f.mossa, 'presa'); gira(40); assert.equal(f.stato, 'libero');
});
prova('chi è preso si libera solo nel primo istante, e una volta sola', () => {
  let q = preso(); q.gira(PRESA.scappa[0]); assert.ok(q.gira(1, {}, { leggero: true }).some((e) => e.tipo === 'sciolta')); q.gira(20); assert.equal(q.f.stato, 'libero'); assert.equal(q.g.danno, 0);
  q.g.x = q.f.x + 0.9 * q.f.dir; const ev = q.gira(1, PRENDE); ev.push(...q.gira(12)); assert.notEqual(q.g.stato, 'preso', 'appena liberato non si riprende subito');
  q = preso(); q.gira(1, {}, { leggero: true }); q.gira(8); q.gira(1, {}, { leggero: true }); assert.equal(q.g.stato, 'preso', 'pestare i tasti non serve');
});
prova('dopo una parata perfetta la leva parte subito', () => {
  const { p, f, g, gira } = campo(); gira(20, una({ leggero: true, x: 1 }), (i) => ({ guardia: i >= 7 })); assert.ok(g.contro > 0);
  for (let i = 0; i < 20 && !p.leva; i++) gira(1, {}, { speciale: i % 2 === 0 });
  assert.ok(p.leva); assert.equal(p.levaA, 1); gira(120); assert.ok(f.danno > 13);
});
prova('leva sul bordo del ring e in quattro: nessuno resta bloccato', () => {
  for (const lato of [1, -1]) for (const nome of LEVE) {
    const p = creaPartita({ lottatori: ['samuele', 'chen', 'katya', 'elia'], seme: 3 }), [a, b, c] = p.lottatori; Object.assign(a, { x: lato * (PALCO.meta - 0.1), dir: lato }); c.x = a.x - lato * 0.6;
    faiLeva(p, a, b, nome); const xc = c.x; for (let i = 0; i < 400; i++) { passo(p, [{}, {}, {}, {}]); for (const q of [a, b]) assert.ok(Number.isFinite(q.x + q.y)); if (p.leva) assert.equal(c.x, xc); }
    assert.equal(p.leva, ''); assert.ok(['libero', 'fuori'].includes(a.stato), nome + a.stato); assert.ok(a.stato === 'libero' && Math.abs(a.x) <= PALCO.meta);
  }
});
prova('un colpo debole non stacca da terra chi lo prende', () => { const { g, gira } = campo('samuele', 'chen', 1); gira(1, { leggero: true }); gira(60); assert.equal(g.y, 0); assert.equal(g.vy, 0); });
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

/** Due dispositivi finti con orologi diversi: ritardo in millisecondi, messaggi persi e fuori ordine. Rende quello che è successo. */
function rete({ seme, ritardo, sbalzo, persi, passi = [1000 / 60, 1000 / 60], buco = null, guasto = null, chi = ['samuele', 'chen'] }) {
  let s = seme; const caso = () => ((s = Math.imul(s, 48271) % 2147483647 >>> 0) % 1e6) / 1e6;
  let t = 0, spediti = 0; const posta = [], memoria = [], fine = [0, 0], chiusi = [null, null], fermi = [0, 0], visti = [[], []];
  const D = [0, 1].map((io) => creaDuello({ io, ora: () => t, partita: creaPartita({ lottatori: chi, vite: 2, seme }), manda: (m) => { spediti++; if (caso() >= persi && !(buco && t > buco[0] && t < buco[1])) posta.push([t + ritardo + caso() * sbalzo, 1 - io, JSON.stringify(m)]); } }));
  const poi = [0, 7]; let META = Infinity;
  while (t < 4e5 && !chiusi.every(Boolean)) {
    t += 4;
    for (let k = posta.length - 1; k >= 0; k--) if (posta[k][0] <= t) { const [[, a, m]] = posta.splice(k, 1); D[a].ricevi(JSON.parse(m)); }
    for (const i of [0, 1]) if (t >= poi[i]) {
      poi[i] += passi[i]; const d = D[i], ev = d.correggi();
      if (guasto && i === 1 && !guasto.fatto && d.p.t === guasto.t) { d.p.lottatori[0].danno += 40; d.p.lottatori[0].x += 0.5; guasto.fatto = true; }
      if (d.p.t >= META) { if (t > fine[i] + 4000) chiusi[i] = d; d.batti(); } else if (d.attesa) { fermi[i]++; d.batti(); } else {
        const q = structuredClone(d.p); q.lottatori[i].ia = memoria[i]; q.seme = Math.floor(caso() * 1e9); const c = d.p.finita ? {} : comandiIA(q, i, 'difficile'); memoria[i] = q.lottatori[i].ia; ev.push(...d.avanza(c)); if (d.p.t >= META) fine[i] = t;
      }
      for (const e of ev) { visti[i].push(e.tipo); if (e.tipo === 'fine') { fine[i] = t; META = Math.min(META, d.p.t + 400); } }
    }
  }
  return { D, t, spediti, fermi, visti };
}
const uguali = (r) => { const [a, b] = r.D.map((d) => JSON.stringify(d.p.lottatori.map(({ ia, com, ...f }) => ({ ...f, presi: f.presi && [...f.presi].sort() })))); assert.equal(r.D[0].p.t, r.D[1].p.t); assert.equal(a, b); assert.ok(r.D[0].p.finita && r.D[0].p.vincitore === r.D[1].p.vincitore); };
prova('rete: un comando va e torna uguale', () => {
  for (const c of [{}, { x: 1, y: -1, salto: true, guardia: true }, { x: -0.5, forteTenuto: true, speciale: true }]) { const d = decodifica(codifica(c)); assert.equal(codifica(d), codifica(c)); assert.equal(d.x, c.x ?? 0); assert.equal(d.guardia, !!c.guardia); }
});
for (const [nome, o] of Object.entries({
  'rete buona': { ritardo: 25, sbalzo: 10, persi: 0 }, 'rete del telefono': { ritardo: 70, sbalzo: 60, persi: 0.03 }, 'rete pessima': { ritardo: 160, sbalzo: 180, persi: 0.15 },
  'uno dei due va piano': { ritardo: 60, sbalzo: 30, persi: 0.02, passi: [1000 / 60, 1000 / 52] }, 'collegamento caduto per 6 secondi': { ritardo: 60, sbalzo: 30, persi: 0.02, buco: [9000, 15000] },
})) prova(`rete: ${nome}, le due partite finiscono identiche`, () => {
  for (const seme of [11, 222, 3333]) {
    const r = rete({ seme, ...o, chi: [IDS[seme % IDS.length], IDS[(seme * 7) % IDS.length]] }); uguali(r);
    for (const v of r.visti) assert.equal(v.filter((e) => e === 'fine').length, 1, 'la fine si annuncia una volta');
    if (seme === 11) console.log(`  ${(r.t / 1000).toFixed(0)} s, ${(r.spediti / r.t * 1000).toFixed(0)} messaggi al secondo in due, attese ${r.fermi}`);
  }
});
prova('rete: se le due partite si scostano, chi ha creato la partita rimette d\'accordo l\'altro', () => { const r = rete({ seme: 77, ritardo: 60, sbalzo: 30, persi: 0.02, guasto: { t: 500 } }); uguali(r); });
prova('rete: messaggi sbagliati non rompono niente', () => {
  const d = creaDuello({ io: 1, partita: creaPartita({ lottatori: ['samuele', 'chen'] }), manda: () => {} });
  for (const m of [{}, { t: 'c' }, { t: 'c', n: 1e9, c: [0, 1], a: 0 }, { t: 'c', n: 5, c: [0, -3], a: 0 }, { t: 'c', n: 5, c: [0, 1e9], a: 0 }, { t: 'c', n: 5, c: 'ciao', a: 0 }, { t: 'c', n: 4, c: [3, 40], a: 0 }, { t: 'stato', k: 0, s: { lottatori: [{ x: '<b>' }, { __proto__: { a: 1 } }] } }, { t: 'stato', k: 0, s: { lottatori: 5 } }]) d.ricevi(m);
  assert.ok(d.attesa); assert.ok(d.p.lottatori.every((f) => Number.isFinite(f.x)));
});

// ---- allenamento e scala
/** Un allievo che fa quello che dice la lezione. */
function allievo(s, p) {
  const f = p.lottatori[0], g = p.lottatori[1], dx = g.x - f.x, t = p.t % 60, vicino = Math.abs(dx) < 1.1, va = { x: Math.sign(dx) };
  if (f.stato === 'tiene') return f.t === PRESA.da + 3 ? { leggero: true } : {};
  if (daFare(s, p) === SCENDI) return { y: t < 30 ? -1 : 0 };
  switch (LEZIONI[s.n]?.guida) {
    case 'leva': return { x: p.t % 80 < 40 ? -1 : 1 };
    case 'salto': return t === 0 || t === 16 ? { salto: true, saltoTenuto: true } : {};
    case 'leggero': return !vicino ? va : t === 0 ? { leggero: true } : {};
    case 'forte': return !vicino ? va : t === 0 ? { forte: true } : {};
    case 'speciale': return t === 0 ? { speciale: true } : {};
    case 'guardia': return { guardia: true };
    case 'presa': return !vicino ? va : t === 0 ? { leggero: true, guardia: true } : {};
    default: return {};
  }
}
prova('allenamento: chi segue le istruzioni arriva in fondo, con ogni lottatore', () => {
  for (const id of Object.keys(SCHEDE)) {
    const p = creaPartita({ lottatori: [id, id === 'samuele' ? 'chen' : 'samuele'], vite: 99, seme: 3 }), s = creaAllenamento(); let fine = false, k = 0;
    for (; k < 60 * 120 && !fine; k++) { const c = [allievo(s, p), comandiMaestro(s, p)]; fine = segui(s, p, passo(p, c)) === 'fine'; }
    assert.ok(fine, `${id} fermo alla lezione ${s.n + 1}`);
  }
});
prova('allenamento: da ogni tettoia si scende seguendo la lavagna', () => {
  PALCO.appoggi.forEach((q, n) => {
    const p = creaPartita({ lottatori: ['chen', 'samuele'], vite: 99, seme: 5 }), s = creaAllenamento(), [a] = p.lottatori; s.n = 2; Object.assign(a, { x: q.x, y: q.y, appoggio: n });
    passo(p, [{}, {}]); assert.equal(daFare(s, p), SCENDI);
    for (let k = 0; k < 240; k++) passo(p, [daFare(s, p) === SCENDI && k % 40 < 20 ? { x: 0, y: -1 } : {}, comandiMaestro(s, p)]);
    assert.equal(a.y, 0, `tettoia ${n}`); assert.equal(daFare(s, p), LEZIONI[2]);
  });
});
prova('allenamento: senza fare niente non si va avanti', () => {
  const p = creaPartita({ lottatori: ['chen', 'samuele'], vite: 99, seme: 3 }), s = creaAllenamento();
  for (let k = 0; k < 1800; k++) assert.equal(segui(s, p, passo(p, [{}, comandiMaestro(s, p)])), '');
  assert.equal(s.n, 0);
});
prova('scala: otto avversari diversi, mai sé stessi, il Maestro in cima', () => {
  for (let n = 0; n < 50; n++) {
    const s = creaScala(); assert.equal(new Set(s.lista).size, GRADINI); assert.equal(s.lista.at(-1), 'samuele');
    for (const io of Object.keys(SCHEDE)) for (let k = 0; k < GRADINI; k++) assert.notEqual(rivale(s, io, k), io);
  }
  assert.deepEqual([0, 2, 7].map(livelloDi), ['facile', 'normale', 'difficile']); assert.equal(luogoDi(GRADINI - 1), 'tempio');
});
prova('scala: si sale vincendo, in cima si guadagna un titolo e si ricomincia', () => {
  let s = creaScala(); for (let k = 1; k < GRADINI; k++) { s = sali(s); assert.equal(s.passo, k); }
  s = sali(s); assert.equal(s.passo, 0); assert.equal(s.titoli, 1); assert.deepEqual(leggiScala(JSON.parse(JSON.stringify(s))), s);
  for (const rotta of [undefined, null, {}, { lista: ['x'] }, { ...s, passo: 8 }, { ...s, passo: -1 }, { ...s, lista: s.lista.with(0, 'toString') }]) assert.equal(leggiScala(rotta).passo, 0);
});

let rotte = 0;
for (const [nome, f] of prove) {
  if (process.argv[2] && !nome.includes(process.argv[2])) continue;
  try { f(); console.log('ok  ' + nome); } catch (e) { rotte++; console.log('NO  ' + nome + '\n    ' + (e.stack || e).split('\n').slice(0, 6).join('\n    ')); }
}
console.log(rotte ? `${rotte} prove fallite` : 'tutto a posto');
process.exit(rotte ? 1 : 0);
