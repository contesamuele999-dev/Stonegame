/* STONE TEMPLE TAO — partite online tra due telefoni
 * Passa per Supabase Realtime (WebSocket, canale "broadcast" + presenza): chi crea la partita riceve
 * un codice, l'altro lo inserisce. Niente collegamento diretto tra telefoni, quindi funziona su
 * qualsiasi rete (dati mobili, wifi di casa, wifi diversi). Nessuna libreria: protocollo Phoenix a mano.
 *
 * API: Net.available() · Net.host(onEvent) → Promise<codice> · Net.join(codice, onEvent) → Promise
 *      Net.rejoin() · Net.send(msg) · Net.close() · Net.role · Net.code · Net.connected()
 * onEvent({type: 'connected'|'data'|'disconnected'|'error', data, message})
 */
(function () {
  'use strict';
  const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // niente 0/O e 1/I per non confondersi
  let ws = null, handler = null, joined = false, other = 0, ref = 0, hb = null, retry = null, waiters = [];

  function available() {
    return typeof window.WebSocket === 'function' && !!window.Cloud && window.top === window;
  }

  function newCode() {
    let c = '';
    for (let i = 0; i < 5; i++) c += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
    return c;
  }

  const emit = e => { if (handler) handler(e); };
  const topic = () => 'realtime:stt-' + Net.code;
  const otherKey = () => (Net.role === 'host' ? 'guest' : 'host');
  const push = (event, payload) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify({ topic: event === 'heartbeat' ? 'phoenix' : topic(), event, payload, ref: String(++ref), join_ref: '1' })); };

  // l'altro giocatore entra/esce dal canale (più "metas" se si è ricollegato prima che sparisse il vecchio)
  function setOther(n) {
    const was = other > 0;
    other = Math.max(0, n);
    if (!was && other > 0) { emit({ type: 'connected' }); waiters.splice(0).forEach(f => f()); }
    if (was && other === 0) emit({ type: 'disconnected' });
  }
  const metas = o => (o && o[otherKey()] && o[otherKey()].metas ? o[otherKey()].metas.length : 0);

  // apre il WebSocket ed entra nel canale della partita; si ricollega da solo se cade
  function open() {
    return new Promise((resolve, reject) => {
      const key = window.Cloud.KEY;
      const s = new WebSocket(window.Cloud.BASE.replace(/^http/, 'ws') + '/realtime/v1/websocket?vsn=1.0.0&apikey=' + key);
      ws = s; joined = false;
      const t = setTimeout(() => { reject(new Error('Connessione al server di gioco non riuscita. Controlla internet e riprova.')); try { s.close(); } catch (e) { /* niente */ } }, 10000);
      s.onopen = () => {
        push('phx_join', { config: { broadcast: { ack: false, self: false }, presence: { key: Net.role }, private: false }, access_token: key });
        clearInterval(hb); hb = setInterval(() => push('heartbeat', {}), 25000);
      };
      s.onmessage = ev => {
        if (s !== ws) return;
        let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
        if (m.event === 'phx_reply' && !joined && m.topic === topic()) {
          if (m.payload && m.payload.status === 'ok') { joined = true; clearTimeout(t); push('presence', { type: 'presence', event: 'track', payload: { r: Net.role } }); resolve(); }
          else { clearTimeout(t); reject(new Error('Connessione al server di gioco non riuscita. Riprova tra poco.')); }
        } else if (m.event === 'presence_state') setOther(metas(m.payload));
        else if (m.event === 'presence_diff') setOther(other + metas(m.payload.joins) - metas(m.payload.leaves));
        else if (m.event === 'broadcast' && m.payload && m.payload.event === 'm') emit({ type: 'data', data: m.payload.payload });
      };
      s.onclose = () => {
        if (s !== ws) return;
        clearTimeout(t); clearInterval(hb); joined = false;
        setOther(0);
        // ponytail: riprova ogni 3 s per sempre finché la partita è aperta; basta Net.close() per smettere
        retry = setTimeout(() => { if (ws === s) open().catch(() => { /* riprova da onclose */ }); }, 3000);
      };
    });
  }

  // aspetta che ci sia l'altro giocatore nel canale
  function waitOther(ms, msg) {
    if (other > 0) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const done = () => { clearTimeout(t); resolve(); };
      const t = setTimeout(() => { waiters = waiters.filter(f => f !== done); reject(new Error(msg)); }, ms);
      waiters.push(done);
    });
  }

  // Crea una partita: resta in attesa che l'altro entri con il codice.
  // ponytail: nessun controllo che il codice sia libero (32^5 = 33 milioni di codici)
  async function host(onEvent) {
    close();
    handler = onEvent;
    Net.role = 'host'; Net.code = newCode();
    try { await open(); } catch (err) { close(); throw err; }
    return Net.code;
  }

  // Entra in una partita con il codice.
  async function join(code, onEvent) {
    close();
    code = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length !== 5) throw new Error('Il codice ha 5 caratteri.');
    handler = onEvent;
    Net.role = 'guest'; Net.code = code;
    try {
      await open();
      await waitOther(8000, 'Nessuna partita con questo codice. Controlla il codice e che l\'altro telefono sia ancora in attesa.');
    } catch (err) { close(); throw err; }
  }

  // Il giocatore che si è unito riprova a collegarsi dopo una disconnessione.
  async function rejoin() {
    if (Net.role !== 'guest') throw new Error('Nessuna partita da ricollegare.');
    if (!ws || ws.readyState > 1) { clearTimeout(retry); await open(); }
    await waitOther(10000, 'L\'altro telefono non risponde.');
  }

  function send(msg) {
    if (!joined || !other) return false;
    push('broadcast', { type: 'broadcast', event: 'm', payload: msg });
    return true;
  }

  function close() {
    const s = ws;
    ws = null; joined = false; other = 0; handler = null; waiters = [];
    clearInterval(hb); clearTimeout(retry);
    try { if (s) s.close(); } catch (e) { /* niente */ }
    Net.role = null; Net.code = null;
  }

  const Net = { available, host, join, rejoin, send, close, role: null, code: null, connected: () => joined && other > 0 };
  window.Net = Net;
})();
