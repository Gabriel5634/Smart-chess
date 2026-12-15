import { Chess } from 'chess.js';
import type { Engine, Score } from './engine';

export type Judgment = 'imprecisão' | 'erro' | 'capivarada' | null;

export type AnalyzedPosition = {
  fen: string;
  score: Score;
  bestMove: string;
  pv: string[];
  /** Avaliação do lance que levou a esta posição (null na posição inicial). */
  judgment: Judgment;
};

const MATE_CP = 100000;

export function scoreToCp(s: Score): number {
  if ('cp' in s) return s.cp;
  return s.mate > 0 ? MATE_CP - s.mate : -MATE_CP - s.mate;
}

/** Chance de vitória das brancas, de −1 a 1 (fórmula do Lichess). */
export function winChance(cp: number): number {
  const c = Math.max(-MATE_CP, Math.min(MATE_CP, cp));
  const v = 2 / (1 + Math.exp(-0.00368208 * c)) - 1;
  return Object.is(v, -0) ? 0 : v;
}

/** Classifica um lance pela chance de vitória perdida por quem jogou. */
export function classifyMove(before: Score, after: Score, mover: 'white' | 'black'): Judgment {
  const sign = mover === 'white' ? 1 : -1;
  const loss = (sign * (winChance(scoreToCp(before)) - winChance(scoreToCp(after)))) / 2;
  if (loss >= 0.3) return 'capivarada';
  if (loss >= 0.2) return 'erro';
  if (loss >= 0.1) return 'imprecisão';
  return null;
}

export type PgnParse =
  | { ok: true; moves: string[]; headers: Record<string, string>; startFen?: string }
  | { ok: false; error: string };

export function parsePgnSafe(pgn: string): PgnParse {
  if (!pgn.trim()) return { ok: false, error: 'PGN vazio' };
  try {
    const c = new Chess();
    c.loadPgn(pgn);
    const moves = c.history();
    if (moves.length === 0) return { ok: false, error: 'PGN sem lances' };
    const headers: Record<string, string> = {};
    for (const [k, v] of Object.entries(c.getHeaders())) {
      if (v && !/^[?.*]+$/.test(v)) headers[k] = v;
    }
    const startFen = headers.FEN;
    return startFen ? { ok: true, moves, headers, startFen } : { ok: true, moves, headers };
  } catch {
    return { ok: false, error: 'PGN inválido' };
  }
}

/** Avalia a posição inicial e cada posição após cada lance. */
export async function analyzeGame(
  engine: Engine,
  sanMoves: string[],
  depth: number,
  onProgress: (i: number, total: number, partial: AnalyzedPosition[]) => void,
  startFen?: string,
  signal?: AbortSignal,
): Promise<AnalyzedPosition[]> {
  const c = startFen ? new Chess(startFen) : new Chess();
  const fens = [c.fen()];
  for (const m of sanMoves) {
    c.move(m);
    fens.push(c.fen());
  }
  const out: AnalyzedPosition[] = [];
  for (let i = 0; i < fens.length; i++) {
    if (signal?.aborted) throw new DOMException('Análise cancelada.', 'AbortError');
    const r = await engine.analyze(fens[i], depth, 1, signal);
    if (signal?.aborted) throw new DOMException('Análise cancelada.', 'AbortError');
    const judgment =
      i === 0 ? null : classifyMove(out[i - 1].score, r.score, turnOf(fens[i - 1]));
    out.push({ fen: fens[i], score: r.score, bestMove: r.bestMove, pv: r.pv, judgment });
    onProgress(i + 1, fens.length, out);
  }
  return out;
}

function turnOf(fen: string): 'white' | 'black' {
  return fen.split(' ')[1] === 'b' ? 'black' : 'white';
}
