/**
 * Analisa com Stockfish (Node) cada posição das partidas da aba História.
 * Uso: node scripts/analyze-history.ts [--workers 8] [--depth 12] [--limit N]
 * Pode ser interrompido e rodado de novo: pula partidas que já têm a análise completa.
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import type { ChildProcessWithoutNullStreams } from 'node:child_process';
import { Chess } from 'chess.js';
import { collectEval, needsAnalysis } from '../src/lib/history-analyze.ts';
import type { HistoryGame, PositionEval } from '../src/lib/history.ts';

function arg(name: string, def: number): number {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? Number(process.argv[i + 1]) : def;
}

const WORKERS = arg('workers', 8);
const DEPTH = arg('depth', 12);
const LIMIT = arg('limit', Infinity);
const ENGINE = path.resolve('node_modules/stockfish/bin/stockfish-19-lite-single.js');
const DIR = path.resolve('public/history/games');

class Uci {
  private proc: ChildProcessWithoutNullStreams;
  private buf = '';
  private waiter: ((line: string) => void) | null = null;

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

  /** Manda o comando e junta as linhas até uma que satisfaça `done`. */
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
    this.send('setoption name MultiPV value 2');
    this.send('setoption name Hash value 32');
    await this.run('isready', (l) => l === 'readyok');
  }

  async newGame() {
    this.send('ucinewgame');
    await this.run('isready', (l) => l === 'readyok');
  }

  async evalFen(fen: string): Promise<PositionEval> {
    this.send(`position fen ${fen}`);
    const lines = await this.run(`go depth ${DEPTH}`, (l) => l.startsWith('bestmove'));
    return collectEval(lines, fen);
  }

  quit() {
    this.send('quit');
  }
}

async function analyzeGame(uci: Uci, g: HistoryGame): Promise<PositionEval[]> {
  await uci.newGame();
  const c = new Chess();
  const evals: PositionEval[] = [await uci.evalFen(c.fen())];
  for (const san of g.moves) {
    c.move(san);
    evals.push(await uci.evalFen(c.fen()));
  }
  return evals;
}

const files = fs.readdirSync(DIR).filter((f) => f.endsWith('.json')).sort();
const todo = files
  .filter((f) => needsAnalysis(JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')) as HistoryGame))
  .slice(0, LIMIT);
console.log(`${files.length} partidas; ${todo.length} para analisar (profundidade ${DEPTH}, ${WORKERS} processos)`);

let next = 0;
let done = 0;
const start = Date.now();

async function worker() {
  const uci = new Uci();
  await uci.init();
  while (next < todo.length) {
    const file = path.join(DIR, todo[next++]);
    const g = JSON.parse(fs.readFileSync(file, 'utf8')) as HistoryGame;
    g.evals = await analyzeGame(uci, g);
    fs.writeFileSync(file, JSON.stringify(g));
    done++;
    if (done % 20 === 0 || done === todo.length) {
      const s = (Date.now() - start) / 1000;
      console.log(`${done}/${todo.length} (${s.toFixed(0)} s)`);
    }
  }
  uci.quit();
}

await Promise.all(Array.from({ length: Math.min(WORKERS, todo.length) }, worker));
console.log('Pronto.');
