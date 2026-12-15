import { Chess } from 'chess.js';

/**
 * randomMoveChance: chance de o motor jogar um lance legal qualquer, para que
 * os níveis mais baixos cometam erros como um iniciante.
 */
export type Level = { level: number; skill: number; movetimeMs: number; randomMoveChance: number };

/** Nível 1 = muito fraco (vencível por iniciante); nível 8 = força máxima do build lite. */
export const LEVELS: Level[] = [
  { level: 1, skill: 0, movetimeMs: 50, randomMoveChance: 0.35 },
  { level: 2, skill: 3, movetimeMs: 100, randomMoveChance: 0.15 },
  { level: 3, skill: 6, movetimeMs: 150, randomMoveChance: 0 },
  { level: 4, skill: 9, movetimeMs: 250, randomMoveChance: 0 },
  { level: 5, skill: 12, movetimeMs: 400, randomMoveChance: 0 },
  { level: 6, skill: 15, movetimeMs: 700, randomMoveChance: 0 },
  { level: 7, skill: 18, movetimeMs: 1000, randomMoveChance: 0 },
  { level: 8, skill: 20, movetimeMs: 1500, randomMoveChance: 0 },
];

export function pickRandomMove(fen: string, rand: () => number = Math.random): string {
  const moves = new Chess(fen).moves({ verbose: true });
  const m = moves[Math.floor(rand() * moves.length)];
  return m.from + m.to + (m.promotion ?? '');
}
