// Tastiera, joystick e tocco: ogni sorgente finisce nello stesso comando che legge regole.js.
const TASTI = [
  { KeyA: 'sx', KeyD: 'dx', KeyW: 'su', KeyS: 'giu', Space: 'salto', KeyF: 'leggero', KeyG: 'forte', KeyH: 'speciale', KeyR: 'guardia', ShiftLeft: 'guardia', KeyE: 'presa' },
  { ArrowLeft: 'sx', ArrowRight: 'dx', ArrowUp: 'su', ArrowDown: 'giu', ShiftRight: 'salto', Numpad0: 'salto', KeyK: 'leggero', Numpad1: 'leggero', KeyL: 'forte', Numpad2: 'forte', Semicolon: 'speciale', Numpad3: 'speciale', KeyO: 'guardia', NumpadEnter: 'guardia', KeyP: 'presa', NumpadAdd: 'presa' },
];
// da soli si usano le due mani larghe: frecce o WASD per muoversi, J K L per colpire
const SOLO = { ...TASTI[0], ArrowLeft: 'sx', ArrowRight: 'dx', ArrowUp: 'su', ArrowDown: 'giu', KeyJ: 'leggero', KeyK: 'forte', KeyL: 'speciale', KeyI: 'guardia', ShiftRight: 'guardia', KeyU: 'presa' };
const PAD = { 0: 'salto', 2: 'leggero', 3: 'forte', 1: 'speciale', 4: 'guardia', 5: 'presa', 6: 'guardia', 7: 'guardia', 12: 'su', 13: 'giu', 14: 'sx', 15: 'dx' };
export const LEGENDA = {
  solo: [['Muoviti', 'W A S D o frecce'], ['Salto', 'Spazio'], ['Leggero', 'J (o F)'], ['Forte', 'K (o G): tieni premuto per caricare'], ['Speciale', 'L (o H)'], ['Guardia', 'I o Maiusc: con una direzione schivi'], ['Presa', 'U (o E, o guardia + leggero)']],
  due: [['Giocatore 1', 'W A S D · Spazio salta · F leggero · G forte · H speciale · R guardia · E presa'], ['Giocatore 2', 'Frecce · Maiusc destro salta · K leggero · L forte · Ò speciale · O guardia · P presa (o tastierino 0 1 2 3 Invio +)']],
  tocco: [['Muoviti', 'Levetta'], ['Salto', 'Premi ancora in aria per il secondo salto'], ['Leggero', 'Più volte di fila fa una sequenza'], ['Forte', 'Tieni premuto per caricare'], ['Speciale', 'Con la levetta di lato, su o giù cambia mossa'], ['Guardia', 'Con una direzione schivi'], ['Presa', 'Poi premi un colpo quando il cerchio si chiude']],
  pad: [['Joystick', 'A salta · X leggero · Y forte · B speciale · dorsali guardia, quello in alto a destra presa']],
};
/** Tasti da mostrare a schermo: un gruppo per giocatore, coppie [tasto, azione]. */
export const TASTI_VISTI = {
  solo: [[['A D', 'Muoviti'], ['Spazio', 'Salta'], ['J', 'Leggero'], ['K', 'Forte'], ['L', 'Speciale'], ['I', 'Guardia'], ['U', 'Presa']]],
  due: [[['A D', 'Muoviti'], ['Spazio', 'Salta'], ['F', 'Leggero'], ['G', 'Forte'], ['H', 'Speciale'], ['R', 'Guardia'], ['E', 'Presa']], [['← →', 'Muoviti'], ['Maiusc destro', 'Salta'], ['K', 'Leggero'], ['L', 'Forte'], ['Ò', 'Speciale'], ['O', 'Guardia'], ['P', 'Presa']]],
};
const PULSANTI = [['guardia', 'Guardia', '守'], ['speciale', 'Speciale', '氣'], ['forte', 'Forte', '拳'], ['leggero', 'Leggero', '掌'], ['salto', 'Salto', '躍'], ['presa', 'Presa', '擒']];

/** Levetta sotto il pollice: zona morta tonda, poi corsa piena; quasi orizzontale vale orizzontale e quasi verticale vale verticale. */
export function levetta(dx, dy, R = 56) {
  const d = Math.hypot(dx, dy), m = Math.min(1, Math.max(0, d / R - 0.16) / 0.84); if (!m) return [0, 0];
  let x = (dx / d) * m, y = (-dy / d) * m; if (Math.abs(y) < Math.abs(x) * 0.5) { y = 0; x = Math.sign(x) * m; } else if (Math.abs(x) < Math.abs(y) * 0.36) { x = 0; y = Math.sign(y) * m; }
  return [x, y];
}

export function creaComandi(radice, { pausa, conferma }) {
  let umani = 1, attivo = false;
  const giu = [new Set(), new Set()], scatti = [new Set(), new Set()], padPrima = [{}, {}], padOra = [null, null];
  let startPrima = false, confPrima = false;
  const mappa = (c) => { if (umani === 1) return SOLO[c] ? [0, SOLO[c]] : null; for (const i of [0, 1]) if (TASTI[i][c]) return [i, TASTI[i][c]]; return null; };
  const premi = (i, a) => { if (!giu[i].has(a)) scatti[i].add(a); giu[i].add(a); };
  const azzera = () => { giu.forEach((s) => s.clear()); scatti.forEach((s) => s.clear()); leva.x = leva.y = 0; pomello.style.transform = ''; };

  const tasto = (e) => {
    if (e.type === 'keydown' && e.code === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) pausa(); return; }
    const m = attivo && mappa(e.code); if (!m) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.type === 'keyup') giu[m[0]].delete(m[1]); else if (!e.repeat) premi(...m);
  };
  // rilasciare un tasto vale anche a partita ferma, altrimenti resta incastrato
  window.addEventListener('keydown', tasto, true); window.addEventListener('keyup', tasto, true); window.addEventListener('blur', azzera);

  // ---- tocco: levetta che nasce sotto il pollice, sei pulsanti a destra
  const tocco = document.createElement('div'); tocco.className = 'sm-tocco'; tocco.hidden = true;
  tocco.innerHTML = `<div class="sm-leva"><i><b></b></i></div><div class="sm-tasti">${PULSANTI.map(([a, n, s]) => `<button type="button" class="sm-t-${a}" data-a="${a}" aria-label="${n}"><span lang="zh">${s}</span><small>${n}</small></button>`).join('')}</div>`;
  radice.append(tocco);
  const area = tocco.querySelector('.sm-leva'), base = area.firstElementChild, pomello = base.firstElementChild, leva = { x: 0, y: 0, id: null, ox: 0, oy: 0, sx: 0, sy: 0 };
  const posa = () => { base.style.left = leva.ox - leva.sx + 'px'; base.style.top = leva.oy - leva.sy + 'px'; };
  /** Dito sullo schermo -> punto nel gioco: con lo schermo coricato gli assi sono girati di un quarto. */
  const punto = (e) => (radice.classList.contains('coricato') ? [e.clientY, innerWidth - e.clientX] : [e.clientX, e.clientY]);
  /** Oltre il bordo la base segue il pollice: per tornare indietro basta un cenno, non tutta la strada fatta. */
  const muovi = (e) => { const R = 56; const [px, py] = punto(e); let dx = px - leva.ox, dy = py - leva.oy; const d = Math.hypot(dx, dy); if (d > R) { const k = 1 - R / d; leva.ox += dx * k; leva.oy += dy * k; dx *= R / d; dy *= R / d; posa(); } [leva.x, leva.y] = levetta(dx, dy, R); pomello.style.transform = `translate(${dx}px,${dy}px)`; };
  area.addEventListener('pointerdown', (e) => { if (leva.id !== null) return; e.preventDefault(); leva.id = e.pointerId; area.setPointerCapture(e.pointerId); [leva.ox, leva.oy] = punto(e); leva.sx = area.offsetLeft; leva.sy = area.offsetTop; base.style.bottom = 'auto'; posa(); muovi(e); });
  area.addEventListener('pointermove', (e) => { if (e.pointerId === leva.id) muovi(e); });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) area.addEventListener(t, (e) => { if (e.pointerId !== leva.id) return; leva.id = null; leva.x = leva.y = 0; pomello.style.transform = ''; });
  for (const b of tocco.querySelectorAll('button')) {
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); b.classList.add('giu'); premi(0, b.dataset.a); });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, () => { b.classList.remove('giu'); giu[0].delete(b.dataset.a); });
  }
  tocco.addEventListener('contextmenu', (e) => e.preventDefault());
  const conTocco = matchMedia('(pointer: coarse)').matches;

  return {
    conTocco, azzera,
    /** Fa pulsare un pulsante, o la levetta con 'leva'. Senza niente smette. */
    indica(a) { base.classList.toggle('guida', a === 'leva'); for (const b of tocco.querySelectorAll('button')) b.classList.toggle('guida', b.dataset.a === a); },
    /** Da chiamare quando comincia o finisce il controllo dei lottatori. */
    accendi(si, quanti = umani) { umani = quanti; attivo = si; azzera(); tocco.hidden = !(si && conTocco); },
    /** Una volta per fotogramma: i joystick non mandano eventi. Se uno si stacca, resta la tastiera. */
    aggiorna() {
      const pads = [...(navigator.getGamepads?.() ?? [])].filter((p) => p?.connected && p.mapping === 'standard');
      padOra[0] = padOra[1] = null;
      if (umani === 2 && pads.length === 1) padOra[1] = pads[0]; else pads.slice(0, umani).forEach((p, i) => { padOra[i] = p; });
      const start = pads.some((p) => p.buttons[9]?.pressed), conf = pads.some((p) => p.buttons[0]?.pressed);
      if (start && !startPrima) pausa(); if (conf && !confPrima && !attivo) conferma(); startPrima = start; confPrima = conf;
      padOra.forEach((p, i) => { const o = {}; if (p) for (const b in PAD) if (p.buttons[b]?.pressed) o[PAD[b]] = true; if (attivo) for (const a in o) if (!padPrima[i][a]) scatti[i].add(a); padPrima[i] = o; });
    },
    /** Comando del giocatore i per un fotogramma di regole: gli scatti si consumano. */
    leggi(i) {
      const g = giu[i], p = padPrima[i], ha = (a) => g.has(a) || !!p[a], s = scatti[i], as = padOra[i]?.axes ?? [0, 0], z = (v) => (Math.abs(v) > 0.28 ? v : 0);
      const c = {
        x: Math.max(-1, Math.min(1, (ha('dx') ? 1 : 0) - (ha('sx') ? 1 : 0) + z(as[0]) + (i ? 0 : leva.x))), y: Math.max(-1, Math.min(1, (ha('su') ? 1 : 0) - (ha('giu') ? 1 : 0) - z(as[1]) + (i ? 0 : leva.y))),
        salto: s.has('salto'), saltoTenuto: ha('salto'), leggero: s.has('leggero'), forte: s.has('forte'), forteTenuto: ha('forte'), speciale: s.has('speciale'), guardia: ha('guardia'),
      };
      if (s.has('presa')) c.leggero = c.guardia = true; // la presa è guardia + leggero nello stesso istante
      s.clear(); return c;
    },
    libera() { window.removeEventListener('keydown', tasto, true); window.removeEventListener('keyup', tasto, true); window.removeEventListener('blur', azzera); tocco.remove(); },
  };
}
