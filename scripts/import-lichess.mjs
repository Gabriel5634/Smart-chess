// Importa as aberturas de https://github.com/lichess-org/chess-openings (domínio público, CC0)
// que ainda não estão na biblioteca e grava src/data/catalog.json.
// Uso: node scripts/import-lichess.mjs <pasta com a.tsv ... e.tsv>
//
// Cada linha do catálogo é [id, nome, nome internacional, ECO, lances]. É repetida, e fica de fora:
// - a que tem o mesmo nome de outra do Lichess (vale a de menos lances);
// - a que tem o mesmo nome de uma da biblioteca, em inglês ou em português;
// - a que chega à posição em que uma da biblioteca ganha o nome, ou à posição final dela
//   (mesmo por outra ordem de lances);
// - a que está na tabela SAME.
import { readFileSync, writeFileSync } from 'node:fs';
import { Chess } from 'chess.js';
import { openingNames } from '../src/lib/opening-name.ts';
import { translateName } from './lichess-names.mjs';

const dir = process.argv[2];
if (!dir) throw new Error('uso: node scripts/import-lichess.mjs <pasta com os .tsv>');

/** Mesma abertura com nome diferente nas duas fontes: nome no Lichess → id na biblioteca. */
const SAME = {
  'English Opening: Symmetrical Variation': 'inglesa-simetrica',
  'English Opening: Symmetrical Variation, Hedgehog Defense': 'sistema-ourico',
  "English Opening: King's English Variation, Botvinnik System": 'inglesa-botvinnik',
  'Réti Opening: Réti Accepted': 'gambito-reti',
  'Dutch Defense: Stonewall Variation': 'holandesa-stonewall',
  'Italian Game: Classical Variation, Center Attack': 'italiana-greco',
  'Sicilian Defense: Najdorf Variation, Main Line': 'najdorf-bg5',
  'French Defense: Tarrasch Variation, Closed Variation': 'francesa-tarrasch-fechada',
  'French Defense: Rubinstein Variation, Fort Knox Variation': 'francesa-fort-knox',
  'Caro-Kann Defense: Advance Variation, Van der Wiel Attack': 'caro-kann-baioneta',
  'Grünfeld Defense: Exchange Variation': 'grunfeld-trocas',
  'Grünfeld Defense: Exchange Variation, Classical Variation': 'grunfeld-trocas',
  "King's Indian Defense: Fianchetto Variation, Panno Variation": 'india-rei-panno',
  'Nimzo-Indian Defense: Rubinstein System, Hübner Variation': 'nimzo-hubner',
};

const plain = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/ø/g, 'o');
/** Chave de nome: "Keene's Defense" e "Keene Defense" são a mesma. */
const nameKey = (s) => slug(s.replace(/['’]s\b/g, '').replace(/\d+$/, ''));
const slug = (s) => plain(s).replace(/['’.]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function positions(moves) {
  const c = new Chess();
  return moves.map((m) => {
    if (c.move(m).san !== m) throw new Error(`lance fora do padrão: ${m} em ${moves.join(' ')}`);
    return c.fen().split(' ').slice(0, 4).join(' ');
  });
}

const library = JSON.parse(readFileSync('src/data/openings.json', 'utf8'));
const takenNames = new Map();
const takenPositions = new Map();
for (const o of library) {
  takenNames.set(nameKey(o.name), o.id);
  takenNames.set(nameKey(o.intlName), o.id);
  const pos = positions(o.moves);
  takenPositions.set(pos.at(-1), o.id);
  const name = openingNames(o.moves)[o.side];
  const step = o.side === 'white' ? 0 : 1;
  for (let i = step; i < o.moves.length; i += 2) {
    if (openingNames(o.moves.slice(0, i + 1))[o.side] === name) {
      takenPositions.set(pos[i], o.id);
      break;
    }
  }
}

const source = [];
for (const f of 'abcde') {
  for (const line of readFileSync(`${dir}/${f}.tsv`, 'utf8').trim().split(/\r?\n/).slice(1)) {
    const [eco, name, pgn] = line.split('\t');
    source.push({ eco, name, moves: pgn.trim().split(/\s+/).filter((t) => !/^\d+\./.test(t)) });
  }
}
for (const [name, id] of Object.entries(SAME)) {
  if (!source.some((r) => r.name === name) || !library.some((o) => o.id === id)) throw new Error(`SAME desatualizado: ${name}`);
  takenNames.set(nameKey(name), id);
}
for (const r of source) {
  r.pt = translateName(r.name);
  r.keys = [nameKey(r.name), nameKey(r.pt)];
  r.position = positions(r.moves).at(-1);
}

// Basta uma das linhas de um nome cair na biblioteca para o nome inteiro ser repetido.
const inLibrary = new Map();
for (const r of source) {
  const id = r.keys.map((k) => takenNames.get(k)).find(Boolean) ?? takenPositions.get(r.position);
  if (id) for (const k of r.keys) inLibrary.set(k, id);
}

const out = [];
const seen = new Set();
const ids = new Set(library.map((o) => o.id));
const skipped = { sameName: 0, library: [] };
for (const r of [...source].sort((a, b) => a.moves.length - b.moves.length)) {
  const id = r.keys.map((k) => inLibrary.get(k)).find(Boolean);
  if (id) {
    skipped.library.push(`${r.name} = ${id}`);
    continue;
  }
  if (r.keys.some((k) => seen.has(k))) {
    skipped.sameName++;
    continue;
  }
  for (const k of r.keys) seen.add(k);
  const own = slug(r.name);
  const newId = ids.has(own) ? `${own}-lichess` : own;
  ids.add(newId);
  out.push([newId, r.pt, r.name, r.eco, r.moves.join(' ')]);
}

const rows = out.sort((a, b) => a[3].localeCompare(b[3]) || (a[1] < b[1] ? -1 : 1));
writeFileSync('src/data/catalog.json', `[\n${rows.map((r) => JSON.stringify(r)).join(',\n')}\n]\n`);
if (process.argv[3] === '-v') console.log(skipped.library.join('\n'));
console.log(`${source.length} no Lichess; ${skipped.sameName} com nome repetido; ${skipped.library.length} já na biblioteca; ${rows.length} novas`);
