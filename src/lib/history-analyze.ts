/** Parte testável da análise pronta da aba História (usada por scripts/analyze-history.ts). */
import { Chess } from 'chess.js';
import { parseBestMove, parseInfo } from './uci.ts';
import type { Score } from './uci.ts';
import type { HistoryGame, PositionEval } from './history.ts';

const PV_MAX = 6;

function whiteToMove(fen: string): boolean {
  return fen.split(' ')[1] !== 'b';
}

function toWhite(s: Score, fen: string): Score {
  if (whiteToMove(fen)) return s;
  return 'cp' in s ? { cp: -s.cp } : { mate: -s.mate };
}

/** Converte a saída UCI de uma busca (até o bestmove) na avaliação gravada. */
export function collectEval(lines: string[], fen: string): PositionEval {
  const byPv = new Map<number, { score: Score; pv: string[] }>();
  let best: string | null = null;
  for (const line of lines) {
    const info = parseInfo(line);
    if (info) byPv.set(info.multipv, { score: info.score, pv: info.pv });
    else if (line.startsWith('bestmove')) best = parseBestMove(line);
  }
  if (!best) {
    let s: Score = { cp: 0 };
    try {
      const c = new Chess(fen);
      if (c.isCheckmate()) s = { cp: whiteToMove(fen) ? -100000 : 100000 };
    } catch {
      /* FEN inválido: empate */
    }
    return { s, b: '', pv: [] };
  }
  const first = byPv.get(1);
  const second = byPv.get(2);
  const out: PositionEval = {
    s: first ? toWhite(first.score, fen) : { cp: 0 },
    b: best,
    pv: (first?.pv.length ? first.pv : [best]).slice(0, PV_MAX),
  };
  if (second) out.s2 = toWhite(second.score, fen);
  return out;
}

export function needsAnalysis(g: HistoryGame): boolean {
  return g.evals.length !== g.moves.length + 1;
}
