// Controlla musiche ed effetti di audio.js senza altoparlanti: battute piene, melodia dentro gli accordi, nessun suono che si rompe.
// Uso: node tools/test-musiche.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// un finto motore audio: accetta tutto, ma protesta per i valori che il browser rifiuterebbe
let nodi = 0, avviati = 0, finti = 0;
const num = (...v) => v.forEach((x) => assert.ok(Number.isFinite(x), 'valore non numerico'));
const param = () => ({ value: 0, setValueAtTime(v, t) { num(v, t); }, exponentialRampToValueAtTime(v, t) { num(v, t); assert.ok(v > 0, 'rampa esponenziale a zero'); }, setTargetAtTime(v, t, k) { num(v, t, k); }, cancelScheduledValues() {} });
const nodo = () => { nodi++; const p = {}; return new Proxy({ connect: (x) => { assert.ok(x, 'collegato al nulla'); return x; }, disconnect() {}, start(t) { num(t); avviati++; }, stop(t) { num(t); } }, { get: (o, k) => (k in o ? o[k] : (p[k] ??= param())), set: (o, k, v) => { o[k] = v; return true; } }); };
class Finto { constructor() { this.currentTime = 1; this.state = 'running'; this.sampleRate = 8000; this.destination = nodo(); finti++; return new Proxy(this, { get: (o, k) => (k in o ? o[k] : k === 'createBuffer' ? (_, n) => ({ getChannelData: () => new Float32Array(n) }) : String(k).startsWith('create') ? nodo : undefined) }); } }
const ambiente = { window: { AudioContext: Finto }, document: { addEventListener() {}, getElementById: () => null, hidden: false }, navigator: {}, setInterval: () => 1, clearInterval() {}, setTimeout: () => 1, clearTimeout() {}, Audio: class { play() { return Promise.resolve(); } pause() {} }, fetch: () => Promise.reject(new Error('niente rete')), console };
vm.runInNewContext(readFileSync(new URL('../audio.js', import.meta.url), 'utf8'), ambiente); const S = ambiente.window.Sound; S.unlock(); assert.equal(finti, 1);

for (const [nome, m] of Object.entries(S.musiche)) {
  if (m.chords) {
    assert.equal(m.mel.length, m.chords.length * 16, `${nome}: melodia di ${m.mel.length} sedicesimi per ${m.chords.length} battute`);
    let forti = 0, dentro = 0;
    m.mel.forEach((n, k) => { if (!n || k % 8) return; forti++; const nota = Math.round(69 + 12 * Math.log2(n[0] / 440)) % 12; if (m.chords[Math.floor(k / 16)].some((c) => c % 12 === nota)) dentro++; });
    assert.ok(dentro / forti >= 0.75, `${nome}: solo ${dentro} note forti su ${forti} stanno nell'accordo`);
  }
  const prima = avviati; for (let s = 0; s < 300; s++) m.step(1 + s * m.beat, s); if (!['lobby', 'liming'].includes(nome)) assert.ok(avviati > prima, nome + ' è muta');
}
// ogni suono chiesto nel codice esiste, e suona
const chiesti = new Set(); for (const f of ['ui.js', 'storia.js', 'mondo.js', 'smash/gioco.js', 'smash/sfida.js', 'smash/entrate.js']) for (const [, n] of readFileSync(new URL('../' + f, import.meta.url), 'utf8').matchAll(/(?:sfx|suona|Sound\.play)\(\s*'(\w+)'/g)) chiesti.add(n);
for (const n of chiesti) { const prima = avviati; S.play(n, 0.8, 0.3); assert.ok(avviati > prima, `il suono "${n}" non esiste`); }
console.log(`musiche: tutto a posto (${Object.keys(S.musiche).length} musiche, ${chiesti.size} suoni)`);
