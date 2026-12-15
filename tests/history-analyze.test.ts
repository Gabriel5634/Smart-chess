import { describe, it, expect } from 'vitest';
import { collectEval, needsAnalysis } from '../src/lib/history-analyze';
import type { HistoryGame } from '../src/lib/history';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const BLACK = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';
const LINES = [
  'info depth 11 seldepth 15 multipv 1 score cp 30 nodes 1 pv d2d4',
  'info depth 12 seldepth 17 multipv 1 score cp 34 nodes 15282 nps 664434 hashfull 4 time 23 pv e2e4 e7e5 g1f3 b8c6 b1c3 g8f6 d2d4 e5d4',
  'info depth 12 seldepth 13 multipv 2 score cp 21 nodes 15282 nps 664434 hashfull 4 time 23 pv d2d4 d7d5 c2c4 e7e6',
  'bestmove e2e4 ponder e7e5',
];

describe('collectEval', () => {
  it('keeps the last line of each multipv, from White view, pv cut to 6', () => {
    expect(collectEval(LINES, START)).toEqual({
      s: { cp: 34 }, b: 'e2e4', pv: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'b1c3', 'g8f6'], s2: { cp: 21 },
    });
  });
  it('flips scores when Black is to move', () => {
    const r = collectEval(['info depth 12 multipv 1 score mate 2 pv e7e5', 'info depth 12 multipv 2 score cp 21 pv d7d5', 'bestmove e7e5'], BLACK);
    expect(r.s).toEqual({ mate: -2 });
    expect(r.s2).toEqual({ cp: -21 });
  });
  it('position without moves: mate score for the winner', () => {
    // Mate do pastor: pretas a jogar e levaram mate.
    const mated = 'r1bqkb1r/pppp1Qpp/2n2n2/4p3/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 0 4';
    expect(collectEval(['bestmove (none)'], mated)).toEqual({ s: { cp: 100000 }, b: '', pv: [] });
  });
  it('ignores bound lines', () => {
    const r = collectEval(['info depth 12 multipv 1 score cp 99 lowerbound pv a2a3', 'info depth 12 multipv 1 score cp 10 pv e2e4', 'bestmove e2e4'], START);
    expect(r.s).toEqual({ cp: 10 });
    expect(r.s2).toBeUndefined();
  });
});

describe('needsAnalysis', () => {
  const g = { moves: ['e4', 'e5'], evals: [] } as unknown as HistoryGame;
  it('true until every position has an eval', () => {
    expect(needsAnalysis(g)).toBe(true);
    expect(needsAnalysis({ ...g, evals: [1, 2, 3] } as unknown as HistoryGame)).toBe(false);
  });
});
