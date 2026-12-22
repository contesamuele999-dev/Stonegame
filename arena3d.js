/* STONE TEMPLE TAO — arena 3D
 * Lottatori 3D stilizzati (corpo in stile cartoon, volto dalla foto della carta)
 * che eseguono attacchi e mosse speciali. Usa Three.js (r128).
 *
 * API: Arena3D.available() · Arena3D.play(spec) → Promise · Arena3D.skip()
 * spec = { attacker: {card,name,rank}, move: 'Nome mossa', label: 'testo banner',
 *          targets: [{card,name,rank,ally, out:{dmg,heal,dodge,immune,ko,stun,confuse,para}}],
 *          self: {dmg,heal,ko}, flags: {prodigy, formula, confused, counter} }
 */
(function () {
  'use strict';
  const T = window.THREE;

  // ------------------------------------------------------------ dati dei personaggi
  // colore della divisa e dei bordi per ogni carta
  const LOOK = {
    adriano: ['#c0521f', '#f0a040'], alessandro: ['#2f2f35', '#e8631c'], andrea: ['#4b2d7a', '#d4ae62'],
    annastella: ['#2f7d3a', '#9be15d'], caterina: ['#5b2590', '#b04cff'],
    celeste: ['#2b3a6b', '#d4ae62'], chen: ['#8f1f1f', '#f2efe6'], chicca: ['#e8e2d6', '#e8631c'],
    christian: ['#26262b', '#3ec8e8'], elia: ['#5d6070', '#6fb3e6'], federica: ['#1a1a1f', '#ffd24a'],
    grazia: ['#8f1f1f', '#ffd24a'],
    katya: ['#161616', '#6fb3e6'], lorenzo: ['#141414', '#d8412f'], niccolo: ['#f2f2f2', '#e8631c'],
    samuele: ['#cfcac0', '#e8631c'],
    strahinja: ['#2b4c8c', '#6fb3e6'], viola: ['#8c2b2b', '#ff9a3d'], vittorio: ['#151515', '#e8631c'],
    signorello: ['#a3161b', '#d4ae62'], remigio: ['#2a5aa8', '#d8412f'], nicole: ['#f2ede6', '#e89ab0'],
    annalisa: ['#e9f2ea', '#55b98a'], wangting: ['#6d6a5e', '#d4ae62'], zhenglei: ['#f4efe2', '#b04cff'],
    liming: ['#1c1c1f', '#d8412f'], gatto: ['#d4a530', '#c8322a'], giulia: ['#2a2a2e', '#b8322a'],
    ruben: ['#1a1a1d', '#ff8a3a'], simone: ['#1e1626', '#d4ae62'], roberto: ['#2f4a2a', '#7bd87b'], margherita: ['#efe8dc', '#ff9a3d'],
    raffaele: ['#3d4a2a', '#ff7a1a'], luca: ['#161616', '#ffd24a'], john: ['#5f7a78', '#3ee0c8'],
    arian: ['#c94a7a', '#ffb02e'], margian: ['#2a1f2e', '#b04cff'], sonia: ['#b8202a', '#a35cff'], antoldi: ['#f0eee8', '#a35cff'],
  };
  const BELT = { M: '#d4ae62', I: '#111111', A: '#f2efe6', L: '#b04cff' };

  // come si anima ogni mossa: anim = gesto del corpo, fx = effetto, e = emoji, c = colore
  const MOVES = {
    'Attacco': { anim: 'basic', fx: 'burst', c: '#ffb347' },
    'Calma Sovrastante': { anim: 'meditate', fx: 'calm', e: '☯️', c: '#6fb3e6' },
    'Rimprovero Costruttivo': { anim: 'point', fx: 'drain', e: '☝️', c: '#d4ae62' },
    'Spallata del Prodigio': { anim: 'charge', fx: 'fire', e: '💥', c: '#ff5a1f' },
    'Addestramento Anticinese': { anim: 'powerup', fx: 'aura', e: '🔥', c: '#ffd24a' },
    'Perfezionismo Compulsivo': { anim: 'point', fx: 'orb', e: '🧐', c: '#a978e0' },
    'Disallineamento Temporale': { anim: 'powerup', fx: 'aura', e: '🧳', c: '#6fb3e6' },
    'Firma Urgente': { anim: 'cast', fx: 'papers', e: '📝', c: '#eadbc0' },
    'Annotazione Omnidirezionale': { anim: 'palm', fx: 'burst', e: '✒️', c: '#6fb3e6' },
    'Blocco Telematico': { anim: 'palm', fx: 'burst', e: '💻', c: '#38d6ff' },
    'Ventaglio Perforante': { anim: 'spin', fx: 'burst', e: '🪭', c: '#ff8fb1' },
    'Videopatia': { anim: 'cast', fx: 'flash', e: '📸', c: '#ffffff', wind: 'frameWind', pose: 'frame' },
    'Gomiti di Ferro': { anim: 'powerup', fx: 'metal', e: '🛡️', c: '#c9d3dd', pose: 'elbows' },
    'Terza Persona Colloquiale': { anim: 'shout', fx: 'bubble', t: 'LEI', c: '#eadbc0' },
    'Mutandone Dirompente': { anim: 'sumo', fx: 'aura', e: '🩲', c: '#ff9a3d' },
    'Dolori Omnidirezionali': { anim: 'cast', fx: 'wave', e: '💢', c: '#d8412f' },
    'Organizzazione Confusionaria': { anim: 'punch', fx: 'burst', e: '🌀', c: '#6fb3e6' },
    "Dominio dell'Infante": { anim: 'summon', fx: 'kids', e: '🧟', c: '#7bd87b' },
    'Siculazione Distorta': { anim: 'shout', fx: 'bubble', t: '?!#@', c: '#ffb347' },
    "Berserker dell'Ingiustizia": { anim: 'powerup', fx: 'aura', e: '😤', c: '#ff3b30' },
    'Risposta Scazzata': { anim: 'shout', fx: 'shock', e: '🙄', c: '#6fb3e6' },
    'Che Voglia di Vivere': { anim: 'cast', fx: 'vortex', e: '😮‍💨', c: '#55b98a' },
    'Spaccaossa': { anim: 'kick', fx: 'burst', e: '🦴', c: '#eadbc0' },
    'Depressione Istantanea': { anim: 'point', fx: 'rain', e: '🌧️', c: '#7d8ba0' },
    'Sparizione Ultragenitoriale': { anim: 'vanish', fx: 'smoke', e: '💨', c: '#aaaaaa' },
    'Peluche Ipercoccoloso': { anim: 'throw', fx: 'lob', e: '🐼', c: '#ff8fb1' },
    'Pubblicità Fotogenica': { anim: 'punch', fx: 'flash', e: '📷', c: '#ffffff' },
    'Chioma Rinata': { anim: 'powerup', fx: 'aura', e: '✨', c: '#f5e27a' },
    'Incazzatura Interstellare': { anim: 'powerup', fx: 'lightning', e: '💥', c: '#b04cff' },
    'Intenditrice Seriale': { anim: 'cast', fx: 'aura', e: '🃏', c: '#d4ae62' },
    'Apprendimento Fulmineo': { anim: 'cast', fx: 'orb', e: '⚡', c: '#ffd24a' },
    'T-shirt Magistrali': { anim: 'throw', fx: 'lob', e: '👕', c: '#eadbc0' },
    'Volto Marmoreo': { anim: 'meditate', fx: 'marble', e: '🗿', c: '#d8d8d8' },
    'Canto Apocalittico': { anim: 'shout', fx: 'wave', e: '🎤', c: '#ff3b30' },
    'Sudorazione Esplosiva': { anim: 'punch', fx: 'steam', e: '💦', c: '#9be15d' },
    'Piedi Lanosi': { anim: 'stomp', fx: 'fluff', e: '🧦', c: '#f2efe6' },
    'Ballo Dirompente': { anim: 'dance', fx: 'shock', e: '🕺', c: '#ff9a3d' },
    'Sussurro Eterno': { anim: 'summon', fx: 'kids', e: '⚔️', kid: '🪖', c: '#ffd24a' },
    'Demassazione Fecale': { anim: 'powerup', fx: 'aura', e: '💨', c: '#b08050' },
    'Potenziamento Tysoniano': { anim: 'powerup', fx: 'aura', e: '🥊', c: '#d8412f' },
    'Manutenzione Post-Apocalittica': { anim: 'cast', fx: 'calm', e: '🔧', c: '#55b98a' },
    'Cameraman Improvvisato': { anim: 'cast', fx: 'flash', e: '🎥', c: '#ffffff' },
    'Gentilezza Ultrapremurosa': { anim: 'cast', fx: 'calm', e: '🥰', c: '#ff8fb1' },
    'Saluto Caritatevole': { anim: 'shout', fx: 'wave', e: '✋', c: '#55b98a' },
    'Ribaltamento Psicosomatico': { anim: 'cast', fx: 'vortex', e: '🔄', c: '#a978e0' },
    'Creazione Marziale': { anim: 'meditate', fx: 'aura', e: '☯️', c: '#d4ae62' },
    'Discendenza Impetuosa': { anim: 'point', fx: 'orb', e: '🙇', c: '#d4ae62' },
    'Ciuffata Cosmica': { anim: 'dance', fx: 'shock', e: '🌌', c: '#b04cff' },
    'Forma Universale': { anim: 'cast', fx: 'calm', e: '🌀', c: '#f5e27a' },
    'Onomotopia Disastrosa': { anim: 'shout', fx: 'bubble', t: '!!!', c: '#b04cff', voice: true },
    'Vestiario Smemorato': { anim: 'throw', fx: 'lob', e: '🩲', c: '#ff8fb1' },
    'Zampata Perpetua': { anim: 'palm', fx: 'burst', e: '🐾', c: '#ffd24a' },
    'Presenza Ammazzatempo': { anim: 'cast', fx: 'hypno', e: '🐱', c: '#ffd24a' },
    'Squartatrice di Anime': { anim: 'spin', fx: 'burst', e: '🔪', c: '#d8412f' },
    'Pucciosità Illusoria': { anim: 'cast', fx: 'orb', e: '🥺', c: '#ff8fb1' },
    'Massaggio Illusorio': { anim: 'palm', fx: 'burst', e: '💆', c: '#ff8a3a' },
    'Istinto Meridiano': { anim: 'meditate', fx: 'aura', e: '🪡', c: '#ffb347' },
    'Tuta Immanente': { anim: 'powerup', fx: 'metal', e: '🥋', c: '#d4ae62' },
    'Giovinezza Apparente': { anim: 'cast', fx: 'wave', e: '😎', c: '#a978e0' },
    'Accento Inclusivo': { anim: 'punch', fx: 'burst', e: '🤝', c: '#7bd87b' },
    'Forma con VR': { anim: 'cast', fx: 'orb', e: '🥽', c: '#38d6ff' },
    'Parlantina Competente': { anim: 'shout', fx: 'bubble', t: 'BLA BLA', c: '#eadbc0' },
    'Discernimento Occulto': { anim: 'palm', fx: 'burst', e: '🔮', c: '#b04cff' },
    'Distrazione Kundalinica': { anim: 'point', fx: 'hypno', e: '📸', c: '#ff7a1a' },
    'Battuta Interrompente': { anim: 'shout', fx: 'bubble', t: 'AH-AH!', c: '#ffd24a' },
    'Ascensione Divina': { anim: 'meditate', fx: 'aura', e: '😇', c: '#ffd24a' },
    'Viaggio Iperuranico': { anim: 'cast', fx: 'vortex', e: '📜', c: '#7a6cff' },
    'Panza Ruspante': { anim: 'sumo', fx: 'metal', e: '🫃', c: '#3ee0c8' },
    'An-spiegazione': { anim: 'shout', fx: 'hypno', e: '🌀', c: '#a35cff' },
    'An-accetta dall\'alto': { anim: 'charge', fx: 'burst', e: '🪓', c: '#b04cff' },
    'Killing Taiji': { anim: 'palm', fx: 'shock', e: '☕', c: '#3ee0c8' },
    'Apprendimento Istantaneo': { anim: 'meditate', fx: 'aura', e: '🌼', c: '#ffb02e' },
    'Entusiasmo Costante': { anim: 'dance', fx: 'flash', e: '🎉', c: '#ffb02e' },
    'Sorriso Restaurante': { anim: 'cast', fx: 'calm', e: '😊', c: '#7bd87b' },
    'Accompagnamento Entusiasta': { anim: 'dance', fx: 'aura', e: '👏', c: '#b04cff' },
    'Catering Abbestia': { anim: 'throw', fx: 'steam', e: '🍝', c: '#e8631c' },
    'Attesa Scomoda': { anim: 'point', fx: 'hypno', e: '👁️', c: '#a35cff' },
    // tecniche di coppia (duoScene): cambiano colore ed emoji
    'Drago Gemello': { anim: 'cast', e: '🐉', c: '#ff5a1f' },
    'Tifone Invisibile': { anim: 'cast', e: '🌪️', c: '#9fe8ff' },
    'Grande Muraglia': { anim: 'cast', e: '🏯', c: '#d4ae62' },
    'Albero del Tao': { anim: 'cast', e: '🌳', c: '#7bd87b' },
    'Tornado di Fiamme': { anim: 'cast', e: '🔥', c: '#ff8a3a' },
    'Eruzione Marziale': { anim: 'cast', e: '🌋', c: '#ff3b30' },
    'Fenice del Bosco': { anim: 'cast', e: '🪶', c: '#ffb347' },
    'Valanga Sospesa': { anim: 'cast', e: '🏔️', c: '#dff3ff' },
    'Danza delle Mille Foglie': { anim: 'cast', e: '🍃', c: '#55b98a' },
    'Radici Eterne': { anim: 'cast', e: '🌱', c: '#a3c94f' },
  };

  // ------------------------------------------------------------ stato
  let renderer, scene, camera, clock, root, overlay, titleEl, subEl, flashEl, ctrlEl, back, ground, ready = false, failed = false;
  let running = false, speed = 1, skipping = false, actor = null;
  const tweens = [], parts = [], updaters = [];
  const faceCache = {}, texCache = {};
  let toonGrad;
  let camBase, camLook, shakeT = 0, shakeAmp = 0, narrowK = 1;

  function available() {
    if (failed || !T) return false;
    if (ready) return true;
    try {
      const c = document.createElement('canvas');
      return !!(c.getContext('webgl') || c.getContext('experimental-webgl'));
    } catch (e) { return false; }
  }

  // ------------------------------------------------------------ utilità di animazione
  const ease = {
    io: t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2,
    out: t => 1 - Math.pow(1 - t, 3),
    in: t => t * t * t,
    lin: t => t,
    back: t => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
  };
  function tween(dur, fn, e) {
    return new Promise(res => tweens.push({ t: 0, dur: Math.max(0.001, dur), fn, e: e || ease.io, res }));
  }
  const wait = s => tween(s, () => {});
  const lerp = (a, b, t) => a + (b - a) * t;

  // ------------------------------------------------------------ texture disegnate a mano
  function canvasTex(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c);
    t.anisotropy = 4;
    return t;
  }
  function emojiTex(e) {
    const k = 'e:' + e;
    if (!texCache[k]) texCache[k] = canvasTex(128, 128, (x) => {
      x.font = '96px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
      x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(e, 64, 72);
    });
    return texCache[k];
  }
  function textTex(text, color, bubble) {
    const k = 't:' + text + color + (bubble ? 'b' : '');
    const font = `bold ${bubble ? 58 : 76}px "Barlow Condensed","Arial Narrow",Impact,sans-serif`;
    const mc = document.createElement('canvas').getContext('2d'); mc.font = font;
    const tw = Math.max(256, Math.ceil(mc.measureText(text).width + 60));
    if (!texCache[k]) texCache[k] = canvasTex(tw, 128, (x, w, h) => {
      if (bubble) {
        x.fillStyle = '#fffaf0'; x.strokeStyle = '#140f0c'; x.lineWidth = 6;
        x.beginPath(); x.ellipse(w / 2, h / 2 - 8, w / 2 - 10, h / 2 - 22, 0, 0, Math.PI * 2); x.fill(); x.stroke();
        x.beginPath(); x.moveTo(60, 96); x.lineTo(40, 124); x.lineTo(90, 100); x.fill();
      }
      x.font = font;
      x.textAlign = 'center'; x.textBaseline = 'middle';
      if (!bubble) { x.lineWidth = 10; x.strokeStyle = '#140f0c'; x.strokeText(text, w / 2, h / 2); }
      x.fillStyle = bubble ? '#140f0c' : color;
      x.fillText(text, w / 2, h / 2 - (bubble ? 8 : 0));
    });
    return texCache[k];
  }
  function sprite(tex, size, opts) {
    const m = new T.SpriteMaterial(Object.assign({ map: tex, transparent: true, depthWrite: false }, opts || {}));
    const s = new T.Sprite(m);
    s.scale.set(size * (tex.image.width / tex.image.height), size, 1);
    return s;
  }

  // Volto della carta per la testa 3D: la foto con i bordi sfumati (si fonde con la pelle del cranio),
  // più il colore della pelle (guancia) e dei capelli (parte alta della foto).
  // Dove sta il viso nella carta intera (img/<id>.jpg): [centro x e larghezza del viso in frazioni della larghezza,
  // centro y in frazione dell'altezza], più (facoltativo) il colore dei capelli quando dalla foto non si ricava.
  // Il volto si prende dalla carta intera perché è sempre completo (i vecchi ritagli tagliavano naso o mento).
  const FACE = {
    adriano: [0.507, 0.332, 0.306], alessandro: [0.5, 0.343, 0.306], andrea: [0.489, 0.245, 0.08, '#231a16'],
    annalisa: [0.51, 0.31, 0.122, '#4a3a30'], annastella: [0.465, 0.305, 0.156],
    caterina: [0.502, 0.34, 0.192], celeste: [0.5, 0.311, 0.224], chen: [0.523, 0.226, 0.094, '#1d1612'],
    chicca: [0.525, 0.204, 0.06, '#2a1c14'], christian: [0.48, 0.283, 0.2, '#2b1f18'], elia: [0.5, 0.228, 0.077, '#4a3222'],
    federica: [0.542, 0.203, 0.045, '#241812'], grazia: [0.504, 0.274, 0.11, '#d9a95a'], katya: [0.47, 0.257, 0.081, '#d8d4d0'],
    lorenzo: [0.478, 0.267, 0.09, '#1e1712'], niccolo: [0.54, 0.249, 0.09, '#2a1f1a'], nicole: [0.515, 0.296, 0.127, '#8a6440'],
    remigio: [0.502, 0.24, 0.12], samuele: [0.576, 0.216, 0.063, '#2b2018'],
    signorello: [0.479, 0.23, 0.086], strahinja: [0.48, 0.255, 0.096], viola: [0.5, 0.283, 0.168, '#5a3a24'],
    vittorio: [0.476, 0.288, 0.196], wangting: [0.49, 0.191, 0.085], zhenglei: [0.46, 0.21, 0.105],
    ruben: [0.507, 0.213, 0.118, '#3a2418'], simone: [0.5, 0.202, 0.11, '#c99a7a'], roberto: [0.507, 0.329, 0.2, '#8a8a86'], margherita: [0.513, 0.315, 0.17, '#2a1d16'],
    raffaele: [0.494, 0.347, 0.2, '#1e1712'], luca: [0.5, 0.2, 0.2, '#4a3528'], john: [0.53, 0.204, 0.12, '#c9a58a'],
    arian: [0.516, 0.288, 0.2, '#3a2418'], margian: [0.494, 0.27, 0.2, '#1d1612'], sonia: [0.469, 0.175, 0.16, '#2a1c14'], antoldi: [0.497, 0.232, 0.115, '#3a2c22'],
    liming: [0.512, 0.173, 0.07, '#1d1612'], gatto: [0.47, 0.215, 0.26, '#d4a530'], giulia: [0.487, 0.207, 0.1, '#5a3a24'],
  };
  // foto del viso di fronte, solo per le teste 3D: [file in img/, centro x, centro y, larghezza del viso, capelli]
  const PHOTO = { samuele: ['volti3d/samuele.webp', 0.503, 0.6, 0.66, '#2b2018'] };
  function faceTex(card) {
    if (faceCache[card]) return faceCache[card];
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const tex = new T.CanvasTexture(c);
    const info = { tex, skin: '#d9a47f', hair: '#2a1d16' };
    const x = c.getContext('2d', { willReadFrequently: true });
    const avg = (sx, sy, w, h) => {
      const d = x.getImageData(sx, sy, w, h).data;
      let r = 0, g = 0, b = 0, n = 0;
      for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; }
      return `rgb(${r / n | 0},${g / n | 0},${b / n | 0})`;
    };
    const img = new Image();
    img.onload = () => {
      // la foto si sposta e si ingrandisce perché il viso cada al centro e largo sempre uguale
      const [cx, cy, fw, hairFix] = PHOTO[card] ? PHOTO[card].slice(1) : FACE[card] || [0.5, 0.25, 0.12];
      const W = img.width, H = img.height, fpx = fw * W;
      // capelli: dalla carta, sopra la fronte
      try {
        const big = document.createElement('canvas'); big.width = W; big.height = H;
        const bx = big.getContext('2d', { willReadFrequently: true }); bx.drawImage(img, 0, 0);
        const hy = Math.max(0, cy * H - fpx * 0.95), hh = Math.max(4, cy * H - fpx * 0.72 - hy);
        const d = bx.getImageData(Math.max(0, cx * W - fpx * 0.2) | 0, hy | 0, Math.max(4, fpx * 0.4) | 0, hh | 0).data;
        let r = 0, g = 0, b = 0, n = 0;
        for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; }
        info.hair = `rgb(${r / n | 0},${g / n | 0},${b / n | 0})`;
        // se è venuto fuori lo sfondo colorato della carta (viola, rosa, blu) e non i capelli: castano scuro
        const hsl = {}; new T.Color(info.hair).getHSL(hsl);
        if (hsl.s > 0.25 && hsl.h > 0.47 && hsl.h < 0.95) info.hair = '#2a1d16';
        if (hairFix) info.hair = hairFix;
      } catch (e) { /* immagine non leggibile */ }
      const k = 127 / fpx;
      // foto ritagliata (trasparente intorno al viso): dietro, in alto, il colore dei capelli fino alla calotta
      if (PHOTO[card]) { x.fillStyle = info.hair; x.beginPath(); x.ellipse(128, 62, 96, 46, 0, 0, Math.PI * 2); x.fill(); }
      x.drawImage(img, 128 - cx * W * k, 152 - cy * H * k, W * k, H * k);
      try { info.skin = avg(108, 164, 40, 18); } catch (e) { /* immagine non leggibile */ }
      // maschera ovale sfumata: resta il viso, spariscono sfondo e bordi
      x.globalCompositeOperation = 'destination-in';
      x.save(); x.translate(128, 142); x.scale(0.8, 1);
      const m = x.createRadialGradient(0, 0, 0, 0, 0, 98);
      m.addColorStop(0, 'rgba(0,0,0,1)'); m.addColorStop(0.68, 'rgba(0,0,0,1)'); m.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = m; x.fillRect(-160, -140, 320, 280);
      x.restore();
      x.globalCompositeOperation = 'source-over';
      tex.needsUpdate = true;
      (info.onLoad || []).forEach(f => f(info));
    };
    // se la rete perde l'immagine riprovo due volte (altrimenti il viso resterebbe vuoto per tutta la partita)
    const url = window.STT.img(PHOTO[card] ? PHOTO[card][0] : `${card}.jpg`);
    let tries = 0;
    img.onerror = () => { if (tries++ < 2) setTimeout(() => { img.src = url.startsWith('blob:') ? url : `${url}?r=${tries}`; }, 800); };
    img.src = url;
    faceCache[card] = info;
    return info;
  }

  // volto della fusione: metà viso per parte
  function fusedTex(a, b) {
    const k = a + '+' + b;
    if (faceCache[k]) return faceCache[k];
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const info = { tex: new T.CanvasTexture(c), skin: '#d9a47f', hair: '#2a1d16' };
    const A = faceTex(a), B = faceTex(b), x = c.getContext('2d');
    const draw = () => {
      x.clearRect(0, 0, 256, 256);
      x.drawImage(A.tex.image, 0, 0, 128, 256, 0, 0, 128, 256);
      x.drawImage(B.tex.image, 128, 0, 128, 256, 128, 0, 128, 256);
      info.skin = A.skin; info.hair = B.hair; info.tex.needsUpdate = true;
      (info.onLoad || []).forEach(f => f(info));
    };
    [A, B].forEach(f => (f.onLoad = f.onLoad || []).push(draw));
    draw();
    faceCache[k] = info;
    return info;
  }

  // Sfera con la foto proiettata di fronte (asse +x): dietro le coordinate escono dall'immagine
  // e cadono nella parte trasparente, così il volto compare solo davanti.
  // FACE_U / FACE_V: quanta parte della foto (da 0 a 1) copre il davanti della testa, in larghezza e in altezza
  const HEAD_R = 0.22, FACE_U = 0.62, FACE_V = 0.74;
  function faceGeo() {
    return geo('face', () => {
      const r = HEAD_R * 1.012;
      const gm = new T.SphereGeometry(r, 40, 30);
      const pos = gm.attributes.position, uv = gm.attributes.uv;
      for (let i = 0; i < pos.count; i++) {
        const px = pos.getX(i), py = pos.getY(i), pz = pos.getZ(i);
        if (px < r * 0.05) uv.setXY(i, pz >= 0 ? -0.2 : 1.2, 1.2);
        else uv.setXY(i, 0.5 - (pz / r) * 0.5 * FACE_U, 0.5 + (py / r) * 0.5 * FACE_V);
      }
      uv.needsUpdate = true;
      return gm;
    });
  }

  function toon(color) {
    return new T.MeshToonMaterial({ color, gradientMap: toonGrad });
  }

  // ------------------------------------------------------------ palestre (carte terreno)
  // Fondale 1024×512 e pavimento 1024×1024 disegnati a mano. Sul telefono in verticale si vede
  // solo la fascia centrale del fondale (circa dal 40% al 60%): lì va il soggetto principale.
  function templeLogo(x, cx, cy, s, col) {
    x.fillStyle = col;
    x.fillRect(cx - 46 * s, cy, 92 * s, 8 * s); x.fillRect(cx - 38 * s, cy - 8 * s, 76 * s, 8 * s);
    for (let i = 0; i < 3; i++) {
      const ww = (70 - i * 16) * s, yy = cy - (20 + i * 18) * s;
      x.fillRect(cx - ww / 2 + 8 * s, yy, ww - 16 * s, 12 * s);
      x.beginPath(); x.moveTo(cx - ww / 2 - 6 * s, yy + 2 * s); x.quadraticCurveTo(cx, yy - 12 * s, cx + ww / 2 + 6 * s, yy + 2 * s); x.lineTo(cx + ww / 2, yy + 6 * s); x.lineTo(cx - ww / 2, yy + 6 * s); x.fill();
    }
    x.beginPath(); x.arc(cx, cy - 78 * s, 4 * s, 0, Math.PI * 2); x.fill();
  }
  function grad(x, h, stops) { const g = x.createLinearGradient(0, 0, 0, h); stops.forEach(([k, c]) => g.addColorStop(k, c)); return g; }
  function kanji(x, t, px, py, size, col) { x.fillStyle = col; x.font = `bold ${size}px serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, px, py); }
  function scroll(x, px, py, ww, hh, t) {
    x.fillStyle = '#eadbc0'; x.fillRect(px - ww / 2, py, ww, hh);
    x.fillStyle = '#5a3320'; x.fillRect(px - ww / 2 - 6, py - 6, ww + 12, 8); x.fillRect(px - ww / 2 - 6, py + hh - 2, ww + 12, 8);
    kanji(x, t, px, py + hh / 2, ww * 0.7, '#140f0c');
  }
  function lantern(x, px, py, r) {
    const g = x.createRadialGradient(px, py, 2, px, py, r * 2.2); g.addColorStop(0, 'rgba(255,190,90,.55)'); g.addColorStop(1, 'rgba(255,190,90,0)');
    x.fillStyle = g; x.fillRect(px - r * 2.2, py - r * 2.2, r * 4.4, r * 4.4);
    x.fillStyle = '#d8412f'; x.beginPath(); x.ellipse(px, py, r, r * 1.2, 0, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#d4ae62'; x.fillRect(px - r * 0.5, py - r * 1.35, r, r * 0.3); x.fillRect(px - r * 0.5, py + r * 1.1, r, r * 0.3);
    x.strokeStyle = '#1d110a'; x.lineWidth = 2; x.beginPath(); x.moveTo(px, 0); x.lineTo(px, py - r * 1.3); x.stroke();
  }
  function trigram(x, bits, cx, cy, ang, s, col) {
    x.save(); x.translate(cx, cy); x.rotate(ang); x.fillStyle = col;
    bits.forEach((b, i) => {
      const yy = -s * 0.9 + i * s * 0.75;
      if (b) x.fillRect(-s, yy, s * 2, s * 0.42);
      else { x.fillRect(-s, yy, s * 0.82, s * 0.42); x.fillRect(s * 0.18, yy, s * 0.82, s * 0.42); }
    });
    x.restore();
  }
  function taiji(x, cx, cy, r, dark, light) {
    x.fillStyle = light; x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fill();
    x.fillStyle = dark; x.beginPath(); x.arc(cx, cy, r, -Math.PI / 2, Math.PI / 2); x.arc(cx, cy + r / 2, r / 2, Math.PI / 2, -Math.PI / 2, true); x.arc(cx, cy - r / 2, r / 2, Math.PI / 2, -Math.PI / 2); x.fill();
    x.fillStyle = light; x.beginPath(); x.arc(cx, cy + r / 2, r / 7, 0, Math.PI * 2); x.fill();
    x.fillStyle = dark; x.beginPath(); x.arc(cx, cy - r / 2, r / 7, 0, Math.PI * 2); x.fill();
  }

  const PAINT = {
    // arena di sempre: tramonto, montagne e pagoda
    tempio: {
      bg(x, w, h) {
        x.fillStyle = grad(x, h, [[0, '#1b0f0b'], [0.45, '#6b2a12'], [0.7, '#e8631c'], [1, '#3a1a0e']]); x.fillRect(0, 0, w, h);
        x.fillStyle = '#ffcf7a'; x.globalAlpha = 0.85; x.beginPath(); x.arc(w * 0.62, h * 0.62, 70, 0, Math.PI * 2); x.fill(); x.globalAlpha = 1;
        const ridge = (y0, amp, col, seed) => {
          x.fillStyle = col; x.beginPath(); x.moveTo(0, h);
          for (let i = 0; i <= 64; i++) { const px = i / 64 * w; x.lineTo(px, y0 - Math.abs(Math.sin(i * 0.7 + seed) * amp + Math.sin(i * 1.9 + seed * 2) * amp * 0.4)); }
          x.lineTo(w, h); x.fill();
        };
        ridge(h * 0.74, 70, '#3b1a10', 1); ridge(h * 0.84, 50, '#24110b', 3);
        x.fillStyle = '#140a07';
        const px = w * 0.24, py = h * 0.84;
        for (let i = 0; i < 4; i++) {
          const ww = 120 - i * 24, yy = py - 40 - i * 34;
          x.fillRect(px - ww / 2 + 14, yy, ww - 28, 34);
          x.beginPath(); x.moveTo(px - ww / 2 - 18, yy + 6); x.quadraticCurveTo(px, yy - 26, px + ww / 2 + 18, yy + 6); x.lineTo(px + ww / 2 - 6, yy + 12); x.lineTo(px - ww / 2 + 6, yy + 12); x.fill();
        }
        x.fillRect(px - 2, py - 200, 4, 40);
      },
      floor(x, w, h) {
        x.fillStyle = '#5a3a22'; x.fillRect(0, 0, w, h);
        for (let i = 0; i < 16; i++) { x.fillStyle = i % 2 ? '#5f3e25' : '#553620'; x.fillRect(0, i * 64, w, 64); x.fillStyle = '#3a2414'; x.fillRect(0, i * 64, w, 3); }
        x.strokeStyle = '#e8631c'; x.lineWidth = 18; x.beginPath(); x.arc(w / 2, h / 2, 380, 0, Math.PI * 2); x.stroke();
        x.strokeStyle = '#d4ae62'; x.lineWidth = 5; x.beginPath(); x.arc(w / 2, h / 2, 352, 0, Math.PI * 2); x.stroke();
        x.fillStyle = 'rgba(234,219,192,.18)'; x.font = 'bold 300px serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('道', w / 2, h / 2 + 10);
      },
    },
    // sede principale: sala di legno, stendardo della scuola, pergamene, lanterne e rastrelliera delle armi
    lancenigo: {
      bg(x, w, h) {
        x.fillStyle = grad(x, h, [[0, '#24150d'], [0.55, '#5a3320'], [1, '#2a1810']]); x.fillRect(0, 0, w, h);
        x.fillStyle = '#1d110a';
        for (let i = 0; i <= 8; i++) x.fillRect(i * w / 8 - 9, 0, 18, h * 0.8);
        x.fillRect(0, h * 0.1, w, 14);
        for (let i = 0; i < 64; i++) { x.fillStyle = i % 2 ? '#43281a' : '#382012'; x.fillRect(i * 16, h * 0.8, 15, h * 0.2); }
        // stendardo della scuola al centro
        const bx = w / 2, by = h * 0.17, bw = 150, bh = h * 0.56;
        x.fillStyle = '#e8631c'; x.fillRect(bx - bw / 2, by, bw, bh);
        x.fillStyle = '#140f0c'; x.fillRect(bx - bw / 2 + 7, by + 7, bw - 14, bh - 14);
        templeLogo(x, bx, by + 110, 1.15, '#eadbc0');
        x.fillStyle = '#e8631c'; x.font = 'bold 21px "Arial Narrow",Impact,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
        x.fillText('STONE TEMPLE', bx, by + 140); x.fillText('TAO', bx, by + 164);
        kanji(x, '太極拳', bx, by + 214, 30, '#eadbc0');
        // pergamene, lanterne, rastrelliera
        scroll(x, w * 0.36, h * 0.2, 54, 150, '道'); scroll(x, w * 0.64, h * 0.2, 54, 150, '武');
        lantern(x, w * 0.43, h * 0.32, 16); lantern(x, w * 0.57, h * 0.32, 16);
        x.fillStyle = '#5a3320'; x.fillRect(w * 0.72, h * 0.25, 120, 10); x.fillRect(w * 0.72, h * 0.62, 120, 10);
        for (let i = 0; i < 6; i++) { x.fillStyle = i % 2 ? '#c9d3dd' : '#8a5a2b'; x.fillRect(w * 0.72 + 10 + i * 19, h * 0.2 - (i % 2) * 10, 5, h * 0.48); }
        lantern(x, w * 0.2, h * 0.3, 18); scroll(x, w * 0.12, h * 0.22, 54, 150, '拳');
      },
      floor(x, w, h) {
        // tatami a incastro rossi e neri
        for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
          x.fillStyle = (r + c) % 2 ? '#7a1f1a' : '#1f1a18'; x.fillRect(c * 128, r * 128, 128, 128);
          x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(c * 128, r * 128, 128, 3); x.fillRect(c * 128, r * 128, 3, 128);
        }
        x.strokeStyle = '#e8631c'; x.lineWidth = 16; x.beginPath(); x.arc(w / 2, h / 2, 390, 0, Math.PI * 2); x.stroke();
        x.globalAlpha = 0.22; templeLogo(x, w / 2, h / 2 + 120, 3.2, '#eadbc0'); x.globalAlpha = 1;
      },
    },
    // palestrina delle medie: muri chiari, spalliere, canestro, finestroni
    priula: {
      dim: 0.72,
      bg(x, w, h) {
        x.fillStyle = grad(x, h, [[0, '#bfb69a'], [0.6, '#ddd6bd'], [1, '#c9c1a6']]); x.fillRect(0, 0, w, h);
        x.fillStyle = '#4f7d63'; x.fillRect(0, h * 0.6, w, h * 0.22);
        x.fillStyle = '#3d644f'; x.fillRect(0, h * 0.6, w, 6);
        // finestroni in alto
        for (let i = 0; i < 7; i++) {
          const fx = 40 + i * 140;
          x.fillStyle = grad(x, h * 0.3, [[0, '#9cc8ec'], [1, '#e6f2fa']]); x.fillRect(fx, h * 0.06, 110, h * 0.2);
          x.strokeStyle = '#7f8a8f'; x.lineWidth = 5; x.strokeRect(fx, h * 0.06, 110, h * 0.2);
          x.beginPath(); x.moveTo(fx + 55, h * 0.06); x.lineTo(fx + 55, h * 0.26); x.moveTo(fx, h * 0.16); x.lineTo(fx + 110, h * 0.16); x.stroke();
        }
        // spalliere
        x.fillStyle = '#b07a3e';
        for (let c = 0; c < 3; c++) {
          const sx = w * 0.27 + c * 50;
          x.fillRect(sx, h * 0.3, 6, h * 0.52); x.fillRect(sx + 40, h * 0.3, 6, h * 0.52);
          for (let r = 0; r < 12; r++) x.fillRect(sx, h * 0.32 + r * 21, 46, 4);
        }
        // canestro al centro
        const cx = w * 0.53;
        x.fillStyle = '#6d7377'; x.fillRect(cx - 4, h * 0.42, 8, 40);
        x.fillStyle = '#fafafa'; x.fillRect(cx - 70, h * 0.3, 140, 86); x.strokeStyle = '#d8412f'; x.lineWidth = 5; x.strokeRect(cx - 70, h * 0.3, 140, 86); x.strokeRect(cx - 26, h * 0.38, 52, 36);
        x.strokeStyle = '#e8631c'; x.lineWidth = 6; x.beginPath(); x.ellipse(cx, h * 0.5, 30, 7, 0, 0, Math.PI * 2); x.stroke();
        x.strokeStyle = '#f2f2f2'; x.lineWidth = 2;
        for (let i = -3; i <= 3; i++) { x.beginPath(); x.moveTo(cx + i * 9, h * 0.505); x.lineTo(cx + i * 6, h * 0.58); x.stroke(); }
        // orologio e corda
        x.fillStyle = '#fafafa'; x.beginPath(); x.arc(w * 0.44, h * 0.38, 24, 0, Math.PI * 2); x.fill(); x.strokeStyle = '#333'; x.lineWidth = 4; x.stroke();
        x.beginPath(); x.moveTo(w * 0.44, h * 0.38); x.lineTo(w * 0.44, h * 0.38 - 15); x.moveTo(w * 0.44, h * 0.38); x.lineTo(w * 0.44 + 11, h * 0.38 + 4); x.stroke();
        x.strokeStyle = '#c9a66b'; x.lineWidth = 7; x.beginPath(); x.moveTo(w * 0.66, 0); x.quadraticCurveTo(w * 0.665, h * 0.5, w * 0.66, h * 0.78); x.stroke();
        x.fillStyle = '#9a6a3a'; x.fillRect(0, h * 0.82, w, h * 0.18);
      },
      floor(x, w, h) {
        x.fillStyle = '#c08a50'; x.fillRect(0, 0, w, h);
        for (let r = 0; r < 32; r++) for (let c = 0; c < 5; c++) {
          const off = (r % 2) * 100;
          x.fillStyle = `hsl(32, 45%, ${46 + ((r * 7 + c * 13) % 9)}%)`; x.fillRect(c * 220 - off, r * 32, 218, 30);
        }
        x.lineWidth = 9;
        x.strokeStyle = '#d8412f'; x.beginPath(); x.arc(w / 2, h / 2, 230, 0, Math.PI * 2); x.stroke();
        x.beginPath(); x.moveTo(0, h / 2); x.lineTo(w, h / 2); x.stroke();
        x.strokeStyle = '#2a5aa8'; x.strokeRect(70, 70, w - 140, h - 140);
        x.strokeStyle = '#ffd24a'; x.beginPath(); x.arc(w / 2, 70, 300, 0, Math.PI); x.stroke();
      },
    },
    // palestra del Maestro Liming Yue: mattoni rossi, finestra ad arco con la pioggia inglese, stendardi
    liming: {
      bg(x, w, h) {
        x.fillStyle = '#4a2219'; x.fillRect(0, 0, w, h);
        const bricks = ['#8a3a2a', '#7a3324', '#93402e', '#823728'];
        for (let r = 0; r < 24; r++) for (let c = -1; c < 17; c++) {
          x.fillStyle = bricks[(r * 5 + c * 3) & 3]; x.fillRect(c * 64 + (r % 2) * 32 + 2, r * 22 + 2, 60, 18);
        }
        // finestrone ad arco al centro
        const cx = w / 2, top = h * 0.12, ww = 170, hh = h * 0.6;
        const arch = () => { x.beginPath(); x.moveTo(cx - ww / 2, top + hh); x.lineTo(cx - ww / 2, top + ww / 2); x.arc(cx, top + ww / 2, ww / 2, Math.PI, 0); x.lineTo(cx + ww / 2, top + hh); x.closePath(); };
        x.fillStyle = grad(x, h, [[0, '#6f7c88'], [0.5, '#a9b5bf'], [1, '#c9d1d8']]); arch(); x.fill();
        x.save(); arch(); x.clip();
        x.strokeStyle = 'rgba(230,240,250,.55)'; x.lineWidth = 2;
        for (let i = 0; i < 70; i++) { const rx = cx - ww / 2 + ((i * 37) % ww), ry = top + ((i * 53) % hh); x.beginPath(); x.moveTo(rx, ry); x.lineTo(rx - 6, ry + 18); x.stroke(); }
        x.fillStyle = '#4b5a50'; x.beginPath(); x.moveTo(cx - ww / 2, top + hh); for (let i = 0; i <= 10; i++) x.lineTo(cx - ww / 2 + i * ww / 10, top + hh - 30 - Math.sin(i * 1.7) * 14); x.lineTo(cx + ww / 2, top + hh); x.fill();
        x.restore();
        x.strokeStyle = '#f2efe6'; x.lineWidth = 8; arch(); x.stroke();
        x.lineWidth = 4; x.beginPath(); x.moveTo(cx, top); x.lineTo(cx, top + hh); x.moveTo(cx - ww / 2, top + hh * 0.55); x.lineTo(cx + ww / 2, top + hh * 0.55); x.stroke();
        // stendardi ai lati
        [[0.37, '陈式'], [0.63, '太极']].forEach(([k, t]) => {
          const sx = w * k; x.fillStyle = '#8f1f1f'; x.fillRect(sx - 30, h * 0.18, 60, h * 0.5);
          x.fillStyle = '#d4ae62'; x.fillRect(sx - 30, h * 0.18, 60, 6); x.fillRect(sx - 30, h * 0.68 - 6, 60, 6);
          kanji(x, t[0], sx, h * 0.33, 40, '#f5e27a'); kanji(x, t[1], sx, h * 0.5, 40, '#f5e27a');
        });
        // festoni bianchi, rossi e blu
        for (let i = 0; i < 24; i++) { x.fillStyle = ['#c8202a', '#f2efe6', '#1f3a8a'][i % 3]; x.beginPath(); x.moveTo(i * 44, 18); x.lineTo(i * 44 + 40, 18); x.lineTo(i * 44 + 20, 50); x.fill(); }
        x.fillStyle = '#3b2a1e'; x.fillRect(0, h * 0.8, w, h * 0.2);
        x.fillStyle = '#2b1e15'; for (let i = 0; i < 16; i++) x.fillRect(i * 64, h * 0.8, 3, h * 0.2);
      },
      floor(x, w, h) {
        x.fillStyle = '#5a3d27'; x.fillRect(0, 0, w, h);
        for (let r = 0; r < 20; r++) for (let c = 0; c < 20; c++) {
          x.save(); x.translate(c * 56 + (r % 2) * 28, r * 56); x.rotate((r + c) % 2 ? Math.PI / 4 : -Math.PI / 4);
          x.fillStyle = `hsl(25, 38%, ${24 + ((r * 3 + c * 5) % 7)}%)`; x.fillRect(-36, -9, 72, 18); x.restore();
        }
        x.strokeStyle = 'rgba(242,239,230,.7)'; x.lineWidth = 6; x.strokeRect(90, 90, w - 180, h - 180);
        x.beginPath(); x.moveTo(90, h / 2); x.lineTo(w - 90, h / 2); x.stroke();
        x.strokeStyle = '#c8202a'; x.beginPath(); x.arc(w / 2, h / 2, 150, 0, Math.PI * 2); x.stroke();
      },
    },
    // Chenjiagou: cielo, colline di loess, museo con il tetto a pagoda, statue, piazza con il taiji e gli otto trigrammi
    chenjiagou: {
      dim: 0.62,
      bg(x, w, h) {
        x.fillStyle = grad(x, h, [[0, '#6aa7d8'], [0.55, '#dfe9e8'], [1, '#d9d2c0']]); x.fillRect(0, 0, w, h);
        x.fillStyle = 'rgba(255,255,255,.7)';
        [[0.2, 0.12], [0.55, 0.08], [0.82, 0.16]].forEach(([a, b]) => { x.beginPath(); x.ellipse(w * a, h * b, 70, 16, 0, 0, Math.PI * 2); x.fill(); });
        const ridge = (y0, amp, col, seed) => { x.fillStyle = col; x.beginPath(); x.moveTo(0, h); for (let i = 0; i <= 48; i++) x.lineTo(i / 48 * w, y0 - Math.abs(Math.sin(i * 0.5 + seed)) * amp); x.lineTo(w, h); x.fill(); };
        ridge(h * 0.5, 40, '#c9b48a', 1); ridge(h * 0.58, 26, '#a8916a', 4);
        // alberi
        x.fillStyle = '#3f6b3a';
        for (let i = 0; i < 14; i++) { const tx = i < 7 ? w * 0.04 + i * 50 : w * 0.67 + (i - 7) * 50; x.beginPath(); x.arc(tx, h * 0.6, 30 + (i % 3) * 6, 0, Math.PI * 2); x.fill(); }
        // museo
        const cx = w / 2, base = h * 0.72;
        x.fillStyle = '#c9c4b8'; x.fillRect(cx - 190, base, 380, 22);
        for (let i = 0; i < 4; i++) { x.fillStyle = i % 2 ? '#bdb7aa' : '#d4cfc3'; x.fillRect(cx - 120 + i * 6, base + 22 + i * 8, 240 - i * 12, 8); }
        x.fillStyle = '#e9e1cf'; x.fillRect(cx - 150, base - 70, 300, 70);
        x.fillStyle = '#a3241c'; for (let i = 0; i < 7; i++) x.fillRect(cx - 140 + i * 45, base - 70, 12, 70);
        const roof = (y, half, lift, col) => { x.fillStyle = col; x.beginPath(); x.moveTo(cx - half - 24, y - lift); x.quadraticCurveTo(cx - half + 10, y, cx - half * 0.6, y - 4); x.lineTo(cx, y - 52); x.lineTo(cx + half * 0.6, y - 4); x.quadraticCurveTo(cx + half - 10, y, cx + half + 24, y - lift); x.lineTo(cx + half - 20, y + 10); x.lineTo(cx - half + 20, y + 10); x.fill(); };
        roof(base - 70, 190, 22, '#4b5550');
        x.fillStyle = '#e9e1cf'; x.fillRect(cx - 90, base - 150, 180, 40);
        roof(base - 150, 120, 18, '#3e4844');
        x.fillStyle = '#d4ae62'; x.fillRect(cx - 40, base - 104, 80, 26); kanji(x, '太极', cx, base - 91, 20, '#8f1f1f');
        // statue nelle posizioni del taiji
        x.fillStyle = '#8d877c';
        [0.31, 0.38, 0.62, 0.69].forEach((k, i) => {
          const sx = w * k, sy = h * 0.8; x.fillRect(sx - 16, sy, 32, 12);
          x.beginPath(); x.arc(sx, sy - 52, 7, 0, Math.PI * 2); x.fill();
          x.fillRect(sx - 7, sy - 44, 14, 26);
          x.save(); x.translate(sx, sy - 38); x.rotate(i % 2 ? -0.5 : 0.4); x.fillRect(0, -3, 26, 6); x.restore();
          x.save(); x.translate(sx, sy - 38); x.rotate(Math.PI + (i % 2 ? 0.3 : -0.6)); x.fillRect(0, -3, 22, 6); x.restore();
          x.fillRect(sx - 12, sy - 18, 7, 18); x.fillRect(sx + 4, sy - 18, 7, 18);
        });
        x.fillStyle = '#b8b3a8'; x.fillRect(0, h * 0.82, w, h * 0.18);
      },
      floor(x, w, h) {
        x.fillStyle = '#aaa59b'; x.fillRect(0, 0, w, h);
        for (let r = 0; r < 16; r++) for (let c = 0; c < 16; c++) { x.fillStyle = `hsl(40, 6%, ${60 + ((r * 5 + c * 3) % 6)}%)`; x.fillRect(c * 64 + 2, r * 64 + 2, 60, 60); }
        const cx = w / 2, cy = h / 2;
        x.fillStyle = '#7d3a2a'; x.beginPath(); x.arc(cx, cy, 352, 0, Math.PI * 2); x.fill();
        taiji(x, cx, cy, 336, '#1e1e1e', '#efe9dc');
        const TRI = [[1, 1, 1], [0, 1, 1], [1, 0, 1], [0, 0, 1], [1, 1, 0], [0, 1, 0], [1, 0, 0], [0, 0, 0]];
        TRI.forEach((b, i) => { const a = i / 8 * Math.PI * 2; trigram(x, b, cx + Math.cos(a) * 430, cy + Math.sin(a) * 430, a + Math.PI / 2, 34, '#3a3530'); });
      },
    },
  };

  const SCENES = {};
  function sceneTex(id) {
    const k = PAINT[id] ? id : 'tempio';
    if (!SCENES[k]) SCENES[k] = { bg: canvasTex(1024, 512, PAINT[k].bg), floor: canvasTex(1024, 1024, PAINT[k].floor), dim: PAINT[k].dim || 1 };
    return SCENES[k];
  }
  // immagine della palestra per la carta terreno (ritaglio centrale del fondale)
  const artCache = {};
  function terrainArt(id) {
    if (!artCache[id] && PAINT[id]) {
      const full = document.createElement('canvas'); full.width = 1024; full.height = 512;
      PAINT[id].bg(full.getContext('2d'), 1024, 512);
      const c = document.createElement('canvas'); c.width = 320; c.height = 240;
      c.getContext('2d').drawImage(full, 256, 40, 512, 384, 0, 0, 320, 240);
      artCache[id] = c.toDataURL('image/jpeg', 0.82);
    }
    return artCache[id] || '';
  }

  // ------------------------------------------------------------ armi in mano ai lottatori
  // Nel pugno l'asse -y prosegue l'avambraccio: lame e aste puntano lì.
  function weaponMesh(id) {
    const g = new T.Group();
    const steel = toon('#dfe7ef'), wood = toon('#8a5a2b'), gold = toon('#d4ae62'), red = toon('#c8202a');
    const box = (sx, sy, sz, m, y) => { const b = new T.Mesh(new T.BoxGeometry(sx, sy, sz), m); b.position.y = y; g.add(b); return b; };
    const pole = (len, r, m, y) => { const c = new T.Mesh(new T.CylinderGeometry(r, r, len, 8), m); c.position.y = y; g.add(c); return c; };
    const tip = (y, m) => { const c = new T.Mesh(new T.ConeGeometry(0.045, 0.2, 8), m); c.rotation.x = Math.PI; c.position.y = y; g.add(c); return c; };
    if (id === 'jian' || id === 'shuangjian') { box(0.032, 0.72, 0.012, steel, -0.46); box(0.13, 0.025, 0.045, gold, -0.09); box(0.03, 0.12, 0.03, red, 0.0); }
    else if (id === 'dao' || id === 'shuangdao') { const b = box(0.06, 0.6, 0.012, steel, -0.4); b.rotation.z = 0.12; box(0.1, 0.03, 0.08, gold, -0.09); const t = new T.Mesh(new T.SphereGeometry(0.05, 8, 6), red); t.position.y = 0.06; g.add(t); }
    else if (id === 'qiang') { pole(1.7, 0.017, wood, -0.5); tip(-1.43, steel); const t = new T.Mesh(new T.SphereGeometry(0.06, 8, 6), red); t.position.y = -1.28; g.add(t); }
    else if (id === 'dadao') { pole(1.6, 0.02, wood, -0.45); const b = box(0.2, 0.42, 0.014, steel, -1.3); b.position.x = 0.07; b.rotation.z = -0.1; box(0.06, 0.06, 0.06, gold, -1.08); }
    else if (id === 'qimeigun') { pole(1.3, 0.022, wood, -0.35); }
    else if (id === 'dagan') { pole(2.3, 0.026, wood, -0.65); }
    return g;
  }
  function equip(ch, id) {
    if (!id) return;
    ch.J.rf.add(weaponMesh(id));
    if (id === 'shuangjian' || id === 'shuangdao') ch.J.lf.add(weaponMesh(id));
  }

  // ------------------------------------------------------------ scena
  function init() {
    if (ready) return true;
    try {
      overlay = document.createElement('div');
      overlay.className = 'arena3d';
      overlay.innerHTML = '<div class="arena-title"><div class="arena-who"></div><div class="arena-move"></div></div><div class="arena-flash"></div><div class="arena-skip">Tocca per saltare</div><div class="arena-speed"></div>';
      overlay.hidden = true;
      document.body.appendChild(overlay);
      titleEl = overlay.querySelector('.arena-move');
      subEl = overlay.querySelector('.arena-who');
      flashEl = overlay.querySelector('.arena-flash');
      ctrlEl = overlay.querySelector('.arena-speed');
      overlay.addEventListener('click', e => { if (!e.target.closest('[data-act]')) skip(); });

      renderer = new T.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = T.PCFSoftShadowMap;
      renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
      overlay.insertBefore(renderer.domElement, overlay.firstChild);

      scene = new T.Scene();
      scene.background = new T.Color('#1b120d');
      scene.fog = new T.Fog('#1b120d', 12, 30);
      camera = new T.PerspectiveCamera(42, 1, 0.1, 100);
      clock = new T.Clock();

      toonGrad = new T.DataTexture(new Uint8Array([70, 150, 255]), 3, 1, T.LuminanceFormat);
      toonGrad.minFilter = toonGrad.magFilter = T.NearestFilter;
      toonGrad.needsUpdate = true;

      scene.add(new T.HemisphereLight('#ffe8d0', '#3a2418', 0.8));
      const sun = new T.DirectionalLight('#fff0dc', 1.05); sun.position.set(-3, 8, 7);
      sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0008;
      Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 25 });
      scene.add(sun);
      const rim = new T.DirectionalLight('#e8631c', 0.9); rim.position.set(3, 4, -8); scene.add(rim);
      const fill = new T.DirectionalLight('#9fc4ff', 0.25); fill.position.set(4, 2, 6); scene.add(fill);

      // fondale e pavimento: cambiano con la palestra (carta terreno)
      const sc = sceneTex(null);
      back = new T.Mesh(new T.PlaneGeometry(40, 20), new T.MeshBasicMaterial({ map: sc.bg, fog: false }));
      back.position.set(0, 5, -14); scene.add(back);
      ground = new T.Mesh(new T.PlaneGeometry(12, 12), new T.MeshLambertMaterial({ map: sc.floor }));
      ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

      root = new T.Group(); scene.add(root);
      try { post = makePost(); } catch (e) { post = null; }
      window.addEventListener('resize', resize);
      ready = true;
      return true;
    } catch (e) {
      failed = true;
      if (overlay) overlay.remove();
      return false;
    }
  }

  function resize() {
    if (!renderer || overlay.hidden) return;
    const w = overlay.clientWidth, h = overlay.clientHeight;
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = w + 'px'; renderer.domElement.style.height = h + 'px';
    camera.aspect = w / h;
    // in verticale allontana la camera per far stare tutti nell'inquadratura
    const narrow = narrowK = Math.min(1, camera.aspect / 0.75); // 1 = abbastanza largo, meno = telefono in verticale
    camera.fov = 44;
    camBase = new T.Vector3(0, 2.9, 5.8 + (1 - narrow) * 3.6);
    camLook = new T.Vector3(0.05, 1.0, -0.4);
    camera.position.copy(camBase); camera.lookAt(camLook);
    camera.updateProjectionMatrix();
    if (post) post.size();
  }

  // ------------------------------------------------------------ post-produzione
  // Bagliore (bloom) solo sugli effetti: si ridisegnano a un quarto di risoluzione soltanto le cose in
  // fusione additiva (scintille, aure, onde d'urto, fulmini), si sfocano e si sommano alla scena.
  // Sopra: vignettatura, un po' di contrasto e, sui colpi, aberrazione cromatica e sfocatura radiale.
  // Se qualcosa non va (telefoni vecchi) si torna al disegno diretto.
  let post = null, impact = 0, hitStop = 0, zoomKick = 0;
  function makePost() {
    const quad = new T.Mesh(new T.PlaneGeometry(2, 2));
    const pScene = new T.Scene(); pScene.add(quad);
    const pCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const vs = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
    const mat = (fs, uniforms) => new T.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false });
    const opt = { minFilter: T.LinearFilter, magFilter: T.LinearFilter, format: T.RGBAFormat };
    const RT = renderer.capabilities.isWebGL2 && T.WebGLMultisampleRenderTarget ? T.WebGLMultisampleRenderTarget : T.WebGLRenderTarget;
    const main = new RT(4, 4, opt);
    const glowA = new T.WebGLRenderTarget(4, 4, Object.assign({ depthBuffer: true }, opt));
    const glowB = new T.WebGLRenderTarget(4, 4, Object.assign({ depthBuffer: false }, opt));
    const blur = mat(`uniform sampler2D t; uniform vec2 dir; varying vec2 vUv;
      void main(){ vec3 c = texture2D(t, vUv).rgb * 0.227;
        c += (texture2D(t, vUv + dir * 1.385).rgb + texture2D(t, vUv - dir * 1.385).rgb) * 0.316;
        c += (texture2D(t, vUv + dir * 3.231).rgb + texture2D(t, vUv - dir * 3.231).rgb) * 0.07;
        gl_FragColor = vec4(c, 1.0); }`, { t: { value: null }, dir: { value: new T.Vector2() } });
    const comp = mat(`uniform sampler2D tScene, tGlow; uniform float uImpact, uGlow; varying vec2 vUv;
      void main(){
        vec2 d = vUv - 0.5;
        float ca = uImpact * 0.014;
        vec3 c = vec3(texture2D(tScene, vUv + d * ca).r, texture2D(tScene, vUv).g, texture2D(tScene, vUv - d * ca).b);
        if (uImpact > 0.02) {
          for (int i = 1; i < 6; i++) c += texture2D(tScene, 0.5 + d * (1.0 - float(i) * 0.011 * uImpact)).rgb;
          c /= 6.0;
        }
        c += texture2D(tGlow, vUv).rgb * uGlow;
        float l = dot(c, vec3(0.299, 0.587, 0.114));
        c = mix(vec3(l), c, 1.12);
        c = (c - 0.5) * 1.06 + 0.5;
        c *= 1.0 - smoothstep(0.42, 0.95, length(d * vec2(1.0, 1.2))) * 0.5;
        gl_FragColor = vec4(c, 1.0); }`, { tScene: { value: main.texture }, tGlow: { value: glowA.texture }, uImpact: { value: 0 }, uGlow: { value: 0.95 } });
    const pass = (m, target) => { quad.material = m; renderer.setRenderTarget(target); renderer.render(pScene, pCam); };
    const glowing = o => (o.isMesh || o.isSprite || o.isLine) && o.material && (o.material.blending === T.AdditiveBlending || o.isLine);
    // il resto della scena diventa nero (non sparisce): così corpi e pavimento coprono gli effetti alle loro spalle
    const dark = new T.MeshBasicMaterial({ color: '#000000' }), darkSkin = new T.MeshBasicMaterial({ color: '#000000', skinning: true });
    const hidden = [], swapped = [], v = new T.Vector2(), black = new T.Color('#000000');
    let gw = 1, gh = 1;
    return {
      size() {
        renderer.getDrawingBufferSize(v);
        main.setSize(v.x, v.y);
        gw = Math.max(1, v.x >> 2); gh = Math.max(1, v.y >> 2);
        glowA.setSize(gw, gh); glowB.setSize(gw, gh);
      },
      render() {
        renderer.setRenderTarget(main); renderer.render(scene, camera);
        // solo gli effetti, su nero, senza ricalcolare le ombre
        scene.traverseVisible(o => {
          if (glowing(o)) return;
          if (o.isSprite) hidden.push(o);
          else if (o.isMesh && !(o.material && o.material.transparent)) swapped.push(o, o.material);
          else if (o.isMesh) hidden.push(o);
        });
        hidden.forEach(o => { o.visible = false; });
        for (let i = 0; i < swapped.length; i += 2) swapped[i].material = swapped[i].isSkinnedMesh ? darkSkin : dark;
        const bg = scene.background, sm = renderer.shadowMap.autoUpdate;
        scene.background = black; renderer.shadowMap.autoUpdate = false;
        renderer.setRenderTarget(glowA); renderer.render(scene, camera);
        scene.background = bg; renderer.shadowMap.autoUpdate = sm;
        while (hidden.length) hidden.pop().visible = true;
        while (swapped.length) { const m = swapped.pop(); swapped.pop().material = m; }
        for (const r of [1, 2]) {
          blur.uniforms.t.value = glowA.texture; blur.uniforms.dir.value.set(r / gw, 0); pass(blur, glowB);
          blur.uniforms.t.value = glowB.texture; blur.uniforms.dir.value.set(0, r / gh); pass(blur, glowA);
        }
        comp.uniforms.uImpact.value = impact;
        pass(comp, null);
      },
    };
  }
  // colpo andato a segno: fermo immagine di un attimo, aberrazione e zoom di camera in proporzione alla forza
  function hitFx(power) {
    if (skipping) return;
    hitStop = Math.max(hitStop, 0.04 + power * 0.08);
    impact = Math.max(impact, power);
    zoomKick = Math.max(zoomKick, power * 0.07);
  }

  function loop() {
    if (!running) return;
    requestAnimationFrame(loop);
    const raw = Math.min(0.05, clock.getDelta());
    let dt = raw * speed * (skipping ? 12 : 1);
    if (hitStop > 0) { hitStop -= raw; dt *= 0.04; }
    impact = Math.max(0, impact - raw * 3.5);
    zoomKick = Math.max(0, zoomKick - raw * 0.35);
    if (Math.abs(camera.zoom - 1 - zoomKick) > 0.0005) { camera.zoom = 1 + zoomKick; camera.updateProjectionMatrix(); }
    for (let i = tweens.length - 1; i >= 0; i--) {
      const tw = tweens[i];
      tw.t += dt;
      const p = Math.min(1, tw.t / tw.dur);
      tw.fn(tw.e(p), p);
      if (p >= 1) { tweens.splice(i, 1); tw.res(); }
    }
    for (let i = parts.length - 1; i >= 0; i--) {
      const q = parts[i];
      q.life += dt;
      const k = q.life / q.max;
      if (k >= 1) { q.obj.parent && q.obj.parent.remove(q.obj); parts.splice(i, 1); continue; }
      q.v.y -= (q.g || 0) * dt;
      q.obj.position.addScaledVector(q.v, dt);
      // i rottami rimbalzano sul tatami invece di attraversarlo
      if (q.floor !== undefined && q.obj.position.y < q.floor) { q.obj.position.y = q.floor; q.v.y *= -0.35; q.v.x *= 0.6; q.v.z *= 0.6; }
      if (q.spin) { q.obj.rotation.x += q.spin * dt; q.obj.rotation.y += q.spin * dt; }
      if (q.obj.material) q.obj.material.opacity = (q.o || 1) * (1 - k);
      if (q.grow) q.obj.scale.multiplyScalar(1 + q.grow * dt);
    }
    for (const u of updaters) u(dt);
    if (shakeT > 0) {
      shakeT -= dt;
      camera.position.set(camBase.x + (Math.random() - .5) * shakeAmp, camBase.y + (Math.random() - .5) * shakeAmp, camBase.z);
    } else if (camBase) camera.position.copy(camBase);
    if (post) {
      try { post.render(); return; } catch (e) { post = null; renderer.setRenderTarget(null); }
    }
    renderer.render(scene, camera);
  }

  // ------------------------------------------------------------ lottatore 3D
  const POSE0 = { hy: 0, hz: 0, ty: 0, tz: 0, hd: 0, ls: 0, lsx: 0, le: 0, rs: 0, rsx: 0, re: 0, lh: 0, lk: 0, rh: 0, rk: 0 };
  const P = {
    guard: { hy: -0.08, tz: -0.06, ls: 1.1, le: 1.0, rs: 0.35, re: 1.9, lh: 0.4, lk: -0.55, rh: -0.35, rk: -0.35 },
    punchWind: { hy: -0.1, ty: 0.35, tz: 0.05, ls: 1.2, le: 1.1, rs: -0.3, re: 2.1, lh: 0.45, lk: -0.6, rh: -0.4, rk: -0.3 },
    punch: { hy: -0.12, ty: -0.45, tz: -0.25, ls: 0.2, le: 1.9, rs: 1.6, re: 0.02, lh: 0.6, lk: -0.5, rh: -0.55, rk: -0.1 },
    kickWind: { hy: -0.02, tz: 0.15, ls: 0.9, le: 1.3, rs: 0.3, re: 1.9, lh: 1.2, lk: -1.9, rh: -0.1, rk: -0.2 },
    kick: { hy: 0.06, tz: 0.45, ls: 0.4, le: 1.4, rs: -0.4, re: 1.2, lh: 1.65, lk: -0.02, rh: -0.15, rk: -0.1 },
    palmWind: { hy: -0.1, tz: 0.15, ls: -0.4, le: 1.6, rs: -0.4, re: 1.6, lh: 0.4, lk: -0.6, rh: -0.4, rk: -0.3 },
    palm: { hy: -0.16, tz: -0.25, ls: 1.5, le: 0.05, rs: 1.45, re: 0.05, lh: 0.7, lk: -0.5, rh: -0.6, rk: -0.1 },
    run1: { hy: -0.04, tz: -0.5, ls: -0.8, le: 1.2, rs: 0.9, re: 1.3, lh: 0.9, lk: -0.4, rh: -0.6, rk: -1.2 },
    run2: { hy: -0.04, tz: -0.5, ls: 0.9, le: 1.3, rs: -0.8, re: 1.2, lh: -0.6, lk: -1.2, rh: 0.9, rk: -0.4 },
    shoulder: { hy: -0.15, tz: -0.75, ty: 0.6, ls: -0.2, le: 1.5, rs: 0.3, re: 1.8, lh: 0.8, lk: -0.4, rh: -0.7, rk: -0.2 },
    castWind: { hy: -0.05, tz: 0.25, ls: -1.2, le: 0.6, rs: -1.2, re: 0.6, lh: 0.3, lk: -0.3, rh: -0.3, rk: -0.2 },
    cast: { hy: -0.12, tz: -0.2, ls: 1.55, le: 0, rs: 1.5, re: 0, lh: 0.55, lk: -0.5, rh: -0.5, rk: -0.1 },
    point: { hy: -0.04, tz: -0.08, ls: 0.3, le: 1.5, lsx: -0.5, rs: 1.6, re: 0, hd: 0.1, lh: 0.25, lk: -0.2, rh: -0.25, rk: -0.1 },
    shoutWind: { hy: -0.1, tz: 0.3, hd: -0.2, ls: 0.6, le: 1.8, rs: 0.6, re: 1.8, lh: 0.3, lk: -0.4, rh: -0.3, rk: -0.3 },
    shout: { hy: -0.12, tz: -0.35, hd: 0.3, ls: -0.7, le: 0.3, rs: -0.7, re: 0.3, lsx: -0.5, rsx: 0.5, lh: 0.5, lk: -0.4, rh: -0.5, rk: -0.2 },
    throwWind: { hy: -0.05, tz: 0.35, ty: 0.4, ls: 0.8, le: 0.4, rs: 3.0, re: 0.9, lh: 0.4, lk: -0.3, rh: -0.3, rk: -0.3 },
    throw: { hy: -0.12, tz: -0.35, ty: -0.4, ls: 0.1, le: 1.0, rs: 1.2, re: 0.05, lh: 0.6, lk: -0.5, rh: -0.5, rk: -0.1 },
    power: { hy: -0.26, tz: 0.05, lsx: -1.4, ls: 0, le: 0, rsx: 1.4, rs: 0, re: 0, lh: 0.5, lk: -1.0, rh: -0.5, rk: -1.0 },
    flex: { hy: -0.22, hd: 0.25, lsx: -1.45, rsx: 1.45, ls: 0.1, le: 0, rs: 0.1, re: 0, lh: 0.45, lk: -0.9, rh: -0.45, rk: -0.9 },
    meditate: { hy: -0.3, ls: 1.0, le: 1.55, rs: 1.0, re: 1.55, lsx: -0.2, rsx: 0.2, lh: 0.35, lk: -1.1, rh: -0.35, rk: -1.1 },
    stomp: { hy: 0.04, tz: 0.1, ls: 0.3, le: 1.2, rs: 0.3, re: 1.2, lh: 1.4, lk: -1.6, rh: 0, rk: -0.1 },
    hit: { hy: -0.05, tz: 0.5, hd: -0.4, ls: -0.5, le: 0.8, rs: -0.6, re: 0.9, lh: 0.2, lk: -0.3, rh: -0.3, rk: -0.2 },
    ko: { hy: -0.62, tz: 1.45, hd: -0.3, ls: 2.4, le: 0.3, rs: 2.2, re: 0.4, lh: 1.3, lk: -0.2, rh: 1.1, rk: -0.6 },
    dizzy: { hy: -0.1, tz: 0.15, hd: 0.3, ls: 0.4, le: 0.6, rs: 0.3, re: 0.5, lh: 0.2, lk: -0.3, rh: -0.3, rk: -0.2 },
    win: { hy: 0, hd: 0.2, ls: 0.3, le: 1.8, rs: 3.0, re: 0.2, lh: 0.1, lk: -0.1, rh: -0.1, rk: -0.1 },
    // mosse personali (MOVES[...].pose): doppia gomitata in posizione bassa, mani a cornice come un obiettivo
    elbows: { hy: -0.3, tz: -0.08, lsx: -1.35, ls: 0.25, le: 2.05, rsx: 1.35, rs: 0.25, re: 2.05, lh: 0.6, lk: -1.05, rh: -0.6, rk: -1.05 },
    frameWind: { hy: -0.08, tz: 0.1, hd: 0.05, ls: 0.5, le: 1.9, rs: 0.5, re: 1.9, lh: 0.3, lk: -0.35, rh: -0.3, rk: -0.3 },
    frame: { hy: -0.1, tz: -0.12, hd: 0.12, lsx: -0.25, ls: 1.25, le: 1.05, rsx: 0.25, rs: 1.6, re: 0.55, lh: 0.4, lk: -0.45, rh: -0.4, rk: -0.2 },
    // combinazioni: diretto sinistro, gancio, montante, gomitata, ginocchiata, calci alti e bassi, spazzata, calcio volante
    jab: { hy: -0.1, ty: 0.4, tz: -0.18, ls: 1.62, le: 0.02, rs: 0.4, re: 2.0, lh: 0.5, lk: -0.55, rh: -0.45, rk: -0.3 },
    hookWind: { hy: -0.12, ty: 0.45, tz: -0.05, ls: 1.1, le: 1.2, rsx: 1.3, rs: -0.2, re: 1.5, lh: 0.45, lk: -0.6, rh: -0.4, rk: -0.4 },
    hook: { hy: -0.14, ty: -0.85, tz: -0.2, ls: 0.9, le: 1.5, rsx: 1.5, rs: 0.6, re: 1.4, lh: 0.55, lk: -0.5, rh: -0.5, rk: -0.2 },
    upperWind: { hy: -0.32, ty: 0.3, tz: -0.3, ls: 1.1, le: 1.5, rs: -0.2, re: 2.2, lh: 0.8, lk: -1.2, rh: -0.2, rk: -0.9 },
    upper: { hy: -0.02, ty: -0.5, tz: 0.08, hd: 0.15, ls: 0.9, le: 1.6, rs: 1.2, re: 1.7, lh: 0.3, lk: -0.2, rh: -0.3, rk: -0.1 },
    elbow: { hy: -0.14, ty: -0.9, tz: -0.25, ls: 0.8, le: 1.6, rsx: 1.5, rs: 1.2, re: 2.6, lh: 0.55, lk: -0.55, rh: -0.5, rk: -0.2 },
    knee: { hy: 0.05, tz: 0.2, ls: 1.5, le: 1.2, rs: 1.5, re: 1.2, lh: 1.9, lk: -2.3, rh: -0.05, rk: -0.05 },
    highKick: { hy: 0, hz: 0.15, ty: -0.3, tz: 0.55, ls: 0.3, le: 1.6, rs: -0.5, re: 0.8, lh: 2.4, lk: -0.05, rh: -0.1, rk: -0.1 },
    lowKick: { hy: -0.15, tz: 0.2, ls: 1.1, le: 1.0, rs: 0.35, re: 1.9, lh: 0.9, lk: -0.1, rh: -0.2, rk: -0.4 },
    sweep: { hy: -0.45, tz: -0.35, ls: 0.8, le: 0.5, rs: 0.4, re: 1.0, lh: 1.4, lk: -2.4, rh: 1.5, rk: -0.05 },
    crouch: { hy: -0.35, tz: -0.35, ls: 0.7, le: 1.3, rs: 0.5, re: 1.5, lh: 1.2, lk: -1.9, rh: 0.4, rk: -1.6 },
    flyKick: { hy: 0.05, ty: 0.2, tz: 0.45, ls: 0.6, le: 1.5, rs: -0.5, re: 0.9, lh: 1.65, lk: -0.05, rh: 0.5, rk: -2.0 },
    tuck: { hy: 0, tz: -0.4, ls: 1.3, le: 1.9, rs: 1.3, re: 1.9, lh: 2.3, lk: -2.5, rh: 2.3, rk: -2.5 },
    land: { hy: -0.42, tz: -0.5, hd: 0.3, ls: 1.0, le: 0.2, rs: -0.6, re: 0.4, lh: 1.6, lk: -2.2, rh: -0.2, rk: -1.9 },
    // difese: guardia chiusa, parata laterale, schivata bassa, schivata all'indietro, deviazione col palmo
    cover: { hy: -0.15, tz: 0.15, hd: -0.2, ls: 1.9, le: 1.6, rs: 1.9, re: 1.6, lh: 0.45, lk: -0.6, rh: -0.4, rk: -0.45 },
    parry: { hy: -0.12, ty: 0.35, hd: -0.1, lsx: -0.7, ls: 1.5, le: 0.6, rs: 0.6, re: 1.9, lh: 0.5, lk: -0.6, rh: -0.4, rk: -0.4 },
    duck: { hy: -0.38, tz: -0.6, hd: -0.2, ls: 1.6, le: 1.8, rs: 1.6, re: 1.8, lh: 1.0, lk: -1.6, rh: 0.1, rk: -1.2 },
    sway: { hy: -0.25, hz: 0.55, tz: 0.35, hd: 0.2, lsx: -0.9, ls: 0.2, le: 0.4, rsx: 0.9, rs: 0.2, re: 0.4, lh: 1.0, lk: -1.5, rh: -0.5, rk: -1.0 },
    deflect: { hy: -0.22, ty: 0.5, tz: -0.05, lsx: -0.3, ls: 1.7, le: 0.15, rs: 0.8, re: 1.7, lh: 0.7, lk: -0.9, rh: -0.6, rk: -0.5 },
    // pose d'ingresso: saluto marziale, gru, ruggito
    bow: { hy: -0.05, tz: -0.2, hd: -0.25, lsx: 0.35, ls: 1.3, le: 1.4, rsx: -0.35, rs: 1.3, re: 1.4, lh: 0.1, lk: -0.1, rh: -0.1, rk: -0.1 },
    crane: { hy: 0.02, hd: 0.1, lsx: -1.2, ls: 0.4, le: 0.2, rsx: 1.2, rs: 0.4, re: 0.2, lh: 1.7, lk: -2.4, rh: 0, rk: -0.05 },
    roar: { hy: -0.2, tz: 0.2, hd: 0.35, lsx: -0.6, ls: -0.2, le: 0.8, rsx: 0.6, rs: -0.2, re: 0.8, lh: 0.4, lk: -0.7, rh: -0.4, rk: -0.7 },
  };
  function pose(name) { return Object.assign({}, POSE0, P[name]); }

  // stoffa, pelle e scarpe con materiali "fisici": luci e ombre più naturali del cartone animato
  function cloth(color, rough) { return new T.MeshStandardMaterial({ color, roughness: rough === undefined ? 0.82 : rough, metalness: 0 }); }
  const lathe = (pts, seg) => new T.LatheGeometry(pts.map(([r, y]) => new T.Vector2(r, y)), seg || 22);

  function fighter(d) {
    if (STYLE[d.card] && !d.fusion) return skinnedFighter(d); // lottatori con il corpo vero (per ora solo Samuele)
    let look = LOOK[d.card] || ['#444', '#e8631c'];
    if (d.fusion) look = [look[0], (LOOK[d.fusion] || look)[0]]; // la fusione porta la divisa di uno bordata del colore dell'altro
    const g = new T.Group();
    const gi = cloth(look[0]);
    const pants = cloth(new T.Color(look[0]).multiplyScalar(0.72));
    const trim = cloth(look[1], 0.6);
    const face = d.fusion ? fusedTex(d.card, d.fusion) : faceTex(d.card);
    const skin = cloth(face.skin, 0.55);
    const hairM = cloth(face.hair, 0.9);
    (face.onLoad = face.onLoad || []).push(f => { skin.color.set(f.skin); hairM.color.set(f.hair); });
    const belt = cloth(BELT[d.rank] || BELT.A, 0.7);
    const shoe = cloth('#16110e', 0.55), sole = cloth('#efe9dc', 0.9);
    const mesh = (gm, m) => new T.Mesh(gm, m);
    const cyl = (r1, r2, h, m) => mesh(new T.CylinderGeometry(r1, r2, h, 18), m);
    const ball = (r, m) => mesh(new T.SphereGeometry(r, 20, 14), m);
    const J = {};

    const hips = new T.Group(); hips.position.y = 0.8; g.add(hips); J.hips = hips;
    const pelvis = ball(0.19, pants); pelvis.scale.set(0.8, 0.62, 1); hips.add(pelvis);
    const torso = new T.Group(); torso.position.y = 0.04; hips.add(torso); J.torso = torso;
    // busto a V (vita stretta, spalle larghe); il davanti è verso +x, le spalle sull'asse z
    const chest = mesh(lathe([[0.165, 0], [0.175, 0.08], [0.195, 0.2], [0.23, 0.36], [0.245, 0.45], [0.215, 0.52], [0.13, 0.565], [0.05, 0.58]]), gi);
    chest.scale.x = 0.7; torso.add(chest);
    // giacca da kung fu: colletto alla coreana, chiusura centrale e alamari
    const collar = cyl(0.085, 0.098, 0.075, trim); collar.position.y = 0.6; torso.add(collar);
    const placket = mesh(new T.BoxGeometry(0.02, 0.44, 0.024), trim); placket.position.set(0.158, 0.3, 0); placket.rotation.z = -0.1; torso.add(placket);
    for (let i = 0; i < 4; i++) {
      const fr = cyl(0.011, 0.011, 0.075, trim); fr.rotation.x = Math.PI / 2;
      fr.position.set(0.166 + i * 0.006, 0.2 + i * 0.085, 0); torso.add(fr);
    }
    // fascia in vita con le code che ondeggiano
    const sash = cyl(0.19, 0.185, 0.075, belt); sash.scale.x = 0.74; sash.position.y = 0.035; torso.add(sash);
    const knot = ball(0.035, belt); knot.position.set(0.12, 0.03, 0.1); torso.add(knot);
    const tails = new T.Group(); tails.position.set(0.12, 0.02, 0.11); torso.add(tails); J.sash = tails;
    [-0.18, 0.12].forEach((a, i) => { const tl = mesh(new T.BoxGeometry(0.045, 0.22 - i * 0.04, 0.012), belt); tl.position.y = -0.1 + i * 0.02; tl.rotation.z = a; tails.add(tl); });
    const neck = new T.Group(); neck.position.y = 0.58; torso.add(neck); J.neck = neck;
    const nk = cyl(0.058, 0.07, 0.12, skin); nk.position.y = 0.04; neck.add(nk);
    // testa 3D: cranio a uovo color pelle, volto della carta davanti, calotta di capelli e orecchie
    const head = new T.Group(); head.position.y = 0.28; head.scale.set(0.92, 1.08, 0.9); neck.add(head); J.head = head;
    head.add(mesh(new T.SphereGeometry(HEAD_R, 32, 24), skin));
    const fs = mesh(faceGeo(), new T.MeshStandardMaterial({ map: face.tex, emissiveMap: face.tex, emissive: '#ffffff', emissiveIntensity: 0.3, roughness: 0.6, transparent: true, depthWrite: false }));
    fs.renderOrder = 2; head.add(fs); J.face = fs;
    // capelli che incorniciano il viso: calotta in cima e nuca dietro (da un lato all'altro), il davanti resta libero
    head.add(mesh(new T.SphereGeometry(HEAD_R * 1.05, 32, 10, 0, Math.PI * 2, 0, Math.PI * 0.25), hairM));
    head.add(mesh(new T.SphereGeometry(HEAD_R * 1.04, 24, 16, -Math.PI / 2, Math.PI, 0, Math.PI * 0.7), hairM));
    [1, -1].forEach(sd => { const ear = ball(HEAD_R * 0.2, skin); ear.scale.set(0.5, 1, 0.55); ear.position.set(0.03, -0.02, sd * HEAD_R * 0.97); head.add(ear); });

    const arm = (side) => {
      const sh = new T.Group(); sh.position.set(0, 0.47, side * 0.25); torso.add(sh);
      sh.add(ball(0.088, gi));
      const up = cyl(0.082, 0.07, 0.3, gi); up.position.y = -0.14; sh.add(up);
      const el = new T.Group(); el.position.y = -0.3; sh.add(el);
      el.add(ball(0.07, gi));
      // manica larga che si apre verso il polso, con il bordo colorato
      const fa = cyl(0.066, 0.09, 0.24, gi); fa.position.y = -0.12; el.add(fa);
      const cuff = cyl(0.092, 0.092, 0.035, trim); cuff.position.y = -0.245; el.add(cuff);
      const wr = cyl(0.04, 0.042, 0.06, skin); wr.position.y = -0.27; el.add(wr);
      const fist = ball(0.068, skin); fist.scale.set(1, 1.15, 0.85); fist.position.y = -0.315; el.add(fist);
      return [sh, el, fist];
    };
    [J.ls, J.le, J.lf] = arm(1);
    [J.rs, J.re, J.rf] = arm(-1);
    const leg = (side) => {
      const hp = new T.Group(); hp.position.set(0, -0.06, side * 0.105); hips.add(hp);
      hp.add(ball(0.1, pants));
      const th = cyl(0.1, 0.084, 0.38, pants); th.position.y = -0.19; hp.add(th);
      const kn = new T.Group(); kn.position.y = -0.38; hp.add(kn);
      kn.add(ball(0.083, pants));
      // pantalone largo stretto alla caviglia, scarpa da kung fu con la suola bianca
      const sn = cyl(0.08, 0.094, 0.27, pants); sn.position.y = -0.14; kn.add(sn);
      const an = cyl(0.062, 0.066, 0.05, pants); an.position.y = -0.3; kn.add(an);
      const ft = new T.Group(); ft.position.set(0.04, -0.345, 0); kn.add(ft);
      const up = ball(0.07, shoe); up.scale.set(1.75, 0.62, 0.92); ft.add(up);
      const so = mesh(new T.BoxGeometry(0.235, 0.022, 0.12), sole); so.position.y = -0.03; ft.add(so);
      return [hp, kn, ft];
    };
    [J.lh, J.lk, J.lft] = leg(1);
    [J.rh, J.rk, J.rft] = leg(-1);

    // tutto il corpo proietta ombre vere; resta anche l'ombra morbida di contatto ai piedi
    g.traverse(o => { if (o.isMesh) o.castShadow = true; });
    const shadow = new T.Mesh(new T.CircleGeometry(0.42, 24), new T.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.3, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.03; g.add(shadow);

    const ch = { d, g, J, pose: pose('guard'), mats: [gi, pants, trim, skin, belt, shoe], body: [chest, pelvis], idle: true, t: Math.random() * 6, face: fs, facing: 0 };
    ch.apply = () => applyPose(ch);
    applyPose(ch);
    return ch;
  }

  // ------------------------------------------------------------ lottatori "in carne e ossa" (per ora: Samuele)
  // Stesse giunture e stesse pose dei lottatori classici, ma su uno scheletro vero: busto, maniche e pantaloni
  // sono superfici uniche che si piegano morbide a spalle, gomiti, vita, anche e ginocchia invece di pezzi staccati.
  // Mani, piedi, testa, alamari e polsini sono pezzi rigidi appesi alle ossa. STYLE: come veste ogni carta.
  const STYLE = {
    samuele: { gi: '#c9c6c2', trim: '#17130f', silk: true, bun: true, frogs: 6, belt: false },
  };
  const smooth = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
  // tela di seta: pieghe verticali morbide e una lucentezza leggera
  function silkTex(color) {
    const k = 'silk' + color;
    if (texCache[k]) return texCache[k];
    const tex = canvasTex(256, 256, (x, w, h) => {
      x.fillStyle = color; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 46; i++) {
        const px = Math.random() * w, ww = 4 + Math.random() * 18, a = Math.random() * 0.1;
        const gr = x.createLinearGradient(px - ww, 0, px + ww, 0);
        gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.5, Math.random() < 0.5 ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${a * 1.4})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
        x.fillStyle = gr; x.fillRect(px - ww, 0, ww * 2, h);
      }
    });
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    texCache[k] = tex;
    return tex;
  }
  // tubo deformabile lungo l'asse verticale: anelli da yTop a yBot, raggio r(y), pesi delle ossa w(x, y, z)
  function skinTube(cx, cz, yTop, yBot, rings, segs, r, w, sx, sz) {
    const pos = [], si = [], sw = [], uv = [], idx = [];
    for (let i = 0; i <= rings; i++) {
      const y = yTop + (yBot - yTop) * (i / rings), rr = r(y);
      for (let j = 0; j <= segs; j++) {
        const a = j / segs * Math.PI * 2, x = cx + Math.cos(a) * rr * (sx || 1), z = cz + Math.sin(a) * rr * (sz || 1);
        pos.push(x, y, z); uv.push(j / segs, y);
        const ws = w(x, y, z).filter(p => p[1] > 0.001).sort((p, q) => q[1] - p[1]).slice(0, 4);
        const tot = ws.reduce((s, p) => s + p[1], 0) || 1;
        for (let k = 0; k < 4; k++) { si.push(ws[k] ? ws[k][0] : 0); sw.push(ws[k] ? ws[k][1] / tot : 0); }
      }
    }
    const row = segs + 1;
    for (let i = 0; i < rings; i++) for (let j = 0; j < segs; j++) {
      const a = i * row + j, b = a + row, c = a + 1, d = b + 1;
      idx.push(a, c, b, c, d, b);
    }
    const gm = new T.BufferGeometry();
    gm.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    gm.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    gm.setAttribute('skinIndex', new T.Uint16BufferAttribute(si, 4));
    gm.setAttribute('skinWeight', new T.Float32BufferAttribute(sw, 4));
    gm.setIndex(idx);
    gm.computeVertexNormals();
    return gm;
  }
  // raggio che passa per dei punti [y, r], interpolato in modo morbido
  const profile = pts => y => {
    if (y >= pts[0][0]) return pts[0][1];
    for (let i = 1; i < pts.length; i++) if (y >= pts[i][0]) { const [y0, r0] = pts[i - 1], [y1, r1] = pts[i]; return r1 + (r0 - r1) * smooth((y - y1) / (y0 - y1)); }
    return pts[pts.length - 1][1];
  };

  function skinnedFighter(d) {
    const look = LOOK[d.card] || ['#444', '#e8631c'], st = STYLE[d.card] || {};
    const g = new T.Group();
    const giCol = st.gi || look[0];
    const gi = new T.MeshStandardMaterial({ color: '#ffffff', map: st.silk ? silkTex(giCol) : null, roughness: st.silk ? 0.42 : 0.82, metalness: st.silk ? 0.06 : 0, skinning: true, side: T.DoubleSide }); // r128: serve per piegarsi con le ossa; doppia faccia per l'interno delle maniche
    if (!st.silk) gi.color.set(giCol);
    const pants = gi;
    const trim = cloth(st.trim || look[1], 0.5);
    const face = faceTex(d.card);
    const skin = cloth(face.skin, 0.5);
    const hairM = cloth(face.hair, 0.75);
    (face.onLoad = face.onLoad || []).push(f => { skin.color.set(f.skin); hairM.color.set(f.hair); });
    const belt = cloth(BELT[d.rank] || BELT.A, 0.7);
    const shoe = cloth('#121010', 0.45), sole = cloth('#2a2622', 0.9);
    const mesh = (gm, m) => new T.Mesh(gm, m);
    const cyl = (r1, r2, h, m, s) => mesh(new T.CylinderGeometry(r1, r2, h, s || 20), m);
    const ball = (r, m) => mesh(new T.SphereGeometry(r, 22, 16), m);

    // scheletro: stesse giunture (e stessi nomi) dei lottatori classici
    const B = {}, bones = [];
    const bone = (n, x, y, z, p) => { const b = new T.Bone(); b.name = n; b.position.set(x, y, z); if (p) p.add(b); B[n] = b; bones.push(b); return b; };
    bone('hips', 0, 0.8, 0); bone('torso', 0, 0.04, 0, B.hips); bone('neck', 0, 0.58, 0, B.torso); bone('head', 0, 0.28, 0, B.neck);
    for (const [s, z] of [['l', 1], ['r', -1]]) {
      bone(s + 's', 0, 0.47, z * 0.25, B.torso); bone(s + 'e', 0, -0.3, 0, B[s + 's']); bone(s + 'f', 0, -0.315, 0, B[s + 'e']);
      bone(s + 'h', 0, -0.06, z * 0.105, B.hips); bone(s + 'k', 0, -0.38, 0, B[s + 'h']); bone(s + 'ft', 0.04, -0.345, 0, B[s + 'k']);
    }
    const I = n => bones.indexOf(B[n]);
    g.add(B.hips); g.updateMatrixWorld(true);
    const skel = new T.Skeleton(bones);
    const skinned = (gm, m) => { const sm = new T.SkinnedMesh(gm, m); g.add(sm); sm.bind(skel); sm.frustumCulled = false; return sm; };

    // busto e giacca: dalla vita alle spalle, si piega in vita e verso le spalle
    const side = z => (z >= 0 ? 'l' : 'r');
    const torsoGeo = skinTube(0, 0, 1.43, 0.7, 40, 32,
      profile([[1.43, 0.075], [1.405, 0.135], [1.37, 0.205], [1.30, 0.245], [1.2, 0.236], [1.05, 0.205], [0.93, 0.185], [0.84, 0.19], [0.74, 0.2], [0.7, 0.19]]),
      (x, y, z) => {
        const up = smooth((y - 0.86) / 0.2), nk = smooth((y - 1.37) / 0.06) * 0.6;
        const sh = smooth((Math.abs(z) - 0.15) / 0.09) * smooth((y - 1.16) / 0.12) * 0.55;
        const lg = smooth((0.76 - y) / 0.1) * smooth(Math.abs(z) / 0.08) * 0.7;
        return [[I('hips'), (1 - up) * (1 - lg)], [I('torso'), up * (1 - nk) * (1 - sh)], [I('neck'), nk], [I(side(z) + 's'), sh], [I(side(z) + 'h'), lg]];
      }, 0.7, 1);
    const torsoM = skinned(torsoGeo, gi);
    // maniche: dalla spalla al polso, larghe verso il fondo come nelle divise da Taiji
    const armGeo = z0 => skinTube(0, z0, 1.37, 0.745, 36, 22,
      profile([[1.37, 0.06], [1.33, 0.092], [1.22, 0.087], [1.05, 0.08], [0.99, 0.078], [0.86, 0.084], [0.77, 0.09], [0.745, 0.086]]),
      (x, y) => {
        const s = z0 > 0 ? 'l' : 'r', el = smooth((1.05 - y) / 0.1), tor = smooth((y - 1.27) / 0.08) * 0.4;
        return [[I(s + 's'), (1 - el) * (1 - tor)], [I(s + 'e'), el], [I('torso'), tor * (1 - el)]];
      });
    const armsM = [skinned(armGeo(0.25), gi), skinned(armGeo(-0.25), gi)];
    // pantaloni larghi, stretti alla caviglia
    const legGeo = z0 => skinTube(0, z0, 0.86, 0.085, 40, 22,
      profile([[0.86, 0.11], [0.72, 0.124], [0.55, 0.108], [0.43, 0.096], [0.3, 0.102], [0.17, 0.09], [0.11, 0.068], [0.085, 0.062]]),
      (x, y) => {
        const s = z0 > 0 ? 'l' : 'r', hp = smooth((y - 0.7) / 0.12), kn = smooth((0.46 - y) / 0.12);
        return [[I('hips'), hp], [I(s + 'h'), (1 - hp) * (1 - kn)], [I(s + 'k'), kn * (1 - hp)]];
      });
    const legsM = [skinned(legGeo(0.105), pants), skinned(legGeo(-0.105), pants)];

    // giacca cinese: colletto alla coreana, chiusura centrale e alamari neri
    const collar = cyl(0.082, 0.094, 0.07, trim); collar.position.y = 0.585; B.torso.add(collar);
    const front = r => profile([[1.43, 0.075], [1.37, 0.205], [1.30, 0.245], [1.2, 0.236], [1.05, 0.205], [0.93, 0.185]])(r) * 0.7;
    const placket = mesh(new T.BoxGeometry(0.012, 0.5, 0.014), trim); placket.position.set(front(1.12) + 0.004, 0.28, 0); placket.rotation.z = 0.02; B.torso.add(placket);
    for (let i = 0; i < (st.frogs || 4); i++) {
      const y = 0.16 + i * 0.07, fx = front(0.84 + y) + 0.008;
      const fr = cyl(0.008, 0.008, 0.07, trim, 8); fr.rotation.x = Math.PI / 2; fr.position.set(fx, y, 0); B.torso.add(fr);
      const kn = ball(0.013, trim); kn.position.set(fx + 0.004, y, 0.022); B.torso.add(kn);
    }
    if (st.belt !== false) { const sash = cyl(0.19, 0.186, 0.06, belt); sash.scale.x = 0.74; sash.position.y = 0.0; B.torso.add(sash); }
    // collo, testa con il volto della carta, capelli raccolti
    const nk = cyl(0.056, 0.066, 0.13, skin); nk.position.y = 0.05; B.neck.add(nk);
    const head = new T.Group(); head.scale.set(0.92, 1.08, 0.9); B.head.add(head);
    const skull = new T.SphereGeometry(HEAD_R, 40, 30), sp = skull.attributes.position;
    for (let i = 0; i < sp.count; i++) { // mento e mascella un po' più stretti, nuca più piena
      let x = sp.getX(i), y = sp.getY(i), z = sp.getZ(i);
      if (y < 0) { const k = -y / HEAD_R; z *= 1 - 0.16 * k; if (x < 0) x *= 1 - 0.2 * k; }
      if (x < 0 && y > -0.05) x *= 1.06;
      sp.setXYZ(i, x, y, z);
    }
    skull.computeVertexNormals();
    head.add(mesh(skull, skin));
    const fs = mesh(faceGeo(), new T.MeshStandardMaterial({ map: face.tex, emissiveMap: face.tex, emissive: '#ffffff', emissiveIntensity: 0.3, roughness: 0.55, transparent: true, depthWrite: false }));
    fs.renderOrder = 2; head.add(fs);
    head.add(mesh(new T.SphereGeometry(HEAD_R * 1.05, 36, 10, 0, Math.PI * 2, 0, Math.PI * 0.29), hairM));
    head.add(mesh(new T.SphereGeometry(HEAD_R * 1.045, 28, 18, -Math.PI / 2, Math.PI, 0, Math.PI * 0.62), hairM));
    if (st.bun) { const bun = ball(HEAD_R * 0.38, hairM); bun.scale.set(0.9, 0.8, 1); bun.position.set(-HEAD_R * 0.98, HEAD_R * 0.32, 0); head.add(bun); const tie = cyl(0.03, 0.03, 0.025, trim, 12); tie.rotation.z = Math.PI / 2; tie.position.set(-HEAD_R * 0.86, HEAD_R * 0.3, 0); head.add(tie); }
    [1, -1].forEach(sd => { const ear = ball(HEAD_R * 0.2, skin); ear.scale.set(0.5, 1, 0.55); ear.position.set(0.03, -0.02, sd * HEAD_R * 0.97); head.add(ear); });
    // polsini, mani (pugno), scarpe da kung fu
    for (const s of ['l', 'r']) {
      if (st.cuff) { const cuff = cyl(0.1, 0.1, 0.03, trim); cuff.position.y = -0.27; B[s + 'e'].add(cuff); }
      const wr = cyl(0.038, 0.042, 0.07, skin, 12); wr.position.y = -0.275; B[s + 'e'].add(wr);
      const fist = ball(0.066, skin); fist.scale.set(1, 1.2, 0.82); B[s + 'f'].add(fist);
      const thumb = ball(0.024, skin); thumb.scale.set(1, 1.4, 1); thumb.position.set(0.05, 0.01, s === 'l' ? -0.02 : 0.02); B[s + 'f'].add(thumb);
      const up = ball(0.07, shoe); up.scale.set(1.8, 0.85, 0.9); up.position.y = 0.012; B[s + 'ft'].add(up);
      const so = mesh(new T.BoxGeometry(0.245, 0.02, 0.115), sole); so.position.y = -0.03; B[s + 'ft'].add(so);
    }

    g.traverse(o => { if (o.isMesh) o.castShadow = true; });
    const shadow = new T.Mesh(new T.CircleGeometry(0.42, 24), new T.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.3, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.03; g.add(shadow);
    const J = { hips: B.hips, torso: B.torso, neck: B.neck, head, face: fs, ls: B.ls, le: B.le, lf: B.lf, rs: B.rs, re: B.re, rf: B.rf, lh: B.lh, lk: B.lk, lft: B.lft, rh: B.rh, rk: B.rk, rft: B.rft };
    const ch = { d, g, J, pose: pose('guard'), mats: [gi, trim, skin, belt, shoe, hairM], body: [torsoM], idle: true, t: Math.random() * 6, face: fs, facing: 0, real: true };
    ch.apply = () => applyPose(ch);
    applyPose(ch);
    return ch;
  }

  function applyPose(ch) {
    const p = ch.pose, J = ch.J;
    const b = ch.idle ? Math.sin(ch.t * 3) * 0.018 : 0;
    J.hips.position.y = 0.8 + p.hy + b;
    J.hips.rotation.z = p.hz;
    J.torso.rotation.set(0, p.ty, p.tz + b * 0.8);
    J.neck.rotation.z = p.hd;
    J.ls.rotation.set(p.lsx, 0, p.ls + b * 2); J.le.rotation.z = p.le;
    J.rs.rotation.set(p.rsx, 0, p.rs - b * 2); J.re.rotation.z = p.re;
    J.lh.rotation.z = p.lh; J.lk.rotation.z = p.lk;
    J.rh.rotation.z = p.rh; J.rk.rotation.z = p.rk;
    if (J.sash) J.sash.rotation.z = Math.sin(ch.t * 2.3) * 0.12 - p.tz * 0.6;
  }

  // l'ultima posa chiesta vince: una parata interrotta dal colpo non si "riprende" la guardia a metà
  function toPose(ch, name, dur, e) {
    const from = Object.assign({}, ch.pose), to = typeof name === 'string' ? pose(name) : name, id = ch.poseId = (ch.poseId || 0) + 1;
    return tween(dur, t => { if (ch.poseId === id) for (const k in to) ch.pose[k] = lerp(from[k], to[k], t); }, e || ease.io);
  }
  function moveTo(ch, x, z, dur, e, hop) {
    const x0 = ch.g.position.x, z0 = ch.g.position.z;
    return tween(dur, (t, raw) => {
      ch.g.position.x = lerp(x0, x, t); ch.g.position.z = lerp(z0, z, t);
      ch.g.position.y = hop ? Math.sin(raw * Math.PI) * hop : 0;
    }, e || ease.io);
  }
  function face(ch, x, z) { ch.facing = Math.atan2(-(z - ch.g.position.z), x - ch.g.position.x); ch.g.rotation.y = ch.facing; }
  // "di tre quarti verso il pubblico", come a teatro: guarda il bersaglio ma ruota della frazione k
  // verso la telecamera, così il volto resta visibile. dur > 0: si gira con calma.
  function stage(ch, x, z, k, dur) {
    const p = ch.g.position;
    const a1 = Math.atan2(-(z - p.z), x - p.x), a2 = Math.atan2(-(camBase.z - p.z), camBase.x - p.x);
    let d = a2 - a1; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    const to = a1 + d * k, from = ch.g.rotation.y;
    ch.facing = to;
    if (!dur) { ch.g.rotation.y = to; return Promise.resolve(); }
    let dd = to - from; while (dd > Math.PI) dd -= 2 * Math.PI; while (dd < -Math.PI) dd += 2 * Math.PI;
    return tween(dur, t => { ch.g.rotation.y = from + dd * t; }, ease.io);
  }
  function flashChar(ch, color) {
    const col = new T.Color(color);
    ch.mats.forEach(m => m.emissive && m.emissive.copy(col));
    ch.face.material.color.set(color);
    return tween(0.35, t => {
      ch.mats.forEach(m => m.emissive && m.emissive.copy(col).multiplyScalar(1 - t));
      ch.face.material.color.copy(col).lerp(new T.Color('#ffffff'), t);
    }, ease.lin);
  }
  function headPos(ch) { const v = new T.Vector3(); ch.face.getWorldPosition(v); return v; }
  function chestPos(ch) { const v = headPos(ch); v.y -= 0.55; return v; }
  function handPos(ch) { const v = new T.Vector3(); ch.J.rf.getWorldPosition(v); return v; }

  // ------------------------------------------------------------ effetti
  const geoCache = {}, shared = new Set();
  function geo(k, f) { if (!geoCache[k]) { geoCache[k] = f(); shared.add(geoCache[k]); } return geoCache[k]; }
  function burst(pos, color, n, spd, size) {
    for (let i = 0; i < n; i++) {
      const m = new T.Mesh(geo('oct', () => new T.OctahedronGeometry(1, 0)), new T.MeshBasicMaterial({ color, transparent: true, blending: T.AdditiveBlending, depthWrite: false }));
      const s = (size || 0.06) * (0.6 + Math.random() * 0.8);
      m.scale.setScalar(s); m.position.copy(pos);
      const v = new T.Vector3(Math.random() - .5, Math.random() - .2, Math.random() - .5).normalize().multiplyScalar((spd || 3) * (0.4 + Math.random()));
      root.add(m);
      parts.push({ obj: m, v, life: 0, max: 0.45 + Math.random() * 0.35, g: 5, spin: 8 });
    }
  }
  function rise(pos, color, n, radius) {
    for (let i = 0; i < n; i++) {
      const m = new T.Mesh(geo('oct', () => new T.OctahedronGeometry(1, 0)), new T.MeshBasicMaterial({ color, transparent: true, blending: T.AdditiveBlending, depthWrite: false }));
      m.scale.setScalar(0.035 + Math.random() * 0.04);
      const a = Math.random() * Math.PI * 2, r = (radius || 0.5) * (0.5 + Math.random() * 0.5);
      m.position.set(pos.x + Math.cos(a) * r, pos.y + Math.random() * 0.4, pos.z + Math.sin(a) * r);
      root.add(m);
      parts.push({ obj: m, v: new T.Vector3(0, 1.2 + Math.random() * 1.4, 0), life: 0, max: 0.7 + Math.random() * 0.5, spin: 4 });
    }
  }
  function pop(pos, tex, size, dur, dy) {
    const s = sprite(tex, size);
    s.position.copy(pos); root.add(s);
    const y0 = pos.y;
    return tween(dur || 1, (t, raw) => {
      const k = raw < 0.2 ? ease.back(raw / 0.2) : 1;
      s.scale.set(size * k * (tex.image.width / tex.image.height), size * k, 1);
      s.position.y = y0 + (dy === undefined ? 0.6 : dy) * raw;
      s.material.opacity = raw > 0.7 ? 1 - (raw - 0.7) / 0.3 : 1;
    }, ease.lin).then(() => root.remove(s));
  }
  function ring(pos, color, to, dur, flat, lookAt) {
    const m = new T.Mesh(geo('ring', () => new T.RingGeometry(0.85, 1, 48)), new T.MeshBasicMaterial({ color, transparent: true, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false }));
    m.position.copy(pos);
    if (flat) m.rotation.x = -Math.PI / 2; else if (lookAt) m.lookAt(lookAt); else m.lookAt(camera.position);
    root.add(m);
    return tween(dur, t => { m.scale.setScalar(0.1 + to * t); m.material.opacity = 1 - t; }, ease.out).then(() => root.remove(m));
  }
  function orb(from, to, color, e, dur, arc) {
    const grp = new T.Group();
    const core = new T.Mesh(geo('orb', () => new T.SphereGeometry(0.16, 16, 12)), new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, blending: T.AdditiveBlending }));
    grp.add(core);
    let es = null;
    if (e) { es = sprite(emojiTex(e), 0.42); grp.add(es); }
    grp.position.copy(from); root.add(grp);
    return tween(dur || 0.45, (t) => {
      grp.position.lerpVectors(from, to, t);
      grp.position.y += Math.sin(t * Math.PI) * (arc || 0.3);
      core.scale.setScalar(0.8 + Math.sin(t * 20) * 0.15);
      if (Math.random() < 0.6) burst(grp.position, color, 1, 0.5, 0.035);
    }, ease.in).then(() => root.remove(grp));
  }
  function lob(from, to, e, dur, height) {
    const s = sprite(emojiTex(e), 0.55);
    s.position.copy(from); root.add(s);
    return tween(dur || 0.6, (t) => {
      s.position.lerpVectors(from, to, t);
      s.position.y += Math.sin(t * Math.PI) * (height || 1.2);
      s.material.rotation = t * 8;
    }, ease.lin).then(() => root.remove(s));
  }
  function lightning(a, b, color, dur) {
    const mat = new T.LineBasicMaterial({ color, transparent: true });
    const geoL = new T.BufferGeometry();
    const line = new T.Line(geoL, mat); root.add(line);
    const upd = () => {
      const pts = [];
      for (let i = 0; i <= 10; i++) {
        const p = new T.Vector3().lerpVectors(a, b, i / 10);
        if (i && i < 10) p.add(new T.Vector3((Math.random() - .5) * .3, (Math.random() - .5) * .3, (Math.random() - .5) * .3));
        pts.push(p);
      }
      geoL.setFromPoints(pts);
    };
    return tween(dur || 0.4, t => { upd(); mat.opacity = 1 - t; }, ease.lin).then(() => { root.remove(line); geoL.dispose(); });
  }
  function screenFlash(color, strength) {
    flashEl.style.background = color;
    return tween(0.35, t => { flashEl.style.opacity = String((strength || 0.8) * (1 - t)); }, ease.out);
  }
  function shake(amp, dur) { shakeAmp = amp; shakeT = dur; }
  function orbit(ch, e, n, radius, dur) {
    const ss = [];
    for (let i = 0; i < n; i++) { const s = sprite(emojiTex(e), 0.22); root.add(s); ss.push(s); }
    let t = 0;
    const u = (dt) => {
      t += dt; const h = headPos(ch);
      ss.forEach((s, i) => { const a = t * 5 + i * Math.PI * 2 / n; s.position.set(h.x + Math.cos(a) * radius, h.y + 0.42 + Math.sin(t * 7 + i) * 0.04, h.z + Math.sin(a) * radius); });
    };
    updaters.push(u);
    return wait(dur).then(() => { updaters.splice(updaters.indexOf(u), 1); ss.forEach(s => root.remove(s)); });
  }
  function aura(ch, color, dur) {
    const light = new T.PointLight(color, 2.2, 3);
    const p = ch.g.position;
    light.position.set(p.x, 1.2, p.z + 0.3); root.add(light);
    const u = () => rise(new T.Vector3(p.x, 0.15, p.z), color, 2, 0.45);
    updaters.push(u);
    ring(new T.Vector3(p.x, 0.03, p.z), color, 1.4, 0.8, true);
    return tween(dur, t => { light.intensity = 2.2 * Math.sin(t * Math.PI); }, ease.lin).then(() => { updaters.splice(updaters.indexOf(u), 1); root.remove(light); });
  }
  // scintilla d'impatto stile anime: stella a raggi che si apre e svanisce in un lampo
  function starTex() {
    return texCache.star || (texCache.star = canvasTex(256, 256, (x, w) => {
      const c = w / 2;
      const g = x.createRadialGradient(c, c, 0, c, c, c); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.18, 'rgba(255,255,255,.85)'); g.addColorStop(0.45, 'rgba(255,255,255,0)');
      x.fillStyle = g; x.fillRect(0, 0, w, w);
      x.fillStyle = '#ffffff';
      for (let i = 0; i < 12; i++) {
        const a = i / 12 * Math.PI * 2 + (i % 2) * 0.12, r = i % 2 ? c * 0.62 : c * 0.98;
        x.beginPath(); x.moveTo(c + Math.cos(a - 0.09) * c * 0.12, c + Math.sin(a - 0.09) * c * 0.12); x.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r); x.lineTo(c + Math.cos(a + 0.09) * c * 0.12, c + Math.sin(a + 0.09) * c * 0.12); x.fill();
      }
    }));
  }
  function impactStar(pos, color, size) {
    const s = new T.Sprite(new T.SpriteMaterial({ map: starTex(), color, transparent: true, blending: T.AdditiveBlending, depthWrite: false, depthTest: false }));
    s.position.copy(pos); s.material.rotation = Math.random() * Math.PI; s.renderOrder = 5; root.add(s);
    return tween(0.22, t => { s.scale.setScalar(size * (0.3 + t)); s.material.opacity = 1 - t * t; }, ease.out).then(() => root.remove(s));
  }
  function numberPop(ch, text, color, size) { return pop(headPos(ch).add(new T.Vector3(0, 0.35, 0)), textTex(text, color), size || 0.5, 1.1, 0.7); }

  // mini lottatori (Dominio dell'Infante)
  function kid(from, emoji) {
    const g = new T.Group();
    const body = new T.Mesh(geo('kidb', () => new T.CylinderGeometry(0.1, 0.12, 0.3, 8)), toon('#6b8f5a'));
    body.position.y = 0.2; g.add(body);
    const s = sprite(emojiTex(emoji || '🧟'), 0.38); s.position.y = 0.48; g.add(s);
    g.position.copy(from); root.add(g);
    return g;
  }

  // ------------------------------------------------------------ ologrammi (stile Yu-Gi-Oh)
  // Ogni lottatore sta sulla propria carta, appoggiata sul tatami, e si materializza da lì.
  const HOLO = '#7fe8ff';
  const RANK_GLOW = { M: '#d4ae62', I: '#6fb3e6', A: '#8fe0b5', L: '#b04cff' };
  function cardTex(card) {
    const k = 'c:' + card;
    if (!texCache[k]) {
      const cbs = [];
      const t = new T.Texture();
      const url = window.STT.img(`${card}.jpg`);
      // come per i volti: due nuovi tentativi se l'immagine non arriva
      const get = n => new T.ImageLoader().load(n && !url.startsWith('blob:') ? `${url}?r=${n}` : url,
        im => { t.image = im; t.needsUpdate = true; cbs.forEach(f => f()); },
        undefined, () => { if (n < 2) setTimeout(() => get(n + 1), 800); });
      get(0);
      t.minFilter = T.LinearFilter; t.generateMipmaps = false;
      t.onReady = f => { if (t.image && t.image.width) f(); else cbs.push(f); };
      texCache[k] = t;
    }
    return texCache[k];
  }
  const cardAspect = t => (t.image && t.image.width ? t.image.height / t.image.width : 1.4);
  function holoTex() {
    if (!texCache.holo) texCache.holo = canvasTex(4, 128, (x, w, h) => {
      const gr = x.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(255,255,255,1)');
      x.fillStyle = gr; x.fillRect(0, 0, w, h);
    });
    return texCache.holo;
  }
  const plane = () => geo('plane', () => new T.PlaneGeometry(1, 1));
  const addMat = (color, extra) => new T.MeshBasicMaterial(Object.assign({ color, transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }, extra || {}));

  function cardPad(ch, width, lift) {
    const p = ch.g.position;
    const grp = new T.Group(); grp.position.set(p.x, lift, p.z);
    const tex = cardTex(ch.d.card);
    const card = new T.Mesh(plane(), new T.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0 }));
    const glow = new T.Mesh(plane(), addMat(RANK_GLOW[ch.d.rank] || HOLO, { opacity: 0 }));
    card.rotation.x = glow.rotation.x = -Math.PI / 2;
    card.position.y = 0.022; glow.position.y = 0.018;
    // finché l'immagine non è arrivata la carta resta invisibile (altrimenti sarebbe un rettangolo bianco)
    card.visible = false;
    const m = ch.d.variant ? 0.22 : 0.12; // le carte speciali hanno il bordo più largo
    const size = () => { const a = cardAspect(tex); card.scale.set(width, width * a, 1); glow.scale.set(width + m, width * a + m, 1); card.visible = !!(tex.image && tex.image.width); };
    size(); tex.onReady(size);
    grp.add(glow, card); root.add(grp);
    ch.pad = { grp, card, glow, base: glow.material.color.clone() };
    // carta dorata: bordo d'oro; olografica: bordo che cambia colore
    if (ch.d.variant === 'oro') { glow.material.color.set('#ffcf40'); ch.pad.base.set('#ffcf40'); }
    if (ch.d.variant === 'olo') { let t = 0; updaters.push(dt => { t += dt; ch.pad.base.setHSL((t * 0.35) % 1, 0.9, 0.6); glow.material.color.copy(ch.pad.base); }); }
  }

  // tinta olografica: 1 = tutto azzurro e trasparente, 0 = normale
  function holo(ch, k) {
    const c = new T.Color(HOLO);
    ch.mats.forEach(m => { m.emissive.copy(c).multiplyScalar(0.9 * k); m.transparent = k > 0; m.opacity = 1 - 0.55 * k; });
    ch.face.material.color.set('#ffffff').lerp(c, k);
    ch.face.material.opacity = 1 - 0.4 * k;
  }

  async function summon(ch, delay) {
    const { grp, card, glow } = ch.pad;
    const x = ch.g.position.x, z = ch.g.position.z;
    ch.g.scale.set(0.5, 0.01, 0.5); holo(ch, 1);
    await wait(delay);
    // la carta cala sul tatami
    await tween(0.12, t => { card.material.opacity = t; glow.material.opacity = 0.9 * t; grp.scale.setScalar(1.4 - 0.4 * t); }, ease.out);
    ring(new T.Vector3(x, 0.05, z), HOLO, 1.1, 0.4, true);
    // fascio di luce e ologramma che sale dalla carta
    const beam = new T.Mesh(geo('beam', () => new T.CylinderGeometry(0.36, 0.44, 2.3, 24, 1, true)), addMat(HOLO, { map: holoTex(), opacity: 0 }));
    beam.position.set(x, 1.15, z); root.add(beam);
    const scan = new T.Mesh(geo('ring', () => new T.RingGeometry(0.85, 1, 48)), addMat(HOLO));
    scan.rotation.x = -Math.PI / 2; scan.scale.setScalar(0.5); root.add(scan);
    await tween(0.34, (t, raw) => {
      beam.material.opacity = 0.55 * Math.sin(raw * Math.PI);
      ch.g.scale.set(lerp(0.5, 1, t), lerp(0.01, 1, t), lerp(0.5, 1, t));
      scan.position.set(x, 1.9 * raw, z); scan.material.opacity = 1 - raw * 0.7;
      holo(ch, 1 - raw);
    }, ease.out);
    root.remove(beam); root.remove(scan); beam.material.dispose(); scan.material.dispose();
    ch.g.scale.set(1, 1, 1); holo(ch, 0);
    glow.material.opacity = 0.35;
  }

  // mossa speciale: la carta si alza dal tatami e si attiva, come una carta magia
  async function activate(ch, color) {
    const tex = cardTex(ch.d.card), a = cardAspect(tex), W = 0.62;
    const grp = new T.Group();
    const frame = new T.Mesh(plane(), addMat(color));
    frame.scale.set(W + 0.12, W * a + 0.12, 1); frame.position.z = -0.01;
    const face = new T.Mesh(plane(), new T.MeshBasicMaterial({ map: tex, transparent: true, side: T.DoubleSide, depthWrite: false }));
    face.scale.set(W, W * a, 1); face.visible = !!(tex.image && tex.image.width);
    grp.add(frame, face); root.add(grp);
    const base = ch.pad.grp.position;
    const from = new T.Vector3(base.x, 0.05, base.z), to = new T.Vector3(base.x - 0.65, 1.6, base.z - 0.7);
    grp.position.copy(to); grp.lookAt(camera.position);
    const qTo = grp.quaternion.clone(), qFrom = new T.Quaternion().setFromEuler(new T.Euler(-Math.PI / 2, 0, 0));
    sfx('magic');
    await tween(0.3, t => { grp.position.lerpVectors(from, to, t); grp.quaternion.copy(qFrom).slerp(qTo, t); grp.scale.setScalar(lerp(0.6, 1, t)); }, ease.out);
    screenFlash(color, 0.35);
    ring(grp.position.clone(), color, 1.4, 0.45, false, camera.position);
    await tween(0.22, t => { frame.material.opacity = 0.6 + 0.4 * Math.sin(t * Math.PI * 4); }, ease.lin);
    // la carta si dissolve in scintille mentre parte la mossa
    burst(grp.position, color, 16, 2.4);
    tween(0.2, t => { grp.scale.setScalar(1 + t * 0.3); face.material.opacity = frame.material.opacity = 1 - t; }, ease.in)
      .then(() => { root.remove(grp); face.material.dispose(); frame.material.dispose(); });
  }

  function padFlash(ch, color) {
    if (!ch.pad) return;
    const m = ch.pad.glow.material, c = new T.Color(color);
    tween(0.45, t => { m.color.copy(c).lerp(ch.pad.base, t); m.opacity = lerp(0.95, 0.35, t); }, ease.out);
  }
  function padOff(ch) {
    if (!ch.pad) return;
    const { card, glow, grp } = ch.pad;
    burst(new T.Vector3(grp.position.x, 0.1, grp.position.z), RANK_GLOW[ch.d.rank] || HOLO, 14, 2);
    tween(0.5, t => { card.material.color.setScalar(1 - 0.65 * t); card.material.opacity = 1 - 0.5 * t; glow.material.opacity = 0.35 * (1 - t); }, ease.out);
  }
  // l'ologramma colpito "sfarfalla" per un istante
  function glitch(ch) {
    const h = ch.J.hips;
    return tween(0.16, (t, raw) => { const k = raw < 1 ? 0.07 : 0; h.position.x = (Math.random() - .5) * k; h.position.z = (Math.random() - .5) * k; holo(ch, raw < 1 && Math.random() < 0.5 ? 0.6 : 0); }, ease.lin);
  }

  // ------------------------------------------------------------ aure di energia per grado (stile Super Saiyan)
  // Allievo: alone bianco · Istruttore: fiamma blu · Maestro: fiamma d'oro con fulmini · Leggenda: viola e oro, enorme
  const KI = {
    A: { c: '#eafcff', s: 0.82, o: 0.22, sparks: 0, bolts: 0, hair: false },
    I: { c: '#45b4ff', s: 0.95, o: 0.38, sparks: 1, bolts: 0, hair: true },
    M: { c: '#ffd23f', s: 1.05, o: 0.46, sparks: 1.5, bolts: 0.9, hair: true },
    L: { c: '#b57bff', c2: '#ffd23f', s: 1.22, o: 0.55, sparks: 2.5, bolts: 2.4, hair: true },
    X: { c: '#5ef0ff', c2: '#ffffff', s: 1.34, o: 0.62, sparks: 3.2, bolts: 3.4, hair: true }, // Ascesa del Tempio
  };
  // carte evolute: l'aura sale di un gradino per stadio; al terzo stadio (o oltre la Leggenda) quella dell'Ascesa
  const KI_UP = ['A', 'I', 'M', 'L', 'X'];
  const auraOf = d => (d.ev ? KI_UP[d.ev >= 3 ? 4 : Math.min(4, KI_UP.indexOf(d.rank) + d.ev)] : d.rank);
  // lingue di fuoco bianche (il colore lo dà il materiale), ripetute tre volte intorno al corpo
  function flameTex(seed) {
    const k = 'flame' + seed;
    if (!texCache[k]) {
      const t = canvasTex(128, 256, (x, w, h) => {
        for (let i = 0; i < 24; i++) {
          const fx = (i * 37 + seed * 23) % w, fw = 8 + (i * 13) % 14, fh = h * (0.45 + ((i * 29 + seed * 7) % 50) / 100);
          const gr = x.createLinearGradient(0, h, 0, h - fh);
          gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(0.55, 'rgba(255,255,255,.4)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
          x.fillStyle = gr;
          for (const dx of [-w, 0, w]) { // ripetuto ai bordi: la texture si richiude senza giunture
            x.beginPath(); x.moveTo(fx + dx - fw, h);
            x.quadraticCurveTo(fx + dx - fw * 0.4, h - fh * 0.55, fx + dx + ((i % 3) - 1) * 6, h - fh);
            x.quadraticCurveTo(fx + dx + fw * 0.4, h - fh * 0.55, fx + dx + fw, h); x.fill();
          }
        }
      });
      t.wrapS = T.RepeatWrapping; t.repeat.set(3, 1);
      texCache[k] = t;
    }
    return texCache[k];
  }
  // capelli a punte luminosi dietro il volto
  function spikeTex() {
    if (!texCache.spike) texCache.spike = canvasTex(256, 256, (x, w, h) => {
      const cx = w / 2, cy = h / 2 + 18;
      const gr = x.createRadialGradient(cx, cy, 30, cx, cy, 128); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = gr; x.beginPath();
      const n = 11;
      for (let i = 0; i <= n * 2; i++) {
        // punte più lunghe in alto, come i capelli che si drizzano
        const a = Math.PI + (i / (n * 2)) * Math.PI * 1.3 - Math.PI * 0.15;
        const up = Math.max(0, -Math.sin(a));
        const r = i % 2 ? 62 : 82 + up * 40;
        x.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      }
      x.closePath(); x.fill();
    });
    return texCache.spike;
  }
  const rv = k => new T.Vector3((Math.random() - 0.5) * k, (Math.random() - 0.3) * k, (Math.random() - 0.5) * k);
  // k = 1 piena potenza (chi agisce), meno = aura leggera. col: colore personale (ingressi), il grado resta nel cuore dell'aura.
  // Restituisce { stop() }.
  function ki(ch, rank, k, col) {
    const K = KI[rank] || KI.A;
    const full = k >= 1;
    const grp = new T.Group(); ch.g.add(grp);
    const shape = geo('ki', () => new T.LatheGeometry([[0.26, 0], [0.44, 0.25], [0.54, 0.7], [0.52, 1.2], [0.4, 1.65], [0.22, 2.0], [0.03, 2.3]].map(([r, y]) => new T.Vector2(r, y)), 24));
    const shells = [[col || K.c, 1, 1, 0.35], [col ? K.c2 || K.c : K.c2 || '#ffffff', 0.8, 0.65, -0.5]].map(([c, sc, op, spin], i) => {
      const map = flameTex(i + 1).clone(); map.needsUpdate = true; map.temp = true; // da liberare a fine scena
      const m = new T.Mesh(shape, addMat(c, { map, opacity: 0 }));
      m.scale.setScalar(sc * K.s); grp.add(m);
      return { m, op: op * K.o * k, sc: sc * K.s, spin };
    });
    let light = null, hair = null;
    if (full) { light = new T.PointLight(col || K.c, 0, 3.4); light.position.y = 1.1; grp.add(light); }
    if (full && K.hair) {
      hair = new T.Sprite(new T.SpriteMaterial({ map: spikeTex(), color: col || K.c2 || K.c, transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: 0 }));
      hair.scale.set(0.95, 0.95, 1); hair.position.y = 0.32; hair.renderOrder = 1; ch.J.neck.add(hair);
    }
    let t = 0, on = 0, want = 1;
    const u = dt => {
      t += dt; on += (want - on) * Math.min(1, dt * (want ? 5 : 7));
      shells.forEach((sh, i) => {
        sh.m.material.opacity = sh.op * on * (0.8 + Math.random() * 0.3);
        sh.m.scale.set(sh.sc * (1 + Math.sin(t * 13 + i) * 0.04), sh.sc * (0.85 + on * 0.15 + Math.sin(t * 9 + i * 2) * 0.05), sh.sc * (1 + Math.cos(t * 11 + i) * 0.04));
        sh.m.material.map.offset.x += dt * sh.spin;
      });
      if (light) light.intensity = 2.6 * on * (0.85 + Math.random() * 0.3);
      if (hair) { hair.material.opacity = 0.9 * on; hair.material.rotation = Math.sin(t * 22) * 0.04; }
      const p = ch.g.position;
      if (on > 0.5 && K.sparks && Math.random() < K.sparks * k * dt * 5) rise(new T.Vector3(p.x, 0.15, p.z), col || K.c2 || K.c, 1, 0.45 * K.s);
      if (full && on > 0.6 && K.bolts && Math.random() < K.bolts * dt) { const c = chestPos(ch); lightning(c.clone().add(rv(0.6)), c.clone().add(rv(0.9)), K.c2 ? '#fff3b0' : '#ffffff', 0.12); }
      if (!want && on < 0.02) {
        updaters.splice(updaters.indexOf(u), 1);
        ch.g.remove(grp); if (hair) ch.J.neck.remove(hair);
        shells.forEach(sh => { sh.m.material.map.dispose(); sh.m.material.dispose(); });
      }
    };
    updaters.push(u);
    // accensione: onda d'urto a terra; Maestri e Leggende fanno tremare la scena
    if (full) {
      ring(new T.Vector3(ch.g.position.x, 0.05, ch.g.position.z), col || K.c, 2.3 * K.s, 0.55, true);
      sfx('buff');
      if (rank === 'M' || rank === 'L' || rank === 'X') shake(rank === 'M' ? 0.07 : 0.12, 0.3);
      if (rank === 'L' || rank === 'X') screenFlash(K.c, 0.3);
    }
    return { stop() { want = 0; } };
  }

  // suoni e vibrazione (audio.js), se presenti
  const sfx = (n, k) => { if (window.Sound) window.Sound.play(n, k); };
  const buzz = p => { if (window.Sound) window.Sound.buzz(p); };

  // ------------------------------------------------------------ difese (più spettacolari con più DEF)
  // 0: guardia chiusa, passo di lato · 1: parata laterale, schivata bassa · 2: parata, schivata all'indietro
  // 3: deviazione col palmo con onda d'urto, salto mortale all'indietro con la scia
  const defTier = d => { const v = d.def || 0; return v >= 85 ? 3 : v >= 65 ? 2 : v >= 45 ? 1 : 0; };
  const fwd = ch => new T.Vector3(Math.cos(ch.facing), 0, -Math.sin(ch.facing));
  const lhandPos = ch => { const v = new T.Vector3(); ch.J.lf.getWorldPosition(v); return v; };
  async function block(ch, color) {
    const tier = defTier(ch.d);
    ch.idle = false;
    await toPose(ch, ['cover', 'parry', 'parry', 'deflect'][tier], 0.07, ease.out);
    const h = tier ? lhandPos(ch) : chestPos(ch).add(fwd(ch).multiplyScalar(0.25));
    burst(h, tier >= 2 ? '#ffffff' : color || '#ffb347', 4 + tier * 3, 1.5 + tier * 0.5, 0.04);
    if (tier >= 2) { sfx('shield'); ring(h, tier === 3 ? RANK_GLOW[ch.d.rank] || '#ffffff' : '#ffffff', 0.4 + tier * 0.25, 0.3); }
    if (tier === 3) {
      const p0 = ch.g.position.clone(), b = fwd(ch).multiplyScalar(-0.18);
      ring(new T.Vector3(p0.x, 0.04, p0.z), '#ffffff', 1.3, 0.35, true);
      await tween(0.16, t => { ch.g.position.copy(p0).addScaledVector(b, t); }, ease.out);
    }
  }
  // colpo intermedio di una combinazione: il bersaglio para e torna in guardia
  function parried(ch, color) {
    sfx('hit', 6); buzz(8);
    hitFx(0.15); impactStar(chestPos(ch).add(fwd(ch).multiplyScalar(0.3)), color || '#ffffff', 0.45);
    block(ch, color).then(() => toPose(ch, 'guard', 0.12)).then(() => { if (!ch.down) ch.idle = true; });
  }
  async function evade(ch) {
    const tier = defTier(ch.d), p0 = ch.g.position.clone(), f = fwd(ch);
    ch.idle = false;
    if (tier === 0) await tween(0.35, (t, raw) => { ch.g.position.z = p0.z + Math.sin(raw * Math.PI) * 0.7; ch.g.position.y = Math.sin(raw * Math.PI) * 0.1; }, ease.lin);
    else if (tier === 1) { await toPose(ch, 'duck', 0.08, ease.out); await wait(0.22); }
    else if (tier === 2) {
      await Promise.all([toPose(ch, 'sway', 0.1, ease.out), tween(0.4, (t, raw) => { const k = Math.sin(raw * Math.PI) * 0.3; ch.g.position.set(p0.x - f.x * k, 0, p0.z - f.z * k); }, ease.lin)]);
    } else {
      const col = RANK_GLOW[ch.d.rank] || HOLO, trail = () => burst(chestPos(ch), col, 1, 0.4, 0.06);
      await toPose(ch, 'tuck', 0.08);
      updaters.push(trail);
      await tween(0.5, (t, raw) => { ch.pose.hz = Math.PI * 2 * t; ch.g.position.set(p0.x - f.x * 0.9 * t, Math.sin(raw * Math.PI) * 0.85, p0.z - f.z * 0.9 * t); }, ease.io);
      updaters.splice(updaters.indexOf(trail), 1);
      ch.pose.hz = 0; ch.g.position.y = 0;
      ring(new T.Vector3(ch.g.position.x, 0.04, ch.g.position.z), col, 1.2, 0.35, true);
      await toPose(ch, 'land', 0.07, ease.out);
      await moveTo(ch, p0.x, p0.z, 0.25);
    }
    ch.g.position.copy(p0);
  }

  // ------------------------------------------------------------ reazioni del bersaglio
  async function react(ch, out, color) {
    if (!out) return;
    const pr = [];
    if (out.dmg) { sfx(out.dmg >= 45 ? 'bighit' : 'hit', out.dmg); buzz(out.dmg >= 45 ? 70 : 25); }
    if (out.dodge) sfx('dodge');
    if (out.immune) sfx('shield');
    if (out.heal) sfx('heal');
    if (out.stun) setTimeout(() => sfx('stun'), 200);
    else if (out.confuse) setTimeout(() => sfx('confuse'), 200);
    if (out.dodge) {
      pr.push(evade(ch));
      pr.push(numberPop(ch, 'SCHIVATA', '#8fe0b5', 0.3));
    }
    if (out.immune) {
      const b = new T.Mesh(geo('shield', () => new T.SphereGeometry(0.85, 20, 14)), new T.MeshBasicMaterial({ color: '#6fb3e6', transparent: true, opacity: 0.35, blending: T.AdditiveBlending, depthWrite: false }));
      b.position.set(ch.g.position.x, 0.95, ch.g.position.z); root.add(b);
      pr.push(tween(0.7, t => { b.material.opacity = 0.45 * (1 - t); b.scale.setScalar(1 + t * 0.2); }, ease.lin).then(() => root.remove(b)));
      pr.push(numberPop(ch, 'IMMUNE', '#6fb3e6', 0.3));
    }
    if (out.dmg) {
      const big = out.dmg >= 45;
      hitFx(Math.min(1, 0.35 + out.dmg / 90));
      impactStar(chestPos(ch), color || '#ffb347', big ? 1.6 : 1.05);
      impactStar(chestPos(ch), '#ffffff', big ? 0.9 : 0.6);
      if (big) ring(chestPos(ch), '#ffffff', 1.8, 0.3);
      burst(chestPos(ch), color || '#ffb347', big ? 22 : 14, big ? 4 : 3.2);
      burst(chestPos(ch), '#ffffff', 5, 2);
      shake(out.dmg > 45 ? 0.16 : 0.08, 0.22);
      glitch(ch).then(() => flashChar(ch, '#ff5a3c'));
      padFlash(ch, '#ff3b30');
      const back = -0.35;
      const dx = Math.cos(ch.facing) * back, dz = -Math.sin(ch.facing) * back;
      ch.idle = false;
      // chi subisce un attacco prova a pararlo: il colpo passa lo stesso, ma la guardia si vede
      pr.push((async () => {
        if (ch !== actor && !out.ko) await block(ch, color);
        await toPose(ch, 'hit', 0.12, ease.out);
        const q0 = ch.g.position.clone();
        await tween(0.25, t => { ch.g.position.x = q0.x + dx * Math.sin(t * Math.PI); ch.g.position.z = q0.z + dz * Math.sin(t * Math.PI); });
      })());
      pr.push(numberPop(ch, '−' + out.dmg, '#ff6a50'));
    }
    if (out.heal) { padFlash(ch, '#8fe0b5'); rise(new T.Vector3(ch.g.position.x, 0.2, ch.g.position.z), '#8fe0b5', 16, 0.5); pr.push(numberPop(ch, '+' + out.heal, '#8fe0b5')); }
    if (out.stun) { pr.push(orbit(ch, '⭐', 3, 0.3, 1.1)); pr.push(wait(0.25).then(() => pop(headPos(ch).add(new T.Vector3(0, 1.05, 0)), textTex(out.para ? 'PARALISI' : 'STORDITO', '#ffd24a'), 0.3, 1.1, 0.15))); }
    if (out.confuse) { pr.push(orbit(ch, '❓', 3, 0.32, 1.1)); if (!out.stun) pr.push(wait(0.25).then(() => pop(headPos(ch).add(new T.Vector3(0, 1.05, 0)), textTex('CONFUSIONE', '#d4bdf5'), 0.3, 1.1, 0.15))); }
    if (out.buff) pr.push(pop(headPos(ch).add(new T.Vector3(0, 0.8, 0)), textTex(out.buff, '#8fe0b5'), 0.32, 1.1, 0.2));
    if (out.ko) {
      await wait(0.4);
      sfx('ko'); buzz([90, 50, 160]);
      hitFx(1);
      ch.idle = false; ch.down = true;
      pop(headPos(ch).add(new T.Vector3(0, 0.5, 0)), textTex('K.O.', '#ff6a50'), 0.6, 1.2, 0.3);
      await toPose(ch, 'ko', 0.45, ease.in);
      padOff(ch);
      if (ch.ki) ch.ki.stop();
      shake(0.1, 0.15);
      burst(new T.Vector3(ch.g.position.x, 0.1, ch.g.position.z), '#b8a88d', 12, 2);
      await Promise.all(pr);
      return;
    }
    await Promise.all(pr);
    if (out.stun || out.confuse) { await toPose(ch, 'dizzy', 0.25); ch.idle = true; }
    else { await toPose(ch, 'guard', 0.25); ch.idle = true; }
  }

  // ------------------------------------------------------------ coreografie
  // colpi delle combinazioni: [posa di carica, posa del colpo, durata carica, durata colpo]
  const STRIKE = {
    jab: ['guard', 'jab', 0.06, 0.07], cross: ['punchWind', 'punch', 0.1, 0.08], hook: ['hookWind', 'hook', 0.12, 0.09],
    upper: ['upperWind', 'upper', 0.12, 0.1], elbow: ['punchWind', 'elbow', 0.1, 0.08], knee: ['guard', 'knee', 0.08, 0.09],
    kick: ['kickWind', 'kick', 0.14, 0.09], lowKick: ['guard', 'lowKick', 0.08, 0.09], highKick: ['kickWind', 'highKick', 0.14, 0.1],
    palm: ['palmWind', 'palm', 0.14, 0.08],
  };
  // sequenze per tipo di attacco: l'ultimo colpo è quello che va a segno, i gradi alti ne concatenano di più
  const COMBOS = {
    punch: [['cross'], ['jab', 'cross'], ['jab', 'jab', 'cross'], ['jab', 'cross', 'hook'], ['cross', 'hook', 'upper'], ['jab', 'elbow', 'upper'], ['jab', 'cross', 'hook', 'upper']],
    kick: [['kick'], ['jab', 'kick'], ['lowKick', 'highKick'], ['knee', 'kick'], ['flyKick'], ['jab', 'cross', 'highKick'], ['lowKick', 'jab', 'flyKick']],
    palm: [['palm'], ['jab', 'palm'], ['elbow', 'palm'], ['knee', 'elbow', 'palm']],
    spin: [['spin'], ['jab', 'spin'], ['lowKick', 'spin'], ['sweep', 'spin']],
    charge: [['charge'], ['charge', 'knee'], ['charge', 'elbow', 'upper']],
  };
  const COMBO_LEN = { A: 2, I: 3, M: 3, L: 4, X: 4 };
  const windOf = s => (STRIKE[s] ? STRIKE[s][0] : s === 'sweep' || s === 'flyKick' ? 'crouch' : 'kickWind');

  async function strike(A, s, dir, stop, M) {
    const f0 = A.facing;
    if (s === 'charge') {
      await toPose(A, 'run1', 0.12);
      const run = moveTo(A, stop.x, stop.z, 0.42, ease.in);
      const legs = (async () => { for (let i = 0; i < 3; i++) { await toPose(A, 'run2', 0.07, ease.lin); await toPose(A, 'run1', 0.07, ease.lin); } })();
      const trail = () => burst(new T.Vector3(A.g.position.x, 0.4, A.g.position.z), M.c, 1, 0.8, 0.07);
      updaters.push(trail);
      await Promise.all([run, legs]);
      updaters.splice(updaters.indexOf(trail), 1);
      await toPose(A, 'shoulder', 0.08, ease.out);
    } else if (s === 'spin' || s === 'sweep') {
      await toPose(A, windOf(s), 0.1);
      sfx('whoosh');
      await Promise.all([tween(0.28, t => { A.g.rotation.y = f0 + t * Math.PI * 2; }, ease.in), toPose(A, s === 'spin' ? 'kick' : 'sweep', 0.28, ease.in)]);
      A.g.rotation.y = f0;
    } else if (s === 'flyKick') {
      await toPose(A, 'crouch', 0.1);
      sfx('whoosh');
      const p0 = A.g.position.clone();
      await Promise.all([toPose(A, 'flyKick', 0.16, ease.out), tween(0.3, t => { A.g.position.set(p0.x + dir.x * 0.3 * t, Math.sin(t * Math.PI * 0.6) * 0.55, p0.z + dir.z * 0.3 * t); }, ease.out)]);
    } else {
      const [w, h, dw, dh] = STRIKE[s];
      await toPose(A, w, dw);
      sfx('whoosh');
      if (s === 'upper') tween(0.25, (t, raw) => { A.g.position.y = Math.sin(raw * Math.PI) * 0.16; }, ease.lin);
      await toPose(A, h, dh, ease.out);
    }
  }

  async function melee(A, tg, kind, spec, M) {
    const tp = tg.ch.g.position;
    face(A, tp.x, tp.z);
    const home = A.g.position.clone();
    const opts = COMBOS[kind].filter(c => c.length <= (COMBO_LEN[auraOf(A.d)] || 2));
    const combo = opts[Math.floor(Math.random() * opts.length)];
    // si ferma davanti al bersaglio, un po' più lontano se ci sono calci
    const legs = combo.some(s => /ick|spin|sweep/.test(s));
    const dir = new T.Vector3(tp.x - home.x, 0, tp.z - home.z); const dist = dir.length(); dir.normalize();
    const stop = new T.Vector3().copy(home).addScaledVector(dir, dist - (legs ? 1.05 : 0.85));
    A.idle = false;
    sfx('whoosh');
    if (combo[0] !== 'charge') await Promise.all([moveTo(A, stop.x, stop.z, 0.32, ease.io, 0.18), toPose(A, windOf(combo[0]), 0.32)]);
    for (let i = 0; i < combo.length; i++) {
      await strike(A, combo[i], dir, stop, M);
      if (i < combo.length - 1) { parried(tg.ch, M.c); burst(chestPos(tg.ch), M.c, 4, 1.6, 0.04); }
    }
    return { home };
  }

  // ------------------------------------------------------------ tecnica di coppia (stile Inazuma Eleven)
  // I due saltano girandosi intorno, uniscono l'energia in una sfera sopra le teste e la scagliano insieme.
  async function duoScene(A, B, tgs, M, spec, focus) {
    B.ki = ki(B, auraOf(spec.partner), 1);
    const both = f => Promise.all([f(A), f(B)]);
    const homes = [A, B].map(c => c.g.position.clone());
    const cx = (homes[0].x + homes[1].x) / 2, cz = homes[0].z;
    A.idle = B.idle = false;
    // la camera si allarga: la sfera nasce sopra le teste
    const cam0 = camBase.clone(), look0 = camLook.clone();
    await Promise.all([camTo(cam0.clone().add(new T.Vector3(0, 0.7, 1.9)), look0.clone().add(new T.Vector3(0, 0.75, 0)), 0.3), both(c => toPose(c, 'shoutWind', 0.25))]);
    // spirale verso l'alto, con la scia del colore della tecnica
    sfx('whoosh');
    const trail = () => [A, B].forEach(c => burst(chestPos(c), M.c, 1, 0.6, 0.06));
    updaters.push(trail);
    const r0 = Math.abs(homes[1].x - homes[0].x) / 2, f = [A.facing, B.facing];
    await Promise.all([both(c => toPose(c, 'flex', 0.5)), tween(0.85, t => {
      [A, B].forEach((c, i) => {
        const a = (i ? 0 : Math.PI) + t * Math.PI * 3, r = lerp(r0, 0.7, t);
        c.g.position.set(cx + Math.cos(a) * r, t * 1.5, cz + Math.sin(a) * r * 0.6);
        c.g.rotation.y = f[i] + t * Math.PI * 6;
      });
    }, ease.io)]);
    updaters.splice(updaters.indexOf(trail), 1);
    [A, B].forEach((c, i) => { c.g.position.set(cx + (i ? 0.7 : -0.7), 1.5, cz); stage(c, cx, cz, 0.5); });
    // la sfera cresce tra i due, con i fulmini che partono dalle mani
    await both(c => toPose(c, 'castWind', 0.2));
    const core = new T.Mesh(geo('orb', () => new T.SphereGeometry(0.16, 16, 12)), new T.MeshBasicMaterial({ color: M.c, transparent: true, opacity: 0.9, blending: T.AdditiveBlending }));
    const icon = sprite(emojiTex(M.e), 0.2);
    const ball = new T.Group(); ball.add(core, icon); ball.position.set(cx, 3, cz); root.add(ball);
    sfx('magic');
    for (let k = 0; k < 4; k++) { lightning(handPos(A), ball.position.clone(), M.c, 0.18); lightning(handPos(B), ball.position.clone(), '#ffffff', 0.18); await wait(0.07); }
    await tween(0.4, t => { core.scale.setScalar(1 + t * 4.5); icon.scale.setScalar(0.2 + t * 1.2); }, ease.back);
    screenFlash(M.c, 0.4); buzz([40, 30, 80]);
    await both(c => toPose(c, 'cast', 0.12, ease.out));
    const foes = tgs.filter(t => !t.ally);
    // verso i bersagli; le tecniche di squadra scendono sul tatami
    const to = foes.length ? new T.Vector3(focus.x, 0.9, focus.z) : new T.Vector3(cx, 0.1, cz);
    const from = ball.position.clone();
    sfx('whoosh');
    await tween(0.34, t => { ball.position.lerpVectors(from, to, t); burst(ball.position, M.c, 2, 1.2, 0.09); }, ease.in);
    root.remove(ball);
    [1.6, 3, 4.6].forEach((s, k) => ring(to, k === 1 ? '#ffffff' : M.c, s, 0.5 + k * 0.1, !foes.length));
    burst(to, M.c, 40, 5, 0.1); burst(to, '#ffffff', 16, 3.5, 0.07);
    for (let k = 0; k < 6; k++) pop(to.clone().add(new T.Vector3((Math.random() - 0.5) * 2.4, Math.random() * 1.3, (Math.random() - 0.5) * 1.2)), emojiTex(M.e), 0.5, 0.8, 0.4);
    screenFlash(foes.length ? '#ffffff' : M.c, 0.75); shake(0.24, 0.45);
    sfx('bighit'); buzz([90, 40, 140]);
    // atterrano mentre il colpo arriva
    const fall = both(c => {
      const i = c === A ? 0 : 1, p0 = c.g.position.clone();
      return Promise.all([toPose(c, 'guard', 0.3), tween(0.32, t => { c.g.position.lerpVectors(p0, homes[i], t); }, ease.in)]);
    });
    await Promise.all([fall, ...tgs.map(t => react(t.ch, t.out, M.c))]);
    if (spec.self && (spec.self.heal || spec.self.buff)) await react(A, spec.self);
    if (spec.partner.out) await react(B, spec.partner.out, M.c);
    await Promise.all([camTo(cam0, look0, 0.3), both(c => stage(c, focus.x, focus.z, 0.6, 0.2))]);
    A.idle = B.idle = true;
  }

  // ------------------------------------------------------------ fusione (stile Dragon Ball)
  // Pose di chi sta a sinistra (l'altro le fa a specchio): braccia verso l'esterno, braccia verso il compagno, indici uniti.
  const FUSE_POSE = {
    out: { hy: -0.1, lsx: -1.45, le: 0, rsx: -0.75, rs: 1.25, re: 0.9, lh: 0.25, lk: -0.45, rh: -0.15, rk: -0.3 },
    in: { hy: -0.1, rsx: 1.45, re: 0, lsx: 0.75, ls: 1.25, le: 0.9, lh: 0.9, lk: -1.35, rh: -0.15, rk: -0.3 },
    touch: { hy: -0.12, rsx: 1.56, re: 0, lsx: -2.2, le: 0.15, lh: 1.05, lk: -1.5, rh: -0.1, rk: -0.2 },
  };
  const fusePose = (k, mirrored) => {
    const p = Object.assign({}, POSE0, FUSE_POSE[k]);
    return mirrored ? Object.assign({}, p, { ls: p.rs, rs: p.ls, lsx: -p.rsx, rsx: -p.lsx, le: p.re, re: p.le, lh: p.rh, rh: p.lh, lk: p.rk, rk: p.lk }) : p;
  };
  // l'indice teso sulla mano; restituisce la punta
  function indexFinger(hand, color) {
    const f = new T.Mesh(new T.CylinderGeometry(0.017, 0.023, 0.15, 10), new T.MeshStandardMaterial({ color, roughness: 0.55 }));
    f.position.y = -0.13; f.castShadow = true; hand.add(f);
    const tip = new T.Object3D(); tip.position.y = -0.21; hand.add(tip);
    return tip;
  }
  function camTo(pos, look, dur) {
    const p0 = camBase.clone(), l0 = camLook.clone();
    return tween(dur, t => {
      camBase = p0.clone().lerp(pos, t); camLook = l0.clone().lerp(look, t);
      camera.position.copy(camBase); camera.lookAt(camLook);
    }, ease.io);
  }
  async function fusionScene(A, B, spec, all) {
    const both = f => Promise.all([f(A, false), f(B, true)]);
    const say = (c, text) => pop(headPos(c).add(new T.Vector3(0, 0.75, 0)), textTex(text, '#ffd24a'), 0.42, 0.9, 0.15);
    const words = text => { sfx('whoosh'); buzz(20); say(A, text); say(B, text); };
    subEl.textContent = `${A.d.name} + ${B.d.name}`;
    A.idle = B.idle = false;
    padOff(A); padOff(B);
    [A, B].forEach(c => { c.g.rotation.order = 'YXZ'; face(c, camBase.x, camBase.z); });
    const tipA = indexFinger(A.J.rf, faceTex(A.d.card).skin), tipB = indexFinger(B.J.lf, faceTex(B.d.card).skin);
    // tre passi verso il centro, con le braccia verso l'esterno
    words('FU...');
    await both((c, m) => toPose(c, fusePose('out', m), 0.3));
    for (const x of [1.3, 1.15, 1]) await both((c, m) => moveTo(c, m ? x : -x, c.g.position.z, 0.2, ease.io, 0.1));
    // le braccia passano dall'altra parte
    words('SIO...');
    await both((c, m) => toPose(c, fusePose('in', m), 0.32));
    await both((c, m) => toPose(c, fusePose('out', m), 0.28));
    // e si piegano uno verso l'altro: la telecamera va sugli indici
    words('NE!');
    await both((c, m) => Promise.all([toPose(c, fusePose('touch', m), 0.26, ease.out), tween(0.26, t => { c.g.rotation.x = (m ? 1 : -1) * 0.16 * t; })]));
    root.updateMatrixWorld(true);
    const a = new T.Vector3(), b = new T.Vector3();
    tipA.getWorldPosition(a); tipB.getWorldPosition(b);
    const gap = (b.x - a.x) / 2, mid = a.clone().add(b).multiplyScalar(0.5);
    const near = new T.Vector3(mid.x, mid.y + 0.12, mid.z + 2);
    await camTo(near, mid, 0.5);
    const x0 = [A.g.position.x, B.g.position.x];
    await tween(0.3, t => { A.g.position.x = x0[0] + gap * t; B.g.position.x = x0[1] - gap * t; }, ease.in);
    // contatto: scintilla che cresce fino a coprire lo schermo
    sfx('event'); buzz([60, 40, 120]);
    burst(mid, '#ffffff', 30, 2.4, 0.04); ring(mid, '#ffd24a', 1.2, 0.5);
    shake(0.05, 0.6);
    const star = new T.Mesh(geo('orb', () => new T.SphereGeometry(0.16, 16, 12)), new T.MeshBasicMaterial({ color: '#fff3b0', transparent: true, blending: T.AdditiveBlending }));
    star.position.copy(mid); root.add(star);
    flashEl.style.background = '#ffffff';
    await tween(0.65, t => { star.scale.setScalar(0.1 + t * t * 7); flashEl.style.opacity = String(t * t); if (Math.random() < 0.5) lightning(mid, mid.clone().add(rv(1.6)), '#fff3b0', 0.1); }, ease.in);
    // dietro il lampo i due diventano uno
    root.remove(star); A.g.visible = false; B.g.visible = false;
    const C = fighter(spec.fusion);
    equip(C, spec.fusion.weapon);
    C.g.position.set(0, 0, A.g.position.z); root.add(C.g); all.push(C);
    face(C, camBase.x, camBase.z);
    C.pose = pose('power'); C.apply();
    C.ki = ki(C, auraOf(spec.fusion), 1); ki(C, 'X', 0.6);
    camBase = new T.Vector3(0, 1.5, 3.6); camLook = new T.Vector3(0, 1.15, 0.2);
    camera.position.copy(camBase); camera.lookAt(camLook);
    subEl.textContent = 'FUSIONE!';
    titleEl.textContent = spec.fusion.name;
    overlay.classList.remove('show'); void overlay.offsetWidth; overlay.classList.add('show');
    await tween(0.45, t => { flashEl.style.opacity = String(1 - t); }, ease.out);
    sfx('bighit'); buzz([90, 40, 160]); shake(0.2, 0.5);
    const g0 = new T.Vector3(0, 0.05, C.g.position.z);
    [2, 3.4, 5].forEach((s, k) => ring(g0, k === 1 ? '#ffffff' : '#ffd24a', s, 0.5 + k * 0.15, true));
    burst(chestPos(C), '#ffd24a', 40, 4.5, 0.09);
    for (let k = 0; k < 5; k++) { const c = chestPos(C); lightning(c, c.clone().add(rv(2.4)), '#fff3b0', 0.3); await wait(0.07); }
    await toPose(C, 'flex', 0.3, ease.back);
    await Promise.all([camTo(new T.Vector3(0, 1.9, 4.8), new T.Vector3(0, 1.1, 0.2), 1.1), toPose(C, 'guard', 0.8)]);
    C.idle = true;
    await wait(0.4);
    return finish();
  }

  // preparazione della scena: palestra, pulizia dei resti della scena precedente
  function open(spec) {
    overlay.hidden = false;
    document.body.classList.add('arena-open');
    ctrlEl.innerHTML = spec.controls || '';
    flashEl.style.opacity = '0';
    resize();
    const sc = sceneTex(spec.terrain);
    back.material.map = sc.bg; ground.material.map = sc.floor;
    // i pavimenti chiari sotto le luci calde dell'arena sarebbero accecanti
    ground.material.color.setScalar(sc.dim);
    while (root.children.length) root.remove(root.children[0]);
    tweens.length = 0; parts.length = 0; updaters.length = 0;
    skipping = false;
  }
  // squadra in primo piano e squadra sullo sfondo
  function rows(near, far) {
    const row = (list, cx, z, deep) => list.forEach((c, i) => {
      const n = list.length;
      const s = n === 1 ? 0 : i / (n - 1) - 0.5;
      c.g.position.set(cx + s * (z > 0 ? 1.3 : 1.6), 0, z + deep * Math.abs(s) * 0.6 + (n > 3 && i % 2 ? -deep * 0.35 : 0));
    });
    // in primo piano si sta più stretti: in due o tre restano dentro lo schermo del telefono
    row(near, near.length > 1 ? -0.1 : -0.55, 1.3, -0.4);
    row(far, far.length > 1 ? 0.45 : 0.55, -1.5, -1);
  }

  // ------------------------------------------------------------ ingressi in campo (stile wrestling)
  // A inizio sfida ogni lottatore entra a modo suo, si mette in posa e accende l'aura:
  // colore e simbolo personali, potenza secondo il grado (le Leggende scendono dal cielo in una colonna di luce).
  const ENTRANCES = ['pyro', 'chair', 'table', 'glass', 'smoke', 'flip', 'drop'];
  const POSES = ['flex', 'win', 'bow', 'crane', 'roar', 'point', 'power', 'meditate'];
  const POSE_OF = { samuele: 'frame' };
  const hash = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };

  // sedia pieghevole e tavolo (col piano già diviso in due metà, per spaccarsi bene)
  function prop(kind, x, z, rot) {
    const g = new T.Group(), metal = toon('#9aa3ad'), dark = toon('#3a3f47'), wood = toon('#8a5a2b');
    const box = (k, sx, sy, sz, m, px, py, pz, rz) => { const b = new T.Mesh(geo(k, () => new T.BoxGeometry(sx, sy, sz)), m); b.position.set(px, py, pz); b.rotation.z = rz || 0; b.castShadow = true; g.add(b); };
    const legs = (k, h, lx, lz) => [[lx, lz], [lx, -lz], [-lx, lz], [-lx, -lz]].forEach(([a, b]) => box(k, 0.035, h, 0.035, metal, a, h / 2, b));
    if (kind === 'chair') { box('chSeat', 0.42, 0.04, 0.42, dark, 0, 0.46, 0); box('chBack', 0.04, 0.42, 0.42, dark, -0.21, 0.72, 0, 0.12); legs('chLeg', 0.46, 0.18, 0.18); }
    else { [1, -1].forEach(sd => box('tbTop', 0.55, 0.06, 0.6, wood, sd * 0.28, 0.62, 0)); legs('tbLeg', 0.6, 0.48, 0.24); }
    g.position.set(x, 0, z); g.rotation.y = rot || 0; root.add(g);
    return g;
  }
  // il prop va in pezzi: ogni parte vola via girando e rimbalza sul tatami
  function smash(g, power) {
    g.updateMatrixWorld(true);
    const c = g.position.clone().setY(0.5);
    [...g.children].forEach(m => {
      const wp = new T.Vector3(), wq = new T.Quaternion();
      m.getWorldPosition(wp); m.getWorldQuaternion(wq);
      g.remove(m); root.add(m); m.position.copy(wp); m.quaternion.copy(wq);
      m.material = m.material.clone(); m.material.transparent = true;
      const v = wp.clone().sub(c).setY(0).normalize().multiplyScalar(1.5 + Math.random() * 2.5 * power);
      v.y = 2 + Math.random() * 3 * power;
      parts.push({ obj: m, v, life: 0, max: 1.5, g: 9, spin: 6 + Math.random() * 8, floor: 0.03 });
    });
    root.remove(g);
    burst(c, '#d8c8a8', 16, 3, 0.05);
  }
  // getto di scintille verso l'alto (fuochi da palco)
  function fountain(x, z, color, n, up) {
    for (let i = 0; i < n; i++) {
      const m = new T.Mesh(geo('oct', () => new T.OctahedronGeometry(1, 0)), new T.MeshBasicMaterial({ color: Math.random() < 0.3 ? '#ffffff' : color, transparent: true, blending: T.AdditiveBlending, depthWrite: false }));
      m.scale.setScalar(0.03 + Math.random() * 0.05); m.position.set(x, 0.05, z); root.add(m);
      parts.push({ obj: m, v: new T.Vector3((Math.random() - 0.5) * 0.8, up * (0.7 + Math.random() * 0.5), (Math.random() - 0.5) * 0.8), life: 0, max: 0.7 + Math.random() * 0.4, g: 5, spin: 6 });
    }
  }
  function smoke(x, z, n) {
    for (let i = 0; i < n; i++) {
      const m = new T.Mesh(geo('puff', () => new T.SphereGeometry(1, 10, 8)), new T.MeshBasicMaterial({ color: '#9a948c', transparent: true, depthWrite: false }));
      m.scale.setScalar(0.2 + Math.random() * 0.25);
      m.position.set(x + (Math.random() - 0.5) * 1.2, 0.1 + Math.random() * 0.8, z + (Math.random() - 0.5) * 0.8); root.add(m);
      parts.push({ obj: m, v: new T.Vector3((Math.random() - 0.5) * 0.6, 0.3 + Math.random() * 0.4, (Math.random() - 0.5) * 0.4), life: 0, max: 1.1 + Math.random() * 0.5, o: 0.4, grow: 0.3 });
    }
  }
  // schegge di vetro che volano verso il pubblico
  function shards(pos, n) {
    for (let i = 0; i < n; i++) {
      const m = new T.Mesh(geo('shard', () => new T.TetrahedronGeometry(1, 0)), new T.MeshBasicMaterial({ color: '#d8f4ff', transparent: true, blending: T.AdditiveBlending, depthWrite: false }));
      m.scale.set(0.04 + Math.random() * 0.08, 0.02 + Math.random() * 0.03, 0.04 + Math.random() * 0.08); m.position.copy(pos); root.add(m);
      parts.push({ obj: m, v: rv(7).add(new T.Vector3(0, 1.5, 2.5)), life: 0, max: 1.2, g: 7, spin: 10, floor: 0.02 });
    }
  }
  function spotlight(x, z, color, dur) {
    const cone = new T.Mesh(geo('spot', () => new T.CylinderGeometry(0.06, 0.75, 6, 24, 1, true)), addMat(color, { map: holoTex(), opacity: 0 }));
    const pool = new T.Mesh(geo('pool', () => new T.CircleGeometry(0.75, 32)), addMat(color, { opacity: 0 }));
    cone.position.set(x, 3, z); pool.rotation.x = -Math.PI / 2; pool.position.set(x, 0.02, z); root.add(cone, pool);
    return tween(dur, (t, raw) => { const k = Math.min(1, raw * 6, (1 - raw) * 4); cone.material.opacity = 0.22 * k; pool.material.opacity = 0.3 * k; }, ease.lin)
      .then(() => { root.remove(cone, pool); cone.material.dispose(); pool.material.dispose(); });
  }
  // colonna di luce fino al cielo (Leggende e Ascesa)
  function pillar(p, col) {
    const b = new T.Mesh(geo('beam', () => new T.CylinderGeometry(0.36, 0.44, 2.3, 24, 1, true)), addMat(col, { map: holoTex(), opacity: 0 }));
    b.position.set(p.x, 4.6, p.z); b.scale.set(1.3, 4, 1.3); root.add(b);
    tween(1.2, (t, raw) => { b.material.opacity = 0.42 * Math.sin(raw * Math.PI); b.scale.x = b.scale.z = 1.3 + raw * 0.6; }, ease.lin).then(() => { root.remove(b); b.material.dispose(); });
  }
  // sassi che si staccano dal tatami e salgono, sollevati dall'energia
  function debris(p, n) {
    for (let i = 0; i < n; i++) {
      const m = new T.Mesh(geo('rock', () => new T.DodecahedronGeometry(1, 0)), new T.MeshLambertMaterial({ color: '#6b5a48', transparent: true }));
      const a = Math.random() * Math.PI * 2, r = 0.6 + Math.random() * 0.9;
      m.scale.setScalar(0.03 + Math.random() * 0.06); m.position.set(p.x + Math.cos(a) * r, 0.03, p.z + Math.sin(a) * r * 0.6); root.add(m);
      parts.push({ obj: m, v: new T.Vector3(0, 0.5 + Math.random() * 0.9, 0), life: 0, max: 1.6, spin: 1.5 });
    }
  }
  async function runTo(ch, x, z, dur) {
    face(ch, x, z);
    let on = true;
    const legs = (async () => { while (on) { await toPose(ch, 'run2', 0.09, ease.lin); if (on) await toPose(ch, 'run1', 0.09, ease.lin); } })();
    await moveTo(ch, x, z, dur, ease.lin);
    on = false; await legs;
  }
  // atterraggio pesante: onde a terra, polvere, scossa
  function landing(p, col, k) {
    sfx(k > 1 ? 'bighit' : 'hit', 30); buzz(k > 1 ? [60, 30, 90] : 30); shake(0.08 * k, 0.3);
    [1.4, 2.6].forEach((s, i) => ring(new T.Vector3(p.x, 0.04, p.z), i ? '#ffffff' : col, s * k, 0.5, true));
    burst(new T.Vector3(p.x, 0.15, p.z), '#b8a88d', 12 * k, 3, 0.06);
  }

  async function enter(ch, how, col) {
    const p = ch.g.position.clone(), f = ch.facing, side = p.x < 0 ? -1 : 1;
    const from = new T.Vector3(p.x + side * 4.5, 0, p.z + 0.4);
    ch.g.visible = true; ch.idle = false;
    if (how === 'drop' || how === 'table') {
      // discesa dal cielo con capriole; il tavolo sotto si spezza in due
      const tb = how === 'table' ? prop('table', p.x, p.z, f) : null;
      ch.pose = pose('tuck'); ch.poseId = (ch.poseId || 0) + 1; ch.apply();
      ch.g.position.set(p.x, 7, p.z);
      sfx('whoosh');
      const trail = () => burst(chestPos(ch), col, 1, 0.5, 0.07);
      updaters.push(trail);
      await tween(0.55, t => { ch.g.position.y = 7 * (1 - t); ch.pose.hz = -t * Math.PI * 4; }, ease.in);
      updaters.splice(updaters.indexOf(trail), 1);
      ch.pose.hz = 0; ch.g.position.y = 0;
      if (tb) { smash(tb, 1.4); sfx('crash'); }
      landing(p, col, 2);
      await toPose(ch, 'land', 0.06, ease.out);
      await wait(0.35);
    } else if (how === 'chair') {
      // corre, salta sulla sedia e la sfonda
      const c = prop('chair', p.x, p.z, f + Math.PI / 2);
      ch.g.position.copy(from); await runTo(ch, p.x + side * 1.1, p.z, 0.5);
      await toPose(ch, 'crouch', 0.08);
      sfx('whoosh');
      await Promise.all([toPose(ch, 'stomp', 0.25), moveTo(ch, p.x, p.z, 0.4, ease.out, 0.95)]);
      smash(c, 1); sfx('crash');
      landing(p, col, 1.5);
      await toPose(ch, 'land', 0.06, ease.out);
      await wait(0.2);
    } else if (how === 'flip') {
      ch.g.position.copy(from); await runTo(ch, p.x + side * 1.4, p.z, 0.45);
      await toPose(ch, 'tuck', 0.08);
      const s0 = ch.g.position.clone();
      await tween(0.5, (t, raw) => { ch.g.position.set(lerp(s0.x, p.x, t), Math.sin(raw * Math.PI) * 1.1, lerp(s0.z, p.z, t)); ch.pose.hz = -t * Math.PI * 2; }, ease.io);
      ch.pose.hz = 0; ch.g.position.y = 0;
      landing(p, col, 1);
      await toPose(ch, 'land', 0.06, ease.out);
      await wait(0.15);
    } else if (how === 'smoke') {
      // nuvola di fumo sotto l'occhio di bue, ne esce camminando
      smoke(p.x, p.z, 26); sfx('pyro'); spotlight(p.x, p.z, '#fff4dc', 2);
      ch.g.visible = false;
      await wait(0.35);
      ch.g.visible = true; ch.g.position.set(p.x, 0, p.z - 0.7);
      await runTo(ch, p.x, p.z, 0.55);
    } else {
      // corsa dal lato: tra due colonne di fuochi, o sfondando una vetrata
      if (how === 'glass') { screenFlash('#ffffff', 0.9); sfx('glass'); buzz(40); shards(new T.Vector3(from.x * 0.5 + p.x * 0.5, 1.4, p.z - 0.4), 40); }
      if (how === 'pyro') {
        sfx('pyro');
        (async () => { for (let k = 0; k < 8; k++) { fountain(p.x - 0.8, p.z - 0.3, col, 8, 5); fountain(p.x + 0.8, p.z - 0.3, col, 8, 5); if (k === 4) sfx('pyro'); await wait(0.09); } })();
      }
      ch.g.position.copy(from); await runTo(ch, p.x, p.z, 0.6);
    }
    ch.g.position.copy(p); ch.g.rotation.y = ch.facing = f;
  }

  // la posa: l'aura si accende con il colore e il simbolo del personaggio, più grande e rumorosa con il grado
  async function posa(ch, col) {
    const d = ch.d, r = auraOf(d), lv = KI_UP.indexOf(r), K = KI[r], p = ch.g.position;
    await toPose(ch, POSE_OF[d.card] || POSES[(hash(d.card) >>> 3) % POSES.length], 0.28, ease.back);
    ch.ki = ki(ch, r, 1, col);
    for (let i = 0; i <= lv; i++) ring(new T.Vector3(p.x, 0.04, p.z), i % 2 ? K.c : col, 1.5 + i * 0.9, 0.5 + i * 0.12, true);
    if (d.sig) for (let i = 0; i < 3 + lv * 2; i++) {
      const a = Math.random() * Math.PI * 2, rr = 0.45 + Math.random() * 0.35;
      pop(new T.Vector3(p.x + Math.cos(a) * rr, 0.2 + Math.random() * 1.4, p.z + Math.sin(a) * rr), emojiTex(d.sig), 0.2 + lv * 0.04, 1.1, 0.9);
    }
    if (lv >= 2) (async () => { for (let k = 0; k < lv * 2; k++) { lightning(new T.Vector3(p.x + (Math.random() - 0.5) * 1.4, 4.5, p.z + (Math.random() - 0.5)), new T.Vector3(p.x + (Math.random() - 0.5) * 0.8, 0.05, p.z + (Math.random() - 0.5) * 0.6), k % 2 ? '#ffffff' : col, 0.3); await wait(0.06); } })();
    if (lv >= 3) { pillar(p, col); debris(p, 10 + lv * 4); screenFlash(col, 0.35); }
    shake(0.03 + lv * 0.04, 0.3 + lv * 0.1);
    await wait(0.75 + lv * 0.1);
  }

  async function introScene(spec) {
    open(spec);
    speed = spec.speed || 1;
    subEl.textContent = ''; titleEl.textContent = '';
    const v = spec.viewer >= 0 ? spec.viewer : 0;
    const all = spec.fighters.map(d => { const ch = fighter(d); equip(ch, d.weapon); ch.g.visible = false; root.add(ch.g); return ch; });
    const near = all.filter(c => c.d.owner === v), far = all.filter(c => c.d.owner !== v);
    rows(near, far);
    const mid = list => list.reduce((a, c) => a.add(c.g.position), new T.Vector3()).multiplyScalar(1 / Math.max(1, list.length));
    // in guardia verso gli avversari, di tre quarti verso il pubblico
    const turn = (c, dur) => { const m = mid(near.includes(c) ? far : near); return stage(c, m.x, m.z, near.includes(c) ? 0.6 : 0.3, dur); };
    all.forEach(c => turn(c));
    all.forEach((c, i) => cardPad(c, 0.62, i * 0.003));
    updaters.push(dt => all.forEach(c => { c.t += dt; c.apply(); }));
    running = true; clock.getDelta(); loop();
    const cam0 = camBase.clone(), look0 = camLook.clone();
    const slam = () => { overlay.classList.remove('show'); void overlay.offsetWidth; overlay.classList.add('show'); };
    // gli sfidanti entrano per primi, la squadra di chi tiene il telefono per ultima
    let prev = null;
    for (const ch of far.concat(near)) {
      const d = ch.d, p = ch.g.position, col = (LOOK[d.card] || [0, '#e8631c'])[1], r = auraOf(d);
      // chi ha già fatto il suo ingresso resta acceso, ma piano
      if (prev) { prev.ki.stop(); prev.ki = ki(prev, auraOf(prev.d), 0.35, (LOOK[prev.d.card] || [0, null])[1]); }
      const dist = 3 + (1 - narrowK) * 1.6;
      await camTo(new T.Vector3(p.x * 0.7, 1.55, p.z + dist), new T.Vector3(p.x, 1.05, p.z), 0.35);
      subEl.textContent = d.title || ''; titleEl.textContent = d.name; slam();
      await enter(ch, r === 'L' || r === 'X' ? 'drop' : ENTRANCES[hash(d.card) % ENTRANCES.length], col);
      padFlash(ch, col);
      stage(ch, camBase.x, camBase.z, 0, 0.15); // la posa si fa guardando il pubblico
      await posa(ch, col);
      prev = ch;
    }
    subEl.textContent = ''; titleEl.textContent = 'COMBATTETE!'; slam();
    sfx('event');
    all.forEach(c => { toPose(c, 'guard', 0.4); turn(c, 0.4); });
    await camTo(cam0, look0, 0.6);
    screenFlash('#ffffff', 0.5);
    await wait(0.8);
  }
  async function intro(spec) {
    if (!init()) return;
    try { await introScene(spec); } catch (e) { console.error(e); }
    return finish();
  }

  // se una scena va storta si chiude comunque, e l'errore resta visibile in console
  async function play(spec) {
    try { return await playScene(spec); } catch (e) { console.error(e); return finish(); }
  }

  async function playScene(spec) {
    if (!init()) return;
    const M = MOVES[spec.move] || MOVES['Attacco'];
    let kind = M.anim;
    // con un'arma in mano l'attacco base è un affondo o un fendente girato
    if (kind === 'basic') kind = spec.attacker.weapon ? ['punch', 'spin', 'punch'][Math.floor(Math.random() * 3)] : ['punch', 'kick', 'palm', 'punch', 'spin'][Math.floor(Math.random() * 5)];

    open(spec);
    subEl.textContent = spec.attacker.name;
    titleEl.textContent = spec.label || spec.move;
    speed = (spec.speed || 1) * (spec.finisher ? 0.6 : 1); // colpo finale: tutto al rallentatore

    const A = actor = fighter(spec.attacker);
    equip(A, spec.attacker.weapon);
    root.add(A.g);
    // tecnica di coppia e fusione: in scena c'è anche il compagno
    const B = spec.partner ? fighter(spec.partner) : null;
    if (B) { equip(B, spec.partner.weapon); root.add(B.g); }
    const tlist = spec.targets.slice(0, 5);
    const tgs = tlist.map(t => {
      const ch = fighter(t);
      equip(ch, t.weapon);
      root.add(ch.g);
      return { ch, out: t.out, ally: t.ally };
    });
    // prospettiva: la squadra di chi tiene il telefono (spec.viewer) sta sempre in primo piano,
    // quella avversaria sullo sfondo, chiunque agisca. Senza viewer: in primo piano chi agisce.
    const mine = d => (spec.viewer === undefined || spec.viewer === null || spec.viewer < 0 ? d === spec.attacker || d.ally : d.owner === spec.viewer);
    const near = [], far = [];
    (mine(spec.attacker) ? near : far).push(A);
    tlist.forEach((t, i) => (mine(t) ? near : far).push(tgs[i].ch));
    if (!far.length || !near.length) {
      // una squadra sola in scena: chi agisce davanti, gli altri dietro (come sempre)
      const others = (far.length ? far : near).filter(c => c !== A);
      near.length = 0; far.length = 0; near.push(A); far.push(...others);
    }
    rows(near, far);
    if (B) { const z = A.g.position.z; A.g.position.set(-0.55, 0, z); B.g.position.set(0.55, 0, z); }
    if (spec.fusion) { A.g.position.set(-1.45, 0, 0.55); B.g.position.set(1.45, 0, 0.55); }
    const focus = tgs.length ? tgs.map(t => t.ch.g.position).reduce((a, b) => a.clone().add(b)).multiplyScalar(1 / tgs.length) : new T.Vector3(1, 0, -1);
    stage(A, focus.x, focus.z, 0.6);
    tgs.forEach(t => stage(t.ch, A.g.position.x, A.g.position.z, 0.3));
    const all = (B ? [A, B] : [A]).concat(tgs.map(t => t.ch));
    const idle = (dt) => all.forEach(c => { c.t += dt; c.apply(); });
    updaters.push(idle);

    // ogni lottatore sulla sua carta (più piccole se i bersagli sono tanti)
    all.forEach((c, i) => cardPad(c, tgs.length > 3 && c !== A ? 0.46 : 0.72, i * 0.003));

    running = true; clock.getDelta(); loop();
    // ingresso: i lottatori si materializzano dalle carte
    overlay.classList.remove('show'); void overlay.offsetWidth; overlay.classList.add('show');
    await Promise.all(all.map((c, i) => summon(c, i * 0.04)));
    if (spec.fusion) return fusionScene(A, B, spec, all);
    // aure di energia: chi agisce si carica, Maestri e Leggende coinvolti restano accesi
    A.ki = ki(A, auraOf(spec.attacker), 1);
    tgs.forEach(t => { const au = auraOf(t.ch.d); if (au === 'M' || au === 'L' || au === 'X') t.ch.ki = ki(t.ch, au, 0.35); });
    await wait(spec.move === 'Attacco' ? 0.15 : 0.3);
    // le mosse speciali attivano la carta di chi le usa
    if (spec.move !== 'Attacco' && !(spec.flags && spec.flags.confused)) await Promise.all(B ? [activate(A, M.c), activate(B, M.c)] : [activate(A, M.c)]);

    const impactAll = async () => {
      await Promise.all(tgs.map(t => react(t.ch, t.out, M.c)));
    };

    // la confusione: si colpisce da solo
    if (spec.flags && spec.flags.confused) {
      A.idle = false;
      await toPose(A, 'punchWind', 0.25);
      orbit(A, '❓', 3, 0.3, 1.2);
      await tween(0.4, t => { A.g.rotation.y = A.facing + Math.sin(t * Math.PI * 3) * 0.8; }, ease.lin);
      await toPose(A, 'punch', 0.1);
      await react(A, spec.self, '#a978e0');
      await wait(0.3);
      return finish();
    }

    const melees = ['punch', 'kick', 'palm', 'spin', 'charge'];
    if (B) await duoScene(A, B, tgs, M, spec, focus);
    else if (melees.includes(kind) && tgs.length) {
      const main = tgs[0];
      const { home } = await melee(A, main, kind, spec, M);
      const hitPos = chestPos(main.ch);
      if (M.e) pop(hitPos.clone().add(new T.Vector3(0, 0.3, 0)), emojiTex(M.e), 0.6, 0.8);
      if (M.fx === 'flash' || (spec.flags && spec.flags.prodigy)) screenFlash('#ffffff', 0.7);
      if (spec.flags && spec.flags.prodigy) { if (window.Sound) window.Sound.prodigy(); for (let i = 0; i < 6; i++) pop(hitPos.clone().add(new T.Vector3((Math.random() - .5) * 2, Math.random(), (Math.random() - .5))), emojiTex('🎵'), 0.4, 1); }
      if (M.fx === 'steam') rise(new T.Vector3(main.ch.g.position.x, 0.3, main.ch.g.position.z), M.c, 20, 0.5);
      if (M.fx === 'fire' || kind === 'charge') burst(hitPos, '#ff5a1f', 20, 4, 0.08);
      ring(hitPos, M.c, 1.2, 0.35);
      await Promise.all([impactAll(), (async () => {
        await wait(0.12);
        // dopo un calcio volante o un montante si torna giù prima di rientrare
        const y0 = A.g.position.y;
        if (y0 > 0.01) await tween(0.14, t => { A.g.position.y = y0 * (1 - t); }, ease.in);
        await Promise.all([toPose(A, 'guard', 0.3), moveTo(A, home.x, home.z, 0.35, ease.io, 0.15)]); await stage(A, focus.x, focus.z, 0.6, 0.2); A.idle = true; })()]);
    } else if (['cast', 'point', 'shout', 'throw', 'summon', 'dance'].includes(kind) && tgs.length) {
      A.idle = false;
      const wind = { cast: 'castWind', point: 'guard', shout: 'shoutWind', throw: 'throwWind', summon: 'castWind', dance: 'flex' }[kind];
      const hit = { cast: 'cast', point: 'point', shout: 'shout', throw: 'throw', summon: 'cast', dance: 'power' }[kind];
      if (kind === 'dance') {
        const f0 = A.facing;
        await Promise.all([toPose(A, 'flex', 0.25), tween(0.7, t => { A.g.rotation.y = f0 + t * Math.PI * 4; A.g.position.y = Math.abs(Math.sin(t * Math.PI * 3)) * 0.25; }, ease.io)]);
        A.g.rotation.y = f0; A.g.position.y = 0;
      } else {
        await toPose(A, M.wind || wind, 0.3);
        if (M.e && kind !== 'throw') pop(headPos(A).add(new T.Vector3(0, 0.55, 0)), emojiTex(M.e), 0.5, 0.9, 0.3);
        if (spec.flags && spec.flags.formula) pop(headPos(A).add(new T.Vector3(0, 0.95, 0)), textTex(String(spec.flags.formula).toUpperCase().split(' ').slice(0, 4).join(' ') + '!', '#ffd24a'), 0.34, 1.3, 0.1);
        await toPose(A, M.pose || hit, 0.14, ease.out);
      }
      const from = kind === 'shout' ? headPos(A) : handPos(A);
      sfx(M.fx === 'wave' || M.fx === 'hypno' || kind === 'shout' ? 'magic' : 'whoosh');
      // proiettili / onde verso ogni bersaglio
      await Promise.all(tgs.map(async (t, i) => {
        await wait(i * 0.08);
        const to = chestPos(t.ch);
        const fx = M.fx;
        if (fx === 'lob' || kind === 'throw') await lob(from, to, M.e || '✨', 0.55);
        else if (fx === 'bubble') { const s = sprite(textTex(M.voice && spec.flags && spec.flags.formula ? String(spec.flags.formula).toUpperCase().split(' ')[0] + '!' : M.t, '#000', true), 0.6); s.position.copy(from); root.add(s); await tween(0.45, tt => { s.position.lerpVectors(from, headPos(t.ch).add(new T.Vector3(0, 0.3, 0)), tt); }, ease.out); setTimeout(() => root.remove(s), 500 / speed); }
        else if (fx === 'wave' || fx === 'hypno') { for (let k = 0; k < 3; k++) { const p = new T.Vector3().lerpVectors(from, to, (k + 1) / 4); ring(p, M.c, 0.6 + k * 0.2, 0.45, false, to); await wait(0.07); } await orb(from, to, M.c, M.e, 0.3, 0.1); if (fx === 'hypno') for (let k = 0; k < 4; k++) { ring(to, k % 2 ? '#ffffff' : M.c, 1.3, 0.5); await wait(0.06); } }
        else if (fx === 'shock') { const gp = new T.Vector3(A.g.position.x, 0.04, A.g.position.z); if (i === 0) { ring(gp, M.c, 4.5, 0.6, true); shake(0.1, 0.3); } await wait(0.3); }
        else if (fx === 'papers') { for (let k = 0; k < 3; k++) { lob(from, to.clone().add(new T.Vector3(0, k * 0.15, 0)), '📄', 0.4, 0.5); await wait(0.05); } await lob(from, to, M.e, 0.4, 0.4); }
        else if (fx === 'spit') { pop(headPos(A).add(new T.Vector3(0, 0.55, 0)), emojiTex('🦙'), 0.5, 0.9, 0.2); await orb(from, to, '#e8f0d0', null, 0.4, 0.6); }
        else if (fx === 'rain') { await orb(from, headPos(t.ch).add(new T.Vector3(0, 0.9, 0)), M.c, null, 0.35, 0.3); const c = headPos(t.ch).add(new T.Vector3(0, 0.95, 0)); pop(c, emojiTex('🌧️'), 0.8, 1.1, 0); for (let k = 0; k < 14; k++) { const m = new T.Mesh(geo('drop', () => new T.BoxGeometry(0.02, 0.12, 0.02)), new T.MeshBasicMaterial({ color: '#8fb8ff', transparent: true })); m.position.set(c.x + (Math.random() - .5) * 0.6, c.y - 0.1, c.z + (Math.random() - .5) * 0.4); root.add(m); parts.push({ obj: m, v: new T.Vector3(0, -3, 0), life: 0, max: 0.4 + Math.random() * 0.4 }); } await wait(0.3); }
        else if (fx === 'vortex') { await orb(from, to, M.c, M.e, 0.4, 0.2); for (let k = 0; k < 18; k++) { const a = k / 18 * Math.PI * 4; burst(new T.Vector3(to.x + Math.cos(a) * 0.5, 0.2 + k * 0.06, to.z + Math.sin(a) * 0.5), M.c, 1, 0.3, 0.05); } }
        else if (fx === 'drain') { await orb(from, to, M.c, M.e, 0.35, 0.1); await orb(to, chestPos(A), '#6fb3e6', '🛡️', 0.45, 0.4); aura(A, M.c, 0.5); }
        else if (fx === 'kids') { const ks = [0, 1, 2].map(k => kid(new T.Vector3(A.g.position.x + (k - 1) * 0.3, 0, A.g.position.z + 0.2), M.kid)); await Promise.all(ks.map((kd, k) => { const p0 = kd.position.clone(); const p1 = new T.Vector3(t.ch.g.position.x + (k - 1) * 0.35, 0, t.ch.g.position.z + 0.4); return tween(0.55 + k * 0.05, (tt, raw) => { kd.position.lerpVectors(p0, p1, tt); kd.position.y = Math.abs(Math.sin(raw * Math.PI * 4)) * 0.12; }, ease.in).then(() => { burst(kd.position.clone().setY(0.4), M.c, 6, 2); root.remove(kd); }); })); }
        else if (fx === 'flash') { await orb(from, to, '#ffffff', M.e, 0.3, 0.1); screenFlash('#ffffff', 0.9); }
        else if (fx === 'calm') { await orb(from, to, M.c, M.e, 0.4, 0.3); ring(new T.Vector3(t.ch.g.position.x, 0.04, t.ch.g.position.z), M.c, 1.2, 0.6, true); }
        else await orb(from, to, M.c, M.e, 0.42, 0.3);
        burst(to, M.c, 10, 2.5);
        await react(t.ch, t.out, M.c);
      }));
      await toPose(A, 'guard', 0.3); A.idle = true;
    } else {
      // mosse su sé stessi: potenziamenti, trasformazioni, sparizione
      A.idle = false;
      const hp = () => headPos(A).add(new T.Vector3(0, 0.6, 0));
      if (kind === 'vanish') {
        await toPose(A, 'power', 0.2);
        burst(chestPos(A), '#cfcfcf', 30, 2.5, 0.1); pop(hp(), emojiTex('💨'), 0.8, 0.9);
        await tween(0.3, t => A.g.scale.setScalar(1 - t), ease.in);
        await wait(0.4);
        return finish();
      }
      if (kind === 'feint') {
        const ghost = fighter(spec.attacker); ghost.g.position.copy(A.g.position); ghost.g.rotation.y = A.facing; root.add(ghost.g);
        ghost.mats.forEach(m => { m.transparent = true; m.opacity = 0.35; }); ghost.face.material.opacity = 0.35;
        ghost.pose = pose('punch'); ghost.apply();
        const gx = A.g.position.x + Math.cos(A.facing) * 0.9, gz = A.g.position.z - Math.sin(A.facing) * 0.9;
        await Promise.all([moveTo(ghost, gx, gz, 0.35, ease.out), toPose(A, 'dizzy', 0.2)]);
        root.remove(ghost.g);
        pop(hp(), emojiTex(M.e), 0.6, 0.9);
        const fx0 = A.g.position.x;
        await tween(0.35, (t, raw) => { A.g.position.x = fx0 - Math.sin(raw * Math.PI) * 0.4; }, ease.lin);
      } else {
        const p = M.pose || (kind === 'meditate' ? 'meditate' : kind === 'stomp' ? 'stomp' : 'power');
        sfx(kind === 'meditate' ? 'heal' : 'buff');
        await toPose(A, p, 0.3);
        if (M.e) pop(hp(), emojiTex(M.e), 0.65, 1.1, 0.35);
        const au = aura(A, M.c, 1.0);
        if (kind === 'sumo') await tween(0.4, t => { A.body.forEach(b => b.scale.x = 1 + t * 0.6); A.J.hips.scale.x = 1 + t * 0.3; }, ease.back);
        if (M.fx === 'fluff') { [A.J.lft, A.J.rft].forEach(f => { const w = new T.Mesh(geo('fluff', () => new T.SphereGeometry(0.16, 10, 8)), toon('#f7f3ea')); f.add(w); tween(0.4, t => w.scale.setScalar(t * 1.4), ease.back); }); await toPose(A, 'stomp', 0.2); await toPose(A, 'power', 0.12, ease.in); shake(0.14, 0.25); ring(new T.Vector3(A.g.position.x, 0.04, A.g.position.z), M.c, 2.2, 0.5, true); }
        if (M.fx === 'metal') { A.mats.forEach(m => m.color.lerp(new T.Color('#aab6c2'), 0.6)); ring(chestPos(A), '#dfe7ef', 1.3, 0.4); }
        if (M.fx === 'marble') { A.mats.forEach(m => m.color.lerp(new T.Color('#d8d8d8'), 0.8)); A.face.material.color.set('#c8c8c8'); }
        if (M.fx === 'lightning') for (let k = 0; k < 5; k++) { const c = chestPos(A); lightning(c, c.clone().add(new T.Vector3((Math.random() - .5) * 2, Math.random() * 1.5, (Math.random() - .5) * 2)), M.c, 0.35); await wait(0.08); }
        if (M.fx === 'dice') for (let k = 0; k < 3; k++) { lob(chestPos(A), chestPos(A).add(new T.Vector3((k - 1) * 0.6, 0.4, 0.3)), '🎲', 0.5, 0.8); await wait(0.08); }
        if ((kind === 'flex' || kind === 'powerup' || kind === 'sumo') && !M.pose) await toPose(A, 'flex', 0.25);
        await au;
        if (spec.self && (spec.self.heal || spec.self.buff)) await react(A, spec.self);
        // il resto della squadra (Calma Sovrastante sugli alleati)
        await impactAll();
      }
      await toPose(A, 'guard', 0.3); A.idle = true;
    }

    // contrattacco o danni subiti dall'attaccante
    if (spec.self && (spec.self.dmg || spec.self.ko) && !(spec.flags && spec.flags.confused)) {
      if (spec.flags && spec.flags.counter) { for (let k = 0; k < 3; k++) lob(chestPos(tgs[0] ? tgs[0].ch : A), chestPos(A), '🎲', 0.45, 0.8); await wait(0.45); }
      await react(A, spec.self, '#eadbc0');
    }
    if (spec.finisher) await finale(A);
    await wait(0.35);
    return finish();
  }

  // colpo finale: il vincitore esulta e la telecamera gli gira intorno
  async function finale(ch) {
    titleEl.textContent = 'K.O. FINALE!';
    overlay.classList.remove('show'); void overlay.offsetWidth; overlay.classList.add('show');
    sfx('bighit'); buzz([60, 40, 120]);
    screenFlash('#ffd24a', 0.5);
    ch.idle = false; toPose(ch, 'win', 0.35, ease.back);
    const c = ch.g.position.clone(), r = 3.4, a0 = Math.atan2(camBase.x - c.x, camBase.z - c.z);
    const look = new T.Vector3(c.x, 1.2, c.z);
    for (let i = 0; i < 3; i++) setTimeout(() => burst(new T.Vector3(c.x + (Math.random() - 0.5), 1.6 + Math.random(), c.z), ['#ffd24a', '#e8631c', '#ffffff'][i], 26, 3.5, 0.07), i * 250 / speed);
    await tween(2.2, t => {
      const a = a0 + t * Math.PI * 1.25;
      camBase = new T.Vector3(c.x + Math.sin(a) * r, 1.9 + Math.sin(t * Math.PI) * 0.6, c.z + Math.cos(a) * r);
      camera.position.copy(camBase); camera.lookAt(look);
    }, ease.io);
  }

  async function finish() {
    await tween(0.18, () => {});
    running = false;
    overlay.classList.remove('show');
    overlay.hidden = true;
    document.body.classList.remove('arena-open');
    while (root.children.length) {
      const o = root.children[0];
      root.remove(o);
      o.traverse && o.traverse(n => {
        if (n.geometry && !shared.has(n.geometry)) n.geometry.dispose();
        if (n.material && n.material.map && n.material.map.temp) n.material.map.dispose();
        if (n.material && n.material.dispose) n.material.dispose();
      });
    }
    tweens.length = 0; parts.length = 0; updaters.length = 0;
    impact = hitStop = zoomKick = 0; camera.zoom = 1; camera.updateProjectionMatrix();
  }

  function skip() { skipping = true; }

  function setSpeed(k) { speed = k; }
  // solo per le prove (indirizzo con #test): lottatori in fila rivolti alla telecamera, da vicino
  function lineup(list, dist) {
    if (!init()) return null;
    overlay.hidden = false; document.body.classList.add('arena-open'); resize();
    while (root.children.length) root.remove(root.children[0]);
    tweens.length = 0; parts.length = 0; updaters.length = 0;
    const all = list.map((d, i) => {
      const ch = fighter(d);
      ch.g.position.set((i - (list.length - 1) / 2) * 0.52, 0, 0);
      root.add(ch.g); return ch;
    });
    camBase = new T.Vector3(0, 1.62, dist || 4.1); camera.position.copy(camBase); camera.lookAt(0, dist ? 1.62 : 1.55, 0);
    all.forEach(c => face(c, camBase.x, camBase.z));
    updaters.push(dt => all.forEach(c => { c.t += dt; c.apply(); }));
    running = true; clock.getDelta(); loop();
    return finish;
  }
  // scarica in anticipo le immagini delle carte della partita
  function preload(cards) { if (T) cards.forEach(cardTex); }

  window.Arena3D = { available, play, intro, skip, setSpeed, preload, terrainArt, MOVES, LOOK, FACE };
  if (location.hash === '#test') window.Arena3D.lineup = lineup;
})();
