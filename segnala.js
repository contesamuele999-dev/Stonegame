/* STONE TEMPLE TAO: "Segnala un problema".
 * Si carica per primo e tiene da parte gli ultimi errori, solo su questo telefono. Niente parte da solo:
 * Segnala() prepara un testo e apre la condivisione (o lo copia), poi è la persona a scegliere a chi mandarlo.
 * Nel testo non finiscono mai nome, email o codici di accesso.
 */
(() => {
  const CHIAVE = 'stt_errori', QUANTI = 5;
  const leggi = () => { try { const l = JSON.parse(localStorage.getItem(CHIAVE)); return Array.isArray(l) ? l : []; } catch { return []; } };
  const pulisci = t => String(t).replace(/\S+@\S+/g, '[email]').replace(/[\w.-]{40,}/g, '[codice]').replace(/\?[^\s:]*/g, '').replace(/\s+/g, ' ').slice(0, 220);
  const versione = () => document.querySelector('meta[name="versione"]')?.content || '?';
  const segna = t => {
    const testo = pulisci(t), l = leggi(); if (!testo || l.at(-1)?.testo === testo) return;
    l.push({ quando: new Date().toISOString().slice(0, 16).replace('T', ' '), v: versione(), testo });
    try { localStorage.setItem(CHIAVE, JSON.stringify(l.slice(-QUANTI))); } catch { /* memoria piena o vietata */ }
  };
  const dire = e => (e instanceof Error ? `${e.name}: ${e.message} ${(e.stack || '').split('\n').find(r => /\.js/.test(r)) || ''}` : typeof e === 'object' ? e?.message || '' : e);
  addEventListener('error', e => { if (e.message) segna(`${e.message} ${(e.filename || '').split('/').pop()}:${e.lineno}`); });
  addEventListener('unhandledrejection', e => segna(dire(e.reason)));
  const vero = console.error; console.error = (...a) => { try { segna(a.map(dire).join(' ')); } catch { /* segnare un errore non deve crearne altri */ } vero.apply(console, a); };

  function testo() {
    const si = q => matchMedia(q).matches, e = leggi();
    let grafica = '?'; try { const g = document.createElement('canvas').getContext('webgl2'), x = g?.getExtension('WEBGL_debug_renderer_info'); grafica = g ? g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER) : 'WebGL 2 assente'; g?.getExtension('WEBGL_lose_context')?.loseContext(); } catch { /* resta il punto di domanda */ }
    return ['Segnalazione Stone Temple Cards Game', 'Cosa è successo: (scrivi qui)', '',
      `Versione: ${versione()}${si('(display-mode: standalone)') || navigator.standalone ? ', app installata' : ', browser'}`,
      `Dispositivo: ${navigator.userAgent}`, `Scheda grafica: ${grafica}`,
      `Schermo: ${innerWidth}x${innerHeight}, ${si('(orientation: portrait)') ? 'verticale' : 'orizzontale'}, ${si('(pointer: coarse)') ? 'tocco' : 'mouse'}${navigator.onLine ? '' : ', senza rete'}`,
      e.length ? 'Ultimi errori:' : 'Nessun errore registrato', ...e.map(r => `- ${r.quando} v${r.v}: ${r.testo}`)].join('\n');
  }
  /** Dice com'è andata, in parole da mostrare. */
  window.Segnala = async () => {
    const text = testo();
    if (navigator.share) { try { await navigator.share({ text }); return 'Grazie!'; } catch (e) { if (e.name === 'AbortError') return 'Annullato'; } }
    try { await navigator.clipboard.writeText(text); return 'Copiato: incollalo in un messaggio'; } catch { prompt('Copia questo testo e mandalo in un messaggio:', text); return 'Grazie!'; }
  };
  window.Segnala.testo = testo;
})();
