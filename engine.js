/* STONE TEMPLE TAO — Il Torneo delle Carte
 * Motore di gioco: carte, regole, effetti e intelligenza artificiale.
 * Funziona sia nel browser (window.STT) sia in Node (require) per le simulazioni di bilanciamento.
 */
(function (root) {
  'use strict';

  // Costante della formula dei danni: danni = ATK × K / (K + DEF)
  // DEF 0 → danno pieno, DEF 50 → metà, DEF 100 → un terzo.
  const K = 50;
  const TEAM_SIZE = 4;       // 3 in campo + 1 riserva
  const FIELD_SIZE = 3;
  const BUDGET = 10;         // Punti Dojo per squadra
  const CONFUSE_CHANCE = 0.35;
  const FIRST_TURN_ACTIONS = 2; // chi inizia, al primo turno, agisce con due sole carte
  // combattimento 2 (solo partite con opts.combat2: le vecchie e i replay restano identici)
  const FATIGUE_ROUND = 8;   // dal round 8 la fatica: +10% di danni a round, cumulativo
  const COMBO = 1.15;        // secondo colpo sullo stesso bersaglio nello stesso turno, da un'altra carta
  const LEVA = 1.25;         // leva dello stile Chen: attacco base a mani nude riuscito a tempo, una prova per turno
  const QI_RATE = 0.3;       // Qi guadagnato per ogni PV perso dalla squadra
  const QI_MAX = 100;

  const RANKS = { A: 'Allievo', I: 'Istruttore', M: 'Maestro', L: 'Leggenda' };
  // Maestri e Leggende contano entrambi come "Maestri" per mosse e sinergie
  const isMaster = f => f.rank === 'M' || f.rank === 'L';

  // ---------------------------------------------------------------- RNG
  function rand(g) {
    // mulberry32, stato salvato nella partita così i cloni restano coerenti
    let t = (g.seed = (g.seed + 0x6D2B79F5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  // ---------------------------------------------------------------- CARTE
  // target: enemy | enemies | self | ally | allies | any | none
  // cd = turni di ricarica dopo l'uso. once = una volta per partita.
  const CARDS = [
    {
      id: 'andrea', name: 'Andrea', rank: 'M', cost: 4, hp: 145, atk: 90, def: 75, hpFix: 205,
      orig: { atk: 120, def: 95 },
      moves: [
        { name: 'Calma Sovrastante', target: 'allies', cd: 4,
          desc: 'Annulla stordimento e ogni malus su tutta la sua squadra. Gli alleati non possono essere storditi per 2 turni.',
          use(g, u) {
            for (const f of team(g, u.owner)) { cleanse(g, f); addStatus(g, f, u, 'stunGuard', 2); }
            log(g, `${nm(u)} infonde calma a tutta la squadra.`);
          } },
        { name: 'Rimprovero Costruttivo', target: 'enemy', cd: 3,
          desc: 'Assorbe la DEF dell\'avversario (fino a 25): il bersaglio perde quei punti DEF e Andrea li somma al suo ATK per il turno successivo.',
          use(g, u, t) {
            const x = Math.max(0, Math.min(25, Math.round(effDef(g, t))));
            addStatus(g, t, u, 'defAdd', 1, -x);
            addStatus(g, u, u, 'atkAdd', 1, x, true);
            log(g, `${nm(u)} assorbe ${x} DEF da ${nm(t)}!`);
          } },
      ],
    },
    {
      id: 'chen', name: 'Chen Delang', rank: 'M', cost: 4, hp: 155, atk: 80, def: 70,
      orig: { atk: 100, def: 100 },
      moves: [
        { name: 'Spallata del Prodigio', target: 'enemy', cd: 2, pierce: true, hit: {},
          desc: 'Attacco che apre un varco: ignora invulnerabilità, schivate e contrattacchi. 1 su 3: parte la musica dei Prodigy e i danni raddoppiano!',
          use(g, u, t) {
            let mul = 1;
            if (rand(g) < 1 / 3) { mul = 2; log(g, '🎵 Parte la musica dei Prodigy! Danni raddoppiati!'); }
            attack(g, u, t, { mul, pierce: true });
          } },
        { name: 'Addestramento Anticinese', target: 'self', cd: 3,
          desc: 'Raddoppia i punti attacco per il prossimo attacco (entro il turno successivo).',
          use(g, u) { addStatus(g, u, u, 'nextAtkMul', 1, 2, true); log(g, `${nm(u)} si concentra: il prossimo attacco farà il doppio!`); } },
      ],
    },
    {
      id: 'elia', name: 'Elia Moretton', rank: 'M', cost: 4, hp: 140, atk: 85, def: 75,
      orig: { atk: 105, def: 95 },
      moves: [
        { name: 'Perfezionismo Compulsivo', target: 'enemy', cd: 4,
          desc: 'Fa notare gli errori di tecnica: l\'avversario perde il 30% del suo ATK per 2 turni.',
          use(g, u, t) { addStatus(g, t, u, 'atkMul', 2, 0.7); log(g, `${nm(t)} dubita di sé: ATK -30%!`); } },
        { name: 'Disallineamento Temporale', target: 'self', once: true, nocopy: true,
          desc: 'Una volta per partita: dimentica gli attacchi subiti. Recupera 30 PV, annulla i malus e ottiene +10 ATK permanenti; da ora il suo ATK non può più essere ridotto.',
          use(g, u) {
            cleanse(g, u); heal(g, u, 30); u.forget = true;
            addStatus(g, u, u, 'atkAdd', 99, 10, true, true);
            log(g, `${nm(u)} ha dimenticato tutto... anche le valigie. Forza massima!`);
          } },
      ],
    },
    {
      id: 'katya', name: 'Katya', rank: 'M', cost: 3, hp: 140, atk: 65, def: 70,
      orig: { atk: 60, def: 80 },
      moves: [
        { name: 'Firma Urgente', target: 'enemies', cd: 3,
          desc: 'Blocca le tecniche avversarie: per 1 turno nessun avversario può usare mosse speciali.',
          use(g, u) { for (const f of enemies(g, u.owner)) addStatus(g, f, u, 'block', 1); log(g, `${nm(u)} fa firmare un modulo urgente: tecniche avversarie bloccate!`); } },
        { name: 'Annotazione Omnidirezionale', target: 'enemy', cd: 2, pierce: true, whileStunned: true, hit: { flat: 10 },
          desc: 'Colpisce con precisione qualsiasi avversario (+10 danni): ignora schivate e invulnerabilità. Si può usare anche se Katya è stordita.',
          use(g, u, t) { attack(g, u, t, { pierce: true, flat: 10 }); } },
      ],
    },
    {
      id: 'chicca', name: 'Chicca Fossa', rank: 'M', cost: 3, hp: 140, atk: 65, def: 60, hpFix: 190, // hpFix: PV decisi a mano (qui sotto Samuele)
      orig: { atk: 70, def: 60 },
      moves: [
        { name: 'Blocco Telematico', target: 'enemy', cd: 4, hit: { defMul: 0.5 },
          desc: 'Rallenta l\'avversario (ATK −25% per 2 turni) e lo colpisce con la sua difesa dimezzata.',
          use(g, u, t) { attack(g, u, t, { defMul: 0.5 }); addStatus(g, t, u, 'atkMul', 2, 0.75); } },
        { name: 'Ventaglio Perforante', target: 'enemy', cd: 2, hit: { flat: 5 },
          desc: 'Finge di avere caldo e attacca con il ventaglio: +5 danni extra.',
          use(g, u, t) { attack(g, u, t, { flat: 5 }); } },
      ],
    },
    {
      id: 'samuele', name: 'Samuele Contessa', rank: 'I', cost: 4, hp: 165, atk: 90, def: 70,
      orig: { atk: 100, def: 90 },
      moves: [
        { name: 'Videopatia', target: 'enemy', cd: 3,
          desc: 'Chi entra nell\'obiettivo subisce ansia da prestazione: ATK e DEF −50% per 2 turni.',
          use(g, u, t) { addStatus(g, t, u, 'atkMul', 2, 0.5); addStatus(g, t, u, 'defMul', 2, 0.5); log(g, `📸 ${nm(t)} ha l'ansia da prestazione!`); } },
        { name: 'Gomiti di Ferro', target: 'self', cd: 4,
          desc: 'Invulnerabile per 1 turno e +10 ATK per ogni carta Maestro in campo (per 2 turni).',
          use(g, u) {
            const m = field(g).filter(isMaster).length;
            addStatus(g, u, u, 'invuln', 1, 0, true);
            if (m) addStatus(g, u, u, 'atkAdd', 2, 10 * m, true);
            log(g, `${nm(u)} alza i gomiti di ferro: invulnerabile${m ? ` e +${10 * m} ATK` : ''}!`);
          } },
      ],
    },
    {
      id: 'niccolo', name: 'Niccolò Cividini', rank: 'I', cost: 3, hp: 140, atk: 70, def: 65,
      orig: { atk: 70, def: 65 },
      moves: [
        { name: 'Terza Persona Colloquiale', target: 'enemy', cd: 4,
          desc: 'Stordisce il nemico dandogli del "Lei" per 2 turni.',
          use(g, u, t) { stun(g, t, u, 2); } },
        { name: 'Mutandone Dirompente', target: 'self', cd: 3,
          desc: 'Indossa la divisa da Sumo: +20 ATK e +20 DEF per 3 turni.',
          use(g, u) { addStatus(g, u, u, 'atkAdd', 3, 20, true); addStatus(g, u, u, 'defAdd', 3, 20, true); log(g, `${nm(u)} indossa il mutandone da Sumo!`); } },
      ],
    },
    {
      id: 'strahinja', name: 'Strahinja Crnic', rank: 'I', cost: 3, hp: 140, atk: 80, def: 70,
      orig: { atk: 80, def: 50 },
      moves: [
        { name: 'Dolori Omnidirezionali', target: 'enemies', cd: 4,
          desc: 'Dolori che nessuno nota: ogni avversario in campo subisce 5 danni per 3 turni (ignorano la difesa).',
          use(g, u) { for (const f of enemies(g, u.owner)) addStatus(g, f, u, 'dot', 3, 5); log(g, `${nm(u)} semina dolori omnidirezionali...`); } },
        { name: 'Organizzazione Confusionaria', target: 'enemy', cd: 4, hit: {},
          desc: 'Attacca e confonde l\'avversario per 1 turno (può colpirsi per sbaglio).',
          use(g, u, t) { attack(g, u, t); confuse(g, t, u, 1); } },
      ],
    },
    {
      id: 'federica', name: 'Federica Siciliano', rank: 'I', cost: 3, hp: 140, atk: 65, def: 55,
      orig: { atk: 50, def: 50 },
      moves: [
        { name: 'Dominio dell\'Infante', target: 'enemies', cd: 3, pierce: true, hit: { mul: 0.5 },
          desc: 'Evoca bambini non-morti che attaccano tutti gli avversari da ogni direzione: impossibile schivare, ma l\'attacco è dimezzato.',
          use(g, u) { for (const f of enemies(g, u.owner)) attack(g, u, f, { mul: 0.5, pierce: true }); } },
        { name: 'Siculazione Distorta', target: 'enemy', cd: 4, hit: { flat: 15 },
          desc: 'Stordisce il nemico con frasi incomprensibili (1 turno) e attacca con +15 danni.',
          use(g, u, t) { attack(g, u, t, { flat: 15 }); stun(g, t, u, 1); } },
      ],
    },
    {
      id: 'lorenzo', name: 'Lorenzo Pattaro', rank: 'A', cost: 2, hp: 140, atk: 65, def: 55,
      orig: { atk: 90, def: 80 },
      moves: [
        { name: 'Berserker dell\'Ingiustizia', target: 'self', cd: 3,
          desc: 'Ottiene +20 ATK per 2 turni.',
          use(g, u) { addStatus(g, u, u, 'atkAdd', 2, 20, true); log(g, `${nm(u)} entra in modalità Berserker!`); } },
        { name: 'Risposta Scazzata', target: 'none', cd: 5, offensive: true,
          desc: 'Stordisce per 1 turno TUTTE le altre carte in campo, anche le sue (Istruttori e Maestri per 2 turni).',
          use(g, u) {
            log(g, `${nm(u)}: "...e quindi?" 🙄`);
            for (const f of field(g)) if (f !== u) stun(g, f, u, f.rank !== 'A' ? 2 : 1);
          } },
      ],
    },
    {
      id: 'annastella', name: 'Annastella Bettiol', rank: 'A', cost: 2, hp: 140, atk: 60, def: 50,
      orig: { atk: 40, def: 50 },
      moves: [
        { name: 'Che Voglia di Vivere', target: 'any', cd: 2,
          desc: 'Toglie 40 punti DEF a qualsiasi carta in campo (anche a sé stessa) per 2 turni.',
          use(g, u, t) { addStatus(g, t, u, 'defAdd', 2, -40); log(g, `${nm(t)} perde 40 DEF. Che voglia di vivere...`); } },
        { name: 'Spaccaossa', target: 'enemy', cd: 3, hit: {},
          desc: 'Colpisce e toglie 30 punti ATK alla carta bersagliata per 2 turni.',
          use(g, u, t) { attack(g, u, t); addStatus(g, t, u, 'atkAdd', 2, -30); } },
      ],
    },
    {
      id: 'vittorio', name: 'Vittorio Buosi', rank: 'A', cost: 2, hp: 100, atk: 40, def: 35,
      orig: { atk: 50, def: 30 },
      moves: [
        { name: 'Depressione Istantanea', target: 'enemy', cd: 4, hit: { ignoreDef: true },
          desc: 'Azzera i punti difesa dell\'avversario per 1 turno (usabile una volta ogni 5 turni) e lo colpisce.',
          use(g, u, t) { addStatus(g, t, u, 'defZero', 1); attack(g, u, t); } },
        { name: 'Sparizione Ultragenitoriale', target: 'self', cd: 5, free: true, whileStunned: true, nocopy: true,
          desc: 'In qualsiasi momento, senza usare il turno: torna in riserva (perdendo ogni effetto) e la riserva entra al suo posto. Se non c\'è riserva, sparisce e non può essere bersagliato per 1 turno.',
          use(g, u) {
            const p = g.players[u.owner];
            if (p.reserve.length) {
              const r = p.reserve.shift();
              clearAll(u);
              const i = p.field.indexOf(u);
              p.field[i] = r; p.reserve.push(u);
              r.acted = u.acted; // la riserva agisce solo se Vittorio non aveva ancora agito
              log(g, `${nm(u)} sparisce senza che nessuno se ne accorga... entra ${nm(r)}!`);
              ev(g, { type: 'enter', uid: r.uid });
            } else {
              addStatus(g, u, u, 'hidden', 1, 0, true);
              log(g, `${nm(u)} sparisce: nessuno sa dove sia!`);
            }
          } },
      ],
    },
    {
      id: 'grazia', name: 'Grazia Lecci', rank: 'A', cost: 2, hp: 120, atk: 55, def: 45,
      orig: { atk: 40, def: 45 },
      moves: [
        { name: 'Peluche Ipercoccoloso', target: 'enemy', cd: 4, hit: { defMul: 0.5 },
          desc: 'L\'avversario si innamora del peluche: lo colpisce con la sua DEF dimezzata e lo stordisce per 1 turno.',
          use(g, u, t) { attack(g, u, t, { defMul: 0.5 }); stun(g, t, u, 1); } },
        { name: 'Pubblicità Fotogenica', target: 'enemy', cd: 1, hit: { flat: 10 },
          desc: 'Si mostra innocua per poi sferrare l\'attacco con 10 punti extra.',
          use(g, u, t) { attack(g, u, t, { flat: 10 }); } },
      ],
    },
    {
      id: 'celeste', name: 'Celeste Brugnera', rank: 'A', cost: 2, hp: 140, atk: 60, def: 55,
      orig: { atk: 30, def: 30 },
      moves: [
        { name: 'Chioma Rinata', target: 'anyOther', once: true, nocopy: true,
          desc: 'Una volta per partita: cambia aspetto trasformandosi in un\'altra carta in campo (ne copia ATK, DEF, grado e mosse; mantiene i suoi PV e ne recupera 40).',
          use(g, u, t) {
            const c = cardOf(t);
            u.form = c.id; u.baseAtk = c.atk; u.baseDef = c.def; u.rank = c.rank;
            u.cds = [1, 1]; u.used = {};
            heal(g, u, 40);
            log(g, `${nm(u)} cambia aspetto e diventa ${c.name}!`);
            ev(g, { type: 'transform', uid: u.uid });
          } },
        { name: 'Presenza Eterea', passive: true, cd: 4,
          desc: 'Passiva: schiva automaticamente il primo attacco subito, poi si ricarica per 4 turni.' },
      ],
    },
    {
      id: 'caterina', name: 'Caterina Fighera', rank: 'A', cost: 1, hp: 125, atk: 45, def: 35,
      orig: { atk: 35, def: 35 },
      moves: [
        { name: 'Incazzatura Interstellare', target: 'self', cd: 3,
          desc: 'Per 2 turni moltiplica ×2 tutti i danni che infligge… ma anche quelli che subisce.',
          use(g, u) { addStatus(g, u, u, 'dmgOut', 2, 2, true); addStatus(g, u, u, 'dmgIn', 2, 2, true); log(g, `${nm(u)} è incazzata a livello interstellare! 💥`); } },
        { name: 'Intenditrice Seriale', target: 'none', once: true, nocopy: true, needsReserve: true,
          desc: 'Una volta per partita: mette subito in tavola la carta di riserva (la squadra avrà 4 carte in campo).',
          use(g, u) {
            const p = g.players[u.owner];
            const r = p.reserve.shift();
            p.field.push(r);
            log(g, `${nm(u)} chiama in tavola ${nm(r)}!`);
            ev(g, { type: 'enter', uid: r.uid });
          } },
      ],
    },
    {
      id: 'christian', name: 'Christian Checchin', rank: 'A', cost: 2, hp: 115, atk: 50, def: 50,
      orig: { atk: 40, def: 50 },
      moves: [
        { name: 'Apprendimento Fulmineo', target: 'copy', cd: 4, nocopy: true,
          desc: 'Copia e usa subito una mossa speciale di un avversario in campo.',
          use() {} },
        { name: 'T-shirt Magistrali', target: 'unfaced', cd: 3, hit: {},
          desc: 'Paralizza per 1 turno un avversario che non ha mai affrontato (mai colpito né subito colpi da lui) e lo colpisce.',
          use(g, u, t) { attack(g, u, t); stun(g, t, u, 1, 'paralizzato'); } },
      ],
    },
    {
      id: 'viola', name: 'Viola Donadi', rank: 'A', cost: 2, hp: 125, atk: 50, def: 50,
      orig: { atk: 40, def: 50 },
      moves: [
        { name: 'Volto Marmoreo', target: 'self', cd: 3,
          desc: 'Annulla qualsiasi effetto ricevuto e diventa immune agli effetti per 2 turni. Recupera 20 PV.',
          use(g, u) { cleanse(g, u); heal(g, u, 20); addStatus(g, u, u, 'immune', 2, 0, true); log(g, `${nm(u)} assume un volto di marmo.`); } },
        { name: 'Canto Apocalittico', target: 'enemy', cd: 4,
          desc: 'Stordisce l\'avversario (1 turno) e gli fa autoinfliggere il suo stesso attacco.',
          use(g, u, t) {
            log(g, `🎤 ${nm(u)} intona il Canto Apocalittico!`);
            selfHit(g, t, 1);
            stun(g, t, u, 1);
          } },
      ],
    },
    {
      id: 'alessandro', name: 'Alessandro Rizzo', rank: 'A', cost: 2, hp: 140, atk: 65, def: 35,
      orig: { atk: 60, def: 30 },
      moves: [
        { name: 'Sudorazione Esplosiva', target: 'enemy', cd: 2, hit: {},
          desc: 'Attacca e applica bruciore anale al tocco: 12 danni per 3 turni (ignorano la difesa).',
          use(g, u, t) { attack(g, u, t); addStatus(g, t, u, 'dot', 3, 12); } },
        { name: 'Piedi Lanosi', target: 'self', cd: 4,
          desc: 'Aumenta la difesa del 300% per 2 turni.',
          use(g, u) { addStatus(g, u, u, 'defMul', 2, 4, true); log(g, `${nm(u)} sfodera i piedi lanosi: DEF +300%!`); } },
      ],
    },
    {
      id: 'adriano', name: 'Adriano Rossetto', rank: 'A', cost: 2, hp: 140, atk: 50, def: 55,
      orig: { atk: 30, def: 90 },
      moves: [
        { name: 'Vibrazione Ineluttabile', passive: true,
          desc: 'Passiva: nessun effetto negativo può essergli applicato. Quando attacca, la protezione svanisce per un turno.' },
        { name: 'Ballo Dirompente', target: 'none', cd: 3, offensive: true,
          desc: 'Interrompe tutti gli effetti (positivi e negativi) di tutte le altre carte in campo, poi colpisce un avversario a caso.',
          use(g, u) {
            for (const f of field(g)) if (f !== u) clearAll(f);
            log(g, `${nm(u)} si lancia in un ballo dirompente: tutti gli effetti svaniscono!`);
            const es = enemies(g, u.owner);
            if (es.length) attack(g, u, es[Math.floor(rand(g) * es.length)]);
          } },
      ],
    },
    // ---------------------------------------------------------------- carte aggiunte il 29 settembre
    {
      id: 'signorello', name: 'Lorenzo Signorello', rank: 'I', cost: 3, hp: 145, atk: 80, def: 65,
      orig: { atk: 100, def: 90 },
      moves: [
        { name: 'Sussurro Eterno', target: 'enemies', cd: 4, hit: { mul: 0.45 },
          desc: 'Parla a ogni manifestazione dell\'esistenza ed evoca eserciti: tutti gli avversari subiscono un attacco al 45% della sua forza.',
          use(g, u) { log(g, `${nm(u)} sussurra all'esistenza: arrivano gli eserciti!`); for (const f of enemies(g, u.owner)) attack(g, u, f, { mul: 0.45 }); } },
        { name: 'Demassazione Fecale', target: 'self', cd: 3,
          desc: 'Riduce la sua massa per diventare velocissimo: +10 ATK e +10 DEF per 2 turni e schiva il prossimo attacco.',
          use(g, u) { addStatus(g, u, u, 'atkAdd', 2, 10, true); addStatus(g, u, u, 'defAdd', 2, 10, true); addStatus(g, u, u, 'evade', 1, 0, true); log(g, `${nm(u)} si alleggerisce… e diventa velocissimo! 💨`); } },
      ],
    },
    {
      id: 'remigio', name: 'Remigio Spinazzè', rank: 'A', cost: 2, hp: 140, atk: 65, def: 55,
      orig: { atk: 70, def: 70 },
      moves: [
        { name: 'Potenziamento Tysoniano', target: 'self', cd: 2, maxUses: 3,
          desc: 'Aumenta l\'attacco di 10 punti per il resto della partita (fino a 3 volte).',
          use(g, u) { addStatus(g, u, u, 'atkAdd', 99, 10, true, true); log(g, `🥊 ${nm(u)} si potenzia: +10 ATK!`); } },
        { name: 'Manutenzione Post-Apocalittica', target: 'allies', cd: 4,
          desc: 'Cura tutta la squadra in campo di 20 PV.',
          use(g, u) { for (const f of team(g, u.owner)) heal(g, f, 20); log(g, `🔧 ${nm(u)} rimette in sesto la squadra.`); } },
      ],
    },
    {
      id: 'nicole', name: 'Nicole Fava', rank: 'A', cost: 1, hp: 130, atk: 30, def: 35,
      orig: { atk: 30, def: 35 },
      moves: [
        { name: 'Cameraman Improvvisato', target: 'enemy', cd: 4,
          desc: 'Cattura l\'istante perfetto: prende fino a 15 punti DEF dell\'avversario e li aggiunge ai suoi per 2 turni; il suo prossimo attacco fa il 25% in più.',
          use(g, u, t) {
            const x = Math.max(0, Math.min(15, Math.round(effDef(g, t))));
            addStatus(g, t, u, 'defAdd', 2, -x);
            addStatus(g, u, u, 'defAdd', 2, x, true);
            addStatus(g, u, u, 'nextAtkMul', 2, 1.25, true);
            log(g, `🎥 ${nm(u)} cattura l'istante: prende ${x} DEF a ${nm(t)}!`);
          } },
        { name: 'Gentilezza Ultrapremurosa', target: 'allies', cd: 5,
          desc: 'Il tocco magico della cura: +5 ATK e +5 DEF a ogni membro della squadra in campo per 2 turni, e 10 PV di cura.',
          use(g, u) { for (const f of team(g, u.owner)) { addStatus(g, f, u, 'atkAdd', 2, 5, true); addStatus(g, f, u, 'defAdd', 2, 5, true); heal(g, f, 10); } log(g, `🥰 ${nm(u)} coccola tutta la squadra.`); } },
      ],
    },
    {
      id: 'annalisa', name: 'Annalisa Brino', rank: 'A', cost: 1, hp: 140, atk: 35, def: 50,
      orig: { atk: 20, def: 50 },
      moves: [
        { name: 'Saluto Caritatevole', target: 'enemies', cd: 3,
          desc: 'Abbassa di 15 i punti difesa di tutti gli avversari per 2 turni.',
          use(g, u) { for (const f of enemies(g, u.owner)) addStatus(g, f, u, 'defAdd', 2, -15); log(g, `🙏 ${nm(u)} saluta tutti con grande carità.`); } },
        { name: 'Ribaltamento Psicosomatico', target: 'enemy', cd: 4,
          desc: 'Inverte i punti ATK e DEF dell\'avversario per 2 turni.',
          use(g, u, t) { if (addStatus(g, t, u, 'swap', 2)) { log(g, `🔄 ${nm(t)} si ritrova con ATK e DEF invertiti!`); ev(g, { type: 'status', uid: t.uid, text: 'INVERTITO' }); } } },
      ],
    },
    // ---------------------------------------------------------------- carte aggiunte il 15 ottobre
    {
      // story: si trova solo nella Grotta dei Sussurri (Modalità Storia), non esce dalle vittorie a caso
      id: 'liming', name: 'Liming Yue', rank: 'M', cost: 4, hp: 145, atk: 75, def: 70, story: true,
      orig: { atk: 100, def: 100 },
      moves: [
        // voice: chi la usa dal telefono deve gridarla al microfono (ui.js); a.formula = il grido riuscito
        { name: 'Onomotopia Disastrosa', target: 'enemy', cd: 3, hit: { flat: 10 }, voice: true, formula: 'Shuaaa Iiii Paaa',
          desc: 'Grida «Shuaaa!», «Iiii!» o «Paaa!» (al microfono, se la usi tu): per la sorpresa stordisce l\'avversario per 1 turno e lo colpisce con 10 danni in più. Se il grido non riesce, colpisce e basta.',
          use(g, u, t, a) {
            const ok = !a || a.formula === undefined ? rand(g) < 0.6 : !!a.formula;
            if (ok) {
              const WORD = { shuaa: 'SHUAAA', tinn: 'IIII', paaa: 'PAAA', tin: 'TIN' };
              const word = WORD[a.formula] || (typeof a.formula === 'string' ? a.formula.toUpperCase() : ['SHUAAA', 'IIII', 'PAAA'][g.turnNo % 3]);
              log(g, `🗣️ «${word}!» ${nm(t)} sobbalza per la sorpresa!`);
              attack(g, u, t, { flat: 10 });
              stun(g, t, u, 1);
              // «Tin!», il grido raro (solo dal telefono): potenziamento in più
              if (a.formula === 'tin' && addStatus(g, u, u, 'atkAdd', 2, 20, true)) log(g, `🧠 Caduta della Pineale! ${nm(u)}: ATK +20 per 2 turni.`);
            } else {
              log(g, `${nm(u)} si schiarisce la voce... niente sorpresa.`);
              attack(g, u, t);
            }
          } },
        { name: 'Vestiario Smemorato', target: 'enemies', cd: 3,
          desc: 'Ruba le mutande a tutti gli avversari, che dalla vergogna abbassano la guardia: DEF −15 per 3 turni.',
          use(g, u) { for (const f of enemies(g, u.owner)) addStatus(g, f, u, 'defAdd', 3, -15); log(g, `🩲 ${nm(u)} ha rubato le mutande a tutti! Che vergogna...`); } },
      ],
    },
    {
      id: 'gatto', name: 'Gatto Dorato', rank: 'A', cost: 2, hp: 125, atk: 45, def: 35,
      orig: { atk: 10, def: 0 },
      moves: [
        { name: 'Zampata Perpetua', target: 'enemy', cd: 3, hit: {},
          desc: 'Graffia e lascia un graffio che non guarisce più: l\'avversario perde 1 PV al turno, poi 2, poi 3… per sempre (fino a 10 a turno). Nemmeno il tè lo toglie.',
          use(g, u, t) {
            attack(g, u, t);
            if (t.hp > 0 && addStatus(g, t, u, 'dot', 99, 1, false, true)) { t.st[t.st.length - 1].grow = 1; log(g, `🐾 ${nm(t)} ha un graffio perpetuo!`); }
          } },
        { name: 'Presenza Ammazzatempo', target: 'enemies', once: true,
          desc: 'Una volta per partita: si mette in posa e saluta con la zampa. Gli avversari restano a guardarlo e perdono un turno (stordimento di 1 turno a tutti).',
          use(g, u) { log(g, `🐱 ${nm(u)} saluta con la zampa... tutti si fermano a guardarlo!`); for (const f of enemies(g, u.owner)) stun(g, f, u, 1); } },
      ],
    },
    {
      id: 'giulia', name: 'Giulia Gagno', rank: 'A', cost: 2, hp: 140, atk: 60, def: 45,
      orig: { atk: 30, def: 10 },
      moves: [
        { name: 'Squartatrice di Anime', target: 'enemy', cd: 3, hit: {},
          desc: 'Colpisce e squarta l\'anima dell\'avversario: per 3 turni perde altri PV che ignorano la difesa, tanti più quanto è basso il suo grado (Allievo 15, Istruttore 10, Maestro e Leggenda 6 a turno).',
          use(g, u, t) {
            attack(g, u, t);
            const n = t.rank === 'A' ? 15 : t.rank === 'I' ? 10 : 6;
            if (t.hp > 0 && addStatus(g, t, u, 'dot', 3, n)) log(g, `🔪 ${nm(u)} squarta l'anima di ${nm(t)}: −${n} PV a turno!`);
          } },
        { name: 'Pucciosità Illusoria', target: 'enemy', cd: 2,
          desc: 'Fa la faccina tenera: l\'avversario abbassa la guardia (DEF −20 per 2 turni) e intanto lei si carica (+10 ATK per 3 turni).',
          use(g, u, t) { addStatus(g, t, u, 'defAdd', 2, -20); addStatus(g, u, u, 'atkAdd', 3, 10, true); log(g, `🥺 ${nm(u)} fa la faccina tenera: ${nm(t)} abbassa la guardia!`); } },
      ],
    },
    {
      id: 'ruben', name: 'Ruben Rossi', rank: 'A', cost: 2, hp: 140, atk: 55, def: 50,
      orig: { atk: 30, def: 40 },
      moves: [
        { name: 'Massaggio Illusorio', target: 'enemy', cd: 2, pierce: true, hit: { flat: 15 },
          desc: 'Si avvicina proponendo un massaggio tuina, ma ne approfitta e attacca a sorpresa con 15 danni in più: impossibile schivarlo.',
          use(g, u, t) { log(g, `💆 ${nm(u)} propone un massaggio tuina a ${nm(t)}...`); attack(g, u, t, { flat: 15, pierce: true }); } },
        { name: 'Istinto Meridiano', target: 'self', cd: 3,
          desc: 'Colpisce solo gli agopunti avversari: +10 ATK e +10 DEF per 3 turni.',
          use(g, u) { addStatus(g, u, u, 'atkAdd', 3, 10, true); addStatus(g, u, u, 'defAdd', 3, 10, true); log(g, `🪡 ${nm(u)} trova i meridiani: +10 ATK e +10 DEF!`); } },
      ],
    },
    {
      id: 'simone', name: 'Simone Squizzato', rank: 'A', cost: 2, hp: 140, atk: 60, def: 55,
      orig: { atk: 55, def: 45 },
      moves: [
        { name: 'Tuta Immanente', target: 'self', cd: 4,
          desc: 'Il Qi accumulato in anni di pratica con la stessa tuta: +50 DEF per 2 turni.',
          use(g, u) { addStatus(g, u, u, 'defAdd', 2, 50, true); log(g, `🥋 ${nm(u)} indossa la tuta di sempre: +50 DEF!`); } },
        { name: 'Giovinezza Apparente', target: 'enemies', cd: 2,
          desc: 'Sembra così giovane che gli avversari si sentono in svantaggio: tutti −20 ATK per 2 turni.',
          use(g, u) { for (const f of enemies(g, u.owner)) addStatus(g, f, u, 'atkAdd', 2, -20); log(g, `😎 ${nm(u)} sfoggia la sua giovinezza: gli avversari si sentono vecchi!`); } },
      ],
    },
    {
      id: 'roberto', name: 'Roberto Morini', rank: 'I', cost: 3, hp: 140, atk: 65, def: 55,
      orig: { atk: 60, def: 50 },
      moves: [
        { name: 'Accento Inclusivo', target: 'enemy', cd: 2, hit: { mul: 1.25 },
          desc: 'Si fa amico dell\'avversario per poi dargli una pacca sulla spalla troppo forte: attacco con il 25% di forza in più.',
          use(g, u, t) { log(g, `🤝 ${nm(u)} fa amicizia con ${nm(t)}... pacca sulla spalla!`); attack(g, u, t, { mul: 1.25 }); } },
        // copyMul: la mossa copiata va con il 75% dell'ATK (doAction)
        { name: 'Forma con VR', target: 'copy', cd: 4, nocopy: true, copyMul: 0.75,
          desc: 'Studia le mosse avversarie con un\'analisi statistica in realtà virtuale: copia e usa subito una mossa speciale di un avversario in campo, ma con il 75% della forza.',
          use() {} },
      ],
    },
    {
      id: 'margherita', name: 'Margherita Carli', rank: 'A', cost: 2, hp: 135, atk: 50, def: 50,
      orig: { atk: 20, def: 40 },
      moves: [
        { name: 'Parlantina Competente', target: 'enemy', cd: 4, hit: {},
          desc: 'Stordisce il nemico con una serie di nozioni super utili (1 turno) mentre lo colpisce.',
          use(g, u, t) { log(g, `📚 ${nm(u)} spiega a ${nm(t)} tantissime nozioni utilissime...`); attack(g, u, t); stun(g, t, u, 1); } },
        { name: 'Discernimento Occulto', target: 'enemy', cd: 3, pierce: true, hit: { atkAdd: 20 },
          desc: 'Attacca senza che il nemico se ne accorga, con 20 ATK in più (nessuno capisce perché): non si può schivare.',
          use(g, u, t) { log(g, `🔮 Nessuno capisce come, ma ${nm(u)} ha già colpito!`); attack(g, u, t, { atkAdd: 20, pierce: true }); } },
      ],
    },
    {
      id: 'raffaele', name: 'Raffaele Gatto', rank: 'A', cost: 2, hp: 130, atk: 55, def: 45,
      orig: { atk: 50, def: 40 },
      moves: [
        { name: 'Distrazione Kundalinica', target: 'enemy', cd: 2, hit: { flat: 10 },
          desc: 'Sfrutta un momento di distrazione mostrando foto provocanti e attacca con 10 danni in più.',
          use(g, u, t) { log(g, `📸 ${nm(u)} mostra il telefono a ${nm(t)}... che si distrae!`); attack(g, u, t, { flat: 10 }); } },
        { name: 'Battuta Interrompente', target: 'enemy', cd: 4, hit: {},
          desc: 'Di contropiede attacca e ruba un turno al nemico (stordito per 1 turno).',
          use(g, u, t) { log(g, `💬 ${nm(u)} interrompe ${nm(t)} con una battuta!`); attack(g, u, t); stun(g, t, u, 1); } },
      ],
    },
    {
      id: 'luca', name: 'Luca Vellardi', rank: 'A', cost: 2, hp: 140, atk: 55, def: 55,
      orig: { atk: 40, def: 45 },
      moves: [
        { name: 'Ascensione Divina', target: 'self', cd: 3,
          desc: 'Potenzia l\'aura: +10 ATK e +10 DEF per 3 turni.',
          use(g, u) { addStatus(g, u, u, 'atkAdd', 3, 10, true); addStatus(g, u, u, 'defAdd', 3, 10, true); log(g, `😇 L'aura di ${nm(u)} si accende: +10 ATK e +10 DEF!`); } },
        // copyAllies: si copia anche dalla propria squadra; selfStun: dopo resta fermo a studiare (doAction)
        { name: 'Viaggio Iperuranico', target: 'copy', cd: 4, nocopy: true, copyAllies: true, selfStun: 1,
          desc: 'Si prende 2 turni per imparare una mossa a scelta degli avversari o della propria squadra: la usa subito, poi resta fermo 1 turno.',
          use() {} },
      ],
    },
    {
      id: 'john', name: 'John Higginson', rank: 'M', title: 'British Master', cost: 4, hp: 145, atk: 75, def: 70,
      orig: { atk: 95, def: 90 },
      moves: [
        { name: 'Panza Ruspante', target: 'self', cd: 4,
          desc: 'Assorbe gli attacchi dei prossimi 2 turni: i danni subiti sono dimezzati.',
          use(g, u) { addStatus(g, u, u, 'dmgIn', 2, 0.5, true); log(g, `🫃 ${nm(u)} gonfia la panza: i colpi rimbalzano a metà!`); } },
        { name: 'Killing Taiji', target: 'enemy', cd: 3, hit: { atkAdd: 30 },
          desc: 'Spiega la sua filosofia: se l\'avversario ci crede e ascolta (gli Allievi sempre, gli altri una volta su due) lo colpisce con 30 ATK in più.',
          use(g, u, t) {
            const listens = t.rank === 'A' || rand(g) < 0.5;
            log(g, listens ? `☕ ${nm(t)} ascolta rapito la filosofia di ${nm(u)}...` : `☕ ${nm(t)} non crede a una parola di ${nm(u)}.`);
            attack(g, u, t, { atkAdd: listens ? 30 : 0 });
          } },
      ],
    },
    {
      id: 'antoldi', name: 'Mario Antoldi', rank: 'M', cost: 3, hp: 140, atk: 67, def: 55, hpFix: 185,
      orig: { atk: 67, def: 45 },
      moves: [
        { name: 'An-spiegazione', target: 'enemy', cd: 5, hit: { flat: 10 },
          desc: 'Si fa con la destra, ma anche con la sinistra: attacca con +10 danni e stordisce il nemico per 1 turno con spiegazioni incomprensibili.',
          use(g, u, t) { log(g, `🌀 ${nm(u)}: "Si fa con la destra... ma anche con la sinistra."`); attack(g, u, t, { flat: 10 }); stun(g, t, u, 1); } },
        { name: 'An-accetta dall\'alto', target: 'enemy', cd: 5, pierce: true, hit: { mul: 1.3 },
          desc: 'L\'accetta fusa nel braccio cala dall\'alto: danni +30%. Spezza la guardia: ignora e annulla invulnerabilità, schivate, contrattacchi e danni ridotti.',
          use(g, u, t) {
            const guard = s => ['invuln', 'evade', 'fuga', 'reflect', 'counter'].includes(s.type) || (s.type === 'dmgIn' && s.value < 1);
            if (t.st.some(guard)) { t.st = t.st.filter(s => !guard(s)); log(g, `🪓 La guardia di ${nm(t)} va in pezzi!`); }
            attack(g, u, t, { mul: 1.3, pierce: true });
          } },
      ],
    },
    {
      id: 'arian', name: 'Arian Ghadimi', rank: 'A', cost: 2, hp: 140, atk: 60, def: 55,
      orig: { atk: 30, def: 20 },
      moves: [
        // growth: +5 ATK e +5 DEF subito e a ogni suo turno, fino a +30 (startTurn)
        { name: 'Apprendimento Istantaneo', target: 'self', once: true,
          desc: 'Capisce subito il punto debole dell\'avversario: +5 ATK e +5 DEF subito e a ogni suo turno, fino a +30. Una volta per partita.',
          use(g, u) { addStatus(g, u, u, 'growth', 99, 5, true); log(g, `🌼 ${nm(u)} ha già capito tutto: cresce a ogni turno!`); } },
        { name: 'Entusiasmo Costante', target: 'allies', cd: 3,
          desc: 'Tutta la squadra in campo +10 ATK per 3 turni, trascinata dalla sua intraprendenza.',
          use(g, u) { for (const f of team(g, u.owner)) addStatus(g, f, u, 'atkAdd', 3, 10, true); log(g, `🎉 ${nm(u)} trascina la squadra: +10 ATK a tutti!`); } },
      ],
    },
    {
      id: 'margian', name: 'Margian Ghadimi', rank: 'A', cost: 2, hp: 140, atk: 60, def: 50,
      orig: { atk: 35, def: 30 },
      moves: [
        { name: 'Sorriso Restaurante', target: 'allies', cd: 3,
          desc: 'Cura di 20 PV tutta la squadra in campo.',
          use(g, u) { for (const f of team(g, u.owner)) heal(g, f, 20); log(g, `😊 ${nm(u)} sorride: la squadra recupera 20 PV!`); } },
        { name: 'Accompagnamento Entusiasta', target: 'ally', cd: 2,
          desc: 'Potenzia di 15 punti le azioni di un compagno: +15 ATK fino al suo prossimo turno.',
          use(g, u, t) { addStatus(g, t, u, 'atkAdd', 1, 15, true); log(g, `👏 ${nm(u)} fa il tifo per ${nm(t)}: +15 ATK!`); } },
      ],
    },
    {
      id: 'sonia', name: 'Sonia Pompeiano', rank: 'A', cost: 2, hp: 140, atk: 50, def: 45,
      orig: { atk: 40, def: 30 },
      moves: [
        // regen: cura a ogni turno (startTurn); 99 turni = "cibo infinito", una volta per partita
        { name: 'Catering Abbestia', target: 'allies', once: true,
          desc: 'Cibo infinito per tutta la partita: la squadra in campo recupera 3 PV a ogni turno, gli avversari in campo perdono 2 PV a turno col cibo avvelenato. Una volta per partita.',
          use(g, u) {
            for (const f of team(g, u.owner)) addStatus(g, f, u, 'regen', 99, 3, true);
            for (const f of enemies(g, u.owner)) addStatus(g, f, u, 'dot', 99, 2);
            log(g, `🍝 ${nm(u)} apre il buffet: cibo per i suoi, avvelenato per gli altri!`);
          } },
        { name: 'Attesa Scomoda', target: 'enemies', cd: 4,
          desc: 'Fissa i nemici proprio quando pensano che se ne sia andata: tutti confusi per 2 turni (possono colpirsi da soli).',
          use(g, u) { for (const f of enemies(g, u.owner)) confuse(g, f, u, 2); log(g, `👁️ ${nm(u)} è ancora lì che li fissa...`); } },
      ],
    },
    {
      id: 'pompeo', name: 'Sara Pompeo', rank: 'A', cost: 2, hp: 140, atk: 57, def: 55,
      orig: { atk: 50, def: 60 },
      moves: [
        { name: 'Social Attack', target: 'enemy', cd: 6,
          desc: 'Mette l\'avversario sotto i riflettori di Instagram: per l\'imbarazzo non può agire per 2 turni.',
          use(g, u, t) { log(g, `📱 ${nm(u)} mette ${nm(t)} nelle storie: che imbarazzo!`); stun(g, t, u, 2); } },
        { name: 'Foto-proiezione', target: 'self', cd: 3,
          desc: 'Trova la posa perfetta: +20 ATK per la mossa del prossimo turno.',
          use(g, u) { addStatus(g, u, u, 'atkAdd', 1, 20, true); log(g, `📸 ${nm(u)} è in posa perfetta: +20 ATK!`); } },
      ],
    },
    {
      id: 'silvia', name: 'Silvia Bonsembiante', rank: 'A', cost: 2, hp: 140, atk: 65, def: 55,
      orig: { atk: 60, def: 50 },
      moves: [
        // fuga: mentre scappa non agisce (isStunned) e schiva tutto (attack); l'ultimo turno rientra con i danni in più
        { name: 'Fuga dall\'Istruttore', target: 'self', cd: 7,
          desc: 'Scappa: schiva ogni attacco dei prossimi 3 turni avversari, ma intanto non agisce. Quando rientra, il primo colpo a sorpresa fa +5 danni.',
          use(g, u) { addStatus(g, u, u, 'fuga', 3, 5, true); log(g, `🏃 ${nm(u)} scappa dall'Istruttore!`); } },
        { name: 'Abbinata Ciana', target: 'enemy', cd: 5,
          desc: 'Tutta in verde acqua: +10 ATK per 2 turni, e l\'avversario resta stordito 1 turno a chiedersi come fa a essere sempre abbinata.',
          use(g, u, t) { addStatus(g, u, u, 'atkAdd', 2, 10, true); log(g, `🩵 ${nm(u)} è tutta abbinata: +10 ATK!`); stun(g, t, u, 1); } },
      ],
    },
    {
      id: 'wangting', name: 'Chen Wangting', rank: 'L', title: 'Fondatore Supremo', cost: 6, hp: 170, atk: 95, def: 90, hpFix: 300,
      orig: { atk: '∞', def: '∞' },
      moves: [
        { name: 'Creazione Marziale', target: 'self', cd: 3,
          desc: 'Fino al suo prossimo turno restituisce ogni attacco con il doppio dei danni, senza subirne. Non ferma gli attacchi che ignorano le difese.',
          use(g, u) { addStatus(g, u, u, 'reflect', 1, 2, true); log(g, `☯️ ${nm(u)} assume la posizione della Creazione Marziale.`); } },
        { name: 'Discendenza Impetuosa', target: 'enemyWeak', once: true, nocopy: true,
          desc: 'Una volta per partita: converte in suo discepolo un avversario con metà dei PV o meno (non una Leggenda), che passa nella sua squadra.',
          use(g, u, t) { convert(g, u, t); } },
      ],
    },
    {
      id: 'zhenglei', name: 'Chen Zhenglei', rank: 'L', title: 'Gran Maestro', cost: 6, hp: 140, atk: 95, def: 80,
      orig: { atk: 1000, def: 1000 },
      moves: [
        { name: 'Ciuffata Cosmica', target: 'enemies', once: true, offensive: true, nocopy: true,
          desc: 'Una volta per partita: ogni avversario in campo perde metà dei PV che gli restano (ignora qualsiasi difesa).',
          use(g, u) {
            log(g, `🌌 ${nm(u)} scatena la Ciuffata Cosmica!`);
            for (const f of enemies(g, u.owner)) if (f.hp > 1) damage(g, f, Math.floor(f.hp / 2), u);
          } },
        { name: 'Forma Universale', target: 'allies', cd: 6,
          desc: 'Raddoppia ATK e DEF di tutta la sua squadra in campo per 1 turno.',
          use(g, u) { for (const f of team(g, u.owner)) { addStatus(g, f, u, 'atkMul', 1, 2, true); addStatus(g, f, u, 'defMul', 1, 2, true); } log(g, `🌀 ${nm(u)} assume la Forma Universale: la squadra raddoppia!`); } },
      ],
    },
  ];

  // Discendenza Impetuosa: l'avversario passa nella squadra di chi lo converte
  function convert(g, u, t) {
    const from = g.players[t.owner], to = g.players[u.owner];
    const i = from.field.indexOf(t);
    if (i < 0) return;
    from.field.splice(i, 1);
    t.owner = u.owner;
    t.acted = true;
    t.st = t.st.filter(s => !isNegative(s) || s.perm);
    to.field.push(t);
    log(g, `🙇 ${nm(t)} diventa discepolo di ${nm(u)} e passa nella sua squadra!`);
    ev(g, { type: 'status', uid: t.uid, text: 'DISCEPOLO' });
    if (from.reserve.length && from.field.length < FIELD_SIZE) {
      const r = from.reserve.shift();
      from.field.splice(i, 0, r);
      log(g, `${nm(r)} entra in campo!`);
      ev(g, { type: 'enter', uid: r.uid });
    }
    checkWin(g);
  }

  // ---------------------------------------------------------------- SINERGIE DI SQUADRA
  const SYNERGIES = [
    { id: 'maestri', name: 'Linea dei Maestri', desc: 'Almeno 2 Maestri in squadra: i Maestri hanno +15 PV.',
      test: r => r.M >= 2, apply: f => { if (isMaster(f)) { f.hp += 15; f.maxHp += 15; } } },
    { id: 'istruttori', name: 'Istruttori affiatati', desc: 'Almeno 2 Istruttori in squadra: gli Istruttori hanno +8 ATK.',
      test: r => r.I >= 2, apply: f => { if (f.rank === 'I') f.baseAtk += 8; } },
    { id: 'allievi', name: 'Forza degli allievi', desc: 'Almeno 3 Allievi in squadra: gli Allievi hanno +8 DEF.',
      test: r => r.A >= 3, apply: f => { if (f.rank === 'A') f.baseDef += 8; } },
    { id: 'scuola', name: 'Scuola completa', desc: 'Almeno un Maestro, un Istruttore e un Allievo: tutte le carte hanno +10 PV.',
      test: r => r.M >= 1 && r.I >= 1 && r.A >= 1, apply: f => { f.hp += 10; f.maxHp += 10; } },
  ];
  function synergiesFor(ids) {
    const r = { M: 0, I: 0, A: 0 };
    ids.forEach(id => { const k = CARD[id].rank === 'L' ? 'M' : CARD[id].rank; r[k]++; });
    return SYNERGIES.filter(x => x.test(r));
  }

  // ---------------------------------------------------------------- EVENTI DELLA PALESTRA
  // Ogni 3 round capita qualcosa in palestra: vale per tutte le carte in campo, di entrambe le squadre, per un round.
  const GYM_EVENTS = [
    { id: 'lezione', name: 'Lezione extra', desc: 'Tutte le carte in campo recuperano 15 PV.',
      run(g) { for (const f of field(g)) heal(g, f, 15); } },
    { id: 'caldo', name: 'Aria condizionata rotta', desc: 'Che caldo! ATK −15% a tutti per questo round.',
      run(g, src) { for (const f of field(g)) addStatus(g, f, src, 'atkMul', 1, 0.85, true); } },
    { id: 'maestro', name: 'Il Maestro osserva', desc: 'Maestri e Istruttori danno il massimo: +10 ATK per questo round.',
      run(g, src) { for (const f of field(g)) if (f.rank !== 'A') addStatus(g, f, src, 'atkAdd', 1, 10, true); } },
    { id: 'musica', name: 'Musica a palla', desc: 'Tutti si caricano: +10 ATK per questo round.',
      run(g, src) { for (const f of field(g)) addStatus(g, f, src, 'atkAdd', 1, 10, true); } },
    { id: 'pulizie', name: 'Pulizie del tatami', desc: 'Si riparte puliti: spariscono tutti gli effetti negativi.',
      run(g) { for (const f of field(g)) cleanse(g, f); } },
    { id: 'riscaldamento', name: 'Riscaldamento', desc: 'Muscoli caldi: +15 DEF a tutti per questo round.',
      run(g, src) { for (const f of field(g)) addStatus(g, f, src, 'defAdd', 1, 15, true); } },
  ];
  const EVENT_EVERY = 3;

  function gymEvent(g) {
    const e = GYM_EVENTS[Math.floor(rand(g) * GYM_EVENTS.length)];
    // l'effetto dura un round intero: scade a fine turno dell'avversario di chi apre il round
    const src = { owner: 1 - g.turn };
    g.lastEvent = e.id;
    log(g, `📣 Evento in palestra: ${e.name}! ${e.desc}`);
    ev(g, { type: 'gymevent', id: e.id, name: e.name, desc: e.desc });
    e.run(g, src);
  }

  // ---------------------------------------------------------------- CARTE TERRENO (le palestre)
  // Una per partita, vale per entrambe le squadre.
  const TERRAINS = [
    { id: 'lancenigo', name: 'Stone Temple Tao', place: 'Lancenigo · sede principale',
      desc: 'Si gioca in casa: tutte le carte +15 PV e gli eventi in palestra capitano ogni 2 round invece di 3.',
      apply: f => { f.hp += 15; f.maxHp += 15; }, eventEvery: 2 },
    { id: 'priula', name: 'Palestrina delle medie', place: 'Ponte della Priula',
      desc: 'Il regno degli allievi: gli Allievi hanno +10 ATK e +10 DEF.',
      apply: f => { if (f.rank === 'A') { f.baseAtk += 10; f.baseDef += 10; } } },
    { id: 'liming', name: 'Palestra del Maestro Liming Yue', place: 'Inghilterra',
      desc: 'Disciplina inglese: le mosse speciali si ricaricano un turno prima.', cdBonus: 1 },
    { id: 'chenjiagou', name: 'Piazza del Taiji', place: 'Chenjiagou · Cina',
      desc: 'Dove è nato lo stile Chen: Maestri e Leggende hanno +10 ATK e +10 DEF.',
      apply: f => { if (isMaster(f)) { f.baseAtk += 10; f.baseDef += 10; } } },
  ];
  const TERRAIN = {};
  TERRAINS.forEach(t => { TERRAIN[t.id] = t; });

  // ---------------------------------------------------------------- ARMI (stile Chen)
  // Potenziamenti: chi perde una carta riceve un'arma a caso e nel suo turno la dà a una sua carta in campo.
  // atk/def = bonus fissi; gli altri campi valgono per l'attacco base (flat, twice, cleave, stun) o per tutti i colpi (pierceDef).
  const WEAPONS = [
    { id: 'jian', name: 'Spada', cn: 'Jian', desc: '+15 ATK.', atk: 15 },
    { id: 'shuangjian', name: 'Doppia spada', cn: 'Shuang Jian', desc: 'L\'attacco base colpisce due volte, ognuna al 65%.', twice: 0.65 },
    { id: 'dao', name: 'Sciabola', cn: 'Dao', desc: 'L\'attacco base fa +8 danni.', flat: 8 },
    { id: 'shuangdao', name: 'Doppia sciabola', cn: 'Shuang Dao', desc: 'L\'attacco base colpisce anche un secondo avversario a caso, al 50%.', cleave: 0.5 },
    { id: 'qiang', name: 'Lancia', cn: 'Qiang', desc: 'Tutti i suoi colpi ignorano 15 punti di DEF.', pierceDef: 15 },
    { id: 'dadao', name: 'Alabarda', cn: 'Chunqiu Dadao', desc: '+25 ATK ma −10 DEF: pesante da portare.', atk: 25, def: -10 },
    { id: 'qimeigun', name: 'Bastone al sopracciglio', cn: 'Qimei Gun', desc: '+15 DEF e l\'attacco base stordisce per 1 turno nel 20% dei casi.', def: 15, stun: 0.2 },
    { id: 'dagan', name: 'Asta lunga', cn: 'Da Gan', desc: '+25 DEF.', def: 25 },
  ];
  const WEAPON = {};
  WEAPONS.forEach(w => { WEAPON[w.id] = w; });
  const weaponOf = f => WEAPON[f.weapon] || null;
  function arm(f, w) { f.weapon = w.id; f.baseAtk += w.atk || 0; f.baseDef += w.def || 0; }

  // ---------------------------------------------------------------- CARTE EFFETTO
  // Ogni giocatore ne pesca 2 a inizio partita (dal seme: uguali su entrambi i telefoni e nei replay).
  // Si usano senza spendere l'azione di una carta, al massimo una per turno, ognuna una volta sola.
  // target: ally (una tua carta) | enemy (un avversario) | none (tutta la squadra) | bench (una tua carta, se c'è riserva)
  const EFFECTS = [
    { id: 'acqua', name: 'Pausa acqua', e: '💧', target: 'ally', desc: 'Una tua carta recupera 30 PV.',
      use(g, p, t) { heal(g, t, 30); log(g, `💧 Pausa acqua per ${nm(t)}.`); } },
    { id: 'te', name: 'Tè del Maestro', e: '🍵', target: 'ally', desc: 'Toglie tutti gli effetti negativi a una tua carta.',
      use(g, p, t) { cleanse(g, t); log(g, `🍵 ${nm(t)} beve il tè del Maestro: via tutti i malus.`); ev(g, { type: 'status', uid: t.uid, text: 'PULITO' }); } },
    { id: 'grido', name: 'Grido di battaglia', e: '📣', target: 'none', desc: 'Tutta la tua squadra in campo: +15 ATK fino al tuo prossimo turno.',
      use(g, p) { for (const f of team(g, p)) addStatus(g, f, { owner: p }, 'atkAdd', 1, 15, true); log(g, '📣 Grido di battaglia: +15 ATK a tutta la squadra!'); } },
    { id: 'guardia', name: 'Guardia alta', e: '🛡️', target: 'none', desc: 'Tutta la tua squadra in campo: +20 DEF fino al tuo prossimo turno.',
      use(g, p) { for (const f of team(g, p)) addStatus(g, f, { owner: p }, 'defAdd', 1, 20, true); log(g, '🛡️ Guardia alta: +20 DEF a tutta la squadra!'); } },
    { id: 'concentrazione', name: 'Concentrazione', e: '🧘', target: 'ally', desc: 'Le mosse speciali di una tua carta tornano subito pronte.',
      use(g, p, t) { t.cds = t.cds.map(() => 0); log(g, `🧘 ${nm(t)} si concentra: mosse speciali pronte.`); } },
    { id: 'tatami', name: 'Tatami scivoloso', e: '🫧', target: 'enemy', desc: 'Un avversario scivola e resta stordito per 1 turno.',
      use(g, p, t) { log(g, `🫧 ${nm(t)} scivola sul tatami!`); stun(g, t, { owner: p }, 1); } },
    { id: 'cambio', name: 'Cambio in panchina', e: '🔄', target: 'bench', desc: 'Una tua carta in campo torna in riserva e la riserva entra al suo posto.',
      use(g, p, t) {
        const pl = g.players[p], r = pl.reserve.shift(), i = pl.field.indexOf(t);
        pl.field[i] = r; pl.reserve.push(t); r.acted = t.acted;
        log(g, `🔄 Cambio: esce ${nm(t)}, entra ${nm(r)}!`); ev(g, { type: 'enter', uid: r.uid });
      } },
    { id: 'kiai', name: 'Kiai', e: '💥', target: 'enemy', desc: 'Un urlo che colpisce: 20 danni che ignorano la difesa.',
      use(g, p, t) { const n = damage(g, t, 20, null); log(g, `💥 Kiai! ${nm(t)} perde ${n} PV.`); } },
  ];
  const EFFECT = {};
  EFFECTS.forEach(x => { EFFECT[x.id] = x; });
  const HAND = 2;

  function effectTargets(g, p, x) {
    if (x.target === 'ally') return team(g, p);
    if (x.target === 'enemy') return enemies(g, p).filter(f => !has(f, 'hidden'));
    if (x.target === 'bench') return g.players[p].reserve.length ? team(g, p) : [];
    return [];
  }
  // carte effetto che il giocatore di turno può usare adesso
  function effectOptions(g) {
    const pl = g.players[g.turn];
    if (!pl.hand || g.effectThisTurn || g.turnNo === 1 || g.winner !== null) return [];
    return pl.hand.filter(id => !pl.usedFx.includes(id)).map(id => EFFECT[id])
      .filter(x => x.target === 'none' || effectTargets(g, g.turn, x).length);
  }
  function playEffect(g, a) {
    const x = EFFECT[a.effect];
    if (!x || !effectOptions(g).includes(x)) return false;
    const p = g.turn, t = a.target ? byUid(g, a.target) : null;
    if (x.target !== 'none' && (!t || !effectTargets(g, p, x).includes(t))) return false;
    g.players[p].usedFx.push(x.id);
    g.effectThisTurn = true;
    ev(g, { type: 'effect', id: x.id, player: p, target: t ? t.uid : null });
    x.use(g, p, t);
    checkWin(g);
    if (g.winner === null && !canAct(g)) endTurn(g);
    return true;
  }

  // armi come potenziamento (solo nelle partite con opts.armory: le vecchie restano identiche)
  function gainWeapon(g, p) {
    const pl = g.players[p], pool = WEAPONS.filter(w => !pl.arms.includes(w.id));
    if (!pool.length) return;
    const w = pool[Math.floor(rand(g) * pool.length)];
    pl.arms.push(w.id);
    log(g, `⚔️ ${pl.name} riceve un potenziamento: ${w.name}!`);
    ev(g, { type: 'arm', player: p, id: w.id });
  }
  const armTargets = (g, p) => team(g, p).filter(f => !f.weapon);
  // armi ricevute e non ancora date a nessuno, per il giocatore di turno
  function armOptions(g) {
    const pl = g.players[g.turn];
    if (!pl.arms || g.winner !== null || !armTargets(g, g.turn).length) return [];
    return pl.arms.filter(id => !pl.armsUsed.includes(id));
  }
  // dare l'arma non costa l'azione della carta
  function equipWeapon(g, a) {
    const p = g.turn, w = WEAPON[a.arm], t = a.target ? byUid(g, a.target) : null;
    if (!w || !armOptions(g).includes(w.id) || !t || !armTargets(g, p).includes(t)) return false;
    g.players[p].armsUsed.push(w.id);
    arm(t, w);
    log(g, `⚔️ ${nm(t)} impugna: ${w.name}!`);
    ev(g, { type: 'equip', uid: t.uid, id: w.id });
    return true;
  }

  // ---------------------------------------------------------------- TECNICHE DI COPPIA (stile Inazuma Eleven)
  // Ogni Allievo ha un elemento dei quattro di Sun Tzu (风林火山: vento, foresta, fuoco, montagna).
  // Due Allievi in campo che non hanno ancora agito uniscono le azioni: la coppia di elementi decide la tecnica,
  // i loro ATK si sommano. Una tecnica per squadra ogni DUO_WAIT turni. mate = l'altro Allievo.
  const ELEMENTS = {
    fuoco: { name: 'Fuoco', e: '🔥' }, vento: { name: 'Vento', e: '🌪️' },
    foresta: { name: 'Foresta', e: '🌳' }, montagna: { name: 'Montagna', e: '⛰️' },
  };
  const ELEMENT_OF = {
    lorenzo: 'fuoco', caterina: 'fuoco', alessandro: 'fuoco', remigio: 'fuoco', giulia: 'fuoco',
    arian: 'fuoco', pompeo: 'fuoco', silvia: 'montagna',
    vittorio: 'vento', celeste: 'vento', christian: 'vento', margherita: 'vento', raffaele: 'vento', margian: 'vento',
    viola: 'montagna', adriano: 'montagna', simone: 'montagna', annastella: 'montagna', luca: 'montagna',
    nicole: 'foresta', annalisa: 'foresta', ruben: 'foresta', grazia: 'foresta', gatto: 'foresta', sonia: 'foresta',
  };
  const elementOf = id => ELEMENT_OF[id] || 'vento'; // carte segrete senza elemento
  const DUO_WAIT = 4;
  const combined = (g, u, t, mate, opts) => attack(g, u, t, Object.assign({ atkAdd: effAtk(g, mate) }, opts));
  // chiave: i due elementi in ordine alfabetico
  const DUO = {
    'fuoco+fuoco': { name: 'Drago Gemello', target: 'enemy', hit: { mul: 1.1 },
      desc: 'Due fiamme si avvitano in un drago: colpisce con gli ATK sommati e brucia per 15 danni a turno per 3 turni.',
      use(g, u, t, a, mate) { combined(g, u, t, mate, { mul: 1.1 }); if (t.hp > 0 && addStatus(g, t, u, 'dot', 3, 15)) log(g, `🐉 ${nm(t)} brucia nelle spire del drago!`); } },
    'vento+vento': { name: 'Tifone Invisibile', target: 'enemies', pierce: true, hit: { mul: 0.55 },
      desc: 'Un vortice che nessuno vede arrivare: colpisce tutti gli avversari (impossibile schivare) e li confonde per 2 turni.',
      use(g, u, t, a, mate) { for (const f of enemies(g, u.owner).slice()) { combined(g, u, f, mate, { mul: 0.55, pierce: true }); confuse(g, f, u, 2); } } },
    'montagna+montagna': { name: 'Grande Muraglia', target: 'allies',
      desc: 'Una muraglia si alza dal tatami: tutta la squadra +30 DEF per 2 turni e i due Allievi invulnerabili per 1 turno.',
      use(g, u, t, a, mate) {
        for (const f of team(g, u.owner)) addStatus(g, f, u, 'defAdd', 2, 30, true);
        [u, mate].forEach(f => addStatus(g, f, u, 'invuln', 1, 0, true));
        log(g, `🏯 ${nm(u)} e ${nm(mate)} alzano la Grande Muraglia!`);
      } },
    'foresta+foresta': { name: 'Albero del Tao', target: 'allies',
      desc: 'Un albero millenario spunta in palestra: tutta la squadra recupera 40 PV e perde ogni effetto negativo.',
      use(g, u, t, a, mate) { for (const f of team(g, u.owner)) { cleanse(g, f); heal(g, f, 40); } log(g, `🌳 ${nm(u)} e ${nm(mate)} fanno crescere l'Albero del Tao!`); } },
    'fuoco+vento': { name: 'Tornado di Fiamme', target: 'enemies', hit: { mul: 0.55 },
      desc: 'Il vento alza il fuoco: tutti gli avversari sono colpiti e bruciano per 10 danni a turno per 2 turni.',
      use(g, u, t, a, mate) { for (const f of enemies(g, u.owner).slice()) { combined(g, u, f, mate, { mul: 0.55 }); if (f.hp > 0) addStatus(g, f, u, 'dot', 2, 10); } } },
    'fuoco+montagna': { name: 'Eruzione Marziale', target: 'enemy', hit: { mul: 1.15, defMul: 0.5 },
      desc: 'La montagna esplode sotto i piedi del bersaglio: ATK sommati contro metà della sua DEF, e resta stordito per 1 turno.',
      use(g, u, t, a, mate) { combined(g, u, t, mate, { mul: 1.15, defMul: 0.5 }); stun(g, t, u, 1); } },
    'foresta+fuoco': { name: 'Fenice del Bosco', target: 'enemy', hit: { mul: 1.2 },
      desc: 'Dalle ceneri rinasce la fenice: ATK sommati e i due Allievi recuperano ognuno metà dei danni inflitti.',
      use(g, u, t, a, mate) { const n = combined(g, u, t, mate, { mul: 1.2 }); [u, mate].forEach(f => { if (f.hp > 0) heal(g, f, Math.round(n / 2)); }); } },
    'montagna+vento': { name: 'Valanga Sospesa', target: 'enemies', hit: { mul: 0.55 },
      desc: 'La neve resta sospesa, poi crolla su tutti gli avversari: danni e DEF −25 per 2 turni.',
      use(g, u, t, a, mate) { for (const f of enemies(g, u.owner).slice()) { combined(g, u, f, mate, { mul: 0.55 }); if (f.hp > 0) addStatus(g, f, u, 'defAdd', 2, -25); } } },
    'foresta+vento': { name: 'Danza delle Mille Foglie', target: 'enemy', pierce: true, hit: { mul: 1.2 },
      desc: 'Mille foglie taglienti da ogni lato: impossibile schivare, ATK sommati, e le mosse speciali dei due Allievi tornano pronte.',
      use(g, u, t, a, mate) { combined(g, u, t, mate, { mul: 1.2, pierce: true }); [u, mate].forEach(f => { f.cds = f.cds.map(() => 0); }); } },
    'foresta+montagna': { name: 'Radici Eterne', target: 'enemy', hit: { mul: 0.9 },
      desc: 'Le radici afferrano il bersaglio e lo stritolano: resta immobile per 2 turni.',
      use(g, u, t, a, mate) { combined(g, u, t, mate, { mul: 0.9 }); stun(g, t, u, 2); } },
  };
  Object.values(DUO).forEach(d => { d.duo = true; d.nocopy = true; });
  const duoOf = (a, b) => DUO[[elementOf(a), elementOf(b)].sort().join('+')];
  // la mossa vista dalla carta u: sa con chi si fa, così anteprima dei danni e descrizione sono quelle vere
  function duoMove(g, u, mate) {
    const d = duoOf(cardOf(u).id, cardOf(mate).id);
    return Object.assign({}, d, { desc: `Con ${nm(mate)}: ${d.desc}`, hit: d.hit && Object.assign({}, d.hit, { atkAdd: effAtk(g, mate) }) });
  }

  // ---------------------------------------------------------------- FUSIONE (stile Dragon Ball)
  // Due carte in campo si fondono per sempre: PV sommati, ATK e DEF della più forte più una parte dell'altra, tutte le mosse.
  // Una volta per partita a squadra. Il posto che si libera lo prende la riserva, ma se la fusione va K.O. si perdono entrambe.
  const FUSE_ATK = 0.5, FUSE_DEF = 0.3;
  const RANK_ORDER = 'AIML';
  // Lorenzo + Nicole = Loreole: metà del primo nome, metà del secondo
  function fusionName(a, b) {
    const x = a.split(' ')[0], y = b.split(' ')[0];
    return x.slice(0, Math.ceil(x.length / 2)) + y.slice(Math.ceil(y.length / 2));
  }
  function fuse(g, u, m) {
    const p = g.players[u.owner], i = p.field.indexOf(m);
    p.field.splice(i, 1);
    const name = fusionName(nm(u), nm(m));
    log(g, `🤝 ${nm(u)} e ${nm(m)} uniscono gli indici... FUSIONE! Nasce ${name}!`);
    // le mosse dell'altra carta si accodano alle sue, con le loro ricariche; le passive si perdono
    movesOf(m).forEach((x, k) => {
      if (x.passive) return;
      u.cds.push(m.cds[k]);
      if (m.used[k]) u.used[u.cds.length - 1] = m.used[k];
    });
    u.fusion = cardOf(m).id;
    u.name = name;
    u.hp += m.hp; u.maxHp += m.maxHp;
    u.baseAtk = Math.round(Math.max(u.baseAtk, m.baseAtk) + Math.min(u.baseAtk, m.baseAtk) * FUSE_ATK);
    u.baseDef = Math.round(Math.max(u.baseDef, m.baseDef) + Math.min(u.baseDef, m.baseDef) * FUSE_DEF);
    if (RANK_ORDER.indexOf(m.rank) > RANK_ORDER.indexOf(u.rank)) u.rank = m.rank;
    if (m.ev > (u.ev || 0)) u.ev = m.ev;
    if (!u.weapon) u.weapon = m.weapon; // il bonus dell'arma è già nei valori
    u.st = u.st.concat(m.st).filter(s => s.perm);
    p.fused = true;
    ev(g, { type: 'fuse', uid: u.uid, name, player: u.owner });
    if (p.reserve.length && p.field.length < FIELD_SIZE) {
      const r = p.reserve.shift();
      p.field.splice(i, 0, r);
      r.acted = true;
      log(g, `${nm(r)} entra in campo!`);
      ev(g, { type: 'enter', uid: r.uid });
    }
  }
  const FUSE = { name: 'Fusione', target: 'fuse', cd: 0, nocopy: true, fuse: true,
    desc: 'Scegli una tua carta che non ha ancora agito: uniscono gli indici e diventano una sola, con i PV sommati e tutte le mosse. Una volta per partita e per sempre: se va K.O. le perdi entrambe.',
    use(g, u, t) { fuse(g, u, t); } };
  const FUSE_I = -3, DUO_I = -10; // tecnica di coppia con la carta al posto k del campo: mossa DUO_I - k

  // PV di Istruttori, Maestri e Leggende: molto sopra gli Allievi (tetto 140) e calibrati su ATK, DEF e costo.
  // [PV base, ATK+DEF di riferimento, costo di riferimento]: ogni 2 punti di ATK+DEF oltre il riferimento tolgono 1 PV,
  // ogni Punto Dojo di costo in più ne aggiunge 30. Gli Allievi tengono i PV scritti sulla carta.
  const HP_RANK = { I: [180, 135, 3], M: [235, 150, 4], L: [300, 165, 6] };
  function hpFor(c) {
    const r = HP_RANK[c.rank];
    return c.hpFix || (r ? Math.round((r[0] - (c.atk + c.def - r[1]) / 2 + 30 * (c.cost - r[2])) / 5) * 5 : c.hp);
  }
  CARDS.forEach(c => { c.hp = hpFor(c); });

  const CARD = {};
  CARDS.forEach(c => { CARD[c.id] = c; c.moves.forEach((m, i) => { m.ref = { card: c.id, i }; }); });

  const BASIC = { name: 'Attacco', target: 'enemy', cd: 0, basic: true, hit: {}, desc: 'Attacco base: danni = ATK × 50 / (50 + DEF avversaria).' };

  // Cambio con la riserva: usa l'azione della carta, e chi entra non agisce in questo turno
  const SWAP = { name: 'Cambio', target: 'none', cd: 0, nocopy: true, needsReserve: true, swap: true,
    desc: 'Torna in riserva e la riserva entra al suo posto. Usa l\'azione della carta; chi entra agisce dal turno dopo.',
    use(g, u) {
      const pl = g.players[u.owner], r = pl.reserve.shift(), i = pl.field.indexOf(u);
      pl.field[i] = r; pl.reserve.push(u); r.acted = true;
      log(g, `🔄 ${nm(u)} torna in panchina, entra ${nm(r)}!`); ev(g, { type: 'enter', uid: r.uid });
    } };
  const SWAP_I = -2;

  // Qi di squadra: si carica perdendo PV; pieno, libera il Colpo del Tempio (non usa l'azione di una carta)
  const QI_MOVE = { name: 'Colpo del Tempio', e: '🔥', desc: 'Tutta la tua squadra in campo recupera 20 PV e ogni avversario in campo subisce 25 danni che ignorano la difesa.' };
  function qiReady(g) {
    const pl = g.players[g.turn];
    return !!g.combat2 && g.winner === null && g.turnNo > 1 && pl.qi >= QI_MAX;
  }
  function useQi(g) {
    if (!qiReady(g)) return false;
    const p = g.turn;
    g.players[p].qi = 0;
    log(g, `🔥 ${g.players[p].name} libera il Colpo del Tempio!`);
    ev(g, { type: 'qi', player: p });
    for (const f of team(g, p)) heal(g, f, 20);
    for (const t of enemies(g, p).slice()) { const n = damage(g, t, 25, null); log(g, `${nm(t)} subisce l'onda del Qi: −${n} PV`); }
    checkWin(g);
    if (g.winner === null && !canAct(g)) endTurn(g);
    return true;
  }
  // moltiplicatore di fatica del round in corso (1 = niente fatica)
  function fatigue(g) {
    const round = Math.ceil(g.turnNo / 2);
    return g.combat2 && round >= FATIGUE_ROUND ? 1 + 0.1 * (round - FATIGUE_ROUND + 1) : 1;
  }
  // combo: un'altra carta della stessa squadra ha già colpito questo bersaglio nel turno
  function comboOn(g, u, t) {
    return !!g.combat2 && u.owner === g.turn && t.owner !== u.owner && g.combo[t.uid] !== undefined && g.combo[t.uid] !== u.uid;
  }

  const NEGATIVE = new Set(['stun', 'block', 'confuse', 'dot', 'defZero', 'swap']);
  function isNegative(s) {
    if (NEGATIVE.has(s.type)) return true;
    if ((s.type === 'atkAdd' || s.type === 'defAdd') && s.value < 0) return true;
    if ((s.type === 'atkMul' || s.type === 'defMul') && s.value < 1) return true;
    return false;
  }

  // ---------------------------------------------------------------- HELPERS
  const cardOf = f => CARD[f.form || f.card];
  const nm = f => f.name;
  function log(g, text) { g.log.push(text); ev(g, { type: 'log', text }); }
  function ev(g, e) { if (!g.silent) g.events.push(e); }
  function team(g, p) { return g.players[p].field.filter(f => f.hp > 0); }
  function enemies(g, p) { return team(g, 1 - p); }
  function field(g) { return team(g, 0).concat(team(g, 1)); }
  function allFighters(g) { return g.players[0].field.concat(g.players[0].reserve, g.players[1].field, g.players[1].reserve); }
  function byUid(g, uid) { return allFighters(g).find(f => f.uid === uid) || g.players[0].ko.concat(g.players[1].ko).find(f => f.uid === uid); }
  function has(f, type) { return f.st.some(s => s.type === type); }
  function get(f, type) { return f.st.find(s => s.type === type); }
  function movesOf(f) { return f.fusion ? cardOf(f).moves.concat(CARD[f.fusion].moves.filter(m => !m.passive)) : cardOf(f).moves; }

  function statusImmune(f) {
    if (has(f, 'immune')) return true;
    if (f.card === 'adriano' && !f.form && !has(f, 'vibrOff')) return true;
    return false;
  }

  function addStatus(g, f, src, type, dur, value, positive, perm) {
    const s = { type, dur, value: value === undefined ? 0 : value, src: src.owner, at: g.turnNo, perm: !!perm };
    if (!positive && isNegative(s) && statusImmune(f)) {
      log(g, `${nm(f)} è immune agli effetti!`);
      return false;
    }
    if (f.forget && ((type === 'atkMul' && value < 1) || (type === 'atkAdd' && value < 0))) {
      log(g, `${nm(f)} non ricorda nemmeno l'indebolimento.`);
      return false;
    }
    // stessi effetti non si sommano: si rinnova la durata (tranne i bonus permanenti)
    if (!perm) {
      const old = f.st.find(x => x.type === type && !x.perm && Math.sign(x.value - (type.endsWith('Mul') ? 1 : 0)) === Math.sign(s.value - (type.endsWith('Mul') ? 1 : 0)));
      if (old && type !== 'dot') {
        old.dur = Math.max(old.dur, dur); old.at = g.turnNo; old.src = src.owner;
        if (type.endsWith('Mul')) old.value = s.value < 1 ? Math.min(old.value, s.value) : Math.max(old.value, s.value);
        else old.value = Math.abs(s.value) > Math.abs(old.value) ? s.value : old.value;
        return true;
      }
    }
    f.st.push(s);
    return true;
  }

  function stun(g, f, src, dur, word) {
    if (f.hp <= 0) return;
    if (has(f, 'stunGuard')) { log(g, `${nm(f)} resiste allo stordimento.`); return; }
    if (addStatus(g, f, src, 'stun', dur)) {
      log(g, `${word === 'paralizzato' ? 'Paralisi' : 'Stordimento'} su ${nm(f)} per ${dur} turn${dur > 1 ? 'i' : 'o'}!`);
      ev(g, { type: 'status', uid: f.uid, text: word === 'paralizzato' ? 'PARALIZZATO' : 'STORDITO' });
    }
  }
  function confuse(g, f, src, dur, chance) {
    if (f.hp <= 0) return;
    if (addStatus(g, f, src, 'confuse', dur, chance || CONFUSE_CHANCE)) {
      log(g, `Confusione su ${nm(f)} per ${dur} turn${dur > 1 ? 'i' : 'o'}! ❓`);
      ev(g, { type: 'status', uid: f.uid, text: 'CONFUSO' });
    }
  }
  function cleanse(g, f) { f.st = f.st.filter(s => !isNegative(s) || s.perm); }
  function clearAll(f) { f.st = f.st.filter(s => s.perm); }
  function heal(g, f, n) {
    const before = f.hp; f.hp = Math.min(f.maxHp, f.hp + n);
    if (f.hp > before) ev(g, { type: 'heal', uid: f.uid, amount: f.hp - before });
  }

  // Ribaltamento Psicosomatico: con lo stato "swap" ATK e DEF si scambiano
  function effAtk(g, f, w) { return has(f, 'swap') ? Math.max(0, rawDef(g, f, w)) : rawAtk(g, f, w); }
  function effDef(g, f, w) { return has(f, 'swap') ? Math.max(-25, rawAtk(g, f, w)) : rawDef(g, f, w); }

  function rawAtk(g, f, w) {
    w = w === undefined ? 1 : w;
    let add = 0, mul = 1;
    for (const s of f.st) {
      const k = s.perm ? 1 : w;
      if (s.type === 'atkAdd' || s.type === 'growth') add += s.value * k;
      if (s.type === 'atkMul') mul *= 1 + (s.value - 1) * k;
    }
    return Math.max(0, (f.baseAtk + add) * mul);
  }
  function rawDef(g, f, w) {
    w = w === undefined ? 1 : w;
    const zero = has(f, 'defZero');
    if (zero && w === 1) return 0;
    let add = 0, mul = 1;
    for (const s of f.st) {
      const k = s.perm ? 1 : w;
      if (s.type === 'defAdd' || s.type === 'growth') add += s.value * k;
      if (s.type === 'defMul') mul *= 1 + (s.value - 1) * k;
    }
    let d = f.baseDef + add;
    d = d >= 0 ? d * mul : d; // la difesa negativa non viene moltiplicata
    if (zero) d *= 1 - w;
    return Math.max(-25, d);
  }

  function markFaced(a, b) {
    if (a.owner === b.owner) return;
    if (!a.faced.includes(b.uid)) a.faced.push(b.uid);
    if (!b.faced.includes(a.uid)) b.faced.push(a.uid);
  }

  function damage(g, t, n, src) {
    n = Math.max(1, Math.round(n));
    t.hp -= n;
    if (g.combat2) { const pl = g.players[t.owner]; pl.qi = Math.min(QI_MAX, pl.qi + n * QI_RATE); }
    ev(g, { type: 'dmg', uid: t.uid, amount: n });
    if (t.hp <= 0) knockOut(g, t, src);
    return n;
  }

  function knockOut(g, t) {
    t.hp = 0;
    const p = g.players[t.owner];
    const i = p.field.indexOf(t);
    if (i < 0) return;
    log(g, `💀 ${nm(t)} è K.O.!`);
    ev(g, { type: 'ko', uid: t.uid });
    p.field.splice(i, 1);
    p.ko.push(t);
    if (p.reserve.length && p.field.length < FIELD_SIZE) {
      const r = p.reserve.shift();
      p.field.splice(i, 0, r);
      log(g, `${nm(r)} entra in campo!`);
      ev(g, { type: 'enter', uid: r.uid });
    }
    checkWin(g);
    if (g.armory && g.winner === null) gainWeapon(g, t.owner);
  }

  function checkWin(g) {
    if (g.winner !== null) return;
    const alive = g.players.map(p => p.field.length + p.reserve.length);
    if (alive[0] === 0 && alive[1] === 0) g.winner = g.turn; // colpo finale simultaneo: vince chi agisce
    else if (alive[0] === 0) g.winner = 1;
    else if (alive[1] === 0) g.winner = 0;
    if (g.winner !== null) log(g, `🏆 ${g.players[g.winner].name} vince la sfida!`);
  }

  // Attacco generico. opts: mul, flat, defMul, ignoreDef, pierce, atkAdd (ATK in più solo per questo colpo)
  function attack(g, u, t, opts) {
    opts = opts || {};
    if (u.hp <= 0 || t.hp <= 0) return 0;
    markFaced(u, t);
    if (u.card === 'adriano' && !u.form) addStatus(g, u, u, 'vibrOff', 1, 0, true);
    if (!opts.pierce) {
      if (has(t, 'invuln')) { log(g, `${nm(t)} è invulnerabile!`); ev(g, { type: 'status', uid: t.uid, text: 'IMMUNE' }); return 0; }
      if (has(t, 'evade') || has(t, 'fuga')) {
        t.st = t.st.filter(s => s.type !== 'evade'); // la fuga invece dura
        log(g, `${nm(t)} schiva il colpo!`); ev(g, { type: 'status', uid: t.uid, text: 'SCHIVATA' }); return 0;
      }
      if (t.card === 'celeste' && !t.form && t.cds[1] === 0) {
        t.cds[1] = 5;
        log(g, `${nm(t)} è una presenza eterea: il colpo la attraversa!`); ev(g, { type: 'status', uid: t.uid, text: 'SCHIVATA' }); return 0;
      }
    }
    let atk = (effAtk(g, u) + (opts.atkAdd || 0)) * (opts.mul || 1);
    const nx = get(u, 'nextAtkMul');
    if (nx) { atk *= nx.value; u.st = u.st.filter(s => s !== nx); }
    let ignoreDef = opts.ignoreDef;
    const fe = get(u, 'feint');
    if (fe) { ignoreDef = true; u.st = u.st.filter(s => s !== fe); log(g, `La finta riesce: ${nm(u)} elude la difesa!`); }
    const fu = get(u, 'fuga'); // rientro a sorpresa di Silvia
    if (fu) { opts = Object.assign({}, opts, { flat: (opts.flat || 0) + fu.value }); u.st = u.st.filter(s => s !== fu); log(g, `💨 ${nm(u)} rientra a sorpresa!`); }
    const w = weaponOf(u) || {};
    let def = ignoreDef ? 0 : effDef(g, t) * (opts.defMul || 1) - (w.pierceDef || 0);
    def = Math.max(-25, def);
    let dmg = atk * K / (K + def) * (0.9 + rand(g) * 0.2) + (opts.flat || 0) + (opts.basic && w.flat || 0);
    for (const s of u.st) if (s.type === 'dmgOut') dmg *= s.value;
    for (const s of t.st) if (s.type === 'dmgIn') dmg *= s.value;
    dmg *= fatigue(g);
    if (comboOn(g, u, t)) { dmg *= COMBO; log(g, `🔗 Combo su ${nm(t)}!`); ev(g, { type: 'status', uid: t.uid, text: 'COMBO' }); }
    if (g.combat2 && u.owner === g.turn && t.owner !== u.owner) g.combo[t.uid] = u.uid;
    const rf = get(t, 'reflect');
    if (rf && !opts.pierce) {
      log(g, `☯️ ${nm(t)} restituisce il colpo con il doppio della forza!`);
      ev(g, { type: 'status', uid: t.uid, text: 'RESPINTO' });
      const back = damage(g, u, dmg * rf.value, t);
      log(g, `${nm(u)} subisce il suo stesso colpo: −${back} PV`);
      return 0;
    }
    const dealt = damage(g, t, dmg, u);
    log(g, `${nm(u)} colpisce ${nm(t)}: −${dealt} PV`);
    if (opts.basic && w.stun && t.hp > 0 && rand(g) < w.stun) stun(g, t, u, 1);
    const c = get(t, 'counter');
    if (c && !opts.pierce && u.hp > 0) {
      t.st = t.st.filter(s => s !== c);
      const steal = Math.min(40, Math.round(u.hp * c.value));
      if (steal > 0) {
        log(g, `🎲 Contrattacco! ${nm(t)} ruba ${steal} PV a ${nm(u)}!`);
        damage(g, u, steal, t);
        if (t.hp > 0) heal(g, t, steal);
      }
    }
    return dealt;
  }

  // la carta si colpisce da sola con il proprio attacco (confusione, canto)
  function selfHit(g, f, mul) {
    const dmg = effAtk(g, f) * mul * K / (K + Math.max(-25, effDef(g, f))) * (0.9 + rand(g) * 0.2);
    const n = damage(g, f, dmg, f);
    log(g, `${nm(f)} si colpisce per sbaglio: −${n} PV`);
  }

  // ---------------------------------------------------------------- CREAZIONE PARTITA
  let uidSeq = 1;
  function makeFighter(cardId, owner) {
    const c = CARD[cardId];
    return {
      uid: 'f' + (uidSeq++) + '_' + owner, card: cardId, name: c.name, owner,
      hp: c.hp, maxHp: c.hp, baseAtk: c.atk, baseDef: c.def, rank: c.rank,
      st: [], cds: [0, 0], used: {}, faced: [], form: null, forget: false, acted: false,
    };
  }

  function createGame(opts) {
    const g = {
      seed: (opts.seed === undefined ? Math.floor(Math.random() * 2 ** 31) : opts.seed) | 0,
      players: [0, 1].map(i => {
        const p = opts.players[i];
        const fs = p.cards.map(id => makeFighter(id, i));
        // modalità storia: livello di ogni carta, +4% a PV, ATK e DEF per livello oltre il primo
        if (p.lv) fs.forEach((f, j) => { const k = 1 + 0.04 * ((p.lv[j] || 1) - 1); f.lv = p.lv[j] || 1; f.hp = f.maxHp = Math.round(f.maxHp * k); f.baseAtk = Math.round(f.baseAtk * k); f.baseDef = Math.round(f.baseDef * k); });
        // evoluzione: stadio 1-3 di ogni carta
        if (p.ev) fs.forEach((f, j) => { const e = Math.max(0, Math.min(EVO.length - 1, p.ev[j] | 0)); if (!e) return; const k = 1 + EVO[e].k; f.ev = e; f.hp = f.maxHp = Math.round(f.maxHp * k); f.baseAtk = Math.round(f.baseAtk * k); f.baseDef = Math.round(f.baseDef * k); });
        const syn = opts.synergies === false ? [] : synergiesFor(p.cards);
        fs.forEach(f => syn.forEach(x => x.apply(f)));
        const ter = TERRAIN[opts.terrain];
        if (ter && ter.apply) fs.forEach(ter.apply);
        const wp = p.weapon && WEAPON[p.weapon.id];
        const armed = wp && fs.find(f => f.card === p.weapon.card);
        if (armed) arm(armed, wp);
        if (p.boost) fs.forEach(f => { f.hp = f.maxHp = Math.round(f.maxHp * p.boost); f.baseAtk = Math.round(f.baseAtk * (1 + (p.boost - 1) / 2)); });
        return { name: p.name, cpu: p.cpu || null, field: fs.slice(0, FIELD_SIZE), reserve: fs.slice(FIELD_SIZE), ko: [], cards: p.cards.slice(), syn: syn.map(x => x.id) };
      }),
      gymEvents: opts.gymEvents !== false,
      armory: !!opts.armory,
      combat2: !!opts.combat2, combo: {},
      terrain: TERRAIN[opts.terrain] ? opts.terrain : null,
      turn: opts.first === undefined ? 0 : opts.first,
      turnNo: 1, actions: 0, winner: null, log: [], events: [], lastSpecial: null, silent: !!opts.silent, passes: 0,
    };
    // carte effetto: si pescano solo se la partita le prevede (le partite vecchie restano identiche)
    g.players.forEach(pl => {
      pl.usedFx = [];
      if (opts.combat2) pl.qi = 0;
      if (opts.armory) { pl.arms = []; pl.armsUsed = []; }
      if (!opts.effects) return;
      const pool = EFFECTS.map(x => x.id);
      pl.hand = [];
      while (pl.hand.length < HAND) pl.hand.push(pool.splice(Math.floor(rand(g) * pool.length), 1)[0]);
    });
    startTurn(g);
    return g;
  }

  function startTurn(g) {
    if (g.winner !== null) return;
    const p = g.players[g.turn];
    g.actions = 0;
    g.effectThisTurn = false;
    g.combo = {};
    for (const f of p.field.concat(p.reserve)) f.acted = false;
    ev(g, { type: 'turn', player: g.turn });
    const fat = fatigue(g);
    if (fat > 1 && g.turnNo % 2 === 1) {
      log(g, `😮‍💨 Fatica: i colpi fanno il ${Math.round((fat - 1) * 100)}% di danni in più.`);
      ev(g, { type: 'fatigue', pct: Math.round((fat - 1) * 100) });
    }
    // gli eventi si alternano: uno scatta nel turno di chi gioca per secondo, il successivo in quello di chi inizia
    if (g.gymEvents) {
      const every = (TERRAIN[g.terrain] && TERRAIN[g.terrain].eventEvery) || EVENT_EVERY;
      const round = Math.ceil(g.turnNo / 2), secondHalf = g.turnNo % 2 === 0;
      if (round % every === 0 && ((round / every) % 2 === 1) === secondHalf) gymEvent(g);
    }
    // danni nel tempo (bruciore, dolori)
    for (const f of team(g, g.turn).slice()) {
      for (const s of f.st.filter(x => x.type === 'dot')) {
        if (f.hp <= 0) break;
        const n = damage(g, f, s.value, null);
        log(g, `${nm(f)} soffre: −${n} PV`);
        if (s.grow) s.value = Math.min(10, s.value + s.grow); // la Zampata Perpetua fa sempre più male
      }
      for (const s of f.st) {
        if (s.type === 'regen' && f.hp > 0) heal(g, f, s.value); // Catering Abbestia
        if (s.type === 'growth' && s.at !== g.turnNo) s.value = Math.min(30, s.value + 5); // Apprendimento Istantaneo
      }
    }
    if (g.winner !== null) return;
    // se nessuno può agire il turno passa
    if (!canAct(g)) {
      g.passes++;
      if (g.passes > 8) {
        // stallo: vince chi ha più PV totali
        const hp = g.players.map(pl => pl.field.concat(pl.reserve).reduce((s, f) => s + f.hp, 0));
        g.winner = hp[0] >= hp[1] ? 0 : 1;
        log(g, `Stallo! ${g.players[g.winner].name} vince ai punti.`);
        return;
      }
      log(g, `${p.name}: nessuna carta può agire, turno saltato.`);
      endTurn(g);
    } else g.passes = 0;
  }

  function endTurn(g) {
    if (g.winner !== null) return;
    const me = g.turn;
    // durate degli effetti: scalano a fine turno di chi li ha applicati (non nel turno di applicazione)
    for (const f of allFighters(g)) {
      const next = [];
      for (const s of f.st) {
        if (s.src === me && s.at !== g.turnNo && !s.perm) s.dur--;
        if (s.dur > 0 || s.perm) next.push(s);
        else if (s.type === 'stun') next.push({ type: 'stunGuard', dur: 1, value: 0, src: me, at: g.turnNo, perm: false });
      }
      f.st = next;
    }
    // ricariche delle mosse: scalano a fine turno del proprietario
    for (const f of g.players[me].field.concat(g.players[me].reserve)) f.cds = f.cds.map(c => Math.max(0, c - 1));
    if (g.players[me].duoCd) g.players[me].duoCd--;
    g.turn = 1 - me;
    g.turnNo++;
    startTurn(g);
  }

  // ---------------------------------------------------------------- AZIONI
  function isStunned(f) { const s = get(f, 'fuga'); return has(f, 'stun') || !!s && s.dur > 1; }

  // può ancora fare un'azione "vera" (non gratuita) in questo turno?
  function canAct(g) {
    if (g.turnNo === 1 && g.actions >= FIRST_TURN_ACTIONS) return false;
    return team(g, g.turn).some(f => actorOptions(g, f).some(o => o.ok && !o.move.free));
  }

  // Elenco mosse di una carta con disponibilità e motivo.
  function actorOptions(g, f) {
    const out = [];
    const stunned = isStunned(f);
    const blocked = has(f, 'block');
    const done = f.acted || (g.turnNo === 1 && g.actions >= FIRST_TURN_ACTIONS);
    const basicTargets = targetsFor(g, f, BASIC);
    out.push({ i: -1, move: BASIC, ok: !done && !stunned && basicTargets.length > 0,
      why: done ? 'Ha già agito' : stunned ? 'Stordimento' : (basicTargets.length ? '' : 'Nessun bersaglio') });
    movesOf(f).forEach((m, i) => {
      let ok = true, why = '';
      if (m.passive) { ok = false; why = 'Passiva'; }
      else if (done && !m.free) { ok = false; why = 'Ha già agito'; }
      else if (g.turnNo === 1) { ok = false; why = 'Primo turno: solo attacchi'; }
      else if (stunned && !m.whileStunned) { ok = false; why = 'Stordimento'; }
      else if (blocked) { ok = false; why = 'Tecniche bloccate'; }
      else if (m.once && f.used[i]) { ok = false; why = 'Già usata'; }
      else if (m.maxUses && (f.used[i] || 0) >= m.maxUses) { ok = false; why = 'Già al massimo'; }
      else if (f.cds[i] > 0) { ok = false; why = `Ricarica: ${f.cds[i]}`; }
      else if (m.needsReserve && !g.players[f.owner].reserve.length) { ok = false; why = 'Nessuna riserva'; }
      else if (m.target === 'bottle' && !usableInner(g, f, bottleMove(g))) { ok = false; why = 'Nessuna mossa da catturare'; }
      else if (m.target === 'copy' && !copyOptions(g, f).length) { ok = false; why = 'Niente da copiare'; }
      else if (needsTarget(m) && !targetsFor(g, f, m).length) { ok = false; why = 'Nessun bersaglio'; }
      out.push({ i, move: m, ok, why });
    });
    if (g.combat2) {
      const ok = !done && !stunned && g.turnNo > 1 && g.players[f.owner].reserve.length > 0;
      out.push({ i: SWAP_I, move: SWAP, ok,
        why: done ? 'Ha già agito' : stunned ? 'Stordimento' : g.turnNo === 1 ? 'Primo turno: solo attacchi' : ok ? '' : 'Nessuna riserva' });
      const pl = g.players[f.owner];
      const why = done ? 'Ha già agito' : stunned ? 'Stordimento' : g.turnNo === 1 ? 'Primo turno: solo attacchi' : '';
      if (f.rank === 'A' && !f.fusion) pl.field.forEach((m, k) => {
        if (m === f || m.rank !== 'A' || m.fusion) return;
        const move = duoMove(g, f, m);
        const busy = why || (blocked ? 'Tecniche bloccate' : pl.duoCd ? `Ricarica: ${pl.duoCd}` : m.acted ? `${nm(m)} ha già agito` : isStunned(m) ? `${nm(m)} è stordito` : has(m, 'block') ? `${nm(m)} è bloccato` : needsTarget(move) && !targetsFor(g, f, move).length ? 'Nessun bersaglio' : '');
        out.push({ i: DUO_I - k, move, partner: m.uid, ok: !busy, why: busy });
      });
      if (!f.fusion) {
        const busy = why || (pl.fused ? 'Già usata' : !targetsFor(g, f, FUSE).length ? 'Nessuna carta libera' : '');
        out.push({ i: FUSE_I, move: FUSE, ok: !busy, why: busy });
      }
    }
    return out;
  }

  function usableInner(g, f, im) {
    if (!im) return false;
    if (im.needsReserve && !g.players[f.owner].reserve.length) return false;
    if (needsTarget(im) && !targetsFor(g, f, im).length) return false;
    return true;
  }

  function needsTarget(m) { return ['enemy', 'ally', 'any', 'anyOther', 'unfaced', 'enemyWeak', 'fuse'].includes(m.target); }

  function targetsFor(g, u, m) {
    const pierce = m.pierce;
    const visible = f => pierce || !has(f, 'hidden');
    switch (m.target) {
      case 'enemy': return enemies(g, u.owner).filter(visible);
      case 'enemyWeak': return enemies(g, u.owner).filter(visible).filter(f => f.rank !== 'L' && f.hp <= f.maxHp / 2);
      case 'unfaced': return enemies(g, u.owner).filter(visible).filter(f => !u.faced.includes(f.uid));
      case 'ally': return team(g, u.owner).filter(f => !(m.notRank && m.notRank.includes(f.rank)));
      case 'any': return field(g).filter(f => f.owner === u.owner || visible(f));
      case 'anyOther': return field(g).filter(f => f !== u && (f.owner === u.owner || visible(f)));
      case 'fuse': return team(g, u.owner).filter(f => f !== u && !f.acted && !f.fusion && !isStunned(f));
      default: return [];
    }
  }

  function refMove(ref) { return CARD[ref.card].moves[ref.i]; }

  function copyOptions(g, u) {
    const out = [];
    const from = movesOf(u).some(m => m.copyAllies) ? field(g).filter(f => f !== u) : enemies(g, u.owner);
    for (const e of from) {
      const c = cardOf(e);
      c.moves.forEach((m, i) => {
        if (m.passive || m.nocopy || !usableInner(g, u, m)) return;
        const key = c.id + ':' + i;
        if (!out.some(o => o.key === key)) out.push({ key, ref: { card: c.id, i }, from: e.name, move: m });
      });
    }
    return out;
  }
  function bottleMove(g) { return g.lastSpecial ? refMove(g.lastSpecial) : null; }

  // Tutte le azioni legali (per IA e controlli)
  function legalActions(g) {
    const acts = [];
    if (g.winner !== null) return acts;
    for (const f of team(g, g.turn)) {
      for (const o of actorOptions(g, f)) {
        if (!o.ok) continue;
        const m = o.move;
        if (m.target === 'copy' || m.target === 'bottle') {
          const inner = m.target === 'copy' ? copyOptions(g, f).map(x => x.ref) : [g.lastSpecial];
          for (const ref of inner) {
            const im = refMove(ref);
            if (!usableInner(g, f, im)) continue;
            if (needsTarget(im)) for (const t of targetsFor(g, f, im)) acts.push({ actor: f.uid, move: o.i, pick: ref, target: t.uid });
            else acts.push({ actor: f.uid, move: o.i, pick: ref, target: null });
          }
        } else if (needsTarget(m)) {
          for (const t of targetsFor(g, f, m)) acts.push({ actor: f.uid, move: o.i, target: t.uid });
        } else acts.push({ actor: f.uid, move: o.i, target: null });
      }
    }
    for (const x of effectOptions(g)) {
      if (x.target === 'none') acts.push({ effect: x.id, target: null });
      else for (const t of effectTargets(g, g.turn, x)) acts.push({ effect: x.id, target: t.uid });
    }
    for (const id of armOptions(g)) for (const t of armTargets(g, g.turn)) acts.push({ arm: id, target: t.uid });
    if (qiReady(g)) acts.push({ qi: true });
    return acts;
  }

  /** La carta può provare la leva con il suo attacco base? Una prova per turno, riuscita o no, e solo a mani nude. */
  function levaPronta(g, u) { return !!g.combat2 && g.levaAt !== g.turnNo && !weaponOf(u); }

  // a.leva: true = riuscita a tempo, false = mancata, assente = non provata (anche nei replay di prima)
  function doAction(g, a) {
    if (g.winner !== null) return false;
    if (a.effect) return playEffect(g, a);
    if (a.arm) return equipWeapon(g, a);
    if (a.qi) return useQi(g);
    const u = byUid(g, a.actor);
    if (!u || u.owner !== g.turn || u.hp <= 0) return false;
    const opt = actorOptions(g, u).find(o => o.i === a.move);
    if (!opt || !opt.ok) return false;
    const m = opt.move;
    const t = a.target ? byUid(g, a.target) : null;
    const mate = opt.partner ? byUid(g, opt.partner) : null;
    ev(g, { type: 'act', uid: u.uid, move: m.name, target: t ? t.uid : null });
    if (m.duo) ev(g, { type: 'duo', name: m.name, desc: m.desc, player: u.owner });

    // mossa effettivamente eseguita (copia / bottiglia)
    let exec = m, label = m.name;
    if (m.target === 'copy' || m.target === 'bottle') {
      exec = refMove(a.pick);
      label = `${m.name} → ${exec.name}`;
    }
    if (!m.basic && !m.swap && !m.fuse) log(g, m.duo ? `💫 ${nm(u)} e ${nm(mate)}: ${label}!` : `✨ ${nm(u)} usa ${label}!`);

    // confusione: può colpirsi da solo invece di agire (solo azioni offensive)
    const offensive = ['enemy', 'enemies', 'unfaced', 'enemyWeak'].includes(exec.target) || exec.basic || exec.offensive;
    const conf = get(u, 'confuse');
    if (conf && offensive && !m.free && rand(g) < conf.value) {
      log(g, `❓ Confusione: ${nm(u)} perde il controllo...`);
      selfHit(g, u, 0.5);
      ev(g, { type: 'status', uid: u.uid, text: 'CONFUSO' });
    } else if (m.basic) {
      const w = weaponOf(u) || {};
      const prova = a.leva !== undefined && levaPronta(g, u);
      if (prova) g.levaAt = g.turnNo;
      const leva = prova && a.leva === true;
      if (attack(g, u, t, { basic: true, mul: leva ? LEVA : w.twice || 1 }) > 0 && leva) { log(g, `🥋 ${nm(u)} chiude la leva!`); ev(g, { type: 'status', uid: t.uid, text: 'LEVA' }); }
      if (w.twice && t.hp > 0 && u.hp > 0) attack(g, u, t, { basic: true, mul: w.twice });
      if (w.cleave && u.hp > 0) {
        const o = enemies(g, u.owner).filter(f => f !== t && !has(f, 'hidden'));
        if (o.length) attack(g, u, o[Math.floor(rand(g) * o.length)], { basic: true, mul: w.cleave });
      }
    } else if (m.copyMul && exec !== m) {
      // copia "con meno forza" (Forma con VR): per la mossa copiata l'ATK vale solo copyMul
      const weak = { type: 'atkMul', dur: 1, value: m.copyMul, src: u.owner, at: g.turnNo, perm: false };
      u.st.push(weak);
      exec.use(g, u, t, a);
      u.st = u.st.filter(x => x !== weak);
      if (!exec.nocopy) g.lastSpecial = { card: exec.ref.card, i: exec.ref.i };
    } else {
      exec.use(g, u, t, a, mate);
      // la bottiglia di Carla cattura l'ultima mossa speciale usata
      if (!exec.nocopy) g.lastSpecial = { card: exec.ref.card, i: exec.ref.i };
    }
    if (m.selfStun && u.hp > 0) { addStatus(g, u, u, 'stun', m.selfStun, 0, true); log(g, `📖 ${nm(u)} è ancora assorto nello studio.`); }
    if (!m.basic) {
      if (m.once || m.maxUses) u.used[a.move] = (u.used[a.move] || 0) + 1;
      if (m.cd) u.cds[a.move] = m.cd + 1 - ((TERRAIN[g.terrain] || {}).cdBonus || 0);
    }
    if (!m.free) { u.acted = true; g.actions++; }
    // le tecniche di coppia e la fusione costano l'azione di entrambe le carte
    if (m.duo) { mate.acted = true; g.actions++; g.players[u.owner].duoCd = DUO_WAIT + 1; }
    if (m.fuse) g.actions++;
    checkWin(g);
    if (g.winner === null && !canAct(g)) endTurn(g);
    return true;
  }

  // il giocatore chiude il turno anche se qualche carta non ha agito
  function passTurn(g) { if (g.winner === null) endTurn(g); }

  // ---------------------------------------------------------------- INTELLIGENZA ARTIFICIALE
  // L'IA prova ogni azione possibile e simula il seguito della partita (fine del suo turno,
  // turno avversario, suo turno successivo) con attacchi base "intelligenti", poi valuta.
  function clone(g) { const c = JSON.parse(JSON.stringify(g)); c.silent = true; c.events = []; c.log = []; return c; }

  function expectedHit(g, u, t) {
    if (has(t, 'invuln') || has(t, 'evade') || has(t, 'fuga') || has(t, 'hidden') || has(t, 'reflect')) return 0;
    if (t.card === 'celeste' && !t.form && t.cds[1] === 0) return 0;
    const w = weaponOf(u) || {};
    let atk = effAtk(g, u) * (w.twice ? 2 * w.twice : 1);
    const nx = get(u, 'nextAtkMul'); if (nx) atk *= nx.value;
    const def = has(u, 'feint') ? 0 : Math.max(-25, effDef(g, t) - (w.pierceDef || 0));
    let d = atk * K / (K + def) + (w.flat || 0);
    for (const s of u.st) if (s.type === 'dmgOut') d *= s.value;
    for (const s of t.st) if (s.type === 'dmgIn') d *= s.value;
    return d * fatigue(g) * (comboOn(g, u, t) ? COMBO : 1);
  }

  // Anteprima dei danni di una mossa su un bersaglio: [minimo, massimo] oppure null se la mossa non colpisce direttamente.
  function previewDamage(g, u, m, t) {
    if (!m || !m.hit) return null;
    const h = m.hit;
    const blocked = !m.pierce && (has(t, 'invuln') || has(t, 'evade') || has(t, 'fuga') || has(t, 'reflect') || (t.card === 'celeste' && !t.form && t.cds[1] === 0));
    if (blocked) return [0, 0];
    const w = weaponOf(u) || {};
    const hits = m.basic && w.twice ? 2 : 1;
    let atk = (effAtk(g, u) + (h.atkAdd || 0)) * (h.mul || 1) * (hits === 2 ? w.twice : 1);
    const nx = get(u, 'nextAtkMul'); if (nx) atk *= nx.value;
    const ignore = h.ignoreDef || has(u, 'feint');
    const def = ignore ? 0 : Math.max(-25, effDef(g, t) * (h.defMul || 1) - (w.pierceDef || 0));
    const flat = (h.flat || 0) + (m.basic && w.flat || 0);
    let base = atk * K / (K + def), k = 1;
    for (const s of u.st) if (s.type === 'dmgOut') k *= s.value;
    for (const s of t.st) if (s.type === 'dmgIn') k *= s.value;
    k *= fatigue(g) * (comboOn(g, u, t) ? COMBO : 1);
    const lo = Math.max(1, Math.round((base * 0.9 + flat) * k)) * hits;
    const hi = Math.max(1, Math.round((base * 1.1 + flat) * k)) * hits;
    return [lo, hi];
  }

  // Nel seguito simulato ognuno usa l'attacco base o una mossa speciale che colpisce (la più forte pronta):
  // così le ricariche, i blocchi delle tecniche e le minacce avversarie pesano davvero.
  function rolloutStep(c) {
    if (qiReady(c)) { useQi(c); return; }
    let best = null, bestS = -Infinity;
    for (const u of team(c, c.turn)) {
      for (const o of actorOptions(c, u)) {
        const m = o.move;
        if (!o.ok || !m.hit || m.formula || !['enemy', 'unfaced', 'enemyWeak'].includes(m.target)) continue;
        for (const t of targetsFor(c, u, m)) {
          let d;
          if (m.basic) d = expectedHit(c, u, t);
          else { const r = previewDamage(c, u, m, t); d = r ? (r[0] + r[1]) / 2 : 0; }
          let sc = Math.min(d, t.hp) + (d >= t.hp ? 60 : 0) + (m.basic ? 0 : 6);
          if (!m.pierce) {
            const ct = get(t, 'counter'); if (ct) sc -= u.hp * ct.value * 1.2;
            if (has(t, 'reflect')) sc -= 150;
          }
          if (sc > bestS) { bestS = sc; best = { actor: u.uid, move: o.i, target: t.uid }; }
        }
      }
    }
    if (best) doAction(c, best); else endTurn(c);
  }

  function staticEval(g, me) {
    if (g.winner !== null) return g.winner === me ? 1e5 : -1e5;
    let v = 0;
    for (let p = 0; p < 2; p++) {
      const sign = p === me ? 1 : -1;
      const pl = g.players[p];
      if (pl.qi) v += sign * pl.qi * 0.5;
      for (const f of pl.field.concat(pl.reserve)) {
        if (f.hp <= 0) continue;
        v += sign * (f.hp + 35 + effAtk(g, f, 0.3) * 0.5 + Math.max(0, effDef(g, f, 0.3)) * 0.3);
        for (const s of f.st) {
          // un bonus di ATK permanente rende per tutto il resto della partita, ben oltre l'orizzonte della simulazione
          if (s.perm && s.type === 'atkAdd') v += sign * s.value * 1.5;
          if (s.type === 'dot') v -= sign * s.value * Math.min(s.dur, 3);
          if (s.type === 'regen') v += sign * s.value * Math.min(s.dur, 3);
          if (s.type === 'growth') v += sign * (s.value + 10);
          if (s.type === 'stun') v -= sign * 12;
          if (s.type === 'fuga') v += sign * 4 * s.dur;
          if (s.type === 'confuse') v -= sign * 8;
        }
      }
    }
    return v;
  }

  function rollout(g, a, me, horizon) {
    const c = clone(g);
    c.seed = (Math.random() * 2 ** 31) | 0;
    if (a.formula === undefined) a = Object.assign({}, a, { formula: rand(c) < 0.6 });
    doAction(c, a);
    const stop = g.turnNo + horizon;
    let guard = 0;
    while (c.winner === null && c.turnNo <= stop && guard++ < 60) rolloutStep(c);
    return staticEval(c, me);
  }

  // livello: 'facile' | 'normale' | 'difficile'
  function chooseAction(g, level) {
    const me = g.turn;
    const acts = legalActions(g);
    if (!acts.length) return null;
    level = level || 'normale';
    if (level === 'facile' && Math.random() < 0.3) return acts[Math.floor(Math.random() * acts.length)];
    const samples = level === 'difficile' ? 5 : level === 'normale' ? 2 : 1;
    const horizon = level === 'facile' ? 1 : 2;
    let best = null, bestV = -Infinity;
    for (const a of acts) {
      let v = 0;
      for (let s = 0; s < samples; s++) v += rollout(g, a, me, horizon);
      v /= samples;
      v += (Math.random() - 0.5) * (level === 'facile' ? 60 : 2);
      if (v > bestV) { bestV = v; best = a; }
    }
    if (best && best.formula === undefined) best = Object.assign({}, best, { formula: Math.random() < (level === 'facile' ? 0.3 : 0.6) });
    if (best && best.move === -1 && levaPronta(g, byUid(g, best.actor))) best = Object.assign({}, best, { leva: Math.random() < ({ facile: 0.2, difficile: 0.6 }[level] || 0.4) });
    return best;
  }

  // ---------------------------------------------------------------- SQUADRE
  // evs: stadio di evoluzione di ogni carta (facoltativo); ogni stadio costa 1 Punto Dojo in più
  function teamCost(ids, evs) { return ids.reduce((s, id, i) => s + CARD[id].cost + ((evs && evs[i]) || 0), 0); }

  // ---------------------------------------------------------------- EVOLUZIONE (stile Super Saiyan)
  // Tre stadi oltre la carta base: PV, ATK e DEF in più, aura più forte e +1 Punto Dojo di costo per stadio,
  // così una carta evoluta non sbilancia le sfide (valori provati con tools/evoluzione.js).
  const EVO = [
    { name: 'Base', k: 0 },
    { name: 'Risveglio', k: 0.16 },
    { name: 'Fiamma del Drago', k: 0.28 },
    { name: 'Ascesa del Tempio', k: 0.42 },
  ];

  // pool: elenco facoltativo di carte tra cui scegliere (per esempio solo quelle sbloccate)
  function randomTeam(rng, minCost, only) {
    rng = rng || Math.random;
    minCost = minCost === undefined ? BUDGET - 1 : minCost;
    for (let tries = 0; tries < 5000; tries++) {
      const pool = (only || CARDS.map(c => c.id)).slice();
      if (pool.length < TEAM_SIZE) return null;
      const pick = [];
      while (pick.length < TEAM_SIZE) {
        const i = Math.floor(rng() * pool.length);
        pick.push(pool.splice(i, 1)[0]);
      }
      const cost = teamCost(pick);
      if (cost <= BUDGET && cost >= minCost) return pick;
    }
    return minCost > 0 ? randomTeam(rng, minCost - 1, only) : null;
  }

  // ---------------------------------------------------------------- VERSIONE DELLE REGOLE
  // Impronta dei valori di gioco: un replay fatto con regole diverse potrebbe non tornare identico.
  const RULES = (() => {
    const s = JSON.stringify([CARDS.map(c => [c.id, c.cost, c.hp, c.atk, c.def]), WEAPONS, TERRAINS.map(t => t.id + t.desc), EFFECTS.map(x => x.id + x.desc)]);
    let h = 0;
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
    return (h >>> 0).toString(36);
  })();

  // ---------------------------------------------------------------- CARTE AGGIUNTE DA FUORI (pacchetto segreto)
  // Le funzioni del motore che le mosse delle carte aggiunte possono usare.
  const H = {
    rand, log, ev, nm, team, enemies, field, attack, damage, heal, stun, confuse, cleanse, clearAll,
    addStatus, selfHit, has, get, effAtk, effDef, isMaster, CONFUSE_CHANCE,
  };
  function addCards(list) {
    for (const c of list) {
      if (CARD[c.id]) continue;
      c.secret = true;
      CARDS.push(c); CARD[c.id] = c;
      c.moves.forEach((m, i) => { m.ref = { card: c.id, i }; });
    }
  }
  // immagini: di norma in img/, quelle del pacchetto segreto arrivano già pronte in memoria
  const IMG = {};
  const img = p => IMG[p] || 'img/' + p;

  const api = {
    K, TEAM_SIZE, FIELD_SIZE, BUDGET, RANKS, CARDS, CARD, BASIC,
    createGame, legalActions, doAction, levaPronta, chooseAction, actorOptions, targetsFor, copyOptions, bottleMove, refMove,
    needsTarget, effAtk, effDef, team, enemies, field, byUid, cardOf, movesOf, isStunned, isNegative,
    teamCost, randomTeam, EVO, clone, canAct, passTurn, expectedHit, SWAP, SWAP_I, QI_MOVE, QI_MAX, qiReady, fatigue, FATIGUE_ROUND,
    SYNERGIES, synergiesFor, GYM_EVENTS, EVENT_EVERY, previewDamage, isMaster,
    ELEMENTS, elementOf, DUO, FUSE, FUSE_I, TERRAINS, TERRAIN, WEAPONS, WEAPON, H, addCards, IMG, img, EFFECTS, EFFECT, effectOptions, effectTargets, armOptions, armTargets, RULES,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.STT = api;
})(typeof window !== 'undefined' ? window : globalThis);
