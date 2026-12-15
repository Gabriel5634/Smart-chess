import { describe, it, expect } from 'vitest';
import { Chess } from 'chess.js';
import { soundForMove, isSoundOn, setSoundOn } from '../src/lib/sound';

function kind(fen: string, move: string | { from: string; to: string; promotion?: string }) {
  const c = new Chess(fen);
  const m = c.move(move);
  return soundForMove(m, c);
}

describe('soundForMove', () => {
  it('quiet move', () => expect(kind(new Chess().fen(), 'e4')).toBe('move'));
  it('capture', () =>
    expect(kind('rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', 'exd5')).toBe('capture'));
  it('castle', () =>
    expect(kind('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1', 'O-O')).toBe('castle'));
  it('king capture without check', () =>
    expect(kind('4k3/8/8/8/8/8/4q3/4K2R w K - 0 1', 'Kxe2')).toBe('capture'));
  it('check', () => expect(kind('4k3/8/8/8/8/8/8/R3K3 w Q - 0 1', 'Ra8+')).toBe('check'));
  it('promotion', () =>
    expect(kind('8/4P3/8/8/8/k7/8/K7 w - - 0 1', { from: 'e7', to: 'e8', promotion: 'q' })).toBe('promote'));
  it('checkmate ends the game', () =>
    expect(kind('r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 2 3', 'Qxf7#')).toBe('end'));
});

describe('sound setting', () => {
  it('defaults on and persists off', () => {
    expect(isSoundOn()).toBe(true);
    setSoundOn(false);
    expect(isSoundOn()).toBe(false);
  });
});
