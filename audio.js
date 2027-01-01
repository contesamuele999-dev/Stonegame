/* STONE TEMPLE TAO — suoni, musica e vibrazione
 * Tutto è sintetizzato al volo con Web Audio, tranne la canzone della lobby (audio/lobby.mp3) e le grida di Liming Yue (audio/liming/).
 * API: Sound.unlock() · Sound.play(nome, forza 0-1 o danno, lato -1..1) · Sound.sample(nome, {pan, vol, rate, echo}) · Sound.setSfx(bool) · Sound.setMusic(bool)
 *      Sound.setVibration(bool) · Sound.buzz(pattern) · Sound.prodigy() · Sound.setTrack(nome)
 */
(function () {
  'use strict';
  const leggero = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches); // telefoni: qualche oscillatore in meno
  let ctx = null, master, sfxBus, musicBus, velo, noiseBuf;
  const opt = { sfx: true, music: true, vibration: true };
  let musicOn = false, musicTimer = null, nextNote = 0, step = 0, duck = 0;

  function init() {
    if (ctx) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try {
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination);
      const comp = ctx.createDynamicsCompressor(); comp.connect(master);
      sfxBus = ctx.createGain(); sfxBus.gain.value = 0.8; sfxBus.connect(comp);
      musicBus = ctx.createGain(); musicBus.gain.value = 0.22;
      velo = ctx.createGain(); musicBus.connect(velo); velo.connect(comp); // si abbassa quando un colpo grosso deve farsi sentire
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      document.addEventListener('visibilitychange', () => {
        if (!ctx) return;
        if (document.hidden) ctx.suspend(); else ctx.resume();
        syncSong();
      });
      return true;
    } catch (e) { ctx = null; return false; }
  }

  // da chiamare su un tocco dell'utente: i browser avviano l'audio solo dopo un'interazione
  function unlock() {
    if (!init()) return;
    if (ctx.state === 'suspended') ctx.resume();
    if (opt.music && !musicOn) startMusic();
    syncSong(); // i telefoni fanno partire l'mp3 solo dentro un tocco: ogni tocco riprova
  }

  // ------------------------------------------------------------ mattoncini
  function env(g, t, a, peak, dec, end) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(end || 0.0001, t + a + dec);
  }
  function tone(type, f0, f1, t, dur, vol, bus) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    env(g, t, 0.005, vol, dur);
    o.connect(g); g.connect(bus || uscita || sfxBus);
    o.start(t); o.stop(t + dur + 0.05);
  }
  function noise(t, dur, vol, type, f0, f1, q, bus, att) { // att: quanto ci mette a salire
    att = att || 0.004;
    const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const f = ctx.createBiquadFilter(); f.type = type || 'lowpass'; f.Q.value = q || 1;
    f.frequency.setValueAtTime(f0 || 2000, t);
    if (f1 && f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, t + att + dur); // un filtro fermo costa molto meno di uno che si muove
    const g = ctx.createGain(); env(g, t, att, vol, dur);
    s.connect(f); f.connect(g); g.connect(bus || uscita || sfxBus);
    s.start(t, Math.random() * 0.5); s.stop(t + att + dur + 0.05);
  }
  // corda pizzicata (tipo guzheng): due oscillatori leggermente stonati con decadimento rapido
  function pluck(freq, t, vol, bus) {
    [0, 3].forEach(det => {
      const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
      o.type = det ? 'sawtooth' : 'triangle'; o.frequency.value = freq; o.detune.value = det;
      f.type = 'lowpass'; f.frequency.setValueAtTime(freq * 6, t); f.frequency.exponentialRampToValueAtTime(freq * 1.2, t + 0.6);
      env(g, t, 0.003, vol * (det ? 0.35 : 1), 1.1);
      o.connect(f); f.connect(g); g.connect(bus || uscita || sfxBus);
      o.start(t); o.stop(t + 1.3);
    });
  }
  function taiko(t, vol, bus) {
    tone('sine', 110, 45, t, 0.45, vol, bus);
    noise(t, 0.08, vol * 0.35, 'lowpass', 800, 200, 1, bus);
  }
  const PENTA = [0, 3, 5, 7, 10]; // pentatonica minore
  const noteF = (base, n) => base * Math.pow(2, (PENTA[((n % 5) + 5) % 5] + 12 * Math.floor(n / 5)) / 12);

  // ------------------------------------------------------------ effetti
  const caso = (a, b) => a + Math.random() * (b - a); // due colpi uguali di fila suonano finti: ognuno cambia un poco
  function gong(t, v, f) { [1, 1.49, 2.1, 2.7, 3.74, 5.2].forEach((r, i) => tone('sine', f * r * 1.01, f * r, t, 2.8 - i * 0.35, 0.34 * v / (i + 1))); noise(t, 0.25, 0.14 * v, 'bandpass', 1800, 700, 2); }
  function tonfo(t, v) { tone('sine', 120, 34, t, 0.5, v); noise(t, 0.16, v * 0.5, 'lowpass', 900, 140, 0.8); }
  function folla(t, v) { [[620, 0.5], [1150, 0.34], [2600, 0.12]].forEach(([f, k], i) => { noise(t + i * 0.03, 1.5, v * k, 'bandpass', f * 0.85, f * 1.12, 2.2, null, 0.28); }); } // il pubblico che esulta
  function piatto(t, v, bus) { noise(t, 1.3, v, 'highpass', 5200, 7500, 0.6, bus); }
  function legno(t, f, v) { tone('sine', f, f * 0.92, t, 0.045, v); tone('sine', f * 1.52, f * 1.45, t, 0.03, v * 0.5); }
  const FX = {
    tap(t) { legno(t, 980, 0.16); },
    turn(t) { tone('triangle', 660, 660, t, 0.08, 0.15); tone('triangle', 990, 990, t + 0.07, 0.1, 0.12); },
    whoosh(t) { const f = caso(0.85, 1.2); noise(t, 0.12, 0.34, 'bandpass', 420 * f, 2600 * f, 1.6, null, 0.05); noise(t + 0.13, 0.16, 0.26, 'bandpass', 2400 * f, 600 * f, 1.6, null, 0.02); },
    hit(t) { const f = caso(0.86, 1.16); tone('triangle', 230 * f, 62 * f, t, 0.17, 0.75); noise(t, 0.05, 0.75, 'bandpass', 2300 * f, 900, 0.9); noise(t, 0.1, 0.4, 'lowpass', 1500 * f, 260, 0.8); },
    bighit(t) { const f = caso(0.9, 1.1); tone('sine', 150 * f, 32, t, 0.55, 1); tone('sawtooth', 190 * f, 44, t, 0.2, 0.4); noise(t, 0.06, 0.9, 'bandpass', 2600 * f, 1100, 0.7); noise(t + 0.01, 0.32, 0.6, 'lowpass', 4200, 180, 0.7); },
    ko(t) { // un boato, il gong e il pubblico
      tone('sine', 130, 28, t, 1, 1); noise(t, 0.7, 0.75, 'lowpass', 5200, 110, 0.6); tone('sawtooth', 900, 90, t, 0.45, 0.14); gong(t + 0.05, 0.9, 110); folla(t + 0.12, 0.5);
    },
    dodge(t) { noise(t, 0.12, 0.34, 'highpass', 1800, 5200, 1, null, 0.03); tone('sine', 900, 1700, t, 0.12, 0.07); },
    shield(t) { const f = caso(0.95, 1.06); [1180, 1770, 2660, 3900].forEach((p, i) => tone('sine', p * f, p * f, t, 0.5 - i * 0.09, 0.15 / (i + 1))); noise(t, 0.04, 0.35, 'bandpass', 3200, 2400, 1.4); tone('triangle', 190, 110, t, 0.09, 0.3); },
    buff(t) { noise(t, 0.3, 0.12, 'bandpass', 500, 5200, 1.4, null, 0.22); [0, 2, 4, 5].forEach((n, i) => pluck(noteM(293.66, n + 5), t + i * 0.06, 0.35)); },
    debuff(t) { [5, 3, 1, 0].forEach((n, i) => tone('square', noteF(146.83, n + 5), null, t + i * 0.08, 0.12, 0.08)); noise(t, 0.35, 0.14, 'lowpass', 1400, 180, 1); },
    stun(t) { tone('sine', 300, 900, t, 0.25, 0.3); [0, 1, 2, 3].forEach(i => tone('sine', 2200 + (i % 2) * 420, null, t + 0.18 + i * 0.1, 0.2, 0.08)); },
    confuse(t) { tone('sine', 500, 350, t, 0.2, 0.2); tone('sine', 350, 600, t + 0.18, 0.25, 0.2); },
    magic(t) { noise(t, 0.35, 0.12, 'bandpass', 900, 6500, 2, null, 0.12); for (let i = 0; i < 7; i++) tone('sine', noteM(587.33, Math.floor(Math.random() * 8)), null, t + i * 0.045, 0.34, 0.075); },
    heal(t) { [0, 2, 4, 5].forEach((n, i) => tone('sine', noteM(440, n + 5), null, t + i * 0.09, 0.45, 0.12)); noise(t, 0.5, 0.05, 'highpass', 4000, 8000, 1, null, 0.2); },
    event(t) { gong(t, 0.9, 110); tonfo(t, 0.8); for (let i = 0; i < 6; i++) taiko(t + 0.3 + i * 0.08, 0.25 + i * 0.06); },
    // ingressi in campo: vetro che va in frantumi, sedia di metallo che si spacca, fuochi d'artificio
    glass(t) { noise(t, 0.5, 0.7, 'highpass', 3000, 7000, 1); for (let i = 0; i < 9; i++) tone('sine', 2500 + Math.random() * 3500, null, t + Math.random() * 0.4, 0.15, 0.06); },
    crash(t) { tone('square', 420, 140, t, 0.18, 0.25); tone('triangle', 900, 610, t, 0.3, 0.12); noise(t, 0.3, 0.7, 'bandpass', 2500, 800, 1.5); tonfo(t, 0.6); },
    pyro(t) { noise(t, 0.6, 0.6, 'lowpass', 600, 120, 0.7); tone('sine', 70, 35, t, 0.5, 0.7); for (let i = 0; i < 6; i++) noise(t + caso(0.1, 0.6), 0.03, 0.2, 'highpass', 3000, 5000, 1); },
    win(t) { [0, 2, 4, 5, 7, 9].forEach((n, i) => pluck(noteM(293.66, n + 5), t + i * 0.12, 0.45)); taiko(t, 0.8); taiko(t + 0.72, 0.9); piatto(t + 0.72, 0.2); folla(t + 0.6, 0.6); },
    lose(t) { [7, 5, 3, 0].forEach((n, i) => pluck(noteF(146.83, n + 5), t + i * 0.22, 0.4)); gong(t + 0.9, 0.4, 82); },
    // passaggi: dal menu alla modalità, dalla scelta al combattimento. Il colpo cade a 0,3 s, quando il sipario ha coperto lo schermo
    sipario(t) { noise(t, 0.08, 0.5, 'bandpass', 260, 4800, 1.2, null, 0.3); tone('sawtooth', 70, 280, t, 0.3, 0.1); FX.botto(t + 0.3); },
    botto(t) { tonfo(t, 0.9); taiko(t, 0.7); gong(t, 0.8, 98); piatto(t, 0.22); noise(t + 0.1, 0.5, 0.25, 'bandpass', 3200, 300, 1.2, null, 0.05); },
    combatti(t) { taiko(t, 1); tonfo(t, 1); gong(t, 1, 110); piatto(t, 0.3); [0, 4, 7, 12].forEach(n => tone('sawtooth', 146.83 * Math.pow(2, n / 12), null, t, 0.5, 0.07)); folla(t + 0.1, 0.55); },
    foglio(t) { noise(t, 0.1, 0.16, 'bandpass', 900, 3400, 1, null, 0.05); noise(t + 0.1, 0.09, 0.08, 'bandpass', 3000, 1200, 1); },
    scegli(t) { legno(t, 740, 0.14); pluck(noteM(293.66, 5), t + 0.01, 0.3); pluck(noteM(293.66, 7), t + 0.08, 0.34); noise(t, 0.12, 0.14, 'bandpass', 700, 2600, 1.4, null, 0.04); },
    conferma(t) { [0, 2, 5].forEach((n, i) => pluck(noteM(293.66, n + 5), t + i * 0.055, 0.34)); taiko(t + 0.11, 0.7); },
    indietro(t) { pluck(noteM(293.66, 5), t, 0.24); pluck(noteM(293.66, 3), t + 0.07, 0.24); noise(t, 0.12, 0.1, 'bandpass', 2200, 600, 1.2, null, 0.02); },
    // corpo a corpo
    presa(t) { noise(t, 0.09, 0.5, 'lowpass', 1300, 400, 1); noise(t + 0.06, 0.1, 0.22, 'bandpass', 2600, 1500, 1.2, null, 0.02); tone('triangle', 170, 90, t, 0.1, 0.4); },
    crac(t) { for (let i = 0; i < 6; i++) noise(t + i * caso(0.008, 0.02), 0.014, 0.75 - i * 0.08, 'bandpass', caso(1700, 3600), 1400, 2.5); tone('triangle', 260, 70, t, 0.1, 0.5); },
    lama(t) { const f = caso(0.94, 1.08); noise(t, 0.16, 0.34, 'highpass', 2600, 7200, 1, null, 0.02); [2350, 3720, 5480].forEach((p, i) => tone('sine', p * f, p * f * 0.99, t + 0.04, 0.55 - i * 0.12, 0.1 / (i + 1))); },
    tonfo(t) { tonfo(t, 0.85); noise(t + 0.03, 0.22, 0.16, 'bandpass', 900, 350, 1, null, 0.03); },
    folla(t) { folla(t, 0.7); },
    // modalità storia
    bump(t) { tone('square', 110, 80, t, 0.07, 0.06); },
    door(t) { noise(t, 0.18, 0.2, 'bandpass', 600, 1500, 2); tone('sine', 520, 390, t + 0.05, 0.15, 0.1); },
    jump(t) { tone('sine', 280, 640, t, 0.16, 0.14); noise(t, 0.1, 0.12, 'bandpass', 600, 1800, 1.2, null, 0.03); },
    item(t) { [0, 2, 4, 5].forEach((n, i) => pluck(noteM(392, n + 5), t + i * 0.09, 0.32)); },
    alert(t) { tone('square', 1320, 1320, t, 0.07, 0.1); tone('square', 1760, 1760, t + 0.08, 0.12, 0.1); },
    encounter(t) { tone('sawtooth', 120, 900, t, 0.5, 0.18); noise(t, 0.1, 0.3, 'bandpass', 300, 4000, 1.2, null, 0.4); for (let i = 0; i < 4; i++) taiko(t + 0.1 + i * 0.1, 0.3 + i * 0.1); gong(t + 0.52, 0.6, 98); },
  };
  // i suoni grossi risuonano nella sala e per un attimo fanno largo nella musica: [quanta sala, quanta musica resta, per quanto]
  const GROSSI = { bighit: [0.3, 0.55, 0.16], ko: [0.55, 0.3, 0.7], event: [0.4, 0.5, 0.5], sipario: [0.5, 0.25, 0.6], botto: [0.5, 0.4, 0.5], combatti: [0.5, 0.4, 0.5], crash: [0.3, 0.6, 0.2], crac: [0.35, 0.4, 0.25], shield: [0.25, 1, 0], magic: [0.35, 1, 0], win: [0.3, 1, 0], lama: [0.25, 1, 0], encounter: [0.4, 0.4, 0.5] };
  let uscita = null, sala = null; const fresco = {};
  /** La stanza attorno ai suoni: un'eco breve, calcolata una volta. */
  function riverbero() {
    if (sala) return sala;
    const n = Math.floor(ctx.sampleRate * 0.9), b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2); }
    sala = ctx.createConvolver(); sala.buffer = b; sala.connect(sfxBus); return sala;
  }

  function play(name, k, lato) {
    if (!opt.sfx || !init() || ctx.state !== 'running') return;
    const f = FX[name], ora = ctx.currentTime; if (!f || ora - (fresco[name] || -1) < 0.03) return; // due uguali nello stesso istante si sommano e basta
    fresco[name] = ora;
    const forza = k === undefined ? 1 : k > 1 ? Math.min(1, 0.45 + k / 120) : Math.max(0.05, k), G = GROSSI[name];
    uscita = ctx.createGain(); uscita.gain.value = forza;
    if (lato && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-0.7, Math.min(0.7, lato)); uscita.connect(p); p.connect(sfxBus); } else uscita.connect(sfxBus);
    if (G) {
      const s = ctx.createGain(); s.gain.value = G[0]; uscita.connect(s); s.connect(riverbero());
      if (G[1] < 1) { velo.gain.cancelScheduledValues(ora); velo.gain.setTargetAtTime(1 - (1 - G[1]) * forza, ora, 0.015); velo.gain.setTargetAtTime(1, ora + G[2], 0.25); }
    }
    try { f(ora + 0.01, k); } finally { uscita = null; }
  }

  // ------------------------------------------------------------ "Musica dei Prodigy": breakbeat sintetizzato
  function prodigy() {
    if (!opt.sfx || !init() || ctx.state !== 'running') return;
    const t0 = ctx.currentTime + 0.02, b = 60 / 140 / 2; // crome a 140 bpm
    duck = t0 + b * 16;
    musicBus.gain.setTargetAtTime(0.02, t0, 0.05);
    musicBus.gain.setTargetAtTime(0.22, duck, 0.4);
    const kick = [0, 3, 6, 10, 11], snare = [4, 12], bass = [0, 0, 3, 5, 0, 7, 5, 3];
    for (let i = 0; i < 16; i++) {
      const t = t0 + i * b;
      if (kick.includes(i % 16)) tone('sine', 150, 45, t, 0.25, 0.9);
      if (snare.includes(i % 16)) noise(t, 0.16, 0.7, 'highpass', 1500, 900, 0.7);
      noise(t, 0.04, 0.2, 'highpass', 7000, 9000, 1);
      if (i % 2 === 0) {
        const o = ctx.createOscillator(), g = ctx.createGain(), sh = ctx.createWaveShaper();
        const curve = new Float32Array(256); for (let j = 0; j < 256; j++) { const x = j / 128 - 1; curve[j] = Math.tanh(x * 4); }
        sh.curve = curve;
        o.type = 'sawtooth'; o.frequency.value = 55 * Math.pow(2, bass[(i / 2) % 8] / 12);
        env(g, t, 0.005, 0.25, b * 1.8);
        o.connect(sh); sh.connect(g); g.connect(sfxBus); o.start(t); o.stop(t + b * 2);
      }
    }
    // la sirena
    tone('square', 880, 1760, t0 + b * 8, b * 7, 0.06);
  }

  // ------------------------------------------------------------ musica di sottofondo generativa
  function startMusic() {
    if (musicOn || !ctx) return;
    musicOn = true;
    nextNote = ctx.currentTime + 0.1; step = 0;
    musicBus.gain.setTargetAtTime(0.22, ctx.currentTime, 0.5);
    musicTimer = setInterval(schedule, 40);
    syncSong();
  }
  function stopMusic() {
    musicOn = false;
    if (musicTimer) clearInterval(musicTimer);
    musicTimer = null;
    if (ctx) musicBus.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.3);
    syncSong();
  }
  const BEAT = 60 / 84 / 2; // crome a 84 bpm
  let phrase = [], track = 'lobby'; // il gioco si apre nel menu principale
  const newPhrase = (len, lo, hi, rest) => { let n = lo + 3 + Math.floor(Math.random() * 3); return Array.from({ length: len }, () => { n += Math.floor(Math.random() * 5) - 2; n = Math.max(lo, Math.min(hi, n)); return Math.random() < rest ? null : n; }); };
  const MAJ = [0, 2, 4, 7, 9]; // pentatonica maggiore, per la musica del viaggio
  const noteM = (base, n) => base * Math.pow(2, (MAJ[((n % 5) + 5) % 5] + 12 * Math.floor(n / 5)) / 12);
  const TRACKS = {
    // in palestra: taiko, bordone e melodia pentatonica che varia lentamente
    tempio: { beat: BEAT, step(t, s) { s %= 32;
      if (s % 8 === 0) taiko(t, 0.5, musicBus);
      if (s % 8 === 6 && Math.random() < 0.6) taiko(t, 0.22, musicBus);
      if (s % 16 === 12) noise(t, 0.05, 0.12, 'bandpass', 2500, 2000, 4, musicBus); // legnetto
      if (s === 0) tone('sine', 73.42, 73.42, t, BEAT * 30, 0.18, musicBus);
      if (s === 0 && (!phrase.length || Math.random() < 0.5)) phrase = newPhrase(16, 2, 11, 0.45);
      if (s % 2 === 0) { const n = phrase[s / 2]; if (n !== null && n !== undefined) pluck(noteF(146.83, n), t, 0.28, musicBus); }
    } },
    // in viaggio: allegra, giro di basso Sol–Mi–Do–Re e un tema che torna (A A')
    mondo: { beat: 60 / 116 / 2, step(t, s) { s %= 32;
      const root = [98, 82.41, 65.41, 73.42][Math.floor(s / 8)];
      if (s % 8 === 0) tone('triangle', root, root, t, 0.5, 0.22, musicBus);
      if (s % 8 === 4) tone('triangle', root * 1.5, root * 1.5, t, 0.35, 0.16, musicBus);
      if (s % 4 === 2) noise(t, 0.03, 0.06, 'highpass', 7000, 7000, 1, musicBus);
      if (s === 0 && (!phrase.length || Math.random() < 0.3)) phrase = newPhrase(16, 4, 12, 0.3);
      const n = s < 28 ? phrase[s % 16] : phrase[s % 16] === null ? null : phrase[s % 16] - 1;
      if (n !== null && n !== undefined) pluck(noteM(196, n), t, 0.2, musicBus);
    } },
    // in grotta: bordone basso, note rade con eco, gocce
    grotta: { beat: 60 / 70 / 2, step(t, s) { s %= 32;
      if (s === 0) tone('sine', 55, 55, t, 6, 0.2, musicBus);
      if (s === 0 && (!phrase.length || Math.random() < 0.5)) phrase = newPhrase(32, 3, 12, 0.75);
      const n = phrase[s];
      if (n !== null && n !== undefined) { pluck(noteF(220, n), t, 0.16, musicBus); pluck(noteF(220, n), t + 0.32, 0.05, musicBus); }
      if (Math.random() < 0.06) tone('sine', 1900, 1100, t, 0.09, 0.05, musicBus);
    } },
  };
  // ------------------------------------------------------------ musiche di battaglia: chitarra, tamburi e una voce che squilla
  // Melodie originali. Un gettone per sedicesimo: nota (es. "f#5", "bb4"), "-" la tiene, "." è pausa; "|" separa le battute.
  // Accordi: uno per battuta ("em", "c", "f#"…): da lì nascono il basso che salta d'ottava e gli arpeggi.
  const SEMI = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
  const midi = n => { const m = /^([a-g])(#|b)?(\d)$/.exec(n); return SEMI[m[1]] + (m[2] === '#' ? 1 : m[2] ? -1 : 0) + 12 * (+m[3] + 1); };
  const mhz = m => 440 * Math.pow(2, (m - 69) / 12);
  function parseLead(str) {
    const tk = str.trim().split(/\s+/).filter(x => x !== '|');
    return tk.map((x, i) => { if (x === '-' || x === '.') return null; let len = 1; while (tk[i + len] === '-') len++; return [mhz(midi(x)), len]; });
  }
  const parseChord = c => { const m = /^([a-g])(#|b)?(m)?$/.exec(c); const r = midi(m[1] + (m[2] || '') + '2'); return [r, r + (m[3] ? 3 : 4), r + 7]; };
  // ---- strumenti da battaglia
  let pedali = null;
  /** Pedali condivisi: la distorsione della chitarra e l'eco della voce solista. */
  function pedaliera() {
    if (pedali) return pedali;
    const c = new Float32Array(257); for (let i = 0; i < 257; i++) c[i] = Math.tanh((i / 128 - 1) * 3.4);
    const dist = ctx.createGain(), sh = ctx.createWaveShaper(), lp = ctx.createBiquadFilter(), hp = ctx.createBiquadFilter(), g = ctx.createGain();
    sh.curve = c; lp.type = 'lowpass'; lp.frequency.value = 3300; hp.type = 'highpass'; hp.frequency.value = 95; g.gain.value = 0.16;
    dist.connect(sh); sh.connect(lp); lp.connect(hp); hp.connect(g); g.connect(musicBus);
    const eco = ctx.createDelay(1), fb = ctx.createGain(), wet = ctx.createGain(); fb.gain.value = 0.28; wet.gain.value = 0.26;
    eco.connect(fb); fb.connect(eco); eco.connect(wet); wet.connect(musicBus);
    return (pedali = { dist, eco });
  }
  function accordo(m, t, dur, vol, muto) { // chitarra: tonica e quinta, smorzata o aperta
    const g = ctx.createGain(), f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = muto ? 700 : 2600;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.004); g.gain.setTargetAtTime(vol * (muto ? 0.05 : 0.7), t + 0.02, muto ? 0.035 : 0.12); g.gain.setTargetAtTime(0.0001, t + dur, 0.02);
    [0, 7].forEach((n, i) => { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mhz(m + n); o.detune.value = i ? 4 : -5; o.connect(f); o.start(t); o.stop(t + dur + 0.12); });
    f.connect(g); g.connect(pedaliera().dist);
  }
  function solista(f, t, dur, vol) { // due seghe un'ottava sotto e una quadra sopra: squilla come un suona, senza fischiare
    const g = ctx.createGain(), fl = ctx.createBiquadFilter(), os = [['sawtooth', f / 2, -7, 0.5], ['square', f, 0, 0.3], ...(leggero ? [] : [['sawtooth', f / 2, 7, 0.5]])];
    fl.type = 'lowpass'; fl.Q.value = 1.2; fl.frequency.value = 3000;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.setTargetAtTime(vol * 0.7, t + 0.04, 0.1); g.gain.setTargetAtTime(0.0001, t + dur * 0.92, 0.03);
    let l = null; if (dur > 0.3) { l = ctx.createGain(); l.gain.value = 14; const q = ctx.createOscillator(); q.frequency.value = 5.6; q.connect(l); q.start(t + 0.16); q.stop(t + dur + 0.15); }
    os.forEach(([type, hz, det, v]) => { const o = ctx.createOscillator(), a = ctx.createGain(); o.type = type; o.detune.value = det; a.gain.value = v; o.frequency.setValueAtTime(hz * 0.975, t); o.frequency.exponentialRampToValueAtTime(hz, t + 0.035); if (l) l.connect(o.detune); o.connect(a); a.connect(fl); o.start(t); o.stop(t + dur + 0.2); });
    fl.connect(g); g.connect(musicBus); g.connect(pedaliera().eco);
  }
  const corda = (f, t, v) => { tone('triangle', f, null, t, 0.5, v, musicBus); if (!leggero) tone('sawtooth', f, null, t, 0.07, v * 0.3, musicBus); };
  const cassa = (t, v) => { tone('sine', 165, 46, t, 0.2, v, musicBus); noise(t, 0.012, v * 0.4, 'highpass', 2500, 2500, 0.7, musicBus); };
  const rullante = (t, v) => { noise(t, 0.13, v, 'bandpass', 2100, 1500, 0.6, musicBus); noise(t, 0.07, v * 0.5, 'highpass', 5200, 5200, 0.7, musicBus); tone('triangle', 245, 165, t, 0.08, v * 0.6, musicBus); };
  const tamburo = (t, f, v) => { tone('sine', f, f * 0.5, t, 0.22, v, musicBus); noise(t, 0.03, v * 0.25, 'bandpass', f * 6, f * 4, 1, musicBus); };
  /** Una musica di battaglia: strofa serrata, poi ritornello largo con la cassa in quattro. Chi ha `giri` lo ripete intero prima di ricominciare. */
  function chip(d) {
    const beat = 60 / d.bpm / 4, mel = parseLead(d.lead), chords = d.chords.split(' ').map(parseChord), bars = chords.length, dr = d.drums || {};
    return { beat, brano: d, mel, chords, step(t, s) {
      pedaliera().eco.delayTime.value = beat * 3;
      const intro = d.intro === false ? 0 : 16;
      if (s < intro) { // rullata che sale e colpi di chitarra: si parte già di corsa
        const c = chords[0][0];
        if (s === 0) { piatto(t, 0.3, musicBus); accordo(c, t, beat * 5, 0.5); }
        if (s === 6 || s === 10) accordo(c + (s === 6 ? 0 : -2), t, beat * 3, 0.5);
        if (s % 4 === 0) cassa(t, 0.7);
        if (s >= 4) tamburo(t, 230 - (s % 4) * 30, 0.12 + s * 0.025);
        if (s >= 8) rullante(t, 0.05 + (s - 8) * 0.03);
        if (s >= 12) solista(mhz(chords[0][(s - 12) % 3] + 24 + (s === 15 ? 12 : 0)), t, beat * 0.9, 0.2);
        return;
      }
      const k = (s - intro) % (bars * 16), b = Math.floor(k / 16), i = k % 16, ch = chords[b], largo = b >= bars / 2, fine = b % 4 === 3, ultimo = b % 8 === 7;
      const c = dr.c || (largo ? 'x...x...x...x...' : 'x.....x.x.x.....'), rl = dr.s || '....x.......x...', gt = d.gtr || (largo ? 'X.....X.....X...' : 'X.xxX.xxX.xxX.x.');
      if (i === 0 && b % 4 === 0) piatto(t, b % 8 ? 0.16 : 0.28, musicBus);
      const n = mel[k];
      if (n) solista(n[0], t, n[1] * beat, d.vol || 0.3);
      if (i % 2 === 0) { const m = ch[0] + (i === 6 || i === 14 ? 12 : i === 12 ? 7 : 0), f = mhz(m); tone('triangle', f, null, t, beat * 1.7, 0.42, musicBus); tone('sawtooth', f, null, t, beat * 1.1, 0.07, musicBus); }
      if (gt[i] !== '.') accordo(ch[0] + 12 - (ch[0] >= 43 ? 12 : 0), t, gt[i] === 'X' ? beat * (largo ? 5 : 1.8) : beat * 0.6, gt[i] === 'X' ? 0.5 : 0.34, gt[i] === 'x');
      if (d.arp !== false && (largo ? i % 2 === 0 : i % 4 === 2)) corda(mhz([ch[0], ch[1], ch[2], ch[0] + 12, ch[1] + 12, ch[2], ch[1], ch[2] - 12][(i >> 1) % 8] + 24), t, 0.13); // le corde del guzheng
      if (ultimo ? i < 8 : true) { if (c[i] === 'x') cassa(t, 0.75); if (rl[i] === 'x') rullante(t, 0.42); }
      if (ultimo && i >= 8) { tamburo(t, [250, 250, 205, 205, 165, 165, 130, 130][i - 8], 0.34 + (i - 8) * 0.03); if (i >= 12) rullante(t, 0.16 + (i - 12) * 0.06); } // stacco prima di cambiare sezione
      else if (fine && i >= 13) rullante(t, 0.2);
      if (largo ? i % 4 === 2 : i % 2 === 0) noise(t, largo ? 0.09 : 0.03, largo ? 0.13 : i % 4 ? 0.07 : 0.1, 'highpass', 8000, 8000, 1, musicBus);
      if (i === 0 || i === 10 || (d.taiko && i === 6)) taiko(t, d.taiko ? 0.6 : 0.34, musicBus);
      if (i === 0 && b === 0 && d.drone) tone('sine', mhz(ch[0] - 12), null, t, beat * 64, 0.14, musicBus);
    } };
  }
  Object.assign(TRACKS, {
    // Stone Temple Smash: re maggiore con il settimo grado abbassato, da inno
    smash: chip({ bpm: 164, chords: 'd d c g d d g a g a f#m bm g a d a', lead: `
      d5 - d5 - f#5 - a5 - - - a5 b5 a5 - f#5 - | a5 - - - f#5 - e5 - d5 - - - e5 - f#5 - | g5 - g5 - e5 - c5 - - - c5 d5 e5 - g5 - | b5 - - - a5 - g5 - d5 - - - g5 - a5 - |
      d6 - d6 - a5 - f#5 - - - f#5 g5 a5 - b5 - | a5 - - - f#5 - a5 - d6 - - - e6 - f#6 - | g6 - f#6 - e6 - d6 - b5 - - - d6 - b5 - | c#6 - - - e6 - - - a5 - b5 - c#6 - e6 - |
      d6 - - - - - b5 - g5 - b5 - d6 - - - | e6 - - - - - c#6 - a5 - c#6 - e6 - - - | f#6 - - - e6 - c#6 - a5 - - - c#6 - e6 - | d6 - - - c#6 - b5 - f#5 - - - b5 - d6 - |
      g6 - - - f#6 - e6 - d6 - - - b5 - d6 - | e6 - - - c#6 - e6 - a6 - - - g6 - e6 - | f#6 - - - - - - - d6 - a5 - d6 - f#6 - | e6 - - - - - - - a5 a5 b5 b5 c#6 c#6 e6 e6` }),
    // spirito selvatico: mi minore, saltellante
    selvatico: chip({ bpm: 156, chords: 'em c d b em c am b', lead: `
      e5 - - - b4 - e5 - g5 - - - f#5 - e5 - | c5 - - - e5 - g5 - c6 - - - b5 - g5 - | a5 - - - f#5 - d5 - a5 - b5 - c6 - b5 - | b5 - - - - - a5 g5 f#5 - d#5 - f#5 - b4 - |
      g5 - f#5 - e5 - - - g5 - a5 - b5 - - - | c6 - b5 - a5 - g5 - e5 - - - g5 - c6 - | a5 - - - c6 - e6 - d6 - c6 - b5 - a5 - | b5 - - - - - - - d#6 - - - f#6 - - -` }),
    // allenatore: sol maggiore, spensierata e di corsa
    allenatore: chip({ bpm: 158, chords: 'g d em c g d c d c d bm em c d g d', lead: `
      b5 - g5 - d5 - g5 - b5 - - - a5 - g5 - | a5 - - - f#5 - d5 - - - d5 - e5 - f#5 - | g5 - e5 - b4 - e5 - g5 - - - a5 - b5 - | c6 - - - b5 - a5 - g5 - - - e5 - g5 - |
      d6 - b5 - g5 - b5 - d6 - - - e6 - d6 - | a5 - - - d6 - - - f#6 - e6 - d6 - a5 - | e6 - - - d6 - c6 - g5 - a5 - c6 - e6 - | d6 - - - - - - - a5 - b5 - c6 - d6 - |
      e6 - - e6 - - d6 - c6 - - c6 - - g5 - | d6 - - d6 - - a5 - f#5 - - a5 - - d6 - | d6 - - d6 - - b5 - f#5 - - f#5 - - a5 - | b5 - - - g5 - b5 - e6 - - - d6 - b5 - |
      c6 - - c6 - - e6 - g6 - - e6 - - c6 - | a5 - - a5 - - d6 - f#6 - - d6 - - a5 - | g6 - - - f#6 - d6 - b5 - - - d6 - g6 - | f#6 - - - - - - - d6 c6 b5 a5 b5 c6 d6 f#6` }),
    // rivale: la maggiore da rock, sfrontata e sincopata
    rivale: chip({ bpm: 170, chords: 'a a g d a a g e f g a a f g e e', drums: { c: 'x..x..x.x..x....' }, lead: `
      a5 - . a5 . c#6 - e6 . e6 - c#6 b5 - a5 - | e6 - . e6 . c#6 - a5 - - - b5 - c#6 - . | d6 - . d6 . b5 - g5 . g5 - b5 d6 - g6 - | f#6 - - - e6 - d6 - a5 - - - d6 - e6 - |
      a5 - . a5 . c#6 - e6 . e6 - c#6 b5 - a5 - | a6 - . a6 . e6 - c#6 - - - e6 - c#6 - . | b5 - . b5 . d6 - g6 . g6 - f#6 d6 - b5 - | g#5 - - - b5 - - - e6 - - - d6 - b5 - |
      c6 - - - a5 - c6 - f6 - - - e6 - c6 - | d6 - - - b5 - d6 - g6 - - - f6 - d6 - | e6 - - - c#6 - a5 - c#6 - e6 - a6 - - - | a6 - g6 - e6 - c#6 - a5 - - - - - . . |
      c6 - c6 - a5 - f5 - a5 - c6 - f6 - - - | d6 - d6 - b5 - g5 - b5 - d6 - g6 - - - | g#6 - - - e6 - b5 - g#5 - b5 - e6 - - - | e6 e6 . e6 e6 . e6 . b5 - d6 - e6 - g#6 -` }),
    // capopalestra: do maggiore, eroica
    capopalestra: chip({ bpm: 154, chords: 'f g em am f g c c f g e am dm g c g', lead: `
      a5 - - - c6 - a5 - f5 - a5 - c6 - - - | b5 - - - d6 - b5 - g5 - b5 - d6 - - - | g6 - - - e6 - b5 - g5 - - - b5 - e6 - | e6 - - - c6 - a5 - e5 - - - a5 - c6 - |
      c6 - c6 - a5 - c6 - f6 - - - e6 - c6 - | d6 - d6 - b5 - d6 - g6 - - - f6 - d6 - | e6 - - - - - g6 - e6 - c6 - g5 - c6 - | c6 - - - - - - - g5 - a5 - b5 - c6 - |
      f6 - - - e6 - f6 - c6 - - - a5 - c6 - | g6 - - - f6 - g6 - d6 - - - b5 - d6 - | g#6 - - - e6 - b5 - g#5 - - - b5 - e6 - | a6 - - - e6 - c6 - a5 - c6 - e6 - a6 - |
      a6 - f6 - d6 - f6 - a6 - - - f6 - d6 - | g6 - d6 - b5 - d6 - g6 - - - f6 - d6 - | e6 - - - - - - - c6 - e6 - g6 - - - | d6 - - - - - - - g5 g5 a5 a5 b5 b5 d6 d6` }),
    // Leggende: do minore, solenne, con taiko e bordone
    leggenda: chip({ bpm: 138, chords: 'cm ab bb g cm ab fm g', taiko: true, drone: true, lead: `
      c5 - - - - - eb5 - f5 - - - g5 - - - | ab5 - - - g5 - - - eb5 - - - c5 - - - | bb4 - - - d5 - f5 - bb5 - - - ab5 - g5 - | g5 - - - - - - - b4 - d5 - f5 - g5 - |
      c6 - - - bb5 - g5 - f5 - - - eb5 - f5 - | g5 - - - eb5 - c5 - ab5 - - - g5 - - - | f5 - - - ab5 - c6 - f6 - - - eb6 - c6 - | d6 - - - - - - - b5 - - - g5 - - -` }),
    // la sfida finale con il Maestro: si minore, velocissima
    finale: chip({ bpm: 172, chords: 'bm g a f# bm g em f#', lead: `
      b5 - f#5 - b5 - d6 - c#6 - b5 - a5 - f#5 - | g5 - d5 - g5 - b5 - a5 - g5 - f#5 - d5 - | e5 - a5 - c#6 - e6 - d6 - c#6 - a5 - e5 - | f#5 - - - a#5 - - - c#6 - - - f#6 - - - |
      b6 - - - a6 - f#6 - d6 - - - b5 - - - | g6 - f#6 - e6 - d6 - b5 - - - g5 - - - | e6 - f#6 - g6 - a6 - g6 - f#6 - e6 - c#6 - | f#6 - - - - - - - - - - - a#5 - c#6 -` }),
    // vittoria: fanfara in do maggiore
    vittoria: chip({ bpm: 140, intro: false, chords: 'c f g c', gtr: 'X...X...X...X...', lead: `
      c5 - e5 - g5 - c6 - - - g5 - e5 - g5 - | a5 - - - f5 - a5 - c6 - - - a5 - - - | b5 - - - g5 - d5 - g5 - a5 - b5 - d6 - | c6 - - - - - - - g5 - e5 - c5 - - -` }),
    // la scelta dei lottatori: basso, tamburi e corde che girano, per scaldarsi
    scelta: { beat: 60 / 112 / 4, step(t, s) { s %= 128;
      const c = [50, 50, 48, 43, 50, 47, 43, 45][Math.floor(s / 16)], i = s % 16, M = s >= 64;
      if ('x..x..x...x..x..'[i] === 'x') { tone('triangle', mhz(c - 12), null, t, 0.28, 0.42, musicBus); tone('sawtooth', mhz(c - 12), null, t, 0.14, 0.05, musicBus); }
      if (i === 0 || i === 6 || i === 10) taiko(t, i ? 0.3 : 0.55, musicBus);
      if (i === 4 || i === 12) { rullante(t, 0.22); }
      if (i % 2 === 0) noise(t, 0.03, i % 4 ? 0.1 : 0.05, 'highpass', 8000, 8000, 1, musicBus);
      if (s % 64 === 0) piatto(t, 0.14, musicBus);
      const n = (M ? [9, null, 7, 9, null, 10, 9, null, 7, null, 5, 7, null, 5, 4, null] : [5, null, null, 7, null, null, 9, null, 7, null, 5, null, 4, null, 5, null])[i];
      if (n !== null) pluck(noteM(146.83, n - [0, 0, 1, 2, 0, 1, 2, 1][Math.floor(s / 16)]), t, 0.3, musicBus);
    } },
  });
  // la lobby suona la canzone vera, da file: parte e si ferma insieme alla musica, riprende da dove era rimasta.
  // Anche il remix del Maestro Liming Yue (le sue grida originali) è un file: suona nella sfida della Grotta dei Sussurri.
  // La lobby è un <audio preload="auto"> in cima a index.html: comincia a scaricarsi prima degli script.
  const FILES = { lobby: ['audio/lobby.mp3', 0.6], liming: ['audio/liming/remix.mp3', 0.55] };
  Object.keys(FILES).forEach(k => { TRACKS[k] = { beat: 0.5, step() {} }; });
  const songs = {}, sfuma = {};
  const early = document.getElementById('canzone-lobby');
  if (early) { songs.lobby = early; early.loop = true; early.volume = FILES.lobby[1]; }
  function syncSong() {
    for (const k of Object.keys(FILES)) {
      const want = musicOn && track === k && !document.hidden;
      if (want && !songs[k]) { songs[k] = new Audio(FILES[k][0]); songs[k].preload = 'auto'; songs[k].loop = true; songs[k].volume = FILES[k][1]; }
      const song = songs[k];
      if (!song) continue;
      clearInterval(sfuma[k]);
      if (want) { song.volume = FILES[k][1]; song.play().catch(() => { /* il browser aspetta un tocco */ }); } else if (document.hidden || song.paused) song.pause();
      else { let n = 10; sfuma[k] = setInterval(() => { song.volume = FILES[k][1] * Math.max(0, --n) / 10; if (n <= 0) { clearInterval(sfuma[k]); song.pause(); } }, 35); } // esce piano, niente taglio netto
    }
  }

  // ------------------------------------------------------------ campioni registrati (le grida di Liming Yue)
  // Sound.sample('shuaa1', { pan: -1..1, vol, rate }) → Promise che si risolve quando il suono finisce
  const buffers = {};
  function loadSample(name) {
    if (!buffers[name]) buffers[name] = fetch(`audio/liming/${name}.mp3`).then(r => r.arrayBuffer())
      .then(b => new Promise((res, rej) => ctx.decodeAudioData(b, res, rej))).catch(() => { delete buffers[name]; return null; });
    return buffers[name];
  }
  async function sample(name, o) {
    o = o || {};
    if (!opt.sfx || !init()) return;
    if (ctx.state === 'suspended') { try { await ctx.resume(); } catch (e) { return; } }
    const buf = await loadSample(name);
    if (!buf || ctx.state !== 'running') return;
    const src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = buf; src.playbackRate.value = o.rate || 1;
    g.gain.value = o.vol === undefined ? 1 : o.vol;
    let node = src;
    if (o.pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, o.pan)); src.connect(p); node = p; }
    node.connect(g);
    if (o.echo) { // eco di grotta
      const d = ctx.createDelay(1), fb = ctx.createGain(), wet = ctx.createGain();
      d.delayTime.value = 0.23; fb.gain.value = 0.38; wet.gain.value = 0.5;
      node.connect(d); d.connect(fb); fb.connect(d); d.connect(wet); wet.connect(sfxBus);
    }
    g.connect(sfxBus);
    src.start();
    return new Promise(res => { src.onended = res; });
  }
  function schedule() {
    if (!ctx || ctx.state !== 'running') return;
    const tr = TRACKS[track];
    while (nextNote < ctx.currentTime + 0.25) { tr.step(nextNote, step); nextNote += tr.beat; step++; }
  }
  // cambia la musica di sottofondo: 'lobby' (menu principale), 'tempio' (in partita), 'mondo' o 'grotta' (modalità storia)
  function setTrack(name) {
    if (!TRACKS[name] || name === track) return;
    track = name; step = 0; phrase = [];
    if (ctx) { // la musica nuova ha un canale suo: quella di prima sfuma con tutte le sue code
      const ora = ctx.currentTime, prima = musicBus;
      prima.gain.cancelScheduledValues(ora); prima.gain.setTargetAtTime(0.0001, ora, 0.07); setTimeout(() => prima.disconnect(), 600);
      musicBus = ctx.createGain(); musicBus.gain.value = musicOn ? 0.22 : 0.0001; musicBus.connect(velo); pedali = null;
      nextNote = ora + 0.3;
    }
    syncSong();
  }

  // ------------------------------------------------------------ vibrazione
  function buzz(pattern) {
    if (!opt.vibration) return;
    try { if (navigator.vibrate) navigator.vibrate(pattern); } catch (e) { /* non supportata */ }
  }

  window.Sound = {
    unlock, play, prodigy, buzz, setTrack, sample, musiche: TRACKS, preload: n => init() && loadSample(n),
    setSfx(v) { opt.sfx = !!v; },
    setMusic(v) { opt.music = !!v; if (!v) stopMusic(); else if (ctx && ctx.state === 'running') startMusic(); },
    setVibration(v) { opt.vibration = !!v; },
    get options() { return Object.assign({}, opt); },
  };
})();
