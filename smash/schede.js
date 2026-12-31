// Gli altri lottatori: solo dati. Ogni riga dà nome, ATK e DEF della carta, titolo, ideogramma, colore, chi imitare
// nell'entrata, e i quattro speciali: fermo, di lato, in su, in giù. Uno speciale è il nome di una mossa di regole.js
// oppure [nome della mossa sulla carta, mossa di Kung Fu da cui viene, quello che cambia nei suoi colpi].
export const ALTRI = {
  federica: ['Federica Siciliano', 65, 55, 'La Regina dei Piccoli', '童', 0xffd24a, 'samuele', [['Siculazione Distorta', 'lei', { stordisce: 0, confuso: 260 }], ["Dominio dell'Infante", 'tigre'], 'gru', 'turbine']],
  lorenzo: ['Lorenzo Pattaro', 65, 55, 'Il Berserker', '怒', 0xd8412f, 'strahinja', [["Berserker dell'Ingiustizia", 'addestramento'], 'spola', 'tallone', ['Risposta Scazzata', 'mortaio', { lento: 200 }]]],
  annastella: ['Annastella Bettiol', 60, 50, 'La Spaccaossa', '骨', 0x9be15d, 'katya', [['Che Voglia di Vivere', 'blocco'], ['Spaccaossa', 'gomiti', { fragile: 300 }], 'nuvole', 'turbine']],
  vittorio: ['Vittorio Buosi', 40, 35, "L'Allievo che Svanisce", '隱', 0xff8a4a, 'chen', [['Depressione Istantanea', 'dolori', { lento: 240 }], 'spola', 'tallone', ['Sparizione Ultragenitoriale', 'drago']]],
  grazia: ['Grazia Lecci', 55, 45, 'La Fotogenica', '麗', 0xffd24a, 'chicca', [['Pubblicità Fotogenica', 'videopatia'], ['Peluche Ipercoccoloso', 'orso'], 'gru', 'spola']],
  celeste: ['Celeste Brugnera', 60, 55, 'La Presenza Eterea', '髮', 0xf5d27a, 'andrea', [['Chioma Rinata', 'disallineamento'], 'frusta', 'gru', ['Presenza Eterea', 'turbine']]],
  caterina: ['Caterina Fighera', 45, 35, "L'Incazzatura Interstellare", '星', 0xb04cff, 'katya', [['Intenditrice Seriale', 'blocco', { muto: 260 }], 'tigre', 'nuvole', ['Incazzatura Interstellare', 'addestramento']]],
  christian: ['Christian Checchin', 50, 50, "L'Apprendista Fulmineo", '電', 0x3ec8e8, 'strahinja', [['T-shirt Magistrali', 'perfezionismo'], ['Apprendimento Fulmineo', 'spola'], 'tallone', 'drago']],
  viola: ['Viola Donadi', 50, 50, 'Il Volto di Marmo', '歌', 0xff9a3d, 'andrea', [['Canto Apocalittico', 'lei'], 'frusta', 'gru', ['Volto Marmoreo', 'calma']]],
  alessandro: ['Alessandro Rizzo', 65, 35, 'I Piedi Lanosi', '汗', 0xe8631c, 'samuele', [['Bagliore del Dan Tian', 'addestramento'], ['Sudorazione Esplosiva', 'confusionaria', { confuso: 0, veleno: 200 }], 'cielo', ['Piedi Lanosi', 'mortaio']]],
  adriano: ['Adriano Rossetto', 50, 55, 'Il Ballerino Dirompente', '舞', 0xf0a040, 'niccolo', [['Vibrazione Ineluttabile', 'dolori'], 'frusta', 'nuvole', ['Ballo Dirompente', 'mutandone']]],
  signorello: ['Lorenzo Signorello', 80, 65, 'Il Sussurro Eterno', '軍', 0xd4ae62, 'chen', [['Ordine Silenzioso', 'perfezionismo'], ['Sussurro Eterno', 'tigre'], 'tallone', ['Demassazione Fecale', 'mutandone']]],
  remigio: ['Remigio Spinazzè', 65, 55, 'Il Tyson di Paese', '拳', 0xd8412f, 'niccolo', [['Potenziamento Tysoniano', 'addestramento'], ['Diretto Tysoniano', 'spallata', { prodigio: false }], 'cielo', ['Manutenzione Post-Apocalittica', 'disallineamento']]],
  nicole: ['Nicole Fava', 30, 35, 'La Gentilezza Ultrapremurosa', '仁', 0xe89ab0, 'andrea', [['Cameraman Improvvisato', 'videopatia'], 'spola', 'gru', ['Gentilezza Ultrapremurosa', 'calma']]],
  annalisa: ['Annalisa Brino', 35, 50, 'Il Saluto Caritatevole', '禮', 0x55b98a, 'elia', [['Saluto Caritatevole', 'lei'], 'frusta', 'nuvole', ['Ribaltamento Psicosomatico', 'turbine', { confuso: 220 }]]],
  liming: ['Liming Yue', 75, 70, "Il Maestro d'Inghilterra", '明', 0xd8412f, 'chen', [['Onomotopia Disastrosa', 'lei'], ['Vestiario Smemorato', 'orso', { fragile: 260 }], 'gru', 'mortaio']],
  gatto: ['Gatto Dorato', 45, 35, 'Il Portafortuna', '貓', 0xffd24a, 'samuele', [['Presenza Ammazzatempo', 'blocco'], ['Zampata Perpetua', 'confusionaria', { confuso: 0 }], 'nuvole', 'drago']],
  giulia: ['Giulia Gagno', 60, 45, 'La Squartatrice di Anime', '魂', 0xd8412f, 'chicca', [['Pucciosità Illusoria', 'perfezionismo', { ansia: 0, confuso: 240 }], 'spola', 'gru', ['Squartatrice di Anime', 'turbine']]],
  ruben: ['Ruben Rossi', 55, 50, 'Le Mani Meridiane', '脈', 0xff8a3a, 'strahinja', [['Massaggio Illusorio', 'dolori'], 'frusta', 'tallone', ['Istinto Meridiano', 'disallineamento']]],
  simone: ['Simone Squizzato', 60, 55, 'La Tuta Immanente', '袍', 0xd4ae62, 'elia', [['Giovinezza Apparente', 'perfezionismo'], 'gomiti', 'nuvole', ['Tuta Immanente', 'mutandone']]],
  roberto: ['Roberto Morini', 65, 55, "L'Accento Inclusivo", '和', 0x7bd87b, 'niccolo', [['Forma con VR', 'videopatia'], ['Accento Inclusivo', 'orso'], 'cielo', 'mortaio']],
  margherita: ['Margherita Carli', 50, 50, 'Il Discernimento Occulto', '眼', 0xff9a3d, 'katya', [['Parlantina Competente', 'lei'], ['Discernimento Occulto', 'frusta', { fragile: 280 }], 'gru', 'drago']],
  raffaele: ['Raffaele Gatto', 55, 45, 'La Battuta Interrompente', '笑', 0xff7a1a, 'samuele', [['Distrazione Kundalinica', 'blocco'], ['Battuta Interrompente', 'orso', { muto: 240 }], 'tallone', 'turbine']],
  luca: ['Luca Vellardi', 55, 55, 'Il Viandante Iperuranico', '仙', 0xffd24a, 'andrea', [['Ascensione Divina', 'calma'], ['Viaggio Iperuranico', 'spola'], 'gru', 'tigre']],
  john: ['John Higginson', 75, 70, 'La Panza Ruspante', '茶', 0x3ee0c8, 'niccolo', [['Panza Ruspante', 'mutandone'], ['Killing Taiji', 'orso'], 'cielo', 'mortaio']],
  antoldi: ['Mario Antoldi', 67, 55, "Il Maestro dell'An", '按', 0xa35cff, 'elia', [['An-spiegazione', 'lei', { stordisce: 0, confuso: 260 }], ["An-accetta dall'alto", 'spallata', { prodigio: false }], 'nuvole', 'tigre']],
  arian: ['Arian Ghadimi', 60, 55, "L'Entusiasmo Costante", '樂', 0xffb02e, 'chicca', [['Apprendimento Istantaneo', 'disallineamento'], 'tigre', 'tallone', ['Entusiasmo Costante', 'turbine']]],
  margian: ['Margian Ghadimi', 60, 50, 'Il Sorriso Restaurante', '伴', 0xb04cff, 'andrea', [['Sorriso Restaurante', 'calma'], 'frusta', 'gru', ['Accompagnamento Entusiasta', 'turbine']]],
  sonia: ['Sonia Pompeiano', 50, 45, 'Il Catering Abbestia', '宴', 0xa35cff, 'niccolo', [['Attesa Scomoda', 'blocco', { muto: 240 }], ['Catering Abbestia', 'orso'], 'nuvole', 'spola']],
  pompeo: ['Sara Pompeo', 57, 55, "L'Influencer", '網', 0xe8389a, 'katya', [['Social Attack', 'videopatia', { ansia: 0, stordisce: 50 }], 'spola', 'gru', ['Foto-proiezione', 'addestramento']]],
  silvia: ['Silvia Bonsembiante', 65, 55, 'La Fuggitiva', '逃', 0x1fb5a8, 'strahinja', [['Abbinata Ciana', 'blocco'], 'tigre', 'tallone', ["Fuga dall'Istruttore", 'drago']]],
  wangting: ['Chen Wangting', 95, 90, 'Il Fondatore', '祖', 0xd4ae62, 'samuele', [['Creazione Marziale', 'addestramento'], ['Discendenza Impetuosa', 'spallata', { prodigio: false }], 'gru', 'mortaio']],
  zhenglei: ['Chen Zhenglei', 95, 80, 'Il Gran Maestro', '雷', 0xb04cff, 'andrea', [['Forma Universale', 'calma'], ['Ciuffata Cosmica', 'tigre'], 'tallone', 'drago']],
};
/** Forza e peso in più o in meno, perché nessuno sia inutile e nessuno domini: [forza, peso], trovati con tools/smash-tara.mjs. */
export const TARATURA = {
  federica: [0.112,8], lorenzo: [0.049,4], annastella: [-0.014,-2], vittorio: [0.096,5], grazia: [-0.029,-2], celeste: [0.06,4], caterina: [0.124,8], christian: [-0.033,-1], viola: [0.104,8], alessandro: [0.097,6], adriano: [0,0], signorello: [-0.053,-3], remigio: [0.129,10], nicole: [0.02,2], annalisa: [0.126,9], liming: [0.001,1], gatto: [0.111,8], giulia: [0.006,0], ruben: [0.086,6], simone: [-0.147,-9], roberto: [-0.017,0], margherita: [0.071,4], raffaele: [-0.039,-2], luca: [0.006,1], john: [-0.107,-8], antoldi: [0.099,6], arian: [0.114,7], margian: [0.014,1], sonia: [-0.006,1], pompeo: [0.039,5], silvia: [0.086,6], wangting: [0.027,1], zhenglei: [-0.006,-1],
};
