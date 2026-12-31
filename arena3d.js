/* Le sfide in 3D: qui ci sono solo i dati delle carte (colori e gesti delle mosse) e la porta verso la scena vera,
   che sta in smash/sfida.js e si scarica alla prima sfida. ui.js chiama intro, play, skip, setSpeed e preload. */
(function () {
  'use strict';
  const versione = ((document.currentScript || {}).src || '').split('?v=')[1] || '';

  // i due colori di ogni carta: abito e luce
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
    pompeo: ['#e8389a', '#a35cff'], silvia: ['#1fb5a8', '#7df0e0'],
  };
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
    'Social Attack': { anim: 'cast', fx: 'flash', e: '📱', c: '#e8389a' },
    'Foto-proiezione': { anim: 'powerup', fx: 'aura', e: '📸', c: '#a35cff' },
    "Fuga dall'Istruttore": { anim: 'vanish', fx: 'smoke', e: '🏃', c: '#7df0e0' },
    'Abbinata Ciana': { anim: 'palm', fx: 'burst', e: '🩵', c: '#3fd8e8' },
    // tecniche di coppia: cambiano colore e simbolo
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

  // la grafica chiede WebGL 2, i moduli e la decompressione del browser; senza, si gioca con i segni sulle carte
  let vaBene = null, scena = null, velocita = 1;
  function available() {
    if (vaBene === null) {
      try { vaBene = !!window.DecompressionStream && !!document.createElement('canvas').getContext('webgl2'); } catch (e) { vaBene = false; }
    }
    return vaBene;
  }
  /** La scena, scaricata e costruita una volta sola. Se la scheda grafica l'ha persa, si rifà. */
  async function apri() {
    const pronta = scena && await scena;
    if (pronta && pronta.rotta) { pronta.libera(); scena = null; }
    if (!scena) {
      scena = import(`./smash/sfida.js?v=${versione}`).then(m => m.creaSfida({ MOVES, LOOK }));
      scena.catch(() => { scena = null; }); // senza rete si riprova alla prossima mossa
    }
    return scena;
  }
  const chiama = nome => async spec => { const s = await apri(); return s[nome](Object.assign({}, spec, { speed: velocita = spec.speed || velocita })); };
  const conScena = f => { if (scena) scena.then(f, () => {}); };

  window.Arena3D = {
    available, MOVES, LOOK, FACE: {}, intro: chiama('intro'), play: chiama('play'),
    skip: () => conScena(s => s.skip()), setSpeed: k => { velocita = k; conScena(s => s.setSpeed(k)); },
    preload: (carte, terreno) => { apri().then(s => s.preload(carte, terreno), () => {}); },
    /** Libera la scheda grafica: si chiama prima di aprire Smash. */
    libera: () => { const s = scena; scena = null; if (s) s.then(x => x.libera(), () => {}); },
    terrainArt: id => `img/arene/${id}.jpg`,
    prova: () => scena,
  };
})();
