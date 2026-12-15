import { describe, it, expect } from 'vitest';
import { Chess } from 'chess.js';
import { LEVELS, pickRandomMove } from '../src/lib/levels';
import { gameOverReason, resultFor } from '../src/lib/game';

describe('game', () => {
  it('detects checkmate', () => {
    const c = new Chess();
    for (const m of ['e4', 'e5', 'Bc4', 'Nc6', 'Qh5', 'Nf6', 'Qxf7#']) c.move(m);
    expect(gameOverReason(c)).toBe('xeque-mate');
    expect(resultFor(c)).toBe('1-0');
  });
  it('detects stalemate', () => {
    const c = new Chess('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1');
    expect(gameOverReason(c)).toBe('afogamento');
    expect(resultFor(c)).toBe('1/2-1/2');
  });
  it('detects insufficient material', () => {
    const c = new Chess('8/8/8/4k3/8/8/8/4K3 w - - 0 1');
    expect(gameOverReason(c)).toBe('material insuficiente');
  });
  it('ongoing game has no result', () => {
    const c = new Chess();
    expect(gameOverReason(c)).toBeNull();
    expect(resultFor(c)).toBeNull();
  });
  it('resign gives win to other side', () => {
    const c = new Chess();
    expect(resultFor(c, 'white')).toBe('0-1');
    expect(resultFor(c, 'black')).toBe('1-0');
  });
  it('promotion move applied', () => {
    const c = new Chess('8/4P3/8/8/8/k7/8/K7 w - - 0 1');
    c.move({ from: 'e7', to: 'e8', promotion: 'n' });
    expect(c.get('e8')).toEqual({ type: 'n', color: 'w' });
  });
  it('pickRandomMove returns a legal move', () => {
    const c = new Chess();
    const u = pickRandomMove(c.fen(), () => 0);
    expect(() => c.move({ from: u.slice(0, 2), to: u.slice(2, 4) })).not.toThrow();
  });
  it('LEVELS has 8 entries ascending skill', () => {
    expect(LEVELS).toHaveLength(8);
    expect(LEVELS.map((l) => l.level)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(LEVELS[0]).toEqual({ level: 1, skill: 0, movetimeMs: 50, randomMoveChance: 0.35 });
    expect(LEVELS[7]).toEqual({ level: 8, skill: 20, movetimeMs: 1500, randomMoveChance: 0 });
    expect(LEVELS[1].randomMoveChance).toBeGreaterThan(0);
    expect(LEVELS[2].randomMoveChance).toBe(0);
    for (let i = 1; i < 8; i++) expect(LEVELS[i].skill).toBeGreaterThan(LEVELS[i - 1].skill);
  });
});
