import { describe, it, expect } from 'vitest';
import { winChance, classifyMove, scoreToCp, parsePgnSafe, analyzeGame } from '../src/lib/analysis';
import type { Engine } from '../src/lib/engine';

describe('analysis', () => {
  it('winChance(0) is 0', () => expect(winChance(0)).toBe(0));
  it('winChance(1000) > 0.95', () => expect(winChance(1000)).toBeGreaterThan(0.95));
  it('scoreToCp converts mates', () => {
    expect(scoreToCp({ cp: 42 })).toBe(42);
    expect(scoreToCp({ mate: 2 })).toBe(99998);
    expect(scoreToCp({ mate: -3 })).toBe(-99997);
  });
  it('blunder detected', () => expect(classifyMove({ cp: 50 }, { cp: -400 }, 'white')).toBe('capivarada'));
  it('small loss ignored', () => expect(classifyMove({ cp: 30 }, { cp: 10 }, 'white')).toBeNull());
  it('mistake and inaccuracy thresholds', () => {
    expect(classifyMove({ cp: 0 }, { cp: -120 }, 'white')).toBe('imprecisão');
    expect(classifyMove({ cp: 0 }, { cp: -250 }, 'white')).toBe('erro');
  });
  it('black perspective', () => expect(classifyMove({ cp: -200 }, { cp: 300 }, 'black')).toBe('capivarada'));
  it('gain is never a mistake', () => expect(classifyMove({ cp: 0 }, { cp: -500 }, 'black')).toBeNull());
  it('mate scores classify without NaN', () => {
    expect(classifyMove({ mate: 2 }, { cp: 0 }, 'white')).toBe('capivarada');
    expect(classifyMove({ mate: 3 }, { mate: 2 }, 'white')).toBeNull();
    expect(Number.isNaN(winChance(scoreToCp({ mate: -1 })))).toBe(false);
  });
  it('parsePgnSafe returns error for garbage', () => {
    const r = parsePgnSafe('abc xyz');
    expect(r.ok).toBe(false);
  });
  it('parsePgnSafe rejects empty', () => expect(parsePgnSafe('   ').ok).toBe(false));
  it('parsePgnSafe parses valid PGN', () => {
    const r = parsePgnSafe('[White "Ana"]\n\n1. e4 e5 2. Nf3 Nc6 *');
    expect(r).toEqual({ ok: true, moves: ['e4', 'e5', 'Nf3', 'Nc6'], headers: { White: 'Ana' } });
  });
  it('analyzeGame evaluates every position and judges moves', async () => {
    const scores = [{ cp: 30 }, { cp: 40 }, { cp: 600 }];
    let i = 0;
    const fake = {
      analyze: async () => ({ score: scores[i++], pv: ['e2e4'], bestMove: 'e2e4' }),
    } as unknown as Engine;
    const progress: number[] = [];
    const r = await analyzeGame(fake, ['e4', 'e5'], 10, (n) => progress.push(n));
    expect(r).toHaveLength(3);
    expect(r[0].judgment).toBeNull();
    expect(r[1].judgment).toBeNull();
    expect(r[2].judgment).toBe('capivarada');
    expect(progress[progress.length - 1]).toBe(3);
  });
});

describe('analyzeGame com cancelamento (avaliação 2)', () => {
  it('passa o sinal e para quando cancelado', async () => {
    const ctrl = new AbortController();
    let calls = 0;
    const fake = {
      analyze: async (_f: string, _d: number, _n?: number, signal?: AbortSignal) => {
        calls++;
        expect(signal).toBe(ctrl.signal);
        ctrl.abort();
        return { score: { cp: 0 }, pv: ['e2e4'], bestMove: 'e2e4' };
      },
    } as unknown as Engine;
    await expect(analyzeGame(fake, ['e4', 'e5'], 10, () => {}, undefined, ctrl.signal)).rejects.toMatchObject({ name: 'AbortError' });
    expect(calls).toBe(1);
  });
});
