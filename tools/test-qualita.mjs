// Controlla il regolatore di qualità: scende finché la scena non scorre, ignora gli intoppi isolati, torna su se il limite non è la scheda.
// Uso: node tools/test-qualita.mjs
import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import { createGovernor } from '../smash/motore/quality.js';

/** Fa girare `n` fotogrammi; `ms(livello, k)` dice quanto dura ognuno. */
const gira = (ms, n = 900, partenza = 0) => { const g = createGovernor(() => {}, { livelli: 4, partenza }); for (let k = 0; k < n; k++) g.sample(ms(g.tier, k) / 1000); return g; };

assert.equal(gira(() => 16.7).tier, 0, 'chi scorre non scende');
assert.equal(gira((_, k) => (k % 40 ? 16.7 : 400)).tier, 0, 'un blocco ogni tanto non è lentezza');
assert.equal(gira((t) => [30, 16.7, 16.7, 16.7][t]).tier, 1, 'scende di uno e si ferma appena va bene');
assert.equal(gira((t) => [300, 240, 30, 16.7][t]).tier, 3, 'anche i fotogrammi lentissimi contano');
const fiacco = gira((t) => [90, 70, 50, 40][t]); assert.equal(fiacco.tier, 3); assert.ok(fiacco.lento, 'non basta nemmeno il minimo: 30 fissi');
const fermo30 = gira(() => 33.3); assert.equal(fermo30.tier, 0, 'schermo a 30 Hz: inutile peggiorare la grafica'); assert.ok(!fermo30.lento);
assert.equal(gira((t, k) => (k < 400 ? 16.7 : [30, 30, 16.7, 16.7][t]), 1500).tier, 2, 'se il telefono scalda e rallenta, si scende anche dopo');

// telefono: si parte dal secondo livello, il primo si prova solo nel menu
const sale = (ms, calma) => { const g = createGovernor(() => {}, { livelli: 5, partenza: 1 }); for (let k = 0; k < 1500; k++) g.sample(ms(g.tier, k) / 1000, calma(k)); return g; };
assert.equal(sale(() => 16.7, () => true).tier, 0, 'nel menu, se scorre, si sale');
assert.equal(sale(() => 16.7, () => false).tier, 1, 'durante lo scontro non si sale mai');
assert.equal(sale((t) => [33, 16.7][t], () => true).tier, 1, 'chi non regge il livello alto torna giù e non ci riprova');
assert.equal(sale((t, k) => (t === 0 && k % 7 === 0 ? 33 : 16.7), () => true).tier, 1, 'un livello guadagnato si perde anche con pochi fotogrammi saltati');
assert.equal(sale((t, k) => (k % 12 ? 16.7 : 33), () => true).tier, 1, 'se già inciampa, non si sale');

// ogni scultura ha la sua versione leggera, altrimenti sul telefono quel personaggio non si apre
const M = new URL('../smash/modelli/', import.meta.url), senza = readdirSync(M).filter((f) => f.endsWith('.bin') && !existsSync(new URL('leggeri/' + f, M)));
assert.deepEqual(senza, [], 'rifare con: node tools/smash-scolpisci.mjs --leggeri');
console.log('qualità: tutto a posto');
