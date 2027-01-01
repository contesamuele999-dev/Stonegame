// Misure dei suoni, dal browser: const m = await import('/tools/suoni-misure.js'); await m.brano('/audio.js', 'smash', 30); await m.suono('/audio.js', 'ko')
// Fa girare audio.js su un motore fuori linea con un orologio finto: niente da ascoltare, solo il risultato.
async function monta(file, secondi) {
  const F = 44100, off = new OfflineAudioContext(2, F * secondi, F); let ora = 0, giro = null;
  Object.defineProperty(off, 'state', { get: () => 'running' }); Object.defineProperty(off, 'currentTime', { get: () => ora });
  const finta = { AudioContext: function () { return off; } }, doc = { addEventListener() {}, getElementById: () => null, hidden: false };
  new Function('window', 'document', 'setInterval', 'clearInterval', 'setTimeout', 'Audio', await (await fetch(file)).text())(finta, doc, (f) => { giro = f; return 1; }, () => {}, () => 1, class { play() { return Promise.resolve(); } pause() {} });
  // le note si mettono man mano, come dal vivo: tutte insieme terrebbero acceso ogni oscillatore dall'inizio
  for (let t = 0.2; t < secondi - 0.3; t += 0.2) off.suspend(t).then(() => { ora = t; giro?.(); off.resume(); });
  return { S: finta.Sound, off };
}
export function analizza(b, passo = 1) {
  const a = b.getChannelData(0), F = b.sampleRate, out = []; let picco = 0;
  for (let s = 0; s + F * passo <= a.length; s += F * passo) { let e = 0, z = 0; for (let i = s | 0; i < s + F * passo; i++) { e += a[i] * a[i]; picco = Math.max(picco, Math.abs(a[i])); if (i && (a[i] > 0) !== (a[i - 1] > 0)) z++; } out.push(+Math.sqrt(e / F / passo).toFixed(3)); }
  return { picco: +picco.toFixed(2), rms: out };
}
export async function brano(file, nome, secondi = 30) { const m = await monta(file, secondi); m.S.setTrack(nome); m.S.unlock(); m.S.setTrack(nome); const t = performance.now(), b = await m.off.startRendering(); return { ...analizza(b, 2), resa: Math.round(performance.now() - t), b }; }
export async function suono(file, nome, k) { const m = await monta(file, 4); m.S.setMusic(false); m.S.unlock(); m.S.play(nome, k); const b = await m.off.startRendering(); return { ...analizza(b, 0.25), b }; }
/** Lo spettro nel tempo, disegnato: in basso i bassi, a destra il tempo. */
export function spettro(b, tela, da = 0, lungo = 8) {
  const N = 2048, g = tela.getContext('2d'), W = tela.width, H = tela.height, a = b.getChannelData(0), F = b.sampleRate, re = new Float32Array(N), im = new Float32Array(N), img = g.createImageData(W, H);
  for (let x = 0; x < W; x++) {
    const s = ((da + (x / W) * lungo) * F) | 0; for (let i = 0; i < N; i++) { re[i] = (a[s + i] ?? 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N)); im[i] = 0; }
    for (let i = 1, j = 0; i < N; i++) { let q = N >> 1; for (; j & q; q >>= 1) j ^= q; j ^= q; if (i < j) { const t = re[i]; re[i] = re[j]; re[j] = t; } }
    for (let L = 2; L <= N; L <<= 1) for (let i = 0; i < N; i += L) for (let k = 0; k < L / 2; k++) { const w = (-2 * Math.PI * k) / L, c = Math.cos(w), d = Math.sin(w), p = i + k, q = p + L / 2, xr = re[q] * c - im[q] * d, xi = re[q] * d + im[q] * c; re[q] = re[p] - xr; im[q] = im[p] - xi; re[p] += xr; im[p] += xi; }
    for (let y = 0; y < H; y++) { const f = 40 * 300 ** (1 - y / H), i = Math.min(N / 2 - 1, (f * N) / F), v = Math.hypot(re[i | 0], im[i | 0]), d = Math.max(0, Math.min(1, (20 * Math.log10(v + 1e-6) + 25) / 65)), p = (y * W + x) * 4; img.data[p] = 255 * Math.min(1, d * 1.6); img.data[p + 1] = 255 * Math.max(0, d * 1.5 - 0.5); img.data[p + 2] = 120 * d; img.data[p + 3] = 255; }
  }
  g.putImageData(img, 0, 0);
}
