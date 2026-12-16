import { describe, it, expect } from 'vitest';
import { LEVELS, LUA, fullStrengthCommands, goCommand, levelConfig } from '../src/lib/levels';
import { chooseFrom, describeCandidates, seededRng } from '../src/lib/move-select';
import type { CandidateLine } from '../src/lib/move-select';
import { TACTICAL_MULTIPV, chooseMove } from '../src/lib/opponent';

const pairs = LEVELS.slice(1).map((l, i) => [LEVELS[i], l] as const);

describe('LEVELS: progressão', () => {
  it('has 8 levels numbered 1..8', () => {
    expect(LEVELS.map((l) => l.level)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(levelConfig(5).level).toBe(5);
    expect(() => levelConfig(9)).toThrow();
  });
  it('searches deeper and with more nodes at each level (machine-independent limits)', () => {
    for (const [a, b] of pairs) {
      expect(b.search.depth).toBeGreaterThan(a.search.depth);
      expect(b.search.nodes).toBeGreaterThan(a.search.nodes);
      expect(b.search.multipv).toBeLessThanOrEqual(a.search.multipv);
    }
  });
  it('errors get rarer and smaller at each level, but tactical errors never reach zero', () => {
    for (const [a, b] of pairs) {
      expect(b.profile.errorRate).toBeLessThan(a.profile.errorRate);
      expect(b.profile.tacticalRate).toBeLessThan(a.profile.tacticalRate);
      expect(b.profile.tau).toBeLessThan(a.profile.tau);
      expect(b.profile.maxDelta).toBeLessThan(a.profile.maxDelta);
      expect(b.profile.maxTacticalDelta).toBeLessThan(a.profile.maxTacticalDelta);
    }
    for (const l of LEVELS) expect(l.profile.tacticalRate).toBeGreaterThan(0);
  });
  it('has no rating field (only calibrated ratings may reach the UI)', () => {
    for (const l of LEVELS) expect(l).not.toHaveProperty('rating');
  });
});

describe('LEVELS: frequência de erro simulada', () => {
  // Posição com candidatos de todo tipo, incluindo entregar a dama (Dh5?? Cxh5).
  const fen = 'rnbqkb1r/pppppppp/5n2/8/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 1 2';
  const lines: CandidateLine[] = [
    { score: { cp: 35 }, pv: ['d2d3', 'd7d5'] },
    { score: { cp: 25 }, pv: ['b1c3', 'e7e5'] },
    { score: { cp: -10 }, pv: ['e4e5', 'f6d5'] },
    { score: { cp: -60 }, pv: ['a2a3', 'f6e4'] },
    { score: { cp: -150 }, pv: ['g2g4', 'f6g4'] },
    { score: { cp: -330 }, pv: ['f1a6', 'b7a6'] },
    { score: { cp: -900 }, pv: ['d1h5', 'f6h5'] },
  ];
  const cands = describeCandidates(fen, lines);
  const rates = LEVELS.map((l) => {
    const rng = seededRng(7);
    let notBest = 0;
    let tactical = 0;
    let queen = 0;
    const n = 6000;
    for (let i = 0; i < n; i++) {
      const c = chooseFrom(cands, l.profile, rng);
      if (c.move !== 'd2d3') notBest++;
      if (c.kind === 'tatico') tactical++;
      if (c.move === 'd1h5') queen++;
    }
    return { level: l.level, notBest: notBest / n, tactical: tactical / n, queen: queen / n };
  });

  it('non-best moves become less frequent level by level', () => {
    for (let i = 1; i < rates.length; i++) expect(rates[i].notBest).toBeLessThan(rates[i - 1].notBest);
  });
  it('tactical errors become less frequent level by level', () => {
    for (let i = 1; i < rates.length; i++) expect(rates[i].tactical).toBeLessThanOrEqual(rates[i - 1].tactical);
    expect(rates[0].tactical).toBeGreaterThan(0.03);
  });
  it('giving the queen away is rare even at level 1 and never above level 2', () => {
    expect(rates[0].queen).toBeLessThan(0.02);
    for (const r of rates.slice(2)) expect(r.queen).toBe(0);
  });
});

describe('comandos UCI', () => {
  it('full strength always resets all three strength options', () => {
    expect(fullStrengthCommands(5)).toEqual([
      'setoption name UCI_LimitStrength value false',
      'setoption name Skill Level value 20',
      'setoption name MultiPV value 5',
    ]);
    expect(goCommand({ multipv: 1, depth: 9, nodes: 1000 })).toBe('go depth 9 nodes 1000');
  });
});

describe('chooseMove', () => {
  it('asks the engine with the level search spec and returns a candidate', async () => {
    const seen: unknown[] = [];
    const src = {
      candidates: async (_fen: string, spec: unknown) => {
        seen.push(spec);
        return { bestMove: 'e2e4', lines: [{ score: { cp: 20 }, pv: ['e2e4'] }] };
      },
    };
    const fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    // rng alto: sem tentativa de erro tático, usa a busca normal do nível.
    const c = await chooseMove(src, fen, 4, () => 0.99);
    expect(c?.move).toBe('e2e4');
    expect(seen[0]).toEqual(levelConfig(4).search);
  });
  it('asks for more candidates only when the move tries a tactical error', async () => {
    const seen: { multipv: number }[] = [];
    const src = {
      candidates: async (_fen: string, spec: { multipv: number }) => {
        seen.push(spec);
        return { bestMove: 'e2e4', lines: [{ score: { cp: 20 }, pv: ['e2e4'] }] };
      },
    };
    const fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    await chooseMove(src, fen, 8, () => 0);
    expect(seen[0].multipv).toBe(TACTICAL_MULTIPV);
  });
  it('returns null when the engine has no move', async () => {
    const src = { candidates: async () => ({ bestMove: '', lines: [] }) };
    expect(await chooseMove(src, '7k/5Q2/6K1/8/8/8/8/8 b - - 0 1', 1)).toBeNull();
  });
});

describe('LUA (adversária no máximo)', () => {
  it('searches at least as hard as level 8 and never errs on purpose', () => {
    const top = LEVELS[LEVELS.length - 1].search;
    expect(LUA.search.depth).toBeGreaterThanOrEqual(top.depth);
    expect(LUA.search.nodes).toBeGreaterThanOrEqual(top.nodes);
    expect(LUA.profile.errorRate).toBe(0);
    expect(LUA.profile.tacticalRate).toBe(0);
  });
  it('always plays the engine best move, even with an rng that would force errors', async () => {
    const seen: { multipv: number }[] = [];
    const src = {
      candidates: async (_fen: string, spec: { multipv: number }) => {
        seen.push(spec);
        return { bestMove: 'd2d4', lines: [{ score: { cp: 30 }, pv: ['d2d4'] }] };
      },
    };
    const fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    const c = await chooseMove(src, fen, LUA, () => 0);
    expect(c?.move).toBe('d2d4');
    expect(seen[0]).toEqual(LUA.search);
  });
});
