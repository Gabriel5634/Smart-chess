/**
 * Escolhe as 1000 partidas da aba História e grava public/history/.
 * Uso: node scripts/build-history.ts <pasta com os .pgn do PGN Mentor>
 * Mantém a análise (evals) de partidas que já existiam com os mesmos lances.
 */
import fs from 'node:fs';
import path from 'node:path';
import { parsePgnFile, selectHistory } from '../src/lib/history-select.ts';
import type { RawGame } from '../src/lib/history-select.ts';
import { COLLECTIONS } from '../src/lib/history.ts';
import type { HistoryGame } from '../src/lib/history.ts';
import { CURATED } from '../src/data/history-curated.ts';

const dir = process.argv[2];
if (!dir) {
  console.error('Uso: node scripts/build-history.ts <pasta com os PGN>');
  process.exit(1);
}

const out = path.resolve('public/history');
const gamesDir = path.join(out, 'games');
fs.mkdirSync(gamesDir, { recursive: true });

const raw: RawGame[] = [];
for (const c of COLLECTIONS) {
  const file = path.join(dir, `${c.name}.pgn`);
  const text = fs.readFileSync(file, 'latin1');
  const games = parsePgnFile(text, c.id);
  console.log(`${c.name}: ${games.length} partidas lidas`);
  raw.push(...games);
}

const { entries, games, moved } = selectHistory(raw, CURATED);
console.log(`${entries.length} partidas escolhidas; ${moved} vagas remanejadas`);
for (const c of COLLECTIONS) console.log(`  ${c.name}: ${entries.filter((e) => e.collection === c.id).length}`);

const keep = new Set(entries.map((e) => e.id));
for (const f of fs.readdirSync(gamesDir)) {
  if (f.endsWith('.json') && !keep.has(f.slice(0, -5))) fs.rmSync(path.join(gamesDir, f));
}

for (const g of games) {
  const file = path.join(gamesDir, `${g.id}.json`);
  let evals: HistoryGame['evals'] = [];
  if (fs.existsSync(file)) {
    const old = JSON.parse(fs.readFileSync(file, 'utf8')) as HistoryGame;
    if (old.moves.join(' ') === g.moves.join(' ')) evals = old.evals;
  }
  fs.writeFileSync(file, JSON.stringify({ ...g, evals }));
}
fs.writeFileSync(path.join(out, 'index.json'), JSON.stringify(entries));
console.log(`Gravado em ${out}`);
