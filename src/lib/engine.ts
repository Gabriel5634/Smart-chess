import { Chess } from 'chess.js';
import { parseBestMove, parseInfo } from './uci';
import type { Score } from './uci';

export type { Score } from './uci';

export type EngineLine = { score: Score; pv: string[] };
/** `score`/`pv` = melhor linha; `lines` = as N melhores (MultiPV), da melhor para a pior. */
export type AnalysisResult = { score: Score; pv: string[]; bestMove: string; lines: EngineLine[] };

const ENGINE_URL = `${import.meta.env.BASE_URL}stockfish/stockfish-19-lite-single.js`;

function whiteToMove(fen: string): boolean {
  return fen.split(' ')[1] !== 'b';
}

/** Converte a avaliação (dada pelo lado a jogar) para o ponto de vista das brancas. */
function toWhite(score: Score, fen: string): Score {
  if (whiteToMove(fen)) return score;
  return 'cp' in score ? { cp: -score.cp } : { mate: -score.mate };
}

/** Avaliação de uma posição sem lances (mate ou afogamento), do ponto de vista das brancas. */
function terminalScore(fen: string): Score {
  try {
    const c = new Chess(fen);
    if (c.isCheckmate()) return { cp: whiteToMove(fen) ? -100000 : 100000 };
  } catch {
    /* FEN inválido: trata como empate */
  }
  return { cp: 0 };
}

type Job = { onLine: (line: string) => void };

/** Stockfish em Web Worker. Um pedido por vez; um novo pedido interrompe o anterior. */
export class Engine {
  private worker: Worker;
  private ready: Promise<void>;
  private queue: Promise<unknown> = Promise.resolve();
  private job: Job | null = null;
  private busy = false;

  private constructor(worker: Worker) {
    this.worker = worker;
    this.worker.onmessage = (e: MessageEvent) => {
      const text = typeof e.data === 'string' ? e.data : String(e.data);
      for (const line of text.split('\n')) this.job?.onLine(line.trim());
    };
    this.ready = this.request('uci', (l) => l === 'uciok').then(() =>
      this.request('isready', (l) => l === 'readyok'),
    ).then(() => undefined);
  }

  static create(): Engine {
    return new Engine(new Worker(ENGINE_URL));
  }

  private request(cmd: string, done: (line: string) => boolean): Promise<string> {
    return new Promise((resolve) => {
      this.job = {
        onLine: (line) => {
          if (done(line)) {
            this.job = null;
            resolve(line);
          }
        },
      };
      this.worker.postMessage(cmd);
    });
  }

  private run<T>(task: () => Promise<T>): Promise<T> {
    if (this.busy) this.worker.postMessage('stop');
    const next = this.queue.then(async () => {
      await this.ready;
      this.busy = true;
      try {
        return await task();
      } finally {
        this.busy = false;
      }
    });
    this.queue = next.catch(() => undefined);
    return next;
  }

  private search(fen: string, go: string): Promise<AnalysisResult> {
    return new Promise((resolve) => {
      const lines = new Map<number, EngineLine>();
      this.job = {
        onLine: (line) => {
          const info = parseInfo(line);
          if (info) {
            lines.set(info.multipv, { score: info.score, pv: info.pv });
            return;
          }
          if (line.startsWith('bestmove')) {
            this.job = null;
            const best = parseBestMove(line);
            if (!best) {
              const score = terminalScore(fen);
              resolve({ score, pv: [], bestMove: '', lines: [{ score, pv: [] }] });
              return;
            }
            const sorted = [...lines.entries()]
              .sort((a, b) => a[0] - b[0])
              .map(([, l]) => ({ score: toWhite(l.score, fen), pv: l.pv }));
            const top = sorted[0] ?? { score: { cp: 0 }, pv: [best] };
            resolve({ score: top.score, pv: top.pv.length ? top.pv : [best], bestMove: best, lines: sorted.length ? sorted : [top] });
          }
        },
      };
      this.worker.postMessage(`position fen ${fen}`);
      this.worker.postMessage(go);
    });
  }

  /** Avalia a posição. Avaliação sempre do ponto de vista das brancas. */
  analyze(fen: string, depth: number, multipv = 1): Promise<AnalysisResult> {
    return this.run(() => {
      this.worker.postMessage('setoption name Skill Level value 20');
      this.worker.postMessage(`setoption name MultiPV value ${multipv}`);
      return this.search(fen, `go depth ${depth}`);
    });
  }

  /** Escolhe um lance (UCI) com força limitada. */
  play(fen: string, skill: number, movetimeMs: number): Promise<string> {
    return this.run(async () => {
      this.worker.postMessage(`setoption name Skill Level value ${skill}`);
      this.worker.postMessage('setoption name MultiPV value 1');
      const r = await this.search(fen, `go movetime ${movetimeMs}`);
      return r.bestMove;
    });
  }

  stop(): void {
    if (this.busy) this.worker.postMessage('stop');
  }

  terminate(): void {
    this.job = null;
    this.worker.terminate();
  }
}
