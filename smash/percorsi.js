// Allenamento guidato e Scala dei Maestri: solo logica, senza grafica (la provano anche i test).
import { COMANDI, PALCO, SCHEDE, comandiIA, inAttesa } from './regole.js';

// ------------------------------------------------------------- allenamento
const PESANTI = new Set([...Object.values(COMANDI.forte).flat(), 'chiudiMontante', 'chiudiMartello', 'chiudiCalcio']);
const mio = (e, tipo) => e.tipo === tipo && e.i === 0, aSegno = (e) => e.tipo === 'colpo' && e.da === 0;
/** Ogni lezione: testo col telefono, testo con la tastiera, pulsante da indicare, quante volte, e cosa la fa contare. `attacca` = il maestro colpisce. */
export const LEZIONI = [
  { tocco: 'Trascina la levetta a sinistra, poi a destra.', tasti: 'Muoviti a sinistra e a destra con A e D.', guida: 'leva', volte: 2, conta: (_, f, s) => { const v = Math.sign(Math.abs(f.com?.x ?? 0) > 0.5 ? f.com.x : 0); if (!v || s.lato === v) return 0; s.lato = v; return 1; } },
  { tocco: 'Premi Salto due volte: il secondo salto parte in aria.', tasti: 'Premi Spazio due volte: il secondo salto parte in aria.', guida: 'salto', volte: 1, conta: (ev) => ev.filter((e) => mio(e, 'salto') && e.doppio).length },
  { tocco: 'Avvicinati e colpisci con Leggero.', tasti: 'Avvicinati e colpisci con J.', guida: 'leggero', volte: 3, conta: (ev) => ev.filter((e) => aSegno(e) && !PESANTI.has(e.mossa)).length },
  { tocco: 'Colpisci con Forte. Se lo tieni premuto si carica.', tasti: 'Colpisci con K. Se lo tieni premuto si carica.', guida: 'forte', volte: 1, conta: (ev) => ev.filter((e) => aSegno(e) && PESANTI.has(e.mossa)).length },
  { tocco: 'Usa Speciale due volte: con la levetta di lato, su o giù la mossa cambia.', tasti: 'Premi L due volte: con una direzione la mossa cambia.', guida: 'speciale', volte: 2, conta: (ev) => ev.filter((e) => mio(e, 'mossa') && Object.values(SCHEDE[e.id].speciali).includes(e.nome)).length },
  { tocco: 'Il maestro attacca: tieni premuto Guardia.', tasti: 'Il maestro attacca: tieni premuto I.', guida: 'guardia', volte: 2, attacca: true, conta: (ev) => ev.filter((e) => mio(e, 'guardia') || mio(e, 'parata')).length },
  { tocco: 'Da vicino premi Presa. Quando il cerchio si chiude, premi Leggero.', tasti: 'Da vicino premi U. Quando il cerchio si chiude, premi J.', guida: 'presa', volte: 1, conta: (ev) => ev.filter((e) => mio(e, 'levaFine')).length },
];
/** Dal doppio salto in poi si può finire su una tettoia, lontano dal maestro: prima di tutto si impara a scendere. */
export const SCENDI = { tocco: 'Sei sulla tettoia: levetta in giù per scendere.', tasti: 'Sei sulla tettoia: premi S per scendere.', guida: 'leva', volte: 0 };
export const daFare = (s, p) => (s.n > 1 && LEZIONI[s.n] && p.lottatori[0].terra && p.lottatori[0].appoggio !== null ? SCENDI : LEZIONI[s.n]);
export const creaAllenamento = () => ({ n: 0, fatte: 0, memoria: {}, resta: 80 });

/** Dopo ogni fotogramma. Dice 'avanti' quando si passa alla lezione dopo, 'conta' a ogni prova riuscita, 'fine' quando si chiude. */
export function segui(s, p, eventi) {
  for (const f of p.lottatori) f.danno = Math.min(f.danno, 30); // nessuno deve volare fuori mentre impara
  const l = LEZIONI[s.n]; if (!l) return --s.resta === 0 ? 'fine' : '';
  const f = p.lottatori[0], n = l.conta(eventi.map((e) => ({ ...e, id: f.id })), f, s.memoria); if (!n) return '';
  s.fatte += n; if (s.fatte < l.volte) return 'conta';
  s.n++; s.fatte = 0; s.memoria = {}; return 'avanti';
}

/** Comandi del maestro: sta fermo a farsi colpire, si avvicina se si è lontani, attacca solo nella lezione della guardia. */
export function comandiMaestro(s, p) {
  const f = p.lottatori[1], a = p.lottatori[0], dx = a.x - f.x, d = Math.abs(dx), attacca = LEZIONI[s.n]?.attacca;
  if (inAttesa(f) || inAttesa(a)) return {};
  if (Math.abs(f.x) > PALCO.meta - 0.2 || f.y < -0.3) return comandiIA(p, 1, 'difficile'); // fuori dal ring: torna su da solo
  if (!a.terra || Math.abs(a.y - f.y) > 0.5 || f.stato !== 'libero') return {};
  const verso = Math.sign(dx) || 1;
  if (d > (attacca ? 1.05 : 3.5)) return { x: verso * 0.7 };
  if (f.dir !== verso) return { x: verso * 0.4 };
  return attacca && p.t % 70 === 0 ? { leggero: true } : {};
}

// ------------------------------------------------------------- Scala dei Maestri
export const GRADINI = 8, MAESTRO = 'samuele', VICE = 'chen';
const LUOGHI = ['parco', 'lancenigo', 'chenjiagou', 'tempio'];
const intero = (n) => Number.isInteger(n) && n >= 0;
/** Sette avversari a sorte, dal meno forte al più forte, poi il Maestro. */
export function creaScala(caso = Math.random, titoli = 0) {
  const tutti = Object.keys(SCHEDE).filter((id) => id !== MAESTRO && id !== VICE), lista = [];
  while (lista.length < GRADINI - 1) lista.push(...tutti.splice(Math.floor(caso() * tutti.length), 1));
  const forza = (id) => SCHEDE[id].atk + SCHEDE[id].def;
  return { lista: [...lista.sort((a, b) => forza(a) - forza(b)), MAESTRO], passo: 0, titoli };
}
/** Quella salvata sul telefono, se è ancora buona. */
export const leggiScala = (s) => (Array.isArray(s?.lista) && s.lista.length === GRADINI && s.lista.every((id) => Object.hasOwn(SCHEDE, id)) && intero(s.passo) && s.passo < GRADINI ? { lista: s.lista, passo: s.passo, titoli: intero(s.titoli) ? s.titoli : 0 } : creaScala());
/** Nessuno combatte contro sé stesso: al suo posto sale il vice. */
export const rivale = (s, io, n = s.passo) => (s.lista[n] !== io ? s.lista[n] : io === VICE ? MAESTRO : VICE);
export const livelloDi = (n) => (n < 2 ? 'facile' : n < 5 ? 'normale' : 'difficile');
export const luogoDi = (n) => LUOGHI[n % LUOGHI.length];
/** Dopo una vittoria: un gradino più su, o una scala nuova se era l'ultimo. */
export const sali = (s, caso) => (s.passo + 1 < GRADINI ? { ...s, passo: s.passo + 1 } : creaScala(caso, s.titoli + 1));
