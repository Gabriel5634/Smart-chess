import { describe, it, expect, vi } from 'vitest';
import {
  loadJSON, saveJSON, getGames, addGame, getGame,
  getPuzzleRating, setPuzzleRating, recordPuzzle, getPuzzleHistory,
  deleteGame, exportData, importData, GAMES_LIMIT,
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
    const { game: g, saved } = addGame({ pgn: '1. e4 e5', level: 3, userColor: 'white', result: '1-0', reason: 'xeque-mate' });
    expect(saved).toBe(true);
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

const G = { pgn: '1. e4 e5', level: 3, userColor: 'white' as const, result: '1-0' as const, reason: 'xeque-mate' };

describe('storage: confiabilidade dos dados', () => {
  it('addGame reports saved=false when the browser refuses', () => {
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('cheio', 'QuotaExceededError');
    });
    const r = addGame(G);
    spy.mockRestore();
    expect(r.saved).toBe(false);
    expect(getGames()).toHaveLength(0);
  });

  it('keeps only the newest GAMES_LIMIT games', () => {
    const old = Array.from({ length: GAMES_LIMIT }, (_, i) => ({ ...G, id: `g${i}`, date: '2026-01-01T00:00:00.000Z' }));
    saveJSON('games', old);
    const { game } = addGame(G);
    const games = getGames();
    expect(games).toHaveLength(GAMES_LIMIT);
    expect(games[0].id).toBe(game.id);
    expect(games.some((g) => g.id === `g${GAMES_LIMIT - 1}`)).toBe(false);
  });

  it('getGames drops corrupt entries', () => {
    saveJSON('games', [{ ...G, id: 'ok', date: '2026-01-01T00:00:00.000Z' }, null, { id: 3 }, 'x']);
    expect(getGames().map((g) => g.id)).toEqual(['ok']);
  });

  it('deleteGame removes one game', () => {
    const a = addGame(G).game;
    const b = addGame(G).game;
    expect(deleteGame(a.id)).toBe(true);
    expect(getGames().map((g) => g.id)).toEqual([b.id]);
  });

  it('export then import restores everything', () => {
    addGame(G);
    setPuzzleRating(1444);
    recordPuzzle('p1', true);
    const backup = exportData();
    localStorage.clear();
    const r = importData(backup);
    expect(r).toEqual({ ok: true, games: 1 });
    expect(getGames()).toHaveLength(1);
    expect(getPuzzleRating()).toBe(1444);
    expect(getPuzzleHistory().map((h) => h.id)).toEqual(['p1']);
  });

  it('import rejects bad files and keeps current data', () => {
    addGame(G);
    expect(importData('não é json').ok).toBe(false);
    expect(importData(JSON.stringify({ app: 'outro' })).ok).toBe(false);
    expect(importData(JSON.stringify({ app: 'smart-chess', version: 1, data: { games: 'x' } })).ok).toBe(false);
    expect(getGames()).toHaveLength(1);
  });
});

describe('importação atômica e registros válidos (avaliação 2)', () => {
  const backup = (games: unknown[]) =>
    JSON.stringify({ app: 'smart-chess', version: 1, data: { games, puzzleRating: 1500, puzzleHistory: [{ id: 'p', solved: true, date: 'd' }], soundOn: true } });
  const good = { id: 'a', date: '2026-01-01', pgn: '1. e4', level: 3, userColor: 'white', result: '1-0', reason: 'x' };

  it('se falhar no meio, apaga as chaves que não existiam e devolve as antigas', () => {
    localStorage.clear();
    localStorage.setItem('xadrez:v1:games', JSON.stringify([good]));
    const before = { ...localStorage };
    const real = Storage.prototype.setItem;
    let n = 0;
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, k: string, v: string) {
      if (++n === 3) throw new DOMException('cheio', 'QuotaExceededError');
      return real.call(this, k, v);
    });
    const r = importData(backup([{ ...good, id: 'b' }]));
    spy.mockRestore();
    expect(r.ok).toBe(false);
    expect({ ...localStorage }).toEqual(before);
    expect(localStorage.getItem('xadrez:v1:puzzleHistory')).toBeNull();
  });

  it('descarta partidas com resultado, nível ou cor inválidos', () => {
    localStorage.clear();
    const r = importData(
      backup([
        good,
        { ...good, id: 'r', result: 'ganhei' },
        { ...good, id: 'l0', level: 0 },
        { ...good, id: 'l9', level: 99 },
        { ...good, id: 'lf', level: 2.5 },
      ]),
    );
    expect(r).toEqual({ ok: true, games: 1 });
    expect(getGames().map((g) => g.id)).toEqual(['a']);
  });
});
