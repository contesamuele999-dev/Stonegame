// Scolpisce i lottatori di Stone Temple Smash: ogni pezzo (testa, capelli, giacca, pantaloni, mani, scarpe...)
// è una formula di distanza, trasformata in maglia, pesata sulle ossa e salvata in smash/modelli/<id>.bin.
// Uso: node tools/smash-scolpisci.mjs [id ...]     Misure delle persone: tools/smash-persone.json
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const PERSONE = JSON.parse(readFileSync(new URL('./smash-persone.json', import.meta.url), 'utf8'));
// --leggeri: le stesse sculture con una maglia più larga, in smash/modelli/leggeri/, per i telefoni
const LEGGERI = process.argv.includes('--leggeri'); if (LEGGERI) process.argv.splice(process.argv.indexOf('--leggeri'), 1);
const DEST = new URL(LEGGERI ? '../smash/modelli/leggeri/' : '../smash/modelli/', import.meta.url);

// ---------------------------------------------------------------- formule ---
const { min, max, abs, hypot, sqrt, exp, sin, cos, atan2, floor, PI } = Math;
const cl = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const ss = (a, b, v) => { const t = cl((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; };
const smax = (a, b, k) => -smin(-a, -b, k);
const sfera = (x, y, z, cx, cy, cz, r) => hypot(x - cx, y - cy, z - cz) - r;
const elli = (x, y, z, cx, cy, cz, rx, ry, rz) => {
  x -= cx; y -= cy; z -= cz;
  const k0 = hypot(x / rx, y / ry, z / rz), k1 = hypot(x / (rx * rx), y / (ry * ry), z / (rz * rz));
  return k1 < 1e-9 ? -min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
};
const caps = (x, y, z, a, b, ra, rb = ra) => {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2];
  const t = cl((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz));
  return hypot(px - bx * t, py - by * t, pz - bz * t) - mix(ra, rb, t);
};
const h3 = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const rum = (x, y, z) => { // rumore morbido 0..1
  const X = floor(x), Y = floor(y), Z = floor(z), s = (t) => t * t * (3 - 2 * t), u = s(x - X), v = s(y - Y), w = s(z - Z);
  const r = (j, k) => mix(h3(X, Y + j, Z + k), h3(X + 1, Y + j, Z + k), u);
  return mix(mix(r(0, 0), r(1, 0), v), mix(r(0, 1), r(1, 1), v), w);
};
const piega = (x, y, z) => { const n = 1 - abs(rum(x, y, z) * 2 - 1); return n * n; }; // cresta di stoffa
/** Curva morbida per punti [y, valore] in ordine crescente. */
const curva = (pts) => (y) => {
  if (y <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (y <= pts[i][0]) {
    const p0 = pts[max(0, i - 2)], p1 = pts[i - 1], p2 = pts[i], p3 = pts[min(pts.length - 1, i + 1)];
    const d = p2[0] - p1[0], t = (y - p1[0]) / d, m1 = ((p2[1] - p0[1]) / (p2[0] - p0[0] || 1)) * d, m2 = ((p3[1] - p1[1]) / (p3[0] - p1[0] || 1)) * d, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * p1[1] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * p2[1] + (t3 - t2) * m2;
  }
  return pts.at(-1)[1];
};

// ------------------------------------------------------------------ maglia ---
/** Superficie dove f = 0, con il metodo "surface nets": quadrilateri regolari, niente scalini. */
function maglia(f, lo, hi, s, [larga, gonfia] = s < 0.003 ? [1.35, 0.12] : [2, 0]) {
  if (LEGGERI) { s *= larga; if (gonfia) { const g = f; f = (x, y, z) => g(x, y, z) - s * gonfia; } } // quel che e' sottile s'ispessisce un filo, altrimenti la maglia larga lo buca
  const n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / s) + 1), [nx, ny, nz] = n;
  const v = new Float32Array(nx * ny * nz);
  for (let k = 0, q = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++, q++) v[q] = f(lo[0] + i * s, lo[1] + j * s, lo[2] + k * s);
  const id = new Int32Array(v.length).fill(-1), pos = [], idx = [], sx = 1, sy = nx, sz = nx * ny;
  const A = [0, sx, sy, sx + sy, sz, sz + sx, sz + sy, sz + sx + sy];
  const L = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const q = i + j * sy + k * sz; let m = 0;
    for (let c = 0; c < 8; c++) if (v[q + A[c]] < 0) m |= 1 << c;
    if (!m || m === 255) continue;
    let x = 0, y = 0, z = 0, c = 0;
    for (const [a, b] of L) {
      if (((m >> a) & 1) === ((m >> b) & 1)) continue;
      const va = v[q + A[a]], t = va / (va - v[q + A[b]]);
      x += (a & 1) + t * ((b & 1) - (a & 1)); y += ((a >> 1) & 1) + t * (((b >> 1) & 1) - ((a >> 1) & 1)); z += (a >> 2) + t * ((b >> 2) - (a >> 2)); c++;
    }
    id[q] = pos.length / 3; pos.push(lo[0] + (i + x / c) * s, lo[1] + (j + y / c) * s, lo[2] + (k + z / c) * s);
  }
  const faccia = (a, b, c, d, giro) => { if (giro) idx.push(a, b, c, a, c, d); else idx.push(a, c, b, a, d, c); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const q = i + j * sy + k * sz, d = v[q] < 0;
    if (d !== v[q + sx] < 0) faccia(id[q - sy - sz], id[q - sz], id[q], id[q - sy], d);
    if (d !== v[q + sy] < 0) faccia(id[q - sx - sz], id[q - sx], id[q], id[q - sz], d);
    if (d !== v[q + sz] < 0) faccia(id[q - sx - sy], id[q - sy], id[q], id[q - sx], d);
  }
  const nor = new Float32Array(pos.length), e = s * 0.5;
  for (let q = 0; q < pos.length; q += 3) for (let giro = 0; giro < 3; giro++) { // riporta i vertici sulla superficie vera
    const x = pos[q], y = pos[q + 1], z = pos[q + 2];
    let gx = f(x + e, y, z) - f(x - e, y, z), gy = f(x, y + e, z) - f(x, y - e, z), gz = f(x, y, z + e) - f(x, y, z - e);
    const l = hypot(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l;
    if (giro === 2) { nor[q] = gx; nor[q + 1] = gy; nor[q + 2] = gz; break; }
    const d = cl(f(x, y, z) / max(l / (2 * e), 0.35), -s * 0.5, s * 0.5);
    pos[q] -= gx * d; pos[q + 1] -= gy * d; pos[q + 2] -= gz * d;
  }
  return { pos, nor, idx };
}

// --------------------------------------------------------------- scheletro ---
const OSSA = ['bacino', 'vita', 'petto', 'collo', 'testa', 'spallaL', 'omeroL', 'avambraccioL', 'manoL', 'spallaR', 'omeroR', 'avambraccioR', 'manoR', 'cosciaL', 'stincoL', 'piedeL', 'cosciaR', 'stincoR', 'piedeR', 'faldaA', 'faldaD', 'manicaL', 'manicaR'];
const PADRE = [-1, 0, 1, 2, 3, 2, 5, 6, 7, 2, 9, 10, 11, 0, 13, 14, 0, 16, 17, 0, 0, 7, 11];

function scheletro(c) {
  const H = c.alto, S = 0.18 * c.spalle, d = [0.74, -0.6726, 0];
  const sp = [S, 1.405 * H, -0.01], go = [sp[0] + d[0] * 0.285 * H, sp[1] + d[1] * 0.285 * H, -0.012], po = [go[0] + d[0] * 0.262 * H, go[1] + d[1] * 0.262 * H, 0.002];
  const an = [0.092, 0.925 * H, 0], gi = [0.1, 0.505 * H, 0.012], ca = [0.105, 0.088 * H, -0.018];
  const g = { bacino: [0, 0.965 * H, 0], vita: [0, 1.07 * H, -0.005], petto: [0, 1.235 * H, -0.012], collo: [0, 1.475 * H, -0.03], testa: [0, 1.565 * H, -0.015], spallaL: [0.045, 1.43 * H, -0.01], omeroL: sp, avambraccioL: go, manoL: po, cosciaL: an, stincoL: gi, piedeL: ca, faldaA: [0, 0.98 * H, 0.09], faldaD: [0, 0.98 * H, -0.1], manicaL: [mix(go[0], po[0], 0.45), mix(go[1], po[1], 0.45), 0] };
  for (const k of Object.keys(g)) if (k.endsWith('L')) g[k.slice(0, -1) + 'R'] = [-g[k][0], g[k][1], g[k][2]];
  return g;
}

/** Pesi di un vertice: quanto è vicino ai segmenti delle ossa ammesse. */
function pesatore(g, ammesse, duro = 5) {
  const dir = (a, b, k = 1) => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
  const seg = { bacino: [g.bacino, [0, 0.88, 0]], vita: [g.vita, g.petto], petto: [g.petto, [0, g.collo[1] - 0.05, -0.02]], collo: [g.collo, g.testa], testa: [g.testa, [0, g.testa[1] + 0.12, 0]] };
  for (const s of ['L', 'R']) {
    seg['spalla' + s] = [g['spalla' + s], dir(g['spalla' + s], g['omero' + s], 0.8)]; seg['omero' + s] = [g['omero' + s], g['avambraccio' + s]];
    seg['avambraccio' + s] = [g['avambraccio' + s], g['mano' + s]]; seg['mano' + s] = [g['mano' + s], dir(g['avambraccio' + s], g['mano' + s], 1.5)];
    seg['coscia' + s] = [g['coscia' + s], g['stinco' + s]]; seg['stinco' + s] = [g['stinco' + s], g['piede' + s]];
    seg['piede' + s] = [g['piede' + s], [g['piede' + s][0], 0.03, 0.14]];
  }
  const lista = ammesse.map((n) => [OSSA.indexOf(n), ...seg[n]]);
  return (x, y, z) => {
    const w = lista.map(([i, a, b]) => [i, 1 / (caps(x, y, z, a, b, 0) + 0.012) ** duro]).sort((p, q) => q[1] - p[1]).slice(0, 4);
    const t = w.reduce((s, p) => s + p[1], 0);
    return w.map(([i, v]) => [i, v / t]);
  };
}

// ------------------------------------------------------------------- testa ---
/** Volto dai punti della foto: tutto in metri, origine a metà tra gli occhi, x verso la sinistra del personaggio. */
function misureVolto(v) {
  const [o1, o2] = v.occhi, k = 0.063 / (o2[0] - o1[0]), cx = (o1[0] + o2[0]) / 2, cy = (o1[1] + o2[1]) / 2;
  const Y = (y) => (cy - y) * k * (v.stira ?? 1);
  return { k, cx, cy, naso: Y(v.naso[1]), bocca: Y(v.bocca[1]), mento: Y(v.mento), attacc: Y(v.attaccatura), guancia: ((v.guance[1] - v.guance[0]) * k) / 2, mandib: ((v.mandibola[1] - v.mandibola[0]) * k) / 2, naL: (v.largoNaso * k) / 2, boL: (v.largaBocca * k) / 2, gatto: v.gatto };
}

function testa(m, collo) {
  const cima = 0.122, my = m.mento, nb = m.naso, bo = m.bocca, G = m.guancia, J = m.mandib;
  const cranio = (x, y, z) => {
    let d = elli(x, y, z, 0, 0.034, -0.092, G * 1.04, cima - 0.034, 0.096);
    d = smin(d, elli(x, y, z, 0, 0.038, -0.052, G * 0.9, 0.056, 0.05), 0.04);
    return d;
  };
  const f = (X, y, z, orecchie = true) => {
    const x = abs(X);
    if (m.gatto) { // testa del Gatto Dorato: una palla larga con due orecchie a punta
      let d = smin(elli(x, y, z, 0, -0.012, -0.075, 0.128, 0.1, 0.1), elli(x, y, z, 0.03, -0.045, -0.005, 0.045, 0.034, 0.035), 0.03);
      let o = caps(x, y, z, [0.078, 0.055, -0.075], [0.102, 0.135, -0.075], 0.036, 0.006); o = smax(o, -elli(x, y, z, 0.092, 0.085, -0.04, 0.018, 0.034, 0.02), 0.005);
      d = smin(d, o, 0.014); d = smin(d, elli(x, y, z, 0, -0.022, 0.0325, 0.0075, 0.0055, 0.006), 0.002);
      return smin(d, caps(x, y, z, [0, -0.08, -0.09], [0, -0.24, -0.11], 0.06, 0.062), 0.02);
    }
    let d = cranio(x, y, z);
    d = smin(d, elli(x, y, z, 0, my * 0.42, -0.052, G * 0.95, abs(my) * 0.62, 0.052), 0.035); // massa del viso
    d = smin(d, caps(x, y, z, [J * 0.74, my * 0.6, -0.072], [0.011, my + 0.019, -0.013], 0.015, 0.0165), 0.024); // mandibola
    d = smin(d, elli(x, y, z, 0, my + 0.018, -0.006, 0.02, 0.0165, 0.0165), 0.022); // mento
    d = smin(d, elli(x, y, z, G * 0.56, nb * 0.58, -0.02, 0.021, 0.0145, 0.018), 0.018); // zigomi
    d = smin(d, caps(x, y, z, [0.012, 0.0165, 0.0005], [0.045, 0.0165, -0.0155], 0.0085, 0.007), 0.016); // arcata
    d = smax(d, -elli(x, y, z, 0.0305, -0.001, 0.0095, 0.0185, 0.0115, 0.0125), 0.013); // orbite
    d = smin(d, sfera(x, y, z, 0.0315, 0, -0.0145, 0.0122), 0.0025); // bulbo
    d = smin(d, max(sfera(x, y, z, 0.0315, 0.0005, -0.0145, 0.0137), 0.0042 - y + abs(x - 0.0315) * abs(x - 0.0315) * 12), 0.002); // palpebra
    d = smin(d, max(sfera(x, y, z, 0.0315, -0.0005, -0.0145, 0.0132), y + 0.0052 - abs(x - 0.0315) * abs(x - 0.0315) * 8), 0.002);
    // naso: dorso, punta, ali, narici
    d = smin(d, caps(x, y, z, [0, 0.009, 0.001], [0, nb + 0.0075, 0.0175], 0.0058, 0.0072), 0.011);
    d = smin(d, sfera(x, y, z, 0, nb + 0.0045, 0.0185, 0.0088), 0.007);
    d = smin(d, elli(x, y, z, m.naL * 0.72, nb + 0.0015, 0.0085, 0.0062, 0.0066, 0.0088), 0.005);
    d = smax(d, -elli(x, y, z, m.naL * 0.42, nb - 0.0062, 0.0135, 0.0034, 0.0035, 0.0052), 0.0025);
    // bocca
    d = smin(d, elli(x, y, z, 0, bo + 0.001, -0.012, m.boL * 1.18, 0.0205, 0.0195), 0.016);
    const qx = x / m.boL, arco = -0.012 * qx * qx * 0.55;
    d = smin(d, max(elli(x, y, z, 0, bo + 0.0042, 0.0052 + arco, m.boL * 0.98, 0.0048, 0.0052), 0), 0.0045);
    d = smin(d, elli(x, y, z, 0, bo - 0.0056, 0.0042 + arco, m.boL * 0.84, 0.0056, 0.0056), 0.0045);
    d = smax(d, -elli(x, y, z, 0, bo - 0.0002, 0.0115 + arco, m.boL * 1.02, 0.0011, 0.0062), 0.0022);
    d = smax(d, -elli(x, y, z, 0, (nb + bo) / 2 - 0.001, 0.0145, 0.003, 0.0062, 0.0042), 0.004);
    // orecchie
    if (orecchie) { const ex = x - (G * 1.0), ey = y + 0.012, ez = z + 0.088, a = 0.42, c = cos(a), s = sin(a), qx1 = c * ex + s * ez, qz = -s * ex + c * ez;
      let o = elli(qx1, ey, qz, 0.004, 0, -0.004, 0.0062, 0.031, 0.0185); o = smax(o, -elli(qx1, ey, qz, 0.0105, 0.003, 0.001, 0.0066, 0.019, 0.0105), 0.004);
      o = smin(o, elli(qx1, ey, qz, 0.0045, -0.001, 0.0125, 0.0045, 0.006, 0.0045), 0.004); d = smin(d, o, 0.006); }
    // collo con i due muscoli davanti
    const c0 = [0, my * 0.72, -0.088], c1 = [0, my - 0.135, -0.112];
    d = smin(d, caps(x, y, z, c0, c1, 0.05 * collo, 0.058 * collo), 0.022);
    d = smin(d, caps(x, y, z, [G * 0.72, my * 0.42, -0.098], [0.014, my - 0.105, -0.052], 0.012, 0.011), 0.022);
    d = smin(d, sfera(x, y, z, 0, my - 0.04, -0.054, 0.009), 0.02);
    return d;
  };
  return { f, cranio };
}

/** Zona dei capelli: positiva dentro la chioma, negativa sulla pelle. */
function zonaCapelli(m, stile) {
  if (stile === 'berretto' || stile === 'calvo') return () => -1;
  if (stile === 'lungo') return (X, y, z) => { // riga in mezzo, i capelli scendono davanti alle orecchie
    const q = abs(X) / m.guancia, h1 = y - m.attacc + 0.03 * q * q, h2 = -0.03 - 0.012 * ss(0.03, -0.06, y) - z;
    return min(mix(h1, max(h1, h2), max(ss(0.6, 1, q), ss(-0.05, -0.09, z))), y + 0.12);
  };
  if (stile === 'caschetto') return (X, y, z) => { // ciuffo che scende di lato, orecchie coperte
    const q = abs(X) / m.guancia, fronte = m.attacc - 0.044 * ss(-0.012, 0.05, X) - 0.012 * ss(0.01, 0.05, -X), lato = max(ss(0.55, 1, q), ss(-0.05, -0.09, z)), h1 = y - fronte, h2 = -0.036 - z;
    return min(mix(h1, max(h1, h2), lato), y + 0.062 + 0.02 * ss(-0.09, -0.15, z));
  };
  return (X, y, z) => {
    const x = abs(X), q = x / m.guancia;
    const punta = stile === 'indietro' ? 0.012 * exp(-(((x) / 0.012) ** 2)) - 0.012 * exp(-(((x - 0.036) / 0.016) ** 2)) : 0.004 * exp(-(((x - 0.034) / 0.02) ** 2));
    const fronte = m.attacc - punta - q * q * 0.018; // quota dell'attaccatura
    const lato = max(ss(0.42, 1.0, q), ss(-0.06, -0.1, z)); // dalle tempie in giù l'attaccatura scende davanti all'orecchio
    const davanti = -0.05 - 0.018 * ss(0.05, -0.02, y);
    const h1 = y - fronte, h2 = davanti - z, giu = y + 0.03 + 0.045 * ss(-0.085, -0.13, z);
    return min(mix(h1, max(h1, h2), lato), max(giu, h1 - 0.2));
  };
}

function capelli(p, m, t) {
  const st = p.capelli.taglio, zona = zonaCapelli(m, st), sp = p.capelli.spesso;
  const nodo = st === 'basso' ? [0, 0.002, -0.2] : [0, 0.112, -0.146], legati = st === 'crocchia' || st === 'basso';
  if (st === 'berretto') return (x, y, z) => { // berretto di lana: calotta morbida e risvolto a coste
    const bordo = mix(0.041, -0.036, ss(-0.012, -0.078, z)), a = atan2(x, z + 0.085), risvolto = ss(bordo + 0.05, bordo + 0.044, y);
    let d = smin(elli(x, y, z, 0, 0.04, -0.09, m.guancia * 1.04 + 0.011, 0.104, 0.112), elli(x, y, z, 0, 0.088, -0.096, m.guancia * 0.8, 0.066, 0.08), 0.03);
    d = min(d, t.f(x, y, z, false) - 0.008) - risvolto * 0.0055 - 0.0011 * abs(sin(a * 46)) * (0.5 + 0.5 * risvolto) - (1 - risvolto) * 0.003 * piega(a * 2, y * 22, 4);
    return smax(d, bordo - y, 0.005);
  };
  if (st === 'calvo') return () => 1;
  if (st === 'lungo' || st === 'ricci') { // imbottitura liscia sotto le ciocche: calotta e, se è lunga, la massa dietro le spalle
    const { lungo = 0 } = p.capelli, G = m.guancia;
    return (x, y, z) => {
      const k = zona(x, y, z); let d = t.f(x, y, z, false) - sp * 0.75 * ss(-0.002, 0.03, k) + 0.004 * ss(0.004, -0.004, k);
      if (lungo > 0.12) {
        const g = cl(-y / lungo), cz = -0.1 - 0.08 * ss(0.05, 0.8, g), rx = G * 1.02 + 0.01 * sin(g * PI) - 0.02 * g, rz = 0.088 - 0.055 * ss(0.1, 0.8, g);
        let q = (hypot(x / rx, (z - cz) / rz) - 1) * min(rx, rz) * 0.9; q = smax(q, z + 0.07 + 0.02 * ss(-0.06, -0.12, y), 0.012);
        d = smin(d, smax(smax(q, y - 0.045, 0.02), 0.05 - lungo - y, 0.02), 0.014);
      }
      return d;
    };
  }
  return (x, y, z) => {
    const base = t.f(x, y, z, false), k = zona(x, y, z) - 0.03 * exp(-(((y + 0.014) / 0.03) ** 2) - ((z + 0.078) / 0.017) ** 2);
    // ciocche: solchi che corrono dalla fronte alla nuca, convergendo verso il nodo
    const cx = legati ? nodo[0] : 0, cy = legati ? nodo[1] - 0.03 : 0.0, a = atan2(x - cx, y - cy);
    const c1 = piega(a * 13, z * 7, 3), c2 = piega(a * 31 + 5, z * 13, 9), vol = st === 'indietro' ? 0.006 * ss(0.03, 0.09, y) * ss(-0.02, -0.06, z) : st === 'corto' ? (p.cappello ? 0.006 : -0.45 * sp) * ss(0.03, 0.08, y) : st === 'caschetto' ? 0.012 * ss(0, 0.08, y) + 0.004 * ss(0.4, 1, abs(x) / m.guancia) : 0;
    let d = base - (sp + vol) * ss(-0.002, 0.026, k) + 0.004 * ss(0.004, -0.004, k) - (c1 * 0.0016 + c2 * 0.0008) * ss(0, 0.012, k);
    if (st === 'coda') { // coda lunga sulla schiena, legata alla nuca
      const o = piega(x * 90, y * 9, z * 90) * 0.0022;
      d = smin(d, smin(caps(x, y, z, [0, 0.0, -0.186], [0, -0.07, -0.222], 0.016, 0.02), caps(x, y, z, [0, -0.07, -0.222], [0, -0.27, -0.205], 0.021, 0.008), 0.012) - o, 0.01);
    }
    if (legati) {
      const nx = x - nodo[0], ny = y - nodo[1] - 0.012, nz = z - nodo[2] - 0.002, g = atan2(nx, ny);
      d = smin(d, elli(nx, ny, nz, 0, 0.0, -0.012, 0.027, 0.025, 0.024) - 0.0026 * piega(g * 3 + nz * 60, nz * 30, 1), 0.006);
    }
    return d;
  };
}

const CIOCCHE = { // quante, lunghezza, raggio e passo del ricciolo, spessore, peso
  corto: { n: 1700, L: 0.03, R: 0, passo: 1, w: 0.0026, peso: 0.25, punti: 4 },
  ricci: { n: 640, L: 0.06, R: 0.0062, passo: 0.024, w: 0.0036, peso: 0.8 },
  lungo: { n: 620, L: 0.3, R: 0, passo: 1, w: 0.0042, peso: 0.9, punti: 13 },
};
/** Ciocche vere: ognuna nasce dal cuoio capelluto, scivola sulla testa e sulle spalle, e se serve gira a ricciolo. */
function ciocche(p, m, t, corpo) {
  const st = p.capelli.taglio, c = { ...CIOCCHE[st] }, zona = zonaCapelli(m, st), { lungo = 0, riccio = st === 'ricci' ? 1 : 0, onda = 0 } = p.capelli, G = m.guancia;
  if (riccio) { c.L = max(c.L, lungo + 0.03); if (st === 'lungo') Object.assign(c, CIOCCHE.ricci, { L: lungo + 0.04 }); if (c.L > 0.1) { c.n = 360; c.R = 0.0085; c.passo = 0.036; c.w = 0.0052; } } else if (st === 'lungo') c.L = lungo + 0.09;
  if (onda) { c.R = 0.0065 * onda; c.passo = 0.075; c.punti = 22; c.n = 460; c.w = 0.0048; }
  if (LEGGERI) { c.n = Math.round(c.n * 0.5); c.w *= 1.45; c.punti = max(4, Math.round(c.punti * 0.6)); } // metà ciocche, più grosse
  const f = (x, y, z) => t.f(x, y, z, false), pos = [], nor = [], idx = [], luce = [], C = [0, 0.03, -0.09], lati = LEGGERI ? 3 : 4;
  const grad = (F, q) => { const e = 0.001, g = [F(q[0] + e, q[1], q[2]) - F(q[0] - e, q[1], q[2]), F(q[0], q[1] + e, q[2]) - F(q[0], q[1] - e, q[2]), F(q[0], q[1], q[2] + e) - F(q[0], q[1], q[2] - e)], l = hypot(...g) || 1; return g.map((v) => v / l); };
  const norma = (v) => { const l = hypot(...v) || 1; return v.map((q) => q / l); }, croce = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  for (let i = 0; i < c.n; i++) {
    const u = 1 - (2 * (i + 0.5)) / c.n, a = i * 2.39996, s = sqrt(1 - u * u), D = [cos(a) * s, u, sin(a) * s], c1 = h3(i, 1, 7), c2 = h3(i, 2, 9), c3 = h3(i, 5, 3);
    let q = C.map((v, k) => v + D[k] * 0.2); for (let k = 0; k < 40; k++) { const d = f(...q); if (d < 0.0004) break; q = q.map((v, j) => v - D[j] * d * 0.9); }
    const z0 = zona(...q); if (z0 < 0.002) continue;
    const n0 = grad(f, q), bordo = ss(0.002, 0.03, z0), L = c.L * (st === 'corto' ? (0.55 + 0.45 * bordo) * (0.4 + 0.85 * ss(0.03, 0.09, q[1])) : (0.8 + 0.35 * c2) * (riccio ? mix(1, 0.5, ss(0.55, 0.95, n0[1])) : 1)) * (p.capelli.volume ?? 1);
    let N = c.R ? max(6, Math.round((L / c.passo) * (LEGGERI ? 5 : 6.5))) : c.punti, h = L / N, lato = q[0] >= 0 ? 1 : -1;
    // pettine: direzione voluta, stesa sulla pelle e appena sollevata
    const alto = ss(0.035, 0.085, q[1]), pet = st === 'corto' ? [mix(0, 0.45, alto) + (c1 - 0.5) * 0.5, mix(-1, 0.25, alto), mix(-0.45, 0.8, alto) + (c2 - 0.5) * 0.4] : riccio && n0[1] > 0.8 ? [q[0] * 30 + (c1 - 0.5) * 0.9, 0, (q[2] + 0.085) * 30 + (c3 - 0.5) * 0.9] : riccio ? [lato * 0.7 * ss(0.012, 0.06, abs(q[0])) + (c1 - 0.5) * 1.4, -0.2 + (c2 - 0.5) * 1.2, -0.15 + (c3 - 0.5) * 1.4] : [lato, 0, -0.45 + (c1 - 0.5) * 0.3];
    const su = pet[0] * n0[0] + pet[1] * n0[1] + pet[2] * n0[2], alza = st === 'corto' ? 0.1 + 0.42 * alto : riccio ? mix(0.5, 0.12, ss(0.5, 0.9, n0[1])) : 0.12;
    let dir = norma(pet.map((v, k) => v - n0[k] * su + n0[k] * alza));
    const strato = (st === 'corto' ? 0.002 : 0.005) + c3 * (st === 'corto' ? 0.004 : riccio ? 0.012 + (p.capelli.gonfio ?? 0) * 0.7 : 0.007), linea = [q];
    for (let k = 1; k <= N; k++) {
      dir = norma([dir[0] * 0.9, dir[1] * 0.9 - c.peso * h * 40, dir[2] * 0.9]);
      let w = q.map((v, j) => v + dir[j] * h);
      for (let giro = 0; giro < 2; giro++) {
        const d = f(...w), off = strato * min(1, k / 3); if (d < off) { const g = grad(f, w); w = w.map((v, j) => v + g[j] * (off - d)); }
        const b = w[1] > -0.12 ? 1 : corpo(...w); if (b < 0.01 + strato * 0.5) { const g = grad(corpo, w); w = w.map((v, j) => v + g[j] * (0.01 + strato * 0.5 - b)); }
        if (st !== 'corto' && w[1] < -0.1) { const l = G + 0.034 + strato; w[0] = cl(w[0], -l, l); } // cadono dritte, non si aprono sulle spalle
        if (st !== 'corto' && w[1] < 0.03 && w[2] > -0.045) w[2] = mix(w[2], -0.05, 0.6);
      }
      if (st !== 'corto' && w[2] > -0.07 && w[1] < m.attacc - 0.012 && abs(w[0]) < G * 0.93) break; // davanti al viso la ciocca finisce: è la frangia
      dir = norma(w.map((v, j) => v - q[j])); q = w; linea.push(q);
    }
    N = linea.length - 1; if (N < 3) continue;
    const base = pos.length / 3, fase = c2 * 6.3, verso = c1 > 0.5 ? 1 : -1;
    for (let k = 0; k <= N; k++) {
      const T = norma(linea[min(N, k + 1)].map((v, j) => v - linea[max(0, k - 1)][j])), A = norma(croce(T, abs(T[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), B = croce(T, A), g = k / N;
      const an = fase + verso * ((k * h) / c.passo) * 2 * PI, R = c.R * ss(0, 0.25, g) * (0.75 + 0.5 * c3), O = linea[k].map((v, j) => v + (A[j] * cos(an) + B[j] * sin(an)) * R), w = c.w * (0.8 + 0.5 * c1) * (g < 0.15 ? mix(0.7, 1, g / 0.15) : 1) * (1 - 0.72 * ss(0.55, 1, g));
      for (let l = 0; l < lati; l++) { const e = (l / lati) * 2 * PI + (c.R ? an : c1 * 2), n = A.map((v, j) => v * cos(e) + B[j] * sin(e)), piatto = c.R ? 1 : 1 + 0.9 * abs(cos((l / lati) * 2 * PI)); pos.push(...O.map((v, j) => v + n[j] * w * piatto)); nor.push(...n); luce.push(cl(0.45 + 0.4 * ss(0, 0.5, g) + 0.35 * (strato / 0.02) * c3)); }
      if (k) for (let l = 0; l < lati; l++) { const a0 = base + (k - 1) * lati + l, a1 = base + (k - 1) * lati + ((l + 1) % lati), b0 = a0 + lati, b1 = a1 + lati; idx.push(a0, a1, b0, a1, b1, b0); }
    }
  }
  return { pos, nor, idx, luce };
}

/** Barba: ispessisce la pelle dove cresce, con i baffi e, se lunga, la ciocca che scende dal mento. */
function barba(p, m, t) {
  const { spesso, lungo = 0, pizzo = false } = p.barba, nb = m.naso, bo = m.bocca, my = m.mento;
  const zona = (X, y, z) => {
    const x = abs(X), w = m.boL * 1.15, alto = x < w ? nb - 0.0065 - 0.004 * (x / w) : mix(nb - 0.0105, -0.016, ss(w, m.guancia * 0.98, x) ** 1.6);
    const bocca = (max(x / (m.boL * 0.98), abs(y - bo + 0.001) / 0.0088) - 1) * 0.012;
    return min(alto - y, y - my + 0.016 - 0.02 * ss(0, m.mandib, x), z + 0.088, bocca, pizzo ? m.boL * 1.32 - x : 1);
  };
  const f = (x, y, z) => {
    const k = zona(x, y, z), pelo = piega(x * 150, y * 42, z * 90) * 0.0016 + piega(x * 330, y * 80, z * 200) * 0.0008;
    let d = t.f(x, y, z, false) - (spesso + pelo) * ss(-0.001, 0.009, k) + 0.004 * ss(0.002, -0.004, k);
    if (lungo) { // il ciuffo parte dal mento e si assottiglia
      const g = cl((my + 0.012 - y) / (lungo + 0.02)), L = pizzo ? 0.022 : 0.036; let c = caps(x, y, z, [0, my + 0.012, -0.016], [0, my - lungo, -0.004 + 0.012 * lungo / 0.2], L, lungo > 0.1 ? 0.006 : L * 0.55);
      c -= piega(x * 95 + sin(y * 30), y * 7, z * 95) * 0.004 * (0.4 + g) + piega(x * 210, y * 14, z * 210) * 0.0014; d = smin(d, c, 0.014);
    }
    return d;
  };
  return { f, zona };
}

/** Copricapi: basco dei maestri antichi, cappellino con la visiera girata, cappuccio. */
function cappello(p, m, t) {
  const G = m.guancia, tipo = p.cappello.tipo;
  if (tipo === 'basco') return (x, y, z) => {
    const Y = y - 0.058 + (z + 0.09) * -0.16, a = atan2(x, z + 0.092), r = hypot(x / 0.98, (z + 0.092) / 1.13);
    let d = hypot((r - 0.085) * 0.92, Y - 0.014) - 0.031 - 0.0022 * piega(a * 3.2, Y * 22, r * 20);
    d = smin(d, elli(x, Y, z, 0, 0.026, -0.096, 0.097, 0.046, 0.11), 0.012);
    return smin(d, max(hypot(max(abs(r - 0.0715) - 0.003, 0), max(abs(Y + 0.018) - 0.013, 0)) - 0.0015, -Y - 0.04), 0.002);
  };
  if (tipo === 'visiera') return (x, y, z) => {
    const Y = y - 0.046 - (z + 0.02) * 0.1, a = atan2(x, z + 0.088);
    let d = min(elli(x, y, z, 0, 0.044, -0.09, G * 1.04 + 0.011, 0.092, 0.111), t.f(x, y, z, false) - 0.0075) - 0.0009 * ss(0.94, 1, abs(sin(a * 3)));
    d = smax(d, -Y, 0.004);
    const v = max(hypot(x / 0.072, (z + 0.19) / 0.074) - 1, 0) * 0.07 + max(abs(Y - 0.004 + (z + 0.19) * -0.28 + x * x * 5) - 0.0022, 0) - 0.0012; // la visiera sta sulla nuca
    return smin(d, max(v, z + 0.17), 0.004);
  };
  return (x, y, z) => { // cappuccio: guscio morbido, aperto davanti, che si appoggia sulle spalle
    const X = abs(x), giu = ss(-0.07, -0.2, y), a = atan2(x, y);
    let c = smin(elli(x, y, z, 0, 0.03, -0.098, G + 0.03, 0.122, 0.13), caps(x, y, z, [0, -0.06, -0.115], [0, -0.19, -0.105], G + 0.028, G + 0.052), 0.05) - 0.006 * piega(X * 14, y * 9, z * 11) * (0.5 + giu);
    let d = max(c, -c - 0.013);
    const bocca = hypot(X / (G + 0.013), (y + 0.012) / (y > 0 ? 0.098 : 0.128)) - 1; // apertura del viso
    d = smax(d, -max(bocca * 0.07, -z - 0.03 - 0.02 * ss(0.02, 0.1, y)), 0.008);
    d = min(d, hypot(bocca * 0.07 - 0.004, max(c, 0) * 0.8) + (z < -0.05 ? 1 : 0) - 0.0052); // orlo
    return smax(d, -0.205 - 0.02 * rum(a * 3, 1, 1) - y, 0.006);
  };
}

/** Corona luminosa di rami intrecciati. */
const corona = (m) => (x, y, z) => { const a = atan2(x, z + 0.088), r = hypot(x / (m.guancia * 1.02 + 0.02), (z + 0.088) / 0.116); let d = 9; for (const s of [1, -1]) d = min(d, hypot((r - 1) * 0.085 - 0.003 * s * cos(a * 7), y - 0.052 - 0.006 * s * sin(a * 7)) - 0.0024); const s = abs(sin(a * 10)); return min(d, max(hypot((r - 1) * 0.085, y - 0.052) - 0.0145 * ss(0.9, 1, s), 0.0014 - 0.003 * ss(0.94, 1, s))) * 0.8; };

/** Montatura a due lenti con ponte e stanghette, e le lenti sottili. */
function occhiali(p, m) {
  const { largo = 0.0255, alto = 0.0175, tondo = 0.009, filo = 0.0021, cx = 0.0335, cy = -0.0025 } = p, Z = (x) => 0.0185 - x * x * 2.6;
  const lente = (X, y) => { const a = max(abs(X - cx) - largo + tondo, 0), b = max(abs(y - cy) - alto + tondo, 0); return hypot(a, b) - tondo; };
  return {
    montatura: (x, y, z) => { const X = abs(x), d = hypot(max(abs(lente(X, y)) - filo * 0.55, 0), max(abs(z - Z(X)) - filo * 0.4, 0)) - filo * 0.6;
      const e = m.guancia * 1.03 + 0.004, z0 = Z(cx + largo); return min(d, caps(X, y, z, [0, cy + alto * 0.5, 0.0215], [cx - largo, cy + alto * 0.4, Z(cx - largo)], filo), caps(X, y, z, [cx + largo, cy + alto * 0.62, z0], [e, 0.005, z0 - 0.02], filo), caps(X, y, z, [e, 0.005, z0 - 0.02], [e, 0.003, -0.094], filo * 0.9)); },
    lenti: (x, y, z) => { const X = abs(x); return max(lente(X, y), abs(z - Z(X)) - 0.0012); },
  };
}

// -------------------------------------------------------------------- mani ---
// Spazio della mano: polso nell'origine, dita verso +y, palmo verso +z, pollice verso -x (mano sinistra).
const MANI = {
  palmo(x, y, z) {
    let d = elli(x, y, z, 0, 0.048, 0, 0.041, 0.056, 0.0155);
    d = smin(d, elli(x, y, z, -0.022, 0.032, 0.008, 0.017, 0.028, 0.012), 0.012);
    d = smin(d, caps(x, y, z, [0, -0.03, 0], [0, 0.02, 0], 0.024, 0.026), 0.02);
    const L = [0.072, 0.08, 0.075, 0.058];
    for (let i = 0; i < 4; i++) {
      const X = -0.03 + i * 0.0198, a = [X, 0.086 - abs(i - 1.2) * 0.003, -0.002], c = [X * 1.04, a[1] + L[i] * 0.5, 0.001], e = [X * 1.02, a[1] + L[i], 0.009];
      d = smin(d, min(caps(x, y, z, a, c, 0.0098, 0.0088), caps(x, y, z, c, e, 0.0088, 0.0074)), 0.0045);
    }
    const p = min(caps(x, y, z, [-0.03, 0.022, 0.006], [-0.05, 0.062, 0.012], 0.0125, 0.0108), caps(x, y, z, [-0.05, 0.062, 0.012], [-0.047, 0.092, 0.012], 0.0106, 0.0086));
    return smin(d, p, 0.009);
  },
  guanto(x, y, z) {
    let d = elli(x, y, z, 0, 0.07, 0.01, 0.06, 0.07, 0.05);
    d = smin(d, elli(x, y, z, 0, 0.055, 0.034, 0.05, 0.045, 0.03), 0.02);
    d = smin(d, caps(x, y, z, [-0.045, 0.03, 0.02], [-0.045, 0.085, 0.036], 0.021, 0.019), 0.006);
    d = smin(d, caps(x, y, z, [0, -0.035, 0], [0, 0.03, 0], 0.041, 0.042), 0.012);
    d -= 0.0015 * piega(x * 30, y * 40, z * 30);
    return min(d, max(caps(x, y, z, [0, -0.035, 0], [0, 0.03, 0], 0.044, 0.044), abs(y + 0.016) - 0.012));
  },
  pugno(x, y, z) {
    let d = elli(x, y, z, 0, 0.046, -0.002, 0.041, 0.052, 0.018);
    d = smin(d, caps(x, y, z, [0, -0.03, 0], [0, 0.02, 0], 0.024, 0.026), 0.02);
    d = smin(d, elli(x, y, z, 0, 0.06, 0.012, 0.034, 0.026, 0.02), 0.01);
    for (let i = 0; i < 4; i++) {
      const X = -0.0305 + i * 0.0198, g = 1 - i * 0.05, a = [X, 0.088 - abs(i - 1) * 0.003, -0.007], b = [X, 0.094 - i * 0.002, 0.029 * g], c = [X, 0.062, 0.041 * g], e = [X, 0.05, 0.026];
      d = smin(d, min(caps(x, y, z, a, b, 0.0112, 0.0104), caps(x, y, z, b, c, 0.0102, 0.0096), caps(x, y, z, c, e, 0.0094, 0.009)), 0.0032);
    }
    const p = min(caps(x, y, z, [-0.03, 0.02, 0.006], [-0.043, 0.05, 0.03], 0.0125, 0.0112), caps(x, y, z, [-0.043, 0.05, 0.03], [-0.012, 0.064, 0.0515], 0.0108, 0.009));
    return smin(d, p, 0.006);
  },
};

// ------------------------------------------------------------------- abiti ---
function abiti(p, g, occhi) {
  const c = p.corpo, L = c.largo, P = c.pancia, H = c.alto, gilet = p.abito.tipo === 'gilet', zip = p.abito.tipo === 'giubbotto', gi = p.abito.tipo === 'kimono', seno = c.seno ?? 0;
  // sezione del busto per quota: mezza larghezza, mezza profondità, centro in profondità
  const RX = curva([[0.74, 0.186 * L], [0.86, 0.184 * L], [0.98, 0.168 * L + P * 0.01], [1.08, 0.149 * L + P * 0.022], [1.2, 0.172 * L], [1.31, 0.18 * L], [1.38, 0.17 * L], [1.425, 0.128 * L], [1.46, 0.082], [1.485, 0.07], [1.53, 0.066]]);
  const RZ = curva([[0.74, 0.142 * L], [0.86, 0.138 * L], [0.98, 0.124 * L + P * 0.02], [1.08, 0.116 * L + P * 0.036], [1.2, 0.125 * L + P * 0.016 + seno * 0.7], [1.27, 0.127 * L + P * 0.006 + seno], [1.31, 0.126 * L + seno * 0.6], [1.38, 0.112 * L], [1.44, 0.088], [1.485, 0.072], [1.53, 0.066]]);
  const CZ = curva([[0.74, 0], [0.98, P * 0.012], [1.08, P * 0.02], [1.25, 0], [1.38, -0.014], [1.485, -0.028], [1.53, -0.026]]);
  const loft = (x, Y, z, gonfio = 0) => { const y = Y / H, a = RX(y) + gonfio, b = RZ(y) + gonfio, q = hypot(x / a, (z - CZ(y)) / b); return (q - 1) * min(a, b) * 0.92; };
  const braccio = (x, y, z, r) => { const X = abs(x); return smin(caps(X, y, z, [g.omeroL[0] - 0.035, g.omeroL[1] - 0.004, g.omeroL[2]], g.avambraccioL, r[0], r[1]), caps(X, y, z, g.avambraccioL, g.manoL, r[1], r[2]), 0.02); };
  const asse = [g.manoL[0] - g.omeroL[0], g.manoL[1] - g.omeroL[1]], lung = hypot(...asse), ux = asse[0] / lung, uy = asse[1] / lung;
  const lungo = (x, y) => ((abs(x) - g.omeroL[0]) * ux + (y - g.omeroL[1]) * uy) / lung; // 0 spalla, 1 polso
  const largaManica = (gilet ? [0.06, 0.07, 0.08] : zip ? [0.063, 0.06, 0.05] : gi ? [0.064, 0.074, 0.082] : [0.058, 0.066, 0.073]).map((r) => r * (c.braccia ?? 1)), fineManica = gilet ? 0.97 : gi ? 0.86 : 0.955, imbottita = p.abito.imbottito ?? 0;

  const pieghe = (x, y, z, forza = 1) => {
    const X = abs(x), lato = x > 0 ? 1 : 7, t = lungo(x, y), perp = (X - g.omeroL[0]) * -uy + (y - g.omeroL[1]) * ux;
    const m = ss(0.02, 0.22, t); // maniche
    const lunghe = piega(t * 2.6 + lato, perp * 15 + z * 6, z * 15 + lato);
    const anelli = piega(t * 11 + perp * 8 + lato, perp * 7, z * 7 + 3) * (exp(-(((t - 0.52) / 0.16) ** 2)) + 0.75 * exp(-(((t - 0.9) / 0.14) ** 2)));
    const mani = (lunghe * 0.007 + anelli * 0.0105) * m;
    const vita = exp(-(((y - 1.02 * H) / 0.1) ** 2)), sotto = ss(1.02 * H, 0.82 * H, y);
    const ascella = exp(-(((X - 0.15) / 0.07) ** 2) - ((y - 1.3 * H) / 0.1) ** 2);
    const tira = piega((X - 0.15) * 8 + (y - 1.3) * 11 + lato, (X * 0.7 - y) * 4, z * 5);
    const cade = piega(x * 13 + z * 5, y * 2.2, z * 13 + 11), busto = (cade * (0.0035 + sotto * 0.0075) + piega(y * 17 + x * 5, x * 4, z * 6) * vita * 0.006 + tira * ascella * 0.011) * (1 - m);
    // trapunta: canali orizzontali sul busto e lungo le maniche
    const tr = imbottita ? -imbottita * (abs(sin((m > 0.5 ? t * 15 : y * 38))) ** 0.5 - 0.6) : 0;
    return (mani + busto) * forza * (zip ? 0.72 : 1) + tr;
  };
  const busto = (x, y, z, gonfio = 0) => loft(x, y, z, gonfio);
  const orlo = (gilet ? 0.86 : zip ? 0.865 : 0.795) * H;
  const giacca = (x, y, z) => {
    const m = braccio(x, y, z, largaManica);
    let d = smin(busto(x, y, z), m, 0.075) - pieghe(x, y, z) + 0.004;
    d = smax(d, orlo - y - 0.004 * rum(x * 9, 0, z * 9), 0.006); // orlo in basso
    d = smax(d, (lungo(x, y) - fineManica) * lung, 0.005); // polsi
    d = smax(d, y - 1.468 * H - (z < -0.03 ? 0.006 : 0), 0.008); // scollo
    if (gi && z > 0) d = smax(d, 0.062 * ss(1.35 * H, 1.475 * H, y) - abs(x) + (y < 1.35 * H ? -0.02 : 0), 0.004); // scollo a V
    // vuota ai bordi: si vede l'interno della manica e della falda
    const t = lungo(x, y);
    if (t > 0.82) d = max(d, -(braccio(x, y, z, largaManica.map((r) => r - 0.011)) + ss(0.86, 0.82, t) * 0.05));
    if (y < orlo + 0.07) d = max(d, -(busto(x, y, z) + 0.013 + ss(orlo + 0.045, orlo + 0.07, y) * 0.1));
    return d;
  };
  const corpo = (x, y, z) => smin(busto(x, y, z), braccio(x, y, z, largaManica), 0.075); // senza pieghe: serve per appoggiarci sopra le cose
  const collo = (x, y, z) => { // colletto alla coreana, aperto di un dito davanti
    if (gi) return 1;
    if (zip) { // colletto alto della giacca, aperto a V sul davanti
      const Y = y / H, cy = cl(Y, 1.43, 1.525), q = hypot(x * 0.96, (z - CZ(cy)) * 0.94) - 0.079 * max(1, c.collo) - (cy - 1.43) * 0.06;
      const d = hypot(max(abs(q) - 0.0045, 0), max(abs(Y - 1.478) - 0.046, 0) * H) - 0.0035; return z > 0 ? smax(d, 0.003 + max(0, Y - 1.44) * 0.52 - abs(x), 0.005) : d;
    }
    const Y = y / H, cy = cl(Y, 1.45, 1.502), r = 0.0705 * max(1, c.collo) + (cy - 1.45) * -0.12, q = hypot(x, (z - CZ(cy)) * 0.98) - r;
    let d = hypot(max(abs(q) - 0.0035, 0), max(abs(Y - 1.476) - 0.026, 0) * H) - 0.0022;
    return z > 0 ? smax(d, 0.0045 + (Y - 1.45) * 0.09 - abs(x), 0.003) : d;
  };
  const giletF = (x, y, z) => {
    let d = busto(x, y, z, 0.0135) - 0.004 * piega(x * 11, y * 3, z * 9) - 0.003 * exp(-(((y - 1.03) / 0.07) ** 2)) * piega(y * 15, x * 4, 2);
    d = max(d, -busto(x, y, z, -0.006)); // solo un guscio
    const X = abs(x);
    d = smax(d, X - (0.163 * c.spalle - 0.02 * exp(-(((y - 1.3 * H) / 0.07) ** 2)) + 0.12 * ss(1.25 * H, 1.16 * H, y)), 0.012); // giromanica: sotto l'ascella il fianco è chiuso
    d = smax(d, 0.835 * H - y, 0.006);
    if (z > 0) d = smax(d, 0.012 + 0.052 * ss(1.2 * H, 1.45 * H, y) - X, 0.006); // aperto davanti a V
    return smax(d, y - 1.455 * H, 0.01);
  };
  const gambe = (x, y, z, k = 0) => {
    const X = abs(x), A = [0.094 * L, 0.9 * H, -0.004], G = [g.stincoL[0], g.stincoL[1], g.stincoL[2] - 0.004], C = [g.piedeL[0], 0.09 * H, g.piedeL[2] - 0.004];
    return smin(caps(X, y, z, A, G, 0.086 * L - k, 0.084 - k), caps(X, y, z, G, C, 0.084 - k, 0.076 - k), 0.03);
  };
  const pantaloni = (x, y, z) => {
    const X = abs(x), lato = x > 0 ? 2 : 9;
    const gin = exp(-(((y - 0.52) / 0.09) ** 2)), cav = exp(-(((y - 0.15) / 0.07) ** 2)), ing = exp(-(((y - 0.86) / 0.08) ** 2));
    const pi = piega(X * 15 + lato, y * 2.4, z * 15) * 0.0085 + piega(y * 19 + z * 7, X * 6 + lato, z * 6) * (gin * 0.008 + cav * 0.012) + piega((X * 0.8 + y) * 13, X * 5 + lato, z * 5) * ing * 0.009;
    let d = smin(gambe(x, y, z), max(loft(x, y, z, -0.022), 0.8 * H - y), 0.045) - pi + 0.004;
    if (y < 0.83 * H) d = smax(d, 0.005 + (0.83 * H - y) * 0.03 - X, 0.012); // le due gambe restano separate
    if (zip) d += 0.014 * ss(0.85 * H, 0.9 * H, y); // sotto il giubbotto i pantaloni restano stretti
    d = smax(d, y - (zip ? 0.96 : 1.03) * H, 0.01); d = smax(d, 0.075 * H - y, 0.005);
    if (y < 0.2) d = max(d, -(gambe(x, y, z, 0.011) + ss(0.13, 0.2, y) * 0.06));
    return d;
  };
  const scarpa = (x, y, z) => {
    const X = abs(x) - g.piedeL[0], q = z - g.piedeL[2];
    let d = caps(X, y, q, [0, 0.043, -0.032], [0.002, 0.043, 0.07], 0.036, 0.04);
    d = smin(d, elli(X, y, q, 0.004, 0.032, 0.125, 0.044, 0.031, 0.062), 0.035);
    d = smin(d, caps(X, y, q, [0, 0.05, -0.02], [0, 0.1, -0.008], 0.036, 0.034), 0.02);
    d = smax(d, 0.004 - y, 0.004);
    const suola = max(hypot(max(abs(X - 0.003) - 0.03 + abs(q - 0.05) * 0.06, 0), max(abs(q - 0.05) - 0.103, 0)) - 0.014, abs(y - 0.0095) - 0.0092);
    return smin(d, suola, 0.003);
  };
  // alamari: una treccia orizzontale con il bottone, appoggiata alla chiusura della giacca
  const alamari = [];
  const quanti = gilet || zip || gi ? 0 : 6;
  const davanti = (x, y, ff) => { let z = 0.24; for (let i = 0; i < 60; i++) { const d = ff(x, y, z); if (d < 0.0004) break; z -= max(d * 0.7, 0.0006); } return z; };
  for (let i = 0; i < quanti; i++) { const y = (1.425 - i * 0.094) * H; alamari.push([y, davanti(0, y, giacca), davanti(0.045, y, giacca)]); }
  const bordi = (x, y, z) => {
    let d = 1;
    for (const [ay, z0, z1] of alamari) {
      if (abs(y - ay) > 0.03) continue;
      const X = abs(x);
      d = min(d, caps(X, y, z, [0.004, ay, z0 + 0.0035], [0.047, ay, z1 + 0.0025], 0.0042, 0.0036), hypot(hypot(X - 0.053, y - ay) - 0.0062, z - z1 - 0.0015) - 0.0032, sfera(x, y, z, 0, ay, z0 + 0.006, 0.0078));
    }
    if (zip && z > 0 && y > orlo + 0.004 && y < 1.462 * H) { // cerniera e tasche
      const g = max(giacca(x, y, z), 0); d = min(d, hypot(max(abs(x) - 0.0045, 0), g) - 0.0022);
      const tx = abs(x) - 0.105 * L, ty = y - 1.0 * H, tq = tx * 0.42 + ty * 0.9; if (abs(tq) < 0.062) d = min(d, hypot(tx * 0.9 - ty * 0.42, g) - 0.0024);
    }
    if (gi && z > -0.06 && y > 0.86 * H && y < 1.5 * H) { // baveri incrociati, il sinistro sopra
      for (const s of [1, -1]) { const k = cl((1.475 * H - y) / (0.47 * H)), X = x * s, lx = 0.066 - 0.17 * k - 0.02 * sin(k * PI), f = giacca(x, y, z); if (k < 1) d = min(d, hypot(max(abs(X - lx) - 0.02, 0), max(abs(min(f, busto(x, y, z) - 0.001) - 0.004 - (s > 0 ? 0.004 : 0)) - 0.0025, 0)) - 0.003); }
    }
    if (!gilet && !zip && !gi && y > orlo + 0.02 && y < 1.45 * H && abs(x) < 0.02 && z > 0) d = min(d, hypot(x - 0.007, max(giacca(x, y, z), 0)) - 0.0021); // filo della chiusura
    return d;
  };
  // fascia in vita con il nodo e i due capi
  const cintura = p.abito.cintura ? (x, y, z) => {
    const h = p.abito.fascia ?? 0.024, Y = y - 0.985 * H; let d = hypot(max(abs(busto(x, y, z, 0.017) - 0.002) - 0.004, 0), max(abs(Y + 0.012 * ss(-0.05, 0.1, z)) - h, 0)) - 0.0035 - 0.0012 * piega(Y * 60, atan2(x, z) * 2, 3);
    const zf = CZ(0.985) + RZ(0.985) + 0.02; d = smin(d, elli(x, Y, z, 0, -0.01, zf, 0.026, h * 0.8 + 0.006, 0.014), 0.008);
    for (const s of [1, -1]) d = smin(d, max(caps(x, Y, z, [s * 0.008, -0.012, zf], [s * 0.05, -0.27, zf + 0.004], 0.02), abs(z - zf - 0.002 - 0.004 * s) - 0.0035), 0.006);
    return d;
  } : null;
  // colletto della camicia che spunta sotto la giacca
  const sotto = p.abito.sotto ? (x, y, z) => { const Y = y / H, cy = cl(Y, 1.4, 1.5), q = hypot(x, z - CZ(cy)) - 0.0655 * max(1, c.collo) - max(0, 1.455 - cy) * 0.5; const d = hypot(max(abs(q) - 0.003, 0), max(abs(Y - 1.45) - 0.048, 0) * H) - 0.002; return z > 0 ? smax(d, max(0, Y - 1.45) * 0.42 - abs(x), 0.003) : d; } : null;
  const sottoGilet = (x, y, z) => giacca(x, y, z) + 0.016 * ss(1.27 * H, 1.17 * H, y) * ss(0.055, 0.095, abs(x)) * ss(0.045, 0.025, busto(x, y, z)); // dove il gilet la copre la giacca rientra: nelle torsioni non lo buca
  return { giacca: gilet ? sottoGilet : giacca, collo: gi ? null : collo, cintura, sotto, gilet: gilet ? giletF : null, pantaloni, scarpa, bordi: gilet ? null : bordi, corpo, orlo, lungo, fineManica };
}

// ----------------------------------------------------------------- salvare ---
function impacchetta(id, info, pezzi) {
  const testataPezzi = [], buf = [];
  let off = 0;
  const metti = (arr) => { const b = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength), pad = (4 - (b.length % 4)) % 4, o = off; buf.push(b, Buffer.alloc(pad)); off += b.length + pad; return o; };
  for (const { nome, m, pesi, extra } of pezzi) {
    const n = m.pos.length / 3, P = new Int16Array(n * 4), N = new Int8Array(n * 4), I = new Uint8Array(n * 4), W = new Uint8Array(n * 4), E = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) {
      const x = m.pos[i * 3], y = m.pos[i * 3 + 1], z = m.pos[i * 3 + 2];
      P.set([Math.round((x / 2) * 32767), Math.round((y / 2) * 32767), Math.round((z / 2) * 32767), 0], i * 4);
      N.set([m.nor[i * 3], m.nor[i * 3 + 1], m.nor[i * 3 + 2]].map((v) => Math.round(v * 127)), i * 4);
      if (pesi) { const w = pesi(x, y, z); let resto = 255; w.forEach(([b, v], k) => { const q = k === w.length - 1 ? resto : min(resto, Math.round(v * 255)); I[i * 4 + k] = b; W[i * 4 + k] = q; resto -= q; }); }
      E.set(extra(x, y, z, m.nor[i * 3], m.nor[i * 3 + 1], m.nor[i * 3 + 2]).map((v) => Math.round(cl(v) * 255)), i * 4);
    }
    const idx = n > 65535 ? new Uint32Array(m.idx) : new Uint16Array(m.idx);
    testataPezzi.push({ nome, n, pos: metti(P), nor: metti(N), ...(pesi ? { ossa: metti(I), pesi: metti(W) } : {}), extra: metti(E), idx: metti(idx), ni: m.idx.length, largo: idx.BYTES_PER_ELEMENT });
  }
  let t = Buffer.from(JSON.stringify({ ...info, pezzi: testataPezzi }));
  t = Buffer.concat([t, Buffer.alloc((4 - (t.length % 4)) % 4, 32)]);
  const lun = Buffer.alloc(4); lun.writeUInt32LE(t.length);
  const zip = gzipSync(Buffer.concat([lun, t, ...buf]), { level: 9 });
  writeFileSync(new URL(`${id}.bin`, DEST), zip);
  console.log(id.padEnd(9), testataPezzi.map((q) => `${q.nome} ${(q.ni / 3000).toFixed(1)}k`).join(', '), `-> ${(zip.length / 1024).toFixed(0)} KB`);
}

// ------------------------------------------------------------------ statua ---
/** Chen Wangting, dal bronzo che sta davanti alla sala degli antenati a Chenjiagou: berretto tondo, barba lunga
 *  stretta nella destra, sinistra dietro la schiena, mantello aperto che il vento porta da un lato. */
function statua() {
  const m = { guancia: 0.0625, mandib: 0.047, naso: -0.048, bocca: -0.071, mento: -0.114, attacc: 0.06, naL: 0.0195, boL: 0.024 }, t = testa(m, 0.94);
  const O = [-0.022, 1.632, 0.092], gi = -0.24, ch = cos(gi), sh = sin(gi); // testa voltata verso la mano, appena china
  const loc = (x, y, z) => { x -= O[0]; y -= O[1]; z -= O[2] - 0.09; const X = ch * x - sh * z, Z = sh * x + ch * z, b = 0.07; return [X, cos(b) * y + sin(b) * Z, cos(b) * Z - sin(b) * y - 0.09]; };
  const dalViso = (X, y, z) => { const b = 0.07, Z = z + 0.09, Y = cos(b) * y - sin(b) * Z, q = sin(b) * y + cos(b) * Z; return [O[0] + ch * X + sh * q, O[1] + Y, O[2] - 0.09 - sh * X + ch * q]; };
  const viso = (px, py, pz) => {
    const [X, y, z] = loc(px, py, pz), x = abs(X); let d = t.f(X, y, z);
    d = smax(d, -elli(x, y, z, 0.05, -0.052, 0.006, 0.0125, 0.021, 0.02), 0.016); // guance scavate
    d = smin(d, elli(x, y, z, 0.041, -0.026, -0.01, 0.016, 0.0095, 0.0125), 0.009);
    d = smin(d, caps(x, y, z, [0.012, 0.0175, 0.0085], [0.047, 0.0185, -0.009], 0.0048, 0.0028) - 0.0014 * piega(x * 260, y * 90, 2), 0.004); // sopracciglia folte
    d = smax(d, -caps(x, y, z, [0.02, -0.037, 0.0125], [0.0345, -0.066, 0.004], 0.0016, 0.0022), 0.005); // solchi ai lati del naso
    d = smax(d, -caps(x, y, z, [0.017, -0.0125, 0.0045], [0.04, -0.0165, -0.0055], 0.0011, 0.0011), 0.004);
    for (const q of [0.031, 0.039]) d = smax(d, -caps(x, y, z, [0, q, 0.0065], [0.036, q - 0.001, -0.0075], 0.0011, 0.0008), 0.004); // rughe della fronte
    const baffo = min(caps(x, y, z, [0.003, m.naso - 0.0105, 0.0165], [0.022, m.bocca + 0.0045, 0.011], 0.0046, 0.0044), caps(x, y, z, [0.022, m.bocca + 0.0045, 0.011], [0.031, m.bocca - 0.05, 0.004], 0.0044, 0.0018));
    return smin(d, baffo - 0.0012 * piega(x * 230, y * 60, 5), 0.0035);
  };
  // barba: dal mento, dentro il pugno, fino alla fascia
  const B = [[-0.004, -0.092, 0.002], [-0.002, -0.125, 0.012]].map((q) => dalViso(...q)).concat([[-0.024, 1.43, 0.166], [-0.014, 1.33, 0.19], [0.004, 1.2, 0.186], [0.016, 1.115, 0.172]]), Br = [0.024, 0.031, 0.027, 0.017, 0.016, 0.004];
  const barba = (x, y, z) => { let d = 9; for (let i = 0; i < B.length - 1; i++) d = smin(d, caps(x, y, z, B[i], B[i + 1], Br[i], Br[i + 1]), 0.012); const o = 0.035 * sin(y * 26); return d - 0.0052 * piega((x + o * 0.12) * 105, y * 7, (z - o * 0.1) * 105) - 0.002 * piega(x * 250 + 4, y * 16, z * 250); };
  const cappello = (px, py, pz) => { const [x, y, z] = loc(px, py, pz), Y = y - 0.058 + (z + 0.09) * -0.16, a = atan2(x, z + 0.092), r = hypot(x / 0.96, (z + 0.092) / 1.13);
    let d = hypot((r - 0.082) * 0.92, Y - 0.014) - 0.031 - 0.0022 * piega(a * 3.2, Y * 22, r * 20); // bordo arrotolato
    d = smin(d, elli(x, Y, z, 0, 0.026, -0.096, 0.094, 0.046, 0.107), 0.012); d = smin(d, max(hypot(max(abs(r - 0.0695) - 0.003, 0), max(abs(Y + 0.018) - 0.013, 0)) - 0.0015, -Y - 0.04), 0.002); return min(d, sfera(x, Y, z, 0, 0.074, -0.096, 0.009)); };
  const NA = dalViso(0.0, 0.035, -0.2), nastri = (x, y, z) => { let d = 9; for (const [k, c] of [[0, 0.05], [1, 0]]) { const u = cl((NA[0] - x) / (0.2 - k * 0.05)), Y = NA[1] + 0.02 + c * u - k * 0.05 * u + 0.018 * sin(u * 7 + k * 2), Z = NA[2] + 0.02 - 0.03 * u + 0.012 * sin(u * 9 + k); d = min(d, hypot(max(abs(y - Y) - 0.011 - 0.006 * u, 0), max(abs(z - Z) - 0.0025, 0), max(NA[0] - x - 0.2 + k * 0.05, x - NA[0] - 0.02, 0)) - 0.0035); } return d * 0.7; };

  // ---- vesti. Sezione ellittica per quota; il mantello si allarga e in basso scivola verso la destra della statua
  const RX = curva([[0, 0.262], [0.25, 0.232], [0.55, 0.202], [0.85, 0.176], [1.04, 0.158], [1.2, 0.182], [1.34, 0.19], [1.42, 0.165], [1.475, 0.085], [1.53, 0.062], [1.6, 0.056]]), RZ = curva([[0, 0.205], [0.25, 0.185], [0.55, 0.165], [0.85, 0.142], [1.04, 0.125], [1.2, 0.14], [1.34, 0.136], [1.42, 0.115], [1.475, 0.074], [1.53, 0.06], [1.6, 0.056]]), CZ = curva([[0, 0.02], [0.6, 0.01], [1.05, 0.012], [1.3, 0], [1.45, -0.012], [1.6, -0.02]]);
  const loft = (x, y, z, g = 0, cx = 0, cz = 0) => { const a = RX(y) + g, b = RZ(y) + g; return (hypot((x - cx) / a, (z - CZ(y) - cz) / b) - 1) * min(a, b) * 0.9; };
  const ang = (x, y, z) => atan2(x, z - CZ(y));
  const veste = (x, y, z) => { const a = ang(x, y, z), giu = ss(1.0, 0.1, y), o = piega(a * 3.4 + 0.5 * rum(a * 2, y * 2.4, 1), y * 0.55, 3);
    let d = loft(x, y, z) - o * 0.034 * giu - piega(a * 7.5, y * 1.2, 8) * 0.012 * giu - piega(x * 14, y * 3 + x * 5, 6) * 0.006 * ss(1.05, 1.25, y); d -= 0.0042 * ss(0.135, 0.128, y) * ss(0.07, 0.077, y); return smax(smax(d, 0.05 + 0.012 * o - y, 0.008), y - 1.492 - (z < 0 ? 0.012 : 0), 0.006); };
  const cy = (y) => 1.012 + 0.0 * y, fascia = (x, y, z) => { const f = loft(x, y, z, 0.013); let d = hypot(max(abs(f) - 0.006, 0), max(abs(y - cy(y) - 0.028) - 0.034, 0)) - 0.003; for (const q of [-0.004, 0.06]) d = min(d, hypot(f - 0.0085, y - cy(y) - q) - 0.0052); // due cordoni ai bordi e una greca in mezzo
    const a = ang(x, y, z) * 9; return d - 0.0034 * ss(0.62, 0.8, abs(sin(a * 2 + sin((y - 1.04) * 190) * 0.9))) * ss(0.026, 0.02, abs(y - 1.04)); };
  const balza = (x, y, z) => { const a = ang(x, y, z), o = piega(a * 4.6 + 2, y * 0.8, 1), k = ss(1.01, 0.8, y), orlo = 0.815 - 0.035 * sin(a * 5 + 1) - 0.03 * o; let d = loft(x, y, z, 0.012 + 0.03 * k) - o * 0.03 * k; return smax(smax(d, orlo - y, 0.005), y - 1.015, 0.004); };
  const ricci = (x, y, z) => { const a = ang(x, y, z), k = ss(1.07, 1.15, y); let d = loft(x, y, z, 0.006 + 0.02 * k) - 0.017 * k * (0.5 + 0.5 * sin(a * 17 + 2 * sin(a * 5))); return smax(smax(d, 1.066 - y, 0.004), y - 1.142 - 0.01 * sin(a * 9), 0.004); };
  // pendaglio con il taiji
  const zP = 0.196, pend = (x, y, z) => { const X = abs(x + 0.03), q = max(X - 0.043, 0.625 - y + X * 0.55, y - 0.83), n = z - zP - (0.83 - y) * 0.05; let d = hypot(max(q, 0), max(abs(n) - 0.005, 0)) + min(max(q, abs(n) - 0.005), 0) - 0.0028; const r = hypot(x + 0.03, y - 0.695); d = min(d, hypot(r - 0.027, n - 0.0075) - 0.0028); const s = y > 0.695 ? hypot(x + 0.03 + 0, y - 0.7085) : 9, s2 = y <= 0.695 ? hypot(x + 0.03, y - 0.6815) : 9; if ((y > 0.695 && x + 0.03 > 0) || (y <= 0.695 && x + 0.03 < 0)) d = min(d, hypot(min(s, s2) - 0.0135, n - 0.0075) - 0.002); return max(d, -sfera(x, y, z, -0.03, 0.7085, zP + 0.013, 0.004)); };
  // baveri incrociati della veste di sotto
  const baveri = (x, y, z) => { if (z < -0.02 || y < 1.13 || y > 1.52) return 1; const f = loft(x, y, z); let d = 1; for (const [s, su] of [[1, 0.0065], [-1, 0.003]]) { const k = (1.5 - y) / 0.4, X = x * s, l = 0.056 - 0.1 * k; d = min(d, hypot(max(abs(X - l) - 0.0165, 0), max(abs(f - su) - 0.004, 0)) - 0.003); } return d; };

  // braccia
  const SR = [-0.172, 1.39, -0.01], GR = [-0.262, 1.13, 0.05], PR = [-0.112, 1.262, 0.212], SL = [0.172, 1.39, -0.015], GL = [0.262, 1.1, -0.075], PL = [0.07, 1.0, -0.205];
  const braccioD = (x, y, z) => { const p = piega(x * 13 + y * 9, y * 8 - z * 6, z * 11) * 0.013; return smin(caps(x, y, z, SR, GR, 0.068, 0.072), caps(x, y, z, GR, PR, 0.074, 0.056), 0.03) - p; };
  const braccioS = (x, y, z) => { const p = piega(x * 9 - y * 13, y * 6, z * 9 + 5) * 0.026 + piega(x * 21 + y * 17, y * 9 - z * 12, z * 7) * 0.012; return smin(caps(x, y, z, SL, GL, 0.066, 0.066), caps(x, y, z, GL, PL, 0.066, 0.052), 0.03) - p; };
  // manica destra che cade dall'avambraccio in grandi pieghe
  const ux = PR[0] - GR[0], uz = PR[2] - GR[2], ul = hypot(ux, uz), drappo = (x, y, z) => { const dx = x - GR[0], dz = z - GR[2], u = (dx * ux + dz * uz) / (ul * ul), n = (dx * -uz + dz * ux) / ul, alto = mix(GR[1], PR[1], cl(u)), giu = alto - y, L = mix(0.6, 0.12, ss(0.1, 1.02, u)) - 0.02 * sin(u * 16);
    const w = 0.03 * sin(u * 11 + giu * 5 + 0.5) * ss(0, 0.2, giu), sp = 0.03 + 0.02 * ss(0, 0.35, giu); let d = max(abs(n - w + 0.02 * giu) - sp - 0.012 * piega(u * 5, giu * 2, 2), (abs(u - 0.42) - 0.6) * ul); d = smax(d, giu - L, 0.02); d = smax(d, -giu - 0.02, 0.02); return d * 0.8; };
  // mantello
  const mantello = (x, y, z) => {
    const giu = ss(1.25, 0.12, y), vento = ss(0.72, 0.1, y), cx = -0.13 * vento * vento, a = atan2(x - cx, z - CZ(y)), o = piega(a * 2.9 + 0.6, y * 0.6 + a * 0.3, 7), o2 = piega(a * 6.2, y * 1.1, 12);
    const lembo = vento * vento * ss(-0.2, -1.2, a) * ss(-2.9, -1.9, a), g = 0.03 + 0.06 * giu + 0.12 * lembo + 0.02 * sin(a * 4 + 1) * vento;
    let d = loft(x, y, z, g, cx) - (o * 0.05 + o2 * 0.014) * giu; const orlo = 0.1 + 0.1 * lembo + 0.02 * sin(a * 5) + 0.012 * o; d -= 0.004 * ss(orlo + 0.075, orlo + 0.068, y) * ss(orlo + 0.02, orlo + 0.027, y);
    const ap = a > 0 ? mix(0.42, 1.18, ss(1.4, 0.75, y)) + 0.06 * sin(y * 17) : mix(0.4, 0.86, ss(1.4, 0.75, y)) - 0.32 * vento + 0.05 * sin(y * 14); d = smax(d, (ap - abs(a)) * 0.16, 0.006); // aperto davanti
    return smax(smax(d, orlo - y, 0.008), y - 1.465, 0.012) * 0.85; };
  // mantellina corta sulle spalle, con il bordo arricciato
  const mantellina = (x, y, z) => { const X = abs(x), s = min(caps(X, y, z, [0.06, 1.445, -0.015], [0.178, 1.392, -0.015], 0.066, 0.082), caps(X, y, z, [0.178, 1.392, -0.015], [0.238, 1.24, -0.025], 0.082, 0.098)); const a = atan2(z + 0.015, X - 0.1), bordo = 1.235 + 0.014 * sin(a * 9 + 1) + (x < 0 ? 0.03 : 0); let d = smin(s, loft(x, y, z, 0.034), 0.05) - 0.012 * piega(X * 9, y * 5, z * 11) * ss(1.44, 1.3, y); d -= 0.012 * ss(bordo + 0.05, bordo, y) * sin(a * 9); d = smax(d, bordo - y, 0.005); d = smax(d, y - 1.475, 0.01);
    if (z > 0) d = smax(d, 0.078 + 0.055 * ss(1.4, 1.24, y) + 0.016 * sin(y * 48) * ss(1.44, 1.36, y) - X, 0.006); return d * 0.85; };
  const scarpe = (x, y, z) => { let d = 9; for (const [cx, cz, r] of [[-0.105, 0.235, -0.18], [0.13, 0.2, 0.22]]) { const X = cos(r) * (x - cx) - sin(r) * (z - cz), Z = sin(r) * (x - cx) + cos(r) * (z - cz); d = min(d, smax(smin(elli(X, y, Z, 0, 0.034, 0.02, 0.05, 0.042, 0.085), elli(X, y, Z, 0, 0.06, -0.06, 0.05, 0.05, 0.07), 0.03), 0.002 - y, 0.004), max(hypot(X / 0.052, (Z + 0.01) / 0.115) - 1, 0) * 0.05 + max(abs(y - 0.009) - 0.008, 0) - 0.0015); } return d; };
  const base = (x, y, z) => { const r = hypot(x / 0.36, z / 0.29); return max((r - 1) * 0.28 - 0.03 * rum(x * 9, 3, z * 9), y - 0.012 - 0.008 * rum(x * 16, 0, z * 16), -y); };
  // mano destra: dita verso la sinistra della statua, pollice in alto, palmo al petto
  const mu = 0.42, mano = (x, y, z) => { const dx = (x - PR[0] - 0.012) / 1.12, dy = (y - PR[1] - 0.012) / 1.12, dz = (z - PR[2] + 0.004) / 1.12, hy = cos(mu) * dx + sin(mu) * dy, hx = -sin(mu) * dx + cos(mu) * dy; return MANI.pugno(-hx, hy, -dz) * 1.12; };
  const polso = (x, y, z) => smax(hypot(max(abs(caps(x, y, z, GR, PR, 0.082, 0.056)) - 0.005, 0), 0) - 0.003, 0.72 - ((x - GR[0]) * ux + (z - GR[2]) * uz) / (ul * ul), 0.004);

  const corpo = (x, y, z) => { let d = smin(veste(x, y, z), scarpe(x, y, z), 0.004); d = min(d, base(x, y, z)); d = smin(d, balza(x, y, z), 0.004); d = min(d, fascia(x, y, z), ricci(x, y, z), baveri(x, y, z));
    let b = smin(braccioD(x, y, z), drappo(x, y, z), 0.035); b = smin(b, polso(x, y, z), 0.004); b = min(b, braccioS(x, y, z)); d = smin(d, b, 0.006); d = smin(d, mantello(x, y, z), 0.006); return smin(d, mantellina(x, y, z), 0.005); };
  const capo = (x, y, z) => min(smin(viso(x, y, z), barba(x, y, z), 0.008), cappello(x, y, z), nastri(x, y, z));
  const tutto = (x, y, z) => min(y > 1.05 ? capo(x, y, z) : 9, corpo(x, y, z), z > 0.1 ? mano(x, y, z) : 9);
  const extra = (x, y, z, nx, ny, nz) => { let o = 0; for (const [d, k] of [[0.006, 0.26], [0.016, 0.28], [0.035, 0.26], [0.07, 0.2]]) o += (max(0, d - tutto(x + nx * d, y + ny * d, z + nz * d)) / d) * k; return [cl(1 - o), 0, 0, 0]; };
  impacchetta('statua', {}, [
    { nome: 'corpo', m: maglia(corpo, [-0.6, -0.02, -0.42], [0.46, 1.62, 0.36], 0.0102), extra }, { nome: 'capo', m: maglia(capo, [-0.36, 1.08, -0.2], [0.13, 1.82, 0.24], 0.0042), extra },
    { nome: 'mano', m: maglia(mano, [-0.17, 1.2, 0.12], [0.08, 1.42, 0.29], 0.0042), extra }, { nome: 'pendaglio', m: maglia(pend, [-0.09, 0.6, 0.16], [0.03, 0.85, 0.24], 0.0034), extra },
  ]);
}

if (process.argv[2] === 'quote') { // rilievo del viso visto di fronte, 20 x 20 cm: lo usa smash-volti.py per le foto girate
  const p = PERSONE[process.argv[3]], { f } = testa(misureVolto(p.volto), p.corpo.collo), out = new Float32Array(256 * 256);
  for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) { const x = ((i + 0.5) / 256 - 0.5) * 0.2, y = (0.5 - (j + 0.5) / 256) * 0.2 - 0.02; let z = 0.06; for (let n = 0; n < 90 && z > -0.1; n++) { const d = f(x, y, z, false); if (d < 0.0003) break; z -= max(d * 0.7, 0.0005); } out[j * 256 + i] = max(z, -0.1); }
  process.stdout.write(Buffer.from(out.buffer)); process.exitCode = 0;
}
mkdirSync(DEST, { recursive: true });
const scelti = process.argv[2] === 'quote' ? [] : process.argv.slice(2).length ? process.argv.slice(2) : ['mani', 'statua', ...Object.keys(PERSONE).filter((k) => k !== '_')];
for (const id of scelti) {
  if (id === 'statua') { statua(); continue; }
  if (id === 'mani') {
    impacchetta('mani', {}, ['palmo', 'pugno', 'guanto'].map((nome) => {
      const f = MANI[nome];
      return { nome, m: maglia(f, nome === 'guanto' ? [-0.09, -0.09, -0.07] : [-0.075, -0.045, -0.04], [nome === 'guanto' ? 0.09 : 0.06, 0.19, 0.1], nome === 'guanto' ? 0.0046 : 0.0034), extra: (x, y, z, nx, ny, nz) => { let o = 0; for (let i = 1; i < 5; i++) o += max(0, i * 0.004 - f(x + nx * i * 0.004, y + ny * i * 0.004, z + nz * i * 0.004)) / (i * 0.004); return [cl(1 - o * 0.32), 0, 0, 0]; } };
    }));
    continue;
  }
  const p = PERSONE[id], g = scheletro(p.corpo), mv = misureVolto(p.volto);
  const E = [0, g.testa[1] + 0.098, 0.082]; // punto tra gli occhi
  const t = testa(mv, p.corpo.collo), cap = capelli(p, mv, t), A = abiti(p, g);
  const inTesta = (f) => (x, y, z) => f(x - E[0], y - E[1], z - E[2]);
  const F = { testa: inTesta(t.f), giacca: A.giacca, pantaloni: A.pantaloni, scarpe: A.scarpa }, taglio = p.capelli.taglio;
  const ba = p.barba && barba(p, mv, t), sciolti = taglio === 'lungo' || taglio === 'ricci', ciuffi = (sciolti || (taglio === 'corto' && !p.cappello)) && ciocche(p, mv, t, (x, y, z) => A.corpo(x + E[0], y + E[1], z + E[2])), cp = p.cappello && cappello(p, mv, t);
  if (!['rasato', 'calvo'].includes(taglio)) F.capelli = inTesta(cp ? (x, y, z) => max(cap(x, y, z), -cp(x, y, z) - 0.001, cp && p.cappello.tipo !== 'cappuccio' ? y - 0.052 : -9) : cap);
  if (ba) F.barba = inTesta(ba.f);
  if (cp) F.cappello = inTesta(cp);
  for (const n of ['collo', 'cintura', 'sotto']) if (A[n]) F[n] = A[n];
  const oc = p.occhiali && occhiali(p.occhiali, mv);
  if (A.gilet) F.gilet = A.gilet;
  if (A.bordi) F.bordi = A.bordi;
  // ombra morbida nelle pieghe e dove i pezzi si toccano
  const tutti = Object.values(F);
  const ombra = (x, y, z, nx, ny, nz) => { let o = 0; for (const [d, k] of [[0.006, 0.3], [0.014, 0.28], [0.03, 0.24], [0.06, 0.2]]) { let v = 9; for (const f of tutti) v = min(v, f(x + nx * d, y + ny * d, z + nz * d)); o += (max(0, d - v) / d) * k; } return cl(1 - o * 0.95); };
  const zona = zonaCapelli(mv, p.capelli.taglio);
  const braccia = ['spallaL', 'omeroL', 'avambraccioL', 'spallaR', 'omeroR', 'avambraccioR'], gambe = ['cosciaL', 'stincoL', 'cosciaR', 'stincoR'];
  const pesiBusto = pesatore(g, ['bacino', 'vita', 'petto', ...braccia], 6), pesiGambe = pesatore(g, ['bacino', ...gambe], 6);
  const pulisci = (w) => { const m = new Map(); for (const [i, v] of w) m.set(i, (m.get(i) ?? 0) + v); const l = [...m].filter((q) => q[1] > 0.004).sort((a, b) => b[1] - a[1]).slice(0, 4), s = l.reduce((a, q) => a + q[1], 0); return l.map(([i, v]) => [i, v / s]); };
  const osso = (n) => OSSA.indexOf(n);
  /** Giacca: sotto la vita segue falda e cosce, in fondo alle maniche l'orlo che oscilla. */
  const pesiGiacca = (x, y, z, base = pesiBusto) => {
    let w = base(x, y, z);
    const t1 = A.lungo(x, y), giu = ss(1.0, 0.86, y) * (1 - ss(0.02, 0.2, t1) * ss(0.2, 0.3, abs(x)));
    if (giu > 0) { const a = ss(-0.05, 0.05, z), co = ss(0.0, 0.1, abs(x)) * 0.42; w = w.map(([i, v]) => [i, v * (1 - giu)]); w.push([osso('faldaA'), giu * a * (1 - co)], [osso('faldaD'), giu * (1 - a) * (1 - co)], [osso(x > 0 ? 'cosciaL' : 'cosciaR'), giu * co]); }
    const om = ss(0.72, 1, t1) * ss(0.3, 0.36, abs(x)) * 0.75;
    if (om > 0) { w = w.map(([i, v]) => [i, v * (1 - om)]); w.push([osso(x > 0 ? 'manicaL' : 'manicaR'), om]); }
    return pulisci(w);
  };
  const pesiTronco = pesatore(g, ['bacino', 'vita', 'petto', 'spallaL', 'spallaR'], 6), pesiGilet = (x, y, z) => pesiGiacca(x, y, z, pesiTronco); // senza maniche: il braccio non se lo tira dietro
  const pesiTesta = (x, y) => { const a = ss(g.testa[1] - 0.045, g.testa[1] + 0.035, y), b = ss(g.collo[1] - 0.05, g.collo[1] + 0.01, y); return pulisci([[osso('testa'), a], [osso('collo'), (1 - a) * b], [osso('petto'), (1 - a) * (1 - b)]]); };
  const R = 0.46 + g.manoL[0] - 0.4, H = p.corpo.alto;
  const passo = p.fine ? 1 : 1.17; // i primi otto sono i lottatori della vetrina, gli altri pesano un po' meno
  const lungo = p.capelli.lungo ?? 0, bl = p.barba?.lungo ?? 0;
  const pezzi = [
    { nome: 'testa', m: maglia(F.testa, [mv.gatto ? -0.15 : -0.1, E[1] - 0.26, E[2] - 0.215], [mv.gatto ? 0.15 : 0.1, E[1] + 0.15, E[2] + 0.045], 0.0031 * (p.fine ? 1 : 1.08)), pesi: pesiTesta, extra: (x, y, z, ...n) => [ombra(x, y, z, ...n), ss(-0.006, 0.008, zona(x, y - E[1], z - E[2])) * (taglio === 'rasato' ? 0.42 : 1), 0, 0] },
    sciolti && { nome: 'capelli', m: maglia((x, y, z) => max(F.capelli(x, y, z), -F.testa(x, y, z) - 0.004), [-0.155, E[1] - max(0.14, lungo + 0.03), E[2] - 0.29], [0.155, E[1] + 0.2, E[2] + 0.045], 0.0041), pesi: (x, y) => { const a = ss(E[1] - 0.24, E[1] - 0.07, y); return pulisci([[osso('testa'), a], [osso('petto'), 1 - a]]); }, extra: (x, y, z, ...n) => [ombra(x, y, z, ...n), cl(max(zona(x, y - E[1], z - E[2]) / 0.03, (F.testa(x, y, z) - 0.003) / 0.006)), 0, 0] },
    ciuffi && { nome: 'ciocche', m: { pos: ciuffi.pos.map((v, i) => v + E[i % 3]), nor: ciuffi.nor, idx: ciuffi.idx }, pesi: (x, y) => { const a = ss(E[1] - 0.24, E[1] - 0.07, y); return pulisci([[osso('testa'), a], [osso('petto'), 1 - a]]); }, extra: (() => { let i = 0; return () => [ciuffi.luce[i++], 1, 0, 0]; })() },
    F.barba && { nome: 'barba', m: maglia((x, y, z) => max(F.barba(x, y, z), -F.testa(x, y, z) - 0.004), [-0.1, E[1] + mv.mento - bl - 0.06, E[2] - 0.13], [0.1, E[1] + 0.02, E[2] + 0.06], 0.0034), pesi: pesiTesta, extra: (x, y, z, ...n) => [ombra(x, y, z, ...n), cl(max(ba.zona(x, y - E[1], z - E[2]) / 0.02, (F.testa(x, y, z) - 0.004) / 0.004)), 0, 0] },
    F.cappello && { nome: 'cappello', m: maglia(F.cappello, [-0.17, E[1] - 0.25, E[2] - 0.3], [0.17, E[1] + 0.18, E[2] + 0.06], 0.0058), pesi: (x, y) => { const a = ss(E[1] - 0.2, E[1] - 0.09, y); return pulisci([[osso('testa'), a], [osso('petto'), 1 - a]]); }, extra: (x, y, z, ...n) => [ombra(x, y, z, ...n), 0, 0, 0] },
    p.corona && { nome: 'corona', m: maglia(inTesta(corona(mv)), [-0.12, E[1] + 0.02, E[2] - 0.23], [0.12, E[1] + 0.085, E[2] + 0.05], 0.0026), pesi: () => [[osso('testa'), 1]], extra: () => [1, 0, 0, 0] },
    !sciolti && F.capelli && { nome: 'capelli', m: maglia((x, y, z) => max(F.capelli(x, y, z), -F.testa(x, y, z) - 0.004), [-0.112, E[1] - (taglio === 'coda' ? 0.3 : 0.14), E[2] - 0.252], [0.112, E[1] + 0.17, E[2] + 0.034], 0.0036 * passo), pesi: (x, y) => { const a = ss(E[1] - 0.28, E[1] - 0.09, y); return pulisci([[osso('testa'), a], [osso('petto'), 1 - a]]); }, extra: (x, y, z, ...n) => [ombra(x, y, z, ...n), y < E[1] - 0.05 && z < E[2] - 0.15 ? 1 : cl(zona(x, y - E[1], z - E[2]) / 0.03 + (taglio === 'basso' && z < E[2] - 0.195 ? 1 : 0)), 0, 0] },
    { nome: 'giacca', m: maglia(F.giacca, [-R - 0.12, 0.72, -0.26], [R + 0.12, 1.62, 0.27], 0.0092 * passo, [1.35, 0.25]), pesi: pesiGiacca, extra: (x, y, z, ...n) => [ombra(x, y, z, ...n), A.lungo(x, y) > A.fineManica - 0.09 && abs(x) > 0.3 ? 1 : 0, 0, 0] },
    F.collo && { nome: 'collo', m: maglia(F.collo, [-0.13, 1.34, -0.15], [0.13, 1.66, 0.12], 0.005 * passo, [1.35, 0.12]), pesi: (x, y) => pulisci([[osso('petto'), 1 - ss(1.46 * H, 1.52 * H, y) * 0.35], [osso('collo'), ss(1.46 * H, 1.52 * H, y) * 0.35]]), extra: (x, y, z, ...n) => [ombra(x, y, z, ...n), 0, 0, 0] },
    { nome: 'pantaloni', m: maglia(F.pantaloni, [-0.28, 0.03, -0.2], [0.28, 1.12, 0.22], 0.0098 * passo, [1.35, 0.25]), pesi: (x, y, z) => pulisci(pesiGambe(x, y, z).filter(([i]) => i === 0 || (x > 0 ? OSSA[i].endsWith('L') : OSSA[i].endsWith('R')) || abs(x) < 0.025)), extra: (x, y, z, ...n) => [ombra(x, y, z, ...n), 0, 0, 0] },
    { nome: 'scarpe', m: maglia(F.scarpe, [-0.19, -0.012, -0.12], [0.19, 0.16, 0.21], 0.0062 * passo), pesi: (x) => [[osso(x > 0 ? 'piedeL' : 'piedeR'), 1]], extra: (x, y, z, ...n) => [ombra(x, y, z, ...n), ss(0.021, 0.018, y), 0, 0] },
  ];
  if (F.sotto) pezzi.push({ nome: 'sotto', m: maglia(F.sotto, [-0.13, 1.28, -0.14], [0.13, 1.62, 0.12], 0.0048 * passo, [1.35, 0.12]), pesi: () => [[osso('petto'), 1]], extra: (x, y, z, ...n) => [ombra(x, y, z, ...n), 0, 0, 0] });
  if (F.cintura) pezzi.push({ nome: 'cintura', m: maglia(F.cintura, [-0.28, 0.6, -0.24], [0.28, 1.14, 0.27], 0.0066 * passo, [1.35, 0.12]), pesi: (x, y, z) => (y < 0.93 * H ? pulisci([[osso('faldaA'), ss(0.93 * H, 0.86 * H, y)], [osso('bacino'), 1 - ss(0.93 * H, 0.86 * H, y)]]) : pesiBusto(x, y, z)), extra: (x, y, z, ...n) => [ombra(x, y, z, ...n), 0, 0, 0] });
  if (oc) for (const n of ['montatura', 'lenti']) pezzi.push({ nome: n, m: maglia(inTesta(oc[n]), [-0.09, E[1] - 0.03, E[2] - 0.1], [0.09, E[1] + 0.024, E[2] + 0.028], n === 'lenti' ? 0.002 : 0.00165), pesi: () => [[osso('testa'), 1]], extra: () => [1, 0, 0, 0] });
  if (F.gilet) pezzi.push({ nome: 'gilet', m: maglia(F.gilet, [-0.26, 0.78, -0.22], [0.26, 1.5, 0.24], 0.0062, [1.7, 0.2]), pesi: pesiGilet, extra: (x, y, z, ...n) => { const X = abs(x), ap = 0.012 + 0.052 * ss(1.2 * H, 1.45 * H, y); return [ombra(x, y, z, ...n), z > 0 ? ss(0.016, 0.012, X - ap) : 0, 0, 0]; } });
  if (F.bordi) pezzi.push({ nome: 'bordi', m: maglia(F.bordi, p.abito.tipo === 'kimono' ? [-0.16, 0.84, -0.1] : [-0.075 - (p.abito.tipo === 'giubbotto' ? 0.12 : 0), 0.74, 0], p.abito.tipo === 'kimono' ? [0.16, 1.6, 0.26] : [0.075 + (p.abito.tipo === 'giubbotto' ? 0.12 : 0), 1.6, 0.26], p.abito.tipo === 'kimono' ? 0.0046 * passo : 0.0036 * passo, [1.7, 0.15]), pesi: pesiGiacca, extra: (x, y, z, ...n) => [ombra(x, y, z, ...n), 0, 0, 0] });
  impacchetta(id, { id, ossa: OSSA.map((n, i) => ({ n, p: PADRE[i], a: g[n].map((v) => +v.toFixed(5)) })), occhi: E, volto: mv, capelli: p.capelli, pelle: p.pelle, abito: p.abito, occhiali: p.occhiali, corpo: p.corpo, barba: p.barba, cappello: p.cappello, corona: p.corona, guantoni: p.guantoni, metallo: p.metallo }, pezzi.filter(Boolean));
}
