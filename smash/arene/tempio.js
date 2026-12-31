// Stone Temple Tao al tramonto: una terrazza di pietra sulla cima di un picco, sopra il mare di nuvole.
import * as THREE from '../../vendor/three180.js';
import { PALCO } from '../regole.js';
import { surfaceMaterial } from '../motore/surface-textures.js';
import { beamMaterial, gpuParticles } from '../motore/arena-shaders.js';
import { TAU, cableGeometry, foliageMaterial, rockGeometry, scatter, seeded, slabGeometry, treeGeometry } from '../motore/arena-props.js';
import { colore, nuvole, stendardo, tetto } from './pezzi.js';

export const LOOK = {
  skySun: [-0.3, 0.13, -0.94], sunDir: [-0.55, 0.6, -0.5],
  sky: { top: 0x2f4d92, horizon: 0xf29a5a, bottom: 0x9a5a4c, sun: 0xffb868, sunPower: 1.25, sunSize: 0.075, ridge: 0x6d4456, ridgeHeight: 0.2, ridgeSharp: 0.75, clouds: { cover: 0.55, scale: 0.6, speed: 0.008, lit: 0xffb482, dark: 0x6d4c74 } },
  sun: [0xffc488, 5.2], fill: [0xb9c4ee, 1.35], hemi: [0xa9b0e8, 0x9a6248, 1.0], env: 0.72,
  air: { density: 0.012, falloff: 0.07, base: -4, patchy: 0.6, mist: 0.05, thick: 3.2, shaft: 0.85, scale: 0.11, sun: [0xffa860, 3.1], ambient: 0x3f3654, low: 0x6e3f36, wind: [0.9, 0, 0.25] },
  grade: { saturation: 1.1, contrast: 1.08, vignette: 0.27, shadow: [0.95, 0.96, 1.08], light: [1.04, 1, 0.94] },
  polvere: 0xd8b08c, esposizione: 0.86, eroe: [0xfff0e0, 0.2], bloom: 0.34, bordo: [0xffb878, 0.75],
};

/** Medaglione al centro della terrazza: taiji e otto trigrammi intarsiati nella pietra. */
function medaglione() {
  const n = 1024, c = document.createElement('canvas'); c.width = c.height = n;
  const g = c.getContext('2d'); g.translate(n / 2, n / 2);
  const R = n * 0.47, cerchio = (x, y, r, f) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = f; g.fill(); };
  const anello = (r, w) => { g.beginPath(); g.arc(0, 0, r, 0, TAU); g.lineWidth = w; g.strokeStyle = '#c8954a'; g.stroke(); };
  cerchio(0, 0, R, '#5b5048'); anello(R - 6, 11); anello(R * 0.9, 3); anello(R * 0.57, 9);
  [[1, 1, 1], [0, 1, 1], [1, 0, 1], [0, 0, 1], [0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0]].forEach((t, i) => {
    g.save(); g.rotate((i / 8) * TAU); g.fillStyle = '#c8954a';
    t.forEach((pieno, k) => { const y = -R * (0.66 + k * 0.075), w = R * 0.27, h = R * 0.042; if (pieno) g.fillRect(-w / 2, y - h, w, h); else { g.fillRect(-w / 2, y - h, w * 0.42, h); g.fillRect(w * 0.08, y - h, w * 0.42, h); } });
    g.restore();
  });
  const r = R * 0.5; cerchio(0, 0, r, '#d9cdb8');
  g.beginPath(); g.arc(0, 0, r, Math.PI / 2, -Math.PI / 2); g.arc(0, -r / 2, r / 2, -Math.PI / 2, Math.PI / 2); g.arc(0, r / 2, r / 2, -Math.PI / 2, Math.PI / 2, true); g.fillStyle = '#1d1a1b'; g.fill();
  cerchio(0, -r / 2, r * 0.13, '#d9cdb8'); cerchio(0, r / 2, r * 0.13, '#1d1a1b');
  // usura: secoli di piedi
  g.globalCompositeOperation = 'destination-out'; const rnd = seeded('usura');
  for (let i = 0; i < 2600; i++) { const a = rnd() * TAU, d = Math.sqrt(rnd()) * R; g.globalAlpha = rnd() * 0.32; g.beginPath(); g.ellipse(Math.cos(a) * d, Math.sin(a) * d, rnd() * 9, rnd() * 3, rnd() * 3, 0, TAU); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export function costruisci({ gruppo, fermi, luci, random, rnd, metti, cubo, cil, lanterna, oro, carta, scuro, leggera }) {
  const bronzo = colore(0x5b4a2a, { metalness: 0.85, roughness: 0.45 });
  const muschio = { color: 0x4d4a2a, from: 0.62, soft: 0.4, rough: 0.95 };
  const pietra = surfaceMaterial('rock', [0x6c625a, 0xa89a8a, 0x575a48], { tile: 4.4, normal: 0.9, macro: 0.8 });
  const lastre = surfaceMaterial('rock', [0x7a6e64, 0xb5a693, 0x6a6a58], { tile: 5.4, normal: 0.75, parallax: 0.05, macro: 0.8, seed: 3 });
  const rupe = surfaceMaterial('rock', [0x4c4340, 0x8d7a6c, 0x5b5a45], { tile: 7, normal: 1.25, cover: muschio });
  const lacca = surfaceMaterial('plank', [0x6b1510, 0x9c2a1a, 0x5a3a26], { tile: 2.6, normal: 0.7, roughness: 0.72, upright: true, macro: 0.5 });
  const assi = surfaceMaterial('plank', [0x4a2f1f, 0x8a5f3c, 0x9c8468], { tile: 2.4, normal: 1, macro: 0.5 });
  const tegole = surfaceMaterial('rock', [0x1d2a2c, 0x3f5650, 0x5a5a40], { tile: 2.2, normal: 0.6, roughness: 0.62, macro: 0.5 });

  // ---- terrazza
  const L = PALCO.meta, F = 3.3, D = -4.6; // bordo davanti e dietro
  const pav = new THREE.Mesh(cubo(L * 2 + 0.1, 0.4, F - D, 0.06), lastre); pav.position.set(0, -0.2, (F + D) / 2); pav.receiveShadow = true; gruppo.add(pav);
  metti(cubo(L * 2 + 0.6, 0.3, F - D + 0.5, 0.08), pietra, [0, -0.5, (F + D) / 2]);
  metti(cubo(L * 2 - 0.1, 1.1, F - D - 0.2, 0.05), pietra, [0, -1.1, (F + D) / 2]);
  for (let i = -6; i <= 6; i++) { metti(cubo(0.34, 1, 0.16), pietra, [i * 1.48, -1.12, F - 0.02]); if (i < 6) metti(new THREE.TorusGeometry(0.24, 0.045, 8, 22), oro, [i * 1.48 + 0.74, -1.12, F - 0.08]); }
  metti(slabGeometry(L * 2 + 0.2, 11, F - D + 0.4, { rough: 1.5, taper: 0.5, hang: 3.4, seed: 3, step: 0.42 }), rupe, [0, -7.05, (F + D) / 2 - 0.1]);
  const med = new THREE.Mesh(new THREE.CircleGeometry(2.7, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: medaglione(), transparent: true, roughness: 0.42, metalness: 0.25, polygonOffset: true, polygonOffsetFactor: -2 }));
  med.position.set(0, 0.006, -0.6); med.receiveShadow = true; gruppo.add(med);
  // balaustra di pietra sul fondo, aperta al centro
  for (let i = -6; i <= 6; i++) {
    const x = i * 1.55; if (Math.abs(x) < 2.4) continue;
    metti(cubo(0.26, 1.15, 0.26), pietra, [x, 0.57, D + 0.25]); metti(new THREE.SphereGeometry(0.15, 14, 10), pietra, [x, 1.24, D + 0.25], [0, 0, 0], [1, 1.2, 1]);
    if (i < 6 && Math.abs(x + 0.77) > 2.4) { metti(cubo(1.3, 0.14, 0.18), pietra, [x + 0.775, 0.94, D + 0.25]); metti(cubo(1.3, 0.5, 0.1), pietra, [x + 0.775, 0.42, D + 0.25]); metti(cubo(0.5, 0.26, 0.14), pietra, [x + 0.775, 0.42, D + 0.25]); }
  }

  // ---- appoggi: due palchi di legno e la trave del portale
  PALCO.appoggi.forEach((p, n) => {
    const centro = n === 2, pz = -0.15, pd = centro ? 1.5 : 2.1;
    metti(cubo(p.w + 0.1, 0.12, pd, 0.03), assi, [p.x, p.y - 0.06, pz]); metti(cubo(p.w + 0.24, 0.17, pd + 0.12, 0.04), lacca, [p.x, p.y - 0.2, pz]);
    for (const s of [-1, 1]) metti(cubo(0.14, 0.09, pd + 0.24, 0.03), oro, [p.x + s * (p.w / 2 + 0.06), p.y - 0.19, pz]);
    for (let i = 0; i < Math.round(p.w / 0.5); i++) metti(cubo(0.13, 0.13, pd + 0.32, 0.02), scuro, [p.x - p.w / 2 + 0.3 + i * 0.5, p.y - 0.33, pz]);
    if (centro) return;
    for (const s of [-1, 1]) {
      const x = p.x + s * (p.w / 2 - 0.45); metti(cil(0.15, 0.17, p.y - 0.4), lacca, [x, (p.y - 0.4) / 2, -1.35]); metti(cil(0.26, 0.3, 0.24), pietra, [x, 0.12, -1.35]);
      metti(cubo(0.13, 0.16, 1.6), scuro, [x, p.y - 0.44, -0.6]); metti(cubo(0.1, 0.12, 1.15), scuro, [x, p.y - 0.78, -0.94], [0.72, 0, 0]); metti(cubo(0.5, 0.12, 0.2), lacca, [x, p.y - 0.52, -1.35]); metti(cubo(0.8, 0.1, 0.18), lacca, [x, p.y - 0.4, -1.35]);
    }
    metti(cubo(p.w - 0.6, 0.16, 0.14), lacca, [p.x, p.y - 0.95, -1.35]); metti(cubo(p.w - 1, 0.34, 0.06), oro, [p.x, p.y - 0.7, -1.38], [0, 0, 0], [1, 0.4, 1]);
    lanterna(p.x + Math.sign(p.x) * (p.w / 2 - 0.05), p.y - 0.36, -1.02, 0.8, 7); lanterna(p.x - Math.sign(p.x) * (p.w / 2 - 0.05), p.y - 0.36, -1.02, 0.8);
  });
  { // portale (paifang) che regge l'appoggio alto
    const y = PALCO.appoggi[2].y;
    for (const s of [-1, 1]) {
      const x = s * 2.75; metti(cil(0.24, 0.27, y + 1.9, 24), lacca, [x, (y + 1.9) / 2, -1.9]); metti(cil(0.42, 0.5, 0.5, 24), pietra, [x, 0.25, -1.9]); metti(cil(0.29, 0.29, 0.1, 24), oro, [x, 0.62, -1.9]); metti(cil(0.27, 0.27, 0.1, 24), oro, [x, y - 0.9, -1.9]);
      metti(cubo(0.16, 0.18, 1.7), scuro, [s * 1.95, y - 0.48, -1.05]); lanterna(s * 2.02, y - 0.42, -1.1, 0.95);
    }
    metti(cubo(6.6, 0.34, 0.3), lacca, [0, y - 0.62, -1.9]); metti(cubo(6.9, 0.26, 0.34), scuro, [0, y + 0.95, -1.9]); metti(cubo(6.1, 0.24, 0.26), lacca, [0, y + 1.5, -1.9]);
    const targa = document.createElement('canvas'); targa.width = 512; targa.height = 160; const g = targa.getContext('2d'); g.fillStyle = '#131c2c'; g.fillRect(0, 0, 512, 160); g.strokeStyle = '#d9a857'; g.lineWidth = 10; g.strokeRect(10, 10, 492, 140); g.fillStyle = '#eec67a'; g.font = '112px "Kaiti SC","KaiTi","STKaiti","Noto Serif CJK SC",serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('石廟道', 256, 86);
    const tt = new THREE.CanvasTexture(targa); tt.colorSpace = THREE.SRGBColorSpace;
    const q = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.6, 0.08), new THREE.MeshStandardMaterial({ map: tt, roughness: 0.4, emissive: 0xffffff, emissiveMap: tt, emissiveIntensity: 0.22 })); q.position.set(0, y + 1.24, -1.68); q.rotation.x = 0.1; gruppo.add(q);
    for (let i = -5; i <= 5; i++) { metti(cubo(0.34, 0.14, 0.7), lacca, [i * 0.6, y + 1.7, -1.9]); metti(cubo(0.16, 0.12, 1.1), oro, [i * 0.6, y + 1.83, -1.9]); }
    metti(tetto(8.4, 2.9, 1.05, { colmo: 0.86, spicco: 0.8 }), tegole, [0, y + 1.92, -1.9]); metti(cubo(7.2, 0.26, 0.2), tegole, [0, y + 3.02, -1.9]);
    for (const s of [-1, 1]) metti(new THREE.TorusGeometry(0.24, 0.07, 8, 16, 4.2), oro, [s * 3.6, y + 3.2, -1.9], [0, s > 0 ? 0 : Math.PI, 0.6]);
  }

  // ---- tempio sul fondo, sul picco vicino
  const pagoda = (x, z, y0, s, piani) => {
    const g = new THREE.Group(); g.position.set(x, y0, z); g.scale.setScalar(s); fermi.add(g);
    const finestra = new THREE.MeshStandardMaterial({ color: 0xffb060, emissive: 0xff8a38, emissiveIntensity: 1.5 });
    for (let k = 0; k < piani; k++) {
      const w = 9 - k * 1.9, d = 7 - k * 1.5, y = k * 3.7, h = 2.5;
      metti(cubo(w + 1.4, 0.4, d + 1.4), k ? lacca : pietra, [0, y, 0], [0, 0, 0], 1, g); metti(cubo(w - 1, h, d - 1), scuro, [0, y + 0.2 + h / 2, 0], [0, 0, 0], 1, g);
      const nc = Math.max(4, 6 - k); for (let i = 0; i < nc; i++) { const cx = -w / 2 + (i * w) / (nc - 1); metti(cil(0.16, 0.18, h), lacca, [cx, y + 0.2 + h / 2, d / 2], [0, 0, 0], 1, g); if (i < nc - 1) { metti(cubo((w / (nc - 1)) * 0.6, h * 0.62, 0.08), finestra, [cx + w / (nc - 1) / 2, y + 1.3, d / 2 - 0.46], [0, 0, 0], 1, g).castShadow = false; for (const q of [-0.2, 0, 0.2]) metti(cubo(0.05, h * 0.64, 0.1), scuro, [cx + w / (nc - 1) * (0.5 + q), y + 1.3, d / 2 - 0.42], [0, 0, 0], 1, g); } }
      metti(tetto(w + 3.4, d + 3.4, k === piani - 1 ? 2.6 : 1.7, { colmo: k === piani - 1 ? 0.3 : 0.62, spicco: 1.15 }), tegole, [0, y + h + 0.35, 0], [0, 0, 0], 1, g);
    }
    metti(cil(0.05, 0.22, 2.2), oro, [0, piani * 3.7 + 2, 0], [0, 0, 0], 1, g); metti(new THREE.SphereGeometry(0.32, 16, 12), oro, [0, piani * 3.7 + 1.5, 0], [0, 0, 0], 1, g);
  };
  pagoda(11.5, -25, 0.4, 1.12, 3); pagoda(-31, -52, 5, 1.5, 4); pagoda(37, -66, 9, 1.4, 2);
  for (let i = 0; i < 9; i++) metti(cubo(4.4, 0.3, 0.9), pietra, [i * 0.62, -0.4 + i * 0.05, D - 0.8 - i * 1.05], [0, 0.2, 0]); // scalinata verso il tempio
  // picchi carsici che escono dalle nuvole
  const picchi = Array.from({ length: 3 }, () => rockGeometry(random, { detail: leggera ? 10 : 18, rough: 0.75, cuts: 16, stretch: [1, 1, 1] }));
  metti(picchi[0], rupe, [10, -9.6, -24], [0.1, 1, 0], [13, 10.4, 11]); metti(picchi[1], rupe, [-31, -9, -52], [0, 2, 0], [15, 15, 13]); metti(picchi[2], rupe, [37, -9, -66], [0, 0.5, 0], [17, 19, 15]);
  picchi.forEach((g, k) => gruppo.add(scatter(g, rupe, 8, (d, i) => { const l = i / 8, z = -34 - l * 74 - k * 7, x = (random() < 0.5 ? -1 : 1) * rnd(12, 30 + l * 62); const h = rnd(12, 30) * (0.7 + l * 0.8); d.position.set(x, -14, z); d.scale.set(rnd(4, 9) * (1 + l * 0.7), h, rnd(4, 9) * (1 + l * 0.6)); d.rotation.y = random() * TAU; }, { shadow: false })));
  const mare = new THREE.Mesh(new THREE.PlaneGeometry(420, 260).rotateX(-Math.PI / 2), nuvole(LOOK.skySun)); mare.position.set(0, -10.5, -70); gruppo.add(mare);

  // ---- aceri rossi, lanterne di pietra, braciere, stendardi
  const foglie = foliageMaterial({ wind: 0.45, sun: new THREE.Vector3(...LOOK.sunDir), sunColor: LOOK.sun[0], translucency: 0.85, press: false });
  const corteccia = surfaceMaterial('bark', [0x2a1d18, 0x6a5040, 0x55603a], { tile: 2, normal: 1.1 });
  for (const [x, z, h, s, y] of [[-9.6, -6.6, 6.4, 1, -0.6], [9.9, -6.9, 5.6, 0.95, -0.6], [-15.5, -14, 8, 1.15, -4], [18, -17, 8, 1.2, -1.6]]) {
    const a = treeGeometry(random, { height: h, leaves: leggera ? 900 : 2400, dark: 0x6d1009, light: 0xe8521c }); metti(a.wood, corteccia, [x, y, z], [0, random() * 6, 0], s);
    const m = metti(a.leaves, foglie, [x, y, z], [0, 0, 0], s, gruppo); m.rotation.copy(fermi.children.at(-1).rotation);
  }
  metti(slabGeometry(6, 6, 6, { rough: 1, taper: 0.4, hang: 2, seed: 8 }), rupe, [-10.5, -3.4, -7.6]); metti(slabGeometry(6, 6, 6, { rough: 1, taper: 0.4, hang: 2, seed: 5 }), rupe, [10.8, -3.4, -7.9]); metti(picchi[1], rupe, [-15.5, -10, -15], [0, 0, 0], [5, 7, 5]);
  const lampione = (x, z) => { metti(cil(0.3, 0.36, 0.2, 6), pietra, [x, 0.1, z]); metti(cil(0.12, 0.15, 0.9, 6), pietra, [x, 0.6, z]); metti(cil(0.32, 0.2, 0.16, 6), pietra, [x, 1.1, z]); metti(cubo(0.3, 0.32, 0.3), carta, [x, 1.33, z]).castShadow = false; for (const a of [-1, 1]) for (const b of [-1, 1]) metti(cubo(0.08, 0.34, 0.08), pietra, [x + a * 0.17, 1.33, z + b * 0.17]); metti(cil(0.05, 0.46, 0.3, 6), pietra, [x, 1.64, z]); metti(new THREE.SphereGeometry(0.08, 10, 8), pietra, [x, 1.84, z]); };
  lampione(-8.7, -3.4); lampione(8.7, -3.4);
  { // braciere di bronzo con i bastoncini d'incenso
    const x = 0, z = -3.7; metti(new THREE.SphereGeometry(0.62, 28, 16, 0, TAU, Math.PI * 0.42, Math.PI * 0.58), bronzo, [x, 0.98, z]); metti(new THREE.TorusGeometry(0.6, 0.06, 10, 32), bronzo, [x, 1.12, z], [Math.PI / 2, 0, 0]);
    for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + 0.5; metti(cil(0.08, 0.05, 0.6, 10), bronzo, [x + Math.cos(a) * 0.36, 0.28, z + Math.sin(a) * 0.36]); } for (const s of [-1, 1]) metti(new THREE.TorusGeometry(0.17, 0.045, 8, 16), bronzo, [x + s * 0.62, 1.26, z]);
    for (let i = 0; i < 9; i++) { const a = random() * TAU, r = random() * 0.4; metti(cil(0.012, 0.012, 0.5, 5), scuro, [x + Math.cos(a) * r, 1.3, z + Math.sin(a) * r], [rnd(-0.15, 0.15), 0, rnd(-0.15, 0.15)]); }
    metti(cil(0.5, 0.5, 0.05), new THREE.MeshStandardMaterial({ color: 0x2a0a04, emissive: 0xff4a10, emissiveIntensity: 1.6 }), [x, 1.02, z]);
    luci.push({ p: [x, 1.7, z + 0.2], c: 0xff8a48, i: 4, r: 7, v: 0.6, f: 0.35, fase: 3 });
    gruppo.add(gpuParticles({ count: 70, random, box: [0.8, 4.2, 0.8], center: [x + 0.2, 3.1, z], color: 0xcbb8b0, color2: 0x8d7f86, size: 0.6, velocity: [0.12, 0.55, 0], swirl: 0.25, shape: 'soft', opacity: 0.16, additive: false }));
  }
  for (const [x, z, t, f] of [[-7.4, -4.9, '太極', '#7d1812'], [7.4, -4.9, '武道', '#7d1812'], [-3.9, -5.2, '石廟', '#1b2440'], [3.9, -5.2, '功夫', '#1b2440']]) {
    metti(cil(0.05, 0.06, 5.2, 10), scuro, [x, 2.4, z]); metti(cil(0.03, 0.03, 1.2, 8), oro, [x, 4.8, z + 0.02], [0, 0, Math.PI / 2]); metti(new THREE.SphereGeometry(0.09, 12, 10), oro, [x, 5.05, z]);
    const s = stendardo(t, f, 0.95, 2.9); s.position.set(x, 3.32, z + 0.06); s.castShadow = true; gruppo.add(s);
  }
  metti(cableGeometry([-9.3, 5.2, -5.2], [9.3, 5.4, -5.2], 0.9, 0.018, 40), scuro);
  for (let i = 1; i < 12; i++) { const t = i / 12; if (i !== 6) lanterna(-9.3 + 18.6 * t, 5.2 + 0.2 * t - 0.9 * 4 * t * (1 - t), -5.2, 0.62); }

  // ---- aria viva: foglie d'acero, pulviscolo dorato, raggi
  gruppo.add(gpuParticles({ count: leggera ? 50 : 130, random, box: [30, 13, 12], center: [0, 4.5, -3], color: 0xd8431a, color2: 0xf08a2c, size: 0.17, velocity: [-1, -0.75, 0.15], swirl: 0.9, shape: 'leaf', opacity: 0.95, power: 0.8, additive: false }));
  gruppo.add(gpuParticles({ count: leggera ? 90 : 260, random, box: [28, 10, 12], center: [0, 4, -1], color: 0xffc070, color2: 0xffe2b0, size: 0.045, velocity: [0.3, 0.1, 0], swirl: 0.8, twinkle: 0.6, power: 1.6, opacity: 0.7 }));
  for (const [x, z, a, w] of [[-7, -7, 0.5, 2.2], [-1.5, -9, 0.42, 3], [5, -8, 0.36, 2]]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.4, w, 17, 24, 1, true), beamMaterial(0xffa860, 0.1)); r.position.set(x, 6, z); r.rotation.z = -a; r.renderOrder = 3; gruppo.add(r); }
}
