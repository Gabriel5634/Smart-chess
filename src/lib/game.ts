import type { Chess } from 'chess.js';

export type GameOverReason = 'xeque-mate' | 'afogamento' | 'repetição' | '50 lances' | 'material insuficiente';
export type GameResult = '1-0' | '0-1' | '1/2-1/2';

export function gameOverReason(chess: Chess): GameOverReason | null {
  if (chess.isCheckmate()) return 'xeque-mate';
  if (chess.isStalemate()) return 'afogamento';
  if (chess.isInsufficientMaterial()) return 'material insuficiente';
  if (chess.isThreefoldRepetition()) return 'repetição';
  if (chess.isDrawByFiftyMoves()) return '50 lances';
  return null;
}

export function resultFor(chess: Chess, resignedColor?: 'white' | 'black'): GameResult | null {
  if (resignedColor) return resignedColor === 'white' ? '0-1' : '1-0';
  const reason = gameOverReason(chess);
  if (!reason) return null;
  if (reason === 'xeque-mate') return chess.turn() === 'w' ? '0-1' : '1-0';
  return '1/2-1/2';
}
