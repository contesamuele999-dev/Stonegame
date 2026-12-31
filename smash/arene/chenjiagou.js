// Piazza del Taiji a Chenjiagou, il villaggio dei Chen: mattina chiara sull'altopiano di loess. Pavimento di granito
// con il taiji e gli otto trigrammi, portale di pietra, il bronzo di Chen Wangting, sala degli antenati con le colonne rosse,
// pali del fiore di prugno, tamburo, stele, salici e pioppi. Scena d'invenzione, ispirata al luogo: non una copia.
import * as THREE from '../../vendor/three180.js';
import { PALCO } from '../regole.js';
import { surfaceMaterial } from '../motore/surface-textures.js';
import { beamMaterial, gpuParticles } from '../motore/arena-shaders.js';
import { TAU, cableGeometry, foliageMaterial, rockGeometry, scatter, slabGeometry, treeGeometry } from '../motore/arena-props.js';
import { apri } from '../lottatore.js';
import { PENNELLO, bronzoAntico, colore, nuvole, stendardo, taiji, tela, tetto } from './pezzi.js';

export const LOOK = {
  skySun: [0.62, 0.26, -0.74], sunDir: [0.56, 0.6, 0.42],
  sky: { top: 0x3b7cc0, horizon: 0xf6dfb8, bottom: 0xd9bd92, sun: 0xffe6b0, sunPower: 1.3, sunSize: 0.05, ridge: 0xa89272, ridgeHeight: 0.1, ridgeSharp: 0.35, clouds: { cover: 0.42, scale: 0.8, speed: 0.008, lit: 0xfff4e0, dark: 0xb5b4bd } },
  sun: [0xffdca6, 4.1], fill: [0xd8e4ff, 0.75], hemi: [0xcfe0f6, 0xc8a878, 0.72], env: 0.48,
  air: { density: 0.02, falloff: 0.09, base: -3, patchy: 0.5, mist: 0.16, thick: 3, shaft: 0.7, scale: 0.1, sun: [0xffd898, 3.2], ambient: 0x6c6656, low: 0x8a7350, wind: [0.35, 0, 0.1] },
  grade: { saturation: 1.12, contrast: 1.08, vignette: 0.22, shadow: [0.97, 0.99, 1.05], light: [1.04, 1, 0.94] },
  polvere: 0xe2c596, esposizione: 0.72, eroe: [0xfff2e0, 0.14], bloom: 0.2, bordo: [0xffe2b0, 0.75], verso: [0.6, 0.45, -0.65],
};

const segni = (g, t, x, y, passo, verticale, px, tinta) => { g.fillStyle = tinta; g.font = `${px}px ${PENNELLO}`; g.textAlign = 'center'; g.textBaseline = 'middle'; [...t].forEach((s, i) => g.fillText(s, x + (verticale ? 0 : i * passo), y + (verticale ? i * passo : 0))); };

/** Il grande taiji intarsiato della piazza, con gli otto trigrammi attorno. */
const piazza = () => tela(1024, 1024, (g, w) => {
  const c = w / 2, giro = (r, l, t) => { g.beginPath(); g.arc(c, c, r, 0, TAU); g.lineWidth = l; g.strokeStyle = t; g.stroke(); };
  g.beginPath(); g.arc(c, c, 506, 0, TAU); g.fillStyle = '#8d8478'; g.fill(); giro(498, 12, '#3c3733'); giro(318, 10, '#3c3733'); g.beginPath(); g.arc(c, c, 300, 0, TAU); g.fillStyle = '#c9beab'; g.fill();
  taiji(g, c, c, 286, '#d8cdb9', '#2b2828');
  [[1, 1, 1], [0, 1, 1], [0, 1, 0], [0, 0, 1], [0, 0, 0], [1, 0, 0], [1, 0, 1], [1, 1, 0]].forEach((tri, i) => { g.save(); g.translate(c, c); g.rotate((i / 8) * TAU); tri.forEach((intera, k) => { const y = -470 + k * 44; g.fillStyle = '#2f2b29'; if (intera) g.fillRect(-88, y, 176, 24); else { g.fillRect(-88, y, 76, 24); g.fillRect(12, y, 76, 24); } }); g.restore(); });
});
const targa = (t, w, fondo, oro) => tela(w, 220, (g, W, H) => { g.fillStyle = fondo; g.fillRect(0, 0, W, H); g.strokeStyle = oro; g.lineWidth = 12; g.strokeRect(12, 12, W - 24, H - 24); const n = [...t].length, p = (W - 90) / n; segni(g, t, 45 + p / 2, H * 0.53, p, false, 148, oro); });
/** Stele: colonne di segni incisi, che da lontano si leggono come un testo. */
const stele = (titolo) => tela(300, 700, (g, w, h) => { g.fillStyle = '#56524d'; g.fillRect(0, 0, w, h); segni(g, titolo, w / 2 - 66, 76, 66, false, 60, '#cbbf9f'); const s = '太極拳論無極而生動靜之機陰陽母也分合曲伸隨就'; for (let x = 0; x < 5; x++) for (let y = 0; y < 12; y++) segni(g, s[(x * 7 + y * 5) % s.length], 46 + x * 52, 160 + y * 44, 0, false, 34, '#b3a88c'); });

export async function costruisci({ gruppo, fermi, animati, random, rnd, metti, cubo, cil, lanterna, oro, carta, scuro, leggera }) {
  const granito = surfaceMaterial('rock', [0x8d867a, 0xc6bcaa, 0x9c9080], { tile: 5.2, normal: 0.5, parallax: 0.03, macro: 0.5, seed: 3 });
  const pietra = surfaceMaterial('rock', [0x7c766d, 0xb5ac9c, 0x8b8475], { tile: 3.4, normal: 0.7, macro: 0.6 });
  const loess = surfaceMaterial('sand', [0x94754c, 0xc9aa7c, 0x7a6040], { tile: 5, normal: 1.1, macro: 0.8, cover: { color: 0x7f8a3e, from: 0.72, soft: 0.25, rough: 0.95 } });
  const grigi = surfaceMaterial('mattoni', [0x6c6d6c, 0x96968f, 0xa9a595], { tile: 2, normal: 0.9, macro: 0.5 });
  const lacca = surfaceMaterial('plank', [0x7c1a12, 0xad3020, 0x6a3a26], { tile: 2.6, normal: 0.5, roughness: 0.6, upright: true, macro: 0.4 });
  const assi = surfaceMaterial('plank', [0x6b4a2e, 0xa57a4e, 0xb79a72], { tile: 2.4, normal: 1, macro: 0.5 });
  const tegole = surfaceMaterial('rock', [0x3a3f42, 0x6b7072, 0x6f6c58], { tile: 2.2, normal: 0.6, roughness: 0.7, macro: 0.5 });
  const smalto = surfaceMaterial('rock', [0x9a5220, 0xd08a3c, 0x8a5a2a], { tile: 2.2, normal: 0.5, roughness: 0.42, macro: 0.5 }), verde = colore(0x1f5a52, { roughness: 0.55 });
  const cartello = (map, w, h, p, luce = 0.12, giro = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.08), new THREE.MeshStandardMaterial({ map, roughness: 0.55, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: luce })); m.position.set(...p); m.rotation.y = giro; m.castShadow = true; gruppo.add(m); };

  // ---- pianoro: il ring davanti, la piazza dietro, la parete di loess sotto
  const L = PALCO.meta, F = 3.3, Z = -4.2, FONDO = -34, W = 25;
  const pav = new THREE.Mesh(cubo(L * 2 + 0.1, 0.4, F - Z, 0.05), granito); pav.position.set(0, -0.2, (F + Z) / 2); pav.receiveShadow = true; gruppo.add(pav);
  metti(cubo(L * 2 + 0.5, 0.26, F - Z + 0.4, 0.06), pietra, [0, -0.5, (F + Z) / 2]); metti(cubo(L * 2 - 0.1, 0.9, F - Z - 0.2, 0.04), grigi, [0, -1, (F + Z) / 2]);
  for (let i = -7; i <= 7; i++) metti(cubo(0.26, 0.9, 0.14, 0.03), pietra, [i * 1.32, -1, F - 0.06]);
  metti(slabGeometry(L * 2 + 0.3, 11, F - Z + 0.4, { rough: 1.3, taper: 0.45, hang: 3.6, seed: 6, step: 0.42 }), loess, [0, -6.9, (F + Z) / 2 - 0.1]);
  metti(cubo(W * 2, 0.4, Z - FONDO, 0.05), granito, [0, -0.22, (Z + FONDO) / 2]); metti(slabGeometry(W * 2 + 0.6, 12, Z - FONDO + 0.4, { rough: 1.6, taper: 0.3, hang: 2, seed: 11, step: 0.7 }), loess, [0, -6.42, (Z + FONDO) / 2 - 0.2]);
  const disco = new THREE.Mesh(new THREE.CircleGeometry(3.6, 96).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: piazza(), transparent: true, opacity: 0.9, roughness: 0.55, polygonOffset: true, polygonOffsetFactor: -2 })); disco.position.set(0, 0.006, -0.45); disco.receiveShadow = true; gruppo.add(disco);
  // balaustra bassa ai lati della piazza
  for (let i = 0; i < 11; i++) for (const s of [-1, 1]) { const x = s * (10.2 + i * 1.45); metti(cubo(0.24, 0.95, 0.24), pietra, [x, 0.47, Z - 0.25]); metti(new THREE.SphereGeometry(0.15, 12, 9), pietra, [x, 1.03, Z - 0.25], [0, 0, 0], [1, 1.25, 1]); if (i < 10) { metti(cubo(1.24, 0.12, 0.16), pietra, [x + s * 0.725, 0.78, Z - 0.25]); metti(cubo(1.24, 0.44, 0.08), pietra, [x + s * 0.725, 0.36, Z - 0.25]); } }

  // ---- appoggi: due palchi d'allenamento su tronchi e la trave del portale di pietra
  PALCO.appoggi.forEach((p, n) => {
    const centro = n === 2, z = -0.15, pd = centro ? 1.5 : 2.1, legno = centro ? pietra : assi;
    metti(cubo(p.w + 0.1, 0.13, pd, 0.03), legno, [p.x, p.y - 0.065, z]); metti(cubo(p.w + 0.2, 0.16, pd + 0.1, 0.03), centro ? pietra : lacca, [p.x, p.y - 0.21, z]);
    if (centro) return;
    for (let i = 0; i <= 8; i++) metti(cil(0.07, 0.07, pd + 0.3, 10), scuro, [p.x - p.w / 2 + 0.25 + (i * (p.w - 0.5)) / 8, p.y - 0.36, z], [Math.PI / 2, 0, 0]);
    for (const s of [-1, 1]) {
      const x = p.x + s * (p.w / 2 - 0.45); metti(cil(0.17, 0.2, p.y - 0.42, 14), scuro, [x, (p.y - 0.42) / 2, -1.3]); metti(cil(0.3, 0.36, 0.2, 14), pietra, [x, 0.1, -1.3]); metti(cil(0.07, 0.07, 1.4, 8), scuro, [x, p.y - 0.85, -0.85], [0.8, 0, 0]);
      for (const y of [0.55, p.y - 0.75]) metti(new THREE.TorusGeometry(0.19, 0.035, 8, 20), carta, [x, y, -1.3], [Math.PI / 2, 0, 0]); // corda rossa
    }
    metti(cil(0.06, 0.06, p.w - 0.9, 8), scuro, [p.x, 1.05, -1.3], [0, 0, Math.PI / 2]); lanterna(p.x + Math.sign(p.x) * (p.w / 2 - 0.02), p.y - 0.36, -1.02, 0.78); lanterna(p.x - Math.sign(p.x) * (p.w / 2 - 0.02), p.y - 0.36, -1.02, 0.78);
  });
  { // paifang di pietra a tre luci: la centrale regge l'appoggio alto
    const y = PALCO.appoggi[2].y, z = -1.9;
    for (const s of [-1, 1]) {
      metti(cubo(0.46, y + 1.9, 0.46, 0.05), pietra, [s * 2.75, (y + 1.9) / 2, z]); metti(cubo(0.9, 0.6, 1.1, 0.08), pietra, [s * 2.75, 0.3, z]); metti(new THREE.CylinderGeometry(0.36, 0.36, 0.3, 24), pietra, [s * 2.75, 0.92, z + 0.36], [0, 0, Math.PI / 2]); metti(new THREE.CylinderGeometry(0.36, 0.36, 0.3, 24), pietra, [s * 2.75, 0.92, z - 0.36], [0, 0, Math.PI / 2]);
      metti(cubo(0.2, 0.2, 1.7, 0.02), pietra, [s * 1.95, y - 0.36, -1.05]);
      for (const q of [2.85, 2.65, 2.45]) metti(cubo(0.36, 0.09, 0.62, 0.02), pietra, [s * q, y + 1.86 + (2.85 - q) * 0.4, z]);
    }
    metti(cubo(6.2, 0.4, 0.34, 0.03), pietra, [0, y - 0.55, z]); metti(cubo(6.6, 0.3, 0.38, 0.03), pietra, [0, y + 0.42, z]); metti(cubo(6.3, 0.26, 0.32, 0.03), pietra, [0, y + 1.52, z]);
    for (let i = -3; i <= 3; i++) if (i) metti(cubo(0.14, 0.86, 0.2, 0.02), pietra, [i * 0.86 + Math.sign(i) * 0.1, y + 0.98, z]);
    cartello(targa('陳家溝', 720, '#16314a', '#e9c36c'), 2.5, 0.8, [0, y + 0.98, z + 0.2], 0.22);
    metti(tetto(7.6, 2.3, 0.95, { colmo: 0.88, spicco: 0.75 }), tegole, [0, y + 1.86, z]); metti(cubo(6.7, 0.26, 0.2), tegole, [0, y + 2.86, z]); for (const s of [-1, 1]) metti(new THREE.TorusGeometry(0.22, 0.07, 8, 16, 4.2), tegole, [s * 3.35, y + 3.02, z], [0, s > 0 ? 0 : Math.PI, 0.6]);
  }

  { // ---- Chen Wangting: il bronzo davanti alla sala, sul basamento di granito nero col suo nome, e l'incensiere di rame
    const x = 0, z = -11.4, nero = colore(0x141416, { roughness: 0.22 }), rame = colore(0x7a3f2a, { metalness: 0.8, roughness: 0.42 });
    metti(cubo(4.6, 0.34, 4.2), pietra, [x, 0.17, z]); metti(cubo(3.6, 0.36, 3.2), pietra, [x, 0.5, z]); metti(cubo(2.7, 1.25, 2.2, 0.03), nero, [x, 1.3, z]);
    const nome = tela(700, 260, (g, w, h) => { g.fillStyle = '#121214'; g.fillRect(0, 0, w, h); segni(g, '陳王廷', 140, h * 0.52, 210, false, 178, '#e9e6de'); }); cartello(nome, 1.9, 0.7, [x, 1.32, z + 1.075], 0.3);
    const bronzo = bronzoAntico(), g = new THREE.Group(); g.position.set(x + 0.1, 1.92, z); g.scale.setScalar(1.74); g.rotation.y = 0.12; gruppo.add(g);
    for (const p of Object.values((await apri('statua.bin')).pezzi)) metti(p, bronzo, [0, 0, 0], [0, 0, 0], 1, g);
    const q = z + 3.3; metti(cubo(2.3, 0.62, 0.8, 0.12), rame, [x, 0.78, q]); metti(cubo(2.6, 0.12, 1, 0.03), rame, [x, 1.13, q]); for (const s of [-1, 1]) { metti(cubo(0.13, 0.62, 0.34, 0.04), rame, [x + s * 1.3, 1.36, q], [0, 0, -s * 0.18]); metti(cubo(0.34, 0.13, 0.34, 0.04), rame, [x + s * 1.46, 1.66, q]); for (const v of [-0.26, 0.26]) metti(cil(0.12, 0.08, 0.5, 12), rame, [x + s * 0.92, 0.25, q + v]); }
    cartello(tela(900, 200, (c, w, h) => { c.fillStyle = '#5a2c1c'; c.fillRect(0, 0, w, h); segni(c, '太極拳祖祠', 130, h * 0.53, 160, false, 130, '#e0b04c'); }), 1.7, 0.38, [x, 0.8, q + 0.37], 0.18);
    for (let i = 0; i < 7; i++) metti(cil(0.013, 0.013, 0.5, 5), carta, [x + rnd(-0.8, 0.8), 1.4, q + rnd(-0.2, 0.2)], [rnd(-0.12, 0.12), 0, rnd(-0.12, 0.12)]);
    gruppo.add(gpuParticles({ count: 50, random, box: [1.8, 3, 0.7], center: [x + 0.2, 2.7, q], color: 0xe6ded0, color2: 0xb8b0a4, size: 0.5, velocity: [0.12, 0.45, 0], swirl: 0.22, shape: 'soft', opacity: 0.1, additive: false }));
  }

  // ---- sala degli antenati e ali laterali
  const sala = (x, z, w, d, h, campate, giro = 0, insegna) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = giro; fermi.add(g); const a = (geo, m, p, r) => metti(geo, m, p, r, 1, g);
    a(cubo(w + 2, 0.7, d + 2.4), pietra, [0, 0.35, 0]); a(cubo(w, h, d - 2.2), grigi, [0, 0.7 + h / 2, -1.1]); for (let i = 0; i < 4; i++) a(cubo(w * 0.36, 0.175, 0.4), pietra, [0, 0.09 + i * 0.175, d / 2 + 2.5 - i * 0.4]);
    for (let i = 0; i <= campate; i++) { const cx = -w / 2 + 0.3 + (i * (w - 0.6)) / campate; a(cil(0.2, 0.22, h, 18), lacca, [cx, 0.7 + h / 2, d / 2 - 0.2]); a(cil(0.34, 0.38, 0.2, 18), pietra, [cx, 0.8, d / 2 - 0.2]); if (i < campate) { const m = cx + (w - 0.6) / campate / 2, l = (w - 0.6) / campate - 0.7; a(cubo(l, h * 0.74, 0.1), lacca, [m, 0.75 + h * 0.37, d / 2 - 2.12]); for (const q of [-0.3, 0, 0.3]) a(cubo(l * 0.26, h * 0.36, 0.14), scuro, [m + q * l, 0.9 + h * 0.5, d / 2 - 2.1]); } }
    a(cubo(w, 0.42, 0.24), verde, [0, 0.7 + h - 0.24, d / 2 - 0.2]); a(cubo(w + 0.3, 0.16, 0.3), oro, [0, 0.7 + h + 0.03, d / 2 - 0.2]); for (let i = 0; i < campate * 3; i++) a(cubo(0.2, 0.26, 0.8), i % 2 ? verde : lacca, [-w / 2 + ((i + 0.5) * w) / (campate * 3), 0.7 + h + 0.22, d / 2 - 0.1]);
    a(tetto(w + 3, d + 3, h * 0.72, { colmo: 0.74, spicco: 1 }), insegna ? smalto : tegole, [0, 0.7 + h + 0.3, 0]); a(cubo((w + 3) * 0.75, 0.4, 0.3), insegna ? smalto : tegole, [0, 0.7 + h * 1.72 + 0.4, 0]);
    if (insegna) cartello(targa(insegna, 1000, '#16314a', '#e9c36c'), 4, 0.88, [x, 0.7 + h - 0.72, z + d / 2 + 0.06], 0.2);
  };
  sala(0, -26, 17, 8, 4.6, 5, 0, '太極拳祖祠'); sala(-19.5, -20, 11, 6, 3.4, 4, 0.75); sala(19.5, -20, 11, 6, 3.4, 4, -0.75);
  // muro di cinta con il cerchio della luna
  for (const s of [-1, 1]) { metti(cubo(9, 2.6, 0.4), grigi, [s * 13.6, 1.3, -30]); metti(cubo(9.3, 0.3, 0.9), tegole, [s * 13.6, 2.72, -30]); }

  // ---- pali del fiore di prugno, tamburo, leoni, stele
  for (let i = 0; i < 9; i++) { const a = (i / 5) * TAU, r = i < 5 ? 1.5 : 0.7, h = rnd(0.7, 1.7); metti(cil(0.17, 0.19, h, 14), scuro, [-12.6 + Math.cos(a) * r * 1.5, h / 2, -7.2 + Math.sin(a) * r]); metti(cil(0.175, 0.175, 0.05, 14), assi, [-12.6 + Math.cos(a) * r * 1.5, h, -7.2 + Math.sin(a) * r]); }
  { const x = 12.6, z = -7, y = 1.75, pelle = colore(0xe2c08a, { roughness: 0.7 }); metti(cil(1.05, 1.05, 1.2, 40), lacca, [x, y, z], [Math.PI / 2, 0, -0.25]); for (const s of [-1, 1]) { metti(cil(1.02, 1.02, 0.03, 40), pelle, [x + s * 0.0, y, z + s * 0.61], [Math.PI / 2, 0, 0]); metti(new THREE.TorusGeometry(1.03, 0.05, 8, 40), oro, [x, y, z + s * 0.56]); for (const q of [-0.9, 0.9]) metti(cubo(0.16, 2.2, 0.16), scuro, [x + q, 0.9, z + s * 0.55], [0, 0, q * 0.3]); } metti(cubo(2.4, 0.16, 1.4), scuro, [x, 0.5, z]); }
  const leone = (x, z, s) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = s * 0.3; fermi.add(g); const a = (p, r, q = [1, 1, 1]) => metti(new THREE.SphereGeometry(r, 18, 14), pietra, p, [0, 0, 0], q, g);
    metti(cubo(1.1, 1, 1.5), pietra, [0, 0.5, 0], [0, 0, 0], 1, g); a([0, 1.45, -0.2], 0.45, [0.9, 1.1, 1.1]); a([0, 1.75, 0.18], 0.38, [0.9, 1.1, 0.8]); a([0, 2.2, 0.32], 0.36); a([0, 2.1, 0.62], 0.2, [1.1, 0.8, 0.9]); for (let i = 0; i < 12; i++) { const t = (i / 12) * TAU; a([Math.cos(t) * 0.33, 2.22 + Math.sin(t) * 0.36, 0.2], 0.11); }
    for (const q of [-1, 1]) { metti(cil(0.12, 0.14, 0.85, 12), pietra, [q * 0.24, 1.35, 0.46], [0, 0, 0], 1, g); a([q * 0.24, 1.05, 0.55], 0.16, [1, 0.6, 1.3]); a([q * 0.36, 1.2, -0.2], 0.25, [0.7, 1, 1.4]); a([q * 0.14, 2.3, 0.62], 0.055); } a([s * 0.24, 1.14, 0.62], 0.19); };
  leone(-4.4, -8.4, 1); leone(4.4, -8.4, -1);
  for (const [x, z, t, giro] of [[-7.7, -8.6, '拳論', 0.2], [7.7, -8.6, '陳氏', -0.2]]) { cartello(stele(t), 1.15, 2.6, [x, 1.95, z + 0.14], 0.05, giro); metti(cubo(1.35, 2.8, 0.26, 0.06), pietra, [x, 1.95, z], [0, giro, 0]); metti(cubo(1.8, 0.6, 0.8, 0.1), pietra, [x, 0.3, z], [0, giro, 0]); metti(cil(0.68, 0.68, 0.3, 28), pietra, [x, 3.3, z], [Math.PI / 2, 0, giro]); }

  // ---- stendardi e festoni di lanterne
  for (const [x, z, t, f] of [[-9.9, -5.6, '太極', '#a5201a'], [9.9, -5.6, '陳家', '#a5201a'], [-5.6, -6, '剛柔', '#c08a1e'], [5.6, -6, '陰陽', '#c08a1e']]) {
    metti(cil(0.05, 0.07, 5.8, 10), scuro, [x, 2.9, z]); metti(cil(0.03, 0.03, 1.2, 8), oro, [x, 5.3, z + 0.02], [0, 0, Math.PI / 2]); metti(new THREE.SphereGeometry(0.1, 12, 10), oro, [x, 5.85, z]);
    const s = stendardo(t, f, 0.95, 2.9); s.position.set(x, 3.82, z + 0.06); s.castShadow = true; gruppo.add(s);
  }
  for (const s of [-1, 1]) { metti(cableGeometry([s * 3.2, 6, -2.2], [s * 9.9, 5.7, -5.6], 0.7, 0.015, 26), scuro); for (let i = 1; i < 6; i++) { const t = i / 6; lanterna(s * (3.2 + 6.7 * t), 6 - 0.3 * t - 0.7 * 4 * t * (1 - t), -2.2 - 3.4 * t, 0.55); } }

  // ---- alberi: salici chiari, pioppi alti, peschi in fiore
  const foglie = foliageMaterial({ wind: 0.5, sun: new THREE.Vector3(...LOOK.sunDir), sunColor: LOOK.sun[0], translucency: 0.7, press: false }), corteccia = surfaceMaterial('bark', [0x4a3a2c, 0x8a7258, 0x6d6a48], { tile: 2, normal: 1.1 });
  const pianta = (x, z, h, s, dark, light, n) => { const a = treeGeometry(random, { height: h, leaves: leggera ? n * 0.4 : n, dark, light }), r = [0, random() * 6, 0]; metti(a.wood, corteccia, [x, 0, z], r, s); metti(a.leaves, foglie, [x, 0, z], r, s, gruppo); };
  for (const [x, z] of [[-14.6, -11.5], [14.8, -11.5]]) pianta(x, z, 6.5, 1, 0xc05a78, 0xffc6d4, 2300);
  for (const [x, z] of [[-21.5, -9], [21.5, -8.5], [-11, -30.5], [11.5, -31]]) pianta(x, z, 8, 1.1, 0x4f6a22, 0xb9cf5e, 2000);
  for (let i = 0; i < (leggera ? 5 : 9); i++) pianta(-23 + i * 5.7, -33 + (i % 2), 10, [0.55, 1.35, 0.55], 0x47601f, 0xa8bd52, 900);

  // ---- colline di loess che escono dalla foschia dorata
  const collina = [0, 1].map(() => rockGeometry(random, { detail: leggera ? 9 : 15, rough: 0.55, cuts: 12 }));
  collina.forEach((g, k) => gruppo.add(scatter(g, loess, 9, (d, i) => { const l = i / 9, x = (i % 2 ? -1 : 1) * rnd(30, 44 + l * 50); d.position.set(x, -13, -26 - l * 80 - k * 6); d.scale.set(rnd(9, 16) * (1 + l), rnd(9, 15) * (0.8 + l * 0.6), rnd(8, 14) * (1 + l)); d.rotation.y = random() * TAU; }, { shadow: false })));
  const mare = new THREE.Mesh(new THREE.PlaneGeometry(420, 260).rotateX(-Math.PI / 2), nuvole(LOOK.skySun, { ombra: [0.62, 0.5, 0.36], luce: [1, 0.86, 0.62], alone: [0.9, 0.62, 0.28], foschia: [0.94, 0.8, 0.58] })); mare.position.set(0, -10.5, -70); gruppo.add(mare);

  // ---- aria: petali, pulviscolo, raggi, uno stormo lontano
  gruppo.add(gpuParticles({ count: leggera ? 45 : 120, random, box: [30, 12, 12], center: [0, 4.2, -3], color: 0xffb6c8, color2: 0xffe6ea, size: 0.13, velocity: [-0.9, -0.55, 0.12], swirl: 0.9, shape: 'leaf', opacity: 0.95, power: 0.85, additive: false }));
  gruppo.add(gpuParticles({ count: leggera ? 70 : 220, random, box: [28, 10, 12], center: [0, 4, -1], color: 0xffe0a0, color2: 0xfff4d8, size: 0.036, velocity: [0.3, 0.06, 0], swirl: 0.8, twinkle: 0.6, power: 1.2, opacity: 0.55 }));
  for (const [x, z, a, w] of [[8, -9, 0.5, 2.4], [2, -12, 0.42, 3], [-6, -10, 0.38, 2.2]]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.4, w, 18, 24, 1, true), beamMaterial(0xffdca0, 0.06)); r.position.set(x, 6.5, z); r.rotation.z = -a; r.renderOrder = 3; gruppo.add(r); }
  const ala = new THREE.BufferGeometry().setFromPoints([[0, 0, 0], [0.5, 0.12, 0.05], [0.9, 0, 0.22], [0, 0, 0.16]].map((p) => new THREE.Vector3(...p))); ala.setIndex([0, 1, 3, 1, 2, 3]); ala.computeVertexNormals();
  const piuma = new THREE.MeshBasicMaterial({ color: 0x4a4440, side: THREE.DoubleSide }), stormo = Array.from({ length: 7 }, (_, i) => { const u = new THREE.Group(), d = new THREE.Mesh(ala, piuma), s = new THREE.Mesh(ala, piuma); s.scale.x = -1; u.add(d, s); u.userData = { d, s, x: -i * 1.5 - (i % 2), y: (i % 3) * 0.9, z: (i % 2 ? 1 : -1) * i * 0.7 }; gruppo.add(u); return u; });
  animati.push((t) => stormo.forEach((u, i) => { const q = u.userData, b = Math.sin(t * 5 + i * 1.7) * 0.55; q.d.rotation.z = b; q.s.rotation.z = -b; u.position.set(((t * 2.2 + q.x + 60) % 120) - 60, 14 + q.y + Math.sin(t * 0.4 + i) * 0.5, -40 + q.z); u.rotation.y = -Math.PI / 2; }));
}
