import { Chess } from 'chess.js';
import { parseBestMove, parseInfo } from './uci';
import type { Score } from './uci';
import { fullStrengthCommands, goCommand } from './levels';
import type { SearchSpec } from './levels';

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

type Job = { onLine: (line: string) => void; fail: (err: EngineError) => void };

/** Falha do motor: o Worker quebrou, não carregou ou parou de responder. */
export class EngineError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'EngineError';
  }
}

export type EngineTimeouts = {
  /** Tempo máximo para o motor iniciar (carregar o WASM e responder ao UCI). */
  initMs: number;
  /** Folga máxima de uma busca. A espera de `play` é o `movetime` somado a esta folga. */
  searchMs: number;
};

function abortError(): Error {
  return new DOMException('Pedido cancelado.', 'AbortError');
}

const DEFAULT_TIMEOUTS: EngineTimeouts = { initMs: 30_000, searchMs: 120_000 };

/**
 * Stockfish em Web Worker. Um pedido por vez; um novo pedido interrompe o anterior.
 * Se o Worker falhar ou ficar mudo, o pedido é rejeitado com EngineError
 * e o próximo pedido cria um Worker novo.
 */
export class Engine {
  private worker: Worker | null = null;
  private ready: Promise<void> = Promise.resolve();
  private queue: Promise<unknown> = Promise.resolve();
  private job: Job | null = null;
  private busy = false;
  /** A busca atual recebeu stop: o bestmove que vier é parcial e não vale como resultado. */
  private interrupted = false;
  private closed = false;

  private constructor(
    private factory: () => Worker,
    private timeouts: EngineTimeouts,
  ) {}

  static create(
    factory: () => Worker = () => new Worker(ENGINE_URL),
    timeouts: Partial<EngineTimeouts> = {},
  ): Engine {
    return new Engine(factory, { ...DEFAULT_TIMEOUTS, ...timeouts });
  }

  /** Cria o Worker e faz o aperto de mão UCI, se ainda não houver um Worker vivo. */
  private boot(): Promise<void> {
    if (this.worker) return this.ready;
    let w: Worker;
    try {
      w = this.factory();
    } catch {
      return Promise.reject(new EngineError('Não foi possível iniciar o Stockfish neste navegador.'));
    }
    this.worker = w;
    w.onmessage = (e: MessageEvent) => {
      if (w !== this.worker) return;
      const text = typeof e.data === 'string' ? e.data : String(e.data);
      for (const line of text.split('\n')) this.job?.onLine(line.trim());
    };
    w.onerror = (e) => {
      e?.preventDefault?.();
      if (w === this.worker) this.crash('O Stockfish parou de funcionar.');
    };
    w.onmessageerror = () => {
      if (w === this.worker) this.crash('O Stockfish enviou uma mensagem inválida.');
    };
    this.ready = this.request('uci', (l) => l === 'uciok', this.timeouts.initMs)
      .then(() => this.request('isready', (l) => l === 'readyok', this.timeouts.initMs))
      .then(() => undefined);
    return this.ready;
  }

  /** Descarta o Worker atual e rejeita o pedido em andamento. */
  private crash(message: string) {
    const job = this.job;
    this.job = null;
    this.busy = false;
    try {
      this.worker?.terminate();
    } catch {
      /* já morto */
    }
    this.worker = null;
    job?.fail(new EngineError(message));
  }

  private post(cmd: string) {
    this.worker?.postMessage(cmd);
  }

  /** Espera uma linha que satisfaça `done`; rejeita se o tempo acabar ou o motor quebrar. */
  private expect<T>(
    timeoutMs: number,
    send: () => void,
    handle: (line: string, resolve: (v: T) => void, reject: (err: Error) => void) => void,
  ): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(
        () => this.crash('O Stockfish não respondeu a tempo.'),
        timeoutMs,
      );
      this.job = {
        onLine: (line) =>
          handle(
            line,
            (v) => {
              clearTimeout(timer);
              this.job = null;
              resolve(v);
            },
            (err) => {
              clearTimeout(timer);
              this.job = null;
              reject(err);
            },
          ),
        fail: (err) => {
          clearTimeout(timer);
          reject(err);
        },
      };
      send();
    });
  }

  private request(cmd: string, done: (line: string) => boolean, timeoutMs: number): Promise<string> {
    return this.expect<string>(
      timeoutMs,
      () => this.post(cmd),
      (line, resolve) => {
        if (done(line)) resolve(line);
      },
    );
  }

  /**
   * Põe o pedido na fila. Com `signal`, o pedido cancelado antes de começar nem chega ao motor;
   * cancelado durante a busca, manda `stop` e rejeita na hora com AbortError.
   */
  private run<T>(task: () => Promise<T>, signal?: AbortSignal): Promise<T> {
    this.stop();
    const work = this.queue.then(async () => {
      if (signal?.aborted) throw abortError();
      if (this.closed) throw new EngineError('O motor foi encerrado.');
      await this.boot();
      if (signal?.aborted) throw abortError();
      this.busy = true;
      // Um stop de um pedido antigo não vale para este.
      this.interrupted = false;
      try {
        return await task();
      } finally {
        this.busy = false;
      }
    });
    this.queue = work.catch(() => undefined);
    if (!signal) return work;
    return new Promise<T>((resolve, reject) => {
      const onAbort = () => {
        this.stop();
        reject(abortError());
      };
      if (signal.aborted) onAbort();
      else signal.addEventListener('abort', onAbort, { once: true });
      work.then(resolve, reject).finally(() => signal.removeEventListener('abort', onAbort));
    });
  }

  private search(fen: string, go: string, timeoutMs: number): Promise<AnalysisResult> {
    const lines = new Map<number, EngineLine>();
    return this.expect<AnalysisResult>(
      timeoutMs,
      () => {
        this.interrupted = false;
        this.post(`position fen ${fen}`);
        this.post(go);
      },
      (line, resolve, reject) => {
        const info = parseInfo(line);
        if (info) {
          lines.set(info.multipv, { score: info.score, pv: info.pv });
          return;
        }
        if (!line.startsWith('bestmove')) return;
        // Busca cortada por stop: o lance é de uma busca incompleta.
        if (this.interrupted) {
          reject(abortError());
          return;
        }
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
        resolve({
          score: top.score,
          pv: top.pv.length ? top.pv : [best],
          bestMove: best,
          lines: sorted.length ? sorted : [top],
        });
      },
    );
  }

  /** Avalia a posição. Avaliação sempre do ponto de vista das brancas. */
  analyze(fen: string, depth: number, multipv = 1, signal?: AbortSignal): Promise<AnalysisResult> {
    return this.run(() => {
      for (const cmd of fullStrengthCommands(multipv)) this.post(cmd);
      return this.search(fen, `go depth ${depth}`, this.timeouts.searchMs);
    }, signal);
  }

  /** Começo de partida: limpa a memória (hash) da partida anterior. */
  newGame(): Promise<void> {
    return this.run(async () => {
      this.post('ucinewgame');
      await this.request('isready', (l) => l === 'readyok', this.timeouts.initMs);
    });
  }

  /**
   * Os `spec.multipv` melhores lances, com força total e limites que não dependem da máquina.
   * Quem escolhe entre eles é o move-select. Avaliações do ponto de vista das brancas.
   */
  candidates(fen: string, spec: SearchSpec, signal?: AbortSignal): Promise<AnalysisResult> {
    return this.run(async () => {
      for (const cmd of fullStrengthCommands(spec.multipv)) this.post(cmd);
      // Garante que as opções foram aplicadas antes da busca.
      await this.request('isready', (l) => l === 'readyok', this.timeouts.initMs);
      if (this.interrupted) throw abortError();
      return this.search(fen, goCommand(spec), this.timeouts.searchMs);
    }, signal);
  }

  /** Interrompe a busca em andamento; ela rejeita com AbortError em vez de devolver um lance parcial. */
  stop(): void {
    if (!this.busy) return;
    this.interrupted = true;
    this.post('stop');
  }

  terminate(): void {
    this.closed = true;
    const job = this.job;
    this.job = null;
    this.worker?.terminate();
    this.worker = null;
    job?.fail(new EngineError('O motor foi encerrado.'));
  }
}
