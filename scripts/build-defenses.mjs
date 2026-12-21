// Calcula a melhor defesa contra cada abertura de brancas e grava src/data/defenses.json.
// Com --catalogo, faz o mesmo para as aberturas do Lichess e grava src/data/catalog-defenses.json.
// Uso: node scripts/build-defenses.mjs [--catalogo] [nós por posição]
//
// A posição-chave é a do lance que dá nome à abertura. O Stockfish avalia as respostas das pretas.
// Se uma defesa da biblioteca passa pela posição e sua resposta fica a até MARGIN da melhor,
// ela é a escolhida; senão, grava a linha do motor.
import { readFileSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { Chess } from 'chess.js';
import { openingNames } from '../src/lib/opening-name.ts';

const CATALOG = process.argv.includes('--catalogo');
const NODES = Number(process.argv.slice(2).find((a) => /^\d+$/.test(a)) ?? (CATALOG ? 600_000 : 1_500_000));
const WORKERS = CATALOG ? 12 : 6;
const MARGIN = 10;
/** Quanto a linha da biblioteca pode terminar pior para as pretas do que a posição-chave. */
const MAX_DRIFT = 50;
const LINE_PLIES = 8;
/** Lances até a posição-chave, quando o nome da abertura vem antes do momento de se defender. */
const KEY_PLY = { fegatello: 9, harrwitz: 9, 'catala-fechada': 11, 'inglesa-simetrica': 3, 'gambito-alien': 13 };
/** Linhas da biblioteca que o motor acha arriscadas demais para recomendar aqui. */
const SKIP = { 'ataque-iugoslavo': 'siciliana-dragdorf' };

const all = JSON.parse(readFileSync('src/data/openings.json', 'utf8'));
const key = (fen) => fen.split(' ').slice(0, 4).join(' ');

function keyPly(o) {
  if (KEY_PLY[o.id]) return KEY_PLY[o.id];
  const name = openingNames(o.moves).white;
  for (let n = 1; n < o.moves.length; n += 2) if (openingNames(o.moves.slice(0, n)).white === name) return n;
  throw new Error(`sem posição-chave: ${o.id}`);
}

const blackLines = all
  .filter((o) => o.side === 'black')
  .map((o) => {
    const c = new Chess();
    const keys = o.moves.map((m) => (c.move(m), key(c.fen())));
    return { id: o.id, moves: o.moves, keys, end: c.fen() };
  });

function engine() {
  const p = spawn(process.execPath, ['node_modules/stockfish/bin/stockfish-19-lite-single.js']);
  let buf = '';
  let onLine = () => {};
  p.stdout.on('data', (d) => {
    buf += d;
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      onLine(buf.slice(0, i));
      buf = buf.slice(i + 1);
    }
  });
  /** Linhas do motor, a melhor primeiro; cp do ponto de vista das brancas. */
  const search = (fen, multipv, nodes) =>
    new Promise((resolve) => {
      const lines = [];
      const sign = fen.split(' ')[1] === 'w' ? 1 : -1;
      onLine = (l) => {
        const m = l.match(/multipv (\d+) score (cp|mate) (-?\d+).* pv (.+)/);
        if (m && !l.includes('bound')) lines[m[1] - 1] = { cp: sign * (m[2] === 'cp' ? +m[3] : Math.sign(+m[3]) * 10000), pv: m[4].trim().split(' ') };
        if (l.startsWith('bestmove')) resolve(lines);
      };
      p.stdin.write(`ucinewgame\nsetoption name MultiPV value ${multipv}\nposition fen ${fen}\ngo nodes ${nodes}\n`);
    });
  return { search, quit: () => p.kill() };
}

const catalog = () =>
  JSON.parse(readFileSync('src/data/catalog.json', 'utf8'))
    .map((r) => ({ id: r[0], moves: r[4].split(' ') }))
    .filter((o) => o.moves.length % 2 === 1);
const queue = CATALOG ? catalog() : all.filter((o) => o.side === 'white');
/** Avaliação do fim de cada linha da biblioteca, usada por várias aberturas. */
const ends = new Map();
const order = queue.map((o) => o.id);
const found = {};
async function worker() {
  const e = engine();
  let o;
  while ((o = queue.shift())) {
    const ply = CATALOG ? o.moves.length : keyPly(o);
    const c = new Chess();
    for (const m of o.moves.slice(0, ply)) c.move(m);
    if (c.isGameOver()) continue;
    const fen = c.fen();
    const lines = await e.search(fen, 5, NODES);
    const best = lines[0].cp;
    const san = (uci) => new Chess(fen).move(uci).san;
    const replies = new Map(lines.map((l) => [san(l.pv[0]), l.cp]));
    const options = [];
    for (const b of blackLines) {
      const at = b.keys.indexOf(key(fen));
      const reply = at >= 0 ? b.moves[at + 1] : undefined;
      if (!reply || SKIP[o.id] === b.id || !replies.has(reply) || replies.get(reply) > best + MARGIN) continue;
      if (!ends.has(b.id)) ends.set(b.id, (await e.search(b.end, 1, NODES / 5))[0].cp);
      const end = ends.get(b.id);
      if (end <= best + MAX_DRIFT) options.push({ id: b.id, reply, cp: replies.get(reply), end });
    }
    options.sort((x, y) => x.cp - y.cp || x.end - y.end);
    const line = lines[0].pv.slice(0, LINE_PLIES).map((u) => c.move(u).san);
    while (!options.length && line.length < LINE_PLIES && !c.isGameOver()) {
      const [next] = await e.search(c.fen(), 1, NODES / 4);
      for (const u of next.pv.slice(0, LINE_PLIES - line.length)) line.push(c.move(u).san);
    }
    found[o.id] = options.length ? { ply, opening: options[0].id } : { ply, line, cp: best };
    console.log(
      `${o.id} | ${o.moves.slice(0, ply).join(' ')} | ${best} ${line.slice(0, 3).join(' ')} | ` +
        options.map((x) => `${x.id}(${x.reply} ${x.cp}/${x.end})`).join(', '),
    );
  }
  e.quit();
}
await Promise.all(Array.from({ length: WORKERS }, worker));
if (CATALOG) {
  const rows = order
    .filter((id) => found[id])
    .map((id) => `${JSON.stringify(id)}:${JSON.stringify(found[id].opening ?? [found[id].line.join(' '), found[id].cp])}`);
  writeFileSync('src/data/catalog-defenses.json', `{\n${rows.join(',\n')}\n}\n`);
} else {
  writeFileSync('src/data/defenses.json', JSON.stringify(Object.fromEntries(order.map((id) => [id, found[id]])), null, 1) + '\n');
}
