// Ogni mossa speciale deve avere il suo effetto, e ogni effetto deve usare oggetti e posti che esistono. node tools/test-temi.mjs
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { MOSSE, SCHEDE } from '../smash/regole.js';
import { MODELLI } from '../smash/oggetti.js';
import { TEMI } from '../smash/temi.js';
const posti = new Set([...readFileSync(new URL('../smash/temi.js', import.meta.url), 'utf8').matchAll(/case '(\w+)'/g)].map((m) => m[1]));
const carte = [...readFileSync(new URL('../arena3d.js', import.meta.url), 'utf8').matchAll(/^ {4}('(?:[^'\\]|\\.)*'|"[^"]*"): \{ anim: /gm)].map((m) => Function('return ' + m[1])()).filter((n) => n !== 'Attacco');
const smash = Object.values(SCHEDE).flatMap((s) => Object.values(s.speciali)).map((k) => MOSSE[k].nome);
assert(carte.length > 80);
for (const n of new Set([...carte, ...smash])) assert(TEMI[n], `senza effetto: ${n}`);
const parole = ['fumetto', 'grido', 'rosso', 'segno', 'luce', 'lettera', 'croce'];
for (const [n, t] of Object.entries(TEMI)) for (const p of ['su', 'giu', 'via', 'fine']) for (const [m, posto] of t[p] ?? []) {
  assert(MODELLI[m] || parole.includes(m.split(':')[0]), `${n}: modello ${m}`); if (p !== 'via') assert(posti.has(posto), `${n}: posto ${posto}`);
}
console.log(`ok  ${Object.keys(TEMI).length} mosse, ${Object.keys(MODELLI).length} oggetti`);
