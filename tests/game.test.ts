import { describe, it, expect } from 'vitest';
import { Chess } from 'chess.js';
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
});
