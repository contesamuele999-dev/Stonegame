// Server locale per provare il gioco: node tools/server-prova.mjs [porta]
// Quello di Python su Windows a volte tronca i file grandi (modelli 3D), questo no.
import http from 'node:http';
import { createReadStream, statSync } from 'node:fs';
import { extname, join, resolve, sep } from 'node:path';

const RADICE = resolve(import.meta.dirname, '..'), PORTA = +(process.argv[2] ?? 8772);
const TIPI = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
http.createServer((q, r) => {
  let f = resolve(join(RADICE, decodeURIComponent(new URL(q.url, 'http://x').pathname)));
  try {
    if (f !== RADICE && !f.startsWith(RADICE + sep)) throw 0;
    if (/[\\/](segrete|\.[^\\/]+)([\\/]|$)/.test(f.slice(RADICE.length))) throw 0; // cartelle private: come online
    if (statSync(f).isDirectory()) f = join(f, 'index.html');
    r.writeHead(200, { 'content-type': TIPI[extname(f)] ?? 'application/octet-stream', 'content-length': statSync(f).size, 'cache-control': 'no-store' });
    createReadStream(f).pipe(r);
  } catch { r.writeHead(404).end(); }
}).listen(PORTA, '127.0.0.1', () => console.log(`http://localhost:${PORTA}`));
