/**
 * Calibração dos níveis: partidas reais entre níveis (e contra referências do próprio Stockfish),
 * com o mesmo Stockfish 19 Lite do site e o mesmo código de escolha de lance (opponent.ts).
 *
 * Uso:
 *   node scripts/calibrate.ts --pairs L1-L2,L2-L3 --games 100 [--workers 7] [--seed 1]
 *                             [--out docs/calibration/games.jsonl]
 * Jogadores: L1..L8 (níveis do site), E<elo> (UCI_LimitStrength + UCI_Elo, ex. E1500), SF (força total).
 * Cada aberetura é jogada com as duas cores. Os resultados são acrescentados ao arquivo (pode retomar).
 * O relatório sai de scripts/calibration-report.ts.
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import type { ChildProcessWithoutNullStreams } from 'node:child_process';
import { Chess } from 'chess.js';
import { parseBestMove, parseInfo } from '../src/lib/uci.ts';
import type { Score } from '../src/lib/uci.ts';
import { fullStrengthCommands, goCommand } from '../src/lib/levels.ts';
import type { SearchSpec } from '../src/lib/levels.ts';
import { chooseMove } from '../src/lib/opponent.ts';
import type { CandidateSource } from '../src/lib/opponent.ts';
import { seededRng } from '../src/lib/move-select.ts';
import type { CandidateLine, MoveKind } from '../src/lib/move-select.ts';
import { scoreToCp } from '../src/lib/analysis.ts';

function arg(name: string, def: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : def;
}

const PAIRS = arg('pairs', 'L1-L2').split(',').map((p) => p.split('-') as [string, string]);
const GAMES = Number(arg('games', '20'));
const WORKERS = Number(arg('workers', '7'));
const SEED = Number(arg('seed', '1'));
const OUT = path.resolve(arg('out', 'docs/calibration/games.jsonl'));
/** Nós por lance das referências E<elo> e SF. Fixo, para não depender da máquina. */
const ANCHOR_NODES = Number(arg('anchor-nodes', '400000'));
const ENGINE = path.resolve('node_modules/stockfish/bin/stockfish-19-lite-single.js');
const OPENINGS = (JSON.parse(fs.readFileSync('src/data/openings.json', 'utf8')) as { id: string; moves: string[] }[]).map(
  (o) => ({ id: o.id, moves: o.moves.slice(0, 8) }),
);
/** Adjudicação: quando as avaliações dos dois lados concordam em ±10 peões por 8 meios-lances seguidos. */
const ADJ_CP = 1000;
const ADJ_PLIES = 8;
const MAX_PLIES = 300;

type SearchOut = { bestMove: string; lines: CandidateLine[]; score: Score; nodes: number; ms: number };

class Uci implements CandidateSource {
  private proc: ChildProcessWithoutNullStreams;
  private buf = '';
  private waiter: ((line: string) => void) | null = null;
  /** Última busca (para medir desempenho e adjudicar). */
  last: SearchOut | null = null;

  constructor() {
    this.proc = spawn(process.execPath, [ENGINE]);
    this.proc.stdout.setEncoding('utf8');
    this.proc.stdout.on('data', (chunk: string) => {
      this.buf += chunk;
      let i;
      while ((i = this.buf.indexOf('\n')) >= 0) {
        const line = this.buf.slice(0, i).trim();
        this.buf = this.buf.slice(i + 1);
        if (line) this.waiter?.(line);
      }
    });
  }

  private send(cmd: string) {
    this.proc.stdin.write(`${cmd}\n`);
  }

  private run(cmd: string, done: (line: string) => boolean): Promise<string[]> {
    return new Promise((resolve) => {
      const lines: string[] = [];
      this.waiter = (line) => {
        lines.push(line);
        if (done(line)) {
          this.waiter = null;
          resolve(lines);
        }
      };
      this.send(cmd);
    });
  }

  async init() {
    await this.run('uci', (l) => l === 'uciok');
    await this.run('isready', (l) => l === 'readyok');
  }

  async newGame() {
    this.send('ucinewgame');
    await this.run('isready', (l) => l === 'readyok');
  }

  private async search(fen: string, options: string[], go: string): Promise<SearchOut> {
    for (const o of options) this.send(o);
    await this.run('isready', (l) => l === 'readyok');
    this.send(`position fen ${fen}`);
    const t0 = performance.now();
    const out = await this.run(go, (l) => l.startsWith('bestmove'));
    const ms = performance.now() - t0;
    const white = fen.split(' ')[1] !== 'b';
    const byPv = new Map<number, CandidateLine>();
    let nodes = 0;
    for (const l of out) {
      const n = / nodes (\d+)/.exec(l);
      if (n) nodes = Number(n[1]);
      const info = parseInfo(l);
      if (!info) continue;
      const s = info.score;
      const score: Score = white ? s : 'cp' in s ? { cp: -s.cp } : { mate: -s.mate };
      byPv.set(info.multipv, { score, pv: info.pv });
    }
    const lines = [...byPv.entries()].sort((a, b) => a[0] - b[0]).map(([, v]) => v);
    const bestMove = parseBestMove(out[out.length - 1]) ?? '';
    const r = { bestMove, lines, score: lines[0]?.score ?? { cp: 0 }, nodes, ms };
    this.last = r;
    return r;
  }

  candidates(fen: string, spec: SearchSpec) {
    return this.search(fen, fullStrengthCommands(spec.multipv), goCommand(spec));
  }

  elo(fen: string, elo: number) {
    return this.search(
      fen,
      ['setoption name MultiPV value 1', 'setoption name UCI_LimitStrength value true', `setoption name UCI_Elo value ${elo}`],
      `go nodes ${ANCHOR_NODES}`,
    );
  }

  full(fen: string) {
    return this.search(fen, fullStrengthCommands(1), `go nodes ${ANCHOR_NODES * 4}`);
  }

  quit() {
    this.send('quit');
  }
}

type PlayerStats = { moves: number; kinds: Partial<Record<MoveKind, number>>; ms: number; nodes: number; maxMs: number };
type GameRecord = {
  white: string;
  black: string;
  result: '1-0' | '0-1' | '1/2-1/2';
  reason: string;
  plies: number;
  opening: string;
  seed: number;
  stats: Record<'white' | 'black', PlayerStats>;
};

async function playerMove(uci: Uci, who: string, fen: string, rng: () => number, st: PlayerStats): Promise<string> {
  let move = '';
  if (who.startsWith('L')) {
    const choice = await chooseMove(uci, fen, Number(who.slice(1)), rng);
    move = choice?.move ?? '';
    if (choice) st.kinds[choice.kind] = (st.kinds[choice.kind] ?? 0) + 1;
  } else if (who.startsWith('E')) {
    move = (await uci.elo(fen, Number(who.slice(1)))).bestMove;
  } else {
    move = (await uci.full(fen)).bestMove;
  }
  const last = uci.last!;
  st.moves++;
  st.ms += last.ms;
  st.maxMs = Math.max(st.maxMs, last.ms);
  st.nodes += last.nodes;
  return move;
}

async function playGame(engines: [Uci, Uci], white: string, black: string, opening: { id: string; moves: string[] }, seed: number): Promise<GameRecord> {
  const c = new Chess();
  for (const san of opening.moves) c.move(san);
  await Promise.all(engines.map((e) => e.newGame()));
  const rng = seededRng(seed);
  const stats = {
    white: { moves: 0, kinds: {}, ms: 0, nodes: 0, maxMs: 0 } as PlayerStats,
    black: { moves: 0, kinds: {}, ms: 0, nodes: 0, maxMs: 0 } as PlayerStats,
  };
  const evals: number[] = [];
  // Contador próprio: c.history() refaz a lista inteira a cada chamada.
  let plies = opening.moves.length;
  let result: GameRecord['result'] | null = null;
  let reason = '';
  while (!result) {
    if (c.isGameOver()) {
      if (c.isCheckmate()) result = c.turn() === 'w' ? '0-1' : '1-0';
      else result = '1/2-1/2';
      reason = c.isCheckmate() ? 'mate' : c.isStalemate() ? 'afogamento' : c.isThreefoldRepetition() ? 'repetição' : c.isInsufficientMaterial() ? 'material' : '50 lances';
      break;
    }
    if (plies >= MAX_PLIES) {
      result = '1/2-1/2';
      reason = 'limite de lances';
      break;
    }
    const side = c.turn() === 'w' ? 'white' : 'black';
    const eng = side === 'white' ? engines[0] : engines[1];
    const who = side === 'white' ? white : black;
    const uci = await playerMove(eng, who, c.fen(), rng, stats[side]);
    if (!uci) throw new Error(`sem lance em ${c.fen()}`);
    evals.push(scoreToCp(eng.last!.score));
    c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
    plies++;
    const tail = evals.slice(-ADJ_PLIES);
    if (tail.length === ADJ_PLIES && tail.every((e) => e >= ADJ_CP)) [result, reason] = ['1-0', 'adjudicação'];
    else if (tail.length === ADJ_PLIES && tail.every((e) => e <= -ADJ_CP)) [result, reason] = ['0-1', 'adjudicação'];
  }
  return { white, black, result, reason, plies, opening: opening.id, seed, stats };
}

// Fila de partidas: cada par joga GAMES partidas, cada abertura com as duas cores.
type Job = { white: string; black: string; opening: { id: string; moves: string[] }; seed: number };
const done = new Set<string>();
if (fs.existsSync(OUT)) {
  for (const l of fs.readFileSync(OUT, 'utf8').split('\n')) {
    if (!l.trim()) continue;
    const g = JSON.parse(l) as GameRecord;
    done.add(`${g.white}|${g.black}|${g.opening}|${g.seed}`);
  }
}
const jobs: Job[] = [];
for (const [a, b] of PAIRS) {
  for (let i = 0; i < GAMES; i++) {
    const opening = OPENINGS[Math.floor(i / 2) % OPENINGS.length];
    const [white, black] = i % 2 === 0 ? [a, b] : [b, a];
    const seed = SEED * 100_000 + Math.floor(i / 2);
    if (!done.has(`${white}|${black}|${opening.id}|${seed}`)) jobs.push({ white, black, opening, seed });
  }
}
fs.mkdirSync(path.dirname(OUT), { recursive: true });
console.log(`${jobs.length} partidas a jogar (${WORKERS} em paralelo) → ${OUT}`);

let next = 0;
let finished = 0;
const t0 = Date.now();
async function worker() {
  const engines: [Uci, Uci] = [new Uci(), new Uci()];
  await Promise.all(engines.map((e) => e.init()));
  while (next < jobs.length) {
    const j = jobs[next++];
    const g = await playGame(engines, j.white, j.black, j.opening, j.seed);
    fs.appendFileSync(OUT, `${JSON.stringify(g)}\n`);
    finished++;
    if (finished % 10 === 0 || finished === jobs.length) {
      console.log(`${finished}/${jobs.length} (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
    }
  }
  engines.forEach((e) => e.quit());
}
await Promise.all(Array.from({ length: Math.min(WORKERS, jobs.length) }, worker));
console.log('Pronto.');
