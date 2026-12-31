// Smash in rete, uno contro uno. Si mandano solo i comandi: i due dispositivi fanno i conti ognuno per sé e arrivano allo stesso
// risultato. I propri comandi valgono quasi subito; quelli dell'altro si prevedono (continua a fare quello che faceva) e, quando
// arrivano diversi, si torna a quel fotogramma e si rifà la partita da lì. Così il ritardo della rete non si sente nelle dita.
import { passo } from './regole.js';

export const RITARDO = 3; // fotogrammi tra il tasto e l'azione: nascondono gran parte del viaggio in rete
const ANTICIPO = 45; // oltre questi fotogrammi senza notizie si aspetta l'altro
const RINTOCCO = 250, STRETTO = 60; // millisecondi tra i messaggi: quando non cambia nulla, e al massimo
const CONTROLLO = 60; // ogni quanti fotogrammi si confrontano le due partite
const BIT = ['salto', 'leggero', 'forte', 'speciale', 'saltoTenuto', 'forteTenuto', 'guardia'], SCATTI = 0b1111;

const quarti = (v) => Math.max(0, Math.min(8, Math.round((v || 0) * 4) + 4));
/** Un comando in un numero solo: levetta a quarti e sette tasti. */
export const codifica = (c) => quarti(c.x) + quarti(c.y) * 9 + BIT.reduce((s, b, i) => s | (c[b] ? 1 << i : 0), 0) * 81;
export const decodifica = (n) => { const b = Math.floor(n / 81), c = { x: ((n % 81) % 9 - 4) / 4, y: (Math.floor((n % 81) / 9) - 4) / 4 }; BIT.forEach((k, i) => { c[k] = !!(b & (1 << i)); }); return c; };
const FERMO = codifica({}), VALIDO = 81 << BIT.length;
/** Quel che resta di un comando se non cambia niente: tasti tenuti sì, tasti appena premuti no. */
const tieni = (n) => (n % 81) + (Math.floor(n / 81) & ~SCATTI) * 81;

/** Browser diversi possono sbagliare di un soffio seni e radici: arrotondando restano d'accordo. */
function arrotonda(p) { for (const f of p.lottatori) for (const k in f) if (typeof f[k] === 'number' && !Number.isInteger(f[k])) f[k] = Math.round(f[k] * 1e5) / 1e5; }
function impronta(p) {
  let h = 7; const metti = (v) => { h = Math.imul(h ^ (v | 0), 16777619); };
  for (const f of p.lottatori) { for (const k of ['x', 'y', 'vx', 'vy', 'danno', 'scudo']) metti(Math.round(f[k] * 1000)); metti(f.vite); metti(f.t); for (const c of f.stato + (f.mossa ?? '')) metti(c.charCodeAt(0)); }
  return h;
}
/** Copia dallo stato ricevuto solo ciò che ha la forma giusta: arriva da un altro dispositivo, non ci si fida. */
function fondi(mio, suo) {
  for (const k in suo) {
    const v = suo[k], m = mio[k]; if (k === '__proto__' || k === 'id' || k === 'nome') continue;
    if (v && typeof v === 'object' && Array.isArray(v.insieme)) mio[k] = new Set(v.insieme.filter((s) => /^[\w:]{1,12}$/.test(s)));
    else if (v && typeof v === 'object') { if (m && typeof m === 'object') fondi(m, v); }
    else if (v === null || typeof v === 'boolean' || Number.isFinite(v) || (typeof v === 'string' && /^\w{0,24}$/.test(v))) mio[k] = v;
  }
}
const imballa = (p) => JSON.parse(JSON.stringify(p, (k, v) => (v instanceof Set ? { insieme: [...v] } : k === 'eventi' ? undefined : v)));

/** `io` è il mio posto (0 chi crea, 1 chi entra); `manda(messaggio)` spedisce all'altro; `ora()` dà i millisecondi. */
export function creaDuello({ partita, io, manda, ora = () => performance.now() }) {
  let p = partita, avuti = 0, daRifare = Infinity, spedito = -1e9, cambiato = false, mio = 0, suo = 0, sentito = ora(), salvo = null, suaImpronta = null, chiesto = -1e9;
  const miei = Array(RITARDO).fill(FERMO), suoi = [], usati = [], foto = new Map(), registro = [], sospesi = [], impronte = new Map();
  const chiave = (e) => `${e.tipo}|${e.i}|${e.da ?? ''}|${e.nome ?? ''}`;

  /** Un fotogramma di regole; prima mette via una copia per poter tornare indietro. */
  function esegui() {
    const n = p.t; foto.set(n, structuredClone(p)); usati[n] = n < suoi.length ? suoi[n] : tieni(suoi.at(-1) ?? FERMO);
    const c = []; c[io] = decodifica(miei[n]); c[1 - io] = decodifica(usati[n]); const ev = passo(p, c); arrotonda(p); return ev;
  }
  function spedisci() {
    const c = []; for (let k = avuti; k < miei.length; k++) if (k === avuti || miei[k] !== miei[k - 1]) c.push(k, miei[k]);
    spedito = ora(); cambiato = false; manda({ t: 'c', n: miei.length, c, a: suoi.length, f: p.t, v: Math.round(mio * 10) / 10, z: impronte.size ? [...impronte].at(-1) : null });
  }
  /** Da chiamare a ogni fotogramma dello schermo, anche in pausa: un messaggio perso non deve bloccare nessuno. */
  function batti() { const d = ora() - spedito; if (d >= RINTOCCO || (cambiato && d >= STRETTO)) spedisci(); }

  /** Se sono arrivati comandi diversi dal previsto rifà la partita da lì. Rende gli eventi mai visti prima. */
  function correggi() {
    let nuovi = [];
    if (daRifare < p.t) {
      const meta = p.t, da = daRifare, vecchi = new Map(); p = structuredClone(foto.get(da));
      for (let k = da; k < meta; k++) for (const e of registro[k] ?? []) vecchi.set(e, (vecchi.get(e) ?? 0) + 1);
      for (let k = sospesi.length - 1; k >= 0; k--) if (sospesi[k][0] >= da) sospesi.splice(k, 1);
      while (p.t < meta) { const k = p.t; for (const e of esegui()) { const c = chiave(e), n = vecchi.get(c) ?? 0; if (e.tipo === 'fine') sospesi.push([k, e]); else if (n) vecchi.set(c, n - 1); else { nuovi.push(e); (registro[k] ??= []).push(c); } } }
    }
    daRifare = Infinity;
    // fin dove i comandi di tutti e due sono noti la partita è sicura
    const sicuro = Math.min(suoi.length, p.t);
    for (const [k, s] of foto) { if (k > sicuro) break; if (k % CONTROLLO === 0 && !impronte.has(k)) { impronte.set(k, impronta(s)); salvo = { k, s }; if (impronte.size > 8) impronte.delete(impronte.keys().next().value); } if (k < sicuro) foto.delete(k); }
    while (sospesi.length && sospesi[0][0] < suoi.length) nuovi.push(sospesi.shift()[1]); // la fine si annuncia solo quando è certa
    if (io && suaImpronta && impronte.has(suaImpronta[0])) { if (impronte.get(suaImpronta[0]) !== suaImpronta[1] && ora() - chiesto > 1000) { chiesto = ora(); manda({ t: 'stato?' }); } suaImpronta = null; }
    return nuovi;
  }

  return {
    get p() { return p; }, get attesa() { return !suoi.length || p.t - suoi.length >= ANTICIPO; }, get silenzio() { return ora() - sentito; }, batti, correggi,
    /** Chi è avanti rallenta un poco, così nessuno dei due fa da lepre. */
    get ritmo() { const d = (mio - suo) / 2; return d > 1.5 ? Math.max(0.8, 1 - d * 0.02) : 1; },
    /** Avanza di un fotogramma con il mio comando. Da chiamare dopo correggi() e solo se non si è in attesa. */
    avanza(com) {
      const c = codifica(com); if (c !== miei.at(-1)) cambiato = true; miei.push(c);
      const n = p.t, ev = esegui(), subito = []; registro[n] = []; for (const e of ev) if (e.tipo === 'fine') sospesi.push([n, e]); else { registro[n].push(chiave(e)); subito.push(e); }
      batti(); return subito;
    },
    ricevi(m) {
      sentito = ora();
      if (m.t === 'c') {
        const { n, c, a } = m; if (!Number.isInteger(n) || !Number.isInteger(a) || !Array.isArray(c) || c.length > 4000 || n > suoi.length + 1200) return;
        avuti = Math.max(avuti, Math.min(a, miei.length));
        if (c.length && c.every((v) => Number.isInteger(v) && v >= 0) && c[0] <= suoi.length) {
          let j = 0; for (let k = suoi.length; k < n; k++) { while (j + 2 < c.length && c[j + 2] <= k) j += 2; const v = c[j + 1]; if (!(v < VALIDO)) return; suoi.push(v); if (k < p.t && usati[k] !== v) daRifare = Math.min(daRifare, k); }
        }
        if (Number.isFinite(m.f) && Number.isFinite(m.v)) { mio += (p.t - m.f - mio) * 0.2; suo += (m.v - suo) * 0.2; }
        if (Array.isArray(m.z)) suaImpronta = m.z;
      } else if (m.t === 'stato?' && !io && salvo) manda({ t: 'stato', k: salvo.k, s: imballa(salvo.s) });
      else if (m.t === 'stato' && io && Number.isInteger(m.k) && m.k % CONTROLLO === 0 && m.k <= p.t && m.k <= suoi.length && m.s?.lottatori?.length === 2) {
        // le due partite non coincidono più: vale quella di chi l'ha creata
        const meta = p.t, q = structuredClone(p); fondi(q, m.s); if (q.t !== m.k) return; p = q; impronte.clear(); foto.clear(); while (p.t < meta) { const k = p.t; registro[k] ??= []; for (const e of esegui()) if (e.tipo === 'fine' && !sospesi.some((s) => s[1].tipo === 'fine')) sospesi.push([k, e]); } daRifare = Infinity;
      }
    },
  };
}
