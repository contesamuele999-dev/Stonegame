// Stone Temple Smash: il ciclo di gioco. Le regole stanno in regole.js, qui c'è tutto ciò che si vede e si sente.
import * as THREE from '../vendor/three180.js';
import { TICK, REG, PALCO, MOSSE, COMANDI, LEVE, PRESA, SCHEDE, SERIE, MALANNI, creaPartita, passo, comandiIA, inAttesa, radice as origine } from './regole.js';
import { caricaLottatore, liberaLottatore } from './lottatore.js';
import { I, creaAnimatore } from './pose.js';
import { creaArena, ARENE } from './arena.js';
import { creaTemi } from './temi.js';
import { ENTRATE, creaEntrate, creaSegni } from './entrate.js';
import { creaFilo, creaTocco, inquadra, intreccia, puntaDi } from './leve.js';
import { PUNTE, lettere, misuraArti, pennellata, scudo } from './comune.js';
import { ALTRI } from './schede.js';
import { creaComandi, LEGENDA, TASTI_VISTI } from './comandi.js';
import { GRADINI, LEZIONI, MAESTRO, VICE, comandiMaestro, creaAllenamento, daFare, creaScala, leggiScala, livelloDi, luogoDi, rivale, sali, segui } from './percorsi.js';
import { creaDuello } from './rete.js';
import { LEGGERO } from './motore/quality.js';
import { createPipeline } from './motore/render-pipeline.js';
import { shared } from './motore/arena-shaders.js';
import { createAura, createDust, createImpacts, createShards, createTrail, createWaves } from './motore/fx.js';

const { min, max, abs, sin, cos, PI, hypot, random } = Math, damp = THREE.MathUtils.damp, lim = THREE.MathUtils.clamp;
const TINTE = [0x5cc8ff, 0xff7a34, 0x8ee06a, 0xe58cff], ORO = 0xffc860, LIVELLI = ['facile', 'normale', 'difficile'];
const suona = (n, k = 1, x = 0) => window.Sound?.play(n, k, x / 11), traccia = (t) => window.Sound?.setTrack(t);
const TITOLI = {
  samuele: 'Il Maestro della Videopatia', chen: 'Il Guardiano di Chenjiagou', elia: 'Il Perfezionista', andrea: 'La Calma Sovrastante',
  strahinja: 'Il Tallone Confusionario', katya: 'Il Pennello che Colpisce', chicca: 'Il Ventaglio di Fuoco', niccolo: "L'Orso in Bianco",
};
for (const [id, r] of Object.entries(ALTRI)) TITOLI[id] = r[3];
const EFFETTO = { ansia: 'Ansia', lento: 'Lento', muto: 'Senza speciali', confuso: 'Confuso', veleno: 'Dolori', fragile: 'Fragile', grinta: 'Grinta', tosto: 'Tosto', calma: 'Calma' };

let aperto = null;
/** Tasto "indietro" del telefono: vero se la partita va in pausa e si resta qui. */
export const indietro = () => !!aperto?.indietro();
export const prova = () => aperto?.prova;

export async function apri({ chiudi }) {
  if (aperto) return aperto;
  const radice = document.createElement('div'); radice.className = 'sm'; radice.setAttribute('role', 'dialog'); radice.setAttribute('aria-label', 'Stone Temple Smash');
  radice.innerHTML = `<canvas></canvas><div class="sm-etichette"></div><div class="sm-hud" hidden></div><div class="sm-grido" aria-live="polite"></div><div class="sm-mosse" aria-hidden="true"></div><div class="sm-mosse destra" aria-hidden="true"></div><div class="sm-carta" aria-hidden="true"></div><div class="sm-tempo" aria-hidden="true" hidden><i></i><em></em><b></b></div><p class="sm-salta" hidden></p><div class="sm-attesa" role="status" hidden>Cambio arena…</div><div class="sm-aiuto" hidden></div><div class="sm-lezione" role="status" hidden></div><div class="sm-attesa sm-linea" role="status" hidden></div>
    <button type="button" class="sm-pausa" data-s="pausa" aria-label="Pausa" hidden>Ⅱ</button><div class="sm-pannello"><div class="sm-carico"><b>Stone Temple Smash</b><span lang="zh">石廟功夫</span><i><em></em></i><p>Preparo il campo…</p></div></div>`;
  const stile = document.createElement('link'); stile.rel = 'stylesheet'; stile.href = new URL('./smash.css', import.meta.url).href;
  const pronto = new Promise((ok) => { stile.onload = stile.onerror = ok; });
  // Non tutti gli schermi girano col telefono (app installata, rotazione bloccata): finché restano in verticale si disegna già coricato.
  const verticale = matchMedia('(orientation: portrait) and (pointer: coarse)'), corica = () => radice.classList.toggle('coricato', verticale.matches);
  corica(); verticale.addEventListener('change', corica);
  document.head.append(stile); document.body.append(radice); document.body.classList.add('st-open');
  radice.style.setProperty('--pennello', pennellata());
  const $ = (s) => radice.querySelector(s), colonne = radice.querySelectorAll('.sm-mosse'), salta = radice.querySelector('.sm-salta'), tela = $('canvas'), pann = $('.sm-pannello'), hud = $('.sm-hud'), grido = $('.sm-grido'), carta = $('.sm-carta'), etich = $('.sm-etichette'), aiuto = $('.sm-aiuto'), cerchio = $('.sm-tempo'), lavagna = $('.sm-lezione');
  const barra = (k) => { const e = $('.sm-carico em'); if (e) e.style.transform = `scaleX(${k})`; };
  const pref = { modo: 'cpu', livello: 'normale', squadra: [], quanti: 2, arena: 'tempio', pulsanti: 'normali', mano: 'destra' }, TUTTI = Object.keys(SCHEDE);
  try { Object.assign(pref, JSON.parse(localStorage.getItem('stt_smash') || '{}')); } catch { /* preferenze illeggibili: si riparte da quelle di base */ }
  pref.squadra = [...new Set([...[pref.squadra].flat(), ...TUTTI])].filter((id) => SCHEDE[id]).slice(0, 4); // un posto a testa, mai due volte la stessa persona
  if (![2, 3, 4].includes(pref.quanti)) pref.quanti = 2; if (!LIVELLI.includes(pref.livello)) pref.livello = 'normale'; if (!ARENE[pref.arena]) pref.arena = 'tempio'; pref.scala = leggiScala(pref.scala);
  const salva = () => { try { localStorage.setItem('stt_smash', JSON.stringify(pref)); } catch { /* memoria piena o vietata: pazienza */ } };
  const applicaTasti = () => { radice.classList.toggle('grandi', pref.pulsanti === 'grandi'); radice.classList.toggle('mancino', pref.mano === 'sinistra'); }; applicaTasti();
  // in rete si è sempre in due: chi crea la partita sta a sinistra. `rete` dura quanto il collegamento, `duello` quanto un incontro.
  let rete = null, duello = null, menuAperto = false, fermoDa = 0;
  const inRete = () => pref.modo === 'rete', inScala = () => pref.modo === 'scala', inProva = () => pref.modo === 'prova', fissi = () => inRete() || inScala() || inProva(), quanti = () => (fissi() ? 2 : pref.quanti);
  // la Scala e l'allenamento scelgono da soli avversario, luogo e difficoltà, senza toccare le preferenze
  const luogo = () => (inScala() ? luogoDi(pref.scala.passo) : pref.arena), livello = () => (inScala() ? livelloDi(pref.scala.passo) : pref.livello);
  let allena = null, salito = ''; // allenamento in corso; com'è andato l'ultimo gradino: '', 'su' o 'cima'
  const squadra = () => { const io = pref.squadra[0]; if (inScala()) return [io, rivale(pref.scala, io)]; if (inProva()) return [io, io === MAESTRO ? VICE : MAESTRO]; if (!inRete()) return pref.squadra.slice(0, pref.quanti); const s = [pref.squadra[0], rete?.altro?.id ?? pref.squadra[1]]; return rete?.io ? s.reverse() : s; };

  let chiuso = false, raf = 0, renderer, pipeline, arena, comandi, scena = new THREE.Scene(), attori = {}, posto = 0, PASSO = 2.9, INTRO = 7.3, entrate, segni, temi;
  const FERMI = 1.4; // dopo le entrate: tutti ai loro posti, poi si comincia
  const libera = () => {
    if (chiuso) return; chiuso = true; aperto = null; chiudiRete(); cancelAnimationFrame(raf); comandi?.libera(); document.removeEventListener('visibilitychange', nascosto); verticale.removeEventListener('change', corica); document.removeEventListener('keydown', saltaTasto); entrate?.libera(); temi?.libera();
    for (const l of Object.values(attori)) liberaLottatore(l); arena?.libera(); pipeline?.composer.passes.forEach((p) => p.dispose?.()); pipeline?.composer.dispose();
    scena.traverse((o) => { o.geometry?.dispose(); for (const m of [o.material ?? []].flat()) m.dispose(); }); renderer?.dispose(); renderer?.forceContextLoss();
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    radice.remove(); stile.remove(); document.body.classList.remove('st-open');
  };
  const esci = () => { libera(); chiudi(); };
  const errore = (testo) => { pann.hidden = false; pann.innerHTML = `<div class="sm-carico"><b>Non si apre</b><p>${testo}</p><button type="button" class="sm-b sm-primario" data-s="esci">Torna al menu</button>${tastoSegnala()}</div>`; };
  const tastoSegnala = () => (window.Segnala ? '<button type="button" class="sm-b" data-s="segnala">Segnala un problema</button>' : '');
  const nascosto = () => { if (document.hidden && stato === 'gara' && !duello) pausa(); };
  const LARGO = 1.75; // distanza tra i lottatori nella schermata di scelta
  let stato = 'carico', primaPausa = 'gara';

  radice.addEventListener('click', (e) => { const b = e.target.closest('[data-s]'); if (b) { suona(VOCI[b.dataset.s] ?? 'tap'); azioni[b.dataset.s]?.(b.dataset.v, b); } else saltaEntrate(); });
  /** Tocco, Invio o spazio: si va dritti al combattimento. */
  const saltaEntrate = () => { if (stato === 'intro' && tScena < INTRO - FERMI) tScena = INTRO - FERMI - 0.001; /* un soffio prima: ciò che chiude le entrate deve ancora succedere */ }, saltaTasto = (e) => { if (!e.repeat && (e.code === 'Enter' || e.code === 'Space')) saltaEntrate(); };
  document.addEventListener('keydown', saltaTasto);
  aperto = {
    /** Tasto "indietro": in partita mette in pausa, altrimenti si esce. Vero se si resta qui. */
    indietro() { if (stato === 'gara' || stato === 'intro') { pausa(); return true; } libera(); return false; }, chiudi: libera,
    get prova() { return { partita, V, rete, duello, cam, stato, pipeline, renderer, attori, comandi, vai: (s) => { for (let k = 0; k < s * 60; k++) fotogramma(TICK); }, ferma: () => cancelAnimationFrame(raf) }; },
  };
  const VOCI = { chi: 'scegli', combatti: 'conferma', pronto: 'conferma', esci: 'indietro', menu: 'indietro', chiudiMosse: 'indietro', lascia: 'indietro', mosse: 'foglio', pausa: 'foglio', riprendi: 'foglio' }, sipario = (subito) => window.sipario?.(radice, subito);
  const azioni = {
    esci, pausa: () => pausa(), riprendi: () => riprendi(), combatti: () => combatti(), rivincita: () => (partita?.io === undefined ? cala() : diPronto(true)), menu: () => { sipario(true); if (rete && stato !== 'fine') chiudiRete(); scelta(); }, mosse: () => elencoMosse(),
    modo: (v) => { if (v === pref.modo) return; if (v !== 'rete') chiudiRete(); else schermoPieno(); /* così anche la tastiera del codice esce dritta */ pref.modo = v; posto = 0; disponi(); scelta(); cambiaArena().catch(intoppo); }, livello: (v) => { pref.livello = v; scelta(); }, posto: (v) => { if (!fissi()) { posto = +v; scelta(); } }, arena: (v) => { if (rete?.io || rete?.pronto) return; pref.arena = v; dici(); scelta(); cambiaArena(); },
    quanti: (v) => { pref.quanti = +v; posto = min(posto, pref.quanti - 1); disponi(); scelta(); }, crea: () => collega(), entra: () => collega(rete?.scritto ?? ''), lascia: () => { chiudiRete(); posto = 0; disponi(); scelta(); }, pronto: () => diPronto(true), aspetta: () => diPronto(false), copia: (_, b) => navigator.clipboard?.writeText(rete.codice).then(() => { b.textContent = 'Copiato'; }, () => {}),
    chi: (v) => { if (inRete()) { if (v !== rete?.altro?.id && !rete?.pronto) scegliMio(v); return; } const s = pref.squadra, k = s.indexOf(v); if (k >= 0) s[k] = s[posto]; s[posto] = v; disponi(); scelta(); }, segnala: (_, b) => window.Segnala().then((t) => { b.textContent = t; }),
    pulsanti: (v) => { pref.pulsanti = v; applicaTasti(); salva(); elencoMosse(); }, mano: (v) => { pref.mano = v; applicaTasti(); salva(); elencoMosse(); },
    allenati: () => { pref.allenato = true; azioni.modo('prova'); scelta(); combatti(); }, sogia: () => { pref.allenato = true; scelta(); },
    prossimo: () => { sipario(true); scelta(); cambiaArena().catch(intoppo); combatti(); }, azzera: () => { pref.scala = creaScala(random, pref.scala.titoli); disponi(); scelta(); cambiaArena().catch(intoppo); },
    vai: (v) => { sipario(true); azioni.modo(v); scelta(); },
    chiudiMosse: () => (primaMosse === 'pausa' ? menuPausa() : scelta()),
  };

  await pronto;
  try { renderer = new THREE.WebGLRenderer({ canvas: tela, antialias: false, powerPreference: 'high-performance' }); } catch { errore('Questo dispositivo non riesce a disegnare la scena 3D. Prova ad aggiornare il browser o ad attivare l\'accelerazione grafica.'); return aperto; }
  const cam = new THREE.PerspectiveCamera(30, 1, 0.3, 260), sole = new THREE.DirectionalLight(), leggera = LEGGERO;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  tela.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (!chiuso) { cancelAnimationFrame(raf); errore('La scheda grafica ha interrotto la scena. Riapri la modalità dal menu.'); } });
  const misura = [0, 0]; let daMisurare = true; // leggere le misure a ogni fotogramma costringe il browser a reimpaginare
  new ResizeObserver(() => { daMisurare = true; }).observe(radice);
  const adatta = () => { if (!daMisurare) return; daMisurare = false; const w = radice.clientWidth || 1, h = radice.clientHeight || 1; if (w === misura[0] && h === misura[1]) return; misura[0] = w; misura[1] = h; cam.aspect = w / h; cam.updateProjectionMatrix(); renderer.setSize(w, h, false); pipeline.composer.setSize(w, h); };

  // ------------------------------------------------------------- stato di gioco
  let partita = null, V = [], acc = 0, tempo = 0, tScena = 0, scossa = 0, bagliore = 0, colpoVisivo = 0, lento = 0, zoom = 0, cine = null, daLeva = false, filo = null, ultimo = performance.now(), primaMosse = '';
  const occhio = new THREE.Vector3(0, 2, 9), mira = new THREE.Vector3(0, 1.3, 0), vv = new THREE.Vector3(), fuoco = new THREE.Vector3();

  // ------------------------------------------------------------- lottatori e luoghi: si scarica solo ciò che si sceglie
  const inArrivo = {};
  /** Scarica un lottatore, prepara i suoi materiali e lo tiene pronto. Chiamarla due volte non lo scarica due volte. */
  const prendi = (id) => (attori[id] ? Promise.resolve(attori[id]) : (inArrivo[id] ??= (async () => {
    try {
      const l = await caricaLottatore(id); if (chiuso) { liberaLottatore(l); return null; }
      l.arto = misuraArti(l); l.punta = misuraArti(l, PUNTE); l.gruppo.visible = false; scena.add(l.gruppo); if (temi) preparaMosse(id); await pipeline.compila(temi ? scena : l.gruppo); if (chiuso) { liberaLottatore(l); return null; }
      return (attori[id] = l);
    } finally { delete inArrivo[id]; }
  })()));
  const mosseDi = (id) => Object.values(SCHEDE[id].speciali).map((k) => MOSSE[k]);
  /** Oggetti e ideogrammi delle mosse speciali: pronti prima del combattimento, non al primo colpo. */
  const preparaMosse = (id) => { temi.prepara(mosseDi(id).map((m) => m.nome)); segni.prepara([ENTRATE[id].segno, ...mosseDi(id).map((m) => m.cinese[0])], renderer); };
  let arenaPronta = null, lavoroArena = null;
  /** Porta in scena il luogo scelto. Se nel frattempo si cambia idea, vince l'ultima scelta. */
  const cambiaArena = () => (!lavoroArena && arenaPronta === luogo() ? Promise.resolve() : lavoroArena ??= (async () => { // arena già pronta: niente lavoro, altrimenti il `finally` finirebbe prima di assegnarlo e resterebbe occupato per sempre
    try {
      while (!chiuso && arenaPronta !== luogo()) {
        const id = luogo(); $('.sm-attesa').hidden = false; await new Promise((ok) => setTimeout(ok, 40));
        arena?.libera(); arena = null; arenaPronta = null; arena = await creaArena({ scene: scena, renderer, pipeline, leggera, id }); arenaPronta = id; if (chiuso) { arena.libera(); return; }
        await pipeline.compila();
      }
    } finally { lavoroArena = null; if (!chiuso) { $('.sm-attesa').hidden = true; pipeline.governor.settle(150); ultimo = performance.now(); } }
  })());
  const intoppo = (e) => { console.error('smash:', e); if (!chiuso) { stato = 'rotto'; errore('Non sono riuscito a scaricare la scena. Controlla la connessione e riprova.'); } };

  let fx;
  try {
    pipeline = createPipeline({ renderer, scene: scena, camera: cam, sun: sole, size: [radice.clientWidth || 1, radice.clientHeight || 1] }); pipeline.sole = sole; adatta(); barra(0.1);
    await new Promise((r) => setTimeout(r, 30)); // lascia disegnare la schermata di attesa
    await cambiaArena(); barra(0.4);
    let k = 0.4; await Promise.all(squadra().map(async (id) => { await prendi(id); barra(k += 0.4 / quanti()); }));
    if (chiuso) return null;
    fx = { schegge: createShards(scena), polvere: createDust(scena), lampi: createImpacts(scena, cam), onde: createWaves(scena), scie: TINTE.map(() => createTrail(scena)), aure: TINTE.map(() => createAura(scena)), scudi: TINTE.map((t) => scudo(scena, t)) };
    segni = creaSegni(scena); filo = creaFilo(scena); segni.prepara(LEVE.flatMap((k) => [...MOSSE[k].cinese].filter((_, n, t) => n < 2 || n === t.length - 1)), renderer); temi = creaTemi(scena, { leggera, suolo: (a) => a.y ?? 0 }); entrate = creaEntrate({ scena, fx, segni, arena: () => arena, suona, trema: (k) => trema(k), lampo: (k) => { bagliore = max(bagliore, k); colpoVisivo = max(colpoVisivo, k * 0.6); } });
  } catch (e) { console.error('smash:', e); if (!chiuso) errore('Non sono riuscito a scaricare la scena. Controlla la connessione e riprova.'); return aperto; }

  const vista = (id, i, dir) => ({ id, l: attori[id] ?? null, anim: creaAnimatore(i * 1.3), tocco: creaTocco(), ax: 0, ay: 0, x: 0, y: 0, giro: dir * 1.25, presi: 0, colpi: 0, lampo: 0, danno: 0, ex: 0, ey: 0 });
  const finto = (dir) => ({ dir, stato: 'libero', t: 0, vx: 0, vy: 0, terra: true, tipo: '', stordito: 0, volo: 0, carica: 0 });
  /** Schermata di scelta: i lottatori in fila, rivolti a chi guarda. Chi manca arriva appena scaricato. */
  function disponi() {
    partita = null; const s = squadra(), n = s.length;
    V = s.map((id, i) => { const dir = i < n / 2 ? 1 : -1; return Object.assign(vista(id, i, dir), { finto: finto(dir), x: (i - (n - 1) / 2) * LARGO }); });
    for (const id of s) if (!attori[id]) prendi(id).then((l) => { if (l && !partita) for (const v of V) if (v.id === id) v.l = l; }, intoppo);
    if (leggera) for (const id in attori) if (!s.includes(id)) { liberaLottatore(attori[id]); delete attori[id]; } // sul telefono la memoria è poca
  }

  // ------------------------------------------------------------- schermate
  const mostra = (html, classe) => { pann.hidden = false; pann.className = 'sm-pannello ' + classe; pann.innerHTML = html; pann.querySelector('.sm-primario')?.focus({ preventScroll: true }); };
  const gruppo = (nome, chiave, voci) => `<div class="sm-gruppo" role="group" aria-label="${nome}">${voci.map(([v, t]) => `<button type="button" class="${pref[chiave] === v ? 'si' : ''}" aria-pressed="${pref[chiave] === v}" data-s="${chiave}" data-v="${v}">${t}</button>`).join('')}</div>`;
  const umani = () => (pref.modo === 'due' && !comandi.conTocco ? 2 : 1), chiGioca = (i) => (inRete() ? (i === (rete?.io ?? 0) ? 'Tu' : rete?.altro?.nome ?? 'Avversario') : umani() === 2 && i < 2 ? `Giocatore ${i + 1}` : !i ? 'Tu' : inScala() ? `Incontro ${pref.scala.passo + 1} di ${GRADINI}` : inProva() ? 'Chi ti allena' : 'Computer');
  const targa = (id, i) => `<button type="button" class="sm-targa g${i}${i === posto ? ' si' : ''}" aria-pressed="${i === posto}" data-s="posto" data-v="${i}"><small>${chiGioca(i)}</small><b>${SCHEDE[id].nome}</b><span>${TITOLI[id]}</span><span class="sm-forza"><i style="--k:${SCHEDE[id].atk / 100}">Forza ${SCHEDE[id].atk}</i><i style="--k:${SCHEDE[id].def / 100}">Resistenza ${SCHEDE[id].def}</i></span></button>`;
  const tasti = (due) => TASTI_VISTI[due ? 'due' : 'solo'].map((g, i) => `<div class="sm-tastiera g${i}">${g.map(([k, a]) => `<span><kbd>${k}</kbd>${a}</span>`).join('')}</div>`).join('');
  /** Al posto delle arene: gli avversari della Scala, oppure cosa succede in allenamento. */
  const percorso = () => { const s = pref.scala, io = pref.squadra[0]; return inProva() ? '<span class="sm-nota">Sette prove per imparare i comandi. Qui nessuno perde vite.</span>' : `<div class="sm-scala"><span class="sm-nota">${ { facile: 'Facile', normale: 'Normale', difficile: 'Difficile' }[livello()]}, ${ARENE[luogo()].nome}${s.titoli ? `. Scale vinte: ${s.titoli}` : ''}</span><ol>${s.lista.map((_, n) => { const id = rivale(s, io, n); return `<li class="${n < s.passo ? 'vinto' : n === s.passo ? 'ora' : ''}"><img src="img/volti/${id}.jpg" alt="${SCHEDE[id].nome}${n < s.passo ? ', battuto' : ''}"></li>`; }).join('')}</ol></div>`; };
  const invito = () => mostra('<div class="sm-menu"><h2>Prima volta?</h2><p>In due minuti provi levetta, colpi, guardia e leve. Lo ritrovi quando vuoi alla voce Allenamento.</p><button type="button" class="sm-b sm-primario" data-s="allenati">Fai l\'allenamento</button><button type="button" class="sm-b" data-s="sogia">So già giocare</button></div>', 'sm-velo');
  function scelta() {
    aiuto.hidden = lavagna.hidden = true; allena = null; radice.classList.remove('allena'); comandi.indica();
    if (stato !== 'scelta') { stato = 'scelta'; hud.hidden = $('.sm-pausa').hidden = true; etich.innerHTML = ''; comandi.accendi(false); entrate.ferma(); temi.svuota(); carta.className = 'sm-carta'; salta.hidden = true; traccia('scelta'); fx.scie.forEach((x) => x.clear()); disponi(); }
    salva();
    const due = umani() === 2, s = squadra(), f = document.activeElement, dove = pann.contains(f) && f.dataset.s ? `[data-s="${f.dataset.s}"]${f.dataset.v ? `[data-v="${f.dataset.v}"]` : ''}` : null;
    const breve = (id) => { const [n, ...c] = SCHEDE[id].nome.split(' '); return c.length && TUTTI.find((o) => SCHEDE[o].nome.split(' ')[0] === n) !== id ? c.at(-1) : n; }; // due Lorenzo, tre Chen: dal secondo in poi il cognome
    const scorso = pann.querySelector('.sm-lista')?.scrollLeft;
    const ritratto = (id) => { const k = s.indexOf(id); return `<button type="button" class="${k >= 0 ? 'g' + k : ''}" aria-pressed="${k === posto}" data-s="chi" data-v="${id}"><img src="img/volti/${id}.jpg" alt=""><b>${breve(id)}</b>${k >= 0 ? `<i>${due && k < 2 ? 'G' + (k + 1) : k === (inRete() ? rete?.io ?? 0 : 0) ? 'TU' : inRete() ? 'RIVALE' : 'CPU'}</i>` : ''}</button>`; };
    mostra(`<header><h2>Stone Temple Smash</h2><p>Colpisci per alzare la percentuale: più è alta, più si vola lontano. Chi cade fuori perde una vita, vince l'ultimo che resta.</p><button type="button" class="sm-x" data-s="esci" aria-label="Esci">✕</button></header>
      <div class="sm-targhe" style="--n:${s.length};--l:calc(${(LARGO * 100 / (0.536 * lontano() * cam.aspect)).toFixed(2)} * var(--vw))">${s.map(targa).join('')}</div>
      <div class="sm-lista" role="group" aria-label="Scegli il lottatore: ${chiGioca(posto)}">${TUTTI.map(ritratto).join('')}</div>
      <div class="sm-riga">${inScala() || inProva() ? percorso() : `<div class="sm-luoghi" role="group" aria-label="Arena">${Object.entries(ARENE).map(([id, a]) => `<button type="button" class="${pref.arena === id ? 'si' : ''}" aria-pressed="${pref.arena === id}" data-s="arena" data-v="${id}" title="${a.dove}"><span lang="zh">${a.cinese}</span>${a.nome}</button>`).join('')}</div>`}</div>
      <footer>${fissi() ? '' : gruppo('Quanti lottatori', 'quanti', [[2, '2'], [3, '3'], [4, '4 lottatori']])}${gruppo('Modalità', 'modo', [['cpu', 'Da solo'], ...(comandi.conTocco ? [] : [['due', 'In due']]), ['scala', 'Scala'], ['rete', 'Online'], ['prova', 'Allenamento']])}${fissi() || (due && s.length === 2) ? '' : gruppo('Difficoltà', 'livello', [['facile', 'Facile'], ['normale', 'Normale'], ['difficile', 'Difficile']])}<button type="button" class="sm-b" data-s="mosse">Mosse e comandi</button>${inScala() && pref.scala.passo ? '<button type="button" class="sm-b" data-s="azzera">Ricomincia</button>' : ''}${inRete() ? pannelloRete() : `<button type="button" class="sm-b sm-primario" data-s="combatti">${inProva() ? 'Comincia' : 'Combatti!'}</button>`}</footer>`, 'sm-scelta');
    const cod = pann.querySelector('input'); if (cod) { cod.oninput = () => { rete ??= { fase: 'menu' }; rete.scritto = cod.value; }; cod.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); azioni.entra(); } }; }
    const lista = pann.querySelector('.sm-lista'), mio = lista.querySelector(`[data-v="${s[posto]}"]`); // la striscia resta dov'era; appena aperta mostra il lottatore scelto
    lista.scrollLeft = scorso ?? mio.offsetLeft - lista.offsetLeft - lista.clientWidth / 2 + 31;
    if (dove) pann.querySelector(dove)?.focus({ preventScroll: true });
  }
  function elencoMosse() {
    primaMosse = stato; const m = (n) => `<b>${MOSSE[n].nome}</b> <span lang="zh">${MOSSE[n].cinese}</span>`, riga = (k, v) => `<tr><th>${k}</th><td>${v}</td></tr>`, C = COMANDI, tutte = (l) => l.map(m).join('<br>');
    const speciali = [...new Set([...squadra(), ...TUTTI])].map((id) => { const s = SCHEDE[id].speciali; return `<section><h3>${SCHEDE[id].nome}</h3><table>${riga('Speciale', m(s.fermo))}${riga('Speciale + lato', m(s.lato))}${riga('Speciale + su', m(s.su))}${riga('Speciale + giù', m(s.giu))}</table></section>`; }).join('');
    const tasti = [...(comandi.conTocco ? LEGENDA.tocco : pref.modo === 'due' ? LEGENDA.due : LEGENDA.solo), ...LEGENDA.pad].map(([a, b]) => riga(a, b)).join('');
    mostra(`<div class="sm-libro"><h2>Mosse e comandi</h2><div class="sm-colonne">${comandi.conTocco ? `<section><h3>Pulsanti</h3><div class="sm-scelte">${gruppo('Grandezza dei pulsanti', 'pulsanti', [['normali', 'Normali'], ['grandi', 'Grandi']])}${gruppo('Mano che colpisce', 'mano', [['destra', 'Colpi a destra'], ['sinistra', 'Colpi a sinistra']])}</div></section>` : ''}<section><h3>Comandi</h3><table>${tasti}</table></section>
      <section><h3>Presa e leve</h3><p>La presa batte la guardia. Poi aspetta che il cerchio si chiuda e premi un colpo: parte la leva. Dopo una parata perfetta basta un colpo subito. Chi è preso si libera premendo un tasto nel primo istante, ma ha un tentativo solo.</p><table>${riga('A sorte', m('levaPiccola'))}${riga('+ avanti', m('levaCriniera'))}${riga('+ dietro', m('levaSchiena'))}${riga('+ su', m('levaSpalla'))}${riga('+ giù', m('levaFilo'))}</table></section>${speciali}
      <section><h3>Mosse di tutti</h3><p>Ogni tasto pesca una figura diversa: prima di rivederne una si vedono tutte.</p><table>${riga('Leggero + lato', tutte(C.leggero.avanti))}${riga('Leggero + su', tutte(C.leggero.su))}${riga('Leggero + giù', tutte(C.leggero.giu))}${riga('In corsa', tutte(['corsa', 'ginocchioCorsa', 'calcioCorsa']))}${riga('Forte', tutte(C.forte.fermo))}${riga('Forte + su', tutte(C.forte.su))}${riga('Forte + giù', tutte(C.forte.giu))}</table></section>
      <section><h3>Sequenze</h3><p>Leggero più volte di fila: ne esce una a caso. Forte a metà sequenza la chiude con un colpo pesante.</p><table>${SERIE.map((q, n) => riga(n + 1, q.map((k) => MOSSE[k].nome).join(', '))).join('')}</table></section>
      <section><h3>In aria</h3><table>${riga('Attacco', tutte(C.aria.fermo))}${riga('+ avanti', tutte(C.aria.avanti))}${riga('+ dietro', tutte(C.aria.dietro))}${riga('+ su', tutte(C.aria.su))}${riga('+ giù', tutte(C.aria.giu))}</table></section></div><div class="sm-scelte"><button type="button" class="sm-b sm-primario" data-s="chiudiMosse">Chiudi</button>${tastoSegnala()}</div></div>`, 'sm-velo');
  }
  const menuPausa = () => (duello ? mostra('<div class="sm-menu"><h2>Online</h2><p>L\'incontro non si ferma: l\'altro continua a giocare.</p><button type="button" class="sm-b sm-primario" data-s="riprendi">Torna a combattere</button><button type="button" class="sm-b" data-s="lascia">Abbandona</button></div>', 'sm-velo') : mostra('<div class="sm-menu"><h2>Pausa</h2><button type="button" class="sm-b sm-primario" data-s="riprendi">Riprendi</button><button type="button" class="sm-b" data-s="mosse">Mosse e comandi</button><button type="button" class="sm-b" data-s="rivincita">Ricomincia</button><button type="button" class="sm-b" data-s="menu">Cambia lottatori</button><button type="button" class="sm-b" data-s="esci">Esci</button></div>', 'sm-velo'));
  function pausa() {
    if (duello && (stato === 'gara' || stato === 'intro')) { if (menuAperto) riprendi(); else { menuAperto = true; comandi.accendi(false); menuPausa(); } return; }
    if (stato === 'pausa') { riprendi(); return; }
    if (stato === 'scelta') { esci(); return; }
    if (stato !== 'gara' && stato !== 'intro') return;
    primaPausa = stato; stato = 'pausa'; comandi.accendi(false); menuPausa();
  }
  function riprendi() { if (menuAperto) { menuAperto = false; pann.hidden = true; comandi.accendi(stato === 'gara'); return; } if (stato !== 'pausa') return; stato = primaPausa; pann.hidden = true; comandi.accendi(stato === 'gara'); radice.focus?.(); }

  let calando = false;
  /** Cala il sipario e, coperti, si cambia scena. */
  async function cala() {
    if (calando) return; calando = true; suona('sipario'); await sipario(); calando = false; if (chiuso || !['scelta', 'fine', 'pausa', 'rotto'].includes(stato)) return; // 'pausa' = Ricomincia, 'rotto' = allenamento da rifare
    if (arenaPronta === luogo() && squadra().every((id) => attori[id])) comincia(); else combatti();
  }
  /** Aspetta che lottatori e arena siano arrivati, poi via. */
  async function combatti() {
    if (stato !== 'scelta') return; const b = pann.querySelector('[data-s="combatti"]'); if (b) { b.disabled = true; b.textContent = 'Arrivano…'; }
    try { await Promise.all([cambiaArena(), ...squadra().map(prendi)]); } catch (e) { intoppo(e); return; }
    if (!chiuso && stato === 'scelta') { if (arenaPronta === luogo() && squadra().every((id) => attori[id])) cala(); else { if (b) b.disabled = false; combatti(); } }
  }

  // ------------------------------------------------------------- in rete, uno contro uno (net.js porta i messaggi, rete.js fa i conti)
  const Net = window.Net, VERS = document.querySelector('meta[name="versione"]')?.content ?? '', pulito = (n) => String(n ?? '').replace(/[<>&"']/g, '').trim().slice(0, 16) || 'Avversario';
  const mioNome = () => { try { return pulito(JSON.parse(localStorage.getItem('stt_names'))[0]); } catch { return 'Avversario'; } };
  function chiudiRete() { if (!rete) return; clearInterval(rete.battito); if (rete.fase === 'insieme') Net.send({ t: 's-addio' }); if (rete.fase !== 'menu') Net.close(); rete = duello = null; menuAperto = false; linea(''); }
  /** Lo stato di chi parla, tutto intero e ripetuto ogni secondo: se un messaggio si perde, vale il prossimo. */
  const dici = () => { if (rete?.fase === 'insieme') Net.send({ t: 's', v: VERS, nome: mioNome(), id: pref.squadra[0], arena: rete.io ? null : pref.arena, pronto: rete.pronto, carico: rete.carico, n: rete.n, via: rete.via }); };
  const aggiornaScelta = () => { if (stato === 'scelta' && pann.classList.contains('sm-scelta')) scelta(); };
  const linea = (t, uscita) => { const e = $('.sm-linea'), h = t && t + (uscita ? ' <button type="button" class="sm-b" data-s="lascia">Esci</button>' : ''); if (e.dataset.h === h) return; e.dataset.h = h; e.innerHTML = h; e.hidden = !t; };
  function scegliMio(v) { const s = pref.squadra, k = s.indexOf(v); if (k >= 0) s[k] = s[0]; s[0] = v; disponi(); dici(); aggiornaScelta(); }
  async function collega(codice) {
    if (rete && rete.fase !== 'menu') return;
    const q = rete = { fase: 'apro', io: codice === undefined ? 0 : 1, codice: '', scritto: codice, altro: null, pronto: false, carico: false, n: 0, via: null }; posto = q.io; scelta();
    try { if (codice === undefined) { const c = await Net.host(daRete); if (rete !== q) return; q.codice = c; if (q.fase === 'apro') q.fase = 'attesa'; } else await Net.join(codice, daRete); if (rete !== q) return; q.battito = setInterval(dici, 1000); }
    catch (e) { if (rete !== q) return; rete = { fase: 'menu', scritto: codice, errore: e.message }; posto = 0; disponi(); }
    aggiornaScelta();
  }
  function daRete(e) {
    if (!rete || chiuso) return;
    if (e.type === 'connected') { rete.fase = 'insieme'; dici(); aggiornaScelta(); } else if (e.type === 'disconnected') { if (stato === 'scelta') { Object.assign(rete, { fase: 'attesa', altro: null, pronto: false, carico: false }); disponi(); aggiornaScelta(); } } else if (e.type === 'data' && e.data && typeof e.data === 'object') {
      const m = e.data; if (m.t === 's') sentito(m); else if (m.t === 's-addio') congedo(`${rete.altro?.nome ?? 'L\'altro'} ha lasciato la partita.`); else if (m.t === 'hello') congedo('Questo codice è di una sfida con le carte: aprila da Gioca online.'); else if (duello && m.p === rete.n) duello.ricevi(m);
    }
  }
  /** L'altro non c'è più: si torna alla scelta, o si resta sul finale se l'incontro era già deciso. */
  function congedo(testo) {
    chiudiRete(); posto = 0; if (stato === 'scelta') { rete = { fase: 'menu', errore: testo }; disponi(); aggiornaScelta(); } else if (stato === 'fine') { if (tScena > 3.1) finale(); } else {
      stato = 'rotto'; entrate.ferma(); temi.svuota(); carta.className = 'sm-carta'; salta.hidden = true; comandi.accendi(false); mostra(`<div class="sm-menu"><h2>Incontro finito</h2><p>${testo}</p><button type="button" class="sm-b sm-primario" data-s="menu">Torna alla scelta</button><button type="button" class="sm-b" data-s="esci">Esci</button></div>`, 'sm-velo');
    }
  }
  function sentito(m) {
    if (m.v !== VERS) { congedo('I due giochi hanno versioni diverse: ricaricate la pagina su tutti e due i dispositivi e riprovate.'); return; }
    if (!Object.hasOwn(SCHEDE, m.id)) return; const prima = JSON.stringify(rete.altro), eraId = rete.altro?.id;
    const v = m.via; if (rete.io && rete.altro && v && v.n > rete.n && rete.carico && Array.isArray(v.ids) && v.ids.join() === squadra().join() && arenaPronta === v.arena && Number.isInteger(v.seme)) { parti(v); return; }
    if (rete.io && !rete.carico && stato === 'scelta' && Number.isInteger(m.n)) rete.n = m.n;
    rete.altro = { nome: pulito(m.nome), id: m.id, pronto: m.pronto === true && m.n === rete.n, carico: m.carico === true && m.n === rete.n };
    if (rete.io && typeof m.arena === 'string' && Object.hasOwn(ARENE, m.arena) && m.arena !== pref.arena && (stato === 'scelta' || stato === 'fine')) { pref.arena = m.arena; if (stato === 'scelta') cambiaArena().catch(intoppo); }
    if (rete.io && m.id === pref.squadra[0]) { rete.pronto = false; scegliMio(pref.squadra.find((id) => id !== m.id)); } // stesso lottatore: cede chi è entrato
    if (!rete.altro.pronto) rete.carico = false;
    if (stato === 'scelta' && eraId !== m.id) disponi();
    carica(); via(); if (prima !== JSON.stringify(rete.altro)) { aggiornaScelta(); if (stato === 'fine' && tScena > 3.1) finale(); }
  }
  function diPronto(si) {
    if (!rete || rete.fase !== 'insieme') return; rete.pronto = si; if (!si) rete.carico = false; if (si) schermoPieno();
    dici(); carica(); via(); if (rete && stato === 'scelta') scelta(); else if (stato === 'fine') finale();
  }
  /** Quando tutti e due sono pronti si scarica quel che manca, poi lo si dice all'altro. */
  async function carica() {
    const q = rete; if (!q.pronto || !q.altro?.pronto || q.carico || q.lavora) return; q.lavora = true; const chi = squadra().join();
    try { await Promise.all([cambiaArena(), ...squadra().map(prendi)]); } catch (e) { intoppo(e); return; } finally { q.lavora = false; }
    if (rete !== q || !q.pronto || !q.altro?.pronto) return; if (chi !== squadra().join() || arenaPronta !== pref.arena) { carica(); return; } q.carico = true; dici(); via();
  }
  function via() { if (rete.io || !rete.carico || !rete.altro?.carico || !rete.pronto || !rete.altro.pronto || (stato !== 'scelta' && stato !== 'fine')) return; rete.via = { n: rete.n + 1, seme: (random() * 1e9) | 0, ids: squadra(), arena: pref.arena }; parti(rete.via); }
  function parti(v) { rete.n = v.n; rete.pronto = rete.carico = rete.altro.pronto = rete.altro.carico = false; dici(); comincia(v); }
  function pannelloRete() {
    const q = rete, b = (s, t, primo) => `<button type="button" class="sm-b${primo ? ' sm-primario' : ''}" data-s="${s}">${t}</button>`, nota = (t) => `<span class="sm-nota" role="status">${t}</span>`;
    if (!Net?.available()) return nota('Online non disponibile da qui: apri il gioco dal suo indirizzo.');
    if (!q || q.fase === 'menu') return `${q?.errore ? nota(q.errore) : ''}${b('crea', 'Crea partita', true)}<span class="sm-entra"><input data-s="codice" maxlength="7" size="7" placeholder="Codice" aria-label="Codice della partita" autocapitalize="characters" autocomplete="off" spellcheck="false" value="${pulito(q?.scritto ?? '').replace('Avversario', '')}">${b('entra', 'Entra')}</span>`;
    if (q.fase === 'apro') return nota('Mi collego…') + b('lascia', 'Annulla');
    if (q.fase === 'attesa') return q.codice ? nota(`Codice <b class="sm-codice">${q.codice}</b> Dallo a chi vuoi sfidare`) + (navigator.clipboard ? b('copia', 'Copia') : '') + b('lascia', 'Annulla') : nota('Collegamento perso, aspetto che torni…') + b('lascia', 'Annulla');
    const chi = q.altro?.nome ?? 'l\'altro'; return nota(q.pronto ? (q.altro?.pronto ? 'Arrivano…' : `Aspetto ${chi}…`) : q.altro?.pronto ? `${chi} è pronto` : `Collegato con ${chi}`) + (q.pronto ? b('aspetta', 'Cambio idea') : b('pronto', 'Pronto!', true)) + b('lascia', 'Scollegati');
  }

  const schermoPieno = () => { if (comandi.conTocco && !document.fullscreenElement) document.documentElement.requestFullscreen?.().then(() => screen.orientation?.lock?.('landscape')).catch(() => {}); };
  /** `v` c'è solo in rete: lottatori e seme uguali per tutti e due. */
  function comincia(v) {
    schermoPieno(); duello = null; menuAperto = false; fermoDa = 0; linea('');
    const due = umani() === 2, ids = v?.ids ?? squadra(), n = ids.length; PASSO = [0, 0, 3.1, 2.75, 2.5][n]; INTRO = PASSO * n + FERMI; entrate.ferma(); temi.svuota(); colonne.forEach((c) => c.replaceChildren()); salta.textContent = comandi.conTocco ? 'Tocca per saltare' : 'Invio per saltare'; salta.hidden = false; grido.className = 'sm-grido';
    partita = creaPartita({ lottatori: ids, vite: !v && inProva() ? 99 : 3, seme: v?.seme ?? (random() * 1e9) | 0 }); partita.umani = due ? 2 : 1; ids.forEach(preparaMosse);
    if (v) { sipario(true); suona('botto'); const n = v.n; partita.io = rete.io; duello = creaDuello({ partita, io: rete.io, manda: (m) => Net.send({ ...m, p: n }) }); }
    V = partita.lottatori.map((f, i) => Object.assign(vista(f.id, i, f.dir), { x: f.x, y: f.y, ax: f.x, ay: f.y, peso: 1, resta: 0, qx: f.x, qy: f.y }));
    acc = lento = zoom = scossa = 0; cine = null; cerchio.hidden = true; tScena = 0; stato = 'intro'; pann.hidden = true; document.activeElement?.blur(); comandi.accendi(false, due ? 2 : 1); traccia({ tempio: 'smash', lancenigo: 'rivale', chenjiagou: 'allenatore', parco: 'capopalestra' }[arenaPronta] ?? 'smash'); fx.scie.forEach((s) => s.clear());
    hud.innerHTML = partita.lottatori.map((f, i) => `<div class="sm-g g${i}"><img src="img/volti/${f.id}.jpg" alt=""><div><b>${SCHEDE[f.id].nome}</b><strong>0<sup>%</sup></strong><span class="sm-vite" aria-label="Vite"></span></div><em></em></div>`).join('');
    hud.dataset.n = n; etich.innerHTML = ids.map((_, i) => `<span class="g${i}">${tuo(i) ? (due ? 'G' + (i + 1) : 'TU') : v ? rete.altro.nome : 'CPU'}</span>`).join('');
    partita.lottatori.forEach((_, i) => { V[i].hud = hud.children[i]; V[i].eti = etich.children[i]; scriviHud(i, true); }); hud.hidden = true; $('.sm-pausa').hidden = false; etich.hidden = true; aiuto.innerHTML = tasti(due); aiuto.hidden = true;
    allena = !v && inProva() ? creaAllenamento() : null; salito = ''; radice.classList.toggle('allena', !!allena); lavagna.hidden = true; comandi.indica(); if (allena) { pref.allenato = true; salva(); saltaEntrate(); }
  }
  /** La lezione in corso sulla lavagna, e il pulsante giusto che pulsa. */
  function lezione() {
    const l = allena.ora = daFare(allena, partita); lavagna.hidden = false; comandi.indica(l?.guida);
    lavagna.innerHTML = l ? `<small>Prova ${allena.n + 1} di ${LEZIONI.length}</small><b>${comandi.conTocco ? l.tocco : l.tasti}</b>${l.volte > 1 ? `<span aria-label="${allena.fatte} su ${l.volte}">${'<i class="si"></i>'.repeat(allena.fatte)}${'<i></i>'.repeat(l.volte - allena.fatte)}</span>` : ''}` : '<b>Ora sai tutto quello che serve.</b>';
  }
  function diploma() {
    stato = 'rotto'; comandi.accendi(false); comandi.indica(); lavagna.hidden = hud.hidden = etich.hidden = $('.sm-pausa').hidden = aiuto.hidden = true; suona('combatti');
    mostra('<div class="sm-menu"><h2>Sei pronto</h2><p>Nella Scala dei Maestri ti aspettano otto avversari, uno più forte dell\'altro.</p><button type="button" class="sm-b sm-primario" data-s="vai" data-v="scala">Vai alla Scala</button><button type="button" class="sm-b" data-s="vai" data-v="cpu">Scegli i lottatori</button><button type="button" class="sm-b" data-s="rivincita">Ripeti l\'allenamento</button></div>', 'sm-velo');
  }
  const tuo = (i) => (partita.io === undefined ? i < partita.umani : i === partita.io);
  function scriviHud(i, tutto) {
    const f = partita.lottatori[i], v = V[i], n = Math.floor(f.danno), segno = `${n}|${f.vite}|${f.potenziato}|${Object.keys(EFFETTO).filter((e) => f[e] > 0)}`; if (segno === v.segno && !tutto) return;
    const s = v.hud.querySelector('strong'), su = n > v.danno; v.segno = segno; v.danno = n; s.firstChild.data = n; s.style.color = `hsl(${max(0, 46 - n * 0.36)} ${min(100, 20 + n)}% ${max(48, 92 - n * 0.3)}%)`;
    if (su) { s.classList.remove('botta'); void s.offsetWidth; s.classList.add('botta'); }
    v.hud.querySelector('.sm-vite').innerHTML = '<i></i>'.repeat(max(0, f.vite)); v.hud.querySelector('em').textContent = [f.potenziato && 'Potenziato', ...Object.keys(EFFETTO).map((e) => f[e] > 0 && EFFETTO[e])].filter(Boolean).slice(0, 3).join(' · '); v.hud.classList.toggle('fuori', f.vite <= 0);
  }
  const urla = (t, cl = '') => { grido.className = 'sm-grido'; void grido.offsetWidth; grido.innerHTML = `<div>${lettere(t)}</div>`; grido.className = 'sm-grido su ' + cl; };
  /** Contatore dei colpi: il numero cresce e si scalda a ogni colpo. */
  const conta = (n, i) => { grido.className = 'sm-grido'; void grido.offsetWidth; grido.style.setProperty('--k', min(1, (n - 3) / 7)); grido.innerHTML = `<div><b>${n}</b><small>colpi</small></div>`; grido.className = `sm-grido su conta g${i}`; };
  /** Le scritte si impaginano una prima volta dietro la schermata di attesa: caratteri, pennellata e ombre restano pronti. */
  function provaScritte() { urla('Combatti! 0123456789%'); conta(3, 0); grido.className = 'sm-grido'; grido.textContent = ''; }
  /** Nome della mossa speciale: pennellata col colore di chi la fa, ideogrammi a timbro, nome lettera per lettera. */
  function nomeMossa(i, n) {
    const m = MOSSE[n], f = partita.lottatori[i], e = document.createElement('div'), lungo = m.nome.length, prima = colonne[i % 2].querySelector('.g' + i);
    e.className = `sm-mossa g${i}`; e.style.setProperty('--fine', `${(0.05 + lungo * 0.016).toFixed(2)}s`);
    e.innerHTML = `<span class="sm-tratto"></span><span class="sm-segni" lang="zh">${[...m.cinese].map((c, k) => `<i style="--i:${k}">${c}</i>`).join('')}</span><b>${lettere(m.nome)}</b>`;
    e.addEventListener('animationend', (a) => { if (a.target === e) e.remove(); }); if (prima) prima.replaceWith(e); else colonne[i % 2].append(e);
    segni.mostra(m.cinese[0], TINTE[i], f.x - f.dir * 0.5, f.y + 1.75, -0.9, 1.7, 0.8, 0.55);
  }

  // ------------------------------------------------------------- quello che succede
  const centro = (f, h = 1.1) => ({ x: f.x, y: f.y + h, z: 0.25 }), pav = (f) => ({ x: f.x, y: f.y, z: 0 });
  const polvere = (f, n, o) => fx.polvere.burst(pav(f), arena.polvere, n, o);
  const trema = (k) => { scossa = max(scossa, k); };
  function evento(e) {
    const f = partita.lottatori[e.i], v = V[e.i], T = TINTE[e.i];
    switch (e.tipo) {
      case 'mossa': v.presi++; if (Object.values(SCHEDE[f.id].speciali).includes(f.mossa)) { nomeMossa(e.i, f.mossa); const n = MOSSE[f.mossa].nome; if (temi.ha(n) && v.l) { temi.inizia(n, v); v.tema = { n, mossa: f.mossa, presi: new Set(), partito: false }; } } suona('whoosh', 0.35); break;
      case 'salto': suona('jump', 0.4); if (e.doppio) fx.onde.burst(pav(f), T, { from: 0.2, to: 0.9, height: 0.25, duration: 0.3 }); else polvere(f, 7, { speed: 1.6, size: 0.5 }); break;
      case 'schivata': suona('dodge', 0.6); if (f.terra) polvere(f, 6, { speed: 1.5, size: 0.5 }); break;
      case 'rilascio': suona('whoosh', 1); if (e.carica > REG.carica * 0.4) { trema(0.12); fx.onde.burst(pav(f), T, { from: 0.3, to: 1.8, height: 0.5, duration: 0.35 }); } break;
      case 'potenziato': suona('buff'); fx.onde.burst(pav(f), ORO, { from: 0.4, to: 2.4, height: 2.4, duration: 0.7 }); arena.impatto(f.x, f.y + 1, ORO, 0.8); bagliore = 0.4; break;
      case 'onda': suona('crash'); trema(0.55); fx.onde.burst({ x: e.x, y: e.y, z: 0 }, ORO, { from: 0.4, to: 3.4, height: 1, duration: 0.5 }); fx.polvere.burst({ x: e.x, y: e.y, z: 0 }, arena.polvere, 34, { speed: 6, size: 1.2 }); arena.impatto(e.x, e.y, ORO, 1.3); break;
      case 'fendente': if (e.lampo) { suona('magic', 0.8); const p = { x: f.x + f.dir * 1.2, y: f.y + 1.3, z: 0.2 }; fx.lampi.burst(p, 0xbfe9ff, 1.6); fx.onde.burst({ x: f.x + f.dir * 0.5, y: f.y + 1.3, z: 0 }, 0x9fe0ff, { from: 0.15, to: 1.1, height: 1.7, duration: 0.4, dir: { x: f.dir, y: 0, z: 0 } }); arena.impatto(p.x, p.y, 0x9fe0ff, 0.8); } else if (e.forte) suona('whoosh', 0.9); break;
      case 'colpo': {
        const p = { x: e.x, y: e.y, z: 0.35 }, k = lim(e.danno / 18 + e.kb / 130, 0.35, 2.2), tinta = TINTE[e.da]; v.colpi++; v.lampo = min(1, 0.45 + k * 0.3); { const T = V[e.da]?.tema; if (T && !T.presi.has(e.i)) { T.presi.add(e.i); temi.colpito(T.n, v, 0.7); temi.dopo(T.n, V[e.da]); } } if (V[e.da]) V[e.da].l.stato.uAcceso.value = 0;
        fx.lampi.burst(p, tinta, k * 0.85); /* piccolo: il contatto si deve vedere */ fx.schegge.burst(p, k > 1 ? ORO : tinta, Math.round(5 + k * 12), 0.6 + k * 0.4); trema(0.1 + k * 0.28); bagliore = max(bagliore, k * 0.16);
        if (k > 0.9) { colpoVisivo = max(colpoVisivo, min(1, k * 0.5)); arena.impatto(e.x, e.y, tinta, min(1.5, k * 0.8)); const a = (e.ang ?? 40) * PI / 180, d = (e.dir ?? Math.sign(f.x - partita.lottatori[e.da].x)) || 1; fx.onde.burst(p, tinta, { from: 0.15, to: 1.1 * k, height: 1.6 * k, duration: 0.35, dir: { x: cos(a) * d, y: sin(a), z: 0.001 } }); }
        suona(e.forte ? 'bighit' : 'hit', min(1, 0.5 + k * 0.4), f.x); if (k > 1 && comandi.conTocco) window.Sound?.buzz(25);
        if (e.letale) { if (!duello) lento = 0.55; zoom = 1; colpoVisivo = 1; fuoco.set(e.x, e.y, 0); }
        if (e.combo > 2) conta(e.combo, e.da); break;
      }
      case 'parata': suona('shield', 1); fx.lampi.burst(centro(f), 0xffffff, 1.4, true); trema(0.2); urla('Parata perfetta', 'piccolo oro'); break;
      case 'presa': suona('presa'); fx.lampi.burst({ x: (f.x + partita.lottatori[e.su].x) / 2, y: f.y + 1.1, z: 0.3 }, ORO, 0.9, true); trema(0.12); break;
      case 'sciolta': suona('dodge', 1); fx.lampi.burst({ x: e.x, y: e.y, z: 0.3 }, 0xffffff, 1, true); if (tuo(e.i) || tuo(e.da)) urla('Liberato', 'piccolo'); break;
      case 'mancata': if (tuo(e.i)) urla('Fuori tempo', 'piccolo'); break;
      case 'leva': nomeMossa(e.i, e.nome); suona('event'); suona('whoosh', 1); bagliore = max(bagliore, 0.35); colpoVisivo = max(colpoVisivo, 0.5); if (comandi.conTocco) window.Sound?.buzz(30); break;
      case 'crac': { // l'articolazione cede: lampo bianco, schegge d'oro e il secondo ideogramma
        const s = partita.lottatori[e.da], q = V[e.i].l.ossa[f.dir > 0 ? 'manoR' : 'manoL'].getWorldPosition(new THREE.Vector3()), p = { x: q.x, y: q.y, z: q.z + 0.12 }; v.lampo = 0.7;
        fx.lampi.burst(p, 0xffffff, 1.5); fx.schegge.burst(p, ORO, 26, 0.8); fx.onde.burst(p, ORO, { from: 0.05, to: 0.8, height: 0.5, duration: 0.4, dir: { x: s.dir, y: 0.2, z: 0.3 } }); suona('crac'); suona('hit', 0.8); trema(0.35); colpoVisivo = 0.7; fuoco.set(q.x, q.y, 0);
        if (partita.leva) segni.mostra(MOSSE[partita.leva].cinese[1], ORO, s.x + s.dir * 0.4, f.y + 1.5, -1.1, 2, 0.9, 0.8); if (!duello) lento = 0.16; if (comandi.conTocco) window.Sound?.buzz(25); break;
      }
      case 'levaFine': zoom = 0; for (const k of [e.i, e.su]) { V[k].giro = partita.lottatori[k].dir * 1.25; V[k].anim.passo(partita.lottatori[k], 1); } bagliore = max(bagliore, 0.5); segni.mostra(MOSSE[f.mossa].cinese.at(-1), TINTE[e.i], partita.lottatori[e.su].x, f.y + 1.6, -1.2, 2.6, 1, 0.9); if (!duello) lento = 0.3; break;
      case 'guardia': suona('shield', 0.5); fx.scudi[e.i].material.uniforms.uBotta.value = 1; break;
      case 'corazza': suona('bump'); fx.lampi.burst(centro(f), ORO, 0.8, true); break;
      case 'effetto': { const male = MALANNI.includes(e.nome), c = male ? 0xb48cff : e.nome === 'calma' ? 0x8fe8d0 : ORO; suona(male ? 'stun' : 'buff', 0.8); fx.onde.burst(pav(f), c, { from: 0.25, to: 1.3, height: male ? 0.7 : 1.9, duration: 0.5 }); break; }
      case 'muto': suona('shield', 0.4); if (tuo(e.i)) urla('Speciali bloccate', 'piccolo'); break;
      case 'veleno': v.lampo = max(v.lampo, 0.25); fx.schegge.burst(centro(f), 0x9be05a, 5, 0.5); break;
      case 'stordito': suona('stun'); fx.lampi.burst(centro(f, 1.9), ORO, 0.9, true); break;
      case 'prodigio': window.Sound?.prodigy?.(); urla('Prodigio!', 'piccolo oro'); break;
      case 'scudoRotto': suona('glass'); suona('crash', 0.7); fx.schegge.burst(centro(f), T, 40, 1.3); fx.lampi.burst(centro(f), T, 2); trema(0.5); urla('Guardia spezzata', 'piccolo'); break;
      case 'atterra': polvere(f, e.forte ? 22 : 8, e.forte ? { speed: 4.5, size: 1.1 } : { speed: 1.8, size: 0.55 }); if (e.forte) { suona('tonfo', 1, f.x); trema(0.3); } break;
      case 'caduto': case 'bordo': suona('tap', 0.5); break;
      case 'fuori': {
        zoom = 0; suona('ko', 1, f.x); trema(1); if (!e.vite && tuo(e.i) && L_vivi() > 1) setTimeout(() => { if (stato === 'gara') urla('Eliminato', 'piccolo'); }, 900); bagliore = 0.6; colpoVisivo = 0.8; const d = { x: -Math.sign(e.x) * (abs(e.x) > 16 ? 1 : 0.15), y: e.y < -5 ? 1 : e.y > 12 ? -1 : 0.12, z: 0.001 }, p = { x: lim(e.x, -15, 15), y: lim(e.y, -5, 12), z: 0 }; fuoco.set(p.x, p.y, 0);
        for (const [a, b, h] of [[0.5, 3, 16], [0.3, 1.5, 24]]) fx.onde.burst(p, a > 0.4 ? T : 0xffffff, { from: a, to: b, height: h, duration: 0.9, dir: d });
        fx.lampi.burst(p, T, 5); fx.schegge.burst(p, T, 50, 1.8); if (e.vite > 0) urla('Fuori!', 'g' + e.i); if (comandi.conTocco) window.Sound?.buzz(80); break;
      }
      case 'rientro': suona('magic', 0.6); v.ax = v.x = f.x; v.ay = v.y = f.y; break;
      case 'fine': if (inScala() && !duello && tuo(e.i)) { salito = pref.scala.passo + 1 < GRADINI ? 'su' : 'cima'; pref.scala = sali(pref.scala, random); salva(); } stato = 'fine'; zoom = 0; menuAperto = false; pann.hidden = true; linea(''); tScena = 0; lento = 1.4; comandi.accendi(false); etich.hidden = $('.sm-pausa').hidden = true; urla('Fine!'); suona('combatti'); break;
    }
  }

  const L_vivi = () => partita.lottatori.filter((f) => f.vite > 0).length;
  function unPasso() {
    const L = partita.lottatori; L.forEach((f, i) => { V[i].ax = f.x; V[i].ay = f.y; V[i].primaStato = f.stato; });
    const gioca = stato === 'gara', c = L.map((f, i) => (!gioca || (duello && i) ? {} : i < partita.umani ? comandi.leggi(i) : allena ? comandiMaestro(allena, partita) : comandiIA(partita, i, livello())));
    const successi = duello && gioca ? duello.avanza(menuAperto ? {} : c[0]) : passo(partita, c); for (const e of successi) evento(e);
    if (allena && gioca) { const s = segui(allena, partita, successi); if (s === 'fine') diploma(); else if (s) { lezione(); suona(s === 'avanti' ? 'buff' : 'tap'); if (s === 'avanti') urla('Bravo!', 'piccolo oro'); } else if (allena.ora !== daFare(allena, partita)) lezione(); }
    L.forEach((f, i) => { if (V[i].primaStato === 'steso' && f.stato === 'atterraggio') f.primaSteso = true; else if (f.stato !== 'atterraggio') f.primaSteso = false; if (hypot(f.x - V[i].ax, f.y - V[i].ay) > 1.6) { V[i].ax = f.x; V[i].ay = f.y; } });
  }

  /** In rete: prima si corregge quello che si era indovinato male, poi si va avanti se l'altro non è troppo indietro. */
  function passiRete(dt) {
    const prima = partita.lottatori.map((f) => [f.x, f.y]), ev = duello.correggi(); partita = duello.p;
    partita.lottatori.forEach((f, i) => { const v = V[i], x = f.x - prima[i][0], y = f.y - prima[i][1]; if (!x && !y) return; v.ax += x; v.ay += y; if (hypot(x, y) < 3) { v.ex -= x; v.ey -= y; } }); // il corpo scivola al posto giusto, non salta
    ev.forEach(evento); acc = min(acc + dt * (duello?.ritmo ?? 1), 0.1);
    while (acc >= TICK && stato === 'gara') { if (duello.attesa) { acc = 0; break; } acc -= TICK; unPasso(); }
    duello.batti(); fermoDa = duello.attesa ? fermoDa + dt : 0; if (stato === 'gara') linea(fermoDa > 0.6 ? `Aspetto ${rete.altro.nome}…` : '', fermoDa > 6);
  }

  // ------------------------------------------------------------- camera
  const vai = new THREE.Vector3(), vMira = new THREE.Vector3();
  /** Distanza della camera nella schermata di scelta: ci devono stare tutti, in piedi e in larghezza. */
  const lontano = () => max(6.6, (quanti() * LARGO + 1.2) / (0.536 * cam.aspect));
  const box = { x0: 0, x1: 0, y0: 0, y1: 0 }, K = Math.tan(15 * PI / 180); // mezza apertura della camera: 30 gradi
  /** Chi deve stare nell'inquadratura. Chi esce resta contato ancora un attimo nel punto in cui è sparito, poi svanisce piano: niente strappi. */
  function riquadro(dt) {
    let n = 0, mx = 0, my = 0;
    partita.lottatori.forEach((f, i) => { const v = V[i];
      if (!inAttesa(f)) { v.qx = lim(v.x + f.vx * 0.03, -18, 18); v.qy = lim(v.y + f.vy * 0.03, -8, 14); v.resta = 0.55; v.peso = min(1, v.peso + dt * 3); } else if ((v.resta -= dt) <= 0) v.peso = max(0, v.peso - dt * 2.5);
      n += v.peso; mx += v.qx * v.peso; my += v.qy * v.peso; });
    mx = n ? mx / n : 0; my = n ? my / n : 1; Object.assign(box, { x0: mx, x1: mx, y0: my, y1: my });
    for (const v of V) { const k = THREE.MathUtils.smoothstep(v.peso, 0, 1), x = mx + (v.qx - mx) * k, y = my + (v.qy - my) * k; box.x0 = min(box.x0, x); box.x1 = max(box.x1, x); box.y0 = min(box.y0, y); box.y1 = max(box.y1, y); }
  }
  /** Ultima parola: per quanto la camera sia in ritardo, nessuno esce dallo schermo. Prima si allarga, poi ci si sposta. */
  function trattieni() {
    const { x0, x1, y0, y1 } = box, z = lim(max((x1 - x0 + 2) / (2 * K * cam.aspect), (y1 - y0 + 2.9) / (2 * K)), occhio.z, 38), w = K * cam.aspect * z, h = K * z;
    const dx = lim(mira.x, x1 + 1 - w, x0 - 1 + w) - mira.x, dy = lim(mira.y, y1 + 2.3 - h, y0 - 0.6 + h) - mira.y; occhio.z = z; occhio.x += dx; mira.x += dx; occhio.y += dy; mira.y += dy;
  }
  /** Il vincitore si riprende sul ring, in piedi, dovunque fosse finito. */
  function podio() {
    const f = partita.lottatori[partita.vincitore], v = V[f.i], x = lim(f.x, -6, 6);
    Object.assign(f, { x, y: 0, vx: 0, vy: 0, terra: true, appoggio: null, stato: 'libero', mossa: null, t: 0, volo: 0, stordito: 0, fermo: 0, inv: 0, stacco: 0, carica: 0 }); Object.assign(v, { x, y: 0, ax: x, ay: 0, ex: 0, ey: 0 }); cine = null;
  }
  function regia(dt) {
    let presa = 5, generico = false;
    if (stato === 'scelta' || !partita) { const t = tempo * 0.16; const d = lontano(); vai.set(sin(t) * 0.45, 1.25 + sin(t * 1.7) * 0.05, d); vMira.set(0, d * 0.09, 0); presa = 3; } else if (stato === 'intro' || (stato === 'pausa' && primaPausa === 'intro')) {
      const i = Math.floor(tScena / PASSO);
      if (i < partita.lottatori.length) { // largo per l'entrata, poi stretto sul saluto
        const s = partita.lottatori[i].dir, t = tScena - i * PASSO, k = THREE.MathUtils.smoothstep(t, ENTRATE[V[i].id].colpo - 0.05, ENTRATE[V[i].id].colpo + 0.5), stretta = max(1, 1.7 / cam.aspect);
        vai.set(s * (1.1 - k * 0.45 + t * 0.05), 1.15 + k * 0.4, (5.6 - k * 2.55 - t * 0.06) * stretta); vMira.set(s * k * 0.34, 1.32 + k * 0.06, 0); if (V[i].taglio !== true) { V[i].taglio = true; occhio.copy(vai); mira.copy(vMira); } presa = 8;
      } else { generale(); if (!partita.larga) { partita.larga = true; occhio.copy(vai); occhio.z += 3; mira.copy(vMira); } presa = 4.5; }
    } else if (cine) { const n = inquadra(cine, cam.aspect, vai, vMira); presa = 7; if (n !== cine.n) { cine.n = n; occhio.copy(vai); mira.copy(vMira); } } else if (stato === 'fine' && tScena > 1.5) {
      const taglio = !partita.podio; if (taglio) { partita.podio = true; podio(); }
      const f = V[partita.vincitore], s = partita.lottatori[partita.vincitore].dir; vai.set(f.x + s * (0.5 + tScena * 0.04), f.y + 1.6, max(3, 4.3 / cam.aspect)); vMira.set(f.x, f.y + 1.18, 0); presa = 2.6; if (taglio) { occhio.copy(vai); occhio.z += 1.4; mira.copy(vMira); } // stacco netto, poi ci si avvicina
    } else { generale(); generico = true; if (daLeva) { daLeva = false; occhio.copy(vai); mira.copy(vMira); } }
    function generale() {
      riquadro(dt); const { x0, x1, y0, y1 } = box;
      const d = lim(max(((x1 - x0) / 2 + 1.9) / (K * cam.aspect), (y1 - y0 + 4.6) / 2 / K), 8.2, 34), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2 + 0.95;
      vai.set(cx * 0.94, cy + 0.35 + d * 0.06, d); vMira.set(cx, cy + d * 0.008, 0);
      if (zoom > 0.02) { vai.lerp(vv.set(fuoco.x, fuoco.y + 0.4, 7.4), zoom * 0.6); vMira.lerp(fuoco, zoom * 0.6); presa = 9; }
    }
    const largo = !generico || zoom > 0.02 ? presa : vai.z > occhio.z ? 7 : 2.2; // si apre in fretta, si richiude con calma
    for (const k of ['x', 'y', 'z']) { occhio[k] = damp(occhio[k], vai[k], k === 'z' ? largo : presa, dt); mira[k] = damp(mira[k], vMira[k], generico ? presa : presa * 1.15, dt); }
    if (generico) trattieni();
    const s = scossa * scossa * 0.22 * min(1.6, occhio.z / 9); cam.position.set(occhio.x + sin(tempo * 71) * s, occhio.y + sin(tempo * 83 + 1) * s, occhio.z);
    cam.lookAt(mira.x + sin(tempo * 67) * s * 0.5, mira.y + sin(tempo * 59 + 2) * s * 0.5, mira.z); cam.rotateZ(sin(tempo * 53) * s * 0.04); cam.updateMatrixWorld();
  }

  /** Leve e prese: la ripresa segue le regole fotogramma per fotogramma, così in rete un ripensamento la corregge da solo. */
  function segueLeva(dt, a) {
    const p = partita, gara = p && (stato === 'gara' || stato === 'pausa');
    if (gara && p.leva) { const f = p.lottatori[p.levaA]; cine = { nome: p.leva, dir: f.dir, x: f.x, y: f.y, t: p.levaT + a, coda: 0.28, n: cine?.nome === p.leva ? cine.n : -1 }; } else if (cine && (cine.coda -= dt) <= 0) { cine = null; daLeva = true; }
    radice.classList.toggle('cinema', !!cine);
    const i = gara && !p.leva ? p.lottatori.findIndex((f) => f.stato === 'tiene') : -1, f = p?.lottatori[i], g = f && p.lottatori[f.altro];
    if (f && (p.lottatori.length === 2 || tuo(i) || tuo(g.i))) { fuoco.set((f.x + g.x) / 2, f.y + 1.1, 0); zoom = max(zoom, 0.85); }
    // il cerchio: chi tiene aspetta che si chiuda, chi è preso ha solo il primo istante
    const k = gara && !p.leva ? p.lottatori.findIndex((q, n) => q.contro > 0 && tuo(n) && p.lottatori[q.altro]?.terra && abs(p.lottatori[q.altro].x - q.x) < 2.1) : -1;
    const chi = f && tuo(i) ? f : f && tuo(g.i) ? g : k >= 0 ? p.lottatori[k] : null; cerchio.hidden = !chi; if (!chi) return;
    const altro = p.lottatori[chi.altro], t = chi.t + a, mio = chi.stato === 'tiene', contro = chi.stato !== 'tiene' && chi.stato !== 'preso', [da, al] = mio ? [PRESA.da, PRESA.a] : PRESA.scappa, ora = contro || (t >= da && t <= al && !chi.tentato);
    vv.set((chi.x + altro.x) / 2, chi.y + 1.15, 0).project(cam); cerchio.style.transform = `translate(${((vv.x * 0.5 + 0.5) * misura[0]).toFixed(1)}px,${((0.5 - vv.y * 0.5) * misura[1]).toFixed(1)}px)`;
    cerchio.style.setProperty('--k', contro ? 1 : max(0.55, 1 + ((mio ? da + 2 : 10) - t) * 0.1).toFixed(3)); cerchio.className = `sm-tempo${ora ? ' ora' : ''}${mio || contro ? '' : ' scappa'}`; const testo = contro ? 'Leva!' : mio ? (ora ? 'Ora!' : t > al ? '' : 'Aspetta…') : chi.tentato || t > al ? '' : 'Liberati!'; if (cerchio.lastChild.textContent !== testo) cerchio.lastChild.textContent = testo;
  }

  // ------------------------------------------------------------- lottatori a schermo
  function anima(dt, a) {
    V.forEach((v, i) => {
      if (!v.l) return; // sta ancora arrivando
      const inScena = partita && (stato === 'intro' || (stato === 'pausa' && primaPausa === 'intro')), turno = inScena ? tScena - i * PASSO : 0, solo = inScena && tScena < PASSO * V.length;
      const arriva = solo && turno >= 0 && turno < PASSO ? entrate.stato(v.id, turno, partita.lottatori[i].dir) : null; let forza;
      const f = v.finto ?? (arriva ? Object.assign(finto(partita.lottatori[i].dir), { scudo: REG.scudo }, arriva) : partita.lottatori[i]), g = v.l.gruppo, fermo = f.fermo > 0;
      if (solo) { v.x = arriva?.x ?? 0; v.y = arriva?.y ?? 0; } else if (partita) { v.x = v.ax + (f.x - v.ax) * a; v.y = v.ay + (f.y - v.ay) * a; if (v.ex || v.ey) { v.ex = damp(v.ex, 0, 14, dt); v.ey = damp(v.ey, 0, 14, dt); v.x += v.ex; v.y += v.ey; } }
      const visto = v.finto || (solo ? turno >= 0 && turno < PASSO : !inAttesa(f)); g.visible = !!visto;
      if (solo) { if (!arriva) { v.saluto ??= turno; forza = 'saluto'; f.tScena = turno - v.saluto; } } else if (stato === 'fine' && i === partita.vincitore && f.terra && tScena > 1.2) { forza = 'vittoria'; f.tScena = tScena - 1.1; }
      f.presiId = v.presi; f.colpoId = v.colpi; f.resto = fermo ? 0 : a;
      const verso = v.finto ? 0.62 : forza === 'saluto' ? 0.42 : forza === 'vittoria' ? 0.35 : f.stato === 'leva' || f.stato === 'levato' ? PI / 2 : 1.25; v.giro = damp(v.giro, f.dir * verso, 17, dt);
      const tr = fermo && f.stato === 'colpito' ? sin(tempo * 190) * 0.035 : 0;
      g.position.set(v.x + tr, v.y, 0); g.rotation.y = v.giro;
      if (!visto) { fx.scie[i].update(null, 0, dt); fx.scudi[i].visible = false; fx.aure[i].update(g.position, 0, 0, 0, 0, tempo, dt); return; }
      v.posa = v.anim.passo(f, fermo && f.stato !== 'colpito' ? 0 : dt, forza); /* chi prende il colpo si piega già nel fermo immagine */ v.l.applica(v.posa, I, fermo ? 0 : dt, { x: 0, y: f.vy, z: f.vx * f.dir });
      // rientro: il corpo pulsa finché non si può colpire
      v.lampo = damp(v.lampo, 0, 13, dt); const inv = f.inv > 0 && f.stato !== 'schivata' && f.stato !== 'bordo' ? 0.18 + 0.16 * sin(tempo * 16) : 0;
      v.l.stato.uAcceso.value = max(v.lampo, inv, f.carica > 0 ? 0.12 + 0.12 * sin(tempo * 40) : 0); v.l.stato.uLampo.value.setHex(f.carica > 0 ? ORO : 0xffffff);
      const mossa = f.stato === 'mossa' ? MOSSE[f.mossa] : null; let ossa = null;
      if (v.tema) { // l'effetto a tema: parte poco prima del colpo e se ne va con la mossa
        const h = mossa?.colpi[0]; if (!mossa || f.mossa !== v.tema.mossa) { temi.finisci(v, 0.25); v.tema = null; } else if (!v.tema.partito && f.t >= (h?.da ?? mossa.dura * 0.4) - 10) { v.tema.partito = true; const j = partita.lottatori.findIndex((q, n) => n !== i && !inAttesa(q) && (q.x - f.x) * f.dir > 0 && abs(q.x - f.x) < 3.2 && abs(q.y - f.y) < 1.4); temi.lancia(v.tema.n, v, V[j], { x: v.x + f.dir * 2.3, y: v.y, z: 0 }, 0.24); }
      }
      if (mossa) mossa.colpi.forEach((h, n) => { if (!mossa.dona && f.t >= h.da - 4 && f.t <= h.a + 1) { let o = v.l.arto[origine(f.mossa)][n]; if (f.dir < 0) o = o.slice(0, -1) + (o.endsWith('L') ? 'R' : 'L'); ossa = [v.l.ossa[(o.startsWith('mano') ? 'avambraccio' : 'stinco') + o.slice(-1)], v.l.ossa[o]]; } });
      if (v.l.arnese) v.l.arnese.visible = !!mossa?.arnese;
      if (ossa) g.updateMatrixWorld(true); fx.scie[i].update(ossa, f.potenziato ? ORO : TINTE[i], fermo ? 0 : dt);
      const carica = f.carica > 0 ? min(1, f.carica / REG.carica) : 0, qi = !!mossa && (origine(f.mossa) === 'addestramento' || !!mossa.dona), addosso = f.calma > 0 ? 0x8fe8d0 : f.grinta > 0 || f.tosto > 0 ? 0xffa040 : f.veleno > 0 ? 0x9be05a : f.confuso > 0 || f.ansia > 0 || f.muto > 0 ? 0xb48cff : 0; fx.aure[i].update(g.position, v.y, carica > 0 ? 0.35 + carica * 0.65 : qi && !solo ? 0.9 : f.potenziato ? 0.4 : solo && turno > ENTRATE[v.id].colpo ? 0.85 - 0.45 * min(1, turno - ENTRATE[v.id].colpo) : addosso ? 0.3 : 0, qi ? min(1, f.t / 44) : carica, solo ? ENTRATE[v.id].colore : carica || qi || f.potenziato ? ORO : addosso || TINTE[i], tempo, dt);
      const s = fx.scudi[i], u = s.material.uniforms, su = f.stato === 'guardia'; u.uK.value = damp(u.uK.value, su ? 1 : 0, 22, dt); u.uBotta.value = damp(u.uBotta.value, 0, 9, dt); s.visible = u.uK.value > 0.02; s.position.set(v.x, v.y + 0.95, 0); s.scale.setScalar(0.62 + 0.55 * lim(f.scudo / REG.scudo, 0, 1));
      if (f.stato === 'colpito' && f.volo > 14 && dt > 0 && random() < 0.6) fx.polvere.burst({ x: v.x, y: v.y + 0.6, z: 0 }, 0xe8d8c8, 1, { speed: 0.6, size: 0.8, ring: 0.4, duration: 0.7 });
      if (f.corre && f.terra && dt > 0 && random() < 0.12) polvere(f, 1, { speed: 1, size: 0.45, ring: 0.3, dir: { x: -f.dir, z: 0 } });
    });
    { // le mani vanno sul polso dopo che tutti e due i corpi hanno preso posa
      const L = partita && stato !== 'intro' ? partita.lottatori : [], i = L.findIndex((f) => f.stato === 'tiene' || f.stato === 'leva'), f = L[i], g = L[f?.altro], su = g && V[i].posa && V[g.i].posa && V[g.i].l, t = f?.stato === 'leva' ? f.t + a : f?.t;
      if (su) intreccia(V[i], V[g.i], f.stato === 'leva' ? f.mossa : 'tiene', t, f.dir < 0);
      const h = f?.stato === 'leva' ? MOSSE[f.mossa].leva.crac.at(-1)[0] + 14 : 999; filo?.aggiorna(su, f?.dir > 0 ? 'L' : 'R', su ? lim(t / 8, 0, 1) * lim((h - t) / 10, 0, 1) : 0, tempo);
    }
    if (partita && stato !== 'intro') partita.lottatori.forEach((f, i) => tocca(f, V[i], dt));
    for (const id in attori) if (!V.some((v) => v.id === id)) attori[id].gruppo.visible = false;
    for (let i = V.length; i < TINTE.length; i++) { fx.scie[i].update(null, 0, dt); fx.scudi[i].visible = false; fx.aure[i].update(vv.set(0, -50, 0), 0, 0, 0, 0, tempo, dt); }
  }
  /** Chi sta colpendo arriva davvero a toccare: la punta parte verso il corpo poco prima del colpo e ci resta per tutto il fermo immagine. */
  function tocca(f, v, dt) {
    if (!v.l || !v.posa || inAttesa(f)) return; const m = f.stato === 'mossa' || f.stato === 'leva' ? MOSSE[f.mossa] : null; let g = null, n = -1, voglio = 0;
    if (m) for (let k = m.colpi.length - 1; k >= 0 && n < 0; k--) if (f.t >= m.colpi[k].da - 5) n = k;
    if (n >= 0) {
      const h = m.colpi[n], preso = partita.lottatori.find((q) => q !== f && f.presi?.has(`${h.g}:${q.i}`)), lato = Math.sign(h.x || 1) * f.dir;
      if (!h.terra && preso) { if (f.fermo > 0) { g = preso; voglio = 1; } } else if (!h.terra && f.t <= h.a) { // non è ancora arrivato: si prepara solo se l'altro è a tiro
        g = partita.lottatori.find((q) => q !== f && !inAttesa(q) && q.inv <= 0 && q.stato !== 'schivata' && (q.x - f.x) * lato > -0.2 && abs(q.x - f.x) < abs(h.x) + h.r + REG.mezzo && abs(q.y - f.y) < 1.5); voglio = THREE.MathUtils.smoothstep(f.t, h.da - 5, h.da);
      }
    }
    const b = g && V[g.i].l && V[g.i].posa ? V[g.i] : null; v.tocco.aggiorna(v, b, b && puntaDi(v.l, origine(f.mossa), n, f.dir), voglio, dt || TICK, !f.terra);
  }
  function etichette() {
    if (!partita || etich.hidden) return;
    partita.lottatori.forEach((f, i) => { const v = V[i], e = v.eti; if (inAttesa(f)) { e.style.opacity = 0; return; } vv.set(v.x, v.y + 2.12, 0).project(cam); e.style.opacity = 1; e.style.transform = `translate(${lim((vv.x * 0.5 + 0.5) * misura[0], 26, misura[0] - 26).toFixed(1)}px,${lim((0.5 - vv.y * 0.5) * misura[1], 24, misura[1] - 90).toFixed(1)}px) translate(-50%,-100%)`; });
  }

  function fotogramma(dt) {
    const fermo = stato === 'pausa', d0 = fermo ? 0 : dt; adatta(); comandi.aggiorna();
    lento = max(0, lento - d0); const dg = d0 * (lento > 0 ? 0.2 : 1); tempo += dg;
    if (stato === 'intro') {
      const p = tScena; tScena += d0; const passa = (t) => p < t && tScena >= t;
      for (let i = 0; i < partita.lottatori.length; i++) {
        const id = partita.lottatori[i].id; if (passa(PASSO * i) || (i === 0 && p === 0)) { entrate.inizia(id, partita.lottatori[i].dir); carta.className = 'sm-carta'; }
        if (passa(PASSO * i + ENTRATE[id].colpo)) { carta.className = 'sm-carta'; void carta.offsetWidth; carta.style.setProperty('--c', '#' + ENTRATE[id].colore.toString(16).padStart(6, '0')); carta.innerHTML = `<span class="sm-tratto"></span><b>${lettere(SCHEDE[id].nome)}</b><small>${TITOLI[id]}</small>`; carta.className = `sm-carta su g${i}`; }
      }
      if (passa(PASSO * partita.lottatori.length)) { entrate.ferma(); temi.svuota(); carta.className = 'sm-carta'; salta.hidden = true; for (const v of V) v.anim.passo(finto(1), 1); }
      if (passa(INTRO - FERMI + 0.1)) { hud.hidden = etich.hidden = false; aiuto.hidden = comandi.conTocco || !!allena; }
      if (tScena >= INTRO) { stato = 'gara'; hud.hidden = etich.hidden = false; comandi.accendi(!menuAperto); if (allena) lezione(); else { urla('Combatti!'); suona('combatti'); } if (document.hidden && !duello) pausa(); }
    } else if (stato === 'fine') { duello?.batti(); const p = tScena; tScena += d0; if (p < 1.5 && tScena >= 1.5) { hud.hidden = true; const mio = tuo(partita.vincitore); traccia(mio ? 'vittoria' : 'tempio'); if (!mio) suona('lose'); } if (p < 3.1 && tScena >= 3.1) finale(); }
    let a = 1;
    if (duello && stato === 'gara') { passiRete(d0); a = acc / TICK; partita.lottatori.forEach((_, i) => scriviHud(i)); if (partita.t > 20 * 60) aiuto.hidden = true; } else if (partita && (stato === 'gara' || stato === 'fine')) { const /* senza più giocatori in campo si va svelti */ guarda = stato === 'gara' && partita.lottatori.slice(0, partita.umani).every((f) => f.vite <= 0); acc = min(acc + dg * (guarda ? 2.5 : 1), 0.1); while (acc >= TICK) { acc -= TICK; unPasso(); } a = acc / TICK; partita.lottatori.forEach((_, i) => scriviHud(i)); if (partita.t > 20 * 60 || partita.finita) aiuto.hidden = true; }
    scossa = damp(scossa, 0, 6, d0); if (!(lento > 0)) zoom = damp(zoom, 0, 4, d0); bagliore = damp(bagliore, 0, 7, d0); colpoVisivo = damp(colpoVisivo, 0, 8, d0);
    segueLeva(d0, a); regia(d0); anima(dg, a); temi?.aggiorna(dg); arena?.aggiorna(dg, tempo); fx.schegge.update(dg); fx.polvere.update(dg); fx.lampi.update(dg); fx.onde.update(dg); segni?.aggiorna(dg); entrate?.aggiorna(d0, partita && stato === 'intro' && tScena < PASSO * V.length ? tScena % PASSO : null, tempo); etichette();
    const g = pipeline.grade.uniforms; g.uTime.value = tempo; g.uImpact.value = colpoVisivo; pipeline.volume.uniforms.uTime.value = tempo; pipeline.bloom.strength = (arena?.bloom ?? 0.3) + bagliore;
    shared.uPunti.value = pipeline.scenePass.target.height / 1080;
    if (colpoVisivo > 0.02 && partita) { vv.copy(fuoco).project(cam); g.uCenter.value.set(lim(vv.x * 0.5 + 0.5, 0, 1), lim(vv.y * 0.5 + 0.5, 0, 1)); }
    pipeline.disegna(dt);
  }
  function finale() {
    const L = partita.lottatori, f = L[partita.vincitore], io = partita.umani === 2 ? '' : tuo(partita.vincitore) ? 'Hai vinto' : 'Hai perso', m = Math.floor(partita.t / 3600), s = Math.floor(partita.t / 60) % 60;
    const punti = L.length === 2 ? `${f.kos} a ${L[1 - f.i].kos}` : 'Fuori dal campo: ' + [...L].sort((a, b) => b.kos - a.kos).map((q) => `${q.nome.split(' ')[0]} ${q.kos}`).join(', ');
    mostra(`<div class="sm-esito g${partita.vincitore}"><small>${io || 'Vince'}</small><h2>${SCHEDE[f.id].nome}</h2><p>${f.vite} ${f.vite === 1 ? 'vita rimasta' : 'vite rimaste'} · ${punti} · ${m}:${String(s).padStart(2, '0')}</p>${partita.io === undefined ? '' : `<p>${!rete ? 'L\'altro giocatore ha lasciato la partita.' : rete.pronto ? `Aspetto ${rete.altro?.nome}…` : rete.altro?.pronto ? `${rete.altro.nome} vuole la rivincita` : ''}</p>`}${salito ? `<p>${salito === 'cima' ? `Hai battuto tutti e otto: la Scala è tua. Scale vinte: ${pref.scala.titoli}` : `Prossimo avversario: ${SCHEDE[squadra()[1]].nome}`}</p>` : ''}<div>${salito ? `<button type="button" class="sm-b sm-primario" data-s="prossimo">${salito === 'cima' ? 'Nuova Scala' : 'Avanti'}</button>` : partita.io !== undefined && (!rete || rete.pronto) ? '' : `<button type="button" class="sm-b sm-primario" data-s="rivincita">${inScala() ? 'Riprova' : 'Rivincita'}</button>`}<button type="button" class="sm-b" data-s="menu">Cambia lottatori</button><button type="button" class="sm-b" data-s="esci">Esci</button></div></div>`, 'sm-finale');
  }
  function giro(ora) {
    raf = requestAnimationFrame(giro); if (!pipeline.tocca(ora)) return; const dt = (ora - ultimo) / 1000; ultimo = ora;
    if (dt <= 0) return; adatta();
    fotogramma(min(dt, 0.1)); pipeline.governor.sample(dt, stato === 'scelta');
  }

  comandi = creaComandi(radice, { pausa, conferma: () => (pann.hidden ? saltaEntrate() : pann.querySelector('.sm-primario')?.click()) });
  document.addEventListener('visibilitychange', nascosto);
  // prima di mostrare la scena si compilano i materiali: niente scatti al primo colpo
  try { disponi(); regia(1); anima(0.016, 1); barra(0.85); squadra().forEach(preparaMosse); provaScritte(); await pipeline.compila(); } catch (e) { console.warn('smash: compilazione', e); }
  if (chiuso) return null;
  stato = 'pronto'; fotogramma(0.016); barra(1); scelta(); if (!pref.allenato) invito(); occhio.copy(vai); mira.copy(vMira); window.Sound?.unlock(); pipeline.governor.settle(150); ultimo = performance.now(); raf = requestAnimationFrame(giro);
  return aperto;
}
