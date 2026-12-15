import { describe, it, expect, vi } from 'vitest';
import {
  loadJSON, saveJSON, getGames, addGame, getGame,
  getPuzzleRating, setPuzzleRating, recordPuzzle, getPuzzleHistory,
} from '../src/lib/storage';

describe('storage', () => {
  it('loadJSON returns fallback on invalid JSON', () => {
    localStorage.setItem('xadrez:v1:k', '{oops');
    expect(loadJSON('k', { a: 1 })).toEqual({ a: 1 });
  });
  it('loadJSON returns fallback when missing', () => {
    expect(loadJSON('nada', 5)).toBe(5);
  });
  it('saveJSON returns false when setItem throws', () => {
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('cheio', 'QuotaExceededError');
    });
    expect(saveJSON('k', 1)).toBe(false);
    spy.mockRestore();
  });
  it('getPuzzleRating defaults to 1200', () => {
    expect(getPuzzleRating()).toBe(1200);
    setPuzzleRating(1350);
    expect(getPuzzleRating()).toBe(1350);
  });
  it('addGame then getGame roundtrip', () => {
    const g = addGame({ pgn: '1. e4 e5', level: 3, userColor: 'white', result: '1-0', reason: 'xeque-mate' });
    expect(g.id).toBeTruthy();
    expect(getGame(g.id)).toEqual(g);
    expect(getGames()[0]).toEqual(g);
  });
  it('recordPuzzle keeps last 2000', () => {
    for (let i = 0; i < 2005; i++) recordPuzzle(`p${i}`, i % 2 === 0);
    const h = getPuzzleHistory();
    expect(h).toHaveLength(2000);
    expect(h[h.length - 1].id).toBe('p2004');
  });
});
