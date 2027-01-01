// Entrate in campo: ogni lottatore arriva a modo suo al centro dell'arena, con il suo colore e il suo ideogramma,
// poi saluta. Qui ci sono tempi, oggetti che si spaccano e segni luminosi; pose e camera restano a gioco.js.
import * as THREE from '../vendor/three180.js';
import { createAura } from './motore/fx.js';
import { NOISE } from './motore/arena-shaders.js';
import { ALTRI } from './schede.js';

const { min, max, sin, PI, random } = Math, ss = THREE.MathUtils.smoothstep;
const caso = (a, b) => a + random() * (b - a);

/** colpo = secondi all'impatto, segno = ideogramma alle spalle. moto(t) dà posizione e stato finto da dare in pasto alle pose. */
export const ENTRATE = {
  samuele: { colore: 0xffa52e, segno: '石', colpo: 0.72, moto: (t) => (t < 0.72 ? { x: 0, y: 6.4 * (1 - (t / 0.72) ** 2), stato: 'schivata', tipo: 'aria', t: (t / 0.72) * 26, terra: false } : t < 0.98 ? { stato: 'atterraggio', t: 9 } : null) },
  chen: { colore: 0xff4a3a, segno: '陳', colpo: 1.0, moto: (t) => (t < 1 ? { x: -1.9 * (1 - t), vx: 1.9 } : null) },
  elia: { colore: 0x6fb3e6, segno: '準', colpo: 0.72, oggetto: 'tegole', moto: (t) => (t < 0.5 ? {} : t < 1.02 ? { stato: 'mossa', mossa: 'ago', t: min((t - 0.5) * 60, 21) } : null) },
  andrea: { colore: 0xd4ae62, segno: '靜', colpo: 1.1, moto: (t) => (t < 1.1 ? { y: 1.9 * (1 - ss(t, 0, 1.1)), stato: 'mossa', mossa: 'calma', t: 25 } : null) },
  strahinja: { colore: 0x4a86ff, segno: '旋', colpo: 0.62, oggetto: 'vetro', moto: (t) => (t < 0.42 ? { x: -4.4 + t * 6, vx: 6 } : t < 0.86 ? { x: -1.88 + ((t - 0.42) / 0.44) * 1.88, y: sin(((t - 0.42) / 0.44) * PI) * 0.75, stato: 'mossa', mossa: 'ariaAvanti', t: min((t - 0.42) * 60, 15), terra: false } : t < 1 ? { stato: 'atterraggio', t: 9 } : null) },
  katya: { colore: 0x4fe6e0, segno: '筆', colpo: 0.78, moto: (t) => (t < 0.55 ? { x: -3.2 * (1 - t / 0.55), vx: 5.8 } : t < 1.05 ? { stato: 'mossa', mossa: 'firma', t: min((t - 0.55) * 60, 24) } : null) },
  chicca: { colore: 0xff5a1c, segno: '鳳', colpo: 0.5, fuoco: true, moto: (t) => (t < 1.05 ? { stato: 'mossa', mossa: 'ventaglio', t: max(0, t - 0.2) * 48 } : null) },
  niccolo: { colore: 0xbfd8ff, segno: '熊', colpo: 0.68, oggetto: 'tavolo', moto: (t) => (t < 0.18 ? { x: -1.7, stacco: 1 } : t < 0.68 ? { x: -1.7 + ((t - 0.18) / 0.5) * 1.7, y: sin(min(1, ((t - 0.18) / 0.5) * 0.9 + 0.02) * PI) * 1.75, terra: false, vy: 6 - (t - 0.18) * 26 } : t < 1 ? { stato: 'atterraggio', t: 6 } : null) },
};

// tutti gli altri imitano una di queste, con il loro ideogramma e il loro colore
for (const [id, [, , , , segno, colore, come]] of Object.entries(ALTRI)) ENTRATE[id] = { ...ENTRATE[come], segno, colore, come };
ENTRATE.ombra = { ...ENTRATE.chen, segno: '影', colore: 0xb48cff, come: 'chen' }; // le carte che non hanno ancora un volto

/** Ideogramma di luce: si scrive da solo, brucia ai bordi e si consuma. Serve alle entrate e alle mosse speciali. */
export function creaSegni(scena, quanti = 5) {
  const lastre = {}, geo = new THREE.PlaneGeometry(1, 1);
  const lastra = (c) => (lastre[c] ??= (() => {
    const t = document.createElement('canvas'); t.width = t.height = 256; const g = t.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256);
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 214px "Kaiti SC","KaiTi","STKaiti","Noto Serif CJK SC",serif'; g.filter = 'blur(1.5px)'; g.fillText(c, 128, 136); return new THREE.CanvasTexture(t);
  })());
  // colore premoltiplicato: la luce sta sopra, un alone d'inchiostro sotto, così si legge anche contro il tramonto
  const vuota = lastra('武');
  const pool = Array.from({ length: quanti }, () => {
    const u = { uT: { value: vuota }, uK: { value: 0 }, uSeme: { value: 0 }, uForza: { value: 1 }, uC: { value: new THREE.Color() } };
    const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, premultipliedAlpha: true, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform sampler2D uT;uniform float uK,uSeme,uForza;uniform vec3 uC;varying vec2 vUv;${NOISE}
        void main(){float n=n21(vUv*9.+uSeme)*.6+n21(vUv*24.+uSeme)*.4;float su=smoothstep(0.,.22,uK),giu=smoothstep(.55,1.,uK);
          float d=(1.-vUv.y)*.62+vUv.x*.38,arriva=smoothstep(d-.12,d+.02,su*1.2),fuoco=exp(-pow((su*1.2-d)*9.,2.))*(1.-smoothstep(.2,.3,uK));
          float q=texture2D(uT,vUv).r,alone=texture2D(uT,vUv,4.).r,resta=smoothstep(giu*1.15-.12,giu*1.15,n+.02),orlo=resta*(1.-smoothstep(giu*1.15,giu*1.15+.16,n+.02))*step(.001,giu);
          vec3 c=mix(uC,vec3(1.,.96,.88),.12)*q*1.05+uC*alone*.5+vec3(1.,.9,.7)*q*(fuoco*3.+orlo*2.);
          gl_FragColor=vec4(c,min(.92,alone*.95+q*.4))*arriva*resta*uForza;}` }));
    m.visible = false; m.renderOrder = 4; scena.add(m); return { m, u, vita: 0, dura: 1, lato: 1 };
  });
  let giro = 0;
  return {
    mostra(c, tinta, x, y, z, lato, dura, forza = 1) { const s = pool[giro++ % quanti]; Object.assign(s, { vita: 0, dura, lato }); s.u.uT.value = lastra(c); s.u.uC.value.set(tinta); s.u.uSeme.value = random() * 50; s.u.uForza.value = forza; s.m.position.set(x, y, z); s.m.visible = true; },
    aggiorna(dt) { for (const s of pool) { if (!s.m.visible) continue; s.vita += dt; const k = s.vita / s.dura; if (k >= 1) { s.m.visible = false; continue; } s.u.uK.value = k; s.m.scale.setScalar(s.lato * (1 + 0.5 * (1 - min(1, k * 9)) ** 2 + k * 0.05)); } },
    /** Scrive in anticipo gli ideogrammi che serviranno. */
    prepara(segni, renderer) { for (const c of segni) renderer.initTexture(lastra(c)); },
    spegni() { for (const s of pool) s.m.visible = false; }, libera() { for (const t of Object.values(lastre)) t.dispose(); },
  };
}

/** Oggetti da spaccare: già divisi in pezzi, così al colpo ogni pezzo parte da dove si trova. */
function oggetti(scena) {
  const M = {
    legno: new THREE.MeshStandardMaterial({ color: 0x7a4a26, roughness: 0.68 }), coccio: new THREE.MeshStandardMaterial({ color: 0x59606c, roughness: 0.82 }), pietra: new THREE.MeshStandardMaterial({ color: 0x8b847a, roughness: 0.9 }),
    vetro: new THREE.MeshPhysicalMaterial({ color: 0xbfe6ff, roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.34, side: THREE.DoubleSide, envMapIntensity: 2.4, emissive: 0x3c86b8, emissiveIntensity: 0.25 }),
  };
  const crea = {
    tavolo(a) { // quattro assi, ognuna in tre pezzi, e le gambe
      for (let i = 0; i < 4; i++) { const t = [-0.75, caso(-0.4, -0.12), caso(0.12, 0.4), 0.75]; for (let k = 0; k < 3; k++) a(new THREE.BoxGeometry(t[k + 1] - t[k], 0.06, 0.19), M.legno, (t[k] + t[k + 1]) / 2, 0.66, -0.3 + i * 0.2); }
      for (const x of [-0.6, 0.6]) for (const z of [-0.28, 0.28]) a(new THREE.BoxGeometry(0.08, 0.63, 0.08), M.legno, x, 0.315, z);
    },
    tegole(a) { // otto tegole in pila su due blocchi
      for (const x of [-0.3, 0.3]) a(new THREE.BoxGeometry(0.16, 0.24, 0.42), M.pietra, 0.78 + x, 0.12, 0, true);
      for (let i = 0; i < 8; i++) for (const s of [-1, 1]) a(new THREE.BoxGeometry(0.4, 0.036, 0.34), M.coccio, 0.78 + s * 0.2, 0.262 + i * 0.046, caso(-0.01, 0.01));
    },
    vetro(a) { // una lastra in piedi, già incrinata
      const X = 6, Y = 9, q = (i, j) => [(i / X - 0.5) * 1.5 + (i % X ? caso(-0.07, 0.07) : 0), (j / Y) * 2.3 + (j % Y ? caso(-0.07, 0.07) : 0)], P = Array.from({ length: X + 1 }, (_, i) => Array.from({ length: Y + 1 }, (_, j) => q(i, j)));
      for (let i = 0; i < X; i++) for (let j = 0; j < Y; j++) for (const t of [[P[i][j], P[i + 1][j], P[i + 1][j + 1]], [P[i][j], P[i + 1][j + 1], P[i][j + 1]]]) {
        const c = [(t[0][0] + t[1][0] + t[2][0]) / 3, (t[0][1] + t[1][1] + t[2][1]) / 3], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(t.flatMap(([u, v]) => [0, v - c[1], u - c[0]]), 3)); g.computeVertexNormals(); a(g, M.vetro, -1.15, c[1], c[0]);
      }
    },
  };
  let vivi = [];
  const via = (p) => { p.m.removeFromParent(); p.m.geometry.dispose(); };
  return {
    materiali: Object.values(M),
    posa(tipo, lato) { crea[tipo]((g, m, x, y, z, fisso) => { const o = new THREE.Mesh(g, m); o.position.set(x * lato, y, z); o.castShadow = o.receiveShadow = m !== M.vetro; scena.add(o); vivi.push({ m: o, fisso, v: null, giro: null, vita: 0 }); }); },
    rompi(forza, lato, avanti = 0) { for (const p of vivi) { if (p.v || p.fisso) continue; const q = p.m.position; p.v = new THREE.Vector3(q.x * caso(1.2, 3) * forza + lato * avanti * caso(0.5, 1.3), caso(1.2, 4.2) * forza * (0.5 + q.y * 0.5), (q.z * 2.5 + caso(-0.3, 1.3)) * forza); p.giro = new THREE.Vector3(caso(-9, 9), caso(-9, 9), caso(-9, 9)); } },
    aggiorna(dt) {
      vivi = vivi.filter((p) => {
        if (!p.v) return true; p.vita += dt; if (p.vita > 1.9) { via(p); return false; }
        p.v.y -= 13 * dt; const q = p.m.position; q.addScaledVector(p.v, dt); p.m.rotation.x += p.giro.x * dt; p.m.rotation.y += p.giro.y * dt; p.m.rotation.z += p.giro.z * dt;
        if (q.y < 0.05 && p.v.y < 0) { q.y = 0.05; p.v.y *= -0.28; p.v.x *= 0.6; p.v.z *= 0.6; p.giro.multiplyScalar(0.45); }
        p.m.scale.setScalar(min(1, (1.9 - p.vita) * 2.5)); return true;
      });
    },
    svuota() { vivi.forEach(via); vivi = []; },
  };
}

/** `suona`, `trema` e `lampo(k)` vengono dal gioco; `arena()` dà il luogo di adesso. */
export function creaEntrate({ scena, fx, segni, arena, suona, trema, lampo }) {
  const roba = oggetti(scena), fiamme = [createAura(scena), createAura(scena)], terra = { x: 0, y: 0, z: 0 }, dove = new THREE.Vector3();
  let chi = null, lato = 1, prima = 0, brucia = 0;
  // i materiali degli oggetti si compilano insieme al resto: un campione invisibile per tipo
  const campioni = roba.materiali.map((m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.01, 0.01), m); o.visible = false; scena.add(o); return o; });
  const polvere = (n, o, c) => fx.polvere.burst(terra, c ?? arena().polvere, n, o);
  const anello = (c, a, b, h, d, p = terra) => fx.onde.burst(p, c, { from: a, to: b, height: h, duration: d });
  /** Quello che succede a tempo in ogni entrata, oltre all'impatto comune. */
  const SCENE = {
    samuele: [[0, () => suona('whoosh', 1)], [0.72, () => { suona('bighit', 1); trema(0.9); polvere(40, { speed: 6.5, size: 1.3 }); }]],
    chen: [...[0, 0.12, 0.24, 0.4].map((t) => [t, () => fx.polvere.burst({ x: -lato * caso(1.2, 2.2), y: caso(0.2, 0.9), z: caso(-0.4, 0.3) }, 0xd8d2c8, 20, { speed: 0.9, size: 2.1, ring: 0.7, duration: 1.7 })]), [1, () => { suona('bighit', 0.8); trema(0.4); }]],
    elia: [[0.5, () => suona('whoosh', 0.8)], [0.72, () => { roba.rompi(0.8, lato); suona('crash', 1); trema(0.45); fx.lampi.burst({ x: lato * 0.78, y: 0.5, z: 0.2 }, 0x6fb3e6, 1.8); fx.polvere.burst({ x: lato * 0.78, y: 0.2, z: 0 }, 0x9aa0a8, 22, { speed: 2.4, size: 0.9 }); }]],
    andrea: [...[0, 0.3, 0.6, 0.85].map((t, i) => [t, () => { suona('magic', 0.35); anello(0xd4ae62, 0.3, 1.5 + i * 0.4, 0.35, 0.8); }]), [1.1, () => { suona('buff', 1); trema(0.2); }]],
    strahinja: [[0.42, () => suona('whoosh', 1)], [0.62, () => { roba.rompi(1.1, lato, 3.4); suona('glass', 1); trema(0.6); lampo(0.35); fx.schegge.burst({ x: -lato * 1.1, y: 1.2, z: 0.2 }, 0xcfeeff, 50, 1.2); }], [0.86, () => { suona('bump', 1); polvere(16, { speed: 3.5, size: 0.9 }); }]],
    katya: [[0.55, () => suona('whoosh', 0.8)], [0.78, () => { suona('magic', 1); trema(0.25); fx.schegge.burst({ x: lato * 0.9, y: 1.4, z: 0.2 }, 0x4fe6e0, 26, 0.8); fx.polvere.burst({ x: lato * 0.7, y: 1.1, z: -0.2 }, 0x14202a, 24, { speed: 2.6, size: 1.1 }); }]],
    chicca: [[0.05, () => { suona('pyro', 1); brucia = 1.5; for (const x of [-1.25, 1.25]) fx.schegge.burst({ x, y: 0.2, z: -0.4 }, 0xff8a2a, 26, 1.2); }], [0.5, () => { suona('pyro', 1); trema(0.4); lampo(0.3); for (const x of [-1.25, 1.25]) fx.schegge.burst({ x, y: 0.4, z: -0.4 }, 0xffc860, 34, 1.7); }]],
    niccolo: [[0.18, () => suona('jump', 0.8)], [0.68, () => { roba.rompi(1.25, lato); suona('crash', 1); suona('bighit', 1); trema(1); polvere(44, { speed: 6, size: 1.4 }); fx.polvere.burst({ x: 0, y: 0.5, z: 0 }, 0xb08a5c, 20, { speed: 3, size: 1 }); }]],
  };
  return {
    inizia(id, dir) { roba.svuota(); chi = id; lato = dir; prima = -1; brucia = 0; if (ENTRATE[id].oggetto) roba.posa(ENTRATE[id].oggetto, dir); },
    /** Dove sta e cosa fa il lottatore a `t` secondi dall'inizio: null quando ha finito ed è il momento del saluto. */
    stato(id, t, dir) { const m = ENTRATE[id].moto(t); return m && { ...m, x: (m.x ?? 0) * dir, y: m.y ?? 0, vx: (m.vx ?? 0) * dir }; },
    aggiorna(dt, t, tempo) {
      roba.aggiorna(dt); brucia = max(0, brucia - dt);
      fiamme.forEach((f, i) => f.update(dove.set(i ? 1.25 : -1.25, 0, -0.4), 0, brucia > 0 ? 1 : 0, 0, i ? 0xff7a24 : 0xff5a1c, tempo + i * 3, dt));
      if (!chi || t === null) return;
      const E = ENTRATE[chi];
      for (const [q, fa] of SCENE[E.come ?? chi]) if (prima < q && t >= q) fa();
      if (prima < E.colpo && t >= E.colpo) { // l'aura si accende: ideogramma alle spalle, colonna di luce, anelli a terra
        segni.mostra(E.segno, E.colore, -lato * 0.62, 1.62, -1.1, 2.3, 1.9, 1); anello(E.colore, 0.5, 0.95, 9, 0.8); anello(E.colore, 0.4, 3.4, 0.7, 0.6); arena().impatto(0, 0.8, E.colore, 0.8); lampo(0.16);
      }
      prima = t;
    },
    ferma() { chi = null; brucia = 0; roba.svuota(); segni.spegni(); }, libera() { roba.svuota(); segni.libera(); campioni.length = 0; },
  };
}
