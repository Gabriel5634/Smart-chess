// Gera public/puzzles/rXXXX.json a partir da base aberta do Lichess (CC0).
// Uso: node scripts/build-puzzles.mjs
import { createWriteStream, createReadStream, existsSync, mkdirSync, writeFileSync, renameSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import zlib from 'node:zlib';

const URL = 'https://database.lichess.org/lichess_db_puzzle.csv.zst';
const CACHE_DIR = '.puzzle-cache';
const CACHE = `${CACHE_DIR}/lichess_db_puzzle.csv.zst`;
const OUT = 'public/puzzles';
const MIN = 600;
const MAX = 2800;
const STEP = 200;
const PER_BUCKET = 900;
const CANDIDATES_PER_BUCKET = 8000;
// Temas que o filtro da tela usa: cada faixa tenta ter alguns de cada.
const THEMES = ['mateIn1', 'mateIn2', 'mateIn3', 'fork', 'pin', 'skewer', 'sacrifice', 'endgame',
  'discoveredAttack', 'hangingPiece', 'backRankMate', 'promotion'];
const MIN_PER_THEME = 40;

async function download() {
  if (existsSync(CACHE)) return;
  mkdirSync(CACHE_DIR, { recursive: true });
  console.log('Baixando', URL);
  const res = await fetch(URL);
  if (!res.ok || !res.body) throw new Error(`download falhou: ${res.status}`);
  await pipeline(Readable.fromWeb(res.body), createWriteStream(`${CACHE}.part`));
  renameSync(`${CACHE}.part`, CACHE);
}

// Gerador pseudoaleatório com semente fixa: a seleção é reproduzível.
function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

async function main() {
  await download();
  const buckets = new Map();
  for (let r = MIN; r < MAX; r += STEP) buckets.set(r, []);
  const rand = rng(42);

  const input = createReadStream(CACHE).pipe(zlib.createZstdDecompress());
  const lines = createInterface({ input, crlfDelay: Infinity });
  let header = true;
  let seen = 0;
  for await (const line of lines) {
    if (header) { header = false; continue; }
    seen++;
    const [id, fen, moves, rating, deviation, popularity, plays, themes] = line.split(',');
    const r = Number(rating);
    if (r < MIN || r >= MAX) continue;
    if (Number(popularity) < 80 || Number(plays) < 500 || Number(deviation) > 100) continue;
    const key = MIN + Math.floor((r - MIN) / STEP) * STEP;
    const list = buckets.get(key);
    const p = { id, fen, moves: moves.split(' '), rating: r, themes: themes.split(' ').filter(Boolean) };
    // Amostragem por reservatório para não depender da ordem do arquivo.
    if (list.length < CANDIDATES_PER_BUCKET) list.push(p);
    else {
      const j = Math.floor(rand() * seen);
      if (j < CANDIDATES_PER_BUCKET) list[j] = p;
    }
  }

  mkdirSync(OUT, { recursive: true });
  let total = 0;
  for (const [key, cands] of buckets) {
    const chosen = new Map();
    for (const theme of THEMES) {
      let n = 0;
      for (const p of cands) {
        if (n >= MIN_PER_THEME) break;
        if (p.themes.includes(theme)) {
          if (!chosen.has(p.id)) chosen.set(p.id, p);
          n++;
        }
      }
    }
    for (const p of cands) {
      if (chosen.size >= PER_BUCKET) break;
      chosen.set(p.id, p);
    }
    const arr = [...chosen.values()].slice(0, PER_BUCKET);
    const name = `r${String(key).padStart(4, '0')}.json`;
    writeFileSync(`${OUT}/${name}`, JSON.stringify(arr));
    total += arr.length;
    console.log(name, arr.length);
  }
  console.log('total', total, 'linhas lidas', seen);
}

main().catch((e) => { console.error(e); process.exit(1); });
