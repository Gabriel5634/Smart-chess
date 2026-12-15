import { describe, it, expect } from 'vitest';
import { fitRatings, pairElo, scoreToElo } from '../src/lib/calibration-math';
import type { Game } from '../src/lib/calibration-math';
import { seededRng } from '../src/lib/move-select';

describe('calibration math', () => {
  it('scoreToElo matches the Elo curve', () => {
    expect(scoreToElo(0.5)).toBe(0);
    expect(scoreToElo(0.76)).toBeCloseTo(200, -1);
    expect(scoreToElo(1)).toBe(Infinity);
  });

  it('pairElo counts results from the player side and gives a CI around the estimate', () => {
    const games: Game[] = [
      { white: 'A', black: 'B', result: '1-0' },
      { white: 'B', black: 'A', result: '1-0' },
      { white: 'A', black: 'B', result: '1/2-1/2' },
      { white: 'B', black: 'A', result: '0-1' },
    ];
    const a = pairElo(games, 'A');
    expect([a.w, a.d, a.l]).toEqual([2, 1, 1]);
    expect(a.score).toBeCloseTo(0.625);
    expect(a.lo).toBeLessThan(a.elo);
    expect(a.hi).toBeGreaterThan(a.elo);
    expect(pairElo(games, 'B').elo).toBeCloseTo(-a.elo);
  });

  it('fitRatings recovers known ratings from simulated games', () => {
    const truth: Record<string, number> = { L1: 0, L2: 180, L3: 400, L4: 550 };
    const rng = seededRng(9);
    const games: Game[] = [];
    const names = Object.keys(truth);
    for (let i = 0; i < names.length; i++) {
      for (let j = i + 1; j < Math.min(names.length, i + 3); j++) {
        for (let k = 0; k < 600; k++) {
          const [w, b] = k % 2 ? [names[i], names[j]] : [names[j], names[i]];
          const e = 1 / (1 + 10 ** (-(truth[w] - truth[b]) / 400));
          // Empates sem distorcer a expectativa: vitória = e − d/2, empate = d, pontos esperados = e.
          const d = Math.min(0.2, 2 * Math.min(e, 1 - e));
          const r = rng();
          const result = r < e - d / 2 ? '1-0' : r < e + d / 2 ? '1/2-1/2' : '0-1';
          games.push({ white: w, black: b, result });
        }
      }
    }
    const fit = fitRatings(games, 'L1');
    for (const n of names) expect(Math.abs(fit[n] - truth[n])).toBeLessThan(40);
  });

  it('a 100% to 0% match gives a large but finite gap', () => {
    const games: Game[] = Array.from({ length: 20 }, (_, i) => ({
      white: i % 2 ? 'A' : 'B',
      black: i % 2 ? 'B' : 'A',
      result: i % 2 ? '1-0' : '0-1',
    }));
    const fit = fitRatings(games, 'B');
    expect(Number.isFinite(fit.A)).toBe(true);
    expect(fit.A).toBeGreaterThan(400);
  });
});
