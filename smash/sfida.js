// Le sfide con le carte in 3D: gli stessi personaggi, le stesse arene e lo stesso Kung Fu di Smash, raccontati come una
// scena di film. Qui si mostra soltanto: chi colpisce, quanti danni e chi cade lo ha già deciso engine.js, quindi in rete
// ogni dispositivo disegna la stessa azione per conto suo. Lo carica arena3d.js la prima volta che serve.
import * as THREE from '../vendor/three180.js';
import { FIGURE, LEVE, MOSSE, radice } from './regole.js';
import { caricaLottatore, liberaLottatore } from './lottatore.js';
import { I, POSE, creaAnimatore } from './pose.js';
import { creaArena } from './arena.js';
import { ENTRATE, creaEntrate, creaSegni } from './entrate.js';
import { FIGURE_ARMI, creaArma, liberaArma } from './armi.js';
import { creaFilo, creaTocco, inquadra as riprendi, intreccia, puntaDi } from './leve.js';
import { creaTemi } from './temi.js';
import { PUNTE, lettere, misuraArti, pennellata, scudo } from './comune.js';
import { LEGGERO } from './motore/quality.js';
import { createPipeline } from './motore/render-pipeline.js';
import { shared } from './motore/arena-shaders.js';
import { createAura, createDust, createImpacts, createProjectile, createShards, createTrail, createWaves } from './motore/fx.js';

const { min, max, abs, sin, cos, PI, hypot, random, floor } = Math, damp = THREE.MathUtils.damp, lim = THREE.MathUtils.clamp, liscio = THREE.MathUtils.smoothstep;
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), caso = (a, b) => a + random() * (b - a), uno = (l) => l[floor(random() * l.length)];
const ORO = 0xffc860, SALUTE = 0x7dffb0, POSTI = 12;
const LUOGHI = { lancenigo: 'lancenigo', chenjiagou: 'chenjiagou', liming: 'parco', priula: 'tempio' };

// ------------------------------------------------------------- dalle mosse delle carte al Kung Fu
const DALLA_CARTA = Object.fromEntries(Object.entries(MOSSE).map(([k, m]) => [m.nome, k]));
const GESTI = {
  punch: ['avanti', 'forte', 'confusionaria'], kick: ['turbine', 'forteSu'], palm: ['orso', 'rimprovero', 'jab3'], spin: ['turbine', 'forteGiu'], charge: ['spallata', 'gomiti', 'corsa'],
  cast: ['videopatia', 'blocco', 'perfezionismo'], point: ['perfezionismo'], shout: ['lei'], throw: ['frusta', 'annotazione'], summon: ['calma', 'addestramento'], dance: ['nuvole', 'gru'],
  meditate: ['calma'], powerup: ['addestramento'], flex: ['addestramento'], sumo: ['mutandone'], stomp: ['mortaio'], vanish: ['drago'], feint: ['nuvole'],
};
const VICINE = ['basic', 'punch', 'kick', 'palm', 'spin', 'charge'], LONTANE = ['cast', 'point', 'shout', 'throw', 'summon', 'dance'];
const SEGNO_COPPIA = { 'Drago Gemello': '龍', 'Tifone Invisibile': '風', 'Grande Muraglia': '城', 'Albero del Tao': '道', 'Tornado di Fiamme': '炎', 'Eruzione Marziale': '爆', 'Fenice del Bosco': '鳳', 'Valanga Sospesa': '雪', 'Danza delle Mille Foglie': '葉', 'Radici Eterne': '根' };
const morbida = (k) => k * k * (3 - 2 * k), svelta = (k) => 1 - (1 - k) ** 3, piena = (k) => k;

export async function creaSfida({ MOVES, LOOK }) {
  const radiceDom = document.createElement('div'); radiceDom.className = 'sm sf'; radiceDom.hidden = true;
  radiceDom.innerHTML = '<canvas></canvas><div class="sf-numeri" aria-hidden="true"></div><div class="sm-grido" aria-live="polite"></div><div class="sm-mosse" aria-live="polite"></div><div class="sm-mosse destra" aria-live="polite"></div><div class="sm-carta" aria-hidden="true"></div><div class="sf-lampo"></div><p class="sf-salta">Tocca per saltare</p><div class="sf-tempo"></div><div class="sm-carico sf-carico" hidden><b>Si preparano</b><span lang="zh">準備</span><i><em></em></i></div>';
  if (!document.querySelector('link[data-sfida]')) {
    const stile = document.createElement('link'); stile.rel = 'stylesheet'; stile.dataset.sfida = ''; stile.href = new URL('./smash.css', import.meta.url).href; document.head.append(stile);
    await new Promise((ok) => { stile.onload = stile.onerror = ok; });
  }
  document.body.append(radiceDom); radiceDom.style.setProperty('--pennello', pennellata());
  const $ = (s) => radiceDom.querySelector(s), tela = $('canvas'), numeri = $('.sf-numeri'), grido = $('.sm-grido'), colonne = radiceDom.querySelectorAll('.sm-mosse'), carta = $('.sm-carta'), carico = $('.sf-carico'), lampoDom = $('.sf-lampo');
  radiceDom.addEventListener('click', (e) => { if (!e.target.closest('[data-act]')) saltaTutto(); });

  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas: tela, antialias: false, powerPreference: 'high-performance' }); } catch (e) { radiceDom.remove(); throw e; }
  const leggera = LEGGERO, scena = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 0.3, 260), sole = new THREE.DirectionalLight();
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const pipeline = createPipeline({ renderer, scene: scena, camera: cam, sun: sole, size: [2, 2] }); pipeline.sole = sole;
  const misura = [0, 0]; let daMisurare = true; // leggere le misure a ogni fotogramma costringe il browser a reimpaginare
  new ResizeObserver(() => { daMisurare = true; }).observe(radiceDom);
  const adatta = () => { if (!daMisurare) return; daMisurare = false; const w = radiceDom.clientWidth || innerWidth || 1, h = radiceDom.clientHeight || innerHeight || 1; if (w === misura[0] && h === misura[1]) return; misura[0] = w; misura[1] = h; cam.aspect = w / h; cam.updateProjectionMatrix(); renderer.setSize(w, h, false); pipeline.composer.setSize(w, h); };

  // ------------------------------------------------------------- effetti
  let arena = null, arenaId = null, bagliore = 0, colpoVisivo = 0, scossa = 0, fermo = 0, lento = 0, zoom = 0, tempo = 0, vel = 1, raf = 0, ultimo = 0, salto = false, viva = false, rotta = false, tEntrata = null;
  const fuoco = V3(0, 1, 0), vv = V3(0, 0, 0);
  const suona = (n, k = 1) => { if (!salto) window.Sound?.play(n, k); }, vibra = (v) => { if (!salto) window.Sound?.buzz?.(v); };
  const fx = { schegge: createShards(scena), polvere: createDust(scena), lampi: createImpacts(scena, cam), onde: createWaves(scena, 16), scia: createTrail(scena), aure: Array.from({ length: POSTI }, () => createAura(scena)), scudi: Array.from({ length: POSTI }, () => scudo(scena, 0x9fd8ff)) };
  const palle = Array.from({ length: 6 }, () => { const g = createProjectile(); g.visible = false; g.traverse((o) => { o.frustumCulled = false; }); scena.add(g); return g; });
  const segni = creaSegni(scena, 6), trema = (k) => { scossa = max(scossa, k); }, lampo = (k) => { bagliore = max(bagliore, k); colpoVisivo = max(colpoVisivo, k * 0.6); };
  const entrate = creaEntrate({ scena, fx, segni, arena: () => arena, suona, trema, lampo });
  const temi = creaTemi(scena, { leggera }), filo = creaFilo(scena);
  segni.prepara(LEVE.flatMap((k) => [...MOSSE[k].cinese].filter((_, n, t) => n < 2 || n === t.length - 1)), renderer);
  // tappeto di luce sotto i piedi: blu la squadra di chi guarda, arancio gli avversari, dorato o iridescente per le carte speciali
  const tappeti = Array.from({ length: POSTI }, () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7).rotateX(-PI / 2), new THREE.ShaderMaterial({ uniforms: { uC: { value: new THREE.Color() }, uK: { value: 0 }, uT: shared.uTime }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 vP;void main(){vP=position.xz/.85;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform vec3 uC;uniform float uK,uT;varying vec2 vP;void main(){float r=length(vP),a=atan(vP.y,vP.x);float o=exp(-pow((r-.72)/.035,2.))+exp(-pow((r-.86)/.02,2.))*.6*step(.0,sin(a*12.+uT*.8))+exp(-pow(r/.6,2.))*.18;gl_FragColor=vec4(uC*o*uK,1.);}' })); m.position.y = 0.02; m.renderOrder = 2; m.visible = false; scena.add(m); return m; });

  // ------------------------------------------------------------- tempo della scena: un copione di attese
  const compiti = new Set();
  /** Aspetta `d` secondi di scena chiamando fa(k) a ogni fotogramma. Se si salta, va dritto alla fine. */
  const dura = (d, fa, curva = morbida) => new Promise((ok) => { if (salto) { fa?.(1, 1); ok(); } else compiti.add({ t: 0, d: max(d, 1e-3), fa, curva, ok }); });
  const passaTempo = (dt) => { for (const c of [...compiti]) { c.t += dt; const k = min(1, c.t / c.d); c.fa?.(c.curva(k), k); if (k >= 1) { compiti.delete(c); c.ok(); } } };
  let avvisaSalto = () => {};
  const nascosta = () => { if (document.hidden) saltaTutto(); };
  function saltaTutto() { if (!viva || salto) return; salto = true; avvisaSalto(); for (const c of [...compiti]) { compiti.delete(c); c.fa?.(1, 1); c.ok(); } }

  // ------------------------------------------------------------- lottatori: si scaricano quando servono e restano pronti
  const modelli = new Map(), inArrivo = new Map(), MASSIMO = leggera ? 8 : 18; let uso = 0, daScaldare = true; // c'è qualcosa che la scheda video non ha mai disegnato
  const volto = (id) => (ENTRATE[id] ? id : 'ombra');
  function prendi(chiave) {
    const pronto = modelli.get(chiave); if (pronto) { pronto.uso = ++uso; return Promise.resolve(pronto); }
    if (!inArrivo.has(chiave)) inArrivo.set(chiave, (async () => {
      try {
        const [id, altro] = chiave.split('#')[0].split('+'), C = altro ? LOOK[altro] : volto(id) === 'ombra' && LOOK[id]; // la carta senza volto porta i suoi colori, chi nasce da una fusione la giacca dell'altro
        const l = await caricaLottatore(volto(id), C ? { giacca: C[0], cintura: C[1] } : null);
        l.arto = misuraArti(l); l.punta = misuraArti(l, PUNTE); l.uso = ++uso; l.gruppo.visible = l.preso = false; scena.add(l.gruppo); if (arena) await pipeline.compila(l.gruppo, false); daScaldare = true; // invisibile: può arrivare a scena aperta
        modelli.set(chiave, l); return l;
      } finally { inArrivo.delete(chiave); }
    })());
    return inArrivo.get(chiave);
  }
  const sfoltisci = () => { const vecchi = [...modelli].filter(([, l]) => !l.preso).sort((a, b) => a[1].uso - b[1].uso); while (modelli.size > MASSIMO && vecchi.length) { const [k, l] = vecchi.shift(); liberaLottatore(l); modelli.delete(k); } };
  let coda = Promise.resolve();
  /** Porta in scena il luogo giusto; due richieste insieme non costruiscono due arene. */
  const luogo = (terreno) => (coda = coda.catch(() => {}).then(() => costruisci(terreno)));
  async function costruisci(terreno) {
    const id = LUOGHI[terreno] ?? 'tempio'; if (arenaId === id) return;
    arena?.libera(); arena = null; arenaId = null; arena = await creaArena({ scene: scena, renderer, pipeline, leggera, id }); arenaId = id;
    daScaldare = true; pipeline.governor.settle(120);
  }
  /** Uno per ogni descrizione, anche quando la stessa carta gioca in tutte e due le squadre. */
  const chiavi = (lista) => { const visti = {}; return lista.map((d) => { const k = d.fusion ? `${d.card}+${d.fusion}` : d.card, n = visti[k] = (visti[k] ?? 0) + 1; return n > 1 ? `${k}#${n}` : k; }); };

  let attori = [];
  const finto = (dir) => ({ dir, stato: 'libero', t: 0, vx: 0, vy: 0, terra: true, tipo: '', stordito: 0, volo: 0, carica: 0, mossa: null, primaSteso: false });
  function recluta(d, l, mio) {
    const a = { d, l, i: attori.length, mio, anim: creaAnimatore(random() * 6), f: finto(1), x: 0, y: 0, z: 0, giro: 0, meta: 0, colpi: 0, presi: 0, lampo: 0, acceso: 0, luce: 0xffffff, forza: null, visibile: true, aura: 0, tinta: new THREE.Color(LOOK[d.card]?.[1] ?? '#e8631c').getHex(), arma: null, scudo: 0, tieni: false };
    a.base = d.fusion ? 0.45 : d.rank === 'L' ? 0.38 : d.rank === 'M' ? 0.2 : (d.ev ?? 0) * 0.07; l.preso = true; attori.push(a);
    if (d.weapon) { a.arma = [creaArma(d.weapon)]; if (a.arma[0].doppia) a.arma.push(creaArma(d.weapon)); }
    return a;
  }
  const guarda = (a, x, z, subito) => { a.meta = Math.atan2(x - a.x, z - a.z); if (subito) { a.giro = a.meta; a.f.dir = sin(a.meta) >= 0 ? 1 : -1; impugna(a); } };
  /** La mano che colpisce è la destra per chi guarda a destra, la sinistra per chi è specchiato. */
  function impugna(a) { a.arma?.forEach((w, k) => { a.l.ossa['mano' + ((a.f.dir > 0) !== (k === 1) ? 'R' : 'L')].add(w.gruppo); w.gruppo.position.set(0, 0.1, 0.012); w.gruppo.rotation.set(w.lunga ? 0.12 : 0.42, 0, 0); }); }
  function sgombera() { riprende(null); presa = null; filo.aggiorna(null); temi.svuota(); for (const a of attori) { a.arma?.forEach(liberaArma); a.l.preso = false; a.l.gruppo.visible = false; a.l.stato.uAcceso.value = 0; } attori = []; fx.scia.clear(); entrate.ferma(); palle.forEach((p) => { p.visible = false; }); oggetti.forEach(togli); numeri.replaceChildren(); vivi.length = 0; tEntrata = null; }

  // ------------------------------------------------------------- scritte
  const esa = (c) => '#' + new THREE.Color(c).getHexString(), pulito = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const urla = (t, cl = '') => { grido.className = 'sm-grido'; void grido.offsetWidth; grido.innerHTML = `<div>${lettere(pulito(t))}</div>`; grido.className = 'sm-grido su ' + cl; };
  function nomeMossa(a, nome, sotto, cinese, colore) {
    const e = document.createElement('div'); e.className = 'sm-mossa'; e.style.setProperty('--c', esa(colore));
    e.innerHTML = `<span class="sm-tratto"></span><span class="sm-segni" lang="zh">${[...cinese].map((c, k) => `<i style="--i:${k}">${c}</i>`).join('')}</span><b>${lettere(pulito(nome))}</b><small>${pulito(sotto)}</small>`;
    e.addEventListener('animationend', (q) => { if (q.target === e) e.remove(); }); colonne[0].replaceChildren(); colonne[1].replaceChildren(); colonne[a.f.dir > 0 ? 0 : 1].append(e);
  }
  const vivi = [];
  function numero(a, testo, cl = '') { const e = document.createElement('span'), folla = attori.length > 3, n = vivi.filter((v) => v.a === a && v.t < 0.9).length + (folla ? (a.i % 2) * 2 : 0); numeri.classList.toggle('folla', folla); e.className = cl; e.textContent = testo; numeri.append(e); vivi.push({ a, e, t: 0, n, y: a.y + 1.95, w: e.offsetWidth / 2 + 8 }); }
  function scriviNumeri(dt) {
    for (let k = vivi.length - 1; k >= 0; k--) { const v = vivi[k]; v.t += dt; if (v.t > 1.5) { v.e.remove(); vivi.splice(k, 1); continue; }
      vv.set(v.a.x, v.y + svelta(min(1, v.t / 0.9)) * 0.35, v.a.z).project(cam); const s = v.t < 0.12 ? 2.1 - 9 * v.t : 1; v.e.style.opacity = v.t > 1.15 ? max(0, 1 - (v.t - 1.15) / 0.35) : 1;
      v.e.style.transform = `translate(${lim((vv.x * 0.5 + 0.5) * misura[0], v.w, misura[0] - v.w).toFixed(1)}px,${(lim((0.5 - vv.y * 0.5) * misura[1], 60, misura[1] - 60) - v.n * 34).toFixed(1)}px) translate(-50%,-50%) scale(${s.toFixed(3)})`; }
  }

  // ------------------------------------------------------------- camera
  const occhio = V3(0, 2, 9), mira = V3(0, 1, 0), vai = V3(0, 0, 0), vMira = V3(0, 0, 0), o3 = V3(0, 0, 0), r3 = V3(0, 0, 0), u3 = V3(0, 0, 0);
  let ripresa = { chi: () => [], az: 0, el: 0.1, giu: 0, su: 2, bordo: 0.5, presa: 5, libero: 0.7 };
  /** Cambia inquadratura. `taglio` = stacco netto, altrimenti la camera ci va da sola. */
  const inquadra = (r, taglio = true) => { ripresa = { az: 0, el: 0.1, giu: 0, su: 2, presa: 5, libero: 0.7, minimo: 2.4, ...r }; ripresa.bordo = (r.bordo ?? 0.5) * (cam.aspect < 0.8 ? 0.72 : 1); if (taglio) { calcola(); occhio.copy(vai); mira.copy(vMira); } };
  let cine = null, presa = null; // ripresa della leva { nome, dir, x, y, t, n } e chi tiene chi { a, b, nome }
  const riprende = (c) => { cine = c; radiceDom.classList.toggle('cinema', !!c); };
  /** Dove mettersi perché tutti stiano nello schermo, che sia largo o alto e stretto. */
  function calcola() {
    const r = ripresa, L = r.chi(), kV = Math.tan((cam.fov / 2) * PI / 180), kH = kV * cam.aspect, az = r.az + (r.gira ?? 0) * (r.t ?? 0); if (!L.length) return;
    o3.set(sin(az) * cos(r.el), sin(r.el), cos(az) * cos(r.el)); r3.set(cos(az), 0, -sin(az)); u3.crossVectors(o3, r3);
    let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9, p0 = 0; const pt = [];
    for (const a of L) for (const h of [r.giu, r.su]) { vv.set(a.x, a.y + h, a.z); const q = [vv.dot(r3), vv.dot(u3), vv.dot(o3)]; pt.push(q); a0 = min(a0, q[0]); a1 = max(a1, q[0]); b0 = min(b0, q[1]); b1 = max(b1, q[1]); p0 += q[2]; }
    p0 /= pt.length; const am = (a0 + a1) / 2, bm = (b0 + b1) / 2; let D = r.minimo;
    for (const [a, b, p] of pt) D = max(D, (abs(a - am) + r.bordo) / (kH * 0.94) + p - p0, abs(b - bm) / (kV * r.libero) + p - p0);
    vMira.copy(r3).multiplyScalar(am).addScaledVector(u3, bm + (r.alza ?? 0)).addScaledVector(o3, p0); vai.copy(vMira).addScaledVector(o3, D);
  }
  function regia(dt) {
    ripresa.t = (ripresa.t ?? 0) + dt; if (cine) { const n = riprendi(cine, cam.aspect, vai, vMira); if (n !== cine.n) { cine.n = n; occhio.copy(vai); mira.copy(vMira); } } else calcola(); if (!cine && zoom > 0.02) { vai.lerp(fuoco, zoom * 0.22); vMira.lerp(fuoco, zoom * 0.35); }
    for (const k of ['x', 'y', 'z']) { occhio[k] = damp(occhio[k], vai[k], ripresa.presa, dt); mira[k] = damp(mira[k], vMira[k], ripresa.presa * 1.15, dt); }
    const s = scossa * scossa * 0.16; cam.position.set(occhio.x + sin(tempo * 71) * s + sin(tempo * 0.7) * 0.02, max(0.25, occhio.y + sin(tempo * 83 + 1) * s), occhio.z);
    cam.lookAt(mira.x + sin(tempo * 67) * s * 0.5, mira.y + sin(tempo * 59 + 2) * s * 0.5, mira.z); cam.rotateZ(sin(tempo * 53) * s * 0.05); cam.updateMatrixWorld();
  }

  // ------------------------------------------------------------- lottatori a schermo
  let scia = null; // [attore, osso dentro, osso fuori, tinta]
  function anima(dt) {
    attori.forEach((a, i) => {
      const { l, f } = a, g = l.gruppo; g.visible = a.visibile; const u = fx.scudi[i].material.uniforms; a.scudo = damp(a.scudo, 0, 3.2, dt); u.uK.value = a.scudo; u.uBotta.value = damp(u.uBotta.value, 0, 8, dt); fx.scudi[i].visible = a.visibile && a.scudo > 0.02; fx.scudi[i].position.set(a.x, a.y + 0.95, a.z); fx.scudi[i].scale.setScalar(1.15);
      const t = tappeti[i], tu = t.material.uniforms; t.visible = a.visibile && !a.senzaTappeto; t.position.set(a.x, 0.02, a.z); tu.uK.value = damp(tu.uK.value, max(0, 0.75 - a.y * 0.5), 6, dt); if (a.d.variant === 'olo') tu.uC.value.setHSL((tempo * 0.35) % 1, 0.9, 0.6); else tu.uC.value.set(a.d.variant === 'oro' ? 0xffb52e : a.mio ? 0x3aa0ff : 0xff5a24);
      fx.aure[i].update(vv.set(a.x, a.y, a.z), 0, a.visibile ? max(a.base, a.aura) : 0, a.aura, a.d.fusion && !a.aura ? ORO : a.colore ?? a.tinta, tempo + i * 3, dt);
      if (!a.visibile) return;
      if (f.stato === 'colpito') { f.t += dt * 60; f.stordito -= dt * 60; if (f.stordito <= 0) { f.stato = a.dopo ?? 'libero'; a.dopo = null; f.t = 0; f.tipo = ''; } } else if (f.stato === 'atterraggio') { f.t += dt * 60; if (f.t > 14) { f.stato = 'libero'; f.t = 0; } } else if (f.stato === 'schivata') { f.t += dt * 60; if (f.t > 24) { f.stato = 'libero'; f.tipo = ''; } }
      f.presiId = a.presi; f.colpoId = a.colpi; f.resto = 0;
      let d = a.meta - a.giro; d = ((d + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI; a.giro += d * (1 - Math.exp(-14 * dt));
      const tr = fermo > 0 && f.stato === 'colpito' ? sin(tempo * 190) * 0.03 : 0; g.position.set(a.x + tr, a.y, a.z); g.rotation.y = a.giro;
      const o = a.anim.passo(f, dt, a.forza); if (a.arma) { const m = f.dir > 0; o[(m ? I.manoR : I.manoL) + 12] = 1; if (a.arma[1]) o[(m ? I.manoL : I.manoR) + 12] = 1; a.arma.forEach((w) => { w.gruppo.visible = !a.forza && !a.giu; }); }
      a.posa = o; l.applica(o, I, dt, { x: 0, y: f.vy, z: f.vx * f.dir }); if (l.arnese) l.arnese.visible = !a.arma && f.stato === 'mossa' && !!MOSSE[f.mossa]?.arnese;
      a.lampo = damp(a.lampo, 0, 11, dt); l.stato.uAcceso.value = max(a.lampo, a.acceso, a.d.fusion ? 0.1 : 0); l.stato.uLampo.value.set(a.lampo > a.acceso ? 0xffffff : a.d.fusion && !a.acceso ? ORO : a.luce);
    });
    if (presa) { const { a, b, nome } = presa, t = a.f.t, h = MOSSE[nome].leva.crac.at(-1)[0] + 14; intreccia(a, b, nome, t, a.f.dir < 0); filo.aggiorna(b.l, a.f.dir > 0 ? 'L' : 'R', lim(t / 8, 0, 1) * lim((h - t) / 10, 0, 1), tempo); } else filo.aggiorna(null);
    attori.forEach((a) => tocca(a, dt));
    for (let i = attori.length; i < POSTI; i++) { tappeti[i].visible = fx.scudi[i].visible = false; fx.aure[i].update(vv.set(0, -50, 0), 0, 0, 0, 0, tempo, dt); }
    if (scia) { scia[0].l.gruppo.updateMatrixWorld(true); fx.scia.update([scia[1], scia[2]], scia[3], dt); } else fx.scia.update(null, 0, dt);
  }

  /** La punta che colpisce arriva sul corpo dell'altro e ci resta per tutto il fermo immagine, come in Smash. */
  function tocca(a, dt) {
    const f = a.f, b = a.su, m = b && (f.stato === 'mossa' || f.stato === 'leva') ? MOSSE[f.mossa] : null; let n = -1; if (m) for (let k = m.colpi.length - 1; k >= 0 && n < 0; k--) if (f.t >= m.colpi[k].da - 5) n = k;
    const h = m?.colpi[n], ok = h && !h.terra && a.visibile && a.posa && b.visibile && b.posa, voglio = !ok ? 0 : f.t < h.da ? max(0, 1 - (h.da - f.t) / 5) : f.t <= h.a + 2 && (fermo > 0 || f.t < h.da + 1) ? 1 : 0;
    a.tocco ??= creaTocco(); a.tocco.aggiorna(a, voglio ? b : null, voglio ? puntaDi(a.l, radice(f.mossa), n, f.dir) : null, voglio, dt || 1 / 60, a.y > 0.05);
  }

  function fotogramma(dt) {
    adatta(); const ds = dt * vel; lento = max(0, lento - dt); let dg = ds * (lento > 0 ? 0.24 : 1);
    if (fermo > 0) { fermo -= ds; dg = 0; } tempo += dt * min(vel, 1.4); // il fermo immagine dei colpi blocca il copione, non le scintille
    passaTempo(dg); anima(dg); temi.aggiorna(dg); const df = fermo > 0 ? ds * 0.35 : dg;
    scossa = damp(scossa, 0, 6, ds); zoom = damp(zoom, 0, lento > 0 ? 0.4 : 4, ds); bagliore = damp(bagliore, 0, 7, ds); colpoVisivo = damp(colpoVisivo, 0, 8, ds);
    regia(ds); arena?.aggiorna(df, tempo); fx.schegge.update(df); fx.polvere.update(df); fx.lampi.update(df); fx.onde.update(df); segni.aggiorna(df); entrate.aggiorna(dg, tEntrata, tempo); scriviNumeri(ds);
    const g = pipeline.grade.uniforms; g.uTime.value = tempo; g.uImpact.value = colpoVisivo; pipeline.volume.uniforms.uTime.value = tempo; pipeline.bloom.strength = (arena?.bloom ?? 0.3) + bagliore; shared.uPunti.value = pipeline.scenePass.target.height / 1080;
    if (colpoVisivo > 0.02) { vv.copy(fuoco).project(cam); g.uCenter.value.set(lim(vv.x * 0.5 + 0.5, 0, 1), lim(vv.y * 0.5 + 0.5, 0, 1)); }
    if (arena) pipeline.disegna(dt);
  }
  function giro(ora) { if (!viva) return; raf = requestAnimationFrame(giro); if (!pipeline.tocca(ora)) return; const dt = (ora - ultimo) / 1000; ultimo = ora; if (dt <= 0) return; fotogramma(min(dt, 0.1)); pipeline.governor.sample(dt); }
  document.addEventListener('visibilitychange', nascosta);
  tela.addEventListener('webglcontextlost', (e) => { e.preventDefault(); rotta = true; saltaTutto(); });

  // ------------------------------------------------------------- attrezzi del copione
  const punto = (a, h = 1.15, avanti = 0) => V3(a.x + sin(a.giro) * avanti, a.y + h, a.z + cos(a.giro) * avanti), terra = (a) => V3(a.x, 0.02, a.z);
  const polvere = (a, n, o) => fx.polvere.burst(terra(a), arena.polvere, n, o);
  const libero = (a) => { a.f.stato = 'libero'; a.f.t = 0; a.f.tipo = ''; a.f.vx = a.f.vy = 0; a.f.terra = true; a.f.mossa = null; };
  /** Cammina o corre fin lì, con i passi giusti. */
  async function va(a, x, z, svelto = 7.5) { const x0 = a.x, z0 = a.z, L = hypot(x - x0, z - z0); if (L < 0.05) return; a.f.stato = 'libero'; a.f.vx = svelto * a.f.dir; if (svelto > 5) polvere(a, 6, { speed: 1.6, size: 0.5 }); await dura(L / svelto, (k) => { a.x = x0 + (x - x0) * k; a.z = z0 + (z - z0) * k; }, piena); a.f.vx = 0; }
  /** Balzo all'indietro verso il proprio posto. */
  async function balza(a, x, z, alto = 0.55, d = 0.42) { const x0 = a.x, z0 = a.z, y0 = a.y; libero(a); a.f.terra = false; suona('jump', 0.4); await dura(d, (k, r) => { a.x = x0 + (x - x0) * k; a.z = z0 + (z - z0) * k; a.y = y0 * (1 - r) + sin(r * PI) * alto; a.f.vy = cos(r * PI) * 6; }, piena); a.y = 0; libero(a); a.f.stato = 'atterraggio'; a.f.t = 5; polvere(a, 7, { speed: 1.8, size: 0.55 }); }
  /** Esegue una mossa di Kung Fu: chiama colpo(n, ultimo) quando il colpo è vivo; `prima` muove il corpo fino al primo colpo. */
  async function esegui(a, nome, { ritmo = 1, colpo, prima, coda = 1, tinta, su = null } = {}) {
    a.su = a.arma ? null : su;
    const r = radice(nome), m = MOSSE[nome], visti = new Set(), q = m.colpi.filter((h) => !visti.has(h.g) && visti.add(h.g)), f = a.f, corri = (da, al, fa) => dura((al - da) / 60 / ritmo, (k) => { f.t = da + (al - da) * k; fa?.(k); }, piena);
    f.stato = 'mossa'; f.mossa = r; f.t = 0; a.presi++; suona(a.arma ? 'lama' : 'whoosh', 0.6); let t = 0;
    for (const [n, h] of q.entries()) {
      const osso = a.l.arto[r]?.[m.colpi.indexOf(h)], s = !osso ? null : a.f.dir > 0 ? osso : osso.slice(0, -1) + (osso.endsWith('L') ? 'R' : 'L'), via = max(t, h.da - 5);
      await corri(t, via, n ? null : (k) => prima?.(k * via / h.da)); if (s) scia = a.arma && s.startsWith('mano') ? [a, a.l.ossa[s], a.arma[0].punta, tinta ?? a.tinta] : [a, a.l.ossa[(s.startsWith('mano') ? 'avambraccio' : 'stinco') + s.slice(-1)], a.l.ossa[s], tinta ?? a.tinta];
      await corri(via, h.da, n ? null : (k) => prima?.((via + (h.da - via) * k) / h.da)); colpo?.(n, n === q.length - 1); await corri(h.da, min(h.a, h.da + 5)); t = min(h.a, h.da + 5); scia = null;
    }
    const fine = t + (m.dura - t) * coda; await corri(t, fine); if (coda >= 1) libero(a);
  }
  /** Scintille, onda e fermo immagine dove arriva un colpo. */
  function botta(p, tinta, k, verso) {
    fuoco.copy(p); fx.lampi.burst(p, tinta, 0.6 + k * 0.7); fx.schegge.burst(p, k > 1 ? ORO : tinta, floor(6 + k * 13), 0.6 + k * 0.4); trema(0.18 + k * 0.32); bagliore = max(bagliore, k * 0.2); fermo = max(fermo, 0.03 + k * 0.05); zoom = max(zoom, min(1, k * 0.7));
    if (k > 0.8) { colpoVisivo = max(colpoVisivo, min(1, k * 0.5)); arena.impatto(p.x, p.y, tinta, min(1.5, k * 0.9)); fx.onde.burst(p, tinta, { from: 0.15, to: 1.1 * k, height: 1.5 * k, duration: 0.38, dir: verso ?? { x: 0, y: 0, z: 1 } }); }
    suona(k > 0.9 ? 'bighit' : 'hit', min(1, 0.5 + k * 0.4)); vibra(k > 0.9 ? 30 : 12);
  }
  /** Quello che è successo a una carta: danni, cure, schivate, K.O. e malanni. `da` = chi colpisce. */
  async function reagisci(a, out, da, tinta) {
    if (!out) return; const f = a.f, dx = da && da !== a ? a.x - da.x : -sin(a.giro), dz = da && da !== a ? a.z - da.z : -cos(a.giro), L = hypot(dx, dz) || 1, vx = dx / L, vz = dz / L, fuori = [];
    if (out.dodge && !out.dmg) { suona('dodge', 0.8); f.stato = 'schivata'; f.tipo = 'posto'; f.t = 0; polvere(a, 8, { speed: 1.8, size: 0.5 }); numero(a, 'Schivata', 'info'); await dura(0.45); return; }
    if (out.immune && !out.dmg) { suona('shield'); a.scudo = 1; fx.scudi[a.i].material.uniforms.uBotta.value = 1; f.stato = 'guardia'; numero(a, 'Immune', 'info'); await dura(0.5); libero(a); return; }
    if (out.dmg || out.ko) {
      const k = lim((out.dmg || 30) / 45, a.giu ? 1.2 : 0.45, 1.7); a.lampo = 0.6; a.colpi++; if (out.dmg) numero(a, '−' + Math.round(out.dmg), k > 1.1 ? 'danno forte' : 'danno'); botta(punto(a, 1.2), tinta, out.ko ? max(k, 1.2) : k, { x: vx, y: 0.15, z: vz });
      const x0 = a.x, z0 = a.z, spinta = out.ko ? 1.9 : a.giu ? 1.2 : 0.25 + k * 0.3, x1 = lim(x0 + vx * spinta, cam.aspect < 0.8 ? -1 : -2.3, cam.aspect < 0.8 ? 1 : 2.3), z1 = lim(z0 + vz * spinta, -2.6, 2.3);
      if (out.ko || a.giu) { // dopo una leva si finisce a terra comunque
        if (out.ko) suona('ko'); f.stato = 'colpito'; f.tipo = 'volo'; f.volo = 12; f.t = 0; f.stordito = 999; f.terra = false;
        await dura(0.62, (q, r) => { a.x = x0 + (x1 - x0) * r; a.z = z0 + (z1 - z0) * r; a.y = sin(r * PI) * (out.ko ? 1.15 : 0.75); }); a.y = 0; f.terra = true; f.stato = 'steso'; f.tipo = ''; polvere(a, 26, { speed: 4.2, size: 1.1 }); suona('tonfo'); trema(0.35); if (out.ko) { numero(a, 'K.O.', 'ko'); a.aura = 0; a.base = 0; } await dura(0.35); return;
      }
      f.stato = 'colpito'; f.tipo = out.stun || k > 1.1 ? 'alto' : uno(['', 'basso']); f.volo = 0; f.t = 0; f.stordito = 20 + k * 12; a.dopo = out.stun ? 'stordito' : null; polvere(a, 6, { speed: 1.8, size: 0.6 }); fuori.push(dura(0.3, (q) => { a.x = x0 + (x1 - x0) * q; a.z = z0 + (z1 - z0) * q; }, svelta));
    }
    if (out.heal) { suona('heal'); numero(a, '+' + Math.round(out.heal), 'cura'); a.colore = SALUTE; a.aura = 0.6; fx.onde.burst(terra(a), SALUTE, { from: 0.3, to: 1.3, height: 2, duration: 0.7 }); fx.schegge.burst(punto(a, 0.6), SALUTE, 14, 0.6); fuori.push(dura(0.6).then(() => { a.aura = 0; a.colore = null; })); }
    const segna = (t, c, cl, h) => { if (t !== 'Colpito') numero(a, t, cl); fx.onde.burst(terra(a), c, { from: 0.25, to: 1.3, height: h, duration: 0.5 }); };
    if (out.stun) { suona('stun'); segna(out.para ? 'Paralizzato' : 'Stordito', 0xffe27a, 'male', 0.7); if (!out.dmg) { f.stato = 'stordito'; } fx.lampi.burst(punto(a, 1.95), ORO, 0.9, true); if (out.para) { a.luce = 0x9fe0ff; a.acceso = 0.35; } }
    if (out.confuse) { suona('stun', 0.8); segna('Confuso', 0xb48cff, 'male', 0.9); if (attori.length < 4) segni.mostra('亂', 0xb48cff, a.x, a.y + 2.3, a.z, 0.9, 1.2, 1); if (!out.dmg) f.stato = 'stordito'; else a.dopo = 'stordito'; }
    if (out.buff) { suona('buff'); segna(out.buff[0] + out.buff.slice(1).toLowerCase(), ORO, 'bene', 1.8); a.aura = 0.6; fuori.push(dura(0.5).then(() => { a.aura = 0; })); }
    fuori.push(dura(0.42)); await Promise.all(fuori);
  }

  // ---- cose lanciate
  const oggetti = new Set(), immagini = new Map();
  function togli(o) { scena.remove(o); o.material.dispose(); oggetti.delete(o); }
  function figura(e) { // l'emoji della carta come oggetto vero nella scena
    if (!immagini.has(e)) { const c = document.createElement('canvas'); c.width = c.height = 160; const g = c.getContext('2d'); g.font = '120px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(e, 80, 90); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; immagini.set(e, t); }
    const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: immagini.get(e), depthWrite: false })); o.renderOrder = 5; oggetti.add(o); scena.add(o); return o;
  }
  async function tira(e, da, a, { d = 0.5, alto = 0.9, s = 0.55, c = ORO } = {}) { const o = figura(e); await dura(d, (k, r) => { o.position.lerpVectors(da, a, r); o.position.y += sin(r * PI) * alto; o.material.rotation = r * 7; o.scale.setScalar(s * (0.5 + min(1, r * 5) * 0.5)); if (random() < 0.4) fx.schegge.burst(o.position, c, 1, 0.3); }, piena); togli(o); }
  async function palla(da, a, c, { d = 0.36, r = 0.42, alto = 0 } = {}) { const g = palle.find((p) => !p.visible); if (!g) { await dura(d); return; } g.visible = true; await dura(d, (k, q) => { vv.lerpVectors(da, a, q); g.userData.set({ x: vv.x, y: vv.y + sin(q * PI) * alto, z: vv.z, vx: a.x - da.x, vz: a.z - da.z, radius: r }, c, tempo); if (random() < 0.5) fx.schegge.burst(g.position, c, 1, 0.35); }, piena); g.visible = false; }
  const fulmine = (da, a, c) => { for (let k = 0; k < 9; k++) { vv.lerpVectors(da, a, k / 8); fx.lampi.burst(V3(vv.x + caso(-0.1, 0.1), vv.y + caso(-0.1, 0.1), vv.z), c, 0.35); } };
  /** L'energia della mossa va da chi la fa al bersaglio, a modo suo. */
  async function lancia(a, b, M, n) {
    const da = punto(a, 1.3, 0.5), al = punto(b, 1.15), c = quieta(M.c), verso = { x: al.x - da.x, y: 0, z: al.z - da.z }; await dura(n * 0.09);
    switch (M.fx) {
      case 'lob': suona('whoosh', 0.7); await tira(M.e || '✨', da, al, { c }); break;
      case 'papers': suona('whoosh', 0.7); await Promise.all([0, 1, 2, 3].map((k) => dura(k * 0.05).then(() => tira(k === 3 ? M.e : '📄', da, V3(al.x, al.y + (k - 1.5) * 0.18, al.z), { d: 0.38, alto: 0.3 + k * 0.15, s: 0.42, c })))); break;
      case 'kids': suona('jump', 0.7); await Promise.all([-1, 0, 1].map((k) => { const p = V3(da.x, 0.45, da.z + k * 0.35), q = V3(al.x, 0.7, al.z + k * 0.3); return dura((k + 1) * 0.07).then(() => Promise.all([palla(p, q, c, { d: 0.6, r: 0.26, alto: 0.7 }), tira(M.kid || '👻', p, q, { d: 0.6, alto: 0.7, s: 0.5, c })])); })); break;
      case 'wave': case 'hypno': case 'bubble': for (let k = 1; k < 5; k++) { fx.onde.burst(V3(0, 0, 0).lerpVectors(da, al, k / 5), c, { from: 0.2 + k * 0.06, to: 0.65 + k * 0.16, height: 0.35, duration: 0.5, dir: verso }); await dura(0.06); } if (M.fx === 'hypno') segni.mostra('迷', c, b.x, b.y + 1.3, b.z + 0.5, 1.6, 0.9, 0.7); break;
      case 'shock': if (!n) { suona('crash'); trema(0.6); fx.onde.burst(terra(a), c, { from: 0.5, to: 6, height: 1, duration: 0.65 }); polvere(a, 34, { speed: 6.5, size: 1.2 }); arena.impatto(a.x, 0.4, c, 1.2); } await dura(0.24); break;
      case 'rain': suona('magic', 0.7); segni.mostra('雨', c, b.x, b.y + 2.7, b.z, 1.5, 1.3, 1); for (let k = 0; k < 9; k++) { fx.polvere.burst(V3(b.x + caso(-0.4, 0.4), b.y + 2.5, b.z), 0x4a5666, 2, { speed: 0.4, size: 1.3, ring: 0.4, duration: 0.9 }); fx.schegge.burst(V3(b.x + caso(-0.4, 0.4), b.y + 2.2, b.z + 0.1), 0x8fb8ff, 3, 0.25); await dura(0.05); } break;
      case 'vortex': suona('whoosh'); await palla(da, al, c, { d: 0.32 }); for (let k = 0; k < 14; k++) { const q = k * 0.9; fx.polvere.burst(V3(b.x + cos(q) * 0.7, b.y + 0.15 + k * 0.13, b.z + sin(q) * 0.7), c, 2, { speed: 0.8, size: 0.8, ring: 0.2, duration: 0.6 }); if (k % 5 === 0) fx.onde.burst(terra(b), c, { from: 0.4, to: 1.1, height: 1.8, duration: 0.5 }); await dura(0.022); } break;
      case 'drain': await palla(da, al, c); fx.lampi.burst(al, c, 1); await palla(al, punto(a), c, { d: 0.42, r: 0.3, alto: 0.4 }); a.aura = 0.6; fx.onde.burst(terra(a), c, { from: 0.4, to: 1.6, height: 1.8, duration: 0.6 }); break;
      case 'flash': suona('magic'); if (!n) { lampoDom.style.opacity = 0.6; dura(0.4, (k) => { lampoDom.style.opacity = 0.6 * (1 - k); }); fx.lampi.burst(da, 0xcfe6ff, 2); arena.impatto(da.x, da.y, 0xcfe6ff, 0.8); } await palla(da, al, c, { d: 0.22 }); break;
      case 'calm': suona('magic', 0.7); await palla(da, al, c, { d: 0.46, r: 0.34, alto: 0.6 }); fx.onde.burst(terra(b), c, { from: 0.3, to: 1.4, height: 1.6, duration: 0.7 }); break;
      case 'lightning': fulmine(da, al, c); suona('magic'); await dura(0.1); break;
      default: suona('magic', 0.8); await palla(da, al, c);
    }
  }

  // ------------------------------------------------------------- sipario
  /** Mette in fila i lottatori: la squadra di chi guarda vicina a sinistra, l'altra lontana a destra. In verticale la fila si gira verso il fondo. */
  function schiera(vicini, lontani) {
    const t = cam.aspect < 0.8 ? 1.12 : cam.aspect < 1.3 ? 0.75 : 0.5, ex = cos(t), ez = -sin(t), qx = sin(t), qz = cos(t);
    for (const [L, s] of [[vicini, -1], [lontani, 1]]) L.forEach((a, k) => { const w = (k - (L.length - 1) / 2) * (L.length > 3 ? 0.85 : 1.02), r = 1.45 + abs(w) * 0.25; a.x = s * ex * r + qx * w; a.z = lim(s * ez * r + qz * w, -3, 2.7); a.y = 0; });
    const medio = (L) => L.reduce((p, a) => [p[0] + a.x / L.length, p[1] + a.z / L.length], [0, 0]);
    for (const [L, M] of [[vicini, lontani], [lontani, vicini]]) { const [mx, mz] = M.length ? medio(M) : [0, 9]; for (const a of L) { guarda(a, mx, mz, true); a.casa = { x: a.x, z: a.z }; } }
  }
  const tutti = () => attori.filter((a) => a.visibile), larga = (altro = {}) => ({ chi: tutti, az: cam.aspect < 0.8 ? -0.12 : 0, el: cam.aspect < 0.8 ? 0.22 : 0.12, bordo: 0.62, ...altro });
  /** Apre il sipario: scarica quel che manca e prepara gli attori. Falso se chi guarda ha già saltato. */
  async function apriScena(spec, lista) {
    if (document.hidden) return false; // telefono in tasca: in rete la partita non deve aspettare
    viva = true; salto = false; vel = spec.speed || 1; radiceDom.hidden = false; document.body.classList.add('arena-open'); $('.sf-tempo').innerHTML = spec.controls || ''; lampoDom.style.opacity = 0; grido.className = 'sm-grido'; carta.className = 'sm-carta'; colonne.forEach((c) => c.replaceChildren()); adatta();
    const ks = chiavi(lista), saltato = new Promise((ok) => { avvisaSalto = ok; }), barra = $('.sf-carico em'); let n = 0; barra.style.transform = 'scaleX(.05)';
    const attesa = setTimeout(() => { carico.hidden = false; }, arena ? 900 : 0), avanti = () => { barra.style.transform = `scaleX(${++n / (ks.length + 1)})`; };
    const lavoro = (async () => { await luogo(spec.terrain); avanti(); if (spec.move && temi.prepara([spec.move])) daScaldare = true; const pronti = await Promise.all(ks.map((k) => prendi(k).then((l) => { l.preso = true; avanti(); return l; }))); if (daScaldare) { daScaldare = false; await pipeline.compila(); } return pronti; })();
    let L; try { L = await Promise.race([lavoro, saltato.then(() => null)]); } finally { clearTimeout(attesa); carico.hidden = true; }
    if (!L) { lavoro.then((ls) => ls.forEach((l) => { if (!attori.some((a) => a.l === l)) l.preso = false; })).catch(() => {}); return false; }
    sgombera(); lista.forEach((d, i) => recluta(d, L[i], spec.viewer == null || spec.viewer < 0 ? d === spec.attacker || d.ally || d.owner === 0 : d.owner === spec.viewer)); sfoltisci();
    bagliore = colpoVisivo = scossa = fermo = lento = zoom = 0; scia = null; radiceDom.classList.add('su'); ultimo = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(giro); return true;
  }
  async function chiudiScena() {
    radiceDom.classList.remove('su'); if (!salto) await new Promise((ok) => setTimeout(ok, 160)); viva = false; cancelAnimationFrame(raf); for (const c of [...compiti]) c.ok(); compiti.clear(); sgombera(); radiceDom.hidden = true; document.body.classList.remove('arena-open');
  }

  // ------------------------------------------------------------- l'azione di una carta
  async function scenaAzione(spec) {
    const M = MOVES[spec.move] ?? MOVES.Attacco, base = spec.move === 'Attacco' || M.anim === 'basic', bersagli = spec.targets.slice(0, 5), S = spec.flags ?? {};
    if (!await apriScena(spec, [spec.attacker, ...(spec.partner ? [spec.partner] : []), ...bersagli])) return;
    if (spec.finisher) vel *= 0.8;
    const A = attori[0], B = spec.partner ? attori[1] : null, T = attori.slice(B ? 2 : 1, (B ? 2 : 1) + bersagli.length); T.forEach((a, k) => { a.out = bersagli[k].out; a.amico = bersagli[k].ally; });
    if (B && spec.fusion) return scenaFusione(A, B, spec);
    const io = B ? [A, B] : [A], chi = T.length ? T : []; let V = io.filter((a) => a.mio).concat(chi.filter((a) => a.mio)), W = io.filter((a) => !a.mio).concat(chi.filter((a) => !a.mio)); if (!V.length || !W.length) { V = io; W = chi; }
    schiera(V, W); const forma = base && A.d.weapon ? uno(FIGURE_ARMI[A.d.weapon] ?? FIGURE_ARMI.jian) : null, kung = forma?.[2] ?? scegliMossa(A, M, spec, base), tinta = quieta(M.c ?? '#ffb347');
    if (S.confused) return scenaConfusa(A, spec);
    if (S.leva && base && T[0]?.out?.dmg && !spec.self?.dmg) await scenaLeva(A, T[0], spec);
    else if (B) await scenaCoppia(A, B, T, M, spec, tinta);
    else {
      const titolo = base ? (forma?.[0] ?? MOSSE[kung].nome) : spec.label || spec.move, cinese = forma?.[1] ?? MOSSE[kung].cinese, vicino = VICINE.includes(M.anim) && T.length, lontano = LONTANE.includes(M.anim) && T.length;
      if (!base) await carica(A, M, spec, tinta, titolo, cinese); else { inquadra(larga({ presa: 6 })); nomeMossa(A, titolo, A.d.name, cinese, A.tinta); await dura(0.22); }
      if (vicino) await scenaVicina(A, T, M, kung, tinta, spec);
      else if (lontano) await scenaLontana(A, T, M, kung, tinta, spec);
      else await scenaSuDiSe(A, T, M, kung, tinta, spec);
    }
    if (spec.self && (spec.self.dmg || spec.self.ko)) { // contrattacco, o danni che tornano indietro
      const nemico = T.find((a) => !a.amico && a.f.stato !== 'steso'); if (S.counter && nemico) { guarda(nemico, A.x, A.z); esegui(nemico, 'jab3', { ritmo: 1.4 }); await dura(0.1); await palla(punto(nemico, 1.3, 0.4), punto(A), ORO, { d: 0.28 }); }
      await reagisci(A, spec.self, S.counter ? nemico : null, 0xeadbc0);
    }
    if (spec.finisher) await finale(A); await dura(0.35);
  }
  /** I bianchi pieni abbagliano: si abbassano un poco. */
  const quieta = (c) => { const t = new THREE.Color(c), l = (t.r + t.g + t.b) / 3; return (l > 0.7 ? t.multiply(new THREE.Color(0.42, 0.55, 0.72)) : t).getHex(); };
  /** Ne pesca una a caso: prima di rivederne una si vedono tutte. */
  const mazzo = [], mazzoLeve = [], pesca = (m, tutte) => { if (!m.length) m.push(...tutte); return m.splice(floor(random() * m.length), 1)[0]; };
  function scegliMossa(a, M, spec, base) {
    if (base) return pesca(mazzo, FIGURE); // stile Chen
    const k = DALLA_CARTA[spec.move]; if (k && !(VICINE.includes(M.anim) && !MOSSE[k].colpi.length)) return k;
    return uno(GESTI[M.anim] ?? GESTI.powerup);
  }
  /** Primo piano di chi sta per usare una mossa speciale: raccoglie l'energia, l'ideogramma si accende alle spalle. */
  async function carica(a, M, spec, tinta, titolo, cinese) {
    const altri = attori.filter((b) => b !== a), giro0 = a.meta, dir = a.f.dir; altri.forEach((b) => { b.visibile = false; }); a.giro = a.meta = dir * 0.62;
    inquadra({ chi: () => [a], az: dir * 0.18, el: 0.02, ...(temi.ha(spec.move) ? { giu: 0, su: 2.45, bordo: 0.95, libero: 0.86 } : { giu: 0.75, su: 1.95, bordo: 0.75, libero: 0.66 }), gira: dir * -0.12, minimo: 3 }); temi.inizia(spec.move, a); a.colore = tinta; a.aura = 0.9; a.luce = tinta; suona('buff', 0.8); nomeMossa(a, titolo, a.d.name, cinese, tinta);
    segni.mostra(cinese[0], tinta, a.x - dir * 0.35, a.y + 1.6, a.z - 0.9, 1.9, 1.2, 0.9); fx.onde.burst(terra(a), tinta, { from: 0.4, to: 1.6, height: 2.4, duration: 0.8 }); if (spec.flags?.formula) dura(0.25).then(() => urla(String(spec.flags.formula).split(' ').slice(0, 5).join(' ') + '!', 'piccolo oro'));
    a.f.stato = 'mossa'; a.f.mossa = 'addestramento'; a.presi++; await dura(temi.ha(spec.move) ? 1.05 : 0.72, (k) => { a.f.t = 4 + k * 26; a.acceso = 0.1 + 0.14 * sin(k * 26) ** 2; }, piena);
    a.acceso = 0; a.aura = 0.5; altri.forEach((b) => { b.visibile = true; }); a.giro = a.meta = giro0; libero(a); inquadra(larga({ presa: 6 }));
  }
  async function scenaVicina(a, T, M, kung, tinta, spec) {
    const b = T[0], S = spec.flags ?? {}, m = MOSSE[kung], primo = m.colpi[0], braccio = a.arma ? (a.arma[0].lunga ? 0.75 : 0.4) : 0, L = hypot(b.x - a.x, b.z - a.z), ux = (b.x - a.x) / L, uz = (b.z - a.z) / L, arrivo = L - (abs(primo.x) + 0.32 + braccio), via = max(0, arrivo - 0.85);
    guarda(a, b.x, b.z); inquadra(larga({ chi: () => [a, ...T], presa: 7 }), false); const x0 = a.casa.x, z0 = a.casa.z; temi.lancia(spec.move, a, b); await va(a, x0 + ux * via, z0 + uz * via, 8.5); let attesa = Promise.resolve(); if (spec.finisher) { lento = 0.5; }
    await esegui(a, kung, { ritmo: spec.finisher ? 0.9 : 1.1, tinta, su: b, coda: 0.45, prima: (k) => { const q = via + (arrivo - via) * morbida(min(1, k * 1.1)); a.x = x0 + ux * q; a.z = z0 + uz * q; }, colpo: (n, ultimo) => {
      if (!ultimo) { if (b.out?.dmg) { b.f.stato = 'colpito'; b.f.tipo = 'basso'; b.f.t = 0; b.f.stordito = 14; b.colpi++; b.lampo = 0.6; botta(punto(b, 1.1), tinta, 0.4); } return; }
      if (S.prodigy) { window.Sound?.prodigy?.(); urla('Prodigio!', 'piccolo oro'); for (let k = 0; k < 5; k++) tira('🎵', punto(b, 1.2), V3(b.x + caso(-1.2, 1.2), 2.4 + random(), b.z + 0.3), { d: 0.8, s: 0.35 }); }
      if (M.fx === 'steam') fx.polvere.burst(punto(b, 0.6), 0xdfeee6, 26, { speed: 2, size: 1.6, duration: 1.1 }); if (M.fx === 'fire') { fx.schegge.burst(punto(b), 0xff6a1f, 34, 1.4); arena.impatto(b.x, 1.2, 0xff5a1f, 1.6); } if (M.fx === 'flash') { lampoDom.style.opacity = 0.8; dura(0.35, (k) => { lampoDom.style.opacity = 0.8 * (1 - k); }); } if (M.fx === 'shock') { fx.onde.burst(terra(b), tinta, { from: 0.4, to: 3.6, height: 0.9, duration: 0.55 }); trema(0.6); }
      if (!temi.ha(spec.move)) if (M.e && !['burst'].includes(M.fx) || M.e && spec.move !== 'Attacco') tira(M.e, punto(b, 1.5), V3(b.x + ux * 0.4, b.y + 2.6, b.z), { d: 0.7, alto: 0.2, s: 0.45, c: tinta });
      if (spec.finisher) { lento = 0.7; zoom = 1; } attesa = Promise.all(T.map((t, k) => dura(k * 0.08).then(() => { temi.colpito(spec.move, t); return reagisci(t, t.out, a, tinta); }))); temi.dopo(spec.move, a);
    } });
    inquadra(larga({ presa: 4 }), false); await Promise.all([attesa, dura(0.1).then(() => balza(a, x0, z0)), temi.ha(spec.move) && dura(0.85)]); temi.finisci(a); a.aura = 0;
  }
  /** Leva dello stile Chen, come in Smash: i due vanno al centro da soli, la ripresa stacca a ogni passaggio e la camera gira intorno. */
  async function scenaLeva(a, b, spec) {
    const nome = pesca(mazzoLeve, LEVE), m = MOSSE[nome], { crac, lui, gira, onda } = m.leva, h = m.colpi[0], L = hypot(b.x - a.x, b.z - a.z), via = max(0, L - 0.9), dir = a.f.dir;
    guarda(a, b.x, b.z); inquadra(larga({ chi: () => [a, b], presa: 7 }), false); await va(a, a.x + (b.x - a.x) / L * via, a.z + (b.z - a.z) / L * via, 8.5);
    attori.forEach((c) => { c.visibile = c === a || c === b; }); a.x = -0.39 * dir; a.z = b.z = 0; b.f.dir = -dir; b.giu = true; for (const [c, s] of [[a, 'leva'], [b, 'levato']]) { c.giro = c.meta = c.f.dir * PI / 2; c.f.stato = s; c.f.mossa = nome; c.f.t = 0; }
    b.x = a.x + lui[0][1] * dir; presa = { a, b, nome }; a.su = a.arma ? null : b; riprende({ nome, dir, x: a.x, y: 0, t: 0, n: -1 });
    nomeMossa(a, m.nome, a.d.name, m.cinese, ORO); suona('event'); suona('whoosh'); lampo(0.35); vibra(30); const fatti = new Set();
    await dura(h.da / 60, (k) => {
      const t = k * h.da; let j = 1; while (j < lui.length - 1 && lui[j][0] < t) j++; const [t0, x0, y0] = lui[j - 1], [t1, x1, y1] = lui[j], q = lim((t - t0) / (t1 - t0), 0, 1);
      a.f.t = b.f.t = cine.t = t; b.x = a.x + (x0 + (x1 - x0) * q) * dir; b.y = y0 + (y1 - y0) * q;
      for (const [q] of crac) if (t >= q && !fatti.has(q)) { // l'articolazione cede: lampo bianco, schegge d'oro e il secondo ideogramma
        fatti.add(q); const p = b.l.ossa[dir < 0 ? 'manoR' : 'manoL'].getWorldPosition(V3(0, 0, 0)); p.z += 0.12; b.lampo = 0.7; fuoco.copy(p); colpoVisivo = 0.7; trema(0.35); lento = 0.16; suona('crac'); suona('hit', 0.8); vibra(25);
        fx.lampi.burst(p, 0xffffff, 1.5); fx.schegge.burst(p, ORO, 26, 0.8); fx.onde.burst(p, ORO, { from: 0.05, to: 0.8, height: 0.5, duration: 0.4, dir: { x: dir, y: 0.2, z: 0.3 } }); segni.mostra(m.cinese[1], ORO, a.x + dir * 0.4, 1.5, -1.1, 2, 0.9, 0.8);
      }
    }, piena);
    presa = null; b.y = 0; libero(b); if (gira) a.f.dir = -dir; a.f.stato = 'mossa'; a.presi++; a.f.t = h.a + 1;
    for (const c of [a, b]) { c.giro = c.meta = c.f.dir * 1.25; c.anim.passo(c.f, 1); } // stacco netto: i giri fatti in aria non si srotolano
    lampo(0.5); segni.mostra(m.cinese.at(-1), a.tinta, b.x, 1.6, -1.2, 2.6, 1, 0.9); if (onda) { fx.onde.burst(terra(b), a.tinta, { from: 0.4, to: 3.6, height: 0.9, duration: 0.55 }); polvere(b, 24, { speed: 5, size: 1.1 }); suona('crash', 0.7); } lento = spec.finisher ? 0.7 : 0.3;
    await Promise.all([reagisci(b, b.out, a, a.tinta), dura((m.dura - h.a - 1) / 60, (k) => { a.f.t = h.a + 1 + (m.dura - h.a - 1) * k; }, piena), dura(0.55).then(() => { riprende(null); inquadra(larga({ bordo: 1.25 })); })]); libero(a);
  }
  async function scenaLontana(a, T, M, kung, tinta, spec) {
    const mx = T.reduce((s, t) => s + t.x / T.length, 0), mz = T.reduce((s, t) => s + t.z / T.length, 0); guarda(a, mx, mz); if (M.fx === 'bubble' && !spec.flags?.formula && M.t && !temi.ha(spec.move)) urla(M.t, 'piccolo'); let attesa = null; if (M.anim === 'dance') { const g0 = a.meta; dura(0.45, (k) => { a.giro = a.meta = g0 + k * PI * 2; }); }
    const via = () => { attesa ??= Promise.all(T.map((t, k) => (temi.volo(spec.move) ? dura(k * 0.09).then(() => { suona('whoosh', 0.7); return dura(temi.lancia(spec.move, a, t)); }) : lancia(a, t, temi.ha(spec.move) ? { ...M, e: '' } : M, k)).then(() => { temi.colpito(spec.move, t); if (!k) temi.dopo(spec.move, a); if (spec.finisher) { lento = 0.6; zoom = 1; } if (t.out && !t.out.dmg && !t.out.ko) fx.lampi.burst(punto(t), tinta, 1); return reagisci(t, t.out, a, tinta); }))); };
    if (MOSSE[kung].colpi.length) await esegui(a, kung, { ritmo: 1.15, tinta, colpo: (n) => { if (!n) via(); }, coda: 0.7 }); else { a.f.stato = 'mossa'; a.f.mossa = radice(kung); a.presi++; await dura(0.3, (k) => { a.f.t = k * 40; }, piena); via(); await dura(0.3, (k) => { a.f.t = 40 + k * 16; }, piena); }
    via(); libero(a); await Promise.all([attesa, temi.ha(spec.move) && dura(1.05)]); temi.finisci(a); a.aura = 0;
  }
  async function scenaSuDiSe(a, T, M, kung, tinta, spec) {
    a.colore = tinta; a.aura = 1; inquadra({ chi: () => [a], az: a.f.dir * 0.1, el: 0.06, su: 2.45, bordo: 1, libero: 0.84, minimo: 4.2, gira: a.f.dir * 0.1 }); a.giro = a.meta = a.f.dir * 0.55; attori.forEach((b) => { b.visibile = b === a; });
    if (M.anim === 'vanish' || spec.move.startsWith('Fuga')) { suona('whoosh'); a.f.stato = 'mossa'; a.f.mossa = 'drago'; a.presi++; for (let k = 0; k < 4; k++) fx.polvere.burst(V3(a.x + caso(-0.3, 0.3), 0.3 + k * 0.4, a.z), 0xb8b4ae, 18, { speed: 1.5, size: 2, ring: 0.5, duration: 1.3 }); await dura(0.22, (k) => { a.f.t = k * 9; }); a.visibile = false; suona('magic', 0.6); fx.onde.burst(terra(a), tinta, { from: 0.4, to: 1.8, height: 1.2, duration: 0.5 }); a.aura = 0; await dura(temi.ha(spec.move) ? 1.15 : 0.7); return; }
    const m = MOSSE[kung], picco = m.potenzia ?? m.dona?.[0] ?? m.colpi[0]?.da ?? 24; a.f.stato = 'mossa'; a.f.mossa = radice(kung); a.presi++; suona(M.anim === 'meditate' ? 'heal' : 'buff'); await dura(picco / 60 / 1.15, (k) => { a.f.t = picco * k; a.luce = tinta; a.acceso = 0.25 * k; }, piena);
    fuoco.copy(punto(a)); lampo(0.5); trema(0.5); arena.impatto(a.x, 1, tinta, 1.2); suona(['sumo', 'stomp'].includes(M.anim) ? 'crash' : 'magic'); fx.onde.burst(terra(a), tinta, { from: 0.4, to: 3.2, height: 0.8, duration: 0.6 }); fx.onde.burst(terra(a), 0xffffff, { from: 0.3, to: 1.1, height: 5, duration: 0.7 }); fx.schegge.burst(punto(a, 1), tinta, 34, 1.2); polvere(a, 20, { speed: 4, size: 1 });
    if (['metal', 'marble'].includes(M.fx)) { a.luce = M.fx === 'metal' ? 0xbfd4e8 : 0xf4f0e8; a.acceso = 0.75; a.scudo = 1; suona('shield'); } if (M.fx === 'lightning') for (let k = 0; k < 5; k++) { fulmine(punto(a, 1), V3(a.x + caso(-1.3, 1.3), 2.6, a.z + caso(-0.6, 0.6)), tinta); }
    if (M.e && !temi.ha(spec.move)) tira(M.e, punto(a, 1.75, 0.35), punto(a, 2.35, 0.35), { d: 0.8, alto: 0, s: 0.4, c: tinta }); await Promise.all([dura(temi.ha(spec.move) ? 0.8 : 0.55, (k) => { a.f.t = picco + (m.dura - picco) * k * 0.8; }, piena), spec.self && (spec.self.heal || spec.self.buff) && !spec.self.dmg ? reagisci(a, spec.self, null, tinta) : null]); a.acceso = M.fx === 'metal' || M.fx === 'marble' ? 0.3 : 0; libero(a);
    if (T.length) { attori.forEach((b) => { b.visibile = true; }); inquadra(larga()); a.giro = a.meta = Math.atan2(T[0].x - a.x, T[0].z - a.z); await Promise.all(T.map((t, k) => (temi.volo(spec.move) ? dura(temi.lancia(spec.move, a, t)) : lancia(a, t, { ...M, fx: 'calm' }, k)).then(() => { temi.colpito(spec.move, t); return reagisci(t, t.out, a, tinta); }))); } a.aura = 0;
  }
  async function scenaConfusa(a, spec) {
    inquadra({ chi: () => [a], az: a.f.dir * 0.15, el: 0.08, bordo: 0.9, libero: 0.72, minimo: 4 }); a.giro = a.meta = a.f.dir * 0.6; suona('stun'); urla('Confusione!', 'piccolo'); segni.mostra('亂', 0xb48cff, a.x, 2.25, a.z - 0.2, 1.2, 1.4, 1); a.f.stato = 'stordito'; await dura(0.7);
    await esegui(a, 'jab1', { ritmo: 0.9, coda: 0.2 }); await reagisci(a, spec.self, null, 0xb48cff); await dura(0.3);
  }
  /** Tecnica di coppia: i due uniscono il Qi in una sfera sopra le teste e la scagliano insieme. */
  async function scenaCoppia(A, B, T, M, spec, tinta) {
    const due = [A, B], segno = SEGNO_COPPIA[spec.move] ?? '雙', ricorda = due.map((a) => a.meta), altri = T.filter((t) => !due.includes(t)); altri.forEach((t) => { t.visibile = false; });
    const cx = (A.x + B.x) / 2, cz = (A.z + B.z) / 2, dir = A.f.dir; due.forEach((a, k) => { a.x0 = a.x; a.z0 = a.z; a.x = cx + (k ? 0.72 : -0.72); a.z = cz; a.giro = a.meta = (k ? -1 : 1) * 0.55; a.f.dir = k ? -1 : 1; impugna(a); a.colore = tinta; a.aura = 1; a.luce = tinta; });
    inquadra({ chi: () => due, az: 0, el: 0, giu: 0.2, su: 3.1, bordo: 0.55, libero: 0.82, gira: 0.08 }); nomeMossa(A, spec.label || spec.move, `${A.d.name} + ${B.d.name}`, segno, tinta); suona('buff');
    due.forEach((a) => { a.f.stato = 'mossa'; a.f.mossa = 'addestramento'; a.presi++; fx.onde.burst(terra(a), tinta, { from: 0.3, to: 1.7, height: 2.6, duration: 0.8 }); }); const g = palle[5], c = V3(cx, 2.75, cz); g.visible = true;
    await dura(1, (k) => { due.forEach((a) => { a.f.t = 4 + k * 38; a.acceso = 0.12 + 0.12 * sin(k * 30) ** 2; }); g.userData.set({ x: c.x, y: c.y, z: c.z, vx: dir, vz: 0, radius: 0.2 + k * 0.6 }, tinta, tempo); if (random() < 0.3) fulmine(punto(uno(due), 1.4), c, tinta); trema(k * 0.3); }, piena);
    segni.mostra(segno, tinta, cx, 2.75, cz + 0.6, 1.6, 0.9, 1); lampo(0.5); suona('magic'); await dura(0.2); altri.forEach((t) => { t.visibile = true; }); due.forEach((a, k) => { a.x = a.x0; a.z = a.z0; a.acceso = 0; a.giro = a.meta = ricorda[k]; a.f.dir = sin(a.meta) >= 0 ? 1 : -1; impugna(a); libero(a); }); const da = V3((A.x + B.x) / 2, 2.5, (A.z + B.z) / 2); g.userData.set({ ...da, x: da.x, y: da.y, z: da.z, vx: dir, vz: 0, radius: 0.85 }, tinta, tempo); inquadra(larga({ su: 2.7 }));
    const nemici = T.filter((t) => !t.amico), meta = nemici.length ? V3(nemici.reduce((s, t) => s + t.x / nemici.length, 0), 1, nemici.reduce((s, t) => s + t.z / nemici.length, 0)) : V3((A.x + B.x) / 2, 0.2, (A.z + B.z) / 2);
    esegui(B, 'jab3', { ritmo: 0.8 }); let botto = null; await esegui(A, 'jab3', { ritmo: 0.8, coda: 0.2, colpo: (n) => { if (!n) { suona('whoosh'); botto = dura(0.34, (k) => { vv.lerpVectors(da, meta, k); g.userData.set({ x: vv.x, y: vv.y, z: vv.z, vx: meta.x - da.x, vz: meta.z - da.z, radius: 0.85 }, tinta, tempo); fx.schegge.burst(g.position, tinta, 2, 0.6); }, (k) => k * k); } } }); await botto; g.visible = false;
    if (spec.finisher) { lento = 0.8; } fuoco.copy(meta); lampoDom.style.opacity = 0.7; dura(0.4, (k) => { lampoDom.style.opacity = 0.7 * (1 - k); }); suona('crash'); suona('bighit'); trema(1.1); lampo(0.9); arena.impatto(meta.x, 1, tinta, 1.8); vibra([60, 40, 120]); segni.mostra(segno, tinta, meta.x, 2.7, meta.z - 0.9, 2.2, 0.8, 0.8);
    for (const [a, b, h] of [[0.5, 5, 1.2], [0.4, 2.6, 5], [0.3, 1.3, 9]]) fx.onde.burst(V3(meta.x, 0.02, meta.z), a === 0.4 ? 0xffffff : tinta, { from: a, to: b, height: h, duration: 0.8 }); fx.schegge.burst(meta, tinta, 60, 2); fx.polvere.burst(V3(meta.x, 0, meta.z), arena.polvere, 44, { speed: 7, size: 1.5 });
    temi.colpito(spec.move, { l: { gruppo: { position: V3(meta.x, 0, meta.z), rotation: { y: 1 }, visible: true } } }, 1.5);
    libero(A); await Promise.all([...T.map((t) => reagisci(t, t.out, A, tinta)), spec.partner.out && reagisci(B, spec.partner.out, null, tinta), spec.self && !spec.self.dmg && reagisci(A, spec.self, null, tinta), temi.ha(spec.move) && dura(1.4)]); A.aura = B.aura = 0;
  }
  /** Fusione: il ballo a specchio, gli indici che si toccano, il lampo, e al loro posto una persona sola. */
  async function scenaFusione(A, B, spec) {
    // chi nasce dalla fusione arriva mentre i due ballano: nessuna schermata di attesa prima
    let nato, fatto = false; prendi(chiavi([spec.fusion])[0]).then((l) => { nato = l; }, (e) => console.warn('sfida: fusione', e)).finally(() => { fatto = true; });
    const due = [A, B], metti = (k) => { A.x = -k; B.x = k; }; metti(1.6); due.forEach((a, k) => { a.z = 0.4; a.f.dir = k ? -1 : 1; a.giro = a.meta = 0; a.colore = a.tinta; });
    inquadra({ chi: () => due, bordo: 1.15, el: 0.04, libero: 0.78 }); nomeMossa(A, 'Fusione', `${A.d.name} + ${B.d.name}`, '合體', ORO); const [fuori, sopra, tocco] = POSE.FUSIONE, passo = async (x, d) => { const x0 = B.x; await dura(d, (k) => metti(x0 + (x - x0) * k)); };
    await dura(0.35); urla('Fu…', 'piccolo oro'); suona('whoosh'); due.forEach((a) => { a.forza = fuori; a.aura = 0.4; }); await dura(0.3); for (const x of [1.4, 1.2, 1]) { suona('tap', 0.6); await passo(x, 0.17); await dura(0.05); }
    urla('…sio…', 'piccolo oro'); suona('whoosh'); due.forEach((a) => { a.forza = sopra; a.aura = 0.7; }); await dura(0.5); urla('…ne!', 'piccolo oro'); suona('whoosh'); due.forEach((a) => { a.forza = tocco; a.aura = 1; }); inquadra({ chi: () => due, bordo: 0.1, giu: 0.9, su: 1.9, minimo: 2.8, presa: 4 }, false); await dura(0.32);
    // si avvicinano finché gli indici si toccano davvero
    const dita = (a, s) => { a.l.gruppo.updateMatrixWorld(true); return a.l.ossa['mano' + s].localToWorld(V3(0, 0.19, 0)); }; let p = dita(A, 'L'), q = dita(B, 'R'); await passo(max(0.35, B.x - (q.x - p.x) / 2), 0.35); p = dita(A, 'L'); q = dita(B, 'R'); const m = p.clone().add(q).multiplyScalar(0.5);
    fuoco.copy(m); suona('event'); vibra([60, 40, 120]); fx.lampi.burst(m, ORO, 2.5); const g = palle[5]; g.visible = true; await dura(0.7, (k) => { g.userData.set({ x: m.x, y: m.y, z: m.z, vx: 0, vz: 1, radius: 0.1 + k * k * 2.2 }, ORO, tempo); trema(k * 0.7); bagliore = max(bagliore, k); lampoDom.style.opacity = k ** 3; if (random() < 0.4) fulmine(m, V3(m.x + caso(-1.4, 1.4), m.y + caso(-0.8, 1), m.z), ORO); }, piena);
    while (!fatto && !salto) await dura(0.1, () => { lampoDom.style.opacity = 1; }); // rete lenta: il lampo resta acceso finché non arriva
    if (!nato) { lampoDom.style.opacity = 0; return; } const C = recluta(spec.fusion, nato, A.mio);
    g.visible = false; due.forEach((a) => { a.visibile = false; }); C.x = 0; C.z = 0.4; C.f.dir = 1; C.giro = C.meta = 0.35; impugna(C); C.colore = ORO; C.aura = 1; inquadra({ chi: () => [C], az: 0.1, el: 0.02, bordo: 0.8, libero: 0.7, minimo: 3.6, gira: -0.15 }); carta.style.setProperty('--c', esa(ORO)); carta.innerHTML = `<span class="sm-tratto"></span><b>${lettere(pulito(spec.fusion.name))}</b><small>Fusione!</small>`; carta.className = 'sm-carta su';
    suona('bighit'); trema(1); segni.mostra('合', ORO, 0, 1.6, -0.7, 2.6, 1.8, 1); for (const [b, h] of [[2, 6], [4.5, 1]]) fx.onde.burst(terra(C), ORO, { from: 0.4, to: b, height: h, duration: 0.9 }); fx.schegge.burst(punto(C), ORO, 60, 1.8); C.f.stato = 'mossa'; C.f.mossa = 'addestramento'; C.presi++; dura(0.5, (k) => { lampoDom.style.opacity = 1 - k; }); await dura(0.9, (k) => { C.f.t = 6 + k * 42; }, piena); libero(C); await dura(0.6);
  }
  /** Colpo finale: il vincitore saluta e la camera gli gira attorno. */
  async function finale(a) {
    urla('K.O. finale!'); suona('combatti'); vibra([60, 40, 120]); attori.forEach((b) => { if (b !== a && b.f.stato !== 'steso') b.visibile = false; }); a.y = 0; libero(a); a.meta = a.giro = 0.25; a.f.dir = 1; a.aura = 0.8; a.forza = 'vittoria'; inquadra({ chi: () => [a], az: 0.6, el: 0.05, bordo: 0.7, libero: 0.72, minimo: 3.4, gira: -0.45 }); vel = max(vel, 1); lento = 0;
    for (let k = 0; k < 3; k++) dura(k * 0.25).then(() => fx.schegge.burst(V3(a.x + caso(-0.7, 0.7), 2 + random(), a.z), [ORO, a.tinta, 0xffffff][k], 26, 1.4)); await dura(2.2, (k, r) => { a.f.tScena = r * 2.2; }, piena);
  }

  // ------------------------------------------------------------- ingressi a inizio sfida
  async function scenaIngressi(spec) {
    if (!await apriScena(spec, spec.fighters.slice(0, POSTI))) return; const v = spec.viewer >= 0 ? spec.viewer : 0, miei = attori.filter((a) => a.d.owner === v), loro = attori.filter((a) => a.d.owner !== v); let n = 0;
    attori.forEach((a) => { a.visibile = false; a.mio = a.d.owner === v; });
    for (const a of [...loro, ...miei]) {
      const id = volto(a.d.card), E = ENTRATE[id], dir = a.mio ? 1 : -1, PASSO = E.colpo + (['L', 'M'].includes(a.d.rank) ? 1.2 : 0.85); let saluto = null, scritto = false; if (salto) break;
      attori.forEach((b) => { b.visibile = b === a; }); a.x = a.y = a.z = 0; a.f = finto(dir); a.giro = a.meta = dir * 0.95; a.senzaTappeto = true; impugna(a); entrate.inizia(id, dir); carta.className = 'sm-carta'; const st = max(1, 0.8 / cam.aspect) * 0.94;
      ripresa = { chi: () => [{ x: 0, y: 0, z: 0 }], az: dir * 0.18, el: 0.03, giu: 0, su: 2.1, bordo: 0.75, presa: 7, libero: 0.72 / st, minimo: 5 }; ripresa.minimo = 5.2; calcola(); occhio.copy(vai); mira.copy(vMira);
      await dura(PASSO, (_, r) => {
        const t = r * PASSO; tEntrata = t; const s = entrate.stato(id, t, dir); if (s) { a.f = Object.assign(finto(dir), s); a.x = s.x; a.y = s.y; } else { a.x = a.y = 0; saluto ??= t; a.forza = 'saluto'; a.f = finto(dir); a.f.tScena = t - saluto; a.meta = dir * 0.4; }
        if (t >= E.colpo && !scritto) { scritto = true; a.colore = a.tinta; a.aura = 0.85; carta.className = 'sm-carta'; void carta.offsetWidth; carta.style.setProperty('--c', esa(a.tinta)); carta.innerHTML = `<span class="sm-tratto"></span><b>${lettere(pulito(a.d.name))}</b><small>${pulito(a.d.title || '')}</small>`; carta.className = `sm-carta su g${a.mio ? 0 : 1}`; Object.assign(ripresa, { giu: 0.55, su: 2, bordo: 0.55, minimo: 3 }); }
        a.aura = max(0, a.aura - 0.006);
      }, piena); a.forza = null; a.senzaTappeto = false; a.aura = 0; a.colore = null; n++;
    }
    tEntrata = null; entrate.ferma(); carta.className = 'sm-carta'; attori.forEach((a) => { a.visibile = true; a.f = finto(1); }); schiera(miei, loro); inquadra(larga({ presa: 3 })); occhio.z += 2.5; urla('Combattete!'); suona('combatti'); lampo(0.4); await dura(1.15);
  }

  const recita = (f) => async (spec) => { try { await f(spec); } catch (e) { console.error('sfida:', e); if (!attori.length) throw e; } finally { await chiudiScena(); } };
  return {
    intro: recita(scenaIngressi), play: recita(scenaAzione), skip: saltaTutto, setSpeed: (k) => { vel = k; }, get rotta() { return rotta; },
    /** Scarica in anticipo arena e lottatori della partita, uno alla volta e senza fretta. */
    async preload(carte, terreno) { try { await luogo(terreno); for (const k of chiavi(carte.map((card) => ({ card }))).slice(0, MASSIMO)) await prendi(k); } catch (e) { console.warn('sfida: scarico', e); } },
    libera() { saltaTutto(); document.removeEventListener('visibilitychange', nascosta); viva = false; cancelAnimationFrame(raf); sgombera(); for (const l of modelli.values()) liberaLottatore(l); modelli.clear(); entrate.libera(); temi.libera(); arena?.libera(); for (const t of immagini.values()) t.dispose(); pipeline.composer.passes.forEach((p) => p.dispose?.()); pipeline.composer.dispose(); scena.traverse((o) => { o.geometry?.dispose(); for (const m of [o.material ?? []].flat()) m.dispose(); }); renderer.dispose(); renderer.forceContextLoss(); radiceDom.remove(); },
    prova: { vai: (s) => { for (let k = 0; k < s * 60; k++) fotogramma(1 / 60); }, async lento(s) { for (let k = 0; k < s * 60; k++) { fotogramma(1 / 60); await null; await null; await null; await null; } }, ferma: () => { cancelAnimationFrame(raf); }, get attori() { return attori; }, cam, pipeline, renderer, get ripresa() { return ripresa; } },
  };
}
