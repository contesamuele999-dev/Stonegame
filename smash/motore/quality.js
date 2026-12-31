// Regolatore di qualita': scala di livello solo se serve davvero.
// Se dopo un calo il frame time non migliora, il limite non e' la GPU (schermo a
// 30 Hz, finestra in secondo piano): si torna indietro e non si riprova.

export const TIERS = [
  { name: 'ultra', pixelRatio: 1.5, volumeSteps: 34, ao: true, reflections: true, shadow: 4096 },
  { name: 'alta', pixelRatio: 1, volumeSteps: 22, ao: true, reflections: true, shadow: 2048 },
  { name: 'media', pixelRatio: 0.8, volumeSteps: 14, ao: false, reflections: false, shadow: 2048 },
  { name: 'base', pixelRatio: 0.6, volumeSteps: 9, ao: false, reflections: false, shadow: 1024 },
];

export function createGovernor(apply, { window: size = 90, slow = 1 / 48, gain = 0.92, partenza = 0 } = {}) {
  let tier = partenza, sum = 0, count = 0, skip = 60, previous = 0, locked = false;
  const go = (next) => { tier = next; skip = 45; sum = count = 0; apply(TIERS[tier], tier); };
  return {
    get tier() { return tier; },
    /** Dopo un cambio scena i primi frame compilano shader: non contano. */
    settle(frames = 90) { skip = frames; sum = count = 0; },
    sample(dt) {
      if (locked || dt > 0.2) return;
      if (skip > 0) { skip--; return; }
      sum += dt;
      if (++count < size) return;
      const average = sum / count;
      sum = count = 0;
      if (previous && average > previous * gain) { locked = true; previous = 0; go(tier - 1); return; }
      previous = 0;
      if (average > slow && tier < TIERS.length - 1) { previous = average; go(tier + 1); }
    },
  };
}
