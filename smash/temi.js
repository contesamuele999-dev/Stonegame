// Ogni mossa speciale mostra quello che dice il suo nome: Piedi Lanosi mette la lana ai piedi, Gomiti di Ferro il ferro ai
// gomiti. Qui c'è il copione di ogni mossa e chi lo mette in scena; gli oggetti stanno in oggetti.js. Vale per le sfide e per Smash.
import * as THREE from '../vendor/three180.js';
import { costruisci } from './oggetti.js';

const { sin, cos, abs, PI, min, max, random } = Math, caso = (a, b) => a + random() * (b - a);

// ------------------------------------------------------------- i copioni
// su   = cosa compare addosso o attorno a chi fa la mossa: [modello, posto, opzioni]
// via  = cosa parte verso il bersaglio quando il colpo è vivo: [modello, opzioni] (torna: 1 = dal bersaglio a chi colpisce)
// giu  = cosa compare sul bersaglio colpito, come `su`
// muta = la pelle e i vestiti che cambiano materia: { c colore, k quanto, m metallo, r ruvido, da altezza da cui comincia, vena }
// Opzioni: n quanti, s grandezza, x y z spostamento, r raggio, vel giri, gira [x,y,z] rotazione al secondo, rot [x,y,z] di partenza,
//          dopo ritardo in secondi, vita durata, alza salita, sfasa differenza tra uno e l'altro.
const giro = (m, n, o) => [m, 'giro', { n, r: 0.85, y: 1.1, vel: 1.8, ...o }], getto = (m, n, o) => [m, 'getto', { n, y: 1.2, vita: 1.1, ...o }], cade = (m, n, o) => [m, 'cade', { n, vita: 1.6, ...o }];
export const TEMI = {
  // ---- i primi otto
  'Calma Sovrastante': { su: [['loto', 'terra', { s: 1.1 }], ['taiji', 'sopra', { s: 0.85, y: 0.15, gira: [0, 0, -1.6] }], cade('petalo', 10)], via: [['loto', { s: 0.35, alto: 0.7 }]], giu: [['loto', 'terra', { s: 0.8 }]] },
  'Rimprovero Costruttivo': { su: [['dito', 'davanti', { s: 1.15, x: 0.15, y: 0.42, rot: [0, -0.4, 0], dondola: 0.35 }], ['fumetto:Così no!', 'sopra', { x: 0.55, y: 0.05 }]], via: [['mattone', { n: 6, torna: 1, alto: 0.8, gira: [5, 3, 0] }]], fine: [['muretto', 'davanti', { s: 0.62, x: 0, y: -1.28, cresce: 1 }]] },
  'Spallata del Prodigio': { su: [['spallaccio', 'spallaColpo'], giro('nota', 4, { s: 0.8, y: 1.5 }), ['disco', 'dietro', { s: 2.6, y: 0.2, gira: [0, 0, -4] }]], giu: [getto('nota', 9), ['segno:奇', 'sopra', { y: 0.1 }]] },
  'Addestramento Anticinese': { su: [['manubrio', 'mani'], ['fascia', 'testa'], getto('goccia', 8, { y: 1.7, s: 0.8, dopo: 0.3 }), ['segno:一二三', 'sopra', { y: 0.12 }]] },
  'Perfezionismo Compulsivo': { su: [['lente', 'davanti', { s: 1.25, y: 0.3, x: 0.1, dondola: 0.3 }], ['squadra', 'dietro', { s: 2.2, x: -0.3, y: 0.3, dondola: 0.2 }]], via: [['croce:✗', { n: 3, s: 0.7, alto: 0.3 }]], giu: [['lente', 'fronte', { s: 1.5, y: 0.25 }], ['croce:✗', 'attorno', { n: 4, s: 0.7 }]] },
  'Disallineamento Temporale': { su: [giro('orologio', 5, { r: 1, s: 0.8, vel: -2.2, storto: 0.5 }), ['orologio', 'dietro', { s: 3.3, y: 0.1, x: -0.12, storto: 0.35 }], ['valigia', 'terra', { x: -0.7, y: 0.17 }]] },
  'Firma Urgente': { su: [['penna', 'manoColpo', { s: 1.4, y: 0.1, z: 0.05, rot: [PI, 0, 0] }], ['foglioFirma', 'davanti', { s: 1.1, x: 0.25, y: 0.2, dondola: 0.1 }]], via: [['foglioFirma', { n: 3, s: 0.7, alto: 0.5, gira: [0, 4, 1] }]], giu: [['foglioFirma', 'fronte', { s: 1.25, rot: [0, 0, 0.12] }], ['timbro', 'schiaccia', { s: 1.5 }]] },
  'Annotazione Omnidirezionale': { su: [giro('postit', 10, { r: 0.95, y: 1.15, vel: 3, onda: 0.45 }), ['penna', 'manoColpo', { s: 1.5, y: 0.12, z: 0.05, rot: [PI, 0, 0] }]], via: [['postit', { n: 5, alto: 0.4, gira: [0, 6, 3] }]], giu: [['postit', 'attorno', { n: 8, r: 0.42, s: 0.9 }]] },
  'Blocco Telematico': { su: [['schermo', 'davanti', { s: 0.95, x: 0.3, y: 0.3 }], ['schermo', 'dietro', { s: 1.4, x: -0.6, y: 0.5 }]], via: [['lucchetto', { s: 0.9, alto: 0.4, gira: [0, 6, 0] }]], giu: [['gabbia', 'terra', { cresce: 1 }], ['lucchetto', 'fronte', { s: 1.3 }]] },
  'Ventaglio Perforante': { su: [['ventaglio', 'dietro', { s: 2.8, y: -0.35, dondola: 0.35 }]], via: [['ventaglio', { s: 1.1, alto: 0.15, gira: [0, 0, 22], oltre: 1 }]], giu: [getto('petalo', 12)] },
  Videopatia: { su: [['telecamera', 'davanti', { s: 1.2, x: 0.1, y: 0.35, verso: 1 }], ['ciak', 'dietro', { s: 1.4, x: -0.65, y: 0.55 }]], giu: [['inquadratura', 'centro'], getto('goccia', 6, { y: 1.7, s: 0.6 })] },
  'Gomiti di Ferro': { su: [['gomitiera', 'gomiti', { s: 1.3 }], getto('scintilla', 10, { y: 1.3, s: 0.5 })], giu: [getto('scintilla', 10, { s: 0.6 })] },
  'Terza Persona Colloquiale': { su: [['fumetto:LEI', 'bocca', { s: 1.25 }]], via: [['fumetto:LEI', { n: 3, s: 0.8, alto: 0.25 }]], giu: [['fumetto:Lei?!', 'sopra', { x: 0.35 }]] },
  'Mutandone Dirompente': { su: [['mutandone', 'bacino', { s: 1.12 }], getto('sasso', 8, { y: 0.1, s: 0.6, dopo: 0.5 })], giu: [getto('sasso', 6, { y: 0.1, s: 0.5 })] },
  // ---- gli altri lottatori
  'Dolori Omnidirezionali': { su: [['dolore', 'attorno', { n: 6, s: 0.8, r: 0.55, palpita: 1 }], ['cerotto', 'attorno', { n: 3, r: 0.32 }]], via: [['saettaRossa', { n: 4, s: 0.8, alto: 0.4, gira: [0, 0, 8] }]], giu: [['dolore', 'attorno', { n: 5, palpita: 1 }], ['saettaRossa', 'assedio', { n: 6 }]] },
  'Organizzazione Confusionaria': { su: [giro('agenda', 4, { s: 0.9, vel: 3.4, onda: 0.5, storto: 1 }), giro('foglioFirma', 4, { s: 0.6, y: 1.6, vel: -2.6, storto: 1 })], via: [['agenda', { n: 3, s: 0.8, alto: 0.6, gira: [3, 6, 4] }]], giu: [giro('postit', 7, { r: 0.6, vel: 5, y: 1.7 }), ['segno:?', 'sopra']] },
  "Dominio dell'Infante": { su: [['zombino', 'schiera', { n: 5, s: 1.25, cresce: 1 }], ['ciuccio', 'sopra', { s: 1.7, dondola: 0.3 }]], via: [['zombino', { n: 5, s: 1.25, alto: 0.5, salta: 2, terra: 1, largo: 0.7 }]], giu: [['zombino', 'assedio', { n: 5, s: 1.2, y: 0, terra: 1 }]] },
  'Siculazione Distorta': { su: [['fumetto:Mizzica!', 'bocca', { s: 1.2, dondola: 0.35 }], giro('limone', 3, { y: 0.9 }), giro('cannolo', 3, { y: 1.35, vel: -2 })], via: [['arancino', { s: 1.2, alto: 0.8, gira: [6, 3, 0] }], ['cannolo', { n: 2, s: 1.1, alto: 0.6, gira: [0, 5, 6] }]], giu: [['fumetto:Ma che dici?', 'sopra', { dondola: 0.4 }], getto('limone', 4, { s: 0.7 })] },
  "Berserker dell'Ingiustizia": { su: [['elmo', 'testa', { s: 1.05 }], ['bilancia', 'dietro', { s: 2.3, y: 0.35, dondola: 0.25 }], ['dolore', 'sopra', { x: 0.3, s: 0.8, palpita: 1 }]], muta: { c: 0xd8261a, k: 0.4, da: 1.44 } },
  'Risposta Scazzata': { su: [['fumetto:Boh.', 'bocca', { s: 1.3 }], ['fumetto:Uff…', 'sopra', { x: -0.55, y: 0.1, s: 0.8, dopo: 0.3 }]], via: [['fumetto:Boh.', { s: 1.1, alto: 0.1 }]], giu: [['fumetto:…', 'sopra', { x: 0.3, s: 0.8 }]] },
  'Che Voglia di Vivere': { su: [['appassito', 'davanti', { s: 1.1, x: 0.35, y: -0.55 }], ['batteria', 'sopra', { palpita: 1 }], ['nuvolaNera', 'dietro', { y: 0.8, s: 0.9 }]], via: [['appassito', { s: 0.8, alto: 0.5, gira: [0, 0, 3] }]], giu: [['batteria', 'sopra', { palpita: 1 }], cade('foglia', 6)] },
  Spaccaossa: { su: [['osso', 'davanti', { s: 1.6, x: 0.2, y: 0.25, gira: [0, 0, 3] }]], giu: [['mezzoOsso', 'getto', { n: 2, s: 2, y: 1.4, forza: 0.7, vita: 1.2 }], ['mezzoOsso', 'getto', { n: 4, s: 0.9 }], ['grido:CRAC!', 'sopra', { x: 0.3 }]] },
  'Depressione Istantanea': { su: [['nuvolaNera', 'sopra', { y: 0.12, s: 0.8 }], cade('pioggia', 12, { r: 0.4 })], via: [['nuvolaNera', { s: 0.8, alto: 1.4 }]], giu: [['nuvolaNera', 'sopra', { y: 0.3, s: 1.25 }], cade('pioggia', 34, { r: 0.42, svelto: 1 })] },
  'Sparizione Ultragenitoriale': { su: [['carrozzina', 'terra', { x: 0.75, s: 1.1, rot: [0, -0.4, 0] }], ['ciuccio', 'sopra', { s: 1.3 }], ['torna', 'terra', { x: -0.05, z: 0.1, s: 1.15, dopo: 1.05, solo: 1 }]] },
  'Peluche Ipercoccoloso': { su: [['panda', 'braccia', { s: 1.1 }], ['cuore', 'attorno', { n: 5, r: 0.7, s: 0.7, alza: 0.4 }]], via: [['panda', { s: 1.25, alto: 0.8, gira: [0, 0, 1] }]], giu: [['panda', 'fronte', { s: 1.4, y: 0.1, dondola: 0.2 }], ['cuore', 'attorno', { n: 7, r: 0.7, alza: 0.7 }]] },
  'Pubblicità Fotogenica': { su: [['cartellone', 'fondo', { s: 1.1 }], ['fotocamera', 'davanti', { s: 1.1, x: 0.5, y: 0.35, verso: -1 }]], giu: [['inquadratura', 'centro'], getto('scintilla', 9, { s: 0.7 })] },
  'Chioma Rinata': { su: [['chioma', 'testa', { cresce: 1, entra: 0.5 }], ['scintilla', 'attorno', { n: 8, r: 0.6, y: 0.4, s: 0.6, palpita: 1 }]] },
  'Presenza Eterea': { su: [['velo', 'terra', { gira: [0, 1.4, 0] }], ['anima', 'attorno', { n: 3, r: 0.8, s: 0.6 }]], giu: [['anima', 'sopra', { s: 0.8, alza: 0.4 }]] },
  'Incazzatura Interstellare': { su: [['galassia', 'dietro', { s: 1.5, gira: [0, 0, 1.4] }], giro('pianeta', 2, { r: 1.05, vel: 2.6 }), giro('pianetino', 2, { r: 0.8, y: 1.6, vel: -3 }), ['dolore', 'sopra', { x: 0.28, palpita: 1 }]] },
  'Intenditrice Seriale': { su: [['carta', 'mazzo', { n: 7 }]], via: [['carta', { n: 5, s: 0.8, alto: 0.3, gira: [0, 9, 2] }]], giu: [['carta', 'attorno', { n: 5, s: 0.7 }]] },
  'Apprendimento Fulmineo': { su: [['libro', 'davanti', { s: 1.25, x: 0.2, y: 0.05, rot: [-0.5, 0, 0] }], ['saetta', 'cade', { n: 5, s: 1.2, vita: 0.6, svelto: 1, r: 0.3 }], ['saetta', 'sopra', { palpita: 1 }]], via: [['saetta', { n: 3, s: 0.9, alto: 0.2 }]], giu: [['saetta', 'assedio', { n: 5 }]] },
  'T-shirt Magistrali': { su: [['maglietta', 'davanti', { s: 1.2, x: 0.25, y: 0.1, dondola: 0.15 }]], via: [['maglietta', { n: 4, s: 0.9, alto: 0.7, gira: [2, 5, 3] }]], giu: [['maglietta', 'fronte', { s: 1.6 }], getto('maglietta', 3, { s: 0.6 })] },
  'Volto Marmoreo': { su: [getto('sasso', 6, { y: 1.6, s: 0.35, dopo: 0.5 })], muta: { c: 0xf2f0ea, k: 1, r: 0.28, da: 1.36, vena: 1 } },
  'Canto Apocalittico': { su: [['microfono', 'manoColpo', { s: 1.25 }], giro('nota', 5, { y: 1.6, r: 0.75 }), cade('meteora', 3, { r: 1.5, dietro: 1, vita: 1.2 })], via: [['nota', { n: 6, s: 1.1, alto: 0.5, largo: 0.5 }]], giu: [cade('meteora', 5, { r: 0.7, svelto: 1, vita: 0.9 }), getto('nota', 6)] },
  'Bagliore del Dan Tian': { su: [['ondaOro', 'dantian', { palpita: 1 }], ['ondaOro', 'anelli', { n: 4, y: 0.95 }]] },
  'Sudorazione Esplosiva': { su: [['goccia', 'attorno', { n: 14, r: 0.36, y: 0.3, s: 0.8, scola: 1 }], getto('goccia', 14, { y: 1.5, dopo: 0.35 })], via: [['goccia', { n: 9, s: 1.2, alto: 0.6, largo: 0.6 }]], giu: [getto('goccia', 26, { s: 1.3, forza: 1.4 })] },
  'Piedi Lanosi': { su: [['lana', 'piedi', { entra: 0.45, vita: 9 }], ['gomitolo', 'giro', { n: 3, r: 0.72, y: 0.35, vel: 2.2, gira: [3, 2, 0] }]], giu: [getto('gomitolo', 4, { s: 0.7 })] },
  'Vibrazione Ineluttabile': { su: [['onda', 'anelli', { n: 6, y: 1.05 }]], giu: [['onda', 'anelli', { n: 5, y: 1.05 }]] },
  'Ballo Dirompente': { su: [['sferaSpecchi', 'sopra', { y: 0.12, x: 0.55, gira: [0, 2.6, 0] }], ['pista', 'terra', { s: 0.95 }], giro('nota', 4, { y: 1.5 })], giu: [getto('nota', 6), getto('scintilla', 8, { s: 0.6 })] },
  'Ordine Silenzioso': { su: [['fumetto:Shhh…', 'bocca'], ['soldato', 'schiera', { n: 3, s: 1.3, cresce: 1 }]], via: [['fumetto:Shhh…', { s: 0.8, alto: 0.1 }]], giu: [['fumetto:…', 'sopra', { x: 0.3 }]] },
  'Sussurro Eterno': { su: [['soldato', 'schiera', { n: 7, s: 1.4, cresce: 1 }], ['fumetto:psss…', 'bocca', { s: 0.9 }], ['segno:∞', 'sopra', { x: -0.3 }]], via: [['soldato', { n: 7, s: 1.4, alto: 0.25, salta: 3, terra: 1, largo: 0.8 }]], giu: [['soldato', 'assedio', { n: 5, s: 1.2, y: 0, terra: 1 }]] },
  'Demassazione Fecale': { su: [['cartaIgienica', 'giro', { n: 3, r: 0.8, s: 1.1, vel: 4 }], ['nuvoletta', 'getto', { n: 8, y: 0.8, s: 0.7, tinta: 0, forza: 0.6 }]], magro: 0.74, giu: [['cartaIgienica', 'getto', { n: 3 }]] },
  'Potenziamento Tysoniano': { su: [['guantone', 'mani', { s: 1.25 }], ['luce:+10', 'sopra', { alza: 0.3 }], getto('stella', 6, { y: 1.5, s: 0.6 })] },
  'Diretto Tysoniano': { su: [['guantone', 'mani', { s: 1.25 }]], via: [['guantone', { s: 2.6, alto: 0, rot: [PI / 2, 0, 0], oltre: 1 }]], giu: [['grido:POW!', 'sopra'], getto('stella', 8, { s: 0.7 })] },
  'Manutenzione Post-Apocalittica': { su: [['chiave', 'manoColpo', { s: 1.4, y: 0.25, z: 0.03 }], giro('ingranaggio', 5, { r: 0.85, gira: [0, 0, 4] }), getto('scintilla', 8, { s: 0.4, dopo: 0.3 })], via: [['ingranaggio', { n: 2, alto: 0.6, gira: [0, 0, 9] }]], giu: [giro('ingranaggio', 3, { r: 0.6, gira: [0, 0, 5] }), ['chiave', 'fronte', { s: 1.2, gira: [0, 0, -5] }]] },
  'Cameraman Improvvisato': { su: [['telecamera', 'spallaColpo', { s: 1.05, y: 0.16, z: 0.02, dritta: 1 }], ['ciak', 'davanti', { s: 1.1, x: 0.5, y: 0.1, schiocca: 1 }]], giu: [['inquadratura', 'centro'], ['polaroid', 'attorno', { n: 3 }]] },
  'Gentilezza Ultrapremurosa': { su: [['fiorito', 'giro', { n: 6, r: 0.8 }], ['cuore', 'attorno', { n: 6, r: 0.55, s: 0.7, alza: 0.5 }]], via: [['tazza', { s: 1.3, alto: 0.6 }], ['cuore', { n: 3, s: 0.8, alto: 0.9 }]], giu: [['cuore', 'attorno', { n: 6, alza: 0.6 }], ['fiorito', 'fronte', { s: 1.2 }]] },
  'Saluto Caritatevole': { su: [['manona', 'dietro', { s: 1.8, x: -0.75, y: 0.45, sventola: 1 }], ['fumetto:Ciao, caro', 'bocca', { s: 1.05 }]], via: [['manona', { n: 2, s: 1.1, alto: 0.5 }], ['cuore', { n: 3, alto: 0.7, s: 0.7 }]], giu: [['cuore', 'attorno', { n: 4, alza: 0.5 }]] },
  'Ribaltamento Psicosomatico': { su: [['cervello', 'sopra', { s: 1, y: 0.1, gira: [3.2, 0, 0] }], ['frecce', 'dietro', { s: 1.3, gira: [0, 0, -4] }]], via: [['cervello', { s: 0.9, alto: 0.6, gira: [8, 0, 0] }]], giu: [['frecce', 'fronte', { s: 1.2, gira: [0, 0, -6] }], ['cervello', 'sopra', { rot: [PI, 0, 0] }]], capriola: 1 },
  'Creazione Marziale': { su: [['bagua', 'dietro', { s: 1.35, gira: [0, 0, 0.8] }], ['segno:太極拳', 'sopra', { y: 0.25 }]], giu: [['bagua', 'terraPiatta', { gira: [0, 0, 2] }]] },
  'Discendenza Impetuosa': { su: [['rotolo', 'dietro', { s: 1.35, y: 0.55 }], ['discepolo', 'schiera', { n: 7, s: 1.2, cresce: 1 }]], via: [['discepolo', { n: 7, s: 1.2, alto: 0.4, salta: 3, terra: 1, largo: 0.6 }]], giu: [['segno:陳', 'sopra', { s: 1.2 }], ['discepolo', 'assedio', { n: 5, y: 0, terra: 1 }]] },
  'Ciuffata Cosmica': { su: [['ciuffo', 'testa', { entra: 0.45, cresce: 1 }], ['galassia', 'dietro', { s: 1.4, y: 0.4, gira: [0, 0, 2] }], giro('stella', 6, { y: 1.8, r: 0.6 })], via: [['galassia', { s: 0.6, alto: 0.3, gira: [0, 0, 12] }], ['stella', { n: 6, alto: 0.6, largo: 0.6 }]], giu: [['galassia', 'fronte', { s: 0.9, gira: [0, 0, 7] }], getto('stella', 9)] },
  'Forma Universale': { su: [['galassia', 'dietro', { s: 1.8, y: 0.1, gira: [0, 0, 0.8] }], ['taiji', 'sopra', { y: 0.2, gira: [0, 0, 2] }], giro('pianeta', 2, { r: 1.05, s: 0.9 }), giro('pianetino', 3, { r: 0.75, y: 0.7, vel: -2.4 })], via: [['pianetino', { n: 2, alto: 0.8 }]], giu: [giro('pianeta', 1, { r: 0.6 }), giro('pianetino', 2, { r: 0.7, vel: -3 })] },
  'Onomotopia Disastrosa': { su: [['grido:SHUAAA!', 'bocca', { s: 1.5, palpita: 1 }], ['grido:IIII!', 'sopra', { x: -0.55, y: 0.05, dopo: 0.25 }]], via: [['grido:PAAA!', { s: 1.3, alto: 0.2 }]], giu: [['grido:PAAA!', 'fronte', { s: 1.4, y: 0.35 }], getto('stella', 6)] },
  'Vestiario Smemorato': { su: [['gruccia', 'davanti', { s: 1.5, x: 0.35, y: 0.5, dondola: 0.4 }], ['fumetto:E i vestiti?', 'sopra', { x: 0.4 }]], via: [['slip', { n: 2, torna: 1, s: 1.1, alto: 0.9, gira: [0, 4, 5] }], ['slipBlu', { n: 2, torna: 1, s: 1.1, alto: 1.2, gira: [0, 4, -5] }]], fine: [['slip', 'mazzo', { n: 5, s: 0.9 }]], giu: [['fumetto:Oh no!', 'sopra', { x: 0.3 }], giro('gruccia', 2, { r: 0.6 })] },
  'Presenza Ammazzatempo': { su: [['clessidra', 'davanti', { s: 1.5, x: 0.35, y: 0.05, gira: [0, 0, 3] }], ['orologio', 'dietro', { s: 2.8, y: 0.2, storto: 0.3 }], ['zampa', 'sopra', { s: 1.1, sventola: 1, x: 0.4 }]], via: [['orologio', { n: 3, s: 0.8, alto: 0.4, gira: [0, 5, 0] }]], giu: [['orologio', 'fronte', { s: 1.4 }], ['fumetto:Zzz…', 'sopra', { x: 0.35 }]] },
  'Zampata Perpetua': { su: [['zampa', 'davanti', { s: 1.5, x: 0.35, y: 0.35, sventola: 1 }]], via: [['zampa', { s: 1.9, alto: 0.6, gira: [0, 0, -3] }]], giu: [['graffi', 'fronte', { s: 1.4, y: 0.15, vita: 1.4 }], ['segno:∞', 'sopra']] },
  'Squartatrice di Anime': { su: [['lama', 'davanti', { s: 1.1, y: 0.1, gira: [0, 0, -9] }]], via: [['lama', { s: 1.2, alto: 0, gira: [0, 0, 20], oltre: 1 }]], giu: [['anima', 'coppia', { s: 1.25, y: 0.5, alza: 0.8, vita: 1.5 }], ['lama', 'fronte', { s: 1.5, rot: [0, 0, 1], vita: 0.35 }]] },
  'Pucciosità Illusoria': { su: [['occhioni', 'fronte', { s: 1.5, y: 0.62, z: 0.2, palpita: 1 }], ['cuore', 'attorno', { n: 6, r: 0.7, s: 0.7, alza: 0.4 }], giro('fiocco', 2, { y: 1.7, r: 0.6 })], via: [['cuore', { n: 5, alto: 0.6, largo: 0.4 }]], giu: [['occhioni', 'fronte', { s: 1.2, y: 0.6 }], ['cuore', 'attorno', { n: 6, alza: 0.5 }]] },
  'Massaggio Illusorio': { su: [['manoOro', 'coppia', { s: 1, y: 0.35, specchio: 1, impasta: 1 }], ['olio', 'davanti', { s: 1.2, x: 0.5, y: -0.1 }]], giu: [['manoOro', 'coppia', { s: 1, y: 0.45, specchio: 1, impasta: 1 }], ['fumetto:Ahi!', 'sopra', { x: 0.3 }], getto('scintilla', 6, { s: 0.5 })] },
  'Istinto Meridiano': { su: [['puntoLuce', 'meridiani', { palpita: 1 }], ['ago', 'attorno', { n: 8, r: 0.75, s: 1.1, storto: 0.6 }]], via: [['ago', { n: 6, s: 1.2, alto: 0.1, largo: 0.8, punta: 1 }]], giu: [['puntoLuce', 'meridiani', { palpita: 1 }], ['ago', 'attorno', { n: 6, r: 0.3, storto: 1.2 }]] },
  'Tuta Immanente': { su: [['tuta', 'centro', { s: 1.42, y: 0.15, scende: 1 }], ['scintilla', 'attorno', { n: 7, r: 0.6, s: 0.6, palpita: 1 }]], muta: { c: 0xd4ae62, k: 0.72, m: 0.55, r: 0.36, da: -1, a: 1.44, dopo: 0.35 }, giu: [getto('scintilla', 6)] },
  'Giovinezza Apparente': { su: [['torta', 'davanti', { s: 1.2, x: 0.35, y: -0.15 }], ['fumetto:18 anni!', 'sopra', { x: 0.45 }], ['occhiali', 'testa'], cade('coriandolo', 14, { colori: 1 })], via: [['ciuccio', { n: 3, s: 1.2, alto: 0.6, gira: [0, 4, 4] }]], giu: [['fumetto:Davvero?!', 'sopra', { x: 0.3 }], getto('coriandolo', 14, { colori: 1 })] },
  'Accento Inclusivo': { su: [['lettera:È', 'attorno', { n: 1, r: 0.7, y: 0.9 }], ['lettera:Ò', 'attorno', { n: 1, r: 0.7, y: 0.6, sfasa: 2 }], ['lettera:À', 'attorno', { n: 1, r: 0.7, y: 0.3, sfasa: 4 }], ['manona', 'davanti', { s: 1.2, x: 0.85, y: 0.45 }]], via: [['manona', { s: 1.5, alto: 0.6 }], ['lettera:Ù', { n: 2, alto: 0.4 }]], giu: [['manona', 'schiaccia', { s: 1.6, x: 0.18 }], ['fumetto:Amico mio!', 'sopra', { x: 0.35 }]] },
  'Forma con VR': { su: [['visore', 'testa'], ['schermo', 'giro', { n: 3, r: 1, s: 0.7, vel: 1.2 }], ['gabbia', 'terra', { s: 1.25, y: -0.1, cresce: 1 }]], via: [['schermo', { s: 0.6, alto: 0.2 }]], giu: [['gabbia', 'terra', { cresce: 1 }]] },
  'Parlantina Competente': { su: [['tocco', 'testa'], ['fumetto:Bla bla', 'bocca', { s: 1.2 }], ['fumetto:Inoltre…', 'sopra', { x: -0.55, y: 0.05, dopo: 0.25 }], giro('libro', 3, { s: 0.8 })], via: [['fumetto:bla', { n: 5, s: 0.65, alto: 0.4, largo: 0.6 }]], giu: [['fumetto:bla bla', 'attorno', { n: 3, s: 0.6 }], ['libro', 'schiaccia', { s: 1.3 }]] },
  'Discernimento Occulto': { su: [['cristallo', 'davanti', { s: 1.35, x: 0.25, y: 0.0 }], ['terzoOcchio', 'testa', { y: 0.165, z: 0.118, s: 1.1 }], ['occhio', 'dietro', { s: 1.9, y: 0.45, palpita: 1 }]], giu: [['occhio', 'sopra', { y: 0.2 }], getto('scintilla', 8, { s: 0.5 })] },
  'Distrazione Kundalinica': { su: [['serpente', 'terra', { gira: [0, -1.6, 0], cresce: 1, entra: 0.5 }], ['polaroidOm', 'mazzo', { n: 5 }]], via: [['polaroidOm', { n: 4, alto: 0.4, gira: [0, 5, 2] }]], giu: [['polaroidOm', 'attorno', { n: 5 }], ['segno:?', 'sopra']] },
  'Battuta Interrompente': { su: [['megafono', 'bocca', { s: 1.2, x: -0.32, y: -0.22, verso: 1 }], ['fumetto:Ah-ah!', 'bocca', { s: 1.2, x: 0.5, y: 0.1, dopo: 0.15 }]], via: [['fumetto:Ah-ah!', { n: 2, s: 0.9, alto: 0.3 }]], giu: [['stop', 'schiaccia', { s: 1.5 }]] },
  'Ascensione Divina': { su: [['aureola', 'testa', { vita: 9 }], ['aliL', 'schienaL', { s: 1.2, entra: 0.5 }], ['aliR', 'schienaR', { s: 1.2, entra: 0.5 }], ['raggio', 'terra'], cade('piuma', 9)], sale: 0.38, giu: [cade('piuma', 6)] },
  'Viaggio Iperuranico': { su: [['portale', 'dietro', { s: 1.5, gira: [0, 0, 3] }], ['solidi', 'terra', { y: 1.15, gira: [0, 1.6, 0] }], ['valigia', 'terra', { x: 0.6, y: 0.17 }]], via: [['solidi', { s: 0.55, alto: 0.2, gira: [3, 6, 0] }]], giu: [['portale', 'fronte', { s: 1.1, gira: [0, 0, 5] }]] },
  'Panza Ruspante': { su: [['panza', 'pancia', { entra: 0.5, molle: 1, vita: 9 }], ['gallina', 'terra', { x: 0.75, s: 1.25, rot: [0, -0.5, 0], becca: 1 }], ['gallina', 'terra', { x: -0.7, z: 0.35, s: 1.05, rot: [0, 0.6, 0], becca: 1 }], getto('piuma', 8, { s: 0.6, dopo: 0.4 })], giu: [getto('piuma', 12, { s: 0.7 })] },
  'An-spiegazione': { su: [['lavagna', 'fondo', { s: 1.15 }], ['segno:按', 'sopra', { y: 0.2, s: 1.3 }]], via: [['segno:按', { n: 3, s: 1.1, alto: 0.2 }]], giu: [['segno:按', 'attorno', { n: 4 }], ['fumetto:Eh?', 'sopra', { x: 0.3 }]] },
  "An-accetta dall'alto": { su: [['accetta', 'avambraccioColpo', { s: 1.25, entra: 0.4 }]], giu: [['accetta', 'schiaccia', { s: 2, rot: [0, -0.6, PI], alta: 1.3 }], getto('scintilla', 10)] },
  'Killing Taiji': { su: [['taijiLame', 'davanti', { s: 1.15, x: 0.3, y: 0.3, gira: [0, 0, -12] }], ['tazza', 'manoAltra', { s: 0.9, y: 0.14, z: 0.05 }], ['teiera', 'sopra', { s: 1.1, dondola: 0.3 }]], via: [['taijiLame', { s: 1.2, alto: 0.1, gira: [0, 0, -26], oltre: 1 }]], giu: [getto('scintilla', 12), ['tazza', 'getto', { n: 2 }]] },
  'Apprendimento Istantaneo': { su: [['lampadina', 'sopra', { s: 1.4, y: 0.12, palpita: 1, entra: 0.12 }], giro('fiore', 5, { r: 0.8 }), ['libro', 'davanti', { s: 1.1, x: 0.25, y: -0.05, rot: [-0.5, 0, 0] }]] },
  'Entusiasmo Costante': { su: [getto('coriandolo', 34, { colori: 1, y: 1.6, forza: 1.3 }), ['trombetta', 'giro', { n: 4, r: 0.8, storto: 0.6 }], ['grido:Evvai!', 'sopra']], via: [['coriandolo', { n: 14, colori: 1, alto: 0.8, largo: 0.8 }]], giu: [getto('coriandolo', 22, { colori: 1 }), ['grido:Dai!', 'sopra']] },
  'Sorriso Restaurante': { su: [['sorriso', 'sopra', { s: 1.35, y: 0.2, dondola: 0.25 }], ['cloche', 'davanti', { s: 1.05, x: 0.35, y: -0.1 }], ['luce:+', 'attorno', { n: 5, r: 0.65, alza: 0.5 }]], via: [['sorriso', { s: 0.8, alto: 0.6 }]], giu: [['sorriso', 'sopra', { s: 0.9 }], ['luce:+', 'attorno', { n: 5, alza: 0.6 }]] },
  'Accompagnamento Entusiasta': { su: [['pompon', 'mani', { s: 1.1 }], ['manona', 'coppia', { s: 1.1, y: 0.75, specchio: 1, applaude: 1 }], giro('nota', 4, { y: 1.5 })], via: [['nota', { n: 5, alto: 0.6 }]], giu: [getto('coriandolo', 14, { colori: 1 }), ['manona', 'coppia', { y: 0.6, specchio: 1, applaude: 1 }]] },
  'Catering Abbestia': { su: [['spaghetti', 'davanti', { s: 1.4, x: 0.35, y: 0 }], giro('pizza', 3, { y: 1.5 }), giro('panino', 3, { y: 0.8, vel: -2 }), ['cloche', 'sopra', { s: 0.9 }]], via: [['spaghetti', { s: 1.3, alto: 0.7, gira: [3, 0, 2] }], ['pizza', { n: 3, alto: 0.6, gira: [0, 0, 9] }], ['panino', { n: 3, alto: 1, gira: [5, 0, 3] }]], giu: [['spaghetti', 'sopra', { s: 1.3, y: -0.42, rot: [PI, 0, 0] }], getto('panino', 3, { s: 0.7 }), getto('pizza', 3, { s: 0.7 })] },
  'Attesa Scomoda': { su: [['sedia', 'terra', { x: 0.7, s: 1.15, rot: [0, -0.6, 0] }], ['orologio', 'dietro', { s: 2.2, y: 0.4 }], ['fumetto:Allora?', 'bocca']], via: [['occhio', { s: 0.7, alto: 0.2 }]], giu: [['occhio', 'attorno', { n: 3, r: 0.85, s: 0.75 }], ['orologio', 'sopra', { s: 0.8, y: 0.1 }]] },
  'Social Attack': { su: [['telefono', 'davanti', { s: 1.05, x: 0.45, y: 0.15, rot: [0, -0.25, 0] }], ['like', 'attorno', { n: 6, r: 0.75, alza: 0.7 }]], via: [['like', { n: 5, alto: 0.6, largo: 0.5 }]], giu: [['fari', 'terra', { s: 1 }], ['like', 'attorno', { n: 7, r: 0.75, alza: 0.8 }], ['telefono', 'fronte', { s: 0.55, x: 0.5, y: 0.2 }]] },
  'Foto-proiezione': { su: [['schermoFoto', 'fondo', { y: 1.65, s: 1.15 }], ['proiettore', 'terra', { x: 1.05, z: 0.35, rot: [0, PI + 0.55, 0], s: 0.9 }], ['polaroid', 'attorno', { n: 5, r: 0.85 }]] },
  "Fuga dall'Istruttore": { su: [['uscita', 'sopra', { s: 1.15, y: 0.1 }], ['fischietto', 'giro', { n: 2, r: 0.75, y: 1.6, s: 1.3 }], ['scarpa', 'corre', { n: 6, s: 1, dopo: 0.75, solo: 1 }]], giu: [getto('scarpa', 2)] },
  'Abbinata Ciana': { su: [['borsetta', 'manoAltra', { s: 1, y: -0.02, rot: [PI, 0, 0] }], giro('fiocco', 4, { r: 0.75 }), giro('gruccia', 3, { r: 0.9, y: 1.6, vel: -1.5 })], muta: { c: 0x3fd8e8, k: 0.62, da: -1, a: 1.44 }, via: [['fiocco', { n: 3, alto: 0.4, gira: [0, 0, 6] }]], giu: [giro('fiocco', 5, { r: 0.6, y: 1.8 }), ['fumetto:Tutto ciano?', 'sopra', { x: 0.35, y: 0.1 }]] },
  // ---- le figure di Kung Fu che in Smash fanno da speciali
  'Mani di nuvola': { su: [['nuvoletta', 'mani', { s: 1.15, y: 0.1 }], giro('nuvoletta', 4, { r: 0.7, s: 0.9 })], giu: [getto('nuvoletta', 4, { s: 0.6 })] },
  'Il drago striscia a terra': { su: [['drago', 'terra', { s: 0.75, gira: [0, -5, 0], entra: 0.15 }]], giu: [getto('scintilla', 6)] },
  'Doppio calcio ascendente': { su: [['razzo', 'piedi', { s: 1.1, y: -0.16, z: 0.03 }]], giu: [getto('stella', 6, { s: 0.7 })] },
  'Il Guardiano pesta il mortaio': { su: [['mortaio', 'terra', { s: 1.7, x: 0.5, y: 0.28, pesta: 1, fisso: 1 }], getto('sasso', 9, { y: 0.1, s: 0.7, dopo: 0.36 })], giu: [getto('sasso', 6, { y: 0.4, s: 0.5 })] },
  'Frusta semplice': { su: [['frusta', 'manoColpo', { s: 1.4, y: 0.12, rot: [0, -PI / 2, 0], schiocca: 1 }]], giu: [['grido:SCIAK!', 'sopra', { s: 0.9 }]] },
  'La gru bianca apre le ali': { su: [['aliL', 'schienaL', { s: 1.35, entra: 0.18, batte: 1 }], ['aliR', 'schienaR', { s: 1.35, entra: 0.18, batte: 1 }], cade('piuma', 7)], giu: [getto('piuma', 6)] },
  'La tigre scende dal monte': { su: [['artigli', 'mani', { s: 1.3 }]], giu: [['graffi', 'fronte', { s: 1.3, y: 0.15, vita: 0.7 }]] },
  'Calcio del turbine': { su: [['trottola', 'terra', { s: 1.5, y: 0.2, gira: [0, 22, 0] }]], giu: [getto('scintilla', 6)] },
  'Ago in fondo al mare': { su: [['ago', 'manoColpo', { s: 2.4, y: 0.2, z: 0.03, rot: [PI, 0, 0] }], cade('goccia', 9, { r: 0.6 }), getto('goccia', 8, { y: 0.2, dopo: 0.25 })], giu: [getto('goccia', 9)] },
  'La fenice apre le ali': { su: [['aliFuocoL', 'schienaL', { s: 1.35, entra: 0.18, batte: 1 }], ['aliFuocoR', 'schienaR', { s: 1.35, entra: 0.18, batte: 1 }], cade('piumaFuoco', 7)], giu: [getto('piumaFuoco', 6)] },
  'La fanciulla di giada alla spola': { su: [['spola', 'manoColpo', { s: 1.2, y: 0.15, rot: [0, -PI / 2, 0] }]], giu: [getto('scintilla', 5)] },
  "Spinta dell'orso": { su: [['zampaOrso', 'davanti', { s: 1.25, x: 0.35, y: 0, z: -0.1, rot: [0, 0, 0] }]], giu: [['zampaOrso', 'fronte', { s: 1.2, vita: 0.45 }]] },
  'Cannone verso il cielo': { su: [['cannone', 'terra', { s: 1.3, x: 0.5, fisso: 1 }], ['meteora', 'sparo', { s: 0.8, dopo: 0.12, vita: 0.9 }]], giu: [getto('stella', 6, { s: 0.7 })] },
  // ---- tecniche di coppia: tutto succede dove cade la sfera
  'Drago Gemello': { giu: [['dragoFuoco', 'terra', { s: 1.35, gira: [0, 3, 0], cresce: 1 }], ['drago', 'terra', { s: 1.1, rot: [0, PI, 0], gira: [0, 3, 0], cresce: 1 }]] },
  'Tifone Invisibile': { giu: [['vortice', 'terra', { s: 1.25, gira: [0, 9, 0], cresce: 1 }], giro('foglia', 9, { r: 0.9, vel: 8, onda: 0.8 })] },
  'Grande Muraglia': { giu: [['muraglia', 'fondo', { z: 0.35, cresce: 1, entra: 0.6 }]] },
  'Albero del Tao': { giu: [['albero', 'fondo', { z: 0.2, s: 1.25, cresce: 1, entra: 0.7 }], cade('petalo', 14, { r: 1.3 })] },
  'Tornado di Fiamme': { giu: [['vorticeFuoco', 'terra', { s: 1.3, gira: [0, 10, 0], cresce: 1 }], getto('piumaFuoco', 12)] },
  'Eruzione Marziale': { giu: [['vulcano', 'terra', { s: 1.2, cresce: 1 }], ['meteora', 'getto', { n: 9, y: 1.1, forza: 1.5, vita: 1.4, s: 0.7 }], getto('sasso', 10, { y: 1, forza: 1.3 })] },
  'Fenice del Bosco': { giu: [['fenice', 'sopra', { s: 1.35, y: -0.2, alza: 1, batte: 1 }], cade('piumaFuoco', 12, { r: 1 }), getto('foglia', 10)] },
  'Valanga Sospesa': { giu: [cade('neve', 26, { r: 1.2, svelto: 1, alta: 3.4, s: 1.4, posa: 1 }), cade('fiocconeve', 14, { r: 1.4 })] },
  'Danza delle Mille Foglie': { giu: [giro('foglia', 26, { r: 0.95, vel: 6, onda: 1.1, s: 1.15, gira: [3, 5, 2] }), giro('foglia', 16, { r: 0.55, y: 1.4, vel: -7, onda: 0.8, gira: [4, 2, 3] })] },
  'Radici Eterne': { giu: [['radici', 'terra', { s: 1.05, cresce: 1, entra: 0.6 }], getto('sasso', 9, { y: 0.1, s: 0.6 }), cade('foglia', 6)] },
};

// ------------------------------------------------------------- la messa in scena
const COLORI = [0xff3a5a, 0x3ac8ff, 0xffd24a, 0x5fe07a, 0xb04cff, 0xff8a2a];
const MERIDIANI = ['testa', 'collo', 'petto', 'vita', 'bacino', 'omeroL', 'omeroR', 'avambraccioL', 'avambraccioR', 'manoL', 'manoR', 'cosciaL', 'cosciaR', 'stincoL', 'stincoR', 'piedeL', 'piedeR'];
const salta = (k) => (k >= 1 ? 1 : 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2), liscia = (k) => k * k * (3 - 2 * k), stretto = (k) => max(0, min(1, k));

const FINTO = { l: { gruppo: { position: new THREE.Vector3(), rotation: { y: 1 }, visible: true } } };
/** `scena` = scena di three, `suolo(a)` = quota del pavimento sotto un attore. Un attore è chiunque abbia `l`, il suo lottatore. */
export function creaTemi(scena, { leggera = false, suolo = () => 0 } = {}) {
  const stampi = new Map(), vivi = new Set(), corpi = new Map(), q = new THREE.Quaternion(), v = new THREE.Vector3(); let voci = 0;
  const stampo = (n) => { let g = stampi.get(n); if (!g) stampi.set(n, g = costruisci(n)); return g; };
  const quanti = (n = 1) => (leggera && n > 5 ? Math.ceil(n * 0.6) : n);
  const via = (e) => { e.o.removeFromParent(); vivi.delete(e); };
  /** Un'entità: un oggetto, chi segue, quanto vive e come si muove. */
  function entra(modello, a, opz, muovi, padre = scena) {
    const o = stampo(modello).clone(); if (opz.colori) { o.traverse((m) => { if (m.isMesh) m.material = tinte(COLORI[voci % COLORI.length]); }); }
    const e = { o, a, t: -(opz.dopo ?? 0), vita: opz.vita ?? 7, entra: opz.entra ?? 0.2, esce: 0.24, s: opz.s ?? 1, opz, muovi, voce: voci++, fine: null, sulCorpo: padre !== scena, seme: random() * 6.28 };
    o.visible = false; o.scale.setScalar(0.001); if (opz.rot) o.rotation.set(...opz.rot); padre.add(o); vivi.add(e); return e;
  }
  const lucide = {}; const tinte = (c) => (lucide[c] ??= new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(1.3), side: THREE.DoubleSide }));
  const P = (a) => a.l.gruppo.position, lato = (a) => (sin(a.l.gruppo.rotation.y) >= 0 ? 1 : -1);
  // un campione invisibile per ogni materiale: si compilano con l'arena e la prima mossa non scatta
  for (const m of ['panda', 'lana', 'ingranaggio', 'anima', 'mattone', 'postit', 'taiji', 'segno:石']) { const g = stampo(m).clone(); g.visible = false; scena.add(g); }

  /** Osso, spostamento e lato per i posti addosso. */
  function addosso(posto, a) {
    const m = lato(a) > 0 ? 'R' : 'L', n = m === 'R' ? 'L' : 'R', L = { x: 0, y: 0, z: 0 };
    switch (posto) {
      case 'piedi': return ['piedeL', 'piedeR'].map((o) => [o, L]); case 'mani': return ['manoL', 'manoR'].map((o) => [o, L]);
      case 'gomiti': return ['L', 'R'].map((s) => ['avambraccio' + s, { ...L, lungo: s }]); case 'testa': return [['testa', { ...L, y: -0.03 }]];
      case 'bacino': return [['bacino', { ...L, y: -0.02 }]]; case 'pancia': return [['vita', { ...L, y: 0.02, z: 0.02 }]]; case 'dantian': return [['bacino', { ...L, y: 0.06, z: 0.19 }]];
      case 'manoColpo': return [['mano' + m, { ...L, z: 0.02 }]]; case 'manoAltra': return [['mano' + n, L]]; case 'avambraccioColpo': return [['avambraccio' + m, { ...L, lungo: m }]];
      case 'spallaColpo': return [['omero' + m, L]]; case 'schienaL': return [['petto', { ...L, x: 0.03, y: 0.08, z: -0.13 }]]; case 'schienaR': return [['petto', { ...L, x: -0.03, y: 0.08, z: -0.13 }]];
      case 'braccia': return [['petto', { ...L, y: 0.02, z: 0.3 }]]; case 'meridiani': return MERIDIANI.map((o) => [o, { ...L, z: 0.07 }]);
      default: return null;
    }
  }
  /** Mette in scena una riga del copione attorno ad `a`. */
  function metti([modello, posto, opz = {}], a, gruppo) {
    const { x = 0, y = 0, z = 0 } = opz, dir = lato(a), n = opz.n === undefined ? 1 : quanti(opz.n), nuovi = [], ossa = addosso(posto, a);
    if (ossa) {
      for (const [osso, d] of ossa) {
        const e = entra(modello, a, opz, null, a.l.ossa[osso]); e.o.position.set(d.x + x, d.y + y, d.z + z);
        if (d.lungo) { // lungo l'avambraccio: dal gomito verso la mano, con la punta all'indietro
          v.copy(a.l.ossa['mano' + d.lungo].position).normalize(); e.o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v);
        }
        if (opz.dritta) e.dritta = true; nuovi.push(e);
      }
      nuovi.forEach((e) => { e.gruppo = gruppo; }); return;
    }
    for (let i = 0; i < n; i++) {
      const k = n > 1 ? i / (n - 1) - 0.5 : 0, fase = (i / n) * PI * 2 + (opz.sfasa ?? 0); let muovi, e;
      switch (posto) {
        case 'terra': case 'fondo': muovi = (o, t, e2) => { const p = opz.fisso ? (e2.da ??= P(a).clone()) : P(a); o.position.set(p.x + x * dir, y + (opz.fisso ? (e2.base ??= suolo(a)) : suolo(a)), p.z + z + (posto === 'fondo' ? -1.25 : 0)); }; break;
        case 'terraPiatta': muovi = (o) => { const p = P(a); o.position.set(p.x, 0.04 + suolo(a), p.z); }; break;
        case 'dietro': muovi = (o) => { const p = P(a); o.position.set(p.x + x * dir, p.y + 1.25 + y, p.z - 0.85 + z); }; break;
        case 'davanti': muovi = (o, t) => { const p = P(a); o.position.set(p.x + (0.42 + x) * dir, p.y + 1.28 + y + sin(t * 3) * 0.03, p.z + 0.45 + z); }; break;
        case 'bocca': muovi = (o, t) => { const p = P(a); o.position.set(p.x + (0.72 + x) * dir, p.y + 1.88 + y + sin(t * 4) * 0.03, p.z + 0.3 + z); }; break;
        case 'fronte': case 'centro': muovi = (o) => { const p = P(a); o.position.set(p.x + x * dir, p.y + (posto === 'centro' ? 1.02 : 1.15) + y, p.z + (posto === 'centro' ? 0.4 : 0.55) + z); }; break;
        case 'sopra': muovi = (o, t) => { const p = P(a); o.position.set(p.x + x * dir + k * 0.7, p.y + 2.1 + y + sin(t * 3 + i) * 0.04 + (opz.alza ?? 0) * min(1, t), p.z + 0.1 + z); }; break;
        case 'giro': { const { r = 0.85, vel = 1.8, y = 1.1 } = opz; muovi = (o, t) => { const p = P(a), b = fase + t * vel; o.position.set(p.x + cos(b) * r, p.y + y + sin(b * 2 + i) * (opz.onda ?? 0.12), p.z + sin(b) * r * 0.8); }; break; }
        case 'attorno': { const r = opz.r ?? 0.6, b = fase + 0.5, h = 0.55 + ((i * 0.618) % 1) * 1.15 + y; muovi = (o, t) => { const p = P(a), q = opz.scola ? (t * 0.9 + i * 0.37) % 1 : 0; o.position.set(p.x + cos(b) * r, p.y + h + sin(t * 2.6 + i * 2) * 0.05 + ((opz.alza ?? 0) * ((t * 0.8 + i * 0.3) % 1.2)) - q * 0.6, p.z + 0.22 + sin(b) * r * 0.5); }; break; }
        case 'assedio': { const r0 = 1.5; muovi = (o, t) => { const p = P(a), r = r0 - liscia(min(1, t * 2.6)) * 0.95, b = fase + 0.4; o.position.set(p.x + cos(b) * r, opz.terra ? p.y + max(0, sin(t * 11 + i)) * 0.1 : p.y + 1.1 + sin(b * 2) * 0.45, p.z + sin(b) * r * 0.75); if (opz.terra) o.rotation.y = Math.atan2(p.x - o.position.x, p.z - o.position.z); else o.rotation.z = b + PI / 2; }; break; }
        case 'schiera': muovi = (o, t) => { const p = P(a); o.position.set(p.x - dir * (0.25 + (i % 2) * 0.35) + k * 1.9, p.y + max(0, sin(t * 9 + i)) * 0.05, p.z + (i % 2 ? 0.55 : -0.6)); o.rotation.y = dir * 0.9; }; break;
        case 'mazzo': muovi = (o) => { const p = P(a); o.position.set(p.x + dir * 0.5 + sin(k * 1.9) * 0.62, p.y + 0.72 + cos(k * 1.9) * 0.55, p.z + 0.42 + i * 0.012); o.rotation.z = -k * 1.5; }; break;
        case 'coppia': break;
        case 'anelli': muovi = (o, t, e2) => { const p = P(a), q = (t * 1.5 + i / n) % 1; o.position.set(p.x, p.y + y, p.z + 0.12); e2.fattore = 0.4 + q * 3.4; o.rotation.set(0, (i % 3) * 0.5 - 0.5, 0); e2.velo = 1 - q; }; break;
        case 'schiaccia': muovi = (o, t) => { const p = P(a), q = min(1, t / 0.16); o.position.set(p.x + x * dir, p.y + (opz.alta ?? 1.45) + (1 - q * q) * 1.3 + (t > 0.16 ? 0.09 * Math.exp(-t * 9) * abs(sin(t * 30)) : 0), p.z + 0.42); }; break;
        case 'sparo': muovi = (o, t) => { const p = P(a); o.position.set(p.x + 0.5 * dir, p.y + 0.9 + t * 9, p.z + 0.1); o.rotation.x = PI; }; break;
        case 'corre': muovi = (o, t) => { const p = P(a); o.position.set(p.x - dir * (t * 5 - i * 0.28), 0.12 + abs(sin(t * 14 + i * 1.6)) * 0.22, p.z + (i % 2 ? 0.2 : -0.05)); o.rotation.y = dir > 0 ? PI : 0; }; break;
        case 'getto': { const f = opz.forza ?? 1, b = random() * 6.28, sp = caso(0.6, 1.7) * f, vx = cos(b) * sp, vy = caso(1.8, 4) * f, vz = sin(b) * sp * 0.6 + 0.4, gx = caso(-7, 7), gz = caso(-7, 7), p0 = P(a).clone(); muovi = (o, t) => { o.position.set(p0.x + vx * t, max(0.06 + suolo(a), p0.y + y + vy * t - 5.6 * t * t), p0.z + 0.25 + vz * t); o.rotation.x = gx * t; o.rotation.z = gz * t; }; break; }
        case 'cade': { const r = opz.r ?? 0.8, bx = caso(-r, r), bz = caso(-r, r) * 0.6 - (opz.dietro ? 1.2 : -0.1), alta = opz.alta ?? 2.9, giu = opz.svelto ? caso(5, 6.5) : caso(1.3, 1.9), ritmo = opz.svelto ? alta / giu : (opz.vita ?? 1.6), da = random() * ritmo; muovi = (o, t) => { const p = P(a), q = opz.posa ? t - da * 0.7 : opz.svelto && opz.n > 12 ? (t + da) % ritmo : t - da * 0.5; o.visible = q >= 0; o.position.set(p.x + bx + (opz.svelto ? 0 : sin(q * 3 + i) * 0.12), max(suolo(a) + 0.05, p.y + alta - giu * q), p.z + bz); if (!opz.svelto) { o.rotation.x = q * 2 + i; o.rotation.z = sin(q * 2 + i); } }; if (opz.svelto && opz.n > 12 && !opz.posa) opz = { ...opz, vita: 3 }; break; }
        default: throw new Error('posto sconosciuto: ' + posto);
      }
      if (posto === 'coppia') { // due copie, una per lato: mani che applaudono o massaggiano, le due metà di un'anima
        for (const s of [-1, 1]) { const f = entra(modello, a, opz, (o, t, e2) => { const p = P(a), d = opz.applaude ? 0.16 + abs(sin(t * 9)) * 0.3 : opz.impasta ? 0.3 + sin(t * 8 + s) * 0.05 : 0.1 + min(0.5, t * 0.7); o.position.set(p.x + s * d, p.y + 1.1 + y + (opz.impasta ? sin(t * 8 + s * 1.5) * 0.07 : 0) + (opz.alza ?? 0) * t, p.z + 0.4); o.rotation.z = opz.specchio ? s * (opz.applaude ? 0.35 : 2.6) : -s * t * 0.9; o.rotation.y = opz.applaude ? -s * 0.9 : 0; e2.specchio = opz.specchio && s > 0; }); f.gruppo = gruppo; } continue;
      }
      e = entra(modello, a, opz, muovi); e.indice = i; e.gruppo = gruppo; if (posto === 'terraPiatta') { e.o.rotation.order = 'YXZ'; e.o.rotation.x = -PI / 2; }
      if (n > 1 && !['getto', 'cade', 'anelli'].includes(posto)) e.t -= i * min(0.045, 0.3 / n); if (opz.verso) e.o.rotation.y = dir * opz.verso * 1.25; else if (posto === 'terra' && opz.rot) e.o.rotation.y = opz.rot[1] * dir;
    }
  }
  /** Il materiale del corpo cambia: marmo, ferro, tinta. Torna com'era da solo. */
  function corpo(a, tema) { let c = corpi.get(a.l); if (!c) corpi.set(a.l, c = { l: a.l, k: 0, t: 0, magro: 1, su: 0, gira: 0 }); Object.assign(c, { t: 0, muta: tema.muta, voglio: 1, vMagro: tema.magro ?? 1, vSu: tema.sale ?? 0, resta: 9 }); const u = a.l.stato, m = tema.muta; if (m) { u.uMuta.value.set(m.c); u.uMutaK.value.set(0, m.m ?? 0, m.r ?? 0.6, m.vena ?? 0); u.uMutaY.value.set(m.da ?? -1, m.a ?? 9); } }
  function spegniCorpo(c) { c.l.stato.uMutaK.value.x = 0; c.l.gruppo.scale.set(1, 1, 1); corpi.delete(c.l); }

  const io = {
    ha: (n) => !!TEMI[n],
    /** Quanto ci mette ad arrivare quello che parte verso il bersaglio; 0 se non parte niente. */
    volo: (n) => (TEMI[n]?.via ? 0.42 : 0),
    /** Comincia la mossa: compare quello che si porta addosso. */
    inizia(n, a) { const T = TEMI[n]; if (!T) return; io.finisci(a, 0); for (const r of T.su ?? []) metti(r, a, 'su'); if (T.muta || T.magro || T.sale) corpo(a, T); },
    /** Dal colpo in poi: quello che vola da `a` verso `b` (o verso un punto davanti a lui). */
    lancia(n, a, b, punto, D = io.volo(n)) {
      const T = TEMI[n]; if (!T?.via) return 0;
      for (const [modello, o = {}] of T.via) for (let i = 0, m = quanti(o.n); i < m; i++) {
        const k = m > 1 ? i / (m - 1) - 0.5 : 0, dir = lato(a), h = o.terra ? 0 : 1.2, largo = o.largo ?? 0.3, da = new THREE.Vector3(), al = new THREE.Vector3();
        const e = entra(modello, a, { ...o, vita: D * (o.oltre ? 1.5 : 1), entra: 0.1, dopo: m > 1 ? i * 0.035 : 0 }, (p, t) => {
          const A = P(a), B = b ? P(b) : punto, r = t / D; da.set(A.x + dir * 0.45, A.y + h, A.z + 0.15); al.set(B.x, B.y + (o.terra ? 0 : 1.15), B.z + 0.2); if (o.torna) { v.copy(da); da.copy(al); al.copy(v); }
          p.position.lerpVectors(da, al, r); p.position.y += sin(min(1, r) * PI) * (o.alto ?? 0.3) * (1 + k * 0.5) + (o.salta ? abs(sin(r * PI * o.salta)) * 0.16 : 0) + (o.terra ? 0 : k * largo * 0.8 * sin(min(1, r) * PI)); p.position.z += k * largo * 2 * (o.terra ? 1 : sin(min(1, r) * PI));
          if (o.terra) p.rotation.y = Math.atan2(B.x - A.x, B.z - A.z); if (o.punta) p.rotation.z = dir * PI / 2;
        }); e.gruppo = 'via'; e.esce = 0.1; if (o.verso) e.o.rotation.y = dir * 1.25;
      }
      return D;
    },
    /** Il bersaglio è stato preso. `vita` = per quanto restano le cose addosso a lui. */
    colpito(n, b, vita = 0.95) { const T = TEMI[n]; if (!T) return; for (const [m, p, o] of T.giu ?? []) metti([m, p, { vita, ...o }], b, 'giu'); if (T.capriola) { let c = corpi.get(b.l); if (!c) corpi.set(b.l, c = { l: b.l, k: 0, magro: 1, su: 0 }); Object.assign(c, { t: 0, muta: null, voglio: 0, vMagro: 1, vSu: 0, resta: 0.6, gira: 1 }); } },
    /** Quel che resta a chi ha fatto la mossa quando il colpo è andato a segno. */
    dopo(n, a) { for (const [m, p, o] of TEMI[n]?.fine ?? []) metti([m, p, { vita: 0.9, ...o }], a, 'su'); },
    /** La mossa è finita: quello che aveva addosso se ne va dopo `resta` secondi. */
    finisci(a, resta = 0.15) { for (const e of vivi) if (e.a.l === a.l && e.gruppo === 'su' && !e.opz.solo && !(resta > 0 && e.opz.vita && !e.sulCorpo)) e.vita = min(e.vita, max(e.t, 0) + resta); else if (resta === 0 && e.a.l === a.l && e.gruppo === 'su') via(e); const c = corpi.get(a.l); if (c && !c.gira) c.resta = c.t + resta; },
    aggiorna(dt) {
      for (const c of corpi.values()) {
        c.t += dt; const acceso = c.voglio && c.t < c.resta && c.t > (c.muta?.dopo ?? 0) ? 1 : 0, passo = min(1, dt * 7);
        c.k += (acceso - c.k) * passo; c.magro += ((acceso ? c.vMagro : 1) - c.magro) * passo; c.su += ((acceso ? c.vSu : 0) - c.su) * passo * 0.6;
        if (c.muta) c.l.stato.uMutaK.value.x = c.k * c.muta.k; c.l.gruppo.scale.set(c.magro, 1, c.magro); c.l.gruppo.position.y += c.su;
        if (c.gira) { const r = liscia(stretto(c.t / 0.55)) * PI * 2; if (r < PI * 2) { const g = c.l.gruppo; g.rotation.order = 'ZYX'; g.rotation.z = r; g.position.x += sin(r) * 0.95; g.position.y += (1 - cos(r)) * 0.95; } else { c.l.gruppo.rotation.z = 0; c.gira = 0; } }
        if (c.t > c.resta && c.k < 0.01 && abs(c.magro - 1) < 0.01 && c.su < 0.005 && !c.gira) spegniCorpo(c);
      }
      for (const e of vivi) {
        e.t += dt; const { o, opz, t } = e; if (t < 0) { o.visible = false; continue; }
        const uscita = (t - e.vita) / e.esce; if (uscita >= 1) { via(e); continue; }
        o.visible = e.sulCorpo || opz.solo || e.a.l.gruppo.visible; const cr = stretto(t / e.entra); let s = (opz.cresce ? liscia(cr) : salta(cr)) * (uscita > 0 ? 1 - uscita : 1) * e.s;
        if (opz.palpita) s *= 1 + sin(t * 11 + e.voce) * 0.13; s = max(s, 0.001);
        const largo = e.fattore ?? 1; o.scale.set(s * largo * (e.specchio ? -1 : 1), s * (opz.cresce ? max(0.02, cr) : 1) * (opz.molle ? 1 + sin(t * 13) * 0.05 * Math.exp(-t) : 1) * largo, s * largo);
        if (opz.gira) { o.rotation.x += opz.gira[0] * dt; o.rotation.y += opz.gira[1] * dt; o.rotation.z += opz.gira[2] * dt; }
        e.muovi?.(o, t, e);
        if (opz.dondola) o.rotation.z = (opz.rot?.[2] ?? 0) + sin(t * 5 + e.voce) * opz.dondola * 0.6; if (opz.sventola) o.rotation.z = sin(t * 9) * 0.5; if (opz.storto) o.rotation.z = sin(e.seme + t * 1.4) * opz.storto; if (opz.becca) o.rotation.x = max(0, sin(t * 9 + e.voce)) * 0.5;
        if (opz.schiocca) o.rotation.x = -abs(sin(min(1, t * 2) * PI * 2)) * 0.35; if (opz.batte) o.rotation.y = sin(t * 14) * 0.35 * (e.o.position.x < 0 ? 1 : -1); if (opz.pesta) o.position.y += abs(sin(t * 10)) * 0.12; if (opz.scende) o.position.y += (1 - liscia(min(1, t * 2.4))) * 1.6; if (opz.scende && t > 0.5) e.vita = min(e.vita, t);
        if (e.dritta) { e.o.parent.getWorldQuaternion(q); o.quaternion.copy(q.invert()); q.setFromAxisAngle(v.set(0, 1, 0), lato(e.a) * 1.25); o.quaternion.multiply(q); }
        for (const n of o.children) if (n.name === 'giri') n.rotation.z = t * 9; else if (n.name === 'ore') n.rotation.z = t * 1.6;
      }
    },
    /** Toglie tutto subito e rimette a posto i corpi. */
    svuota() { for (const e of vivi) via(e); for (const c of [...corpi.values()]) { c.l.gruppo.rotation.z = 0; spegniCorpo(c); } },
    /** Prepara gli oggetti delle mosse che possono servire: si disegnano un attimo, grandi un millimetro, così la scheda video li ha già pronti. Vero se ce n'erano di nuovi. */
    prepara(nomi) { const s = new Set(); for (const n of nomi) { const T = TEMI[n]; if (T) for (const p of ['su', 'giu', 'via', 'fine']) for (const r of T[p] ?? []) s.add(r[0]); } const nuovi = [...s].filter((m) => !stampi.has(m)); for (const m of nuovi) entra(m, FINTO, { s: 0.001, vita: 0.4 }, null).o.position.set(0, 1, 0); return nuovi.length > 0; },
    libera() { io.svuota(); for (const g of stampi.values()) g.traverse((o) => { o.geometry?.dispose(); o.material?.map?.dispose(); if (o.material?.map) o.material.dispose(); }); stampi.clear(); for (const m of Object.values(lucide)) m.dispose(); },
    get quanti() { return vivi.size; },
  };
  return io;
}
