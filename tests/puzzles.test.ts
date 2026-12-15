import { describe, it, expect, vi, afterEach } from 'vitest';
import { PuzzleSession, pickPuzzle, bucketKey, loadBucket, isPlayable } from '../src/lib/puzzles';
import type { Puzzle } from '../src/lib/puzzles';

// Pretas jogam Cf6?? e as brancas dão mate com Dxf7.
const scholar: Puzzle = {
  id: 'sch', rating: 800, themes: ['mateIn1'],
  fen: 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3',
  moves: ['g8f6', 'h5f7'],
};
// Mate no corredor: Td8# (da base) e Te8# (alternativo).
const backRank: Puzzle = {
  id: 'br', rating: 900, themes: ['backRankMate'],
  fen: '7k/6pp/8/8/8/8/r7/3RR1K1 b - - 0 1',
  moves: ['a2a3', 'd1d8'],
};
// Espeto: Te1+ Rd6 Txe8.
const skewer: Puzzle = {
  id: 'sk', rating: 1100, themes: ['skewer'],
  fen: '4q3/7p/8/4k3/8/8/8/R5K1 b - - 0 1',
  moves: ['h7h6', 'a1e1', 'e5d6', 'e1e8'],
};
const promo: Puzzle = {
  id: 'pr', rating: 700, themes: ['promotion'],
  fen: '8/4P3/8/8/8/k7/8/K7 b - - 0 1',
  moves: ['a3b3', 'e7e8q'],
};

function started(p: Puzzle) {
  const s = new PuzzleSession(p);
  s.playOpponentMove();
  return s;
}

describe('PuzzleSession', () => {
  it('orientation is side to move after opponent move', () => {
    expect(new PuzzleSession(scholar).orientation).toBe('white');
    const whiteFirst: Puzzle = { ...promo, fen: '8/4P3/8/8/8/k7/8/K7 w - - 0 1', moves: ['a1b1', 'a3a2'] };
    expect(new PuzzleSession(whiteFirst).orientation).toBe('black');
  });

  it('playOpponentMove applies first move', () => {
    const s = new PuzzleSession(scholar);
    expect(s.playOpponentMove()).toBe('g8f6');
    expect(s.fen.split(' ')[1]).toBe('w');
  });

  it('correct sequence solves', () => {
    const s = started(skewer);
    expect(s.tryMove('a1e1')).toBe('correct');
    expect(s.playOpponentMove()).toBe('e5d6');
    expect(s.tryMove('e1e8')).toBe('solved');
    expect(s.failed).toBe(false);
  });

  it('wrong move fails', () => {
    const s = started(skewer);
    const before = s.fen;
    expect(s.tryMove('a1a7')).toBe('wrong');
    expect(s.failed).toBe(true);
    expect(s.fen).toBe(before);
  });

  it('accepts alternative mating move', () => {
    const s = started(backRank);
    expect(s.tryMove('e1e8')).toBe('solved');
  });

  it('solves the mate from the base too', () => {
    const s = started(scholar);
    expect(s.tryMove('h5f7')).toBe('solved');
  });

  it('accepts promotion move', () => {
    const s = started(promo);
    expect(s.tryMove('e7e8q')).toBe('solved');
  });

  it('rejects underpromotion that is not the solution', () => {
    const s = started(promo);
    expect(s.tryMove('e7e8n')).toBe('wrong');
  });

  it('hint returns origin square', () => {
    expect(started(skewer).hint()).toBe('a1');
  });

  it('solution lists remaining moves', () => {
    const s = started(skewer);
    expect(s.solution()).toEqual(['a1e1', 'e5d6', 'e1e8']);
  });

  it('illegal move throws', () => {
    expect(() => started(skewer).tryMove('a1b3')).toThrow();
  });
});

describe('pickPuzzle', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('bucketKey clamps to available range', () => {
    expect(bucketKey(100)).toBe(600);
    expect(bucketKey(1234)).toBe(1200);
    expect(bucketKey(3500)).toBe(2600);
  });

  it('picks near rating, respects theme and exclude, widens when needed', async () => {
    const data: Record<string, Puzzle[]> = {
      'r1000.json': [
        { ...scholar, id: 'a', rating: 1050, themes: ['fork'] },
        { ...scholar, id: 'b', rating: 1100, themes: ['pin'] },
      ],
      'r1200.json': [{ ...scholar, id: 'c', rating: 1290, themes: ['fork'] }],
    };
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      const name = url.split('/').pop()!;
      return { ok: name in data, json: async () => data[name] ?? [] } as Response;
    }));
    expect((await pickPuzzle(1100, 'pin')).id).toBe('b');
    expect((await pickPuzzle(1100, 'fork', new Set(['a']))).id).toBe('c');
  });
});

describe('loadBucket: falhas e validação', () => {
  it('does not cache a failed request; retries after the network comes back', async () => {
    let online = false;
    const good: Puzzle[] = [{ ...scholar, id: 'z', rating: 2050, themes: [] }];
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (!online) throw new TypeError('Failed to fetch');
      const name = url.split('/').pop()!;
      return { ok: true, json: async () => (name === 'r2000.json' ? good : []) } as Response;
    }));
    await expect(loadBucket(2000)).rejects.toThrow();
    online = true;
    expect((await loadBucket(2000)).map((p) => p.id)).toEqual(['z']);
  });

  it('drops malformed puzzles from the file', async () => {
    const raw = [
      { ...scholar, id: 'ok', rating: 2250, themes: [] },
      { id: 'semfen', rating: 2250, moves: ['e2e4', 'e7e5'], themes: [] },
      { ...scholar, id: 'fenruim', fen: 'lixo', rating: 2250, themes: [] },
      { ...scholar, id: 'curto', moves: ['e2e4'], rating: 2250, themes: [] },
      null,
    ];
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => raw }) as Response));
    expect((await loadBucket(2200)).map((p) => p.id)).toEqual(['ok']);
  });

  it('a non-array file is an error, not an empty bucket', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => ({ oops: 1 }) }) as Response));
    await expect(loadBucket(2400)).rejects.toThrow();
  });
});

describe('validação completa dos lances (avaliação 2)', () => {
  it('nunca sorteia problema com lance ilegal no meio da sequência', async () => {
    const legal = { ...scholar, id: 'legal', rating: 1650, themes: [] };
    const bad = { ...scholar, id: 'ilegal', rating: 1650, themes: [], moves: [...scholar.moves.slice(0, -1), 'a1a8'] };
    expect(isPlayable(legal)).toBe(true);
    expect(isPlayable(bad)).toBe(false);
    vi.stubGlobal('fetch', vi.fn(async (url: string) => ({ ok: true, json: async () => (url.endsWith('r1600.json') ? [bad, legal, bad] : []) }) as Response));
    for (let i = 0; i < 20; i++) expect((await pickPuzzle(1650)).id).toBe('legal');
  });

  it('todos os problemas publicados têm a sequência inteira legal', async () => {
    const fs = await import('node:fs');
    const { Chess } = await import('chess.js');
    const bad: string[] = [];
    let total = 0;
    for (const f of fs.readdirSync('public/puzzles').filter((x: string) => x.endsWith('.json'))) {
      for (const p of JSON.parse(fs.readFileSync(`public/puzzles/${f}`, 'utf8')) as Puzzle[]) {
        total++;
        try {
          const c = new Chess(p.fen);
          for (const u of p.moves) c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
        } catch {
          bad.push(p.id);
        }
      }
    }
    expect(total).toBeGreaterThan(5000);
    expect(bad).toEqual([]);
  }, 60_000);
});
