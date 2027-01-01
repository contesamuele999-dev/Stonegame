// Regole del picchiaduro: tutto a passi fissi di 1/60 di secondo, senza grafica né DOM.
// Così lo stesso codice gira nel gioco e nei test (node tools/test-smash.mjs).
//
// Misure in metri e secondi, tempi delle mosse in fotogrammi. x = lungo il ring, y = quota dei piedi.

import { ALTRI, TARATURA } from './schede.js';

export const TICK = 1 / 60;

export const REG = {
  gravita: 38, caduta: 15, cadutaRapida: 23,
  corsa: 7.5, accTerra: 72, frena: 78, attrito: 42, accAria: 24, ariaMax: 6.2, attritoAria: 12, // frena = lasciando la levetta o invertendo: ci si ferma dove si vuole
  salto: 13.2, saltoCorto: 8.6, salto2: 12.6, stacco: 4, sale: 9, // stacco = fotogrammi tra il tasto e il salto; sale = entro quanti, lasciando il tasto, il salto si accorcia
  mezzo: 0.36, altezza: 1.75,
  scudo: 60, scudoCala: 0.16, scudoCresce: 0.1, scudoRotto: 200, parata: 5, // parata perfetta: guardia alzata entro 5 fotogrammi dal colpo
  coda: 9, // un comando premuto in anticipo resta valido per 9 fotogrammi
  carica: 60, caricaMax: 1.45,
  frenata: 14.5, // il volo dopo un colpo rallenta di 14,5 m/s ogni secondo
  volo: 0.145, stordimento: 0.4, // dalla forza del colpo a velocità e fotogrammi senza controllo
  bordoInv: 26, bordoMax: 260, rientro: 70, rientroInv: 110,
};

// Il ring: terrazza del tempio più tre appoggi. Le stesse quote le usa la scenografia.
export const PALCO = {
  meta: 9.6,
  appoggi: [{ x: -5.6, y: 2.5, w: 4.2 }, { x: 5.6, y: 2.5, w: 4.2 }, { x: 0, y: 4.9, w: 4.6 }],
  fuori: { x: 18.5, sopra: 14.5, sotto: -8.5 },
  partenze: [-4.6, 4.6, -2, 2],
};

// da/a = fotogrammi in cui il colpo è vivo; x,y,r = dove colpisce rispetto ai piedi (x in avanti);
// ang = direzione del volo in gradi (0 avanti, 90 in alto, 180 indietro, -90 in basso);
// base e cresc = quanto si vola comunque e quanto conta la percentuale; g = i colpi dello stesso gruppo prendono una volta sola.
const c = (da, a, x, y, r, danno, ang, base, cresc, altro) => ({ da, a, x, y, r, danno, ang, base, cresc, g: 0, ...altro });

export const MOSSE = {
  // --- a terra, colpo leggero
  jab1: { nome: 'Pugno diretto', cinese: '直拳', dura: 17, colpi: [c(4, 6, 0.75, 1.3, 0.42, 2.5, 60, 14, 20)], poiDa: 7 },
  jab2: { nome: 'Pugno a catena', cinese: '連環拳', dura: 18, colpi: [c(4, 6, 0.8, 1.3, 0.42, 2.5, 60, 14, 20)], poiDa: 7, moto: [[2, 1.8]] },
  jab3: { nome: 'Spinta An', cinese: '按', dura: 31, colpi: [c(6, 9, 0.85, 1.25, 0.5, 5, 38, 44, 72)], moto: [[4, 3]] },
  avanti: { nome: 'Pugno coperto', cinese: '掩手肱拳', dura: 31, colpi: [c(9, 12, 0.95, 1.25, 0.46, 10, 36, 26, 82)], moto: [[6, 4.2]] },
  su: { nome: "Gallo d'Oro", cinese: '金雞獨立', dura: 27, colpi: [c(6, 11, 0.42, 1.45, 0.55, 8, 86, 34, 78)] },
  giu: { nome: 'Spazzata', cinese: '掃腿', dura: 25, colpi: [c(6, 10, 0.85, 0.22, 0.45, 7, 74, 36, 56)] },
  corsa: { nome: 'Gomitata in corsa', cinese: '頂心肘', dura: 33, colpi: [c(6, 14, 0.62, 1.2, 0.5, 9, 48, 48, 66)], moto: [[1, 9.5], [16, 3]] },
  // --- a terra, colpo forte: si carica tenendo premuto
  forte: { nome: 'Cannone', cinese: '炮捶', dura: 45, carica: 8, colpi: [c(16, 19, 1.05, 1.25, 0.56, 16, 38, 28, 97)], moto: [[13, 5.5]] },
  forteSu: { nome: 'Calcio doppio', cinese: '二起腳', dura: 46, carica: 6, colpi: [c(12, 15, 0.5, 1.5, 0.6, 4, 88, 40, 12), c(17, 22, 0.4, 2.15, 0.68, 12, 87, 34, 95, { g: 1 })] },
  forteGiu: { nome: 'Spazzata a ruota', cinese: '前後掃腿', dura: 44, carica: 5, colpi: [c(10, 13, 0.9, 0.25, 0.52, 13, 30, 30, 82), c(17, 21, -0.9, 0.25, 0.52, 13, 150, 30, 82)] },
  // --- in aria
  aria: { nome: 'Calcio del Loto', cinese: '擺蓮腳', dura: 38, aria: true, atterra: 7, colpi: [c(5, 10, 0.45, 0.95, 0.62, 9, 50, 30, 76), c(11, 22, 0.3, 0.95, 0.55, 5.5, 50, 24, 60)] },
  ariaAvanti: { nome: 'Calcio volante', cinese: '飛腳', dura: 40, aria: true, atterra: 11, colpi: [c(9, 15, 0.9, 0.95, 0.5, 11, 42, 30, 86)] },
  ariaDietro: { nome: 'Calcio a coda di tigre', cinese: '虎尾腳', dura: 36, aria: true, atterra: 10, colpi: [c(8, 12, -0.92, 0.95, 0.5, 13, 140, 30, 92)] },
  ariaSu: { nome: 'Mezzaluna', cinese: '倒踢', dura: 32, aria: true, atterra: 8, colpi: [c(6, 12, 0.15, 1.95, 0.62, 8, 82, 30, 78)] },
  ariaGiu: { nome: 'Pestone', cinese: '震腳', dura: 42, aria: true, atterra: 14, colpi: [c(12, 16, 0.1, -0.05, 0.5, 13, -80, 24, 80)] },
  // --- speciali di base, uguali per tutti finché una scheda non li cambia
  nuvole: { nome: 'Mani di nuvola', cinese: '雲手', dura: 52, aria: true, atterra: 16, impotente: true, colpi: [c(7, 11, 0.35, 1.2, 0.72, 4, 86, 58, 8), c(13, 17, 0.35, 1.3, 0.72, 2, 86, 54, 8, { g: 1 }), c(20, 25, 0.3, 1.5, 0.78, 6, 74, 46, 82, { g: 2 })], moto: [[6, 2.2, 17.5]], bordo: 12 },
  // --- Samuele Contessa
  videopatia: { nome: 'Videopatia', cinese: '按掌', dura: 44, colpi: [c(14, 17, 1.35, 1.25, 0.85, 6, 40, 26, 34, { ansia: 330, lampo: true })], ferma: true },
  gomiti: { nome: 'Gomiti di Ferro', cinese: '鐵肘', dura: 46, corazza: [6, 24], colpi: [c(16, 24, 0.72, 1.2, 0.56, 14, 40, 34, 84)], moto: [[14, 13], [26, 2]] },
  drago: { nome: 'Il drago striscia a terra', cinese: '雀地龍', dura: 48, basso: [6, 28], colpi: [c(9, 22, 0.85, 0.25, 0.48, 6, 80, 62, 10), c(28, 33, 0.7, 1.15, 0.6, 8, 68, 38, 80, { g: 1 })], moto: [[7, 10], [24, 2]] },
  // --- Chen Delang
  addestramento: { nome: 'Addestramento Anticinese', cinese: '運氣', dura: 58, ferma: true, potenzia: 44, colpi: [] },
  spallata: { nome: 'Spallata del Prodigio', cinese: '迎門靠', dura: 50, colpi: [c(19, 26, 0.55, 1.15, 0.56, 12, 36, 34, 78, { fora: true, prodigio: true })], moto: [[17, 14], [28, 2]] },
  tallone: { nome: 'Doppio calcio ascendente', cinese: '二起腳', dura: 50, aria: true, atterra: 16, impotente: true, colpi: [c(7, 12, 0.55, 1.2, 0.62, 6, 84, 60, 10), c(17, 24, 0.5, 1.7, 0.66, 9, 66, 40, 88, { g: 1 })], moto: [[6, 3.4, 17]], bordo: 12 },
  // --- Elia Moretton
  perfezionismo: { nome: 'Perfezionismo Compulsivo', cinese: '仙人指路', dura: 42, colpi: [c(13, 17, 1.3, 1.35, 0.8, 6, 40, 26, 34, { ansia: 330, lampo: true })], ferma: true },
  frusta: { nome: 'Frusta semplice', cinese: '單鞭', dura: 45, colpi: [c(14, 20, 0.95, 1.3, 0.56, 13, 38, 32, 84)], moto: [[10, 10], [22, 2]] },
  disallineamento: { nome: 'Disallineamento Temporale', cinese: '收功', dura: 62, ferma: true, dona: [44, { scorda: 28 }], colpi: [] },
  // --- Andrea
  calma: { nome: 'Calma Sovrastante', cinese: '站樁', dura: 48, ferma: true, corazza: [5, 40], dona: [18, { calma: 330 }], colpi: [c(30, 34, 0.35, 1.2, 1.05, 6, 45, 56, 26)] },
  rimprovero: { nome: 'Rimprovero Costruttivo', cinese: '抱虎推山', dura: 45, colpi: [c(15, 20, 0.95, 1.25, 0.6, 9, 36, 32, 66, { fragile: 300, assorbe: 300 })], moto: [[13, 9.5], [22, 2]] },
  gru: { nome: 'La gru bianca apre le ali', cinese: '白鶴亮翅', dura: 50, aria: true, atterra: 16, impotente: true, colpi: [c(7, 12, 0.4, 1.4, 0.7, 6, 84, 60, 10), c(16, 23, 0.3, 1.7, 0.74, 7, 70, 42, 84, { g: 1 })], moto: [[6, 3, 17.2]], bordo: 12 },
  tigre: { nome: 'La tigre scende dal monte', cinese: '猛虎下山', dura: 46, colpi: [c(11, 15, 0.8, 0.95, 0.55, 5, 62, 26, 18), c(21, 26, 0.95, 0.85, 0.62, 10, 46, 36, 80, { g: 1 })], moto: [[8, 7], [18, 9], [28, 2]] },
  // --- Strahinja Crnic
  dolori: { nome: 'Dolori Omnidirezionali', cinese: '點穴', dura: 44, ferma: true, colpi: [c(13, 26, 0, 1.1, 1.4, 1, 0, 0, 0, { veleno: 240, quieto: true, lampo: true })] },
  confusionaria: { nome: 'Organizzazione Confusionaria', cinese: '醉拳', dura: 52, colpi: [c(10, 13, 0.75, 1.25, 0.52, 3.5, 60, 16, 16), c(18, 21, 0.8, 1.1, 0.54, 3.5, 60, 16, 16, { g: 1 }), c(27, 32, 0.9, 1.25, 0.6, 8, 40, 34, 78, { g: 2, confuso: 240 })], moto: [[8, 4], [16, 4], [25, 6], [34, 2]] },
  turbine: { nome: 'Calcio del turbine', cinese: '旋風腳', dura: 46, colpi: [c(13, 17, 0.8, 1.2, 0.52, 9, 44, 32, 74), c(18, 24, -0.75, 1.2, 0.52, 8, 138, 30, 68, { g: 1 })] },
  // --- Katya
  firma: { nome: 'Firma Urgente', cinese: '判官筆', dura: 38, arnese: true, colpi: [c(11, 15, 1.1, 1.3, 0.6, 5, 40, 24, 32, { muto: 300, lampo: true })], ferma: true },
  annotazione: { nome: 'Annotazione Omnidirezionale', cinese: '穿掌', dura: 44, arnese: true, colpi: [c(15, 21, 1.2, 1.25, 0.62, 12, 38, 34, 84, { mira: true })], moto: [[13, 11], [23, 2]] },
  ago: { nome: 'Ago in fondo al mare', cinese: '海底針', dura: 46, arnese: true, colpi: [c(9, 15, 0.75, 0.35, 0.52, 6, 82, 60, 8), c(24, 29, 0.85, 1.4, 0.6, 9, 62, 38, 80, { g: 1 })], moto: [[22, 5], [30, 1]] },
  // --- Chicca Fossa
  blocco: { nome: 'Blocco Telematico', cinese: '擒拿', dura: 42, colpi: [c(12, 17, 1.0, 1.2, 0.64, 6, 62, 22, 18, { lento: 270, fragile: 270, lampo: true })], ferma: true },
  ventaglio: { nome: 'Ventaglio Perforante', cinese: '太極扇', dura: 50, arnese: true, colpi: [c(9, 12, 0.9, 1.35, 0.56, 3.5, 60, 16, 16, { fora: true }), c(17, 20, 0.95, 1.1, 0.56, 3.5, 60, 16, 16, { g: 1, fora: true }), c(27, 32, 1.05, 1.3, 0.62, 9, 40, 34, 82, { g: 2, fora: true })], moto: [[7, 7], [15, 7], [25, 8], [34, 2]] },
  fenice: { nome: 'La fenice apre le ali', cinese: '鳳凰展翅', dura: 52, arnese: true, aria: true, atterra: 15, impotente: true, colpi: [c(7, 11, 0.35, 1.2, 0.76, 4, 86, 58, 8), c(13, 17, 0.35, 1.3, 0.76, 3, 86, 54, 8, { g: 1 }), c(20, 25, 0.3, 1.5, 0.82, 7, 72, 46, 84, { g: 2 })], moto: [[6, 2.6, 17.8]], bordo: 12 },
  spola: { nome: 'La fanciulla di giada alla spola', cinese: '玉女穿梭', dura: 40, colpi: [c(8, 19, 0.7, 1.0, 0.56, 10, 64, 42, 74)], moto: [[6, 13], [21, 2]] },
  // --- Niccolò Cividini
  lei: { nome: 'Terza Persona Colloquiale', cinese: '抱拳禮', dura: 50, ferma: true, colpi: [c(16, 22, 0.95, 1.25, 0.8, 4, 40, 24, 30, { stordisce: 56, lampo: true })] },
  orso: { nome: "Spinta dell'orso", cinese: '熊推', dura: 50, corazza: [6, 24], colpi: [c(17, 25, 0.75, 1.15, 0.6, 14, 38, 34, 82)], moto: [[15, 12], [27, 2]] },
  cielo: { nome: 'Cannone verso il cielo', cinese: '衝天炮', dura: 50, aria: true, atterra: 16, impotente: true, colpi: [c(7, 12, 0.45, 1.3, 0.64, 7, 86, 62, 10), c(14, 22, 0.3, 1.95, 0.62, 8, 78, 42, 86, { g: 1 })], moto: [[6, 2.6, 17]], bordo: 12 },
  mutandone: { nome: 'Mutandone Dirompente', cinese: '震腳', dura: 54, dona: [22, { grinta: 420, tosto: 420 }], onda: 22, inAria: 'ariaGiu', colpi: [c(22, 27, 0.1, 0.3, 1.5, 8, 74, 42, 54, { terra: true })] },
  mortaio: { nome: 'Il Guardiano pesta il mortaio', cinese: '金剛搗碓', dura: 52, colpi: [c(22, 25, 0.1, 0.45, 0.7, 14, 80, 40, 80), c(22, 28, 0.2, 0.15, 1.9, 8, 72, 44, 60, { terra: true })], onda: 22, inAria: 'ariaGiu' },
};

// --- variazioni dei colpi normali. Nello stesso gruppo cambiano arto e figura, mai il momento in cui il colpo arriva: le dita non si confondono.
Object.assign(MOSSE, {
  // anelli delle sequenze leggere
  palmo1: { nome: 'Palmo al petto', cinese: '單推', dura: 17, colpi: [c(4, 6, 0.78, 1.3, 0.42, 2.5, 60, 14, 20)], poiDa: 7 },
  basso1: { nome: 'Calcio alla tibia', cinese: '踢腳', dura: 18, colpi: [c(4, 6, 0.8, 0.5, 0.46, 2.5, 62, 14, 20)], poiDa: 7 },
  gancio1: { nome: 'Gancio corto', cinese: '貫拳', dura: 18, colpi: [c(4, 6, 0.72, 1.35, 0.46, 2.5, 60, 14, 20)], poiDa: 7, moto: [[2, 2.4]] },
  gomito1: { nome: 'Gomito orizzontale', cinese: '橫肘', dura: 19, colpi: [c(5, 7, 0.62, 1.25, 0.5, 3, 60, 14, 20)], poiDa: 8, moto: [[2, 3.4]] },
  ginocchio1: { nome: 'Ginocchiata', cinese: '提膝', dura: 19, colpi: [c(5, 7, 0.6, 0.95, 0.5, 3, 62, 14, 20)], poiDa: 8, moto: [[2, 3.4]] },
  medio1: { nome: 'Calcio circolare', cinese: '橫踢', dura: 20, colpi: [c(5, 7, 0.82, 1.05, 0.48, 3, 60, 14, 20)], poiDa: 8, moto: [[2, 2]] },
  montante1: { nome: 'Montante', cinese: '衝天捶', dura: 31, colpi: [c(6, 9, 0.66, 1.45, 0.54, 5, 76, 46, 70)], moto: [[3, 3.4]] },
  frontale1: { nome: 'Calcio di tallone', cinese: '蹬腳', dura: 32, colpi: [c(7, 10, 0.95, 1.05, 0.5, 5.5, 36, 44, 74)], moto: [[4, 2.6]] },
  giro1: { nome: 'Gomito girato', cinese: '轉身肘', dura: 34, colpi: [c(8, 11, 0.7, 1.25, 0.54, 6, 42, 44, 74)], moto: [[4, 4]] },
  // chiusure: durante una sequenza leggera, il tasto forte
  chiudiMontante: { nome: 'Montante a chiudere', cinese: '衝天捶', dura: 37, colpi: [c(9, 13, 0.66, 1.5, 0.58, 9, 80, 38, 84)], moto: [[6, 5]] },
  chiudiMartello: { nome: "Gancio dall'alto a chiudere", cinese: '劈捶', dura: 37, colpi: [c(9, 12, 0.85, 1.3, 0.54, 9, 34, 36, 84)], moto: [[6, 5]] },
  chiudiCalcio: { nome: 'Calcio laterale a chiudere', cinese: '側踹', dura: 38, colpi: [c(9, 13, 0.98, 1.15, 0.52, 9, 36, 36, 84)], moto: [[5, 4]] },
  // leggero in avanti
  gancio: { nome: 'Gancio', cinese: '貫拳', dura: 31, colpi: [c(9, 12, 0.85, 1.35, 0.52, 10, 42, 26, 82)], moto: [[6, 5]] },
  frontale: { nome: 'Calcio di tallone', cinese: '蹬腳', dura: 32, colpi: [c(9, 12, 0.98, 1.1, 0.48, 9.5, 34, 27, 82)], moto: [[5, 3.4]] },
  gomitoAvanti: { nome: "Gomito che entra", cinese: '頂肘', dura: 31, colpi: [c(9, 13, 0.7, 1.25, 0.52, 10.5, 38, 26, 80)], moto: [[5, 7]] },
  ginocchioAvanti: { nome: 'Ginocchiata in avanzata', cinese: '進步膝', dura: 31, colpi: [c(9, 13, 0.66, 1.0, 0.54, 10, 56, 28, 78)], moto: [[5, 7]] },
  // leggero in su, in giù, in corsa
  montante: { nome: 'Montante', cinese: '衝天捶', dura: 28, colpi: [c(6, 11, 0.46, 1.55, 0.56, 8, 84, 34, 78)] },
  gomitoSu: { nome: 'Gomito al mento', cinese: '挑肘', dura: 27, colpi: [c(6, 11, 0.44, 1.45, 0.55, 8, 82, 34, 78)] },
  basso: { nome: 'Calcio alla caviglia', cinese: '低踢', dura: 25, colpi: [c(6, 10, 0.82, 0.32, 0.46, 7, 72, 36, 56)] },
  terra: { nome: 'Pugno a terra', cinese: '栽捶', dura: 26, colpi: [c(6, 10, 0.72, 0.45, 0.5, 7, 70, 36, 56)] },
  ginocchioCorsa: { nome: 'Ginocchiata in corsa', cinese: '衝膝', dura: 33, colpi: [c(6, 14, 0.6, 1.05, 0.52, 9, 56, 48, 64)], moto: [[1, 9.5], [16, 3]] },
  calcioCorsa: { nome: 'Calcio laterale in corsa', cinese: '跑步踹', dura: 34, colpi: [c(6, 13, 0.85, 1.1, 0.46, 9, 42, 48, 66)], moto: [[1, 9], [15, 3]] },
  // forte
  martello: { nome: "Gancio dall'alto", cinese: '劈捶', dura: 45, carica: 8, colpi: [c(16, 19, 0.95, 1.3, 0.58, 16.5, 34, 28, 97)], moto: [[13, 6]] },
  calcioLato: { nome: 'Calcio laterale', cinese: '側踹', dura: 46, carica: 8, colpi: [c(16, 20, 1.05, 1.15, 0.54, 16, 36, 28, 97)], moto: [[13, 4.5]] },
  calcioLoto: { nome: 'Calcio del loto a mezzaluna', cinese: '擺蓮腿', dura: 46, carica: 8, colpi: [c(16, 20, 0.88, 1.35, 0.6, 15.5, 46, 28, 97)], moto: [[13, 5]] },
  gomitoGiro: { nome: 'Gomito girato', cinese: '轉身肘', dura: 46, carica: 8, colpi: [c(16, 20, 0.75, 1.25, 0.6, 16.5, 38, 28, 96)], moto: [[12, 8]] },
  // forte in su e in giù
  montanteForte: { nome: 'Il pugno buca il cielo', cinese: '衝天炮', dura: 45, carica: 6, colpi: [c(12, 15, 0.55, 1.1, 0.6, 4, 88, 40, 12), c(17, 22, 0.42, 1.95, 0.66, 12, 86, 34, 95, { g: 1 })] },
  pestone: { nome: 'Piede che trema', cinese: '震腳', dura: 44, carica: 5, colpi: [c(10, 13, 0.55, 0.45, 0.62, 13, 32, 30, 82), c(10, 15, -0.55, 0.3, 0.62, 13, 148, 30, 82)], onda: 10 },
  // in aria
  ginocchioVolo: { nome: 'Ginocchiata volante', cinese: '飛膝', dura: 40, aria: true, atterra: 11, colpi: [c(9, 16, 0.6, 1.05, 0.56, 11, 50, 30, 84)] },
  pugnoVolo: { nome: 'Pugno in volo', cinese: '飛捶', dura: 40, aria: true, atterra: 11, colpi: [c(9, 14, 0.85, 1.15, 0.5, 11, 40, 30, 86)] },
  // --- presa: batte la guardia, e se il tempo è giusto diventa una leva
  presa: { nome: 'Presa', cinese: '擒拿', dura: 36, colpi: [c(6, 9, 0.62, 1.2, 0.38, 0, 0, 0, 0, { presa: true })], moto: [[3, 3.6]] },
});

/** Sequenze del colpo leggero: pugni, gomiti, ginocchia e calci mescolati. A ogni raffica ne esce una diversa. */
export const SERIE = [
  ['jab1', 'jab2', 'jab3'], ['palmo1', 'gomito1', 'ginocchio1', 'montante1'], ['jab1', 'gancio1', 'frontale1'], ['basso1', 'jab2', 'gomito1', 'giro1'],
  ['jab1', 'ginocchio1', 'gancio1', 'frontale1'], ['palmo1', 'medio1', 'giro1'], ['basso1', 'gancio1', 'ginocchio1', 'montante1'], ['palmo1', 'jab2', 'medio1', 'jab3'],
];
const CHIUSURE = ['chiudiMontante', 'chiudiMartello', 'chiudiCalcio'], CORSE = ['corsa', 'ginocchioCorsa', 'calcioCorsa'];

/** Le leve dello stile Chen (擒拿): due corpi, una figura sola. Tempi in fotogrammi.
    crac = [fotogramma, danno] prima del colpo finale; lui = dove sta l'avversario: [fotogramma, avanti, su]; gira = alla fine chi tiene guarda dall'altra parte. */
const leva = (nome, cinese, dura, finale, crac, lui, altro) => ({ nome, cinese, dura, ferma: true, colpi: [finale], leva: { crac, lui, ...altro } });
Object.assign(MOSSE, {
  levaFilo: leva("Il filo d'oro avvolge il polso", '金絲纏腕', 112, c(76, 77, 0.9, 1, 0.5, 10, 36, 48, 78), [[28, 4]], [[0, 0.78, 0], [28, 0.74, 0], [76, 0.84, 0]]),
  levaSchiena: leva('Lampo attraverso la schiena', '閃通背', 104, c(66, 67, 0.9, 0.3, 0.5, 11, 62, 52, 74), [[26, 3]], [[0, 0.78, 0], [30, 0.42, 0], [40, 0.24, 0.42], [48, -0.12, 0.72], [57, -0.66, 0.42], [66, -0.95, 0]], { gira: true, onda: true }),
  levaPiccola: leva('Piccola presa e colpo', '小擒打', 112, c(78, 79, 0.7, 1.5, 0.5, 8, 64, 48, 78), [[26, 3], [54, 4]], [[0, 0.78, 0], [26, 0.8, 0], [54, 0.66, 0], [78, 0.68, 0]]),
  levaCriniera: leva('Separare la criniera al cavallo', '野馬分鬃', 116, c(80, 81, 0.9, 0.3, 0.5, 9, 68, 52, 74), [[50, 5]], [[0, 0.78, 0], [30, 0.6, 0], [50, 0.02, 0], [80, 0.02, 0]], { onda: true }),
  levaSpalla: leva('La schiena si piega e colpisce', '背折靠', 104, c(64, 65, 0.6, 1.2, 0.5, 11, 32, 50, 80), [[32, 4]], [[0, 0.78, 0], [32, 0.44, 0], [54, 0.42, 0], [64, 0.36, 0]]),
});
export const LEVE = Object.keys(MOSSE).filter((k) => MOSSE[k].leva);
/** Con una direzione si sceglie la leva, senza ne esce una a sorte. */
const LEVA_DI = { avanti: 'levaCriniera', dietro: 'levaSchiena', su: 'levaSpalla', giu: 'levaFilo' };
/** Presa: il cerchio si chiude tra `da` e `a`; chi è preso può liberarsi una volta sola, tra `scappa[0]` e `scappa[1]`. */
export const PRESA = { da: 17, a: 27, fine: 36, scappa: [4, 15], contro: 30 };

/** Le figure dell'attacco normale nelle sfide con le carte: solo Taijiquan stile Chen, dalla Laojia Yilu e dalla Paochui (Erlu).
    [nome, ideogrammi, mossa che ha già la posa oppure niente se la posa è sua, colpi, durata]. In Smash non si usano. */
const FIGURE_CHEN = {
  yanshou: ['Pugno coperto', '掩手肱拳', 'avanti'], danbian: ['Frusta semplice', '單鞭', 'frusta'], daodui: ['Il Guardiano pesta il mortaio', '金剛搗碓', 'mortaio', [c(22, 26, 0.5, 0.5, 0.7, 14, 80, 40, 80)]],
  xuanfeng: ['Calcio del turbine', '旋風腳', 'turbine'], chuansuo: ['La fanciulla di giada alla spola', '玉女穿梭', 'spola'], diecha: ['Il drago striscia a terra', '雀地龍', 'drago'],
  duli: ["Il gallo d'oro su una zampa", '金雞獨立', 'su', [c(6, 11, 0.5, 1.4, 0.55, 8, 86, 34, 78)]], erqi: ['Doppio calcio', '二起腳', 'forteSu'], saotang: ['Spazzata a ruota', '掃蹚腿', 'forteGiu', [c(10, 13, 0.9, 0.25, 0.52, 13, 30, 30, 82)]],
  dangtou: ['Cannone frontale', '當頭炮', 'forte'], shunluan: ['Il gomito segue la fenice', '順鸞肘', 'corsa'], beizhe: ['Spallata con la schiena', '背折靠', 'spallata', [c(19, 26, 0.55, 1.15, 0.56, 12, 36, 34, 78)]],
  shuangtui: ['Spinta a due mani', '雙推手', 'jab3'], tuishan: ['Abbracciare la testa e spingere la montagna', '抱頭推山', 'rimprovero', [c(15, 20, 0.95, 1.25, 0.6, 9, 36, 32, 66)]],
  lanzha: ['Rimboccarsi la veste', '懶扎衣', null, [c(17, 21, 0.95, 1.25, 0.5, 10, 38, 30, 80)], 44], liufeng: ['Sei chiusure e quattro sigilli', '六封四閉', null, [c(19, 23, 0.8, 1.05, 0.5, 10, 38, 30, 80)], 46],
  baie: ["L'oca bianca apre le ali", '白鵝亮翅', null, [c(16, 20, 0.7, 1.5, 0.55, 10, 60, 30, 80)], 44], xiexing: ['Passo obliquo', '斜行', null, [c(18, 22, 0.9, 1.2, 0.5, 10, 38, 30, 80)], 46],
  pieshen: ['Pugno che ruota il corpo', '撇身捶', null, [c(17, 21, 0.75, 1.35, 0.5, 11, 50, 30, 80)], 46], qinglong: ["Il drago verde esce dall'acqua", '青龍出水', null, [c(16, 19, 0.9, 1.0, 0.5, 11, 40, 30, 80)], 42],
  tanma: ['Accarezzare il cavallo', '高探馬', null, [c(16, 20, 0.9, 1.4, 0.5, 10, 45, 30, 80)], 42], dengyi: ['Calcio col tallone', '蹬一根', null, [c(17, 21, 0.95, 1.2, 0.5, 12, 34, 32, 84)], 48],
  cajiao: ['Calcio strofinato', '擦腳', null, [c(15, 19, 0.8, 1.6, 0.55, 11, 66, 30, 82)], 44], jidi: ['Pugno a terra', '擊地捶', null, [c(18, 22, 0.6, 0.5, 0.55, 12, -60, 30, 80)], 48],
  yema: ['Separare la criniera al cavallo', '野馬分鬃', null, [c(17, 22, 0.8, 1.35, 0.55, 11, 52, 30, 82)], 46], yunshou: ['Mani di nuvola', '雲手', null, [c(12, 15, 0.7, 1.35, 0.5, 5, 60, 20, 30), c(25, 29, 0.75, 1.35, 0.5, 8, 42, 30, 80, { g: 1 })], 48],
  bailian: ['Doppio calcio del loto', '雙擺蓮', null, [c(17, 22, 0.8, 1.35, 0.55, 12, 60, 30, 84)], 48],
};
for (const [k, [nome, cinese, come, colpi, dura]] of Object.entries(FIGURE_CHEN)) MOSSE[k] = { ...(come ? MOSSE[come] : { dura }), nome, cinese, ...(come && { come }), ...(colpi && { colpi }) };
export const FIGURE = Object.keys(FIGURE_CHEN);

/** Ogni comando ha un mazzo di colpi: prima di rivederne uno si vedono tutti gli altri. */
const AVANTI = ['avanti', 'gancio', 'frontale', 'gomitoAvanti', 'ginocchioAvanti'], FORTE = ['forte', 'martello', 'calcioLato', 'calcioLoto', 'gomitoGiro'];
export const COMANDI = {
  leggero: { avanti: AVANTI, dietro: AVANTI, su: ['su', 'montante', 'gomitoSu'], giu: ['giu', 'basso', 'terra'] },
  forte: { fermo: FORTE, avanti: FORTE, dietro: FORTE, su: ['forteSu', 'montanteForte'], giu: ['forteGiu', 'pestone'] },
  aria: { fermo: ['aria'], avanti: ['ariaAvanti', 'ginocchioVolo', 'pugnoVolo'], dietro: ['ariaDietro'], su: ['ariaSu'], giu: ['ariaGiu'] },
};

// Schede: gli speciali vengono dalle mosse della carta, forza e peso da ATK e DEF.
export const SCHEDE = {
  samuele: { nome: 'Samuele Contessa', atk: 90, def: 70, agile: 1.06, forza: -0.05, peso: -2, speciali: { fermo: 'videopatia', lato: 'gomiti', su: 'nuvole', giu: 'drago' } },
  chen: { nome: 'Chen Delang', atk: 80, def: 70, agile: 0.94, peso: 5, forza: 0.02, speciali: { fermo: 'addestramento', lato: 'spallata', su: 'tallone', giu: 'mortaio' } },
  elia: { nome: 'Elia Moretton', atk: 85, def: 75, agile: 1, forza: -0.02, speciali: { fermo: 'perfezionismo', lato: 'frusta', su: 'nuvole', giu: 'disallineamento' } },
  andrea: { nome: 'Andrea', atk: 90, def: 75, agile: 1.03, forza: 0.06, peso: 4, speciali: { fermo: 'calma', lato: 'rimprovero', su: 'gru', giu: 'tigre' } },
  strahinja: { nome: 'Strahinja Crnic', atk: 80, def: 70, agile: 0.99, speciali: { fermo: 'dolori', lato: 'confusionaria', su: 'tallone', giu: 'turbine' } },
  katya: { nome: 'Katya', atk: 65, def: 70, agile: 1.07, forza: 0.09, peso: 3, speciali: { fermo: 'firma', lato: 'annotazione', su: 'gru', giu: 'ago' } },
  chicca: { nome: 'Chicca Fossa', atk: 65, def: 60, agile: 1.12, forza: 0.14, peso: 9, speciali: { fermo: 'blocco', lato: 'ventaglio', su: 'fenice', giu: 'spola' } },
  niccolo: { nome: 'Niccolò Cividini', atk: 70, def: 65, agile: 0.93, peso: 7, forza: 0.01, speciali: { fermo: 'lei', lato: 'orso', su: 'cielo', giu: 'mutandone' } },
};

for (const [id, [nome, atk, def, , , , , speciali]] of Object.entries(ALTRI)) {
  const [forza = 0, peso = 0] = TARATURA[id] ?? [], v = speciali.map((s, i) => {
    if (typeof s === 'string') return s;
    const [n, base, cambia] = s, m = MOSSE[base], k = `${id}${i}`; // stessa mossa di Kung Fu, col nome e gli effetti della sua carta
    MOSSE[k] = { ...m, nome: n, come: base, arnese: false, colpi: m.colpi.map((h) => ({ ...h, ...(cambia && (h.g === Math.max(...m.colpi.map((q) => q.g))) ? cambia : {}) })) };
    return k;
  });
  SCHEDE[id] = { nome, atk, def, agile: 1.12 - def * 0.0017, forza, peso, speciali: { fermo: v[0], lato: v[1], su: v[2], giu: v[3] } };
}
/** La mossa di Kung Fu da cui viene: è lei ad avere la posa. */
export const radice = (n) => MOSSE[n]?.come ?? n;

/** Effetti a tempo, in fotogrammi. MALANNI = quelli che si subiscono: la Calma li toglie e li tiene lontani. */
export const MALANNI = ['ansia', 'lento', 'muto', 'confuso', 'veleno', 'fragile'];
export const EFFETTI = [...MALANNI, 'grinta', 'tosto', 'calma'];
const sano = () => Object.fromEntries(EFFETTI.map((e) => [e, 0]));

const VUOTO = { x: 0, y: 0 };
const limita = (v, a, b) => Math.max(a, Math.min(b, v));
const verso = (v, meta, k) => (v < meta ? Math.min(meta, v + k) : Math.max(meta, v - k));

function caso(p) { // numeri casuali ripetibili: stessa partita, stesso seme
  let t = (p.seme = (p.seme + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function nuovoLottatore(id, i, vite) {
  const s = SCHEDE[id], x = PALCO.partenze[i];
  return {
    i, id, nome: s.nome, vite, danno: 0,
    potenza: 0.86 + s.atk * 0.0018 + (s.forza ?? 0), peso: 78 + s.def * 0.32 + (s.peso ?? 0), agile: s.agile,
    x, y: 0, vx: 0, vy: 0, dir: x < 0 ? 1 : -1, terra: true, appoggio: null, attraversa: 0,
    stato: 'libero', t: 0, mossa: null, presi: null, carica: 0, salti: 1, stacco: 0, sale: 0, fermo: 0, stordito: 0, tipo: '',
    scudo: REG.scudo, inv: 0, schivateAria: 1, bordo: 0, appigli: 0, rapida: false,
    ...sano(), potenziato: false, scordato: false, desto: 0, coda: {}, ultimo: -1, corre: false, combo: 0, comboT: 0, volo: 0, kos: 0,
    serie: -1, anello: 0, altro: -1, tentato: false, contro: 0,
    mazzi: { serie: 0, chiusa: 0, corsa: 0, leva: 0, leggeroavanti: 0, leggerosu: 0, leggerogiu: 0, fortefermo: 0, fortesu: 0, fortegiu: 0, ariafermo: 0, ariaavanti: 0, ariadietro: 0, ariasu: 0, ariagiu: 0 },
  };
}

export function creaPartita({ lottatori, vite = 3, seme = 1 }) {
  return { t: 0, seme, finita: false, vincitore: null, leva: '', levaT: 0, levaA: -1, levaB: -1, lottatori: lottatori.map((id, i) => nuovoLottatore(id, i, vite)), eventi: [] };
}

const manda = (p, tipo, dati) => p.eventi.push({ tipo, ...dati });
const mossaDi = (f) => (f.stato === 'mossa' ? MOSSE[f.mossa] : null);
export const inAttesa = (f) => f.stato === 'fuori' || f.stato === 'eliminato';

function vaiA(f, stato) { f.stato = stato; f.t = 0; f.mossa = null; f.carica = 0; }

function inizia(p, f, nome) {
  const m = MOSSE[nome];
  if (!f.terra && m.inAria) nome = m.inAria;
  f.stato = 'mossa'; f.t = 0; f.mossa = nome; f.presi = new Set(); f.carica = 0; f.rapida = false; f.stacco = 0;
  manda(p, 'mossa', { i: f.i, nome });
}

function salta(p, f, forza) {
  f.sale = 0; f.vy = forza * Math.sqrt(f.agile) * (f.lento > 0 ? 0.86 : 1); f.terra = false; f.appoggio = null; f.stacco = 0; f.rapida = false;
}

/** Levetta appena inclinata = passo lento, tutta = corsa: la velocità cresce piano all'inizio, così si è precisi. */
export const andatura = (x) => (Math.abs(x) <= 0.3 ? 0 : Math.sign(x) * (0.2 + 0.8 * ((Math.min(1, Math.abs(x)) - 0.3) / 0.7) ** 1.5));

function usa(f, tasto) { if (f.coda[tasto] > 0) { f.coda[tasto] = 0; return true; } return false; }

function direzione(f, com) {
  if (com.y > 0.5 && com.y >= Math.abs(com.x)) return 'su';
  if (com.y < -0.5 && -com.y >= Math.abs(com.x)) return 'giu';
  if (Math.abs(com.x) > 0.35) return Math.sign(com.x) === f.dir ? 'avanti' : 'dietro';
  return 'fermo';
}

/** Pesca da un mazzo. `mazzi[quale]` ha un bit acceso per ogni carta già uscita; finito il mazzo si rimescola, senza ripetere l'ultima. */
function pesca(p, f, quale, lista) {
  if (lista.length < 2) return lista[0];
  let usate = f.mazzi[quale]; const libere = lista.map((_, k) => k).filter((k) => !(usate & (1 << k))), k = libere[Math.floor(caso(p) * libere.length)];
  usate |= 1 << k; f.mazzi[quale] = usate === (1 << lista.length) - 1 ? 1 << k : usate;
  return lista[k];
}
/** Il prossimo colpo della sequenza in corso, se ce n'è uno. */
const seguito = (f) => (f.stato === 'mossa' && SERIE[f.serie]?.[f.anello] === f.mossa ? SERIE[f.serie][f.anello + 1] : undefined);

/** Prova a far partire un attacco dalla coda dei comandi. */
function attacca(p, f, com, solo) {
  const d = f.verso ?? direzione(f, com);
  if ((!solo || solo.includes('speciale')) && usa(f, 'speciale')) {
    if (f.stato === 'impotente') return false;
    if (f.muto > 0) { manda(p, 'muto', { i: f.i }); return false; }
    if (Math.abs(com.x) > 0.35 && (d === 'avanti' || d === 'dietro')) f.dir = Math.sign(com.x);
    const chiave = d === 'avanti' || d === 'dietro' ? 'lato' : d;
    inizia(p, f, SCHEDE[f.id].speciali[chiave]);
    return true;
  }
  for (const tasto of ['forte', 'leggero']) {
    if (solo && !solo.includes(tasto)) continue;
    if (!usa(f, tasto)) continue;
    if (!f.terra && !f.stacco) { inizia(p, f, pesca(p, f, 'aria' + d, COMANDI.aria[d])); return true; }
    if (d === 'dietro') f.dir = -f.dir;
    if (tasto === 'leggero' && f.corre && (d === 'avanti' || d === 'dietro')) inizia(p, f, pesca(p, f, 'corsa', CORSE));
    else if (tasto === 'leggero' && d === 'fermo') { f.serie = SERIE.indexOf(pesca(p, f, 'serie', SERIE)); f.anello = 0; inizia(p, f, SERIE[f.serie][0]); }
    else { const q = d === 'dietro' || (d === 'avanti' && tasto === 'forte') ? (tasto === 'forte' ? 'fermo' : 'avanti') : d; inizia(p, f, pesca(p, f, tasto + q, COMANDI[tasto][q])); }
    return true;
  }
  return false;
}

function schiva(p, f, com) {
  if (f.terra) {
    f.tipo = Math.abs(com.x) > 0.35 ? 'capriola' : 'posto';
    vaiA(f, 'schivata');
    f.vx = f.tipo === 'capriola' ? Math.sign(com.x) * 9.5 : 0;
    if (f.tipo === 'capriola') f.dir = -Math.sign(com.x); // si rialza rivolto da dove è venuto
  } else {
    if (!f.schivateAria) return false;
    f.schivateAria--; f.tipo = 'aria'; vaiA(f, 'schivata');
    const l = Math.hypot(com.x, com.y);
    if (l > 0.35) { f.vx = (com.x / l) * 9; f.vy = (com.y / l) * 9; } else { f.vx *= 0.3; f.vy = 0; }
  }
  manda(p, 'schivata', { i: f.i });
  return true;
}

function controllaLibero(p, f, com) {
  if (f.stacco > 0) { // piega le gambe: ancora in tempo per un attacco verso l'alto
    if (com.y > 0.5 && attacca(p, f, com, ['forte', 'speciale', 'leggero'])) return;
    if (--f.stacco === 0) { const alto = com.saltoTenuto || com.y > 0.5; salta(p, f, alto ? REG.salto : REG.saltoCorto); f.sale = alto ? REG.sale : 0; f.salti = 1; manda(p, 'salto', { i: f.i }); }
    return;
  }
  if (prendi(p, f, com) || attacca(p, f, com)) return;
  if (f.terra) {
    if (com.guardia && f.scudo > 4) {
      if (Math.abs(com.x) > 0.6 && !f.eraGuardia) { schiva(p, f, com); return; }
      vaiA(f, 'guardia'); f.vx *= 0.4; return;
    }
    if (usa(f, 'salto')) { f.stacco = REG.stacco; return; }
    if (com.y < -0.6 && -com.y > Math.abs(com.x) && f.appoggio !== null && f.giuPrima > -0.6) { f.attraversa = 12; f.terra = false; f.appoggio = null; f.vy = -2; return; }
    if (Math.abs(com.x) > 0.3) {
      f.dir = Math.sign(com.x);
      f.vx = verso(f.vx, andatura(com.x) * REG.corsa * f.agile * (f.lento > 0 ? 0.55 : 1), (f.vx * com.x < 0 ? REG.accTerra + REG.frena : REG.accTerra) * TICK);
      f.corre = Math.abs(f.vx) > REG.corsa * f.agile * 0.75;
    } else { f.vx = verso(f.vx, 0, REG.frena * TICK); f.corre = false; }
  } else {
    if (com.guardiaOra && !com.leggero && schiva(p, f, com)) return;
    if (f.salti > 0 && usa(f, 'salto')) { f.salti--; salta(p, f, REG.salto2); if (Math.abs(com.x) > 0.3) f.vx = com.x * REG.ariaMax * 0.8; manda(p, 'salto', { i: f.i, doppio: true }); return; }
    if (f.sale > 0) { f.sale--; if (!com.saltoTenuto && com.y <= 0.5) { f.sale = 0; f.vy = Math.min(f.vy, 5.5); } } // lasciato presto: salto basso
    guidaInAria(f, com);
  }
}

function guidaInAria(f, com, k = 1) {
  if (Math.abs(com.x) > 0.25) f.vx = Math.abs(f.vx) > REG.ariaMax && Math.sign(com.x) === Math.sign(f.vx) ? verso(f.vx, com.x * REG.ariaMax, REG.attritoAria * TICK) : verso(f.vx, com.x * REG.ariaMax * f.agile, REG.accAria * k * TICK);
  else f.vx = verso(f.vx, 0, REG.attritoAria * TICK);
  if (com.y < -0.6 && -com.y > Math.abs(com.x) && f.vy < 1 && !f.rapida && f.giuPrima > -0.6) f.rapida = true;
}

function controllaMossa(p, f, com) {
  const m = MOSSE[f.mossa];
  if (m.carica && f.t === m.carica && com.forteTenuto && f.carica < REG.carica) { f.carica++; f.vx = verso(f.vx, 0, REG.attrito * TICK); return; }
  f.t++;
  if (m.carica && f.t === m.carica + 1) manda(p, 'rilascio', { i: f.i, carica: f.carica });
  for (const [quando, vx, vy] of m.moto ?? []) if (f.t === quando) { f.vx = vx * f.dir; if (vy) { f.vy = vy; f.terra = false; f.appoggio = null; f.rapida = false; } }
  if (m.potenzia === f.t) { f.potenziato = true; manda(p, 'potenziato', { i: f.i }); }
  if (m.dona?.[0] === f.t) for (const [k, v] of Object.entries(m.dona[1])) dona(p, f, k, v);
  if (m.onda === f.t) manda(p, 'onda', { i: f.i, x: f.x, y: f.y });
  for (const h of m.colpi) if (f.t === h.da) manda(p, 'fendente', { i: f.i, forte: h.danno > 9, lampo: h.lampo });
  const poi = seguito(f);
  if (poi && f.t >= m.poiDa) {
    if (usa(f, 'forte')) { inizia(p, f, pesca(p, f, 'chiusa', CHIUSURE)); return; }
    if (usa(f, 'leggero')) { f.anello++; inizia(p, f, poi); return; }
  }
  // dopo un colpo leggero a segno si può saltare o collegare uno speciale: è da qui che nascono le combo
  if (f.presi.size && !m.carica && f.t > m.colpi.at(-1).a && !m.impotente) {
    if (!SCHEDE_SPECIALI.has(f.mossa) && attacca(p, f, com, ['speciale'])) return;
    if (f.terra && usa(f, 'salto')) { vaiA(f, 'libero'); f.stacco = REG.stacco; return; }
  }
  if (f.terra) { if (!m.moto || f.t > (m.moto.at(-1)[0] ?? 0) + 3) f.vx = verso(f.vx, 0, REG.attrito * (m.ferma ? 2 : 0.8) * TICK); }
  else guidaInAria(f, com, m.moto ? 0.45 : 0.85);
  if (f.t >= m.dura) {
    if (m.impotente && !f.terra) { vaiA(f, 'impotente'); return; }
    vaiA(f, 'libero');
  }
}

/** Effetti che ci si dà da soli. */
function dona(p, f, nome, quanto) {
  if (nome === 'scorda' || nome === 'calma') for (const e of MALANNI) f[e] = 0;
  if (nome === 'scorda') { if (!f.scordato) { f.danno = Math.max(0, f.danno - quanto); f.scordato = true; } } else f[nome] = quanto;
  manda(p, 'effetto', { i: f.i, nome });
}
const SCHEDE_SPECIALI = new Set(Object.values(SCHEDE).flatMap((s) => Object.values(s.speciali)));

function atterra(p, f, quota, appoggio) {
  f.y = quota; f.terra = true; f.appoggio = appoggio; f.salti = 1; f.schivateAria = 1; f.appigli = 0; f.rapida = false;
  const m = mossaDi(f), forte = f.vy < -13;
  f.vy = 0;
  if (f.stato === 'colpito') {
    if (f.volo > 9) { // rimbalzo a terra dopo un volo forte
      vaiA(f, 'steso'); f.vx *= 0.35; manda(p, 'caduto', { i: f.i });
    } else if (f.stordito <= 0) vaiA(f, 'libero');
    return;
  }
  manda(p, 'atterra', { i: f.i, forte });
  if (f.stato === 'impotente') { vaiA(f, 'atterraggio'); f.stordito = 16; } else if (m?.aria && m.atterra) { vaiA(f, 'atterraggio'); f.stordito = m.atterra; } else if (f.stato === 'schivata') { vaiA(f, 'atterraggio'); f.stordito = 10; }
}

function muovi(p, f) {
  if (f.stato === 'bordo') return;
  if (!f.terra) {
    const galleggia = f.stato === 'schivata' && f.t < 18;
    if (f.stato === 'colpito' && f.volo > 0) {
      // il volo si consuma da solo; la gravità si somma a parte
      const v = Math.hypot(f.spintaX, f.spintaY), n = Math.max(0, v - REG.frenata * TICK), k = v ? n / v : 0;
      f.spintaX *= k; f.spintaY *= k; f.volo = n;
      f.cade = Math.max(-REG.caduta, (f.cade ?? 0) - REG.gravita * 0.62 * TICK);
      f.vx = f.spintaX; f.vy = f.spintaY + f.cade;
    } else if (!galleggia) f.vy = Math.max(f.rapida ? -REG.cadutaRapida : -REG.caduta, f.vy - (f.rapida ? 3 : 1) * REG.gravita * TICK);
  } else if (['guardia', 'colpito', 'atterraggio', 'steso', 'stordito'].includes(f.stato)) f.vx = verso(f.vx, 0, REG.attrito * 0.7 * TICK);
  const y0 = f.y, x0 = f.x;
  f.x += f.vx * TICK; f.y += f.vy * TICK;
  if (f.attraversa > 0) f.attraversa--;
  if (f.terra) {
    const a = f.appoggio === null ? null : PALCO.appoggi[f.appoggio];
    const limite = a ? a.w / 2 : PALCO.meta, centro = a ? a.x : 0;
    if (Math.abs(f.x - centro) > limite) {
      // in capriola, in guardia o a metà di un attacco non si cade dal bordo da soli
      if (f.stato === 'schivata' || f.stato === 'guardia' || (f.stato === 'mossa' && !MOSSE[f.mossa].aria)) { f.x = centro + Math.sign(f.x - centro) * limite; f.vx = 0; } else { f.terra = false; f.appoggio = null; f.vy = 0; if (f.stato === 'atterraggio' || f.stato === 'steso') vaiA(f, 'libero'); }
    }
    return;
  }
  if (f.vy <= 0) {
    if (y0 >= -0.02 && f.y <= 0 && Math.abs(f.x) <= PALCO.meta) { atterra(p, f, 0, null); return; }
    if (!f.attraversa) for (let i = 0; i < PALCO.appoggi.length; i++) {
      const a = PALCO.appoggi[i];
      if (y0 >= a.y - 0.01 && f.y <= a.y && Math.abs(f.x - a.x) <= a.w / 2) { atterra(p, f, a.y, i); return; }
    }
  }
  // fianchi della terrazza: roccia piena
  if (f.y < -0.02 && f.y > -5 && Math.abs(f.x) < PALCO.meta + REG.mezzo) {
    const lato = Math.sign(x0 || f.x);
    if (Math.abs(x0) >= PALCO.meta + REG.mezzo - 0.4) { f.x = lato * (PALCO.meta + REG.mezzo); if (f.stato === 'colpito') { f.spintaX *= -0.6; } else f.vx = 0; }
  }
}

function cercaBordo(p, f, com) {
  if (f.terra || f.vy > 3 || com.y < -0.6 || f.appigli >= 5) return;
  const m = mossaDi(f);
  if (!(f.stato === 'libero' || f.stato === 'impotente' || (m?.bordo && f.t >= m.bordo && f.vy < 6))) return;
  const lato = Math.sign(f.x), dx = Math.abs(f.x) - PALCO.meta;
  if (dx < 0 || dx > 1.15 || f.y > -0.35 || f.y < -2.3) return;
  if (p.lottatori.some((o) => o !== f && o.stato === 'bordo' && Math.sign(o.x) === lato)) return;
  vaiA(f, 'bordo');
  Object.assign(f, { x: lato * (PALCO.meta + 0.32), y: -1.62, vx: 0, vy: 0, dir: -lato, salti: 1, schivateAria: 1, rapida: false });
  f.inv = f.appigli === 0 ? REG.bordoInv : 0; // niente invulnerabilità a chi si riappende di continuo
  f.appigli++;
  manda(p, 'bordo', { i: f.i });
}

function controllaBordo(p, f, com) {
  f.t++;
  if (f.t < 10) return;
  const dentro = -Math.sign(f.x);
  if (usa(f, 'salto')) { f.x += dentro * 0.1; vaiA(f, 'libero'); salta(p, f, REG.salto); f.vx = dentro * 3; f.inv = Math.max(f.inv, 8); manda(p, 'salto', { i: f.i }); return; }
  if (com.y < -0.6 || com.x * dentro < -0.6 || f.t > REG.bordoMax) { vaiA(f, 'libero'); f.vy = -1; return; }
  if (com.y > 0.6 || com.x * dentro > 0.6 || f.coda.leggero > 0 || f.coda.forte > 0 || com.guardiaOra) vaiA(f, 'salita');
}

const daBuffer = ['salto', 'leggero', 'forte', 'speciale'];

function controlla(p, f, com) {
  for (const k of daBuffer) {
    if (com[k]) { f.coda[k] = REG.coda; f.verso = null; } else if (f.coda[k] > 0) f.coda[k]--;
  }
  if (f.inv > 0) f.inv--;
  if (f.veleno > 0 && f.veleno % 30 === 0 && !inAttesa(f)) { f.danno = Math.min(999, f.danno + 1); manda(p, 'veleno', { i: f.i }); }
  for (const e of EFFETTI) if (f[e] > 0) f[e]--;
  if (f.desto > 0) f.desto--;
  if (f.contro > 0) f.contro--;
  if (f.comboT > 0 && --f.comboT === 0) f.combo = 0;
  if (f.stato !== 'guardia') f.scudo = Math.min(REG.scudo, f.scudo + REG.scudoCresce);
  switch (f.stato) {
    case 'libero': controllaLibero(p, f, com); break;
    case 'mossa': controllaMossa(p, f, com); break;
    case 'impotente': guidaInAria(f, com, 0.7); f.t++; break;
    case 'atterraggio': if (++f.t >= f.stordito) { f.stordito = 0; vaiA(f, 'libero'); } break;
    case 'colpito':
      f.t++;
      if (--f.stordito <= 0 && (f.terra || f.volo < 6.5)) { f.volo = 0; vaiA(f, 'libero'); }
      break;
    case 'steso':
      f.t++;
      if (f.t < 14) break;
      if (Math.abs(com.x) > 0.5) { f.inv = 14; vaiA(f, 'libero'); schiva(p, f, com); } else if (f.t > 26 || com.y > 0.5 || daBuffer.some((k) => f.coda[k] > 0)) { vaiA(f, 'atterraggio'); f.stordito = 12; f.inv = 16; }
      break;
    case 'guardia':
      f.t++; f.scudo -= REG.scudoCala;
      if (f.stordito > 0) { f.stordito--; break; }
      if (f.scudo <= 0) { rompi(p, f); break; }
      if (prendi(p, f, com)) break;
      if (usa(f, 'salto')) { vaiA(f, 'libero'); f.stacco = REG.stacco; break; }
      if (com.xOra) { schiva(p, f, com); break; }
      if (com.y < -0.6 && f.giuPrima > -0.6) { schiva(p, f, VUOTO); break; }
      if (f.coda.speciale > 0 && com.y > 0.5 && attacca(p, f, com, ['speciale'])) break;
      if (!com.guardia && f.t > 6) vaiA(f, 'libero');
      break;
    case 'schivata': {
      f.t++;
      const dura = f.tipo === 'capriola' ? 27 : f.tipo === 'posto' ? 24 : 34;
      if (f.tipo === 'capriola' && f.t > 18) f.vx = verso(f.vx, 0, 60 * TICK);
      if (f.tipo === 'aria' && f.t > 10) { f.vx = verso(f.vx, 0, 30 * TICK); if (f.t < 18) f.vy = verso(f.vy, 0, 40 * TICK); }
      if (f.t >= dura) vaiA(f, 'libero');
      break;
    }
    case 'tiene': tiene(p, f, com); break;
    case 'preso': preso(p, f, com); break;
    case 'stordito': if (++f.t >= f.stordito) { f.stordito = 0; f.scudo = Math.max(f.scudo, REG.scudo * 0.5); vaiA(f, 'libero'); } break;
    case 'bordo': controllaBordo(p, f, com); break;
    case 'salita':
      f.vx = f.vy = 0; f.inv = 2;
      if (++f.t >= 20) { f.x = Math.sign(f.x) * (PALCO.meta - 0.55); f.y = 0; f.terra = true; f.appoggio = null; f.appigli = 0; vaiA(f, 'libero'); }
      break;
    case 'fuori': if (++f.t >= REG.rientro) rientra(p, f); break;
    default: break;
  }
  f.giuPrima = com.y;
  f.eraGuardia = !!com.guardia;
}

/** Guardia + leggero: presa. Subito dopo una parata perfetta l'avversario è già sbilanciato, e la leva parte senza altro. */
function prendi(p, f, com) {
  const b = p.lottatori[f.altro];
  if (f.contro > 0 && f.terra && (f.coda.leggero > 0 || f.coda.speciale > 0 || f.coda.forte > 0)) {
    f.contro = 0;
    if (b?.terra && b.inv <= 0 && !inAttesa(b) && b.y === f.y && Math.abs(b.x - f.x) < 2.1) { f.dir = Math.sign(b.x - f.x) || f.dir; faiLeva(p, f, b, scegliLeva(p, f, com)); return true; }
  }
  if (!com.guardia || !f.terra || !usa(f, 'leggero')) return false;
  if (Math.abs(com.x) > 0.35) f.dir = Math.sign(com.x);
  inizia(p, f, 'presa'); return true;
}
const scegliLeva = (p, f, com) => LEVA_DI[direzione(f, com)] ?? pesca(p, f, 'leva', LEVE);
const scarica = (f) => { f.coda = {}; f.vx = f.vy = 0; f.stacco = 0; f.stordito = 0; f.volo = 0; f.corre = false; };
/** Le mani si chiudono sul polso: da qui chi tiene aspetta il momento giusto, chi è preso prova a sfilarsi. */
function afferra(p, a, b) {
  if (a.stato !== 'mossa' || !b.terra || b.y !== a.y || b.stato === 'preso' || b.stato === 'tiene') return;
  if (b.desto > 0 || (b.stato === 'mossa' && b.mossa === 'presa')) { sciogli(p, a, b); return; } // appena uscito da una leva, o si sono presi a vicenda
  vaiA(a, 'tiene'); vaiA(b, 'preso'); scarica(a); scarica(b); a.fermo = b.fermo = 0;
  a.altro = b.i; b.altro = a.i; b.tentato = false; b.dir = -a.dir; accosta(a, b, 0.78);
  manda(p, 'presa', { i: a.i, su: b.i });
}
/** Mette b davanti ad a; se lì finisce il ring, arretra a. */
function accosta(a, b, d) { b.x = a.x; b.appoggio = a.appoggio; sposta(b, a.dir * d); a.x = b.x; sposta(a, -a.dir * d); }
function sciogli(p, a, b) {
  for (const f of [a, b]) { vaiA(f, 'atterraggio'); scarica(f); f.stordito = 14; }
  a.vx = -a.dir * 6; b.vx = a.dir * 6; b.desto = Math.max(b.desto, 40);
  manda(p, 'sciolta', { i: b.i, da: a.i, x: (a.x + b.x) / 2, y: a.y + 1.2 });
}
function tiene(p, f, com) {
  const b = p.lottatori[f.altro]; f.t++;
  if (b?.stato !== 'preso' || b.altro !== f.i) { vaiA(f, 'libero'); return; }
  const preme = com.leggero || com.forte || com.speciale;
  if (preme && f.t >= PRESA.da && f.t <= PRESA.a) faiLeva(p, f, b, scegliLeva(p, f, com));
  else if (preme || f.t >= PRESA.fine) { // fuori tempo: resta solo una spinta
    f.stato = 'mossa'; f.mossa = 'jab3'; f.serie = -1; f.t = MOSSE.jab3.colpi[0].da; f.presi = new Set([`0:${b.i}`]); b.stato = 'libero'; b.desto = Math.max(b.desto, 40);
    colpisci(p, f, b, MOSSE.jab3.colpi[0], { x: b.x, y: b.y + 1.2 }); manda(p, 'mancata', { i: f.i });
  }
}
function preso(p, f, com) {
  const a = p.lottatori[f.altro]; f.t++;
  if (a?.stato !== 'tiene' || a.altro !== f.i) { vaiA(f, 'libero'); return; }
  if (f.tentato || !(com.leggero || com.forte || com.speciale || com.guardiaOra)) return;
  f.tentato = true; // un tentativo solo: pestare i tasti a caso non serve
  if (f.t >= PRESA.scappa[0] && f.t <= PRESA.scappa[1]) sciogli(p, a, f);
}
/** Comincia la leva: finché dura, in campo si muovono solo loro due. */
export function faiLeva(p, a, b, nome) {
  for (const f of [a, b]) { vaiA(f, 'leva'); scarica(f); f.mossa = nome; f.fermo = 0; }
  b.stato = 'levato'; b.dir = -a.dir; b.desto = 260; a.presi = new Set([`0:${b.i}`]); a.altro = b.i; accosta(a, b, 0.78);
  Object.assign(p, { leva: nome, levaT: 0, levaA: a.i, levaB: b.i });
  manda(p, 'leva', { i: a.i, su: b.i, nome });
}
function avanzaLeva(p, comandi) {
  const a = p.lottatori[p.levaA], b = p.lottatori[p.levaB], m = MOSSE[p.leva], { crac, lui, gira, onda } = m.leva, h = m.colpi[0], t = ++p.levaT;
  p.lottatori.forEach((f, i) => { const k = comandi[i] ?? VUOTO; f.guardiaPrima = !!k.guardia; f.xPrima = k.x ?? 0; f.giuPrima = k.y ?? 0; f.com = { ...VUOTO, ...k }; });
  a.t = b.t = t;
  let j = 1; while (j < lui.length - 1 && lui[j][0] < t) j++;
  const [t0, x0, y0] = lui[j - 1], [t1, x1, y1] = lui[j], k = limita((t - t0) / (t1 - t0), 0, 1);
  b.x = a.x; sposta(b, (x0 + (x1 - x0) * k) * a.dir); b.y = a.y + y0 + (y1 - y0) * k;
  for (const [q, danno] of crac) if (q === t) { const d = danno * a.potenza; b.danno = Math.min(999, b.danno + d); manda(p, 'crac', { i: b.i, da: a.i, danno: d }); }
  if (t < h.da) return;
  p.leva = ''; b.y = a.y; b.terra = true; b.stato = 'libero'; b.mossa = null;
  if (gira) a.dir = -a.dir;
  a.stato = 'mossa'; a.t = h.a + 1;
  manda(p, 'levaFine', { i: a.i, su: b.i }); if (onda) manda(p, 'onda', { i: a.i, x: b.x, y: b.y });
  colpisci(p, a, b, h, { x: b.x, y: b.y + h.y });
}

function rompi(p, f) { vaiA(f, 'stordito'); f.stordito = REG.scudoRotto; f.scudo = 0; f.vx = 0; manda(p, 'scudoRotto', { i: f.i }); }

function rientra(p, f) {
  Object.assign(f, sano(), { x: (f.i - (p.lottatori.length - 1) / 2) * 1.8, y: 7.4, vx: 0, vy: 0, terra: false, danno: 0, scudo: REG.scudo, potenziato: false, scordato: false, desto: 0, volo: 0, stordito: 0, fermo: 0, salti: 1, appigli: 0, schivateAria: 1, inv: REG.rientroInv, dir: f.i % 2 ? -1 : 1 });
  vaiA(f, 'libero');
  manda(p, 'rientro', { i: f.i });
}

/** Distanza tra il centro del colpo e il corpo (una capsula verticale). */
function tocca(h, a, b) {
  const x = a.x + h.x * a.dir, y = a.y + h.y;
  const m = mossaDi(b);
  const alto = m?.basso && b.t >= m.basso[0] && b.t <= m.basso[1] ? 0.55 : b.stato === 'steso' ? 0.5 : REG.altezza;
  const cy = limita(y, b.y + 0.25, b.y + alto - 0.25);
  if (Math.hypot(x - b.x, y - cy) > h.r + REG.mezzo) return null;
  return { x: (x + b.x) / 2, y: limita(y, b.y + 0.15, b.y + alto) };
}

/** Forza del volo: cresce con la percentuale e con il danno del colpo, cala con il peso. */
export function forzaVolo(danno, percento, peso, base, cresc) {
  return (((percento / 10 + (percento * danno) / 20) * (200 / (peso + 100)) * 1.4 + 18) * cresc) / 100 + base;
}

function colpisci(p, a, b, h, dove) {
  if (h.presa) { afferra(p, a, b); return; }
  const m = MOSSE[a.mossa];
  let danno = h.danno * a.potenza * (1 + (a.carica / REG.carica) * (REG.caricaMax - 1));
  let doppio = false;
  if (a.potenziato) { danno *= 1.7; doppio = true; a.potenziato = false; }
  if (h.prodigio && caso(p) < 1 / 3) { danno *= 1.5; manda(p, 'prodigio', { i: a.i }); doppio = true; }
  if (a.ansia > 0) danno *= 0.65;
  if (a.grinta > 0) danno *= 1.2;
  if (b.ansia > 0) danno *= 1.2;
  if (b.fragile > 0) danno *= 1.2;
  if (b.tosto > 0) danno *= 0.8;
  const lag = Math.min(18, Math.round(4 + danno * 0.42 + (doppio ? 4 : 0)));
  a.fermo = lag; b.fermo = lag;
  const davanti = Math.sign(a.x - b.x) || -b.dir;

  if (b.stato === 'guardia' && !h.fora) {
    const perfetta = b.t <= REG.parata;
    b.dir = davanti;
    if (perfetta) { a.fermo = lag + 9; b.scudo = Math.min(REG.scudo, b.scudo + 4); b.contro = PRESA.contro; b.altro = a.i; manda(p, 'parata', { i: b.i, da: a.i, ...dove }); return; }
    b.scudo -= danno * 1.15; b.stordito = Math.round(danno * 0.75 + 2);
    b.vx = -davanti * Math.min(7, 1.5 + danno * 0.3); a.vx -= a.dir * 1.2;
    manda(p, 'guardia', { i: b.i, da: a.i, danno, ...dove });
    if (b.scudo <= 0) rompi(p, b);
    return;
  }
  const mb = mossaDi(b);
  if (mb?.corazza && b.t >= mb.corazza[0] && b.t <= mb.corazza[1] && !h.fora) {
    b.danno = Math.min(999, b.danno + danno * 0.5);
    manda(p, 'corazza', { i: b.i, da: a.i, ...dove });
    return;
  }
  b.danno = Math.min(999, b.danno + danno);
  for (const e of MALANNI) if (h[e]) { if (!(b.calma > 0)) b[e] = h[e]; manda(p, 'effetto', { i: b.i, nome: b.calma > 0 ? 'calma' : e }); }
  if (h.assorbe) { a.grinta = h.assorbe; manda(p, 'effetto', { i: a.i, nome: 'grinta' }); }
  a.combo = b.comboT > 0 && b.ultimo === a.i ? a.combo + 1 : 1;
  const colpo = (kb, ang) => manda(p, 'colpo', { i: b.i, da: a.i, danno, kb, ang, forte: kb > 78 || danno > 13, doppio, combo: a.combo, mossa: a.mossa, carico: !!m.carica, letale: kb > 0 && letale(b), ...dove });
  if (h.quieto) { a.fermo = b.fermo = 0; b.ultimo = a.i; colpo(0, 0); return; } // non se ne accorge nemmeno
  if (h.stordisce && !(b.calma > 0) && !(b.desto > 0) && b.terra) { // chi si è appena ripreso non si fa incantare due volte
    vaiA(b, 'stordito'); b.stordito = h.stordisce; b.desto = 420; b.vx = 0; b.stacco = 0; b.ultimo = a.i; colpo(0, 0); manda(p, 'stordito', { i: b.i }); return;
  }
  const kb = forzaVolo(danno, b.danno, b.peso + (b.tosto > 0 ? 14 : 0), h.base, h.cresc);
  // chi vola può piegare la traiettoria con la direzione, al massimo di 16 gradi
  let ang = (h.ang * Math.PI) / 180;
  let dx = Math.cos(ang) * a.dir, dy = Math.sin(ang);
  const com = b.com ?? VUOTO, storto = dx * com.y - dy * com.x;
  ang = Math.atan2(dy, dx) + limita(storto, -1, 1) * 0.28;
  if (b.terra && h.ang < 0) ang = Math.PI / 2; // schiacciato a terra: rimbalza in alto
  dx = Math.cos(ang); dy = Math.sin(ang);
  const v = kb * REG.volo;
  vaiA(b, 'colpito');
  b.stordito = Math.max(5, Math.round(kb * REG.stordimento)); b.comboT = b.stordito + 14; b.ultimo = a.i;
  b.spintaX = dx * v; b.spintaY = dy * v; b.volo = v; b.cade = 0; b.vx = b.spintaX; b.vy = b.spintaY; b.stacco = 0; b.corre = false; b.rapida = false;
  b.dir = davanti; b.tipo = kb > 78 ? 'volo' : h.y < 0.5 ? 'basso' : h.ang > 70 ? 'alto' : 'medio';
  b.giro = a.dir;
  if (v * dy > 2.2 || !b.terra) { b.terra = false; b.appoggio = null; } else b.spintaY = b.vy = 0; // troppo debole per staccarlo da terra
  colpo(kb, ang);
}

/** Dove porta il volo se nessuno fa niente: serve a far partire il rallentatore sul colpo decisivo. */
function letale(f) {
  let { x, y, spintaX: sx, spintaY: sy } = f, cade = 0;
  for (let t = 0; t < 90; t++) {
    const v = Math.hypot(sx, sy), k = v ? Math.max(0, v - REG.frenata * TICK) / v : 0;
    sx *= k; sy *= k; cade -= REG.gravita * 0.62 * TICK; x += sx * TICK; y += (sy + cade) * TICK;
    if (Math.abs(x) > PALCO.fuori.x || y > PALCO.fuori.sopra) return true;
    if (y < 0 && Math.abs(x) < PALCO.meta) return false;
  }
  return false;
}

/** Avanza la partita di un fotogramma. `comandi[i]` = { x, y, salto, saltoTenuto, leggero, forte, forteTenuto, speciale, guardia }. */
export function passo(p, comandi) {
  p.eventi = [];
  p.t++;
  const L = p.lottatori;
  if (p.leva) { avanzaLeva(p, comandi); return p.eventi; }
  L.forEach((f, i) => {
    if (f.stato === 'eliminato' || p.leva) return;
    const com = { ...VUOTO, ...comandi[i] };
    if (f.confuso > 0) com.x = -com.x;
    com.guardiaOra = !!com.guardia && !f.guardiaPrima;
    com.xOra = Math.abs(com.x) > 0.6 && Math.abs(f.xPrima ?? 0) <= 0.6;
    f.guardiaPrima = !!com.guardia; f.xPrima = com.x; f.com = com;
    if (f.fermo > 0) { // fermo immagine: i comandi si ricordano, il corpo aspetta
      f.fermo--;
      for (const k of daBuffer) if (com[k]) f.coda[k] = REG.coda;
      return;
    }
    controlla(p, f, com);
    if (inAttesa(f)) return;
    muovi(p, f);
    cercaBordo(p, f, com);
  });

  // due a terra non si attraversano
  for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
    const a = L[i], b = L[j], libero = (f) => f.terra && !inAttesa(f) && f.stato !== 'schivata' && f.stato !== 'bordo';
    if (!libero(a) || !libero(b) || Math.abs(a.y - b.y) > 1) continue;
    const dx = b.x - a.x, manca = REG.mezzo * 1.7 - Math.abs(dx);
    if (manca > 0) { const s = (dx >= 0 ? 1 : -1) * Math.min(manca / 2, 0.06); sposta(a, -s); sposta(b, s); }
  }

  // prima si raccolgono tutti i colpi, poi si applicano: chi si colpisce insieme prende insieme
  const presi = [];
  for (const a of L) {
    const m = mossaDi(a);
    if (!m || a.fermo > 0) continue;
    for (const h of m.colpi) {
      if (a.t < h.da || a.t > h.a) continue;
      for (const b of L) {
        if (b === a || inAttesa(b) || b.inv > 0 || (h.terra && !b.terra) || a.presi.has(`${h.g}:${b.i}`) || b.stato === 'salita') continue;
        if (!h.mira && b.stato === 'schivata' && b.t >= 3 && b.t <= (b.tipo === 'aria' ? 22 : 18)) continue;
        const dove = tocca(h, a, b);
        if (!dove) continue;
        a.presi.add(`${h.g}:${b.i}`);
        presi.push([a, b, h, dove, a.mossa]);
      }
    }
  }
  for (const [a, b, h, dove, nome] of presi) {
    if (p.leva || (h.presa && a.mossa !== nome)) continue;
    const era = [a.stato, a.mossa, a.t];
    if (a.mossa !== nome) { a.stato = 'mossa'; a.mossa = nome; } // colpo simultaneo: a è già stato preso in questo fotogramma
    colpisci(p, a, b, h, dove);
    if (era[1] !== nome) [a.stato, a.mossa, a.t] = era;
  }

  const Z = PALCO.fuori;
  for (const f of L) {
    if (inAttesa(f) || f.fermo > 0 || p.finita) continue; // a partita decisa nessuno cade più
    if (Math.abs(f.x) < Z.x && f.y > Z.sotto && (f.y < Z.sopra || f.stato !== 'colpito')) continue;
    f.vite--;
    const autore = f.ultimo;
    if (autore >= 0) L[autore].kos++;
    manda(p, 'fuori', { i: f.i, da: autore, x: limita(f.x, -Z.x, Z.x), y: limita(f.y, Z.sotto, Z.sopra), vite: f.vite });
    vaiA(f, f.vite > 0 ? 'fuori' : 'eliminato'); f.ultimo = -1;
  }
  if (!p.finita) {
    const vivi = L.filter((f) => f.stato !== 'eliminato');
    if (vivi.length <= 1) {
      p.finita = true;
      // caduti insieme: vince chi aveva preso meno danni
      p.vincitore = (vivi[0] ?? [...L].sort((a, b) => a.danno - b.danno)[0]).i;
      manda(p, 'fine', { i: p.vincitore });
    }
  }
  return p.eventi;
}

function sposta(f, dx) {
  const a = f.appoggio === null ? null : PALCO.appoggi[f.appoggio], centro = a ? a.x : 0, limite = a ? a.w / 2 : PALCO.meta;
  f.x = limita(f.x + dx, centro - limite, centro + limite);
}

// ------------------------------------------------------------------ computer ---

const LIVELLI = {
  facile: { ritardo: 24, errore: 0.5, guardia: 0.12, aggressivo: 0.45, recupero: 0.8, leva: 0.35, scappa: 0.08 },
  normale: { ritardo: 12, errore: 0.22, guardia: 0.38, aggressivo: 0.72, recupero: 0.96, leva: 0.6, scappa: 0.22 },
  difficile: { ritardo: 5, errore: 0.06, guardia: 0.68, aggressivo: 0.95, recupero: 1, leva: 0.85, scappa: 0.4 },
};

/** Comandi del computer. La memoria sta in f.ia; il caso viene dal seme della partita. */
export function comandiIA(p, i, livello = 'normale') {
  const out = decide(p, i, livello);
  if (p.lottatori[i].confuso > 0 && caso(p) < LIVELLI[livello].recupero * 0.75) out.x = -out.x; // quasi sempre si corregge
  return out;
}
function decide(p, i, livello) {
  const f = p.lottatori[i], L = LIVELLI[livello];
  const out = { x: 0, y: 0 };
  if (inAttesa(f)) return out;
  const ia = (f.ia ??= { pensa: 0, piano: 'avvicina', tasto: null, tiene: 0 });
  const nemici = p.lottatori.filter((o) => o !== f && !inAttesa(o));
  if (!nemici.length) return out;
  const n = nemici.reduce((a, b) => (Math.hypot(a.x - f.x, a.y - f.y) < Math.hypot(b.x - f.x, b.y - f.y) ? a : b));
  const dx = n.x - f.x, dy = n.y - f.y, dist = Math.abs(dx), verso1 = Math.sign(dx) || 1;
  const premi = (tasto, x = 0, y = 0) => { out[tasto] = true; out.x = x; out.y = y; };

  // prese: decide una volta sola se ci riesce
  if (f.stato === 'tiene' || f.stato === 'preso') {
    if (f.t <= 1) ia.riesce = caso(p) < (f.stato === 'tiene' ? L.leva : L.scappa);
    if (f.t === (f.stato === 'tiene' ? (ia.riesce ? PRESA.da + 4 : PRESA.a + 3) : 10) && (ia.riesce || f.stato === 'tiene')) out.leggero = true;
    return out;
  }
  if (f.contro === 20 && caso(p) < L.leva) { out.leggero = out.guardia = true; return out; }

  // fuori dal ring: tornare viene prima di tutto
  if (!f.terra && (Math.abs(f.x) > PALCO.meta - 0.2 || f.y < -0.3) && f.stato !== 'bordo') {
    out.x = -Math.sign(f.x);
    if (f.stato !== 'libero' || caso(p) > L.recupero) return out;
    if (f.vy < 0 && f.y < 0.6) {
      if (f.salti > 0) out.salto = out.saltoTenuto = true;
      else if (f.y < -1.4 || Math.abs(f.x) > PALCO.meta + 3) premi('speciale', Math.sign(-f.x) * 0.4, 1);
    }
    return out;
  }
  if (f.stato === 'bordo') { if (f.t > 14 + L.ritardo) { if (caso(p) < 0.4) out.salto = out.saltoTenuto = true; else out.y = 1; } return out; }
  if (f.stato === 'steso') { if (f.t > 15 && caso(p) < 0.1) out.x = caso(p) < 0.5 ? 1 : -1; return out; }

  // difesa: vede arrivare il colpo e alza la guardia o schiva
  const mn = mossaDi(n);
  if (mn && dist < 2.4 && Math.abs(dy) < 1.8 && mn.colpi.length && n.t > L.ritardo * 0.5 && n.t < mn.colpi[0].a && f.stato === 'libero' && f.terra) {
    if (ia.visto !== n.mossa + p.t) { if (caso(p) < L.guardia * 0.4) { ia.tiene = 12 + Math.round(caso(p) * 8); ia.fora = mn.colpi[0].fora; } }
  }
  if (ia.tiene > 0) {
    ia.tiene--;
    out.guardia = true;
    if (ia.fora && f.stato === 'guardia') out.x = -verso1; // la spallata sfonda la guardia: meglio la capriola
    return out;
  }
  if (f.stato === 'mossa') { // carica i colpi forti solo se l'altro è lontano o stordito
    out.forteTenuto = f.carica > 0 ? f.carica < ia.caricaMeta : n.stato === 'stordito' || (dist > 1.8 && livello !== 'facile');
    ia.caricaMeta ??= 20;
    if (f.presi?.size && caso(p) < 0.35 * L.aggressivo) { if (seguito(f)) out[caso(p) < 0.2 ? 'forte' : 'leggero'] = true; else if (caso(p) < 0.12) premi('speciale', verso1, 0); }
    return out;
  }

  if (--ia.pensa <= 0) {
    ia.pensa = Math.round(L.ritardo * (0.6 + caso(p)));
    ia.caricaMeta = Math.round(caso(p) * 40);
    const r = caso(p);
    ia.piano = r < L.aggressivo ? 'avvicina' : r < L.aggressivo + (1 - L.aggressivo) * 0.5 ? 'aspetta' : 'allontana';
    ia.attacca = caso(p) < L.aggressivo;
    ia.sbaglia = caso(p) < L.errore;
  }
  if (n.inv > 40 && dist < 4) ia.piano = 'allontana';
  // non buttarsi dal bordo inseguendo
  const bordo = Math.abs(f.x + verso1 * 1.2) > PALCO.meta && Math.sign(f.x) === verso1;

  const portata = ia.sbaglia ? 2.1 : 1.35;
  if (ia.attacca && f.stato === 'libero') {
    const volano = n.danno > 85, vicino = dist < portata && Math.abs(dy) < 1.1;
    if (f.terra && vicino) {
      ia.attacca = false; const r = caso(p), sp = SCHEDE[f.id].speciali, a1 = MOSSE[sp.fermo].colpi.length, a2 = MOSSE[sp.giu].colpi.length;
      if (n.terra && !(n.desto > 0) && caso(p) < (n.stato === 'guardia' ? 0.45 : 0.06) * L.aggressivo) { premi('leggero', verso1 * 0.5, 0); out.guardia = true; return out; }
      if (n.stato === 'stordito' || (volano && r < 0.5)) premi('forte', verso1, 0);
      else if (r < 0.32) premi('leggero', Math.sign(f.dir) === verso1 ? 0 : verso1 * 0.4, 0);
      else if (r < 0.5) premi('leggero', verso1, 0);
      else if (r < 0.64) premi('leggero', 0, -1);
      else if (r < 0.74) premi('leggero', 0, 1);
      else if (r < 0.85) premi('speciale', 0, a1 && (r < 0.79 || !a2) ? 0 : a2 ? -1 : 0);
      else premi('forte', 0, r < 0.93 ? -1 : 1);
      return out;
    }
    if (f.terra && dist > 2 && dist < 4.6 && Math.abs(dy) < 0.8 && caso(p) < 0.045) { ia.attacca = false; premi('speciale', verso1, 0); return out; }
    if (f.terra && dist > 4 && caso(p) < 0.03) { // da lontano ci si prepara: carica, cura, calma
      const sp = SCHEDE[f.id].speciali, serve = (m) => (m.potenzia && !f.potenziato) || (m.dona && (m.dona[1].scorda ? f.danno > 40 && !f.scordato : m.dona[1].calma ? MALANNI.some((e) => f[e] > 0) : !(f.grinta > 0)));
      const y = serve(MOSSE[sp.fermo]) ? 0 : serve(MOSSE[sp.giu]) ? -1 : null;
      if (y !== null) { ia.attacca = false; premi('speciale', 0, y); return out; }
    }
    if (f.terra && dist < 1.1 && dy > 1.1 && dy < 2.8) { ia.attacca = false; premi(volano ? 'forte' : 'leggero', 0, 1); return out; }
    if (!f.terra && Math.hypot(dx, dy) < 1.7) {
      ia.attacca = false;
      if (dy > 0.8) premi('leggero', 0, 1); else if (dy < -0.9 && dist < 0.7) premi('leggero', 0, -1);
      else premi('leggero', caso(p) < 0.25 ? 0 : verso1, 0);
      return out;
    }
  }
  if (ia.piano === 'avvicina' && dist > 0.9) out.x = bordo ? 0 : verso1;
  else if (ia.piano === 'allontana' && Math.abs(f.x - verso1 * 2) < PALCO.meta) out.x = -verso1;
  else if (f.terra && dist > 0.3 && f.dir !== verso1) out.x = verso1 * 0.4;
  if (f.terra && dy > 1.4 && dist < 4 && caso(p) < 0.08) out.salto = out.saltoTenuto = true;
  else if (!f.terra && dy > 1.2 && f.vy < 0 && f.salti > 0 && caso(p) < 0.1) out.salto = true;
  else if (f.terra && dy < -1.4 && f.appoggio !== null && caso(p) < 0.12) out.y = -1;
  else if (f.terra && dist > 1.6 && dist < 3.4 && caso(p) < 0.018 * L.aggressivo) out.salto = true;
  return out;
}
