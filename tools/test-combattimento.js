// Controllo del combattimento 2 (fatica, combo, cambio, Qi): node tools/test-combattimento.js
const assert = require('assert');
const S = require('../engine.js');

// gradi: nessun Allievo ha PV, ATK o DEF più alti dell'Istruttore o del Maestro più debole
for (const k of ['hp', 'atk', 'def']) {
  const tetto = Math.min(...S.CARDS.filter(c => c.rank !== 'A').map(c => c[k]));
  for (const c of S.CARDS) if (c.rank === 'A') assert.ok(c[k] <= tetto, `${c.name}: ${k} ${c[k]} oltre ${tetto}`);
  // le Leggende stanno sopra tutte le altre carte
  const top = Math.max(...S.CARDS.filter(c => c.rank !== 'L').map(c => c[k]));
  for (const c of S.CARDS) if (c.rank === 'L') assert.ok(c[k] > top, `${c.name}: ${k} ${c[k]} non sopra ${top}`);
  // gerarchie volute: Chen Zhenglei mai sopra Chen Wangting, Andrea mai sotto Samuele
  for (const [su, giu] of [['wangting', 'zhenglei'], ['andrea', 'samuele']]) {
    const a = S.CARDS.find(c => c.id === su), b = S.CARDS.find(c => c.id === giu);
    assert.ok(a[k] >= b[k], `${b.name}: ${k} ${b[k]} sopra ${a.name} (${a[k]})`);
  }
}
// sotto le Leggende, le più forti per ATK+DEF sono queste cinque
{
  const forti = ['elia', 'andrea', 'chen', 'samuele', 'strahinja'], somma = c => c.atk + c.def;
  const resto = Math.max(...S.CARDS.filter(c => c.rank !== 'L' && !forti.includes(c.id)).map(somma));
  for (const id of forti) { const c = S.CARDS.find(x => x.id === id); assert.ok(somma(c) > resto, `${c.name}: ATK+DEF ${somma(c)} non sopra ${resto}`); }
}

const players = [{ name: 'A', cards: ['samuele', 'grazia', 'caterina', 'katya'] }, { name: 'B', cards: ['vittorio', 'annastella', 'adriano', 'remigio'] }];
const make = (extra) => S.createGame(Object.assign({ seed: 7, first: 0, gymEvents: false, players }, extra));
const basic = (g, u, t) => ({ actor: u.uid, move: -1, target: t.uid });

// senza combat2 niente di nuovo: nessun Qi, nessun Cambio
const old = make();
assert.strictEqual(old.players[0].qi, undefined);
assert.ok(!S.actorOptions(old, old.players[0].field[0]).some(o => o.move.swap));

// combo: il secondo colpo di un'altra carta sullo stesso bersaglio fa +15% (stesso seme, stesso tiro)
const run = (combat2, first) => {
  const g = make({ combat2, seed: 11 });
  const [a, b] = g.players[0].field, t = g.players[1].field[0];
  S.doAction(g, basic(g, a, first ? t : g.players[1].field[1]));
  const hp = t.hp;
  S.doAction(g, basic(g, b, t));
  return hp - t.hp;
};
const withCombo = run(true, true), noCombo = run(true, false);
assert.ok(withCombo > noCombo, `combo ${withCombo} > ${noCombo}`);
assert.strictEqual(run(false, true), run(false, false), 'senza combat2 la combo non c\'è');

// il Qi si carica perdendo PV
const g = make({ combat2: true });
const t = g.players[1].field[0];
S.doAction(g, basic(g, g.players[0].field[0], t));
assert.ok(g.players[1].qi > 0 && g.players[0].qi === 0);

// Qi pieno: Colpo del Tempio dal secondo turno, non usa l'azione di una carta
S.passTurn(g);
g.players[1].qi = S.QI_MAX;
assert.ok(S.legalActions(g).some(x => x.qi));
const hp = g.players[0].field.map(f => f.hp);
assert.ok(S.doAction(g, { qi: true }));
assert.strictEqual(g.players[1].qi, 0);
g.players[0].field.forEach((f, i) => assert.strictEqual(f.hp, hp[i] - 25));
assert.strictEqual(g.actions, 0);
assert.ok(!S.doAction(g, { qi: true }), 'una volta sola');

// Cambio: esce la carta, entra la riserva che non agisce in questo turno
const u = g.players[1].field[1], r = g.players[1].reserve[0];
assert.ok(S.doAction(g, { actor: u.uid, move: S.SWAP_I, target: null }));
assert.strictEqual(g.players[1].field[1], r);
assert.strictEqual(g.players[1].reserve[0], u);
assert.ok(r.acted && !S.actorOptions(g, r)[0].ok);

// fatica: dal round 8 i danni crescono del 10% a round
const f = make({ combat2: true });
f.turnNo = 2 * S.FATIGUE_ROUND - 1;
assert.strictEqual(S.fatigue(f), 1.1);
f.turnNo += 2;
assert.ok(Math.abs(S.fatigue(f) - 1.2) < 1e-9);
assert.strictEqual(S.fatigue(make({ combat2: false, })), 1);

// il computer finisce le partite e usa Cambio e Qi
let swaps = 0, qi = 0, done = 0;
for (let s = 0; s < 30; s++) {
  const c = S.createGame({ seed: s, combat2: true, armory: true, effects: true, silent: true, players });
  for (let n = 0; c.winner === null && n < 400; n++) {
    const x = S.chooseAction(c, 'normale');
    if (!x) { S.passTurn(c); continue; }
    if (x.qi) qi++; if (x.move === S.SWAP_I) swaps++;
    S.doAction(c, x);
  }
  if (c.winner !== null) done++;
}
assert.strictEqual(done, 30, 'partite senza esito');

// evoluzione: stadio 2 = PV/ATK/DEF × (1 + EVO[2].k) e 2 Punti Dojo in più; senza "ev" tutto come prima
const evo = S.createGame({ seed: 7, first: 0, gymEvents: false, synergies: false, players: [Object.assign({}, players[0], { ev: [2, 0, 0, 0] }), players[1]] });
const base = S.createGame({ seed: 7, first: 0, gymEvents: false, synergies: false, players });
const e0 = evo.players[0].field[0], b0 = base.players[0].field[0];
assert.strictEqual(e0.ev, 2);
assert.strictEqual(e0.maxHp, Math.round(b0.maxHp * (1 + S.EVO[2].k)));
assert.strictEqual(e0.baseAtk, Math.round(b0.baseAtk * (1 + S.EVO[2].k)));
assert.strictEqual(evo.players[0].field[1].maxHp, base.players[0].field[1].maxHp);
assert.strictEqual(S.teamCost(players[0].cards, [2, 0, 0, 1]), S.teamCost(players[0].cards) + 3);
assert.ok(qi > 0, 'il computer non usa mai il Qi');

// ogni coppia di elementi ha la sua tecnica
const els = Object.keys(S.ELEMENTS);
for (const a of els) for (const b of els) assert.ok(S.DUO[[a, b].sort().join('+')], `manca ${a}+${b}`);
for (const c of S.CARDS) if (c.rank === 'A') assert.ok(els.includes(S.elementOf(c.id)));

// tecnica di coppia: due Allievi (fuoco + foresta), costa l'azione di entrambi, ATK sommati, poi ricarica di squadra
const duoPlayers = [{ name: 'A', cards: ['lorenzo', 'nicole', 'katya', 'grazia'] }, { name: 'B', cards: ['andrea', 'chen', 'elia', 'katya'] }];
const mk = () => { const x = S.createGame({ seed: 5, first: 0, gymEvents: false, combat2: true, players: duoPlayers }); S.passTurn(x); S.passTurn(x); return x; };
const dg = mk(), [la, ni, ka] = dg.players[0].field, nem = dg.players[1].field[0];
const opt = S.actorOptions(dg, la).find(o => o.partner === ni.uid);
assert.strictEqual(opt.move.name, 'Fenice del Bosco');
assert.ok(opt.ok);
assert.ok(!S.actorOptions(dg, ka).some(o => o.partner), 'solo gli Allievi');
const pv = S.previewDamage(dg, la, opt.move, nem), solo = S.previewDamage(dg, la, S.BASIC, nem);
assert.ok(pv[0] > solo[1] * 1.4, `tecnica ${pv} contro attacco ${solo}`);
la.hp -= 30;
const nemHp = nem.hp;
assert.ok(S.doAction(dg, { actor: la.uid, move: opt.i, target: nem.uid }));
assert.ok(nem.hp < nemHp && la.acted && ni.acted && la.hp > la.maxHp - 30);
assert.strictEqual(dg.actions, 2);
S.passTurn(dg); S.passTurn(dg);
assert.ok(!S.actorOptions(dg, la).find(o => o.partner).ok, 'in ricarica');
for (let i = 0; i < 8; i++) S.passTurn(dg);
assert.ok(S.actorOptions(dg, la).find(o => o.partner).ok, 'ricarica finita');

// fusione: PV sommati, tutte le mosse, entra la riserva, una volta sola, K.O. = perse entrambe
const fg = mk(), [fa, fb, fc] = fg.players[0].field, res = fg.players[0].reserve[0];
const hpSum = fa.hp + fb.hp, atkMax = Math.max(fa.baseAtk, fb.baseAtk);
assert.ok(S.actorOptions(fg, fa).find(o => o.i === S.FUSE_I).ok);
assert.ok(S.targetsFor(fg, fa, S.FUSE).includes(fb));
assert.ok(S.doAction(fg, { actor: fa.uid, move: S.FUSE_I, target: fb.uid }));
assert.strictEqual(fa.fusion, 'nicole');
assert.strictEqual(fa.name, 'Loreole');
assert.strictEqual(fa.hp, hpSum);
assert.ok(fa.baseAtk > atkMax);
assert.strictEqual(S.movesOf(fa).length, 4);
assert.strictEqual(fa.cds.length, 4);
assert.ok(fg.players[0].field.includes(res) && !fg.players[0].field.includes(fb) && res.acted);
assert.strictEqual(fg.actions, 2);
assert.ok(!S.actorOptions(fg, fc).find(o => o.i === S.FUSE_I).ok, 'una fusione per partita');
S.passTurn(fg); S.passTurn(fg);
const mi = S.actorOptions(fg, fa).find(o => o.i === 2 && o.ok);
assert.ok(mi, 'la mossa del secondo si usa');
assert.ok(S.doAction(fg, { actor: fa.uid, move: 2, target: fg.players[1].field[0].uid }) && fa.cds[2] > 0);
const clonato = S.clone(fg);
assert.strictEqual(S.movesOf(clonato.players[0].field[0]).length, 4);

// il computer finisce le partite anche con tecniche e fusioni
let duos = 0, fus = 0;
for (let s = 0; s < 20; s++) {
  const c = S.createGame({ seed: s, combat2: true, armory: true, effects: true, silent: true, players: [{ name: 'A', cards: ['lorenzo', 'nicole', 'adriano', 'gatto'] }, { name: 'B', cards: ['vittorio', 'annastella', 'celeste', 'remigio'] }] });
  for (let n = 0; c.winner === null && n < 400; n++) {
    const x = S.chooseAction(c, 'normale');
    if (!x) { S.passTurn(c); continue; }
    if (x.move <= -10) duos++; if (x.move === S.FUSE_I) fus++;
    assert.ok(S.doAction(c, x), 'mossa rifiutata');
  }
  assert.ok(c.winner !== null, 'partita senza esito');
}
assert.ok(duos > 0, 'il computer non usa mai le tecniche di coppia');

// Viaggio Iperuranico copia anche dalla propria squadra e poi Luca resta fermo; Catering cura a ogni turno
{
  const c = S.createGame({ seed: 3, first: 0, gymEvents: false, players: [{ name: 'A', cards: ['luca', 'margian', 'sonia', 'arian'] }, { name: 'B', cards: ['vittorio', 'annastella', 'adriano', 'remigio'] }] });
  const [luca, margian, sonia] = c.players[0].field;
  S.passTurn(c); S.passTurn(c); // il primo turno si può solo attaccare
  const opts = S.copyOptions(c, luca);
  assert.ok(opts.some(o => o.ref.card === 'margian') && opts.some(o => o.ref.card === 'vittorio'), 'Viaggio Iperuranico: mancano mosse alleate o avversarie');
  const heal = opts.find(o => o.move.name === 'Sorriso Restaurante');
  assert.ok(S.doAction(c, { actor: luca.uid, move: 1, pick: heal.ref, target: null }));
  assert.ok(luca.st.some(s => s.type === 'stun'), 'Luca non resta fermo dopo la copia');
  assert.ok(S.doAction(c, { actor: sonia.uid, move: 0, target: null }));
  margian.hp = 100;
  S.passTurn(c); S.passTurn(c);
  assert.ok(margian.hp >= 103, 'Catering Abbestia non cura');
  assert.ok(!S.actorOptions(c, luca).some(o => o.ok && o.i >= 0), 'Luca agisce mentre studia');
}
// Mario Antoldi: l'accetta spezza la guardia, la spiegazione stordisce
{
  const c = S.createGame({ seed: 5, first: 0, gymEvents: false, players: [{ name: 'A', cards: ['antoldi', 'grazia', 'caterina', 'viola'] }, { name: 'B', cards: ['samuele', 'annastella', 'vittorio', 'remigio'] }] });
  const u = c.players[0].field[0], [t, t2] = c.players[1].field;
  t.st.push({ type: 'invuln', dur: 2, value: 0, src: 1, at: 0 }, { type: 'atkAdd', dur: 2, value: 10, src: 1, at: 0 });
  const [m1, m2] = S.CARD.antoldi.moves, hp = t.hp;
  m2.use(c, u, t);
  assert.ok(t.hp < hp, 'l\'accetta non passa la guardia');
  assert.deepStrictEqual(t.st.map(s => s.type), ['atkAdd'], 'la guardia resta in piedi o cadono altri effetti');
  m1.use(c, u, t2);
  assert.ok(t2.hp < t2.maxHp && t2.st.some(s => s.type === 'stun'));
}
// Sara Pompeo: 2 turni di stordimento e +20 ATK al colpo dopo. Silvia: in fuga schiva 3 turni avversari, non agisce, poi rientra con +5
{
  const c = S.createGame({ seed: 5, first: 0, gymEvents: false, players: [{ name: 'A', cards: ['pompeo', 'silvia', 'caterina', 'viola'] }, { name: 'B', cards: ['samuele', 'annastella', 'vittorio', 'remigio'] }] });
  const [sara, silvia] = c.players[0].field, [t, t2] = c.players[1].field;
  const [social, foto] = S.CARD.pompeo.moves, [fuga, ciana] = S.CARD.silvia.moves, stordito = f => f.st.some(s => s.type === 'stun');
  social.use(c, sara, t); foto.use(c, sara); fuga.use(c, silvia);
  ciana.use(c, silvia, t2);
  assert.ok(stordito(t2) && silvia.st.some(s => s.type === 'atkAdd' && s.value === 10));
  for (let k = 0; k < 3; k++) {
    assert.ok(!S.actorOptions(c, silvia).some(o => o.ok && o.i >= 0), 'Silvia agisce mentre scappa');
    S.passTurn(c);
    assert.strictEqual(stordito(t), k < 2, 'Social Attack: servono 2 turni fermi');
    const hp = silvia.hp; S.H.attack(c, c.players[1].field[2], silvia, {});
    assert.strictEqual(silvia.hp, hp, 'Silvia colpita in fuga');
    S.passTurn(c);
    if (!k) assert.ok(sara.st.some(s => s.type === 'atkAdd' && s.value === 20), 'la posa perfetta non arriva al turno dopo');
  }
  assert.ok(S.actorOptions(c, silvia).some(o => o.ok), 'Silvia non rientra');
  const hp = t.hp; assert.ok(S.doAction(c, { actor: silvia.uid, move: -1, target: t.uid }));
  assert.ok(t.hp < hp && !silvia.st.some(s => s.type === 'fuga'), 'il rientro non colpisce o la fuga resta');
}
// leva dello stile Chen: una prova per turno, solo a mani nude, +25% di danni; senza la prova tutto resta com'era
{
  const nuova = () => S.createGame({ seed: 9, first: 0, gymEvents: false, combat2: true, players: [{ name: 'A', cards: ['elia', 'vittorio', 'caterina', 'viola'] }, { name: 'B', cards: ['samuele', 'annastella', 'lorenzo', 'remigio'] }] });
  const colpo = (leva, arma) => { const g = nuova(), [u, v] = g.players[0].field, t = g.players[1].field[0], hp = t.hp; if (arma) u.weapon = arma; S.doAction(g, { actor: u.uid, move: -1, target: t.uid, ...(leva === undefined ? {} : { leva }) }); return { g, u, v, t, danni: hp - t.hp, seme: g.seed, scritte: g.events.filter(e => e.text === 'LEVA').length }; };
  const senza = colpo(), fuori = colpo(false), a = colpo(true), armata = colpo(true, 'jian'), jian = colpo(undefined, 'jian');
  assert.ok(Math.abs(a.danni / senza.danni - 1.25) < 0.05 && a.scritte === 1, `leva: ${a.danni} contro ${senza.danni}`);
  assert.ok(fuori.danni === senza.danni && !fuori.scritte && a.seme === senza.seme, 'mancata = attacco normale, e il caso non si sposta');
  assert.ok(armata.danni === jian.danni && !armata.scritte, 'con le armi niente leva');
  assert.ok(S.levaPronta(senza.g, senza.v) && !S.levaPronta(fuori.g, fuori.v) && !S.levaPronta(a.g, a.v), 'una prova per turno, riuscita o no');
  const hp = a.t.hp; a.g.events = []; S.doAction(a.g, { actor: a.v.uid, move: -1, target: a.t.uid, leva: true }); assert.ok(a.t.hp < hp && !a.g.events.some(e => e.text === 'LEVA'), 'seconda leva nello stesso turno');
  assert.ok(a.g.turn === 1 && S.levaPronta(a.g, a.t), 'al turno dopo si riprova');
}
console.log(`ok · in 30 partite il computer ha usato il Qi ${qi} volte e il Cambio ${swaps}; in 20 partite di Allievi ${duos} tecniche e ${fus} fusioni`);
