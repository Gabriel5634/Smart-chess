import { describe, it, expect } from 'vitest';
import { chooseFrom, describeCandidates, materialLoss, seededRng, selectMove } from '../src/lib/move-select';
import type { CandidateLine, ErrorProfile } from '../src/lib/move-select';

// Brancas a jogar; o cavalo preto em f6 vigia h5, então Dh5 entrega a dama.
const QUEEN_FEN = 'rnbqkb1r/pppppppp/5n2/8/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 1 2';
const LINES: CandidateLine[] = [
  { score: { cp: 30 }, pv: ['g1f3', 'b8c6'] },
  { score: { cp: 22 }, pv: ['b1c3', 'e7e5'] },
  { score: { cp: 5 }, pv: ['d2d3', 'd7d5'] },
  { score: { cp: -40 }, pv: ['a2a3', 'd7d5'] },
  { score: { cp: -120 }, pv: ['g2g4', 'f6g4'] },
  { score: { cp: -900 }, pv: ['d1h5', 'f6h5'] },
];

const BASE: ErrorProfile = {
  errorRate: 0.3,
  tacticalRate: 0,
  tau: 0.08,
  maxDelta: 0.6,
  maxTacticalDelta: 1,
  materialScale: 4,
  alwaysMateInOne: true,
};

function tally(fen: string, lines: CandidateLine[], p: ErrorProfile, n = 4000, seed = 1) {
  const rng = seededRng(seed);
  const cands = describeCandidates(fen, lines);
  const count: Record<string, number> = {};
  const kinds: Record<string, number> = {};
  for (let i = 0; i < n; i++) {
    const c = chooseFrom(cands, p, rng);
    count[c.move] = (count[c.move] ?? 0) + 1;
    kinds[c.kind] = (kinds[c.kind] ?? 0) + 1;
  }
  return { count, kinds };
}

describe('materialLoss', () => {
  it('detects a queen left en prise (SEE)', () => {
    expect(materialLoss(QUEEN_FEN, { score: { cp: -900 }, pv: ['d1h5'] })).toBeGreaterThanOrEqual(9);
  });
  it('a quiet move that keeps everything defended loses nothing', () => {
    // d3 defende o peão de e4 (Cf3 o deixaria pendurado para Cxe4).
    expect(materialLoss(QUEEN_FEN, { score: { cp: 5 }, pv: ['d2d3', 'd7d5'] })).toBe(0);
    expect(materialLoss(QUEEN_FEN, { score: { cp: 30 }, pv: ['g1f3', 'b8c6'] })).toBe(1);
  });
  it('an even trade is not a loss', () => {
    // Bxc6 dxc6: bispo por cavalo.
    const fen = 'r1bqkbnr/pppp1ppp/2n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 2 3';
    expect(materialLoss(fen, { score: { cp: 0 }, pv: ['b5c6', 'd7c6'] })).toBe(0);
  });
  it('sees a loss deeper in the principal variation (fork)', () => {
    // Pretas jogam h6?? e permitem Cxc7+ garfando rei e torre: SEE só vê o peão; a linha vê a torre.
    const fen = 'r3kbnr/ppp1pppp/8/1N6/8/8/PPPPPPPP/R1B1KBNR b KQkq - 0 1';
    const loss = materialLoss(fen, { score: { cp: 600 }, pv: ['h7h6', 'b5c7', 'e8d8', 'c7a8'] });
    expect(loss).toBeGreaterThanOrEqual(6);
  });
});

describe('describeCandidates', () => {
  it('measures loss in win chance, not raw centipawns', () => {
    // A mesma queda de 200 cp pesa muito menos com +8 do que com 0.
    const fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    const winning = describeCandidates(fen, [
      { score: { cp: 800 }, pv: ['e2e4'] },
      { score: { cp: 600 }, pv: ['d2d4'] },
    ]);
    const level = describeCandidates(fen, [
      { score: { cp: 100 }, pv: ['e2e4'] },
      { score: { cp: -100 }, pv: ['d2d4'] },
    ]);
    expect(winning[1].delta).toBeLessThan(level[1].delta / 3);
  });
  it('uses the mover point of view when black is to move', () => {
    const fen = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';
    const c = describeCandidates(fen, [
      { score: { cp: -20 }, pv: ['e7e5'] },
      { score: { cp: 150 }, pv: ['f7f6'] },
    ]);
    expect(c[0].delta).toBe(0);
    expect(c[1].delta).toBeGreaterThan(0.1);
  });
  it('flags the queen hang as tactical, quiet moves as not', () => {
    const c = describeCandidates(QUEEN_FEN, LINES);
    expect(c.find((x) => x.move === 'd1h5')!.tactical).toBe(true);
    expect(c.find((x) => x.move === 'a2a3')!.tactical).toBe(false);
  });
});

describe('selectMove', () => {
  it('the best move is the most frequent', () => {
    const { count } = tally(QUEEN_FEN, LINES, BASE);
    const top = Object.entries(count).sort((a, b) => b[1] - a[1])[0][0];
    expect(top).toBe('g1f3');
  });
  it('with tacticalRate 0 a piece is never given away', () => {
    const { count } = tally(QUEEN_FEN, LINES, { ...BASE, errorRate: 0.9, tau: 1, maxDelta: 1 });
    expect(count.d1h5).toBeUndefined();
  });
  it('tactical errors happen at roughly tacticalRate, and prefer smaller losses', () => {
    const lines: CandidateLine[] = [
      ...LINES.slice(0, 4),
      // Perde um peão e uma peça (cavalo) vs. a dama: o cavalo deve sair bem mais.
      { score: { cp: -250 }, pv: ['f1a6', 'b7a6'] },
      LINES[5],
    ];
    const { count, kinds } = tally(QUEEN_FEN, lines, { ...BASE, tacticalRate: 0.1, maxDelta: 1 }, 8000);
    expect(kinds.tatico / 8000).toBeGreaterThan(0.07);
    expect(kinds.tatico / 8000).toBeLessThan(0.13);
    expect(count.f1a6).toBeGreaterThan((count.d1h5 ?? 0) * 3);
  });
  it('never picks a move beyond maxDelta', () => {
    const { count } = tally(QUEEN_FEN, LINES, { ...BASE, errorRate: 1, maxDelta: 0.12 });
    expect(count.g2g4).toBeUndefined();
    expect(count.d1h5).toBeUndefined();
  });
  it('more errorRate means fewer best moves', () => {
    const best = (rate: number) => tally(QUEEN_FEN, LINES, { ...BASE, errorRate: rate }).kinds.melhor ?? 0;
    expect(best(0.05)).toBeGreaterThan(best(0.2));
    expect(best(0.2)).toBeGreaterThan(best(0.5));
  });
  it('always plays mate in one when the profile says so', () => {
    // Mate do pastor: Dxf7#.
    const fen = 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4';
    const lines: CandidateLine[] = [
      { score: { mate: 1 }, pv: ['h5f7'] },
      { score: { cp: 50 }, pv: ['d2d3'] },
    ];
    const { count } = tally(fen, lines, { ...BASE, errorRate: 1 }, 500);
    expect(count.h5f7).toBe(500);
  });
  it('a single candidate is played', () => {
    const c = selectMove(QUEEN_FEN, [LINES[0]], BASE, seededRng(3));
    expect(c.move).toBe('g1f3');
  });
  it('is reproducible with the same seed', () => {
    const a = tally(QUEEN_FEN, LINES, BASE, 300, 42).count;
    const b = tally(QUEEN_FEN, LINES, BASE, 300, 42).count;
    expect(a).toEqual(b);
  });
});
