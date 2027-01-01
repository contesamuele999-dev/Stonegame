// Regolatore di qualita': scala di livello solo se serve davvero, e continua a scendere
// finche' la scena non scorre. Se nemmeno il livello piu' leggero va meglio, il limite non
// e' la GPU (schermo a 30 Hz, risparmio energetico): si torna al punto di partenza e non si riprova.

/** Telefoni e tavolette: modelli, texture, luci e livelli pensati per loro. */
export const LEGGERO = globalThis.matchMedia?.('(pointer: coarse)').matches ?? false;

// schermo: fittezza della tela mostrata, il passaggio finale ci porta la scena ripulendone i bordi (solo telefono)
// volume e bloom: di quanto si riduce la loro tela; ombre: ogni quanti fotogrammi si ridisegnano
const COMPUTER = [
  { name: 'ultra', pixelRatio: 1.5, volumeSteps: 34, volume: 1 / 2, bloom: 1, msaa: 4, ao: true, reflections: true, shadow: 4096, ombre: 1 },
  { name: 'alta', pixelRatio: 1, volumeSteps: 22, volume: 1 / 2, bloom: 1, msaa: 4, ao: true, reflections: true, shadow: 2048, ombre: 1 },
  { name: 'media', pixelRatio: 0.8, volumeSteps: 14, volume: 1 / 2, bloom: 1, msaa: 4, ao: false, reflections: false, shadow: 2048, ombre: 1 },
  { name: 'base', pixelRatio: 0.6, volumeSteps: 9, volume: 1 / 2, bloom: 1 / 2, msaa: 2, ao: false, reflections: false, shadow: 1024, ombre: 2 },
];
const TELEFONO = [
  { name: 'telefono potente', pixelRatio: 1.5, schermo: 2, volumeSteps: 10, volume: 1 / 4, bloom: 1 / 2, msaa: 0, ao: false, reflections: false, shadow: 1024, ombre: 2 },
  { name: 'telefono', pixelRatio: 1.1, schermo: 1.7, volumeSteps: 10, volume: 1 / 4, bloom: 1 / 2, msaa: 0, ao: false, reflections: false, shadow: 1024, ombre: 2 },
  { name: 'telefono leggero', pixelRatio: 0.9, schermo: 1.4, volumeSteps: 8, volume: 1 / 4, bloom: 1 / 2, msaa: 0, ao: false, reflections: false, shadow: 1024, ombre: 2 },
  { name: 'telefono base', pixelRatio: 0.7, schermo: 1.1, volumeSteps: 6, volume: 1 / 4, bloom: 1 / 2, msaa: 0, ao: false, reflections: false, shadow: 1024, ombre: 3 },
  { name: 'telefono minimo', pixelRatio: 0.55, schermo: 0.8, volumeSteps: 5, volume: 1 / 4, bloom: 0, msaa: 0, ao: false, reflections: false, shadow: 1024, ombre: 4 },
];
export const TIERS = LEGGERO ? TELEFONO : COMPUTER;
/** Il telefono parte dal secondo livello: il primo se lo guadagna nel menu, scorrendo senza un intoppo. */
export const PARTENZA = LEGGERO ? 1 : 0;

/** `slow`: tempo di fotogramma oltre il quale si scende di un livello; molto oltre, di due. */
export function createGovernor(apply, { livelli = TIERS.length, window: size = 50, slow = 1 / 48, gain = 0.92, partenza = 0, tetto = 0 } = {}) {
  let tier = partenza, buoni = 0, skip = 60, inizio = 0, locked = false, lento = false, campioni = [];
  const go = (next) => { if (next > tier) tetto = next; tier = next; buoni = 0; skip = 20; campioni = []; apply(tier); };
  return {
    get tier() { return tier; },
    /** Il livello piu' alto ancora permesso: chi e' sceso una volta non risale. */
    get tetto() { return tetto; },
    /** Vero se neanche il livello piu' leggero basta: meglio 30 fotogrammi regolari che 40 a singhiozzo. */
    get lento() { return lento; },
    /** Dopo un cambio scena i primi frame compilano shader: non contano. */
    settle(frames = 90) { skip = frames; campioni = []; },
    /** `calma`: nel menu, dove un attimo di prova non disturba nessuno; solo li' si puo' salire. */
    sample(dt, calma = false) {
      if (locked || dt > 1) return; // oltre il secondo non e' lentezza, e' una pausa
      if (skip > 0) { skip--; return; }
      if (campioni.push(dt) < size) return;
      campioni.sort((a, b) => a - b);
      const guadagnato = tier < partenza, tipico = campioni[Math.floor(size * (guadagnato ? 0.88 : 0.7))]; // non la media: un intoppo isolato non conta. Un livello guadagnato si perde prima
      const liscio = campioni[Math.floor(size * 0.94)] <= slow;
      campioni = [];
      if (tipico <= slow) { inizio = 0; buoni = calma && liscio ? buoni + 1 : 0; if (buoni >= 3 && tier > tetto) go(tier - 1); return; }
      if (tier < livelli - 1) { inizio ||= tipico; go(Math.min(livelli - 1, tier + (tipico > slow * 1.7 ? 2 : 1))); return; }
      locked = true;
      if (inizio && tipico > inizio * gain) go(partenza); else lento = true;
    },
  };
}
