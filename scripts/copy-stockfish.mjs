// Copia o Stockfish (WASM lite, single-thread) para public/stockfish.
import { copyFileSync, mkdirSync, existsSync } from 'node:fs';

const src = 'node_modules/stockfish/bin';
const dest = 'public/stockfish';
const files = ['stockfish-19-lite-single.js', 'stockfish-19-lite-single.wasm'];

if (!existsSync(src)) {
  console.warn('stockfish não instalado; pulando cópia');
  process.exit(0);
}
mkdirSync(dest, { recursive: true });
for (const f of files) copyFileSync(`${src}/${f}`, `${dest}/${f}`);
console.log('Stockfish copiado para', dest);
