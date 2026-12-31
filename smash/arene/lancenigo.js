// La palestra di Lancenigo, sede della Stone Temple Tao, aperta davanti come una casa delle bambole.
// Ricostruita dalle foto pubblicate dalla scuola (stonetempletao.it: Galleria e Corsi settimanali): parquet chiaro,
// muri bianchi con lo zoccolo nero, colonne rosse con la fascia imbottita, tubo rosso, stendardi bordeaux, calligrafie,
// i cinque maestri, capriate bianche sotto la volta, sacchi, armi, poster arancione e orologio dei trigrammi.
// Le misure sono stimate a occhio e un po' allargate, perché i quadri si leggano dietro ai lottatori.
import * as THREE from '../../vendor/three180.js';
import { PALCO } from '../regole.js';
import { surfaceMaterial } from '../motore/surface-textures.js';
import { gpuParticles } from '../motore/arena-shaders.js';
import { TAU, fernGeometry, foliageMaterial, rockGeometry, scatter, seeded, slabGeometry } from '../motore/arena-props.js';
import { PENNELLO, colore, marchio, nuvole, quadro, taiji, tela } from './pezzi.js';

export const LOOK = {
  skySun: [-0.62, 0.42, -0.5], sunDir: [-0.42, 0.7, 0.5],
  sky: { top: 0x3f7fc4, horizon: 0xdbe8ee, bottom: 0xb8c8d4, sun: 0xfff2d8, sunPower: 0.8, sunSize: 0.05, ridge: 0x7f97a8, ridgeHeight: 0.12, ridgeSharp: 0.6, clouds: { cover: 0.5, scale: 0.7, speed: 0.008, lit: 0xffffff, dark: 0x9fb2c6 } },
  sun: [0xffe9c8, 4.5], fill: [0xdfe8ff, 0.9], hemi: [0xe6eefc, 0xd6c4ae, 0.8], env: 0.5,
  air: { density: 0.017, falloff: 0.05, base: -2, patchy: 0.45, mist: 0.03, thick: 2.6, shaft: 0.75, scale: 0.12, sun: [0xffe3b4, 3], ambient: 0x59636f, low: 0x6c6258, wind: [0.25, 0, 0.1] },
  grade: { saturation: 1.08, contrast: 1.07, vignette: 0.22, shadow: [0.98, 0.99, 1.04], light: [1.02, 1, 0.97] },
  polvere: 0xe6d8c4, esposizione: 0.74, eroe: [0xfff4e6, 0.14], bloom: 0.2, bordo: [0xfff2dc, 0.5], verso: [0.55, 0.5, -0.65],
};

const ROSSO = 0xb3141c, FONDO = -7.6, LARGO = 17, ALTO = 5.6; // muro lungo, muri di testa, quota della gronda
const volta = (z) => ALTO + 3.2 * (1 - ((z - 0.2) / 7.8) ** 2);

// ---------------------------------------------------------------- quadri
const carta = (g, w, h, c = '#f0ebdf') => { g.fillStyle = c; g.fillRect(0, 0, w, h); const r = seeded('carta' + w); g.globalAlpha = 0.05; for (let i = 0; i < 260; i++) { g.fillStyle = r() < 0.5 ? '#8a7a5c' : '#fff'; g.fillRect(r() * w, r() * h, r() * 60, r() * 2); } g.globalAlpha = 1; };
const segni = (g, t, x, y, passo, verticale, px, tinta = '#17130f') => { g.fillStyle = tinta; g.font = `${px}px ${PENNELLO}`; g.textAlign = 'center'; g.textBaseline = 'middle'; [...t].forEach((s, i) => g.fillText(s, x + (verticale ? 0 : i * passo), y + (verticale ? i * passo : 0))); };
const sigillo = (g, x, y, s) => { g.fillStyle = '#b8231c'; g.fillRect(x, y, s, s); g.fillStyle = '#f0ebdf'; g.fillRect(x + s * 0.2, y + s * 0.2, s * 0.6, s * 0.1); g.fillRect(x + s * 0.2, y + s * 0.45, s * 0.6, s * 0.1); g.fillRect(x + s * 0.45, y + s * 0.2, s * 0.1, s * 0.6); };
/** Calligrafia orizzontale: i segni si leggono da destra, come nelle originali. */
const orizzontale = (t, firma) => tela(1024, 380, (g, w, h) => { carta(g, w, h); segni(g, t, 250, h * 0.52, 200, false, 190); segni(g, firma, 96, 80, 40, true, 34); sigillo(g, 80, 290, 34); sigillo(g, 950, 50, 28); });
const verticale = (t, firma) => tela(300, 860, (g, w, h) => { carta(g, w, h); segni(g, t, w * 0.56, 130, 200, true, 180); segni(g, firma, 46, 240, 38, true, 30); sigillo(g, 30, 640, 34); });
const maestri = () => tela(1100, 330, (g, w, h) => {
  const f = g.createLinearGradient(0, 0, w, 0); f.addColorStop(0, '#cfc6b4'); f.addColorStop(0.5, '#efe9dc'); f.addColorStop(1, '#cbc2b0'); g.fillStyle = f; g.fillRect(0, 0, w, h);
  g.fillStyle = '#a89f8d'; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 20) g.lineTo(x, 190 - 50 * Math.sin(x * 0.011) - 24 * Math.sin(x * 0.037)); g.lineTo(w, h); g.globalAlpha = 0.4; g.fill(); g.globalAlpha = 1; segni(g, '太極拳宗師', 70, 52, 26, true, 24, '#5a5042');
  [[215, 0.82, 1], [370, 0.86, 0], [560, 1.28, 2], [750, 0.86, 1], [905, 0.82, 0]].forEach(([x, s, barba]) => { // busti a china, senza ritrarre nessuno
    const y = 245 - s * 62; g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = '#3a352f'; g.beginPath(); g.moveTo(-78, 118); g.quadraticCurveTo(-70, 52, -20, 44); g.lineTo(20, 44); g.quadraticCurveTo(70, 52, 78, 118); g.fill();
    g.fillStyle = '#d9cfbd'; g.beginPath(); g.ellipse(0, 0, 32, 42, 0, 0, TAU); g.fill(); g.fillStyle = '#2b2723'; g.beginPath(); g.ellipse(0, -28, 34, 22, 0, Math.PI, TAU); g.fill();
    g.fillRect(-20, -8, 14, 3); g.fillRect(6, -8, 14, 3); g.fillRect(-2, 2, 4, 10); g.fillRect(-10, 20, 20, 3); if (barba) { g.fillStyle = barba > 1 ? '#efe8da' : '#4a443b'; g.beginPath(); g.moveTo(-18, 22); g.quadraticCurveTo(0, 30 + barba * 44, 18, 22); g.fill(); } g.restore(); });
});
const diagramma = () => tela(560, 760, (g, w, h) => {
  carta(g, w, h, '#d9c79c'); g.strokeStyle = '#5b4526'; g.lineWidth = 3; g.strokeRect(26, 26, w - 52, h - 52); segni(g, '太極圖', w / 2 - 70, 80, 70, false, 54, '#4a3518');
  for (let r = 60; r <= 200; r += 28) { g.beginPath(); g.arc(w / 2, 330, r, 0, TAU); g.stroke(); for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU + r; g.fillStyle = '#5b4526'; g.fillRect(w / 2 + Math.cos(a) * (r + 13) - 5, 330 + Math.sin(a) * (r + 13) - 4, 10, 8); } } taiji(g, w / 2, 330, 46, '#e9dcb8', '#4a3518');
  g.fillStyle = '#6b5432'; for (let i = 0; i < 9; i++) g.fillRect(60, 590 + i * 14, w - 120 - (i % 3) * 60, 4);
});
const tavola = () => tela(820, 600, (g, w, h) => {
  carta(g, w, h, '#f6f3ec'); g.globalAlpha = 0.28; taiji(g, w * 0.64, h * 0.52, 210, '#fff', '#777'); g.globalAlpha = 1; segni(g, '陳氏太極拳', 250, 66, 80, false, 58, '#1d1a18');
  const r = seeded('tavola'); for (let i = 0; i < 46; i++) { g.fillStyle = r() < 0.3 ? '#b8231c' : '#3a3632'; g.fillRect(60 + (i % 4) * 185, 130 + Math.floor(i / 4) * 36, 60 + r() * 100, 5); g.fillRect(60 + (i % 4) * 185, 140 + Math.floor(i / 4) * 36, 40 + r() * 80, 3); } sigillo(g, 740, 520, 40);
});
/** Stendardo di velluto bordeaux con la punta frangiata. */
const velluto = (t, lati) => tela(420, 900, (g, w, h) => {
  g.beginPath(); g.moveTo(14, 10); g.lineTo(w - 14, 10); g.lineTo(w - 14, h - 190); g.lineTo(w / 2, h - 60); g.lineTo(14, h - 190); g.closePath(); g.fillStyle = '#5d0f16'; g.fill(); g.lineWidth = 20; g.strokeStyle = '#c99a2e'; g.stroke(); g.lineWidth = 4; g.strokeStyle = '#f2d272'; g.stroke();
  for (let i = 0; i <= 60; i++) { const k = i / 60, x = 14 + k * (w - 28), y = h - 190 + (1 - Math.abs(k * 2 - 1)) * 130; g.strokeStyle = i % 2 ? '#e2b64a' : '#b98524'; g.lineWidth = 5; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 48); g.stroke(); }
  const n = [...t].length; segni(g, t, w / 2, 130, (h - 420) / (n - 1), true, n > 4 ? 132 : 150, '#f0c94c'); if (lati) for (const x of [64, w - 64]) segni(g, lati, x, 150, 46, true, 34, '#e0b440');
});
const rollup = (blu) => tela(420, 1000, (g, w, h) => {
  if (blu) {
    g.fillStyle = '#f3f1ec'; g.fillRect(0, 0, w, h); g.fillStyle = '#a82a22'; g.fillRect(0, 0, w, 60); marchio(g, w / 2, 170, 84, '#23211f'); g.fillStyle = '#23211f'; g.textAlign = 'center'; g.font = '700 44px "Barlow Condensed",Arial'; g.fillText('STONE TEMPLE TAO', w / 2, 262); g.font = '500 21px "Barlow Condensed",Arial'; g.fillText('Scuola di Tradizionali Arti Orientali', w / 2, 292);
    g.fillStyle = '#25407e'; g.fillRect(0, 315, w, h - 380); g.font = '700 46px "Barlow Condensed",Arial'; ['Qi Gong', 'Taiji Quan', 'Kung Fu', 'Meditazione'].forEach((t, i) => { const y = 340 + i * 145; g.fillStyle = ['#d9772c', '#d7b13a', '#c5402d', '#86a94a'][i]; g.fillRect(22, y, 130, 112); g.fillStyle = '#1a1512'; g.beginPath(); g.arc(87, y + 34, 13, 0, TAU); g.fill(); g.fillRect(74, y + 48, 26, 34); g.fillRect(50, y + 52, 74, 9); g.fillStyle = '#fff'; g.textAlign = 'left'; g.fillText(t, 172, y + 50); g.fillStyle = '#b9c6e8'; g.fillRect(172, y + 70, 200, 5); g.fillRect(172, y + 84, 150, 5); g.textAlign = 'center'; }); g.fillStyle = '#a82a22'; g.fillRect(0, h - 65, w, 65);
  } else {
    g.fillStyle = '#f7f3ea'; g.fillRect(0, 0, w, h); g.fillStyle = '#8d3a24'; g.fillRect(0, 0, w, 90); g.fillRect(0, h - 330, w, 330); g.fillStyle = '#f0903a'; g.beginPath(); g.arc(w / 2, 190, 56, Math.PI, TAU); g.fill(); g.fillStyle = '#2f77b8'; g.beginPath(); g.arc(w / 2, 196, 56, 0, Math.PI); g.fill();
    g.textAlign = 'center'; g.fillStyle = '#2b2522'; g.font = '700 50px "Barlow Condensed",Arial'; g.fillText('CHEN ZHENGLEI', w / 2, 330); g.font = '500 32px "Barlow Condensed",Arial'; g.fillText('Taijiquan Federation Italy', w / 2, 372); g.fillStyle = '#39332f'; g.beginPath(); g.arc(w / 2, 450, 28, 0, TAU); g.fill(); g.fillRect(w / 2 - 40, 480, 80, 110); g.fillRect(w / 2 - 130, 500, 260, 24);
    g.fillStyle = '#f7e6cf'; for (let i = 0; i < 9; i++) g.fillRect(50 + (i % 2) * 14, h - 290 + i * 28, w - 100 - (i % 3) * 50, 7);
  }
});
const poster = () => tela(1000, 460, (g, w, h) => { const f = g.createRadialGradient(w * 0.6, h / 2, 40, w / 2, h / 2, 560); f.addColorStop(0, '#f6b04a'); f.addColorStop(0.5, '#d8471f'); f.addColorStop(1, '#8e1712'); g.fillStyle = f; g.fillRect(0, 0, w, h); g.strokeStyle = '#f3d27a'; g.lineWidth = 8; g.strokeRect(14, 14, w - 28, h - 28); g.fillStyle = '#f9ecd2'; g.beginPath(); g.arc(620, 120, 32, 0, TAU); g.fill(); g.beginPath(); g.moveTo(540, 330); g.quadraticCurveTo(560, 160, 620, 156); g.quadraticCurveTo(690, 160, 720, 330); g.fill(); g.lineWidth = 26; g.strokeStyle = '#f9ecd2'; g.beginPath(); g.moveTo(580, 190); g.lineTo(480, 160); g.moveTo(670, 190); g.lineTo(780, 220); g.stroke(); g.fillStyle = '#fff3d8'; g.font = '700 64px "Barlow Condensed",Arial'; g.textAlign = 'left'; g.fillText('Stone Temple Tao', 46, 90); segni(g, '石寺道', 110, 400, 100, false, 84, '#fff0c8'); });
const orologio = () => tela(512, 512, (g, w) => { const c = w / 2; g.fillStyle = '#f4f1ea'; g.beginPath(); g.arc(c, c, c - 4, 0, TAU); g.fill(); g.lineWidth = 8; g.strokeStyle = '#1d1a18'; g.stroke(); taiji(g, c, c, 110, '#fff', '#111'); [[1, 1, 1], [0, 1, 1], [1, 0, 1], [0, 0, 1], [0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0]].forEach((t, i) => { g.save(); g.translate(c, c); g.rotate((i / 8) * TAU); g.fillStyle = '#111'; t.forEach((p, k) => { const y = -150 - k * 26; if (p) g.fillRect(-48, y, 96, 15); else { g.fillRect(-48, y, 40, 15); g.fillRect(8, y, 40, 15); } }); g.restore(); }); });

export function costruisci(k) {
  const { gruppo, fermi, animati, luci, random, rnd, metti, cubo, cil, oro, scuro, leggera } = k;
  const parquet = surfaceMaterial('parquet', [0xb98a5c, 0xe3bd8c, 0xa06f43], { tile: 2.3, normal: 0.35, macro: 0.22, env: 1.25 });
  const muro = surfaceMaterial('intonaco', [0xd9d5cb, 0xf1eee6, 0xc9c3b6], { tile: 3.5, normal: 0.35, macro: 0.18 });
  const cemento = surfaceMaterial('intonaco', [0x7d7a75, 0xa5a19a, 0x64605a], { tile: 2.5, normal: 0.9, macro: 0.6 });
  const rupe = surfaceMaterial('rock', [0x5c5f58, 0x9b978a, 0x5f6b48], { tile: 4.6, normal: 1.1, cover: { color: 0x55702f, from: 0.55, soft: 0.4, rough: 0.95 } });
  const legno = surfaceMaterial('plank', [0x8a5f38, 0xc4935c, 0xa87c4c], { tile: 2, normal: 0.6, macro: 0.3 });
  const rosso = colore(ROSSO, { roughness: 0.38 }), gomma = colore(0xc02028, { roughness: 0.7 }), bianco = colore(0xeae8e2, { roughness: 0.5 }), nero = colore(0x14130f, { roughness: 0.45 }), acciaio = colore(0xb9bcc0, { metalness: 0.8, roughness: 0.35 }), pelle = colore(0x191819, { roughness: 0.5 });
  const lamiera = new THREE.MeshStandardMaterial({ color: 0xf4f6f6, roughness: 0.6, metalness: 0, emissive: 0xdfe6ee, emissiveIntensity: 0.16, side: THREE.DoubleSide }), luceTetto = new THREE.MeshStandardMaterial({ color: 0xf4f8ff, emissive: 0xdfeaff, emissiveIntensity: 0.75, roughness: 0.6, side: THREE.DoubleSide });
  const verdeT = colore(0x178a68, { roughness: 0.82 }), rossoT = colore(0xc9372f, { roughness: 0.82 }), vetro = new THREE.MeshStandardMaterial({ color: 0xdfeaf4, emissive: 0xe6f0ff, emissiveIntensity: 0.9, roughness: 0.15 });
  const incornicia = (map, w, h, x, y, o) => quadro(k, map, w, h, [x, y, FONDO + 0.04], { cornice: nero, ...o });

  // ---- pavimento: il ring davanti, la sala dietro, il masso sotto
  const L = PALCO.meta, F = 3.3, Z = -2.4;
  metti(cubo(L * 2 + 0.1, 0.16, F - Z, 0.03), parquet, [0, -0.08, (F + Z) / 2]); metti(cubo(LARGO * 2, 0.16, Z - FONDO, 0.03), parquet, [0, -0.08, (FONDO + Z) / 2]);
  metti(cubo(L * 2 - 0.1, 0.55, F - Z - 0.1, 0.03), cemento, [0, -0.43, (F + Z) / 2]); metti(cubo(LARGO * 2 - 0.1, 0.55, Z - FONDO, 0.03), cemento, [0, -0.43, (FONDO + Z) / 2 - 0.04]);
  metti(cubo(L * 2 + 0.14, 0.07, 0.05, 0.01), rosso, [0, -0.05, F + 0.02]); for (const s of [-1, 1]) metti(cubo(0.05, 0.07, F - Z, 0.01), rosso, [s * (L + 0.07), -0.05, (F + Z) / 2]);
  metti(slabGeometry(L * 2 + 0.1, 10, F - Z + 0.2, { rough: 1.5, taper: 0.5, hang: 3.4, seed: 4, step: 0.45 }), rupe, [0, -5.7, (F + Z) / 2 - 0.1]); metti(slabGeometry(LARGO * 2 - 0.4, 9, 6.2, { rough: 1.4, taper: 0.35, hang: 3, seed: 9, step: 0.6 }), rupe, [0, -5.2, FONDO + 2]);

  // ---- muri, zoccolo, volta di lamiera e capriate
  metti(cubo(LARGO * 2 + 0.4, ALTO + 0.6, 0.3, 0.01), muro, [0, ALTO / 2 - 0.3, FONDO - 0.15]); metti(cubo(LARGO * 2, 0.16, 0.05, 0.01), nero, [0, 0.08, FONDO + 0.02]); metti(cubo(LARGO * 2, 0.16, 0.18, 0.02), bianco, [0, ALTO, FONDO + 0.05]);
  const pronto = (z0, z1, passi) => Array.from({ length: passi + 1 }, (_, i) => { const z = z0 + ((z1 - z0) * i) / passi; return [z, volta(z)]; }), arco = pronto(FONDO, Z + 0.4, 14);
  const foglio = (x0, x1, onda, su = 0) => { // pannello curvo: greche della lamiera lungo l'arco
    const n = Math.max(1, Math.round((x1 - x0) / (onda ? 0.06 : 1))), pos = [], idx = []; for (let i = 0; i <= n; i++) for (const [z, y] of arco) { const x = x0 + ((x1 - x0) * i) / n; pos.push(x, y + su + (onda ? 0.035 * Math.sign(Math.sin((x * TAU) / 0.36)) * Math.min(1, Math.abs(Math.sin((x * TAU) / 0.36)) * 3) : 0), z); }
    const m = arco.length; for (let i = 0; i < n; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j; idx.push(a, a + 1, a + m, a + 1, a + m + 1, a + m); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; };
  const COLONNE = [-16, -9.6, -3.2, 3.2, 9.6, 16];
  for (let i = 0; i < COLONNE.length - 1; i++) { // ogni campata: lamiera ai lati, lucernario in mezzo da cui entra il sole
    const a = COLONNE[i], b = COLONNE[i + 1], c = (a + b) / 2; metti(foglio(i ? a : -LARGO, c - 0.8, true), lamiera); metti(foglio(c + 0.8, i < 4 ? b : LARGO, true), lamiera); const v = metti(foglio(c - 0.8, c + 0.8, false, 0.05), luceTetto); v.castShadow = false;
    for (const z of [-6, -4.3, -2.7]) metti(cubo(b - a, 0.1, 0.07, 0.01), bianco, [c, volta(z) - 0.09, z]);
  }
  const asta = (p, q, r, m = bianco) => { const a = new THREE.Vector3(...p), b = new THREE.Vector3(...q), o = metti(cil(r, r, a.distanceTo(b), 8), m, a.clone().lerp(b, 0.5).toArray()); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize()); return o; };
  for (const x of COLONNE) {
    arco.forEach(([z, y], i) => { if (!i) return; const [z0, y0] = arco[i - 1]; asta([x, y0 - 0.14, z0], [x, y - 0.14, z], 0.05); asta([x, y0 - 0.62, z0 + 0.1], [x, y - 0.62, z], 0.04); asta([x, y0 - (i % 2 ? 0.14 : 0.62), z0], [x, y - (i % 2 ? 0.62 : 0.14), z], 0.022); });
    metti(cubo(0.3, ALTO, 0.26, 0.02), rosso, [x, ALTO / 2, FONDO + 0.14]); // colonna, imbottita fino a due metri
    for (let i = -3; i <= 3; i++) metti(cil(0.055, 0.055, 2.05, 10), gomma, [x + i * 0.075, 1.1, FONDO + 0.3 + 0.03 * Math.cos(i * 0.5)]);
  }
  { const x = -8.35, z = FONDO + 0.2; metti(cil(0.1, 0.1, ALTO - 0.5), rosso, [x, ALTO / 2 - 0.25, z]); metti(new THREE.TorusGeometry(0.3, 0.1, 12, 16, Math.PI / 2), rosso, [x + 0.3, ALTO - 0.5, z], [0, 0, Math.PI / 2]); metti(cil(0.1, 0.1, 0.9), rosso, [x + 0.75, ALTO - 0.2, z], [0, 0, Math.PI / 2]); for (const y of [0.6, 2.4, 4.2]) metti(cil(0.125, 0.125, 0.08), rosso, [x, y, z]); }
  // testate della sala con la finestra ad arco sotto la volta
  for (const s of [-1, 1]) {
    metti(cubo(0.3, ALTO, Z - FONDO, 0.01), muro, [s * (LARGO + 0.15), ALTO / 2, (FONDO + Z) / 2]); metti(cubo(0.05, 0.16, Z - FONDO, 0.01), nero, [s * (LARGO - 0.02), 0.08, (FONDO + Z) / 2]);
    for (let i = 0; i < 4; i++) { const z = FONDO + 1.15 + i * 1.12, h = volta(z) - ALTO - 0.3; if (h > 0.3) { metti(cubo(0.06, h, 1, 0.01), vetro, [s * (LARGO + 0.1), ALTO + 0.12 + h / 2, z]).castShadow = false; metti(cubo(0.1, h + 0.2, 0.09, 0.01), nero, [s * (LARGO + 0.08), ALTO + h / 2, z + 0.55]); } } metti(cubo(0.14, 0.12, Z - FONDO, 0.01), nero, [s * (LARGO + 0.08), ALTO + 0.06, (FONDO + Z) / 2]);
  }

  // ---- muro lungo, nello stesso ordine delle foto
  incornicia(verticale('太極神韻', '丁酉年書'), 0.78, 2.2, -15, 2.9); incornicia(orizzontale('下天行狼', '乙亥秋'), 2.1, 0.78, -12.9, 4.35); incornicia(orizzontale('然自法道', '甲午春'), 2.1, 0.78, -11.5, 3.3);
  quadro(k, velluto('石寺道', '太極養生功夫武術'), 1.05, 2.25, [-7.15, 3.75, FONDO + 0.12]); quadro(k, velluto('陈氏太极拳'), 1.4, 3, [-5.35, 3.85, FONDO + 0.12]); for (const [x, w] of [[-7.15, 1.2], [-5.35, 1.6]]) metti(cil(0.025, 0.025, w, 8), oro, [x, w > 1.3 ? 5.33 : 4.85, FONDO + 0.13], [0, 0, Math.PI / 2]);
  incornicia(diagramma(), 1.1, 1.5, -2.05, 2.95); quadro(k, maestri(), 2.7, 0.81, [0.05, 4.35, FONDO + 0.02], { spesso: 0.01 }); incornicia(tavola(), 1.55, 1.13, 1.95, 2.85); incornicia(orizzontale('極太狼德', '己亥秋於東京'), 3, 1.11, 6.75, 3.55);
  const espositore = (blu, x, z, giro) => { const g = quadro(k, rollup(blu), 1, 2.35, [x, 1.25, z], { spesso: 0.02, giro }); metti(cubo(1.06, 0.09, 0.24, 0.02), acciaio, [0, -1.2, -0.02], [0, 0, 0], 1, g); metti(cil(0.012, 0.012, 2.35, 6), acciaio, [0, 0, -0.05], [0, 0, 0], 1, g); };
  espositore(false, -3.95, FONDO + 0.95, 0.12); espositore(true, 4.15, FONDO + 0.95, -0.12);

  // ---- mobili: mensola, panca, tavolo con televisore, scaffali, armi
  const felce = foliageMaterial({ wind: 0.05, press: false, sun: new THREE.Vector3(...LOOK.sunDir), sunColor: LOOK.sun[0], translucency: 0.3 }), ciuffi = [0, 1, 2].map(() => fernGeometry(random, { fronds: 11, dark: 0x123a1c, light: 0x5fa045 }));
  const pianta = (x, y, z, s, alta = 1) => { metti(cil(0.17 * s, 0.12 * s, 0.26 * s, 16), nero, [x, y + 0.13 * s, z]); for (let i = 0; i < 2; i++) metti(ciuffi[(i + Math.round(x * 3 + 90)) % 3], felce, [x, y + 0.24 * s, z], [0, random() * TAU, 0], [s * 0.62 * (1 - i * 0.3), s * alta * (0.8 + i * 0.5), s * 0.62 * (1 - i * 0.3)], gruppo); };
  metti(cubo(2, 0.06, 0.3, 0.01), legno, [0.1, 3.42, FONDO + 0.18]); pianta(-0.6, 3.45, FONDO + 0.18, 0.55, 1.1); pianta(0.95, 3.45, FONDO + 0.18, 0.42, 0.8); for (const [x, h] of [[-0.05, 0.26], [0.2, 0.2], [0.42, 0.3]]) { metti(cil(0.05, 0.08, h), oro, [x, 3.45 + h / 2, FONDO + 0.18]); metti(new THREE.SphereGeometry(0.055, 12, 10), oro, [x, 3.47 + h, FONDO + 0.18]); }
  { const g = new THREE.Group(); g.position.set(0, 0, FONDO + 0.75); fermi.add(g); metti(cubo(3.4, 0.09, 0.5, 0.02), bianco, [0, 0.62, 0], [0, 0, 0], 1, g); for (const a of [-1.5, 1.5]) for (const b of [-0.17, 0.17]) { metti(cil(0.035, 0.045, 0.58, 10), bianco, [a, 0.3, b], [0, 0, 0], 1, g); for (const y of [0.15, 0.42]) metti(new THREE.SphereGeometry(0.06, 10, 8), bianco, [a, y, b], [0, 0, 0], 1, g); } metti(cubo(3, 0.05, 0.05, 0.01), bianco, [0, 0.2, 0], [0, 0, 0], 1, g);
    metti(cubo(1.1, 0.02, 0.56, 0.005), bianco, [0, 0.675, 0.02], [0, 0, 0], 1, g); metti(cil(0.3, 0.2, 0.07, 24), oro, [0, 0.72, 0], [0, 0, 0], 1, g); for (let i = 0; i < 9; i++) metti(new THREE.SphereGeometry(0.075, 12, 9), colore([0xf0a020, 0xe8641c, 0xd8b020][i % 3]), [Math.cos(i * 2.4) * 0.15 * (i > 0), 0.8 + (i < 3 ? 0.06 : 0), Math.sin(i * 2.4) * 0.12 * (i > 0)], [0, 0, 0], 1, g); }
  pianta(-1.35, 0.66, FONDO + 0.75, 0.75); pianta(1.35, 0.66, FONDO + 0.75, 0.75); pianta(-6.4, 0, FONDO + 0.8, 1.25, 1.25); pianta(8.4, 0, FONDO + 0.8, 1.5, 1.35); pianta(9, 0, FONDO + 1.4, 1, 1); pianta(-10.3, 0, FONDO + 0.7, 1.15, 1.2);
  metti(cubo(1.9, 0.07, 0.6, 0.02), bianco, [5.9, 0.82, FONDO + 0.6]); for (const a of [-0.85, 0.85]) for (const b of [-0.22, 0.22]) metti(cubo(0.07, 0.8, 0.07, 0.01), bianco, [5.9 + a, 0.4, FONDO + 0.6 + b]); metti(cubo(1.8, 0.05, 0.5, 0.01), bianco, [5.9, 0.3, FONDO + 0.6]); metti(cubo(1.35, 0.8, 0.06, 0.02), nero, [5.9, 1.38, FONDO + 0.55]); metti(cubo(0.5, 0.06, 0.24, 0.02), nero, [5.9, 0.89, FONDO + 0.55]);
  metti(cubo(0.42, 0.72, 0.4, 0.03), nero, [-9, 0.36, FONDO + 0.6]); metti(cil(0.14, 0.14, 0.02, 20), pelle, [-9, 0.45, FONDO + 0.81], [Math.PI / 2, 0, 0]);
  { const x = -13.2, z = FONDO + 0.35; for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) { metti(cubo(0.44, 0.04, 0.4, 0.005), nero, [x + (c - 2) * 0.44, 0.02 + r * 0.44, z]); metti(cubo(0.04, 0.44, 0.4, 0.005), nero, [x + (c - 2.5) * 0.44, 0.24 + r * 0.44, z]); if (random() < 0.75) metti(cubo(rnd(0.14, 0.32), rnd(0.12, 0.3), 0.24, 0.03), [rosso, bianco, pelle, legno][Math.floor(random() * 4)], [x + (c - 2) * 0.44 + 0.02, 0.17 + r * 0.44, z]); } metti(cubo(0.04, 1.76, 0.4, 0.005), nero, [x + 1.1, 0.9, z]); metti(cubo(2.24, 0.05, 0.42, 0.005), nero, [x, 1.78, z]);
    [0.42, 0.3, 0.52, 0.36, 0.46].forEach((h, i) => { const cx = x - 0.85 + i * 0.42; metti(cubo(0.14, 0.08, 0.14, 0.01), nero, [cx, 1.85, z]); metti(cil(0.02, 0.03, h * 0.5, 8), oro, [cx, 1.89 + h * 0.25, z]); metti(cil(0.1, 0.03, h * 0.5, 14), oro, [cx, 1.89 + h * 0.72, z]); for (const s of [-1, 1]) metti(new THREE.TorusGeometry(0.05, 0.012, 6, 12), oro, [cx + s * 0.1, 1.89 + h * 0.72, z]); }); }
  { // rastrelliera: lance col fiocco rosso, bastoni e sciabole
    const x = -LARGO + 0.45; metti(cubo(0.14, 0.1, 3.4, 0.02), scuro, [x, 0.6, -4.6]); metti(cubo(0.14, 0.1, 3.4, 0.02), scuro, [x, 1.75, -4.6]); for (const z of [-6.2, -3]) metti(cubo(0.12, 1.9, 0.12, 0.02), scuro, [x, 0.95, z]);
    for (let i = 0; i < 13; i++) { const z = -6 + i * 0.235, lancia = i % 2 === 0, h = lancia ? 2.7 : 2.1; metti(cil(0.019, 0.022, h, 8), i % 3 ? legno : rosso, [x + 0.1, h / 2, z], [0, 0, 0.05]); if (lancia) { metti(new THREE.ConeGeometry(0.035, 0.24, 6), acciaio, [x + 0.03, h + 0.1, z]); metti(new THREE.ConeGeometry(0.08, 0.24, 10), rosso, [x + 0.04, h - 0.1, z]); } } }
  { // testata destra: scaffale delle scarpe, poster, porta, vessillo giallo
    const X = LARGO - 0.02, giro = -Math.PI / 2; quadro(k, poster(), 2.5, 1.15, [X, 4.3, -5.2], { giro, spesso: 0.02 }); metti(cubo(0.08, 2.35, 1.35, 0.02), bianco, [X, 1.17, -4.6]); metti(cubo(0.1, 1.5, 0.9, 0.02), vetro, [X - 0.01, 1.4, -4.6]);
    quadro(k, tela(300, 420, (g, w, h) => { g.fillStyle = '#c8231d'; g.fillRect(0, 0, w, h); g.fillStyle = '#f3c831'; g.fillRect(26, 26, w - 52, h - 52); taiji(g, w / 2, h / 2, 84, '#fff', '#111'); segni(g, '武', w / 2, 74, 0, false, 60, '#a3150f'); segni(g, '道', w / 2, h - 74, 0, false, 60, '#a3150f'); }), 0.85, 1.2, [X, 3, -3.15], { giro, spesso: 0.02 });
    for (let r = 0; r < 5; r++) { metti(cubo(0.36, 0.04, 1.2, 0.01), legno, [X - 0.2, 0.1 + r * 0.42, -6.6]); if (r < 4) for (let i = 0; i < 4; i++) metti(cubo(0.26, 0.11, 0.11, 0.04), [nero, bianco, rosso][Math.floor(random() * 3)], [X - 0.2, 0.18 + r * 0.42, -7.02 + i * 0.27]); } for (const z of [-7.2, -6]) metti(cubo(0.36, 1.85, 0.04, 0.01), legno, [X - 0.2, 0.92, z]);
    quadro(k, orologio(), 1.35, 1.35, [-LARGO + 0.02, 4.1, -5.4], { giro: Math.PI / 2, spesso: 0.02 }); }
  // sacchi appesi alle mensole sul muro
  const sacco = (x, y, z, h, braccio) => { if (braccio) { metti(cubo(0.08, 0.5, 0.05, 0.01), nero, [x, y + 0.35, z - 0.62]); metti(cubo(0.07, 0.07, 0.66, 0.01), nero, [x, y + 0.5, z - 0.3]); asta([x, y + 0.15, z - 0.6], [x, y + 0.48, z - 0.1], 0.02, nero); }
    const g = new THREE.Group(); g.position.set(x, y + 0.46, z); g.userData.dynamic = true; gruppo.add(g); const a = (geo, m, py) => metti(geo, m, [0, py, 0], [0, 0, 0], 1, g); for (const q of [0, 1, 2]) { const o = a(cil(0.007, 0.007, 0.4, 4), acciaio, -0.2); o.position.x = Math.cos(q * 2.1) * 0.08; o.position.z = Math.sin(q * 2.1) * 0.08; } a(cil(0.17, 0.17, h, 20), pelle, -0.4 - h / 2); a(new THREE.TorusGeometry(0.165, 0.018, 8, 20).rotateX(Math.PI / 2), rosso, -0.55); a(new THREE.TorusGeometry(0.165, 0.018, 8, 20).rotateX(Math.PI / 2), rosso, -0.25 - h); const f = random() * 9; animati.push((t) => { g.rotation.z = Math.sin(t * 1.5 + f) * 0.025; g.rotation.x = Math.sin(t * 1.2 + f) * 0.015; }); };
  sacco(11.6, 2.5, FONDO + 0.75, 1.25, true); sacco(13.4, 2.5, FONDO + 0.75, 1.4, true); sacco(15, 2.4, FONDO + 0.75, 1.1, true);

  // ---- appoggi: soppalchi di tatami rosso e verde su colonne rosse
  PALCO.appoggi.forEach((p, n) => {
    const centro = n === 2, z = -0.15, pd = centro ? 1.5 : 2.1, tiro = centro ? -1.9 : -1.3;
    metti(cubo(p.w, 0.035, pd, 0.01), rossoT, [p.x, p.y - 0.018, z]); metti(cubo(p.w - 0.7, 0.036, pd - 0.6, 0.01), verdeT, [p.x, p.y - 0.014, z]); metti(cubo(p.w + 0.03, 0.035, pd + 0.03, 0.01), verdeT, [p.x, p.y - 0.053, z]);
    metti(cubo(p.w + 0.1, 0.1, pd + 0.08, 0.02), legno, [p.x, p.y - 0.12, z]); for (const b of [-1, 1]) metti(cubo(p.w + 0.12, 0.16, 0.08, 0.01), rosso, [p.x, p.y - 0.25, z + b * (pd / 2 - 0.1)]); for (let i = 0; i <= 6; i++) metti(cubo(0.06, 0.1, pd, 0.01), acciaio, [p.x - p.w / 2 + 0.1 + (i * (p.w - 0.2)) / 6, p.y - 0.22, z]);
    for (const s of [-1, 1]) {
      const x = p.x + s * (centro ? 2.55 : p.w / 2 - 0.4), alto = centro ? volta(tiro) - 0.2 : p.y - 0.17; metti(cil(0.11, 0.11, alto), rosso, [x, alto / 2, tiro]); metti(cil(0.2, 0.2, 0.04), nero, [x, 0.02, tiro]); for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; metti(cil(0.05, 0.05, 1.75, 8), gomma, [x + Math.cos(a) * 0.13, 0.92, tiro + Math.sin(a) * 0.13]); }
      if (centro) { asta([x, p.y + 1.7, tiro], [p.x + s * (p.w / 2 - 0.1), p.y - 0.15, z + 0.3], 0.018, acciaio); metti(cubo(0.14, 0.14, 1.9, 0.01), rosso, [x - s * 0.1, p.y - 0.36, -1.05]); } else asta([x, p.y - 1, tiro], [x, p.y - 0.25, z + 0.35], 0.04, rosso);
    }
    if (centro) { metti(cubo(5.2, 0.12, 0.12, 0.02), rosso, [0, p.y - 0.36, tiro]); return; } sacco(p.x - Math.sign(p.x) * 0.9, p.y - 0.72, -0.85, 0.95, false); metti(cubo(p.w - 0.6, 0.12, 0.12, 0.01), rosso, [p.x, p.y - 0.36, tiro]);
  });
  // insegna della scuola sulla traversa del portale
  { const t = tela(1200, 200, (g, w, h) => { g.fillStyle = '#121110'; g.fillRect(0, 0, w, h); g.strokeStyle = '#e8631c'; g.lineWidth = 9; g.strokeRect(9, 9, w - 18, h - 18); marchio(g, 118, 122, 78, '#f4efe4'); g.fillStyle = '#f4efe4'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.font = '700 84px "Barlow Condensed",Arial'; g.fillText('STONE TEMPLE TAO', 214, h / 2 + 6, 640); segni(g, '石寺道', 930, h / 2 + 4, 92, false, 78, '#e8631c'); }); quadro(k, t, 4.2, 0.7, [0, 7.35, -1.72], { cornice: nero, spesso: 0.06 }); metti(cubo(5.2, 0.12, 0.12, 0.02), rosso, [0, 7.8, -1.9]); }

  // ---- lampade industriali, aria, fuori
  const accesa = new THREE.MeshStandardMaterial({ color: 0xfff4dc, emissive: 0xffe6b8, emissiveIntensity: 3 });
  [[-6.4, -4.8], [6.4, -4.8], [-12.8, -4.8], [12.8, -4.8]].forEach(([x, z], i) => { const y = volta(z) - 1.35; metti(cil(0.012, 0.012, 1.2, 5), nero, [x, y + 0.7, z]); metti(cil(0.07, 0.3, 0.26, 24), acciaio, [x, y, z]); metti(cil(0.24, 0.24, 0.03, 20), accesa, [x, y - 0.12, z]).castShadow = false; luci.push({ p: [x, y - 0.5, z], c: 0xffdca8, i: 9, r: 9, v: 0.35, f: 0.02, fase: i }); });
  const mare = new THREE.Mesh(new THREE.PlaneGeometry(420, 260).rotateX(-Math.PI / 2), nuvole(LOOK.skySun, { ombra: [0.42, 0.5, 0.62], luce: [0.95, 0.96, 1], alone: [0.7, 0.62, 0.5], foschia: [0.78, 0.86, 0.94] })); mare.position.set(0, -10.5, -70); gruppo.add(mare);
  const picco = rockGeometry(random, { detail: leggera ? 9 : 16, rough: 0.75, cuts: 16 }); gruppo.add(scatter(picco, rupe, 12, (d, i) => { const l = i / 12; d.position.set((i % 2 ? -1 : 1) * rnd(26, 40 + l * 50), -14, -24 - l * 70); d.scale.set(rnd(5, 10) * (1 + l), rnd(10, 22), rnd(5, 9) * (1 + l)); d.rotation.y = random() * TAU; }, { shadow: false }));
  gruppo.add(gpuParticles({ count: leggera ? 70 : 240, random, box: [28, 9, 9], center: [0, 4, -2.5], color: 0xfff2d6, color2: 0xffffff, size: 0.032, velocity: [0.12, 0.05, 0], swirl: 0.7, twinkle: 0.5, power: 1.1, opacity: 0.55 }));
}
